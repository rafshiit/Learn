/**
 * Pelacak Keuangan dari Email (Google Apps Script)
 * ------------------------------------------------
 * - Membaca email notifikasi bank / e-wallet di Gmail
 * - Mengenali nominal, jenis (pemasukan / pengeluaran), dan kategori
 * - Menyimpan ke Google Sheet (tab "Transaksi")
 * - Menampilkan dashboard web (Dashboard.html)
 *
 * Email yang sudah tercatat dikenali lewat Message ID, jadi tidak akan dicatat dua kali.
 */

// ================== PENGATURAN ==================

const SHEET_NAME = 'Transaksi';
const MAX_THREADS_PER_RUN = 50;   // jumlah thread per halaman pencarian
const FIRST_RUN_DAYS = 90;        // saat pertama kali, ambil email 90 hari terakhir

// Domain pengirim tiap sumber. Kalau ada email yang tidak terbaca,
// cek alamat pengirimnya di Gmail lalu tambahkan domainnya di sini.
const SOURCES = [
  { name: 'BCA',        domains: ['bca.co.id', 'klikbca.com'] },
  { name: 'blu',        domains: ['blubybcadigital.id'] },
  { name: 'Jago',       domains: ['jago.com'] },
  { name: 'SeaBank',    domains: ['seabank.co.id'] },
  { name: 'CIMB Niaga', domains: ['cimbniaga.co.id', 'cimbniaga.com'] },
  { name: 'GoPay',      domains: ['gojek.com', 'gopay.co.id'] },
  { name: 'OVO',        domains: ['ovo.id'] },
  { name: 'DANA',       domains: ['dana.id'] },
  { name: 'ShopeePay',  domains: ['shopee.co.id', 'shopeepay.co.id'] },
];

// Kata kunci untuk menentukan jenis transaksi (huruf kecil semua).
// Pemasukan dicek lebih dulu.
const INCOME_KEYWORDS = [
  'dana masuk', 'transfer masuk', 'uang masuk', 'kamu menerima', 'anda menerima',
  'telah menerima', 'menerima transfer', 'menerima dana', 'incoming transfer',
  'you received', 'received from', 'cashback', 'refund',
  'pengembalian dana', 'bunga', 'gaji', 'salary',
];
const EXPENSE_KEYWORDS = [
  'pembayaran', 'payment', 'transfer ke', 'transfer keluar', 'transfer berhasil',
  'kirim uang', 'kamu mengirim', 'anda mengirim', 'pembelian', 'purchase',
  'tarik tunai', 'penarikan', 'debit', 'qris', 'bayar', 'top up', 'topup',
  'isi saldo', 'tagihan', 'cicilan', 'biaya',
];

// Kategori otomatis berdasarkan kata di email. Silakan ditambah sendiri.
const CATEGORIES = [
  { name: 'Makanan & Minuman', keywords: ['gofood', 'grabfood', 'shopeefood', 'resto', 'cafe', 'kopi', 'coffee', 'makan', 'warung', 'bakery', 'mcd', 'kfc'] },
  { name: 'Transportasi',      keywords: ['goride', 'gocar', 'grab', 'maxim', 'krl', 'mrt', 'transjakarta', 'kai', 'bensin', 'pertamina', 'parkir', 'tol'] },
  { name: 'Belanja',           keywords: ['tokopedia', 'shopee', 'lazada', 'blibli', 'tiktok shop', 'indomaret', 'alfamart', 'supermarket', 'minimarket'] },
  { name: 'Tagihan',           keywords: ['pln', 'listrik', 'pdam', 'pulsa', 'paket data', 'telkomsel', 'indosat', 'xl', 'tri', 'indihome', 'bpjs', 'internet'] },
  { name: 'Hiburan',           keywords: ['netflix', 'spotify', 'youtube', 'steam', 'game', 'bioskop', 'cgv', 'xxi', 'disney'] },
  { name: 'Top Up / Antar Akun', keywords: ['top up', 'topup', 'isi saldo'] },
  { name: 'Gaji / Pendapatan', keywords: ['gaji', 'salary', 'payroll', 'honor'] },
];

// ================== PROSES UTAMA ==================

