/* Daftar tab Komplain dan Perbaikan: filter selesai/belum, urut tanggal/status,
   filter customer (ketik + dropdown), warna + ikon + persen per progress.
   Komplain mengambil progress dari data perbaikan (dicocokkan lewat token / no. seri).
   Memakai global dari index.html: $, esc, api, K, S, muat, setTab, tglParse, tglFmt. */
(function () {
  if (typeof K === 'undefined' || !K.perbaikan) return;

  var ST = {
    belum:  { n: 'Belum diterima',     p: 0,    c: '#868e96', i: 'fa-hourglass-start' },
    terima: { n: 'Barang diterima',    p: 20,   c: '#2f6bff', i: 'fa-box-open' },
    cek:    { n: 'Pengecekan teknisi', p: 40,   c: '#7048e8', i: 'fa-magnifying-glass' },
    part:   { n: 'Menunggu sparepart', p: 40,   c: '#e03131', i: 'fa-gears' },
    baik:   { n: 'Perbaikan',          p: 40,   c: '#e8590c', i: 'fa-screwdriver-wrench' },
    qc:     { n: 'QC / kalibrasi',     p: 60,   c: '#b08900', i: 'fa-clipboard-check' },
    siap:   { n: 'Menunggu pengiriman', p: 80,  c: '#0c8599', i: 'fa-truck-ramp-box' },
    lain:   { n: 'Status lain',        p: null, c: '#868e96', i: 'fa-circle-question' },
    kirim:  { n: 'Sudah dikirim',      p: 100,  c: '#2b8a3e', i: 'fa-truck', selesai: true },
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
  function cust(x) { return String(x.customer || '-').trim().toUpperCase(); }

  var SIMPAN = { perbaikan: 'mkcs_pf2', komplain: 'mkcs_kf' };
  var F = { f: 'semua', u: 'tglb', c: '' };
  function pakai(k) { return k == 'perbaikan' || k == 'komplain'; }
  function muatPilihan(k) {
    F = { f: 'semua', u: 'tglb', c: '' };
    try { var sim = JSON.parse(localStorage.getItem(SIMPAN[k]) || '{}'); F.f = sim.f || F.f; F.u = sim.u || F.u; } catch (e) {}
  }
  function simpan() {
    var f = F.f.indexOf('j:') === 0 ? 'semua' : F.f;
    try { localStorage.setItem(SIMPAN[S.k], JSON.stringify({ f: f, u: F.u })); } catch (e) {}
  }
  function jenis() { return F.f.indexOf('j:') === 0 ? F.f.slice(2) : ''; }
  muatPilihan(S.k);

  var cache = {}, data = null, batas = 100;
  var api0 = api;
  api = function (fn) {
    var p = api0.apply(this, arguments);
    if (/(Simpan|Hapus|Pulihkan|Ubah)/.test(fn)) p.then(function () { cache = {}; }, function () {});
    return p;
  };

  /* ---------- kontrol: gaya sama dengan Komplain (dropdown) dan Memo (tombol pil) ---------- */
  var sel = document.createElement('select');
  sel.id = 'pfs'; sel.hidden = true; sel.setAttribute('aria-label', 'Filter penyelesaian');
  var DASAR = '<option value="semua">Semua</option><option value="belum">Belum selesai</option><option value="selesai">Selesai</option>';
  function isiPilihan() {
    sel.innerHTML = DASAR + (S.k == 'komplain' ? '<optgroup label="Jenis komplain">' +
      K.komplain.fl.map(function (o) { return '<option value="j:' + esc(o) + '">' + esc(o) + '</option>'; }).join('') + '</optgroup>' : '');
    sel.value = F.f;
  }
  $('lf').after(sel);

  var bar = document.createElement('div');
  bar.id = 'pfb'; bar.className = 'kbm'; bar.hidden = true;
  bar.innerHTML = '<button type="button" data-u="tgl">Terbaru</button><button type="button" data-u="status">Status</button>' +
    '<div class="pfc-w"><input id="pfc" type="text" placeholder="Customer…" autocomplete="off" role="combobox" aria-expanded="false" aria-label="Filter customer">' +
    '<button type="button" class="pfc-x" aria-label="Hapus filter customer" hidden><i class="fas fa-xmark"></i></button>' +
    '<div class="pfc-d" role="listbox" hidden></div></div>';
  document.querySelector('#mn .pane .lt').after(bar);
  var inp = bar.querySelector('#pfc'), dd = bar.querySelector('.pfc-d'), hapus = bar.querySelector('.pfc-x');

  function tampil() {
    var on = pakai(S.k);
    bar.hidden = !on; sel.hidden = !on;
    if (on) { $('lf').hidden = true; if (sel.dataset.k != S.k) { sel.dataset.k = S.k; isiPilihan(); } }
  }

  /* ---------- data ---------- */
  function simpanan(kunci, buat) {
    var c = cache[kunci];
    if (c && Date.now() - c.t < 60000) return c.p;
    c = cache[kunci] = { t: Date.now(), p: buat() };
    c.p.catch(function () { delete cache[kunci]; });
    return c.p;
  }
  function semuaPerbaikan() { return simpanan('perbaikan', function () { return api('perbaikanSemua'); }); }

  /* data perbaikan yang cocok dengan satu komplain */
  function pencocok(items) {
    var tok = {}, seri = {};
    items.forEach(function (p) {
      if (p.token) tok[p.token] = p;
      var n = String(p.noSeri || '').trim().toUpperCase();
      if (n.length > 3) (seri[n] = seri[n] || []).push(p);
    });
    return function (x) {
      if (tok[x.token]) return tok[x.token];
      var a = tgl({ tglMasuk: x.tgl }), hasil = null, jarak = 45 * 864e5;
      if (!a) return null;
      (seri[String(x.noSeri || '').trim().toUpperCase()] || []).forEach(function (p) {
        var b = tgl(p), j = b ? Math.abs(b - a) : Infinity;
        if (j <= jarak) { jarak = j; hasil = p; }
      });
      return hasil;
    };
  }

  function ambilKomplain() {
    var q = $('lq').value.trim(), j = jenis();
    var daftar = function () {
      return K.komplain.list(q, j).then(function (r) { return { items: r.items || [], lengkap: false, total: r.total }; });
    };
    var komplain = j ? daftar() : simpanan('komplain', function () {
      return api('komplainSemua').then(function (r) { return { items: r.items || [], lengkap: true }; });
    }).catch(daftar); /* backend belum dipasang: pakai daftar lama */
    var perbaikan = semuaPerbaikan().then(function (r) { return r.items || []; }, function () { return null; });
    return Promise.all([komplain, perbaikan]).then(function (h) {
      var cari = pencocok(h[1] || []);
      return {
        lengkap: h[0].lengkap, total: h[0].total, tanpaProgress: !h[1],
        items: h[0].items.map(function (x) {
          var p = cari(x);
          return { token: x.token, produk: x.produk || '-', noSeri: x.noSeri, customer: x.customer, keluhan: x.keluhan,
            tglMasuk: x.tgl, solusi: x.solusi || 'Belum ada solusi', progress: p ? p.progress : '', batal: p ? p.batal : false };
        })
      };
    });
  }

  function ambil() {
    if (S.k == 'komplain') return ambilKomplain();
    return semuaPerbaikan().then(function (r) { return { items: r.items || [], lengkap: true }; }, function (e) {
      /* backend belum dipasang: pakai daftar lama */
      return K.perbaikan.list($('lq').value.trim()).then(function (r) {
        return { items: r.items || [], lengkap: false, total: r.total, pesan: e.message };
      });
    });
  }

  function cocokCari() {
    var q = $('lq').value.trim().toLowerCase();
    if (!q || !data.lengkap) return data.items;
    var kata = q.split(/\s+/);
    return data.items.filter(function (x) {
      var s = [x.token, x.produk, x.noSeri, x.customer, x.keluhan, x.solusi].join(' ').toLowerCase();
      return kata.every(function (k) { return s.indexOf(k) !== -1; });
    });
  }
  function beres(x) { return !!ST[x._s].selesai; }
  function lolosStatus(x) { return F.f == 'semua' || !!jenis() || beres(x) == (F.f == 'selesai'); }
  function lolosCust(x) { return !F.c || cust(x).indexOf(F.c) !== -1; }

  /* ---------- daftar ---------- */
  function kartu(x) {
    var k = x._s, s = ST[k], label = k == 'lain' ? (x.progress || x.solusi || s.n) : s.n;
    var kapan = x.solusi === undefined ? 'Masuk ' + (x.tglMasuk || '-') : (x.tglMasuk || '-') + (label == x.solusi ? '' : ' · ' + x.solusi);
    return '<button class="row pfr' + (x.token == S.id ? ' on' : '') + '" data-id="' + esc(x.token) + '" style="--c:' + s.c + '">' +
      '<b>' + esc(x.produk) + (x.noSeri ? ' <small style="display:inline">' + esc(x.noSeri) + '</small>' : '') + '</b>' +
      '<small>' + esc(x.customer) + '</small>' +
      '<span class="pfm"><span class="pfc" title="' + esc(x.progress || '') + '"><i class="fas ' + s.i + '"></i> ' + esc(label) +
      (s.p === null ? '' : ' · ' + s.p + '%') + '</span><small>' + esc(kapan) + '</small></span>' +
      (s.p === null ? '' : '<span class="pfp" aria-hidden="true"><i style="width:' + s.p + '%"></i></span>') +
      (x.keluhan ? '<p>' + esc(x.keluhan) + '</p>' : '') + '</button>';
  }

  function gambar() {
    if (!data || data.k != S.k) return;
    sel.value = F.f;
    var tb = bar.querySelector('[data-u=tgl]'), sb = bar.querySelector('[data-u=status]');
    tb.textContent = F.u == 'tgll' ? 'Terlama' : 'Terbaru';
    tb.title = 'Urut tanggal masuk (klik lagi untuk membalik)';
    tb.classList.toggle('on', F.u != 'status'); sb.classList.toggle('on', F.u == 'status');
    hapus.hidden = !inp.value;

    var a = cocokCari();
    a.forEach(function (x) { if (!x._s) { x._s = status(x); var d = tgl(x); x._w = d ? d.getTime() : 0; } });
    a = a.filter(function (x) { return lolosStatus(x) && lolosCust(x); });
    a.sort(function (p, q) {
      if (F.u == 'tgll') return p._w - q._w;
      if (F.u == 'status') return (URUT.indexOf(p._s) - URUT.indexOf(q._s)) || (q._w - p._w);
      return q._w - p._w;
    });

    var kel = function (x) {
      if (F.u == 'status') return ST[x._s].n;
      return x._w ? tglFmt(new Date(x._w)).slice(3) : 'Tanpa tanggal';
    };
    var jml = {};
    a.forEach(function (x) { var g = kel(x); jml[g] = (jml[g] || 0) + 1; });

    $('cnt').textContent = a.length + ' data' + (!data.lengkap && data.total > data.items.length ? ' (dari ' + data.total + ')' : '');
    var h = '';
    if (!data.lengkap) h += '<div class="pfw">' + (S.k == 'komplain'
      ? 'Menampilkan ' + data.items.length + ' dari ' + (data.total || data.items.length) + ' komplain. Filter dan urutan hanya berlaku untuk yang tampil; gunakan pencarian untuk data lain.'
      : 'Daftar lengkap belum tersedia (' + esc(data.pesan || '') + '). Yang tampil hanya unit aktif atau 40 hasil pencarian.') + '</div>';
    if (data.tanpaProgress) h += '<div class="pfw">Progress perbaikan gagal dimuat.</div>';
    var lalu = null;
    a.slice(0, batas).forEach(function (x) {
      var g = kel(x);
      if (g !== lalu) { lalu = g; h += '<div class="pfg">' + esc(g) + ' <span>' + jml[g] + '</span></div>'; }
      h += kartu(x);
    });
    if (a.length > batas) h += '<button type="button" class="btn pfl" data-lagi>Muat ' + Math.min(100, a.length - batas) + ' lagi</button>';
    if (!a.length) h += '<div class="state kosong">Tidak ada data. Ubah kata kunci atau filter.</div>';
    $('list').innerHTML = h;
  }

  var muat0 = muat;
  muat = function () {
    tampil();
    if (!pakai(S.k)) return muat0.apply(this, arguments);
    var my = ++S.n, k = S.k;
    S.ld = 1; batas = 100;
    if (!data || data.k != k) $('list').innerHTML = '<div class="sk"></div><div class="sk"></div><div class="sk"></div>';
    return ambil().then(function (r) {
      if (my != S.n) return;
      r.k = k; data = r; gambar();
    }).catch(function (e) { if (my == S.n) $('list').innerHTML = '<div class="state">' + esc(e.message) + '</div>'; });
  };
  var tab0 = setTab;
  setTab = function (k, v) {
    if (pakai(k) && S.k != k) { muatPilihan(k); inp.value = ''; data = null; sel.dataset.k = ''; }
    var p = tab0(k, v); tampil(); return p;
  };

  function ulang() { batas = 100; gambar(); $('list').scrollTop = 0; }
  sel.addEventListener('change', function () {
    var lama = jenis(); F.f = sel.value; simpan();
    if (lama || jenis()) { data = null; S.lp = muat(); $('list').scrollTop = 0; } else ulang();
  });
  bar.addEventListener('click', function (e) {
    var b = e.target.closest('[data-u]');
    if (!b) return;
    if (b.dataset.u == 'status') F.u = 'status';
    else F.u = F.u == 'tglb' ? 'tgll' : 'tglb';
    simpan(); ulang();
  });
  $('list').addEventListener('click', function (e) {
    if (e.target.closest('[data-lagi]')) { batas += 100; gambar(); }
  });

  /* ---------- customer: ketik + dropdown ---------- */
  var sorot = 0;
  function tutup() { dd.hidden = true; inp.setAttribute('aria-expanded', 'false'); }
  function buka() {
    if (!data) return;
    var q = inp.value.trim().toUpperCase(), n = {};
    cocokCari().forEach(function (x) {
      if (!x._s) { x._s = status(x); var d = tgl(x); x._w = d ? d.getTime() : 0; }
      if (lolosStatus(x)) n[cust(x)] = (n[cust(x)] || 0) + 1;
    });
    var l = Object.keys(n).filter(function (c) { return c.indexOf(q) !== -1; }).sort().slice(0, 50);
    sorot = 0;
    dd.innerHTML = l.map(function (c, i) {
      return '<button type="button" role="option" data-c="' + esc(c) + '"' + (i == 0 && q ? ' class="hi"' : '') + '><span>' + esc(c) + '</span><i>' + n[c] + '</i></button>';
    }).join('') || '<div class="pfc-n">Tidak ada customer yang cocok</div>';
    dd.hidden = false; inp.setAttribute('aria-expanded', 'true');
  }
  function pilih(c) { F.c = c; inp.value = c; tutup(); ulang(); }
  inp.addEventListener('focus', buka);
  inp.addEventListener('input', function () { F.c = inp.value.trim().toUpperCase(); ulang(); buka(); });
  inp.addEventListener('blur', function () { setTimeout(tutup, 150); });
  inp.addEventListener('keydown', function (e) {
    var l = dd.querySelectorAll('[data-c]');
    if (e.key == 'Escape') { tutup(); e.stopPropagation(); return; }
    if (!l.length) return;
    if (e.key == 'ArrowDown' || e.key == 'ArrowUp') {
      e.preventDefault();
      sorot = (sorot + (e.key == 'ArrowDown' ? 1 : l.length - 1)) % l.length;
      [].forEach.call(l, function (b, i) { b.classList.toggle('hi', i == sorot); });
      l[sorot].scrollIntoView({ block: 'nearest' });
    } else if (e.key == 'Enter' && !dd.hidden) { e.preventDefault(); pilih(l[sorot].dataset.c); }
  });
  dd.addEventListener('mousedown', function (e) { e.preventDefault(); });
  dd.addEventListener('click', function (e) { var b = e.target.closest('[data-c]'); if (b) pilih(b.dataset.c); });
  hapus.addEventListener('click', function () { pilih(''); });

  var css = document.createElement('style');
  css.textContent =
    '#pfs[hidden],#pfb[hidden]{display:none}#pfb{align-items:center}' +
    '#pfb>button{white-space:nowrap}' +
    '.pfc-w{position:relative;flex:1;min-width:0}' +
    '#pfc{width:100%;padding:4px 32px 4px 12px;border:1px solid var(--line);border-radius:12px;background:var(--panel);font-size:.8125rem;outline:none}' +
    '#pfc:focus{border-color:var(--ac)}' +
    '.pfc-x{position:absolute;right:8px;top:50%;transform:translateY(-50%);color:var(--soft)}' +
    '.pfc-d{position:absolute;left:auto;right:0;top:calc(100% + 6px);width:max(100%,260px);max-height:280px;overflow-y:auto;z-index:20;' +
    'background:var(--card);border:1px solid var(--line);border-radius:12px;box-shadow:0 10px 28px rgba(0,0,0,.25);padding:4px}' +
    '.pfc-d[hidden]{display:none}' +
    '.pfc-d button{display:flex;justify-content:space-between;gap:8px;width:100%;text-align:left;padding:8px 8px;border-radius:8px;font-size:.75rem}' +
    '.pfc-d button:hover,.pfc-d button.hi{background:var(--acs)}.pfc-d i{font-style:normal;color:var(--soft)}' +
    '.pfc-n{padding:8px 8px;font-size:.75rem;color:var(--soft)}' +
    '.pfg{display:flex;justify-content:space-between;gap:8px;padding:8px 4px;font-size:.75rem;font-weight:600;color:var(--soft)}' +
    '.pfw{padding:8px 8px;margin-bottom:8px;border-radius:8px;background:rgba(240,140,0,.14);font-size:.75rem}' +
    '.pfl{display:block;margin:4px auto 8px}' +
    '.pfm{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;margin-top:8px}' +
    '.row .pfm small{margin:0}' +
    '.row .pfc{display:inline-flex;align-items:center;gap:4px;padding:2px 8px;border-radius:12px;font-size:.75rem;font-weight:600;' +
    'color:color-mix(in srgb,var(--c) 75%,currentColor);background:color-mix(in srgb,var(--c) 15%,transparent)}' +
    '.pfp{display:block;height:5px;margin-top:8px;border-radius:3px;background:var(--panel);overflow:hidden}.pfp i{display:block;height:100%;background:var(--c)}';
  document.head.appendChild(css);
  tampil();
  if (pakai(S.k) && !$('app').hidden && !$('mn').hidden) S.lp = muat();
})();
