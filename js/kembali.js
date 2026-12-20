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
    $('lq').placeholder = KB.mode ? 'Cari nomor memo, penerima, nama barang, atau no. seri' : 'Filter di daftar ini';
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
    var t = d.tenggat, h = '<div class="card bw" id="kbMemo"><h3><i class="fas fa-rotate-left"></i> Pengembalian barang ' + (d.ada || d.diharap ? pill(d.status) : '') + '</h3>';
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

    h += '<div style="overflow-x:auto"><table class="kbt"><tr><th>Barang</th><th>Keluar</th><th>Kembali</th><th>Kembali sekarang</th><th>Kondisi</th><th>Tidak kembali</th></tr>';
    d.items.forEach(function (i, n) {
      h += '<tr data-n="' + n + '"><td><b>' + esc(i.nama) + '</b>' + (i.seri ? '<small>' + esc(i.seri) + '</small>' : '') + '</td><td>' + esc(i.keluar) + '</td>' +
        '<td>' + pill(i.status) + (i.status == 'KEMBALI' ? '<small>' + esc(i.tglAkhir) + '</small>' : '<small>' + esc(i.kembali) + ' / ' + esc(i.keluar) + (i.sisa ? ' · sisa ' + esc(i.sisa) : '') + '</small>') + '</td>';
      if (i.sisa > 0 && !i.tidak) {
        h += '<td><input type="number" class="kq" min="0" max="' + i.sisa + '" value="0"> <button type="button" class="btn" data-kb-all="' + n + '">Semua</button></td>' +
          '<td><select class="kk">' + KOND.map(function (k) { return '<option>' + k + '</option>'; }).join('') + '</select></td>' +
          '<td><input type="checkbox" class="kt"></td>';
      } else h += '<td colspan="3" class="soft">' + (i.tidak ? 'Ditandai tidak kembali' : 'Selesai') + '</td>';
      h += '</tr>';
    });
    h += '</table></div><div class="g" style="margin-top:12px"><label class="f">Tanggal kembali<input type="date" id="kbTgl" value="' + hariIni() + '" max="' + hariIni() + '"></label>' +
      '<label class="f">Catatan<input id="kbCat" maxlength="300" placeholder="Contoh: kembali tanpa acrylic"></label></div>' +
      '<div class="acts"><button type="button" class="btn p" data-kb-save><i class="fas fa-floppy-disk"></i> Simpan pengembalian</button>' +
      '<button type="button" class="btn" data-kb-batal><i class="fas fa-ban"></i> Tandai batal kirim</button></div>';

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
    if (b.dataset.kbAll != null) { b.closest('tr').querySelector('.kq').value = D.items[+b.dataset.kbAll].sisa; return; }
    if (b.dataset.kbTeng != null || b.dataset.kbTeng0 != null) {
      var tgl = b.dataset.kbTeng0 != null ? '' : $('kbTeng').value;
      b.disabled = true;
      api('kembaliTenggat', [D.nomor, tgl]).then(function () { selesai('Tenggat disimpan'); }).catch(function (er) { b.disabled = false; toast(er.message); });
      return;
    }
    if (b.dataset.kbSave != null) {
      var items = [];
      [].forEach.call($('det').querySelectorAll('#kbMemo .kbt tr[data-n]'), function (tr) {
        var it = D.items[+tr.dataset.n], q = tr.querySelector('.kq'), t = tr.querySelector('.kt');
        if (!q) return;
        if (t && t.checked) items.push({ key: it.key, jenis: 'TIDAK_KEMBALI' });
        else if (+q.value > 0) items.push({ key: it.key, jenis: 'KEMBALI', qty: +q.value, kondisi: tr.querySelector('.kk').value });
      });
      if (!items.length) { toast('Isi qty kembali atau centang tidak kembali'); return; }
      b.disabled = true;
      api('kembaliSimpan', [{ nomor: D.nomor, tanggal: $('kbTgl').value, catatan: $('kbCat').value, items: items }])
        .then(function () { selesai('Pengembalian tersimpan'); }).catch(function (er) { b.disabled = false; toast(er.message); });
      return;
    }
    if (b.dataset.kbBatal != null) {
      if (!confirm('Tandai memo ' + D.nomor + ' sebagai batal kirim?')) return;
      b.disabled = true;
      api('kembaliBatal', [D.nomor, $('kbCat').value]).then(function () { selesai('Ditandai batal kirim'); }).catch(function (er) { b.disabled = false; toast(er.message); });
      return;
    }
    if (b.dataset.kbDel) {
      if (!confirm('Hapus catatan ini?')) return;
      api('kembaliHapus', [D.nomor, b.dataset.kbDel]).then(function () { selesai('Catatan dihapus'); }).catch(function (er) { toast(er.message); });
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
