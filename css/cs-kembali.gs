/* ============================================================
   PENGEMBALIAN BARANG + STOK untuk project MEJA KERJA CS
   Port dari file Pengembalian di project Memo, tapi membaca spreadsheet memo lewat openById.
   Bergantung pada cs-token.gs (memoSs_, normTok_, MEMO_SS_ID).
   Sheet yang dipakai (di spreadsheet memo): MEMO_DATABASE, PRODUCTS, PENGEMBALIAN, REKAP_MEMO,
   MEMO_TOKEN, Import DATA_STOK.
   Halaman Pengembalian di project Memo tetap jalan, datanya sama (sheet PENGEMBALIAN).
============================================================ */
const KB_SHEET = 'PENGEMBALIAN';
const KB_HEADERS = ['ID', 'Tanggal', 'No Memo', 'Jenis', 'Kode Barang', 'Nama Barang', 'No Seri', 'Qty Kembali', 'Kondisi', 'Catatan', 'Oleh', 'Timestamp'];
const KB_KATEGORI = ['NBC'];        // kategori yang diharapkan kembali
const KB_TUJUAN = ['Pinjam'];       // tujuan yang diharapkan kembali (pengganti sementara otomatis bertujuan Pinjam)
const KB_TELAT = 30;                // hari; lewat ini ditandai terlambat
const KB_REKAP = 'REKAP_MEMO';
const KB_STOK_SHEET = 'Import DATA_STOK';
const KB_LABEL = { BELUM: 'Belum kembali', SEBAGIAN: 'Sebagian', KEMBALI: 'Kembali', TIDAK: 'Tidak kembali', BATAL: 'Batal kirim' };
const KB_FILTER = { 'Belum kembali': 'BELUM', 'Sebagian': 'SEBAGIAN', 'Kembali': 'KEMBALI', 'Tidak kembali': 'TIDAK', 'Batal kirim': 'BATAL' };

/* ---------- pembantu ---------- */

function kbKunci_(kode, nama, seri) {
  const n = function (s) { return String(s || '').trim().toUpperCase(); };
  return n(kode) + '|' + n(nama) + '|' + n(seri);
}
function kbTgl_(v) {
  if (v instanceof Date) return isNaN(v.getTime()) ? null : v;
  if (v === undefined || v === null || v === '') return null;
  const d = new Date(v);
  return isNaN(d.getTime()) ? null : d;
}
function kbFmt_(d, pola) { return d ? Utilities.formatDate(d, Session.getScriptTimeZone(), pola || 'dd/MM/yyyy') : ''; }
function kbDasar_(v) { return String(v || '').split('-')[0].trim().toUpperCase(); }
function kbUnik_(arr) {
  const s = {}, out = [];
  (arr || []).forEach(function (x) { x = String(x || '').trim(); if (x && !s[x]) { s[x] = 1; out.push(x); } });
  return out;
}
function kbUser_() { return (typeof _AUTH_USER !== 'undefined' && _AUTH_USER) || Session.getActiveUser().getEmail() || 'Tidak diketahui'; }

function kbSheet_(buat) {
  const ss = memoSs_();
  let sh = ss.getSheetByName(KB_SHEET);
  if (!sh && buat) {
    sh = ss.insertSheet(KB_SHEET);
    sh.getRange(1, 1, 1, KB_HEADERS.length).setValues([KB_HEADERS]).setFontWeight('bold').setBackground('#0d9488').setFontColor('#ffffff');
    sh.setFrozenRows(1);
    sh.getRange('B:B').setNumberFormat('dd/MM/yyyy');
    sh.getRange('E:G').setNumberFormat('@');
    sh.getRange('L:L').setNumberFormat('dd/MM/yyyy HH:mm');
    [150, 90, 110, 120, 110, 200, 120, 80, 90, 260, 160, 120].forEach(function (w, i) { sh.setColumnWidth(i + 1, w); });
  }
  return sh;
}

