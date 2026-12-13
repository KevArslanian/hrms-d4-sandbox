# HRMS D4 Sandbox · Performance & Training Development

Repo ini dipakai Squad D4 untuk membangun modul Performance & Training sebelum digabung ke repo kelas `PISD-X-ANDIMA/Andima-HRMS`. Warna tampilan mengikuti D2, susunan layar mengikuti D3, dan semua data diambil lewat API milik D4 sendiri.

Dokumen lengkap ada di folder [`docs/d4/`](docs/d4/README.md).

## Fitur

HR, Manager, dan Management melihat enam menu di sidebar HRMS → Performance & Training:

| Menu | Kode | Alamat halaman |
|---|---|---|
| People Dashboard | FR-D4-006 | `/dashboard`, `/dashboard/employee/[id]` |
| Performance Review (termasuk KPI Scorecard) | FR-D4-001, FR-D4-002 | `/performance`, `/performance/[id]`, `/performance/history/[employeeId]`, `/performance/scorecard/[id]` |
| Daily KPI | Daily KPI | `/daily-kpi`, `/daily-kpi/[employeeId]`, `/daily-kpi/[employeeId]/history` |
| Competency Gap | FR-D4-003 | `/competency`, `/competency/[employeeId]`, `/competency/[employeeId]/history` |
| Development Requirement | FR-D4-004 | `/development`, `/development/[id]`, `/development/[id]/history` |
| Training Tracking | FR-D4-005 | `/training`, `/training/[id]`, `/training/[id]/history` |

Pegawai biasa hanya melihat dua menu, yaitu My Performance (data dirinya sendiri) dan Daily KPI. Alamat lama `/kpi` sekarang dialihkan ke `/performance`. FR-D4-007 (traceability) tidak punya menu sendiri; asal setiap data ditampilkan sebagai label sumber di halaman detail.

Semua halaman memakai pola yang sama (lihat [UI-D4-001](docs/d4/UI-D4-001.md)): aksi ada di menu ⋮ di setiap baris, Detail dan History dibuka di halaman sendiri, dan form muncul sebagai jendela 640 px (form KPI 880 px).

## Struktur folder

```text
app/(d4)/<fitur>/**/page.tsx       Halaman, isinya hanya memanggil komponen dari modules/d4/web
app/api/d4/**/route.ts             Endpoint API, isinya hanya memanggil modules/d4/server
app/login/page.tsx                 Halaman login
proxy.ts                           Mengarahkan ke /login kalau pengguna belum login
modules/d4/web/ui/                 Komponen yang dipakai bersama (AppShell, DataTable, FormModal, dan lainnya)
modules/d4/web/features/<fitur>/   Halaman dan form setiap fitur
modules/d4/web/data/               Sumber data: api-source (data asli) dan fixture-source (data contoh)
modules/d4/server/<resource>/      Logika API: cek input, cek hak akses, lalu simpan data
modules/d4/server/_lib/            Bantuan untuk API: format jawaban, validasi, dan sesi login
modules/d4/supabase/               Kode untuk membaca dan menulis tabel di Supabase
modules/d4/<domain>/               Tipe data, katalog KPI, hitungan gap kompetensi, dan data contoh
supabase/migrations/               File migrasi database D4
scripts/seed-d4.mjs                Skrip untuk mengisi data demo
figma-plugin/d4-v2-builder/        Plugin Figma untuk membuat frame D4 V2
```

## Yang perlu disiapkan

| Kebutuhan | Versi | Keterangan |
|---|---|---|
| Node.js | 24 | Sama dengan versi yang dipakai Vercel. Kami mengujinya dengan 24.16.0. |
| npm | 11 | Sudah ikut terpasang bersama Node.js 24. |
| Next.js | 16.3.5 | Terpasang otomatis saat menjalankan `npm ci`. |
| React | 19.2.8 | Terpasang otomatis saat menjalankan `npm ci`. |
| Database sekarang | Supabase (PostgreSQL 17.6) | Dipakai untuk login dan menyimpan data. |
| Database nanti | Neon (PostgreSQL 18.7) | Database akhir kelas. Aplikasi ini belum pindah ke sana. |
| nginx | versi stabil | Hanya perlu kalau aplikasi dipasang di server sendiri, bukan di Vercel. |

Library lain, misalnya Supabase client, Tailwind CSS, ESLint, dan Vitest, terpasang otomatis dari `package.json` saat menjalankan `npm ci`.

## Mengisi file .env.local

Salin dulu file contohnya:

```bash
cp .env.example .env.local
```

Lalu isi dua baris ini dengan data dari project Supabase (menu Project Settings → API):

