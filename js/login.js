/* ===== Login Aftersales service: mikro-interaksi, jembatan ke maskot (bear.js) =====
   Tidak menyentuh autentikasi. Hanya MENGAMATI pesan hasil di #le (diisi kode lama dari respons server)
   dan fungsi masuk().
   Dessert harian sekarang ada di dessert.js (+ desserts.js, dessert.css). */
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
})();
