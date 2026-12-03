# WinnieCook (MVP)

Aplikasi web *meal planner* mingguan & daftar belanja hemat sesuai budget (IDR) untuk pasar Indonesia — disesuaikan untuk **masak batch 2 hari (8 porsi per masak untuk 2 orang)**, **aman tanpa kulkas (ruang AC)**, dan **filter alergi udang**.

## Fitur Utama MVP
- **Jadwal Batch 2 Hari (7 Hari Mingguan):** Otomatis mengelompokkan jadwal masak menjadi 4 blok sehingga cukup masak 1 menu setiap 2 hari (8 porsi per sesi masak untuk makan siang & malam berdua), dengan opsi tombol **Acak Menu Hemat**.
- **Mode Ruang AC Tanpa Kulkas:** Memprioritaskan lauk tahan suhu ruang ber-AC (ungkep goreng bertahap, bacem, orek kering, suwir kering, balado kesat, pindang kecap) lengkap dengan **panduan simpan & pemanasan ulang hari ke-2**.
- **Filter Alergi Udang:** Memblokir resep dengan udang utuh/asli, sementara bumbu turunan seperti terasi atau saus tiram tetap diizinkan dan diberi label.
- **Daftar Belanja Otomatis & Salin ke WhatsApp:** Menghitung kebutuhan total bahan + stok beras mingguan, membulatkan ke kemasan beli, dan menyimpan centang belanja di SQLite.
- **Harga Bahan & Sumber Transparan:** Menggunakan referensi harga resmi Sleman/Bapanas (`hargapangan.slemankab.go.id`) serta fitur edit langsung untuk menyesuaikan harga **Kedai Sesay 24 Jam (GrabMart Condongcatur)**.

## Tech Stack
- **Framework:** Next.js 15 (App Router) + React 19 + TypeScript
- **Styling:** Tailwind CSS
- **Database & ORM:** SQLite + Prisma 6

## Cara Menjalankan Secara Lokal

1. Pastikan **Node.js LTS** sudah terinstall (`node -v`).
2. Jika baru clone atau belum ada `node_modules`:
   ```powershell
   npm install
   ```
3. Siapkan database SQLite & isi data awal (cukup sekali di awal):
   ```powershell
   npx prisma db push
   npm run db:seed
   ```
4. Jalankan server lokal:
   ```powershell
   npm run dev
   ```
5. Buka di browser: `http://localhost:3000`

*(Opsional)* Buka Prisma Studio untuk melihat/edit isi database SQLite lewat browser:
```powershell
npx prisma studio
```
