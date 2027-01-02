'use strict';
/* ==========================================================
   FRONTIER'S END — surlu yerleşkeler: kale ve hapishane
   (G nesnesine eklenir)
   Fort Calder, çölde surlu bir askerî kale; Ironstone, yalnız
   mahkûmların tutulduğu taş duvarlı hapishane (js/prison.js).
   İkisi de dünya dosyasında yoktur: oyun açılırken kayıttaki
   bütün binalardan sonra kurulur (bina numaraları kaymaz). Her
   yerleşkenin birkaç yedek yeri vardır; oyuncunun evine, kampına
   ya da kendisine denk gelen yer atlanır, seçilen yer kayda
   yazılır (G.cmp). Zemin düzlenir, kapıdan yola patika iner.
   Nöbetçiler görevlerini saate göre yapar: kapı, kule, devriye,
   talim, ateş başı, uyku. İzinsiz giren önce uyarılır.
   ========================================================== */
const CMP = {
  fort: {
    n: 'Fort Calder', icon: 'fort', W: 50, H: 40, wall: O.PALIS, gate: [23, 26], sites: [[1692, 1868], [1876, 1340], [1764, 1476], [2324, 1628]],
    b: [['forthq', 19, 3, 12, 8], ['barracks', 3, 5, 14, 8], ['barracks', 33, 5, 14, 8], ['armory', 39, 18, 8, 7], ['barn', 3, 18, 8, 7], ['sutler', 38, 29, 8, 6], ['guardhut', 14, 33, 6, 5]],
    tw: [[2, 2], [47, 2], [2, 37], [47, 37]], flag: [25, 20], fire: [9, 31], loose: [36, 0],
    o: [[O.CANNON, 20, 34], [O.CANNON, 29, 34], [O.CANNON, 16, 14], [O.CANNON, 33, 14], [O.WELL, 13, 28], [O.TROUGH, 5, 26], [O.TROUGH, 7, 26], [O.HITCH, 12, 20], [O.HITCH, 12, 23], [O.HAY, 11, 17], [O.HAY, 12, 17], [O.CRATE, 36, 19], [O.CRATE, 37, 19], [O.CRATE, 37, 20], [O.BARREL, 36, 21], [O.BARREL, 47, 31], [O.BARREL, 47, 32], [O.CRATE, 47, 34],
      [O.BENCH, 20, 12], [O.BENCH, 30, 12], [O.LAMP, 18, 13], [O.LAMP, 32, 13], [O.LAMP, 18, 28], [O.LAMP, 32, 28], [O.LAMP, 21, 37], [O.LAMP, 28, 37], [O.LAMP, 21, 42], [O.LAMP, 28, 42], [O.CAMPFIRE, 9, 31], [O.TENT, 40, 25], [O.TENT, 44, 26]],
    yard: [15, 15, 34, 31],   // tören alanı
    look: { coat: '#2a3a58', pants: '#56688a', outfit: 'cavalry', shirt: '#ddd4c0', hatCol: '#26334c' },
  },
};
const CMP_H = 38;   // kule platformunun yüksekliği

