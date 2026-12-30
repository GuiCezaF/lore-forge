import {
  BadRequestException,
  Inject,
  Optional,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { eq, sql } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { AuthUser, GoogleUserInfo } from '../auth/auth.types';
import { UserRecord, PublicUser } from './users.types';
import type { IUserRepository } from '../modules/users/domain/repositories/user.repository.interface';
import { generateShortCode } from './users.utils';
import { DATABASE } from '../database/database.constants';
import type { Database } from '../database/database.types';
import {
  authSessions,
  campaignMembers,
  campaigns,
  characters,
  users,
} from '../database/schema';
import { PlaySessionRealtimeService } from '../play-sessions/play-session-realtime.service';
import { RedisCacheService } from '../cache/redis-cache.service';

@Injectable()
export class UsersService {
  constructor(
    @Inject('IUserRepository')
    private readonly userRepository: IUserRepository,
    @Optional()
    @Inject(DATABASE)
    private readonly db?: Database,
    @Optional()
    private readonly realtime?: PlaySessionRealtimeService,
    @Optional()
    private readonly cache?: RedisCacheService,
  ) {}

  async findPublicById(id: string): Promise<PublicUser> {
    const user = await this.findExistingUserById(id);
    return this.toPublicUser(user);
  }

  async findPublicByShortCode(shortCode: string): Promise<PublicUser> {
    const user = await this.userRepository.findByShortCode(shortCode);
    if (!user || user.deletedAt) {
      throw new NotFoundException('User not found');
    }
    return this.toPublicUser(user);
  }

  async findAuthUserById(id: string): Promise<AuthUser> {
    const user = await this.findExistingUserById(id);
    return this.toAuthUser(user);
  }

  async findAuthUserByProviderSubject(
    providerSubject: string,
  ): Promise<AuthUser | undefined> {
    const user =
      await this.userRepository.findByProviderSubject(providerSubject);
    return user && !user.deletedAt ? this.toAuthUser(user) : undefined;
  }

  async findAllPublicUsers(): Promise<PublicUser[]> {
    const users = await this.userRepository.findAll();
    return users.map((user) => this.toPublicUser(user));
  }

  async upsertGoogleUser(profile: GoogleUserInfo): Promise<AuthUser> {
    const providerSubject = `google:${profile.sub}`;
    const now = new Date().toISOString();
    const existing =
      await this.userRepository.findByProviderSubject(providerSubject);

    if (!existing) {
      const record = await this.createUniqueUserRecord({
        providerSubject,
        email: profile.email,
        name: profile.name,
        picture: profile.picture,
        createdAt: now,
        updatedAt: now,
        lastLoginAt: now,
      });
      await this.userRepository.save(record);
      return this.toAuthUser(record);
    }

    const merged: UserRecord = {
      ...existing,
      email: profile.email,
      name: profile.name,
      picture: profile.picture,
      deletedAt: null,
      updatedAt: now,
      lastLoginAt: now,
    };

    await this.userRepository.save(merged);
    return this.toAuthUser(merged);
  }

  async updateProfile(
    userId: string,
    changes: { name?: string },
  ): Promise<PublicUser> {
    const user = await this.findExistingUserById(userId);
    let name = user.name;
    if (changes.name !== undefined) {
      if (typeof changes.name !== 'string') {
        throw new BadRequestException('Informe um nome válido.');
      }
      const trimmedName = changes.name.trim();
      if (!trimmedName || trimmedName.length > 120) {
        throw new BadRequestException('Informe um nome válido.');
      }
      name = trimmedName;
    }
    const updated: UserRecord = {
      ...user,
      name,
      updatedAt: new Date().toISOString(),
    };
    await this.userRepository.save(updated);
    return this.toPublicUser(updated);
  }

  async deleteAccount(userId: string): Promise<void> {
    const user = await this.findExistingUserById(userId);
    const now = new Date().toISOString();
    if (!this.db) {
      await this.userRepository.softDelete(user.id, now);
      this.realtime?.revokeUser(user.id, 'account-deleted');
      await this.invalidateDeletedAccountCaches(user.id);
      return;
    }
    let affectedCampaignMemberIds: string[] = [];
    await this.db.transaction(async (trx) => {
      const ownedMemberRows = await trx
        .select({ userId: campaignMembers.userId })
        .from(campaignMembers)
        .innerJoin(campaigns, eq(campaigns.id, campaignMembers.campaignId))
        .where(eq(campaigns.ownerUserId, user.id));
      affectedCampaignMemberIds = ownedMemberRows.map((row) => row.userId);
      await trx
        .update(users)
        .set({
          deletedAt: now,
          updatedAt: now,
          tokenVersion: sql`${users.tokenVersion} + 1`,
        })
        .where(eq(users.id, user.id));
      await trx.execute(
        sql`DELETE FROM campaign_spectator_access USING campaigns WHERE campaign_spectator_access.campaign_id = campaigns.id AND campaigns.owner_user_id = ${user.id}`,
      );
      await trx
        .update(campaigns)
        .set({ ownerUserId: null })
        .where(eq(campaigns.ownerUserId, user.id));
      await trx
        .delete(campaignMembers)
        .where(eq(campaignMembers.userId, user.id));
      await trx
        .update(characters)
        .set({
          frozenAt: now,
          updatedAt: now,
        })
        .where(eq(characters.ownerUserId, user.id));
      await trx
        .update(authSessions)
        .set({
          revokedAt: now,
        })
        .where(eq(authSessions.userId, user.id));
    });
    this.realtime?.revokeUser(user.id, 'account-deleted');
    await this.invalidateDeletedAccountCaches(
      user.id,
      affectedCampaignMemberIds,
    );
  }

  private async invalidateDeletedAccountCaches(
    userId: string,
    affectedCampaignMemberIds: string[] = [],
  ): Promise<void> {
    if (!this.cache) {
      return;
    }
    await Promise.all([
      this.cache.invalidateCampaignsList([
        userId,
        ...affectedCampaignMemberIds,
      ]),
      this.cache.invalidateItemsList([userId]),
      this.cache.invalidateMonstersList([userId]),
      this.cache.invalidateCharactersList([userId]),
      this.cache.invalidateNpcsList([userId]),
    ]);
  }

  async updateLoginMetadata(userId: string): Promise<AuthUser> {
    const user = await this.findExistingUserById(userId);
    const updated: UserRecord = {
      ...user,
      lastLoginAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    await this.userRepository.save(updated);
    return this.toAuthUser(updated);
  }

  async invalidateAccessTokens(userId: string): Promise<void> {
    await this.userRepository.incrementTokenVersion(userId);
  }

  async getProfile(userId: string): Promise<PublicUser> {
    return this.findPublicById(userId);
  }

  private async findExistingUserById(id: string): Promise<UserRecord> {
    const user = await this.userRepository.findById(id);
    if (!user) {
      throw new NotFoundException('User not found');
    }
    if (user.deletedAt) {
      throw new UnauthorizedException('User account deleted');
    }
    return user;
  }

  private async createUniqueUserRecord(options: {
    providerSubject: string;
    email: string;
    name: string;
    picture?: string;
    createdAt: string;
    updatedAt: string;
    lastLoginAt: string;
  }): Promise<UserRecord> {
    let shortCode = generateShortCode();

    while (await this.userRepository.findByShortCode(shortCode)) {
      shortCode = generateShortCode();
    }

    return {
      id: randomUUID(),
      provider: 'google',
      providerSubject: options.providerSubject,
      email: options.email,
      shortCode,
      name: options.name,
      picture: options.picture,
      role: 'user',
      plan: 'free',
      createdAt: options.createdAt,
      updatedAt: options.updatedAt,
      lastLoginAt: options.lastLoginAt,
      tokenVersion: 0,
      deletedAt: null,
    };
  }

  private toPublicUser(user: UserRecord): PublicUser {
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      shortCode: user.shortCode,
      picture: user.picture,
      provider: user.provider,
      role: user.role,
      plan: user.plan,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
      deletedAt: user.deletedAt ?? null,
      lastLoginAt: user.lastLoginAt,
    };
  }

  private toAuthUser(user: UserRecord): AuthUser {
    return {
      ...this.toPublicUser(user),
      providerSubject: user.providerSubject,
      tokenVersion: user.tokenVersion,
    };
  }
}
