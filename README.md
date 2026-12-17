# EDU CLOUD STORAGE

Simulasi Cloud Bucket Storage untuk institusi pendidikan. Aplikasi ini menyimpan
dan mengelola file akademik dalam bucket, folder, dan file dengan antarmuka web
modern.

- **Frontend:** React 18, Vite 6, TypeScript, Tailwind CSS, Lucide Icons
- **Backend:** Node.js 22, Express 4, REST API, TypeScript
- **Penyimpanan default:** SQLite (`node:sqlite`) + folder disk + JWT lokal
- **Penyimpanan alternatif:** Supabase (PostgreSQL, Storage, Auth)
- **Deployment publik (Vercel):** Express sebagai Vercel Service + SQLite & file
  disinkronkan ke Vercel Blob privat (`BLOB_READ_WRITE_TOKEN`)

## Status verifikasi (jujur)

| Bagian | Status |
| --- | --- |
| Mode lokal (SQLite + disk) | Teruji: build lulus, smoke test API 43/43 lulus, uji UI utama di browser lulus |
| Mode Supabase (live) | Opsional; belum diuji jika kredensial belum tersedia |
| Deployment publik (Vercel + Blob) | **Live:** https://edu-bucket-storage-one.vercel.app — smoke test API 43/43 lulus, login, buat/buka bucket lintas instance, upload, preview PDF, dan unduh file terverifikasi |

Detail hasil uji ada di [docs/DOKUMENTASI_UAS.md](docs/DOKUMENTASI_UAS.md).
Langkah deploy ada di [docs/PANDUAN_DEPLOYMENT.md](docs/PANDUAN_DEPLOYMENT.md).

## Tangkapan layar

| Dashboard (gelap) | Dashboard (terang) |
| --- | --- |
| ![Dashboard](docs/screenshots/dashboard.png) | ![Dashboard terang](docs/screenshots/dashboard-light.png) |

| My Buckets | Detail bucket |
| --- | --- |
| ![Buckets](docs/screenshots/buckets.png) | ![Detail bucket](docs/screenshots/bucket-detail.png) |

Tangkapan layar lain: `docs/screenshots/` (upload, pencarian, recent, trash, settings, login).

## Fitur

- Lima bucket inti otomatis dan terlindungi: `bucket-akademik`, `bucket-dosen`,
  `bucket-materi`, `bucket-administrasi`, `bucket-arsip`. Seed idempoten (tidak
  menggandakan data saat restart).
- Struktur folder tetap sesuai kebutuhan akademik (total 19 folder).
- 16 file demo nyata (PDF, DOCX, XLSX, JPG) berlabel DEMO, dibuat ulang oleh
  generator dan disimpan di storage, dengan metadata di database.
- CRUD bucket dan folder, termasuk subfolder.
- Upload file: tombol pilih file, drag-and-drop, progress bar, validasi ekstensi
  dan signature file, batas ukuran, nama duplikat diberi akhiran `(1)`.
- Preview PDF/JPG di dialog, download, rename, move, hapus (objek storage ikut
  dihapus).
- Pencarian global (nama file, nama folder, ekstensi), sorting, filter jenis,
  pagination.
- Dashboard statistik, Recent Files, Trash (riwayat penghapusan permanen),
  Settings, dark/light mode, toast, skeleton, dialog konfirmasi, empty state.
- Login administrator. Mode Supabase memakai Supabase Auth dan RLS admin-only.
- Secret hanya ada di sisi server (`.env`), tidak pernah dikirim ke browser.

## Prasyarat

- Node.js **22.13 atau lebih baru** (dipakai `node:sqlite`).
- npm.

## Menjalankan secara lokal

```bash
npm install
npm run install:all
cp server/.env.example server/.env
# opsional: ubah LOCAL_ADMIN_PASSWORD dan JWT_SECRET di server/.env
npm run dev
```

Buka:

- Frontend: http://127.0.0.1:5173
- API: http://127.0.0.1:4000/api/health

Kredensial admin lokal bawaan (hanya untuk mode lokal):

- ID: `admin`
- Password: `admin`

Server membuat data awal otomatis saat pertama kali berjalan: 5 bucket,
19 folder, dan 16 file demo.

## Script npm

| Perintah | Fungsi |
| --- | --- |
| `npm run install:all` | Install dependensi server dan frontend |
| `npm run dev` | Jalankan API dan frontend sekaligus |
| `npm run build` | Build server (tsup) dan frontend (tsc + vite) |
| `npm start` | Jalankan server hasil build |
| `npm run seed` | Isi data awal dan file demo (aman diulang) |
| `npm run smoke` | Smoke test API ke server yang sedang berjalan |

Perintah khusus backend (dari folder `server/`): `npm run db:setup` (terapkan
`supabase/schema.sql` lewat `DATABASE_URL`), `npm run generate:demo`,
`npm run typecheck`.

## Mode backend

Nilai `DATA_BACKEND` di `server/.env`:

| Nilai | Perilaku |
| --- | --- |
| `local` (bawaan) | SQLite di `server/data/` + file di `server/storage/`; di Vercel dengan `BLOB_READ_WRITE_TOKEN`, SQLite dan file otomatis disimpan di Vercel Blob privat |
| `auto` | Mode lokal pada konfigurasi proyek saat ini |
| `supabase` | PostgreSQL + Supabase Storage + Supabase Auth |

## Struktur project

