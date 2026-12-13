# WinnieCook 🍳

Meal planner mingguan + daftar belanja hemat untuk pasar Indonesia. Susun menu sesuai budget (IDR), gabungkan belanja seminggu jadi satu daftar yang akurat, dan catat stok dapur supaya tidak beli barang yang sudah ada.

**Live:** https://winnie-cook.vercel.app

> Catatan: repo ini berisi konten berbahasa Indonesia (resep, bahan, kategori). Antarmuka aplikasi tersedia dalam **Bahasa Indonesia & English**.

---

## Fitur

### Perencanaan menu
- **Onboarding 11 langkah**: jumlah orang, frekuensi makan, gaya makan, diet, cakupan negara, kehalalan, alat dapur, bahan favorit, alergi, bahan yang dihindari, dan budget (per 3/7/14/30 hari, dinormalkan ke total mingguan saat menghitung).
- **Generate menu mingguan otomatis** dengan pembagian blok batch (mis. masak tiap 2 hari), lalu bisa diacak ulang. Ada perbaikan otomatis (tukar slot) bila kombinasi awal melewati budget.
- **Budget guard**: semua perhitungan memakai total belanja kemasan (bukan estimasi per porsi), dan tukar-menu hanya menampilkan opsi yang tidak membuat total belanja melewati budget — atau tidak menambah kebocoran bila budget memang sudah terlampaui.
- **Ganti menu per blok** dengan daftar kandidat yang sudah difilter budget, alergi, alat dapur, dan preferensi.
- **Filter resep**: alergi (susu, telur, seafood, ikan, kacang, gluten, kedelai, wijen), halal/non-halal, tanpa kulkas, alat dapur, bahan yang tidak disukai, khusus makan besar (bukan camilan/sayur).
- **Detail resep**: bahan & takaran, langkah masak, panduan simpan (termasuk mode tanpa kulkas), cara reheat, dan estimasi biaya per porsi.

### Daftar belanja mingguan
- **Satu daftar gabungan untuk semua menu** — bahan yang sama di beberapa menu dijumlahkan, bukan dibuat per menu.
- **Kuantitas asli resep** diskalakan sesuai porsi blok, lalu dibulatkan ke kemasan beli (`ceil(qty / packSize)`), sehingga tidak ada pembelian ganda untuk bahan yang sama.
- **Bahan essential** (minyak, beras, garam, gula, kecap, bawang, lada) otomatis masuk **sekali per minggu**, bukan per menu.
- **Sortir Kategori / Menu**, plus keterangan menu mana saja yang memakai tiap bahan.
- **Cek stok dapur sebelum belanja** (alur 3 langkah seperti onboarding): bahan essential → bahan menu (dengan pencarian) → review. Bahan yang ditandai "masih ada" dikeluarkan dari daftar dan total.
- **Selesaikan belanja**: mencatat riwayat belanja (item, total, waktu) dan otomatis menandai bahan yang dibeli sebagai stok dapur.
- **Tanya ulang saat menu berubah**: jika rencana diubah setelah belanja terakhir, aplikasi menawarkan pengecekan stok lagi (sekali per revisi rencana).
- **Peringatan biaya minimum**: menghitung biaya bahan termurah yang mungkin untuk pengaturan saat ini, jadi jelas kalau budget berada di bawah batas realistis.
- Salin daftar belanja ke clipboard (siap tempel ke WhatsApp), reset centang, dan penyimpanan centang per pengguna.

### Lainnya
- **Akun & sesi** (registrasi/login, sesi disimpan di database).
- **Admin**: publikasi/non-publikasi resep dan edit harga, isi kemasan, serta sumber harga bahan.
- **Preferensi per perangkat** (localStorage): bahasa ID/EN, tema terang/gelap/sistem, format harga ringkas, estimasi per porsi, konfirmasi sebelum acak menu.
- **Responsif** untuk HP, dengan bottom navigation.

---

## Tech Stack

| Bagian | Teknologi |
| --- | --- |
| Framework | Next.js 15 (App Router), React 19, TypeScript |
| Styling | Tailwind CSS 3, lucide-react |
| Database | PostgreSQL (Neon) |
| ORM | Prisma 6 + `@prisma/adapter-neon` (driver adapter, serverless-friendly) |
| Deploy | Vercel |

---

## Struktur Singkat

