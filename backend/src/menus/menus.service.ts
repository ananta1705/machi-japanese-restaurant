import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateMenuDto } from './dto/create-menu.dto.js';
import { UpdateMenuDto } from './dto/update-menu.dto.js';
import { Menu } from './entities/menu.entity.js';

@Injectable()
export class MenusService {
  constructor(private readonly prisma: PrismaService) {}

  private async ensureUniqueName(
    name: string,
    excludeId?: number,
  ): Promise<void> {
    const existing = await this.prisma.menu.findFirst({
      where: {
        name: {
          equals: name.trim(),
          mode: 'insensitive',
        },
        ...(excludeId !== undefined ? { id: { not: excludeId } } : {}),
      },
    });

    if (existing) {
      throw new ConflictException(
        `Menu dengan nama "${name.trim()}" sudah terdaftar.`,
      );
    }
  }

  async create(createMenuDto: CreateMenuDto): Promise<Menu> {
    await this.ensureUniqueName(createMenuDto.name);

    try {
      return await this.prisma.menu.create({
        data: {
          name: createMenuDto.name.trim(),
          description: createMenuDto.description.trim(),
          price: createMenuDto.price,
          category: createMenuDto.category,
          imageUrl: createMenuDto.imageUrl?.trim() || null,
          isAvailable: createMenuDto.isAvailable ?? true,
        },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          `Menu dengan nama "${createMenuDto.name.trim()}" sudah terdaftar.`,
        );
      }
      throw error;
    }
  }

  async findAll(): Promise<Menu[]> {
    return this.prisma.menu.findMany({
      orderBy: { id: 'asc' },
    });
  }

  async findByCategory(category?: string, availableOnly?: boolean): Promise<Menu[]> {
    return this.prisma.menu.findMany({
      where: {
        ...(category ? { category: { equals: category, mode: 'insensitive' } } : {}),
        ...(availableOnly ? { isAvailable: true } : {}),
      },
      orderBy: { id: 'asc' },
    });
  }

  async getStats() {
    const [totalMenus, availableMenus, unavailableMenus, byCategory] =
      await Promise.all([
        this.prisma.menu.count(),
        this.prisma.menu.count({ where: { isAvailable: true } }),
        this.prisma.menu.count({ where: { isAvailable: false } }),
        this.prisma.menu.groupBy({
          by: ['category'],
          _count: { id: true },
          _avg: { price: true },
          orderBy: { category: 'asc' },
        }),
      ]);

    return {
      totalMenus,
      availableMenus,
      unavailableMenus,
      byCategory: byCategory.map((row) => ({
        category: row.category,
        count: row._count.id,
        averagePrice: Math.round(row._avg.price ?? 0),
      })),
    };
  }

  async findOne(id: number): Promise<Menu> {
    const menu = await this.prisma.menu.findUnique({
      where: { id },
    });
    if (!menu) {
      throw new NotFoundException(`Menu dengan ID ${id} tidak ditemukan.`);
    }
    return menu;
  }

  async update(id: number, updateMenuDto: UpdateMenuDto): Promise<Menu> {
    await this.findOne(id);

    if (updateMenuDto.name !== undefined) {
      await this.ensureUniqueName(updateMenuDto.name, id);
    }

    return this.prisma.menu.update({
      where: { id },
      data: {
        ...(updateMenuDto.name !== undefined
          ? { name: updateMenuDto.name.trim() }
          : {}),
        ...(updateMenuDto.description !== undefined
          ? { description: updateMenuDto.description.trim() }
          : {}),
        ...(updateMenuDto.price !== undefined
          ? { price: updateMenuDto.price }
          : {}),
        ...(updateMenuDto.category !== undefined
          ? { category: updateMenuDto.category }
          : {}),
        ...(updateMenuDto.imageUrl !== undefined
          ? { imageUrl: updateMenuDto.imageUrl.trim() || null }
          : {}),
        ...(updateMenuDto.isAvailable !== undefined
          ? { isAvailable: updateMenuDto.isAvailable }
          : {}),
      },
    });
  }

  async remove(id: number): Promise<{ message: string; data: Menu }> {
    const existing = await this.findOne(id);

    await this.prisma.menu.delete({
      where: { id },
    });

    return {
      message: `Menu dengan ID ${id} berhasil dihapus.`,
      data: existing,
    };
  }
}
