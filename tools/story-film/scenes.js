'use strict';
/* ==========================================================
   HİKÂYE FİLMİ — köprü sahneleri (yalnız tools/story-film/run.js yükler; oyunda yoktur)
   Oyunun sinematiklerini birbirine bağlayan kısa sahneler: yola çıkış, ateşler, kasabalar, kar, tepedeki ışık,
   Hollow Rock'a giriş ve son. Sözler oyunun kendi cümleleridir (js/tale_text.js), sesleri de oyunun kayıtlarıdır.
   Oyunun parçalarıyla kurulur: Film (js/film.js), Film.taleKit (js/tale_film.js).
   ========================================================== */
(() => {
  const E = Film.ease, L = FILM_LIGHT, K = Film.taleKit, cl = (v, a, b) => Math.max(a, Math.min(b, v)), sub = (t, a, b) => E(cl((t - a) / (b - a), 0, 1)), mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
  const W = () => G.world, town = (id) => W().towns.find(t => t.id === id), house = (id, type) => town(id).buildings.find(b => b.type === type);
  const NIGHT = Object.assign({}, L.night, { sat: 0.78, fogD: 1700, mtn: [0.05, 2.0, 0], cloud: 0.3 }), day = (o) => Object.assign({}, L.day, o), dawn = (o) => Object.assign({}, L.dawn, o), dusk = (o) => Object.assign({}, L.dusk, o);
  const slow = (t, k = 11) => 1 - Math.exp(-t / k), mare = () => (G.horse && G.horse.look) || { col: '#7a4f2f', mane: '#1d1410', blaze: true, blanket: '#6a4a2a' };
  const line = (pts) => { const c = [0]; for (let i = 1; i < pts.length; i++) c.push(c[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return (s) => { s = cl(s, 0, c[c.length - 1]); let i = 1; while (i < c.length - 1 && c[i] < s) i++; const a = pts[i - 1], b = pts[i], f = (s - c[i - 1]) / (c[i] - c[i - 1] || 1); return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, Math.atan2(b[1] - a[1], b[0] - a[0])]; }; };
  /* yolda yumuşak dönen yön */
  const ride = (pts) => { const at = line(pts); return (s) => { const p = at(s), a = at(s - 26), b = at(s + 26); return [p[0], p[1], Math.atan2(b[1] - a[1], b[0] - a[0])]; }; };
  const hoofs = (S, t0, t1, gap, vol, name = 'hoof_dirt') => { for (let t = t0; t < t1; t += gap) S.cue(t, name, { vol }); };
  const flow = (at, v, s0 = 0) => (a, t) => { const p = at(s0 + v * t); a.x = p[0]; a.y = p[1]; a.ang = p[2]; };
  const black = (S, i = 1.0, o = 1.0) => { S.enter = 'black'; S.exit = 'black'; S.fadeIn = i; S.fadeOut = o; S.noCam = true; };

  /* ---- 1. Yola çıkış: Silas'ın 1876'da gittiği yoldan, aynı kadraj ---- */
  Film.add('k_yola', (S) => {
    black(S, 1.4, 0.9); S.at = [22960, 21760]; S.hour = 6.9;
    const R = ride([[22917, 21776], [22960, 21800], [23060, 21818], [23240, 21842], [23700, 21880]]), EYE = [22846, 21716], AT = [22930, 21738];
    S.clearLine([22858, 21712], [22905, 21730], 28); S.clearLine([22960, 21800], [23700, 21880], 24); S.clearLine([23140, 21900], [23620, 21920], 30);
    const at = (t) => (t < 6.6 ? 26 * t + 6 : 330 + 64 * (t - 6.6)), me = S.actor('P', K.myLook(), 22917, 21776, 0.4, { age: 18, horse: mare(), fn(a, t) { const p = R(at(t)); a.x = p[0]; a.y = p[1]; a.ang = p[2]; } }); me.act.arms = 'reins'; me.act.look = () => [me.x + Math.cos(me.ang) * 300, S.z(me.x, me.y) + 34, me.y + Math.sin(me.ang) * 300];
    const M = dawn({ sun: [104, 13], cloud: 0.5, fogD: 2400, mtn: [0.045, 1.9, 0], sat: 0.95 }); S.look = M;
    S.shot(6.6, (t, u) => ({ eye: [EYE[0] - 6 * u, S.z(...EYE) + 17 + 2 * u, EYE[1] - 3 * u], at: [AT[0], S.z(...AT) + 14, AT[1]], fov: 38, look: { dof: 0.35, focus: 58 } }));
    // ovada: yanından, güneşe karşı
    S.shot(5.2, (t, u) => ({ eye: [me.x + 58 - 14 * u, S.z(me.x, me.y) + 15, me.y + 60], at: [me.x + 6, S.z(me.x, me.y) + 27, me.y], fov: 34, look: Object.assign({}, dawn({ sun: [232, 9], cloud: 0.45, fogD: 2200, sat: 0.95 }), { dof: 0.6, focus: 84, shutter: 0.6 }) }));
    S.line(1.6, null, TALE_SAY.sabah()); S.amb = { wind: 0.10, meadow: 0.08 }; S.cue(0.6, 'bird', { vol: 0.4 }); hoofs(S, 0.4, 6.6, 0.42, 0.22); hoofs(S, 6.6, 11.8, 0.24, 0.30); S.cue(8.4, 'hawk', { vol: 0.12, rev: 1 });
  });

  /* ---- 2. İlk gece: kamp ateşi ---- */
  Film.add('k_ates1', (S) => {
    black(S, 1.2, 1.0); const H = flat(S, [23560, 21560]), F = K.fireStage(S, H); S.hour = 22.8; S.look = FIELD; S.clearLine([H[0] - 90, H[1] + 70], [H[0], H[1] + 10], 40);
    const me = S.actor('P', K.myLook(), F.px, F.py, Math.atan2(F.y - F.py, F.x - F.px), { age: 18 }); K.seat(S, me); me.act.arms = 'fire'; me.act.look = (t) => (t > 6.4 ? S.pt(F.x - 120, F.y - 60, 52) : [F.x, S.z(F.x, F.y) + 5, F.y]); S.horse(mare(), F.x + 62, F.y - 38, 2.6);
    const z = S.z(F.x, F.y); S.shot(5.6, (t, u) => ({ eye: [F.x - 82 + 12 * E(u), z + 20, F.y + 62 - 8 * E(u)], at: [F.x + 12, z + 13, F.y], fov: 38, look: { dof: 0.35, focus: 96 } }));
    S.shot(4.6, (t, u) => { const h = me.head; return { eye: [h[0] - 21 + 2 * u, h[1] + 0.4, h[2] + 8], at: [h[0], h[1] - 1, h[2]], fov: 26, look: { dof: 1.25, focus: 23 } }; });
    S.line(1.9, null, TALE_SAY.gece()); S.amb = { wind: 0.07, crickets: 0.10, fire: 0.26 }; S.cue(5.0, 'owl', { vol: 0.2, rev: 1 });
  });

  const nearRail = (x, y, d) => W().lines.some(l => l.pts.some((p, i) => i % 4 === 0 && Math.hypot((p.x === undefined ? p[0] : p.x) - x, (p.y === undefined ? p[1] : p.y) - y) < d));
  /* d px çevresinde ev, ahır, tarla yok */
  const wild = (x, y, d) => { if (W().buildings.some(b => Math.abs((b.x + b.w / 2) * 16 - x) < d + b.w * 8 && Math.abs((b.y + b.h / 2) * 16 - y) < d + b.h * 8)) return false; for (let i = -d; i <= d; i += 60) for (let j = -d; j <= d; j += 60) if (W().tile[Math.floor((y + j) / 16) * WW + Math.floor((x + i) / 16)] === T.FARM) return false; return true; };
  /* kamp yeri: H çevresinde düz, açık, susuz yer (eğimde kütük ve oturan ayrı yükseklikte kalır) */
  const flat = (S, H) => { let best = H, bv = 1e9; for (let R = 0; R < 700; R += 40) for (let k = 0, n = Math.max(1, Math.round(R / 24)); k < n; k++) { const a = k / n * 6.2832, x = H[0] + Math.cos(a) * R, y = H[1] + Math.sin(a) * R, z = S.z(x, y); let v = R * 0.002; for (let i = 0; i < 8 && v < bv; i++) for (const r of [18, 60, 110]) v += Math.abs(S.z(x + Math.cos(i * 0.7854) * r, y + Math.sin(i * 0.7854) * r) - z) * (r < 50 ? 1 : 0.35); if (v < bv && freeBox(x - 120, y - 90, x + 90, y + 100) && !nearRail(x, y, 260) && wild(x, y, 420)) { bv = v; best = [x, y]; } } return best; };
  /* çayırda gece: ay ışığı açık renkli zemini kar gibi gösterir, poz kısılır */
  const FIELD = Object.assign({}, NIGHT, { exposure: 0.50, sat: 0.86 });
  /* kutu (px) boş mu: bina, su yok */
  const freeBox = (x0, y0, x1, y1) => { for (const t of W().towns) for (const b of t.buildings) if (b.x * 16 < x1 && (b.x + b.w) * 16 > x0 && b.y * 16 < y1 && (b.y + b.h) * 16 > y0) return false; for (let x = x0; x <= x1; x += 16) for (let y = y0; y <= y1; y += 16) if (W().isWaterPx(x, y)) return false; return true; };
  /* kasabanın içinde, arkasında bina görünen açıklık: [x, y] çevresinde l, u, r, d kadar boş */
  const yard = (id, l, u, r, d) => { const t = town(id), c = [t.cx || (t.x + (t.w || 0) / 2) * 16, t.cy || (t.y + (t.h || 0) / 2) * 16]; for (let R = 0; R < 1400; R += 24) for (let k = 0, n = Math.max(1, Math.round(R / 14)); k < n; k++) { const a = k / n * 6.2832, x = c[0] + Math.cos(a) * R, y = c[1] + Math.sin(a) * R; if (freeBox(x - l, y - u, x + r, y + d)) return [x, y]; } throw new Error('açıklık yok: ' + id); };

  /* ---- bir binanın önü: yerini gösteren çekim ---- */
  const facade = (id, townId, type, o = {}) => Film.add(id, (S) => {
    black(S, o.fi || 0.9, o.fo || 0.9); const b = house(townId, type), dx = b.door.x, dy = b.door.y, w = b.w * 16, T = o.d || 5; S.at = [dx, dy]; S.radius = 1100; S.hour = o.hour || 10.5; S.look = (o.look || day)({ sun: o.sun || [150, 36] });
    const side = o.side || -1, from = [dx + side * (o.walk || 78), dy + 34], to = [dx, dy + 15];
    const me = S.actor('P', K.myLook(), from[0], from[1], 0, { age: 18, fn(a, t) { const k = cl((t - 0.2) / (T - 1.4), 0, 1), q = k < 0.72 ? k / 0.72 : 1, r = k < 0.72 ? 0 : (k - 0.72) / 0.28; a.x = from[0] + (to[0] - from[0]) * q; a.y = from[1] + (to[1] - from[1]) * r; a.ang = r > 0 ? Math.atan2(to[1] - from[1], 0.001) : Math.atan2(0, -side); } });
    const ex0 = dx + side * (o.ex === undefined ? 34 : o.ex); let D = o.dist || 150; while (D > 70 && !freeBox(ex0 - 14, dy + 22, ex0 + 14, dy + D + 12)) D -= 6; const z = S.z(dx, dy); for (let i = 1; i < 6; i++) S.clear(dx + side * 20 * i / 5, dy + 20 + D * i / 5, 26);
    S.shot(T, (t, u) => ({ eye: [dx + side * (o.ex === undefined ? 34 : o.ex) + 10 * E(u) * -side, z + (o.h || 20) + 3 * u, dy + D - 10 * E(u)], at: [dx - side * 4, z + (o.ah || 27), dy - 6], fov: Math.min(62, (o.fov || 40) * Math.sqrt((o.dist || 150) / D)), look: { dof: 0.3, focus: D } }));
    if (o.people !== 0) for (let i = 0; i < (o.people || 3); i++) { const q = dy + 46 + i * 13, dir = i % 2 ? 1 : -1, x0 = dx - dir * (70 + i * 34); S.actor('Y' + i, randomLook(i % 2 ? 'f' : 'm', new RNG(410 + i * 37 + (dx | 0) % 97)), x0, q, 0, { fn(a, t) { a.x = x0 + dir * 17 * t; a.y = q; a.ang = dir > 0 ? 0 : Math.PI; } }); }
    if (o.say) S.line(o.sayAt || 0.9, null, o.say()); S.amb = o.amb || { wind: 0.06, crowd: 0.07, meadow: 0.03 };
    for (let t = 0.3; t < T - 1.2; t += 0.46) S.cue(t, 'step_dirt', { vol: 0.2 }); for (const c of o.cues || []) S.cue(...c);
  });
  facade('k_banka', 'stclement', 'bank', { d: 5.6, say: () => TALE_SAY.kazanc(), cues: [[0.5, 'horse_neigh', { vol: 0.08 }]] });
  facade('k_serif', 'fortmercy', 'sheriff', { d: 7.2, hour: 18.9, look: (q) => dusk(q), sun: [238, 10], say: () => TALE_SAY.kan(), side: 1, people: 2, amb: { wind: 0.10, crickets: 0.05, crowd: 0.02 } });
  facade('k_kilise', 'millbrook', 'church', { d: 5.6, hour: 8.4, look: (q) => dawn(q), sun: [112, 18], people: 2, dist: 190, h: 24, ah: 40, fov: 44, cues: [[0.4, 'church_bell', { vol: 0.3, rev: 1 }], [2.6, 'church_bell', { vol: 0.25, rev: 1 }], [1.4, 'bird', { vol: 0.3 }]] });

  /* ---- Reyes: arabasının başında tanışma ---- */
  Film.add('k_reyes', (S) => {
    black(S, 1.0, 1.1); const [X, Y] = yard('sanrafael', 90, 96, 130, 60); S.at = [X, Y]; S.radius = 900; S.hour = 16.2; S.look = day({ sun: [214, 30] }); S.clear(X, Y, 74);
    const w = S.add(new Wagon(null, 0, 1, false, { x: X + 74, y: Y + 34, ang: -0.10 })); w.driver = null; w.update = function () { this.spd = 0; this.mv = 0; };
    const A = S.actor('A', STORY_CAST.reyes, X + 12, Y - 4, Math.PI * 0.94, { age: 52 }), B = S.actor('P', K.myLook(), X - 24, Y + 3, -0.06, { age: 18 }); A.act.look = () => B.head; B.act.look = () => A.head; A.act.other = B; B.act.other = A;
    const cams = K.pair(S, A, B, (p) => p, { side: 1, wide: 62 }); S.shot(3.4, (t, u) => { const q = cams.W(t); return Object.assign(q, { fov: 47 - 3 * E(u) }); }); S.cue(0.6, 'horse_neigh', { vol: 0.12 });
    S.amb = { wind: 0.07, crowd: 0.04, meadow: 0.04 }; S.dialog(TALE_TALK.reyes1(), { who: { Y: 'A' }, names: false, cams, order: { Y: ['A1', 'OA', 'A2'] }, askCam: 'B1', tail() { S.shot(2.2, (t, u) => Object.assign(cams.W(2 + t), { fov: 44 + 2 * E(u) })); } });
  });

  /* ---- kar: "Sen kar görmedin hiç." ---- */
  Film.add('k_kar', (S) => {
    black(S, 1.0, 1.2); const c = town('silverridge'), P0 = K.snowRoad ? K.snowRoad : null; const o = S.o.at || [c.x * 16 + 900, c.y * 16 + 1500]; S.at = o; S.hour = 15.5; S.wx = { type: 'snow', i: 0.7, cloud: 0.8 };
    const R = ride([[o[0] - 260, o[1] + 10], [o[0] - 60, o[1]], [o[0] + 160, o[1] + 14], [o[0] + 420, o[1] - 6]]); S.clearLine([o[0] - 260, o[1]], [o[0] + 420, o[1]], 26); S.clearLine([o[0] - 100, o[1] + 60], [o[0] + 260, o[1] + 70], 34);
    const me = S.actor('P', Object.assign(K.myLook(), S.o.coat || {}), o[0] - 200, o[1], 0, { age: 18, horse: mare(), fn: flow((s) => R(s + 60), 24) }); me.act.arms = 'reins'; me.act.look = (t) => [me.x + 200, S.z(me.x, me.y) + (t > 5.8 ? 90 : 14), me.y + (t > 5.8 ? 60 : 0)]; me.act.pose = (p) => { p[2] = [p[2] ? p[2][0] : 0, p[2] ? p[2][1] : 0, (p[2] ? p[2][2] : 0) - 0.10]; };
    S.look = day({ sun: [214, 20], sat: 0.62, fogD: 1000, cloud: 0.85, skyTop: [0.46, 0.50, 0.56], skyHor: [0.74, 0.76, 0.78], glow: [0.05, 0.05, 0.05], rays: 0 });
    S.shot(5.4, (t, u) => ({ eye: [o[0] - 20 + 18 * u, S.z(o[0], o[1] + 92) + 22, o[1] + 104], at: [o[0] - 60 + 46 * u, S.z(...o) + 18, o[1]], fov: 38, look: { dof: 0.35, focus: 104 } }));
    S.shot(4.6, (t, u) => { const h = me.head; return { eye: [h[0] + 30 - 2 * u, h[1] - 2, h[2] + 15], at: [h[0], h[1] - 1.2, h[2]], fov: 28, look: { dof: 1.1, focus: 33 } }; });
    S.line(1.6, null, TALE_SAY.kar()); S.amb = { wind: 0.22 }; hoofs(S, 0.3, 10, 0.5, 0.16, 'hoof_snow');
  });

  /* ---- tepedeki ışık: oyuncu görür, ışık söner ---- */
  Film.add('k_isik', (S) => {
    black(S, 1.2, 1.2); const H = flat(S, [23560, 21560]), F = K.fireStage(S, H); S.hour = 23.2; S.look = FIELD; const OUT = 7.0;
    // karşı tepe: kampın arkasındaki en yüksek yer
    let far = null, bz = -1e9; for (let a = -2.7; a < -0.5; a += 0.1) for (let d = 420; d < 760; d += 40) { const x = F.x + Math.cos(a) * d, y = F.y + Math.sin(a) * d, v = (S.z(x, y) - S.z(F.x, F.y)) / d * 400 - Math.abs(a + 1.6) * 6; if (v > bz && !W().isWaterPx(x, y)) { bz = v; far = [x, y]; } }
    S.clear(far[0], far[1], 50); const f2 = S.add(new TaleProp(far[0], far[1], 'fire')), up = f2.update; f2.update = function (dt) { this.hide = S.t > OUT; if (!this.hide) up.call(this, dt); }; S.light(far[0], far[1], S.z(...far) + 12, { r: 130, c: [1.0, 0.58, 0.26], k: (t) => 1.7 * (1 - sub(t, OUT - 0.5, OUT)) });
    const me = S.actor('P', K.myLook(), F.px, F.py - 26, -Math.PI / 2, { age: 18 }); me.act.look = () => S.pt(far[0], far[1], 12); const a = Math.atan2(far[1] - me.y, far[0] - me.x); me.ang = a;
    const z = S.z(F.x, F.y), c = Math.cos(a), s = Math.sin(a), pos = (b, r, h) => [me.x - c * b - s * r, z + h, me.y - s * b + c * r];
    S.shot(4.4, (t, u) => ({ eye: pos(-22 + 2 * u, 9, 21.5), at: [me.head[0], me.head[1] - 0.6, me.head[2]], fov: 28, look: { dof: 1.2, focus: 23 } }));
    S.shot(6.4, (t, u) => ({ eye: pos(30 - 3 * E(u), 15, 27), at: [far[0] * 0.5 + me.x * 0.5, S.z(...far) * 0.5 + z * 0.5 + 17, far[1] * 0.5 + me.y * 0.5], fov: 27 - 2 * E(u), look: { dof: 0.35, focus: 160 } }));
    S.line(7.6, null, TALE_SAY.isik()); S.amb = { wind: 0.12, crickets: 0.07, fire: 0.12 }; S.cue(2.2, 'coyote_howl', { vol: 0.16, rev: 1 });
  });

  /* ---- Silas ateşinin başında, arkadan: yüzü görünmez ---- */
  const hill = (id, o) => Film.add(id, (S) => {
    black(S, 1.2, 1.2); const F = K.fireStage(S, S.o.at); S.hour = o.hour || 22.9; S.look = Object.assign({}, NIGHT, { sat: 0.7 }); const z = S.z(F.x, F.y);
    const A = S.actor('A', STORY_CAST.silas, F.lx, F.ly, Math.atan2(F.y - F.ly, F.x - F.lx), { age: 66 }); K.seat(S, A); S.horse({ col: '#2e2620', mane: '#120e0c' }, F.x + 26, F.y - 62, 0.4); A.act.look = (t) => (o.two ? (t % 9 > 5 ? B.head : [F.x, z + 5, F.y]) : S.pt(F.x + 130, F.y + 60, 14)); let B = null;
    if (o.two) { B = S.actor('P', K.myLook(), F.px, F.py, Math.atan2(F.y - F.py, F.x - F.px), { age: 22 }); K.seat(S, B); B.act.look = (t) => (t % 8 > 4.6 ? A.head : [F.x, z + 5, F.y]); }
    S.shot(o.d || 8, (t, u) => (o.two ? { eye: [F.x - 78 - 16 * E(u), z + 24 + 6 * E(u), F.y - 50 - 12 * E(u)], at: [F.x + 16, z + 13, F.y + 10], fov: 40, look: { dof: 0.25, focus: 100 } } : { eye: [F.lx - 44 + 9 * E(u), z + 19, F.ly - 19 + 2 * u], at: [F.x + 24, z + 13, F.y + 10], fov: 38, look: { dof: 0.5, focus: 46 } }));
    S.line(o.at || 1.6, null, o.say()); S.amb = { wind: 0.08, crickets: 0.09, fire: 0.24 }; S.cue(o.two ? 6.4 : 5.6, 'owl', { vol: 0.18, rev: 1 });
  });
  hill('k_tepe', { d: 7.6, say: () => TALE_SAY.doktor() });
  hill('k_yaz', { d: 8.2, two: 1, say: () => TALE_AFTER.yaz() });

  /* ---- Hollow Rock'a giriş ---- */
  Film.add('k_giris', (S) => {
    black(S, 1.4, 0.8); const g = G.taleGhost(), st = W().buildings.find(b => b.type === 'ruin' && b.rk === 'store'), X = st.door ? st.door.x : (st.x + st.w / 2) * 16, Y = (st.y + st.h) * 16 + 46; S.at = [X, Y]; S.radius = 1200; S.hour = 18.6; S.look = dusk({ sun: [246, 8], sat: 0.78, fogD: 1700 });
    const from = [X - 250, Y + 8], R = ride([[X - 420, Y + 14], from, [X, Y + 2], [X + 300, Y - 4]]); S.clearLine([X - 420, Y + 10], [X + 200, Y], 26); S.clearLine([X - 40, Y + 70], [X + 110, Y + 80], 34);
    const me = S.actor('P', K.myLook(), from[0], from[1], 0, { age: 20, horse: mare(), fn: flow(R, 21, 215) }); me.act.arms = 'reins'; me.act.look = (t) => (t % 7 > 3.4 ? [me.x + 90, S.z(me.x, me.y) + 26, me.y - 90] : [me.x + 200, S.z(me.x, me.y) + 24, me.y + 10]);
    const z = S.z(X, Y);
    S.shot(6.6, (t, u) => ({ eye: [X + 96 - 10 * E(u), z + 15, Y + 64], at: [X - 40, z + 22, Y - 14], fov: 42, look: { dof: 0.3, focus: 130 } }));
    S.shot(4.6, (t, u) => { const h = me.head; return { eye: [h[0] + 27 - 2 * u, h[1] - 1.5, h[2] + 17], at: [h[0], h[1] - 1, h[2]], fov: 27, look: { dof: 1.15, focus: 31 } }; });
    S.line(8.0, null, TALE_SAY.don(), { min: 1.4 }); S.amb = { wind: 0.24 }; hoofs(S, 0.4, 11, 0.5, 0.22); S.cue(2.2, 'crow', { vol: 0.2, rev: 1 }); S.cue(4.4, 'hit_wood', { vol: 0.12, rate: 0.6, rev: 1 });
  });

  /* ---- son: taş, iki isim ---- */
  Film.add('k_son', (S) => {
    black(S, 1.6, 2.4); const [X, Y] = G.taleStone(); S.at = [X - 40, Y]; S.hour = 7.0; S.obj(X, Y, 0, 0); K.stoneMesh(S, X, Y, 1); S.add(new TaleProp(X, Y + 12, 'cakil', { n: 18 })); S.add(new TaleProp(X + 10, Y + 9, 'cup')); S.add(new TaleProp(X + 15, Y + 10, 'cup'));
    S.clear(X - 4, Y + 40, 40); S.clear(X + 40, Y + 60, 40); const ST = [X - 5, Y + 27], me = S.actor('P', K.myLook(), ST[0], ST[1], -Math.PI / 2, { age: 23, fn(a, t) { const k = sub(t, 13.5, 21); a.x = ST[0] + 70 * k; a.y = ST[1] + 60 * k; a.ang = -Math.PI / 2 + (Math.PI * 0.72) * sub(t, 12.6, 14); } }); me.act.look = (t) => (t < 12.4 ? S.pt(X, Y, 8) : null); me.act.pose = (p, t) => { const k = 1 - sub(t, 9.6, 11.4); p[3] = [p[3] ? p[3][0] : 0, p[3] ? p[3][1] : 0, (p[3] ? p[3][2] : 0) - 0.16 * k]; };
    S.look = dawn({ sun: [138, 15], fogD: 2300, sat: 0.92, mtn: [0.045, 1.9, 0], cloud: 0.5 });
    S.shot(6.6, (t, u) => ({ eye: S.pt(X + 4 - 2.4 * E(u), Y + 22 - 2.6 * E(u), 8.6), at: S.pt(X, Y - 1, 6.6), fov: 26, look: { dof: 1.1, focus: 21 } }));
    S.shot(5.4, (t, u) => { const h = me.head; return { eye: [h[0] + 11, h[1] - 1.2, h[2] - 20 + 1.4 * u], at: [h[0], h[1] - 0.8, h[2]], fov: 24, look: { dof: 1.4, focus: 22 } }; });
    S.shot(11, (t, u) => ({ eye: [X - 34 - 26 * E(u), S.z(X, Y) + 17 + 30 * E(u), Y - 34 - 44 * E(u)], at: [X + 22 + 10 * u, S.z(X, Y) + 13, Y + 34], fov: 40, look: { dof: 0.25, focus: 80 + 40 * u } }));
    S.line(7.2, null, TALE_ME.yaz(), { sex: 'm' }); S.amb = { wind: 0.12, meadow: 0.05 }; S.cue(1.2, 'bird', { vol: 0.35 }); S.cue(12.5, 'bird', { vol: 0.3 }); for (let k = 0; k < 9; k++) S.cue(13.8 + k * 0.7, 'step_dirt', { vol: 0.24 - k * 0.02 });
  });

  /* ---- kâğıtlar ve yazılar: 3B çizim yok, sayfanın kendisi (S.dom(t) her karede) ---- */
  const page = (id, d, html, cls, fn) => Film.add(id, (S) => {
    black(S, 0.01, 0.01); S.at = [22960, 21760]; S.radius = 60; S.hour = 12; S.look = NIGHT; const C = S.shot(d, () => ({ eye: S.pt(22960, 21760, 20), at: S.pt(22990, 21760, 20), fov: 30 }));
    S.dom = (t, el) => { if (el.dataset.id !== id) { el.dataset.id = id; el.className = 'sf-page ' + cls; el.innerHTML = html(); } const T = S.total, b = el.firstElementChild, k = Math.min(E(t / 0.9), E((T - t) / 0.9)); b.style.opacity = k.toFixed(3); b.style.transform = `scale(${(1 + 0.045 * t / T).toFixed(4)})`; };
    if (fn) fn(S, C);
  });
  const paper = (k) => () => { const [t, x] = TALE_PAPER[k](); return `<div class="sf-paper ${k}"><h4>${t}</h4><p>${x}</p></div>`; };
  page('k_mektup', 6.2, paper('mektup'), 'kagit', (S) => { S.cue(0.25, 'paper', { vol: 0.6 }); S.amb = { wind: 0.05 }; });
  page('k_tutanak', 5, paper('tutanak'), 'kagit', (S, C) => { const q = TALE_TALK.katip(); S.cue(0.2, 'paper', { vol: 0.6 }); let t = 1.0; for (const n of q) if (Array.isArray(n)) { const d = Audio_.voDur(n[1], 'tr'); S.line(t, null, n[1], { who2: 'K' }); t += (d || 4) + 0.9; } C.d = C.min = t + 0.9; });
  page('k_haber', 9, paper('haber'), 'kagit', (S) => S.cue(0.2, 'paper', { vol: 0.6 }));
  page('k_silah', 2.6, () => '<div></div>', 'bos', (S) => { S.cue(0.9, 'gun_pistol', { vol: 0.9, rev: 1 }); S.cue(1.35, 'body_fall', { vol: 0.5 }); S.amb = { wind: 0.05 }; });
  page('k_baslik', 6.4, () => '<div class="sf-title"><small>Frontier’s End</small>Geriye Kalan İsim</div>', 'yazi');
  page('k_bitis', 9, () => '<div class="sf-title"><small>Geriye Kalan İsim</small>Frontier’s End</div>', 'yazi');
})();
