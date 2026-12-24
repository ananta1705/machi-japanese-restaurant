# LAPORAN TUGAS PERKULIAHAN PEKAN 14
## Deployment Aplikasi Web Full-Stack (MACHI Japanese Restaurant)

- **Nama:** `[ISI_NAMA_LENGKAP]`
- **NIM:** `[ISI_NIM]`
- **Kelas:** `[ISI_KELAS]`
- **Repository GitHub:** https://github.com/ananta1705/machi-japanese-restaurant

> Format pengumpulan: laporan maksimal **5 halaman** (PDF/Word) + tautan proyek aktif. Seluruh URL production sudah aktif dan terverifikasi. Tambahkan tangkapan layar domain publik dan tab Network DevTools pada 2 slot di bawah sebelum mengekspor PDF.

---

## 1. Deploy Proyek

Aplikasi **MACHI Ramen & Matcha** (backend NestJS + Prisma dari pekan 11, diperkaya fitur AI `POST /ai/menu-draft` dan `POST /ai/recommend` pada pekan 13) sudah di-deploy ke lingkungan production pada tiga layanan terpisah (frontend dan backend terpisah di Vercel, basis data terkelola di Neon PostgreSQL). File [`render.yaml`](../render.yaml) tetap disediakan sebagai blueprint alternatif untuk Render.

| Komponen | Platform | Tautan Aktif / Resource | Status Verifikasi |
| :--- | :--- | :--- | :--- |
| **Frontend** | Vercel (Static Hosting, root `frontend/`) | https://machi-frontend.vercel.app | Aktif (`HTTP 200`) |
| **Backend API** | Vercel Functions (`nestjs`, Node 24.x, root `backend/`) | https://machi-backend.vercel.app | Aktif (`HTTP 200`) |
| **Healthcheck** | Vercel Backend (`/health`) | https://machi-backend.vercel.app/health | `{"status":"ok","database":"connected"}` |
| **Swagger Docs** | Vercel Backend (`/api-docs`) | https://machi-backend.vercel.app/api-docs | `/api-docs-json` `HTTP 200` |
| **Basis Data** | Neon PostgreSQL 18 (Singapore) | Project `mute-sea-28618666` (`aws-ap-southeast-1`) | 3 migrasi + seed 4 menu & 1 admin |

*Catatan AI production:* `GEMINI_MODEL=gemini-3.5-flash-lite`, `GROQ_MODEL`, dan `OPENROUTER_MODEL` sudah dikonfigurasi di Vercel; pemilik proyek cukup menambahkan `GEMINI_API_KEY` (atau `GROQ_API_KEY`/`OPENROUTER_API_KEY`) pada dashboard Vercel (`machi-backend` -> Settings -> Environment Variables) lalu Redeploy agar fitur AI live menggunakan key pribadi tanpa pernah tertulis di repositori atau chat.

- `[TEMPEL SCREENSHOT 1: Aplikasi frontend publik https://machi-frontend.vercel.app + fitur AI berjalan di production]`

---

## 2. Audit Konfigurasi (Hard-Coded vs Environment Variable)

Sebelum deploy, dilakukan audit seluruh file `backend/` dan `frontend/`. Nilai hard-coded yang ditemukan dipindahkan ke [`backend/src/common/config/env.config.ts`](../backend/src/common/config/env.config.ts) serta template [`backend/.env.example`](../backend/.env.example):

