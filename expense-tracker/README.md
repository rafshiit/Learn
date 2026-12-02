# Keuanganku: Pelacak Pemasukan & Pengeluaran dari Email

Membaca email notifikasi dari **BCA, blu, Jago, SeaBank, CIMB Niaga, GoPay, OVO, DANA, ShopeePay**,
lalu mencatatnya otomatis ke Google Sheet dan menampilkannya di dashboard web.

## Cara pasang (±10 menit)

1. Buka [sheets.new](https://sheets.new) untuk membuat Google Sheet baru, beri nama misalnya **Keuanganku**.
2. Di menu Sheet: **Ekstensi → Apps Script**.
3. Hapus isi `Code.gs` di editor, lalu tempel isi file [Code.gs](Code.gs) dari folder ini.
4. Klik **+** di samping "File" → **HTML** → beri nama `Dashboard` (tanpa `.html`), lalu tempel isi [Dashboard.html](Dashboard.html).
5. Simpan (Ctrl+S).
6. Pilih fungsi **`testParser`** di dropdown atas → **Jalankan**. Cek hasilnya di "Log eksekusi".
7. Pilih fungsi **`setupTrigger`** → **Jalankan**. Google akan meminta izin akses Gmail & Sheets:
   pilih akunmu → *Advanced / Lanjutan* → *Go to project (unsafe)* → *Allow*.
   (Muncul tulisan "unsafe" karena script ini buatanmu sendiri, belum diverifikasi Google.)
8. Pilih fungsi **`processEmails`** → **Jalankan**. Email 90 hari terakhir akan dibaca dan muncul di tab **Transaksi**.

Mulai sekarang script akan berjalan otomatis **tiap 1 jam**.

## Membuka dashboard

1. Di editor Apps Script: **Terapkan (Deploy) → Deployment baru**.
2. Jenis: **Aplikasi web**. *Jalankan sebagai*: **Saya**. *Yang memiliki akses*: **Hanya saya**.
3. Klik **Terapkan**, lalu buka URL yang diberikan (bisa di-bookmark di HP).

> ⚠️ Pastikan aksesnya **"Hanya saya"**, karena dashboard ini berisi data keuanganmu.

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
