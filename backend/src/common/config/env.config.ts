export const LOCAL_ORIGIN_PATTERN = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

const DEV_JWT_SECRET_FALLBACK = 'machi-dev-jwt-secret';
const DEFAULT_PORT = 3000;
const DEFAULT_JWT_EXPIRES_IN = '1d';
const DEFAULT_APP_REFERER = 'http://localhost:5500';

export function getServerPort(): number {
  const raw = process.env.PORT?.trim();
  if (!raw) return DEFAULT_PORT;

  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed <= 0 || parsed > 65535) {
    throw new Error(
      `Nilai PORT tidak valid ("${raw}"). Gunakan angka port bulat antara 1 sampai 65535.`,
    );
  }
  return parsed;
}

export function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET?.trim() || '';
  const isProd = process.env.NODE_ENV === 'production';

  if (isProd) {
    if (!secret || secret.length < 16) {
      throw new Error(
        'JWT_SECRET wajib diatur (minimal 16 karakter) pada environment production.',
      );
    }
    return secret;
  }

  return secret || DEV_JWT_SECRET_FALLBACK;
}

export function getJwtExpiresIn(): string {
  return process.env.JWT_EXPIRES_IN?.trim() || DEFAULT_JWT_EXPIRES_IN;
}

export function getFrontendUrls(): string[] {
  return (process.env.FRONTEND_URL || '')
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

export function getAllowedCorsOrigins(): Array<string | RegExp> {
  const envOrigins = getFrontendUrls();
  const isProd = process.env.NODE_ENV === 'production';
  const allowLocal = !isProd || process.env.ALLOW_LOCAL_ORIGINS === 'true';

  if (allowLocal) {
    return [LOCAL_ORIGIN_PATTERN, ...envOrigins];
  }
  return envOrigins;
}

export function getAppRefererUrl(): string {
  const explicit = process.env.APP_URL?.trim().replace(/\/+$/, '');
  if (explicit) return explicit;

  const firstFrontend = getFrontendUrls()[0];
  if (firstFrontend) return firstFrontend;

  return DEFAULT_APP_REFERER;
}
