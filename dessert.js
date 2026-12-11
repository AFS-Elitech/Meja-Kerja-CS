/* Dessert harian (ganti tiap hari, zona waktu WIB) untuk splash/login Meja Kerja CS.
   Pakai:
     const stage = DessertStage.mount(document.querySelector('.panel-kiri'));
     await stage.enter();   // frame 2: dessert masuk (berputar searah jarum jam) lalu idle berputar pelan
     await stage.exit();    // frame 3: setelah login, dessert keluar sambil berputar searah jarum jam
*/
(function () {
  var DIR = 'assets/dessert/';
  var T = {                       // atur timing di sini (ms)
    enter: 1800, exit: 1400, labelDelay: 900,
    easeIn: 'cubic-bezier(.22,.8,.3,1)', easeOut: 'cubic-bezier(.6,0,.8,.4)'
  };
  var REDUCED = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  function hariKe() {   // hari ke-N berdasarkan tanggal WIB, sama untuk semua CS
    var p = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date()).split('-');
    return Math.floor(Date.UTC(+p[0], +p[1] - 1, +p[2]) / 86400000);
  }
  function pilihHariIni() {
    var list = window.DESSERT_FILES || [];
    if (!list.length) return null;
    var key = list[hariKe() % list.length];
    var khusus = window.DESSERT_NAMA_KHUSUS || {};
    return { file: key, nama: khusus[key] || key.replace(/-/g, ' ') };
  }

  function mount(container) {
    var d = pilihHariIni();
    var stage = document.createElement('div');
    stage.className = 'dessert-stage';
    container.appendChild(stage);
    if (!d) return { enter: function () { return Promise.resolve(); }, exit: function () { return Promise.resolve(); } };

    var plate = document.createElement('div'); plate.className = 'dessert-plate';
    var img = new Image(); img.alt = d.nama; img.decoding = 'async'; img.src = DIR + d.file + '.webp';
    plate.appendChild(img);
    var label = document.createElement('div'); label.className = 'dessert-label'; label.textContent = d.nama;
    stage.appendChild(plate); stage.appendChild(label);

    var ready = (img.decode ? img.decode() : Promise.resolve()).then(function () { return true; }, function () { return false; });
    var rest = 'translateY(calc(var(--plate) * -0.26)) rotate(0deg)';

    function enter() {
      return ready.then(function (ok) {
        if (!ok) return;
        if (REDUCED) { plate.classList.add('is-rest'); label.classList.add('is-visible'); return; }
        var a = plate.animate([
          { transform: 'translateY(calc(var(--plate) * -1.4)) rotate(-120deg)', opacity: 0 },
          { transform: rest, opacity: 1 }
        ], { duration: T.enter, easing: T.easeIn, fill: 'forwards' });
        setTimeout(function () { label.classList.add('is-visible'); }, T.labelDelay);
        return a.finished;
      });
    }

    function exit() {
      label.classList.remove('is-visible');
      return ready.then(function (ok) {
        if (!ok) return;
        if (REDUCED) { plate.style.opacity = 0; return; }
        var a = plate.animate([
          { transform: rest, opacity: 1 },
          { transform: 'translateY(calc(var(--plate) * -1.4)) rotate(130deg)', opacity: 1 }  // searah jarum jam
        ], { duration: T.exit, easing: T.easeOut, fill: 'forwards' });
        return a.finished;
      });
    }
    return { enter: enter, exit: exit, nama: d.nama };
  }

  window.DessertStage = { mount: mount, T: T, hariIni: pilihHariIni };
})();
