import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsString } from 'class-validator';
import { SanitizeText } from '../../common/decorators/sanitize-text.decorator.js';

export class LoginDto {
  @ApiProperty({ example: 'admin@machi.id' })
  @SanitizeText()
  @IsEmail({}, { message: 'Format email tidak valid.' })
  email: string;

  @ApiProperty({ example: 'AdminMachi123!' })
  @IsString({ message: 'Password harus berupa teks.' })
  @IsNotEmpty({ message: 'Password wajib diisi.' })
  password: string;
}
