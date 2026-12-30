'use strict';
/* Balık tutarken serbest bakış (js/ui.js startFishing, js/view3d.js lookModal, js/touch.js menuMove): fare, panelin dışında
   sürüklenen parmak ve koldaki sağ çubuk kamerayı döndürür; oyuncu suya dönük, olta bozulmadan kalır; sol fare düğmesi de
   onaydır; Esc yalnız oltayı bıraktırır; kolda kamera eski yönüne döner */
// fare kilidi kapalı: başsız tarayıcı kilitliyken imleci ortaya geri alıp sahte hareketler üretir
const soft = () => { window.__d3Soft = true; HTMLCanvasElement.prototype.requestPointerLock = () => {}; try { localStorage.setItem('frontiersend_settings_v1', JSON.stringify({ gfx: 2 })); } catch (e) {} };
const SHORE = () => {
  const W = G.world, P = G.player, tw = W.towns[0], wet = (x, y) => { const q = W.tileAtPx(x, y); return q === T.WATER || q === T.DEEP; };
  UI.closeAll(); G.godMode = true; G.eventT = G.travelT = 1e9; G.hintOnce = () => {}; let best = null;
  for (let rr = 2; rr < 260 && !best; rr++) for (let dy = -rr; dy <= rr && !best; dy++) for (let dx = -rr; dx <= rr && !best; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== rr) continue; const x = (tw.cx >> 4) + dx, y = (tw.cy >> 4) + dy, q = (k) => [(x + k) * TS + 8, y * TS + 8];
    if (W.inb(x, y) && !wet(...q(0)) && !W.blocked(...q(0), 4) && [1, 2, 3, 4].every(k => wet(...q(k)))) best = q(0);
  }
  TH.goto(best[0], best[1]); TH.clearNpcs(); for (const e of G.ents) if (e.kind === 'animal') e.remove = true; P.ang = 0; P.addItem('fishing_rod', 1); UI.startFishing(); return P.ang;
};
module.exports = {
  name: 'Balık tutarken serbest bakış',
  timeout: 240000,
  async run(t) {
    const p = await t.newGame({ real3D: true, viewport: { width: 640, height: 360 }, init: soft });
    const st = (q = p) => q.evaluate(() => ({ yaw: D3.state.yaw, ang: G.player.ang, ph: G.fishing && G.fishing.st.phase, pw: G.fishing && G.fishing.st.power, modal: UI.isModal(), dur: G.state, x: G.player.x }));
    const kare = (n, q = p) => q.evaluate((n) => new Promise(r => { const f0 = UI.frame, g = () => UI.frame - f0 >= n ? r() : setTimeout(g, 20); g(); }), n);

    await t.step('fare kamerayı döndürür; oyuncu suya dönük kalır, olta sürer', async () => {
      await p.evaluate(SHORE); await p.waitForFunction(() => D3.on3D() && D3.state.cam.ok && G.fishing, null, { timeout: 60000 }); await kare(3);
      const a = await st(); for (const x of [200, 260, 320, 380, 440]) await p.mouse.move(x, 120); await kare(2); const b = await st();
      t.ok(Math.abs(b.yaw - a.yaw) > 0.3, 'kamera döndü', [a, b]); t.near(b.ang, a.ang, 1e-6, 'oyuncu suya dönük'); t.ok(b.ph === 'cast' && b.modal && b.x === a.x, 'olta elde, oyuncu yerinde', b);
    });

    await t.step('sol fare düğmesi onaydır: basılı tutunca gerilir, bırakınca atılır; beklerken de bakılır', async () => {
      await p.mouse.down(); await p.waitForFunction(() => G.fishing.st.power > 0.35, null, { timeout: 30000 }); await p.mouse.up(); await kare(2); const a = await st();
      t.ok(a.ph === 'wait' || a.ph === 'end', 'olta atıldı', a); await p.evaluate(() => { Object.assign(G.fishing.st, { phase: 'wait', wait: 1e9, t: 0 }); });
      for (const x of [400, 340, 280, 220]) await p.mouse.move(x, 160); await kare(2); const b = await st();
      t.ok(Math.abs(b.yaw - a.yaw) > 0.2 && b.ph === 'wait', 'beklerken bakış döndü, olta erken çekilmedi', [a, b]); t.near(b.ang, 0, 1e-6, 'oyuncu suya dönük');
    });

    await t.step('kolda sağ çubuk bakar, olta bırakılınca kamera eski yönüne döner', async () => {
      const r = await p.evaluate(async () => {
        const av = Input.aimVec, y0 = D3.state.yaw, w = (f) => new Promise(r => { const t0 = performance.now(), g = () => f() || performance.now() - t0 > 20000 ? r() : setTimeout(g, 20); g(); });
        UI.closeAll(); UI.startFishing(); Input.device = 'pad'; Input.aimVec = () => ({ x: 1, y: 0, m: 1 }); await w(() => (Input.device = 'pad', Math.abs(D3.state.yaw - y0) > 0.4)); const y1 = D3.state.yaw;
        Input.aimVec = av; Input.device = 'pad'; UI.pop(); await w(() => D3.state.back === undefined && Math.abs(D3.state.yaw - y0) < 0.05); const y2 = D3.state.yaw; Input.device = 'kb'; return { y0, y1, y2 };
      });
      t.ok(Math.abs(r.y1 - r.y0) > 0.4, 'sağ çubukla döndü', r); t.near(r.y2, r.y0, 0.05, 'eski yönüne döndü');
    });

    await t.step('Esc oltayı bıraktırır, duraklatma menüsü açılmaz', async () => {
      await p.evaluate(() => { UI.closeAll(); UI.startFishing(); }); await kare(3); await p.keyboard.press('Escape'); await kare(8); const r = await p.evaluate(() => ({ f: !!G.fishing, modal: UI.isModal(), s: G.state }));
      t.eq(r, { f: false, modal: false, s: 'play' }, 'yalnız olta bırakıldı');
    });
    await p.close();

    await t.step('telefonda panelin dışında sürüklemek kamerayı döndürür; panele basmak yine onaydır', async () => {
      const q = await t.newGame({ real3D: true, touch: true, viewport: { width: 720, height: 340 }, init: soft }), cdp = await q.context().newCDPSession(q);
      const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id })) });
      await touch('touchStart', [[200, 60, 1]]); await touch('touchEnd', []); await q.evaluate(SHORE); await q.waitForFunction(() => D3.on3D() && D3.state.cam.ok && G.fishing, null, { timeout: 60000 }); await kare(3, q);
      const a = await st(q); await touch('touchStart', [[150, 80, 2]]); for (const x of [180, 220, 270, 320]) await touch('touchMove', [[x, 82, 2]]); await touch('touchEnd', []); await kare(2, q); const b = await st(q);
      t.ok(Math.abs(b.yaw - a.yaw) > 0.15 && b.ph === 'cast' && !(b.pw > 0), 'bakış döndü, olta gerilmedi', [a, b]);
      const c = await q.evaluate(() => { const r = document.querySelector('.fishing .f-msg').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
      await touch('touchStart', [[c[0], c[1], 3]]); await q.waitForFunction(() => G.fishing.st.power > 0.2, null, { timeout: 30000 }); await touch('touchEnd', []); await kare(2, q); const d = await st(q);
      t.ok(d.ph !== 'cast' && Math.abs(d.yaw - b.yaw) < 1e-6, 'panel onay tuşu', d);
    });
  },
};
