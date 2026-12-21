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

interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

@Injectable()
export class MenusService {
  private readonly cacheTtlMs = 30_000;
  private readonly cache = new Map<string, CacheEntry<unknown>>();

  constructor(private readonly prisma: PrismaService) {}

  private getFromCache<T>(key: string): T | null {
    const entry = this.cache.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.cache.delete(key);
      return null;
    }
    return entry.data as T;
  }

  private setCache<T>(key: string, data: T): void {
    this.cache.set(key, {
      data,
      expiresAt: Date.now() + this.cacheTtlMs,
    });
  }

  private invalidateCache(): void {
    this.cache.clear();
  }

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
      const created = await this.prisma.menu.create({
        data: {
          name: createMenuDto.name.trim(),
          description: createMenuDto.description.trim(),
          price: createMenuDto.price,
          category: createMenuDto.category,
          imageUrl: createMenuDto.imageUrl?.trim() || null,
          isAvailable: createMenuDto.isAvailable ?? true,
        },
      });
      this.invalidateCache();
      return created;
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

  async findAll(
    category?: string,
    search?: string,
    available?: boolean,
  ): Promise<Menu[]> {
    const hasFilter = Boolean(category || search || available !== undefined);

    if (!hasFilter) {
      const cached = this.getFromCache<Menu[]>('menus:all');
      if (cached) return cached;
    }

    const where: Prisma.MenuWhereInput = {};
    if (category) {
      where.category = { equals: category.trim(), mode: 'insensitive' };
    }
    if (available !== undefined) {
      where.isAvailable = available;
    }
    if (search) {
      const q = search.trim();
      where.OR = [
        { name: { contains: q, mode: 'insensitive' } },
        { description: { contains: q, mode: 'insensitive' } },
      ];
    }

    const menus = await this.prisma.menu.findMany({
      where,
      orderBy: { id: 'asc' },
    });

    if (!hasFilter) {
      this.setCache('menus:all', menus);
    }

    return menus;
  }

  async getStats() {
    const cached = this.getFromCache<{
      totalMenus: number;
      availableMenus: number;
      unavailableMenus: number;
      byCategory: Array<{
        category: string;
        count: number;
        averagePrice: number;
      }>;
    }>('menus:stats');
    if (cached) return cached;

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

    const stats = {
      totalMenus,
      availableMenus,
      unavailableMenus,
      byCategory: byCategory.map((row) => ({
        category: row.category,
        count: row._count.id,
        averagePrice: Math.round(row._avg.price ?? 0),
      })),
    };

    this.setCache('menus:stats', stats);
    return stats;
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

    const updated = await this.prisma.menu.update({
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

    this.invalidateCache();
    return updated;
  }

  async remove(id: number): Promise<{ message: string; data: Menu }> {
    const existing = await this.findOne(id);

    await this.prisma.menu.delete({
      where: { id },
    });

    this.invalidateCache();
    return {
      message: `Menu dengan ID ${id} berhasil dihapus.`,
      data: existing,
    };
  }
}
