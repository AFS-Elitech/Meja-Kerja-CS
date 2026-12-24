/* Refresh (F5 / Ctrl+F5) kembali ke tab terakhir, bukan Overview.
   Harus dimuat paling akhir, setelah semua modul yang membungkus setTab. */
(function () {
  var KUNCI = 'mkcs_pos';

  addEventListener('pagehide', function () {
    if ($('app').hidden) return;
    var sp = $('sp') && !$('sp').hidden;
    try {
      sessionStorage.setItem(KUNCI, JSON.stringify(sp ? { k: 'sparepart' } : { ov: S.ov, k: S.k, v: S.v }));
      /* buang tautan detail lama di alamat, supaya tidak menimpa tab terakhir */
      var h = location.hash.match(/^#\/(komplain|perbaikan|memo|token)\/(.+)$/);
      if (h && (sp || S.ov || S.v != 'd' || h[1] != S.k || decodeURIComponent(h[2]) != S.id))
        history.replaceState(null, '', location.pathname + location.search);
    } catch (e) {}
  });

  if ($('app').hidden || /^#\/(komplain|perbaikan|memo|token)\//.test(location.hash)) return;
  var p;
  try { p = JSON.parse(sessionStorage.getItem(KUNCI)); } catch (e) {}
  if (!p || p.ov) return;
  if (p.k != 'sparepart' && !K[p.k]) return;
  S.ov = 0;
  setTab(p.k, p.v);
})();
