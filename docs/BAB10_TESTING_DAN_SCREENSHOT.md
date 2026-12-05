# Dokumentasi Pengujian & Screenshot - BAB 10 (REST API + PostgreSQL + Prisma ORM)

**Proyek:** MACHI Japanese Restaurant  
**Stack:** NestJS + TypeScript + PostgreSQL 18 + Prisma ORM v6 (Backend) & HTML5 + Tailwind CSS v4 + JavaScript (Frontend)

---

## 1. Ringkasan Hasil Pengujian Aktual

| No | Tahap Pengujian | Target / Perintah | Status Aktual |
| :--- | :--- | :--- | :--- |
| 1 | Koneksi PostgreSQL 18 | Database `machi_db` di `localhost:5432` | **LULUS** |
| 2 | Migrasi Prisma Awal | `npx prisma migrate dev --name init_menus` | **LULUS** (`menus`, `_prisma_migrations`) |
| 3 | Migrasi Kolom Gambar | `npx prisma migrate dev --name add_menu_image_url` | **LULUS** (`imageUrl String?`) |
| 4 | Seed Data Awal | `node prisma/seed.mjs` | **LULUS** (4 menu awal tersimpan) |
| 5 | Build Backend & Frontend | `nest build` & `tailwindcss --minify` | **LULUS** (0 error) |
| 6 | E2E Test PostgreSQL | `npm --prefix backend run test:e2e` | **LULUS** (4/4 test lulus) |
| 7 | Uji Persistensi Restart Server | `POST` -> stop server -> start ulang -> `GET` | **LULUS** (data tetap ada) |
| 8 | Query Lanjutan (Nilai Tambah) | `GET http://localhost:3000/menus/stats` (`count` & `groupBy`) | **LULUS** (`HTTP 200`) |
| 9 | CRUD + IMG Frontend | `admin-menu.html` -> PostgreSQL -> tampil ber-IMG di `menu.html` | **LULUS** |

---

## 2. Tahap 1-3: Setup PostgreSQL, Migrasi Prisma & Database

### 2.1. Database PostgreSQL (`machi_db` & Tabel `menus`)
*Ambil screenshot dari pgAdmin 4 atau terminal `psql` (`\dt` dan `SELECT * FROM menus`).*
![](image.png)

### 2.2. Migrasi Prisma (`npx prisma migrate dev`) & Seed
*Ambil screenshot output terminal saat menjalankan `npx prisma migrate dev` dan `node prisma/seed.mjs`.*

![](image-1.png)

### 2.3. Tampilan Data di Prisma Studio (`http://localhost:5555`)
*Jalankan `npx prisma studio` di folder `backend/`, lalu ambil screenshot tabel `Menu` yang menampilkan kolom `id`, `name`, `price`, `category`, `imageUrl`, dan `isAvailable`.*

![](image-2.png)

---

## 3. Tahap 4-6: Pengujian REST API & Query Lanjutan (`backend/menus.http`)

### 3.1. `GET /menus` (Menampilkan Seluruh Menu dari PostgreSQL - `200 OK`)
![](image-3.png)

### 3.2. `POST /menus` (Menambah Menu Baru dengan `imageUrl` - `201 Created`)
Contoh payload uji:
```json
{
  "name": "Chicken Katsu Don",
  "description": "Japanese rice bowl with crispy chicken katsu and tare sauce",
  "price": 42000,
  "category": "Donburi",
  "imageUrl": "./assets/images/donburi/katsu.png",
  "isAvailable": true
}
```
![](image-5.png)

### 3.3. `PATCH /menus/:id` (Mengubah Harga, Status & `imageUrl` - `200 OK`)
![](image-6.png)
### 3.4. `DELETE /menus/:id` (Menghapus Menu dari PostgreSQL - `200 OK`)
![](image-7.png)
### 3.5. Pengujian Exception & Validasi (`400 Bad Request`, `404 Not Found`, `409 Conflict`)
![REST Error 400 404 409](./screenshots/08-rest-error-400-404-409.png)

### 3.6. Query Lanjutan: `GET /menus/stats` (`count` & `groupBy` - `200 OK`)
![REST GET Menu Stats](./screenshots/09-rest-stats-query.png)

### 3.7. Bukti Persistensi Setelah Restart Server
*Tunjukkan terminal backend yang dimatikan lalu dinyalakan ulang, diikuti `GET /menus` yang tetap menampilkan data yang sebelumnya ditambahkan.*

![](image-8.png)

---

## 4. Pengujian Integrasi Frontend + IMG (Desktop)

### 4.1. Dashboard Admin Menu (`admin-menu.html`) - Form CRUD + Input URL Gambar & Thumbnail IMG
*Buka `http://127.0.0.1:5501/admin-menu.html`, tambahkan/edit menu dengan `URL Gambar Menu`, lalu ambil screenshot tampilan desktop beserta thumbnail gambar pada daftar menu.*

![](image-9.png)

### 4.2. Halaman Menu Pelanggan (`menu.html`) - Kartu Menu dari PostgreSQL dengan IMG
*Buka `http://127.0.0.1:5501/menu.html` setelah menambah menu dari Admin. Tunjukkan kartu menu baru yang otomatis tampil lengkap dengan foto makanan (`aspect-square`), harga, status `Tersedia`/`Habis`, dan tombol `+ Pesan`.*

![](image-10.png)

### 4.3. Halaman Beranda (`index.html`) - Tampilan Desktop
*Buka `http://127.0.0.1:5501/index.html` pada layar penuh.*

![](image-11.png)

---

## 5. Tampilan Responsif Mobile (`375px`)

![](image-12.png)*

### 5.1. Admin Menu (`admin-menu.html`) - Tampilan Mobile
![](image-13.png)

### 5.2. Halaman Menu Pelanggan (`menu.html`) dengan Kartu IMG - Tampilan Mobile
![](image-14.png)