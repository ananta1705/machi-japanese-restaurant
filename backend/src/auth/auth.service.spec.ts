import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuthService } from './auth.service.js';

describe('AuthService', () => {
  let service: AuthService;
  const mockPrisma = {
    user: {
      findUnique: vi.fn(),
      create: vi.fn(),
    },
  };
  const mockJwt = {
    signAsync: vi.fn().mockResolvedValue('signed-jwt-token'),
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: JwtService, useValue: mockJwt },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  it('registers a new CUSTOMER user and returns a JWT token', async () => {
    mockPrisma.user.findUnique.mockResolvedValue(null);
    mockPrisma.user.create.mockResolvedValue({
      id: 10,
      name: 'Raka',
      email: 'raka@example.com',
      role: 'CUSTOMER',
      createdAt: new Date(),
    });

    const result = await service.register({
      name: 'Raka',
      email: 'Raka@Example.com',
      password: 'Password123',
    });

    expect(result.accessToken).toBe('signed-jwt-token');
    expect(result.user.role).toBe('CUSTOMER');
  });

  it('throws ConflictException on duplicate email registration', async () => {
    mockPrisma.user.findUnique.mockResolvedValue({ id: 1 });

    await expect(
      service.register({
        name: 'Dup',
        email: 'admin@machi.id',
        password: 'Password123',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('throws UnauthorizedException on wrong password', async () => {
    const hash = await bcrypt.hash('CorrectPass123', 10);
    mockPrisma.user.findUnique.mockResolvedValue({
      id: 1,
      name: 'Admin',
      email: 'admin@machi.id',
      passwordHash: hash,
      role: 'ADMIN',
      createdAt: new Date(),
    });

    await expect(
      service.login({ email: 'admin@machi.id', password: 'WrongPassword' }),
    ).rejects.toThrow(UnauthorizedException);
  });
});