| Lokasi | Sebelumnya (Hard-Coded) | Sesudah (Environment Variable) |
| :--- | :--- | :--- |
| `auth.module.ts` & `jwt-auth.guard.ts` | Fallback `'machi-dev-jwt-secret'` tanpa validasi production | `getJwtSecret()`: wajib `JWT_SECRET` >= 16 karakter saat `NODE_ENV=production` |
| `main.ts` & `render.yaml` | `PORT: 3000` tetap & `app.listen(port)` default interface | `getServerPort()` membaca `PORT` dinamis + bind `'0.0.0.0'` |
| `prisma/seed.mjs` | `'admin@machi.id'` & `'AdminMachi123!'` langsung di kode | `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` wajib diisi di production |
| `ai.service.ts` (`callOpenRouter`) | `'HTTP-Referer': 'http://localhost:5500'` | `getAppRefererUrl()` membaca `APP_URL` / origin pertama `FRONTEND_URL` |
| `render.yaml` | `GEMINI_MODEL: gemini-2.5-flash` (deprecated `404`) | `gemini-3.5-flash-lite` + `OPENROUTER_API_KEY` & `OPENROUTER_MODEL` |
| `frontend/js/config.js` & `main.js` | URL placeholder Render & pesan error `localhost:3000` | Diarahkan ke `https://machi-backend.vercel.app` & pesan error dinamis `apiBase` |
| `frontend/admin-menu.html` & `.js` | Petunjuk kredensial seed lokal selalu tampil | Disembunyikan otomatis saat `window.MACHI_IS_LOCAL === false` |

### Contoh Kode Sebelum vs Sesudah

**JWT Secret (`backend/src/auth/auth.module.ts` & `jwt-auth.guard.ts`):**
```ts
// SEBELUM
secret: process.env.JWT_SECRET || 'machi-dev-jwt-secret'

// SESUDAH (env.config.ts)
export function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET?.trim() || '';
  if (process.env.NODE_ENV === 'production' && (!secret || secret.length < 16)) {
    throw new Error('JWT_SECRET wajib diatur (minimal 16 karakter) pada environment production.');
  }
  return secret || 'machi-dev-jwt-secret';
}
```

**Admin Seed (`backend/prisma/seed.mjs`):**
```js
// SEBELUM
const adminPasswordHash = await bcrypt.hash('AdminMachi123!', 10);

// SESUDAH
if (isProd && (!envEmail || !envPassword)) {
  throw new Error('ADMIN_EMAIL dan ADMIN_PASSWORD wajib diatur pada environment production.');
}
const adminPasswordHash = await bcrypt.hash(adminConfig.password, 10);
```

### Risiko Bila Nilai Rahasia Tertinggal di Repositori Publik
1. **`JWT_SECRET` lemah/terbuka:** penyerang dapat memalsukan token JWT dengan klaim `role: "ADMIN"` dan mengambil alih penuh endpoint `POST/PATCH/DELETE /menus` maupun `GET /orders`.
2. **Kredensial admin (`seed.mjs`) & connection string database:** bot otomatis memindai GitHub publik dalam hitungan menit, sehingga data dapat dihapus atau dicuri.
3. **API key LLM (`GEMINI_API_KEY` / `GROQ_API_KEY`):** kuota habis dipakai pihak lain dan berpotensi menimbulkan tagihan tak terduga.

---

## 3. Database Production

- **Basis data terkelola:** **Neon PostgreSQL 18** (serverless managed PostgreSQL, region `aws-ap-southeast-1` Singapura) dengan koneksi terenkripsi TLS (`?sslmode=require`) dan connection pooling (`-pooler`) untuk lingkungan serverless Vercel. `DATABASE_URL` disimpan sebagai env bertipe `sensitive` di Vercel.
- **Perbedaan perlakuan migrasi lokal vs production:**

| Aspek | Pengembangan Lokal (`migrate dev`) | Production (`migrate deploy`) |
| :--- | :--- | :--- |
| **Perintah** | `npx prisma migrate dev` | `npx prisma migrate deploy` |
| **Membuat file migrasi baru?** | Ya, otomatis dari diff `schema.prisma` | Tidak, hanya menjalankan SQL migrasi yang sudah di-commit |
| **Shadow database / reset data** | Bisa memakai shadow DB atau menawarkan reset bila drift | Aman (non-interaktif), tidak pernah me-reset data pelanggan |
| **Eksekusi** | Manual oleh developer di laptop | Dijalankan saat build deployment (`npx prisma generate && npx prisma migrate deploy && npm run build`) |

---

## 4. CORS di Aplikasi