/** nomor (UPPER) -> { kunciItem: {key, kode, nama, seri, qty} } dari PRODUCTS */
function kbProduk_() {
  const peta = {};
  const sh = memoSs_().getSheetByName('PRODUCTS');
  if (!sh || sh.getLastRow() < 2) return peta;
  sh.getRange(2, 2, sh.getLastRow() - 1, 5).getValues().forEach(function (v) {   // B..F
    const nomor = String(v[0] || '').trim().toUpperCase();
    if (!nomor || !(v[1] || v[2])) return;
    const key = kbKunci_(v[1], v[2], v[3]);
    const list = peta[nomor] = peta[nomor] || {};
    if (!list[key]) list[key] = { key: key, kode: String(v[1] || '').trim(), nama: String(v[2] || '').trim(), seri: String(v[3] || '').trim(), qty: 0 };
    list[key].qty += Number(v[4]) || 1;
  });
  return peta;
}

/** nomor (UPPER) -> [entri] dari PENGEMBALIAN */
function kbEntri_() {
  const peta = {};
  const sh = kbSheet_(false);
  if (!sh || sh.getLastRow() < 2) return peta;
  sh.getRange(2, 1, sh.getLastRow() - 1, 12).getValues().forEach(function (v) {
    const nomor = String(v[2] || '').trim().toUpperCase();
    if (!nomor) return;
    (peta[nomor] = peta[nomor] || []).push({
      id: String(v[0] || ''), tanggal: kbTgl_(v[1]), jenis: String(v[3] || '').trim().toUpperCase(),
      kode: String(v[4] || ''), nama: String(v[5] || ''), seri: String(v[6] || ''), key: kbKunci_(v[4], v[5], v[6]),
      qty: Number(v[7]) || 0, kondisi: String(v[8] || ''), catatan: String(v[9] || ''), oleh: String(v[10] || '')
    });
  });
  return peta;
}

/** nomor memo (UPPER) yang punya tautan PENGGANTI_SEMENTARA di MEMO_TOKEN */
function kbSementara_() {
  const peta = {};
  const sh = memoSs_().getSheetByName('MEMO_TOKEN');
  if (!sh || sh.getLastRow() < 2) return peta;
  sh.getRange(2, 2, sh.getLastRow() - 1, 3).getValues().forEach(function (v) {   // B nomor, C token, D jenis
    if (String(v[2] || '').trim().toUpperCase() === 'PENGGANTI_SEMENTARA') peta[String(v[0] || '').trim().toUpperCase()] = 1;
  });
  return peta;
}

/** Catat ke log aktivitas (log.gs) tanpa mengganggu proses utama. */
function kbLog_(nomor, ringkas, detail) {
  try {
    if (typeof catatLog_ !== 'function') return;
    catatLog_({
      user: kbUser_(), kategori: 'MEMO', aksi: 'UBAH', sumber: 'APP', ref: nomor,
      token: typeof logTokenMemo_ === 'function' ? logTokenMemo_(nomor) : '', ringkas: ringkas, detail: detail || []
    });
  } catch (e) { console.error('kbLog_:', e); }
}

/* ---------- inti: hitung status ---------- */

