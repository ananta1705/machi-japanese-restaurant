import {
  LOCAL_ORIGIN_PATTERN,
  getAllowedCorsOrigins,
  getAppRefererUrl,
  getJwtSecret,
  getServerPort,
} from './env.config.js';

describe('env.config', () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it('throws when JWT_SECRET is missing or too short in production', () => {
    process.env.NODE_ENV = 'production';
    delete process.env.JWT_SECRET;
    expect(() => getJwtSecret()).toThrow(/JWT_SECRET/);

    process.env.JWT_SECRET = 'short-secret';
    expect(() => getJwtSecret()).toThrow(/JWT_SECRET/);

    process.env.JWT_SECRET = 'very-strong-production-secret-2026';
    expect(getJwtSecret()).toBe('very-strong-production-secret-2026');
  });

  it('uses dev fallback for JWT_SECRET outside production', () => {
    process.env.NODE_ENV = 'development';
    delete process.env.JWT_SECRET;
    expect(getJwtSecret()).toBe('machi-dev-jwt-secret');
  });

  it('parses FRONTEND_URL without trailing slashes and disables localhost in production by default', () => {
    process.env.NODE_ENV = 'production';
    process.env.FRONTEND_URL =
      ' https://machi-app.vercel.app/ , https://admin.machi.id/// ';
    delete process.env.ALLOW_LOCAL_ORIGINS;

    const origins = getAllowedCorsOrigins();
    expect(origins).toEqual([
      'https://machi-app.vercel.app',
      'https://admin.machi.id',
    ]);
    expect(origins).not.toContain(LOCAL_ORIGIN_PATTERN);
    expect(getAppRefererUrl()).toBe('https://machi-app.vercel.app');
  });

  it('allows localhost origins in development or when ALLOW_LOCAL_ORIGINS=true', () => {
    process.env.NODE_ENV = 'production';
    process.env.ALLOW_LOCAL_ORIGINS = 'true';
    process.env.FRONTEND_URL = 'https://machi-app.vercel.app';

    const origins = getAllowedCorsOrigins();
    expect(origins).toContain(LOCAL_ORIGIN_PATTERN);
    expect(origins).toContain('https://machi-app.vercel.app');
  });

  it('validates PORT and defaults to 3000', () => {
    delete process.env.PORT;
    expect(getServerPort()).toBe(3000);

    process.env.PORT = '10000';
    expect(getServerPort()).toBe(10000);

    process.env.PORT = 'invalid-port';
    expect(() => getServerPort()).toThrow(/PORT/);
  });
});
