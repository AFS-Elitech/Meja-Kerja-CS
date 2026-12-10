/* ===== Login Meja Kerja CS: maskot, wallpaper harian, mikro-interaksi =====
   Tidak menyentuh autentikasi. Hanya MENGAMATI: fokus input, tipe field password,
   pesan hasil di #le (diisi kode lama dari respons server), dan fungsi masuk(). */
(function () {
  var $ = function (i) { return document.getElementById(i); };
  var lg = $('login'), bear = $('bear');
  if (!lg || !bear) return;
  var track = $('track'), imgs = [].slice.call(bear.querySelectorAll('img')),
      ln = $('ln'), lp = $('lp'), lj = $('lj'), lsq = $('lsq'), le = $('le'), card = $('lg'),
      RM = matchMedia('(prefers-reduced-motion:reduce)').matches,
      cur = 'idle', lock = '', lt = 0, pend = 0;

  /* ---------- pose maskot (satu gambar per pose, crossfade) ---------- */
  function show(s) {
    if (s === cur) return;
    cur = s; bear.dataset.s = s;
    imgs.forEach(function (i) { i.classList.toggle('on', i.dataset.s === s); });
  }
  function calc() {
    if (lock) return lock;
    var a = document.activeElement, isi = lp.value.length > 0;
    if (!$('lpw').hidden && (a === lp || isi)) return lp.type === 'text' ? 'peek' : 'cover';
    if (a === ln || a === lj || a === lsq) return 'watching';
    return 'idle';
  }
  function upd() { show(calc()); }
  function hold(s, ms) { lock = s; clearTimeout(lt); upd(); lt = setTimeout(function () { lock = ''; upd(); }, ms); }

  lg.addEventListener('focusin', upd);
  lg.addEventListener('focusout', function () { setTimeout(upd, 0); });
  lp.addEventListener('input', upd);
  new MutationObserver(upd).observe(lp, { attributes: true, attributeFilter: ['type'] });   // ikon mata (tampil/sembunyi password)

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

  /* ---------- gerak halus mengikuti kursor ---------- */
  if (!RM && matchMedia('(hover:hover)').matches) {
    var tx = 0, ty = 0, cx = 0, cy = 0, raf = 0;
    var clamp = function (v) { return Math.max(-1, Math.min(1, v)); };
    var tick = function () {
      cx += (tx - cx) * 0.08; cy += (ty - cy) * 0.08;
      track.style.transform = 'translate3d(' + (cx * 10).toFixed(2) + 'px,' + (cy * 4).toFixed(2) + 'px,0) rotate(' + (cx * 2.2).toFixed(2) + 'deg)';
      raf = (Math.abs(tx - cx) > 0.002 || Math.abs(ty - cy) > 0.002) ? requestAnimationFrame(tick) : 0;
    };
    addEventListener('pointermove', function (e) {
      if (lg.hidden || e.pointerType === 'touch') return;
      var r = bear.getBoundingClientRect();
      tx = clamp((e.clientX - (r.left + r.width / 2)) / (innerWidth / 2));
      ty = clamp((e.clientY - (r.top + r.height * 0.3)) / (innerHeight / 2));
      if (!raf) raf = requestAnimationFrame(tick);
    }, { passive: true });
  }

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
  idle(function () {
    imgs.forEach(function (i) { var p = new Image(); p.src = i.src; });   // siapkan semua pose agar pergantian tanpa jeda
    dessert();
  });
  setInterval(dessert, 60000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) dessert(); });
})();
