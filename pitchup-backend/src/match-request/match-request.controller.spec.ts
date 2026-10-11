import { Test, TestingModule } from '@nestjs/testing';
import { MatchRequestController } from './match-request.controller';
import { MatchRequestService } from './match-request.service';

describe('MatchRequestController', () => {
  let controller: MatchRequestController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [MatchRequestController],
      providers: [{ provide: MatchRequestService, useValue: {} }],
    }).compile();

    controller = module.get<MatchRequestController>(MatchRequestController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
