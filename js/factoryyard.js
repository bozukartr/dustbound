'use strict';
/* ==========================================================
   FRONTIER'S END — fabrikanın tesisi (G nesnesine eklenir)
   Büyük silah fabrikasının (js/factory.js) çevresindeki yapılar ve
   gelip giden arabalar.
   - Ofis: genel müdür orada oturur, günde iki kez tesisi dolaşır.
     Fabrikanın durumu, vardiya işi ve satış onunla konuşulur.
   - Kantin: aşçı ocağın başındadır; öğle paydosunda işçiler masalara
     oturup yer. Oyuncu da yiyebilir.
   - Ambar: önündeki rampaya at arabaları yanaşır. Mal arabaları demir,
     kereste ve kömür getirir; sevkiyat arabaları silah ve cephane
     sandığı götürür. Fabrikanın malı yalnız bu arabalarla girer, çıkar:
     araba gelmezse o mal da gelmez.
   - Her arabanın günün planında bir saati vardır (G.fab.tr). Oyuncu
     uzaktayken yeri saatten hesaplanır; yaklaşınca yolun o yerinde
     görülür, sandıkları rampa hamalları tek tek taşır.
   Modeller: js/factory3d.js
   ========================================================== */
const FYARD = {
  CAP: 8, PXM: 16, PACE: 6,          // arabanın sandığı; dakikada piksel; görünmezken sandık başına dakika
  IN: [0.6, 1.8, 3, 4.2], OUT: [6.9, 9.4],   // vardiyanın başından kaçıncı saatte rampada
  TARGET: 1.4, KEEP: 3,              // kaç günlük malzeme istenir; sevkiyattan geriye kalan sandık
  // rampadaki yerler (bahçenin karosu)
  heap: { coal: [55, 17.2], wood: [60, 17.9], iron: [64.3, 17.9] }, stack: [58.9, 13.5], idle: [[65, 13.3], [66.1, 13.1]],
};
const FAB_ROLE = { gm: 1, cook: 1, clerk: 1, dock: 1 };

