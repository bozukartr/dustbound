'use strict';
// Show the first playable intro automatically. A browser can reject audible
// playback even after canplay. Try muted once, then go straight to the menu.
const Intro = {
  SRC: ['video/intro.mp4','video/intro.webm'],
  play(done, ready = () => {}) {
    if (window.__testNoIntro) { done(); return; }
    const sources = window.__introSrc ? [window.__introSrc] : this.SRC.slice();
    const root = document.createElement('div');
    root.id = 'intro';
    root.setAttribute('style','position:fixed;inset:0;z-index:900;background:#080808;cursor:none;transition:opacity .4s');
    const v = document.createElement('video');
    v.setAttribute('playsinline','');
    v.setAttribute('style','display:block;width:100%;height:100%;object-fit:contain');
    v.preload = 'auto';
    root.appendChild(v);
    document.body.appendChild(root);

    let state='loading', attempt=0, raf=0, padPrev=true, timer;
    const dispose=()=>{
      v.removeAttribute('src');
      v.load();
      root.remove();
    };
    function end() {
      if (state==='ended') return;
      const visible=state==='playing';
      state='ended';
      clearTimeout(timer);
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown',skip,true);
      window.removeEventListener('pointerdown',skip,true);
      v.pause();
      if (!visible) dispose();
      done();
      // Keep the last frame over the menu until it has been drawn.
      if (visible) {
        root.style.opacity='0';
        setTimeout(dispose,430);
      }
    }
    function skip(e) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.repeat) return;
      try { Audio_.unlock(); } catch {}
      end();
    }
    window.addEventListener('keydown',skip,true);
    window.addEventListener('pointerdown',skip,true);
    function poll() {
      let any=false;
      try {
        for(const pad of navigator.getGamepads?.() || [])
          if (pad && pad.buttons.some(b=>b.pressed)) any=true;
      } catch {}
      if (any && !padPrev) return end();
      padPrev=any;
      raf=requestAnimationFrame(poll);
    }
    raf=requestAnimationFrame(poll);
    function next() {
      if(state==='ended') return;
      if(state==='playing' || !sources.length) return end();
      attempt++;
      state='loading';
      v.src=sources.shift();
      v.load();
    }
    async function start() {
      if(state!=='loading') return;
      state='starting';
      const id=attempt;
      try {
        try { await v.play(); }
        catch(e) {
          if(id!==attempt || state!=='starting') return;
          if(e?.name!=='NotAllowedError') return next();
          v.muted=true;
          await v.play();
        }
      } catch {
        if(id===attempt && state==='starting') end();
        return;
      }
      if(id!==attempt || state!=='starting') return;
      clearTimeout(timer);
      state='playing';
      ready();
    }
    v.addEventListener('canplay',start);
    v.addEventListener('error',next);
    v.addEventListener('ended',end);
    // A missing file, stalled network or unresolved play() must never trap
    // the player on the splash screen or on a frozen movie.
    timer=setTimeout(end,8000);
    v.addEventListener('waiting',()=>{
      if(state==='playing') { clearTimeout(timer); timer=setTimeout(end,8000); }
    });
    v.addEventListener('playing',()=>{ if(state==='playing') clearTimeout(timer); });
    next();
  }
};
