/* ===== Sparepart (StockxHarga) sebagai tab di Meja Kerja CS =====
   Port dari repo AFS-Elitech/Sparepart (app.js). Data tetap dari API Apps Script Sparepart (GET publik),
   jadi tidak ada perubahan di backend Meja Kerja CS. Dimuat SETELAH dashboard.js (membungkus setTab/setView). */
(function () {
  'use strict';
  var $ = function (i) { return document.getElementById(i); }, sp = $('sp');
  if (!sp || typeof setTab !== 'function') return;

  var API = 'https://script.google.com/macros/s/AKfycbxKnu5rQldB9OjgmS39LfoS9lvitv_xNaEUiD1BhLBCn6eJH3y1IHpsdUWey0RaIbS_yQ/exec';
  var CK = 'sparepart_data_v1', CKG = 'sparepart_gbmp_v1';
  var IDLE_MS = 60 * 60 * 1000, GMAX = 300, TANPA = 'Tanpa Converter', STICKER = 'assets/sparepart/sticker-stok-habis.png';
  var PALETTE = ['#5170ff', '#ec465f', '#4d4d4d', '#8a8fb3', '#e07a3f'];

  var all = [], loaded = false, dErr = null, raw = '';
  var gb = [], gLoaded = false, gErr = null, gRaw = '';
  var rend = [], gRend = [], tokens = [], sugList = [], started = false, lastFetch = 0;

  /* ---------- helper ---------- */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function tokenize(q) { return String(q || '').toLowerCase().split(/\s+/).filter(Boolean); }
  function norm(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]/g, ''); }
  // "DS-Pro100", "DSpro100", "DS Pro 100" dianggap sama
  function fuzzy(t) {
    var n = norm(t); if (!n) return null;
    try { return new RegExp(n.split('').map(function (c) { return c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('[\\s\\-_.]*'), 'i'); } catch (e) { return null; }
  }
  function matchTokens(hay, toks) {
    return toks.every(function (t) { if (!t) return true; if (hay.indexOf(t) > -1) return true; var f = fuzzy(t); return f ? f.test(hay) : false; });
  }
  function matchItem(it, toks) { return !toks.length || matchTokens(((it.produk || '') + ' ' + (it.part || '') + ' ' + (it.kode || '')).toLowerCase(), toks); }
  function hl(text, toks) {
    if (!text) return '';
    var r = esc(text);
    toks.forEach(function (t) {
      if (!t) return;
      var e = t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      if (new RegExp('(' + e + ')', 'i').test(r)) { r = r.replace(new RegExp('(' + e + ')', 'gi'), '<mark>$1</mark>'); return; }
      var f = fuzzy(t); if (f) r = r.replace(new RegExp(f.source, 'gi'), '<mark>$&</mark>');
    });
    return r;
  }
  function rupiah(a) {
    if (a === undefined || a === null) return 'Rp 0';
    var n = typeof a === 'string' ? parseFloat(a) : a;
    if (isNaN(n)) n = parseFloat(String(a).replace(/[^\d.-]/g, '')) || 0;
    return 'Rp ' + n.toFixed(0).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }
  function hash(s) { var h = 0; s = String(s); for (var i = 0; i < s.length; i++) { h = (h << 5) - h + s.charCodeAt(i); h |= 0; } return h; }
  function initials(s) { return String(s || '?').split(' ').slice(0, 2).map(function (w) { return w[0] || ''; }).join('').toUpperCase() || '?'; }
  function tst(m, bad) { if (typeof toast === 'function') toast(m); }
  function readC(k) { try { var o = JSON.parse(localStorage.getItem(k)); return o && Array.isArray(o.data) ? o.data : null; } catch (e) { return null; } }
  function writeC(k, d) { try { localStorage.setItem(k, JSON.stringify({ ts: Date.now(), data: d })); } catch (e) { } }
  function vis() { return !sp.hidden; }
  function callApi(p) {
    return fetch(API + '?' + new URLSearchParams(p).toString(), { method: 'GET', redirect: 'follow' }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status); return r.json();
    });
  }

  /* ---------- data ---------- */
  function initData(d) {
    if (d && d.error) { failData({ message: d.error }); return; }
    var nw = d || [], j = JSON.stringify(nw);
    if (loaded && j === raw) return;
    raw = j; all = nw; loaded = true; dErr = null;
    if (vis()) rerun();
  }
  function failData(e) {
    var m = e && e.message ? e.message : 'Gagal memuat data';
    if (loaded) { tst('Tidak bisa memperbarui data, memakai data tersimpan'); return; }
    dErr = m; if (vis()) rerun();
  }
  function prepG(rows) {
    return rows.map(function (r) {
      var c = String(r.c || '').replace(/\s+/g, ' ').trim();
      if (!c || c.charAt(0) === '#' || c.toLowerCase() === 'none') c = '';
      return { kode: r.k, produk: r.p, nama: r.n, stok: r.s, dipinjam: r.d, conv: c, _h: ((r.n || '') + ' ' + (r.p || '') + ' ' + (r.k || '') + ' ' + c).toLowerCase() };
    });
  }
  function initG(rows) {
    var j = JSON.stringify(rows); if (gLoaded && j === gRaw) return;
    gRaw = j; gb = prepG(rows); gLoaded = true; gErr = null;
    if (vis() && tokens.length) rerun();
  }
  function failG(e) {
    var m = e && e.message ? e.message : 'Gagal memuat data GBMP';
    if (gLoaded) return; gErr = m; if (vis() && tokens.length) rerun();
  }
  function ensureLoad() {
    if (!started) { started = true; var c = readC(CK); if (c) initData(c); var g = readC(CKG); if (g) initG(g); }
    if (lastFetch && Date.now() - lastFetch < 300000 && loaded) return;
    lastFetch = Date.now();
    callApi({ action: 'data' }).then(function (d) {
      if (!Array.isArray(d)) throw new Error(d && d.error ? d.error : 'Format data tidak valid');
      writeC(CK, d); initData(d);
    }).catch(failData);
    callApi({ action: 'gbmp' }).then(function (d) {
      if (!Array.isArray(d)) throw new Error(d && d.error ? d.error : 'Format data GBMP tidak valid');
      writeC(CKG, d); initG(d);
    }).catch(failG);
  }

  /* ---------- tampilan ---------- */
  function showStats(n) {
    var st = $('spStats'), pill = st.firstElementChild; $('spCount').textContent = n; st.hidden = false;
    pill.classList.remove('pop'); void pill.offsetWidth; pill.classList.add('pop');
  }
  function hideStats() { $('spStats').hidden = true; }
  function prompt() {
    hideStats(); $('spCard').hidden = true; $('spGbmp').hidden = true; $('spTips').hidden = false; $('spFloat').classList.remove('on');
  }
  function rmHtml(r) {
    if (!r) return '';
    var p = String(r).split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean);
    if (!p.length) return '';
    return '<span class="sp-rm"><span class="sp-rm-t">' + p.map(esc).join('<br>') + '</span><button type="button" data-act="more" aria-expanded="false">more</button></span>';
  }
  function markOv(root) {
    [].forEach.call((root || sp).querySelectorAll('.sp-rm:not(.open)'), function (el) {
      var t = el.querySelector('.sp-rm-t'); if (t) el.classList.toggle('has-more', t.scrollHeight > t.clientHeight + 1);
    });
  }
  function renderTable(items) {
    var tb = $('spBody'); rend = items; $('spTips').hidden = true; $('spCard').hidden = false;
    if (dErr) { tb.innerHTML = '<tr><td colspan="7" class="sp-empty">Gagal memuat data: ' + esc(dErr) + '</td></tr>'; return; }
    if (!items.length) { tb.innerHTML = '<tr><td colspan="7" class="sp-empty"><i class="fas fa-box-open"></i>Tidak ada sparepart ditemukan</td></tr>'; return; }
    var h = '', last = null, counts = {};
    items.forEach(function (it) { counts[it.produk] = (counts[it.produk] || 0) + 1; });
    items.forEach(function (it, i) {
      if (it.produk !== last) { last = it.produk; h += '<tr class="sp-g"><td colspan="7">' + esc(it.produk || '-') + '<span class="cnt">' + counts[it.produk] + '</span></td></tr>'; }
      var col = PALETTE[Math.abs(hash(it.produk || '')) % PALETTE.length], kode = it.kode && it.kode !== '-' ? it.kode : '-';
      var foto = it.gambarUrl
        ? '<img class="sp-th" src="' + esc(it.gambarUrl) + '" alt="' + esc(it.part || 'produk') + '" loading="lazy" data-act="zoom" data-i="' + i + '">'
        : '<div class="sp-ini" style="background:' + col + '">' + esc(initials(it.produk)) + '</div>';
      var z = !(parseFloat(it.stock) > 0);
      h += '<tr class="sp-r" style="--d:' + Math.min(i, 10) + '"><td data-l="Foto" class="sp-nol">' + foto + '</td>' +
        '<td data-l="Produk"><b>' + esc(it.produk || '-') + '</b></td>' +
        '<td data-l="Kode"><span class="sp-kode">' + esc(kode) + '</span>' + rmHtml(it.remarks) + '</td>' +
        '<td data-l="Part">' + esc(it.part || '-') + '</td>' +
        '<td data-l="Stok"><span class="sp-stk' + (z ? ' z' : '') + '">' + esc(it.stock || '0') + '</span></td>' +
        '<td data-l="Harga"><span class="sp-hg">' + rupiah(it.harga) + '</span></td>' +
        '<td data-l="Aksi"><div class="sp-ak"><button type="button" class="btn p" data-act="data" data-i="' + i + '">Salin Data</button>' +
        (it.gambarUrl ? '<button type="button" class="btn" data-act="foto" data-i="' + i + '">Salin Foto</button>' : '') + '</div></td></tr>';
    });
    tb.innerHTML = h; markOv(tb);
  }
  function renderG(toks) {
    var card = $('spGbmp'), tb = $('spGBody'), ce = $('spGCount'); card.hidden = false; gRend = [];
    if (!gLoaded) { ce.textContent = ''; tb.innerHTML = '<tr><td colspan="5" class="sp-empty">' + (gErr ? 'Gagal memuat data GBMP: ' + esc(gErr) : '<span class="sp-spin"></span>Memuat data GBMP...') + '</td></tr>'; return; }
    var res = gb.filter(function (it) { return matchTokens(it._h, toks); });
    ce.textContent = res.length + ' hasil';
    if (!res.length) { tb.innerHTML = '<tr><td colspan="5" class="sp-empty">Tidak ada hasil di Stock GBMP</td></tr>'; return; }
    var groups = {}, names = [];
    res.forEach(function (it) { var g = it.conv || TANPA; if (!groups[g]) { groups[g] = []; names.push(g); } groups[g].push(it); });
    names.sort(function (a, b) { return a === TANPA ? 1 : b === TANPA ? -1 : a.localeCompare(b); });
    var h = '';
    for (var n = 0; n < names.length; n++) {
      if (gRend.length >= GMAX) break;
      var items = groups[names[n]].sort(function (a, b) { return (a.nama || '').localeCompare(b.nama || ''); });
      h += '<tr class="sp-g"><td colspan="5">' + esc(names[n]) + '<span class="cnt">' + items.length + '</span></td></tr>';
      for (var k = 0; k < items.length; k++) {
        if (gRend.length >= GMAX) break;
        var it = items[k], idx = gRend.length; gRend.push(it);
        var habis = !(parseFloat(it.stok) > 0);
        h += '<tr class="sp-r" style="--d:' + Math.min(idx, 10) + '"><td data-l="Kode"><span class="sp-kode">' + hl(it.kode || '-', toks) + '</span></td>' +
          '<td data-l="Nama Barang"><b>' + hl(it.nama || '-', toks) + '</b></td>' +
          '<td data-l="Produk">' + esc(it.produk || '-') + '</td>' +
          '<td data-l="Stok Fisik"><span class="sp-stk' + (habis ? ' z' : '') + '">' + esc(it.stok === '' || it.stok == null ? '0' : it.stok) + '</span></td>' +
          '<td data-l="Aksi"><div class="sp-ak"><button type="button" class="btn' + (habis ? '' : ' p') + '" data-act="g" data-i="' + idx + '">' + (habis ? 'Salin Sticker' : 'Salin Data') + '</button></div></td></tr>';
      }
    }
    if (gRend.length < res.length) h += '<tr><td colspan="5" class="sp-empty">Menampilkan ' + gRend.length + ' dari ' + res.length + ' hasil — persempit dengan kata kunci tambahan</td></tr>';
    tb.innerHTML = h;
  }
  function run(q) {
    tokens = tokenize(q);
    if (!tokens.length) { prompt(); return []; }
    if (!loaded) {
      if (dErr) { renderTable([]); return []; }
      $('spTips').hidden = true; $('spCard').hidden = false; hideStats();
      $('spBody').innerHTML = '<tr><td colspan="7" class="sp-empty"><span class="sp-spin"></span>Memuat data...</td></tr>'; return [];
    }
    var r = all.filter(function (it) { return matchItem(it, tokens); }).sort(function (a, b) { return (a.produk || '').localeCompare(b.produk || ''); });
    renderTable(r); showStats(r.length); renderG(tokens); return r;
  }
  function rerun() { var q = $('spQ').value.trim(); if (q) run(q); else prompt(); }

  /* ---------- saran ---------- */
  function sugHtml(res, toks) {
    if (!res.length) return '<div class="sp-si none">Tidak ada hasil</div>';
    var by = {}, order = [];
    res.forEach(function (it) {
      var ex = by[it.produk]; if (!ex) { by[it.produk] = it; order.push(it.produk); return; }
      var pf = toks.every(function (t) { return (it.produk || '').toLowerCase().indexOf(t) > -1; }); if (pf) return;
      var f = function (x) { return toks.some(function (t) { return (x.part || '').toLowerCase().indexOf(t) > -1 || (x.kode || '').toLowerCase().indexOf(t) > -1; }); };
      if (!f(ex) && f(it)) by[it.produk] = it;
    });
    sugList = order.slice(0, 8);
    return sugList.map(function (p, i) {
      var it = by[p], direct = toks.every(function (t) { return (it.produk || '').toLowerCase().indexOf(t) > -1; }), note = '';
      if (!direct && it.part) note = '<span class="note">cocok pada part: ' + hl(it.part, toks) + '</span>';
      else if (!direct && it.kode) note = '<span class="note">cocok pada kode: ' + hl(it.kode, toks) + '</span>';
      return '<button type="button" class="sp-si" data-p="' + i + '"><b>' + hl(p, toks) + '</b>' + note + '</button>';
    }).join('');
  }
  function hideSg() { $('spSg').classList.remove('show'); $('spFSg').classList.remove('show'); }
  function pickProduk(p) {
    $('spQ').value = p; $('spFQ').value = p; hideSg();
    var tk = tokens.length ? tokens : tokenize(p);
    var f = all.filter(function (it) { return it.produk === p && matchItem(it, tk); });
    renderTable(f); showStats(f.length);
  }
  function hint(n) {
    var h = $('spFH'); h.innerHTML = n + ' hasil ditemukan <a data-act="top">lihat ↓</a>'; h.classList.add('show');
    clearTimeout(hint.t); hint.t = setTimeout(function () { h.classList.remove('show'); }, 4000);
  }

  /* ---------- salin ---------- */
  function flash(btn, restore) {
    var o = restore !== undefined ? restore : btn.innerHTML;
    btn.classList.add('copied'); btn.disabled = false; btn.innerHTML = 'Tersalin';
    setTimeout(function () { btn.classList.remove('copied'); btn.innerHTML = o; }, 1500);
  }
  function copyText(btn, text) {
    navigator.clipboard.writeText(text).then(function () { tst('Data berhasil disalin ke clipboard!'); flash(btn); }, function () { tst('Gagal menyalin data'); });
  }
  function copyData(btn, it) {
    copyText(btn, 'Detail sparepart:\n> Sparepart : ' + (it.part || '-') + '\n> Kode: ' + (it.kode || '-') + '\n> Produk : ' + (it.produk || '-') + '\n> Harga : ' + rupiah(it.harga) + '\nHarga sudah PPN, belum disc');
  }
  function imgToClipboard(src, btn, orig, okMsg) {
    var img = new Image();
    img.onload = function () {
      var c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; c.getContext('2d').drawImage(img, 0, 0);
      c.toBlob(function (b) {
        navigator.clipboard.write([new ClipboardItem({ 'image/png': b })]).then(function () { tst(okMsg); flash(btn, orig); }, function (e) { tst('Browser tidak mendukung salin gambar: ' + e.message); reset(); });
      }, 'image/png');
    };
    img.onerror = function () { tst('Gagal memproses gambar'); reset(); };
    function reset() { btn.innerHTML = orig; btn.disabled = false; }
    img.src = src;
  }
  function copyFoto(btn, it) {
    var orig = btn.innerHTML; btn.innerHTML = 'Memuat...'; btn.disabled = true;
    var reset = function () { btn.innerHTML = orig; btn.disabled = false; };
    callApi({ action: 'gambar', kode: it.kode, remarks: it.remarks, produk: it.produk, part: it.part }).then(function (res) {
      if (!res || res.error) { tst(res && res.error ? res.error : 'Gagal mengambil gambar'); reset(); return; }
      try {
        var bc = atob(res.base64), n = new Uint8Array(bc.length);
        for (var i = 0; i < bc.length; i++) n[i] = bc.charCodeAt(i);
        var url = URL.createObjectURL(new Blob([n], { type: res.mimeType }));
        imgToClipboard(url, btn, orig, 'Foto berhasil disalin!');
      } catch (e) { tst('Gagal menyalin foto: ' + e.message); reset(); }
    }).catch(function () { tst('Gagal mengambil gambar dari server'); reset(); });
  }
  function copyG(btn, it) {
    if (!(parseFloat(it.stok) > 0)) { var o = btn.innerHTML; btn.innerHTML = 'Memuat...'; btn.disabled = true; imgToClipboard(STICKER, btn, o, 'Sticker berhasil disalin!'); return; }
    copyText(btn, 'Detail sparepart:\n> Produk : ' + (it.produk || '-') + '\n> Sparepart : ' + (it.nama || '-') + '\n> Kode : ' + (it.kode || '-') + '\n> Stok : ' + it.stok);
  }

  /* ---------- preview foto ---------- */
  var ZL = [1, 2, 4, 10], zi = 1, rot = 0, fx = false, fy = false, ov = $('spOv'), ovi = $('spOvImg');
  function applyZoom() {
    var l = ZL[zi]; ovi.style.transform = 'rotate(' + rot + 'deg) scale(' + l * (fx ? -1 : 1) + ',' + l * (fy ? -1 : 1) + ')';
    $('spZl').textContent = l + 'x'; $('spZo').disabled = zi === 0; $('spZi').disabled = zi === ZL.length - 1;
  }
  function resetOv() { zi = 1; rot = 0; fx = false; fy = false; $('spFx').classList.remove('active'); $('spFy').classList.remove('active'); }
  function openFoto(u) { if (!u) return; resetOv(); ovi.src = String(u).replace(/sz=w\d+/, 'sz=w2000'); applyZoom(); ov.classList.add('show'); }
  function closeFoto() { ov.classList.remove('show'); resetOv(); applyZoom(); }
  $('spOvX').onclick = closeFoto;
  ov.addEventListener('click', function (e) { if (e.target === ov && zi === 0) closeFoto(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && ov.classList.contains('show')) { e.stopPropagation(); closeFoto(); } }, true);
  $('spRl').onclick = function (e) { e.stopPropagation(); rot -= 90; applyZoom(); };
  $('spRr').onclick = function (e) { e.stopPropagation(); rot += 90; applyZoom(); };
  $('spFx').onclick = function (e) { e.stopPropagation(); fx = !fx; this.classList.toggle('active', fx); applyZoom(); };
  $('spFy').onclick = function (e) { e.stopPropagation(); fy = !fy; this.classList.toggle('active', fy); applyZoom(); };
  $('spZi').onclick = function (e) { e.stopPropagation(); if (zi < ZL.length - 1) { zi++; applyZoom(); } };
  $('spZo').onclick = function (e) { e.stopPropagation(); if (zi > 0) { zi--; applyZoom(); } };

  /* ---------- input ---------- */
  // samakan kolom satunya (hero <-> melayang) TANPA menyentuh kolom yang sedang diketik
  function mirror(src) { var o = src === $('spQ') ? $('spFQ') : $('spQ'); if (o.value !== src.value) o.value = src.value; }
  function bindSearch(inp, sg, onHint) {
    var t;
    inp.addEventListener('input', function () {
      clearTimeout(t); var q = inp.value.trim(); mirror(inp);
      if (!q) { hideSg(); run(''); return; }
      t = setTimeout(function () {
        if (!loaded) { run(q); return; }
        var tk = tokenize(q), r = all.filter(function (it) { return matchItem(it, tk); });
        sg.innerHTML = sugHtml(r, tk); sg.classList.add('show');
        var res = run(q); if (onHint) hint(res.length);
      }, 400);
    });
    inp.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { clearTimeout(t); hideSg(); mirror(inp); var res = run(inp.value.trim()); if (onHint) hint(res.length); }
      else if (e.key === 'Escape') hideSg();
    });
  }
  bindSearch($('spQ'), $('spSg'), false);
  bindSearch($('spFQ'), $('spFSg'), true);
  $('spX').onclick = function () { $('spQ').value = ''; $('spFQ').value = ''; hideSg(); run(''); $('spQ').focus(); };
  sp.addEventListener('click', function (e) {
    var p = e.target.closest('[data-p]');
    if (p) { pickProduk(sugList[+p.dataset.p]); return; }
    if (!e.target.closest('.sp-search')) hideSg();
    var a = e.target.closest('[data-act]'); if (!a) return;
    var act = a.dataset.act, i = +a.dataset.i;
    if (act === 'data') copyData(a, rend[i]);
    else if (act === 'foto') copyFoto(a, rend[i]);
    else if (act === 'zoom') openFoto(rend[i].gambarUrl);
    else if (act === 'g') copyG(a, gRend[i]);
    else if (act === 'top') $('spCard').scrollIntoView({ behavior: 'smooth', block: 'start' });
    else if (act === 'more') { var w = a.closest('.sp-rm'), o = w.classList.toggle('open'); a.textContent = o ? 'less' : 'more'; a.setAttribute('aria-expanded', o); }
  });

  document.addEventListener('click', function (e) { if (!e.target.closest('.sp-search')) hideSg(); });

  /* pencarian melayang muncul setelah kolom utama tergulir keluar layar */
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (en) {
      en.forEach(function (x) {
        var fl = $('spFloat');
        if (x.isIntersecting || !tokens.length) { fl.classList.remove('on'); hideSg(); } else fl.classList.add('on');
      });
    }, { root: sp, threshold: 0 }).observe($('spSearch'));
  }

  /* reset otomatis setelah 1 jam tanpa aktivitas */
  var idle;
  function goIdle() { if (!tokens.length && !$('spQ').value) return; $('spQ').value = ''; $('spFQ').value = ''; hideSg(); run(''); }
  function bump() { clearTimeout(idle); idle = setTimeout(goIdle, IDLE_MS); }
  ['mousemove', 'keydown', 'click', 'scroll', 'touchstart'].forEach(function (ev) { document.addEventListener(ev, bump, { passive: true }); });
  bump();
  var rz; addEventListener('resize', function () { clearTimeout(rz); rz = setTimeout(function () { if (vis()) markOv(); }, 150); });

  /* ---------- sambungan ke Meja Kerja CS ---------- */
  K.sparepart = { c: '#0f9d8a' };   // stub: supaya tab ini lolos pengecekan K[...] saat membuka ulang

  function showSp() {
    S.ov = 0; ls('mkcs_tab', 'sparepart');
    $('dash').hidden = true; $('mn').hidden = true; sp.hidden = false; document.body.classList.remove('det');
    [].forEach.call(document.querySelectorAll('#tabs .tab, #tabs .ovb'), function (t) { t.classList.toggle('on', t.dataset.k === 'sparepart'); });
    $('seg').hidden = true;
    sp.classList.remove('anim'); void sp.offsetWidth; sp.classList.add('anim');
    ensureLoad(); rerun(); markOv();
    return Promise.resolve();
  }
  function hideSp() { if (!sp.hidden) { sp.hidden = true; $('spFloat').classList.remove('on'); hideSg(); } }

  var setTab0 = window.setTab, setView0 = window.setView;
  window.setTab = function (k, v) { if (k === 'sparepart') return showSp(); hideSp(); return setTab0(k, v); };
  window.setView = function (v) { hideSp(); return setView0(v); };

  function setQuery(q) {
    q = String(q || '').trim(); $('spQ').value = q; $('spFQ').value = q;
    if (q) run(q); else prompt();
    sp.scrollTop = 0;
  }
  var open0 = App.open, mod0 = App.showModule;
  App.open = function (k, id) { if (k === 'sparepart') return showSp().then(function () { setQuery(id); }); return open0(k, id); };
  App.showModule = function (k, o) { if (k === 'sparepart') return showSp().then(function () { setQuery(o && o.q); }); return mod0(k, o); };

  /* pencarian global ikut mencari sparepart (data lokal, tanpa panggilan server) */
  if (typeof SEK !== 'undefined') SEK.push(['sparepart', 'Sparepart', 'fa-gears']);
  var gRender0 = window.gRender;
  if (typeof gRender0 === 'function') window.gRender = function (d) {
    try {
      ensureLoad();
      var tk = tokenize(d.q), m = loaded && tk.length ? all.filter(function (it) { return matchItem(it, tk); }) : [];
      d.sparepart = { total: m.length, items: m.slice(0, 5).map(function (it) {
        return { id: it.kode && it.kode !== '-' ? it.kode : it.part, judul: it.part || '-', sub: it.produk || '', kode: it.kode && it.kode !== '-' ? it.kode : '', info: 'Stok ' + (it.stock || '0') + ' · ' + rupiah(it.harga) };
      }) };
    } catch (e) { }
    return gRender0(d);
  };
  var gq = $('gq'); if (gq) gq.placeholder = 'Cari komplain, perbaikan, memo, atau sparepart…';

  /* keluar akun: bersihkan hasil pencarian */
  var keluar0 = window.keluar;
  if (typeof keluar0 === 'function') window.keluar = function () {
    try { $('spQ').value = ''; $('spFQ').value = ''; tokens = []; hideSg(); prompt(); sp.hidden = true; } catch (e) { }
    return keluar0.apply(this, arguments);
  };

  /* muat data di latar belakang begitu sudah login */
  new MutationObserver(function () { if (!$('app').hidden) setTimeout(ensureLoad, 800); }).observe($('app'), { attributes: true, attributeFilter: ['hidden'] });
  if (!$('app').hidden) setTimeout(ensureLoad, 800);

  /* ---------- quick scroll: lompat antar kategori hasil (tiap produk + Stock GBMP) ----------
     Rel tipis di kanan layar. Tarik/klik untuk lompat; saat digeser muncul balon nama kategori + jumlahnya.
     Rel dibagi rata per kategori (bukan sebanding tinggi), jadi kategori kecil tetap mudah dituju. */
  var qs = document.createElement('div');
  qs.id = 'spQs'; qs.tabIndex = 0; qs.setAttribute('role', 'group');
  qs.setAttribute('aria-label', 'Lompat ke kategori hasil. Gunakan panah atas dan bawah.');
  qs.innerHTML = '<div class="qs-tr"></div><div class="qs-th"></div><div class="qs-bb"><b></b><small></small></div>';
  document.body.appendChild(qs);
  var qsTr = qs.children[0], qsTh = qs.children[1], qsBb = qs.children[2];
  var qsSegs = [], qsSig = '', qsH = 24, qsDrag = false, qsHover = false, qsFree = false, qsDown = 0, qsFlashT = 0, qsRaf = 0, qsT = 0;

  function qsSc() { return getComputedStyle(sp).overflowY === 'visible' ? null : sp; }   // sempit: halaman yang tergulir
  function qsTop(sc) { return sc ? sc.scrollTop : window.pageYOffset; }
  function qsMax(sc) { return Math.max(0, sc ? sc.scrollHeight - sc.clientHeight : document.documentElement.scrollHeight - window.innerHeight); }
  function qsY(el, sc) { var r = el.getBoundingClientRect(); return sc ? r.top - sp.getBoundingClientRect().top + sc.scrollTop : r.top + window.pageYOffset; }
  function qsBar() { var b = document.querySelector('.bar'); return (b ? b.offsetHeight : 60) + 10; }

  function qsCollect() {
    var s = [], sc = qsSc();
    if (sp.hidden) return s;
    var th = sp.querySelector('#spCard:not([hidden]) thead th'), po = sc ? (th ? th.offsetHeight : 0) + 8 : qsBar();
    if (!$('spCard').hidden) [].forEach.call($('spBody').querySelectorAll('tr.sp-g'), function (tr) {
      var td = tr.firstElementChild, c = td.querySelector('.cnt');
      s.push({ label: (td.firstChild ? td.firstChild.textContent : '').trim() || '-', count: c ? c.textContent + ' item' : '', el: tr, off: po });
    });
    if (!$('spGbmp').hidden && $('spGBody').querySelector('.sp-r'))
      s.push({ label: 'Stock GBMP', count: ($('spGCount').textContent || '').trim(), el: $('spGbmp'), off: sc ? 12 : qsBar() });
    return s;
  }
  // posisi gulir tempat tiap kategori rata di atas layar
  function qsGeo(sc) {
    var mx = qsMax(sc), t = qsSegs.map(function (s) { return Math.max(0, Math.min(mx, qsY(s.el, sc) - s.off)); });
    for (var i = 1; i < t.length; i++) if (t[i] < t[i - 1]) t[i] = t[i - 1];
    return { t: t, mx: mx };
  }
  function qsCur(sc) {
    var g = qsGeo(sc), y = qsTop(sc), i = 0;
    for (var k = 0; k < g.t.length; k++) if (y >= g.t[k] - 2) i = k;
    var a = g.t[i], b = i + 1 < g.t.length ? g.t[i + 1] : g.mx;
    return { i: i, f: Math.max(0, Math.min(1, b > a ? (y - a) / (b - a) : 0)) };
  }
  function qsName(i, y) {
    var s = qsSegs[i]; if (!s) return;
    qsBb.children[0].textContent = s.label; qsBb.children[1].textContent = s.count;
    qsBb.style.transform = 'translateY(' + y + 'px) translateY(-50%)';
  }
  function qsPlace(i, f) {
    var y = 10 + (i + f) * qsH;
    qsTh.style.transform = 'translateY(' + (y - 12) + 'px)';
    [].forEach.call(qsTr.children, function (t, k) { t.classList.toggle('on', k === i); });
    qsName(i, y);
  }
  function qsSync() { if (qs.classList.contains('on') && !qsDrag) { var c = qsCur(qsSc()); qsPlace(c.i, c.f); } }
  function qsFlash() {
    qs.classList.add('show'); clearTimeout(qsFlashT);
    qsFlashT = setTimeout(function () { if (!qsDrag && !qsHover) qs.classList.remove('show'); }, 900);
  }
  function qsLayout() {
    var n = qsSegs.length, sc = qsSc(), r = sp.getBoundingClientRect();
    qsH = Math.max(16, Math.min(44, Math.floor(Math.min(window.innerHeight * 0.5, 440) / n)));
    var h = n * qsH + 20, t0 = Math.max(r.top, 60), t1 = Math.min(r.bottom, window.innerHeight);
    qs.style.height = h + 'px';
    qs.style.top = Math.max(t0, (t0 + t1) / 2 - h / 2) + 'px';
    qs.style.right = (window.innerWidth - r.right + (sc ? sp.offsetWidth - sp.clientWidth : 0) + 2) + 'px';
  }
  function qsBuild() {
    qsSegs = qsCollect();
    var on = qsSegs.length > 1;
    qs.classList.toggle('on', on); sp.classList.toggle('qs-on', on);
    if (!on) { qs.classList.remove('show'); return; }
    qsLayout();
    var sig = qsSegs.map(function (s) { return s.label; }).join('|');
    if (sig !== qsSig || qsTr.children.length !== qsSegs.length) {
      qsSig = sig; qsTr.innerHTML = '';
      qsSegs.forEach(function () { qsTr.appendChild(document.createElement('i')); });
    }
    [].forEach.call(qsTr.children, function (t, k) { t.style.top = (k * qsH) + 'px'; });
    qsSync();
  }
  function qsSoon() { clearTimeout(qsT); qsT = setTimeout(qsBuild, 80); }
  function qsScroll() {
    if (qsRaf || qsDrag || !qs.classList.contains('on')) return;
    qsRaf = requestAnimationFrame(function () { qsRaf = 0; qsSync(); qsFlash(); });
  }

  function qsPos(e, snap) {
    var r = qs.getBoundingClientRect(), n = qsSegs.length, p = (e.clientY - r.top - 10) / qsH;
    p = Math.max(0, Math.min(n - 0.0001, p));
    var i = Math.floor(p); return { i: i, f: snap ? 0 : p - i };
  }
  function qsGo(i, f, smooth) {
    var sc = qsSc(), g = qsGeo(sc), a = g.t[i], b = i + 1 < g.t.length ? g.t[i + 1] : g.mx;
    (sc || window).scrollTo({ top: a + f * Math.max(0, b - a), behavior: smooth ? 'smooth' : 'instant' });
  }
  function qsMove(e) {
    if (Math.abs(e.clientY - qsDown) > 4) qsFree = true;      // klik = loncat ke awal kategori; geser = bebas
    var p = qsPos(e, !qsFree); qsPlace(p.i, p.f); qsGo(p.i, p.f, false);
  }
  qs.addEventListener('pointerdown', function (e) {
    if (e.button) return;
    e.preventDefault(); qsDrag = true; qsFree = false; qsDown = e.clientY;
    try { qs.setPointerCapture(e.pointerId); } catch (x) { }
    qs.classList.add('show', 'drag'); qsMove(e);
  });
  qs.addEventListener('pointermove', function (e) {
    if (qsDrag) { qsMove(e); return; }
    qsHover = true; qs.classList.add('show');
    var p = qsPos(e, true); qsName(p.i, 10 + (p.i + 0.5) * qsH);   // arahkan kursor saja: pratinjau nama kategori
  });
  function qsEnd(e) {
    if (!qsDrag) return;
    qsDrag = false; qs.classList.remove('drag');
    try { qs.releasePointerCapture(e.pointerId); } catch (x) { }
    qsSync(); qsFlash();
  }
  qs.addEventListener('pointerup', qsEnd);
  qs.addEventListener('pointercancel', qsEnd);
  qs.addEventListener('pointerleave', function () { qsHover = false; if (!qsDrag) { qsSync(); qsFlash(); } });
  qs.addEventListener('keydown', function (e) {
    var k = e.key, d = k === 'ArrowDown' || k === 'PageDown' ? 1 : k === 'ArrowUp' || k === 'PageUp' ? -1 : k === 'Home' ? -9 : k === 'End' ? 9 : 0;
    if (!d) return;
    e.preventDefault(); e.stopPropagation();
    var c = qsCur(qsSc()), n = qsSegs.length, i = d === -9 ? 0 : d === 9 ? n - 1 : d > 0 ? c.i + 1 : (c.f > 0.02 ? c.i : c.i - 1);
    qsGo(Math.max(0, Math.min(n - 1, i)), 0, true); qsFlash();
  });

  ['spBody', 'spGBody'].forEach(function (id) { new MutationObserver(qsSoon).observe($(id), { childList: true }); });
  [sp, $('spCard'), $('spGbmp')].forEach(function (el) { new MutationObserver(qsSoon).observe(el, { attributes: true, attributeFilter: ['hidden'] }); });
  sp.addEventListener('scroll', qsScroll, { passive: true });
  window.addEventListener('scroll', qsScroll, { passive: true });
  window.addEventListener('resize', qsSoon);
})();
