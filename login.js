/* ===== Login Meja Kerja CS: maskot berlapis, wallpaper harian, mikro-interaksi =====
   Tidak menyentuh autentikasi. Hanya MENGAMATI: fokus input, tipe field password,
   pesan hasil di #le (diisi kode lama dari respons server), dan fungsi masuk(). */
(function () {
  var $ = function (i) { return document.getElementById(i); };
  var lg = $('login'), bear = $('bear');
  if (!lg || !bear) return;
  var ln = $('ln'), lp = $('lp'), lj = $('lj'), lsq = $('lsq'), le = $('le'), card = $('lg'),
      RM = matchMedia('(prefers-reduced-motion:reduce)').matches,
      cur = 'idle', lock = '', lt = 0, pend = 0;

  /* ---------- laporan aset yang gagal dimuat (tidak diganti diam-diam) ---------- */
  window.BEAR_MISSING = [];
  function cekAset() {
    window.BEAR_MISSING = [].slice.call(bear.querySelectorAll('img')).filter(function (i) { return !(i.complete && i.naturalWidth > 0); })
      .map(function (i) { return decodeURIComponent(i.getAttribute('src')); });
    if (window.BEAR_MISSING.length) console.error('[Maskot] aset tidak bisa dimuat:\n' + window.BEAR_MISSING.join('\n'));
  }
  if (document.readyState === 'complete') setTimeout(cekAset, 800); else addEventListener('load', function () { setTimeout(cekAset, 800); });

  /* ---------- state maskot ---------- */
  function show(s) { if (s === cur) return; cur = s; bear.dataset.s = s; look(); }
  function calc() {
    if (lock) return lock;
    var a = document.activeElement, isi = lp.value.length > 0;
    if (!$('lpw').hidden && (a === lp || isi)) return lp.type === 'text' ? 'peep' : 'close-eyes';
    if (a === ln || a === lj || a === lsq) return 'watching';
    return 'idle';
  }
  function upd() { show(calc()); }
  function hold(s, ms) { lock = s; clearTimeout(lt); upd(); lt = setTimeout(function () { lock = ''; upd(); }, ms); }

  lg.addEventListener('focusin', upd);
  lg.addEventListener('focusout', function () { setTimeout(upd, 0); });
  lp.addEventListener('input', upd);
  new MutationObserver(upd).observe(lp, { attributes: true, attributeFilter: ['type'] });   // ikon mata (tampil/sembunyi password)

  /* ---------- mata dan kepala mengikuti kursor, atau menoleh ke form saat mengetik nama ---------- */
  var px = 0, py = 0, tx = 0, ty = 0, gx = 0, gy = 0, hx = 0, hy = 0, raf = 0;
  var clamp = function (v) { return Math.max(-1, Math.min(1, v)); };
  function look() {
    if (cur === 'watching') { tx = 1; ty = .12; }          // menoleh ke form di sisi kanan
    else if (cur === 'idle') { tx = px; ty = py; }
    else { tx = 0; ty = 0; }
    if (RM) { gx = hx = tx; gy = hy = ty; paint(); } else if (!raf) raf = requestAnimationFrame(tick);
  }
  function paint() {
    bear.style.setProperty('--gx', gx.toFixed(3)); bear.style.setProperty('--gy', gy.toFixed(3));
    bear.style.setProperty('--hx', hx.toFixed(3)); bear.style.setProperty('--hy', hy.toFixed(3));
  }
  function tick() {
    gx += (tx - gx) * .22; gy += (ty - gy) * .22;     // mata: cepat (sekitar 200 ms)
    hx += (tx - hx) * .1;  hy += (ty - hy) * .1;      // kepala: lebih lambat (sekitar 400 ms)
    paint();
    raf = (Math.abs(tx - gx) + Math.abs(ty - gy) + Math.abs(tx - hx) + Math.abs(ty - hy) > .004) ? requestAnimationFrame(tick) : 0;
  }
  if (!RM && matchMedia('(hover:hover)').matches) {
    addEventListener('pointermove', function (e) {
      if (lg.hidden || e.pointerType === 'touch') return;
      var r = bear.getBoundingClientRect();
      px = clamp((e.clientX - (r.left + r.width / 2)) / (innerWidth / 2));
      py = clamp((e.clientY - (r.top + r.height * .25)) / (innerHeight / 2));
      look();
    }, { passive: true });
  }

  /* ---------- kedip acak (hanya saat tubuh berlapis tampil) ---------- */
  (function blink() {
    if (!RM && !lg.hidden && (cur === 'idle' || cur === 'watching')) {
      bear.classList.add('blink'); setTimeout(function () { bear.classList.remove('blink'); }, 140);
      if (Math.random() < .2) setTimeout(function () { bear.classList.add('blink'); setTimeout(function () { bear.classList.remove('blink'); }, 120); }, 260);
    }
    setTimeout(blink, 2200 + Math.random() * 3800);
  })();

  /* ---------- hasil autentikasi asli ---------- */
  card.addEventListener('submit', function () { pend = 1; setTimeout(function () { pend = 0; }, 20000); });
  new MutationObserver(function () {
    var c = le.className, t = le.textContent.trim();
    if (!t || !pend) return;
    if (c.indexOf('bad') > -1) {
      pend = 0; hold('laugh', 2300);
      card.classList.remove('shake'); void card.offsetWidth; card.classList.add('shake');
      setTimeout(function () { card.classList.remove('shake'); }, 520);
    } else if (c.indexOf('ok') > -1) { pend = 0; hold('celebrate', 1800); }
  }).observe(le, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ['class'] });

  var m0 = window.masuk;           // login berhasil: beri waktu perayaan, lalu jalankan masuk() asli
  if (typeof m0 === 'function') window.masuk = function (anim) {
    if (anim) { pend = 0; hold('celebrate', 1300); setTimeout(function () { m0(true); }, 1150); }
    else m0(anim);
  };

  new MutationObserver(function () {   // setelah logout, login tampil lagi: pose kembali normal
    if (!lg.hidden && !lg.classList.contains('out')) { lock = ''; clearTimeout(lt); upd(); }
  }).observe(lg, { attributes: true, attributeFilter: ['hidden', 'class'] });

  /* ---------- subjudul mengikuti judul (judul diatur kode lama) ---------- */
  var SUB = { 'Welcome Back!': 'Silakan masuk untuk melanjutkan pekerjaan Anda.', 'Selamat datang kembali': 'Silakan masuk untuk melanjutkan pekerjaan Anda.',
    'Buat akun baru': 'Isi data berikut untuk membuat akun Anda.', 'Lupa password': 'Jawab pertanyaan keamanan untuk membuat password baru.' };
  function sub() { $('lsub').textContent = SUB[$('lh').textContent.trim()] || ''; }
  new MutationObserver(sub).observe($('lh'), { childList: true, characterData: true, subtree: true }); sub();

  /* ---------- Daily Dessert: foto lokal, sama untuk semua orang pada tanggal yang sama (WIB) ---------- */
  var D = [['strawberry-cheesecake', 'Strawberry Cheesecake'], ['chocolate-lava-cake', 'Chocolate Lava Cake'], ['matcha-tiramisu', 'Matcha Tiramisu'],
    ['blueberry-pancake', 'Blueberry Pancake'], ['french-macarons', 'French Macarons'], ['croissant', 'Croissant'], ['ice-cream-sundae', 'Ice Cream Sundae'],
    ['donuts', 'Donuts'], ['waffles', 'Waffles'], ['strawberry-shortcake', 'Strawberry Shortcake']];
  var wall = $('wall').children, W = 0, hari = -1, slug = '';
  function hariIni() { return Math.floor((Date.now() + 7 * 3600000) / 864e5); }
  function cari(i, n, cb) {        // foto yang belum ada dilewati; kalau kosong semua, hanya dekorasi
    if (n >= D.length) { cb(null); return; }
    var d = D[(i + n) % D.length], im = new Image();
    im.onload = function () { cb(d, im.src); };
    im.onerror = function () { cari(i, n + 1, cb); };
    im.src = 'assets/dessert/' + d[0] + '.webp';
  }
  function dessert() {
    var h = hariIni(); if (h === hari) return; hari = h;
    cari(h % D.length, 0, function (d, src) {
      if (!d) { $('cap').hidden = true; return; }
      if (d[0] === slug) return;
      slug = d[0];
      var nx = wall[W ^ 1];
      nx.style.backgroundImage = 'url("' + src + '")';
      nx.classList.add('on'); wall[W].classList.remove('on'); W ^= 1;
      $('capn').textContent = d[1]; $('cap').hidden = false;
    });
  }
  var idle = window.requestIdleCallback || function (f) { setTimeout(f, 300); };
  idle(dessert);
  setInterval(dessert, 60000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) dessert(); });
})();
