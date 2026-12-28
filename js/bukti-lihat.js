/* Thumbnail bukti komplain + penampil: klik untuk melihat, scroll untuk zoom,
   seret untuk geser, klik di luar / Esc untuk menutup. Video: klik kiri putar/jeda.
   Memakai global dari index.html: $, api. */
(function () {
  var st = document.createElement('style');
  st.textContent = '.thumbs{display:flex;gap:10px;flex-wrap:wrap;margin-top:8px}.thumb{position:relative;border:1px solid var(--line);border-radius:10px;padding:4px;min-width:90px;min-height:90px;display:grid;place-items:center;cursor:zoom-in}.thumb img{width:120px;height:120px;object-fit:cover;border-radius:7px}' +
    '.thumb.vid::after{content:"\\25B6";position:absolute;width:38px;height:38px;border-radius:50%;background:#000a;color:#fff;display:grid;place-items:center;pointer-events:none}' +
    '#bkv{position:fixed;inset:0;z-index:120;background:#000d;display:grid;place-items:center;overflow:hidden;color:#fff}' +
    '#bkv .m{max-width:90vw;max-height:80vh;transform-origin:center;cursor:grab;user-select:none;touch-action:none}#bkv video.m{cursor:pointer}#bkv iframe{width:min(900px,92vw);height:80vh;border:0;background:#000}' +
    '#bkv .bkbar{position:absolute;left:50%;bottom:16px;transform:translateX(-50%);width:min(720px,94vw);display:flex;align-items:center;gap:12px;background:#000b;border-radius:12px;padding:8px 14px;font-size:.8rem}' +
    '#bkv .bkbar button{color:#fff;width:28px}#bkv .bkbar input{flex:1;min-width:0}' +
    '#bkv .atas{position:absolute;top:12px;right:16px;display:flex;gap:14px;align-items:center;font-size:.85rem}#bkv .atas a,#bkv .atas button{color:#fff;background:#000b;border-radius:10px;padding:7px 14px}';
  document.head.appendChild(st);

  var tutupKini = null;
  var tombol = function (tag, teks) { var e = document.createElement(tag); e.textContent = teks; return e; };
  var waktu = function (s) { s = Math.floor(s || 0); return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); };

  function keBlob(r) {
    var b = atob(r.data), a = new Uint8Array(b.length);
    for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i);
    return URL.createObjectURL(new Blob([a], { type: r.mime }));
  }

  /* o: {url, id, token, i, info} */
  function lihat(o) {
    if (tutupKini) tutupKini();
    var z = 1, x = 0, y = 0, media = null, blob = '', hidup = true, geser = null, bergeser = false;
    var v = document.createElement('div'); v.id = 'bkv';
    v.setAttribute('role', 'dialog'); v.setAttribute('aria-modal', 'true'); v.setAttribute('aria-label', 'Lihat bukti');
    var atas = document.createElement('div'); atas.className = 'atas';
    var asli = tombol('a', 'Buka asli'); asli.href = o.url; asli.target = '_blank'; asli.rel = 'noopener';
    var tutupB = tombol('button', 'Tutup'); tutupB.type = 'button';
    atas.appendChild(asli); atas.appendChild(tutupB);
    var muat = tombol('div', 'Memuat…');
    v.appendChild(muat); v.appendChild(atas); document.body.appendChild(v); tutupB.focus();

    function terap() { if (media) media.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + z + ')'; }
    function tutup() {
      hidup = false; tutupKini = null; document.removeEventListener('keydown', tekan, true);
      if (media && media.pause) media.pause();
      if (blob) URL.revokeObjectURL(blob);
      v.remove();
    }
    function tekan(e) {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); tutup(); }
      else if (e.key === ' ' && media && media.tagName === 'VIDEO') { e.preventDefault(); e.stopPropagation(); media.paused ? media.play() : media.pause(); }
    }
    tutupKini = tutup;
    document.addEventListener('keydown', tekan, true);
    tutupB.onclick = tutup;
    v.addEventListener('click', function (e) { if (e.target === v && !bergeser) tutup(); bergeser = false; });
    v.addEventListener('wheel', function (e) {
      e.preventDefault(); if (!media || media.tagName === 'IFRAME') return;
      var lama = z; z = Math.min(8, Math.max(1, z * (e.deltaY < 0 ? 1.2 : 1 / 1.2)));
      var r = media.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
      x -= dx * (z / lama - 1); y -= dy * (z / lama - 1);
      if (z === 1) { x = 0; y = 0; }
      terap();
    }, { passive: false });

    function pasang(el) {
      if (!hidup) return;
      muat.remove(); media = el; v.insertBefore(el, atas);
      if (el.tagName === 'IFRAME') return;
      el.className = 'm'; el.draggable = false;
      el.addEventListener('pointerdown', function (e) { if (e.button === 0) { geser = { x: e.clientX - x, y: e.clientY - y, ax: e.clientX, ay: e.clientY }; bergeser = false; el.setPointerCapture(e.pointerId); } });
      el.addEventListener('pointermove', function (e) {
        if (!geser) return;
        if (Math.abs(e.clientX - geser.ax) + Math.abs(e.clientY - geser.ay) > 5) bergeser = true;
        if (bergeser && z > 1) { x = e.clientX - geser.x; y = e.clientY - geser.y; terap(); }
      });
      el.addEventListener('pointerup', function () { geser = null; });
    }

    function gambar(daftar) {
      var im = new Image(), dariServer = false;
      im.alt = 'Bukti';
      im.onload = function () { if (!media) pasang(im); };
      im.onerror = function () {
        if (daftar.length) { im.src = daftar.shift(); return; }
        if (dariServer || !o.id) { muat.textContent = 'Gambar tidak bisa dimuat. Gunakan "Buka asli".'; return; }
        dariServer = true;
        api('buktiFile', [o.token, o.i]).then(function (r) { if (!hidup || r.besar) throw 0; blob = keBlob(r); im.src = blob; })
          .catch(function () { muat.textContent = 'Gambar tidak bisa dimuat. Gunakan "Buka asli".'; });
      };
      im.src = daftar.shift();
    }

    function video(src) {
      var el = document.createElement('video'); el.src = src; el.playsInline = true; el.preload = 'auto';
      var bar = document.createElement('div'); bar.className = 'bkbar';
      var p = tombol('button', '\u25B6'); p.type = 'button'; p.setAttribute('aria-label', 'Putar atau jeda');
      var s = document.createElement('input'); s.type = 'range'; s.min = 0; s.max = 1000; s.value = 0; s.setAttribute('aria-label', 'Posisi video');
      var t = tombol('span', '0:00 / 0:00');
      bar.appendChild(p); bar.appendChild(s); bar.appendChild(t);
      var ganti = function () { el.paused ? el.play() : el.pause(); };
      var segar = function () {
        var d = isFinite(el.duration) ? el.duration : 0;
        t.textContent = waktu(el.currentTime) + ' / ' + waktu(d);
        if (d) s.value = Math.round(el.currentTime / d * 1000);
      };
      p.onclick = ganti;
      el.addEventListener('click', function () { if (!bergeser) ganti(); bergeser = false; });
      el.addEventListener('play', function () { p.textContent = '\u275A\u275A'; });
      el.addEventListener('pause', function () { p.textContent = '\u25B6'; });
      el.addEventListener('timeupdate', segar); el.addEventListener('loadedmetadata', segar);
      el.addEventListener('error', function () { t.textContent = 'Format tidak bisa diputar, gunakan "Buka asli"'; });
      s.oninput = function () { if (isFinite(el.duration)) el.currentTime = s.value / 1000 * el.duration; };
      pasang(el); v.appendChild(bar);
      var mulai = el.play(); if (mulai) mulai.catch(function () {});
    }

    function drive() { var f = document.createElement('iframe'); f.src = 'https://drive.google.com/file/d/' + o.id + '/preview'; f.allow = 'autoplay'; pasang(f); }

    o.info.then(function (info) {
      if (!hidup) return;
      var d = info && info[o.i];
      if (d && d.video) {
        if (!o.id) return video(o.url);
        return api('buktiFile', [o.token, o.i]).then(function (r) {
          if (!hidup) return;
          if (r.besar) return drive();
          blob = keBlob(r); video(blob);
        }).catch(drive);
      }
      if (/\.(mp4|webm|mov)(\?|$)/i.test(o.url)) return video(o.url);
      gambar(o.id ? ['https://drive.google.com/thumbnail?id=' + o.id + '&sz=w2000', 'https://lh3.googleusercontent.com/d/' + o.id + '=w2000'] : [o.url]);
    });
  }

  /* kartu "Bukti" di detail komplain */
  window.tampilBukti = function (det, token) {
    var l = Array.prototype.filter.call(det.querySelectorAll('a.btn'), function (a) { return /^Bukti /.test(a.textContent); });
    var produk = Array.prototype.filter.call(det.children, function (c) { return c.classList.contains('card') && /^\s*Produk/.test(c.textContent); })[0];
    if (!l.length || !produk) return;
    var k = document.createElement('div'); k.className = 'card info'; k.innerHTML = '<b>Bukti</b><div class="thumbs"></div>';
    var info = api('buktiInfo', [token]).catch(function () { return null; });
    l.forEach(function (a, i) {
      var url = a.href, teks = a.textContent, drive = /google\.com|googleusercontent\.com/.test(url);
      var id = drive ? (url.match(/[-\w]{25,}/) || [])[0] : '';
      var sumber = id ? ['https://drive.google.com/thumbnail?id=' + id + '&sz=w300', 'https://lh3.googleusercontent.com/d/' + id + '=w300'] : [url];
      var im = new Image(), siap = false;
      a.className = 'thumb'; im.alt = teks;
      im.onload = function () { siap = true; };
      im.onerror = function () { if (sumber.length) im.src = sumber.shift(); else if (!siap) { a.textContent = teks; } };
      a.textContent = ''; a.appendChild(im); im.src = sumber.shift();
      info.then(function (r) {
        var d = r && r[i]; if (!d) return;
        a.classList.toggle('vid', d.video);
        if (d.thumb && !siap) { a.textContent = ''; a.appendChild(im); sumber = []; im.src = d.thumb; }
      });
      a.addEventListener('click', function (e) {
        if (e.ctrlKey || e.metaKey) return;
        e.preventDefault(); lihat({ url: url, id: id, token: token, i: i, info: info });
      });
      k.lastChild.appendChild(a);
    });
    produk.after(k);
  };
})();
