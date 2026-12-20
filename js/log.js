/* Log aktivitas — panel layar penuh.
   Memakai global dari index.html: $, esc, api, gGo, S.
   API publik: Log.buka({token, kategori, user}) dan Log.tutup(). */
(function () {
  var KC = { KOMPLAIN: '#2f6bff', PERBAIKAN: '#f08c00', MEMO: '#8e44ad', SISTEM: '#6b7380' },
    SM = { APP: 'Aplikasi', SHEET: 'Edit di sheet', MEMO_APP: 'Aplikasi memo' },
    DEF = { q: '', kategori: '', user: '', aksi: '', token: '', dari: '', sampai: '', urut: 'baru' },
    F = {}, st = { open: false, items: [], more: false, seq: 0 },
    el = null, prev = null, tm = null;

  function reset() { for (var k in DEF) F[k] = DEF[k]; }
  reset();

  function baca() {
    F.q = $('lgq').value.trim(); F.kategori = $('lgk').value; F.user = $('lgu').value; F.aksi = $('lga').value;
    F.dari = $('lgd').value; F.sampai = $('lgs').value; F.token = $('lgt').value.trim(); F.urut = $('lgo').value;
  }
  function tulis() {
    $('lgq').value = F.q; $('lgk').value = F.kategori; $('lga').value = F.aksi; $('lgd').value = F.dari;
    $('lgs').value = F.sampai; $('lgt').value = F.token; $('lgo').value = F.urut;
    var u = $('lgu');
    if (F.user && ![].some.call(u.options, function (o) { return o.value == F.user; })) {
      var o = document.createElement('option'); o.value = o.textContent = F.user; u.appendChild(o);
    }
    u.value = F.user;
  }
  function tunda() { clearTimeout(tm); tm = setTimeout(function () { baca(); muat(false); }, 350); }

  function build() {
    el = document.createElement('section');
    el.id = 'lgp'; el.hidden = true;
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Log aktivitas');
    el.innerHTML =
      '<div class="lg2-in">' +
      '<header class="lg2-hd"><h2><i class="fas fa-clock-rotate-left"></i> Log aktivitas</h2>' +
      '<button type="button" class="ib" data-lx aria-label="Tutup"><i class="fas fa-xmark"></i></button></header>' +
      '<div class="lg2-ft">' +
      '<input id="lgq" type="search" placeholder="Cari ringkasan, token, memo, user…" aria-label="Cari log" autocomplete="off">' +
      '<select id="lgk" aria-label="Kategori"><option value="">Semua kategori</option><option value="KOMPLAIN">Komplain</option><option value="PERBAIKAN">Perbaikan</option><option value="MEMO">Memo</option></select>' +
      '<select id="lgu" aria-label="User"><option value="">Semua user</option></select>' +
      '<select id="lga" aria-label="Aksi"><option value="">Semua aksi</option><option value="BUAT">Buat</option><option value="UBAH">Ubah</option><option value="HAPUS">Hapus</option></select>' +
      '<label class="lg2-d">Dari<input id="lgd" type="date"></label>' +
      '<label class="lg2-d">Sampai<input id="lgs" type="date"></label>' +
      '<input id="lgt" type="search" placeholder="Token" aria-label="Token" autocomplete="off">' +
      '<select id="lgo" aria-label="Urutan"><option value="baru">Terbaru dulu</option><option value="lama">Terlama dulu</option></select>' +
      '<button type="button" class="btn" data-lr>Reset</button></div>' +
      '<div id="lgbn"></div><div id="lgl"></div>' +
      '<div class="acts lg2-more"><button type="button" class="btn" id="lgm" hidden>Muat lebih banyak</button></div></div>';
    document.body.appendChild(el);

    ['lgq', 'lgt'].forEach(function (i) { $(i).addEventListener('input', tunda); });
    ['lgk', 'lgu', 'lga', 'lgd', 'lgs', 'lgo'].forEach(function (i) { $(i).addEventListener('change', function () { baca(); muat(false); }); });

    el.addEventListener('click', function (e) {
      var t = e.target;
      if (t.closest('[data-lx]')) { tutup(); return; }
      if (t.closest('[data-lr]')) { reset(); tulis(); muat(false); return; }
      if (t.closest('#lgm')) { muat(true); return; }
      var c = t.closest('[data-clrtok]');
      if (c) { F.token = ''; tulis(); muat(false); return; }
      var f = t.closest('[data-ft]');
      if (f) { F.token = f.dataset.ft; F.urut = 'lama'; tulis(); muat(false); el.scrollTop = 0; return; }
      var o = t.closest('[data-open]');
      if (o) { var p = o.dataset.open.split('|'); tutup(); gGo(p[0], p[1]); }
    });
  }

  function muatOpsi() {
    api('logOpsi').then(function (r) {
      var u = $('lgu'), cur = F.user;
      u.innerHTML = '<option value="">Semua user</option>' + (r.user || []).map(function (x) { return '<option>' + esc(x) + '</option>'; }).join('');
      if (cur && (r.user || []).indexOf(cur) < 0) { var o = document.createElement('option'); o.value = o.textContent = cur; u.appendChild(o); }
      u.value = cur;
    }).catch(function () {});
  }

  function muat(tambah) {
    var my = ++st.seq, lst = $('lgl');
    if (!tambah) {
      st.items = [];
      lst.innerHTML = '<div class="sk"></div><div class="sk"></div><div class="sk"></div>';
      $('lgm').hidden = true;
      banner();
    }
    var o = {
      q: F.q, kategori: F.kategori, user: F.user, aksi: F.aksi, token: F.token, dari: F.dari, sampai: F.sampai,
      urut: F.urut, offset: tambah ? st.items.length : 0, limit: 50
    };
    return api('logDaftar', [o]).then(function (r) {
      if (my != st.seq) return;
      st.items = st.items.concat(r.items || []);
      st.more = !!r.more;
      render();
    }).catch(function (e) {
      if (my != st.seq) return;
      lst.innerHTML = '<div class="state">' + esc(e.message) + '</div>';
    });
  }

  function banner() {
    $('lgbn').innerHTML = F.token
      ? '<div class="lg2-bn"><i class="fas fa-link"></i> Riwayat token <b>' + esc(F.token) + '</b>' +
        '<span class="soft">· ' + (F.urut == 'lama' ? 'urut dari komplain awal sampai terbaru' : 'urut dari terbaru') + '</span>' +
        '<button type="button" data-clrtok>✕ Hapus filter token</button></div>'
      : '';
  }

  function target(x) {
    if (x.aksi == 'HAPUS') return null;
    if ((x.kategori == 'KOMPLAIN' || x.kategori == 'PERBAIKAN') && x.token) return [x.kategori.toLowerCase(), x.token];
    if (x.kategori == 'MEMO' && x.ref) return ['memo', x.ref];
    return null;
  }

  function item(x) {
    var c = KC[x.kategori] || KC.SISTEM, det = x.detail || [], tg = target(x), mt = '';
    if (x.token) mt += '<button type="button" class="lg2-ch" data-ft="' + esc(x.token) + '" title="Lihat semua log token ini"><i class="fas fa-link"></i> ' + esc(x.token) + '</button>';
    if (x.ref && x.kategori != 'KOMPLAIN') mt += '<span class="lg2-rf">' + esc(x.ref) + '</span>';
    if (tg) mt += '<button type="button" class="lg2-ch" data-open="' + esc(tg[0] + '|' + tg[1]) + '"><i class="fas fa-arrow-up-right-from-square"></i> Buka</button>';
    var dt = det.length
      ? '<details><summary>' + det.length + ' perubahan</summary><div style="overflow-x:auto"><table><tr><th>Bidang</th><th>Sebelum</th><th>Sesudah</th></tr>' +
        det.map(function (d) { return '<tr><td>' + esc(d.f) + '</td><td class="a">' + (d.a ? esc(d.a) : '—') + '</td><td class="b">' + (d.b ? esc(d.b) : '—') + '</td></tr>'; }).join('') +
        '</table></div></details>'
      : '';
    return '<article class="lg2-it" style="--c:' + c + '"><div class="lg2-w">' + esc(String(x.w).slice(12) || x.w) + '</div><div>' +
      '<div class="lg2-h"><span class="lg2-k">' + esc(x.kategori) + '</span><span class="lg2-a ' + esc(x.aksi) + '">' + esc(x.aksi) + '</span><b>' + esc(x.user) + '</b>' +
      (x.sumber ? '<small>· ' + esc(SM[x.sumber] || x.sumber) + '</small>' : '') + '</div>' +
      '<p>' + esc(x.ringkas) + '</p>' + (mt ? '<div class="lg2-mt">' + mt + '</div>' : '') + dt + '</div></article>';
  }

  function render() {
    var h = '', day = '';
    st.items.forEach(function (x) {
      var d = String(x.w).slice(0, 11);
      if (d != day) { day = d; h += '<div class="lg2-dy">' + esc(d) + '</div>'; }
      h += item(x);
    });
    $('lgl').innerHTML = h || '<div class="state">Belum ada aktivitas yang cocok dengan filter ini.</div>';
    $('lgm').hidden = !st.more;
  }

  function buka(o) {
    if (!el) build();
    reset();
    if (o) { for (var k in o) if (k in DEF && o[k]) F[k] = String(o[k]); }
    if (F.token && !(o && o.urut)) F.urut = 'lama';
    prev = document.activeElement;
    el.hidden = false; st.open = true;
    document.body.style.overflow = 'hidden';
    tulis(); muatOpsi(); muat(false);
    $('lgq').focus();
  }

  function tutup() {
    if (!el || !st.open) return;
    el.hidden = true; st.open = false;
    document.body.style.overflow = '';
    try { prev && prev.focus(); } catch (e) {}
  }

  window.Log = { buka: buka, tutup: tutup };

  /* tombol di header, sebelum tombol tema */
  var hb = document.createElement('button');
  hb.className = 'ib'; hb.id = 'lgb'; hb.title = 'Log aktivitas';
  hb.setAttribute('aria-label', 'Log aktivitas');
  hb.innerHTML = '<i class="fas fa-clock-rotate-left"></i>';
  var th = $('th');
  th.parentNode.insertBefore(hb, th);
  hb.onclick = function () { buka(); };

  /* tombol "Log token" di mana pun */
  document.addEventListener('click', function (e) {
    var a = e.target.closest('[data-logtok]');
    if (a) { e.preventDefault(); buka({ token: a.dataset.logtok }); }
  });

  /* Esc menutup panel, kecuali ada modal lain yang terbuka */
  document.addEventListener('keydown', function (e) {
    if (e.key != 'Escape' || !st.open) return;
    if (document.querySelector('.mo')) return;
    tutup(); e.stopPropagation();
  }, true);

  /* saat keluar akun, tutup panel */
  if (typeof window.keluar == 'function') {
    var k0 = window.keluar;
    window.keluar = function () { tutup(); return k0.apply(this, arguments); };
  }
})();
