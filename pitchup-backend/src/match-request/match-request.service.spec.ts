import { Test, TestingModule } from '@nestjs/testing';
import { MatchRequestService } from './match-request.service';
import { NotificationService } from '../notification/notification.service';
import { PrismaService } from '../prisma/prisma.service';

describe('MatchRequestService', () => {
  let service: MatchRequestService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MatchRequestService,
        { provide: PrismaService, useValue: {} },
        { provide: NotificationService, useValue: {} },
      ],
    }).compile();

    service = module.get<MatchRequestService>(MatchRequestService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
