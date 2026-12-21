import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { CreateMenuDto } from './dto/create-menu.dto.js';
import { UpdateMenuDto } from './dto/update-menu.dto.js';
import { MenusService } from './menus.service.js';

@ApiTags('Menus')
@Controller('menus')
export class MenusController {
  constructor(private readonly menusService: MenusService) {}

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Tambah menu baru (khusus ADMIN)' })
  create(@Body() createMenuDto: CreateMenuDto) {
    return this.menusService.create(createMenuDto);
  }

  @Get()
  @ApiOperation({ summary: 'Ambil daftar menu (mendukung filter opsional)' })
  @ApiQuery({ name: 'category', required: false, example: 'Ramen' })
  @ApiQuery({ name: 'search', required: false, example: 'tonkotsu' })
  @ApiQuery({ name: 'available', required: false, example: 'true' })
  findAll(
    @Query('category') category?: string,
    @Query('search') search?: string,
    @Query('available') available?: string,
  ) {
    const availableFlag =
      available === 'true' ? true : available === 'false' ? false : undefined;
    return this.menusService.findAll(category, search, availableFlag);
  }

  @Get('stats')
  @ApiOperation({ summary: 'Statistik katalog menu (count & groupBy Prisma)' })
  getStats() {
    return this.menusService.getStats();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Ambil detail satu menu berdasarkan ID' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.menusService.findOne(id);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Perbarui data menu berdasarkan ID (khusus ADMIN)' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateMenuDto: UpdateMenuDto,
  ) {
    return this.menusService.update(id, updateMenuDto);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Hapus menu berdasarkan ID (khusus ADMIN)' })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.menusService.remove(id);
  }
}