const CompoundSystems = {
  cmpNew() { return {}; },
  /* Kayıttan yalnız seçilen yer ve sayaçlar gelir */
  cmpLoad(d) { const C = {}; if (d && typeof d === 'object') for (const k in CMP) { const q = d[k]; if (q && isFinite(q.s)) C[k] = { s: q.s | 0, pass: +q.pass || 0, loot: q.loot && typeof q.loot === 'object' ? q.loot : {}, dead: q.dead && typeof q.dead === 'object' ? q.dead : {} }; } return C; },
  cmpSave() { const o = {}; for (const k in this.cmp || {}) { const C = this.cmp[k]; o[k] = { s: C.s, pass: Math.round(C.pass || 0), loot: C.loot, dead: C.dead, b: C.bs && C.bs.length ? C.bs[0].id : undefined }; } return o; },
  /* Binalarla birlikte en son kurulur. keep: kayıttaki oyuncu, at, kamp, yük (SaveMove.keepOff) */
  cmpMount(saved, keep = []) {
    this.cmp = this.cmpLoad(saved); const W = this.world;
    for (const k in CMP) {
      const D = CMP[k]; let C = this.cmp[k];
      if (!C) { const s = D.sites.findIndex(p => this.cmpFree(D, p, keep)); C = this.cmp[k] = { s, pass: 0, loot: {}, dead: {} }; }
      if (C.s < 0 || !D.sites[C.s]) continue;
      try { this.cmpBuild(k, C, D); } catch (e) { console.warn('yerleşke kurulamadı', k, e); C.X = undefined; }
    }
  },
  /* Yer uygun mu: oyuncunun evi, işletmesi, kampı ya da kendisi orada değil */
  cmpFree(D, p, keep) {
    const x0 = p[0] - 8, y0 = p[1] - 8, x1 = p[0] + D.W + 8, y1 = p[1] + D.H + 30, hit = (x, y, r = 0) => x + r >= x0 && x - r <= x1 && y + r >= y0 && y - r <= y1, W = this.world;
    if (keep.some(q => hit(q.x, q.y, q.r))) return false; if ((this.homes || []).some(h => hit(h.tx, h.ty, 14))) return false;
    if (this.camp && hit(this.camp.x >> 4, this.camp.y >> 4, 6)) return false; if (this.hideout && hit(this.hideout.x >> 4, this.hideout.y >> 4, 14)) return false;
    return !W.buildings.some(b => hit(b.x + (b.w >> 1), b.y + (b.h >> 1), 8));
  },
  cmpBuild(k, C, D) {
    const W = this.world, [X, Y] = D.sites[C.s], put = (x, y, o) => { const i = (Y + y) * WW + X + x; W.obj[i] = o; W.flags[i] |= 1; };
    Object.assign(C, { k, D, X, Y, bs: [], up: false, ents: [], al: 0, warn: 0 });
    for (let y = -2; y < D.H + 3; y++) for (let x = -2; x < D.W + 2; x++) { const i = (Y + y) * WW + X + x; W.obj[i] = 0; W.flags[i] |= 1; W.tile[i] = T.TOWN; }
    const gx = X + (D.gate[0] + D.gate[1] + 1) / 2, gy = Y + D.H; C.gx = gx * TS; C.gy = gy * TS;
    // kapıdan en yakın yola patika
    let rd = null; for (let r = 4; r < 90 && !rd; r++) for (let q = 0; q <= r * 2; q++) { const dx = q & 1 ? (q + 1) >> 1 : -(q >> 1), i = (gy + r) * WW + Math.round(gx) + dx; if (gy + r < WH && Math.abs(dx) <= r && W.tile[i] === T.ROAD) { rd = [gx + dx, gy + r]; break; } }
    if (rd) { const mx = (gx + rd[0]) / 2, my = (gy + rd[1]) / 2; W.rasterRoad([[gx - 0.5, gy], [gx - 0.5, gy + 4], [lerp(gx, mx, 0.6), lerp(gy + 4, my, 0.7)], [mx, my + 1], [lerp(mx, rd[0], 0.6), lerp(my, rd[1], 0.55)], [rd[0], rd[1]]], 1.4, 'road'); for (let y = gy; y <= rd[1] + 1; y++) for (let x = Math.min(gx, rd[0]) - 4 | 0; x <= Math.max(gx, rd[0]) + 4; x++) { const i = y * WW + x; if (W.tile[i] === T.ROAD) W.obj[i] = 0; } }
    C.rd = rd;
    for (let x = 0; x < D.W; x++) { put(x, 0, D.wall); if (x < D.gate[0] || x > D.gate[1]) put(x, D.H - 1, D.wall); }
    for (let y = 1; y < D.H - 1; y++) { put(0, y, D.wall); put(D.W - 1, y, D.wall); }
    for (const [o, x, y] of D.o) put(x, y, o); for (const [x, y] of D.tw) put(x, y, O.WTOWER); if (D.flag) put(D.flag[0], D.flag[1], O.FLAGPOLE);
    for (const [ty, x, y, w, h] of D.b) { const b = W.addBuilding(ty, X + x, Y + y, null, Tr(BUILDINGS[ty].n), { w, h, cmp: k }); C.bs.push(b); }
    for (const [o, x, y] of D.o) if (o === O.LAMP) W.lights.push({ x: (X + x) * TS + 8, y: (Y + y) * TS - 4, r: 74, type: 'lamp' }); else if (o === O.CAMPFIRE) W.lights.push({ x: (X + x) * TS + 8, y: (Y + y) * TS + 4, r: 92, type: 'fire' });
    W._lN = -1; if (!W.pois.some(p => p.id === 'cmp_' + k)) W.addPOI({ kind: 'comp', id: 'cmp_' + k, n: Tr(D.n), icon: D.icon, tx: Math.round(gx), ty: gy + 3 });
    this.cmpGate(C, false, true); W.refreshArea(X - 4, Y - 4, X + D.W + 4, (rd ? rd[1] : Y + D.H) + 4);
  },
  cmpIn(C, x, y, pad = 0) { return C && C.X !== undefined && x > C.X * TS - pad && y > C.Y * TS - pad && x < (C.X + C.D.W) * TS + pad && y < (C.Y + C.D.H) * TS + pad; },
  cmpAt(x, y, pad = 0) { for (const k in this.cmp || {}) if (this.cmpIn(this.cmp[k], x, y, pad)) return this.cmp[k]; return null; },
  cmpB(C, ty, n = 0) { return C.bs.filter(b => b.type === ty)[n] || null; },
  cmpDoorOpen(b) { return !b.def.lock; },

  /* ---------------- kapı ---------------- */
  /* Kapının dört karosu: kapalıyken geçilmez (W._guards: karo hep dolu sayılır) */
  cmpGate(C, open, now) {
    const W = this.world, D = C.D, G_ = W._guards || (W._guards = new Set()), y = C.Y + D.H - 1; if (C.open === open && !now) return; C.open = open;
    for (let x = D.gate[0]; x <= D.gate[1]; x++) { const i = y * WW + C.X + x; if (open) G_.delete(i); else G_.add(i); W.solid[i] = open ? 0 : 1; } W.pathVer++;
    if (C.leaf) { for (const l of C.leaf) l.jd.to = open ? 1 : 0; if (!now) Audio_.play('door_open', { x: C.gx, y: C.gy, vol: 0.9, rate: 0.55 }); }
  },
  cmpGateStep(l, dt) { const q = l.jd; q.k = clamp(q.k + Math.sign(q.to - q.k) * Math.min(Math.abs(q.to - q.k), dt * 0.8), 0, 1); l.ang = ActorMotion.ease(q.k) * (q.l ? 1.62 : -1.62); },
  cmpGateWant(C) {
    const P = this.player, h = this.hour, near = dist2(P.x, P.y, C.gx, C.gy - 8) < 90 * 90; if (C.al >= 2) return false;
    if (C.k === 'fort') return (h >= 6 && h < 20) || (near && (C.pass > this.clock || this.cmpIn(C, P.x, P.y)));
    return near && !(this.jail.me && this.jail.me.pl === 'prison') && (C.pass > this.clock || this.cmpIn(C, P.x, P.y)) || C.van > 0;
  },

  /* ---------------- görevliler ---------------- */
  cmpLook(C, seed, o = {}) { const R = new RNG(this.personalSeed(C.k + ':' + seed)), lk = randomLook('m', R); return Object.assign(wearSet(lk, { outfit: 'jacket', sp: 0, pp: 0, skirt: 0 }), { hat: 'flat', coatLen: 0 }, C.D.look, o); },
  cmpAdd(C, id, r, x, y, o = {}) {
    if (C.dead[id] !== undefined) { if (this.day - C.dead[id] < 3) return null; delete C.dead[id]; }
    const R = new RNG(this.personalSeed(C.k + ':ad:' + id)), nm = (o.rank ? o.rank + ' ' : '') + R.pick(NAMES.last), e = new NPC(C.X * TS + x * TS, C.Y * TS + y * TS, o.role || 'law', { look: this.cmpLook(C, id, o.look), name: nm, weapon: o.weapon === undefined ? 'repeater' : o.weapon, state: 'idle', money: rnd(0.5, 2) });
    e.post = Object.assign({ C, id, r, x: e.x, y: e.y, ang: Math.PI / 2, t: rnd(0, 3) }, o.post); e.ang = e.post.ang; e.keep = true; e.home = { x: e.x, y: e.y, r: 30 }; e.smk = r === 'gate' || r === 'squad'; this.addEnt(e); C.ents.push(e); return e;
  },
  cmpSpawn(C) {
    C.up = true; C.ents = []; const D = C.D, gx = (D.gate[0] + D.gate[1] + 1) / 2;
    for (const s of [0, 1]) { const l = new TownProp((C.X + (s ? D.gate[1] + 1 : D.gate[0])) * TS, (C.Y + D.H - 1) * TS + 8, 'cmpgate', { n: (C.k === 'fort' ? 0 : 1) + s * 2 }); l.jd = { k: C.open ? 1 : 0, to: C.open ? 1 : 0, l: s }; l.update = function (dt) { G.cmpGateStep(this, dt); }; l.low = false; this.addEnt(l); (C.leaf || (C.leaf = []))[s] = l; C.ents.push(l); }
    if (D.loose) { const h = new TownProp((C.X + D.loose[0]) * TS + 8, (C.Y + D.loose[1]) * TS + 8, 'cmphole', { n: C.k === 'fort' ? 0 : 1 }); this.addEnt(h); C.ents.push(h); }
    D.tw.forEach(([x, y], i) => this.cmpAdd(C, 'kule' + i, 'tower', x + 0.5, y + 0.5, { rank: this.cmpRank(C, 0), weapon: 'rifle', post: { base: Math.atan2(y - D.H / 2, x - D.W / 2) } }));
    for (const s of [-1, 1]) this.cmpAdd(C, 'kapi' + (s + 1), 'gate', gx + s * 3.6, D.H + 0.9, { rank: this.cmpRank(C, 0) });
    const M = 2.6, ring = [[M, 5], [M, D.H - 5], [D.W - M, D.H - 5], [D.W - M, 5]];
    for (const s of [0, 1]) this.cmpAdd(C, 'devriye' + s, 'patrol', ring[s * 2][0], ring[s * 2][1], { rank: this.cmpRank(C, 0), post: { ring: ring.map(p => [(C.X + p[0]) * TS, (C.Y + p[1]) * TS]), pi: s * 2 + 1 } });
    if (C.k === 'fort') this.fortSpawn(C); else if (this.prisonSpawn) this.prisonSpawn(C);
  },
  cmpRank(C, k) { return C.k === 'fort' ? [Tr('Er'), Tr('Çavuş'), Tr('Binbaşı'), Tr('Levazımcı')][k] : [Tr('Gardiyan'), Tr('Başgardiyan'), Tr('Müdür')][k]; },
  cmpClear(C) { C.up = false; for (const e of C.ents) e.remove = true; C.ents = []; C.leaf = null; C.al = 0; C.warn = 0; },
  /* saniyede bir */
  cmpTick() {
    const P = this.player; for (const k in this.cmp || {}) {
      const C = this.cmp[k]; if (C.X === undefined) continue; const cx = (C.X + C.D.W / 2) * TS, cy = (C.Y + C.D.H / 2) * TS, d2 = dist2(P.x, P.y, cx, cy);
      if (!C.up) { if (d2 < 1050 * 1050) this.cmpSpawn(C); else continue; } else if (d2 > 1450 * 1450) { this.cmpClear(C); continue; }
      for (const e of C.ents) if (e.dead && e.post && C.dead[e.post.id] === undefined) C.dead[e.post.id] = this.day; C.ents = C.ents.filter(e => !e.remove);
      if (C.van > 0) C.van--; this.cmpGate(C, this.cmpGateWant(C)); this.cmpGuard(C); if (k === 'prison') this.prisonTick(C); else this.fortTick(C);
    }
  },
  /* oyuncuyu gören görevli: gündüz uzaktan, gece ve çömelmişken yakından */
  cmpEye(C, r0) {
    const P = this.player, dark = this.hour >= 20.5 || this.hour < 5.5, lit = P.lantern || !dark, r = (r0 || 270) * (lit ? 1 : 0.6) * (P.crouch ? 0.5 : 1); let best = null, bd = r * r;
    for (const e of C.ents) { if (!e.post || e.dead || e.bound || e.hide || e.state === 'sleep' || e.post.con || (e.doze && dist2(e.x, e.y, P.x, P.y) > 34 * 34)) continue; const tw = e.post.r === 'tower', d = dist2(e.x, e.y, P.x, P.y) * (tw ? 0.7 : 1); if (d < bd && (tw ? !this.world.indoorPx(P.x, P.y) : this.los(e.x, e.y, P.x, P.y))) { bd = d; best = e; } }
    return best;
  },
  cmpOk(C) { const m = this.jail.me; return C.pass > this.clock || !!(m && m.pl === 'prison' && C.k === 'prison'); },
  /* İzinsiz giren: önce uyarı, süre dolunca suç */
  cmpGuard(C) {
    const P = this.player, inn = this.cmpIn(C, P.x, P.y, -4), ib = this.insideB, sec = inn && ib && ib.cmp === C.k && ib.def.lock; if (P.hp <= 0) return;
    if (!inn) { if (C.warn) C.warn = 0; if (C.al && (this.law.level === 0 || !this.cmpIn(C, P.x, P.y, 500))) C.al = 0; return; }
    if (this.law.level > 0) { if (!C.al && this.cmpEye(C, 300)) { C.al = 2; } return; }
    if (this.cmpOk(C) && !sec) { C.warn = 0; C.al = 0; if (C.pass && C.pass - this.clock < 25 && C.pass > this.clock && !C.bell) { C.bell = 1; const e = this.cmpEye(C, 500); if (e) e.say(Tr('Ziyaret bitiyor. Kapı şu tarafta.'), 3); } return; }
    const e = this.cmpEye(C); if (!e) { if (C.warn > 0) C.warn = Math.max(1, C.warn - 0.5); return; }
    if (!C.warn) { C.warn = 1; C.al = 1; e.say(C.k === 'fort' ? pick([Tr('Dur! Burası askerî bölge!'), Tr('Hey! Buraya sivil giremez!')]) : pick([Tr('Dur! Hapishane bahçesinde ne arıyorsun?'), Tr('Hey! Ziyaret günü değil!')]), 3); UI.feed(Tr`🚫 ${Tr(C.D.n)}: iznin yok. Çabuk dışarı çık.`, 'warn'); this.hintOnce('cmp', Tr('Gündüz kapıdaki nöbetçiden ziyaret izni isteyebilirsin.'), 8); return; }
    C.warn += sec ? 3 : 1; if (C.warn === 6 && !sec) e.say(Tr('Son uyarı! Kapıya yürü!'), 2.5);
    if (C.warn > 10) { C.al = 2; C.warn = 1; e.say(Tr('Yakalayın!'), 2); this.crime('trespassMil', P.x, P.y, e); for (const o of C.ents) if (o.post && !o.post.con && o.isLaw && !o.dead && !o.bound && dist2(o.x, o.y, P.x, P.y) < 520 * 520) { o.hostile = true; if (o.state === 'sit' || o.state === 'sleep') o.state = 'idle'; o.floorSit = false; o.act3 = o.post.r === 'tower' ? o.act3 : null; } }
  },

  /* ---------------- görev (js/entities.js NPC.update kancası) ---------------- */
  postNpc(e, dt, pd) {
    const q = e.post, C = q.C; if (q.r === 'fab') return this.fabNpc(e, q, C, dt, pd); /* fabrika işçisi (js/factory.js) */ if (q.r === 'tower') { this.cmpTower(e, q, C, dt, pd); return true; }
    if (q.pl && !e.hostile && !e.talk && this.plotStep(e, q, C, dt, pd)) return true;   // kendi planının peşinde (js/plotters.js)
    if (e.hostile || e.nc || e.feud) { q.legs = null; q.tk = null; e.act3 = null; e.floorSit = false; return false; }
    if (e.talk) { e.mv = 0; return true; } const P = this.player, h = this.hour;
    if (q.r === 'gate') {
      if (dist2(e.x, e.y, q.x, q.y) > 36) { this.navGo(e, q.x, q.y, dt, 44, { near: 4 }); return true; } if (this.guardDoze(e, dt)) return true; e.mv = 0; const a = pd < 110 ? Math.atan2(P.y - e.y, P.x - e.x) : Math.PI / 2; e.ang = turnTo(e.ang, a, dt * 3); if (pd > 60) this.standTick(e, dt, 0.06); return true;
    }
    if (q.r === 'patrol') {
      const p = q.ring[q.pi]; if (q.t > 0) { q.t -= dt; e.mv = 0; e.ang += Math.sin(this.t * 1.3 + e.id) * dt * 0.8; return true; }
      const n = this.hour >= 20 || this.hour < 5.5; e.lantern = n ? 1 : undefined; const r = this.navGo(e, p[0], p[1], dt, 27, { near: 6 }); if (r !== 'moving') { q.pi = (q.pi + 1) % q.ring.length; q.t = rnd(2, 5); } return true;
    }
    if (q.r === 'desk') { e.mv = 0; if (pd < 70) e.ang = turnTo(e.ang, Math.atan2(P.y - e.y, P.x - e.x), dt * 3); else { e.ang = turnTo(e.ang, q.ang, dt * 2); this.standTick(e, dt, 0.08); } return true; }
    if (q.r === 'squad') return this.fortSquad(e, q, C, dt, pd, h);
    return this.prisonNpc ? this.prisonNpc(e, q, C, dt, pd, h) : true;
  },
  /* Kuledeki nöbetçi: platformda durur, çevreyi tarar; alarmda oradan ateş eder */
  cmpTower(e, q, C, dt, pd) {
    e.x = q.x; e.y = q.y; e.mv = 0; if (!e.act3) e.act3 = (p, root) => { root[13] += CMP_H; }; e.stuck = 0; if (this.plotTower(e, q, C, dt) || this.guardDoze(e, dt)) return; const P = this.player, see = pd < 440 && !this.world.indoorPx(P.x, P.y) && P.hp > 0;
    if (e.hostile && this.law.level === 0 && !e.personal) e.hostile = false;
    if (!e.hostile && this.law.level > 0 && this.suspect() && see && pd < 330) e.hostile = true;
    const a = Math.atan2(P.y - e.y, P.x - e.x); if (e.hostile && see) {
      e.ang = turnTo(e.ang, a, dt * 4); e.gAim = true; if ((q.cd = (q.cd === undefined ? 1.6 : q.cd) - dt) <= 0 && Math.abs(angDiff(e.ang, a)) < 0.2) {
        q.cd = rnd(2.2, 3.6); const x = e.x + Math.cos(a) * 8, y = e.y + Math.sin(a) * 8 - 20; Audio_.shot('rifle', 0.8, e.x, e.y); this.parts.add('flash', x, y, 0, 0, 0.06, 3.5); const t = this.parts.add('tracer', x, y, 0, 0, 0.08, 1); if (t) { t.x2 = P.x + rnd(-6, 6); t.y2 = P.y + rnd(-6, 6); }
        const acc = clamp(0.42 - pd / 1400 - Math.hypot(P.vx || 0, P.vy || 0) / 600 - (P.crouch ? 0.1 : 0), 0.08, 0.4); if (chance(acc)) { Juice.hurtFrom(e.x, e.y); P.hurt(rnd(11, 17), 'kanun', 'body'); }
      }
      return;
    }
    e.gAim = false; e.ang = turnTo(e.ang, pd < 200 && see ? a : q.base + Math.sin(this.t * 0.25 + e.id) * 1.1, dt * 1.2);
  },

  /* ---------------- hedefe yürüyüş: avluda yol bularak, bina içinde düz ---------------- */
  /* tg: { x, y, ang, k: stand/sit/sleep/…, b: bina, via: iç yol noktaları, up } */
  cmpTo(e, q, tg, dt, sp = 34) {
    if (q.tk !== tg.id) {
      q.tk = tg.id; q.at = false; e.act3 = null; e.floorSit = false; if (e.state === 'sit' || e.state === 'sleep') e.state = 'idle'; e.anim = null; e.nav = null; const L = [], B = this.world.buildingAtPx(e.x, e.y), out = (b) => [[b.door.x, b.door.y - 14, 0], [b.door.x, b.door.y + 9, 0]];
      if (B && B === tg.b && q.via) { for (const p of [...q.via].reverse()) L.push([p[0], p[1], 0]); } else if (B && B !== tg.b) { if (q.via) for (const p of [...q.via].reverse()) L.push([p[0], p[1], 0]); L.push(...out(B)); }
      if (tg.b) { if (B !== tg.b) { const o = out(tg.b); L.push([o[1][0], o[1][1], 1], [...o[0]]); } for (const p of tg.via || []) L.push([p[0], p[1], 0]); L.push([tg.x, tg.y, 0]); } else L.push([tg.x, tg.y, 1]);
      q.legs = L; q.via = tg.b ? tg.via : null;
    }
    if (q.at) { e.mv = 0; return true; }
    const p = q.legs[0]; let ok; if (p[2]) { const r = this.navGo(e, p[0], p[1], dt, sp, { near: 5 }); ok = r !== 'moving'; if (r === 'fail' && !this.onScreen(e.x, e.y, 60)) { e.x = p[0]; e.y = p[1]; } } else ok = this.jailStep(e, p[0], p[1], dt, sp) || (!!q.tol && q.legs.length > 1 && dist2(e.x, e.y, p[0], p[1]) < q.tol * q.tol);
    if (ok) { q.legs.shift(); if (!q.legs.length) { q.at = true; this.cmpSettle(e, tg); } } return false;
  },
  cmpSettle(e, tg) {
    e.mv = 0; if (tg.ang !== undefined) e.ang = tg.ang; if (tg.k === 'sleep') { const up = tg.up || 0; e.state = 'sleep'; e.act3 = up ? (p, root) => { root[13] += up; } : null; } else if (tg.k === 'sit') { e.state = 'sit'; e.floorSit = !tg.up; } else if (tg.k === 'bars') e.act3 = JAIL_POSE.bars;
  },
  /* oyuncudan uzakta, gözden ırakta: yürütmeden yerine koyar (kaleye yaklaşınca herkes işinin başındadır) */
  cmpSnap(e, q, tg) { e.x = tg.x; e.y = tg.y; q.tk = tg.id; q.legs = []; q.at = true; q.via = tg.b ? tg.via : null; e.act3 = null; e.floorSit = false; e.state = 'idle'; this.cmpSettle(e, tg); e._seat = e.state === 'sit' || e.state === 'sleep' ? e.state : null; },
  /* koğuştan çıkış: yatağın yanından ara yola, kapıya, dışarı. İçerideyken true */
  cmpExit(e, dt, sp) {
    const B = this.world.buildingAtPx(e.x, e.y); if (!B) return false; const X = B.door.x, ay = Math.min((B.y + 4) * TS, B.door.y - 16), off = Math.abs(e.x - X) > 2.5;
    if (off && e.y < B.door.y - 12) { if (Math.abs(e.y - ay) > 2.5) this.jailStep(e, e.x, ay, dt, sp); else this.jailStep(e, X, ay, dt, sp); } else this.jailStep(e, X, B.door.y + 10, dt, sp); return true;
  },
  /* koğuştaki yataklar: [x, y, iç yol] */
  cmpBeds(b) {
    if (b._beds) return b._beds; const W = this.world, L = []; for (let ly = 1; ly < b.h - 1; ly++) for (let lx = 1; lx < b.w - 1; lx++) if (W.obj[(b.y + ly) * WW + b.x + lx] === O.BED) L.push([(b.x + lx) * TS + 8, (b.y + ly) * TS + 16]);
    const ay = (b.y + 4) * TS; return b._beds = L.map(p => ({ x: p[0], y: p[1], via: [[b.door.x, ay], [p[0] + (p[0] > b.door.x ? -9 : 9), ay]] }));
  },

  /* ---------------- kale ---------------- */
  fortSpawn(C) {
    const D = C.D, hq = this.cmpB(C, 'forthq'), su = this.cmpB(C, 'sutler');
    for (let i = 0; i < 6; i++) { const e = this.cmpAdd(C, 'er' + i, 'squad', 24 + i, 18, { rank: this.cmpRank(C, i ? 0 : 1), post: { i } }); if (e) { const tg = this.fortPlan(C, i, this.hour); if (tg.k !== 'drill') this.cmpSnap(e, e.post, tg); else { const s = this.fortSlot(C, i); e.x = s[0]; e.y = s[1]; } } }
    if (hq && hq.staff) this.cmpAdd(C, 'komutan', 'desk', hq.staff.x / TS - C.X, hq.staff.y / TS - C.Y, { rank: this.cmpRank(C, 2), look: { hat: 'wide', coatLen: 0.7, hatCol: '#2a2a30', beard: 4, hair: '#8a8478' }, weapon: 'cattleman', post: { cmd: 1 } });
    if (su && su.staff) this.cmpAdd(C, 'levazim', 'desk', su.staff.x / TS - C.X, su.staff.y / TS - C.Y, { rank: this.cmpRank(C, 3), weapon: null, post: { sut: 1 } });
    // bağlı süvari atları
    for (const [o, x, y] of D.o) if (o === O.HITCH) { const h = new Horse((C.X + x) * TS + 8, (C.Y + y) * TS + 18, 'morgan', { owner: 'npc' }); h.ang = -Math.PI / 2; h.hitch = true; h.keep = true; this.addEnt(h); C.ents.push(h); }
  },
  /* Günün işi: talim, dinlenme, ateş başı, uyku */
  fortPlan(C, i, h) {
    const D = C.D, at = (x, y) => [(C.X + x) * TS, (C.Y + y) * TS];
    if ((h >= 8 && h < 11) || (h >= 15 && h < 17.5)) return { id: 'drill', k: 'drill' };
    if (h >= 22 || h < 6) { const b = this.cmpB(C, 'barracks', i % 2), B = b && this.cmpBeds(b)[(i >> 1) * 2 + 1]; if (B) return { id: 'bed' + i, x: B.x, y: B.y, via: B.via, b, ang: Math.PI / 2, k: 'sleep', up: 5.4 }; }
    if (h >= 18) { const p = at(D.fire[0] + 0.5, D.fire[1] + 0.5), a = i / 6 * TAU + 0.4; return { id: 'fire' + i, x: p[0] + Math.cos(a) * 24, y: p[1] + Math.sin(a) * 20, ang: a + Math.PI, k: 'sit' }; }
    const S = [[13.5, 30], [16, 30.5], [21, 13], [31, 13], [42, 27.8], [36, 27]], p = at(...S[i]); return { id: 'idle' + i, x: p[0], y: p[1], ang: [0, Math.PI, 0.6, 2.6, Math.PI / 2, 0][i], k: 'stand' };
  },
  /* Talim: iki sıra, tören alanının çevresinde uygun adım; köşelerde çarh, arada selam duruşu */
  fortSlot(C) {
    const Y = C.D.yard, T_ = this.t % 76, halt = T_ > 60, u = Math.min(T_, 60) / 60, w = Y[2] - Y[0] - 5, h = Y[3] - Y[1] - 8, L = 2 * (w + h), s = u * L; let x, y, a; if (s < w) { x = s; y = 0; a = 0; } else if (s < w + h) { x = w; y = s - w; a = Math.PI / 2; } else if (s < 2 * w + h) { x = 2 * w + h - s; y = h; a = Math.PI; } else { x = 0; y = L - s; a = -Math.PI / 2; }
    return [(C.X + Y[0] + 2.5 + x) * TS, (C.Y + Y[1] + 3 + y) * TS, halt ? Math.PI / 2 : a, halt];
  },
  fortSquad(e, q, C, dt, pd, h) {
    const tg = this.fortPlan(C, q.i, h); if (tg.k !== 'drill') { q.dr = 0; if (this.cmpTo(e, q, tg, dt)) { if (tg.k === 'stand') this.standTick(e, dt, 0.12); else if (tg.k === 'sit') this.sitTick(e, dt); } return true; }
    if (q.tk) { q.tk = null; q.via = null; e.act3 = null; e.floorSit = false; if (e.state === 'sit' || e.state === 'sleep') e.state = 'idle'; } if (this.cmpExit(e, dt, 34)) return true;
    const s = this.fortSlot(C), i = q.i, ld = i === 0, row = (i - 1) % 5 >> 1, col = ld ? 0 : (i - 1) % 2 ? 1 : -1, bk = ld ? -14 : 8 + row * 15, sd = ld ? 13 : col * 7, c = Math.cos(s[2]), n = Math.sin(s[2]), x = s[0] - c * bk - n * sd, y = s[1] - n * bk + c * sd, d = Math.hypot(x - e.x, y - e.y);
    if (d > 60) { this.navGo(e, x, y, dt, 58, { near: 10 }); return true; } if (d > 1.2) { this.jailStep(e, x, y, dt, Math.min(60, 16 + d * 3)); if (d < 14) { e.ang = turnTo(e.ang, s[2], dt * 9); e.phase = this.t * 7.2; } } else { e.mv = 0; e.ang = turnTo(e.ang, s[2], dt * 6); }
    e.act3 = s[3] && d < 6 ? CMP_POSE.salute : null; if (ld && pd < 260 && (q.sh = (q.sh || rnd(3, 6)) - dt) <= 0) { q.sh = rnd(6, 11); e.say(s[3] ? pick([Tr('Selam dur!'), Tr('Rahat!')]) : pick([Tr('Sol! Sol! Sol, sağ, sol!'), Tr('Hizanı bozma, asker!'), Tr('Dizler yukarı! Bu bir gezinti değil!')]), 2.4); } return true;
  },

  /* ---------------- konuşma ve işler ---------------- */
  cmpActs(e) {
    const q = e.post, C = q.C, P = this.player; if (q.r === 'fab') return this.fabActs(e, q); if (e.hostile || q.r === 'tower') return []; if (C.k === 'prison' && this.prisonStaffActs) { const a = this.prisonStaffActs(e, q, C); if (a) return a; } const A = [];
    if (q.r === 'gate') { const ok = C.pass > this.clock; A.push(ok ? { n: Tr('Konuş'), fn: () => e.say(sayPick([Tr('Silahın kınında kalsın.'), Tr('Akşam yedide kapıda ol.')]), 2.6) } : { n: Tr('Ziyaret İzni İste'), fn: () => this.cmpAsk(e, C) }, ...this.guardBribe(e, C)); }
    if (q.cmd) A.push({ n: Tr('Görev İste'), fn: () => this.fortJob(e, C) }); if (q.sut) A.push({ n: Tr('Alışveriş Yap'), fn: () => UI.openShop('sutler', Tr('Levazım')) });
    if (!A.length || q.cmd) A.push({ n: Tr('Konuş'), fn: () => e.say(this.freshLine(e, q.cmd ? [Tr('Bu kale kırk yıldır ayakta. Erlerim daha kırk dakikadır.'), Tr('Washington mektup yazar, ben kum yutarım.')] : [Tr('Bayrağı indir, bayrağı çek. Savaş böyleymiş.'), Tr('Dün gece kuleden bir çakala selam durmuşum.'), Tr('Bu çorbayı düşmana versek teslim olurdu.'), Tr('Dört ay kaldı. Saymıyorum. Yüz yirmi iki gün.')], 'er'), 3.2) });
    return A;
  },
  cmpAsk(e, C) {
    const h = this.hour, why = this.law.level > 0 || this.law.bounty > 0 ? Tr('Başında ödül var senin. Uzaklaş, yoksa içeride kalırsın.') : this.honor < -20 ? Tr('Adını duydum. Bu kapıdan geçmezsin.') : h < 7 || h >= 19 ? Tr('Kapı akşam yedide kapanır. Sabah gel.') : this.player.masked ? Tr('Önce şu mendili indir.') : '';
    if (why) { e.say(why, 3.2); return; } C.pass = Math.floor(this.clock / 1440) * 1440 + 19 * 60; C.bell = 0; C.warn = 0; C.al = 0; e.say(C.k === 'fort' ? Tr('Akşam yediye kadar iznin var. Cephaneliğe yaklaşma.') : Tr('Yediye kadar. Parmaklıklara elini sokma.'), 3.4); this.cmpGate(C, this.cmpGateWant(C));
  },
  /* Komutanın işi: kaçak eri getir (ödül avı düzeni, js/ui.js openBountyBoard) */
  fortJob(e, C) {
    if (this.activeBounty) { e.say(Tr('Elindeki işi bitir, sonra konuşuruz.'), 3); return; } if (C.loot.job === this.day) { e.say(Tr('Bugünlük bu kadar. Yarın uğra.'), 3); return; }
    const L = this.world.pois.filter(p => (p.kind === 'landmark' || p.kind === 'camp') && !p.gone).sort((a, b) => dist2(a.x, a.y, C.gx, C.gy) - dist2(b.x, b.y, C.gx, C.gy)).slice(1, 7), p = pick(L); if (!p) return; const des = C.loot.des && this.day - C.loot.des.d < 7 ? C.loot.des : null, nm = des ? des.nm : randomName('m'), r = Math.round(rnd(30, 55)); C.loot.des = null;   // gece kaçan er (js/plotters.js)
    C.loot.job = this.day; this.activeBounty = { id: 'kale' + this.day, name: nm, crime: Tr('Asker kaçağı'), reward: r, x: p.x + rnd(-60, 60), y: p.y + rnd(-60, 60), where: p.n, done: false, spawned: false, hench: 0, k: 'bandit', lk: des ? des.lk : this.cmpLook(C, 'kacak' + this.day) };
    this.setWaypoint(p.x, p.y); e.say(Tr`${nm} iki gün önce tüfeğiyle birlikte gitti. Diri getirirsen ${fmtMoney(r)}.`, 4); UI.feed(Tr('📜 Ödül avı kabul edildi. Hedef haritada işaretlendi.'));
  },
  /* cephanelik: kilitli kapı, mühimmat dolabı, maaş kasası */
  cmpFurn(b, o, i) {
    const C = this.cmp[b.cmp], P = this.player; if (!C) return undefined; if (b.cmp === 'prison' && this.prisonFurn) { const r = this.prisonFurn(b, o, i, C); if (r !== undefined) return r; }
    if (b.type === 'armory') {
      if (o === O.RACK || o === O.CRATE) return C.loot.ammo !== undefined && this.day - C.loot.ammo < 6 ? null : { label: Tr('Mühimmat'), acts: [{ n: Tr('Mühimmatı Al'), hold: 2, kneel: 'work', fn: () => { C.loot.ammo = this.day; for (const [a, n] of [['pistol', 36], ['repeater', 48], ['rifle', 30], ['shotgun', 12]]) if (AMMO[a]) { P.ammo[a] = Math.min(AMMO[a].max, (P.ammo[a] || 0) + n); UI.feed(`+${n} ${AMMO[a].n}`); } P.addItem('dynamite', 2); this.crime('armoryrob', P.x, P.y); } }] };
      if (o === O.SAFE) return C.loot.pay !== undefined && this.day - C.loot.pay < this.dpe ? null : { label: Tr('Maaş Kasası'), acts: P.has('lockpick') ? [{ n: Tr('Maymuncukla Aç'), toolId: 'lockpick', fn: () => UI.openLockpick(null, { name: Tr('Maaş Kasası'), pins: 6, onOpen: () => { C.loot.pay = this.day; this.earn(Math.round(rnd(45, 85)), Tr('Kale maaşları')); this.crime('armoryrob', P.x, P.y); } }) }] : [{ n: Tr('Kilide Bak'), fn: () => UI.feed(Tr('Sağlam bir kilit. Maymuncuk ister.')) }] };
      return null;
    }
    if (b.type === 'forthq' && o === O.DESK) return null; if (b.type === 'sutler' && o === O.COUNTER) return { label: Tr('Levazım'), acts: [{ n: Tr('Alışveriş Yap'), fn: () => UI.openShop('sutler', Tr('Levazım')) }] };
    return undefined;
  },
  /* duvardaki gevşek kazık: gizli giriş ve çıkış */
  cmpWallActs(add, R) {
    this.prisonSpots(add); const P = this.player; for (const k in this.cmp || {}) { const C = this.cmp[k]; if (C.X === undefined || !C.D.loose) continue; const x = (C.X + C.D.loose[0]) * TS + 8, y = (C.Y + C.D.loose[1]) * TS + 8; if (dist2(P.x, P.y, x, y) > 26 * 26 || P.riding || P.carry || (this.jail.me && this.jail.me.pl === 'prison' && !C.hole)) continue;
      add(x, y, C.k === 'fort' ? Tr('Gevşek Kazık') : Tr('Kırık Izgara'), [{ n: this.cmpIn(C, P.x, P.y, -6) ? Tr('Dışarı Sürün') : Tr('İçeri Sürün'), hold: 1.6, kneel: 'work', fn: () => { const out = P.y > y; UI.fade(() => { P.x = x; P.y = out ? y - 17 : y + 17; this.cam.x = P.x; this.cam.y = P.y; }, '', true); } }], 5); }
  },
};
const CMP_POSE = {
  salute(p) { p[2] = [0, 0, 0.03]; p[3] = [0, 0, 0.05]; p[4] = [0.06, 0, 0]; p[5] = [0, 0, 0.05]; const g = {}; D3.reach(g, 1, [2.5, 22.6, 2.6], 'cmp-salute'); p[6] = g[6]; p[7] = g[7]; },
};