function kbRingkas_(itemsMap, entri) {
  const per = {};
  Object.keys(itemsMap || {}).forEach(function (k) {
    const p = itemsMap[k];
    per[k] = { key: k, kode: p.kode, nama: p.nama, seri: p.seri, keluar: p.qty, kembali: 0, tidak: false, tglAkhir: null, catatan: [] };
  });
  let batal = null, tglCek = null;
  const catatanMemo = [];

  (entri || []).forEach(function (e) {
    if (e.jenis === 'BATAL') { batal = e; if (e.catatan) catatanMemo.push(e.catatan); return; }
    if (e.jenis === 'CATATAN') {
      if (e.catatan) catatanMemo.push(e.catatan);
      if (e.tanggal && (!tglCek || e.tanggal > tglCek)) tglCek = e.tanggal;
      return;
    }
    const it = per[e.key] || (per[e.key] = { key: e.key, kode: e.kode, nama: e.nama, seri: e.seri, keluar: 0, kembali: 0, tidak: false, tglAkhir: null, catatan: [] });
    if (e.jenis === 'KEMBALI') {
      it.kembali += e.qty;
      if (e.tanggal && (!it.tglAkhir || e.tanggal > it.tglAkhir)) it.tglAkhir = e.tanggal;
    } else if (e.jenis === 'TIDAK_KEMBALI') it.tidak = true;
    if (e.kondisi && e.kondisi !== 'Baik') it.catatan.push(e.kondisi);
    if (e.catatan) it.catatan.push(e.catatan);
  });

  const items = Object.keys(per).map(function (k) {
    const it = per[k];
    it.sisa = Math.max(0, it.keluar - it.kembali);
    if (it.kembali > 0 && it.kembali >= it.keluar) it.status = 'KEMBALI';
    else if (it.tidak) it.status = it.kembali > 0 ? 'SEBAGIAN' : 'TIDAK';
    else it.status = it.kembali > 0 ? 'SEBAGIAN' : 'BELUM';
    return it;
  });

  const beres = function (i) { return i.status === 'KEMBALI' || i.tidak; };
  const ada = items.some(function (i) { return i.kembali > 0 || i.tidak; });
  let status, perluRincian = false;
  if (batal) status = 'BATAL';
  else if (items.length && items.every(beres)) status = items.every(function (i) { return i.status === 'TIDAK'; }) ? 'TIDAK' : 'KEMBALI';
  else if (ada) status = 'SEBAGIAN';
  else if (tglCek) { status = 'SEBAGIAN'; perluRincian = true; }
  else status = 'BELUM';

  let tglAkhir = tglCek;
  items.forEach(function (i) { if (i.tglAkhir && (!tglAkhir || i.tglAkhir > tglAkhir)) tglAkhir = i.tglAkhir; });
  return { status: status, items: items, batal: batal, catatanMemo: catatanMemo, tglAkhir: tglAkhir, perluRincian: perluRincian };
}

function kbTeksItem_(it) {
  let w = '';
  if (it.status === 'KEMBALI') w = kbFmt_(it.tglAkhir, 'dd-MM-yyyy');
  else if (it.status === 'SEBAGIAN') w = 'SEBAGIAN ' + it.kembali + '/' + it.keluar;
  else if (it.status === 'TIDAK') w = 'TIDAK KEMBALI';
  return [w, kbUnik_(it.catatan).join('; ')];
}
function kbTeksRekap_(ring, pertama, kode, nama, seri) {
  let w = '', x = '';
  const k = kbKunci_(kode, nama, seri);
  const it = ring.items.filter(function (i) { return i.key === k; })[0];
  if (it) { const t = kbTeksItem_(it); w = t[0]; x = t[1]; }
  if (pertama) {
    if (ring.status === 'BATAL') w = 'BATAL KIRIM';
    else if (ring.perluRincian) w = 'KEMBALI ' + kbFmt_(ring.tglAkhir, 'dd-MM-yyyy') + ' (cek rincian)';
    if (ring.catatanMemo.length) x = kbUnik_([x].concat(ring.catatanMemo)).join('; ');
  }
  return [w, x];
}
function kbPQ_(ring) {
  const p = (ring.status === 'BELUM' || ring.status === 'TIDAK' || ring.status === 'BATAL') ? '' : (ring.tglAkhir || '');
  const beres = function (i) { return i.status === 'KEMBALI' || i.tidak; };
  const nm = function (i) { return i.nama + (i.seri ? ' (' + i.seri + ')' : ''); };
  let q = '';
  if (ring.status === 'BATAL') q = 'BATAL KIRIM';
  else if (ring.status === 'TIDAK') q = 'TIDAK KEMBALI';
  else if (ring.status === 'SEBAGIAN' || ring.status === 'KEMBALI') {
    const belum = ring.items.filter(function (i) { return !beres(i); }).map(nm);
    const tdk = ring.items.filter(function (i) { return i.tidak; }).map(nm);
    if (ring.status === 'SEBAGIAN') q = 'Sebagian kembali';
    if (belum.length) q += (q ? '; ' : '') + 'belum kembali: ' + belum.join(', ');
    if (tdk.length) q += (q ? '; ' : '') + 'tidak kembali: ' + tdk.join(', ');
  }
  let catatan = [].concat(ring.catatanMemo);
  ring.items.forEach(function (i) { catatan = catatan.concat(i.catatan); });
  catatan = kbUnik_(catatan);
  if (catatan.length) q += (q ? ' | ' : '') + catatan.join('; ');
  return [p, q];
}