const FactoryYard = {
  /* ---------------- araba yolu ---------------- */
  /* Tek yönlü yol: ana yoldan batı kapısı, rampa, güney kapısı, yine ana yol. [x, y] noktaları ve her noktanın uzaklığı */
  fabCartRoad(F, rd, ro) {
    const W = this.world, { X, Y } = F, px = (L) => L.map(p => [p[0] * TS, p[1] * TS]);
    const join = (P) => { for (let k = 0; k < P.length; k++) { let b = null, bd = 52 * 52; for (const r of W.roads) for (let i = 0; i < r.pts.length; i++) { const d = dist2(r.pts[i][0], r.pts[i][1], P[k][0], P[k][1]); if (d < bd) { bd = d; b = { r, i, k }; } } if (b) return b; } return null; };
    const run = (J, dir) => { const L = [], P = J.r.pts; let d = 0; for (let i = J.i; i >= 0 && i < P.length && d < 1200; i += dir) { const p = P[i], q = L[L.length - 1]; if (dist2(p[0], p[1], P[J.i][0], P[J.i][1]) < 44 * 44) continue; if (L.length > 3 && W.townAt(p[0], p[1], -2)) break; if (q) { const s = dist(p[0], p[1], q[0], q[1]); if (s < 12) continue; d += s; } L.push([p[0], p[1]]); } return L; };
    const A = px(rd), B = ro ? px(ro) : A, Ja = join(A), Jb = join(B), far = (J, o) => { const L = [run(J, 1), run(J, -1)], q = o ? o.r.pts[o.i] : null, s = (l) => l.length < 2 ? 0 : (q ? dist(l[l.length - 1][0], l[l.length - 1][1], q[0], q[1]) : 0) + l.length; return s(L[0]) >= s(L[1]) ? L[0] : L[1]; };
    const yard = FAB.lane.map(p => [(X + p[0]) * TS, (Y + p[1]) * TS]); if (!ro) yard.splice(FAB.laneOut, 99, ...FAB.laneBack.map(p => [(X + p[0]) * TS, (Y + p[1]) * TS]));
    const inn = Ja ? [...far(Ja, ro ? Jb : null).reverse(), ...A.slice(0, Ja.k).reverse()] : A.slice().reverse(), out = Jb ? [...B.slice(0, Jb.k), ...far(Jb, Ja)] : B.slice();
    const R = World.chaikin([...inn, ...yard, ...out], 3), P = [R[0]]; for (const p of R) { const q = P[P.length - 1]; if (dist2(p[0], p[1], q[0], q[1]) > 64) P.push(p); }
    P.splice(0, 6);   // yolun görünmeyen başı
    const D = [0]; for (let k = 1; k < P.length; k++) D.push(D[k - 1] + dist(P[k - 1][0], P[k - 1][1], P[k][0], P[k][1]));
    const near = (t) => { const x = (X + t[0]) * TS, y = (Y + t[1]) * TS; let b = 0, bd = 1e18; for (let k = 0; k < P.length; k++) { const d = dist2(P[k][0], P[k][1], x, y); if (d < bd) { bd = d; b = k; } } return D[b]; };
    F.cp = { P, D, L: D[D.length - 1], S: FAB.stop.map(near), y0: near([0, 20]), y1: near(ro ? FAB.lane[FAB.lane.length - 1] : [0, 20.6]) };
  },
  fabRoadAt(s) {
    const C = this.fab.cp, D = C.D; s = clamp(s, 0, C.L); let a = 0, b = D.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (D[m] <= s) a = m; else b = m; }
    const p = C.P[a], q = C.P[b], k = (s - D[a]) / Math.max(0.01, D[b] - D[a]); return [lerp(p[0], q[0], k), lerp(p[1], q[1], k), Math.atan2(q[1] - p[1], q[0] - p[0])];
  },

  /* ---------------- günün planı ---------------- */
  /* Sabah: eksik malzeme arabalara bölünür; öğleden sonra iki sevkiyat. Senin fabrikanda gelen mal, verilen siparişlerdir */
  fabPlanDay(d) {
    const F = this.fab, b = this.fabB(), z = this.bizOf(b), H = z ? z.hrs : FAB.SHIFT, at = (h) => d * 1440 + (H[0] + h) * 60; F.td = d; F.tr = F.tr.filter(q => q.w && q.st < 3); if (!F.cp || b.shut || b.burnt || b.fire || (z && z.closed) || H[1] - H[0] < 6) return;
    const L = []; let n = 0;
    if (z) { for (const o of z.ord) if (o.at <= at(5) && o.w === undefined && n + o.n <= FYARD.CAP * FYARD.IN.length) { n += o.n; o.w = d; for (let i = 0; i < o.n; i++) L.push(o.g); } }
    else {
      F.miss = ''; const N = FAB.RAW.map((g, i) => { const need = this.fabNeed(g), q = Math.ceil(need * FYARD.TARGET - F.g[g]); if (hash2(d, 41 + i, this.seed % 7919) < FAB.MISS) { if (F.g[g] < need * 0.9) F.miss = g; return [g, 0, 9]; } return [g, Math.max(0, q), F.g[g] / need]; }).sort((p, q) => p[2] - q[2]);
      for (const [g, k] of N) for (let i = 0; i < k; i++) L.push(g);   // en çok azalan önce gelir
    }
    for (let i = 0; i < FYARD.IN.length && L.length; i++) F.tr.push({ id: d * 10 + i, k: 'in', at: at(FYARD.IN[i]), st: 0, c: L.splice(0, FYARD.CAP).reverse() });
    for (let i = 0; i < FYARD.OUT.length; i++) if (H[0] + FYARD.OUT[i] < H[1] - 0.8) F.tr.push({ id: d * 10 + 6 + i, k: 'out', at: at(FYARD.OUT[i]), st: 0, c: [] });
  },
  /* Siparişin arabası yolda mı (js/bizcore.js bizArrive) */
  fabHeld(o) { const F = this.fab; return !!F && F.tr.some(q => q.k === 'in' && q.st < 2 && Math.floor(q.id / 10) === o.w); },
  /* Bir sandık depoya girdi */
  fabPut(g) {
    const F = this.fab, z = this.bizOf(this.fabB()); if (!z) { if (F.g[g] !== undefined) this.fabGive(g, 1); return; }
    const o = z.ord.find(q => q.w !== undefined && q.g === g); if (o && --o.n <= 0) z.ord.splice(z.ord.indexOf(o), 1); z.g[g] = (z.g[g] || 0) + 1; z._pk = 0; this._fabN = null;
  },
  /* Gönderilecek bir sandık: çoğu olan önce. peek: yalnız bakar */
  fabPick(peek) {
    const F = this.fab, z = this.bizOf(this.fabB()), G_ = z ? z.g : F.g; let b = null, bv = 0.999; for (const g in FAB.DAY) { const v = (G_[g] || 0) - (z ? this.bizKeep(z, g) : FYARD.KEEP); if (v > bv) { bv = v; b = g; } }
    if (!b || peek) return b; G_[b] -= 1; if (z) { z.shp = z.shp || {}; z.shp[b] = (z.shp[b] || 0) + 1; z._pk = 0; } this._fabN = null; return b;
  },
  /* Kimse görmezken: bir sandık iner ya da yüklenir */
  fabMove(q, c) {
    q.mv = c; if (q.k === 'in') { const g = q.c.pop(); if (g) this.fabPut(g); if (!q.c.length) { q.st = 2; q.t2 = c; } return; }
    const g = q.c.length < FYARD.CAP && this.fabPick(); if (g) q.c.push(g); if (q.c.length >= FYARD.CAP || (!g && c - q.t >= 40)) { q.st = 2; q.t2 = c; }
  },
  fabTrips(c) {
    const F = this.fab, C = F.cp; if (!C) return;
    for (const q of F.tr) {
      if (q.st >= 3) continue; if (q.w && q.w.remove) q.w = null;
      if (q.w) { if (q.st === 1 && c - q.mv > 16) this.fabMove(q, c); continue; }   // hamal yoksa da iş yürür
      if (q.st === 0 && c >= q.at) { q.st = 1; q.t = q.mv = q.at; }
      while (q.st === 1 && c - q.mv >= FYARD.PACE) this.fabMove(q, q.mv + FYARD.PACE);
      if (q.st === 2 && c - q.t2 > (C.L - C.S[1]) / FYARD.PXM + 5) q.st = 3;
    }
  },
  fabCartS(q, c) { const S = this.fab.cp.S[q.k === 'in' ? 0 : 1]; return q.st === 0 ? S - (q.at - c) * FYARD.PXM : q.st === 1 ? S : S + (c - q.t2) * FYARD.PXM; },

  /* ---------------- görünen arabalar ---------------- */
  /* saniyede bir (fabTick): yakına gelen araba yolun o anki yerinde belirir, uzaklaşan yine saate bırakılır */
  fabCarts(F) {
    if (!F.cp) return; const P = this.player, c = this.clock, jump = F.cc === undefined || Math.abs(c - F.cc) > 20; F.cc = c;
    for (const q of F.tr) {
      if (q.st >= 3) continue; const w = q.w;
      if (w) { if (dist2(w.x, w.y, P.x, P.y) > 1300 * 1300) { const S = F.cp.S[q.k === 'in' ? 0 : 1]; if (q.st === 0) q.at = c + Math.max(0, S - w.s) / FYARD.PXM; else if (q.st === 2) q.t2 = c - Math.max(0, w.s - S) / FYARD.PXM; q.mv = c; w.remove = true; q.w = null; } continue; }
      const s = this.fabCartS(q, c); if (s < 30 || s > F.cp.L - 30) continue; const a = this.fabRoadAt(s); if (dist2(a[0], a[1], P.x, P.y) > 1000 * 1000 || (!jump && this.onScreen(a[0], a[1], 70))) continue;
      const e = new Wagon(null, 0, 1, false, { x: a[0], y: a[1], ang: a[2] }); e.fabT = q; e.s = s; e.crates = q.c; e.cargo = false; e.keep = true; e.name = q.k === 'in' ? Tr('Mal Arabası') : Tr('Sevkiyat Arabası'); e.body = '#5c4630'; q.w = e; if (q.st === 1) q.mv = c; this.addEnt(e);
    }
  },
  /* her karede (js/townlife.js Wagon.update): yolunu izler, önü kapalıysa bekler, rampada durur */
  fabCart(w, dt) {
    const F = this.fab, q = w.fabT, C = F && F.cp; if (!C || !w.driver || w.rider || w.fire || w.charred) { this.fabLost(w, q); return; }
    const S = C.S[q.k === 'in' ? 0 : 1], yard = w.s > C.y0 - 60 && w.s < C.y1 + 40; w.panicT = (w.panicT || 0) - dt; w.honkT -= dt; w.ignoreT = (w.ignoreT || 0) - dt;
    let v = yard ? 27 : 38; if (w.panicT > 0) v *= 1.7; if (q.st === 0) v = Math.min(v, 5 + (S - w.s) * 0.7); if (q.st === 1) v = 0;
    if (v) { const A = w.scanAhead(); if (A.o) { v = Math.min(v, Math.max(0, (A.d - 7) * 2)); if (A.d < 16) { w.clearWay(A.o === this.player.riding ? this.player : A.o); if ((w.holdT = (w.holdT || 0) + dt) > 9) { w.holdT = 0; w.ignoreO = A.o; w.ignoreT = 4; } } } else w.holdT = 0; }
    w.spd += clamp(v - w.spd, -60 * dt, 26 * dt); if (w.spd < 0.4 && !v) w.spd = 0; w.s += w.spd * dt;
    const a = this.fabRoadAt(w.s), l = yard ? 0 : 5, x = a[0] - Math.sin(a[2]) * l, y = a[1] + Math.cos(a[2]) * l, k = Math.min(1, dt * 6); w.x = lerp(w.x, x, k); w.y = lerp(w.y, y, k); if (w.spd > 1) { const f = this.fabRoadAt(w.s + 14); w.ang = turnTo(w.ang, f[2], dt * 3); } w.mv = Math.min(1, w.spd / 60); w.phase += dt * w.spd * 0.15; w.trail();
    if (q.st === 0 && w.s >= S - 2) { q.st = 1; q.t = q.mv = this.clock; const n = this.fabWho('clerk'); if (n && !n.talk) n.say(q.k === 'in' ? Tr('Mal geldi! İndirin!') : Tr('Sevkiyat arabası yanaştı. Yükleyin!'), 2.6); }
    if (q.st === 1 && !this.fabHold(q)) { if (q.k === 'in' ? !q.c.length : q.c.length >= FYARD.CAP || (!this.fabPick(true) && this.clock - q.t > 25)) { q.st = 2; q.t2 = this.clock; w.s = Math.max(w.s, S); } }
    if (w.s >= C.L - 6) { q.st = 3; q.w = null; w.remove = true; }
  },
  /* Araba soyuldu ya da yandı: yükü üstünde kalır, fabrikaya varmaz */
  fabLost(w, q) {
    w.fabT = null; w.keep = false; if (!q) return; q.w = null; const F = this.fab, n = q.c.length; q.c = []; q.st = 9; if (!F || !n) return;
    if (q.k === 'out') for (const g in FAB.DAY) F.low[g] = clamp(F.low[g] + 0.03 * n, 0, 1); else { const g = w.crates[0]; if (g && !F.miss) F.miss = g; }
  },
  fabBay() { const F = this.fab; return F && F.tr.find(q => q.w && q.st === 1) || null; },
  /* Arabanın kasasının arkası: hamalın durduğu yer */
  fabTail(w, j) { const c = Math.cos(w.bang), s = Math.sin(w.bang), l = WAGON_HL + 7, o = j ? 5 : -5; return [w.bx - c * l - s * o, w.by - s * l + c * o, w.bang]; },
  fabHold(q) { return this.ents.some(e => e.post && e.post.hold && e.post.hold[1] === q.id && !e.remove && !e.dead); },
  fabWho(w) { const r = this.fabStaff().find(([r]) => r.fr === w); return r && r[0].ent && !r[0].ent.remove && r[0].ent.post ? r[0].ent : null; },

  /* ---------------- yeni görevliler ---------------- */
  fabRoleN(r) { return { gm: Tr('Genel Müdür'), cook: Tr('Kantin Aşçısı'), clerk: Tr('Sevkiyat Memuru'), dock: Tr('Rampa Hamalı') }[r.fr]; },
  fabDress(r) {
    const W = { gm: { outfit: 'frock', coat: '#2b2a32', vestC: '#6a2f2a', vestP: 7, shirt: '#ece8de', tie: 4, tieC: '#24344e', apron: 0, glove: 0, hat: 'top' }, cook: { outfit: 'linen', shirt: '#ece8de', apron: '#e2dac6', glove: 0, hat: 'none' }, clerk: { outfit: 'vest', shirt: '#ece8de', vestC: '#3a4450', tie: 2, tieC: '#2a2024', apron: 0, glove: 0, hat: 'bowler' }, dock: { outfit: 'linen', shirt: '#4a5a66', susp: '#2a1f18', apron: 0, hat: 'flat' } }[r.fr];
    if (W && !r.fw) { r.fw = 1; wearSet(r.look, W, r.sex === 'f'); }
  },
  /* Nerede olmalı (fabPlan'ın bu görevliler için olanı). b: içinde durduğu yapı, via: iç yol */
  fabPlan2(F, N, q) {
    const h = this.hour, U = Math.PI / 2, at = (x, y) => [(F.X + x) * TS, (F.Y + y) * TS], P = (id, b, x, y, ang, via, o) => { const p = at(b.fx + x, b.fy + y); return Object.assign({ id, k: 'stand', b, x: p[0], y: p[1], ang, via: [[b.door.x, at(0, b.fy + via[0][1])[1]], ...via.slice(1).map(v => at(b.fx + v[0], b.fy + v[1]))] }, o); }, out = (id, x, y, ang, o) => { const p = at(x, y); return Object.assign({ id, k: 'stand', x: p[0], y: p[1], ang }, o); };
    if (q.w === 'gm') {
      if (N.shift && h >= N.H[0] + 2.2 && h < N.H[0] + 3.8) return Object.assign({ id: 'tur1', k: 'stand', b: N.b, x: (N.b.x + 11) * TS, y: (N.b.y + 8.6) * TS, ang: -U, via: [[N.b.door.x, (N.b.y + 8.6) * TS]] });
      if (N.shift && h >= N.H[0] + 7.4 && h < N.H[0] + 9) return out('tur2', 57, 13.4, U); return P('makam', F.hq, 3.5, 1.72, U, [[0, 4.5], [1.5, 4.5], [1.5, 1.72]], { work: 'write' });
    }
    if (q.w === 'cook') { const serve = N.lunch && N.shift || h >= N.H[0] + 4.7 && h < N.H[0] + 6.1; return serve ? P('servis', F.mess, 5.5, 2.45, U, [[0, 4.5], [10, 4.5], [10, 2.45]], { work: 'serve' }) : P('ocak', F.mess, 1.6, 2.2, -U, [[0, 4.5], [10, 4.5], [10, 2.45], [2.4, 2.45]], { work: 'stir' }); }
    if (q.w === 'clerk') { const B = this.fabBay(); return B ? out('rampa' + B.k, B.k === 'in' ? 57.4 : 63.4, 13.5, U, { work: 'note' }) : P('defter', F.store, 3.5, 3.72, U, [[0, 5.4], [5.4, 5.4], [5.4, 3.72]], { work: 'write' }); }
    const j = q.i & 1, S = FYARD.idle[j]; return out('bekle' + j, S[0], S[1], U);
  },
  fabAux(e, q, F, N, dt, pd) {
    if (q.w === 'dock' && this.fabDock(e, q, F, N, dt)) return true; const tg = N.lunch && N.shift && q.w === 'dock' && !q.hold ? this.fabSeat(F, q) : this.fabPlan2(F, N, q);
    if (!this.cmpTo(e, q, tg, dt, tg.k === 'sit' ? 64 : 42)) { e.act3 = null; e.prop3 = null; return true; }
    if (tg.k === 'sit') { this.fabEat(e, dt); return true; } e.ang = turnTo(e.ang, tg.ang, dt * 6); const A = tg.work && (N.shift || tg.work !== 'stir') ? FAB_POSE[tg.work] : null; if (A) { if (e.anim) e.anim = null; e.act3 = A; } else { e.act3 = null; this.standTick(e, dt, 0.08); }
    return true;
  },
  /* Rampa hamalı: arabanın kasasıyla yığın (ya da sandık istifi) arasında birer sandık taşır */
  fabDock(e, q, F, N, dt) {
    const B = this.fabBay(), j = q.i & 1; if (!B && !q.hold) return false; const at = (p) => [(F.X + p[0]) * TS, (F.Y + p[1]) * TS]; let p, id, a = Math.PI / 2;
    if (q.hold) { const [g, t] = q.hold; if (B && B.id === t && B.k === 'out') { p = this.fabTail(B.w, j); a = p[2]; } else p = at(FYARD.heap[g] || FYARD.stack); id = 'b'; }
    else if (B.k === 'in') { if (!B.c.length) return false; p = this.fabTail(B.w, j); a = p[2]; id = 'a'; }
    else { if (B.c.length + this.ents.reduce((n, o) => n + (o.post && o.post.hold ? 1 : 0), 0) >= FYARD.CAP || !this.fabPick(true)) return false; p = at(FYARD.stack); p[0] += j * 11; a = -Math.PI / 2; id = 'a'; }
    e.act3 = null; e.prop3 = null; e.carry2 = q.hold ? 'crate' : null; if (!this.cmpTo(e, q, { id: id + (q.leg || 0), k: 'stand', x: p[0], y: p[1], ang: a }, dt, q.hold ? 40 : 50)) { q.dw = 0; return true; }
    if ((q.dw = (q.dw || 0) + dt) < 0.45) return true; q.dw = 0; q.leg = (q.leg || 0) + 1;
    if (q.hold) { const [g, t] = q.hold; q.hold = null; e.carry2 = null; if (B && B.id === t && B.k === 'out') { B.c.push(g); B.mv = this.clock; } else this.fabBackIn(g, t); Audio_.play('crate', { x: e.x, y: e.y, vol: 0.4 }); }
    else { const g = B.k === 'in' ? B.c.pop() : this.fabPick(); if (g) { q.hold = [g, B.id]; B.mv = this.clock; } }
    return true;
  },
  fabBackIn(g, t) { if (FAB.RAW.includes(g)) { this.fabPut(g); return; } const z = this.bizOf(this.fabB()); if (z) { z.g[g] = (z.g[g] || 0) + 1; if (z.shp && z.shp[g]) z.shp[g]--; } else this.fab.g[g] += 1; this._fabN = null; },
  /* elindeki sandık kaybolmasın: işten koparsa depoya yazılır */
  fabDrop(q) { if (q && q.hold) { this.fabBackIn(q.hold[0], q.hold[1]); q.hold = null; } },

  /* ---------------- kantin ---------------- */
  fabSeat(F, q) { const b = F.mess, L = b.seats || [], s = L[(q.i === 18 ? 15 : q.i === 17 ? 14 : q.i) % Math.max(1, L.length)]; if (!s) return this.fabPlan2(F, this.fabNow(), q); const y = (b.y + 6.5) * TS; return { id: 'yemek', k: 'sit', up: 1, b, x: s.x, y: s.y, ang: s.ang, via: [[b.door.x, y], [s.x, y]] }; },
  fabEat(e, dt) { if (!e.anim) e.act3 = FAB_POSE.eat; e.mv = 0; },

  /* ---------------- konuşma ve menüler ---------------- */
  fabRoleActs(e, q, N) {
    const z = N && N.z, b = this.fabB(), say = (L) => ({ n: Tr('Konuş'), fn: () => e.say(this.freshLine(e, L), 3.2) }), W = N ? N.why : '';
    if (q.w === 'gm') return [say(W === 'coal' || W === 'iron' || W === 'wood' ? [Tr`Makineler sustu, çünkü ${GOODS[W].n} yok. Getiren olursa pazarlık etmem.`] : [Tr('Bu bahçede kırk yıl önce sadece kurt vardı. Şimdi düdük çalıyor.'), Tr('Günde beş araba girip çıkar. Biri geç kalsa ben öğreniyorum.'), Tr('Kantini ben istedim. Aç adam eğri namlu yapar.'), Tr('Satarım elbet. Doğru parayı masaya koyan olursa.')]),
      { n: Tr('Fabrikanın Durumu'), fn: () => this.fabBoard() }, ...(z ? [{ n: Tr('İşletme Defteri'), fn: () => UI.openFirm(z) }] : [...UI.svcItems(b, 'work').map(i => ({ n: Tr('İş İste'), fn: i.fn })), ...(this.bizForSale(b) ? [{ n: Tr`Fabrikayı Satın Al (${fmtMoney(this.bizPrice(b))})`, fn: () => UI.confirmBuyBiz(b) }] : [])])];
    if (q.w === 'cook') return [...UI.svcItems(this.fab.mess, 'meal').slice(0, 1).map(i => ({ n: i.label + (i.right ? ` (${i.right})` : ''), fn: i.fn })), say([Tr('Fasulye, ekmek, kahve. Pazar günü et.'), Tr('Tabak boş gelirse iyi pişirmişimdir. Dolu gelirse aç değildir.'), Tr('Düdükten önce kimse kepçeye dokunamaz.')])];
    if (q.w === 'clerk') return [...this.fabTrade(), { n: Tr('Sevkiyat Defteri'), fn: () => this.fabTripBoard() }, say([Tr('Gelen her sandığı yazarım. Giden her sandığı iki kere yazarım.'), Tr('Yağmur yağınca yol çamur olur, araba geç kalır, suç benim olur.'), Tr('Arabanı rampaya yanaştır, kapıda taşıtma.')])];
    return [say(this.fabBay() ? [Tr('Elim dolu, görüyorsun.'), Tr('Ayağına düşerse benden bilme.')] : [Tr('Araba gelene kadar dünyanın en rahat işi.'), Tr('Demir sandığı ağır, silah sandığı pahalı. İkisini de düşürmem.')])];
  },
  /* Toptan alım satım ambarda, rampanın yanında */
  fabTrade() { const b = this.fabB(), z = this.bizOf(b); return this.goodsAt(b).length && (z || this.unlocked('trade')) ? [{ n: z ? Tr('Depodan Mal Al') : Tr('Toptan Mal Al'), fn: () => UI.openGoods(b) }] : !z && this.cratesNear(b).some(c => this.goodsBuyer(b, c.g)) ? [{ n: Tr('Toptan Mal Sat'), fn: () => UI.openGoods(b) }] : []; },
  /* Malın alınıp verildiği yer: fabrikada kapı ya da rampa, oyuncuya hangisi yakınsa (js/business.js) */
  goodsDoor(b) { const F = b.type === 'armsworks' && this.fab, s = F && F.store, P = this.player; if (!s) return b.door; const d = { x: s.door.x, y: s.door.y + 26 }; return dist2(P.x, P.y, d.x, d.y) < dist2(P.x, P.y, b.door.x, b.door.y) ? d : b.door; },
  fabTripText(q) {
    const h = q.at % 1440, t = `${pad2(Math.floor(h / 60))}:${pad2(Math.floor(h % 60))}`, S = q.st === 9 ? Tr('soyuldu') : q.st === 0 ? (this.clock > q.at - 130 ? Tr('yolda') : Tr('bekleniyor')) : q.st === 1 ? Tr('rampada') : Tr('gitti'), C = {}; for (const g of q.c) C[g] = (C[g] || 0) + 1; const L = Object.keys(C).map(g => `${GOODS[g].n} ${C[g]}`).join(', ');
    return `<div class="fabrow">${Icons.glyph(q.k === 'in' ? 'crate' : 'scroll', '#c9a45c')}<span>${t} · ${q.k === 'in' ? Tr('Mal kabul') : Tr('Sevkiyat')}${L ? `<br><small>${L}</small>` : ''}</span><b${q.st === 9 ? ' class="bad"' : ''}>${S}</b></div>`;
  },
  fabTripBoard() { const F = this.fab, d = Math.floor(this.clock / 1440), L = F.tr.filter(q => Math.floor(q.id / 10) === d); UI.menu({ title: Tr('Sevkiyat Defteri'), sub: F.store.name, cls: 'small', empty: '', items: L.length ? [{ html: L.map(q => this.fabTripText(q)).join('') }] : [{ html: `<p class="dim">${Tr('Bugün araba yok.')}</p>` }] }); },
  /* Ofis, kantin ve ambardaki eşyalar (undefined: genel kural, null: etkileşim yok) */
  fabYardFurn(b, o) {
    const N = this.fabNow(), who = (w) => { const e = this.fabWho(w); return e && this.world.buildingAtPx(e.x, e.y) === b ? e : null; }, A = (w, label) => { const e = who(w); return e ? { label: `${e.name} · ${label}`, acts: this.fabRoleActs(e, e.post, N) } : null; };
    if (b.type === 'fabhq') return o === O.DESK ? A('gm', Tr('Genel Müdür')) || { label: Tr('Genel Müdürün Masası'), acts: [{ n: Tr('Fabrikanın Durumu'), fn: () => this.fabBoard() }] } : o === O.CHAIR || o === O.SOFA || o === O.ARMCHAIR ? undefined : null;
    if (b.type === 'fabmess') return o === O.COUNTER ? A('cook', Tr('Kantin Aşçısı')) || { label: Tr('Tezgah'), acts: [{ n: Tr('Kimse yok'), fn: () => UI.feed(Tr('Kantin vardiya saatinde açık.')) }] } : o === O.CHAIR || o === O.TABLE ? undefined : null;
    return o === O.DESK ? A('clerk', Tr('Sevkiyat Memuru')) || { label: Tr('Sevkiyat Masası'), acts: [...this.fabTrade(), { n: Tr('Sevkiyat Defteri'), fn: () => this.fabTripBoard() }] } : null;
  },
  /* Kapılar: vardiyadan biraz önce açılır, biraz sonra kapanır; kendi fabrikan sana hep açık */
  fabDoorOpen(b) { const N = this.fabNow(); if (!N) return false; if (N.z) return true; const h = this.hour; return h >= N.H[0] - 1.2 && h < N.H[1] + 0.8; },
};
