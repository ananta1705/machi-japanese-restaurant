import 'dotenv/config';
import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import compression from 'compression';
import helmetModule from 'helmet';
import { AppModule } from './app.module.js';
import {
  getAllowedCorsOrigins,
  getFrontendUrls,
  getServerPort,
} from './common/config/env.config.js';
import { AllExceptionsFilter } from './common/filters/http-exception.filter.js';

async function bootstrap() {
  const logger = new Logger('Bootstrap');
  const app = await NestFactory.create(AppModule);

  const createHelmet = (
    typeof helmetModule === 'function'
      ? helmetModule
      : (
          helmetModule as unknown as {
            default: (opts?: Record<string, unknown>) => unknown;
          }
        ).default
  ) as (opts?: Record<string, unknown>) => Parameters<typeof app.use>[0];

  app.use(
    createHelmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );
  app.use(compression());

  const allowedOrigins = getAllowedCorsOrigins();
  if (
    process.env.NODE_ENV === 'production' &&
    getFrontendUrls().length === 0
  ) {
    logger.warn(
      'FRONTEND_URL belum diatur di environment production. Request lintas origin dari browser akan diblokir CORS.',
    );
  }

  app.enableCors({
    origin: allowedOrigins,
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Accept', 'Authorization'],
    optionsSuccessStatus: 204,
  });

  app.useGlobalFilters(new AllExceptionsFilter());

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const swaggerConfig = new DocumentBuilder()
    .setTitle('MACHI Japanese Restaurant API')
    .setDescription(
      'RESTful API NestJS + Prisma PostgreSQL + JWT Auth + LLM AI (Pekan 13 & 14)',
    )
    .setVersion('2.0')
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api-docs', app, document);

  const port = getServerPort();
  await app.listen(port, '0.0.0.0');
  logger.log(`MACHI API aktif di port ${port} (env: ${process.env.NODE_ENV || 'development'})`);
}
void bootstrap();