/** Tulis ulang P:Q (MEMO_DATABASE) dan W:X (REKAP_MEMO) untuk satu memo. */
function kbSinkron_(nomor) {
  const N = String(nomor || '').trim().toUpperCase();
  const ring = kbRingkas_(kbProduk_()[N], kbEntri_()[N]);
  const ss = memoSs_();

  const ms = ss.getSheetByName('MEMO_DATABASE');
  if (ms && ms.getLastRow() > 1) {
    const col = ms.getRange(2, 1, ms.getLastRow() - 1, 1).getValues();
    for (let i = 0; i < col.length; i++) {
      if (String(col[i][0] || '').trim().toUpperCase() === N) { ms.getRange(i + 2, 16, 1, 2).setValues([kbPQ_(ring)]); break; }
    }
  }
  const rs = ss.getSheetByName(KB_REKAP);
  if (rs && rs.getLastRow() > 1) {
    const n = rs.getLastRow() - 1;
    const v = rs.getRange(2, 2, n, 18).getValues();   // B..S: nomor=0, kode=15, nama=16, seri=17
    let mulai = -1;
    for (let i = 0; i < n; i++) if (String(v[i][0] || '').trim().toUpperCase() === N) { mulai = i; break; }
    if (mulai !== -1) {
      let akhir = mulai;
      while (akhir + 1 < n) {
        const b = String(v[akhir + 1][0] || '').trim().toUpperCase();
        if (b === '' || b === N) akhir++; else break;
      }
      const out = [];
      for (let i = mulai; i <= akhir; i++) out.push(kbTeksRekap_(ring, i === mulai, v[i][15], v[i][16], v[i][17]));
      rs.getRange(mulai + 2, 23, out.length, 2).setValues(out);
    }
  }
}

/* ---------- dipanggil frontend (daftarkan di API_FN) ---------- */

