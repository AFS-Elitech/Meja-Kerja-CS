/* Tab Perbaikan: filter selesai/belum, urut per status/tanggal/customer, warna + ikon + persen per progress.
   Memakai global dari index.html: $, esc, K, S, muat, setTab, tglParse, tglFmt, ls. */
(function () {
  if (typeof K === 'undefined' || !K.perbaikan) return;

  /* urutan = urutan kelompok. Pola dicek dari atas ke bawah lewat CEK di bawah. */
  var ST = {
    belum:  { n: 'Belum diterima',     p: 0,   c: '#868e96', i: 'fa-hourglass-start' },
    terima: { n: 'Barang diterima',    p: 20,  c: '#2f6bff', i: 'fa-box-open' },
    cek:    { n: 'Pengecekan teknisi', p: 40,  c: '#7048e8', i: 'fa-magnifying-glass' },
    part:   { n: 'Menunggu sparepart', p: 40,  c: '#e03131', i: 'fa-gears' },
    baik:   { n: 'Perbaikan',          p: 40,  c: '#e8590c', i: 'fa-screwdriver-wrench' },
    qc:     { n: 'QC / kalibrasi',     p: 60,  c: '#b08900', i: 'fa-clipboard-check' },
    siap:   { n: 'Siap dikirim',       p: 80,  c: '#0c8599', i: 'fa-truck-ramp-box' },
    lain:   { n: 'Status lain',        p: null, c: '#868e96', i: 'fa-circle-question' },
    kirim:  { n: 'Sudah dikirim',      p: 100, c: '#2b8a3e', i: 'fa-truck', selesai: true },
    batal:  { n: 'Batal servis',       p: null, c: '#495057', i: 'fa-ban', selesai: true }
  };
  var URUT = Object.keys(ST);
  var CEK = [
    ['belum',  /belum.*(diterima|datang)/],
    ['part',   /(menunggu|tunggu|indent|inden).*(spare ?part|part|suku cadang)/],
    ['siap',   /siap (di)?(kirim|ambil)|menunggu (pengiriman|diambil)/],
    ['kirim',  /dikirim|terkirim|sudah diambil|telah diambil|diterima (customer|pelanggan|user)/],
    ['qc',     /\bqc\b|quality|kalibrasi/],
    ['cek',    /cek|pengecekan|analisa/],
    ['baik',   /perbaikan|diperbaiki|pengerjaan|dikerjakan/],
    ['siap',   /selesai/],
    ['terima', /diterima|masuk/]
  ];
  function status(x) {
    if (x.batal) return 'batal';
    var t = String(x.progress || '').toLowerCase();
    for (var i = 0; i < CEK.length; i++) if (CEK[i][1].test(t)) return CEK[i][0];
    return 'lain';
  }
  function tgl(x) {
    var s = String(x.tglMasuk || ''), m = s.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})/);
    var d = m ? new Date(+m[3], +m[2] - 1, +m[1]) : tglParse(s);
    return d && !isNaN(d) ? d : null;
  }
  function waktu(x) { var d = tgl(x); return d ? d.getTime() : 0; }
  function cust(x) { return String(x.customer || '-').trim().toUpperCase(); }

  var F = { f: 'semua', u: 'tglb' }, data = null;
  try { var sim = JSON.parse(localStorage.getItem('mkcs_pf') || '{}'); F.f = sim.f || F.f; F.u = sim.u || F.u; } catch (e) {}

  var bar = document.createElement('div');
  bar.id = 'pfb'; bar.hidden = true;
  bar.innerHTML = '<div class="pfs" role="group" aria-label="Filter penyelesaian">' +
    '<button type="button" data-pf="belum">Belum selesai <i></i></button>' +
    '<button type="button" data-pf="selesai">Selesai <i></i></button>' +
    '<button type="button" data-pf="semua">Semua <i></i></button></div>' +
    '<select aria-label="Urutkan"><option value="status">Urut: Status</option><option value="tglb">Urut: Tanggal terbaru</option>' +
    '<option value="tgll">Urut: Tanggal terlama</option><option value="cust">Urut: Customer</option></select>';
  $('list').before(bar);
  var sel = bar.querySelector('select');
  sel.value = F.u;

  function simpan() { try { localStorage.setItem('mkcs_pf', JSON.stringify(F)); } catch (e) {} }

  function kartu(x) {
    var k = x._s, s = ST[k], label = k == 'lain' ? (x.progress || s.n) : s.n;
    return '<button class="row pfr' + (x.token == S.id ? ' on' : '') + '" data-id="' + esc(x.token) + '" style="--c:' + s.c + '">' +
      '<b>' + esc(x.produk) + (x.noSeri ? ' <small style="display:inline">' + esc(x.noSeri) + '</small>' : '') + '</b>' +
      '<small>' + esc(x.customer) + '</small>' +
      '<span class="pfm"><span class="pfc" title="' + esc(x.progress || '') + '"><i class="fas ' + s.i + '"></i> ' + esc(label) +
      (s.p === null ? '' : ' · ' + s.p + '%') + '</span><small>Masuk ' + esc(x.tglMasuk) + '</small></span>' +
      (s.p === null ? '' : '<span class="pfp" aria-hidden="true"><i style="width:' + s.p + '%"></i></span>') +
      (x.keluhan ? '<p>' + esc(x.keluhan) + '</p>' : '') + '</button>';
  }

  function gambar() {
    if (!data || S.k != 'perbaikan') return;
    var semua = data.items.slice();
    semua.forEach(function (x) { x._s = status(x); });
    var beres = function (x) { return !!ST[x._s].selesai; };
    var n = { semua: semua.length, selesai: semua.filter(beres).length };
    n.belum = n.semua - n.selesai;
    [].forEach.call(bar.querySelectorAll('[data-pf]'), function (b) {
      var on = b.dataset.pf == F.f;
      b.classList.toggle('on', on); b.setAttribute('aria-pressed', on);
      b.querySelector('i').textContent = n[b.dataset.pf];
    });

    var a = semua.filter(function (x) { return F.f == 'semua' || beres(x) == (F.f == 'selesai'); });
    var baru = function (p, q) { return waktu(q) - waktu(p); };
    a.sort(function (p, q) {
      if (F.u == 'tgll') return waktu(p) - waktu(q);
      if (F.u == 'status') return (URUT.indexOf(p._s) - URUT.indexOf(q._s)) || baru(p, q);
      if (F.u == 'cust') return cust(p).localeCompare(cust(q)) || baru(p, q);
      return baru(p, q);
    });

    var kel = function (x) {
      if (F.u == 'status') return ST[x._s].n;
      if (F.u == 'cust') return cust(x);
      var d = tgl(x); return d ? tglFmt(d).slice(3) : 'Tanpa tanggal';
    };
    var jml = {};
    a.forEach(function (x) { var g = kel(x); jml[g] = (jml[g] || 0) + 1; });

    var potong = data.total > semua.length;
    $('cnt').textContent = a.length + ' data';
    var h = '';
    if (potong) h += '<div class="pfw">Hanya ' + semua.length + ' dari ' + data.total + ' data yang dimuat. Filter dan urutan berlaku untuk data yang dimuat; persempit kata kunci.</div>';
    if (data.hint) h += '<div class="state" style="padding:8px">' + esc(data.hint) + '</div>';
    var lalu = null;
    a.forEach(function (x) {
      var g = kel(x);
      if (g !== lalu) { lalu = g; h += '<div class="pfg">' + esc(g) + ' <span>' + jml[g] + '</span></div>'; }
      h += kartu(x);
    });
    if (!a.length) {
      h += '<div class="state">' + (F.f == 'selesai' && data.aktifSaja
        ? 'Daftar ini hanya memuat unit aktif. Ketik minimal 3 huruf untuk mencari unit yang sudah selesai.'
        : 'Tidak ada data. Ubah kata kunci atau filter.') + '</div>';
    }
    $('list').innerHTML = h;
  }

  var muat0 = muat;
  muat = function () {
    bar.hidden = S.k != 'perbaikan';
    if (S.k != 'perbaikan') return muat0.apply(this, arguments);
    var my = ++S.n, q = $('lq').value.trim();
    S.ld = 1; data = null;
    $('list').innerHTML = '<div class="sk"></div><div class="sk"></div><div class="sk"></div>';
    return K.perbaikan.list(q).then(function (r) {
      if (my != S.n) return;
      data = { items: r.items || [], total: r.total, hint: r.hint, aktifSaja: q.replace(/\s/g, '').length < 3 };
      gambar();
    }).catch(function (e) { if (my == S.n) $('list').innerHTML = '<div class="state">' + esc(e.message) + '</div>'; });
  };
  var tab0 = setTab;
  setTab = function (k, v) { var p = tab0(k, v); bar.hidden = S.k != 'perbaikan'; return p; };

  bar.addEventListener('click', function (e) {
    var b = e.target.closest('[data-pf]');
    if (b) { F.f = b.dataset.pf; simpan(); gambar(); $('list').scrollTop = 0; }
  });
  sel.addEventListener('change', function () { F.u = sel.value; simpan(); gambar(); $('list').scrollTop = 0; });

  var css = document.createElement('style');
  css.textContent =
    '#pfb{display:flex;flex-wrap:wrap;gap:8px;padding:8px 12px;border-bottom:1px solid var(--line)}#pfb[hidden]{display:none}' +
    '.pfs{display:flex;flex:1 1 100%;border:1.5px solid var(--line);border-radius:18px;overflow:hidden}' +
    '.pfs button{flex:1;padding:6px 4px;font-size:.76rem;font-weight:600;color:var(--soft)}' +
    '.pfs button.on{background:var(--ac);color:var(--acf)}.pfs i{font-style:normal;opacity:.75;margin-left:2px}' +
    '#pfb select{flex:1;padding:6px 10px;border:1.5px solid var(--line);border-radius:18px;background:var(--panel);font-size:.8rem}' +
    '.pfg{display:flex;justify-content:space-between;gap:8px;padding:6px 4px;font-size:.74rem;font-weight:700;color:var(--soft)}' +
    '.pfw{padding:8px 10px;margin-bottom:8px;border-radius:10px;background:rgba(240,140,0,.14);font-size:.76rem}' +
    '.pfm{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:6px;margin-top:6px}' +
    '.row .pfm small{margin:0}' +
    '.pfc{display:inline-flex;align-items:center;gap:5px;padding:2px 9px;border-radius:12px;font-size:.72rem;font-weight:700;' +
    'color:color-mix(in srgb,var(--c) 75%,currentColor);background:color-mix(in srgb,var(--c) 15%,transparent)}' +
    '.pfp{display:block;height:5px;margin-top:6px;border-radius:3px;background:var(--panel);overflow:hidden}.pfp i{display:block;height:100%;background:var(--c)}';
  document.head.appendChild(css);
  bar.hidden = S.k != 'perbaikan';
  if (!bar.hidden && !$('app').hidden) S.lp = muat();
})();
