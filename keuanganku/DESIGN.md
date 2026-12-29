# DESIGN.md

## Mobile

Berlaku di bawah 1024px. Dari 1024px ke atas memakai sidebar dan tata letak multi-kolom.

- Frame 393x852. Margin layar 16, gap antar elemen 12.
- Satu layar = satu pertanyaan utama.
- Angka utama paling atas, sisanya pendukung.
- Maksimal 1 chart besar per layar.
- Tombol utama ada di area jempol.
- Tab bar 4 item, pakai ikon + label.
- Status bar jangan dihilangin.

## Rasa visual

Berlaku di semua layar, ponsel dan desktop.

- Hindari kesan dashboard: kaku dan card di mana-mana.
- Tiap layar punya 1 hero gradien di atas, sekitar 55% tinggi layar, nyatu mulus ke putih.
- Tambah glow putih di pojok hero + grain halus.
- Angka dan chart utama duduk langsung di atas gradien, tanpa card.
- Bawah hero jadi list biasa. Maksimal 1 card per layar.
- Elemen melayang boleh miring, maksimal 3 derajat.
- Struktur dan isi layar tidak berubah karena aturan ini.

Penerapan di Keuanganku:

- Gradien hijau. Tema terang melebur ke putih, tema gelap (bawaan) melebur ke latar gelap.
- Hero digambar sekali di `Shell` (class `.hero` di `globals.css`), jangan dibuat ulang per halaman.
- `Card` tidak berkotak. Pakai `raised` untuk satu card yang diizinkan.
- Statistik memakai hero lebih tinggi di ponsel karena chart-nya berada di bawah filter.

## Warna tema gelap

Layout sama persis dengan tema terang; yang berbeda hanya nilai token di `.dark` dalam `globals.css`. Jangan tulis kode warna di layar.

| Token | Nilai | Dipakai untuk |
|---|---|---|
| `--bg` | `#17181a` | Latar: gelap netral, bukan hitam pekat |
| `--surface` | `#222426` | Card, dialog, sidebar: sedikit lebih terang dari latar |
| `--surface-2` | `#2d2f32` | Isian di dalam card |
| `--border` | `#3b3e42` | Garis card |
| `--text` | `#f3f4f5` | Teks utama |
| `--muted` | `#c6cace` | Teks sekunder |
| `--hero-from`, `--hero-to` | `#0a4a35`, `#083b2b` | Hero: hijau yang sama, terangnya diturunkan |
| `--primary`, `--on-primary` | `#ffffff`, `#17181a` | Tombol utama, dibalik jadi putih |
| `--active`, `--on-active` | `#ffffff`, `#17181a` | Chip, tab, dan tanggal aktif, dibalik jadi putih |

- Di tema terang tombol utama tetap hijau dan pilihan aktif tetap gelap, lewat token yang sama.
- Tombol tambah di tab bar tetap hijau supaya tidak bersaing dengan tombol utama layar.
- Teks sekunder minimal 4,5:1 di atas latar, card, dan hero (termasuk bagian glow).

## Teks

Hanya 6 token (size/line-height). Tidak boleh ada ukuran lain. Kontras diambil dari ketebalan.

| Token | Ukuran | Dipakai untuk | Class |
|---|---|---|---|
| display | 40/44 | 1 angka utama per layar | `text-display` |
| headline | 26/30 | Judul layar | `text-headline` |
| title | 18/24 | Judul section dan judul dialog | `text-title` |
| body | 16/22 | Isi list, tombol, kolom isian | `text-body` |
| sub | 14/20 | Info sekunder, label kolom | `text-sub` |
| caption | 12/16 | Tab bar dan label chart | `text-caption` |

- Ketebalan cuma 3: 400 (teks biasa), 600 (judul, nilai, tombol, yang aktif), 700 (angka display saja).
- Token diatur di `@theme` dalam `globals.css`. Jangan pakai `text-sm`, `text-[13px]`, `leading-*`, dan sejenisnya.
- Angka display mulai 1 miliar disingkat (`heroRupiah`), bukan dikecilkan. Nominal lengkapnya ada di list.
- Kolom isian tetap 16 di layar sentuh, karena Safari iPhone memperbesar halaman kalau lebih kecil.

