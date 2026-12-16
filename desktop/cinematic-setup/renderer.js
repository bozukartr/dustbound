'use strict';const $=id=>document.getElementById(id);
const tr={setup:'/ KURULUM',edition:'WINDOWS SÜRÜMÜ',tag:'Sınırların ötesinde yeni bir hayat seni bekliyor.',prepare:'HAZIRLIK',title:"Frontier's End'i yükle",desc:'Oynamak için gereken her şey tek kurulumda. Ayrı tarayıcı gerekmez.',location:'Kurulum konumu',browse:'Gözat',saves:'● Mevcut oyun kayıtların korunur.',install:'Oyunu yükle',installing:'KURULUYOR',working:'Yeni hayatın hazırlanıyor',copying:'Oyun dosyaları ve dahili Chromium yükleniyor.',keep:'Kurulum tamamlanana kadar bu pencereyi açık tut.',complete:'TAMAMLANDI',ready:'Hikâyen burada başlıyor.',success:"Frontier's End oynamaya hazır.",play:'Oyunu başlat',finish:'Kurulumu kapat',offline:'ÇEVRİMDIŞI KURULUM · EK İNDİRME YOK',pause:'Arka planı durdur',resume:'Arka planı oynat'};
const en={};document.querySelectorAll('[data-i]').forEach(e=>en[e.dataset.i]=e.textContent);en.resume='Play background';
let lang='en',busy=false,paused=false;
function language(){document.documentElement.lang=lang;document.querySelectorAll('[data-i]').forEach(e=>{e.textContent=(lang==='tr'?tr:en)[e.dataset.i];});$('lang').textContent=lang==='tr'?'EN':'TR';$('motion').textContent=(lang==='tr'?tr:en)[paused?'resume':'pause'];}
function stage(n){['choose','working','done'].forEach((id,i)=>$(id).hidden=i!==n-1);[1,2,3].forEach(i=>$('s'+i).classList.toggle('active',i<=n));}
function error(e){$('error').textContent=e.message||String(e);$('error').hidden=false;}
$('lang').onclick=()=>{lang=lang==='tr'?'en':'tr';language();};$('min').onclick=()=>window.setup.window('min');$('close').onclick=$('finish').onclick=()=>window.setup.window('close');
$('motion').onclick=()=>{paused=!paused;if(paused)$('video').pause();else $('video').play().catch(()=>{});language();};
$('browse').onclick=async()=>{try{const d=await window.setup.browse($('dir').value);if(d)$('dir').value=d;}catch(e){error(e);}};
$('install').onclick=async()=>{if(busy)return;busy=true;$('close').disabled=true;$('error').hidden=true;stage(2);try{await window.setup.install($('dir').value);stage(3);}catch(e){stage(1);error(e);}finally{busy=false;$('close').disabled=false;}};
$('play').onclick=async()=>{try{await window.setup.launch();await window.setup.window('close');}catch(e){error(e);}};
window.setup.info().then(i=>{$('version').textContent='v'+i.version;$('dir').value=i.dir;lang=i.lang.toLowerCase().startsWith('tr')?'tr':'en';language();$('install').disabled=false;}).catch(error);
if(matchMedia('(prefers-reduced-motion: reduce)').matches){paused=true;$('video').pause();language();}