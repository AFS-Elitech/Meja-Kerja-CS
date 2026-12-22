/* Semua tanggal yang tampil di layar diseragamkan: 21 Des 2026 14:13
   Hanya mengubah teks tampilan. Nilai input dan data yang dikirim ke server tidak disentuh. */
(function () {
  var BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  var NAMA = {};
  ('jan januari january|feb februari february|mar maret march|apr april|mei may|jun juni june|jul juli july|agu agt aug agustus august|sep sept september|okt oct oktober october|nov november|des dec desember december')
    .split('|').forEach(function (g, i) { g.split(' ').forEach(function (n) { NAMA[n] = i; }); });

  var POLA = /(?<![\w\/.-])(?:(\d{4})-(\d{2})-(\d{2})|(\d{1,2})([\/-])(\d{1,2})\5(\d{4})|(\d{1,2})[ -]([A-Za-z]{3,9})\.?[ -](\d{4}))(?:(?:,?[ \t]+(?:pukul[ \t]+)?|T)(\d{1,2})[:.](\d{2})(?:[:.]\d{2}(?:\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?)?(?![\w\/]|-\d)/g;

  function dua(n) { return (n < 10 ? '0' : '') + n; }

  function ganti(asli, y1, m1, d1, d2, sep, m2, y2, d3, mon, y3, jam, mnt, zona) {
    var y, m, d;
    if (y1) { y = +y1; m = m1 - 1; d = +d1; }
    else if (y2) { y = +y2; d = +d2; m = +m2; if (m > 12 && d <= 12) { var t = d; d = m; m = t; } m--; }
    else { y = +y3; d = +d3; m = NAMA[mon.toLowerCase()]; }
    if (m === undefined || m < 0 || m > 11 || d < 1 || d > 31) return asli;
    var adaJam = jam !== undefined && +jam < 24 && +mnt < 60;
    if (adaJam && zona) {                       // waktu ISO berzona: ubah ke jam lokal
      var x = new Date(y + '-' + dua(m + 1) + '-' + dua(d) + 'T' + dua(+jam) + ':' + mnt + ':00' + zona.replace(/^([+-]\d{2})(\d{2})$/, '$1:$2'));
      if (!isNaN(x)) { y = x.getFullYear(); m = x.getMonth(); d = x.getDate(); jam = x.getHours(); mnt = dua(x.getMinutes()); }
    }
    var s = dua(d) + ' ' + BLN[m] + ' ' + y;
    if (adaJam && (+jam || +mnt)) s += ' ' + dua(+jam) + ':' + mnt;
    return s;
  }

  window.fmtTgl = function (s) { return String(s == null ? '' : s).replace(POLA, ganti); };

  var LEWATI = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, OPTION: 1 };
  function teks(n) {
    if (!n.parentNode || LEWATI[n.parentNode.nodeName] || !/\d{4}/.test(n.nodeValue)) return;
    var b = fmtTgl(n.nodeValue);
    if (b !== n.nodeValue) n.nodeValue = b;
  }
  function telusuri(n) {
    if (n.nodeType === 3) return teks(n);
    if (n.nodeType !== 1 || LEWATI[n.nodeName]) return;
    var w = document.createTreeWalker(n, NodeFilter.SHOW_TEXT), x;
    while ((x = w.nextNode())) teks(x);
  }
  new MutationObserver(function (list) {
    list.forEach(function (m) {
      if (m.type === 'characterData') teks(m.target);
      else [].forEach.call(m.addedNodes, telusuri);
    });
  }).observe(document.body, { childList: true, subtree: true, characterData: true });
  telusuri(document.body);
})();
