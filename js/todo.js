/* To-do komplain: 7 hari terakhir, PR lama, jadwal ulang, rangkuman mingguan, pengingat tanggal 25.
   Data komplain dari laporanKomplain; jadwal ulang dari Jadwal.gs (jadwalDaftar, jadwalSimpan). */
(function(){
var HARI=7;          /* umur komplain yang masuk to-do utama */
var TGL_PR=25;       /* tanggal pengingat PR lama */
var KUARTAL=4;       /* berapa kuartal ke belakang yang dibaca sekali muat */
/* Libur nasional dan cuti bersama (SKB 3 Menteri). Tambahkan tahun berikutnya di sini. */
var LIBUR=('2026-12-24 2026-12-25 '+
 '2027-01-01 2027-01-05 2027-02-05 2027-03-08 2027-03-09 2027-03-10 2027-03-11 2027-03-12 2027-03-15 2027-03-25 2027-03-26 '+
 '2027-05-06 2027-05-17 2027-05-18 2027-05-19 2027-05-20 2027-06-01 2027-08-17 2027-12-24').split(' ');
var BL=['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'],NH=['Minggu','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'];

/* ---------- tanggal (dihitung sebagai nomor hari) ---------- */
function no(y,m,d){return Date.UTC(y,m,d)/864e5}
function kini(){var d=new Date();return no(d.getFullYear(),d.getMonth(),d.getDate())}
function tg(n){return new Date(n*864e5)}
function baca(s){s=String(s==null?'':s).trim();var m;
 if(m=/^(\d{4})-(\d\d)-(\d\d)/.exec(s))return no(+m[1],m[2]-1,+m[3]);
 if(m=/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})/.exec(s))return no(+m[3],m[2]-1,+m[1]);
 if(m=/^(\d{1,2})[ -]([A-Za-z]{3,})[ -](\d{4})/.exec(s)){var k={jan:0,feb:1,mar:2,apr:3,mei:4,may:4,jun:5,jul:6,agu:7,aug:7,sep:8,okt:9,oct:9,nov:10,des:11,dec:11}[m[2].slice(0,3).toLowerCase()];if(k!=null)return no(+m[3],k,+m[1])}
 return null}
function teks(n){if(n==null)return 'tanpa tanggal';var d=tg(n);return d.getUTCDate()+' '+BL[d.getUTCMonth()]+' '+d.getUTCFullYear()}
function kerja(n){var h=tg(n).getUTCDay();return h!=0&&h!=6&&LIBUR.indexOf(tg(n).toISOString().slice(0,10))<0}
function senin(n){return n-(tg(n).getUTCDay()+6)%7}
/* hari rangkuman = hari kerja terakhir di minggu itu (Jumat; Kamis bila Jumat libur, dst.) */
function hariRangkum(n){var s=senin(n);for(var i=4;i>=0;i--)if(kerja(s+i))return s+i;return s+4}
/* hari pengingat PR = tanggal 25, atau hari kerja terakhir sebelumnya bila 25 libur */
function hariPr(n){var d=tg(n),x=no(d.getUTCFullYear(),d.getUTCMonth(),TGL_PR);while(!kerja(x))x--;return x}
function waktunyaRangkum(n){return n>=hariRangkum(n)}
function waktunyaPr(n){return n>=hariPr(n)&&tg(n).getUTCDate()<=TGL_PR}

/* ---------- data ---------- */
var data=null,muatKe=0,jumlahQ=KUARTAL,memuat=0,galat='',buka={},tampilRangkum=false,jadwal={},adaJadwal=false;
function periode(){var d=new Date(),y=d.getFullYear(),q=Math.floor(d.getMonth()/3),a=[];
 for(var i=0;i<jumlahQ;i++){a.push(['Q'+q,y]);if(--q<0){q=3;y--}}return a}
function selesai(x){return /SELESAI|BATAL|CANCEL/i.test(x.status||'')}
function muat(){var my=++muatKe;memuat=1;galat='';gambar();
 var j=api('jadwalDaftar').then(function(a){return a||[]},function(){return null});
 return Promise.all([j].concat(periode().map(function(p){return api('laporanKomplain',p)}))).then(function(r){if(my!=muatKe)return;
  var js=r.shift();adaJadwal=!!js;jadwal={};(js||[]).forEach(function(x){x._t=baca(x.tgl);if(x._t!=null)jadwal[x.token]=x});
  var ada={};data=[];r.forEach(function(a){(a||[]).forEach(function(x){var k=x.token||x.no+'|'+x.tgl;if(ada[k])return;ada[k]=1;x._t=baca(x.tgl);data.push(x)})});
  memuat=0;gambar()}).catch(function(e){if(my!=muatKe)return;memuat=0;galat=e.message;gambar()})}
