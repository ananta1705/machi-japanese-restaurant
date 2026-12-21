import { ConflictException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service.js';
import { MenusService } from './menus.service.js';

describe('MenusService', () => {
  let service: MenusService;
  const sampleMenu = {
    id: 1,
    name: 'Signature Tonkotsu Ramen',
    description: 'Kaldu kolagen 18 jam dengan chashu bakar.',
    price: 58000,
    category: 'Ramen',
    imageUrl: null,
    isAvailable: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const mockPrisma = {
    menu: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
      count: vi.fn(),
      groupBy: vi.fn(),
    },
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MenusService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<MenusService>(MenusService);
  });

  it('caches unfiltered findAll calls', async () => {
    mockPrisma.menu.findMany.mockResolvedValue([sampleMenu]);

    const first = await service.findAll();
    const second = await service.findAll();

    expect(first).toEqual([sampleMenu]);
    expect(second).toEqual([sampleMenu]);
    expect(mockPrisma.menu.findMany).toHaveBeenCalledTimes(1);
  });

  it('throws ConflictException when creating duplicate menu name', async () => {
    mockPrisma.menu.findFirst.mockResolvedValue(sampleMenu);

    await expect(
      service.create({
        name: 'Signature Tonkotsu Ramen',
        description: 'Deskripsi valid minimal sepuluh karakter.',
        price: 58000,
        category: 'Ramen',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('throws NotFoundException when menu ID is missing', async () => {
    mockPrisma.menu.findUnique.mockResolvedValue(null);

    await expect(service.findOne(999)).rejects.toThrow(NotFoundException);
  });

  it('computes stats using count and groupBy', async () => {
    mockPrisma.menu.count
      .mockResolvedValueOnce(4)
      .mockResolvedValueOnce(3)
      .mockResolvedValueOnce(1);
    mockPrisma.menu.groupBy.mockResolvedValue([
      { category: 'Ramen', _count: { id: 2 }, _avg: { price: 60000 } },
    ]);

    const stats = await service.getStats();
    expect(stats.totalMenus).toBe(4);
    expect(stats.availableMenus).toBe(3);
    expect(stats.unavailableMenus).toBe(1);
    expect(stats.byCategory[0]).toEqual({
      category: 'Ramen',
      count: 2,
      averagePrice: 60000,
    });
  });
});
