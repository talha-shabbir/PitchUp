import { Test, TestingModule } from '@nestjs/testing';
import { MatchRequestController } from './match-request.controller';

describe('MatchRequestController', () => {
  let controller: MatchRequestController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [MatchRequestController],
    }).compile();

    controller = module.get<MatchRequestController>(MatchRequestController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
