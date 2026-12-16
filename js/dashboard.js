(function(){
var KEYS=['komplain','perbaikan','memo'],REG=[],oTab=setTab,oView=setView;
K.komplain.c='#204794';K.perbaikan.c='#F59E0B';K.memo.c='#4285D4';
S.ov=1;
var nav=$('tabs'),ov=document.createElement('button'),br=document.createElement('div');
ov.className='ovb';ov.innerHTML='<i class="fas fa-table-cells-large"></i>Overview';
br.className='sbrand';br.innerHTML='<span>Meja Kerja CS</span><button type="button" aria-label="Ciutkan menu"><i class="fas fa-bars"></i></button>';
nav.prepend(br,ov);
br.querySelector('button').onclick=function(){ls('mkcs_mini',$('app').classList.toggle('mini')?'1':'')};
if(ls('mkcs_mini'))$('app').classList.add('mini');
function paint(){ov.classList.toggle('on',!!S.ov);[].forEach.call(nav.querySelectorAll('.tab'),function(t){t.classList.toggle('on',!S.ov&&t.dataset.k==S.k)});$('seg').hidden=!!S.ov}
setView=function(v){if(v=='d')S.ov=0;var p=oView(v);paint();return p};
setTab=function(k,v){if(v=='d')S.ov=0;var p=oTab(k,v);paint();return p};
nav.addEventListener('click',function(e){var t=e.target.closest('.tab'),o=e.target.closest('.ovb');if(!t&&!o)return;e.stopPropagation();S.ov=o?1:0;setTab(o?S.k:t.dataset.k,'r')},true);

/* isi dropdown */
function item(k,x){return '<details class="dd di" data-k="'+k+'" data-id="'+esc(x.id)+'"><summary><span><b>'+esc(x.a||'-')+'</b><small>'+esc(x.b)+' · '+esc(x.m)+'</small></span></summary><div><p>'+esc(x.k||'Tidak ada keterangan.')+'</p><small>'+esc([x.s,x.id].filter(Boolean).join(' · '))+'</small><div class="tl"></div><div class="acts"><button type="button" class="btn p" data-open>Buka rincian lengkap</button></div></div></details>'}
function isi(el){var c=REG[+el.dataset.r],b=el.querySelector('.bd'),k=c.k;
 b.innerHTML='<div class="sk"></div>';
 api('dashRincian',[k,c.bagian,c.label]).then(function(r){
  b.innerHTML='<small class="soft">'+r.total+' data'+(r.total>r.items.length?' (tampil '+r.items.length+')':'')+'</small>'+(r.items.map(function(x){return item(k,x)}).join('')||'<div class="state">Tidak ada data.</div>')+'<div class="acts"><button type="button" class="btn" data-go="'+k+'">Buka tab Data</button></div>'})
 .catch(function(e){b.innerHTML='<div class="state">'+esc(e.message)+'</div>';delete el.dataset.ok})}
function reg(k,bagian,label){return REG.push({k:k,bagian:bagian,label:label})-1}
function kartu(k,x,judul){return '<details class="dd sc" data-r="'+reg(k,'kpi',x[0])+'"><summary><span><small>'+esc(judul||x[0])+'</small><b>'+esc(x[1])+'</b></span></summary><div class="bd"></div></details>'}
function grafik(k,c){var old=S.k;S.k=k;var m=Math.max.apply(null,c.rows.map(function(r){return r[1]}).concat([1])),
 isTrend=c.type=='trend'||/trend|per bulan|bulanan/i.test(c.t||''),top=isTrend?trend(c).replace('card wide','card'):'';S.k=old;
 var rows=c.rows.map(function(r){return '<details class="dd di bdd" data-r="'+reg(k,c.t,String(r[0]))+'"><summary><div class="br"><span>'+esc(r[0])+'</span><div class="tr"><div class="fl" style="width:'+Math.round(r[1]/m*100)+'%;background:'+K[k].c+'"></div></div><b>'+r[1]+'</b></div></summary><div class="bd"></div></details>'}).join('')||'<div class="soft">Belum ada data.</div>';
 return isTrend?'<div>'+top+'<div class="card"><h3>Rincian '+esc(c.t)+'</h3>'+rows+'</div></div>':'<div class="card"><h3>'+esc(c.t)+'</h3>'+rows+'</div>'}
function terbaru(k,r){return '<div class="card"><h3>'+esc(r.t)+'</h3>'+(r.items.map(function(x){return item(k,x)}).join('')||'<div class="soft">Belum ada data.</div>')+'</div>'}
function cari(d,re){return d.kpi.filter(function(x){return re.test(x[0])})[0]||d.kpi[0]}

dash=function(){var my=++S.dn,keys=S.ov?KEYS:[S.k],o=S.ov;
 $('dash').innerHTML='<div class="sum">'+'<div class="sk"></div>'.repeat(4)+'</div>';
 return Promise.all(keys.map(function(k){return api(K[k].dash)})).then(function(r){if(my!=S.dn)return;REG=[];var h;
  if(o){var a=r[0],b=r[1],c=r[2],st=b.charts.filter(function(x){return !/trend|bulan/i.test(x.t||'')})[0],tr=a.charts.filter(function(x){return x.type=='trend'||/trend|bulan/i.test(x.t||'')})[0];
   h='<p class="soft" style="margin-bottom:12px">'+new Date().toLocaleDateString('id-ID',{weekday:'long',day:'numeric',month:'long',year:'numeric'})+'</p><div class="sum">'+
    kartu('komplain',cari(a,/total/i),'Total komplain')+kartu('komplain',cari(a,/proses|berjalan|belum/i))+kartu('perbaikan',cari(b,/proses|berjalan/i))+kartu('memo',cari(c,/bulan|total/i))+
    '</div><div class="dg">'+(tr?grafik('komplain',tr):'')+(st?grafik('perbaikan',st):'')+terbaru('komplain',a.recent)+terbaru('perbaikan',b.recent)+terbaru('memo',c.recent)+'</div>'}
  else{var k=keys[0],d=r[0];h='<div class="sum">'+d.kpi.map(function(x){return kartu(k,x)}).join('')+'</div><div class="dg">'+d.charts.map(function(x){return grafik(k,x)}).join('')+terbaru(k,d.recent)+'</div>'}
  $('dash').innerHTML=h})
 .catch(function(e){if(my==S.dn)$('dash').innerHTML='<div class="card"><div class="state">'+esc(e.message)+'<br><button class="btn" data-retry>Coba lagi</button></div></div>'})};

$('dash').addEventListener('toggle',function(e){var el=e.target;if(!el.open||el.dataset.ok)return;el.dataset.ok=1;
 if(el.dataset.r!=null)isi(el);
 else if(el.dataset.k=='perbaikan'){var t=el.querySelector('.tl');api('detailInternal',[el.dataset.id]).then(function(d){t.innerHTML=pgSteps(progres(d))}).catch(function(x){t.textContent=x.message;delete el.dataset.ok})}},true);
$('dash').addEventListener('click',function(e){var g=e.target.closest('[data-go]'),b=e.target.closest('[data-open]');
 if(g){S.ov=0;setTab(g.dataset.go,'d')}
 if(b){var d=b.closest('[data-id]');S.ov=0;App.open(d.dataset.k,d.dataset.id)}});

if(!$('app').hidden){if(/^#\/(komplain|perbaikan|memo)\//.test(location.hash)){S.ov=0;paint()}else{paint();if(S.v=='r')dash()}}

/* ganti tema: warna menyebar melingkar dari ikon tema */
var diam=matchMedia('(prefers-reduced-motion:reduce)'),EASE='cubic-bezier(.65,0,.35,1)';
$('th').onclick=function(){
 var h=document.documentElement,t=h.dataset.theme=='dark'?'light':'dark',btn=this,r=btn.getBoundingClientRect(),
  x=r.left+r.width/2,y=r.top+r.height/2,R=Math.hypot(Math.max(x,innerWidth-x),Math.max(y,innerHeight-y)),
  kf=['circle(0px at '+x+'px '+y+'px)','circle('+R+'px at '+x+'px '+y+'px)'];
 function ganti(){tema(t,1);btn.classList.remove('spin');void btn.offsetWidth;btn.classList.add('spin')}
 if(diam.matches){ganti();return}
 if(document.startViewTransition){h.classList.add('vt');var v=document.startViewTransition(ganti);
  v.ready.then(function(){h.animate({clipPath:kf},{duration:1200,easing:EASE,pseudoElement:'::view-transition-new(root)'})});
  v.finished.finally(function(){h.classList.remove('vt')});return}
 var s=document.createElement('div');s.style.cssText='position:fixed;inset:0;z-index:9999;pointer-events:none;background:'+(t=='dark'?'#0b1020':'#F7F8FC');
 document.body.appendChild(s);
 s.animate({clipPath:kf},{duration:1000,easing:EASE,fill:'forwards'}).onfinish=function(){ganti();s.animate({opacity:[1,0]},{duration:600,fill:'forwards'}).onfinish=function(){s.remove()}}};

/* dropdown buka dan tutup 1 detik */
document.addEventListener('click',function(e){
 var sm=e.target.closest('summary');if(!sm||!sm.closest('#app')||diam.matches)return;
 var d=sm.parentNode;e.preventDefault();if(d.dataset.gerak)return;d.dataset.gerak=1;
 var buka=!d.open,awal=d.offsetHeight;
 if(buka)d.open=true;
 var akhir=buka?d.offsetHeight:sm.offsetHeight+(awal-sm.offsetHeight>0?d.offsetHeight-d.clientHeight+parseFloat(getComputedStyle(d).paddingTop)+parseFloat(getComputedStyle(d).paddingBottom):0);
 d.style.overflow='hidden';
 d.animate({height:[awal+'px',akhir+'px']},{duration:1000,easing:EASE}).onfinish=function(){if(!buka)d.open=false;d.style.overflow='';delete d.dataset.gerak}});
})();
