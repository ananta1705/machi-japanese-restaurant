import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { AiService } from './ai.service.js';
import { GenerateMenuDraftDto } from './dto/generate-menu-draft.dto.js';
import { RecommendMenuDto } from './dto/recommend-menu.dto.js';

@ApiTags('AI')
@Controller('ai')
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Post('menu-draft')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  @ApiBearerAuth()
  @ApiOperation({
    summary:
      'Ubah teks bebas ide menu menjadi draf form terstruktur (khusus ADMIN, human-in-the-loop)',
  })
  generateMenuDraft(@Body() dto: GenerateMenuDraftDto) {
    return this.aiService.generateMenuDraft(dto);
  }

  @Post('recommend')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Minta rekomendasi menu berbasis LLM (Groq/Gemini) dari katalog PostgreSQL aktif',
  })
  recommend(@Body() dto: RecommendMenuDto) {
    return this.aiService.recommend(dto);
  }
}