```
prisma/
  schema.prisma        # User, PlannerSetting, Ingredient, Recipe, MealPlan, Pantry, ShoppingRun
  seed.ts              # Data awal: bahan, resep, akun demo
  recipes-extra.ts     # Resep tambahan (lokal)
  import-mealdb.ts     # Import offline dari TheMealDB (opsional)
  import-idrecipes.ts  # Import resep Indonesia (opsional)
src/
  app/                 # Halaman + API routes (auth, plan, settings, pantry, shopping)
  components/app/      # Home, Plan, Shopping, Recipes, Profile, sheet-sheet
  lib/
    planner.ts         # Filter kelayakan resep, biaya, budget
    weekly-shopping.ts # Agregasi belanja mingguan + essentials + pantry
    server-data.ts     # State builder, generate & repair menu
    prefs.tsx          # i18n & preferensi perangkat
public/images/         # Foto menu (bukan AI) + CREDITS
```

---

## Menjalankan Lokal

Butuh **Node.js 20+** dan database **PostgreSQL** (Neon gratis juga bisa).

1. Install dependency:
   ```bash
   npm install
   ```
2. Buat `.env` di root berisi koneksi Postgres:
   ```
   DATABASE_URL="postgresql://user:password@host/dbname?sslmode=require"
   ```
   Gunakan connection string murni `postgresql://...` (bukan URL `postgres://` yang ditempel dari dashboard Neon dengan parameter tambahan yang tidak valid).
3. Siapkan skema & data awal:
   ```bash
   npx prisma db push
   npm run db:seed
   ```
4. Jalankan:
   ```bash
   npm run dev
   ```
5. Buka http://localhost:3000

Build produksi:
```bash
npm run build   # menjalankan prisma generate lalu next build
npm start
```

### Akun & pra-rilis

Seed **tidak lagi membuat akun bersandi default**. Isi `.env` sebelum seeding:

```
SEED_ADMIN_USERNAME=admin
SEED_ADMIN_PASSWORD=sandi-panjang-kamu
```

Akun demo (`winnie` / `winnie123`) hanya dibuat di lokal dengan `SEED_DEMO=1 npm run db:seed`.

Sebelum rilis publik:

1. Hapus akun demo lama & pastikan sandi admin baru:
   ```bash
   npx tsx --env-file=.env prisma/secure-accounts.ts --delete-demo --admin-password "sandi-panjang-baru"
   ```
2. Isi variabel lingkungan di Vercel:
   - `NEXT_PUBLIC_FEEDBACK_FORM_URL` — link Google Form untuk laporan bug.
   - `NEXT_PUBLIC_CONTACT_EMAIL` — email kontak di halaman Privasi/Ketentuan (default: `winnieopscompany@gmail.com`).
   - `NEXT_PUBLIC_SITE_URL` — `https://winnie-cook.vercel.app`.
3. Aktifkan **Analytics** pada project Vercel (tab Analytics → Enable).

### Import resep tambahan (opsional, offline)
Script import mengambil data sekali dan menyimpannya ke database + `public/images/recipes`; aplikasi **tidak** memanggil API eksternal saat runtime.
```bash
npx tsx prisma/import-mealdb.ts --write
npx tsx prisma/import-idrecipes.ts --write
```

---

## Cara Perhitungan Belanja

1. Untuk setiap blok menu: `kuantitas = qty resep × (porsi blok / base servings)`.
2. Semua blok dijumlahkan per bahan (satu baris per bahan).
3. Bahan essential ditambahkan minimal satu kemasan per minggu.
4. Beras dihitung 125 g × total porsi mingguan (bisa dikecualikan lewat preferensi "tanpa beras").
5. Bahan yang sudah ada di stok dapur dikeluarkan dari total.
6. Biaya = `ceil(qty / packSize) × harga kemasan`; total ini yang dipakai untuk cek budget, tukar menu, dan peringatan biaya minimum.

---

## Lisensi & Kredit

- Foto makanan berasal dari **Wikimedia Commons** dan **TheMealDB** — bukan hasil AI. Detail sumber & lisensi ada di [`public/images/CREDITS.txt`](public/images/CREDITS.txt) dan `public/images/recipes/CREDITS.txt`.
- Data resep internasional diimpor dari [TheMealDB](https://www.themealdb.com/api.php).
