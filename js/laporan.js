(function(){
var BLN=['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'],D=null,el=null,no=0;
var KOL={komplain:[['No','no'],['Token','token'],['Tgl komplain','tgl'],['Customer','customer'],['Produk','produk'],['No seri','noSeri'],['PIC','pic'],['Status unit','statusUnit'],['Kategori','kategori'],['Keluhan','keluhan'],['Penanganan','penanganan'],['Barang pengganti','pengganti'],['Tgl kirim','tglKirim'],['Ditujukan','ditujukan'],['Distributor','distributor'],['Kecepatan','kecepatan'],['Status','status']],
 perbaikan:[['No','no'],['Token','token'],['Produk','produk'],['No seri','noSeri'],['PIC','pic'],['Customer','customer'],['Tgl masuk','tglMasuk'],['Keluhan','keluhan'],['Analisa','analisa'],['Keputusan','keputusan'],['Tindakan','tindakan'],['Sparepart','sparepart'],['Tgl mulai','tglMulai'],['Tgl selesai','tglSelesai'],['Tgl kirim','tglKirim'],['Case','case'],['Status','status']]};
function hitung(a,f){var p={};a.forEach(function(x){var n=String(x[f]||'-').trim();p[n]=(p[n]||0)+1});
 return Object.keys(p).map(function(n){return{nama:n,jumlah:p[n]}}).sort(function(x,y){return y.jumlah-x.jumlah}).slice(0,10)}
function hari(s){var m=/(\d+)\/(\d+)\/(\d{4})/.exec(s);return m?Date.UTC(+m[3],m[2]-1,+m[1])/864e5:null}
/* satu bentuk data untuk kedua modul */
function ambil(k,per,th){
 var q=per[0]=='Q',i=+per.slice(1),label=(q?'Kuartal '+(i+1):BLN[i])+' '+th;
 var bl=q?[i*3,i*3+1,i*3+2]:[i],kp=k=='komplain';
 var janji=kp?api('laporanKomplain',[per,th]):Promise.all(bl.map(function(m){return api('getMonthlyReportData',[m,th]).then(function(d){if(d.success)return d.detail.map(function(x){var t=/^(\d+)\/(\d+)/.exec(x.tglMasuk);x.bulan=m;x.minggu=t?Math.ceil(t[1]/7):1;return x});if(/Tidak ada data/.test(d.message))return[];throw new Error(d.message)})})).then(function(r){return[].concat.apply([],r)});
 return janji.then(function(a){
  var n=function(s){return a.filter(function(x){return x.status==s}).length},jml=0,c=0,lain=kp?'BARU':'CANCEL';
  a.forEach(function(x,j){x.no=j+1;var h=null;
   if(kp){var v=parseFloat(String(x.kecepatan).replace(',','.'));if(!isNaN(v))h=v}
   else{var p=hari(x.tglMasuk),s=hari(x.tglSelesai);if(x.status=='SELESAI'&&p!=null&&s!=null)h=s-p}
   if(h!=null){jml+=h;c++}});
  var kel=kp?'kategori':'keluhan',unik=function(f){return new Set(a.map(function(x){return x[f]})).size},
   trend=q?bl.map(function(m){return{nama:BLN[m],jumlah:a.filter(function(x){return x.bulan==m}).length}}):[1,2,3,4,5].map(function(w){return{nama:'Minggu '+w,jumlah:a.filter(function(x){return x.minggu==w}).length}}).filter(function(x){return x.jumlah});
  return{label:label,detail:a,total:a.length,selesai:n('SELESAI'),proses:n('PROSES'),lain:[kp?'Baru':'Cancel',n(lain)],rata:c?(jml/c).toFixed(1):0,produk:hitung(a,'produk'),keluhan:hitung(a,kel),trend:trend,uProduk:unik('produk'),uKeluhan:unik(kel)}})}
function pct(n){return D.total?(n/D.total*100).toFixed(1)+'%':'0%'}
function kpi(){return[['Total',D.total,'unit/kasus'],['Selesai',D.selesai,pct(D.selesai)],['Dalam proses',D.proses,pct(D.proses)],[D.lain[0],D.lain[1],pct(D.lain[1])],['Rata-rata penanganan',D.rata,'hari']]}
function tabel(judul,kepala,a){return '<section><h3>'+judul+'</h3><table class="top"><tr><th>No</th><th>'+kepala+'</th><th>Jml</th><th>%</th></tr>'+a.map(function(x,i){return '<tr><td>'+(i+1)+'</td><td>'+esc(x.nama)+'</td><td>'+x.jumlah+'</td><td>'+pct(x.jumlah)+'</td></tr>'}).join('')+'</table></section>'}
function ringkas(){return[['Total data',D.total+' unit'],['Produk variasi',D.uProduk+' jenis'],['Keluhan variasi',D.uKeluhan+' jenis'],['Rata-rata',D.rata+' hari'],['Kinerja',pct(D.selesai)],['Outstanding',D.proses+' unit']]}
function render(k){var c=KOL[k];
 el.querySelector('.isi').innerHTML='<header><div><h1>PT Sinko Prima Alloy</h1><p>Laporan '+k+'</p></div><div><h2>'+esc(D.label)+'</h2><p>Dicetak '+new Date().toLocaleString('id-ID')+'</p></div></header>'+
 '<div class="lk">'+kpi().map(function(x){return '<div><p>'+x[0]+'</p><strong>'+esc(x[1])+'</strong><p>'+x[2]+'</p></div>'}).join('')+'</div>'+
 '<div class="l2">'+tabel('10 produk terbanyak','Produk',D.produk)+tabel('10 keluhan terbanyak',k=='komplain'?'Kategori':'Keluhan',D.keluhan)+'</div>'+tabel('Tren periode','Periode',D.trend)+
 '<section><h3>Detail data '+k+' ('+D.detail.length+')</h3><div class="lt2"><table class="det"><tr>'+c.map(function(x){return '<th>'+x[0]+'</th>'}).join('')+'</tr>'+D.detail.map(function(r){return '<tr class="s-'+esc(r.status)+'">'+c.map(function(x){return '<td>'+esc(r[x[1]])+'</td>'}).join('')+'</tr>'}).join('')+'</table></div></section>'+
 '<section><h3>Ringkasan eksekutif</h3><table class="top">'+ringkas().map(function(x){return '<tr><th>'+x[0]+'</th><td>'+esc(x[1])+'</td></tr>'}).join('')+'</table></section>'}
function muat(){var my=++no,k=el.querySelector('[name=k]').value,per=el.querySelector('[name=p]').value,th=+el.querySelector('[name=t]').value,box=el.querySelector('.isi');D=null;
 box.innerHTML='<div class="sk"></div><div class="sk"></div>';
 ambil(k,per,th).then(function(d){if(my!=no)return;D=d;render(k)}).catch(function(e){if(my==no)box.innerHTML='<p>'+esc(e.message)+'</p>'})}
function excel(){if(!D)return toast('Tunggu laporan selesai dimuat');var k=el.querySelector('[name=k]').value;
 function tulis(){var X=window.XLSX,w=X.utils.book_new(),c=KOL[k],
  ring=[['PT Sinko Prima Alloy'],['Laporan '+k,D.label],[]].concat(kpi(),[[],['Produk','Jumlah']],D.produk.map(function(x){return[x.nama,x.jumlah]}),[[],['Keluhan / kategori','Jumlah']],D.keluhan.map(function(x){return[x.nama,x.jumlah]}),[[],['Tren','Jumlah']],D.trend.map(function(x){return[x.nama,x.jumlah]})),
  det=[c.map(function(x){return x[0]})].concat(D.detail.map(function(r){return c.map(function(x){return r[x[1]]==null?'':r[x[1]]})}));
  [['Ringkasan',ring,[34,22,14]],['Detail',det,[5,22,20,20,14,30,14,30,30,18,30,30,14,14,14,12,12]]].forEach(function(s){var ws=X.utils.aoa_to_sheet(s[1]);ws['!cols']=s[2].map(function(n){return{wch:n}});X.utils.book_append_sheet(w,ws,s[0])});
  X.writeFile(w,'Laporan '+k+' '+D.label+'.xlsx')}
 if(window.XLSX)return tulis();
 var s=document.createElement('script');s.src='https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';s.onload=tulis;s.onerror=function(){toast('Gagal memuat pembuat Excel')};document.head.appendChild(s)}
function tutup(){if(el)el.remove();el=null}
window.bukaLaporan=function(k,bulan){tutup();var now=new Date(),y=now.getFullYear();
 el=document.createElement('div');el.id='lap';
 var o=function(v,t,s){return '<option value="'+v+'"'+(s?' selected':'')+'>'+t+'</option>'},m=bulan==null?now.getMonth():bulan,th='';
 for(var t=y;t>=2020;t--)th+=o(t,t);
 el.innerHTML='<nav><select name="k">'+o('komplain','Komplain',k!='perbaikan')+o('perbaikan','Perbaikan',k=='perbaikan')+'</select><select name="p">'+BLN.map(function(n,i){return o('M'+i,n,i==m)}).join('')+[0,1,2,3].map(function(i){return o('Q'+i,'Kuartal '+(i+1))}).join('')+'</select><select name="t">'+th+'</select><button class="btn p" data-a="pdf">Simpan PDF</button><button class="btn" data-a="xls">Export Excel</button><button class="btn" data-a="x">Tutup</button></nav><div class="isi"></div>';
 document.body.appendChild(el);
 el.addEventListener('change',muat);
 el.addEventListener('click',function(e){var a=e.target.dataset.a;if(a=='x')tutup();if(a=='xls')excel();if(a=='pdf'){if(D)window.print();else toast('Tunggu laporan selesai dimuat')}});
 muat()};
var b=document.createElement('button');b.type='button';b.className='lapb';b.innerHTML='<i class="fas fa-file-export"></i> Laporan';
b.onclick=function(){bukaLaporan(S.k)};$('tabs').insertBefore(b,$('seg'));
$('out').addEventListener('click',tutup);
$('dash').addEventListener('click',function(e){var x=e.target.closest('[data-lap]');if(x){var p=x.dataset.lap.split('|');bukaLaporan(p[0],+p[1])}});
})();