```text
.
├── frontend/            React + Vite + Tailwind
│   ├── src/components/  Header, Sidebar, tabel file, modal, dsb.
│   ├── src/pages/       Dashboard, Buckets, BucketDetail, Files, Recent, Trash, Settings, Login
│   ├── src/context/     Auth, Theme, Toast, Workspace
│   └── vercel.json      Konfigurasi SPA untuk Vercel
├── server/              Express REST API
│   ├── src/routes.ts    Daftar endpoint
│   ├── src/services/    Logika bucket, folder, file, statistik, aktivitas
│   ├── src/db/          Repository SQLite, Supabase, dan blob-synced.ts (sinkronisasi SQLite ke Vercel Blob)
│   ├── src/storage/     Adapter lokal, Supabase Storage, dan Vercel Blob (blob.ts)
│   ├── src/demo/        Definisi data awal dan generator file demo
│   ├── src/scripts/     db-setup, generate-demo, smoke-test
│   └── supabase/schema.sql  Tabel, index, RLS, bucket storage
├── docs/                Dokumentasi UAS, panduan deployment, screenshot
├── vercel.json          Vercel Services: frontend Vite + API Express (/api/*)
├── render.yaml          Blueprint backend Render
└── package.json         Script gabungan
```

## Endpoint API

Semua endpoint di bawah `/api`, kecuali `/health` dan `/auth/login` wajib
memakai header `Authorization: Bearer <token>`.

| Method | Path | Fungsi |
| --- | --- | --- |
| GET | `/health` | Status server dan mode |
| POST | `/auth/login` | Login, mengembalikan token |
| GET | `/auth/me` | Data admin yang login |
| GET | `/stats` | Statistik dashboard |
| GET | `/activity` | Log aktivitas |
| GET | `/trash` | Riwayat penghapusan |
| GET/POST | `/buckets` | Daftar / buat bucket |
| GET/DELETE | `/buckets/:id` | Detail / hapus bucket (bucket inti ditolak) |
| GET | `/buckets/:id/folders` | Folder pada level tertentu |
| GET | `/buckets/:id/folder-tree` | Semua folder bucket |
| GET | `/buckets/:id/contents` | Isi folder + breadcrumb |
| POST | `/folders` | Buat folder |
| PATCH/DELETE | `/folders/:id` | Rename / hapus folder |
| GET | `/files` | Cari, filter, sort, pagination |
| POST | `/files/upload` | Upload file (multipart, field `file`) |
| GET | `/files/:id/content` | Isi file (inline PDF/JPG, `?download=1` untuk unduh) |
| PATCH | `/files/:id` | Rename file |
| PATCH | `/files/:id/move` | Pindah file |
| DELETE | `/files/:id` | Hapus file |

## Environment variable

Backend (`server/.env`, contoh lengkap di `server/.env.example`):

| Variabel | Keterangan |
| --- | --- |
| `PORT` | Port API (bawaan 4000) |
| `CLIENT_ORIGIN` | Origin frontend yang diizinkan, pisahkan dengan koma |
| `DATA_BACKEND` | `auto`, `local`, atau `supabase` |
| `MAX_FILE_SIZE_MB`, `STORAGE_QUOTA_BYTES` | Batas ukuran file dan kuota |
| `LOCAL_ADMIN_EMAIL`, `LOCAL_ADMIN_PASSWORD`, `JWT_SECRET` | Login mode lokal |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | Kunci Supabase (server saja) |
| `SUPABASE_STORAGE_BUCKET` | Nama bucket storage privat |
| `DATABASE_URL` | Hanya untuk `npm run db:setup` |
| `ADMIN_EMAILS` | Email yang diizinkan jadi admin di mode Supabase |
| `SERVE_CLIENT` | `true` agar backend menyajikan hasil build frontend |
| `BLOB_READ_WRITE_TOKEN` | Token Vercel Blob privat; otomatis diisi Vercel saat Blob store dihubungkan ke project |
| `BLOB_PREFIX` | Prefix path di Blob (bawaan `edu-cloud-storage`; dipakai untuk memisahkan data uji) |

Frontend (`frontend/.env`, contoh di `frontend/.env.example`):

| Variabel | Keterangan |
| --- | --- |
| `VITE_API_URL` | URL dasar API. Lokal: `/api`. Produksi: `https://<backend>/api` |

Jangan pernah commit file `.env`.

## Keamanan dan batasan

- Bucket storage Supabase bersifat privat. Objek diakses lewat backend yang
  memeriksa token admin.
- RLS membatasi semua tabel dan objek storage hanya untuk admin
  (`app_metadata.role = "admin"`).
- Validasi upload memeriksa ekstensi dan signature file (magic bytes).
- Trash adalah riwayat penghapusan permanen. Tidak ada fitur restore.
- Mode lokal menyimpan data di disk. Di hosting dengan disk sementara, data
  bisa hilang saat restart. Untuk produksi pakai mode Supabase.
- Di Vercel, backend berjalan sebagai Vercel Service (Express) dan otomatis
  memakai Vercel Blob (`BLOB_READ_WRITE_TOKEN`) untuk menyimpan SQLite dan file
  agar data konsisten antar instance Function. Tanpa Blob/Supabase, data hanya
  tersimpan di `/tmp` per instance dan tidak dibagikan antar instance.
  Untuk produksi skala besar tetap disarankan mode Supabase.

## Dokumentasi

- [Dokumentasi UAS](docs/DOKUMENTASI_UAS.md): latar belakang, arsitektur,
  ERD, alur proses, hasil uji, checklist screenshot.
- [Panduan Deployment](docs/PANDUAN_DEPLOYMENT.md): Supabase, Render,
  deployment Vercel Services + Vercel Blob (live), alternatif satu layanan.
