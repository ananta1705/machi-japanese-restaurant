import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsString, MinLength } from 'class-validator';
import { SanitizeText } from '../../common/decorators/sanitize-text.decorator.js';

export class RegisterDto {
  @ApiProperty({ example: 'Raka Pratama' })
  @SanitizeText()
  @IsString({ message: 'Nama harus berupa teks.' })
  @IsNotEmpty({ message: 'Nama tidak boleh kosong.' })
  @MinLength(2, { message: 'Nama minimal 2 karakter.' })
  name: string;

  @ApiProperty({ example: 'raka@example.com' })
  @SanitizeText()
  @IsEmail({}, { message: 'Format email tidak valid.' })
  email: string;

  @ApiProperty({ example: 'Rahasia123', minLength: 6 })
  @IsString({ message: 'Password harus berupa teks.' })
  @MinLength(6, { message: 'Password minimal 6 karakter.' })
  password: string;
}
