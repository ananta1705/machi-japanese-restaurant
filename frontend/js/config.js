/**
 * MACHI Japanese Restaurant - API Base URL Configuration
 * Automatically uses local NestJS backend on localhost/127.0.0.1,
 * and falls back to the Render production URL when deployed (e.g. Vercel).
 */
(function () {
  const host = window.location.hostname;
  const isLocal = host === 'localhost' || host === '127.0.0.1';
  const rawProdUrl =
    window.MACHI_PROD_API_URL || 'https://machi-backend.onrender.com';
  const prodUrl = rawProdUrl.trim().replace(/\/+$/, '');

  window.MACHI_IS_LOCAL = isLocal;
  window.MACHI_API_BASE = isLocal ? `http://${host}:3000` : prodUrl;
})();
