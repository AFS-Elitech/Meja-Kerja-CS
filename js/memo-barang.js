/* Tabel barang untuk form Buat/Edit memo.
   Pakai global dari index.html: $, esc, api.
   Cara pakai: var W = MemoBarang.pasang(form)   (form memo yang punya textarea name="barang")
   Textarea "barang" tetap dipakai sebagai penyimpan (format lama: nama | seri | qty | kode | ket | seri lama),
   jadi kode simpan memo tidak perlu berubah. */
(function () {
  var stok = null, stokP = null, dd = null, aktif = null;

  function muatStok() {
    if (stokP) return stokP;
    stokP = api('stokOpsi').then(function (r) { stok = (r && r.items) || []; return stok; })
      .catch(function () { stokP = null; stok = []; return stok; });
    return stokP;
  }
  function ready(s) { return /^ready$/i.test(String(s || '').trim()); }
  function bersih(x) { return String(x == null ? '' : x).replace(/\|/g, '/').replace(/[\r\n]+/g, ' ').trim(); }
  function kecil(x) { return String(x || '').toLowerCase(); }

  function baris(t) {
    return String(t || '').split('\n').map(function (l) {
      var p = l.split('|').map(function (x) { return x.trim(); });
      return { nama: p[0] || '', seri: p[1] || '', qty: parseInt(p[2], 10) || 1, kode: p[3] || '', ket: p[4] || '', lama: p[5] || '' };
    }).filter(function (r) { return r.nama || r.seri || r.kode || r.ket || r.lama; });
  }

  function cariSeri(seri) {
    var s = kecil(seri).trim(); if (!s || !stok) return null;
    for (var i = 0; i < stok.length; i++) if (kecil(stok[i][1]) === s) return stok[i];
    return null;
  }

  /* ---------- dropdown mengambang (di body, supaya tidak terpotong modal) ---------- */
  function buatDd() {
    if (dd) return;
    dd = document.createElement('div'); dd.className = 'mbdd'; dd.hidden = true; document.body.appendChild(dd);
  }
  function sembunyi() { if (dd) { dd.hidden = true; dd.innerHTML = ''; dd._h = []; dd._i = -1; } aktif = null; }
  function posisi() {
    if (!dd || dd.hidden || !aktif) return;
    if (!aktif.el.isConnected) { sembunyi(); return; }
    var r = aktif.el.getBoundingClientRect(), w = Math.max(r.width, 300);
    dd.style.left = Math.min(r.left, Math.max(8, innerWidth - w - 8)) + 'px';
    dd.style.width = w + 'px';
    var bawah = innerHeight - r.bottom;
    if (bawah < 180 && r.top > bawah) { dd.style.top = ''; dd.style.bottom = (innerHeight - r.top + 4) + 'px'; }
    else { dd.style.bottom = ''; dd.style.top = (r.bottom + 4) + 'px'; }
  }
  addEventListener('resize', posisi);
  addEventListener('scroll', posisi, true);

  function namaUnik(q, limit) {
    var tk = kecil(q).split(/\s+/).filter(Boolean), peta = {}, out = [];
    (stok || []).forEach(function (it) {
      var n = it[0], k = n.toLowerCase();
      if (tk.some(function (t) { return k.indexOf(t) === -1; })) return;
      var o = peta[n]; if (!o) { o = peta[n] = { nama: n, kode: it[3] || '', total: 0, siap: 0 }; out.push(o); }
      o.total++; if (ready(it[2])) o.siap++;
    });
    out.sort(function (a, b) { return (b.siap > 0) - (a.siap > 0) || a.nama.localeCompare(b.nama); });
    return out.slice(0, limit);
  }
  function seriCocok(q, nama, limit) {
    var s = kecil(q).trim(), n = kecil(nama).trim(), out = [];
    if (!n && s.length < 2) return out;
    (stok || []).forEach(function (it) {
      if (!it[1]) return;
      if (n && kecil(it[0]) !== n) return;
      if (s && kecil(it[1]).indexOf(s) === -1) return;
      out.push(it);
    });
    out.sort(function (a, b) { return ready(b[2]) - ready(a[2]) || String(a[1]).localeCompare(String(b[1])); });
    return out.slice(0, limit);
  }

  /* ---------- widget ---------- */
  function pasang(f) {
    var ta = f.elements.barang, lab = ta.parentNode;
    lab.style.display = 'none';
    f.style.width = 'min(1040px,96vw)';
    buatDd(); muatStok();

    var box = document.createElement('div');
    box.className = 'f w mbw';
    box.innerHTML =
      '<div class="mbh"><b>Daftar Barang <span class="bad">*</span></b><button type="button" class="btn" data-add><i class="fas fa-plus"></i> Tambah Barang</button></div>' +
      '<div class="mbs"><table class="mbt"><thead><tr><th>No</th><th>Kode Barang</th><th>Nama Barang</th><th>No. Seri</th><th>Qty</th><th>Keterangan</th><th class="lm">Seri lama</th><th>Aksi</th></tr></thead><tbody></tbody></table></div>' +
      '<div class="mbf soft"></div><div class="mbn"></div>';
    lab.parentNode.insertBefore(box, lab);
    var tb = box.querySelector('tbody'), ft = box.querySelector('.mbf'), nt = box.querySelector('.mbn');

    var rows = baris(ta.value); if (!rows.length) rows = [kosong()];
    var trackOn = false;
    function kosong() { return { nama: '', seri: '', qty: 1, kode: '', ket: '', lama: '' }; }

    function sync() {
      ta.value = rows.filter(function (r) { return r.nama.trim(); }).map(function (r) {
        return [r.nama, r.seri, r.qty > 0 ? r.qty : 1, r.kode, r.ket, r.lama].map(bersih).join(' | ');
      }).join('\n');
      var isi = rows.filter(function (r) { return r.nama.trim(); }), qty = isi.reduce(function (a, r) { return a + (r.qty > 0 ? r.qty : 1); }, 0);
      ft.textContent = rows.length + ' baris (' + isi.length + ' terisi)' + (isi.length ? ' · total ' + qty + ' unit' : '');
      catatan();
    }
    function catatan() {
      var h = '';
      rows.forEach(function (r, i) {
        var it = cariSeri(r.seri);
        if (it && !ready(it[2])) h += '<div class="mbwarn"><i class="fas fa-triangle-exclamation"></i> Baris ' + (i + 1) + ': seri <b>' + esc(r.seri) + '</b> berstatus <b>' + esc(it[2] || 'tidak diketahui') + '</b> di stok, bukan Ready.</div>';
      });
      if (trackOn) h += '<div class="mbtrk"><i class="fas fa-rotate-left"></i> Barang pada memo ini <b>diharapkan kembali</b>. Memo akan masuk daftar <b>Perlu kembali</b> di menu Memo.</div>';
      nt.innerHTML = h;
    }
    function render() {
      tb.innerHTML = rows.map(function (r, i) {
        return '<tr data-i="' + i + '"><td class="no">' + (i + 1) + '</td>' +
          '<td><input data-c="kode" value="' + esc(r.kode) + '" placeholder="Kode" autocomplete="off"></td>' +
          '<td><input data-c="nama" value="' + esc(r.nama) + '" placeholder="Nama barang (ketik untuk melihat stok)…" autocomplete="off"></td>' +
          '<td><input data-c="seri" value="' + esc(r.seri) + '" placeholder="No. Seri" autocomplete="off"></td>' +
          '<td><input data-c="qty" type="number" min="1" value="' + esc(r.qty) + '"></td>' +
          '<td><input data-c="ket" value="' + esc(r.ket) + '" placeholder="Opsional" autocomplete="off"></td>' +
          '<td class="lm"><input data-c="lama" value="' + esc(r.lama) + '" placeholder="Seri unit lama" autocomplete="off"></td>' +
          '<td><button type="button" class="btn mbx" data-del title="Hapus baris">Hapus</button></td></tr>';
      }).join('');
      sync();
    }
    function isiBaris(i, o) {
      var r = rows[i], tr = tb.children[i];
      Object.keys(o).forEach(function (k) {
        r[k] = o[k];
        var inp = tr && tr.querySelector('[data-c="' + k + '"]'); if (inp) inp.value = o[k];
      });
      sync();
    }

    /* dropdown untuk input aktif */
    function tampil(el) {
      var tr = el.closest('tr'), i = +tr.dataset.i, c = el.dataset.c, r = rows[i], h = [], isi = '';
      if (c == 'nama') {
        h = namaUnik(el.value, 12).map(function (x) { return { t: 'nama', x: x }; });
        isi = h.map(function (o, n) {
          var x = o.x;
          return '<button type="button" data-n="' + n + '"><b>' + esc(x.nama) + '</b><small>' + (x.siap ? '<span class="ok">' + x.siap + ' Ready</span>' : '<span class="bad">Tidak ada yang Ready</span>') + ' dari ' + x.total + ' unit' + (x.kode ? ' · ' + esc(x.kode) : '') + '</small></button>';
        }).join('');
      } else if (c == 'seri') {
        h = seriCocok(el.value, r.nama, 15).map(function (x) { return { t: 'seri', x: x }; });
        isi = h.map(function (o, n) {
          var x = o.x;
          return '<button type="button" data-n="' + n + '"><b>' + esc(x[1]) + ' <span class="mbst ' + (ready(x[2]) ? 'ok' : 'bad') + '">' + esc(x[2] || '—') + '</span></b><small>' + esc(x[0]) + (x[3] ? ' · ' + esc(x[3]) : '') + '</small></button>';
        }).join('');
      } else { sembunyi(); return; }
      aktif = { el: el, i: i, c: c };
      if (!stok) { dd.innerHTML = '<div class="state" style="padding:10px">Memuat stok…</div>'; }
      else if (!h.length) { dd.hidden = true; dd.innerHTML = ''; dd._h = []; return; }
      else dd.innerHTML = isi;
      dd._h = h; dd._i = -1; dd.hidden = false; posisi();
    }
    function pilih(o) {
      if (!aktif) return;
      var i = aktif.i, r = rows[i], x = o.x, lanjut = null;
      if (o.t == 'nama') {
        var p = { nama: x.nama }; if (!r.kode && x.kode) p.kode = x.kode;
        isiBaris(i, p); lanjut = 'seri';
      } else {
        var q = { seri: x[1] }; if (!r.nama) q.nama = x[0]; if (!r.kode && x[3]) q.kode = x[3];
        isiBaris(i, q);
      }
      var tr = tb.children[i]; sembunyi();
      if (lanjut && tr) { var nx = tr.querySelector('[data-c="' + lanjut + '"]'); if (nx) nx.focus(); }
    }

    box.addEventListener('input', function (e) {
      var el = e.target, c = el.dataset && el.dataset.c; if (!c) return;
      var i = +el.closest('tr').dataset.i, r = rows[i];
      r[c] = c == 'qty' ? (parseInt(el.value, 10) || 0) : el.value;
      sync();
      if (c == 'nama' || c == 'seri') tampil(el);
    });
    box.addEventListener('focusin', function (e) {
      var el = e.target; if (el.dataset && (el.dataset.c == 'nama' || el.dataset.c == 'seri')) { muatStok().then(function () { if (document.activeElement == el) tampil(el); }); tampil(el); }
    });
    box.addEventListener('focusout', function (e) {
      var el = e.target; setTimeout(function () { if (aktif && aktif.el == el && document.activeElement != el) sembunyi(); }, 150);
      if (el.dataset && el.dataset.c == 'qty' && !(+el.value > 0)) { el.value = 1; rows[+el.closest('tr').dataset.i].qty = 1; sync(); }
    });
    box.addEventListener('keydown', function (e) {
      if (dd.hidden || !dd._h || !dd._h.length || !aktif || e.target != aktif.el) return;
      var bs = dd.querySelectorAll('button');
      if (e.key == 'ArrowDown' || e.key == 'ArrowUp') {
        e.preventDefault(); dd._i = Math.max(0, Math.min(bs.length - 1, dd._i + (e.key == 'ArrowDown' ? 1 : -1)));
        [].forEach.call(bs, function (b, n) { b.classList.toggle('on', n == dd._i); }); bs[dd._i].scrollIntoView({ block: 'nearest' });
      } else if (e.key == 'Enter' && dd._i >= 0) { e.preventDefault(); pilih(dd._h[dd._i]); }
      else if (e.key == 'Escape') { e.stopPropagation(); sembunyi(); }
    });
    box.addEventListener('click', function (e) {
      if (e.target.closest('[data-add]')) { rows.push(kosong()); render(); var l = tb.lastElementChild; if (l) l.querySelector('[data-c="nama"]').focus(); return; }
      var d = e.target.closest('[data-del]');
      if (d) { var i = +d.closest('tr').dataset.i; rows.splice(i, 1); if (!rows.length) rows.push(kosong()); sembunyi(); render(); }
    });
    dd.addEventListener('mousedown', function (e) {
      var b = e.target.closest('button'); if (!b || !dd._h) return;
      e.preventDefault(); pilih(dd._h[+b.dataset.n]);
    });

    /* dropdown bersama: tutup bila modal hilang */
    new MutationObserver(function (m, ob) { if (!document.body.contains(box)) { sembunyi(); ob.disconnect(); } }).observe(document.body, { childList: true });

    render();
    return {
      /* tampilkan kolom "Seri lama" (barang pengganti) */
      lama: function (on) { box.classList.toggle('lama', !!on); },
      /* tampilkan pemberitahuan bahwa barang diharapkan kembali */
      lacak: function (on) { trackOn = !!on; catatan(); },
      /* isi seri lama dari token (baris pertama) bila masih kosong */
      isiSeriLama: function (nama, seri) {
        var r = rows[0]; if (!r || rows.length != 1 || r.lama) return;
        isiBaris(0, { lama: seri, nama: r.nama || nama || '' });
      },
      rows: function () { return rows; }
    };
  }

  window.MemoBarang = { pasang: pasang };
})();
