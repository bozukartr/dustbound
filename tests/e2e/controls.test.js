'use strict';
/* Oyun kolu, silah çarkı, ata binme animasyonu, genişletilmiş radar */
const PAD = () => {
  const pad = { id: 'DualSense Wireless Controller (STANDARD GAMEPAD)', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 18 }, () => ({ pressed: false, value: 0 })), vibrationActuator: { playEffect: () => Promise.resolve() } };
  window.__pad = pad; window.__padOn = true;
  navigator.getGamepads = () => (window.__padOn ? [pad] : []);
  window.__press = (i, v = 1) => { pad.buttons[i].pressed = v > 0; pad.buttons[i].value = v; };
};
module.exports = {
  name: 'Kontroller: oyun kolu, çark, binme',
  async run(t) {
    const p = await t.page({ init: PAD });
    // kol her karede bir okunur: basış ve bırakış en az iki kare sürer (yük altında kare 90 ms'den uzun sürebilir)
    const frames = (n) => p.evaluate((n) => new Promise(res => { const f0 = G.fno || 0, k = () => ((G.fno || 0) - f0 >= n ? res() : requestAnimationFrame(k)); requestAnimationFrame(k); }), n);
    const tap = async (i, ms = 90) => { await p.evaluate(i => __press(i, 1), i); await t.sleep(ms); await frames(2); await p.evaluate(i => __press(i, 0), i); await t.sleep(150); await frames(2); };
    // oyun saatiyle bekleme: yük altında oyun saati gerçek zamandan yavaş akar
    const waitG = async (sec) => { const t0 = await p.evaluate(() => G.t); await p.waitForFunction((a) => G.t - a.t0 >= a.sec, { t0, sec }, { timeout: sec * 8000 + 4000 }).catch(() => {}); };
    const until = (f, arg) => p.waitForFunction(f, arg, { timeout: 10000 }).catch(() => {});
    await t.step('kolla menüde gezinip yeni oyun başlatılır', async () => {
      await t.sleep(400);
      await tap(13); await tap(12);
      t.eq(await p.evaluate(() => UI.top().focusEl.dataset.id), 'new', 'D-pad ile odak');
      await tap(0); await until(() => !!document.querySelector('.create'));
      t.ok(await p.evaluate(() => !!document.querySelector('.create')), 'X karakter ekranını açmalı');
      t.eq(await p.evaluate(() => Input.device), 'pad', 'giriş cihazı kol olmalı');
      await p.evaluate(() => { for (let k = 0; k < 8 && document.querySelector('#cr-go'); k++) document.querySelector('#cr-go').click(); });
      await p.waitForFunction(() => G.state === 'play', null, { timeout: 150000 }); await t.sleep(600);
      await p.evaluate(() => UI.el.help.classList.add('hidden'));
      await t.helpers(p);
    });
    await t.step('sol analogla yürüme, L2+R2 ile ateş', async () => {
      const x0 = await p.evaluate(() => G.player.x);
      await p.evaluate(() => { __pad.axes[0] = 1; }); await waitG(0.7); await p.evaluate(() => { __pad.axes[0] = 0; });
      t.ok((await p.evaluate(() => G.player.x)) - x0 > 20, 'analogla yürümeli');
      await p.evaluate(() => { const P = G.player; P.giveWeapon('cattleman', true); P.weapon = 'cattleman'; P.clip.cattleman = 6; __pad.axes[2] = 1; __press(6, 1); });
      await until(() => G.player.aiming); await tap(7);
      await until(() => G.player.clip.cattleman < 6);
      const r = await p.evaluate(() => ({ aiming: G.player.aiming, clip: G.player.clip.cattleman }));
      await p.evaluate(() => { __pad.axes[2] = 0; __press(6, 0); });
      t.ok(r.aiming, 'L2 nişan almalı'); t.eq(r.clip, 5, 'R2 bir mermi atmalı');
    });
    await t.step('L1 silah çarkı: sağ analogla seçilir, ikinci basışta kuşanılır', async () => {
      await t.sleep(400);
      await p.evaluate(() => { const P = G.player; P.giveWeapon('schofield', true); P.addItem('bread', 3, true); __press(4, 1); __pad.axes[2] = 1; __pad.axes[3] = 0; });
      await until(() => G.wheelOpen); await frames(3);
      t.ok(await p.evaluate(() => G.wheelOpen), 'çark açılmalı');
      await p.evaluate(() => { __press(4, 0); __pad.axes[2] = 0; }); await frames(3);
      t.ok(await p.evaluate(() => G.wheelOpen), 'çark basılı tutmadan açık kalır');
      await p.evaluate(() => __press(4, 1)); await until(() => !G.wheelOpen); await p.evaluate(() => __press(4, 0)); await frames(2);
      t.ok(await p.evaluate(() => !G.wheelOpen && ['schofield', 'cattleman'].includes(G.player.weapon)), 'tabanca yuvasındaki silah kuşanılmalı');
    });
    await t.step('R1 ile aletler, sağ analogla fener ve X ile bir kez kullanma', async () => {
      const weapon=await p.evaluate(()=>{ const P=G.player; P.addItem('lantern',1,true); P.lantern=false; return P.weapon; });
      await tap(4); await tap(5); await tap(5);
      t.eq(await p.evaluate(()=>UI.wheelPage),2,'aletler sekmesi');
      await p.evaluate(()=>{ const a=TOOL_SLOTS.findIndex(s=>s.includes('lantern'))/TOOL_SLOTS.length*Math.PI*2; __pad.axes[2]=Math.sin(a); __pad.axes[3]=-Math.cos(a); }); await frames(4);   // fenerin dilimi, yuva sayısı değişse de
      await p.evaluate(()=>{ __pad.axes[2]=__pad.axes[3]=0; });
      await tap(0);
      t.eq(await p.evaluate(()=>[G.wheelOpen,G.player.lantern,G.player.weapon]),[false,true,weapon],'fener yanar, silah korunur');
    });
    await t.step('Options duraklatır, O kapatır; touchpad haritayı açar', async () => {
      await tap(9); t.ok(await p.evaluate(() => UI.isModal()), 'duraklatma açılmalı');
      await tap(1); t.ok(await p.evaluate(() => !UI.isModal()), 'O ile kapanmalı');
      await tap(17); t.ok(await p.evaluate(() => !document.getElementById('mapscreen').classList.contains('hidden')), 'harita açılmalı');
      await tap(1); t.ok(await p.evaluate(() => document.getElementById('mapscreen').classList.contains('hidden')), 'harita kapanmalı');
    });
    await t.step('ata binme animasyonu ve üçgenle binme', async () => {
      const r = await p.evaluate(async () => {
        const s = TH.openSpot(); TH.goto(s[0], s[1]); const P = G.player, h = G.horse; h.x = P.x + 16; h.y = P.y; h.state = 'idle'; h.spd = 0;
        const until = async (f) => { for (let k = 0; k < 200 && !f(); k++) await new Promise(res => setTimeout(res, 50)); };   // binme animasyonu oyun saatiyle: yükte uzar
        P.mount(h); const anim = !!P.mountAnim; await until(() => !P.mountAnim);
        const on = P.riding === h && !P.mountAnim; P.dismount(false, true); await until(() => !P.mountAnim);
        P.x = h.x - 12; P.y = h.y; P.ang = 0; UI._scanT = 0;
        return { anim, on, off: !P.riding };
      });
      t.ok(r.anim, 'binerken animasyon'); t.ok(r.on, 'animasyon sonunda eyerde'); t.ok(r.off, 'inmeli');
      await t.sleep(200); await frames(3); await tap(3); await until(() => !!G.player.riding);
      t.ok(await p.evaluate(() => !!G.player.riding), 'üçgen ile ata binilmeli');
    });
    await t.step('kolla at sürme: sol analog atı gösterdiği yöne çevirir (dizgin yalnızca klavyede)', async () => {
      await p.waitForFunction(() => !G.player.mountAnim);
      const a = await p.evaluate(() => { const h = G.player.riding; h.ang = 0; h.spd = 0; h.acc = 0; return [h.x, h.y]; });
      await p.evaluate(() => { __pad.axes[1] = 1; }); await waitG(1.5); await p.evaluate(() => { __pad.axes[1] = 0; });
      const r = await p.evaluate(() => { const h = G.player.riding; return { off: Math.abs(angDiff(h.ang, Math.PI / 2)), x: h.x, y: h.y }; });
      t.ok(r.off < 0.15, 'analog aşağı: at güneye döner', r.off);
      t.ok(r.y - a[1] > 25, 'güneye gider', { a, r });
    });
    await t.step('D-pad aşağı seçenekleri açar, N geniş radarı açıp kapatır', async () => {
      await p.waitForFunction(() => !G.player.mountAnim); await p.evaluate(() => { if (G.player.riding) G.player.dismount(); });
      await p.waitForFunction(() => !G.player.mountAnim);
      await tap(13);
      const labels = await p.evaluate(() => TH.menuLabels());
      t.ok(labels.includes('Geniş Radar') && labels.includes(await p.evaluate(() => G.campWord())), 'kolda kamp ve radar', labels);   // kampın adı çantadakine göre (js/camping.js)
      await tap(1);
      await p.keyboard.press('KeyN'); await until(() => document.getElementById('hud').classList.contains('hud-x'));
      t.ok(await p.evaluate(() => document.getElementById('hud').classList.contains('hud-x')), 'radar genişlemeli');
      await p.keyboard.press('KeyN'); await until(() => !document.getElementById('hud').classList.contains('hud-x'));
      t.ok(await p.evaluate(() => !document.getElementById('hud').classList.contains('hud-x')), 'radar küçülmeli');
    });
  },
};