/** Daftar memo yang diharapkan kembali. f: '' (belum selesai), 'Belum kembali', 'Sebagian', 'Kembali', 'Tidak kembali', 'Batal kirim', 'Semua' */
function kembaliDaftar(q, f) {
  assertInternal_();
  q = String(q || '').trim().toUpperCase(); f = String(f || '').trim();
  const pilih = f === 'Semua' ? 'SEMUA' : (KB_FILTER[f] || 'TERBUKA');
  const ms = memoSs_().getSheetByName('MEMO_DATABASE');
  if (!ms || ms.getLastRow() < 2) return { items: [], total: 0 };

  const rows = ms.getRange(2, 1, ms.getLastRow() - 1, 15).getValues();
  const produk = kbProduk_(), entri = kbEntri_(), sem = kbSementara_();
  const hitung = { BELUM: 0, SEBAGIAN: 0, KEMBALI: 0, TIDAK: 0, BATAL: 0 }, lihat = {}, out = [], cnt = {};
  let telatN = 0;
  const hariIni = new Date();
  rows.forEach(function (r) { const n = String(r[0] || '').trim().toUpperCase(); if (n) cnt[n] = (cnt[n] || 0) + 1; });

  rows.forEach(function (r, idx) {
    const nomor = String(r[0] || '').trim();
    if (!nomor) return;
    const N = nomor.toUpperCase();
    if (lihat[N]) return; lihat[N] = 1;

    const kat = String(r[4] || ''), tujuan = String(r[3] || '');
    const diharap = KB_KATEGORI.indexOf(kbDasar_(kat)) !== -1 || KB_TUJUAN.indexOf(tujuan) !== -1 || !!sem[N];
    if (!diharap && !entri[N]) return;

    const ring = kbRingkas_(produk[N], entri[N]);
    if (q) {
      const hay = (N + ' ' + r[2] + ' ' + ring.items.map(function (i) { return i.nama + ' ' + i.seri; }).join(' ')).toUpperCase();
      if (hay.indexOf(q) === -1) return;
    }
    const tgl = kbTgl_(r[1]);
    const terbuka = ring.status === 'BELUM' || ring.status === 'SEBAGIAN';
    const umur = (terbuka && tgl) ? Math.floor((hariIni - tgl) / 86400000) : null;
    hitung[ring.status]++;
    if (umur !== null && umur >= KB_TELAT) telatN++;

    if (pilih === 'TERBUKA' ? !terbuka : (pilih !== 'SEMUA' && ring.status !== pilih)) return;
    out.push({
      _i: idx, nomor: nomor, tgl: kbFmt_(tgl), untuk: String(r[2] || ''), tujuan: tujuan, kategori: kat,
      status: ring.status, label: KB_LABEL[ring.status], perluRincian: ring.perluRincian,
      umur: umur, telat: umur !== null && umur >= KB_TELAT,
      nItem: ring.items.length,
      nBeres: ring.items.filter(function (i) { return i.status === 'KEMBALI' || i.tidak; }).length,
      barang: ring.items.slice(0, 2).map(function (i) { return i.nama; }).join(', ') + (ring.items.length > 2 ? ' +' + (ring.items.length - 2) : ''),
      ganda: cnt[N] > 1
    });
  });

  out.sort(function (a, b) { return ((b.umur === null ? -1 : b.umur) - (a.umur === null ? -1 : a.umur)) || (b._i - a._i); });
  return {
    items: out.slice(0, 300), total: out.length,
    hint: 'Belum kembali ' + hitung.BELUM + ' · Sebagian ' + hitung.SEBAGIAN + ' · Kembali ' + hitung.KEMBALI + ' · Terlambat (>' + KB_TELAT + ' hari) ' + telatN
  };
}

function kembaliDetail(nomor) {
  assertInternal_();
  const N = String(nomor || '').trim().toUpperCase();
  if (!N) throw new Error('Nomor kosong');
  const ms = memoSs_().getSheetByName('MEMO_DATABASE');
  let memo = null;
  if (ms && ms.getLastRow() > 1) {
    const v = ms.getRange(2, 1, ms.getLastRow() - 1, 15).getValues();
    for (let i = 0; i < v.length; i++) {
      if (String(v[i][0] || '').trim().toUpperCase() === N) {
        memo = { nomor: String(v[i][0]).trim(), tanggal: kbFmt_(kbTgl_(v[i][1])), tgl: kbTgl_(v[i][1]), untuk: String(v[i][2] || ''), tujuan: String(v[i][3] || ''),
                 kategori: String(v[i][4] || ''), keterangan: String(v[i][7] || ''), diminta: String(v[i][8] || '') };
        break;
      }
    }
  }
  if (!memo) throw new Error('Memo ' + nomor + ' tidak ditemukan.');
  const entri = kbEntri_()[N] || [];
  const ring = kbRingkas_(kbProduk_()[N], entri);
  const terbuka = ring.status === 'BELUM' || ring.status === 'SEBAGIAN';
  const umur = (terbuka && memo.tgl) ? Math.floor((new Date() - memo.tgl) / 86400000) : null;
  delete memo.tgl;
  return {
    memo: memo, status: ring.status, label: KB_LABEL[ring.status], perluRincian: ring.perluRincian,
    umur: umur, telat: umur !== null && umur >= KB_TELAT,
    token: typeof logTokenMemo_ === 'function' ? logTokenMemo_(nomor) : '',
    items: ring.items.map(function (i) {
      return { key: i.key, kode: i.kode, nama: i.nama, seri: i.seri, keluar: i.keluar, kembali: i.kembali, sisa: i.sisa, status: i.status, tidak: i.tidak, tglAkhir: kbFmt_(i.tglAkhir) };
    }),
    riwayat: entri.slice().reverse().map(function (e) {
      return { id: e.id, tanggal: kbFmt_(e.tanggal), jenis: e.jenis, nama: e.nama, seri: e.seri, qty: e.qty, kondisi: e.kondisi, catatan: e.catatan, oleh: e.oleh };
    })
  };
}

