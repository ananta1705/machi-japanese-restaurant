# LAPORAN TUGAS PERKULIAHAN PEKAN 14
## Deployment Aplikasi Web Full-Stack (MACHI Japanese Restaurant)

- **Nama:** `[ISI_NAMA_LENGKAP]`
- **NIM:** `[ISI_NIM]`
- **Kelas:** `[ISI_KELAS]`
- **Repository GitHub:** https://github.com/ananta1705/machi-japanese-restaurant

> Format pengumpulan: laporan maksimal **5 halaman** (PDF/Word) + tautan proyek aktif. Lengkapi placeholder URL dan tempel tangkapan layar domain publik serta tab Network CORS setelah deployment selesai.

---

## 1. Deploy Proyek

Aplikasi **MACHI Ramen & Matcha** (backend NestJS + Prisma dari pekan 11, diperkaya fitur AI `POST /ai/menu-draft` dan `POST /ai/recommend` pada pekan 13) disiapkan untuk deployment pada tiga layanan cloud terpisah:

| Komponen | Platform | Tautan Aktif / Resource |
| :--- | :--- | :--- |
| **Frontend** | Vercel (Static Hosting, root `frontend/`) | `[ISI_URL_VERCEL_ANDA]` |
| **Backend API** | Render Web Service (`render.yaml`, root `backend/`) | `[ISI_URL_RENDER_ANDA]` |
| **Healthcheck** | Render (`/health`) | `[ISI_URL_RENDER_ANDA]/health` |
| **Swagger Docs** | Render (`/api-docs`) | `[ISI_URL_RENDER_ANDA]/api-docs` |
| **Basis Data** | Neon PostgreSQL (Managed) | `sslmode=require` (disimpan di env `DATABASE_URL`) |