/* jadwal di masa depan: disisihkan; jadwal yang sudah tiba: naik ke daftar utama */
function bagi(){var h=kini(),baru=[],pr=[],nanti=[];
 data.forEach(function(x){if(selesai(x))return;var j=jadwal[x.token];
  if(j&&j._t>h)nanti.push(x);else(j||x._t!=null&&h-x._t<=HARI?baru:pr).push(x)});
 baru.sort(function(a,b){return(a._t||0)-(b._t||0)});pr.sort(function(a,b){return(b._t||0)-(a._t||0)});
 nanti.sort(function(a,b){return jadwal[a.token]._t-jadwal[b.token]._t});
 return{baru:baru,pr:pr,nanti:nanti}}
function rangkum(){var h=kini(),s=senin(h),dlm=function(t){return t!=null&&t>=s&&t<=h};
 var masuk=data.filter(function(x){return dlm(x._t)});
 return{dari:s,sampai:Math.min(h,s+6),masuk:masuk,
  beres:masuk.filter(selesai),belum:masuk.filter(function(x){return !selesai(x)}),
  kirim:data.filter(function(x){return dlm(baca(x.tglKirim))})}}
function satu(x){return '• '+(x.customer||'-')+' | '+(x.produk||'-')+(x.noSeri?' ('+x.noSeri+')':'')+' | '+(x.keluhan||'-')+' | '+(x.penanganan||'belum ada penanganan')+' | '+teks(x._t)+(jadwal[x.token]?' | jadwal '+teks(jadwal[x.token]._t)+(jadwal[x.token].catatan?': '+jadwal[x.token].catatan:''):'')}
function pesanRangkum(){var r=rangkum(),b=bagi();
 return ['*Rangkuman komplain '+teks(r.dari)+' – '+teks(r.sampai)+'*','',
  'Masuk: '+r.masuk.length,'Sudah selesai: '+r.beres.length,'Belum selesai: '+r.belum.length,'Dikirim minggu ini: '+r.kirim.length,'PR lebih dari '+HARI+' hari: '+b.pr.length,'',
  '*Belum selesai minggu ini:*'].concat(r.belum.map(satu),r.belum.length?[]:['(tidak ada)'],['','*Selesai minggu ini:*'],r.beres.map(satu),r.beres.length?[]:['(tidak ada)']).join('\n')}
function salin(t){var gagal=function(){toast('Gagal menyalin')};
 if(navigator.clipboard&&window.isSecureContext)return navigator.clipboard.writeText(t).then(function(){toast('Disalin, tempel di WhatsApp')},gagal);gagal()}

/* dipakai Overview: daftar komplain belum selesai dengan aturan yang sama seperti To-do */
window.todoAntrean=function(){return muat().then(function(){if(galat)throw new Error(galat);if(!data)return null;var b=bagi(),h=kini();
 var isi=function(x){return{id:x.token,customer:x.customer,produk:x.produk,keluhan:x.keluhan,umur:x._t==null?null:h-x._t,jadwal:!!jadwal[x.token]}};
 return{nanti:b.nanti.length,baru:b.baru.map(isi),pr:b.pr.map(isi),hari:HARI}})};

/* ---------- tampilan ---------- */
var view=document.createElement('section');view.id='todo';view.hidden=true;view.setAttribute('aria-label','To-do komplain');$('app').appendChild(view);
function tombolJadwal(x,j){if(!adaJadwal||!x.token)return '';
 var b=function(a,ic,t){return '<button type="button" class="btn" data-td="'+a+'" data-jt="'+esc(x.token)+'"><i class="fas fa-'+ic+'"></i> '+t+'</button>'};
 return '<div class="td-jd">'+b('jadwal','calendar-days',j?'Ubah jadwal':'Jadwal ulang')+(j?b('batal','xmark','Hapus jadwal'):'')+'</div>'}
