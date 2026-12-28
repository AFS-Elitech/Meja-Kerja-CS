/* Pengembalian barang di dalam menu Memo:
   1) tombol filter "Perlu kembali" di daftar memo
   2) kartu Pengembalian (catat kembali, tenggat, riwayat) di detail memo
   3) seksi "Barang belum kembali" di dashboard Memo
   Memakai global dari index.html: $, esc, api, K, S, setTab, bukaDetail, toast, muat, App, dash. */
(function () {
  if (typeof K === 'undefined' || !K.memo) return;
  var LBL = { BELUM: 'Belum kembali', SEBAGIAN: 'Sebagian', KEMBALI: 'Kembali', TIDAK: 'Tidak kembali', BATAL: 'Batal kirim' };
  var KOND = ['Baik', 'Rusak', 'Tidak lengkap'];
  var FL_KB = ['Belum kembali', 'Sebagian', 'Kembali', 'Tidak kembali', 'Batal kirim', 'Semua'];
  var KB = { mode: false }, D = null, BUKA = {};

  function pill(s) { return '<span class="kbp ' + esc(s) + '">' + esc(LBL[s] || s) + '</span>'; }
  function hariIni() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function sisaHari(h) {
    if (h == null) return '';
    return h < 0 ? '<span class="kbtelat">terlambat ' + (-h) + ' hari</span>' : (h == 0 ? '<b>hari ini</b>' : h + ' hari lagi');
  }

  /* ---------- 1. daftar memo: mode "Perlu kembali" ---------- */
  var list0 = K.memo.list, row0 = K.memo.row;
  K.memo.list = function (q, f) { return KB.mode ? api('kembaliDaftar', [q, f]) : list0(q, f); };
  K.memo.row = function (x) {
    if (x.label === undefined) return row0(x);
    return { id: x.nomor, a: x.nomor, b: x.untuk,
      m: x.tgl + ' · ' + x.tujuan + ' · ' + x.label + (x.status == 'BELUM' || x.status == 'SEBAGIAN' ? ' · tenggat ' + x.tenggat + (x.telat ? ' ⚠ terlambat ' + (-x.hari) + ' hari' : (x.hari != null ? ' (' + x.hari + ' hari lagi)' : '')) : ''),
      k: x.barang };
  };

  var bar = document.createElement('div');
  bar.className = 'kbm'; bar.hidden = true;
  bar.innerHTML = '<button type="button" data-m="" class="on">Semua memo</button><button type="button" data-m="1"><i class="fas fa-rotate-left"></i> Perlu kembali</button>';
  var lt = document.querySelector('#mn .pane .lt');
  if (lt) lt.after(bar);

  function setMode(on) {
    KB.mode = !!on;
    [].forEach.call(bar.querySelectorAll('button'), function (b) { b.classList.toggle('on', (b.dataset.m == '1') == KB.mode); });
    var lf = $('lf');
    lf.innerHTML = '<option value="">' + (KB.mode ? 'Belum selesai' : 'Semua') + '</option>' + (KB.mode ? FL_KB : K.memo.fl).map(function (o) { return '<option>' + o + '</option>'; }).join('');
    $('lq').placeholder = KB.mode ? 'Cari nomor memo, penerima, nama barang, atau no. seri' : 'Filter…';
    S.lp = muat();
  }
  bar.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) setMode(b.dataset.m == '1'); });

  var t0 = setTab;
  setTab = function (k, v) {
    KB.mode = false;
    var p = t0(k, v);
    bar.hidden = k != 'memo';
    [].forEach.call(bar.querySelectorAll('button'), function (b) { b.classList.toggle('on', b.dataset.m != '1'); });
    return p;
  };

  /* ---------- 2. kartu Pengembalian di detail memo ---------- */
  function kartuHtml(d) {
    var t = d.tenggat, h = '<div class="card bw" id="kbMemo"><h3><i class="fas fa-rotate-left"></i> Pengembalian barang ' + (d.status == 'KEMBALI' && d.items.some(function (i) { return i.tidak; }) ? '<span class="kbp TIDAK">Selesai, ada yang tidak kembali</span>' : (d.ada || d.diharap ? pill(d.status) : '')) + '</h3>';
    if (!d.items.length) return h + '<div class="soft">Memo ini tidak punya barang.</div></div>';
    if (!d.diharap && !d.ada && !BUKA[d.nomor]) {
      return h + '<div class="soft">Memo ini tidak termasuk barang yang diharapkan kembali (bukan Pinjam, NBC, atau pengganti sementara).</div>' +
        '<div class="acts"><button type="button" class="btn" data-kb-buka><i class="fas fa-clipboard-check"></i> Lacak pengembalian</button></div></div>';
    }
    var terbuka = d.status == 'BELUM' || d.status == 'SEBAGIAN';
    h += '<div class="kbtg"><span class="soft">Tenggat kembali</span> <b>' + esc(t.teks || '-') + '</b> ' + (terbuka ? '· ' + sisaHari(t.hari) : '') + (t.auto ? ' <small class="soft">(otomatis ' + t.batas + ' hari setelah pengiriman)</small>' : '') +
      '<span class="kbte"><input type="date" id="kbTeng" value="' + esc(t.iso) + '"><button type="button" class="btn" data-kb-teng>Ubah tenggat</button>' + (t.auto ? '' : '<button type="button" class="btn" data-kb-teng0>Otomatis</button>') + '</span></div>';
    if (d.perluRincian) h += '<div class="kbn"><span class="bad"><i class="fas fa-triangle-exclamation"></i></span> Data lama hanya berisi catatan. Isi rincian per barang agar status akurat.</div>';
    if (d.status == 'BATAL') h += '<div class="kbn"><span class="bad"><i class="fas fa-ban"></i></span> Memo ini ditandai batal kirim. Hapus catatan batal di riwayat bila salah.</div>';

    var terisi = false;
    d.items.forEach(function (i, n) {
      var bisa = i.sisa > 0 && !i.tidak;
      if (bisa) terisi = true;
      h += '<div class="kbi" data-n="' + n + '"><div class="kbi-h"><div><b>' + esc(i.nama) + '</b>' + (i.seri ? ' <small class="soft">' + esc(i.seri) + '</small>' : '') +
        '<small class="soft">Keluar ' + esc(i.keluar) + ' · sudah kembali ' + esc(i.kembali) + (bisa ? ' · <b>sisa ' + esc(i.sisa) + '</b>' : '') + '</small></div>';
      if (bisa) {
        h += '<div class="kbs" role="group" aria-label="Hasil untuk ' + esc(i.nama) + '"><button type="button" data-h="" class="on" aria-pressed="true">Belum ada kabar</button>' +
          '<button type="button" data-h="K" aria-pressed="false">Kembali</button><button type="button" data-h="T" aria-pressed="false">Tidak kembali</button></div></div>' +
          '<div class="kbi-d" hidden><div class="kbi-k"><label class="f">Jumlah kembali<input type="number" class="kq" min="1" max="' + i.sisa + '" value="' + i.sisa + '"></label>' +
          '<label class="f">Kondisi<select class="kk">' + KOND.map(function (x) { return '<option>' + x + '</option>'; }).join('') + '</select></label></div>' +
          '<label class="chk kbi-s" hidden><input type="checkbox" class="kt"> <span></span></label>' +
          '<label class="f">Catatan barang ini<input class="kc" maxlength="300"></label></div></div>';
      } else {
        h += pill(i.tidak ? (i.kembali ? 'SEBAGIAN' : 'TIDAK') : 'KEMBALI') + '</div>' +
          (i.tidak ? '<small class="soft">Sisa ' + esc(i.sisa) + ' ditandai tidak kembali. Bila salah, hapus catatannya di riwayat.</small>' : '') + '</div>';
      }
    });
    if (terisi) h += '<div class="kbf"><label class="f"><span id="kbTglL">Tanggal</span><input type="date" id="kbTgl" value="' + hariIni() + '" max="' + hariIni() + '"></label>' +
      '<div class="kbsum soft" id="kbSum" aria-live="polite"></div></div>';
    h += '<div class="acts">' + (terisi ? '<button type="button" class="btn" data-kb-semua><i class="fas fa-check-double"></i> Semua kembali</button>' : '') +
      (d.status == 'BATAL' ? '' : '<button type="button" class="btn" data-kb-batal><i class="fas fa-ban"></i> Tandai batal kirim</button>') +
      (terisi ? '<button type="button" class="btn p" data-kb-save disabled style="margin-left:auto">Pilih hasil per barang</button>' : '') + '</div>';

    h += '<h3 style="margin-top:16px"><i class="fas fa-clock-rotate-left"></i> Riwayat pengembalian</h3>';
    if (!d.riwayat.length) h += '<div class="soft">Belum ada catatan.</div>';
    d.riwayat.forEach(function (e) {
      var isi = e.jenis == 'KEMBALI' ? 'Kembali ' + e.qty + ' · ' + esc(e.nama) + (e.kondisi && e.kondisi != 'Baik' ? ' (' + esc(e.kondisi) + ')' : '')
        : e.jenis == 'TIDAK_KEMBALI' ? 'Tidak kembali · ' + esc(e.nama) : e.jenis == 'BATAL' ? 'Batal kirim' : 'Catatan lama';
      h += '<div class="kbh"><span>' + esc(e.tanggal) + ' · ' + isi + (e.catatan ? ' · ' + esc(e.catatan) : '') + ' <small class="soft">' + esc(e.oleh) + '</small></span>' +
        '<button type="button" class="btn" data-kb-del="' + esc(e.id) + '">Hapus</button></div>';
    });
    return h + '</div>';
  }

  function atur(box, h) {
    [].forEach.call(box.querySelectorAll('.kbs button'), function (b) { var on = b.dataset.h == h; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    box.dataset.h = h;
  }
  function kumpul() {
    var items = [], nK = 0, uK = 0, nT = 0, uT = 0, salah = '';
    [].forEach.call(document.querySelectorAll('#kbMemo .kbi[data-n]'), function (box) {
      var it = D.items[+box.dataset.n], h = box.dataset.h || '', det = box.querySelector('.kbi-d');
      if (!det) return;
      det.hidden = !h;
      det.querySelector('.kbi-k').hidden = h != 'K';
      var q = Math.floor(+det.querySelector('.kq').value || 0), sisa = it.sisa - q, s = det.querySelector('.kbi-s'), c = det.querySelector('.kc').value.trim();
      s.hidden = !(h == 'K' && q > 0 && sisa > 0);
      s.querySelector('span').textContent = 'Sisa ' + sisa + ' unit tidak akan kembali (kosongkan bila masih ditunggu)';
      det.querySelector('.kc').placeholder = h == 'T' ? 'Alasan tidak kembali, mis. terpakai di lokasi' : 'Contoh: kembali tanpa acrylic';
      if (h == 'K') {
        if (q < 1 || q > it.sisa) { salah = it.nama + ': jumlah harus 1 sampai ' + it.sisa; return; }
        items.push({ key: it.key, jenis: 'KEMBALI', qty: q, kondisi: det.querySelector('.kk').value, catatan: c }); nK++; uK += q;
        if (!s.hidden && s.querySelector('input').checked) { items.push({ key: it.key, jenis: 'TIDAK_KEMBALI', catatan: c }); nT++; uT += sisa; }
      } else if (h == 'T') { items.push({ key: it.key, jenis: 'TIDAK_KEMBALI', catatan: c }); nT++; uT += it.sisa; }
    });
    return { items: items, nK: nK, uK: uK, nT: nT, uT: uT, salah: salah };
  }
  function hitung() {
    var b = document.querySelector('#kbMemo [data-kb-save]'); if (!b) return;
    var r = kumpul(), teks = [];
    if (r.nK) teks.push(r.uK + ' unit kembali');
    if (r.nT) teks.push(r.uT + ' unit tidak kembali');
    $('kbSum').innerHTML = r.salah ? '<span class="bad">' + esc(r.salah) + '</span>' : esc(teks.join(', '));
    $('kbTglL').textContent = r.nT && !r.nK ? 'Tanggal keputusan' : (r.nK && !r.nT ? 'Tanggal kembali' : 'Tanggal');
    b.disabled = !r.items.length || !!r.salah;
    b.textContent = !r.items.length ? 'Pilih hasil per barang' : (r.nK && r.nT ? 'Simpan kembali & tidak kembali' : (r.nT ? 'Simpan sebagai tidak kembali' : 'Simpan pengembalian'));
  }
  $('det').addEventListener('input', function (e) { if (D && e.target.closest('#kbMemo .kbi, #kbTgl')) hitung(); });

  function kartuMemo(id) {
    if (S.k != 'memo' || S.id != id) return;
    api('kembaliDetail', [id]).then(function (d) {
      if (S.k != 'memo' || S.id != id || !d) return;
      D = d;
      var old = document.getElementById('kbMemo'); if (old) old.remove();
      $('det').insertAdjacentHTML('beforeend', kartuHtml(d));
    }).catch(function () {});
  }
  var bd0 = bukaDetail;
  bukaDetail = function (k, id) {
    var p = bd0.apply(this, arguments);
    if (k == 'memo') { D = null; return p.then(function (x) { kartuMemo(id); return x; }); }
    return p;
  };

  function selesai(pesan) { toast(pesan); S.lp = muat(); kartuMemo(S.id); }

  $('det').addEventListener('click', function (e) {
    var b = e.target.closest('#kbMemo button'); if (!b || S.k != 'memo' || !D) return;
    if (b.dataset.kbBuka != null) { BUKA[D.nomor] = 1; document.getElementById('kbMemo').outerHTML = kartuHtml(D); return; }
    if (b.dataset.h != null) { atur(b.closest('.kbi'), b.dataset.h); hitung(); return; }
    if (b.dataset.kbSemua != null) {
      [].forEach.call(document.querySelectorAll('#kbMemo .kbi[data-n]'), function (box) {
        var q = box.querySelector('.kq'); if (!q) return; atur(box, 'K'); q.value = D.items[+box.dataset.n].sisa;
      });
      hitung(); return;
    }
    if (b.dataset.kbTeng != null || b.dataset.kbTeng0 != null) {
      var tgl = b.dataset.kbTeng0 != null ? '' : $('kbTeng').value;
      b.disabled = true;
      api('kembaliTenggat', [D.nomor, tgl]).then(function () { selesai('Tenggat disimpan'); }).catch(function (er) { b.disabled = false; toast(er.message); });
      return;
    }
    if (b.dataset.kbSave != null) {
      var r = kumpul(); if (!r.items.length || r.salah) return;
      b.disabled = true;
      api('kembaliSimpan', [{ nomor: D.nomor, tanggal: $('kbTgl').value, items: r.items }])
        .then(function () { selesai('Tersimpan'); }).catch(function (er) { b.disabled = false; toast(er.message); });
      return;
    }
    if (b.dataset.kbBatal != null) {
      var no = D.nomor;
      konfirmasi({ judul: 'Tandai batal kirim?', pesan: 'Memo ' + no + ' akan ditandai batal kirim.', isian: 'Alasan (opsional)', ok: 'Tandai batal kirim', batal: 'Kembali' }).then(function (alasan) {
        if (alasan === null) return;
        b.disabled = true;
        api('kembaliBatal', [no, alasan]).then(function () { selesai('Ditandai batal kirim'); }).catch(function (er) { b.disabled = false; toast(er.message); });
      });
      return;
    }
    if (b.dataset.kbDel) {
      var nm = D.nomor, id = b.dataset.kbDel;
      konfirmasi({ judul: 'Hapus catatan ini?', pesan: 'Catatan pada memo ' + nm + ' akan dihapus.', ok: 'Hapus catatan', bahaya: 1 }).then(function (ya) {
        if (ya === null) return;
        api('kembaliHapus', [nm, id]).then(function () { selesai('Catatan dihapus'); }).catch(function (er) { toast(er.message); });
      });
    }
  });

  /* ---------- 3. dashboard Memo ---------- */
  var JML = 12;
  function seksiHtml(r, semua) {
    var k = r.kpi, h = '<div class="kbk">' +
      '<div class="card"><small>Memo belum kembali</small><b>' + esc(k.memo) + '</b><span class="soft">' + esc(k.sebagian) + ' sebagian</span></div>' +
      '<div class="card"><small>Unit belum kembali</small><b>' + esc(k.unit) + '</b><span class="soft">dari ' + esc(r.totalBarang) + ' baris barang</span></div>' +
      '<div class="card' + (k.telat ? ' kbbad' : '') + '"><small>Lewat tenggat</small><b>' + esc(k.telat) + '</b><span class="soft">memo terlambat</span></div>' +
      '<div class="card"><small>Jatuh tempo 7 hari</small><b>' + esc(k.segera) + '</b><span class="soft">memo segera</span></div></div>';
    var tampil = semua ? r.barang : r.barang.slice(0, JML);
    h += '<div class="card"><h3><i class="fas fa-box-open"></i> Barang belum kembali</h3>';
    if (!r.barang.length) h += '<div class="soft">Tidak ada barang yang menunggu pengembalian.</div>';
    else {
      h += '<div style="overflow-x:auto"><table class="kbt"><tr><th>Barang</th><th>Sisa</th><th>Kepada</th><th>Memo</th><th>Tenggat</th><th>Status</th></tr>' +
        tampil.map(function (x) {
          return '<tr><td><b>' + esc(x.nama) + '</b>' + (x.seri ? '<small>' + esc(x.seri) + '</small>' : '') + '</td><td><b>' + esc(x.sisa) + '</b>' + (x.keluar != x.sisa ? '<small>dari ' + esc(x.keluar) + '</small>' : '') + '</td>' +
            '<td>' + esc(x.untuk) + '<small>' + esc(x.tujuan) + '</small></td><td><a href="#" class="tk" data-kb-open="' + esc(x.memo) + '">' + esc(x.memo) + '</a></td>' +
            '<td>' + esc(x.tenggat) + '<small>' + sisaHari(x.hari) + '</small></td><td>' + pill(x.status) + '</td></tr>';
        }).join('') + '</table></div>';
      if (r.barang.length > tampil.length) h += '<div class="acts"><button type="button" class="btn" data-kb-more>Tampilkan semua (' + esc(r.barang.length) + ')</button><button type="button" class="btn p" data-kb-list>Buka daftar memo perlu kembali</button></div>';
      else h += '<div class="acts"><button type="button" class="btn p" data-kb-list>Buka daftar memo perlu kembali</button></div>';
    }
    h += '</div>';
    if (r.rekap && r.rekap.length) {
      var mx = Math.max.apply(null, r.rekap.map(function (x) { return x.unit; }).concat([1]));
      h += '<div class="card"><h3><i class="fas fa-chart-simple"></i> Paling banyak belum kembali</h3>' + r.rekap.map(function (x) {
        return '<div class="kbr2"><span>' + esc(x.nama) + '</span><div class="tr"><div class="fl" style="width:' + Math.max(3, Math.round(x.unit / mx * 100)) + '%;background:#0d9488"></div></div><b>' + esc(x.unit) + ' unit</b><small class="soft">' + esc(x.memo) + ' memo</small></div>';
      }).join('') + '</div>';
    }
    return h;
  }

  var DR = null;
  function seksiDash() {
    var el = document.getElementById('kbDash');
    if (!el) { el = document.createElement('section'); el.id = 'kbDash'; $('dash').appendChild(el); }
    el.innerHTML = '<h3 class="kbjd"><i class="fas fa-rotate-left"></i> Pengembalian barang</h3><div class="sk"></div>';
    api('kembaliDashboard').then(function (r) {
      if (S.k != 'memo' || S.ov || !document.getElementById('kbDash')) return;
      DR = r; el.innerHTML = '<h3 class="kbjd"><i class="fas fa-rotate-left"></i> Pengembalian barang</h3>' + seksiHtml(r, false);
    }).catch(function (e) { el.innerHTML = '<div class="card"><div class="state">' + esc(e.message) + '</div></div>'; });
  }
  var dash0 = dash;
  dash = function () {
    var p = dash0.apply(this, arguments);
    return p.then(function (x) { if (S.k == 'memo' && !S.ov) seksiDash(); return x; });
  };

  $('dash').addEventListener('click', function (e) {
    var o = e.target.closest('[data-kb-open]');
    if (o) { e.preventDefault(); S.ov = 0; App.open('memo', o.dataset.kbOpen); return; }
    if (e.target.closest('[data-kb-more]') && DR) { document.getElementById('kbDash').innerHTML = '<h3 class="kbjd"><i class="fas fa-rotate-left"></i> Pengembalian barang</h3>' + seksiHtml(DR, true); return; }
    if (e.target.closest('[data-kb-list]')) { S.ov = 0; setTab('memo', 'd').then(function () { setMode(true); }); }
  });
})();
