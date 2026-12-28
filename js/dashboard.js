(function(){
var KEYS=['komplain','perbaikan','memo'],REG=[],oTab=setTab,oView=setView;
K.komplain.c='#204794';K.perbaikan.c='#F59E0B';K.memo.c='#4285D4';
S.ov=1;
var nav=$('tabs'),ov=document.createElement('button'),br=document.createElement('div');
ov.className='ovb';ov.innerHTML='<i class="fas fa-table-cells-large"></i>Overview';
br.className='sbrand';br.innerHTML='<span class="slogo"><img class="alg dy" src="assets/ico/aftersales%20service%20day.webp" alt="Aftersales service"><img class="alg dk" src="assets/ico/aftersales%20service%20dark.webp" alt="" aria-hidden="true"></span><button type="button" aria-label="Ciutkan menu"><i class="fas fa-bars"></i></button>';
nav.prepend(br,ov);
br.querySelector('button').onclick=function(){ls('mkcs_mini',$('app').classList.toggle('mini')?'1':'')};
if(ls('mkcs_mini'))$('app').classList.add('mini');
function paint(){ov.classList.toggle('on',!!S.ov);[].forEach.call(nav.querySelectorAll('.tab'),function(t){t.classList.toggle('on',!S.ov&&t.dataset.k==S.k)});$('seg').hidden=!!S.ov}
setView=function(v){if(v=='d')S.ov=0;var p=oView(v);paint();return p};
setTab=function(k,v){if(v=='d')S.ov=0;var p=oTab(k,v);paint();return p};
nav.addEventListener('click',function(e){var t=e.target.closest('.tab'),o=e.target.closest('.ovb');if(!t&&!o)return;e.stopPropagation();S.ov=o?1:0;setTab(o?S.k:t.dataset.k,o?'r':'d')},true);

/* isi dropdown */
function item(k,x){return '<details class="dd di" data-k="'+k+'" data-id="'+esc(x.id)+'"><summary><span><b>'+esc(x.a||'-')+'</b><small>'+esc(x.b)+' · '+esc(x.m)+'</small></span></summary><div><p>'+esc(x.k||'Tidak ada keterangan.')+'</p><small>'+esc([x.s,x.id].filter(Boolean).join(' · '))+'</small><div class="tl"></div><div class="acts"><button type="button" class="btn p" data-open>Buka rincian lengkap</button></div></div></details>'}
function isi(el){var c=REG[+el.dataset.r],b=el.querySelector('.bd'),k=c.k;
 b.innerHTML='<div class="sk"></div>';
 api('dashRincian',[k,c.bagian,c.label]).then(function(r){
  b.innerHTML='<small class="soft">'+r.total+' data'+(r.total>r.items.length?' (tampil '+r.items.length+')':'')+'</small>'+(r.items.map(function(x){return item(k,x)}).join('')||'<div class="state">Tidak ada data.</div>')+'<div class="acts"><button type="button" class="btn" data-go="'+k+'">Buka tab Data</button>'+(k!='memo'&&/^Trend/.test(c.bagian)?'<button type="button" class="btn p" data-lap="'+k+'|'+BLM.indexOf(c.label)+'">Laporan dan export</button>':'')+'</div>'})
 .catch(function(e){b.innerHTML='<div class="state">'+esc(e.message)+'</div>';delete el.dataset.ok})}
function reg(k,bagian,label){return REG.push({k:k,bagian:bagian,label:label})-1}
function kartu(k,x,judul){return '<details class="dd sc" data-r="'+reg(k,'kpi',x[0])+'"><summary><span><small>'+esc(judul||x[0])+'</small><b>'+esc(x[1])+'</b></span></summary><div class="bd"></div></details>'}
function grafik(k,c){var old=S.k;S.k=k;var m=Math.max.apply(null,c.rows.map(function(r){return r[1]}).concat([1])),
 isTrend=c.type=='trend'||/trend|per bulan|bulanan/i.test(c.t||''),top=isTrend?trend(c).replace('card wide','card'):'';S.k=old;
 var rows=c.rows.map(function(r){return '<details class="dd di bdd" data-r="'+reg(k,c.t,String(r[0]))+'"><summary><div class="br"><span>'+esc(r[0])+'</span><div class="tr"><div class="fl" style="width:'+Math.round(r[1]/m*100)+'%;background:'+K[k].c+'"></div></div><b>'+r[1]+'</b></div></summary><div class="bd"></div></details>'}).join('')||'<div class="soft">Belum ada data.</div>';
 return isTrend?'<div>'+top+'<div class="card"><h3>Rincian '+esc(c.t)+'</h3>'+rows+'</div></div>':'<div class="card"><h3>'+esc(c.t)+'</h3>'+rows+'</div>'}
function terbaru(k,r){return '<div class="card"><h3>'+esc(r.t)+'</h3>'+(r.items.map(function(x){return item(k,x)}).join('')||'<div class="soft">Belum ada data.</div>')+'</div>'}
function cari(d,re){return d.kpi.filter(function(x){return re.test(x[0])})[0]||d.kpi[0]}

/* ===== Overview baru (Aftersales service) ===== */
function sapaan(){var h=new Date().getHours(),n=(sessionStorage.getItem('mkcs_nama')||'').trim();return (h<11?'Selamat pagi':h<15?'Selamat siang':h<18?'Selamat sore':'Selamat malam')+(n?', '+n:'')}
function trendOf(d){return d.charts.filter(function(x){return x.type=='trend'||/trend|bulan/i.test(x.t||'')})[0]}
function bulanIni(rows){var m=new Date().getMonth(),i=-1;rows.forEach(function(r,j){if(BLN[String(r[0]).slice(0,3).toLowerCase()]===m)i=j});return i}
function delta(c){if(!c||!c.rows||c.rows.length<2)return null;var i=bulanIni(c.rows);if(i<1)return null;var cur=+c.rows[i][1]||0,pv=+c.rows[i-1][1]||0;if(!pv)return null;return Math.round((cur-pv)/pv*100)}
function nice(m){var p=Math.pow(10,Math.floor(Math.log10(Math.max(m,4)/4))),c=[1,2,5,10],i=0;for(;i<3;i++)if(m/(c[i]*p)<=4)break;return Math.max(1,c[i]*p)}
function ovKpi(k,col,judul,x,sub){var dl=sub&&typeof sub=='object'?sub.p:null,pie=dl==null?'<span class="dl soft">'+esc(typeof sub=='string'?sub:'')+'</span>':'<span class="dl"><span class="'+(sub.netral||!dl?'soft':dl>0?'dn':'up')+'"><i class="fas fa-arrow-'+(dl>=0?'up':'down')+'"></i> '+Math.abs(dl)+'%</span> <span class="soft">vs bulan lalu</span></span>';
 return '<button type="button" class="ovc" data-go="'+k+'" style="--c:'+col+'"><small>'+esc(judul)+'</small><b>'+esc(x[1])+'</b>'+pie+'</button>'}
function ovTrend(c){var rows=(c&&c.rows)||[],n=rows.length,yr=new Date().getFullYear(),head='<h3><i class="fas fa-chart-simple"></i>Tren Komplain per Bulan ('+yr+')<span class="pill">Tahun Ini</span></h3>';
 if(!n)return '<section class="ovp">'+head+'<div class="soft" style="margin-top:14px">Belum ada data.</div></section>';
 var W=560,H=250,L=40,R=16,T=14,B=30,v=rows.map(function(r){return +r[1]||0}),mx=Math.max.apply(null,v.concat([1])),st=nice(mx),top=st*Math.ceil(mx/st),
 X=function(j){return L+(n>1?j*(W-L-R)/(n-1):(W-L-R)/2)},Y=function(q){return T+(H-T-B)*(1-q/top)},
 mi=bulanIni(rows),cut=mi>=0&&v.slice(mi+1).every(function(q){return !q})?mi:n-1,pts=[];for(var j=0;j<=cut;j++)pts.push(X(j).toFixed(1)+','+Y(v[j]).toFixed(1));
 var ln='M'+pts.join('L'),ar=ln+'L'+X(cut).toFixed(1)+','+(H-B)+'L'+X(0).toFixed(1)+','+(H-B)+'Z',g='';
 for(var q=0;q<=top;q+=st){var y=Y(q).toFixed(1);g+='<line class="gl" x1="'+L+'" x2="'+(W-R)+'" y1="'+y+'" y2="'+y+'"/><text x="'+(L-8)+'" y="'+(+y+4)+'" text-anchor="end">'+q+'</text>'}
 var xs=rows.map(function(r,j){return '<text x="'+X(j).toFixed(1)+'" y="'+(H-8)+'" text-anchor="middle">'+esc(n>8?String(r[0]).slice(0,3):r[0])+'</text>'}).join(''),
 dots=pts.map(function(p,j){var xy=p.split(',');return '<circle cx="'+xy[0]+'" cy="'+xy[1]+'" r="4.5"><title>'+esc(rows[j][0]+': '+v[j])+'</title></circle>'}).join('');
 return '<section class="ovp">'+head+'<svg class="ovtc" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Tren komplain per bulan"><defs><linearGradient id="ovg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--bl);stop-opacity:.3"/><stop offset="1" style="stop-color:var(--bl);stop-opacity:.02"/></linearGradient></defs>'+g+xs+'<path d="'+ar+'" fill="url(#ovg)"/><path class="ln" pathLength="1" d="'+ln+'"/>'+dots+'</svg></section>'}
var OVC=['bl','or','gy','gr','rd'];
function ovStatus(b){var cs=b.charts.filter(function(x){return !(x.type=='trend'||/trend|bulan/i.test(x.t||''))}),c=cs.filter(function(x){return /status|posisi|progress/i.test(x.t||'')})[0]||cs[0],rows=c?c.rows.slice(0,5):[],m=Math.max.apply(null,rows.map(function(r){return +r[1]||0}).concat([1]));
 return '<section class="ovp"><h3><i class="fas fa-wrench"></i>'+(c&&!/status|posisi|progress/i.test(c.t||'')?esc(c.t):'Ringkasan Status Perbaikan')+'</h3>'+(rows.length?rows.map(function(r,i){return '<div class="sb"><span title="'+esc(r[0])+'">'+esc(r[0])+'</span><i class="trk"><u class="'+OVC[i%5]+'" style="width:'+Math.max(4,Math.round((+r[1]||0)/m*100))+'%"></u></i><b>'+esc(r[1])+'</b></div>'}).join(''):'<div class="soft" style="margin-top:14px">Belum ada data.</div>')+'</section>'}
function ovAkt(a,b,c){var L=[],src=[['komplain',a.recent.items,'bl'],['perbaikan',b.recent.items,'or'],['memo',c.recent.items,'gr']],i,j;
 for(i=0;i<3;i++)for(j=0;j<3;j++){var s=src[j],x=s[1][i];if(!x)continue;var p=String(x.m||'').split(' · '),t,w=p[0];
  if(s[0]=='komplain')t='Komplain baru dari '+(x.b||'-');else if(s[0]=='perbaikan'){t='Perbaikan '+(x.a||'')+(p[1]?' - '+p[1]:'');w=w.replace(/^Masuk /,'')}else t='Memo '+(p[1]||'baru')+' untuk '+(x.b||'-');
  L.push('<button type="button" class="ak" data-open data-k="'+s[0]+'" data-id="'+esc(x.id)+'"><i class="dot '+s[2]+'"></i><b>'+esc(x.id)+'</b><span>'+esc(t)+'</span><time>'+esc(w)+'</time></button>')}
 return '<section class="ovp"><h3><i class="fas fa-bolt"></i>Aktivitas Terbaru<button type="button" class="lh" data-notif>Lihat Semua <i class="fas fa-arrow-right"></i></button></h3><div class="akl">'+(L.slice(0,5).join('')||'<div class="soft">Belum ada aktivitas.</div>')+'</div></section>'}
function badge(t){t=String(t||'-');var c=/batal|cancel/i.test(t)?'rd':/selesai|terkirim|dikirim|diantar|sudah/i.test(t)?'gr':/sparepart|tunggu/i.test(t)?'gy':/proses|perbaikan|analisa/i.test(t)?'or':'bl';return '<span class="sbdg '+c+'">'+esc(t)+'</span>'}
function ovTbl(ic,judul,go,kepala,rows){return '<section class="ovp"><h3><i class="fas fa-'+ic+'"></i>'+judul+'<button type="button" class="lh" data-go="'+go+'">Lihat Semua <i class="fas fa-arrow-right"></i></button></h3><div class="ovx"><table class="ovtb"><thead><tr>'+kepala.map(function(h){return '<th>'+h+'</th>'}).join('')+'<th></th></tr></thead><tbody>'+(rows.join('')||'<tr><td colspan="'+(kepala.length+1)+'" class="soft">Belum ada data.</td></tr>')+'</tbody></table></div></section>'}
/* antrean kerja: yang belum selesai tampil paling atas */
var ANTRI=6,antre={};
function hariIni(){return new Date().toLocaleDateString('id-ID',{weekday:'long',day:'numeric',month:'long',year:'numeric'})}
function umur(n){return n==null?'-':n<=0?'hari ini':n+' hari'}
function qBaris(k,id,judul,ket,n,lama,tanda){return '<button type="button" class="qr" data-open data-k="'+k+'" data-id="'+esc(id)+'"><span class="qt"><b>'+esc(judul||'-')+'</b><small>'+esc(ket)+'</small></span><span class="qu'+(lama?' lama':'')+'"><b>'+umur(n)+'</b>'+(tanda?'<small>'+esc(tanda)+'</small>':'')+'</span></button>'}
function qKotak(k,judul,semua){var x=antre[k],h='<section class="ovp qk" data-q="'+k+'"><h3>'+judul+semua+'</h3>';
 if(!x)return h+'<div class="sk"></div><div class="sk"></div><div class="sk"></div></section>';
 if(x.err)return h+'<div class="state">'+esc(x.err)+'<br><button type="button" class="btn" data-retry>Coba lagi</button></div></section>';
 return h+'<p class="qn">'+x.angka.filter(function(a){return a[1]}).map(function(a){return '<span><b>'+a[1]+'</b> '+a[0]+'</span>'}).join('')+'</p><div>'+(x.baris.join('')||'<div class="state kosong beres">Tidak ada yang tertunda.</div>')+'</div>'+(x.total>x.baris.length?'<p class="qs">Menampilkan '+x.baris.length+' dari '+x.total+'.</p>':'')+'</section>'}
function qKomplain(){return qKotak('komplain','Komplain belum selesai','<button type="button" class="lh" data-todo>Buka To-do <i class="fas fa-arrow-right"></i></button>')}
function qPerbaikan(){return qKotak('perbaikan','Perbaikan belum selesai','<button type="button" class="lh" data-go="perbaikan">Lihat Semua <i class="fas fa-arrow-right"></i></button>')}
function susunKomplain(r){var semua=r.baru.concat(r.pr),b=function(x){var lama=x.umur!=null&&x.umur>r.hari;return qBaris('komplain',x.id,x.customer,[x.produk,x.keluhan].filter(Boolean).join(' · '),x.umur,lama,x.jadwal?'dijadwalkan':'')};
 return{total:semua.length,angka:[['baru (maks. '+r.hari+' hari)',r.baru.length],['PR lama',r.pr.length],['dijadwalkan ulang',r.nanti]],baris:semua.slice(0,ANTRI).map(b)}}
function susunPerbaikan(d){var semua=d.berjalan.concat(d.belumDiterima),b=function(x){return qBaris('perbaikan',x.token,x.customer,[x.produk,x.progress].filter(Boolean).join(' · '),x.hari,x.hari>14,'')};
 return{total:semua.length,angka:[['berjalan',d.berjalan.length],['belum diterima',d.belumDiterima.length],['lebih dari '+(d.hariAktif||90)+' hari',d.jumlahPerluCek],['ditahan (sparepart)',d.jumlahDitahan],['dari tahun sebelumnya',d.jumlahTerbawa]],baris:semua.slice(0,ANTRI).map(b)}}
/* dimuat terpisah agar angka dan grafik tidak menunggu; hasil sebelumnya tampil dulu */
function muatAntrean(my){
 function pasang(k,v){if(my!=S.dn)return;antre[k]=v;var el=$('dash').querySelector('[data-q="'+k+'"]');if(el)el.outerHTML=k=='komplain'?qKomplain():qPerbaikan()}
 function gagal(k){return function(e){pasang(k,{err:e.message})}}
 if(window.todoAntrean)todoAntrean().then(function(r){if(r)pasang('komplain',susunKomplain(r))}).catch(gagal('komplain'));
 api('daftarAktifTahun',[new Date().getFullYear(),'now']).then(function(d){pasang('perbaikan',susunPerbaikan(d))}).catch(gagal('perbaikan'))}

function ovHtml(a,b,c){
 var tk=trendOf(a),tm=trendOf(c),kt=cari(a,/total/i),ka=cari(a,/proses|berjalan|belum/i),kp=cari(b,/proses|berjalan/i),km=cari(c,/bulan|total/i),dk=delta(tk),dm=delta(tm),
 kpis='<div class="ovk">'+ovKpi('komplain','var(--bl)','Total Komplain',kt,dk==null?'':{p:dk})+ovKpi('komplain','var(--or)','Komplain Aktif',ka,'Perlu ditindaklanjuti')+ovKpi('perbaikan','var(--bl)','Perbaikan Berlangsung',kp,'Sedang dikerjakan')+ovKpi('memo','var(--gr)',/bulan/i.test(km[0])?'Memo Bulan Ini':'Memo Terbaru',km,dm==null?'':{p:dm,netral:1})+'</div>',
 kr=a.recent.items.slice(0,5).map(function(x){var p=String(x.m||'').split(' · ');return '<tr tabindex="0" data-open data-k="komplain" data-id="'+esc(x.id)+'"><td><b>'+esc(x.id)+'</b></td><td>'+esc(p[0])+'</td><td>'+esc(x.b)+'</td><td>'+esc(x.a)+'</td><td class="kel">'+esc(x.k||'-')+'</td><td>'+badge(!p[1]||/belum/i.test(p[1])?'Baru':p[1])+'</td><td class="aks"><i class="fas fa-ellipsis"></i></td></tr>'}),
 aktif=b.recent.items.filter(function(x){return !/selesai|terkirim|dikirim|batal/i.test(x.m||'')}),pr=(aktif.length?aktif:b.recent.items).slice(0,5).map(function(x){var p=String(x.m||'').split(' · ');return '<tr tabindex="0" data-open data-k="perbaikan" data-id="'+esc(x.id)+'"><td><b>'+esc(x.id)+'</b></td><td>'+esc(x.s||'-')+'</td><td>'+esc(x.b)+'</td><td>'+esc(x.a)+'</td><td>'+esc((p[0]||'').replace(/^Masuk /,''))+'</td><td>'+badge(p[1]||'-')+'</td><td class="aks"><i class="fas fa-ellipsis"></i></td></tr>'});
 return '<div class="ovh"><h1>'+esc(sapaan())+'</h1><p>'+esc(hariIni())+'. Pekerjaan yang belum selesai ada di bagian atas.</p></div><div class="ovq">'+qKomplain()+qPerbaikan()+'</div>'+kpis+'<div class="ovm">'+ovTrend(tk)+ovStatus(b)+ovAkt(a,b,c)+'</div><div class="ovt">'+
  ovTbl('comment-dots','Komplain Terbaru','komplain',['No. Komplain','Tanggal','Customer / RS','Produk','Keluhan','Status'],kr)+
  ovTbl('wrench','Perbaikan Terbaru','perbaikan',['No. Perbaikan','No. Seri','Customer','Produk','Tgl Masuk','Status'],pr)+'</div>'}

dash=function(){var my=++S.dn,keys=S.ov?KEYS:[S.k],o=S.ov;
 $('dash').innerHTML=o?'<div class="ovh"><div class="sk" style="width:340px;height:40px"></div></div><div class="ovq">'+'<div class="sk" style="height:320px"></div>'.repeat(2)+'</div><div class="ovk">'+'<div class="sk" style="height:96px"></div>'.repeat(4)+'</div>':'<div class="sum">'+'<div class="sk"></div>'.repeat(4)+'</div>';
 return Promise.all(keys.map(function(k){return api(K[k].dash)})).then(function(r){if(my!=S.dn)return;REG=[];var h;
  if(o)h=ovHtml(r[0],r[1],r[2]);
  else{var k=keys[0],d=r[0];h='<div class="sum">'+d.kpi.map(function(x){return kartu(k,x)}).join('')+'</div><div class="dg">'+d.charts.map(function(x){return grafik(k,x)}).join('')+terbaru(k,d.recent)+'</div>'}
  $('dash').innerHTML=h;if(o)muatAntrean(my)})
 .catch(function(e){if(my==S.dn)$('dash').innerHTML='<div class="card"><div class="state">'+esc(e.message)+'<br><button class="btn" data-retry>Coba lagi</button></div></div>'})};

$('dash').addEventListener('toggle',function(e){var el=e.target;if(!el.open||el.dataset.ok)return;el.dataset.ok=1;
 if(el.dataset.r!=null)isi(el);
 else if(el.dataset.k=='perbaikan'){var t=el.querySelector('.tl');api('detailInternal',[el.dataset.id]).then(function(d){t.innerHTML=pgSteps(progres(d))}).catch(function(x){t.textContent=x.message;delete el.dataset.ok})}},true);
$('dash').addEventListener('click',function(e){if(e.target.closest('[data-notif]')){e.stopPropagation();nOpen(true);return}
 if(e.target.closest('[data-todo]')){var m=document.querySelector('.tdb');if(m)m.click();return}var g=e.target.closest('[data-go]'),b=e.target.closest('[data-open]');
 if(g){S.ov=0;setTab(g.dataset.go,'d')}
 if(b){var d=b.closest('[data-id]');S.ov=0;App.open(d.dataset.k,d.dataset.id)}});

if(!$('app').hidden){if(/^#\/(komplain|perbaikan|memo)\//.test(location.hash)){S.ov=0;paint()}else{paint();if(S.v=='r')dash()}}

/* bagian bawah sidebar: hanya info versi (Pengaturan dan Profil ada di ikon gear) */
var bot=document.createElement('div');bot.className='sbot';
bot.innerHTML='<hr><div class="sver"><b>Elitech</b><small>Aftersales service</small><small>v1.0.0</small></div>';
nav.appendChild(bot);
function modal(t,body){var m=document.createElement('div'),prev=document.activeElement;m.className='mo';
 m.innerHTML='<div class="mb" role="dialog" aria-modal="true" aria-label="'+esc(t)+'" style="width:min(420px,94vw)"><h2>'+esc(t)+'</h2>'+body+'<div class="acts"><button type="button" class="btn" data-close>Tutup</button></div></div>';
 document.body.appendChild(m);m.cl=function(){m.remove();try{prev&&prev.focus()}catch(e){}};
 m.addEventListener('click',function(e){if(e.target==m||e.target.closest('[data-close]'))m.cl()});return m}
function profil(){var n=(sessionStorage.getItem('mkcs_nama')||'-').trim(),m=modal('Profil','<div class="prf"><span class="ib av">'+esc($('av').textContent)+'</span><div><b>'+esc(n)+'</b><small class="soft">Aftersales service · Elitech</small></div></div><div class="acts"><button type="button" class="btn" data-q><i class="fas fa-circle-question"></i> Pertanyaan keamanan</button><button type="button" class="btn" data-keluar><i class="fas fa-right-from-bracket"></i> Keluar</button></div>');
 m.querySelector('[data-keluar]').onclick=function(){m.cl();$('out').click()};m.querySelector('[data-q]').onclick=function(){m.cl();fSetQ()}}
function pengaturan(){var gelap=document.documentElement.dataset.theme=='dark',m=modal('Pengaturan','<div class="soft" style="margin-bottom:6px">Tema tampilan</div><div class="seg" style="margin:0 0 14px"><button type="button" data-t="light"'+(gelap?'':' class="on"')+'>Terang</button><button type="button" data-t="dark"'+(gelap?' class="on"':'')+'>Gelap</button></div><label class="chk"><input type="checkbox" data-mini'+($('app').classList.contains('mini')?' checked':'')+'> Ciutkan menu samping</label>');
 m.addEventListener('click',function(e){var b=e.target.closest('[data-t]');if(b){tema(b.dataset.t,1);[].forEach.call(m.querySelectorAll('[data-t]'),function(x){x.classList.toggle('on',x==b)})}});
 m.querySelector('[data-mini]').onchange=function(){br.querySelector('button').click()}}
window.profil=profil;

/* ganti tema: warna menyebar melingkar dari ikon tema */
var diam=matchMedia('(prefers-reduced-motion:reduce)'),EASE='cubic-bezier(.65,0,.35,1)';
$('th').onclick=function(){
 var h=document.documentElement,t=h.dataset.theme=='dark'?'light':'dark',btn=$('stb'),r=btn.getBoundingClientRect(),
  x=r.left+r.width/2,y=r.top+r.height/2,R=Math.hypot(Math.max(x,innerWidth-x),Math.max(y,innerHeight-y)),
  kf=['circle(0px at '+x+'px '+y+'px)','circle('+R+'px at '+x+'px '+y+'px)'];
 function ganti(){tema(t,1);btn.classList.remove('spin');void btn.offsetWidth;btn.classList.add('spin')}
 if(diam.matches){ganti();return}
 if(document.startViewTransition){h.classList.add('vt');var v=document.startViewTransition(ganti);
  v.ready.then(function(){h.animate({clipPath:kf},{duration:450,easing:EASE,pseudoElement:'::view-transition-new(root)'})});
  v.finished.finally(function(){h.classList.remove('vt')});return}
 var s=document.createElement('div');s.style.cssText='position:fixed;inset:0;z-index:9999;pointer-events:none;background:'+(t=='dark'?'#0b1020':'#F7F8FC');
 document.body.appendChild(s);
 s.animate({clipPath:kf},{duration:400,easing:EASE,fill:'forwards'}).onfinish=function(){ganti();s.animate({opacity:[1,0]},{duration:200,fill:'forwards'}).onfinish=function(){s.remove()}}};

})();