Konfigurasi CORS di [`backend/src/main.ts`](../backend/src/main.ts) menggunakan helper `getAllowedCorsOrigins()`:
```ts
app.enableCors({
  origin: getAllowedCorsOrigins(), // hanya FRONTEND_URL di production (tanpa trailing slash)
  credentials: true,
  methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Accept', 'Authorization'],
  optionsSuccessStatus: 204,
});
```
Hasil uji lintas origin dari `https://machi-frontend.vercel.app` ke `https://machi-backend.vercel.app`:
- `GET /menus` -> `HTTP 200`, header `access-control-allow-origin: https://machi-frontend.vercel.app` (4 menu dari Neon).
- `OPTIONS /ai/menu-draft` (preflight JWT) -> `HTTP 204`, header `access-control-allow-origin: https://machi-frontend.vercel.app`, `access-control-allow-headers: Content-Type,Accept,Authorization`.
- Pada `NODE_ENV=production`, pola `localhost`/`127.0.0.1` otomatis dinonaktifkan (`ALLOW_LOCAL_ORIGINS=false`).

- `[TEMPEL SCREENSHOT 2: Tab Network DevTools menunjukkan request lintas origin dari https://machi-frontend.vercel.app ke https://machi-backend.vercel.app status 200 OK tanpa error CORS]`

---

## 5. Laporan Akhir (Kendala Nyata Saat Deploy & Analisis Akar Masalah)

Tiga kendala nyata yang benar-benar ditemukan selama deployment production proyek ini:

1. **`npm ci --include=dev` gagal (`BUILD_UTILS_SPAWN_1`, kategori: `build`)**
   - **Gejala:** deployment pertama `machi-backend` gagal di langkah install dengan pesan `Missing: magicast@0.3.5 from lock file`.
   - **Diagnosis & Perbaikan:** build log Vercel menunjukkan `package-lock.json` lokal belum sinkron untuk dependensi transitif tersebut. Diperbaiki dengan mengganti `installCommand` di Vercel (dan `render.yaml`) menjadi `npm install --include=dev`.

2. **TypeScript `TS2349` pada `helmet@9` saat `nest build` (kategori: `build`)**
   - **Gejala:** build kedua lolos `npm install`, `prisma generate`, dan `prisma migrate deploy`, tetapi gagal di `src/main.ts(20,5): Type 'typeof import(".../helmet/index")' has no call signatures`.
   - **Diagnosis & Perbaikan:** perbedaan resolusi `index.d.cts` `helmet@9.0.0` di lingkungan builder Vercel Linux dengan TypeScript 6.0.3. Diperbaiki dengan helper pemanggilan aman dual ESM/CJS (`typeof helmetModule === 'function' ? helmetModule : helmetModule.default`) di [`backend/src/main.ts`](../backend/src/main.ts).

3. **Runtime crash `ERR_REQUIRE_ESM` di Vercel (kategori: `karakteristik platform`)**
   - **Gejala:** setelah build berhasil (`READY`), seluruh endpoint (`/health`, `/menus`, `/api-docs-json`) mengembalikan `HTTP 500 FUNCTION_INVOCATION_FAILED`.
   - **Diagnosis:** inspeksi Vercel Runtime Logs menemukan `Error [ERR_REQUIRE_ESM]: require() of ES Module @nestjs/common/index.js from @nestjs/throttler/dist/throttler.decorator.js not supported`. Seluruh paket `@nestjs/*` v12 sudah pure ESM, sedangkan `@nestjs/throttler@6.8.0` masih CommonJS. Pada laptop lokal (Node 24 biasa) `require(esm)` berjalan mulus, namun loader runtime Vercel (`/opt/rust/nodejs.js`) tetap menolaknya bahkan setelah project dipindah ke Node.js 24.x.
   - **Perbaikan:** mengganti `@nestjs/throttler` dengan guard pure-ESM [`RateLimitGuard`](../backend/src/common/guards/rate-limit.guard.ts) (sliding window 120 req/menit per IP, HTTP `429`) dan menghapus dependensi `@nestjs/throttler` dari `backend/package.json`. Setelah redeploy, `/health`, `/menus`, preflight CORS `OPTIONS`, dan `/api-docs-json` langsung sukses (`200`/`204`).
