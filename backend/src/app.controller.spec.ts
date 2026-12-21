import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from './prisma/prisma.service.js';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';

describe('AppController', () => {
  let appController: AppController;
  const mockPrisma = {
    $queryRaw: vi.fn().mockResolvedValue([{ '?column?': 1 }]),
  };

  beforeEach(async () => {
    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [
        AppService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    appController = app.get<AppController>(AppController);
  });

  it('should return "Hello World!"', () => {
    expect(appController.getHello()).toBe('Hello World!');
  });

  it('should return health status ok', async () => {
    const res = await appController.getHealth();
    expect(res.status).toBe('ok');
    expect(res.database).toBe('connected');
    expect(mockPrisma.$queryRaw).toHaveBeenCalledTimes(1);
  });
});
