/* Hitung estimasi di detail Komplain */
(function () {
  var API = 'https://script.google.com/macros/s/AKfycbxKnu5rQldB9OjgmS39LfoS9lvitv_xNaEUiD1BhLBCn6eJH3y1IHpsdUWey0RaIbS_yQ/exec';
  var cache = function (k) { try { return JSON.parse(localStorage.getItem(k)).data; } catch (e) { return null; } };
  var lim = 30, tombol = null, parts = cache('sparepart_data_v1'), gud = cache('sparepart_gbmp_v1') || [], segar = false, D = null, F = null, HP = '', ubah = false, hits = [];
  var rp = function (n) { return 'Rp' + Math.round(n || 0).toLocaleString('id-ID'); };
  var nk = function (s) { return String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); };
  var st = document.createElement('style');
  st.textContent = '#est{margin-top:14px;border-top:3px solid var(--line)}#estJudul{display:flex;gap:10px;align-items:center;width:100%;text-align:left}#estJudul i{margin-left:auto}#est .dr{color:#2e9e5b;font-weight:700}#est .cx{color:#d93025;border-color:#d93025;font-weight:700}#est input:not([type=checkbox]),#est select{border:1px solid var(--line);background:var(--panel);border-radius:8px;padding:6px 8px;max-width:100%}#est .rw{display:flex;gap:8px;flex-wrap:wrap;align-items:center;border-bottom:1px solid var(--line);padding:8px 0}#est img{width:44px;height:44px;object-fit:cover;border-radius:8px}#est .nm{flex:1;min-width:160px}#est h4{margin-top:12px}#est .noimg{width:44px;height:44px;display:grid;place-items:center;background:var(--panel)}.hit{width:100%;text-align:left}.hit:hover{background:var(--panel)}#estR{max-height:340px;overflow:auto}.tg{border:1px solid var(--line);border-radius:8px;padding:6px 10px}.tg.on{background:var(--ac);color:#fff}#estZ{position:fixed;z-index:80;width:264px;height:264px;object-fit:contain;background:#fff;border-radius:12px;box-shadow:0 8px 30px #0006;pointer-events:none}#estB{position:fixed;inset:0;z-index:70;background:#0009;display:grid;place-items:center}#estB>div{background:var(--card);padding:18px 22px;border-radius:12px}.estb{border:1px solid var(--ac);color:var(--ac);border-radius:8px;padding:7px 12px;font-weight:600;margin:8px 8px 0 0;display:inline-flex;gap:6px;align-items:center}#est .estb img{width:18px;height:18px;border-radius:0}';
  document.head.appendChild(st);

  var kunci = function (t) { return 'est_draft_' + t; };
  var draft = function (t) { try { return JSON.parse(localStorage.getItem(kunci(t))); } catch (e) { return null; } };
  function label(t) {
    var dr = !!draft(t), batal = D && D.riwayat[0] && D.riwayat[0].status === 'Cancel';
    tombol.innerHTML = '<span><i class="fas fa-coins"></i> Estimasi' + (dr ? '<br><small><i style="font-family:inherit;font-style:italic">Drafted</i></small>' : '') + '</span>';
    var tag = $('estTag'); if (tag) tag.innerHTML = dr ? '<span class="dr">Draft</span>' : batal ? '<span class="cx">Cancel</span>' : '';
  }
  function simpanDraft() {
    try { localStorage.setItem(kunci(F.token), JSON.stringify(F)); } catch (e) {}
    ubah = true; label(F.token);
  }
  function muatPart() {
    if (segar) return; segar = true;
    var ambil = function (a) { return fetch(API + '?action=' + a).then(function (x) { return x.json(); }); };
    ambil('data').then(function (x) { if (Array.isArray(x)) parts = x; cari(); }).catch(function () { segar = false; });
    ambil('gbmp').then(function (x) { if (Array.isArray(x)) gud = x; cari(); }).catch(function () { segar = false; });
  }

  var box = null, tm = 0;
  window.muatEstimasi = function (token, d) {
    var v = {}; d.fields.forEach(function (f) { v[f.k] = f.v; });
    var a = $('det').querySelector('.card.hd .acts'); if (!a) return;
    tombol = document.createElement('button'); tombol.type = 'button'; tombol.className = 'btn';
    a.insertBefore(tombol, a.querySelector('[data-memo]'));
    var sec = document.createElement('div'); sec.id = 'est'; sec.className = 'card';
    sec.innerHTML = '<button type="button" id="estJudul"><b>Estimasi biaya</b> <span id="estTag"></span><i class="fas fa-chevron-down"></i></button><div class="bx" hidden></div>';
    var bukti = Array.prototype.filter.call($('det').querySelectorAll('a.btn'), function (x) { return /^Bukti /.test(x.textContent); })[0];
    var kartu = bukti && bukti.closest('.card');
    if (kartu) kartu.after(sec); else $('det').appendChild(sec);
    box = sec.querySelector('.bx'); F = null;
    var buka_ = function (paksa) {
      box.hidden = paksa ? false : !box.hidden;
      if (!box.hidden && !box.dataset.isi) buka(token, v);
    };
    sec.querySelector('#estJudul').onclick = function () { buka_(); };
    tombol.onclick = function () { buka_(true); sec.scrollIntoView({ behavior: 'smooth' }); };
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
    box.dataset.isi = 1; box.innerHTML = '<p class="soft"><i class="fas fa-spinner fa-spin"></i> Memuat estimasi…</p>';
    api('estimasiData', [token, v.customer]).then(function (r) {
      D = r;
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
      label(token); gambar();
    }).catch(function (e) { delete box.dataset.isi; box.innerHTML = ''; box.hidden = true; toast(e.message); });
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
    if (tk.join('').length < 2) { el.innerHTML = ''; return; }
    if (!parts) { el.innerHTML = '<p class="soft">Memuat data…</p>'; return; }
    var cocok = function (p) { if (!p._k) p._k = nk(p.produk + ' ' + (p.part || p.nama) + ' ' + p.kode); return tk.every(function (t) { return p._k.indexOf(t) > -1; }); };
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
    var a = parts.filter(cocok)
      .map(function (p) { return { part: p.part, kode: p.kode, produk: p.produk, stok: p.stock, harga: angka(p.harga), gambar: p.gambarUrl }; });
    var g = gud.filter(cocok).map(function (p) {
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

  var ribu = function (n) { return (+n || 0).toLocaleString('id-ID'); };
  function gambar() {
    var urut = D.riwayat.slice().reverse(), last = D.riwayat[0];
    var num = function (i, k, w) { return '<label>' + k + ' <input type="' + (k === 'harga' ? 'text" inputmode="numeric' : 'number" min="0') + '" data-i="' + i + '" data-k="' + k + '" value="' + (k === 'harga' ? ribu(F.items[i][k]) : F.items[i][k]) + '" style="width:' + w + 'px"></label>'; };
    var daftar = function (tipe) {
      return F.items.map(function (x, i) {
        if (x.tipe !== tipe) return '';
        var j = tipe === 'jasa';
        return '<div class="rw">' + (x.gambar ? '<img class="zm" src="' + esc(x.gambar) + '" alt="">' : '') +
          '<div class="nm">' + esc(x.nama) + (j ? '' : '<br><small class="' + (+x.stok > 0 ? 'ok' : 'bad') + '">Stok ' + esc(x.stok || 0) + '</small>') + '</div>' +
          (j ? ['Exclude', 'Include'].map(function (t, n) { return '<button type="button" class="tg' + (!!x.inc === !!n ? ' on' : '') + '" data-inc="' + i + '" data-v="' + n + '">' + t + '</button>'; }).join('') : num(i, 'qty', 60)) +
          (x.inc ? '' : num(i, 'harga', 110) + num(i, 'disc', 60)) + (j ? '' : '<button type="button" data-x="' + i + '">✕</button>') + '</div>';
      }).join('');
    };
    var jasaKini = (F.items.filter(function (x) { return x.tipe === 'jasa'; })[0] || {}).nama;
    var tbl = function (id, ico, teks) { return '<button type="button" class="estb" id="' + id + '"><img src="assets/ico/' + ico + '.webp" alt="">' + teks + '</button>'; };
    box.innerHTML = '<label><input type="checkbox" id="estG"' + (F.garansi ? ' checked' : '') + '> Garansi (semua biaya Rp0)</label>' +
      '<h4>Jasa</h4>' + daftar('jasa') +
      '<select id="estJ"><option value="">Ganti jasa dari daftar harga…</option>' + D.jasa.map(function (j, i) { return '<option value="' + i + '"' + (jasaKini === 'Jasa servis ' + j.produk ? ' selected' : '') + '>' + esc((j.jenis || '') + ' ' + j.produk) + ' · ' + rp(j.harga) + '</option>'; }).join('') + '</select>' +
      '<h4>Sparepart</h4>' + daftar('part') +
      '<input id="estP" type="search" autocomplete="off" placeholder="Ketik min. 2 huruf: part, kode, produk" style="width:100%;margin-top:8px"><div id="estR"></div>' +
      '<p id="estT" style="margin:10px 0"></p><label>Estimasi hari kerja <input id="estH" value="' + esc(F.hari || '') + '"></label>' +
      '<div>' + tbl('estS', 'save', 'Simpan') + tbl('estC', 'wa', 'Salin') + tbl('estW', 'wa', 'Kirim') + tbl('estF', 'pdf', 'SPH') +
      (draft(F.token) ? '<button type="button" class="estb" id="estD">Buang draft</button>' : '') +
      (last && last.status !== 'Cancel' ? '<button type="button" class="estb cx" id="estL">Cancel estimasi</button>' : '') + '</div>' +
      urut.map(function (h, i) {
        var c = i ? beda(urut[i - 1].data, h.data) : [];
        return '<div class="rw soft">Rev ' + h.rev + ' · ' + esc(h.waktu) + ' · ' + rp(h.grand) + ' · ' + esc(h.oleh) + (h.status === 'Cancel' ? ' <span class="cx">Cancel</span>' : '') + (c.length ? '<div style="width:100%">• ' + c.map(esc).join('<br>• ') + '</div>' : '') + '</div>';
      }).join('');
    total();

    box.oninput = function (e) {
      var t = e.target;
      if (t.id === 'estP') {
        clearTimeout(tm); lim = 30;
        $('estR').innerHTML = t.value.trim().length < 2 ? '' : '<p class="soft"><i class="fas fa-spinner fa-spin"></i> Mencari…</p>';
        tm = setTimeout(cari, 1000); return;
      }
      if (t.dataset.k) {
        var n = t.dataset.k === 'harga' ? +t.value.replace(/\D/g, '') : Math.max(0, +t.value || 0);
        if (t.dataset.k === 'harga') t.value = n ? ribu(n) : '';
        F.items[t.dataset.i][t.dataset.k] = n; total(); simpanDraft();
      }
      if (t.id === 'estH') { F.hari = t.value; simpanDraft(); }
    };
    box.onchange = function (e) {
      var t = e.target;
      if (t.id === 'estG') { F.garansi = t.checked; total(); simpanDraft(); }
      if (t.id === 'estJ' && t.value) {
        var j = D.jasa[t.value], x = F.items.filter(function (y) { return y.tipe === 'jasa'; })[0];
        x.nama = 'Jasa servis ' + j.produk; x.harga = j.harga; x.inc = false; F.hari = D.setting['HARI_' + j.level]; simpanDraft(); gambar();
      }
    };
    var zoom = function (e) {
      var z = $('estZ'); if (z) z.remove();
      var t = e.target; if (e.type !== 'mouseover' || !t.matches('img.zm')) return;
      z = document.createElement('img'); z.id = 'estZ'; z.src = t.src;
      var r = t.getBoundingClientRect();
      z.style.left = Math.min(r.right + 8, innerWidth - 272) + 'px';
      z.style.top = Math.max(8, Math.min(r.top - 110, innerHeight - 272)) + 'px';
      document.body.appendChild(z);
    };
    box.onmouseover = zoom; box.onmouseout = zoom;
    box.onclick = function (e) {
      var t = e.target.closest('button'); if (!t) return;
      var z = $('estZ'); if (z) z.remove();
      if (t.dataset.inc) { F.items[t.dataset.inc].inc = t.dataset.v === '1'; simpanDraft(); gambar(); }
      if (t.dataset.x) { F.items.splice(t.dataset.x, 1); simpanDraft(); gambar(); }
      if (t.dataset.h) {
        var p = hits[t.dataset.h];
        if (!(+p.stok > 0)) F.hari = 'Menunggu sparepart';
        F.items.push({ tipe: 'part', nama: p.kode + ' ' + p.part, harga: p.harga, qty: 1, disc: D.disc, stok: p.stok, gambar: p.gambar }); simpanDraft(); gambar();
      }
      var buang = function () { try { localStorage.removeItem(kunci(F.token)); } catch (x) {} };
      if (t.id === 'estD') { buang(); delete box.dataset.isi; box.hidden = true; label(F.token); }
      if (t.id === 'estL' && confirm('Cancel estimasi ini?')) {
        sibuk('Membatalkan…');
        api('estimasiBatal', [F.token]).then(function () { sibuk(); D.riwayat[0].status = 'Cancel'; buang(); ubah = false; label(F.token); gambar(); })
          .catch(function (x) { sibuk(); toast(x.message); });
      }
      if (t.id === 'estC' || t.id === 'estW') {
        if (ubah || !D.riwayat.length) return toast('Simpan dulu');
        if (t.id === 'estC') navigator.clipboard.writeText(pesanWA()).then(function () { toast('Pesan disalin'); });
        else window.open('https://wa.me/' + String(HP).replace(/\D/g, '').replace(/^0/, '62') + '?text=' + encodeURIComponent(pesanWA()), '_blank', 'noopener');
      }
      if (t.id === 'estF') {
        if (ubah || !D.riwayat.length) return toast('Simpan dulu');
        if (D.riwayat[0].sph) return window.open(D.riwayat[0].sph, '_blank', 'noopener');
        sibuk('Membuat SPH…');
        api('estimasiSph', [F.token, D.riwayat[0].rev]).then(function (u) { sibuk(); D.riwayat[0].sph = u; gambar(); toast('SPH tersimpan, klik SPH untuk melihat'); })
          .catch(function (x) { sibuk(); toast(x.message); });
      }
      if (t.id === 'estS') {
        sibuk('Menyimpan…');
        api('estimasiSimpan', [F.token, F]).then(function (r) {
          sibuk(); D.riwayat.unshift(JSON.parse(JSON.stringify(r))); ubah = false; buang();
          label(F.token); gambar(); toast('Rev ' + r.rev + ' tersimpan');
        }).catch(function (x) { sibuk(); toast(x.message); });
      }
    };
  }
})();
