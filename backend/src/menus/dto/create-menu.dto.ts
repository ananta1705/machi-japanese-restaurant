import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min,
  MinLength,
} from 'class-validator';
import { SanitizeText } from '../../common/decorators/sanitize-text.decorator.js';

export const MENU_CATEGORIES = [
  'Ramen',
  'Sushi',
  'Donburi',
  'Matcha',
  'Minuman',
  'Sampingan',
  'Dessert',
] as const;

export class CreateMenuDto {
  @ApiProperty({ example: 'Chicken Katsu Don' })
  @SanitizeText()
  @IsString({ message: 'Nama menu harus berupa teks.' })
  @IsNotEmpty({ message: 'Nama menu tidak boleh kosong.' })
  @MinLength(3, { message: 'Nama menu minimal 3 karakter.' })
  name: string;

  @ApiProperty({
    example: 'Nasi hangat Jepang dengan ayam katsu renyah dan saus tare.',
  })
  @SanitizeText()
  @IsString({ message: 'Deskripsi menu harus berupa teks.' })
  @IsNotEmpty({ message: 'Deskripsi menu tidak boleh kosong.' })
  @MinLength(10, { message: 'Deskripsi menu minimal 10 karakter.' })
  description: string;

  @ApiProperty({ example: 45000, minimum: 1000 })
  @Type(() => Number)
  @IsNumber({}, { message: 'Harga menu harus berupa angka.' })
  @Min(1000, { message: 'Harga menu minimal Rp 1.000.' })
  price: number;

  @ApiProperty({ enum: MENU_CATEGORIES, example: 'Donburi' })
  @SanitizeText()
  @IsString({ message: 'Kategori menu harus berupa teks.' })
  @IsIn(MENU_CATEGORIES, {
    message: `Kategori harus salah satu dari: ${MENU_CATEGORIES.join(', ')}.`,
  })
  category: string;

  @ApiPropertyOptional({ example: './assets/images/donburi/katsu.png' })
  @IsOptional()
  @SanitizeText()
  @IsString({ message: 'URL gambar harus berupa teks.' })
  imageUrl?: string;

  @ApiPropertyOptional({ example: true, default: true })
  @IsOptional()
  @IsBoolean({ message: 'Status ketersediaan harus berupa boolean.' })
  isAvailable?: boolean;
}