## Font

- Judul dan angka utama (display, headline, title): **Gabarito**, 600/700.
- Teks (body, sub, caption): **Figtree**, 400/600.
- Tidak ada font lain, kecuali Geist Mono untuk kata kunci kategori dan daftar pengirim email di Pengaturan.
- Diatur di `src/app/layout.tsx` dan `globals.css`. Token teks sudah membawa font-nya, jadi tidak perlu class font tambahan.

## Ikon

- 1 keluarga: **Remix Icon**. Jangan campur dengan keluarga lain, termasuk emoji.
- Versi garis buat navigasi, tombol, status, dan judul bagian.
- Versi solid buat tile, pilihan ikon kategori/target, dan tab aktif.
- Semua ikon diambil dari `src/components/icons.tsx`, jangan impor paketnya langsung di layar.
- Kategori dan target tetap menyimpan emoji di data. `Glyph` menampilkan ikon solid padanannya; yang tidak punya padanan tampil sebagai label.

## Bar chart

- 1 warna (hijau), dari muda ke tua. Jangan pakai warna kategori atau abu-abu untuk batang.
- Per periode: makin baru, makin tua. Per kategori: makin besar, makin tua. Dua seri: pemasukan muda, pengeluaran tua.
- Batang selalu mulai dari 0.
- Donat bukan bar chart, jadi tetap memakai warna kategori.

| Token | `--bar-1` | `--bar-2` | `--bar-3` | `--bar-4` | `--bar-5` | `--bar-6` |
|---|---|---|---|---|---|---|
| Terang | `#198258` | `#10724d` | `#075f3f` | `#014d31` | `#003b24` | `#002a18` |
| Gelap | `#defaea` | `#c0edd4` | `#a2e0bf` | `#81d3aa` | `#5dc795` | `#2ab980` |

## Kit komponen

Layar disusun cuma dari 8 komponen di `src/components/kit.tsx`. Kalau butuh yang baru, tambah ke kit dulu, jangan bikin langsung di layar.

| Komponen | Nama | Isi | Aturan |
|---|---|---|---|
| Header | `Header` | Judul, sub, 1 tombol ikon opsional | Selalu paling atas |
| Hero angka | `HeroNumber` | Angka display, 1 kalimat, chart opsional | 1 per layar, langsung di atas gradien |
| Baris aksi | `ActionRow` | 1 tombol utama | Di ponsel menempel di area jempol |
| Insight card | `InsightCard` | Kesimpulan + buktinya dari data | Dihitung sebagai card |
| Chip filter | `FilterChips` | Pilihan yang mengubah isi layar | 1 aktif, 1 baris |
| Baris list | `List`, `ListRow` | Label, sub, nilai, tag, tombol ikon | Tanpa card, dipisah garis tipis |
| Tab bar | `TabBar` | 4 item, ikon + label | Dipasang sekali di `Shell` |
| Kartu melayang | `FloatingCard` | Strip hari | Dihitung sebagai card, miring maksimal 3 derajat |

- Maksimal 1 card per layar: pilih insight card atau kartu melayang.
- Area sentuh minimal 44x44.
- Form tetap memakai `Modal` dan kolom isian dari `ui.tsx`.

| Layar | Susunan |
|---|---|
| Target Tabungan | Header, hero + chart, baris aksi, chip pilih target, insight card, list rencana, list setoran |
| Tagihan Rutin | Header, hero, kartu melayang, baris aksi, chip belum/sudah dibayar, list tagihan |
| Detail Kategori | Header, hero + chart, baris aksi, insight card, chip semua/naik/turun, list rincian |

Status: semua halaman, dialog, dan navigasi memakai 6 token. Kit komponen penuh baru dipakai di tiga layar di atas; halaman lain masih memakai `PageHeader`, `MainNumber`, dan `Card` dari `ui.tsx`.