/** Ringkasan kecil untuk kartu "Pengembalian" di detail memo. */
function kembaliRingkas(nomor) {
  assertInternal_();
  const N = String(nomor || '').trim().toUpperCase();
  const ms = memoSs_().getSheetByName('MEMO_DATABASE');
  if (!N || !ms || ms.getLastRow() < 2) return { ada: false, diharap: false, nItem: 0 };
  let tujuan = '', kat = '', tgl = null, ketemu = false;
  ms.getRange(2, 1, ms.getLastRow() - 1, 5).getValues().some(function (r) {
    if (String(r[0] || '').trim().toUpperCase() !== N) return false;
    ketemu = true; tgl = kbTgl_(r[1]); tujuan = String(r[3] || ''); kat = String(r[4] || ''); return true;
  });
  if (!ketemu) return { ada: false, diharap: false, nItem: 0 };
  const entri = kbEntri_()[N];
  const ring = kbRingkas_(kbProduk_()[N], entri);
  const diharap = KB_KATEGORI.indexOf(kbDasar_(kat)) !== -1 || KB_TUJUAN.indexOf(tujuan) !== -1 || !!kbSementara_()[N];
  const terbuka = ring.status === 'BELUM' || ring.status === 'SEBAGIAN';
  const umur = (terbuka && tgl) ? Math.floor((new Date() - tgl) / 86400000) : null;
  return {
    ada: !!(entri && entri.length), diharap: diharap, status: ring.status, nItem: ring.items.length,
    nBeres: ring.items.filter(function (i) { return i.status === 'KEMBALI' || i.tidak; }).length,
    umur: umur, telat: umur !== null && umur >= KB_TELAT,
    belum: ring.items.filter(function (i) { return !(i.status === 'KEMBALI' || i.tidak); }).map(function (i) { return { nama: i.nama, seri: i.seri, sisa: i.sisa }; })
  };
}

/** data = { nomor, tanggal:'yyyy-MM-dd', catatan, items:[{ key, qty, kondisi, jenis:'KEMBALI'|'TIDAK_KEMBALI' }] } */
function kembaliSimpan(data) {
  assertInternal_();
  const user = kbUser_();
  const nomor = String(data && data.nomor || '').trim();
  if (!nomor) throw new Error('Nomor memo kosong');
  const N = nomor.toUpperCase();
  const tgl = data.tanggal ? new Date(data.tanggal + 'T00:00:00') : new Date();
  if (isNaN(tgl.getTime())) throw new Error('Tanggal tidak valid.');
  if (tgl > new Date()) throw new Error('Tanggal kembali tidak boleh di masa depan.');
  const catatan = String(data.catatan || '').trim().substring(0, 300);
  const items = Array.isArray(data.items) ? data.items : [];
  const detail = [];

  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const ring = kbRingkas_(kbProduk_()[N], kbEntri_()[N]);
    const byKey = {};
    ring.items.forEach(function (i) { byKey[i.key] = i; });
    const now = new Date(), baris = [];

    items.forEach(function (x) {
      const it = byKey[x.key];
      if (!it) throw new Error('Barang tidak ditemukan di memo ini.');
      if (x.jenis === 'TIDAK_KEMBALI') {
        if (!it.tidak) { baris.push([Utilities.getUuid(), tgl, nomor, 'TIDAK_KEMBALI', it.kode, it.nama, it.seri, 0, '', catatan, user, now]); detail.push({ f: it.nama, a: '', b: 'Tidak kembali' }); }
        return;
      }
      const qty = Math.floor(Number(x.qty) || 0);
      if (qty <= 0) return;
      if (qty > it.sisa) throw new Error(it.nama + ': qty kembali (' + qty + ') melebihi sisa (' + it.sisa + ').');
      const kond = String(x.kondisi || 'Baik');
      baris.push([Utilities.getUuid(), tgl, nomor, 'KEMBALI', it.kode, it.nama, it.seri, qty, kond, catatan, user, now]);
      detail.push({ f: it.nama + (it.seri ? ' (' + it.seri + ')' : ''), a: '', b: 'Kembali ' + qty + ' · ' + kond });
    });
    if (!baris.length) throw new Error('Belum ada pengembalian yang diisi.');

    const sh = kbSheet_(true);
    sh.getRange(sh.getLastRow() + 1, 1, baris.length, 12).setValues(baris);
    kbSinkron_(nomor);
  } finally { lock.releaseLock(); }

  kbLog_(nomor, 'Mencatat pengembalian barang memo ' + nomor + ' (' + detail.length + ' barang)', detail);
  return { success: true };
}

