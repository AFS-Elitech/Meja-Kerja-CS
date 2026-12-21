/* ===== Maskot Elitech: rig + state machine v3. Muat SETELAH login.js. =====
   - Membangun rig dari potongan assets/bear/rig ke dalam #bear (lihat bear.css untuk hierarkinya).
   - Mengatur #bear[data-s]: idle | watching | cover | peek | laugh | celebrate.
   - Tidak menyentuh login, API, atau sesi. Hanya MENGAMATI fokus, tipe field password, dan menerima perintah dari
     login.js lewat window.Bear.hold('laugh' | 'celebrate', ms).
   Prioritas: celebrate > laugh > cover/peek > watching > idle. State selalu dihitung ulang dari kondisi yang aktif,
   jadi setelah state prioritas tinggi selesai, maskot kembali ke state yang tepat. */
(function () {
  'use strict';
  var bear = document.getElementById('bear');
  if (!bear || bear.__rig) return;
  bear.__rig = 1;

  var $ = function (i) { return document.getElementById(i); };
  var RM = matchMedia('(prefers-reduced-motion:reduce)').matches;
  var ln = $('ln'), lp = $('lp'), lj = $('lj'), lsq = $('lsq'), eye = $('eye'), login = $('login'),
      pwBox = document.querySelector('.lg-i.pw');
  var BASE = 'assets/bear/rig/';
  var IDLE_DELAY = 160;

  /* ============================== 1. BANGUN RIG ============================== */
  var imgs = [];
  function el(tag, cls, parent) {
    var e = document.createElement(tag); if (cls) e.className = cls; if (parent) parent.appendChild(e); return e;
  }
  function url(p) { return BASE + encodeURI(p) + '.webp'; }
  function im(p, cls, parent) {
    var i = el('img', 'b-l' + (cls ? ' ' + cls : ''), parent);
    i.alt = ''; i.draggable = false; i.decoding = 'async'; i.src = url(p); imgs.push(i); return i;
  }

  var track = el('div', 'b-track', bear);
  el('div', 'b-shadow', track);
  var flt = el('div', 'b-float', track), react = el('div', 'b-react', flt), lean = el('div', 'b-lean', react),
      rig = el('div', 'b-rig', lean);

  /* kaki + badan */
  var feet = el('div', 'b-feet', rig);
  im('body/foot left', '', feet); im('body/foot right', '', feet);
  im('body/body', '', rig);

  /* kepala: pose (CSS) > look (JS, pegas) > idle (goyang halus) */
  var head = el('div', 'b-head', rig), look = el('div', 'b-look', head), idle = el('div', 'b-idle', look);
  var earR = el('div', 'b-ear r', idle), earL = el('div', 'b-ear l', idle);
  im('head/ear right', 'b-ef', earR); im('head/ear watching right', 'b-es', earR);
  im('head/ear left', 'b-ef', earL); im('head/ear watching left', 'b-es', earL);
  im('body/head', '', idle);

  var face = el('div', 'b-face', idle);
  function faceSet(cls, f) {
    var fs = el('div', 'b-fs ' + cls, face);
    ['left', 'right'].forEach(function (s) {
      var e = el('div', 'b-eye ' + cls + ' ' + s, fs);
      im(f.open + ' ' + s, 'b-eo', e);
      var pm = el('div', 'b-pm', e), mask = 'url("' + url(f.open + ' ' + s) + '")';
      pm.style.webkitMaskImage = mask; pm.style.maskImage = mask;     // pupil hanya terlihat di dalam bentuk mata
      im(f.pupil + ' ' + s, '', el('div', 'b-pu', pm));
      if (f.close) im(f.close + ' ' + s, 'b-ec', e);
      im(f.brow + ' ' + s, '', el('div', 'b-brow', fs));
    });
  }
  faceSet('front', { open: 'head/eyes open', pupil: 'head/eyes pupil', close: 'head/eyes close', brow: 'head/eyebrow' });
  faceSet('side', { open: 'head/eyes open watching', pupil: 'head/eyes pupil watching', brow: 'head/eyebrow watching' });
  im('head/mouth smile', 'b-mo s', face);
  im('head/mouth laugh', 'b-mo o', face);
  im('head/mouth watching', 'b-mo w', face);

  /* lengan: satu set per pose; urutan tiap lengan = upper arm, forearm, hand */
  /* mirror:1 = lengan kanan memakai potongan lengan kiri yang dicerminkan (rig tidak punya versi kanan yang pas untuk pose ini) */
  var SETS = {
    idle:   { v: 'idle',       hl: 'idle',      hr: 'idle' },
    cover:  { v: 'peep',       hl: 'close',     mirror: 1 },
    peek:   { v: 'peep',       hl: 'peep',      hr: 'peep' },
    cheers: { v: 'cheers',     hl: 'cheers',    hr: 'cheers' },
    thumbs: { v: 'close',      hl: 'thumbs up', mirror: 1, nofore: 1 }   // tanpa forearm: potongan forearm 'close' meninggalkan tonjolan bulu di bahu
  };
  var arms = el('div', 'b-arms', rig), setEls = {};
  function armParts(parent, side, v, hand, nofore) {
    im('arms/' + side + '/upper arm ' + v + ' ' + side, '', parent);
    if (!nofore) im('arms/' + side + '/forearm ' + v + ' ' + side, '', parent);
    im('arms/' + side + '/hand ' + hand + ' ' + side, '', parent);
  }
  Object.keys(SETS).forEach(function (k) {
    var S = SETS[k], set = el('div', 'b-set', arms); set.setAttribute('data-set', k); setEls[k] = set;
    var ar = el('div', 'b-arm r', set), al = el('div', 'b-arm l', set);
    if (S.mirror) armParts(el('div', 'b-mir', ar), 'left', S.v, S.hl, S.nofore); else armParts(ar, 'right', S.v, S.hr);
    armParts(al, 'left', S.v, S.hl, S.nofore);
  });

  /* konfeti */
  var fx = el('div', 'b-fx', rig), COL = ['#FFC83D', '#FF6B6B', '#4DD0E1', '#0047CC', '#FFFFFF', '#7BE08A'];
  for (var n = 0; n < 22; n++) {
    var c = el('i', '', fx), ang = (-155 + n * (130 / 21)) * Math.PI / 180, dist = 20 + Math.random() * 26;
    c.style.setProperty('--c', COL[n % COL.length]);
    c.style.setProperty('--dx', (Math.cos(ang) * dist * 1.3).toFixed(1));
    c.style.setProperty('--dy', (Math.sin(ang) * dist + 14 + Math.random() * 12).toFixed(1));
    c.style.setProperty('--rt', (Math.random() * 540 - 270).toFixed(0) + 'deg');
    c.style.setProperty('--t', (1.3 + Math.random() * .6).toFixed(2) + 's');
    c.style.setProperty('--dl', (Math.random() * .18).toFixed(2) + 's');
  }

  /* laporan aset yang gagal dimuat (tidak diganti diam-diam) */
  window.BEAR_MISSING = [];
  function cekAset() {
    window.BEAR_MISSING = imgs.filter(function (i) { return !(i.complete && i.naturalWidth > 0); })
      .map(function (i) { return decodeURIComponent(i.getAttribute('src')); });
    if (window.BEAR_MISSING.length) console.error('[Maskot] aset tidak bisa dimuat:\n' + window.BEAR_MISSING.join('\n'));
  }
  if (document.readyState === 'complete') setTimeout(cekAset, 800); else addEventListener('load', function () { setTimeout(cekAset, 800); });

  /* tampil hanya setelah SEMUA potongan selesai dimuat dan di-decode, lalu naik utuh dari bawah (css: #bear.rdy) */
  var shown = 0;
  function tampil() {
    if (shown) return; shown = 1;
    void bear.offsetWidth;                          // pastikan keadaan tersembunyi sudah diproses, supaya transisi jalan
    bear.classList.add('rdy');
    dispatchEvent(new Event('bear-ready'));
  }
  Promise.all(imgs.map(function (i) {
    var p = i.decode ? i.decode() : new Promise(function (r) { if (i.complete) r(); else i.onload = i.onerror = r; });
    return p.catch(function () {});                 // aset gagal dimuat: dilaporkan cekAset(), jangan menahan yang lain
  })).then(function () { requestAnimationFrame(function () { requestAnimationFrame(tampil); }); });
  setTimeout(tampil, 6000);                         // pengaman jaringan sangat lambat

  /* ============================== 2. STATE MACHINE ============================== */
  var F = { name: false, pw: false }, H = { laugh: 0, celebrate: 0, greet: 0 }, T = {}, cur = '', idleT = 0;

  function want() {
    if (H.celebrate) return 'celebrate';
    if (H.laugh) return 'laugh';
    if (F.pw) return lp && lp.type === 'text' ? 'peek' : 'cover';
    if (F.name) return 'watching';
    if (H.greet) return 'greet';
    return 'idle';
  }
  var ARMS = { idle: 'idle', watching: 'idle', laugh: 'idle', cover: 'cover', peek: 'peek', celebrate: 'cheers', greet: 'thumbs' };
  function setArms(k) { for (var s in setEls) setEls[s].classList.toggle('on', s === k); }
  function pop() {
    bear.classList.remove('pop'); void bear.offsetWidth; bear.classList.add('pop');
  }
  function set(s) {
    if (s === cur) return;
    cur = s; bear.dataset.s = s;
    setArms(ARMS[s]);
    if (s === 'celebrate') pop();
    aim();
  }
  function apply() {
    if (F.name || F.pw) { H.greet = 0; clearTimeout(T.greet); }      // menyapa dibatalkan begitu pengguna mulai mengisi
    var w = want(); clearTimeout(idleT);
    /* jeda kecil sebelum idle agar perpindahan Nama -> Password tidak sempat kembali ke idle */
    if (w === 'idle' && cur && cur !== 'idle') { idleT = setTimeout(function () { set(want()); }, IDLE_DELAY); return; }
    set(w);
  }
  function hold(k, ms) {
    if (!(k in H)) return;
    clearTimeout(T[k]); H[k] = 1;
    T[k] = setTimeout(function () { H[k] = 0; apply(); }, ms);
    apply();
  }
  function focusState() {
    var a = document.activeElement;
    F.name = !!a && (a === ln || a === lj || a === lsq);
    F.pw = !!a && (a === lp || a === eye || !!(pwBox && pwBox.contains(a)));
  }
  function nod() {
    head.classList.add('nod'); clearTimeout(nod.t);
    nod.t = setTimeout(function () { head.classList.remove('nod'); }, 110);
  }

  document.addEventListener('focusin', function () { focusState(); apply(); });
  document.addEventListener('focusout', function () { setTimeout(function () { focusState(); apply(); }, 0); });
  if (ln) {
    ['input', 'keyup', 'click', 'select'].forEach(function (ev) { ln.addEventListener(ev, caret); });
    ln.addEventListener('input', function () { F.name = true; apply(); if (!RM) nod(); });
  }
  if (lj) lj.addEventListener('input', function () { if (!RM) nod(); });
  if (lp) {
    lp.addEventListener('input', function () { if (!RM && F.pw) nod(); });
    new MutationObserver(apply).observe(lp, { attributes: true, attributeFilter: ['type'] });
  }
  /* tombol mata: pertahankan fokus di kolom password agar pose cover/peek tidak putus */
  if (eye) {
    eye.addEventListener('mousedown', function (e) { e.preventDefault(); if (lp && document.activeElement !== lp) lp.focus({ preventScroll: true }); });
    eye.addEventListener('click', function () { setTimeout(apply, 0); });
  }
  /* setelah logout, login tampil lagi: kembali normal */
  if (login) new MutationObserver(function () {
    if (!login.hidden && !login.classList.contains('out')) {
      H.laugh = H.celebrate = 0; clearTimeout(T.laugh); clearTimeout(T.celebrate); focusState(); apply();
    }
  }).observe(login, { attributes: true, attributeFilter: ['hidden', 'class'] });

  /* ============================== 3. GERAK: PEGAS FISIKA ============================== */
  /* kepala dan mata dikejar dengan pegas (sedikit overshoot = terasa hidup); telinga menyusul kecepatan kepala */
  var px = 0, py = 0, gz = .6, g2x = 0, g2y = 0, lastMove = 0, tx = 0, ty = 0, raf = 0, last = 0;
  var S = { hx: 0, hxv: 0, hy: 0, hyv: 0, ex: 0, exv: 0, ey: 0, eyv: 0, ea: 0, eav: 0, tr: 0, trv: 0 };
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  function spr(k, t, K, C, dt) { S[k + 'v'] += ((t - S[k]) * K - S[k + 'v'] * C) * dt; S[k] += S[k + 'v'] * dt; }

  function caret() {                      /* mata mengikuti posisi ketikan di kolom nama */
    if (!ln) return;
    var p = ln.selectionStart == null ? ln.value.length : ln.selectionStart;
    gz = .35 + .65 * clamp(p / 16, 0, 1); aim();
  }
  function aim() {
    if (cur === 'watching') { tx = gz; ty = .18; }
    else if (cur === 'idle') { tx = clamp(px + g2x, -1, 1); ty = clamp(py + g2y, -1, 1); }
    else if (cur === 'peek') { tx = 0; ty = .55; }
    else { tx = 0; ty = 0; }
    if (RM) { S.hx = S.ex = tx; S.hy = S.ey = ty; S.tr = px; paint(); } else if (!raf) { last = 0; raf = requestAnimationFrame(tick); }
  }
  function paint() {
    var st = bear.style;
    st.setProperty('--gx', S.ex.toFixed(3)); st.setProperty('--gy', S.ey.toFixed(3));
    st.setProperty('--hx', S.hx.toFixed(3)); st.setProperty('--hy', S.hy.toFixed(3));
    st.setProperty('--ea', S.ea.toFixed(2)); st.setProperty('--px', S.tr.toFixed(3));
  }
  function tick(now) {
    var dt = last ? Math.min((now - last) / 1000, .032) : .016; last = now;
    var hxT = cur === 'watching' ? tx * .5 : tx * .8;
    var hyT = (cur === 'idle' || cur === 'watching') ? ty * .8 : 0;   // saat tangan menutup wajah, kepala tidak boleh bergeser dari tangan
    if (cur === 'cover' || cur === 'peek') hxT = 0;
    spr('hx', hxT, 70, 12, dt); spr('hy', hyT, 70, 12, dt);
    spr('ex', tx, 320, 27, dt); spr('ey', ty, 320, 27, dt);
    spr('tr', cur === 'idle' ? px : 0, 30, 9, dt);
    spr('ea', clamp(-S.hxv * 5, -14, 14), 140, 8, dt);
    paint();
    var moving = Math.abs(hxT - S.hx) + Math.abs(hyT - S.hy) + Math.abs(tx - S.ex) + Math.abs(ty - S.ey) +
      Math.abs(S.hxv) + Math.abs(S.hyv) + Math.abs(S.exv) + Math.abs(S.eyv) + Math.abs(S.ea) + Math.abs(S.eav) +
      Math.abs((cur === 'idle' ? px : 0) - S.tr) + Math.abs(S.trv);
    raf = moving > .006 ? requestAnimationFrame(tick) : 0;
  }
  if (!RM && matchMedia('(hover:hover)').matches) {
    addEventListener('pointermove', function (e) {
      if (!login || login.hidden || e.pointerType === 'touch') return;
      var r = bear.getBoundingClientRect();
      px = clamp((e.clientX - (r.left + r.width * .5)) / (innerWidth * .5), -1, 1);
      py = clamp((e.clientY - (r.top + r.height * .28)) / (innerHeight * .5), -1, 1);
      lastMove = Date.now(); aim();
    }, { passive: true });
  }

  /* ============================== 4. HIDUP SENDIRI ============================== */
  function active() { return !RM && login && !login.hidden && !document.hidden; }
  /* kedip acak (kadang dua kali) */
  (function blink() {
    if (active() && (cur === 'idle' || cur === 'watching' || cur === 'celebrate')) {
      bear.classList.add('blink'); setTimeout(function () { bear.classList.remove('blink'); }, 130);
      if (Math.random() < .2) setTimeout(function () { bear.classList.add('blink'); setTimeout(function () { bear.classList.remove('blink'); }, 110); }, 270);
    }
    setTimeout(blink, 2200 + Math.random() * 3800);
  })();
  /* melirik acak saat diam (kursor tidak bergerak) */
  (function glance() {
    if (active() && cur === 'idle' && Date.now() - lastMove > 3000) {
      g2x = (Math.random() * 1.4 - .7); g2y = (Math.random() * .5 - .15); aim();
      setTimeout(function () { g2x = g2y = 0; aim(); }, 900 + Math.random() * 700);
    }
    setTimeout(glance, 4500 + Math.random() * 6000);
  })();
  /* kuping berkedut */
  (function twitch() {
    if (active() && (cur === 'idle' || cur === 'watching')) {
      var e = Math.random() < .5 ? earL : earR;
      e.classList.add('twitch'); setTimeout(function () { e.classList.remove('twitch'); }, 460);
    }
    setTimeout(twitch, 9000 + Math.random() * 12000);
  })();

  /* ============================== 5. API UNTUK login.js ============================== */
  window.Bear = { hold: hold, state: function () { return cur; } };

  focusState(); setArms('idle'); set(want()); aim();
  /* sapaan: thumbs up sekali saat halaman dibuka/di-refresh, lalu kembali idle (tangan turun) */
  function sapa() { if (!RM) setTimeout(function () { if (login && !login.hidden && !F.name && !F.pw) hold('greet', 1900); }, 700); }
  if (shown) sapa(); else addEventListener('bear-ready', sapa, { once: true });
})();
