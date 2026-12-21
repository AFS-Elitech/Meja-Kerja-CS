/* Splash + dessert harian untuk login Aftersales service. Dimuat SETELAH login.js, bear.js, desserts.js.
   Frame 1 : beruang thumbs up (bear.js), sapaan di tengah panel kanan, kartu login belum tampil.
   Frame 2 : sapaan naik, kartu tampil, dessert masuk (searah jarum jam) lalu berputar pelan di porosnya.
   Frame 3 : login berhasil -> beruang cheers (login.js) + dessert keluar (searah jarum jam). window.masuk dibungkus di sini.
   Klik atau tekan tombol saat frame 1 = langsung lompat ke frame 2.
   Tidak menyentuh autentikasi. Uji di console: DessertStage.exit() / DessertStage.enter() */
(function () {
  'use strict';
  var login = document.getElementById('login'), bear = document.getElementById('bear'), card = document.getElementById('lg');
  var host = document.querySelector('.lg-stage'), panel = document.querySelector('.lg-panel');
  var hello = host && host.querySelector('.lg-hello');
  if (!login || !host) return;

  /* ===== TIMING (ms) - atur di sini ===== */
  var T = {
    start: 2600,      // frame 1 -> 2, dihitung sejak beruang SIAP dan mulai naik (bear.js: thumbs up 700..2600 setelah siap)
    max: 7000,        // pengaman jaringan lambat: frame 2 tetap muncul walau beruang belum siap (CSS splashHold = 8 dtk)
    dessertDelay: 200,// dessert mulai masuk setelah sapaan mulai naik
    reenter: 500,     // setelah logout: dessert masuk lagi
    enter: 1700, label: 900,
    exitDelay: 200, exit: 950,   // exitDelay + exit harus <= 1150 (jeda sebelum zoom di login.js)
    easeIn: 'cubic-bezier(.22,.9,.3,1)', easeOut: 'cubic-bezier(.55,0,.8,.35)'
  };
  var RM = matchMedia('(prefers-reduced-motion:reduce)').matches, DESK = matchMedia('(min-width:901px)');
  var DIR = 'assets/dessert/';
  var REST = 'translateY(-26%) rotate(0deg)', FROM = 'translateY(-145%) rotate(-120deg)', AWAY = 'translateY(-145%) rotate(130deg)'; // rotasi positif = searah jarum jam

  /* ---------- elemen piring ---------- */
  var stage = document.createElement('div'); stage.className = 'dessert-stage'; stage.setAttribute('aria-hidden', 'true');
  var plate = document.createElement('div'); plate.className = 'dessert-plate';
  var img = new Image(); img.alt = ''; img.draggable = false;
  var label = document.createElement('div'); label.className = 'dessert-label';
  plate.appendChild(img); stage.appendChild(plate); stage.appendChild(label);
  host.insertBefore(stage, hello || host.firstChild);

  /* ---------- dessert hari ini (WIB); foto yang belum ada dilewati ---------- */
  function hari() { return Math.floor((Date.now() + 7 * 3600000) / 864e5); }
  function nama(f) { return (window.DESSERT_NAMA_KHUSUS || {})[f] || f.replace(/[-_]+/g, ' ').toLowerCase(); }
  function pilih(cb) {
    var L = window.DESSERT_FILES || [];
    (function coba(n) {
      if (!L.length || n >= L.length) { cb(null); return; }
      var f = L[(hari() + n) % L.length], im = new Image();
      im.onload = function () { cb(f); };
      im.onerror = function () { coba(n + 1); };
      im.src = DIR + f + '.webp';
    })(0);
  }

  /* ---------- tata letak ---------- */
  function place() {                       // piring sejajar beruang
    var h = host.getBoundingClientRect(), b = bear && bear.getBoundingClientRect(), P = plate.offsetWidth;
    var cx = b && b.width ? b.left + b.width / 2 - h.left : h.width / 2;
    plate.style.left = cx + 'px';
    var lx = cx + P / 2 + 22;
    label.style.left = lx + 'px'; label.style.top = Math.max(14, P * .24 - 70) + 'px';
    label.style.display = lx + 30 > h.width ? 'none' : '';
  }
  function layout() {                      // sapaan: posisi akhir (di atas kartu) dan posisi frame 1 (tengah panel)
    if (!hello || !panel || !card || login.hidden || !DESK.matches) return;
    var pr = panel.getBoundingClientRect(), hh0 = hello.offsetHeight;
    /* layar pendek: beri ruang di atas kartu supaya sapaan tidak menimpa kartu (panel menjadi bisa digulir bila masih kurang) */
    if ((pr.height - card.offsetHeight) / 2 < hh0 + 24) { panel.style.setProperty('--hroom', (hh0 + 24) + 'px'); panel.style.setProperty('--hbot', '12px'); }
    else { panel.style.removeProperty('--hroom'); panel.style.removeProperty('--hbot'); }
    login.style.setProperty('--hx', pr.left + 'px'); login.style.setProperty('--hw', pr.width + 'px');
    var hh = hello.offsetHeight, fin = Math.max(12, pr.top + card.offsetTop - hh - 22), mid = pr.top + (pr.height - hh) / 2;
    login.style.setProperty('--hy', fin + 'px'); login.style.setProperty('--dy', Math.max(0, mid - fin) + 'px');
  }
  var rz = 0;
  function relayout() { cancelAnimationFrame(rz); rz = requestAnimationFrame(function () { layout(); if (shown) place(); }); }
  addEventListener('resize', relayout);
  if (window.ResizeObserver && card) new ResizeObserver(relayout).observe(card);   // kartu berubah tinggi (daftar / lupa password)

  /* ---------- dessert masuk / keluar ---------- */
  var st = 'out', shown = false, tk = 0, tm = 0, tl = 0, anim = null;
  function stop() { if (anim) { anim.cancel(); anim = null; } }
  function run() {
    if (st !== 'out') return;
    if (!DESK.matches) return;             // mobile: tanpa piring
    st = 'in'; var my = ++tk;
    pilih(function (f) {
      if (my !== tk) return;
      if (!f) { st = 'out'; return; }
      if (img.dataset.f !== f) { img.dataset.f = f; img.src = DIR + f + '.webp'; img.alt = nama(f); label.textContent = nama(f); }
      (img.decode ? img.decode() : Promise.resolve()).catch(function () {}).then(function () {
        if (my !== tk) return;
        place(); stop(); shown = true;
        if (RM) { plate.style.opacity = 1; plate.style.transform = REST; label.classList.add('on'); return; }
        anim = plate.animate([{ transform: FROM, opacity: 0 }, { transform: REST, opacity: 1 }], { duration: T.enter, easing: T.easeIn, fill: 'forwards' });
        clearTimeout(tl); tl = setTimeout(function () { if (my === tk) label.classList.add('on'); }, T.label);
      });
    });
  }
  function enter(delay) { clearTimeout(tm); tm = setTimeout(run, delay || 0); }
  function exit(delay) {
    clearTimeout(tm); clearTimeout(tl);
    return new Promise(function (res) {
      setTimeout(function () {
        tk++; st = 'out'; label.classList.remove('on');
        if (!shown) { res(); return; }
        shown = false;
        if (RM) { plate.style.opacity = 0; res(); return; }
        stop();
        anim = plate.animate([{ transform: REST, opacity: 1 }, { transform: AWAY, opacity: 1 }], { duration: T.exit, easing: T.easeOut, fill: 'forwards' });
        anim.finished.then(res, res);
      }, delay || 0);
    });
  }

  /* ---------- splash: frame 1 -> 2 ---------- */
  var splashOn = false, spT = 0;
  function skip() { endSplash(); }
  function endSplash() {
    if (!splashOn) return;
    splashOn = false; clearTimeout(spT);
    removeEventListener('pointerdown', skip); removeEventListener('keydown', skip);
    login.classList.remove('splash');      // sapaan naik + kartu tampil (animasi dari login.css)
    enter(T.dessertDelay);
  }
  function ready() { layout(); requestAnimationFrame(function () { login.classList.add('ready'); }); }

  if (!login.hidden) {
    if (hello && DESK.matches && !RM) {
      splashOn = true; ready();
      spT = setTimeout(endSplash, T.max);
      var mulai = function () { clearTimeout(spT); spT = setTimeout(endSplash, T.start); };
      if (bear && bear.classList.contains('rdy')) mulai(); else addEventListener('bear-ready', mulai, { once: true });
      addEventListener('pointerdown', skip); addEventListener('keydown', skip);
    } else { login.classList.remove('splash'); ready(); enter(RM ? 0 : T.start); }
  } else login.classList.remove('splash');

  /* ---------- frame 3: bungkus masuk() (sudah dibungkus login.js: celebrate + jeda 1150 ms + zoom) ---------- */
  var m1 = window.masuk;
  if (typeof m1 === 'function') window.masuk = function (anim) {
    if (anim) { endSplash(); exit(T.exitDelay); }
    return m1.apply(this, arguments);
  };

  /* ---------- logout -> login tampil lagi: tanpa splash, dessert masuk lagi ---------- */
  var wasHidden = login.hidden;
  new MutationObserver(function () {
    if (login.hidden) { wasHidden = true; return; }
    if (wasHidden && !login.classList.contains('out')) {
      wasHidden = false; st = 'out'; tk++; shown = false; stop();
      plate.style.opacity = ''; plate.style.transform = '';
      splashOn = false; login.classList.remove('splash'); ready(); enter(T.reenter);
    }
  }).observe(login, { attributes: true, attributeFilter: ['hidden', 'class'] });

  window.DessertStage = { enter: enter, exit: exit, T: T };
})();
