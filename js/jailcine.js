'use strict';
/* ==========================================================
   FRONTIER'S END — hapiste geçen günler (G nesnesine eklenir)
   Teslim olup cezayı çekmeyi seçince oyuncu hücrede beklemez: ceza 8 saniyelik dört çekimlik bir filmle geçer
   (js/film.js 'hapis'), film bitince oyuncu kapının önünde, silahları üstünde, serbesttir.
     1  demir kapı üstüne kapanır
     2  günler geçer: şerif hücresinde duvara çentikler eklenir, hapishanede taş ocağında kazma sallanır; güneş döner durur
     3  gece, parmaklığın başında; şafak söker
     4  kapıdan dışarı; kamera oyunun yerine çekilir
   Hafif suç şerifin hücresinde, ağır suç Ironstone'da geçer (js/jail.js, js/prison.js). Film oynatılamıyorsa kısa karartma.
   ========================================================== */
const JailCineSystems = {
  /* cezayı çek. big: hapishane; office: şerif ofisi; done: dosyayı kapatan iş (suç kaydı, sayaç) */
  jailServe(big, office, days, done) {
    const P = this.player, W = this.world, C = big ? this.prison() : null, b = C ? this.cmpB(C, 'cellblock') : office, cell = C ? b && this.prisonCells(b)[5] : b && this.jailCell(b), h0 = (this.clock / 60) % 24, look = P.lookNow ? P.lookNow() : P.look;
    done(); this.qEvent('jail');
    // sabah salınır
    let t1 = Math.floor((this.clock + days * 1440) / 1440) * 1440 + 510; if (t1 < this.clock + 480) t1 += 1440; this.advanceClock(t1 - this.clock);
    if (this.state !== 'play') return;
    let out = C ? [C.gx, C.gy + 26] : b ? [b.door.x, b.door.y + 24] : [P.x, P.y]; if (W.blocked(out[0], out[1], P.r)) out = this.spiralFree(out[0], out[1], 60, (x, y) => !W.blocked(x, y, P.r) && !W.indoorPx(x, y) ? [x, y] : null) || out;
    P.x = out[0]; P.y = out[1]; P.vx = P.vy = P.mv = 0; P.ang = P.aimAng = Math.PI / 2; P.aiming = P.crouch = false; P.mask = null; this.insideB = this.exitB = null;
    if (this.horse && !this.horse.dead) this.horseBeside(this.horse, P.x + 26, P.y + 12);
    if (C) { this.discovered.add('cmp_prison'); C.warn = C.al = 0; if (C.up) this.cmpClear(C); }
    P.hunger = Math.max(P.hunger, 45); P.thirst = Math.max(P.thirst, 45); P.energy = 80; P.clean = Math.max(0, P.clean - (C ? 30 : 25)); this.addHonor(C ? 3 : 2); this.camSnap();
    const free = () => { UI.toast(Tr('Serbest Bırakıldın'), Tr`${days} gün hapis yattın. Borcun ödendi.`, 'ok'); };
    if (!cell || typeof Film === 'undefined' || !Film.has('hapis') || !Film.can()) { UI.fade(free, Tr`${days} gün sonra...`); return; }
    const s = b.staffNpc, end = (ok) => { this.cine = false; if (ok === false) UI.fade(free, Tr`${days} gün sonra...`); else free(); };
    this.cine = true; Bubbles.clear();
    Film.play('hapis', { b, C, cell, days, h0, look: C ? this.conLook(look) : look, out: look, guard: s && !s.dead ? s.look : null }).then(end, end);
  },
};

