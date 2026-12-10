/* ===== Elitech bear: pengatur state + prioritas. Muat SETELAH login.js. =====
   Hanya mengatur #bear[data-s] (idle/watching/cover/peek/laugh/celebrate). Tidak menyentuh login, API, atau sesi.
   Prioritas: 1 celebrate > 2 laugh > 3 cover/peek > 4 watching > 5 idle.
   State dihitung ulang dari kondisi yang sedang aktif, jadi setelah state prioritas tinggi selesai, bear otomatis kembali ke state yang tepat. */
(function(){
 var bear=document.getElementById('bear');if(!bear)return;
 var $=function(i){return document.getElementById(i)},
  ln=$('ln'),lp=$('lp'),le=$('le'),eye=$('eye'),login=$('login'),pwBox=document.querySelector('.lg-i.pw');
 var LAUGH_MS=2300,CELEB_MS=2600,IDLE_DELAY=160;

 /* 1. pastikan pose watching ada (disisipkan setelah pose peek bila belum ada di HTML) */
 if(!bear.querySelector('.mb-pz[data-p=watching]')){
  var peek=bear.querySelector('.mb-pz[data-p=peek]'),im=document.createElement('img');
  im.className='mb-l mb-pz';im.setAttribute('data-p','watching');im.alt='';im.src='assets/bear/poses/watching.webp';
  if(peek&&peek.parentNode)peek.parentNode.insertBefore(im,peek.nextSibling)
 }
 /* 2. decode semua pose di awal supaya kemunculan pertama tidak berkedip */
 [].forEach.call(bear.querySelectorAll('.mb-pz'),function(i){if(i.decode)i.decode().catch(function(){})});

 var F={name:false,pw:false},H={laugh:0,celebrate:0},T={},mine='',idleT=0;

 function want(){
  if(H.celebrate)return 'celebrate';
  if(H.laugh)return 'laugh';
  if(F.pw)return lp.type==='text'?'peek':'cover';
  if(F.name)return 'watching';
  return 'idle'}
 function set(s){mine=s;if(bear.dataset.s!==s)bear.dataset.s=s}
 function apply(){
  var w=want();clearTimeout(idleT);
  /* jeda kecil sebelum idle agar perpindahan Nama -> Password tidak sempat kembali ke idle */
  if(w==='idle'&&mine&&mine!=='idle'){idleT=setTimeout(function(){set(want())},IDLE_DELAY);return}
  set(w)}
 function hold(k,ms){
  if(H[k])return;H[k]=1;clearTimeout(T[k]);
  T[k]=setTimeout(function(){H[k]=0;apply()},ms);apply()}
 function focusState(){
  var a=document.activeElement;
  F.name=a===ln;
  F.pw=a===lp||a===eye||!!(pwBox&&a&&pwBox.contains(a))}

 /* fokus dan mengetik */
 document.addEventListener('focusin',function(){focusState();apply()});
 document.addEventListener('focusout',function(){setTimeout(function(){focusState();apply()},0)});
 if(ln)ln.addEventListener('input',function(){F.name=true;apply()});

 /* tombol mata: pertahankan fokus di kolom password agar pose cover/peek tidak putus */
 if(eye)eye.addEventListener('mousedown',function(e){e.preventDefault();if(document.activeElement!==lp){lp.focus({preventScroll:true})}});
 if(eye)eye.addEventListener('click',function(){setTimeout(apply,0)});
 if(lp)new MutationObserver(apply).observe(lp,{attributes:true,attributeFilter:['type']});

 /* login gagal -> laugh (pesan error muncul di #le) */
 if(le)new MutationObserver(function(){
  if(le.classList.contains('bad')&&le.textContent.trim())hold('laugh',LAUGH_MS)
 }).observe(le,{attributes:true,attributeFilter:['class'],childList:true,characterData:true,subtree:true});

 /* login berhasil -> celebrate (#login mendapat class "out") */
 if(login)new MutationObserver(function(){
  if(login.classList.contains('out'))hold('celebrate',CELEB_MS)
 }).observe(login,{attributes:true,attributeFilter:['class']});

 /* state yang di-set pihak lain (mis. login.js): laugh/celebrate diterima sebagai override berdurasi, selain itu dikembalikan sesuai prioritas */
 new MutationObserver(function(){
  var v=bear.dataset.s;if(v===mine)return;
  if(v==='laugh'||v==='celebrate'){hold(v,v==='laugh'?LAUGH_MS:CELEB_MS);if(bear.dataset.s!==mine)set(want())}
  else set(want())
 }).observe(bear,{attributes:true,attributeFilter:['data-s']});

 focusState();set(want());
})();
