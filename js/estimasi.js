/* Hitung estimasi di detail Komplain */
(function () {
  var API = 'https://script.google.com/macros/s/AKfycbxKnu5rQldB9OjgmS39LfoS9lvitv_xNaEUiD1BhLBCn6eJH3y1IHpsdUWey0RaIbS_yQ/exec';
  var parts = null, gud = [], D = null, F = null, HP = '', ubah = false, hits = [];
  var rp = function (n) { return 'Rp' + Math.round(n || 0).toLocaleString('id-ID'); };
  var nk = function (s) { return String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); };
  var st = document.createElement('style');
  st.textContent = '#est{position:fixed;inset:0;z-index:60;background:#0008;overflow:auto;padding:16px}#est .bx{background:var(--card);max-width:720px;margin:auto;border-radius:14px;padding:16px}#est input:not([type=checkbox]),#est select{border:1px solid var(--line);background:var(--panel);border-radius:8px;padding:6px 8px;max-width:100%}#est .rw{display:flex;gap:8px;flex-wrap:wrap;align-items:center;border-bottom:1px solid var(--line);padding:8px 0}#est img{width:44px;height:44px;object-fit:cover;border-radius:8px}#est .nm{flex:1;min-width:160px}.hit{width:100%;text-align:left}.hit:hover{background:var(--panel)}#est .noimg{width:44px;height:44px;display:grid;place-items:center;background:var(--panel);border-radius:8px}#est h4{margin-top:12px}.estb{border:1px solid var(--ac);color:var(--ac);border-radius:8px;padding:7px 12px;font-weight:600;margin:8px 8px 0 0}';
  document.head.appendChild(st);

  window.muatEstimasi = function (token, d) {
    var v = {}; d.fields.forEach(function (f) { v[f.k] = f.v; });
    var a = $('det').querySelector('.card.hd .acts'); if (!a) return;
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'btn'; b.innerHTML = '<i class="fas fa-coins"></i> Estimasi';
    b.onclick = function () { buka(token, v); };
    a.insertBefore(b, a.querySelector('[data-memo]'));
  };

  function buka(token, v) {
    toast('Memuat estimasi…');
    api('estimasiData', [token, v.customer]).then(function (r) {
      D = r;
      var last = r.riwayat[0];
      var j = r.jasa.filter(function (x) { return nk(x.produk) === nk(v.produk); })[0];
      F = last ? JSON.parse(JSON.stringify(last.data)) : {
        customer: v.customer, produk: v.produk, hari: j ? r.setting['HARI_' + j.level] : '',
        garansi: /^(dalam )?garansi$/i.test(String(v.status || '').trim()),
        items: j ? [{ tipe: 'jasa', nama: 'Jasa servis ' + j.produk, harga: j.harga, qty: 1, disc: 0 }] : []
      };
      F.token = token; HP = v.hp || ''; ubah = !last;
      gambar();
      if (!parts) {
        var ambil = function (a) { return fetch(API + '?action=' + a).then(function (x) { return x.json(); }); };
        ambil('data').then(function (x) { parts = Array.isArray(x) ? x : []; cari(); }).catch(function () { toast('Data sparepart gagal dimuat'); });
        ambil('gbmp').then(function (x) { gud = Array.isArray(x) ? x : []; cari(); }).catch(function () { toast('Data gudang gagal dimuat'); });
      }
    }).catch(function (e) { toast(e.message); });
  }

  function total() {
    var ppn = +D.setting.PPN || 0, inkl = String(D.setting.PART_SUDAH_PPN).toUpperCase() === 'YA', sub = 0;
    F.items.forEach(function (x) {
      var n = x.harga * x.qty * (1 - (F.garansi ? 100 : x.disc) / 100);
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
      return '<h4>' + judul + ' <span class="soft">' + arr.length + (arr.length > 20 ? ' · tampil 20' : '') + '</span></h4>' +
        (arr.slice(0, 20).map(baris).join('') || '<p class="soft">Tidak ada.</p>');
    };
    var a = parts.filter(function (p) { return cocok(p.produk + ' ' + p.part + ' ' + p.kode); })
      .map(function (p) { return { part: p.part, kode: p.kode, produk: p.produk, stok: p.stock, harga: angka(p.harga), gambar: p.gambarUrl }; });
    var g = gud.filter(function (p) { return cocok(p.produk + ' ' + p.nama + ' ' + p.kode); }).map(function (p) {
      var m = parts.filter(function (x) { return nk(p.kode) && nk(x.kode) === nk(p.kode); })[0] || {};
      return { part: p.nama, kode: p.kode, produk: p.produk, stok: p.stok, harga: angka(m.harga), gambar: m.gambarUrl };
    });
    el.innerHTML = sec('Barang', a) + sec('Dari gudang', g);
  }

  function pesanWA() {
    var h = D.riwayat[0];
    return '*Estimasi biaya perbaikan*\nToken: ' + F.token + '\nCustomer: ' + F.customer + '\nProduk: ' + F.produk + '\n\n' +
      F.items.map(function (x) { return '- ' + x.nama + ' x' + x.qty; }).join('\n') +
      '\n\n*Total (termasuk PPN): ' + (F.garansi ? 'Rp0 (garansi)' : rp(h.grand)) + '*' +
      (F.hari ? '\nEstimasi pengerjaan: ' + F.hari + (/^\d+$/.test(F.hari) ? ' hari kerja' : '') : '') + '\nRevisi ' + h.rev + ', ' + h.waktu;
  }

  function gambar() {
    var m = $('est');
    if (!m) { m = document.createElement('div'); m.id = 'est'; document.body.appendChild(m); }
    var num = function (i, k, w) { return '<label>' + k + ' <input type="number" min="0" data-i="' + i + '" data-k="' + k + '" value="' + F.items[i][k] + '" style="width:' + w + 'px"></label>'; };
    m.innerHTML = '<div class="bx"><h3>Estimasi · ' + esc(F.token) + '</h3><p class="soft">' + esc(F.customer + ' · ' + F.produk) + '</p>' +
      '<label><input type="checkbox" id="estG"' + (F.garansi ? ' checked' : '') + '> Garansi (gratis)</label>' +
      F.items.map(function (x, i) {
        return '<div class="rw">' + (x.gambar ? '<img src="' + esc(x.gambar) + '" alt="">' : '') +
          '<div class="nm">' + esc(x.nama) + (x.tipe === 'part' ? '<br><small class="' + (+x.stok > 0 ? 'ok' : 'bad') + '">Stok ' + esc(x.stok || 0) + '</small>' : '') + '</div>' +
          num(i, 'qty', 60) + num(i, 'harga', 110) + num(i, 'disc', 60) + '<button data-x="' + i + '">✕</button></div>';
      }).join('') +
      '<div class="rw"><select id="estJ"><option value="">+ Jasa…</option>' + D.jasa.map(function (j, i) { return '<option value="' + i + '">' + esc(j.produk) + ' · L' + j.level + ' · ' + rp(j.harga) + '</option>'; }).join('') + '</select>' +
      '<input id="estP" type="search" autocomplete="off" placeholder="Cari part, kode, atau produk…" style="flex:1"></div><div id="estR"></div>' +
      '<p id="estT" style="margin:10px 0"></p><label>Estimasi hari kerja <input id="estH" value="' + esc(F.hari || '') + '"></label>' +
      '<div><button class="estb" id="estS">Simpan revisi</button><button class="estb" id="estC">Salin pesan WA</button><button class="estb" id="estW">Kirim WA</button><button class="estb" id="estX">Tutup</button></div>' +
      D.riwayat.map(function (h) { return '<div class="rw soft">Rev ' + h.rev + ' · ' + esc(h.waktu) + ' · ' + rp(h.grand) + ' · ' + esc(h.oleh) + '</div>'; }).join('') + '</div>';
    total();

    m.oninput = function (e) {
      var t = e.target;
      if (t.id === 'estP') return cari();
      ubah = true;
      if (t.dataset.k) { F.items[t.dataset.i][t.dataset.k] = Math.max(0, +t.value || 0); total(); }
      if (t.id === 'estH') F.hari = t.value;
    };
    m.onchange = function (e) {
      var t = e.target;
      if (t.id === 'estG') { F.garansi = t.checked; total(); }
      if (t.id === 'estJ' && t.value) { var j = D.jasa[t.value]; F.items.push({ tipe: 'jasa', nama: 'Jasa servis ' + j.produk, harga: j.harga, qty: 1, disc: 0 }); F.hari = D.setting['HARI_' + j.level]; gambar(); }
    };
    m.onclick = function (e) {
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
      if (t.id === 'estX') m.remove();
      if (t.id === 'estS') {
        t.disabled = true;
        api('estimasiSimpan', [F.token, F]).then(function (r) {
          toast('Rev ' + r.rev + ' tersimpan'); return api('estimasiData', [F.token, F.customer]);
        }).then(function (r) { D = r; ubah = false; gambar(); }).catch(function (x) { toast(x.message); t.disabled = false; });
      }
    };
  }
})();
