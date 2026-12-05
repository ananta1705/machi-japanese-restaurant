import 'dotenv/config';
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';

describe('Machi Menus API + Prisma PostgreSQL (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('GET /menus mengembalikan daftar menu dari PostgreSQL', async () => {
    const res = await request(app.getHttpServer()).get('/menus').expect(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBeGreaterThanOrEqual(4);
    expect(res.body[0]).toHaveProperty('name', 'Signature Tonkotsu Ramen');
  });

  it('GET /menus/stats mengembalikan statistik count & groupBy dari Prisma', async () => {
    const res = await request(app.getHttpServer()).get('/menus/stats').expect(200);
    expect(res.body).toHaveProperty('totalMenus');
    expect(res.body).toHaveProperty('availableMenus');
    expect(res.body).toHaveProperty('unavailableMenus');
    expect(Array.isArray(res.body.byCategory)).toBe(true);
  });

  it('GET /menus/:id mengembalikan detail menu dan 404 jika tidak ada', async () => {
    const res = await request(app.getHttpServer()).get('/menus/1').expect(200);
    expect(res.body.id).toBe(1);

    await request(app.getHttpServer()).get('/menus/999999').expect(404);
  });

  it('POST, PATCH, DELETE /menus berjalan permanen di PostgreSQL + validasi 400 & 409', async () => {
    const uniqueName = `E2E Test Ramen ${Date.now()}`;

    // POST -> 201 Created
    const createRes = await request(app.getHttpServer())
      .post('/menus')
      .send({
        name: uniqueName,
        description: 'Paduan tiga miso Hokkaido dengan minyak bawang putih hitam aromatik.',
        price: 64000,
        category: 'Ramen',
      })
      .expect(201);

    const createdId = createRes.body.id;
    expect(createdId).toBeGreaterThan(0);
    expect(createRes.body.isAvailable).toBe(true);

    // Duplikat nama -> 409 ConflictException
    await request(app.getHttpServer())
      .post('/menus')
      .send({
        name: uniqueName.toLowerCase(),
        description: 'Deskripsi valid minimal sepuluh karakter.',
        price: 64000,
        category: 'Ramen',
      })
      .expect(409);

    // DTO tidak valid -> 400 BadRequestException
    await request(app.getHttpServer())
      .post('/menus')
      .send({
        name: 'AB',
        description: 'Pendek',
        price: 500,
        category: 'Pizza',
        extraField: 'should be rejected',
      })
      .expect(400);

    // PATCH -> 200 OK
    const patchRes = await request(app.getHttpServer())
      .patch(`/menus/${createdId}`)
      .send({ price: 68000, isAvailable: false })
      .expect(200);

    expect(patchRes.body.price).toBe(68000);
    expect(patchRes.body.isAvailable).toBe(false);

    // DELETE -> 200 OK, lalu GET -> 404 NotFoundException
    await request(app.getHttpServer()).delete(`/menus/${createdId}`).expect(200);
    await request(app.getHttpServer()).get(`/menus/${createdId}`).expect(404);
  });
});
