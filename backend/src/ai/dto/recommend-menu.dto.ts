import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { SanitizeText } from '../../common/decorators/sanitize-text.decorator.js';

export class RecommendMenuDto {
  @ApiProperty({
    example: 'Ramen kuah gurih tidak terlalu pedas di bawah 60 ribu',
  })
  @SanitizeText()
  @IsString({ message: 'Pertanyaan harus berupa teks.' })
  @IsNotEmpty({ message: 'Pertanyaan tidak boleh kosong.' })
  @MinLength(3, { message: 'Pertanyaan minimal 3 karakter.' })
  @MaxLength(300, { message: 'Pertanyaan maksimal 300 karakter.' })
  prompt: string;

  @ApiPropertyOptional({ example: 60000, minimum: 10000 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'Budget harus berupa angka.' })
  @Min(10000, { message: 'Budget minimal Rp 10.000.' })
  budget?: number;

  @ApiPropertyOptional({ example: 'Ramen' })
  @IsOptional()
  @SanitizeText()
  @IsString({ message: 'Kategori harus berupa teks.' })
  category?: string;
}