if (typeof Film !== 'undefined') (() => {
  const E = Film.ease, cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), sub = (t, a, b) => E(cl((t - a) / (b - a))), light = Film.lightAt, T1 = 1.8, T2 = 2.5, T3 = 1.6, T4 = 2.4;
  const mix = (a, b, k) => { if (typeof a === 'number' && typeof b === 'number') return a + (b - a) * k; if (Array.isArray(a) && Array.isArray(b)) return a.map((v, i) => mix(v, b[i], k)); if (a && b && typeof a === 'object' && typeof b === 'object') { const o = {}; for (const n in Object.assign({}, a, b)) o[n] = a[n] === undefined ? b[n] : b[n] === undefined ? a[n] : mix(a[n], b[n], k); return o; } return k < 0.5 ? a : b; };
  /* hızla dönen günler: u 0..1 arasında n gün */
  const frac = (u, n) => ((u * n + 0.35) % 1 + 1) % 1, dayK = (u, n) => E(cl(0.5 + 1.5 * Math.sin(frac(u, n) * Math.PI * 2 - 0.6)));
  function days(u, n, room) { const f = frac(u, n), day = dayK(u, n), L = mix(light(1, room), light(12.5, room), day); L.sun = [60 + 240 * f, 12 + 40 * Math.max(0, Math.sin(Math.PI * f))]; return L; }
  Film.add('hapis', (S, o) => {
    const { b, C, cell } = o, P = G.player, W = G.world, pr = !!C, by = b.y * 16, door = cell.door, hinge = cell.hinge, x0b = b.x * 16 + 10, x1b = (b.x + b.w) * 16 - 10, y1b = (b.y + b.h) * 16 - 10;
    // hücrenin içi: arka duvar yb, parmaklık yf
    const cx = door[0], yb = pr ? by + 16 : cell.y0, yf = pr ? by + 3 * 16 : cell.y1, inX = pr ? cell.in[0] : cx, sit = pr ? [cx, yb + 7] : [cell.seats[0][0], cell.seats[0][1] + 2], at = [cx, yf], H12 = Math.PI / 2;
    S.enter = 'black'; S.exit = 'game'; S.noCam = true; S.fadeIn = 0.5; S.at = at; S.places[0].radius = 420; S.inB = b; S.hour = o.h0; S.endHour = 8.5; S.look = light(o.h0, b);
    const bars = [cx, yf - 5];
    // oyuncu: kapanan kapıya bakar; çöker; parmaklığa gelir; dışarı yürür
    const sp = pr ? (() => { const r = PRISON_ROCKS[1], q = [(C.X + r[0]) * TS, (C.Y + r[1]) * TS]; return { x: q[0], y: q[1], a: r[2] }; })() : { x: sit[0], y: sit[1], a: H12 };
    const me = S.actor('P', o.look, inX, yf - 14, H12, { age: G.age, fn(a, t) {
      const s = S.si; a.n.carry2 = null; a.n.state = 'idle'; a.n.camp = false;
      if (s <= 0) { a.x = inX; a.y = yf - 13 - 3 * sub(t, 0.7, 1.3); a.ang = H12; }
      else if (s === 1) { a.x = sp.x; a.y = sp.y - (pr ? 0 : 900); a.ang = sp.a; if (pr) a.n.carry2 = 'pick'; }   // hücrede bu çekimde R oturur
      else if (s === 2) { a.x = bars[0]; a.y = bars[1]; a.ang = H12; }
      else if (pr) { a.x = sp.x; a.y = sp.y - 900; } else leave(a, t);   // hapishaneden kendi giysisiyle çıkar (Q)
    } });
    const leave = (a, t) => { const u = cl((t - T1 - T2 - T3) / 1.5); a.x = b0[0] + (P.x - b0[0]) * E(u); a.y = b0[1] + (P.y - b0[1]) * E(u); a.ang = Math.atan2(P.y - b0[1], P.x - b0[0]); };
    const b0 = pr ? [C.gx, C.gy - 14] : [b.door.x, b.door.y - 4], still = new Float32Array(16);
    me.act.pose = (p, t) => {
      const s = S.si;
      if (s === 1) { if (pr) PRISON_POSE.dig(p, still, t, 3); }
      else if (s === 2) JAIL_POSE.bars(p, still, t);
      else if (s <= 0) { const k = sub(t, 0.85, 1.4); p[3] = [0, 0, (p[3] ? p[3][2] : 0) - 0.18 * k]; }
    };
    const rest = pr ? null : S.actor('R', o.look, sit[0], sit[1], H12, { age: G.age, fn(a) { a.n.state = 'sit'; a.n.camp = true; a.x = sit[0]; a.y = S.si === 1 ? sit[1] : sit[1] - 900; a.ang = H12; } });   // duvarın dibinde yerde
    if (rest) { rest.act.arms = 'lap'; rest.act.pose = (p, t) => { const w = Math.sin(t * 1.3) * 0.03; p[2] = [0, 0, -0.30 + w]; p[3] = [0, 0.1, -0.22 - w]; }; }
    // demir kapının kanadı: çarparak kapanır, sonra kapalı kalır
    const leaf = new TownProp(hinge[0], hinge[1], 'celldoor'); leaf.update = function () { const t = S.si <= 0 ? S.t : 9; this.ang = (1 - Math.pow(cl((t - 0.15) / 0.75), 2.2)) * 1.75; }; S.add(leaf);
    // kapıyı kapatan görevli
    const g = S.actor('G', o.guard || randomLook('m', new RNG(77)), cx - 16, yf + 17, -0.5, { fn(a, t) { const u = sub(t, 1.15, 2.4); a.x = cx - 15 - 26 * u; a.y = yf + 17 + 5 * u; a.ang = u > 0.02 ? Math.PI : -0.75; if (S.si > 0) { a.x = x0b; a.y = y1b; } } });
    g.act.pose = (p, t) => { if (S.si <= 0 && t < 1.2) { const k = sub(t, 0, 0.3) * (1 - sub(t, 0.95, 1.2)); p[6] = [0.15, 0, 0.2 + 1.2 * k]; p[7] = [0, 0, 0.3]; p[2] = [0, 0.25 * k, -0.12 * k]; } };
    // duvardaki çentikler: geçen günler kadar
    const M = D3.M4, n = Math.min(35, o.days), wy = 12.2, wz = yb + 0.3, wx = sit[0] + 9;
    if (!pr) for (let i = 0; i < n; i++) {
      const five = i % 5 === 4, gx = Math.floor(i / 5), px = wx + gx % 4 * 5.6 + (five ? 1.5 : i % 5) * 1.0, py = wy - Math.floor(gx / 4) * 5, m = (five ? M.mul(M.translate(0, 0, 0), M.rotZ(1.05)) : M.rotZ((i * 7 % 5 - 2) * 0.05));
      S.prop(rest, 'centik', (q, D) => { q.box(0, 0, 0, 0.22, 1.5, 0.12, D.C('#ece4d2')); }, { at: (B, a) => { return M.mul(M.translate(px - a.n.x + B[12], py, wz - a.n.y + B[14]), five ? M.mul(m, M.scale(1, 1.7, 1)) : m); }, on: () => S.t > T1 + 0.25 + (T2 - 0.6) * i / Math.max(1, n) });
    }
    // 1: kapı kapanır (dışarıdan, omuz hizası)
    const cz = (x) => cl(x, x0b, x1b), cy = (y) => Math.min(y, y1b);
    S.shot(T1, (t, u) => ({ eye: [cz(cx + 24 - 3 * u), 20, cy(yf + 44 - 5 * u)], at: [cx - 2, 13.5, yf - 8], fov: 42, look: { dof: 0.35, focus: 52 } }), { look: light(o.h0, b) });
    // 2: günler
    const N = cl(o.days, 2, 4);
    // ışık: hücrenin yüksek penceresi (gündüz güneş, gece ay), dışarıda masanın lambası
    const sunK = () => { const u = S.u || 0; return S.si <= 0 ? (o.h0 > 6 && o.h0 < 19 ? 1 : 0) : S.si === 1 ? dayK(cl((S.t - T1) / T2), N) : 0.55 * E(cl((S.t - T1 - T2) / T3)); }, wn = [cx + 4, yb + 26];
    S.light(wn[0], wn[1], 33, { r: 120, c: [1.0, 0.86, 0.62], flick: 0, k: () => (S.si === 1 && pr || S.si > 2 ? 0 : 1.5 * sunK()) }); S.light(wn[0], wn[1], 33, { r: 120, c: [0.42, 0.56, 1.0], flick: 0, k: () => (S.si === 1 && pr || S.si > 2 ? 0 : 0.75 * (1 - sunK())) });
    S.light(cx + 34, yf + 34, 24, { r: 110, c: [1.0, 0.66, 0.34], k: () => (S.si > 2 || S.si === 1 && pr ? 0 : S.si === 2 ? 0.8 : 0.5) });
    if (pr) {
      const pi = S.place([sp.x, sp.y]); S.places[pi].radius = 420; const f = [Math.cos(sp.a), Math.sin(sp.a)], r = [-f[1], f[0]], z = () => S.z(sp.x, sp.y), eye = (u) => { const x = sp.x + f[0] * (40 - 5 * u) + r[0] * 34, y = sp.y + f[1] * (40 - 5 * u) + r[1] * 34; return [x, S.z(x, y) + 13, y]; };
      for (let i = 0; i < 3; i++) { const q = PRISON_ROCKS[[0, 2, 3][i] % PRISON_ROCKS.length], c = S.actor('M' + i, G.conLook(randomLook('m', new RNG(500 + i * 31))), (C.X + q[0]) * TS, (C.Y + q[1]) * TS, q[2]); c.n.carry2 = 'pick'; c.act.pose = (p, t) => PRISON_POSE.dig(p, still, t + i * 0.55, 5 + i); }
      const e0 = eye(0); S.clear(e0[0], e0[2], 12);
      S.shot(T2, (t, u) => ({ eye: eye(u), at: [sp.x, z() + 11, sp.y], fov: 38, look: Object.assign(days(u, N, null), { dof: 0.4, focus: 50 }) }), { place: pi, hour: 12, enter() { D3.film.inB = null; } });
      for (let k = 0.35; k < T2; k += 0.85) S.cue(T1 + k, 'chip', { vol: 0.35 });
    } else S.shot(T2, (t, u) => ({ eye: [cz(sit[0] + 26 - 3 * u), 16 - u, yf - 3 - 2 * u], at: [sit[0] + 6, 10.5, yb + 3], fov: 50, look: Object.assign(days(u, N, b), { dof: 0.15, focus: 34 }) }), { hour: 12 });
    // parmaklık çekiminin kamerası: araya dolap, masa girmeyen en uzak yer
    let E3 = null; for (const d of [52, 44, 37, 30, 24]) for (const w of [20, 13, -13, -20, 6, -6]) {
      const ex = bars[0] + w, ey = bars[1] + d; if (ex < x0b || ex > x1b || ey > y1b) continue; let v = (52 - d) * 0.05 + Math.abs(Math.abs(w) - 17) * 0.02;
      for (let q = 0; q <= 1; q += 0.08) for (const s of [-4, 0, 4]) { const x = ex + (bars[0] - ex) * q + s, y = ey + (bars[1] - ey) * q; if (y > yf + 17 && W.obj[(y >> 4) * WW + (x >> 4)]) v += 2; }
      if (!E3 || v < E3.v) E3 = { v, x: ex, y: ey, d };
    }
    if (!E3) E3 = { x: bars[0], y: Math.min(y1b, bars[1] + 40), d: 40 };
    // 3: gece parmaklığın başında, şafak söker
    S.shot(T3, (t, u) => ({ eye: [E3.x + (bars[0] - E3.x) * 0.12 * u, 19.5, E3.y - 3 * u], at: [bars[0] + 0.5, 16.5, bars[1]], fov: cl(1350 / E3.d, 26, 46), look: Object.assign(mix(light(2, b), light(7, b), E(u)), { dof: 0.8, focus: 30 }) }), { place: 0, hour: 3, enter() { D3.film.inB = b; } });
    // 4: dışarı
    const p4 = S.place([P.x, P.y]); S.places[p4].radius = 420; const z = S.z(P.x, P.y); let best = null;
    for (const s of [1, -1]) for (const d of [44, 36]) { const x = P.x + s * d * 0.72, y = P.y + d, v = (W.blocked(x, y, 8) ? 5 : 0) + (W.indoorPx(x, y) ? 9 : 0) + (W.blocked((x + P.x) / 2, (y + P.y) / 2, 4) ? 3 : 0) + (d < 40 ? 0.5 : 0); if (!best || v < best.v) best = { v, x, y }; }
    S.clear(best.x, best.y, 16); const W1 = { eye: [best.x, S.z(best.x, best.y) + 17, best.y], at: [P.x, z + 13, P.y - 8], fov: 40, look: { dof: 0.4, focus: 52 } };
    S.shot(T4, (t, u) => S.glide(W1, S.gameCam(), cl((u - 0.5) / 0.5)), { place: p4, hour: S.endHour, look: light(S.endHour), mow: [[best.x, best.y, 26]], enter() { D3.film.inB = null; } });
    // serbest kalınca kendi giysisi
    if (pr) S.actor('Q', o.out, b0[0], b0[1], H12, { age: G.age, fn(a, t) { if (S.si < 3) { a.x = b0[0]; a.y = b0[1] - 900; } else leave(a, t); } });
    S.card(T1 + 0.2, T2 - 0.3, `<small>${escapeHtml(Tr`${o.days} gün`)}</small>`, 'place');
    S.amb = { wind: 0.05, crickets: 0.02, crowd: 0, meadow: 0 };
    S.cue(0.1, 'door_open', { vol: 0.4, rate: 0.72 }); S.cue(0.88, 'anvil', { vol: 0.42, rate: 0.72 }); S.cue(0.9, 'thud', { vol: 0.4 }); if (!pr) for (let i = 0; i < Math.min(6, n); i++) S.cue(T1 + 0.25 + (T2 - 0.6) * i / Math.min(6, n), 'chip', { vol: 0.16, rate: 1.5 });
    S.cue(T1 + T2 + T3 + 0.05, 'door_open', { vol: 0.45, rate: 0.8 }); S.cue(T1 + T2 + T3 + 0.6, 'bird', { vol: 0.2 });
  });
})();
