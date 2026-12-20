'use strict';
// Runs before the game scripts. No game or font dependencies.
(() => {
  const panel=document.getElementById('fe-boot');
  const bar=document.getElementById('fe-progress');
  const status=document.getElementById('fe-state');
  const retry=document.getElementById('fe-retry');
  const copy={
    tr:['Oyun yükleniyor','Oyun hazırlanıyor','Oyun yüklenemedi','Yeniden dene'],
    en:['Loading game','Starting game','Unable to load the game','Try again']
  };
  let lang, failed=false, leaving=false;
  function language(code) {
    lang=panel.lang=code==='tr'?'tr':'en';
    status.textContent=copy[lang][failed?2:0];
    retry.textContent=copy[lang][3];
  }
  let preference;
  try { preference=JSON.parse(localStorage.getItem('frontiersend_settings_v1'))?.lang; } catch {}
  language(preference || (/^tr\b/i.test(navigator.languages?.[0] || navigator.language)?'tr':'en'));
  const progress=n=>{ bar.style.transform='scaleX('+n+')'; };
  const fail=()=>{
    if(leaving || failed) return;
    failed=true;
    panel.dataset.failed='';
    status.textContent=copy[lang][2];
    stop();
  };
  // Use ordered milestones, not a timer. Demo builds omit some modules.
  const milestones=['util','data','fixed-world','systems','npcmind','npcacts','npcfeud',
    'develop','brawl','nav','hotel','billiards','fx','rope','game','models3d','view3d','main'];
  function resource(event) {
    const target=event.target;
    if(target.tagName==='SCRIPT') {
      const name=target.getAttribute('src') || '';
      if(!/^(js|lang|demo|demo3d)\//.test(name)) return;
      if(event.type==='error') return fail();
      const step=milestones.indexOf(name.slice(3,-3));
      if(step>=0) progress(.92*(step+1)/milestones.length);
    }
    if(target.tagName==='LINK' && target.hasAttribute('data-fe-style')) {
      if(event.type==='load') target.media='all';
      else if(target.getAttribute('href')==='css/style.css') fail();
    }
  }
  function stop() {
    document.removeEventListener('load',resource,true);
    document.removeEventListener('error',resource,true);
    window.removeEventListener('error',scriptError);
  }
  function scriptError(e) {
    if(e.filename && /\/(?:js|lang|demo|demo3d)\/[^/]+\.js(?:[?#].*)?$/.test(e.filename)) fail();
  }
  document.addEventListener('load',resource,true);
  document.addEventListener('error',resource,true);
  window.addEventListener('error',scriptError);
  window.FrontierBoot={
    get failed(){ return failed; },
    prepare(code){
      language(code);
      status.textContent=copy[lang][1];
      progress(.97);
    },
    reveal(){
      if(failed || leaving) return;
      leaving=true;
      stop();
      progress(1);
      panel.dataset.leaving='';
      panel.setAttribute('aria-hidden','true');
      setTimeout(()=>panel.remove(),400);
    }
  };
})();
