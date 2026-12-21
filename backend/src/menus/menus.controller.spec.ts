import { Test, TestingModule } from '@nestjs/testing';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { MenusController } from './menus.controller.js';
import { MenusService } from './menus.service.js';

describe('MenusController', () => {
  let controller: MenusController;
  const mockMenusService = {
    create: vi.fn(),
    findAll: vi.fn().mockResolvedValue([]),
    getStats: vi.fn().mockResolvedValue({ totalMenus: 0 }),
    findOne: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [MenusController],
      providers: [{ provide: MenusService, useValue: mockMenusService }],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<MenusController>(MenusController);
  });

  it('should be defined and delegate findAll', async () => {
    expect(controller).toBeDefined();
    await controller.findAll();
    expect(mockMenusService.findAll).toHaveBeenCalledTimes(1);
  });
});
