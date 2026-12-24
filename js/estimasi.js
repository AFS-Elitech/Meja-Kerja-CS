/* Hitung estimasi di detail Komplain */
(function () {
  var API = 'https://script.google.com/macros/s/AKfycbxKnu5rQldB9OjgmS39LfoS9lvitv_xNaEUiD1BhLBCn6eJH3y1IHpsdUWey0RaIbS_yQ/exec';
  var parts = null, D = null, F = null;
  var rp = function (n) { return 'Rp' + Math.round(n || 0).toLocaleString('id-ID'); };
  var nk = function (s) { return String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); };
  var st = document.createElement('style');
  st.textContent = '#est{position:fixed;inset:0;z-index:60;background:#0008;overflow:auto;padding:16px}#est .bx{background:var(--card);max-width:720px;margin:auto;border-radius:14px;padding:16px}#est input:not([type=checkbox]),#est select{border:1px solid var(--line);background:var(--panel);border-radius:8px;padding:6px 8px;max-width:100%}#est .rw{display:flex;gap:8px;flex-wrap:wrap;align-items:center;border-bottom:1px solid var(--line);padding:8px 0}#est img{width:44px;height:44px;object-fit:cover;border-radius:8px}#est .nm{flex:1;min-width:160px}.estb{border:1px solid var(--ac);color:var(--ac);border-radius:8px;padding:7px 12px;font-weight:600;margin:8px 8px 0 0}';
  document.head.appendChild(st);

  window.muatEstimasi = function (token, d) {
    var v = {}; d.fields.forEach(function (f) { v[f.k] = f.v; });
    var b = document.createElement('button');
    b.className = 'estb'; b.textContent = 'Hitung estimasi';
    b.onclick = function () { buka(token, v); };
    $('det').insertBefore(b, $('det').children[1]);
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
      F.token = token;
      gambar();
      if (!parts) fetch(API + '?action=data').then(function (x) { return x.json(); }).then(function (x) {
        parts = Array.isArray(x) ? x : (x.data || x.items || []); isiPart();
      }).catch(function () { toast('Data sparepart gagal dimuat'); });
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

  function isiPart() {
    var el = $('estL'); if (!el || !parts) return;
    el.innerHTML = parts.map(function (p, i) { return '<option value="' + i + ' · ' + esc(p.kode + ' ' + p.part + ' (' + p.produk + ')') + '">'; }).join('');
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
      '<input id="estP" list="estL" placeholder="+ Cari sparepart…" style="flex:1"><datalist id="estL"></datalist></div>' +
      '<p id="estT" style="margin:10px 0"></p><label>Estimasi hari kerja <input id="estH" value="' + esc(F.hari || '') + '"></label>' +
      '<div><button class="estb" id="estS">Simpan revisi</button><button class="estb" id="estX">Tutup</button></div>' +
      D.riwayat.map(function (h) { return '<div class="rw soft">Rev ' + h.rev + ' · ' + esc(h.waktu) + ' · ' + rp(h.grand) + ' · ' + esc(h.oleh) + '</div>'; }).join('') + '</div>';
    isiPart(); total();

    m.oninput = function (e) {
      var t = e.target;
      if (t.dataset.k) { F.items[t.dataset.i][t.dataset.k] = Math.max(0, +t.value || 0); total(); }
      if (t.id === 'estH') F.hari = t.value;
    };
    m.onchange = function (e) {
      var t = e.target;
      if (t.id === 'estG') { F.garansi = t.checked; total(); }
      if (t.id === 'estJ' && t.value) { var j = D.jasa[t.value]; F.items.push({ tipe: 'jasa', nama: 'Jasa servis ' + j.produk, harga: j.harga, qty: 1, disc: 0 }); F.hari = D.setting['HARI_' + j.level]; gambar(); }
      if (t.id === 'estP' && parts) {
        var p = parts[parseInt(t.value, 10)]; if (!p) return;
        if (!(+p.stock > 0)) F.hari = 'Menunggu sparepart';
        F.items.push({ tipe: 'part', nama: p.kode + ' ' + p.part, harga: +String(p.harga).replace(/[^\d]/g, '') || 0, qty: 1, disc: D.disc, stok: p.stock, gambar: p.gambarUrl }); gambar();
      }
    };
    m.onclick = function (e) {
      var t = e.target;
      if (t.dataset.x) { F.items.splice(t.dataset.x, 1); gambar(); }
      if (t.id === 'estX') m.remove();
      if (t.id === 'estS') {
        t.disabled = true;
        api('estimasiSimpan', [F.token, F]).then(function (r) {
          toast('Rev ' + r.rev + ' tersimpan'); return api('estimasiData', [F.token, F.customer]);
        }).then(function (r) { D = r; gambar(); }).catch(function (x) { toast(x.message); t.disabled = false; });
      }
    };
  }
})();