function kembaliBatal(nomor, catatan) {
  assertInternal_();
  const n = String(nomor || '').trim(), N = n.toUpperCase();
  if (!n) throw new Error('Nomor kosong');
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    if ((kbEntri_()[N] || []).some(function (e) { return e.jenis === 'BATAL'; })) throw new Error('Memo ini sudah ditandai batal kirim.');
    const sh = kbSheet_(true), now = new Date();
    sh.getRange(sh.getLastRow() + 1, 1, 1, 12).setValues([[Utilities.getUuid(), now, n, 'BATAL', '', '', '', 0, '', String(catatan || '').trim().substring(0, 300), kbUser_(), now]]);
    kbSinkron_(n);
  } finally { lock.releaseLock(); }
  kbLog_(n, 'Menandai batal kirim memo ' + n);
  return { success: true };
}

function kembaliHapus(nomor, id) {
  assertInternal_();
  const N = String(nomor || '').trim().toUpperCase(), ID = String(id || '').trim();
  if (!N || !ID) throw new Error('Data tidak lengkap');
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const sh = kbSheet_(false);
    if (!sh || sh.getLastRow() < 2) throw new Error('Catatan tidak ditemukan.');
    const v = sh.getRange(2, 1, sh.getLastRow() - 1, 3).getValues();
    let baris = -1;
    for (let i = 0; i < v.length; i++) if (String(v[i][0]) === ID && String(v[i][2]).trim().toUpperCase() === N) { baris = i + 2; break; }
    if (baris === -1) throw new Error('Catatan tidak ditemukan.');
    sh.deleteRow(baris);
    kbSinkron_(nomor);
  } finally { lock.releaseLock(); }
  kbLog_(nomor, 'Menghapus catatan pengembalian memo ' + nomor);
  return { success: true };
}

/** Sumber dropdown di tabel barang memo: [nama, no seri, status, kode] dari sheet Import DATA_STOK. */
function stokOpsi() {
  assertInternal_();
  const cache = CacheService.getScriptCache(), c = cache.get('stok_opsi');
  if (c) { try { return JSON.parse(c); } catch (e) {} }
  const sh = memoSs_().getSheetByName(KB_STOK_SHEET);
  if (!sh || sh.getLastRow() < 2) return { items: [], ada: false };
  const v = sh.getRange(1, 1, sh.getLastRow(), Math.max(sh.getLastColumn(), 6)).getValues();
  const head = v[0].map(function (h) { return String(h || ''); });
  const cari = function (re, def) { for (let i = 0; i < head.length; i++) if (re.test(head[i])) return i; return def; };
  const cKode = cari(/kode\s*barang/i, 1), cNama = cari(/nama\s*(produk|barang)/i, 2), cStat = cari(/^\s*status/i, 4), cSeri = cari(/no\.?\s*seri|serial/i, 5);
  const items = [];
  for (let i = 1; i < v.length; i++) {
    const nama = String(v[i][cNama] || '').trim();
    if (!nama) continue;
    items.push([nama, String(v[i][cSeri] || '').trim(), String(v[i][cStat] || '').trim(), String(v[i][cKode] || '').trim()]);
  }
  const hasil = { items: items, ada: true };
  try { cache.put('stok_opsi', JSON.stringify(hasil), 300); } catch (e) {}
  return hasil;
}