/** Dipanggil otomatis tiap jam (lihat setupTrigger). Bisa juga dijalankan manual. */
function processEmails() {
  const sheet = getSheet_();
  const props = PropertiesService.getScriptProperties();

  // Mulai dari waktu terakhir jalan (mundur 1 jam untuk jaga-jaga), atau 90 hari lalu.
  const now = Date.now();
  const lastRun = Number(props.getProperty('lastRun')) || (now - FIRST_RUN_DAYS * 864e5);
  const since = Math.floor((lastRun - 3600e3) / 1000);

  // Message ID yang sudah tercatat → supaya tidak dobel
  const seen = new Set(sheet.getRange('H2:H').getValues().flat().filter(String));

  const fromQuery = SOURCES.flatMap(s => s.domains).map(d => 'from:' + d).join(' OR ');
  const query = `(${fromQuery}) after:${since}`;

  const rows = [];
  let start = 0, threads;
  do {
    threads = GmailApp.search(query, start, MAX_THREADS_PER_RUN);
    threads.forEach(thread => {
      thread.getMessages().forEach(msg => {
        if (seen.has(msg.getId()) || msg.getDate().getTime() < since * 1000) return;
        const tx = parseMessage_(msg);
        if (tx) { rows.push(tx); seen.add(msg.getId()); }
      });
    });
    start += threads.length;
  } while (threads.length === MAX_THREADS_PER_RUN && start < 500);

  if (rows.length) {
    rows.sort((a, b) => a[0] - b[0]);
    sheet.getRange(sheet.getLastRow() + 1, 1, rows.length, rows[0].length).setValues(rows);
  }
  props.setProperty('lastRun', String(now));
  Logger.log(`Selesai: ${start} thread dibaca, ${rows.length} transaksi baru dicatat.`);
}

/** Hapus catatan waktu terakhir → jalankan processEmails lagi untuk baca ulang 90 hari. */
function resetLastRun() {
  PropertiesService.getScriptProperties().deleteProperty('lastRun');
}

/** Ubah 1 email menjadi 1 baris transaksi. Return null kalau bukan email transaksi. */
function parseMessage_(msg) {
  const from = msg.getFrom().toLowerCase();
  const source = SOURCES.find(s => s.domains.some(d => from.includes(d)));
  if (!source) return null;

  const subject = msg.getSubject() || '';
  const body = msg.getPlainBody() || stripHtml_(msg.getBody());
  const result = parseText(subject + '\n' + body);
  if (!result.amount) return null; // promo / newsletter tanpa nominal → abaikan

  return [
    msg.getDate(),
    source.name,
    result.type,
    result.amount,
    result.category,
    result.description,
    subject,
    msg.getId(),
    'https://mail.google.com/mail/u/0/#all/' + msg.getId(),
  ];
}

/**
 * Inti pembaca: cari nominal, jenis, kategori, dan keterangan dari teks email.
 * Dibuat terpisah supaya bisa dites lewat testParser().
 */
function parseText(text) {
  const clean = text.replace(/\s+/g, ' ');
  const lower = clean.toLowerCase();

  // Promo / OTP / info akun → bukan transaksi
  if (/(kode otp|one time password|promo|diskon s\.?d|voucher spesial|newsletter)/.test(lower)
      && !/(berhasil|sukses|successful)/.test(lower)) {
    return { amount: 0 };
  }

  const amount = findAmount_(clean);

  let type = 'Tidak dikenali';
  if (INCOME_KEYWORDS.some(k => lower.includes(k))) type = 'Pemasukan';
  else if (EXPENSE_KEYWORDS.some(k => lower.includes(k))) type = 'Pengeluaran';

  const cat = CATEGORIES.find(c => c.keywords.some(k => new RegExp('\\b' + k + '\\b').test(lower)));
  const category = cat ? cat.name : (type === 'Pemasukan' ? 'Pemasukan Lain' : 'Lainnya');

  return { amount, type, category, description: findDescription_(clean) };
}

/** Cari nominal. Utamakan angka setelah kata "Nominal/Jumlah/Total", hindari "Saldo". */
function findAmount_(text) {
  const money = '(?:Rp\\.?|IDR)\\s?([0-9][0-9.,]*)';
  const preferred = new RegExp('(?:nominal|jumlah|total(?: bayar| pembayaran)?|amount|nilai transaksi|sebesar)[^0-9]{0,25}' + money, 'i');
  let m = text.match(preferred);

  if (!m) {
    const all = [...text.matchAll(new RegExp(money, 'gi'))];
    // buang nominal yang didahului kata "saldo"/"biaya admin"
    const good = all.find(x => !/(saldo|balance|biaya admin|fee)\W{0,15}$/i.test(text.slice(Math.max(0, x.index - 25), x.index)));
    m = good || all[0];
  }
  return m ? toNumber_(m[1]) : 0;
}

