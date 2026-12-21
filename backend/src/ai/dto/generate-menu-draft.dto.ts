import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';
import { SanitizeText } from '../../common/decorators/sanitize-text.decorator.js';

export class GenerateMenuDraftDto {
  @ApiProperty({
    example:
      'Ramen kuah wijen pedas dengan ayam cincang dan chili oil, harga sekitar 62rb',
    description:
      'Teks bebas catatan/ide menu dari admin yang akan diubah AI menjadi draf form menu terstruktur.',
  })
  @SanitizeText()
  @IsString({ message: 'Teks ide menu harus berupa teks.' })
  @IsNotEmpty({ message: 'Teks ide menu tidak boleh kosong.' })
  @MinLength(5, { message: 'Teks ide menu minimal 5 karakter.' })
  @MaxLength(500, { message: 'Teks ide menu maksimal 500 karakter.' })
  rawText: string;
}