```text
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=...
```

Pakai publishable key, jangan service role key. Baris lain di `.env.example` hanya dipakai untuk mode preview dan skrip data demo, jadi boleh dibiarkan kosong. File `.env.local` tidak ikut masuk ke Git.

Dua baris di atas harus sudah terisi sebelum `npm run build`. Kalau masih kosong, build akan gagal dengan pesan `Your project's URL and API key are required`. Kalau isinya diganti, jalankan build lagi.

## Menjalankan di laptop

```bash
npm ci
npm run dev
```

Setelah itu buka http://localhost:3000.

### Mode preview dengan data contoh

Mode ini dipakai untuk melihat tampilan dengan data contoh, dan hanya bisa dipakai dengan `npm run dev`:

```bash
echo "NEXT_PUBLIC_D4_DATA_MODE=fixture" > .env.development.local
npm run dev
```

Di mode ini halaman login menerima email dan kata sandi apa saja asalkan formatnya benar, dan tidak ada data yang dikirim ke server. Bagian atas halaman menampilkan tanda "Preview · data fiktif". Tambahkan `NEXT_PUBLIC_D4_FIXTURE_ROLE=EMPLOYEE` atau `MANAGER` di file yang sama untuk melihat tampilan peran lain.

## Menjalankan versi produksi

```bash
npm ci
npm run build
npm run start -- -H 127.0.0.1 -p 3000
```

Bagian `-H 127.0.0.1` membuat aplikasi hanya bisa dibuka dari server itu sendiri, sehingga pengunjung masuk lewat nginx. Kalau aplikasi dijalankan tanpa nginx, hapus bagian itu.

Untuk mengecek apakah aplikasi sudah jalan:

```bash
curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:3000/login
```

Hasilnya harus `200`.

Supaya aplikasi tetap jalan setelah server restart, jalankan perintah `start` lewat systemd atau pm2. Setiap ada perubahan kode, ulangi `npm ci` dan `npm run build`, lalu jalankan ulang aplikasinya.

## Memasang nginx

Pengunjung membuka alamat situs, lalu nginx meneruskan permintaan itu ke aplikasi yang jalan di port 3000. Langkah berikut untuk server Ubuntu atau Debian.

1. Buat file `/etc/nginx/sites-available/hrms-d4` dengan isi berikut. Ganti `hrms-d4.example.com` dengan domain server.

   ```nginx
   server {
       listen 80;
       server_name hrms-d4.example.com;

       location / {
           proxy_pass http://127.0.0.1:3000;
           proxy_http_version 1.1;
           proxy_set_header Host $host;
           proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
           proxy_set_header X-Forwarded-Proto $scheme;
           proxy_buffering off;
       }
   }
   ```

2. Aktifkan konfigurasinya, cek, lalu muat ulang nginx:

   ```bash
   sudo ln -s /etc/nginx/sites-available/hrms-d4 /etc/nginx/sites-enabled/
   sudo nginx -t
   sudo systemctl reload nginx
   ```

   Perintah `nginx -t` mengecek apakah isi konfigurasi sudah benar sebelum dipakai.

3. Pasang HTTPS, misalnya dengan `sudo certbot --nginx`, karena halaman login mengirim email dan kata sandi.

Penjelasan singkat isi konfigurasinya:

- `proxy_pass` meneruskan permintaan ke aplikasi di port 3000.
- Baris `proxy_set_header` mengirim domain dan alamat IP asli pengunjung ke aplikasi.
- `proxy_buffering off` membuat halaman yang dikirim sedikit demi sedikit tidak tertahan di nginx. Ini mengikuti saran dokumentasi Next.js.

Konfigurasi nginx ini belum kami coba di server nginx sungguhan. Yang sudah kami coba pada 30 Nov 2026 adalah `npm ci`, `npm run build`, dan `npm run start`.

## Database dan migrasi

Sekarang aplikasi memakai database Supabase milik kelas. Nama tabel D4 selalu diawali `d4_`. Tabel D4 juga memakai data squad lain di database yang sama, misalnya `b2_register` untuk akun, tabel `d3_` untuk pegawai dan jabatan, dan tabel `d1_` untuk KPI. Karena itu file migrasi D4 tidak bisa dijalankan di database yang masih kosong.

### Cara menjalankan migrasi di Supabase

File migrasi ada di folder `supabase/migrations/`. Cara menjalankannya:

