/* Hitung estimasi di detail Komplain */
(function () {
  var API = 'https://script.google.com/macros/s/AKfycbxKnu5rQldB9OjgmS39LfoS9lvitv_xNaEUiD1BhLBCn6eJH3y1IHpsdUWey0RaIbS_yQ/exec';
  var cache = function (k) { try { return JSON.parse(localStorage.getItem(k)).data; } catch (e) { return null; } };
  var lim = 30, tombol = null, parts = cache('sparepart_data_v1'), gud = cache('sparepart_gbmp_v1') || [], segar = false, D = null, F = null, minta = null, HP = '', ubah = false, hits = [];
  var rp = function (n) { return 'Rp' + Math.round(n || 0).toLocaleString('id-ID'); };
  var nk = function (s) { return String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); };
  var st = document.createElement('style');
  st.textContent = '#est{container-type:inline-size;grid-column:1/-1;border-top:3px solid var(--line)}#est[hidden]{display:none}#est .hdr{display:flex;gap:10px;align-items:flex-start}#estJudul{flex:1;display:flex;flex-direction:column;gap:4px;text-align:left}#estJudul{border-radius:8px}#est .kol{display:grid;grid-template-columns:minmax(0,3fr) minmax(0,2fr);gap:20px;margin-top:12px}@container (max-width:620px){#est .kol{grid-template-columns:1fr}}.thumbs{display:flex;gap:10px;flex-wrap:wrap;margin-top:8px}.thumb{border:1px solid var(--line);border-radius:10px;padding:4px;min-width:90px;min-height:90px;display:grid;place-items:center}.thumb img{width:120px;height:120px;object-fit:cover;border-radius:7px}#est .dr{color:var(--ok);font-weight:700}#est .cx{color:var(--bad);font-weight:700}#est .aksi{display:flex;gap:8px;flex-wrap:wrap;margin:8px 0}#est input:not([type=checkbox]),#est select{border:1px solid var(--line);background:var(--panel);border-radius:8px;padding:6px 8px;max-width:100%}#est .rw{display:flex;gap:8px;flex-wrap:wrap;align-items:center;border-bottom:1px solid var(--line);padding:8px 0}#est img{width:44px;height:44px;object-fit:cover;border-radius:8px}#est .nm{flex:1;min-width:160px}#est h4{margin-top:12px}#est .noimg{width:44px;height:44px;display:grid;place-items:center;background:var(--panel)}.hit{width:100%;text-align:left}.hit:hover{background:var(--panel)}#estR{max-height:340px;overflow:auto}.tg{border:1px solid var(--line);border-radius:8px;padding:6px 10px}.tg.on{background:var(--ac);color:#fff}#estZ{position:fixed;z-index:80;width:360px;height:360px;object-fit:contain;background:#fff;border-radius:12px;box-shadow:0 8px 30px #0006;pointer-events:none}#estB{position:fixed;inset:0;z-index:70;background:#0009;display:grid;place-items:center}#estB>div{background:var(--card);padding:18px 22px;border-radius:12px}';
  document.head.appendChild(st);

  var kunci = function (t) { return 'est_draft_' + t; };
  var draft = function (t) { try { return JSON.parse(localStorage.getItem(kunci(t))); } catch (e) { return null; } };
  function label(t) {
    var dr = !!draft(t), batal = D && D.riwayat[0] && D.riwayat[0].status === 'Cancel';
    tombol.classList.toggle('ada', !!(D && D.riwayat.length));
    tombol.innerHTML = '<i class="fas fa-coins"></i> Estimasi' + (dr ? ' <small><em>Drafted</em></small>' : '');
    var tag = $('estTag'); if (tag) tag.innerHTML = dr ? '<span class="dr">Draft</span>' : batal ? '<span class="cx">Cancel</span>' : D && D.riwayat.length ? '<span class="soft">Tersimpan</span>' : '';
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
    var det = $('det'), a = det.querySelector('.card.hd .acts'); if (!a) return;
    D = null; F = null; window.MEMO_SEC = null;
    tombol = document.createElement('button'); tombol.type = 'button'; tombol.className = 'btn';
    a.insertBefore(tombol, a.querySelector('[data-memo]'));
    var sec = document.createElement('div'); sec.id = 'est'; sec.className = 'card'; sec.hidden = true;
    sec.innerHTML = '<div class="hdr"><button type="button" id="estJudul"><span><b>Estimasi biaya</b> <span id="estTag"></span></span><span id="estSum"></span></button>' +
      '<button type="button" id="estDel" class="btn dng"><i class="fas fa-trash"></i> Hapus</button></div><div class="bx" hidden></div>';
    det.appendChild(sec); box = sec.querySelector('.bx');
    var ring = $('mRing');
    if (ring) { det.appendChild(ring); ring.style.gridColumn = '1/-1'; }
    bukti(det, token);
    sec.querySelector('#estJudul').onclick = function (e) { box.hidden = !box.hidden; if (e.detail) this.blur(); };
    sec.querySelector('#estDel').onclick = function () {
      if (!D || !confirm('Hapus estimasi biaya ini beserta semua revisinya?')) return;
      var beres = function () {
        sibuk(); try { localStorage.removeItem(kunci(token)); } catch (e) {}
        sec.hidden = true; tombol.classList.remove('on'); delete box.dataset.isi; D = null; minta = null; label(token);
      };
      if (!D.riwayat.length) return beres();
      sibuk('Menghapus…');
      api('estimasiHapus', [token]).then(beres).catch(function (e) { sibuk(); toast(e.message); });
    };
    tombol.onclick = function () {
      // saklar: klik untuk menampilkan, klik lagi untuk menyembunyikan
      var on = sec.hidden; sec.hidden = !on; this.classList.toggle('on', on); this.setAttribute('aria-pressed', on);
      if (!on) return;
      box.hidden = false;
      if (!box.dataset.isi) buka(token, v);
      sec.scrollIntoView({ behavior: 'smooth' });
    };
    label(token); muatPart();
    // cek di awal apakah estimasi sudah pernah dibuat, untuk warna tombol
    var req = minta = api('estimasiData', [token, v.customer]);
    req.then(function (r) { if (minta === req) { D = r; label(token); } }).catch(function () { if (minta === req) minta = null; });
  };

  function zoom(e) {
    var z = $('estZ'); if (z) z.remove();
    var t = e.target; if (e.type !== 'mouseover' || !t.matches('img.zm')) return;
    z = document.createElement('img'); z.id = 'estZ'; z.src = t.src;
    var r = t.getBoundingClientRect();
    z.style.left = Math.max(8, Math.min(r.right + 8, innerWidth - 368)) + 'px';
    z.style.top = Math.max(8, Math.min(r.top - 110, innerHeight - 368)) + 'px';
    document.body.appendChild(z);
  }
  $('det').addEventListener('mouseover', zoom);
  $('det').addEventListener('mouseout', zoom);

  function bukti(det, token) {
    var l = Array.prototype.filter.call(det.querySelectorAll('a.btn'), function (x) { return /^Bukti /.test(x.textContent); });
    var produk = Array.prototype.filter.call(det.children, function (c) { return c.classList.contains('card') && /^\s*Produk/.test(c.textContent); })[0];
    if (!l.length || !produk) return;
    var k = document.createElement('div'); k.className = 'card'; k.innerHTML = '<b>Bukti</b><div class="thumbs"></div>';
    var server = null;
    l.forEach(function (x, i) {
      var id = (x.href.match(/[-\w]{25,}/) || [])[0], teks = x.textContent, drive = /google\.com|googleusercontent\.com/.test(x.href);
      var sumber = id && drive ? ['https://drive.google.com/thumbnail?id=' + id + '&sz=w600', 'https://lh3.googleusercontent.com/d/' + id + '=w600'] : [x.href];
      var im = new Image(), dariServer = false;
      x.className = 'thumb'; im.className = 'zm'; im.alt = teks;
      im.onerror = function () {
        if (sumber.length) { im.src = sumber.shift(); return; }
        x.textContent = teks;
        if (dariServer || !drive) return;
        dariServer = true;
        server = server || api('buktiThumb', [token]);
        server.then(function (r) { if (r && r[i]) { x.textContent = ''; x.appendChild(im); im.src = r[i]; } }).catch(function () {});
      };
      x.textContent = ''; x.appendChild(im); im.src = sumber.shift();
      k.lastChild.appendChild(x);
    });
    produk.after(k);
  }

  // memo tampil di bawah estimasi, bukan jendela melayang
  window.memoInline = function () {
    var det = $('det'), w = $('memoInl');
    if (!w) { w = document.createElement('div'); w.id = 'memoInl'; det.appendChild(w); }
    w.innerHTML = '';
    window.MEMO_SEC = w;
    memoDari();
    setTimeout(function () { w.scrollIntoView({ behavior: 'smooth' }); }, 600);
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
    (D ? Promise.resolve(D) : minta || api('estimasiData', [token, v.customer])).then(function (r) {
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
    }).catch(function (e) { minta = null; delete box.dataset.isi; box.innerHTML = ''; $('est').hidden = true; tombol.classList.remove('on'); toast(e.message); });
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
    $('estSum').innerHTML = '<b class="' + (F.garansi ? 'dr">Garansi' : 'cx">Non garansi') + '</b> · ' + rp(sub + pj) + ' · ' + esc(F.hari ? F.hari + (/^\d+$/.test(F.hari) ? ' hari kerja' : '') : 'hari belum diisi');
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
      return '<button type="button" class="rw hit" data-h="' + i + '">' + (o.gambar ? '<img class="zm" loading="lazy" src="' + esc(o.gambar) + '" alt="">' : '<span class="noimg"><i class="fas fa-box"></i></span>') +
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
      (F.hari ? '\nEstimasi pengerjaan: ' + F.hari + (/^\d+$/.test(F.hari) ? ' hari kerja' : '') : '') + (D.sph && !F.garansi ? '\nSPH ' + D.sph.nomor + ': ' + D.sph.url : '') + '\nRevisi ' + h.rev + ', ' + h.waktu;
  }

  function buatSph(no) {
    sibuk('Membuat SPH…');
    api('estimasiSph', [F.token, D.riwayat[0].rev, no || 0]).then(function (r) {
      sibuk(); D.sph = r; gambar(); toast(r.nomor + ' siap, klik SPH untuk melihat');
    }).catch(function (x) { sibuk(); toast(x.message); });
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
    var teksJ = function (j) { return (j.jenis || '') + ' ' + j.produk + ' · ' + rp(j.harga); };
    var jasaKini = (F.items.filter(function (x) { return x.tipe === 'jasa'; })[0] || {}).nama;
    var tbl = function (id, ico, teks, c) { return '<button type="button" class="btn' + (c || '') + '" id="' + id + '"><i class="' + ico + '"></i> ' + teks + '</button>'; };
    box.innerHTML = '<div class="kol"><div><label><input type="checkbox" id="estG"' + (F.garansi ? ' checked' : '') + '> Garansi (semua biaya Rp0)</label>' +
      '<h4>Jasa</h4>' + daftar('jasa') +
      '<input id="estJ" list="estJL" autocomplete="off" placeholder="Ketik nama produk untuk ganti jasa" style="width:100%" value="' + esc(D.jasa.filter(function (j) { return jasaKini === 'Jasa servis ' + j.produk; }).map(teksJ)[0] || '') + '" onfocus="this.select()">' +
      '<datalist id="estJL">' + D.jasa.map(function (j) { return '<option value="' + esc(teksJ(j)) + '">'; }).join('') + '</datalist>' +
      '<h4>Sparepart</h4>' + daftar('part') +
      '<input id="estP" type="search" autocomplete="off" placeholder="Ketik min. 2 huruf: part, kode, produk" style="width:100%;margin-top:8px"><div id="estR"></div>' +
      '</div><div><p id="estT" style="margin:10px 0"></p><label>Estimasi hari kerja <input id="estH" value="' + esc(F.hari || '') + '"></label>' +
      '<div class="aksi">' + tbl('estS', 'fas fa-floppy-disk', 'Simpan', ' p') + tbl('estC', 'fas fa-copy', 'Salin') + tbl('estW', 'fab fa-whatsapp', 'Kirim') + tbl('estF', 'fas fa-file-pdf', 'SPH') +
      (draft(F.token) ? '<button type="button" class="btn dng" id="estD">Buang draft</button>' : '') +
      '</div>' + (F.garansi ? '' : '<label>No. urut SPH <input id="estN" type="number" min="1" style="width:90px" placeholder="otomatis" value="' + (D.sph ? D.sph.urut : '') + '"></label> <span class="soft">' + esc(D.sph ? D.sph.nomor : '') + '</span>') +
      urut.map(function (h, i) {
        var c = i ? beda(urut[i - 1].data, h.data) : [];
        return '<div class="rw soft">Rev ' + h.rev + ' · ' + esc(h.waktu) + ' · ' + rp(h.grand) + ' · ' + esc(h.oleh) + (h.status === 'Cancel' ? ' <span class="cx">Cancel</span>' : '') + (c.length ? '<div style="width:100%">• ' + c.map(esc).join('<br>• ') + '</div>' : '') + '</div>';
      }).join('') + '</div></div>';
    total(); label(F.token);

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
      if (t.id === 'estH') { F.hari = t.value; total(); simpanDraft(); }
    };
    box.onchange = function (e) {
      var t = e.target;
      if (t.id === 'estG') { F.garansi = t.checked; total(); simpanDraft(); }
      if (t.id === 'estJ' && t.value) {
        var j = D.jasa.filter(function (y) { return (y.jenis || '') + ' ' + y.produk + ' · ' + rp(y.harga) === t.value; })[0]; if (!j) return; var x = F.items.filter(function (y) { return y.tipe === 'jasa'; })[0];
        x.nama = 'Jasa servis ' + j.produk; x.harga = j.harga; x.inc = false; F.hari = D.setting['HARI_' + j.level]; simpanDraft(); gambar();
      }
    };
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
      if (t.id === 'estC' || t.id === 'estW') {
        if (ubah || !D.riwayat.length) return toast('Simpan dulu');
        if (t.id === 'estC') navigator.clipboard.writeText(pesanWA()).then(function () { toast('Pesan disalin'); });
        else window.open('https://wa.me/' + String(HP).replace(/\D/g, '').replace(/^0/, '62') + '?text=' + encodeURIComponent(pesanWA()), '_blank', 'noopener');
      }
      if (t.id === 'estF') {
        if (F.garansi) return toast('Unit garansi tidak perlu SPH');
        if (ubah || !D.riwayat.length) return toast('Simpan dulu');
        var u = +$('estN').value;
        if (D.sph && (!u || u === D.sph.urut)) return window.open(D.sph.url, '_blank', 'noopener');
        buatSph(u);
      }
      if (t.id === 'estS') {
        var no = $('estN') ? +$('estN').value : 0;
        sibuk('Menyimpan…');
        api('estimasiSimpan', [F.token, F]).then(function (r) {
          sibuk(); D.riwayat.unshift(JSON.parse(JSON.stringify(r))); ubah = false; buang();
          label(F.token); gambar(); toast('Rev ' + r.rev + ' tersimpan'); if (!F.garansi) buatSph(no);
        }).catch(function (x) { sibuk(); toast(x.message); });
      }
    };
  }
})();