function baris(x){var u=x._t==null?null:kini()-x._t,j=jadwal[x.token],st=/PROSES/i.test(x.status||'')?'Proses':/BARU/i.test(x.status||'')||!x.status?'Baru':x.status;
 return '<div class="td-baris"><button type="button" class="td-row" data-td-id="'+esc(x.token||'')+'"><span class="td-isi"><b>'+esc(x.customer||'-')+'</b><span>'+esc(x.produk||'-')+(x.noSeri?' · '+esc(x.noSeri):'')+'</span>'+
  (x.keluhan?'<span class="td-kel">'+esc(x.keluhan)+'</span>':'')+
  '<small>'+esc((x.penanganan||'Belum ada penanganan')+(x.pic?' · PIC '+x.pic:''))+'</small>'+
  (j?'<span class="td-catatan"><i class="fas fa-calendar-check"></i> '+esc((j._t==kini()?'Dijadwalkan hari ini':'Dijadwalkan '+teks(j._t))+(j.catatan?' · '+j.catatan:''))+'</span>':'')+'</span>'+
  '<span class="td-ket"><em class="'+(st=='Baru'?'baru':'')+'">'+esc(st)+'</em><small>'+esc(teks(x._t))+'</small>'+(u!=null?'<small>'+(u<=0?'hari ini':u+' hari lalu')+'</small>':'')+'</span></button>'+tombolJadwal(x,j)+'</div>'}
function perBulan(pr){var urut=[],g={};
 pr.forEach(function(x){var k=x._t==null?'Tanpa tanggal':BL[tg(x._t).getUTCMonth()]+' '+tg(x._t).getUTCFullYear();if(!g[k]){g[k]=[];urut.push(k)}g[k].push(x)});
 return urut.map(function(k,i){if(buka[k]==null)buka[k]=!i;return '<details class="td-bln" data-b="'+esc(k)+'"'+(buka[k]?' open':'')+'><summary><b>'+esc(k)+'</b><span>'+g[k].length+' komplain</span></summary>'+g[k].map(baris).join('')+'</details>'}).join('')}
function angka(l,n){return '<div><b>'+n+'</b><small>'+l+'</small></div>'}
function gambar(){var h=kini(),kepala='<header class="td-kepala"><div><h1>To-do komplain</h1><p>'+NH[tg(h).getUTCDay()]+', '+teks(h)+'. Komplain hilang dari daftar setelah statusnya Selesai.</p></div>'+
  '<div class="td-aksi"><button type="button" class="btn" data-td="rangkum"><i class="fas fa-calendar-week"></i> Rangkuman minggu ini</button><button type="button" class="btn" data-td="ulang"'+(memuat?' disabled':'')+'><i class="fas fa-rotate"></i> Muat ulang</button></div></header>';
 if(galat){view.innerHTML=kepala+'<div class="card"><div class="state">'+esc(galat)+'<br><button type="button" class="btn" data-td="ulang">Coba lagi</button></div></div>';return}
 if(!data){view.innerHTML=kepala+'<div class="sk"></div><div class="sk"></div>';return}
 var b=bagi(),o=kepala;
 if(waktunyaRangkum(h)||tampilRangkum){var r=rangkum();
  o+='<section class="card td-ingat"><h3><i class="fas fa-bell"></i> Rangkuman '+teks(r.dari)+' – '+teks(r.sampai)+'</h3><div class="td-angka">'+angka('Masuk',r.masuk.length)+angka('Selesai',r.beres.length)+angka('Belum selesai',r.belum.length)+angka('Dikirim',r.kirim.length)+angka('PR lama',b.pr.length)+'</div>'+
   '<div class="acts"><button type="button" class="btn p" data-td="salin"><i class="fas fa-copy"></i> Salin untuk WhatsApp</button></div></section>'}
 if(waktunyaPr(h)&&b.pr.length)o+='<section class="card td-ingat"><h3><i class="fas fa-bell"></i> Pengingat bulanan: '+b.pr.length+' komplain lama belum selesai</h3><div class="acts"><button type="button" class="btn p" data-td="pr">Lihat daftarnya</button></div></section>';
 o+='<section class="card"><h3>Harus dikerjakan, '+HARI+' hari terakhir <span class="td-n">'+b.baru.length+'</span></h3>'+(adaJadwal?'':'<p class="td-cat">Jadwal ulang belum aktif. Pasang Jadwal.gs lalu deploy versi baru.</p>')+(b.baru.map(baris).join('')||'<div class="state kosong beres">Tidak ada yang tertunda.</div>')+'</section>';
 if(b.nanti.length)o+='<section class="card"><h3>Dijadwalkan ulang <span class="td-n">'+b.nanti.length+'</span></h3>'+b.nanti.map(baris).join('')+'</section>';
 o+='<section class="card" id="tdPr"><h3>Masih jadi PR, lebih dari '+HARI+' hari <span class="td-n">'+b.pr.length+'</span></h3>'+(perBulan(b.pr)||'<div class="state kosong beres">Tidak ada PR lama.</div>')+
  '<p class="td-cat">Dibaca '+jumlahQ+' kuartal terakhir.</p><div class="acts"><button type="button" class="btn" data-td="lama"'+(memuat?' disabled':'')+'>'+(memuat?'Memuat…':'Muat yang lebih lama')+'</button></div></section>';
 var st=view.scrollTop;view.innerHTML=o;view.scrollTop=st}
