'use strict';
module.exports = {
  name: 'Tetik, nişan ve silah çarkı',
  timeout: 240000,
  async run(t) {
    const p = await t.newGame({ viewport: { width: 960, height: 540 } });
    await p.evaluate(() => {
      UI.closeAll(); G.godMode = true; G.eventT = G.travelT = 1e6;
      const P = G.player;
      P.weapons.add('cattleman'); P.weapons.add('schofield'); P.weapons.add('repeater');
      P.weapon = 'cattleman'; P.clip.cattleman = 6; P.ammo.pistol = 18;
    });
    await t.step('erken tetik tek atış saklar, bekleme süresini kısaltmaz', async () => {
      const r = await p.evaluate(() => {
        const P = G.player, I = Input, prev = I.pressed, shot = G.fireRay;
        let tap = true, count = 0;
        I.pressed = a => a === 'fire' && tap;
        G.fireRay = () => { count++; return { kind: 'npc' }; };
        try {
          P.fireCd = .055;
          P.updateCombat(.016);
          const pending = !!P.pendingShot && count === 0;
          tap = false; P.fireCd = 0;
          P.updateCombat(.016); P.updateCombat(.016);
          const fired = P.gunShot.hit && P.clip.cattleman === 5 && P.fireCd === P.W.rate;
          P.queueShot();
          const early = !!P.pendingShot;
          for (const cancel of ['weapon', 'expired', 'wheel', 'reload', 'aim']) {
            P.fireCd = .05; P.queueShot();
            if (cancel === 'weapon') P.weapon = 'repeater';
            if (cancel === 'expired') P.pendingShot.until = 0;
            if (cancel === 'wheel') { UI.openWheel(); UI.closeWheel(false); }
            if (cancel === 'reload') P.reloadT = .5;
            if (cancel === 'aim') P.pendingShot.aiming = !I.down('aim');
            P.fireCd = 0; P.updateCombat(.016);
            P.weapon = 'cattleman'; P.reloadT = 0;
          }
          return { pending, count, fired, early, cleared: !P.pendingShot };
        } finally { I.pressed = prev; G.fireRay = shot; }
      });
      t.ok(r.pending && r.fired && !r.early && r.cleared, 'tek atış ve iptaller', r);
      t.eq(r.count, 1, 'ikinci atış yok');
    });
    await t.step('çark sayfaları tekrar kullanılır, şarjör ve yuva seçimi günceldir', async () => {
      const r = await p.evaluate(() => {
        const P = G.player, ring = document.querySelector('#wheel-ring');
        UI.openWheel();
        const svg = ring.querySelector('.wh-svg');
        UI.wheelPage = 1; UI.renderWheel();
        const items = ring.querySelector('.wh-svg');
        UI.closeWheel(false);
        P.clip.cattleman = 3; P.wheelPick = { '0:2': 'cattleman' };
        UI.openWheel();
        const reused = svg === ring.querySelector('.wh-svg');
        const ammo = ring.querySelector('.wh-slot.sel .wh-am').textContent;
        const untouched = ring.querySelector('.wh-slot .wh-ic');
        P.wheelPick['0:2'] = 'schofield'; UI.refreshWheelSlot(2); UI.drawWheelSel(true);
        const changed = ring.querySelector('.whc-n').textContent === WEAPONS.schofield.n &&
          untouched === ring.querySelector('.wh-slot .wh-ic');
        UI.wheelPage = 1; UI.renderWheel();
        const page = items === ring.querySelector('.wh-svg') && ring.querySelectorAll('.wh-slot.sel').length === 1;
        UI.closeWheel(false);
        return { reused, changed, ammo, page };
      });
      t.ok(r.reused && r.changed && r.page, 'yalnız değişen yuva yenilenir', r);
      t.eq(r.ammo, '3|18', 'güncel mermi');
    });
    await t.step('çarkta girdi her karede işlenir, arka plan 20 Hz ve kapanış anında çizilir', async () => {
      const r = await p.evaluate(() => {
        const raf = window.requestAnimationFrame, ui = UI.update, poll = Input.poll;
        let inputs = 0, updates = 0, draws = 0;
        const test = Object.create(G);
        Object.assign(test, { wheelOpen: true, _wheelDrawAt: undefined, last: 0,
          settings: { ...G.settings, fpsCap: 0, fps: false }, perfWatch() {}, presenceTick() {},
          render() { draws++; }, update() { updates++; } });
        try {
          window.requestAnimationFrame = () => 0;
          UI.update = () => {};
          Input.poll = () => { inputs++; };
          for (let i = 1; i <= 60; i++) test.frame(i * 1000 / 60);
          const open = { inputs, updates, draws };
          test.wheelOpen = false; test.frame(1016.67);
          return { open, closed: draws };
        } finally { window.requestAnimationFrame = raf; UI.update = ui; Input.poll = poll; }
      });
      t.eq(r.open, { inputs: 60, updates: 60, draws: 20 }, 'seçim hızından bağımsız çizim');
      t.eq(r.closed, 21, 'kapanışta tam hız');
    });
    await t.step('3B silahlar avuçta, nişan aynı karede kameraya hizalanır', async () => {
      await p.evaluate(() => {
        window.__d3Soft = true; G.settings.gfx = 2; G.settings.gfxAuto = false; G.settings.hyRes = 1; G.applySettings();
      });
      await p.waitForFunction(() => D3.on3D(), null, { timeout: 60000 });
      const r = await p.evaluate(() => {
        const S = D3.state, P = G.player, angles = [], lengths = [];
        Input.device = 'kb'; P.aiming = true; P.gunShot = null;
        for (const w of ['cattleman', 'repeater', 'shotgun', 'rifle']) {
          P.weapon = w; S.yaw += .35; S.aim = 91;
          P.updateAim(.016, { m: 0 }); P.ang = P.aimAng;
          angles.push(Math.abs(angDiff(-Math.PI / 2 - S.yaw, P.aimAng)));
          G.t += .14; G.render(.05);
          const hand = P._hand3D, tip = P._muzzle3D;
          if (tip) lengths.push(Math.hypot(tip[0] + S.scene.OX - hand.x, tip[2] + S.scene.OZ - hand.y));
        }
        P.weapon = 'cattleman'; P.fireCd = 0; P.reloadT = 0; P.clip.cattleman = 5;
        P.shoot(); G.render(.016);
        const flashed = P.gunShot.tip?.every(Number.isFinite);
        const tracer = G.parts.list.find(a => a.type === 'tracer' && a.muzzleShot === P.gunShot);
        P.aiming = false;
        return { lengths, angles, dist: P.aimDist, flashed, tracer: !!tracer, ok: D3.on3D() };
      });
      t.ok(r.ok && r.angles.every(v => v < 1e-6) && r.dist === 91, 'fare ve kamera aynı doğrultuda', r);
      t.ok(r.flashed && r.tracer, 'atış izinin namlu başlangıcı', r);
      t.ok(r.lengths.length === 4 && r.lengths.every((v,i) => Math.abs(v - [5,11,9,11][i]) < .2), 'namlu uzaklıkları', r);
    });
  },
};