/** "1.250.000,00" / "1,250,000.00" / "25.000" → 1250000 / 1250000 / 25000 */
function toNumber_(s) {
  s = s.replace(/[.,]$/, '');
  const dec = s.match(/[.,](\d{1,2})$/);
  if (dec) s = s.slice(0, -dec[0].length);
  return Number(s.replace(/[.,]/g, '')) || 0;
}

/** Ambil nama merchant / penerima / pengirim kalau ada. */
function findDescription_(text) {
  const m = text.match(/\b(?:nama merchant|merchant|penerima|kepada|ke|dari|pengirim)\b\s*:?\s*([A-Za-z0-9 .&'\-]{3,40})/i);
  if (!m) return '';
  return m[1]
    .split(/\b(?:saldo|jumlah|nominal|total|rp|idr|tanggal|waktu|tgl|pada|sebesar)\b/i)[0]
    .replace(/[\s.\-]+$/, '')
    .trim();
}

function stripHtml_(html) {
  return (html || '').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ');
}

// ================== SHEET ==================

function getSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
    sheet.appendRow(['Tanggal', 'Sumber', 'Jenis', 'Nominal', 'Kategori', 'Keterangan', 'Subjek Email', 'Message ID', 'Link Email']);
    sheet.setFrozenRows(1);
    sheet.getRange('A:A').setNumberFormat('dd/mm/yyyy hh:mm');
    sheet.getRange('D:D').setNumberFormat('"Rp" #,##0');
    sheet.getRange('C2:C').setDataValidation(
      SpreadsheetApp.newDataValidation().requireValueInList(['Pemasukan', 'Pengeluaran', 'Tidak dikenali', 'Abaikan']).build());
  }
  return sheet;
}

// ================== DASHBOARD WEB ==================

function doGet() {
  return HtmlService.createHtmlOutputFromFile('Dashboard')
    .setTitle('Keuanganku')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/** Dipanggil dari Dashboard.html. month format "2026-12". */
function getSummary(month) {
  const values = getSheet_().getDataRange().getValues().slice(1);
  const tz = Session.getScriptTimeZone();
  const rows = values
    .filter(r => r[0] instanceof Date && Utilities.formatDate(r[0], tz, 'yyyy-MM') === month)
    .filter(r => r[2] !== 'Abaikan');

  let income = 0, expense = 0;
  const byCategory = {};
  rows.forEach(r => {
    if (r[2] === 'Pemasukan') income += Number(r[3]) || 0;
    if (r[2] === 'Pengeluaran') {
      expense += Number(r[3]) || 0;
      byCategory[r[4]] = (byCategory[r[4]] || 0) + (Number(r[3]) || 0);
    }
  });

  return {
    income, expense, balance: income - expense,
    unknown: rows.filter(r => r[2] === 'Tidak dikenali').length,
    byCategory: Object.entries(byCategory).sort((a, b) => b[1] - a[1]),
    transactions: rows.reverse().slice(0, 100).map(r => ({
      date: Utilities.formatDate(r[0], tz, 'dd MMM HH:mm'),
      source: r[1], type: r[2], amount: r[3], category: r[4], desc: r[5] || r[6], link: r[8],
    })),
  };
}

// ================== SETUP & TES ==================

/** Jalankan SEKALI untuk membuat jadwal otomatis tiap 1 jam. */
function setupTrigger() {
  ScriptApp.getProjectTriggers()
    .filter(t => t.getHandlerFunction() === 'processEmails')
    .forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('processEmails').timeBased().everyHours(1).create();
  getSheet_();
  Logger.log('Trigger dibuat: processEmails akan jalan tiap 1 jam.');
}

/** Cek cara kerja pembaca tanpa menyentuh Gmail. Tambahkan contoh email kamu sendiri. */
function testParser() {
  const samples = [
    'Transaksi QRIS Berhasil. Nominal Rp 25.000,00 Merchant: Kopi Kenangan. Saldo Rp 1.200.000',
    'Dana Masuk! Kamu menerima transfer sebesar Rp1.500.000 dari: PT Contoh Jaya',
    'Pembayaran GoFood berhasil. Total Bayar Rp 48.500',
    'Top Up OVO berhasil IDR 100,000.00',
  ];
  samples.forEach(s => Logger.log(JSON.stringify(parseText(s))));
}
