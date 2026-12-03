# Keuanganku: Pelacak Pemasukan & Pengeluaran dari Email

Membaca email notifikasi dari **BCA, blu, Jago, SeaBank, CIMB Niaga, GoPay, OVO, DANA, ShopeePay**,
lalu mencatatnya otomatis ke Google Sheet dan menampilkannya di dashboard web.

## Cara pasang (±10 menit)

1. Buka [sheets.new](https://sheets.new) untuk membuat Google Sheet baru, beri nama misalnya **Keuanganku**.
2. Di menu Sheet: **Ekstensi → Apps Script**.
3. Hapus isi `Code.gs` di editor, lalu tempel isi file [Code.gs](Code.gs) dari folder ini.
4. Simpan (Ctrl+S). Kalau sebelumnya kamu sudah membuat file HTML `Dashboard` di Apps Script, hapus file itu karena sudah tidak dipakai.
5. Pilih fungsi **`setupApiToken`** → **Jalankan**. Salin **token rahasia** dari "Log eksekusi" dan simpan baik-baik.
6. Pilih fungsi **`testParser`** di dropdown atas → **Jalankan**. Cek hasilnya di "Log eksekusi".
7. Pilih fungsi **`setupTrigger`** → **Jalankan**. Google akan meminta izin akses Gmail & Sheets:
   pilih akunmu → *Advanced / Lanjutan* → *Go to project (unsafe)* → *Allow*.
   (Muncul tulisan "unsafe" karena script ini buatanmu sendiri, belum diverifikasi Google.)
8. Pilih fungsi **`processEmails`** → **Jalankan**. Email 90 hari terakhir akan dibaca dan muncul di tab **Transaksi**.

Mulai sekarang script akan berjalan otomatis **tiap 1 jam**.

## Membuka dashboard (Vercel)

Dashboard: **https://keuanganku-flame.vercel.app** (file-nya ada di folder [web/](web/)).

1. Di editor Apps Script: **Terapkan (Deploy) → Deployment baru**.
2. Jenis: **Aplikasi web**. *Jalankan sebagai*: **Saya**. *Yang memiliki akses*: **Siapa saja (Anyone)**.
   Akses ini diperlukan supaya Vercel bisa mengambil data. Data tetap aman karena setiap permintaan wajib membawa token rahasia.
3. Klik **Terapkan**, lalu salin **URL web app** (berakhiran `/exec`).
4. Buka dashboard Vercel, lalu tempel URL web app dan token rahasia. Keduanya hanya disimpan di browser itu.

> ⚠️ **Jangan bagikan token rahasia.** Siapa pun yang memegang URL web app dan token bisa melihat data keuanganmu.
> Kalau token bocor, jalankan `setupApiToken` lagi untuk membuat token baru; token lama otomatis tidak berlaku.
>
> Setelah mengubah `Code.gs`, buka **Terapkan → Kelola deployment → ✏️ Edit → Versi: Versi baru → Terapkan** supaya URL yang sama memakai kode terbaru.

### Menggabungkan beberapa akun Gmail

Setiap akun Gmail punya **Apps Script, Sheet, URL, dan token sendiri**:

1. Login ke akun B, lalu ulangi semua langkah "Cara pasang" di atas di akun B (Sheet baru, `SPREADSHEET_ID` sendiri, `setupApiToken`, deploy).
2. Di dashboard, klik **⚙ Kelola akun**, lalu **tambah akun** dengan nama, URL, dan token milik akun B.
3. Gunakan dropdown di kanan atas untuk menampilkan **Semua akun** (gabungan) atau satu akun saja.

Daftar akun disimpan di browser. Kalau membuka dashboard dari HP atau browser lain, akun-akunnya perlu ditambahkan lagi di sana.

### Deploy ulang dashboard ke Vercel
```
cd expense-tracker/web
vercel deploy --prod --scope rafshiits-projects --project keuanganku
```

## Merapikan data

- Kolom **Jenis** di Sheet bisa diubah manual: `Pemasukan`, `Pengeluaran`, `Tidak dikenali`, atau `Abaikan`.
  Pilih `Abaikan` untuk transfer antar rekening sendiri (misalnya top up GoPay dari BCA) supaya tidak terhitung dua kali.
- Kolom **Kategori** juga bebas diubah.

## Kalau ada email yang tidak terbaca

| Masalah | Solusi |
|---|---|
| Email dari bank tidak tercatat sama sekali | Lihat alamat pengirimnya di Gmail, tambahkan domainnya ke `SOURCES` di `Code.gs` |
| Jenisnya "Tidak dikenali" | Tambahkan kata yang ada di email itu ke `INCOME_KEYWORDS` / `EXPENSE_KEYWORDS` |
| Kategori salah / "Lainnya" | Tambahkan nama merchant ke `CATEGORIES` |
| Nominal salah | Salin teks email ke `testParser()`, jalankan, lalu sesuaikan `findAmount_` |

Setelah mengubah aturan, jalankan **`resetLastRun`** lalu **`processEmails`** untuk membaca ulang.
Hapus dulu baris lama di Sheet kalau ingin hasilnya diganti, karena email yang sudah tercatat tidak akan dicatat dua kali.
