/* Pengingat memo yang belum diemail.
   Memakai global dari index.html: $, esc, api, S, App, setTab, bukaDetail, toast. */
(function () {
  if (typeof K === 'undefined' || !K.memo) return;
  var data = [], tab = document.querySelector('.tab[data-k="memo"]');

  var badge = document.createElement('em'); badge.className = 'meb'; badge.hidden = true; tab.appendChild(badge);
  var bar = document.createElement('div'); bar.className = 'wn mebar'; bar.hidden = true;
  $('tabs').after(bar);

  /* hanya saat menu Memo aktif (bukan Sparepart atau Overview) */
  function tampil() { bar.hidden = !tab.classList.contains('on') || !data.length; }
  new MutationObserver(tampil).observe(tab, { attributes: true, attributeFilter: ['class'] });
  function gambar() {
    badge.textContent = data.length; badge.hidden = !data.length;
    badge.title = data.length + ' memo belum diemail';
    tampil();
    bar.innerHTML = '<i class="fas fa-envelope"></i><div><b>' + data.length + ' memo belum diemail.</b> <button type="button" class="lk" data-me>Lihat daftar</button></div>';
    detail();
  }
  function muatEmail() {
    if (!sessionStorage.getItem('mkcs_token')) return;
    api('memoBelumEmail').then(function (r) { data = (r && r.items) || []; gambar(); }).catch(function () {});
  }
  function detail() {
    var lama = document.getElementById('meDet'); if (lama) lama.remove();
    if (S.k != 'memo' || !data.some(function (x) { return x.nomor == S.id; })) return;
    var hd = document.querySelector('#det .card.hd'); if (!hd) return;
    hd.insertAdjacentHTML('afterend', '<div class="wn" id="meDet" style="grid-column:1/-1"><i class="fas fa-envelope"></i><div>Memo ini <b>belum diemail</b>. Kirim lewat bagian "PDF dan kirim email". <button type="button" class="lk" data-me-ok="' + esc(S.id) + '">Sudah dikirim di luar aplikasi</button></div></div>');
  }
  function tandai(nomor, tombol) {
    tombol.disabled = true;
    api('memoEmailTandai', [nomor]).then(function () { toast('Memo ' + nomor + ' ditandai sudah dikirim'); })
      .catch(function (e) { tombol.disabled = false; toast(e.message); });
  }
  function daftar() {
    var m = document.createElement('div'); m.className = 'mo';
    m.innerHTML = '<div class="mb" role="dialog" aria-modal="true" aria-label="Memo belum diemail"><h2><i class="fas fa-envelope"></i> Memo belum diemail</h2>' +
      data.map(function (x) {
        return '<div class="mr"><h4><span><button type="button" class="lk" data-me-buka="' + esc(x.nomor) + '">' + esc(x.nomor) + '</button> · ' + esc(x.untuk) + '</span><span class="soft">' + esc(x.tgl) + '</span></h4>' +
          '<button type="button" class="btn" data-me-ok="' + esc(x.nomor) + '">Sudah dikirim di luar aplikasi</button></div>';
      }).join('') + '<div class="acts"><button type="button" class="btn" data-x>Tutup</button></div></div>';
    document.body.appendChild(m);
    m.cl = function () { m.remove(); };
    m.addEventListener('click', function (e) {
      if (e.target == m || e.target.closest('[data-x]')) return m.cl();
      var b = e.target.closest('[data-me-buka]');
      if (b) { m.cl(); App.open('memo', b.dataset.meBuka); return; }
      var o = e.target.closest('[data-me-ok]');
      if (o) { tandai(o.dataset.meOk, o); o.closest('.mr').remove(); }
    });
  }
  bar.addEventListener('click', function (e) { if (e.target.closest('[data-me]')) daftar(); });
  $('det').addEventListener('click', function (e) { var o = e.target.closest('[data-me-ok]'); if (o) tandai(o.dataset.meOk, o); });

  /* segarkan setelah aksi yang mengubah status email */
  var api0 = api, UBAH = { memoSimpan: 1, memoKirimEmail: 1, memoEmailTandai: 1, memoHapus: 1, memoPulihkan: 1 };
  api = function (fn, a) {
    var p = api0(fn, a);
    if (UBAH[fn]) p.then(function () { setTimeout(muatEmail, 300); }, function () {});
    return p;
  };
  var t0 = setTab;
  setTab = function (k, v) { var p = t0(k, v); gambar(); muatEmail(); return p; };
  var bd0 = bukaDetail;
  bukaDetail = function (k, id) {
    var p = bd0.apply(this, arguments);
    if (k == 'memo') return p.then(function (x) { detail(); return x; });
    return p;
  };
  setInterval(function () { if (!document.hidden) muatEmail(); }, 300000);
  muatEmail();
})();
