# Keuanganku

Aplikasi pencatat pemasukan & pengeluaran pribadi. Transaksi diambil otomatis dari email notifikasi bank/e-wallet (BCA, blu, Jago, SeaBank, CIMB Niaga, GoPay, OVO, DANA, ShopeePay) di **2 akun Gmail**, lalu dikonfirmasi dulu sebelum masuk laporan.

- **Live:** https://keuanganku-flame.vercel.app (Vercel, scope `rafshiits-projects`)
- **Database:** Google Sheet "Keuanganku DB" di Google Drive akun login (dibuat otomatis saat login pertama).
- **Stack:** Next.js 16, Tailwind 4, Recharts, Google OAuth + Gmail/Sheets/Drive API.

Sistem lama (Apps Script di folder `expense-tracker/`) sekarang hanya arsip — matikan trigger-nya di Apps Script supaya tidak dobel.

---

## 1. Siapkan Google Cloud (sekali saja)

1. Buka https://console.cloud.google.com → buat project baru, mis. **Keuanganku**.
2. **APIs & Services → Library**, aktifkan:
   - Gmail API
   - Google Sheets API
   - Google Drive API
3. **APIs & Services → OAuth consent screen** (Google Auth Platform):
   - User type: **External**
   - Isi nama aplikasi & email support.
   - Scopes tidak wajib diisi di sini (aplikasi meminta sendiri).
   - **Audience → Test users:** tambahkan email yang dipakai login **dan** kedua akun Gmail yang akan disinkronkan.
4. **APIs & Services → Credentials → Create credentials → OAuth client ID**
   - Application type: **Web application**
   - **Authorized redirect URIs:**
     ```
     https://keuanganku-flame.vercel.app/api/auth/callback
     https://keuanganku-flame.vercel.app/api/gmail/callback
     http://localhost:3000/api/auth/callback
     http://localhost:3000/api/gmail/callback
     ```
   - Simpan **Client ID** dan **Client secret** (jangan dibagikan ke siapa pun).

> ⚠️ Selama status aplikasi **Testing**, Google mencabut refresh token setelah **7 hari**. Akun Gmail akan tampil **Kedaluwarsa** di menu Pengaturan — cukup klik **Hubungkan ulang**. Untuk menghindarinya, klik **Publish app** di OAuth consent screen (untuk pemakaian pribadi tidak perlu verifikasi; akan muncul layar "Google hasn't verified this app" → *Advanced → Go to Keuanganku*).

## 2. Isi environment variable di Vercel

Jalankan dari folder `keuanganku/` (CLI akan meminta nilainya, tempel di terminal — bukan di chat):

```bash
vercel env add GOOGLE_CLIENT_ID production
vercel env add GOOGLE_CLIENT_SECRET production --sensitive
vercel env add ALLOWED_EMAILS production      # email login, pisahkan koma jika lebih dari satu
vercel deploy --prod
```

Sudah diisi otomatis: `SESSION_SECRET`, `ENCRYPTION_KEY`, `APP_URL`.

> Jangan ganti `ENCRYPTION_KEY` setelah dipakai — token Gmail & API key AI yang tersimpan di Sheet tidak akan bisa dibaca lagi (harus hubungkan ulang).

## 3. Pakai aplikasinya

0. Aplikasi bisa langsung dipakai **tanpa login**: data disimpan di browser perangkat itu saja. Sync Gmail, AI, dan akses dari perangkat lain butuh Google.
1. **Lainnya → Pengaturan → Hubungkan Google** (akun yang ada di `ALLOWED_EMAILS`). Sheet database dibuat otomatis, Gmail akun itu ikut terhubung, dan data dari perangkat bisa digabungkan lewat tombol **Pindahkan**.
2. **Pengaturan & Integrasi → Hubungkan akun Google** untuk menambah Gmail kedua. Izinnya hanya `gmail.readonly`.
3. (Opsional) Isi API key **Gemini** (https://aistudio.google.com/apikey) atau **OpenAI** untuk parsing email yang formatnya tidak dikenali regex.
4. Klik **Sync Sekarang** → buka **Transaksi & Review → Perlu Konfirmasi** → cek kategori/nominal → **Setujui** atau **Abaikan**.
5. Sync aman diklik berkali-kali: setiap email dicatat berdasarkan `messageId`, jadi tidak ada duplikat.

## Budget, statistik & backup

- **Tanggal gajian** (Pengaturan → Profil & Budget Bulanan) menentukan awal periode untuk budget, statistik, dan anggaran kategori.
- **Budget harian** tidak menghitung kategori sewa & tagihan. Saran "ideal" = (pemasukan − 20% tabungan − sewa & tagihan) ÷ hari, dari rata-rata hingga 3 periode terakhir.
- **Ingatan merchant:** transaksi email dari merchant yang pernah kamu setujui memakai kategori terakhirnya, sebelum kata kunci.
- **Reset sync** membaca ulang email yang dilewati atau yang transaksinya sudah dihapus. Transaksi yang masih ada tidak dobel.
- **Backup** berisi transaksi, kategori, anggaran, dan pengaturan; token Gmail & API key tidak ikut. *Pulihkan*, *Muat data contoh*, dan *Hapus semua data* mengubah Google Sheet asli, jadi backup diunduh otomatis lebih dulu.

## Menjalankan lokal

```bash
npm install
# buat .env.local berisi GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, SESSION_SECRET,
# ENCRYPTION_KEY (base64 32 byte), ALLOWED_EMAILS
npm run dev
```

Buat kunci acak:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"  # SESSION_SECRET
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"     # ENCRYPTION_KEY
```

## Keamanan singkat

- Sesi login (cookie terenkripsi) terpisah dari token Gmail; token Gmail disimpan per akun di tab `accounts`, terenkripsi AES-256-GCM, dan diperbarui otomatis.
- Halaman aplikasi terbuka untuk umum tanpa data; isi Google Sheet hanya keluar lewat `/api`, yang wajib sesi login.
- Hanya email di `ALLOWED_EMAILS` yang bisa terhubung ke Google; kosong = tidak ada yang bisa.
- Request API non-GET dicek Origin-nya (anti-CSRF); nilai ke Sheet ditulis RAW (anti formula injection); export CSV diberi pengaman injeksi.
