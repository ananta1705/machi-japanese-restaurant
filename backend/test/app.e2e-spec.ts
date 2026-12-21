import 'dotenv/config';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';
import { AllExceptionsFilter } from './../src/common/filters/http-exception.filter.js';
import { PrismaService } from './../src/prisma/prisma.service.js';

describe('Machi Full-Stack API (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let adminToken = '';
  let customerToken = '';
  let createdCustomerId: number | null = null;
  let createdMenuId: number | null = null;
  let createdOrderId: number | null = null;

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalFilters(new AllExceptionsFilter());
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );

    const swaggerConfig = new DocumentBuilder()
      .setTitle('MACHI API Test')
      .setVersion('2.0')
      .addBearerAuth()
      .build();
    SwaggerModule.setup(
      'api-docs',
      app,
      SwaggerModule.createDocument(app, swaggerConfig),
    );

    await app.init();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    if (createdOrderId) {
      await prisma.order.deleteMany({ where: { id: createdOrderId } });
    }
    if (createdMenuId) {
      await prisma.menu.deleteMany({ where: { id: createdMenuId } });
    }
    if (createdCustomerId) {
      await prisma.user.deleteMany({ where: { id: createdCustomerId } });
    }
    await app.close();
  });

  it('GET /health returns database connected & Swagger JSON is accessible', async () => {
    const health = await request(app.getHttpServer()).get('/health').expect(200);
    expect(health.body.status).toBe('ok');
    expect(health.body.database).toBe('connected');

    const docs = await request(app.getHttpServer())
      .get('/api-docs-json')
      .expect(200);
    expect(docs.body.paths).toHaveProperty('/menus');
    expect(docs.body.paths).toHaveProperty('/auth/login');
    expect(docs.body.paths).toHaveProperty('/ai/recommend');
    expect(docs.body.paths).toHaveProperty('/ai/menu-draft');
  });

  it('Auth flow: register CUSTOMER, login ADMIN, and guard /auth/profile', async () => {
    await request(app.getHttpServer()).get('/auth/profile').expect(401);

    const testEmail = `e2e-${Date.now()}@machi.test`;
    const reg = await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        name: '<b>Customer E2E</b>',
        email: testEmail,
        password: 'Password123',
      })
      .expect(201);
    customerToken = reg.body.accessToken;
    createdCustomerId = reg.body.user.id;
    expect(reg.body.user.name).toBe('Customer E2E');
    expect(reg.body.user.role).toBe('CUSTOMER');

    const adminLogin = await request(app.getHttpServer())
      .post('/auth/login')
      .send({
        email: 'admin@machi.id',
        password: 'AdminMachi123!',
      })
      .expect(200);
    adminToken = adminLogin.body.accessToken;
    expect(adminLogin.body.user.role).toBe('ADMIN');

    const profile = await request(app.getHttpServer())
      .get('/auth/profile')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(profile.body.email).toBe('admin@machi.id');
  });

  it('Menus RBAC, sanitization, validation (400), conflict (409), CRUD, and stats', async () => {
    const publicList = await request(app.getHttpServer())
      .get('/menus')
      .expect(200);
    expect(Array.isArray(publicList.body)).toBe(true);
    expect(publicList.body.length).toBeGreaterThanOrEqual(4);

    await request(app.getHttpServer()).get('/menus/stats').expect(200);
    await request(app.getHttpServer()).get('/menus/999999').expect(404);

    const payload = {
      name: `<script>alert(1)</script>E2E Ramen ${Date.now()}`,
      description: 'Deskripsi ramen enak dengan kaldu gurih dan mi kenyal.',
      price: 61000,
      category: 'Ramen',
    };

    // Unauthenticated -> 401
    await request(app.getHttpServer()).post('/menus').send(payload).expect(401);

    // CUSTOMER role -> 403
    await request(app.getHttpServer())
      .post('/menus')
      .set('Authorization', `Bearer ${customerToken}`)
      .send(payload)
      .expect(403);

    // ADMIN role -> 201 & sanitized
    const created = await request(app.getHttpServer())
      .post('/menus')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(payload)
      .expect(201);
    createdMenuId = created.body.id;
    expect(created.body.name).not.toContain('<script>');

    // Duplicate -> 409
    await request(app.getHttpServer())
      .post('/menus')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(payload)
      .expect(409);

    // Invalid DTO -> 400
    await request(app.getHttpServer())
      .post('/menus')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'A', description: 'Short', price: 100, category: 'Pizza' })
      .expect(400);

    // PATCH & DELETE as ADMIN
    const patched = await request(app.getHttpServer())
      .patch(`/menus/${createdMenuId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ price: 65000, isAvailable: false })
      .expect(200);
    expect(patched.body.price).toBe(65000);
    expect(patched.body.isAvailable).toBe(false);

    await request(app.getHttpServer())
      .delete(`/menus/${createdMenuId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    await request(app.getHttpServer())
      .get(`/menus/${createdMenuId}`)
      .expect(404);
    createdMenuId = null;
  });

  it('Orders persist in PostgreSQL & GET /orders requires ADMIN JWT', async () => {
    await request(app.getHttpServer()).get('/orders').expect(401);

    const created = await request(app.getHttpServer())
      .post('/orders')
      .send({
        customerName: 'Pembeli E2E',
        phone: '081234567890',
        method: 'meja',
        tableNo: 'Meja 02',
        paymentMethod: 'QRIS',
        items: [{ name: 'Signature Tonkotsu Ramen', price: 58000, qty: 2 }],
      })
      .expect(201);
    createdOrderId = created.body.id;
    expect(created.body.totalAmount).toBe(116000);

    const list = await request(app.getHttpServer())
      .get('/orders')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(list.body.some((o: { id: number }) => o.id === createdOrderId)).toBe(true);

    const updated = await request(app.getHttpServer())
      .patch(`/orders/${createdOrderId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'SELESAI' })
      .expect(200);
    expect(updated.body.status).toBe('SELESAI');
  });

  it('POST /ai/recommend validates input and returns grounded menu recommendations', async () => {
    await request(app.getHttpServer())
      .post('/ai/recommend')
      .send({ prompt: 'a' })
      .expect(400);

    const aiRes = await request(app.getHttpServer())
      .post('/ai/recommend')
      .send({ prompt: 'Ramen gurih tidak terlalu pedas', budget: 65000 })
      .expect(200);
    expect(typeof aiRes.body.reply).toBe('string');
    expect(Array.isArray(aiRes.body.recommendations)).toBe(true);
    expect(aiRes.body.recommendations.length).toBeGreaterThan(0);
  });

  it('POST /ai/menu-draft enforces ADMIN guard, DTO validation (400), and clear error when API key is missing (503)', async () => {
    const validBody = {
      rawText: 'Ramen kuah wijen pedas dengan ayam cincang harga sekitar 62rb',
    };

    // Unauthenticated -> 401
    await request(app.getHttpServer())
      .post('/ai/menu-draft')
      .send(validBody)
      .expect(401);

    // CUSTOMER role -> 403
    await request(app.getHttpServer())
      .post('/ai/menu-draft')
      .set('Authorization', `Bearer ${customerToken}`)
      .send(validBody)
      .expect(403);

    // Invalid DTO -> 400
    await request(app.getHttpServer())
      .post('/ai/menu-draft')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ rawText: 'hi' })
      .expect(400);

    // Missing API key -> 503 with clear message (not 500 crash)
    const savedGroq = process.env.GROQ_API_KEY;
    const savedGemini = process.env.GEMINI_API_KEY;
    const savedOpenRouter = process.env.OPENROUTER_API_KEY;
    try {
      delete process.env.GROQ_API_KEY;
      delete process.env.GEMINI_API_KEY;
      delete process.env.OPENROUTER_API_KEY;

      const missingKeyRes = await request(app.getHttpServer())
        .post('/ai/menu-draft')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(validBody)
        .expect(503);

      expect(typeof missingKeyRes.body.message).toBe('string');
      expect(missingKeyRes.body.message.toLowerCase()).toContain('api key');
    } finally {
      if (savedGroq !== undefined) process.env.GROQ_API_KEY = savedGroq;
      if (savedGemini !== undefined) process.env.GEMINI_API_KEY = savedGemini;
      if (savedOpenRouter !== undefined) {
        process.env.OPENROUTER_API_KEY = savedOpenRouter;
      }
    }
  });
});
