import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { SanitizeText } from '../../common/decorators/sanitize-text.decorator.js';

export class CreateOrderItemDto {
  @ApiProperty({ example: 'Signature Tonkotsu Ramen' })
  @SanitizeText()
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ example: 58000, minimum: 0 })
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  price: number;

  @ApiProperty({ example: 1, minimum: 1 })
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  qty: number;
}

export class CreateOrderDto {
  @ApiProperty({ example: 'Raka Pratama' })
  @SanitizeText()
  @IsString({ message: 'Nama pemesan harus berupa teks.' })
  @IsNotEmpty({ message: 'Nama pemesan tidak boleh kosong.' })
  @MinLength(2, { message: 'Nama pemesan minimal 2 karakter.' })
  customerName: string;

  @ApiProperty({ example: '081234567890' })
  @SanitizeText()
  @IsString({ message: 'Nomor telepon/WhatsApp harus berupa teks.' })
  @IsNotEmpty({ message: 'Nomor telepon/WhatsApp wajib diisi.' })
  @MinLength(8, { message: 'Nomor telepon/WhatsApp minimal 8 digit.' })
  phone: string;

  @ApiProperty({ enum: ['meja', 'ambil', 'antar'], example: 'meja' })
  @SanitizeText()
  @IsString()
  @IsIn(['meja', 'ambil', 'antar'], {
    message: 'Metode pengambilan harus meja, ambil, atau antar.',
  })
  method: string;

  @ApiPropertyOptional({ example: 'Meja 04' })
  @IsOptional()
  @SanitizeText()
  @IsString()
  tableNo?: string;

  @ApiPropertyOptional({ example: 'Jl. Senopati No. 88' })
  @IsOptional()
  @SanitizeText()
  @IsString()
  address?: string;

  @ApiProperty({ example: 'QRIS' })
  @SanitizeText()
  @IsString()
  @IsNotEmpty({ message: 'Metode pembayaran wajib dipilih.' })
  paymentMethod: string;

  @ApiPropertyOptional({ example: 'Tidak terlalu pedas' })
  @IsOptional()
  @SanitizeText()
  @IsString()
  notes?: string;

  @ApiProperty({ type: [CreateOrderItemDto] })
  @IsArray({ message: 'Daftar item pesanan harus berupa array.' })
  @ArrayMinSize(1, { message: 'Pesanan minimal berisi 1 menu.' })
  @ValidateNested({ each: true })
  @Type(() => CreateOrderItemDto)
  items: CreateOrderItemDto[];
}

export class UpdateOrderStatusDto {
  @ApiProperty({
    enum: ['DIPROSES', 'SELESAI', 'DIBATALKAN'],
    example: 'SELESAI',
  })
  @IsString()
  @IsIn(['DIPROSES', 'SELESAI', 'DIBATALKAN'], {
    message: 'Status pesanan harus DIPROSES, SELESAI, atau DIBATALKAN.',
  })
  status: 'DIPROSES' | 'SELESAI' | 'DIBATALKAN';
}
