/* ===== Login Meja Kerja CS: wallpaper harian, mikro-interaksi, jembatan ke maskot (bear.js) =====
   Tidak menyentuh autentikasi. Hanya MENGAMATI pesan hasil di #le (diisi kode lama dari respons server)
   dan fungsi masuk(). */
(function () {
  var $ = function (i) { return document.getElementById(i); };
  var lg = $('login');
  if (!lg) return;
  var le = $('le'), card = $('lg'), pend = 0;
  function bear(s, ms) { if (window.Bear) window.Bear.hold(s, ms); }   // maskot diatur bear.js

  /* ---------- hasil autentikasi asli ---------- */
  card.addEventListener('submit', function () { pend = 1; setTimeout(function () { pend = 0; }, 20000); });
  new MutationObserver(function () {
    var c = le.className, t = le.textContent.trim();
    if (!t || !pend) return;
    if (c.indexOf('bad') > -1) {
      pend = 0; bear('laugh', 2300);
      card.classList.remove('shake'); void card.offsetWidth; card.classList.add('shake');
      setTimeout(function () { card.classList.remove('shake'); }, 520);
    } else if (c.indexOf('ok') > -1) { pend = 0; bear('celebrate', 1800); }
  }).observe(le, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ['class'] });

var m0 = window.masuk, RM = matchMedia('(prefers-reduced-motion:reduce)').matches;
if (typeof m0 === 'function') window.masuk = function (anim) {
  if (anim) { pend = 0; $('lbtn').disabled = true; bear('celebrate', 1700); setTimeout(function () { m0(true); }, RM ? 150 : 1150); }
  else m0(anim);
};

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
