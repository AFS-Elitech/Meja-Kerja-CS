/* Meja Kerja CS — login interactions + single mascot state controller.
   Tidak mengubah API, autentikasi, token, sesi, atau alur registrasi/reset password. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var login = $('login'), bear = $('bear');
  if (!login || !bear) return;

  var nameInput = $('ln'), passwordInput = $('lp'), answerInput = $('lj'),
      questionSelect = $('lsq'), errorBox = $('le'), loginForm = $('lg'),
      passwordWrap = $('lpw'), eyeButton = $('eye');
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var currentState = 'idle', forcedState = '', forcedTimer = 0, pendingLogin = false;
  var pointerX = 0, pointerY = 0, targetX = 0, targetY = 0,
      eyeX = 0, eyeY = 0, headX = 0, headY = 0, frame = 0;

  /* Tambahkan dua lengan pose menutup mata dari aset transparan yang sudah tersedia.
     Seluruh pose WebP lama tetap ada di HTML untuk kompatibilitas, tetapi CSS baru
     tidak memakainya sebagai pergantian gambar statis. */
  var rig = bear.querySelector('.mb-rig');
  if (rig && !rig.querySelector('.mb-arm-cover')) {
    var head = rig.querySelector('.mb-hd');
    ['left', 'right'].forEach(function (side) {
      var arm = document.createElement('img');
      arm.className = 'mb-l mb-arm-cover mb-arm-cover-' + side;
      arm.src = 'assets/bear/arms/arm%20' + side + '%20cover.png';
      arm.alt = '';
      arm.draggable = false;
      if (head && head.parentNode === rig) head.insertAdjacentElement('afterend', arm);
      else rig.appendChild(arm);
    });
  }

  /* Pemeriksaan aset: nama file yang gagal dimuat dicatat agar mudah diperbaiki. */
  function checkAssets() {
    window.BEAR_MISSING = Array.prototype.slice.call(bear.querySelectorAll('img'))
      .filter(function (img) { return !(img.complete && img.naturalWidth > 0); })
      .map(function (img) { return decodeURIComponent(img.getAttribute('src') || ''); });
    if (window.BEAR_MISSING.length) {
      console.error('[Maskot] Aset gagal dimuat:', window.BEAR_MISSING);
    }
  }
  if (document.readyState === 'complete') window.setTimeout(checkAssets, 800);
  else window.addEventListener('load', function () { window.setTimeout(checkAssets, 800); });

  function desiredState() {
    if (forcedState) return forcedState;
    var active = document.activeElement;
    /* State mengikuti field yang sedang aktif, bukan sekadar isi field.
       Nama = watching; password tersembunyi = cover; password terlihat = peek. */
    if (passwordWrap && !passwordWrap.hidden &&
        (active === passwordInput || active === eyeButton)) {
      return passwordInput.type === 'text' ? 'peek' : 'cover';
    }
    if (active === nameInput) return 'watching';
    return 'idle';
  }

  function paintLook() {
    bear.style.setProperty('--gx', eyeX.toFixed(3));
    bear.style.setProperty('--gy', eyeY.toFixed(3));
    bear.style.setProperty('--hx', headX.toFixed(3));
    bear.style.setProperty('--hy', headY.toFixed(3));
  }

  function animateLook() {
    eyeX += (targetX - eyeX) * 0.24;
    eyeY += (targetY - eyeY) * 0.24;
    headX += (targetX - headX) * 0.105;
    headY += (targetY - headY) * 0.105;
    paintLook();
    var moving = Math.abs(targetX - eyeX) + Math.abs(targetY - eyeY) +
      Math.abs(targetX - headX) + Math.abs(targetY - headY) > 0.004;
    frame = moving ? window.requestAnimationFrame(animateLook) : 0;
  }

  function updateLook(state) {
    if (state === 'watching') { targetX = 0.85; targetY = 0.18; }
    else if (state === 'idle') { targetX = pointerX; targetY = pointerY; }
    else { targetX = 0; targetY = 0; }
    if (reduceMotion) {
      eyeX = headX = targetX;
      eyeY = headY = targetY;
      paintLook();
    } else if (!frame) frame = window.requestAnimationFrame(animateLook);
  }

  function setState(state) {
    if (!state || currentState === state) return;
    currentState = state;
    bear.dataset.s = state;
    updateLook(state);
  }

  function refreshState() { setState(desiredState()); }

  function holdState(state, duration) {
    forcedState = state;
    window.clearTimeout(forcedTimer);
    setState(state);
    forcedTimer = window.setTimeout(function () {
      forcedState = '';
      refreshState();
    }, duration);
  }

  login.addEventListener('focusin', refreshState);
  login.addEventListener('focusout', function () { window.setTimeout(refreshState, 0); });
  if (passwordInput) {
    passwordInput.addEventListener('input', refreshState);
    new MutationObserver(refreshState).observe(passwordInput, {
      attributes: true, attributeFilter: ['type']
    });
  }
  if (eyeButton) {
    eyeButton.addEventListener('mousedown', function (event) {
      event.preventDefault();
      if (passwordInput && document.activeElement !== passwordInput) {
        passwordInput.focus({ preventScroll: true });
      }
    });
    eyeButton.addEventListener('click', function () { window.setTimeout(refreshState, 0); });
  }

  /* Kursor menggerakkan pupil dan kepala dengan interpolasi, bukan lompatan posisi. */
  var clamp = function (value) { return Math.max(-1, Math.min(1, value)); };
  if (!reduceMotion && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    window.addEventListener('pointermove', function (event) {
      if (login.hidden || event.pointerType === 'touch') return;
      var rect = bear.getBoundingClientRect();
      pointerX = clamp((event.clientX - (rect.left + rect.width / 2)) / (window.innerWidth / 2));
      pointerY = clamp((event.clientY - (rect.top + rect.height * 0.25)) / (window.innerHeight / 2));
      if (currentState === 'idle') updateLook('idle');
    }, { passive: true });
  }

  /* Kedip acak hanya pada state yang wajahnya terlihat. */
  var blinkTimer = 0;
  function scheduleBlink() {
    window.clearTimeout(blinkTimer);
    if (!reduceMotion && !login.hidden &&
        (currentState === 'idle' || currentState === 'watching' || currentState === 'peek')) {
      blinkTimer = window.setTimeout(function () {
        bear.classList.add('blink');
        window.setTimeout(function () { bear.classList.remove('blink'); }, 130);
        if (Math.random() < 0.18) {
          window.setTimeout(function () {
            bear.classList.add('blink');
            window.setTimeout(function () { bear.classList.remove('blink'); }, 120);
          }, 250);
        }
        scheduleBlink();
      }, 2400 + Math.random() * 3200);
    } else {
      blinkTimer = window.setTimeout(scheduleBlink, 900);
    }
  }
  scheduleBlink();

  /* Reaksi gagal/berhasil hanya mengamati hasil autentikasi yang sudah ada. */
  loginForm.addEventListener('submit', function () {
    pendingLogin = true;
    window.setTimeout(function () { pendingLogin = false; }, 20000);
  });
  if (errorBox) {
    new MutationObserver(function () {
      var message = errorBox.textContent.trim();
      if (!message || !pendingLogin) return;
      if (errorBox.classList.contains('bad')) {
        pendingLogin = false;
        holdState('laugh', 1900);
        loginForm.classList.remove('shake');
        void loginForm.offsetWidth;
        loginForm.classList.add('shake');
        window.setTimeout(function () { loginForm.classList.remove('shake'); }, 520);
      } else if (errorBox.classList.contains('ok')) {
        pendingLogin = false;
        holdState('celebrate', 1500);
      }
    }).observe(errorBox, {
      childList: true, characterData: true, subtree: true, attributes: true,
      attributeFilter: ['class']
    });
  }

  /* Fungsi masuk() asli tetap menjalankan alur sesi; hanya diberi jeda animasi sukses. */
  var originalMasuk = window.masuk;
  if (typeof originalMasuk === 'function') {
    window.masuk = function (animate) {
      if (animate) {
        pendingLogin = false;
        holdState('celebrate', 1500);
        window.setTimeout(function () { originalMasuk(true); }, 850);
      } else {
        originalMasuk(animate);
      }
    };
  }

  new MutationObserver(function () {
    if (!login.hidden && !login.classList.contains('out')) {
      forcedState = '';
      window.clearTimeout(forcedTimer);
      refreshState();
    }
  }).observe(login, { attributes: true, attributeFilter: ['hidden', 'class'] });

  /* Subjudul mengikuti judul mode login/register/reset yang diatur aplikasi utama. */
  var subtitleMap = {
    'Welcome Back!': 'Silakan masuk untuk melanjutkan pekerjaan Anda.',
    'Selamat datang kembali': 'Silakan masuk untuk melanjutkan pekerjaan Anda.',
    'Buat akun baru': 'Isi data berikut untuk membuat akun Anda.',
    'Lupa password': 'Jawab pertanyaan keamanan untuk membuat password baru.'
  };
  var heading = $('lh'), subtitle = $('lsub');
  function updateSubtitle() {
    if (heading && subtitle) subtitle.textContent = subtitleMap[heading.textContent.trim()] || '';
  }
  if (heading && subtitle) {
    new MutationObserver(updateSubtitle).observe(heading, {
      childList: true, characterData: true, subtree: true
    });
    updateSubtitle();
  }

  /* Daily Dessert tetap dipertahankan: tidak mengubah sumber foto atau jadwal WIB. */
  var desserts = [
    ['strawberry-cheesecake', 'Strawberry Cheesecake'],
    ['chocolate-lava-cake', 'Chocolate Lava Cake'],
    ['matcha-tiramisu', 'Matcha Tiramisu'],
    ['blueberry-pancake', 'Blueberry Pancake'],
    ['french-macarons', 'French Macarons'],
    ['croissant', 'Croissant'],
    ['ice-cream-sundae', 'Ice Cream Sundae'],
    ['donuts', 'Donuts'],
    ['waffles', 'Waffles'],
    ['strawberry-shortcake', 'Strawberry Shortcake']
  ];
  var wall = $('wall') ? $('wall').children : [], wallIndex = 0, lastDay = -1, lastSlug = '';
  function todayWIB() { return Math.floor((Date.now() + 7 * 3600000) / 864e5); }
  function findDessert(start, offset, callback) {
    if (offset >= desserts.length) { callback(null); return; }
    var item = desserts[(start + offset) % desserts.length], img = new Image();
    img.onload = function () { callback(item, img.src); };
    img.onerror = function () { findDessert(start, offset + 1, callback); };
    img.src = 'assets/dessert/' + item[0] + '.webp';
  }
  function updateDessert() {
    var day = todayWIB();
    if (day === lastDay || !wall.length) return;
    lastDay = day;
    findDessert(day % desserts.length, 0, function (item, src) {
      if (!item) { if ($('cap')) $('cap').hidden = true; return; }
      if (item[0] === lastSlug) return;
      lastSlug = item[0];
      var next = wall[wallIndex ^ 1];
      if (!next) return;
      next.style.backgroundImage = 'url("' + src + '")';
      next.classList.add('on');
      wall[wallIndex].classList.remove('on');
      wallIndex ^= 1;
      $('capn').textContent = item[1];
      $('cap').hidden = false;
    });
  }
  var idle = window.requestIdleCallback || function (callback) { window.setTimeout(callback, 300); };
  idle(updateDessert);
  window.setInterval(updateDessert, 60000);
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) updateDessert();
  });

  refreshState();
})();
