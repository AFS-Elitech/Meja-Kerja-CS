/* Hitung estimasi di detail Komplain */
(function () {
  var API = 'https://script.google.com/macros/s/AKfycbxKnu5rQldB9OjgmS39LfoS9lvitv_xNaEUiD1BhLBCn6eJH3y1IHpsdUWey0RaIbS_yQ/exec';
  var cache = function (k) { try { return JSON.parse(localStorage.getItem(k)).data; } catch (e) { return null; } };
  var lim = 30, tombol = null, parts = cache('sparepart_data_v1'), gud = cache('sparepart_gbmp_v1') || [], segar = false, D = null, F = null, HP = '', ubah = false, hits = [];
  var rp = function (n) { return 'Rp' + Math.round(n || 0).toLocaleString('id-ID'); };
  var nk = function (s) { return String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); };
  var st = document.createElement('style');
  st.textContent = '#est{position:fixed;inset:0;z-index:60;background:#0008;overflow:auto;padding:16px}#est .bx{background:var(--card);max-width:720px;margin:auto;border-radius:14px;padding:16px}#est input:not([type=checkbox]),#est select{border:1px solid var(--line);background:var(--panel);border-radius:8px;padding:6px 8px;max-width:100%}#est .rw{display:flex;gap:8px;flex-wrap:wrap;align-items:center;border-bottom:1px solid var(--line);padding:8px 0}#est img{width:44px;height:44px;object-fit:cover;border-radius:8px}#est .nm{flex:1;min-width:160px}.hit{width:100%;text-align:left}.hit:hover{background:var(--panel)}#est .noimg{width:44px;height:44px;display:grid;place-items:center;background:var(--panel);border-radius:8px}#est h4{margin-top:12px}#estR{max-height:340px;overflow:auto}#estB{position:fixed;inset:0;z-index:70;background:#0009;display:grid;place-items:center}#estB>div{background:var(--card);padding:18px 22px;border-radius:12px}.estb{border:1px solid var(--ac);color:var(--ac);border-radius:8px;padding:7px 12px;font-weight:600;margin:8px 8px 0 0}';
  document.head.appendChild(st);

  var kunci = function (t) { return 'est_draft_' + t; };
  var draft = function (t) { try { return JSON.parse(localStorage.getItem(kunci(t))); } catch (e) { return null; } };
  function label(t) { tombol.innerHTML = '<span><i class="fas fa-coins"></i> Estimasi' + (draft(t) ? '<br><small><i style="font-family:inherit;font-style:italic">Drafted</i></small>' : '') + '</span>'; }
  function muatPart() {
    if (segar) return; segar = true;
    var ambil = function (a) { return fetch(API + '?action=' + a).then(function (x) { return x.json(); }); };
    ambil('data').then(function (x) { if (Array.isArray(x)) parts = x; cari(); }).catch(function () { segar = false; });
    ambil('gbmp').then(function (x) { if (Array.isArray(x)) gud = x; cari(); }).catch(function () { segar = false; });
  }

  window.muatEstimasi = function (token, d) {
    var v = {}; d.fields.forEach(function (f) { v[f.k] = f.v; });
    var a = $('det').querySelector('.card.hd .acts'); if (!a) return;
    tombol = document.createElement('button');
    tombol.type = 'button'; tombol.className = 'btn';
    tombol.onclick = function () { buka(token, v); };
    a.insertBefore(tombol, a.querySelector('[data-memo]'));
    label(token); muatPart();
  };

  function sibuk(teks) {
    var x = $('estB'); if (x) x.remove();
    if (!teks) return;
    x = document.createElement('div'); x.id = 'estB';
    x.innerHTML = '<div><i class="fas fa-spinner fa-spin"></i> ' + teks + '</div>';
    document.body.appendChild(x);
  }

  function buka(token, v) {
    muatPart(); sibuk('Memuat estimasi…');
    api('estimasiData', [token, v.customer]).then(function (r) {
      sibuk(); D = r;
      var last = r.riwayat[0], dr = draft(token);
      var j = r.jasa.filter(function (x) { return nk(x.produk).length > 3 && nk(v.produk).indexOf(nk(x.produk)) > -1; })
        .sort(function (x, y) { return nk(y.produk).length - nk(x.produk).length; })[0];
      F = dr || (last ? JSON.parse(JSON.stringify(last.data)) : {
        customer: v.customer, produk: v.produk, hari: j ? r.setting['HARI_' + j.level] : '',
        garansi: /^(dalam )?garansi$/i.test(String(v.status || '').trim()),
        items: j ? [{ tipe: 'jasa', nama: 'Jasa servis ' + j.produk, harga: j.harga, qty: 1, disc: 0 }] : []
      });
      if (!F.items.some(function (x) { return x.tipe === 'jasa'; })) F.items.unshift({ tipe: 'jasa', nama: 'Jasa servis', harga: 0, qty: 1, disc: 0 });
      F.token = token; HP = v.hp || ''; ubah = !!dr || !last;
      gambar();
    }).catch(function (e) { sibuk(); toast(e.message); });
  }

  function tutup() {
    if (!ubah) return $('est').remove();
    var q = document.createElement('div'); q.id = 'estB';
    q.innerHTML = '<div>Perubahan belum disimpan.<br><button class="estb" data-q="d">Simpan draft</button><button class="estb" data-q="b">Buang</button><button class="estb" data-q="k">Kembali</button></div>';
    q.onclick = function (e) {
      var a = e.target.dataset.q; if (!a) return;
      q.remove(); if (a === 'k') return;
      try { if (a === 'd') localStorage.setItem(kunci(F.token), JSON.stringify(F)); else localStorage.removeItem(kunci(F.token)); }
      catch (x) { toast('Draft gagal disimpan'); return; }
      $('est').remove(); label(F.token);
    };
    document.body.appendChild(q);
  }

  // perubahan antar revisi
  function beda(a, b) {
    var out = [], peta = function (d) { var m = {}; d.items.forEach(function (x) { m[x.tipe === 'jasa' ? 'jasa' : x.nama] = x; }); return m; };
    var p = peta(a), n = peta(b), isi = function (x) { return x.nama + ' ' + x.qty + ' pcs'; };
    Object.keys(n).forEach(function (k) {
      var x = p[k], y = n[k];
      if (!x) return out.push('none ⮕ ' + isi(y));
      var cek = function (l, u, w) { if (u !== w) out.push(y.nama + ' ' + l + ' ' + u + ' ⮕ ' + w); };
      if (x.nama !== y.nama) out.push(x.nama + ' ⮕ ' + y.nama);
      cek('qty', x.qty, y.qty); cek('harga', rp(x.harga), rp(y.harga)); cek('disc', x.disc + '%', y.disc + '%');
      cek('jasa', x.inc ? 'include' : 'exclude', y.inc ? 'include' : 'exclude');
    });
    Object.keys(p).forEach(function (k) { if (!n[k]) out.push(isi(p[k]) + ' ⮕ none'); });
    if (!a.garansi !== !b.garansi) out.push('garansi ' + (a.garansi ? 'ya ⮕ tidak' : 'tidak ⮕ ya'));
    if (String(a.hari) !== String(b.hari)) out.push('hari ' + (a.hari || '-') + ' ⮕ ' + (b.hari || '-'));
    return out;
  }

  function total() {
    var ppn = +D.setting.PPN || 0, inkl = String(D.setting.PART_SUDAH_PPN).toUpperCase() === 'YA', sub = 0;
    F.items.forEach(function (x) {
      var n = x.inc ? 0 : x.harga * x.qty * (1 - (F.garansi ? 100 : x.disc) / 100);
      sub += x.tipe === 'part' && inkl ? n / (1 + ppn / 100) : n;
    });
    sub = Math.round(sub);
    var pj = Math.round(sub * ppn / 100);
    $('estT').innerHTML = 'Subtotal (sebelum PPN) ' + rp(sub) + '<br>PPN ' + ppn + '% ' + rp(pj) + '<br><b>Grand total ' + rp(sub + pj) + '</b>';
  }

  function cari() {
    var el = $('estR'), q = $('estP'); if (!el || !q) return;
    var tk = q.value.toLowerCase().split(/\s+/).map(nk).filter(Boolean);
    hits = [];
    if (!tk.length) { el.innerHTML = ''; return; }
    if (!parts) { el.innerHTML = '<p class="soft">Memuat data…</p>'; return; }
    var cocok = function (s) { s = nk(s); return tk.every(function (t) { return s.indexOf(t) > -1; }); };
    var baris = function (o) {
      var i = hits.push(o) - 1;
      return '<button type="button" class="rw hit" data-h="' + i + '">' + (o.gambar ? '<img loading="lazy" src="' + esc(o.gambar) + '" alt="">' : '<span class="noimg"><i class="fas fa-box"></i></span>') +
        '<span class="nm"><b>' + esc(o.part || '-') + '</b><br><small class="soft">' + esc(o.kode || '-') + ' · ' + esc(o.produk || '-') + '</small></span>' +
        '<span class="' + (+o.stok > 0 ? 'ok' : 'bad') + '">Stok ' + esc(o.stok || 0) + '</span><b>' + (o.harga ? rp(o.harga) : 'Harga –') + '</b></button>';
    };
    var angka = function (h) { return typeof h === 'number' ? h : +String(h || '').replace(/[^\d]/g, '') || 0; };
    var sec = function (judul, arr) {
      return '<h4>' + judul + ' <span class="soft">' + arr.length + '</span></h4>' +
        (arr.slice(0, lim).map(baris).join('') || '<p class="soft">Tidak ada.</p>');
    };
    var a = parts.filter(function (p) { return cocok(p.produk + ' ' + p.part + ' ' + p.kode); })
      .map(function (p) { return { part: p.part, kode: p.kode, produk: p.produk, stok: p.stock, harga: angka(p.harga), gambar: p.gambarUrl }; });
    var g = gud.filter(function (p) { return cocok(p.produk + ' ' + p.nama + ' ' + p.kode); }).map(function (p) {
      var m = parts.filter(function (x) { return nk(p.kode) && nk(x.kode) === nk(p.kode); })[0] || {};
      return { part: p.nama, kode: p.kode, produk: p.produk, stok: p.stok, harga: angka(m.harga), gambar: m.gambarUrl };
    });
    var pos = el.scrollTop;
    el.innerHTML = sec('Barang', a) + sec('Dari gudang', g);
    el.scrollTop = pos;
    el.onscroll = function () { if (lim < Math.max(a.length, g.length) && el.scrollTop + el.clientHeight > el.scrollHeight - 80) { lim += 30; cari(); } };
  }

  function pesanWA() {
    var h = D.riwayat[0];
    return '*Estimasi biaya perbaikan*\nToken: ' + F.token + '\nCustomer: ' + F.customer + '\nProduk: ' + F.produk + '\n\n' +
      F.items.map(function (x) { return '- ' + x.nama + ' x' + x.qty; }).join('\n') +
      '\n\n*Total (termasuk PPN): ' + (F.garansi ? 'Rp0 (garansi)' : rp(h.grand)) + '*' +
      (F.hari ? '\nEstimasi pengerjaan: ' + F.hari + (/^\d+$/.test(F.hari) ? ' hari kerja' : '') : '') + (h.sph ? '\nSPH: ' + h.sph : '') + '\nRevisi ' + h.rev + ', ' + h.waktu;
  }

  function gambar() {
    var m = $('est');
    if (!m) { m = document.createElement('div'); m.id = 'est'; document.body.appendChild(m); }
    var num = function (i, k, w, off) { return '<label>' + k + ' <input type="number" min="0" data-i="' + i + '" data-k="' + k + '" value="' + F.items[i][k] + '" style="width:' + w + 'px"' + (off ? ' disabled' : '') + '></label>'; };
    var daftar = function (tipe) {
      return F.items.map(function (x, i) {
        if (x.tipe !== tipe) return '';
        var j = tipe === 'jasa';
        return '<div class="rw">' + (x.gambar ? '<img src="' + esc(x.gambar) + '" alt="">' : '') +
          '<div class="nm">' + esc(x.nama) + (j ? '' : '<br><small class="' + (+x.stok > 0 ? 'ok' : 'bad') + '">Stok ' + esc(x.stok || 0) + '</small>') + '</div>' +
          (j ? '<select data-inc="' + i + '"><option value="">Exclude</option><option value="1"' + (x.inc ? ' selected' : '') + '>Include</option></select>' : num(i, 'qty', 60)) +
          num(i, 'harga', 110, x.inc) + num(i, 'disc', 60, x.inc) + (j ? '' : '<button data-x="' + i + '">✕</button>') + '</div>';
      }).join('');
    };
    var urut = D.riwayat.slice().reverse();
    m.innerHTML = '<div class="bx"><h3>Estimasi · ' + esc(F.token) + '</h3><p class="soft">' + esc(F.customer + ' · ' + F.produk) + '</p>' +
      '<label><input type="checkbox" id="estG"' + (F.garansi ? ' checked' : '') + '> Garansi (gratis)</label>' +
      '<h4>Jasa</h4>' + daftar('jasa') +
      (D.jasa.length ? '<select id="estJ"><option value="">Ambil dari daftar harga jasa…</option>' + D.jasa.map(function (j, i) { return '<option value="' + i + '">' + esc((j.jenis || '') + ' ' + j.produk) + ' · L' + j.level + ' · ' + rp(j.harga) + '</option>'; }).join('') + '</select>' : '<small class="soft">Daftar harga jasa kosong, isi harga manual.</small>') +
      '<h4>Sparepart</h4>' + daftar('part') +
      '<input id="estP" type="search" autocomplete="off" placeholder="Cari part, kode, atau produk…" style="width:100%;margin-top:8px"><div id="estR"></div>' +
      '<p id="estT" style="margin:10px 0"></p><label>Estimasi hari kerja <input id="estH" value="' + esc(F.hari || '') + '"></label>' +
      '<div><button class="estb" id="estS">Simpan revisi</button><button class="estb" id="estF">Buat SPH</button><button class="estb" id="estC">Salin pesan WA</button><button class="estb" id="estW">Kirim WA</button><button class="estb" id="estX">Tutup</button></div>' +
      (D.riwayat[0] && D.riwayat[0].sph ? '<p><a class="tk" target="_blank" rel="noopener" href="' + esc(D.riwayat[0].sph) + '">Lihat SPH terakhir</a></p>' : '') +
      urut.map(function (h, i) {
        var c = i ? beda(urut[i - 1].data, h.data) : [];
        return '<div class="rw soft">Rev ' + h.rev + ' · ' + esc(h.waktu) + ' · ' + rp(h.grand) + ' · ' + esc(h.oleh) + (c.length ? '<div style="width:100%">• ' + c.map(esc).join('<br>• ') + '</div>' : '') + '</div>';
      }).join('') + '</div>';
    total();

    m.oninput = function (e) {
      var t = e.target;
      if (t.id === 'estP') { lim = 30; return cari(); }
      ubah = true;
      if (t.dataset.k) { F.items[t.dataset.i][t.dataset.k] = Math.max(0, +t.value || 0); total(); }
      if (t.id === 'estH') F.hari = t.value;
    };
    m.onchange = function (e) {
      var t = e.target;
      if (t.dataset.inc) { F.items[t.dataset.inc].inc = !!t.value; gambar(); }
      if (t.id === 'estG') { F.garansi = t.checked; total(); }
      if (t.id === 'estJ' && t.value) { var j = D.jasa[t.value]; var x = F.items.filter(function (y) { return y.tipe === 'jasa'; })[0]; x.nama = 'Jasa servis ' + j.produk; x.harga = j.harga; x.inc = false; F.hari = D.setting['HARI_' + j.level]; gambar(); }
    };
    m.onclick = function (e) {
      if (e.target === m) return tutup();
      var t = e.target.closest('button'); if (!t) return;
      if (t.dataset.x) { F.items.splice(t.dataset.x, 1); ubah = true; gambar(); }
      if (t.dataset.h) {
        var p = hits[t.dataset.h];
        if (!(+p.stok > 0)) F.hari = 'Menunggu sparepart';
        F.items.push({ tipe: 'part', nama: p.kode + ' ' + p.part, harga: p.harga, qty: 1, disc: D.disc, stok: p.stok, gambar: p.gambar }); ubah = true; gambar();
      }
      if (t.id === 'estC' || t.id === 'estW') {
        if (ubah || !D.riwayat.length) return toast('Simpan revisi dulu');
        if (t.id === 'estC') navigator.clipboard.writeText(pesanWA()).then(function () { toast('Pesan disalin'); });
        else window.open('https://wa.me/' + String(HP).replace(/\D/g, '').replace(/^0/, '62') + '?text=' + encodeURIComponent(pesanWA()), '_blank', 'noopener');
      }
      if (t.id === 'estX') tutup();
      if (t.id === 'estF') {
        if (ubah || !D.riwayat.length) return toast('Simpan revisi dulu');
        sibuk('Membuat SPH…');
        api('estimasiSph', [F.token, D.riwayat[0].rev]).then(function (u) { sibuk(); D.riwayat[0].sph = u; gambar(); toast('SPH tersimpan di Drive'); })
          .catch(function (x) { sibuk(); toast(x.message); });
      }
      if (t.id === 'estS') {
        sibuk('Menyimpan revisi…');
        api('estimasiSimpan', [F.token, F]).then(function (r) {
          sibuk(); D.riwayat.unshift(JSON.parse(JSON.stringify(r))); ubah = false;
          try { localStorage.removeItem(kunci(F.token)); } catch (x) {}
          label(F.token); gambar(); toast('Rev ' + r.rev + ' tersimpan');
        }).catch(function (x) { sibuk(); toast(x.message); });
      }
    };
  }
})();
