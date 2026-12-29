import { Inject } from '@nestjs/common';
import type { IncomingMessage } from 'node:http';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { and, eq, isNull } from 'drizzle-orm';
import type { DefaultEventsMap, Namespace, Socket } from 'socket.io';
import { AuthService } from '../auth/auth.service';
import { ACCESS_TOKEN_COOKIE } from '../auth/auth.constants';
import type { AuthUser } from '../auth/auth.types';
import { getEnvironment } from '../config/environment';
import { DATABASE } from '../database/database.constants';
import type { Database } from '../database/database.types';
import { campaignMembers, campaigns } from '../database/schema';
import { isSpectatorToken } from '../spectator-access/spectator-access.tokens';
import { PlaySessionRealtimeService } from './play-session-realtime.service';
import {
  campaignGmRoom,
  campaignRoom,
  campaignUserRoom,
  userRoom,
} from './play-session-rooms';
import { isRecord, isUuid } from './play-sessions.validation';

type CampaignRole = 'gm' | 'player';

const JOIN_RATE_LIMIT_MAX_ATTEMPTS = 10;
const JOIN_RATE_LIMIT_WINDOW_MS = 10_000;

interface JoinedCampaign {
  campaignId: string;
  role: CampaignRole;
}

interface PlaySessionSocketData {
  user?: AuthUser;
  accessToken?: string;
  tokenVersion?: number;
  tokenExpMs?: number;
  tokenExpiryTimer?: ReturnType<typeof setTimeout>;
  joinAttemptTimestamps?: number[];
  joinedCampaigns?: JoinedCampaign[];
}

type PlaySessionSocket = Socket<
  DefaultEventsMap,
  DefaultEventsMap,
  DefaultEventsMap,
  PlaySessionSocketData
>;

function getAllowedOrigins(): string[] {
  return getEnvironment()
    .FRONTEND_BASE_URL.split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);
}

function resolveCorsOrigin(
  origin: string | undefined,
  callback: (err: Error | null, allow?: boolean) => void,
): void {
  if (!origin) {
    callback(null, true);
    return;
  }
  try {
    callback(null, getAllowedOrigins().includes(origin));
  } catch {
    callback(null, false);
  }
}

function allowWebSocketRequest(
  req: IncomingMessage,
  callback: (err: string | null | undefined, allow: boolean) => void,
): void {
  const origin = req.headers.origin;
  if (!origin) {
    callback(null, true);
    return;
  }
  try {
    if (getAllowedOrigins().includes(origin)) {
      callback(null, true);
      return;
    }
    callback('Origin not allowed', false);
  } catch {
    callback('Origin not allowed', false);
  }
}

function readCookie(
  cookieHeader: string | undefined,
  name: string,
): string | undefined {
  if (!cookieHeader) {
    return undefined;
  }
  return cookieHeader
    .split(';')
    .map((entry) => entry.trim())
    .find((entry) => entry.startsWith(`${name}=`))
    ?.slice(name.length + 1);
}

function extractHandshakeToken(socket: Socket): string | undefined {
  const auth = socket.handshake.auth as Record<string, unknown> | undefined;
  if (auth && typeof auth.token === 'string' && auth.token.trim()) {
    return auth.token.trim();
  }
  const authorization = socket.handshake.headers.authorization;
  if (typeof authorization === 'string') {
    const [scheme, token] = authorization.split(' ');
    if (scheme?.toLowerCase() === 'bearer' && token) {
      return token;
    }
  }
  return readCookie(socket.handshake.headers.cookie, ACCESS_TOKEN_COOKIE);
}

