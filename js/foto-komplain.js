/* Upload foto/video bukti di form Buat komplain dan Edit komplain.
   Memakai global dari index.html: esc, api, toast. */
var FotoKomplain = (function () {
  var MAKS = 5, SISI = 1600, MAKS_VIDEO = 20 * 1024 * 1024;

  /* perkecil di browser supaya unggahan cepat */
  function kecilkan(file) {
    return new Promise(function (ok, gagal) {
      var u = URL.createObjectURL(file), im = new Image();
      im.onload = function () {
        var s = Math.min(1, SISI / Math.max(im.width, im.height)), c = document.createElement('canvas');
        c.width = Math.round(im.width * s); c.height = Math.round(im.height * s);
        var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
        URL.revokeObjectURL(u); ok(c.toDataURL('image/jpeg', 0.8));
      };
      im.onerror = function () { URL.revokeObjectURL(u); gagal(new Error('Format foto tidak didukung: ' + file.name)); };
      im.src = u;
    });
  }

  function baca(file) {
    if (!/^video\//.test(file.type)) return kecilkan(file);
    if (!/^video\/(mp4|webm|quicktime)$/.test(file.type)) return Promise.reject(new Error('Video harus MP4, WebM, atau MOV: ' + file.name));
    if (file.size > MAKS_VIDEO) return Promise.reject(new Error('Video lebih dari 20 MB: ' + file.name));
    return new Promise(function (ok, gagal) {
      var r = new FileReader();
      r.onload = function () { ok(r.result); };
      r.onerror = function () { gagal(new Error('Gagal membaca ' + file.name)); };
      r.readAsDataURL(file);
    });
  }

  /* kolom bukti berisi teks; pemisah yang dikenali server dicek lewat komplainDetail */
  function catat(token, lama, links, pemisah) {
    var p = pemisah.shift(), total = lama.jumlah + links.length;
    return api('kpAmbil', [token]).then(function (d) {
      var v = d.v; v.bukti = (lama.teks ? [lama.teks] : []).concat(links).join(p);
      return api('kpUbah', [token, v, d.versi]);
    }).then(function () {
      if (total < 2) return;
      return api('komplainDetail', [token]).then(function (d) {
        if (d.info.bukti.length === total) return;
        if (!pemisah.length) throw new Error('Link tersimpan, tetapi tidak terbaca terpisah. Cek kolom Bukti.');
        return catat(token, lama, links, pemisah);
      });
    });
  }
  /* bukti yang sudah ada dipertahankan, file baru ditambahkan di belakangnya */
  function yangLama(token) {
    return Promise.all([api('kpAmbil', [token]), api('komplainDetail', [token])]).then(function (r) {
      return { teks: String(r[0].v.bukti || '').trim(), jumlah: r[1].info.bukti.length };
    });
  }

  function pasang(f) {
    var foto = [];
    var box = document.createElement('div'); box.className = 'f w';
    box.innerHTML = 'Foto / video bukti (maksimal ' + MAKS + ' file, video 20 MB)<div data-zona style="border:2px dashed var(--soft);border-radius:12px;padding:18px;text-align:center;display:grid;gap:10px;justify-items:center"><span>Seret foto/video ke sini, atau pilih file</span><input type="file" accept="image/*,video/mp4,video/webm,video/quicktime" multiple></div><div style="display:flex;gap:10px;flex-wrap:wrap"></div>';
    f.querySelector('.g').appendChild(box);
    var input = box.querySelector('input'), daftar = box.lastChild;

    function gambar() {
      daftar.innerHTML = foto.map(function (x, i) {
        return '<div style="display:grid;gap:4px;justify-items:center">' + (/^data:video/.test(x.data) ? '<video src="' + x.data + '" muted' : '<img src="' + x.data + '" alt="' + esc(x.nama) + '"') + ' style="width:96px;height:96px;object-fit:cover;border-radius:8px">' + (/^data:video/.test(x.data) ? '</video>' : '') +
          '<button type="button" class="btn dng" data-buang="' + i + '">Hapus</button></div>';
      }).join('');
    }
    function tambah(pilih) {
      if (foto.length + pilih.length > MAKS) toast('Maksimal ' + MAKS + ' file');
      pilih.slice(0, MAKS - foto.length).forEach(function (file) {
        baca(file).then(function (data) { if (foto.length < MAKS) { foto.push({ nama: file.name, data: data }); gambar(); } })
          .catch(function (e) { toast(e.message); });
      });
    }
    input.addEventListener('change', function () { var pilih = [].slice.call(input.files); input.value = ''; tambah(pilih); });

    /* seret dan lepas: berlaku di seluruh jendela form, supaya browser tidak membuka file yang meleset */
    var zona = box.querySelector('[data-zona]'), jendela = f.parentNode;
    var adaFile = function (e) { return e.dataTransfer && [].indexOf.call(e.dataTransfer.types, 'Files') > -1; };
    var sorot = function (on) { zona.style.borderColor = on ? 'var(--ac)' : 'var(--soft)'; zona.style.background = on ? 'var(--acs)' : ''; };
    jendela.addEventListener('dragover', function (e) { if (!adaFile(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; sorot(true); });
    jendela.addEventListener('dragleave', function (e) { if (!jendela.contains(e.relatedTarget)) sorot(false); });
    jendela.addEventListener('drop', function (e) {
      if (!adaFile(e)) return;
      e.preventDefault(); sorot(false);
      tambah([].filter.call(e.dataTransfer.files, function (x) {
        var ok = /^(image|video)\//.test(x.type); if (!ok) toast('Hanya foto atau video: ' + x.name); return ok;
      }));
    });
    daftar.addEventListener('click', function (e) { var b = e.target.closest('[data-buang]'); if (b) { foto.splice(+b.dataset.buang, 1); gambar(); } });

    return {
      /* komplain baru belum punya token: file dikirim bersama komplainSimpan */
      berkas: function () {
        var total = 0, a = foto.map(function (x) {
          var mime = x.data.slice(5, x.data.indexOf(';')), b = x.data.split(',')[1];
          total += b.length * 0.75;
          return { fileName: mime === 'image/jpeg' ? x.nama.replace(/\.[^.]*$/, '') + '.jpg' : x.nama, mimeType: mime, base64: b };
        });
        if (total > 45 * 1024 * 1024) throw new Error('Total file lebih dari 45 MB. Kurangi jumlah file.');
        return a;
      },
      /* untuk komplain yang sudah punya token (Edit komplain) */
      lampirkan: function (token) {
        if (!foto.length) return Promise.resolve();
        var links = [];
        return foto.reduce(function (p, x, i) {
          return p.then(function () {
            toast('Mengunggah file ' + (i + 1) + ' dari ' + foto.length + '…');
            return api('buktiUnggah', [token, x.data.split(',')[1], x.data.slice(5, x.data.indexOf(';'))]).then(function (url) { links.push(url); });
          });
        }, Promise.resolve()).then(function () { return yangLama(token); })
          .then(function (lama) { return catat(token, lama, links, [', ', '\n', ';', ' ']); });
      }
    };
  }
  return { pasang: pasang };
})();
