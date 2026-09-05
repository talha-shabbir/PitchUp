import { Test, TestingModule } from '@nestjs/testing';
import { MatchRequestService } from './match-request.service';

describe('MatchRequestService', () => {
  let service: MatchRequestService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [MatchRequestService],
    }).compile();

    service = module.get<MatchRequestService>(MatchRequestService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
