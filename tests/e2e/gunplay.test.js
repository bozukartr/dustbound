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
        const active = () => ring.querySelector('.wh-page:not([aria-hidden])');
        const svg = active().querySelector('.wh-svg');
        UI.wheelPage = 1; UI.renderWheel();
        const items = active().querySelector('.wh-svg');
        UI.closeWheel(false);
        P.clip.cattleman = 3; P.wheelPick = { '0:2': 'cattleman' };
        UI.openWheel();
        const reused = svg === active().querySelector('.wh-svg') && items.isConnected && items !== svg;
        const ammo = ring.querySelector('.wh-slot.sel .wh-am').textContent;
        const untouched = ring.querySelector('.wh-slot .wh-ic');
        P.wheelPick['0:2'] = 'schofield'; UI.refreshWheelSlot(2); UI.drawWheelSel(true);
        const panel = active().querySelector('.wh-center > div:not([aria-hidden])');
        UI.wheelSelP[0] = 3; UI.drawWheelSel();
        const hidden = getComputedStyle(panel).opacity === '0';
        UI.wheelSelP[0] = 2; UI.drawWheelSel();
        const changed = hidden && panel.isConnected && getComputedStyle(panel).opacity === '1' &&
          panel.querySelector('.whc-n').textContent === WEAPONS.schofield.n &&
          untouched === ring.querySelector('.wh-slot .wh-ic');
        UI.wheelPage = 1; UI.renderWheel();
        const page = items === active().querySelector('.wh-svg') && active().querySelectorAll('.wh-slot.sel').length === 1 &&
          getComputedStyle(svg.parentNode).opacity === '0' && getComputedStyle(items.parentNode).opacity === '1' &&
          getComputedStyle(active().querySelector('.wh-w.sel')).fill.includes('#whSel1');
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
          test.frame(1000 / 60);
          const first = draws;
          for (let i = 2; i <= 60; i++) test.frame(i * 1000 / 60);
          const open = { inputs, updates, draws };
          test.wheelOpen = false; test.frame(1016.67);
          return { first, open, closed: draws };
        } finally { window.requestAnimationFrame = raf; UI.update = ui; Input.poll = poll; }
      });
      t.eq(r.first, 0, 'açılış karesinde dünya çizilmez');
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
        Input.device = 'kb'; P.aiming = false; P.gunShot = null;
        G.t += .14; G.render(.05);
        P.aiming = true; G.t += .101; G.render(.05);
        const raised = ActorMotion.tracks.get(P).human.raise === 1;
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
        return { lengths, angles, raised, dist: P.aimDist, flashed, tracer: !!tracer, ok: D3.on3D() };
      });
      t.ok(r.raised, 'silah 100 ms içinde kalkar', r);
      t.ok(r.ok && r.angles.every(v => v < 1e-6) && r.dist === 91, 'fare ve kamera aynı doğrultuda', r);
      t.ok(r.flashed && r.tracer, 'atış izinin namlu başlangıcı', r);
      t.ok(r.lengths.length === 4 && r.lengths.every((v,i) => Math.abs(v - [5,11,9,11][i]) < .2), 'namlu uzaklıkları', r);
    });
    await t.step('3B çarkta sabit gölge geçişi atlanır, dönüşte ve kapanışta yenilenir', async () => {
      const r = await p.evaluate(() => {
        const R = D3.renderer, render = R.render;
        let args;
        try {
          R.render = (...a) => { args = a; };
          G.render(.016);
        } finally { R.render = render; }
        const [scene, view, actors, lights, env, t] = args;
        const run = (dt, wheel, cam = view.cam) => {
          R.render(scene, { ...view, cam, wheel, shadows: 2 }, actors, lights, { ...env, sunK: 1 }, t + dt);
          return R.stats.draws;
        };
        const full = run(0, true), cached = run(.05, true), expired = run(.16, true);
        run(.20, true, { ...view.cam, cx: view.cam.cx + 64 });
        const moved = R.wheelShadow.t === t + .20;
        const closed = run(.21, false);
        return { full, cached, expired, moved, closed, cleared: !R.wheelShadow };
      });
      t.ok(r.cached < r.full && r.expired === r.full && r.moved && r.closed === r.full && r.cleared, 'gölge yenileme', r);
    });
  },
};
