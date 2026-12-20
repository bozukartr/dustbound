'use strict';
/* Açılış videosu: her açılışta ana menüden önce oynar; tuşla geçilir ve basılan tuş menüye sızmaz;
   sonuna kadar oynayınca menü kendiliğinden açılır; dosya yoksa menü doğrudan açılır; tarayıcı sesli
   oynatmayı engellerse video sessiz başlar. Sessiz oynatma da engellenirse menü açılır.
   Deneme videosu tarayıcıda MediaRecorder ile üretilir (gerçek dosya video/intro.mp4). */
module.exports = {
  name: 'Açılış videosu',
  timeout: 240000,
  async run(t) {
    // 1) deneme videosu üret (5 sn, hareketli tuval)
    const gen = await t.page({});
    const b64 = await gen.evaluate(async () => {
      const c = document.createElement('canvas'); c.width = 320; c.height = 180; const g = c.getContext('2d');
      const rec = new MediaRecorder(c.captureStream(30), { mimeType: 'video/webm' }), parts = [];
      rec.ondataavailable = (e) => parts.push(e.data);
      const done = new Promise(r => (rec.onstop = r));
      rec.start(100);
      const t0 = performance.now();
      await new Promise(res => { const f = () => { const k = (performance.now() - t0) / 5000; g.fillStyle = `hsl(${k * 300},60%,40%)`; g.fillRect(0, 0, 320, 180); g.fillStyle = '#fff'; g.fillRect(k * 300, 80, 20, 20); if (k < 1) requestAnimationFrame(f); else res(); }; f(); });
      rec.stop(); await done;
      const buf = await new Blob(parts, { type: 'video/webm' }).arrayBuffer();
      let s = ''; const u = new Uint8Array(buf); for (let i = 0; i < u.length; i++) s += String.fromCharCode(u[i]);
      return btoa(s);
    });
    t.ok(b64.length > 1000, 'deneme videosu üretildi', b64.length);
    const withVideo = (extra) => `(() => { const s = atob(${JSON.stringify(b64)}), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); window.__introSrc = URL.createObjectURL(new Blob([u], { type: 'video/webm' })); ${extra || ''} })();`;
    const open = async (init) => {
      const p = await t.page({ intro: true, init, wait: false });
      return p;
    };

    await t.step('açılışta video oynar, tuşla geçilir, tuş menüye sızmaz', async () => {
      const p = await open(withVideo());
      await p.waitForFunction(() => { const v = document.querySelector('#intro video'); return v && v.currentTime > 0.1; }, null, { timeout: 20000 });
      const r0 = await p.evaluate(() => ({ state: G.state, menu: !document.getElementById('mainmenu').classList.contains('hidden') }));
      t.ok(r0.state !== 'menu' && !r0.menu, 'video oynarken menü kapalı', r0);
      await p.keyboard.press('Enter');
      await p.waitForFunction(() => G.state === 'menu' && !document.getElementById('intro'), null, { timeout: 5000 });
      await t.sleep(400);
      t.ok(await p.evaluate(() => !document.querySelector('.modal.create')), 'Enter karakter ekranını açmadı (geçme tuşu menüye sızmadı)');
    });

    await t.step('video bitince menü kendiliğinden açılır', async () => {
      const p = await open(withVideo());
      await p.waitForFunction(() => document.querySelector('#intro video'), null, { timeout: 10000 });
      await p.waitForFunction(() => G.state === 'menu' && !document.getElementById('intro'), null, { timeout: 15000 });
      t.ok(true, 'menü açıldı');
    });

    await t.step('sesli oynatma engellendiğinde otomatik sessiz geçiş', async () => {
      const p = await open(withVideo(`
        const play = HTMLMediaElement.prototype.play;
        HTMLMediaElement.prototype.play = function() {
          if (this.tagName==='VIDEO' && !this.muted) return Promise.reject(new DOMException('engel','NotAllowedError'));
          return play.call(this);
        };`));
      await p.waitForFunction(() => {
        const v=document.querySelector('#intro video');
        return v && v.muted && v.currentTime>0.3 && !document.getElementById('fe-boot');
      }, null, {timeout:10000});
      t.ok(!await p.$('#intro-gate'),'tuş bekleme ekranı yok');
      await p.waitForFunction(() => G.state==='menu' && !document.getElementById('intro'), null, {timeout:15000});
    });

    await t.step('sessiz video da engellenirse doğrudan menüye geçilir', async () => {
      const p = await open(withVideo(`
        HTMLVideoElement.prototype.play = () => Promise.reject(new DOMException('engel','NotAllowedError'));`));
      await p.waitForFunction(() => G.state==='menu' && !document.querySelector('#intro, #fe-boot'), null, {timeout:5000});
      t.ok(await p.isVisible('#mainmenu'),'menü tuşa basmadan göründü');
    });

    await t.step('yavaş oyun dosyası beklenirken açılış ekranı görünür', async () => {
      let captured=false;
      const p=await t.page({before: async page=>{
        await page.route('**/js/world.js',async route=>{
          try {
            await page.locator('#fe-boot').waitFor({state:'visible',timeout:5000});
            captured=await page.locator('#fe-state').isVisible() &&
              await page.locator('#fe-boot').evaluate(el=>getComputedStyle(el).position==='fixed');
          } finally { await route.continue(); }
        });
      }});
      t.ok(captured,'yükleme ekranı koddan önce görünür');
      await p.waitForFunction(()=>!document.getElementById('fe-boot'));
    });

    await t.step('gerçek açılış videosu (video/intro.mp4, gerekirse WebM yedeği) oynar ve biter', async () => {
      const p = await open(null);
      await p.waitForFunction(() => { const v = document.querySelector('#intro video'); return v && v.currentTime > 0.5; }, null, { timeout: 20000 });
      const r = await p.evaluate(() => { const v = document.querySelector('#intro video'); return { src: v.currentSrc.split('/').pop(), w: v.videoWidth, h: v.videoHeight, d: v.duration }; });
      t.ok(/^intro\.(mp4|webm)$/.test(r.src) && r.w >= 1280 && r.h >= 720 && r.d > 3, 'video dosyası açıldı', r);
      await p.waitForFunction(() => G.state === 'menu' && !document.getElementById('intro'), null, { timeout: 20000 });
    });

    await t.step('video dosyası yoksa menü doğrudan açılır', async () => {
      const p = await open(`window.__introSrc = 'video/yok.mp4';`);
      await p.waitForFunction(() => G.state === 'menu' && !document.getElementById('intro'), null, { timeout: 10000 });
      t.ok(true, 'menü açıldı');
    });
  },
};
