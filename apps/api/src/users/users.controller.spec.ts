import { ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test, TestingModule } from '@nestjs/testing';
import { ROLES_KEY } from '../auth/decorators/roles.decorator';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import { AuthUser } from '../auth/auth.types';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';

describe('UsersController', () => {
  let controller: UsersController;
  let usersService: jest.Mocked<Pick<UsersService, 'getProfile'>>;

  const authUser: AuthUser = {
    id: 'user-1',
    provider: 'google',
    providerSubject: 'google:sub-1',
    email: 'player@loreforge.test',
    shortCode: 'lf-abc123',
    name: 'Player',
    role: 'user',
    plan: 'free',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    deletedAt: null,
    tokenVersion: 0,
  };

  beforeEach(async () => {
    usersService = {
      getProfile: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [UsersController],
      providers: [{ provide: UsersService, useValue: usersService }],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<UsersController>(UsersController);
  });

  describe('getMe', () => {
    it('returns public profile for authenticated user', async () => {
      const profile = {
        id: authUser.id,
        email: authUser.email,
        name: authUser.name,
        shortCode: authUser.shortCode,
        picture: authUser.picture,
        provider: authUser.provider,
        role: authUser.role,
        plan: authUser.plan,
        createdAt: authUser.createdAt,
        updatedAt: authUser.updatedAt,
        deletedAt: authUser.deletedAt,
        lastLoginAt: authUser.lastLoginAt,
      };
      usersService.getProfile.mockResolvedValue(profile);

      const result = await controller.getMe(authUser);
      expect(result).toEqual(profile);
      expect(usersService.getProfile).toHaveBeenCalledWith(authUser.id);
    });
  });

  describe('listUsers access control', () => {
    it('restricts GET /users directory to admin role', () => {
      const reflector = new Reflector();
      const descriptor = Object.getOwnPropertyDescriptor(
        UsersController.prototype,
        'listUsers',
      );
      const handler = descriptor?.value as () => unknown;
      expect(reflector.get<string[]>(ROLES_KEY, handler)).toEqual(['admin']);

      const guard = new RolesGuard(reflector);
      const makeContext = (role: AuthUser['role']) =>
        ({
          getHandler: () => handler,
          getClass: () => UsersController,
          switchToHttp: () => ({
            getRequest: () => ({ user: { ...authUser, role } }),
          }),
        }) as never;

      expect(() => guard.canActivate(makeContext('user'))).toThrow(
        ForbiddenException,
      );
      expect(guard.canActivate(makeContext('admin'))).toBe(true);
    });
  });
});