function iso(n){return tg(n).toISOString().slice(0,10)}
function aturJadwal(tk){var j=jadwal[tk],nama=(sessionStorage.getItem('mkcs_nama')||'').trim(),isi;
 form('Jadwal ulang '+tk,[['tgl','Kerjakan lagi tanggal','date',1],['catatan','Catatan','ta']],
  {tgl:j&&j._t>=kini()?iso(j._t):iso(kini()+1),catatan:j?j.catatan:''},
  function(o){if(o.tgl<iso(kini()))return Promise.reject(new Error('Tanggal sudah lewat.'));isi=o;return api('jadwalSimpan',[tk,o.tgl,o.catatan,nama])},
  function(){jadwal[tk]={token:tk,tgl:isi.tgl,catatan:isi.catatan,_t:baca(isi.tgl)};gambar()})}
view.addEventListener('toggle',function(e){var d=e.target;if(d.dataset&&d.dataset.b)buka[d.dataset.b]=d.open},true);
view.addEventListener('click',function(e){var r=e.target.closest('.td-row'),a=e.target.closest('[data-td]');
 if(r&&r.dataset.tdId){S.ov=0;App.open('komplain',r.dataset.tdId);return}
 if(!a)return;var k=a.dataset.td;
 if(k=='ulang')muat();
 if(k=='jadwal')aturJadwal(a.dataset.jt);
 if(k=='batal')api('jadwalSimpan',[a.dataset.jt,'','','']).then(function(){delete jadwal[a.dataset.jt];toast('Jadwal dihapus');gambar()},function(e){toast(e.message)});
 if(k=='lama'){jumlahQ+=4;muat()}
 if(k=='salin'&&data)salin(pesanRangkum());
 if(k=='rangkum'&&data){tampilRangkum=true;view.scrollTop=0;gambar()}
 if(k=='pr')$('tdPr').scrollIntoView({behavior:'smooth'})});

/* ---------- menu ---------- */
var nav=$('tabs'),menu=document.createElement('button');
menu.type='button';menu.className='tdb';menu.innerHTML='<i class="fas fa-list-check"></i>To-do';
var ov=nav.querySelector('.ovb');if(ov)ov.after(menu);else nav.prepend(menu);
function titik(){var h=kini();menu.classList.toggle('ada',h==hariRangkum(h)||waktunyaPr(h))}
function ingatkan(){titik();if($('app').hidden)return;var h=kini(),p=[];
 if(h==hariRangkum(h))p.push('rangkuman mingguan');if(h==hariPr(h))p.push('PR komplain lama');
 if(p.length&&ls('mkcs_todo_ingat')!=String(h)){ls('mkcs_todo_ingat',String(h));toast('Pengingat hari ini: '+p.join(' dan ')+'. Buka menu To-do.')}}
function tampil(){
 ['dash','mn','sp'].forEach(function(i){if($(i))$(i).hidden=true});if($('spFloat'))$('spFloat').classList.remove('on');
 $('seg').hidden=true;document.body.classList.remove('det');view.hidden=false;view.scrollTop=0;
 [].forEach.call(nav.querySelectorAll('.tab,.ovb'),function(t){t.classList.remove('on')});menu.classList.add('on');
 tampilRangkum=false;titik();muat()}
function tutup(){view.hidden=true;menu.classList.remove('on')}
menu.addEventListener('click',function(e){e.stopPropagation();tampil()});
var tab0=window.setTab,view0=window.setView;
window.setTab=function(k,v){tutup();var p=tab0(k,v);ingatkan();return p};
window.setView=function(v){tutup();var p=view0(v);ingatkan();return p};
ingatkan();setTimeout(ingatkan,4000);
})();
