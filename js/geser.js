/* Lebar panel bisa digeser: menu samping dan daftar (detail mengisi sisanya). Disimpan per browser. */
(function () {
  var akar = document.documentElement;

  function pasang(induk, kelas, nama, min, maks, label, lebarKini, ciut) {
    var kunci = 'mkcs_lebar_' + nama, v = '--lb-' + nama, h = document.createElement('div');
    h.className = 'geser ' + kelas; h.tabIndex = 0;
    h.title = 'Geser untuk mengubah lebar ' + label + '. Klik dua kali untuk kembali ke awal.';
    h.setAttribute('role', 'separator'); h.setAttribute('aria-orientation', 'vertical'); h.setAttribute('aria-label', 'Lebar ' + label);
    induk.appendChild(h);

    function atur(px) {
      px = Math.round(Math.max(min, Math.min(maks(), px)));
      akar.style.setProperty(v, px + 'px'); akar.classList.add('lb-' + nama);
      return px;
    }
    /* lebar tujuan; bila panel punya mode ikon, menyeret jauh ke kiri akan menciutkannya */
    function tuju(px) {
      if (!ciut) return atur(px);
      if (px < ciut.batas) { ciut.set(true); return 0; }
      ciut.set(false); return atur(px);
    }
    function simpan(px) { if (px) ls(kunci, String(px)); }   /* simpan angka tujuan, bukan ukuran yang sedang beranimasi */
    function awal() { akar.style.removeProperty(v); akar.classList.remove('lb-' + nama); ls(kunci, ''); }

    var lama = parseInt(ls(kunci), 10);
    if (lama) { akar.style.setProperty(v, lama + 'px'); akar.classList.add('lb-' + nama); }   /* batas layar diatur CSS */

    h.addEventListener('pointerdown', function (e) {
      if (e.button) return;
      e.preventDefault();
      var x0 = e.clientX, l0 = lebarKini(), gerak = false, akhir;
      try { h.setPointerCapture(e.pointerId); } catch (x) {}
      document.body.classList.add('menggeser'); h.classList.add('aktif');
      function jalan(ev) { if (Math.abs(ev.clientX - x0) > 2) gerak = true; if (gerak) akhir = tuju(l0 + ev.clientX - x0); }
      function lepas() {
        h.removeEventListener('pointermove', jalan); h.removeEventListener('pointerup', lepas); h.removeEventListener('pointercancel', lepas);
        document.body.classList.remove('menggeser'); h.classList.remove('aktif');
        if (gerak) simpan(akhir);
      }
      h.addEventListener('pointermove', jalan); h.addEventListener('pointerup', lepas); h.addEventListener('pointercancel', lepas);
    });
    h.addEventListener('dblclick', function () { if (ciut) ciut.set(false); awal(); });
    h.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      document.body.classList.add('menggeser');
      var kiri = e.key === 'ArrowLeft', dasar = parseInt(akar.style.getPropertyValue(v), 10) || lebarKini();
      if (ciut && ciut.aktif()) { if (!kiri) ciut.set(false); }
      else if (ciut && kiri && dasar <= min) ciut.set(true);
      else simpan(atur(dasar + (kiri ? -16 : 16)));
      void induk.offsetWidth; document.body.classList.remove('menggeser');
    });
  }

  var app = document.getElementById('app'), menu = document.getElementById('tabs'),
      utama = document.getElementById('mn'), daftar = utama.querySelector('.pane');

  pasang(app, 'g-menu', 'menu', 190, function () { return 380; }, 'menu',
    function () { return menu.getBoundingClientRect().width; }, {
      batas: 150,
      aktif: function () { return app.classList.contains('mini'); },
      /* pakai tombol ciutkan yang sudah ada supaya pilihannya ikut tersimpan */
      set: function (ya) { var b = menu.querySelector('.sbrand button'); if (b && ya !== app.classList.contains('mini')) b.click(); }
    });
  pasang(utama, 'g-daftar', 'daftar', 280, function () { return utama.clientWidth - 390; }, 'daftar',
    function () { return daftar.getBoundingClientRect().width; });
})();
