'use strict';
/* Çekim sahnesi: oyunu açar, döngüyü durdurur, saati elle yürütür; sahne kurma yardımcıları (ST). */
(() => {
  const RND = Math.random; let seed = 1;
  const srnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const V = TR.V, ease = (k) => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };
  const HERO = { sex: 'm', skin: '#c8956a', hair: '#2a1c12', hairStyle: 0, beard: 8, beardLen: 0.5, hat: 'cowboy', hatCol: '#33261b', coat: '#4a3a2c', shirt: '#b8a888', pants: '#2e2820', eyes: '#3a4a56', coatLen: 0 };
  const ST = window.ST = {
    shots: {}, sfx: [], mv: null, keys: new Set(), tapped: new Set(), up: new Set(), aimAt: null, ease, V, cur: null, HERO,
    add(id, o) { this.shots[id] = o; },
    async boot(o) {
      TR.OW = o.size[0]; TR.OH = o.size[1]; TR.SS = o.ss;
      G.frame = () => {}; Cinema.play = async () => {};
      G.settings.guideNew = false; Object.assign(G.settings, { gfx: 2, smooth: 2, shadows: 2, weather: 1, smoke: 1, clouds: 1, fpsCap: 0, zoom: 2 }); G.applySettings();
      Math.random = srnd; seed = 77;
      await G.newGame({ name: 'Jack', look: { ...HERO }, bg: 'farm', difficulty: 'normal', pace: 'normal', story: false, slot: 1 });
      UI.closeAll(); UI.toast = () => {}; UI.feed = () => {}; UI.help = () => {}; UI.dialog = UI.dialog; G.hintOnce = () => {}; G.saveGame = () => {}; G.hintTick = () => {}; G.checkAchievements = () => {}; G.unlock = () => {};
      Debug.opt.god = true; G.godMode = true;
      // olay sesleri: kurguda müziğin altına aynı anda düşer
      const play = Audio_.play; Audio_.play = function (n, o2 = {}) { if (ST.rec !== undefined && ST.rec >= 0) ST.sfx.push({ t: ST.rec, n, vol: o2.vol === undefined ? 1 : o2.vol, rate: o2.rate || 1, x: o2.x, y: o2.y, e: o2.x === undefined ? null : [TR.eye[0], TR.eye[2]] }); try { return play.call(this, n, o2); } catch (e) {} };
      Audio_.footTick = Audio_.footTick || (() => {});
      G.weatherUpdate0 = G.weatherUpdate; G.spawnTick0 = G.spawnTick; G.ambientLife0 = G.ambientLife;
      const P = G.player; P.coat = 'coat_duster'; P.inv.coat_duster = 1; P.inv.hat_wide = 1; P.addItem('lantern', 1, true); P.weapon = 'fists';
      // oyuncu gerçek girdi yolundan yürütülür: yön (ST.mv), basılı tuşlar (ST.keys), tek basış (ST.tap), nişan noktası (ST.aimAt)
      Input.moveVec = () => ST.mv || { x: 0, y: 0, m: 0 }; Input.aimVec = () => ({ x: 0, y: 0, m: 0 });
      Input.down = (a) => ST.keys.has(a); Input.pressed = (a) => ST.tapped.has(a); Input.released = (a) => ST.up.has(a);
      Player.prototype.updateAim = function () { this.rsAim = false; const a = ST.aimAt; if (a) { this.aimAng = Math.atan2(a[1] - this.y, a[0] - this.x); this.aimDist = Math.hypot(a[0] - this.x, a[1] - this.y); } else this.aimAng = this.riding ? this.riding.ang : this.ang; };
      Player.prototype.pickTarget = function () { return null; };
      TR.on = true; TR.center = [G.player.x, G.player.y]; TR.eye = [G.player.x, 60, G.player.y + 90]; TR.at = [G.player.x, 20, G.player.y]; TR.radius = 300; TR.begin(); G.render(0.001); TR.resetHistory();
    },
    /* çekim hazırlığı: temiz sahne, kurulum, dünya parçaları, ön yürütme */
    async prepare(id, fps) {
      const S = this.cur = this.shots[id]; if (!S) throw new Error('çekim yok: ' + id);
      this.dt = 1 / fps; seed = S.seed || 1000 + id.length * 7; this.rec = -1; this.sfx = []; this.k = 0;
      this.reset(); TR.look = { ...TR.LOOK, ...(S.look || {}) }; TR.extra = []; TR.xl = []; TR.shFix = false; TR.shR = S.shR || 520; TR.radius = S.radius || 1500; TR.roll = 0; TR.hideP = false; TR.nocut = false; TR.smallFace = false; TR.resetHistory();
      const D = this.D = {}; if (S.setup) await S.setup.call(this, D);
      this.aim(0);
      const pre = S.pre === undefined ? 1.5 : S.pre, n = Math.round(pre / this.dt);
      G.render(this.dt);                                    // sahne parçaları kameranın çevresinde kurulur
      for (let i = 0; i < n; i++) { this.tick((i - n) * this.dt); if (i > n - 12) this.warm((i - n) * this.dt); }
      TR.resetHistory(); return { dur: S.dur };
    },
    aim(t) { const c = this.cur.cam.call(this, t, this.D); { const { look, hand, lag, low, roll, ...o } = c; Object.assign(TR, o); if (look) Object.assign(TR.look, look); } if (!c.center) { const f = V.norm(V.sub(TR.at, TR.eye)), d = TR.radius * 0.62; TR.center = [TR.eye[0] + f[0] * d, TR.eye[2] + f[2] * d]; } TR.phys.cam(t, c, this.dt); TR.eye[1] = Math.max(TR.eye[1], this.z(TR.eye[0], TR.eye[2]) + (c.low || 4.5)); TR.begin(); },
    tick(t) { G.fno = (G.fno || 0) + 1; if (this.cur.tick) this.cur.tick.call(this, t, this.D, this.dt); G.update(this.dt); TR.now = (TR.now || 0) + this.dt; TR.phys.step(this.dt); this.tapped.clear(); this.up.clear(); G.hitStopT = 0; if (this.cur.after) this.cur.after.call(this, t, this.D, this.dt); },
    skip(a, b) { for (let k = a; k < b; k++) { this.rec = k * this.dt; this.tick(k * this.dt); if (k >= b - 12) this.warm(k * this.dt); } },
    /* ısınma karesi: canlıların hareket durumu (adım, silahı kaldırma) çizimde ilerler; küçük boyda çizmek yeter */
    warm(t) { const q = TR.SS; TR.SS = 0.1; try { this.aim(t); G.render(this.dt); } finally { TR.SS = q; } },
    frame(k, q) { const t = k * this.dt; this.rec = t; this.tick(t); this.aim(t); const a = performance.now(); TR.pt0 = a; G.render(this.dt); const d = TR.snap(q); this.ms = performance.now() - a; if (!TR.on || G.settings.gfx !== 2) throw new Error('3B kapandı'); return d; },
    stat() { return `${D3.renderer.stats.draws || 0} çizim, ${TR.nPart} parçacık, ${G.ents.length} varlık, ${D3.stream.jobs.size} parça, ${Math.round(this.ms)} ms${TR.prof ? ' ' + TR.prof.map(q => q.join(':')).join(' ') : ''}`; },
    /* ---------------- sahne yardımcıları ---------------- */
    reset() {
      try { UI.closeAll(); } catch (e) {}
      if (G.binoc) G.binocOff(); if (G.posse) { for (const e of G.posse.ents) e.remove = true; G.posse = null; }
      const P = G.player; if (P.riding) P.dismount(); P.mountAnim = null; P.carry = null; P.rope = null; P.lantern = false; P.mask = null; P.aiming = false; P.deadeye = false; P.crouch = false; P.act = null; P.vx = P.vy = 0; P.heldTool = null; for (const w of ['winchester', 'repeater', 'rifle', 'shotgun', 'bow', 'lasso', 'schofield']) P.weapons.delete(w); P.sitAt = null; P.swing = 0; P.reloadT = 0; P.fireCd = 0; P.draw_ = 0; P.kneel = null; P.dead = false; UI.workTarget = null; G.treeFall = null; G.skiff = null; G.fishing = null; if (G.horse) { G.horse.load = []; G.horse.rearT = 0; G.horse.back = false; delete G.horse.update; }
      Object.assign(P, { hp: P.maxHp, hunger: 95, thirst: 95, energy: 95, clean: 95, drunk: 0, sick: 0, poison: 0 }); P.look = { ...HERO }; P._lk = null; P.coat = 'coat_duster'; P.weapon = 'fists';
      Object.assign(G.law, { level: 0, bounty: 0, maskBounty: 0 }); G.reports = []; G.camp = null; G.projs.length = 0; G.parts.list.length = 0; FX.smoke.length = 0; FX.tracks.length = 0; FX.leaves.length = 0; if (Juice.devils) Juice.devils.length = 0; if (Juice.flies) Juice.flies.length = 0;
      P._pose = null; P._arms = false; this.mv = null; this.keys.clear(); this.tapped.clear(); this.up.clear(); this.aimAt = null; D3.extraParts = null; G.trees0 = null;
      TH.clearNpcs(); for (const e of G.ents) if (e !== P && e !== G.horse) e.remove = true; G.ents = G.ents.filter(e => !e.remove);
      this.quiet(); this.weather('clear'); TR.phys.reset(); TR.phys.off = false;
    },
    quiet() { G.spawnTick = () => {}; G.weatherUpdate = () => {}; G.lawUpdate = () => {}; G.hunterTick = () => {}; G.storyTick = () => {}; G.survivalUpdate = () => {}; G.witnessUpdate = () => {}; G.legendTick = () => {}; /* efsanevi hayvanlar fragmanda görünmez (spoiler) */ },
    live() { G.spawnTick = G.spawnTick0; },
    time(h) { G.clock = Math.floor(G.clock / 1440) * 1440 + h * 60; },
    weather(type, i = 0, cloud) { G.weather = { type, t: 99999, i, cloud: cloud !== undefined ? cloud : type === 'clear' ? 0 : type === 'storm' ? 0.9 : type === 'rain' ? 0.8 : 0.5, fogI: type === 'fog' ? 1 : 0 }; for (let k = 0; k < 40; k++) G.envTick(0.5); },
    go(x, y) { TH.goto(x, y); G.insideB = G.world.buildingAtPx(x, y); D3.state.la = null; },
    park(x, y) { this.go(x, y); TR.hideP = true; const h = G.horse; if (h) { h.x = x + 9000; h.y = y; } },
    ride(ang) { const P = G.player, h = G.horse; h.dead = false; h.hp = h.maxHp; h.x = P.x; h.y = P.y; h.spd = 0; if (ang !== undefined) h.ang = ang; P.mountAnim = null; if (!P.riding) P.mount(h, true); P.mountAnim = null; return h; },
    npc(x, y, role, o = {}) { const n = new NPC(x, y, role, o); G.addEnt(n); return n; },
    animal(x, y, type) { const a = new Animal(x, y, type); G.addEnt(a); return a; },
    z(x, y) { return G.floorZ(x, y); },
    /* bir şeritteki engel sayısı (ağaç, kaya): açık yer seçmek için */
    trees(x, y, ang, len, w) { const W = G.world; let n = 0; const c = Math.cos(ang), q = Math.sin(ang); for (let d = 0; d < len; d += 16) for (let o = -w; o <= w; o += 16) { const X = x + c * d - q * o, Y = y + q * d + c * o, i = (Y >> 4) * WW + (X >> 4); if (W.solid[i] || W.obj[i] === O.OAK || W.obj[i] === O.PINE) n++; if (isWaterT(W.tile[i])) n += 0.5; } return n; },
    rough(x, y, ang, len) { let q = 0; const z = this.z(x, y); for (let d = 60; d <= len; d += 60) q += Math.abs(this.z(x + Math.cos(ang) * d, y + Math.sin(ang) * d) - z); return q / (len / 60); },
    gang(x, y, n, ang, o = {}) { return Array.from({ length: n }, (_, i) => { const e = this.npc(x + (o.dx || 0) * i + Math.sin(i * 2.4) * 16, y + (i - (n - 1) / 2) * (o.gap || 30), o.role || 'bandit', { mounted: true, look: { sex: 'm', skin: LOOKS.skin[(i * 2) % 5], hair: '#1a1410', hairStyle: 0, beard: [1, 4, 0, 3, 2][i % 5], beardLen: 0.5, hat: ['cowboy', 'wide', 'boss', 'cowboy', 'bowler'][i % 5], hatCol: ['#1a1614', '#3a2a1e', '#241c16', '#4a3a3a', '#1a1614'][i % 5], coat: ['#2a2420', '#3e2e22', '#26282c', '#4a2a20', '#33302a'][i % 5], shirt: '#8a7a64', pants: '#26201a', eyes: '#2a1a10', coatLen: 0.8, mask: o.mask === false ? null : ['#7a2018', '#2a2a30', '#5a4a30'][i % 3] } }); e.ang = ang; e.hAng = ang; e.hostile = false; e.weapon = 'cattleman'; e.mounted.col = ['#1c1512', '#4a2c1a', '#2a2422', '#6a4a30', '#8a8078'][i % 5]; return e; }); },
    go2(ang, m = 1) { this.mv = { x: Math.cos(ang), y: Math.sin(ang), m }; },
    /* uzun odaklı güneş planları: iki yöne de açık, düz, ağaçsız çöl (bir kez aranır) */
    flats() { if (this._fl) return this._fl; const W = G.world, s = this.find({ types: [T.DESERT], near: [9500, 41500], maxR: 7000, pad: 4, town: 50, min: 0.9, step: 10, score: (x, y) => { let q = 0; for (let d = -2600; d <= 2600; d += 130) for (const o of [-240, 0, 240]) { const t = W.tileAtPx(x + d, y + o); if (t !== T.DESERT && t !== T.SAND) q -= isWaterT(t) ? 6 : t === T.REDROCK || t === T.DRY ? 0.6 : 3; } const z = this.z(x, y); for (let d = -1300; d <= 1300; d += 65) q -= Math.max(0, this.z(x + d, y) - z + 1) * 0.5; return q + z * 0.12; } }); console.log('TR: düzlük', s.join(','), this.z(s[0], s[1])); return (this._fl = s); },
    bare(x, y, x1, w) { const W = G.world; for (let ty = (y - w) >> 4; ty <= (y + w) >> 4; ty++) for (let tx = Math.min(x, x1) >> 4; tx <= Math.max(x, x1) >> 4; tx++) { const i = ty * WW + tx; if (W.obj[i]) { W.obj[i] = 0; W.solid[i] = 0; W.invalidateChunkAt(tx * 16 + 8, ty * 16 + 8, true); } } },
    /* çevredeki nesneleri kaldır (kameranın yolu); keep(x, y, o) doğruysa kalır */
    clear(x, y, r, keep) { const W = G.world; for (let ty = (y - r) >> 4; ty <= (y + r) >> 4; ty++) for (let tx = (x - r) >> 4; tx <= (x + r) >> 4; tx++) { const i = ty * WW + tx, X = tx * 16 + 8, Y = ty * 16 + 8; if (!W.obj[i] || (X - x) ** 2 + (Y - y) ** 2 > r * r || (keep && keep(X, Y, W.obj[i]))) continue; W.obj[i] = 0; W.solid[i] = 0; W.invalidateChunkAt(tx * 16 + 8, ty * 16 + 8, true); } },
    clearLine(a, b, r) { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / r) + 1; for (let i = 0; i <= n; i++) this.clear(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n, r); },
    put(x, y, o, solid = 5) { const W = G.world, tx = x >> 4, ty = y >> 4, i = ty * WW + tx; W.obj[i] = o; W.solid[i] = solid; W.invalidateChunkAt(tx * 16 + 8, ty * 16 + 8, true); },
    mesh(fn) { const m = new D3.Mesh(4096); fn(m, D3); const g = new D3.GPUMesh(D3.renderer.gl, m, D3.renderer.gl.TRIANGLES); (D3.extraParts = D3.extraParts || []).push({ mesh: g }); return g; },
    /* kukla: NPC'nin aklı kapanır, konumu ve hareketi çekim verir */
    puppet(n, fn) { n.update = function (dt) { const x = this.x, y = this.y; fn.call(this, this, dt); const v = Math.hypot(this.x - x, this.y - y) / dt; this.spd = v; this.wspd = v; this.mv = v / 58; this.phase = (this.phase || 0) + dt * (this.mounted ? 3 + v * 0.1 : v * 0.2); if (this.mounted) this.hAng = this.ang; }; return n; },
    walk(n, ang, v) { return this.puppet(n, (e, dt) => { e.ang = ang; e.x += Math.cos(ang) * v * dt; e.y += Math.sin(ang) * v * dt; }); },
    /* belirli karo türlerinin yoğun olduğu açık yer; score ile en iyisi */
    find({ types, near, maxR = 6000, pad = 5, town = 12, min = 0.8, step = 4, score }) {
      const W = G.world, [nx, ny] = near; let best = null, bs = -1e18;
      const x0 = Math.max(12, (nx - maxR) >> 4), x1 = Math.min(WW - 12, (nx + maxR) >> 4), y0 = Math.max(12, (ny - maxR) >> 4), y1 = Math.min(WH - 12, (ny + maxR) >> 4);
      for (let ty = y0; ty < y1; ty += step) for (let tx = x0; tx < x1; tx += step) {
        const x = tx * TS + 8, y = ty * TS + 8; if (!types.includes(W.tile[ty * WW + tx]) || W.townAt(x, y, town)) continue; let n = 0, w = 0;
        for (let dy = -pad; dy <= pad; dy++) for (let dx = -pad; dx <= pad; dx++) { const t = W.tile[(ty + dy) * WW + tx + dx]; if (isWaterT(t)) w++; else if (types.includes(t)) n++; }
        if (w || n < (2 * pad + 1) ** 2 * min || W.blocked(x, y, 8)) continue; const s = score ? score(x, y) : -((x - nx) ** 2 + (y - ny) ** 2); if (s > bs) { bs = s; best = [x, y]; }
      }
      return best;
    },
    /* yıl: saat ileri alınır, kasabalar oyunun kendi kurallarıyla o yıla kadar gelişir (dünya kalıcı değişir: S.dirty) */
    year(y, h = 15) { G.clock = ((y - START_YEAR) * G.dpy + 1) * 1440 + h * 60; G.devYear(y, false); G.devFlush(true); },
    /* kasabadan ve sudan uzak, düz ve ağaçsız doğu-batı yol parçası */
    road(near = [22000, 20000], L = 900) { const W = G.world; let b = null; for (const r of W.roads) for (let i = 0; i + 1 < r.pts.length; i++) { const p = r.pts[i]; let j = i; while (j + 1 < r.pts.length && Math.abs(r.pts[j + 1][1] - p[1]) < 26 && Math.abs(r.pts[j + 1][0] - p[0]) > Math.abs(r.pts[j][0] - p[0])) j++; const q = r.pts[j], len = Math.abs(q[0] - p[0]); if (len < L) continue; const x = (p[0] + q[0]) / 2, y = (p[1] + q[1]) / 2; if (W.townAt(x, y, 40)) continue; let w = 0; for (let d = -500; d <= 500; d += 50) for (const o of [-120, 0, 120, 260]) if (W.isWaterPx(x + d, y + o)) w++; const s = -this.trees(x - 450, y, 0, 900, 160) * 1.5 - Math.hypot(x - near[0], y - near[1]) * 0.002 - w * 4 - this.rough(x - 400, y, 0, 800) * 0.4; if (!b || s > b[0]) b = [s, x, y, len]; } return b && b.slice(1); },
    /* yere konmuş yanan fener: model, ışık, parıltı */
    lantern(x, y, h, o = {}) { const PH = TR.phys, z = h === undefined ? this.z(x, y) + 5.4 : h, B = new Float32Array(24 * 16); B.set(D3.M4.translate(x, z, y), 0); const m = PH.make('lamp1', () => {}, 8); PH.att.push({ e: null, mesh: this._lm || (this._lm = new D3.GPUMesh(D3.renderer.gl, D3.buildEquipment('lantern', true), D3.renderer.gl.TRIANGLES)), B, frame: () => B.subarray(0, 16) }); const L = { x, y, z, k: o.k || 1.5, r: o.r || 130 }; TR.extra.push(() => { const f = L.k * (0.90 + 0.10 * Math.sin(TR.now * 11 + x) * Math.sin(TR.now * 7.3)); TR.xl = TR.xl.filter(q => q.id !== L); TR.xl.push({ id: L, p: [x, z - 1.5, y], r: L.r, c: [1.0, 0.70, 0.36], k: f }); TR.puff(x, y, z - 2.2, 5.5, [1.9, 1.05, 0.40], 0.40 * f, 2, 1.5); }); return L; },
    /* ölü bir figüran: üstünde ve omuzda taşınan */
    corpse(x, y, look = {}) { const n = this.npc(x, y, 'bandit', { look: { sex: 'm', skin: '#c89a74', hair: '#2a1c12', hairStyle: 0, beard: 4, beardLen: 0.5, hat: 'none', hatCol: '#1a1614', coat: '#3a3028', shirt: '#9a8a70', pants: '#2a2620', eyes: '#2a1a10', coatLen: 0, ...look } }); n.dead = true; n.hp = 0; n.looted = true; n.die = null; n.evidence = false; n.state = 'dead'; n.update = () => {}; return n; },
    /* vurulan adam: bez bebek olur, şapkası uçar */
    shot(n, dir, o = {}) { const PH = TR.phys, v = o.v || 95, c = Math.cos(dir), s = Math.sin(dir), hd = PH.boneAt(n, 3, [0.2, 24.5, 0]) || [n.x, this.z(n.x, n.y) + 25, n.y]; const r = PH.ragdoll(n, { hit: { v: [c * v, o.up || 26, s * v], at: o.at || [1, 15.5, (Math.random() - 0.5) * 4], r: o.r || 46 }, keep: 1, ...o, v: null }); if (o.hat !== false && n.look.hat && n.look.hat !== 'none') { const col = n.look.hatCol; n.look = { ...n.look, hat: 'none' }; n._lk = null; PH.hat(hd, [c * v * 0.45 + (Math.random() - 0.5) * 20, 74 + Math.random() * 30, s * v * 0.45 + (Math.random() - 0.5) * 20], [(Math.random() - 0.5) * 9, 7, (Math.random() - 0.5) * 9], col); } n.mounted = null; n.fallen = true; n.hostile = false; r.onHit = (i, p, dv) => { if (dv > 70 && i !== 7 && i !== 8) PH.dust(p[0], p[2], 5, 0.55); }; for (let i = 0; i < 12; i++) PH.bit({ p: [n.x, this.z(n.x, n.y) + 16, n.y], v: [c * 40 + (Math.random() - 0.5) * 40, 10 + Math.random() * 30, s * 40 + (Math.random() - 0.5) * 40], s: 0.32, c: [0.22, 0.02, 0.02], a: 0.8, k: 5, d: 0.8 }); return r; },
    /* iki nokta arasında yumuşak geçiş */
    mix(a, b, k) { return a.map((v, i) => v + (b[i] - v) * k); },
    pol(x, y, ang, d) { return [x + Math.cos(ang) * d, y + Math.sin(ang) * d]; },
  };
})();
