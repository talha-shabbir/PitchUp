import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { AdminService } from './admin.service';
import { AccountStatus } from '../../generated/prisma/enums';

describe('AdminService', () => {
  let service: AdminService;
  let prisma: any;

  beforeEach(() => {
    prisma = {
      user: {
        findUnique: jest.fn(),
        findMany: jest.fn(),
        count: jest.fn(),
        update: jest.fn(),
      },
      team: {
        findUnique: jest.fn(),
        findMany: jest.fn(),
        count: jest.fn(),
        update: jest.fn(),
        groupBy: jest.fn(),
      },
      matchRequest: {
        findUnique: jest.fn(),
        findMany: jest.fn(),
        count: jest.fn(),
        update: jest.fn(),
        groupBy: jest.fn(),
      },
      match: {
        findUnique: jest.fn(),
        findMany: jest.fn(),
        count: jest.fn(),
        update: jest.fn(),
      },
    };
    service = new AdminService(prisma);
  });

  describe('updateUserStatus', () => {
    it('blocks an admin from changing their own status', async () => {
      await expect(
        service.updateUserStatus('admin-1', AccountStatus.SUSPENDED, 'admin-1'),
      ).rejects.toThrow(BadRequestException);
    });

    it('blocks suspending another administrator', async () => {
      prisma.user.findUnique.mockResolvedValue({
        id: 'admin-2',
        isAdmin: true,
        status: AccountStatus.ACTIVE,
      });

      await expect(
        service.updateUserStatus('admin-2', AccountStatus.SUSPENDED, 'admin-1'),
      ).rejects.toThrow(ForbiddenException);
    });

    it('suspends a normal active user', async () => {
      prisma.user.findUnique.mockResolvedValue({
        id: 'user-1',
        isAdmin: false,
        status: AccountStatus.ACTIVE,
      });
      prisma.user.update.mockResolvedValue({
        id: 'user-1',
        status: AccountStatus.SUSPENDED,
      });

      const res = await service.updateUserStatus(
        'user-1',
        AccountStatus.SUSPENDED,
        'admin-1',
      );
      expect(res.status).toBe(AccountStatus.SUSPENDED);
      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 'user-1' },
        data: { status: AccountStatus.SUSPENDED },
        select: expect.any(Object),
      });
    });
  });

  describe('updateTeamStatus', () => {
    it('throws NotFoundException if team does not exist', async () => {
      prisma.team.findUnique.mockResolvedValue(null);
      await expect(
        service.updateTeamStatus('t-none', AccountStatus.SUSPENDED),
      ).rejects.toThrow(NotFoundException);
    });

    it('updates team status successfully', async () => {
      prisma.team.findUnique.mockResolvedValue({ id: 't-1' });
      prisma.team.update.mockResolvedValue({
        id: 't-1',
        status: AccountStatus.SUSPENDED,
      });

      const res = await service.updateTeamStatus(
        't-1',
        AccountStatus.SUSPENDED,
      );
      expect(res.status).toBe(AccountStatus.SUSPENDED);
    });
  });

  describe('closeMatchRequest', () => {
    it('throws NotFoundException if match request does not exist', async () => {
      prisma.matchRequest.findUnique.mockResolvedValue(null);
      await expect(service.closeMatchRequest('req-none')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('closes match request successfully', async () => {
      prisma.matchRequest.findUnique.mockResolvedValue({ id: 'req-1' });
      prisma.matchRequest.update.mockResolvedValue({
        id: 'req-1',
        status: 'CLOSED',
      });

      const res = await service.closeMatchRequest('req-1');
      expect(res.status).toBe('CLOSED');
    });
  });

  describe('cancelMatch', () => {
    it('throws NotFoundException if match does not exist', async () => {
      prisma.match.findUnique.mockResolvedValue(null);
      await expect(service.cancelMatch('m-none')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('throws BadRequestException if match is already CANCELLED', async () => {
      prisma.match.findUnique.mockResolvedValue({
        id: 'm-1',
        status: 'CANCELLED',
      });
      await expect(service.cancelMatch('m-1')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('throws BadRequestException if match is COMPLETED', async () => {
      prisma.match.findUnique.mockResolvedValue({
        id: 'm-1',
        status: 'COMPLETED',
      });
      await expect(service.cancelMatch('m-1')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('cancels confirmed match successfully', async () => {
      prisma.match.findUnique.mockResolvedValue({
        id: 'm-1',
        status: 'CONFIRMED',
      });
      prisma.match.update.mockResolvedValue({
        id: 'm-1',
        status: 'CANCELLED',
      });

      const res = await service.cancelMatch('m-1');
      expect(res.status).toBe('CANCELLED');
    });
  });
});
