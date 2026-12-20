/* Tab Pengembalian + kartu pengembalian di detail memo.
   Memakai global dari index.html: $, esc, api, K, S, setTab, setView, bukaDetail, headRO, kv, sec, toast, gGo, muat. */
(function () {
  if (typeof K === 'undefined') return;
  var LBL = { BELUM: 'Belum kembali', SEBAGIAN: 'Sebagian', KEMBALI: 'Kembali', TIDAK: 'Tidak kembali', BATAL: 'Batal kirim' };
  var KOND = ['Baik', 'Rusak', 'Tidak lengkap'];
  var D = null;                                   // detail yang sedang dibuka

  function pill(s) { return '<span class="kbp ' + esc(s) + '">' + esc(LBL[s] || s) + '</span>'; }
  function hariIni() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }

  K.kembali = {
    c: '#0d9488',
    fl: ['Belum kembali', 'Sebagian', 'Kembali', 'Tidak kembali', 'Batal kirim', 'Semua'],
    d: 'kembaliDetail',
    list: function (q, f) { return api('kembaliDaftar', [q, f]); },
    row: function (x) {
      return { id: x.nomor, a: x.nomor, b: x.untuk, m: x.tgl + ' · ' + x.tujuan + ' · ' + x.label + (x.umur != null ? ' · ' + x.umur + ' hari' + (x.telat ? ' ⚠ terlambat' : '') : ''), k: x.barang };
    },
    det: function (d) {
      D = d; var m = d.memo, h = '';
      h += headRO(m.nomor, m.untuk + ' · ' + m.tanggal + ' · ' + m.tujuan + ' · ' + d.label, d.token);
      h += sec('Informasi memo', [['Kepada', m.untuk], ['Tanggal', m.tanggal], ['Tujuan', m.tujuan], ['Kategori', m.kategori], ['Diminta oleh', m.diminta], ['Catatan', m.keterangan],
        ['Status', d.label + (d.umur != null ? ' · ' + d.umur + ' hari sejak dikirim' + (d.telat ? ' (terlambat)' : '') : '')]]);
      h += '<div class="acts"><button type="button" class="btn" data-mm="' + esc(m.nomor) + '"><i class="fas fa-file-lines"></i> Buka memo</button></div>';
      if (d.perluRincian) h += '<div class="card bw"><span class="bad"><i class="fas fa-triangle-exclamation"></i></span> Data lama hanya berisi catatan. Isi rincian per barang di bawah agar status akurat.</div>';
      if (d.status == 'BATAL') h += '<div class="card bw"><span class="bad"><i class="fas fa-ban"></i></span> Memo ini ditandai batal kirim. Hapus catatan batal di riwayat bila salah.</div>';

      h += '<div class="card bw"><h3><i class="fas fa-rotate-left"></i> Pengembalian barang</h3>';
      if (!d.items.length) h += '<div class="soft">Memo ini tidak punya barang di sheet PRODUCTS.</div>';
      else {
        h += '<div style="overflow-x:auto"><table class="kbt"><tr><th>Barang</th><th>Keluar</th><th>Kembali</th><th>Kembali sekarang</th><th>Kondisi</th><th>Tidak kembali</th></tr>';
        d.items.forEach(function (i, n) {
          var tutup = i.status == 'KEMBALI' || i.tidak;
          h += '<tr data-n="' + n + '"><td><b>' + esc(i.nama) + '</b>' + (i.seri ? '<small>' + esc(i.seri) + '</small>' : '') + '</td><td>' + esc(i.keluar) + '</td>' +
            '<td>' + pill(i.status) + (i.status == 'KEMBALI' ? '<small>' + esc(i.tglAkhir) + '</small>' : '<small>' + esc(i.kembali) + ' / ' + esc(i.keluar) + '</small>') + '</td>';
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
      }
      h += '</div>';

      h += '<div class="card bw"><h3><i class="fas fa-clock-rotate-left"></i> Riwayat</h3>';
      if (!d.riwayat.length) h += '<div class="soft">Belum ada catatan.</div>';
      d.riwayat.forEach(function (e) {
        var isi = e.jenis == 'KEMBALI' ? 'Kembali ' + e.qty + ' · ' + esc(e.nama) + (e.kondisi && e.kondisi != 'Baik' ? ' (' + esc(e.kondisi) + ')' : '')
          : e.jenis == 'TIDAK_KEMBALI' ? 'Tidak kembali · ' + esc(e.nama) : e.jenis == 'BATAL' ? 'Batal kirim' : 'Catatan lama';
        h += '<div class="kbh"><span>' + esc(e.tanggal) + ' · ' + isi + (e.catatan ? ' · ' + esc(e.catatan) : '') + ' <small class="soft">' + esc(e.oleh) + '</small></span>' +
          '<button type="button" class="btn" data-kb-del="' + esc(e.id) + '">Hapus</button></div>';
      });
      return h + '</div>';
    }
  };

  /* tab di navigasi, setelah Memo */
  var memoTab = document.querySelector('.tab[data-k="memo"]');
  if (memoTab && !document.querySelector('.tab[data-k="kembali"]')) {
    var t = document.createElement('button');
    t.className = 'tab'; t.dataset.k = 'kembali'; t.innerHTML = '<i class="fas fa-rotate-left"></i>Pengembalian';
    memoTab.after(t);
  }

  /* tab ini hanya punya tampilan Data (tanpa Ringkasan) */
  function rapikan() {
    if (S.k != 'kembali') return;
    $('seg').hidden = true;
    var o = $('lf').options[0]; if (o) o.textContent = 'Belum selesai';
    $('lq').placeholder = 'Cari nomor memo, penerima, nama barang, atau no. seri';
  }
  var t0 = setTab, v0 = setView;
  setTab = function (k, v) { var p = t0(k, v); rapikan(); return p; };
  setView = function (v) { var p = v0(v); rapikan(); return p; };

  /* kartu pengembalian di detail memo */
  function kartuMemo(id) {
    if (S.k != 'memo' || S.id != id) return;
    api('kembaliRingkas', [id]).then(function (r) {
      if (S.k != 'memo' || S.id != id || !r) return;
      var old = document.getElementById('kbMemo'); if (old) old.remove();
      var h = '<div class="card bw" id="kbMemo"><h3><i class="fas fa-rotate-left"></i> Pengembalian barang ' + (r.ada ? pill(r.status) : '') + '</h3>';
      if (!r.nItem) h += '<div class="soft">Memo ini tidak punya barang.</div>';
      else if (!r.diharap && !r.ada) h += '<div class="soft">Memo ini tidak termasuk barang yang diharapkan kembali (bukan Pinjam, NBC, atau pengganti sementara).</div>';
      else {
        h += '<div class="soft">' + esc(r.nBeres) + ' dari ' + esc(r.nItem) + ' barang beres' + (r.umur != null ? ' · ' + esc(r.umur) + ' hari sejak dikirim' : '') + (r.telat ? ' · <span class="kbtelat">terlambat</span>' : '') + '</div>';
        if (r.belum && r.belum.length) h += '<ul style="margin:8px 0 0 18px">' + r.belum.map(function (b) { return '<li>' + esc(b.nama) + (b.seri ? ' (' + esc(b.seri) + ')' : '') + ' · sisa ' + esc(b.sisa) + '</li>'; }).join('') + '</ul>';
      }
      h += '<div class="acts"><button type="button" class="btn p" data-kb-go="' + esc(id) + '"><i class="fas fa-clipboard-check"></i> ' + (r.ada || r.diharap ? 'Catat pengembalian' : 'Lacak pengembalian') + '</button></div></div>';
      $('det').insertAdjacentHTML('beforeend', h);
    }).catch(function () {});
  }
  var bd0 = bukaDetail;
  bukaDetail = function (k, id) {
    var p = bd0.apply(this, arguments);
    return k == 'memo' ? p.then(function (x) { kartuMemo(id); return x; }) : p;
  };

  function selesai(pesan) {
    toast(pesan);
    var id = S.id; S.lp = muat(); return bukaDetail('kembali', id);
  }

  $('det').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    if (b.dataset.kbGo) { gGo('kembali', b.dataset.kbGo); return; }
    if (S.k != 'kembali' || !D) return;
    if (b.dataset.kbAll != null) { var tr = b.closest('tr'); tr.querySelector('.kq').value = D.items[+b.dataset.kbAll].sisa; return; }
    if (b.dataset.kbSave != null) {
      var items = [];
      [].forEach.call($('det').querySelectorAll('.kbt tr[data-n]'), function (tr) {
        var it = D.items[+tr.dataset.n], q = tr.querySelector('.kq'), t = tr.querySelector('.kt');
        if (!q) return;
        if (t && t.checked) items.push({ key: it.key, jenis: 'TIDAK_KEMBALI' });
        else if (+q.value > 0) items.push({ key: it.key, jenis: 'KEMBALI', qty: +q.value, kondisi: tr.querySelector('.kk').value });
      });
      if (!items.length) { toast('Isi qty kembali atau centang tidak kembali'); return; }
      b.disabled = true;
      api('kembaliSimpan', [{ nomor: D.memo.nomor, tanggal: $('kbTgl').value, catatan: $('kbCat').value, items: items }])
        .then(function () { return selesai('Pengembalian tersimpan'); }).catch(function (er) { b.disabled = false; toast(er.message); });
      return;
    }
    if (b.dataset.kbBatal != null) {
      if (!confirm('Tandai memo ' + D.memo.nomor + ' sebagai batal kirim?')) return;
      b.disabled = true;
      api('kembaliBatal', [D.memo.nomor, $('kbCat') ? $('kbCat').value : '']).then(function () { return selesai('Ditandai batal kirim'); }).catch(function (er) { b.disabled = false; toast(er.message); });
      return;
    }
    if (b.dataset.kbDel) {
      if (!confirm('Hapus catatan ini?')) return;
      api('kembaliHapus', [D.memo.nomor, b.dataset.kbDel]).then(function () { return selesai('Catatan dihapus'); }).catch(function (er) { toast(er.message); });
    }
  });
})();
