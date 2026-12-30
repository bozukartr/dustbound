'use strict';
/* ==========================================================
   FRONTIER'S END — kasabada yangın
   Seyrek olarak bir ev tutuşur: çanlar çalar, komşular su
   teknesinden kapıya kova zinciri kurar, ev halkı dışarıda bekler.
   Zincir alevi yavaşlatır, tek başına yetmez; oyuncu kova taşırsa
   ev kurtulur. Yetişilmezse çatı çöker, bina kararır, ertesi gün
   iskele kurulur ve birkaç günde yeniden yapılır (js/devworld.js).
   Kayıt: G.tfire { cur: { t, b, h: alev, d: hasar, me, c }, next }
   ========================================================== */
const TFIRE = { FIRST: 5, GAP: [8, 14], H: [7, 20], R: [330, 1000], GROW: 0.0125, DMG: 0.01, CHAIN: 0.02, ME: 0.16, STEP: 25, MAX: 11, BEAT: 1.15, FAR: 1400, LONG: 480 };
const FIRE_B = new Set(['house', 'barn']);

const FireSystems = {
  fireNew() { return { cur: null, next: 0 }; },
  fireLoad(d) { const F = this.fireNew(); if (d && typeof d === 'object') { F.next = +d.next || 0; const c = d.cur, k = d.soot; if (k && k.b !== undefined && isFinite(k.d) && isFinite(k.o) && isFinite(k.day)) F.soot = k; if (c && c.t && c.b !== undefined && isFinite(c.h) && isFinite(c.d)) F.cur = c; } return F; },
  fireNear(x, y, r = 330) { const S = this._fireS; return !!S && !S.end && dist2(x, y, S.b.door.x, S.b.door.y) < r * r; },
  fireOn(t) { const S = this._fireS; return !!S && S.t === t; },

  /* ---------------- saniyede bir (lifeTick) ---------------- */
  fireTick() {
    const F = this.tfire, S = this._fireS; if (!F) return; if (F.soot && this.day >= F.soot.day + 2) this.fireScrub(F); if (S) return this.fireScene(S);
    if (F.cur) { const t = this.world.towns.find(q => q.id === F.cur.t), b = this.bByKey(F.cur.b); if (!t || !b || b.burnt || !this.fireOpen(t, b)) F.cur = null; return; }
    if (!F.next) F.next = this.day + rndi(TFIRE.FIRST, TFIRE.FIRST + 5);
    const t = this.curTown && this.world.towns.find(q => q.id === this.curTown), h = this.hour, env = this.envCache || {}; if (!t || t.ghost || !t.spawned || this.day < F.next || h < TFIRE.H[0] || h > TFIRE.H[1] || (env.rain || 0) > 0.1 || (env.snow || 0) > 0.1 || this.law.level > 0 || this.streetBusy(t) || this._race || !chance(0.02)) return;
    const b = this.firePick(t); if (b) this.fireStart(t, b); else F.next = this.day + 1;
  },
  /* tutuşacak bina: kasabanın kendi evi ya da ambarı, oyuncunun uzağında ve görmediği yerde */
  firePick(t) {
    const P = this.player, L = t.buildings.filter(b => FIRE_B.has(b.type) && b.door && !b.staff && !b.shut && !b.wip && !b.burnt && !this.devProtected(b) && !this.hsaleOf(b)).map(b => [dist(b.door.x, b.door.y, P.x, P.y), b]).filter(q => q[0] > TFIRE.R[0] && q[0] < TFIRE.R[1] && !this.onScreen(q[1].door.x, q[1].door.y, 60));
    for (let k = 0; k < 4 && L.length; k++) { const q = L.splice(Math.floor(Math.random() * L.length), 1)[0][1]; if (this.fireLayout(t, q)) return q; } return null;
  },
  fireStart(t, b, by) {   // by: kundaklandıysa 'player' ya da 'npc'
    const F = this.tfire; F.cur = { t: t.id, b: this.bKey(b), h: 0.25, d: 0, me: 0, c: Math.round(this.clock) }; if (by) F.cur.by = by; if (!this.fireOpen(t, b)) { F.cur = null; return false; }
    F.next = this.day + rndi(TFIRE.GAP[0], TFIRE.GAP[1]); UI.toast(Tr('Yangın!'), Tr`${this.fireName(t, b)} yanıyor. Kova taşıyan lazım.`, 'warn'); return true;
  },
  /* kurtulan evin isi iki gün sonra temizlenir (oyuncu görmezken) */
  fireScrub(F) { const b = this.bByKey(F.soot.b); if (b && b.soot && this.onScreen((b.x + b.w / 2) * TS, (b.y + b.h / 2) * TS, 160)) return; F.soot = null; if (b && b.soot) { b.soot = 0; this.world.buildingDirty(b); } },
  /* evde oturanların soyadıyla anılır */
  fireName(t, b) { const r = b.type === 'house' && this.residents(t).find(r => !r.dead && r.home === b); return r ? Tr`${r.name.split(' ').pop()} ailesinin evi` : b.name; },
  /* su nereden gelecek, zincir nereden geçecek: { src, own (teknesini biz koyarız), ch: [[x, y, geri, ileri]] } */
  fireLayout(t, b) {
    const W = this.world, f = this.frontAt(b, 0, 36), ok = (x, y, r) => !W.blocked(x, y, r) && !W.buildingAtPx(x, y) && !W.indoorPx(x, y) && !W.isWaterPx(x, y) && !W.railNear(x, y, 34); if (!ok(f[0], f[1], 5)) return null;
    const chain = (sx, sy) => {
      const R = TownPath.route(t, sx, sy, f[0], f[1], 4.2); if (!R || R.partial) return null; const P = [[sx, sy], ...R]; let L = 0; for (let i = 1; i < P.length; i++) L += dist(P[i - 1][0], P[i - 1][1], P[i][0], P[i][1]); if (L > 300 || L < 90) return null;
      const at = (s) => { for (let i = 1; i < P.length; i++) { const l = dist(P[i - 1][0], P[i - 1][1], P[i][0], P[i][1]); if (s <= l || i === P.length - 1) { const k = Math.min(1, s / (l || 1)); return [P[i - 1][0] + (P[i][0] - P[i - 1][0]) * k, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * k]; } s -= l; } };
      const n = clamp(Math.floor((L - 18) / TFIRE.STEP) + 1, 4, TFIRE.MAX), Q = []; for (let i = 0; i < n; i++) Q.push(at(18 + (L - 18) * i / (n - 1)));
      const a = (p, q) => Math.atan2(q[1] - p[1], q[0] - p[0]); return Q.map((p, i) => [p[0], p[1], a(p, i ? Q[i - 1] : [sx, sy]), i < n - 1 ? a(p, Q[i + 1]) : a(p, [b.door.x, b.door.y])]);
    };
    // yakındaki kuyu, tulumba ya da yalak; yoksa sokağa su teknesi çekilir
    const cx = b.door.x >> 4, cy = b.door.y >> 4; let best = null;
    for (let y = cy - 15; y <= cy + 15; y++) for (let x = cx - 15; x <= cx + 15; x++) { if (!W.inb(x, y)) continue; const o = W.obj[y * WW + x]; if (o !== O.WELL && o !== O.PUMP && o !== O.TROUGH) continue; const px = x * TS + 8, py = y * TS + 8, d = dist(px, py, f[0], f[1]); if (d < 90 || d > 240 || W.indoorPx(px, py) || (best && d >= best.d)) continue; for (const [dx, dy] of [[0, 18], [18, 0], [-18, 0], [0, -18]]) if (ok(px + dx, py + dy, 5)) { const ch = chain(px + dx, py + dy); if (ch) { best = { d, src: [px, py], ch }; break; } } }
    if (best) return best;
    const a0 = hash2(b.x, b.y, 7) * TAU; for (const d of [190, 160, 220, 130]) for (let k = 0; k < 14; k++) { const a = a0 + k * 2.4, x = f[0] + Math.cos(a) * d, y = f[1] + Math.sin(a) * d; if (!ok(x, y, 13) || !W.townAt(x, y, 2) || (this.t > 5 && this.onScreen(x, y, 20))) continue; const ch = chain(x, y + 12) || chain(x, y - 12); if (ch) return { src: [x, y], own: 1, ch }; }
    return null;
  },
  fireOpen(t, b) {
    let L = this.fireLayout(t, b); if (!L && this.tfire.cur.by) for (const d of [120, 90, 60, 40]) { const p = this.frontAt(b, 0, d); if (!L && !this.world.blocked(p[0], p[1], 8) && !this.world.buildingAtPx(p[0], p[1])) L = { src: p, own: 1, ch: [] }; }   // kundaklanan bina zincir kurulamasa da yanar
    if (!L) return false; const S = this._fireS = { f: this.tfire.cur, t, b, L, e: { k: 'fire' }, props: [], ppl: [], who: new Map(), clk: 0, have: 0, n: 0, end: '', nm: this.fireName(t, b), ox: hash2(b.x, b.y, 13), fx: 0, fs: 0 };
    b.fire = 1; b.shut = true; this.world.buildingDirty(b); const [x, y] = L.src, acts = () => this.fireFillActs();
    if (L.own) { const p = this.cerProp(S, 'trough', x, y, 0); p.label = Tr('Su Teknesi'); p.acts = acts; }
    for (let k = 0; k < 4; k++) { const a = k * 1.9 + 0.7, px = x + Math.cos(a) * 19, py = y + Math.sin(a) * 15; if (!this.world.blocked(px, py, 3)) this.cerProp(S, 'bucket', px, py, k % 2); }
    // zincir: eli iş tutan yakın sakinler; ev halkı ve meraklılar dışarıda
    const all = this.residents(t).filter(r => !r.dead && !r.temp && r.occ !== 'baby' && !r.record?.to), near = (r) => r.ent && !r.ent.remove ? dist2(r.ent.x, r.ent.y, b.door.x, b.door.y) : r.home && r.home.door ? dist2(r.home.door.x, r.home.door.y, b.door.x, b.door.y) : 1e9;
    const own = all.filter(r => r.home === b), hand = all.filter(r => r.home !== b && !OCCS[r.occ].kid && !['elder', 'keeper', 'employee'].includes(r.occ) && !(r.occ === 'factory' && this.fabBusy(r)) && !(r.ent && (r.ent.staffOf || r.ent.hostile))).sort((p, q) => near(p) - near(q));
    L.ch.forEach((c, i) => { const r = hand[i]; if (r) S.who.set(r.id, { act: 'fire', k: 'z' + i, i, x: c[0], y: c[1], a0: c[2], a1: c[3] }); }); S.N = Math.min(L.ch.length, hand.length);
    const spots = []; for (const [u, z] of [[-62, 58], [58, 62], [-84, 74], [82, 50], [0, 92], [-36, 96], [40, 100]]) { const p = this.frontAt(b, u, z); if (!this.world.blocked(p[0], p[1], 4) && !this.world.indoorPx(p[0], p[1]) && !L.ch.some(c => dist2(c[0], c[1], p[0], p[1]) < 18 * 18)) spots.push(p); }
    own.concat(all.filter(r => r.home !== b && OCCS[r.occ].kid).sort((p, q) => near(p) - near(q)).slice(0, 2), hand.slice(L.ch.length, L.ch.length + 2)).slice(0, spots.length).forEach((r, i) => { const p = spots[i]; S.who.set(r.id, { act: 'fire', k: 'b' + i, own: r.home === b, x: p[0], y: p[1], a1: Math.atan2(b.door.y - p[1], b.door.x - p[0]) }); });
    if (!this.waypoint) { this.waypoint = { x: b.door.x, y: b.door.y + 40, n: Tr('Yangın'), fire: 1 }; this.computeGps(); }
    return true;
  },
  /* sakinin planı (families.lifePlan) */
  firePlan(r) { const S = this._fireS; return S && !S.end && r.t === S.t ? S.who.get(r.id) || null : null; },
  /* yerine varmış kişi: kova elden ele geçer, sondaki alevin üstüne savurur */
  fireStand(e, dt) {
    const S = this._fireS, p = e.plan; if (!S || dist2(e.x, e.y, p.x, p.y) > 7 * 7) return false; e.mv = 0; e.goal = null;
    if (p.i === undefined) { e.ang = turnTo(e.ang, p.a1, dt * 5); if (!e.anim && Math.random() < dt * 0.3) this.setAnim(e, pick(p.own ? ['handsup', 'rub', 'point'] : ['point', 'watch', 'cross'])); return true; }
    const u = S.clk / TFIRE.BEAT - p.i, c = ((u % 3) + 3) % 3, has = u > 0 && c < 1, last = p.i === S.N - 1;
    e.ang = turnTo(e.ang, has && c > 0.3 ? p.a1 : p.a0, dt * 9); e.carry2 = has ? 'pail' : null;
    if (has && !e.pl) { e.pl = 1; this.setAnim(e, last ? 'pour' : 'pass', last ? 1 : 0.9); } else if (!has) e.pl = 0;
    if (last && has && c > 0.55 && e.pl === 1) { e.pl = 2; this.fireWater(S, e.x, e.y); S.f.h -= TFIRE.CHAIN * S.have / S.N; }
    return true;
  },

  /* ---------------- sahne ---------------- */
  fireScene(S) {
    const P = this.player, b = S.b, f = S.f, d = dist(P.x, P.y, b.door.x, b.door.y); S.n++;
    if (S.end) { if (++S.late > (S.end === 'out' ? 16 : 26) && (S.late > 60 || !S.props.some(p => this.onScreen(p.x, p.y, 20)))) this.fireClean(); return; }
    if (d > TFIRE.FAR || !S.t.spawned || this.clock - f.c > TFIRE.LONG) return f.d + Math.random() * 0.8 > 0.7 ? this.fireLost(S) : this.fireOut(S);   // oyuncu bırakıp gitti
    let n = 0; for (const e of this.ents) if (e.res && e.plan && e.plan.act === 'fire' && e.plan.i !== undefined && !e.dead && dist2(e.x, e.y, e.plan.x, e.plan.y) < 9 * 9) n++; S.have = n;
    if (S.n < 40 && S.n % 5 === 1 && !this.insideB) Audio_.play('church_bell', { x: b.door.x, y: b.door.y, dist: 1500, vol: 0.7 });
    if (S.n % 9 === 4 && d < 420) { const own = S.n % 2, e = this.ents.find(e => e.res && e.plan && e.plan.act === 'fire' && !e.talk && (own ? e.plan.own : e.plan.i !== undefined && Math.random() < 0.3) && dist2(e.x, e.y, e.plan.x, e.plan.y) < 12 * 12); if (e) Bubbles.add(e, sayPick(own ? [Tr('Evimiz!'), Tr('Bir şey yapın!'), Tr('Herkes dışarıda mı?')] : [Tr('Kovayı ver!'), Tr('Durmayın!'), Tr('Su, su!'), Tr('Bir el daha lazım!')]), 2.2); }
    this.raceSay('', d < 300 ? Tr`Alev %${Math.round(clamp(f.h, 0, 1) * 100)} · Hasar %${Math.round(clamp(f.d, 0, 1) * 100)}` : '');
  },
  /* her kare (js/game.js) */
  fireStep(dt) {
    const S = this._fireS, P = this.player, f = S.f; if (P.pail && (P.riding || P.carry || P.dead || S.end || P.weapon !== 'fists')) P.pail = 0; if (P.pour && (P.pour.t += dt) > P.pour.dur) P.pour = null; else if (P.pour && P.pour.t > 0.34 && !P.pour.ok) { P.pour.ok = 1; this.fireMine(S); }
    S.clk += dt; if (S.end) { S.fs = Math.max(0, S.fs - dt * 0.05); this.fireFx(S, dt); return; }
    f.h = Math.min(1.1, f.h + dt * (TFIRE.GROW * (0.55 + f.h) - (this.envCache?.rain || 0) * 0.02)); f.d += dt * TFIRE.DMG * Math.max(0, f.h); S.fs = f.h; this.fireFx(S, dt);
    if (f.h <= 0) this.fireOut(S); else if (f.d >= 1) this.fireLost(S);
  },
  /* alev pencerelerden ve çatıdan çıkar, tutuştuğu köşeden bütün binaya yayılır */
  fireFx(S, dt) {
    if (typeof Burn !== 'undefined' && Burn.step(S, dt)) return;   // 3B: js/burning.js
    const b = S.b, C = this.cam || this.player, X0 = b.x * TS, W = b.w * TS, Z0 = b.y * TS, H = b.h * TS; if (dist2(C.x, C.y, X0 + W / 2, Z0 + H) > 760 * 760) return;
    const h = clamp(S.end ? 0 : S.f.h, 0, 1), sm = S.end ? S.fs : h, on = typeof Phys !== 'undefined' && Phys.on, lite = typeof Pace !== 'undefined' && Pace.lite() ? 0.4 : 1, rn = (v) => (Math.random() * 2 - 1) * v; if (!S.g) { const K = typeof BLook !== 'undefined' && BLook.of(b), z = typeof this.floorZ === 'function' ? this.floorZ(b.door.x, b.door.y) : 0; S.g = { hw: (K && K.Hw) || 30, z }; }
    // alevin çıktığı yerler: pencereler, kapı, çatı; tutuştuğu uca yakın olandan başlar, hasarla çoğalır
    const G_ = S.g, u0 = X0 + S.ox * W; if (!S.seat) { const L = []; for (let k = 0; k < Math.max(3, Math.round(b.w / 2.4)); k++) L.push([X0 + (k + 0.5) * W / Math.max(3, Math.round(b.w / 2.4)), 9 + (k % 2) * 5, Z0 + H + 3, 0]); for (let k = 0; k < b.w; k++) { const v = 0.2 + 0.72 * hash2(b.x + k, b.y, 5); L.push([X0 + (k + 0.5) * W / b.w, (0.5 - Math.abs(v - 0.5)) * H * 0.48 + 2, Z0 + v * H, 1]); } S.seat = L.sort((p, q) => Math.abs(p[0] - u0) - (p[3] ? 0 : 14) - Math.abs(q[0] - u0) + (q[3] ? 0 : 14)); }
    const nS = Math.max(1, Math.ceil(S.seat.length * clamp(Math.max(h * 0.9, S.f.d) + 0.08, 0.1, 1))), at = (r) => { const q = S.seat[Math.floor(Math.random() * nS)]; return [q[0] + rn(r), (q[3] ? G_.hw + (S.end === 'lost' ? -14 : 0) : 0) + q[1], q[2] + (q[3] ? rn(r) : 0)]; };
    S.fx += dt * lite * (18 + 150 * h) * (h > 0 ? 1 : 0); let k = 0; for (; S.fx >= 1 && k < 12; S.fx--, k++) {
      const [x, y, z] = at(5 + 4 * h); if (!on) { this.parts.add(Math.random() < 0.6 ? 'ember' : 'smoke', x, z - y, rn(4), -14, 0.9, 2, '70,60,55'); continue; }
      Phys.bit({ x, y: G_.z + y, z: z + rn(1), vx: rn(4), vy: 16 + Math.random() * (16 + 26 * h), vz: rn(3) + 1.5, s: (2.4 + Math.random() * 3.2) * (0.75 + h * 0.85), a: 0.78, d: 0.55 + Math.random() * 0.55 + 0.3 * h, g: -0.07, drag: 0.8, grow: -0.35, soft: 1.4, swirl: 26, air: 0.5, hot: 0.55 + Math.random() * 0.75, fade: 0.8, in: 0.08 });
      if (Math.random() < 0.05) Phys.bit({ x, y: G_.z + y + 4, z, vx: rn(16), vy: 34 + Math.random() * 40, vz: rn(10), s: 0.42, c: [2.6, 1.25, 0.38], k: 3, d: 1 + Math.random(), g: -0.02, drag: 0.6, glow: 1, tail: 0.03, swirl: 40, air: 1 });
    } if (S.fx > 12) S.fx = 0;
    if (on && Math.random() < dt * lite * (3 + 13 * sm) * (sm > 0.02 ? 1 : 0)) { const [x, y, z] = at(8), c = S.end === 'out' ? 0.6 : 0.17; Phys.bit({ x, y: G_.z + y + 8, z, vx: rn(5), vy: 24 + Math.random() * 16, vz: rn(4), s: 6 + Math.random() * 5, c: [c, c * 0.96, c * 0.92], a: 0.34, d: 3 + Math.random() * 2, g: -0.03, drag: 0.35, grow: 2, soft: 8, swirl: 14, air: 0.9, fade: 1.3, in: 0.4 }); }
  },
  /* gece yanan bina çevresini aydınlatır (js/groundwork.js lampsIn) */
  fireLights(fn) { const S = this._fireS; if (S.v && Burn.lights(S, fn)) return; if (S.end || S.f.h < 0.1) return; const b = S.b, y = (b.y + b.h) * TS + 12; fn({ x: (b.x + b.w * 0.25) * TS, y, id: 1 }); fn({ x: (b.x + b.w * 0.75) * TS, y, id: 2 }); },
  /* savrulan su: kovadan cepheye yay, çarptığı yerden buhar */
  fireWater(S, x, y) {
    const b = S.b, X0 = b.x * TS, Z0 = b.y * TS, tx = clamp(x, X0 + 6, X0 + b.w * TS - 6), ty = clamp(y, Z0, Z0 + b.h * TS), z = S.v ? S.v.z : S.g ? S.g.z : 0; Audio_.play('splash', { x, y, vol: 0.7 }); if (S.v) Burn.douse(S, tx, ty);
    if (typeof Phys === 'undefined' || !Phys.on) { for (let i = 0; i < 6; i++) this.parts.add('splash', tx + rnd(-6, 6), ty + rnd(-8, 4), 0, 0, 0.4, 2); return; }
    const T = 0.42, g = Phys.GRAV; for (let i = 0; i < 26; i++) { const k = Math.random(), dx = tx + rnd(-9, 9) - x, dy = ty - y, H = 6 + k * 14; Phys.bit({ x, y: z + 11 + rnd(-1, 1), z: y, vx: dx / T * rnd(0.86, 1.05), vy: H / T + 0.5 * g * 0.9 * T, vz: dy / T * rnd(0.86, 1.05), s: 0.5 + Math.random() * 0.8, c: [0.82, 0.92, 0.97], a: 0.9, k: 5, d: 0.62, g: 0.9, drag: 0.1, tail: 0.03 }); }
    for (let i = 0; i < 7; i++) Phys.bit({ x: tx + rnd(-10, 10), y: z + rnd(8, 22), z: ty + 2, vx: rnd(-6, 6), vy: rnd(14, 26), vz: rnd(0, 6), s: 3.4, c: [0.93, 0.94, 0.95], a: 0.34, d: 1.3, g: -0.03, drag: 0.9, grow: 1.8, soft: 5, wait: T, swirl: 16 });
  },

  /* ---------------- oyuncu ---------------- */
  fireFillActs() { const S = this._fireS, P = this.player; return !S || S.end || P.pail === 1 || P.riding || P.carry ? [] : [{ n: Tr('Kovayı Doldur'), hold: 0.7, kneel: 'pick', fn: () => { P.pail = 1; P.weapon = 'fists'; Audio_.play('pour'); } }]; },
  fireScan(add) {
    const S = this._fireS, P = this.player; if (!S || S.end) return; const [x, y] = S.L.src; if (!S.L.own) { const A = this.fireFillActs(); if (A.length && dist2(x, y, P.x, P.y) < 40 * 40) add(x, y, Tr('Kuyu'), A, 9); }
    if (P.pail === 1 && !P.pour) { const b = S.b, px = clamp(P.x, b.x * TS, (b.x + b.w) * TS), py = clamp(P.y, b.y * TS, (b.y + b.h) * TS), d = dist(px, py, P.x, P.y); if (d < 64) add(P.x + (px - P.x) * 0.3, P.y + (py - P.y) * 0.3, S.nm, [{ n: Tr('Suyu Dök'), fn: () => { P.ang = Math.atan2(py - P.y, px - P.x); P.pour = { t: 0, dur: 0.9 }; } }], 9); }
  },
  fireMine(S) { const P = this.player; if (P.pail !== 1) return; P.pail = 2; if (S.end) return; this.fireWater(S, P.x, P.y); S.f.h -= TFIRE.ME; S.f.me++; },

  /* ---------------- sonuç ---------------- */
  fireFolk(S) { return [...S.who.keys()].map(id => this.kinIx(S.t).get(id)).filter(r => r && !r.dead); },
  fireEnd(S, k) { S.end = k; S.late = 0; S.f.h = Math.max(0, S.f.h); S.b.fire = 0; this.tfire.cur = null; this.raceSay(); if (this.waypoint && this.waypoint.fire) this.setWaypoint(null); for (const p of S.props) p.acts = null; },
  fireOut(S) {
    const b = S.b, t = S.t, me = S.f.me; this.fireEnd(S, 'out'); delete b.shut; if (S.f.d > 0.03) { this.tfire.soot = { b: this.bKey(b), d: Math.round(S.f.d * 1000) / 1000, o: S.ox, day: this.day }; b.soot = 1; } this.world.buildingDirty(b); if (dist2(this.player.x, this.player.y, b.door.x, b.door.y) > 700 ** 2) return;
    if (!me) { UI.feed(Tr`${S.nm} kurtuldu. Komşular söndürdü.`); return; }
    const L = this.fireFolk(S); for (const r of L) { const m = this.mem(r); m.op = clamp((m.op || 0) + (r.home === b ? 20 : 6), -100, 100); } this.addHonor(3); this.stat('firesOut', 1); this.rumAdd('saved', { t, x: b.door.x, y: b.door.y, n: S.nm });
    UI.toast(Tr('Yangın söndü'), Tr`${S.nm} ayakta. ${me} kova taşıdın.`, 'biz'); this.cerJoy(b, 260, [Tr('Söndü!'), Tr('Aferin size!'), Tr('Şükür!')]); const o = L.find(r => r.home === b && r.ent && !r.ent.remove); if (o) { o.ent.pauseT = 5; o.ent.ang = Math.atan2(this.player.y - o.ent.y, this.player.x - o.ent.x); Bubbles.add(o.ent, Tr('Evimizi kurtardın. Unutmam bunu.'), 4); }
  },
  fireLost(S) {
    const b = S.b, t = S.t, near = dist2(this.player.x, this.player.y, b.door.x, b.door.y) < 900 ** 2; this.fireEnd(S, 'lost'); S.fs = 0.9; const show = !!S.v && Phys.on && Burn.near(S); this.fireBurn(b, show); if (S.v && !show) S.v.roof = 0;
    this.fireHomes(t, b); this.sabShop(b, S.f.by);
    this.rumAdd('fire', { t, x: b.door.x, y: b.door.y, n: S.nm }); if (!near) return;
    UI.toast(Tr`${S.nm} yandı`, S.f.me ? Tr('Elinden geleni yaptın.') : Tr('Yarın iskele kurulur.'), 'warn'); if (!show) Audio_.play('tree_fall', { x: b.door.x, y: b.door.y, dist: 900 }); this.fx.shake = Math.max(this.fx.shake || 0, 2.4);
    if (S.f.me) for (const r of this.fireFolk(S)) { const m = this.mem(r); m.op = clamp((m.op || 0) + (r.home0 === b ? 10 : 3), -100, 100); }
    if (!show && typeof Phys !== 'undefined' && Phys.on) { const x = (b.x + b.w / 2) * TS, y = (b.y + b.h) * TS; for (let i = 0; i < 5; i++) Phys.dust(x + rnd(-b.w, b.w) * 7, y + rnd(-20, 6), 12, 1.7); for (let i = 0; i < 60; i++) Phys.bit({ x: x + rnd(-b.w, b.w) * 7, y: (S.g ? S.g.z : 0) + rnd(10, 34), z: y - rnd(0, b.h * 14), vx: rnd(-40, 40), vy: rnd(30, 110), vz: rnd(-30, 40), s: 0.5, c: [2.6, 1.2, 0.36], k: 3, d: rnd(0.8, 1.9), glow: 1, drag: 0.8, tail: 0.035, swirl: 30 }); }
  },
  /* yanan binada oturanlar başka eve taşınır */
  fireHomes(t, b) { for (const r of this.residents(t)) if (r.home === b) { const L = t.buildings.filter(q => q.type === 'house' && !q.shut && q.home === undefined); r.home0 = b; r.home = L.length ? pick(L) : t.buildings.find(q => q.enter && !q.shut) || b; if (r.inside === b) r.inside = null; if (r.ent) r.ent.planKey = null; } },
  /* bina kararır ve kapanır; ertesi gün iskele, birkaç gün sonra yenisi (js/devworld.js devRaised). late: 3B'de çatı
     gözünün önünde çöker, yanmış hâli çöküş bitince kurulur (js/burning.js) */
  fireBurn(b, late) { const D = this.dev; (D.bn || (D.bn = {}))[this.bKey(b)] = 1; b.burnt = 1; b.fire = 0; this.devSetShut(b, true); delete b.wip; this.devWork(b, Math.max(1, bLv(b)), 1); if (!late) this.world.buildingDirty(b); },
  fireBuilt(b) { const D = this.dev, k = this.bKey(b); if (!D.bn || !D.bn[k]) return; delete D.bn[k]; delete b.burnt; this.devSetShut(b, false); if (b.town) { const t = this.world.towns.find(q => q.id === b.town); for (const r of (t && t._res) || []) if (r.home0 === b) { r.home = b; r.home0 = null; } } },
  fireClean() { const S = this._fireS; if (!S) return; for (const p of S.props) p.remove = true; if (S.b.fire) { S.b.fire = 0; delete S.b.shut; this.world.buildingDirty(S.b); } this.player.pail = 0; this.player.pour = null; this._fireS = null; },
};