@WebSocketGateway({
  namespace: '/play-sessions',
  cors: {
    origin: resolveCorsOrigin,
    credentials: true,
  },
  allowRequest: allowWebSocketRequest,
})
export class PlaySessionsGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  private server!: Namespace;

  constructor(
    private readonly authService: AuthService,
    private readonly realtime: PlaySessionRealtimeService,
    @Inject(DATABASE) private readonly db: Database,
  ) {}

  afterInit(server: Namespace): void {
    this.realtime.setServer(server);
    server.use((socket, next) => {
      this.authenticateSocket(socket)
        .then(() => next())
        .catch(() => next(new Error('unauthorized')));
    });
  }

  handleConnection(client: PlaySessionSocket): void {
    const user = client.data.user;
    if (!user) {
      client.disconnect(true);
      return;
    }
    client.data.joinedCampaigns = [];
    void client.join(userRoom(user.id));
  }

  handleDisconnect(client: PlaySessionSocket): void {
    this.clearTokenExpiryTimer(client);
    const user = client.data.user;
    if (!user) {
      return;
    }
    const joined = client.data.joinedCampaigns ?? [];
    client.data.joinedCampaigns = [];
    for (const entry of joined) {
      this.broadcastPresence(
        entry.campaignId,
        user.id,
        entry.role,
        'left',
        client.id,
      );
    }
  }

  @SubscribeMessage('session:join')
  async handleJoin(
    @ConnectedSocket() client: PlaySessionSocket,
    @MessageBody() payload: unknown,
  ): Promise<void> {
    const user = client.data.user;
    if (!user) {
      client.disconnect(true);
      return;
    }
    if (!this.consumeJoinRateLimit(client)) {
      client.emit('session:error', {
        code: 'rate-limited',
        message: 'Muitas tentativas de entrada',
      });
      return;
    }
    if (!(await this.isSessionStillValid(client, user.id))) {
      this.revokeSocket(client, user.id, 'token-invalid');
      return;
    }
    if (!isRecord(payload) || !isUuid(payload.campaignId)) {
      client.emit('session:error', {
        code: 'invalid-request',
        message: 'campaignId inválido',
      });
      return;
    }
    const campaignId = payload.campaignId;
    const joined = client.data.joinedCampaigns ?? [];
    if (joined.some((entry) => entry.campaignId === campaignId)) {
      return;
    }
    const access = await this.resolveCampaignAccess(user.id, campaignId);
    if (!access) {
      client.emit('session:error', {
        code: 'not-found',
        campaignId,
      });
      return;
    }

    joined.push({ campaignId, role: access.role });
    client.data.joinedCampaigns = joined;
    await client.join(campaignRoom(campaignId));
    await client.join(campaignUserRoom(campaignId, user.id));
    if (access.role === 'gm') {
      await client.join(campaignGmRoom(campaignId));
    }
    // Revalidate after joining rooms to close the membership revocation race.
    const revalidatedAccess = await this.resolveCampaignAccess(
      user.id,
      campaignId,
    );
    if (!revalidatedAccess) {
      await this.leaveCampaignRooms(client, user.id, campaignId);
      client.emit('session:error', {
        code: 'not-found',
        campaignId,
      });
      return;
    }
    this.broadcastPresence(campaignId, user.id, access.role, 'joined');
  }

  @SubscribeMessage('session:leave')
  handleLeave(
    @ConnectedSocket() client: PlaySessionSocket,
    @MessageBody() payload: unknown,
  ): void {
    const user = client.data.user;
    if (!user || !isRecord(payload) || !isUuid(payload.campaignId)) {
      client.emit('session:error', {
        code: 'invalid-request',
        message: 'campaignId inválido',
      });
      return;
    }
    const campaignId = payload.campaignId;
    const joined = client.data.joinedCampaigns ?? [];
    const entry = joined.find((item) => item.campaignId === campaignId);
    if (!entry) {
      return;
    }
    void this.leaveCampaignRooms(client, user.id, campaignId);
    this.broadcastPresence(campaignId, user.id, entry.role, 'left', client.id);
  }

  private async authenticateSocket(socket: Socket): Promise<void> {
    const token = extractHandshakeToken(socket);
    if (!token || isSpectatorToken(token)) {
      throw new Error('unauthorized');
    }
    const session = await this.authService.verifyAccessTokenClaims(token);
    const client = socket as PlaySessionSocket;
    client.data.user = session.user;
    client.data.accessToken = token;
    client.data.tokenVersion = session.tokenVersion;
    client.data.tokenExpMs = session.exp * 1000;
    this.scheduleTokenExpiry(client, session.exp * 1000, session.user.id);
  }

  private scheduleTokenExpiry(
    client: PlaySessionSocket,
    expiresAtMs: number,
    userId: string,
  ): void {
    this.clearTokenExpiryTimer(client);
    const delayMs = Math.max(0, expiresAtMs - Date.now());
    const timer = setTimeout(() => {
      if (client.data.tokenExpMs !== expiresAtMs) {
        return;
      }
      client.data.tokenExpiryTimer = undefined;
      client.emit('session:revoked', {
        userId,
        reason: 'token-expired',
      });
      client.disconnect(true);
    }, delayMs);
    timer.unref();
    client.data.tokenExpiryTimer = timer;
  }

  private clearTokenExpiryTimer(client: PlaySessionSocket): void {
    const timer = client.data.tokenExpiryTimer;
    if (timer) {
      clearTimeout(timer);
      client.data.tokenExpiryTimer = undefined;
    }
  }

  private async isSessionStillValid(
    client: PlaySessionSocket,
    userId: string,
  ): Promise<boolean> {
    const token = client.data.accessToken;
    if (!token) {
      return false;
    }
    try {
      const session = await this.authService.verifyAccessTokenClaims(token);
      return (
        session.user.id === userId &&
        session.tokenVersion === client.data.tokenVersion &&
        typeof client.data.tokenExpMs === 'number' &&
        client.data.tokenExpMs > Date.now()
      );
    } catch {
      return false;
    }
  }

  private consumeJoinRateLimit(client: PlaySessionSocket): boolean {
    const now = Date.now();
    const recentAttempts = (client.data.joinAttemptTimestamps ?? []).filter(
      (timestamp) => now - timestamp < JOIN_RATE_LIMIT_WINDOW_MS,
    );
    if (recentAttempts.length >= JOIN_RATE_LIMIT_MAX_ATTEMPTS) {
      client.data.joinAttemptTimestamps = recentAttempts;
      return false;
    }
    recentAttempts.push(now);
    client.data.joinAttemptTimestamps = recentAttempts;
    return true;
  }

  private revokeSocket(
    client: PlaySessionSocket,
    userId: string,
    reason: string,
  ): void {
    this.clearTokenExpiryTimer(client);
    client.emit('session:revoked', { userId, reason });
    client.disconnect(true);
  }

  private async leaveCampaignRooms(
    client: PlaySessionSocket,
    userId: string,
    campaignId: string,
  ): Promise<void> {
    const joined = client.data.joinedCampaigns ?? [];
    client.data.joinedCampaigns = joined.filter(
      (item) => item.campaignId !== campaignId,
    );
    await client.leave(campaignRoom(campaignId));
    await client.leave(campaignGmRoom(campaignId));
    await client.leave(campaignUserRoom(campaignId, userId));
  }

  private async resolveCampaignAccess(
    userId: string,
    campaignId: string,
  ): Promise<{ role: CampaignRole } | undefined> {
    const [campaign] = await this.db
      .select({ ownerUserId: campaigns.ownerUserId })
      .from(campaigns)
      .where(and(eq(campaigns.id, campaignId), isNull(campaigns.deletedAt)));
    if (!campaign) {
      return undefined;
    }
    if (campaign.ownerUserId === userId) {
      return { role: 'gm' };
    }
    const [membership] = await this.db
      .select({ userId: campaignMembers.userId })
      .from(campaignMembers)
      .where(
        and(
          eq(campaignMembers.campaignId, campaignId),
          eq(campaignMembers.userId, userId),
        ),
      );
    if (!membership) {
      return undefined;
    }
    return { role: 'player' };
  }

  private broadcastPresence(
    campaignId: string,
    userId: string,
    role: CampaignRole,
    action: 'joined' | 'left',
    excludedSocketId?: string,
  ): void {
    const onlineUserIds = new Set<string>();
    for (const socket of this.server.sockets.values()) {
      if (excludedSocketId && socket.id === excludedSocketId) {
        continue;
      }
      const data = (socket as PlaySessionSocket).data;
      if (
        data.joinedCampaigns?.some((entry) => entry.campaignId === campaignId)
      ) {
        if (data.user) {
          onlineUserIds.add(data.user.id);
        }
      }
    }
    if (action === 'joined') {
      onlineUserIds.add(userId);
    }
    const connected = onlineUserIds.has(userId);
    this.server.to(campaignRoom(campaignId)).emit('session:presence', {
      campaignId,
      userId,
      role,
      action,
      connected,
      onlineUserIds: [...onlineUserIds],
      occurredAt: new Date().toISOString(),
    });
  }
}