### Ringkasan Langkah Deploy
1. **Neon PostgreSQL:** Buat project di [Neon](https://neon.tech) lalu salin connection string berakhiran `?sslmode=require`.
2. **Render Web Service:** Hubungkan repo GitHub menggunakan blueprint [`render.yaml`](../render.yaml). Isi `DATABASE_URL`, `FRONTEND_URL` (sementara atau URL Vercel), `ADMIN_EMAIL`, `ADMIN_PASSWORD`, serta `GEMINI_API_KEY` (atau `GROQ_API_KEY` / `OPENROUTER_API_KEY`). `JWT_SECRET` dibuat otomatis oleh Render (`generateValue: true`).
3. **Seed Data Awal (sekali saja):** Jalankan `node prisma/seed.mjs` dengan env `NODE_ENV=production`, `DATABASE_URL` Neon, `ADMIN_EMAIL`, dan `ADMIN_PASSWORD`.
4. **Vercel Frontend:** Import repo GitHub dengan root directory `frontend/`. Perbarui `prodUrl` di [`frontend/js/config.js`](../frontend/js/config.js) dengan URL Render aktif (tanpa trailing slash), lalu push agar Vercel otomatis rebuild. Perbarui `FRONTEND_URL` di Render agar sama persis dengan origin Vercel.

- `[TEMPEL SCREENSHOT 1: Aplikasi frontend publik di domain Vercel + fitur AI berjalan di production]`

---

## 2. Audit Konfigurasi (Hard-Coded vs Environment Variable)

Sebelum deploy, dilakukan audit seluruh file `backend/` dan `frontend/`. Berikut nilai hard-coded yang ditemukan dan sudah dipindahkan ke konfigurasi terpusat [`backend/src/common/config/env.config.ts`](../backend/src/common/config/env.config.ts) serta template [`backend/.env.example`](../backend/.env.example):

| Lokasi | Sebelumnya (Hard-Coded) | Sesudah (Environment Variable) |
| :--- | :--- | :--- |
| `auth.module.ts` & `jwt-auth.guard.ts` | Fallback `'machi-dev-jwt-secret'` tanpa validasi production | `getJwtSecret()`: wajib `JWT_SECRET` >= 16 karakter saat `NODE_ENV=production` |
| `main.ts` & `render.yaml` | `PORT: 3000` tetap & `app.listen(port)` default interface | `getServerPort()` membaca `PORT` dinamis Render + bind `'0.0.0.0'` |
| `prisma/seed.mjs` | `'admin@machi.id'` & `'AdminMachi123!'` langsung di kode | `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` wajib diisi di production |
| `ai.service.ts` (`callOpenRouter`) | `'HTTP-Referer': 'http://localhost:5500'` | `getAppRefererUrl()` membaca `APP_URL` / origin pertama `FRONTEND_URL` |
| `render.yaml` | `GEMINI_MODEL: gemini-2.5-flash` (sudah deprecated `404`) | `gemini-3.5-flash-lite` (ditambah `OPENROUTER_API_KEY` & `OPENROUTER_MODEL`) |
| `frontend/js/main.js` | Pesan error hard-coded `http://localhost:3000/orders` & `port 3000` | Dinamis memakai `apiBase` dari `window.MACHI_API_BASE` |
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
2. **Kredensial admin (`seed.mjs`) & connection string database:** bot otomatis memindai repositori GitHub publik dalam hitungan menit, sehingga database bisa dihapus, dicuri, atau disalahgunakan.
3. **API key LLM (`GEMINI_API_KEY` / `GROQ_API_KEY`):** kuota habis dipakai pihak lain dan berpotensi menimbulkan tagihan tak terduga.

---

## 3. Database Production

- **Basis data terkelola:** **Neon PostgreSQL** (serverless managed PostgreSQL) dengan koneksi terenkripsi TLS (`?sslmode=require`) yang hanya disimpan pada environment variable `DATABASE_URL` di dashboard Render.
- **Perbedaan perlakuan migrasi lokal vs production:**

| Aspek | Pengembangan Lokal (`migrate dev`) | Production (`migrate deploy`) |
| :--- | :--- | :--- |
| **Perintah** | `npx prisma migrate dev` | `npx prisma migrate deploy` |
| **Membuat file migrasi baru?** | Ya, otomatis dari diff `schema.prisma` | Tidak, hanya menjalankan SQL migrasi yang sudah di-commit |
| **Shadow database / reset data** | Bisa memakai shadow DB atau menawarkan reset bila drift | Aman (non-interaktif), tidak pernah me-reset data pelanggan |
| **Eksekusi** | Manual oleh developer di laptop | Otomatis di `buildCommand` Render (`render.yaml`) |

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
Mengapa konfigurasi ini berhasil lintas origin Vercel <-> Render:
1. `FRONTEND_URL` dinormalisasi (hapus spasi & trailing slash `/` seperti `https://machi.vercel.app/` -> `https://machi.vercel.app`) agar selalu cocok persis dengan header `Origin` browser.
2. Header `Authorization` dan metode `PATCH`/`DELETE` diizinkan secara eksplisit untuk request preflight `OPTIONS` berproteksi JWT (misal `POST /ai/menu-draft`, `PATCH /menus/:id`).
3. Pada `NODE_ENV=production`, pola `localhost`/`127.0.0.1` otomatis dinonaktifkan kecuali `ALLOW_LOCAL_ORIGINS=true` sehingga permukaan akses tetap ketat.

- `[TEMPEL SCREENSHOT 2: Tab Network DevTools menunjukkan request lintas origin dari Vercel ke Render status 200 OK tanpa error CORS, lengkap dengan header Access-Control-Allow-Origin]`

---

## 5. Laporan Akhir (Kendala & Titik Rawan Deployment)

### Kendala Nyata & Titik Rawan Spesifik Proyek Ini
1. **Model AI deprecated (`config`):** saat pengujian live di pekan 13, `GEMINI_MODEL=gemini-2.5-flash` mengembalikan `HTTP 404` dari Google karena tidak lagi tersedia untuk pengguna baru. Diagnosis dilakukan dengan mengecek respons body `generateContent` dan daftar model `/v1beta/models`, lalu diperbaiki ke `gemini-3.5-flash-lite` di `ai.service.ts`, `.env.example`, dan `render.yaml`.
2. **Build Render gagal karena `NODE_ENV=production` (`build`):** saat `NODE_ENV=production` di-set di `render.yaml`, `npm install` standar dapat melewati `devDependencies` (`@nestjs/cli`, `typescript`, `prisma`) sehingga `nest build` dan `prisma generate` gagal. Mitigasi: mengubah `buildCommand` menjadi `npm ci --include=dev && npx prisma generate && npx prisma migrate deploy && npm run build`.
3. **Cache agresif pada `config.js` & mismatch trailing slash (`config`):** `frontend/vercel.json` sebelumnya memberi `Cache-Control: immutable` (1 tahun) untuk seluruh `/(css|js)/`. Jika `prodUrl` di `config.js` diganti setelah deploy pertama, browser pengunjung berisiko tetap memakai URL lama. Mitigasi: `immutable` hanya untuk `/assets/(.*)`, sedangkan `/(css|js)/(.*)` memakai `max-age=0, must-revalidate`.
4. **Cold start & koneksi pertama (`karakteristik platform`):** paket gratis Render melakukan sleep saat idle (~30 sampai 50 detik untuk bangun) dan Neon memiliki scale-to-zero, sehingga request pertama setelah lama tidak diakses terasa lambat atau hampir timeout. Mitigasi: endpoint `/health` untuk healthcheck serta penanganan loading & error state yang jelas di frontend.

*(Tambahkan kendala nyata lain bila Anda menemukannya saat menekan tombol deploy di Neon/Render/Vercel: `[ISI_KENDALA_TAMBAHAN_JIKA_ADA]`.)*
