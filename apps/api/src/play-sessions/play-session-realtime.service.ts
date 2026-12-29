import { Injectable } from '@nestjs/common';
import type { Namespace } from 'socket.io';
import type { CampaignPlayStateDto } from '../characters/campaign-play-state.dto';
import type { CampaignClueKind } from '../database/schema';
import { toPlayerEncounterDto, type EncounterDto } from './encounters.dto';
import type { PlaySessionDto, SessionFeedEntryDto } from './play-sessions.dto';
import {
  campaignGmRoom,
  campaignRoom,
  campaignUserRoom,
  userRoom,
} from './play-session-rooms';

export type SessionRevocationReason =
  | 'removed'
  | 'campaign-deleted'
  | 'logout'
  | 'account-deleted';

const REVOKE_DISCONNECT_DELAY_MS = 25;

export interface CampaignStateUpdatedEvent {
  campaignId: string;
  characterId: string;
  characterKind: 'pc' | 'npc';
  state: CampaignPlayStateDto;
}

export interface ClueAlertEvent {
  campaignId: string;
  clueId: string;
  kind: CampaignClueKind;
  title: string | null;
  characterId: string;
  occurredAt: string;
}

export type ClueBoardUpdatedAction =
  | 'published'
  | 'removed'
  | 'moved'
  | 'note-created'
  | 'note-updated'
  | 'note-deleted'
  | 'connection-created'
  | 'connection-updated'
  | 'connection-deleted'
  | 'cleared';

export interface ClueBoardUpdatedEvent {
  campaignId: string;
  action: ClueBoardUpdatedAction;
  actorUserId?: string;
  clueId?: string;
  noteId?: string;
  connectionId?: string;
}

/**
 * Decoupled realtime facade. Other domains inject it as an optional global
 * provider so they never import the WebSocket gateway or create DI cycles.
 * Every method is a safe no-op when the Socket.IO namespace is not running
 * (unit tests, scripts, or HTTP-only runtimes).
 */
@Injectable()
export class PlaySessionRealtimeService {
  private server: Namespace | null = null;
  private revocationRoomSequence = 0;

  setServer(server: Namespace): void {
    this.server = server;
  }

  emitSessionStarted(campaignId: string, session: PlaySessionDto): void {
    this.server?.to(campaignRoom(campaignId)).emit('session:started', session);
  }

  emitSessionEnded(campaignId: string, session: PlaySessionDto): void {
    this.server?.to(campaignRoom(campaignId)).emit('session:ended', session);
  }

  emitFeedEntry(entry: SessionFeedEntryDto): void {
    if (entry.visibility === 'gm-only') {
      this.server
        ?.to(campaignGmRoom(entry.campaignId))
        .emit('session:feed-entry', entry);
      return;
    }
    this.server
      ?.to(campaignRoom(entry.campaignId))
      .emit('session:feed-entry', entry);
  }

  emitCampaignStateUpdated(update: CampaignStateUpdatedEvent): void {
    if (!this.server) {
      return;
    }
    const { campaignId, characterId, state } = update;
    const fullPayload = { campaignId, characterId, state };
    const playerPayload = {
      campaignId,
      characterId,
      state: { ...state, gmNotes: null },
    };
    if (update.characterKind === 'npc') {
      this.server
        .to(campaignGmRoom(campaignId))
        .emit('campaign:state-updated', fullPayload);
      return;
    }
    this.server
      .to(campaignRoom(campaignId))
      .except(campaignGmRoom(campaignId))
      .emit('campaign:state-updated', playerPayload);
    this.server
      .to(campaignGmRoom(campaignId))
      .emit('campaign:state-updated', fullPayload);
  }

  emitEncounterUpdated(
    campaignId: string,
    encounter: EncounterDto | null,
  ): void {
    if (!this.server) {
      return;
    }
    if (!encounter) {
      this.server.to(campaignRoom(campaignId)).emit('encounter:updated', null);
      return;
    }
    const playerProjection = toPlayerEncounterDto(encounter);
    this.server
      .to(campaignRoom(campaignId))
      .except(campaignGmRoom(campaignId))
      .emit('encounter:updated', playerProjection);
    this.server
      .to(campaignGmRoom(campaignId))
      .emit('encounter:updated', encounter);
  }

  emitClueGranted(
    campaignId: string,
    userId: string,
    event: ClueAlertEvent,
  ): void {
    if (!this.server) {
      return;
    }
    this.server
      .to(campaignUserRoom(campaignId, userId))
      .to(campaignGmRoom(campaignId))
      .emit('clue:granted', event);
  }

  emitClueReclaimed(
    campaignId: string,
    userId: string,
    event: ClueAlertEvent,
  ): void {
    if (!this.server) {
      return;
    }
    this.server
      .to(campaignUserRoom(campaignId, userId))
      .to(campaignGmRoom(campaignId))
      .emit('clue:reclaimed', event);
  }

  emitClueBoardUpdated(campaignId: string, event: ClueBoardUpdatedEvent): void {
    if (!this.server) {
      return;
    }
    this.server.to(campaignRoom(campaignId)).emit('clue-board:updated', event);
  }

  revokeUserFromCampaign(
    campaignId: string,
    userId: string,
    reason: SessionRevocationReason = 'removed',
  ): void {
    if (!this.server) {
      return;
    }
    const room = campaignUserRoom(campaignId, userId);
    this.server.to(room).emit('session:revoked', {
      campaignId,
      userId,
      reason,
    });
    this.disconnectRoomSoon(room);
  }

  revokeCampaign(
    campaignId: string,
    reason: SessionRevocationReason = 'campaign-deleted',
  ): void {
    if (!this.server) {
      return;
    }
    const room = campaignRoom(campaignId);
    this.server.to(room).emit('session:revoked', { campaignId, reason });
    this.disconnectRoomSoon(room);
  }

  revokeUser(userId: string, reason: SessionRevocationReason = 'logout'): void {
    if (!this.server) {
      return;
    }
    const room = userRoom(userId);
    this.server.to(room).emit('session:revoked', { userId, reason });
    this.disconnectRoomSoon(room);
  }

  private disconnectRoomSoon(room: string): void {
    const server = this.server;
    if (!server) {
      return;
    }
    this.revocationRoomSequence += 1;
    const revocationRoom = `revocation:${this.revocationRoomSequence}`;
    const roomsToLeave = new Set<string>();
    let hasTargetSockets = false;
    for (const socket of server.sockets.values()) {
      if (!socket.rooms.has(room)) {
        continue;
      }
      hasTargetSockets = true;
      for (const socketRoom of socket.rooms) {
        if (socketRoom !== socket.id) {
          roomsToLeave.add(socketRoom);
        }
      }
    }
    if (!hasTargetSockets) {
      return;
    }
    server.in(room).socketsJoin(revocationRoom);
    server.in(room).socketsLeave([...roomsToLeave]);
    // Let the revocation packet reach clients before tearing down transports
    // while targets are already detached from every broadcast room.
    const timer = setTimeout(() => {
      server.in(revocationRoom).disconnectSockets(true);
    }, REVOKE_DISCONNECT_DELAY_MS);
    timer.unref();
  }
}