1. Buka SQL Editor di dashboard Supabase.
2. Salin isi satu file migrasi ke editor, lalu klik Run. Jalankan satu file setiap kali, urut dari nama file dengan tanggal paling lama.
3. Kalau file belum diawali `begin;`, tambahkan `begin;` di baris pertama dan `commit;` di baris terakhir. Dengan begitu, kalau ada error di tengah, semua perubahan dari file itu dibatalkan.
4. Cek hasilnya dan catat migrasinya seperti dijelaskan di [runbook migrasi](docs/d4/MIGRATION-RUNBOOK-D4.md).

Jangan pakai `supabase db push`. Catatan migrasi di Supabase tidak sama dengan nama file di repo, sehingga perintah itu akan menjalankan ulang file yang sudah pernah dijalankan dan gagal.

### Migrasi yang belum dijalankan

Kami mengecek database Supabase pada 30 Nov 2026. Semua migrasi sampai `20261109120000` sudah dijalankan, begitu juga `20261124130000`. Enam migrasi berikut belum dijalankan karena masih menunggu persetujuan PO:

| File | Isinya |
|---|---|
| `20261113120000_d4_development_status_from_trainings.sql` | Status Development Requirement mengikuti training-nya |
| `20261115120000_d4_period_revision_limit.sql` | Penilaian satu periode hanya boleh direvisi satu kali |
| `20261116120000_d4_mid_hrms_summary.sql` | Ringkasan People Dashboard untuk squad MID |
| `20261120120000_d4_rls_approved_and_not_self.sql` | Hanya akun yang registrasinya sudah disetujui yang bisa memakai D4, dan tidak ada yang bisa mengisi data penilaian dirinya sendiri (kecuali Daily KPI) |
| `20261208120000_d4_period_first_finalization.sql` | Periode lama hanya menerima finalisasi pertama, bukan revisi (menggantikan `20261124150000`, yang tidak perlu dijalankan) |
| `20261129120000_d4_kpi_daily_no_correction.sql` | Daily KPI hanya bisa diisi sekali per hari |

### Neon

Database akhir kelas adalah Neon. Skrip D4 untuk Neon ada di repo `PISD-X-ANDIMA/Andima-HRMS`, cabang `feature/D4-009-integrasi-sandbox`, folder `database/neon/d4/`. Jalankan skripnya satu per satu sesuai nomornya, misalnya:

```bash
psql "$NEON_DATABASE_URL" -v ON_ERROR_STOP=1 -f database/neon/d4/01_tabel.sql
```

Bagian `ON_ERROR_STOP=1` membuat psql langsung berhenti kalau ada error.

Sampai 30 Nov 2026, skrip 01, 03, 04, dan 05 sudah dijalankan dan data D4 sudah disalin ke Neon. Skrip 06, 07, dan 90 belum dijalankan, dan aplikasi ini masih memakai Supabase. Penjelasan tentang konsep contract di Prisma ada di [docs/d4/PRISMA-CONTRACT-D4.md](docs/d4/PRISMA-CONTRACT-D4.md).

## Data demo

```bash
npm run seed:d4              # hanya menampilkan data yang akan ditulis
npm run seed:d4 -- --apply   # menulis data ke database
```

Isi `D4_SEED_EMAIL` dan `D4_SEED_PASSWORD` di `.env.local` dengan akun HR atau Manager. Setiap baris yang ditulis diberi tanda `[seed-d4]`, dan data yang sudah ada tidak diubah atau dihapus.

## API

Semua data dibaca dan disimpan lewat `/api/d4/*` dengan sesi login pengguna. Hanya HR dan Manager yang boleh menyimpan perubahan, dan aturan akses di database (RLS) tetap berlaku. Jawaban API selalu berbentuk `{ "data": … }` atau `{ "error": { "code", "message" } }`. Daftar lengkap endpoint ada di [API-D4-001](docs/d4/API-D4-001.md).

## Pemeriksaan sebelum push

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

Pada 30 Nov 2026 keempat perintah ini lulus. Lint masih memberi 4 peringatan tentang `<img>` di halaman login dan register, tetapi tidak ada error. Kalau build gagal karena Turbopack tidak bisa membuka port, pakai `npm run build -- --webpack`.

## Aturan yang dijaga aplikasi

1. Setiap pegawai hanya dinilai dengan KPI milik jabatannya.
2. Tidak ada label "tercapai" atau "tidak tercapai", dan nilai realisasi tidak diubah otomatis menjadi skor.
3. Kalau belum ada bukti (evidence), statusnya "Data Belum Cukup", bukan "Gap".
4. Training yang selesai (Completed) tidak otomatis menutup gap.
5. Setiap Development Requirement selalu mencatat asal datanya.
6. Dashboard hanya menampilkan data, tidak membuat keputusan HR secara otomatis.
