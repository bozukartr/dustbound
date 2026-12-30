'use strict';
/* 3B fizik katmanı (js/physics3d.js) ve sürüş (js/driving.js): vurulan kişi eklemli gövdeyle yere yıkılır ve durulur, şapkası
   uçar, at yana devrilir; maske bezi yüze oturur; patlama, toz ve damla tanecikleri; dinamit elden çıkar; sürücünün iki eli
   direksiyonda, kürekçinin kürekte; tekerlek izi; el freni ve çarpma; mezar ve fener 3B'de çizilir. Fizik yalnızca
   görüntüdür: can ve ölüm kuralı değişmez. Kareler elle ilerletilir (ekran kartsız tarayıcıda 3B kare yavaştır). */
module.exports = {
  name: '3B fizik ve sürüş',
  timeout: 300000,
  async run(t) {
    const p = await t.newGame({ viewport: { width: 640, height: 400 }, init: () => { window.__d3Soft = true; } });
    const warns = [];
    p.on('console', (m) => { if (m.type() === 'warning' && /3B/.test(m.text())) warns.push(m.text()); });
    await p.evaluate(async () => {
      UI.closeAll(); G.godMode = true; G.eventT = 1e9; G.travelT = 1e9; G.settings.gfx = 2; G.applySettings();
      for (let i = 0; i < 200 && !(D3.on3D() && D3.state.frames > 2); i++) await new Promise(r => setTimeout(r, 100));
      const raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0;   // ana döngü durur, kareleri test ilerletir
      await new Promise(r => setTimeout(r, 300));
      const R = D3.renderer, rd = R.render; R.render = function (sc, view, act, ...q) { PT.act = act; PT.sc = sc; PT.view = view; return rd.call(this, sc, view, act, ...q); };
      window.PT = {
        raf, act: null,
        async run(n, keys = [], ev = 4) { for (const k of keys) { Input.keys.add(k); Input.justKeys.add(k); } for (let i = 0; i < n; i++) { Input.poll(1 / 60); G.update(1 / 60); Input.endFrame(); if (i % ev === ev - 1 || i === n - 1) { G.render(ev / 60); G.ctx.getImageData(0, 0, 1, 1); await new Promise(r => setTimeout(r, 0)); } } for (const k of keys) Input.keys.delete(k); },
        clear() { const P = G.player; if (P.riding) { P.dismount(); P.mountAnim = null; } PT.sp = PT.sp || TH.openSpot(undefined, undefined, 200) || TH.openSpot(undefined, undefined, 150) || TH.openSpot(); TH.goto(...PT.sp); TH.clearNpcs(); G.ents = G.ents.filter(e => !['wagon', 'grave', 'lamp', 'gun', 'horse'].includes(e.kind)); P.crouch = P.aiming = false; P.ang = 0; G.clock = Math.floor(G.clock / 1440) * 1440 + 11 * 60; },
        // yeni gelenin modeli birkaç kareye yayılarak hazırlanır: çizilene dek ilerlet
        async seen(e) { for (let i = 0; i < 40 && !(e._b3 || e._top); i++) await PT.run(4); },
        npc(dx, dy) { const P = G.player, e = new NPC(P.x + dx, P.y + dy, 'bandit', { sex: 'm' }); e.look.hat = 'cowboy'; e.hostile = false; e.state = 'idle'; e.t = 99; G.addEnt(e); return e; },
        car() { const P = G.player, h = Wagon.ownedCar(P.x, P.y, 0); G.addEnt(h); h.trail(true); P.mount(h, true); P.mountAnim = null; P.ang = 0; return h; },
        // çizilen insanlardan iki eli de verilen noktalara en yakın olanın uzaklığı
        hands(f) { let best = 1e9; const X = D3.M4.xform; for (const a of PT.act) { if (!a.bones || a.bones.length < 224 || !a.bones[5 * 16 + 15] || !a.bones[7 * 16 + 15]) continue; const l = X(a.bones.subarray(80, 96), [0.6, 9.25, -4.55]), r = X(a.bones.subarray(112, 128), [0.6, 9.25, 4.55]); best = Math.min(best, f(l, r)); } return best; },
      };
    });
    t.ok(await p.evaluate(() => D3.on3D() && Phys.on !== undefined), '3B açık');

    await t.step('vurulan kişi eklemli gövdeyle yıkılır, vuruş yönüne gider, zemine oturup durulur; şapkası uçar', async () => {
      const r = await p.evaluate(async () => {
        PT.clear(); const e = PT.npc(34, 0); await PT.seen(e); await PT.run(4);
        const x0 = e.x; e.hurt(500, 'player', 'gun'); Juice.knock(e, 0, 70); Juice.hatOff(e, 0, 63); const hat = Juice.hats[Juice.hats.length - 1], hx = hat && hat.x; for (let i = 0; i < 8 && !e._rag; i++) await PT.run(2, [], 1);
        const g = !!e._rag, B = new Float32Array(224), Z = G.world.groundZ(e.x, e.y); let top = 0;
        const h0 = (() => { e._rag.write(B, 0, 0, 0); return B[3 * 16 + 1] * 0 + D3.M4.xform(B.subarray(48, 64), D3.LIVE_SK.piv[3])[1] - Z; })();
        await PT.run(110); const R = e._rag; R.write(B, 0, 0, 0);
        const pts = [0, 2, 3, 9, 11, 13].map(i => D3.M4.xform(B.subarray(i * 16, i * 16 + 16), D3.LIVE_SK.piv[i])); const gz = G.world.groundZ(e.x, e.y);
        return { g, dead: e.dead, dx: e.x - x0, h0, fin: B.every(Number.isFinite), hi: Math.max(...pts.map(q => q[1] - gz)), lo: Math.min(...pts.map(q => q[1] - gz)), rest: !!R.rest, d: Math.max(...pts.map(q => Math.hypot(q[0] - e.x, q[2] - e.y))), hat: !!(hat && hat._b), hd: hat && hat._b ? Math.hypot(hat._b.p[0] - hx, hat._b.p[2] - e.y) : 0, hz: hat && hat._b ? hat._b.p[1] - G.world.groundZ(hat._b.p[0], hat._b.p[2]) : 99 };
      });
      t.ok(r.g && r.dead && r.fin, 'gövde fiziğe geçer', r);
      t.ok(r.h0 > 12, 'yıkılmaya ayakta duruştan başlar', r);
      t.ok(r.hi < 9 && r.lo > -2.5, 'yerde yatar: gömülmez, havada kalmaz', r);
      t.ok(r.dx > 1, 'vuruşun yönüne savrulur', r);
      t.ok(r.d < 40, 'gövde kişinin yanında kalır', r);
      t.ok(r.hat && r.hd > 4 && r.hz < 5, 'şapka uçar, yere iner', r);
    });

    await t.step('vurulan at yana devrilir; patlama ateş topu, duman ve parça savurur', async () => {
      const r = await p.evaluate(async () => {
        PT.clear(); const P = G.player, h = new Horse(P.x + 50, P.y, 'mustang', { owner: 'npc' }); G.addEnt(h); await PT.seen(h); await PT.run(4);
        h.hurt(9999, 'player', 'gun'); await PT.run(70);
        const top = !!h._top, dead = h.dead;
        PT.clear(); await PT.run(2); G.explode(P.x + 90, P.y + 10, G.player); await PT.run(6);
        const bits = Phys.S.bits.length, kinds = new Set(Phys.S.bits.map(b => b.kind ?? b.k)).size; await PT.run(420, [], 5);
        return { top, dead, bits, kinds, after: Phys.S.bits.length };
      });
      t.ok(r.dead && r.top, 'at devrilir', r);
      t.ok(r.bits > 40, 'patlama tanecikleri', r);
      t.ok(r.after < r.bits / 2, 'dağılıp kaybolur', r);
    });

    await t.step('maske: baş birden alçalınca (otururken) bez yüze katlanıp kalmaz; mendil burnu örter', async () => {
      const r = await p.evaluate(() => {
        const I = (y) => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, y, 0, 1]), H = 18.6, o = {};
        // en kötü an: baş üç karede dokuz birim iner, sonra yarım saniye durur. over: üst kenarın üstüne çıkan en yüksek nokta
        const run = (kind, up, free) => { const c = new Phys.Cloth(kind); let y = 0; const k = () => c.step(I(y), I(y), 1 / 30, up, { x: 0.5, y: 0 }); for (let i = 0; i < 20; i++) k(); if (free) c.Y.fill(1e9); for (let i = 0; i < 3; i++) { y -= 3; k(); } for (let i = 0; i < 15; i++) k(); let over = -9, nose = 0; const n = c.nu; for (let i = n; i < n * c.nv; i++) over = Math.max(over, c.p[i * 3 + 1] - c.p[i % n * 3 + 1]); const m = (n - 1) / 2; nose = Math.max(...[0, 1, 2].map(j => c.p[(j * n + m) * 3])); return [+over.toFixed(2), +nose.toFixed(2)]; };
        for (const [k, u] of [['bandana', 1], ['bandana', 0], ['sack', 1]]) o[k + u] = run(k, u); o.free = run('sack', 1, true); return o;
      });
      for (const k of ['bandana1', 'bandana0', 'sack1']) t.ok(r[k][0] < 0.05, 'bez üst kenarının altında kalır: ' + k, r);
      t.ok(r.free[0] > 0.5, 'sınır olmasa katlanırdı', r); t.ok(r.bandana1[1] > 3.12, 'mendil burnun ucunu örter', r);
    });

    await t.step('maske: bez yüze çekilir ve başla birlikte kalır; dinamit kol savrulurken elden çıkar', async () => {
      const r = await p.evaluate(async () => {
        PT.clear(); const P = G.player; P.addItem('mask_bandana', 1, true); const c0 = Phys.cloth; let up = null; Phys.cloth = (e, kind, u, ...q) => { const ok = c0(e, kind, u, ...q); if (e === P && ok) up = u; return ok; };
        await PT.run(4); const n0 = up; G.toggleMask(); await PT.run(30); const n1 = up; await PT.run(50); const on = !!P.lastMask, n2 = up;
        G.toggleMask(); await PT.run(80); const n3 = up; Phys.cloth = c0;
        P.addItem('dynamite', 2, true); P.weapons.add('dynamite'); P.weapon = 'dynamite'; P.heldTool = null; P.fireCd = 0; P.aiming = true; Input.mouse.b[2] = true; await PT.run(20);
        const k0 = G.projs.length; Input.justMouse[0] = true; Input.mouse.b[0] = true; await PT.run(1); Input.mouse.b[0] = false; const k1 = G.projs.length; let wait = 0;
        const q = G.projs[G.projs.length - 1], at = P.tossAt; Input.mouse.b[2] = false; G.projs.length = 0;
        return { on, n0, n1, n2, n3, thrown: k1 > k0, wait: q && q.wait !== undefined, at: at !== undefined };
      });
      t.ok(r.on && r.n1 !== null && r.n2 === 1 && r.n3 === 0, 'mendil ayrı bir bezdir: yüze çekilir, çıkarınca boyna iner', r);
      t.ok(r.thrown && r.at, 'dinamit atış hareketiyle fırlatılır', r);
    });

    await t.step('otomobil: iki el direksiyonda; toprakta tekerlek izi; el freni arkayı savurur; duvara çarpınca durur', async () => {
      const r = await p.evaluate(async () => {
        PT.clear(); const P = G.player, h = PT.car(); await PT.run(150, [], 25);   // önce motoru çalıştırır
        const K = CAR_K, W = D3.P3.carWheel(K), wheel = () => { const c = D3.M4.xform(h._rig.body, W.c); return PT.hands((l, r) => Math.max(...[l, r].map(q => Math.abs(Math.hypot(q[0] - c[0], q[1] - c[1], q[2] - c[2]) - W.R)))); };
        const h0 = wheel(); const n0 = Ruts.list.length;
        await PT.run(70, ['KeyW', 'ShiftLeft'], 10); const v = h.spd;
        await PT.run(14, ['KeyW', 'KeyD'], 7); const h1 = wheel(), grip = Math.abs(h.vs);
        await PT.run(16, ['KeyD', 'Space'], 8); const slip = Math.abs(h.vs), skid = h.skid; const ruts = Ruts.list.length - n0;
        await PT.run(60, ['KeyS'], 30);
        // duvar: önüne kapalı bir alan konmuş gibi
        h.ang = 0; h.vf = h.spd = 200; h.vs = h.yawV = 0; h.trail(true); const bl = G.world.blocked, x = h.x; G.godMode = false;
        G.world.blocked = function (a, b, ...q) { return a > x + 30 || bl.call(this, a, b, ...q); };
        const hu = P.hurt; let got = 0; P.hurt = function (d, ...q) { got += d; return hu.call(this, d, ...q); };   // hasar %25 olasılıkla otomobile geçer: çağrının kendisi ölçülür
        await PT.run(40, ['KeyW', 'ShiftLeft'], 20); G.world.blocked = bl; G.godMode = true; delete P.hurt;
        const out = { h0, h1, v, grip, slip, skid, ruts, hit: got, stop: h.spd, dx: h.x - x };
        P.hp = P.maxHp; P.dismount(); P.mountAnim = null; h.remove = true; return out;
      });
      t.ok(r.h0 < 1.6 && r.h1 < 1.6, 'iki el de simidin üstünde (dönerken de)', r);
      t.ok(r.v > 90, 'hızlanır', r);
      t.ok(r.slip > r.grip + 12 && r.skid > 0.4, 'el freniyle arka savrulur, frensiz tutunur', r);
      t.ok(r.ruts > 3, 'tekerlek izi kalır', r);
      t.ok(r.dx < 34 && r.stop < 60 && r.hit > 0, 'duvara tam gazla çarpınca durur ve yaralanır', r);
    });

    await t.step('yol kenarı: basamaklı zeminde hızlı giden taşıt titremez, yokuşta geride kalmaz, zemine gömülmez', async () => {
      const r = await p.evaluate(() => {
        const S = Phys.S, keep = [S.f, S.dt], run = (v, zf, n = 150) => { const e = { id: 7 }; let mxP = 0, mxY = 0, off = 0, q = null; for (let i = 0; i < n; i++) { S.f++; S.dt = 1 / 60; const x = 5000 + v * i / 60, s = Phys.ride(e, 'test', x, 5000, 0, 14, 11, zf), z = zf(x, 5000); if (q && i > 12) { mxP = Math.max(mxP, Math.abs(s.pitch - q.pitch) * 57.3); mxY = Math.max(mxY, Math.abs(s.y - q.y)); if (i > 20) off = Math.max(off, Math.abs(s.y - z)); } q = { y: s.y, pitch: s.pitch, roll: s.roll }; } return { mxP: +mxP.toFixed(2), mxY: +mxY.toFixed(2), off: +off.toFixed(2), end: q }; };
        // yolun kıyısı: her karoda bir inip kalkan basamak (16 birimde 6 yükselti); düz yokuş; düz zemin
        const saw = (x) => { const u = (x / 16) % 2; return 6 * (u < 1 ? u : 2 - u); }, raw = (() => { let m = 0, p = 0; for (let i = 0; i < 150; i++) { const x = 5000 + 160 * i / 60, g = Math.atan((saw(x + 14) - saw(x - 14)) / 28) * 57.3; if (i) m = Math.max(m, Math.abs(g - p)); p = g; } return +m.toFixed(2); })();
        const o = { raw, saw: run(160, saw), hill: run(160, (x) => (x - 5000) * 0.3), flat: run(160, () => 5), slow: run(20, (x) => (x - 5000) * 0.3) }; const jump = (() => { const e = { id: 8 }; S.f++; Phys.ride(e, 'test', 0, 0, 0, 14, 11, () => 0); S.f++; return Phys.ride(e, 'test', 900, 0, 0, 14, 11, () => 33).y; })(); S.f += 5; S.dt = keep[1]; return { ...o, jump };
      });
      t.ok(r.saw.mxP < 0.9 && r.saw.mxP < r.raw * 0.4 && r.saw.mxY < 0.35, 'basamakta yumuşak', r); t.ok(r.hill.off < 0.6 && Math.abs(r.hill.end.pitch - Math.atan(0.3)) < 0.01 && r.slow.off < 0.6, 'yokuşta zemine oturur', r); t.ok(r.flat.mxP === 0 && r.flat.off === 0 && r.jump === 33, 'düzde kıpırdamaz, ışınlanınca hemen oturur', r);
    });
    await t.step('at arabasında dizginler iki elde; kayıkta iki el küreklerde', async () => {
      const r = await p.evaluate(async () => {
        PT.clear(); const P = G.player, w = Wagon.owned(P.x, P.y, 0); G.addEnt(w); w.trail(true); P.mount(w, true); P.mountAnim = null; await PT.run(8);
        const straps = (D3.state.straps || []).length, hd = straps >= 2 ? PT.hands((l, r) => Math.max(...[l, r].map(q => Math.min(...D3.state.straps.map(s => Math.hypot(q[0] - s.a[0], q[1] - s.a[1], q[2] - s.a[2])))))) : 99;
        P.dismount(); P.mountAnim = null; w.remove = true;
        const d = G.world.buildings.find(b => b.type === 'docks' && Harbor.launchSite(b)); let oar = null;
        if (d) { const s = Harbor.launchSite(d); G.skiff = { ...s, port: d.id, aboard: true }; Harbor.movePlayer(G.skiff, G.skiff.ang); await PT.run(60, [], 20);
          for (const k of ['KeyW', 'KeyD', 'KeyS', 'KeyA']) { await PT.run(24, [k], 8); if (G.skiff.speed > 3) break; }
          const O = D3.state.oars; oar = { v: G.skiff.speed, d: PT.hands((l, r) => Math.max(Math.hypot(l[0] - O[1][0], l[1] - O[1][1], l[2] - O[1][2]), Math.hypot(r[0] - O[0][0], r[1] - O[0][1], r[2] - O[0][2]))) }; G.skiff.aboard = false; }
        return { straps, hd, oar };
      });
      t.ok(r.straps >= 2 && r.hd < 1.5, 'dizginler ellerden çıkar', r);
      t.ok(!r.oar || r.oar.d < 3, 'kürekçi kıça dönük: sol eli sancak, sağ eli iskele küreğinde', r);
    });

    await t.step('mezar 3B\'de kazılır: zemin açılır, kişi çukurun dibine iner, sonunda alçak kabarıklık kalır; yerdeki fener ışık verir', async () => {
      const r = await p.evaluate(async () => {
        PT.clear(); const P = G.player, e = PT.npc(22, 0); P.addItem('shovel', 1, true); await PT.run(4); e.hurt(500, 'player', 'gun'); await PT.run(60, [], 6); e.looted = true;
        G.buryBody(e); const g = P.bury.g; let pit = false, lowest = 99;
        for (let i = 0; i < 40 && P.bury; i++) { await PT.run(30, [], 15); if (PT.view.pit) pit = true; if (g.lay >= 1 && g.body) for (const a of PT.act) if (a.bones && a.bones.length >= 224) { const q = D3.M4.xform(a.bones.subarray(0, 16), D3.LIVE_SK.piv[0]); if (Math.hypot(q[0] + PT.sc.OX - g.x, q[2] + PT.sc.OZ - g.y) < 8) lowest = Math.min(lowest, q[1] - G.world.groundZ(g.x, g.y)); } }
        await PT.run(4); const open = !!PT.view.pit;
        G.clock = Math.floor(G.clock / 1440) * 1440 + 23 * 60; const L = new GroundLamp(P.x + 14, P.y, true, ''); G.addEnt(L);
        let lit = null; const R = D3.renderer, rd = R.render; R.render = function (sc, v, a, lights, ...q) { lit = lights.find(l => Math.hypot(l.p[0] + sc.OX - L.x, l.p[2] + sc.OZ - L.y) < 1); return rd.call(this, sc, v, a, lights, ...q); };
        await PT.run(2); R.render = rd; const on = lit && lit.r; L.lit = false; lit = null;
        return { pit, lowest, open, done: g.done, on };
      });
      t.ok(r.pit && r.lowest < -2, 'zemin açılır, kişi çukurun içinde yatar', r);
      t.ok(r.done && !r.open, 'sonunda zemin kapanır', r);
      t.ok(r.on > 60, 'yerdeki yanan fener ışık kaynağıdır', r);
    });

    t.eq(warns, [], '3B uyarısı yok');
  },
};
