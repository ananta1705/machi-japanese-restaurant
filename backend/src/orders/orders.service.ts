import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateOrderDto, UpdateOrderStatusDto } from './dto/create-order.dto.js';

@Injectable()
export class OrdersService {
  constructor(private readonly prisma: PrismaService) {}

  async create(createOrderDto: CreateOrderDto) {
    const itemsData = createOrderDto.items.map((item) => ({
      name: item.name.trim(),
      price: item.price,
      qty: item.qty,
      subtotal: item.price * item.qty,
    }));

    const totalAmount = itemsData.reduce((sum, item) => sum + item.subtotal, 0);
    const uniqueCode = `MCH-${Date.now().toString(36).toUpperCase().slice(-5)}${Math.floor(10 + Math.random() * 89)}`;

    return this.prisma.order.create({
      data: {
        orderCode: uniqueCode,
        customerName: createOrderDto.customerName.trim(),
        phone: createOrderDto.phone.trim(),
        method: createOrderDto.method,
        tableNo: createOrderDto.tableNo?.trim() || null,
        address: createOrderDto.address?.trim() || null,
        paymentMethod: createOrderDto.paymentMethod.trim(),
        notes: createOrderDto.notes?.trim() || null,
        totalAmount,
        status: 'DIPROSES',
        items: {
          create: itemsData,
        },
      },
      include: { items: true },
    });
  }

  async findAll() {
    return this.prisma.order.findMany({
      include: { items: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: number) {
    const order = await this.prisma.order.findUnique({
      where: { id },
      include: { items: true },
    });
    if (!order) {
      throw new NotFoundException(`Pesanan dengan ID ${id} tidak ditemukan.`);
    }
    return order;
  }

  async updateStatus(id: number, dto: UpdateOrderStatusDto) {
    await this.findOne(id);
    return this.prisma.order.update({
      where: { id },
      data: { status: dto.status },
      include: { items: true },
    });
  }

  async remove(id: number) {
    const existing = await this.findOne(id);
    await this.prisma.order.delete({ where: { id } });
    return {
      message: `Pesanan dengan ID ${id} berhasil dihapus.`,
      data: existing,
    };
  }
}
