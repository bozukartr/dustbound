'use strict';
/* Steam görüntülerinin anları (tools/steam-shots.js sayfaya ekler). Her an: { t: çekim saniyesi, pre: önce kaç saniye oynanır, zoom: piksel
   ölçeği (Ayarlar'daki gibi), setup(D) yeri ve kişileri kurar, tick(t, D, dt) oyuncunun tuşlarını ve nişanını verir }. Kamera oyunundur: nişana bakar. */
(() => {
  const F = D3.film; let seed = 1;
  const srnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const HERO = { sex: 'm', skin: '#c8956a', hair: '#2a1c12', hairStyle: 0, beard: 8, beardLen: 0.5, hat: 'cowboy', hatCol: '#33261b', coat: '#4a3a2c', shirt: '#b8a888', pants: '#2e2820', eyes: '#3a4a56', coatLen: 0 };
  const BAD = [{ hat: 'cowboy', hatCol: '#1e1a18', coat: '#3a2a26', shirt: '#7a2a20', pants: '#2a2624' }, { hat: 'bowler', hatCol: '#2a2220', coat: '#5a4a34', shirt: '#c8b890', pants: '#3a342c' }, { hat: 'wide', hatCol: '#6a5238', coat: '#7a5a38', shirt: '#4a5a5a', pants: '#2e2a30' }, { hat: 'cowboy', hatCol: '#4a3420', coat: '#26303a', shirt: '#b8a888', pants: '#4a3a2a' }, { hat: 'wide', hatCol: '#201c1c', coat: '#5a2a22', shirt: '#d8cdb4', pants: '#26221e' }];
  const SKIN = ['#c08a62', '#dcab88', '#8a5a3a', '#e0b48c', '#a8734c'];
  const S = window.SHOT = {
    list: {}, keys: new Set(), tapped: new Set(), mv: null, aimAt: null,
    add(k, o) { this.list[k] = o; },
    async boot() {
      Math.random = srnd; seed = 77; G.frame = () => {}; Cinema.play = async () => {};
      Object.assign(G.settings, { guideNew: false, awareMarks: false, shake: false, gfx: 2, gfxAuto: false, smooth: 2, shadows: 3, weather: 1, smoke: 1, clouds: 1, fpsCap: 0 }); G.applySettings();
      await G.newGame({ name: 'Jack', look: { ...HERO }, bg: 'farm', difficulty: 'normal', pace: 'normal', story: false, slot: 1 });
      UI.closeAll(); UI.toast = UI.feed = UI.help = () => {}; G.hintOnce = G.saveGame = G.hintTick = G.checkAchievements = G.unlock = () => {}; G.godMode = true;
      Input.moveVec = () => { const m = S.mv, a = D3.state.yaw; return m ? { x: m.x * Math.cos(a) - m.y * Math.sin(a), y: m.x * Math.sin(a) + m.y * Math.cos(a), m: m.m } : { x: 0, y: 0, m: 0 }; }; Input.aimVec = () => ({ x: 0, y: 0, m: 0 }); Input.down = (a) => S.keys.has(a); Input.pressed = (a) => S.tapped.has(a); Input.released = () => false;
      Player.prototype.pickTarget = function () { return null; };
      this.spawn0 = G.spawnTick; for (const k of ['spawnTick', 'weatherUpdate', 'lawUpdate', 'hunterTick', 'storyTick', 'survivalUpdate', 'witnessUpdate', 'legendTick']) if (G[k]) G[k] = () => {};   // sahneye kendiliğinden kimse karışmaz; efsanevi hayvanlar görüntülerde yer almaz
      for (let i = 0; i < 3; i++) G.render(1 / 60);   // çizici oyunun kendi karesiyle açılır
      Input.device = 'kb'; document.body.classList.remove('paused'); const st = document.createElement('link'); st.rel = 'stylesheet'; st.href = '/tools/steam-shots.css'; document.head.append(st);
    },
    reset() {
      const P = G.player; UI.closeAll(); if (P.riding) P.dismount(); Object.assign(P, { mountAnim: null, carry: null, rope: null, lantern: false, mask: null, aiming: false, crouch: false, act: null, vx: 0, vy: 0, heldTool: null, coat: 'coat_duster', weapon: 'fists', _lk: null });
      Object.assign(P, { hp: P.maxHp, hunger: 95, thirst: 95, energy: 95, clean: 95, drunk: 0, sick: 0, poison: 0 }); P.look = { ...HERO }; for (const k of ['coat_duster', 'coat_fur', 'coat_buck', 'mask_bandana']) P.inv[k] = 1; G.spawnTick = () => {}; if (G._fireS) G.fireClean();
      Object.assign(G.law, { level: 0, bounty: 0, maskBounty: 0 }); G.reports = []; G.projs.length = 0; G.parts.list.length = 0; for (const k of ['smoke', 'tracks', 'leaves']) if (FX[k]) FX[k].length = 0; if (Juice.devils) Juice.devils.length = 0;
      this.keys.clear(); this.tapped.clear(); this.mv = this.aimAt = null; F.xl = []; F.extra = []; F.mow = null; for (const e of G.ents) if (e !== P && e !== G.horse) e.remove = true; G.ents = G.ents.filter(e => !e.remove); this.weather('clear');
    },
    async prepare(k) {
      const c = this.cur = this.list[k]; if (!c) throw new Error('an yok: ' + k); seed = c.seed || 1000 + k.length * 7; this.reset(); G.settings.zoom = c.zoom || 3; G.applySettings(); D3.state.la = null; const D = this.D = {}; await c.setup.call(this, D);
      const n = Math.round((c.pre === undefined ? 1.5 : c.pre) * 30); this.t = -n / 30; for (let i = 0; i < n; i++) this.step(i > n - 14); return [c.t, c.file || k];
    },
    step(draw) {
      const c = this.cur; if (c.tick) c.tick.call(this, this.t, this.D, 1 / 30); const A = this.aimAt, P = G.player, Y = D3.state;
      if (A) { const a = Math.atan2(A[1] - P.y, A[0] - P.x); Y.yaw = Math.atan2(-Math.cos(a), -Math.sin(a)); Y.aim = Math.hypot(A[0] - P.x, A[1] - P.y); } else if (c.yaw !== undefined) Y.yaw = typeof c.yaw === 'function' ? c.yaw.call(this, this.t, this.D) : c.yaw;
      G.timeScale = 1; G.hitStopT = 0; Bubbles.list && (Bubbles.list.length = 0); G.update(1 / 30); UI.update(1 / 30); this.tapped.clear(); this.t += 1 / 30; if (draw) this.draw(1 / 30);
    },
    draw(dt) { G.fno = (G.fno || 0) + 1; G.render(dt); document.body.classList.toggle('glvig', !!G.hyOk); },
    /* çekim anına kadar oynar; dünyanın bütün parçaları kurulana kadar aynı kare yeniden çizilir */
    take(t, ray) { while (this.t < t - 0.5 / 30) this.step(this.t > t - 0.5); for (let i = 0; i < 60 && (i < 2 || D3.stream.stats && D3.stream.stats.pend); i++) this.draw(0.0001); const a = performance.now(); if (ray) { this.ray = 1; this.draw(0.0001); this.ray = 0; } G.ctx.getImageData(5, 5, 1, 1); return `t=${this.t.toFixed(2)}, ${G.ents.length} varlık, son kare ${Math.round(performance.now() - a)} ms`; },
    /* ---- sahne yardımcıları ---- */
    z(x, y) { return G.floorZ(x, y); },
    time(h) { G.clock = Math.floor(G.clock / 1440) * 1440 + h * 60; },
    weather(type, i = 0, cloud) { G.weather = { type, t: 99999, i, cloud: cloud !== undefined ? cloud : type === 'clear' ? 0 : 0.9, fogI: 0 }; for (let k = 0; k < 40; k++) G.envTick(0.5); },
    go(x, y) { TH.goto(x, y); G.insideB = G.world.buildingAtPx(x, y); D3.state.la = null; },
    ride(ang) { const P = G.player, h = G.horse; h.dead = false; h.hp = h.maxHp; h.x = P.x; h.y = P.y; h.spd = 0; if (ang !== undefined) h.ang = ang; P.mountAnim = null; if (!P.riding) P.mount(h, true); P.mountAnim = null; return h; },
    gun(id, ammo) { const P = G.player; P.giveWeapon(id, true); P.weapon = id; P.ammo[ammo] = 99; P.clip[id] = 9; },
    animal(x, y, type) { const a = new Animal(x, y, type); G.addEnt(a); return a; },
    man(x, y, role, i = 0, o = {}) { const n = new NPC(x, y, role, { ...o, look: { sex: 'm', skin: SKIN[i % 5], hair: '#1a1410', hairStyle: 0, beard: [3, 0, 5, 1, 7][i % 5], beardLen: 0.5, eyes: '#2a1a10', coatLen: 0, ...BAD[i % 5], ...(o.look || {}) } }); G.addEnt(n); return n; },
    /* kukla: kişinin aklı kapanır, yerini an verir; yürüyüşü hızından çıkar */
    puppet(n, fn) { n.update = function (dt) { const x = this.x, y = this.y; fn.call(this, this, dt); const v = Math.hypot(this.x - x, this.y - y) / Math.max(1e-4, dt); this.spd = v; this.wspd = v; this.mv = v / 58; this.phase = (this.phase || 0) + dt * (this.mounted ? 3 + v * 0.1 : v * 0.2); if (this.mounted) this.hAng = this.ang; }; return n; },
    fire(q, ang, h) { const X = q.x + Math.cos(ang) * 10, Y = q.y + Math.sin(ang) * 10, f = G.parts.add('flash', X, Y, 0, 0, 0.09, 4.4); if (f && h) f.h0 = h; Juice.muzzle(X, Y); FX.gunSmoke(X, Y, ang, true); const a = ang + rnd(-0.05, 0.05), tr = G.parts.add('tracer', X, Y, 0, 0, 0.1, 1); if (tr) { tr.x2 = X + Math.cos(a) * 320; tr.y2 = Y + Math.sin(a) * 320; if (h) tr.h0 = h; } },
    clear(x, y, r, keep) { const W = G.world; for (let ty = (y - r) >> 4; ty <= (y + r) >> 4; ty++) for (let tx = (x - r) >> 4; tx <= (x + r) >> 4; tx++) { const i = ty * WW + tx, X = tx * 16 + 8, Y = ty * 16 + 8; if (!W.obj[i] || (X - x) ** 2 + (Y - y) ** 2 > r * r || (keep && keep(X, Y, W.obj[i]))) continue; W.obj[i] = 0; W.solid[i] = 0; W.invalidateChunkAt(X, Y, true); } },
    clearLine(a, b, r) { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / r) + 1; for (let i = 0; i <= n; i++) this.clear(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n, r); },
    clearBox(x0, y0, x1, y1) { const W = G.world; for (let ty = y0 >> 4; ty <= y1 >> 4; ty++) for (let tx = x0 >> 4; tx <= x1 >> 4; tx++) { const i = ty * WW + tx; if (W.obj[i]) { W.obj[i] = 0; W.solid[i] = 0; W.invalidateChunkAt(tx * 16 + 8, ty * 16 + 8, true); } } },
    trees2(x, y, w, len) { const W = G.world; let n = 0; for (let d = 0; d < len; d += 16) for (let o = -w; o <= w; o += 16) { const i = ((y + d) >> 4) * WW + ((x + o) >> 4); if (W.obj[i] || W.solid[i]) n++; } return n; },
    bld(t, k) { return G.world.buildings.find(b => b.town === t && b.type === k); },
    purse(d, m) { G.clock += (d - Math.floor(G.clock / 1440)) * 1440; G.player.money = m; },
    trees(x, y, len, w) { const W = G.world; let n = 0; for (let d = 0; d < len; d += 16) for (let o = -w; o <= w; o += 16) { const i = ((y + o) >> 4) * WW + ((x + d) >> 4); if (W.obj[i] || W.solid[i]) n++; } return n; },
    rough(x, y, len) { let q = 0; const z = this.z(x, y); for (let d = 60; d <= len; d += 60) q += Math.abs(this.z(x + d, y) - z); return q / (len / 60); },
    find({ types, near, maxR = 6000, pad = 5, town = 12, min = 0.8, step = 4, score }) {
      const W = G.world, [nx, ny] = near; let best = null, bs = -1e18; const x0 = Math.max(12, (nx - maxR) >> 4), x1 = Math.min(WW - 12, (nx + maxR) >> 4), y0 = Math.max(12, (ny - maxR) >> 4), y1 = Math.min(WH - 12, (ny + maxR) >> 4);
      for (let ty = y0; ty < y1; ty += step) for (let tx = x0; tx < x1; tx += step) { const x = tx * TS + 8, y = ty * TS + 8; if (!types.includes(W.tile[ty * WW + tx]) || W.townAt(x, y, town)) continue; let n = 0, w = 0; for (let dy = -pad; dy <= pad; dy++) for (let dx = -pad; dx <= pad; dx++) { const t = W.tile[(ty + dy) * WW + tx + dx]; if (isWaterT(t)) w++; else if (types.includes(t)) n++; } if (w || n < (2 * pad + 1) ** 2 * min || W.blocked(x, y, 8)) continue; const s = score ? score(x, y) : -((x - nx) ** 2 + (y - ny) ** 2); if (s > bs) { bs = s; best = [x, y]; } }
      return best;
    },
    go2(ang, m = 1) { this.mv = { x: Math.cos(ang), y: Math.sin(ang), m }; },
  };
  const dust = (q, v, k = 1) => { for (let i = 0; i < 2; i++) G.parts.add('dust', q.x - 14 + rnd(-6, 6), q.y + rnd(-7, 7), rnd(-30, 8) + v * 0.15, rnd(-10, 10), rnd(0.9, 1.7), rnd(4, 8) * k, '196,150,104'); };

  const hoof = (h) => { h.sta = 100; h.stamina = 100; };

  /* 1. Salonun önünde, gün batımında çatışma: biri düşerken ötekiler ateş ediyor, halk kaçışıyor */
  S.add('sokak', { file: '01_shootout', t: 1.44, pre: 1.6, zoom: 5,
    setup(D) { this.time(18.1); this.purse(3, 86.5); const b = D.b = this.bld('dustcreek', 'saloon'), [x, y] = D.p = [b.door.x, b.door.y]; this.go(x - 6, y + 104); const P = G.player; this.gun('schofield', 'pistol');
      D.g = [[-74, 34, 0], [-22, 24, 1], [44, 30, 2], [92, 62, 3]].map(([dx, dy, i]) => { const e = this.man(x + dx, y + dy, 'bandit', i, { hostile: true, weapon: i % 2 ? 'repeater' : 'cattleman' }); e.aggro = true; e.c0 = [3.02, 9, 3.04, 2.96][i]; return this.puppet(e, (q, dt) => { if (q.dead || q.fallen) return; q.ang = Math.atan2(P.y - q.y, P.x - q.x); q.c0 -= dt; if (q.c0 <= 0) { q.c0 = 9; this.fire(q, q.ang); } }); });
      [[-118, 66, 2.6, 'f'], [128, 96, 0.4, 'm']].forEach(([dx, dy, a, sex], i) => { const n = new NPC(x + dx, y + dy, 'town', { sex }); G.addEnt(n); this.puppet(n, (q, dt) => { q.ang = a; q.x += Math.cos(a) * 26 * dt; q.y += Math.sin(a) * 26 * dt; }); }); },
    tick(t, D) { const e = D.g[t < 1.28 ? 1 : 2]; this.aimAt = [e.x, e.y]; this.keys.add('aim'); if (t >= 0.98 && !D.f) { D.f = 1; this.tapped.add('fire'); } if (t >= 1.04 && D.f === 1) { D.f = 2; const q = D.g[1]; delete q.update; q.hurt(999, G.player); } if (t >= 1.39 && D.f === 2) { D.f = 3; this.tapped.add('fire'); } } });

  /* 2. Tren soygunu: çete dörtnala trenin yanında */
  S.add('tren', { file: '02_train_robbery', t: 1.4, pre: 2.6, zoom: 5,
    setup(D) { this.time(17.2); this.purse(4, 212.75); const tr = D.tr = G.trains.find(q => q.line.len > 8500 && Math.abs(q.at(7950)[1] - 27176) < 4), c = D.c = tr.at(7950); tr.s = 7950; tr.dir = 1; tr.wait = 0; tr.spd = 165; D.a = Math.cos(c[2]) > 0 ? 0 : Math.PI; const f = D.f0 = Math.cos(D.a); this.go(c[0] - f * 30, c[1] + 66); this.ride(D.a); G.player.mask = 'mask_bandana'; this.gun('schofield', 'pistol'); this.clearBox(c[0] - 900, c[1] + 26, c[0] + 900, c[1] + 150);
      D.g = [0, 1].map(i => { const e = this.man(c[0] - f * [90, -20][i], c[1] + 46 + i * 8, 'bandit', i + 1, { mounted: true, look: { mask: 'bandana', maskV: i + 2 } }); e.weapon = 'cattleman'; e.c0 = [3.9, 3.2][i]; return this.puppet(e, (q, dt) => { q.ang = D.a; q.x += (G.horse.x - f * [40, -50][i] - q.x) * 0.2; dust(q, 0, 0.7); q.c0 -= dt; if (q.c0 <= 0) { q.c0 = 9; this.fire(q, -Math.PI / 2 + f * 0.5, 27); } }); }); },
    tick(t, D) { D.tr.spd = 165; const P = G.player, h = G.horse, l = D.tr.pos[0]; this.go2(D.a + Math.max(-0.2, Math.min(0.2, (D.c[1] + 66 - P.y) * 0.03 * D.f0)), 1); this.keys.add('sprint'); hoof(h); if (l) h.x += (l[0] - D.f0 * 22 - h.x) * 0.08; h.spd = 160; this.aimAt = [P.x + D.f0 * 16, P.y - 90]; this.keys.add('aim'); if (t >= 1.35 && !D.f) { D.f = 1; this.tapped.add('fire'); } dust(h, 0, 0.7); } });

  /* 3. Kızıl çölde posta arabası baskını, arkada dinamit patlıyor */
  S.add('araba', { file: '03_stagecoach_ambush', t: 1.2, pre: 2.2, zoom: 5,
    setup(D) { this.time(16.6); this.purse(4, 40.2); const s = D.s = this.find({ types: [T.DESERT, T.REDROCK], near: [11792, 35500], maxR: 4600, pad: 7, town: 40, min: 0.92, step: 5, score: (x, y) => -this.trees(x, y, 1300, 60) - this.rough(x, y, 1300) }); this.clearLine([s[0] - 200, s[1]], [s[0] + 1300, s[1]], 110); this.go(s[0] - 96, s[1] + 54); this.ride(0); this.gun('schofield', 'pistol'); G.player.mask = 'mask_bandana'; const V0 = D.v = 150;
      const w = D.w = new Wagon(null, 0, 1, true, { x: s[0], y: s[1], ang: 0 }); w.body = '#6a1e18'; G.addEnt(w); w.update = function (dt) { this.x += V0 * dt; this.y += Math.sin(G.t * 1.6) * 6 * dt; this.spd = V0; this.mv = 2.4; this.phase = (this.phase || 0) + dt * 15; this.trail(); dust(this, 0, 1.1); };
      D.g = [0, 1].map(i => { const e = this.man(s[0] - 120 - i * 60, s[1] + [-24, 74][i], 'bandit', i + 1, { mounted: true, look: { mask: 'bandana', maskV: i + 3 } }); e.weapon = 'cattleman'; e.c0 = [3.32, 2.7][i]; return this.puppet(e, (q, dt) => { q.ang = 0; q.x += (w.x + [-84, 44][i] - q.x) * 0.2; dust(q, 0, 0.8); q.c0 -= dt; if (q.c0 <= 0) { q.c0 = 9; this.fire(q, 0, 27); } }); }); },
    tick(t, D) { const h = G.horse, P = G.player; this.go2(0, 1); this.keys.add('sprint'); hoof(h); h.x += (D.w.x - 28 - h.x) * 0.1; h.y += (D.s[1] + 50 - h.y) * 0.1; h.spd = D.v; this.aimAt = [P.x + 40, P.y - 66]; this.keys.add('aim'); if (t >= 0.86 && !D.b) { D.b = 1; G.explode(D.w.x + 96, D.s[1] - 62, null); G.hitStopT = 0; } if (t >= 1.15 && !D.f) { D.f = 1; this.tapped.add('fire'); } dust(h, 0, 0.8); } });

  /* 4. Dere kıyısında boz ayı çaprazdan saldırıyor */
  S.add('ayi', { file: '04_grizzly', t: 1.3, pre: 0.8, zoom: 5,
    setup(D) { this.time(9.2); this.purse(1, 18.4); const s = D.s = [33144, 9992]; this.go(s[0], s[1]); this.clear(s[0], s[1], 84); this.clearLine(s, [s[0] + 200, s[1] - 60], 46); const P = G.player; P.coat = 'coat_buck'; P.look.hatCol = '#7a5a38'; this.gun('winchester', 'repeater');
      const A = D.A = -0.33, at = (f, l) => [s[0] + Math.cos(A) * f + Math.sin(A) * l, s[1] + Math.sin(A) * f - Math.cos(A) * l], p0 = at(150, 118), p1 = at(46, 42), a = D.a = this.animal(p0[0], p0[1], 'bear'); this.clearLine(p0, p1, 40);   // f: nişan yönünde ileri, l: sola
      a.update = function (dt) { const d = Math.hypot(p1[0] - this.x, p1[1] - this.y), v = d > 3 ? 84 : 0, g = Math.atan2(p1[1] - this.y, p1[0] - this.x); this.x += Math.cos(g) * v * dt; this.y += Math.sin(g) * v * dt; this.ang = Math.atan2(P.y - this.y, P.x - this.x); this.mv = v ? 1.9 : 0.5; this.spd = v; this.phase = (this.phase || 0) + dt * 13; this.state = 'attack'; this.atkCd = 0.93; }; },
    tick(t, D) { const P = G.player; this.aimAt = [P.x + Math.cos(D.A - 0.52) * 66, P.y + Math.sin(D.A - 0.52) * 66]; this.keys.add('aim'); if (t >= 1.25 && !D.f) { D.f = 1; this.tapped.add('fire'); } } });

  /* 5. Karda kurt sürüsü */
  S.add('kurtlar', { file: '05_wolves', t: 1.36, pre: 1.2, zoom: 5,
    setup(D) { this.time(8.3); this.purse(9, 63.1); const s = D.s = this.find({ types: [T.SNOW], near: [14000, 5500], maxR: 5000, pad: 8, town: 40, min: 0.95, step: 6, score: (x, y) => -Math.abs(this.trees(x - 160, y - 60, 320, 140) - 9) - this.rough(x, y, 300) }); this.go(s[0], s[1]); this.clear(s[0], s[1], 74); const P = G.player; P.coat = 'coat_fur'; this.gun('winchester', 'repeater');
      D.w = [[-150, -60], [-60, -150], [70, -140], [160, -40], [120, 90]].map(([dx, dy], i) => { const a = this.animal(s[0] + dx, s[1] + dy, 'wolf'); a.update = function (dt) { if (this.dead) return; const q = Math.atan2(dy, dx), R = [46, 72, 84, 60, 50][i], tx = P.x + Math.cos(q) * R, ty = P.y + Math.sin(q) * R, d = Math.hypot(tx - this.x, ty - this.y), v = d > 4 ? [52, 48, 60, 50, 46][i] : 0, A = d > 4 ? Math.atan2(ty - this.y, tx - this.x) : Math.atan2(P.y - this.y, P.x - this.x); this.ang = A; this.x += Math.cos(A) * v * dt; this.y += Math.sin(A) * v * dt; this.mv = v / 40; this.spd = v; this.phase = (this.phase || i * 1.3) + dt * (4 + v * 0.16); this.state = 'attack'; this.atkCd = 0.93; }; return a; }); },
    tick(t, D) { const w = D.w[2]; this.aimAt = [w.x, w.y]; this.keys.add('aim'); if (t >= 1.33 && !D.f) { D.f = 1; this.tapped.add('fire'); } } });

  /* 6. Gece kasabada yangın: kova zinciri, oyuncu elinde kovayla */
  S.add('yangin', { file: '06_town_fire', t: 0.8, pre: 7, zoom: 3, yaw: 0.62,
    setup(D) { this.time(21.3); this.purse(5, 120); const t = D.t = TH.town('harlow'), L = t.buildings.filter(b => b.type === 'house' && b.door && !b.shut && !b.wip); G.spawnTick = this.spawn0; let ok = 0; for (const b of L) { this.go(b.door.x + 40, b.door.y + 60); G.tfire = G.fireNew(); for (let i = 0; i < 12; i++) G.spawnTick(); G.townStaff(t); if (G.fireStart(t, b)) { for (let i = 0; i < 20 && !G._fireS; i++) G.fireTick(); if (G._fireS && G._fireS.who.size > 4) { D.b = b; ok = 1; break; } } } if (!ok) throw new Error('yangın çıkmadı'); this.go(D.b.door.x + 34, D.b.door.y + 74); G.waypoint = null; for (const [id, w] of G._fireS.who) { const e = G.ents.find(q => q.res && q.res.id === id); if (e) { e.x = w.x; e.y = w.y; if (Math.hypot(w.x - G.player.x, w.y - G.player.y) < 48) e.y += 400; } } G.player.pail = 2; },
    tick(t, D) { const f = G._fireS && G._fireS.f, P = G.player; if (f) { f.h = 0.95; f.d = 0.3; } P.ang = -Math.PI / 2 - 0.62; if (t < 0.45) P.pail = 2; else if (!D.p) { D.p = 1; P.pour = { t: 0, dur: 0.7 }; } } });

})();
