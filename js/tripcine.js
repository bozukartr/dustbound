'use strict';
/* ==========================================================
   FRONTIER'S END — yolculuk filmi (js/trainride.js tripGo)
   Tren ve at arabası yolculuğu, oturup beklemek gibi 5-6 saniyelik üç çekimlik bir filmdir (js/film.js 'tren', 'araba'):
     1  yolda: kamera lokomotifin ya da atların yanında gider (oyunun son görüntüsü bu çekime erir)
     2  uzaktan: araç kırdan geçerken saat ilerler, ışık yolculuğun süresi kadar yürür
     3  varış: araç durağa girip durur, oyuncu iner, kamera oyunun yerine çekilir
   Film başlarken oyuncu zaten varış yerindedir: bitince oyun oradan sürer (aynı tren, aynı araba, aynı yer).
   ========================================================== */
if (typeof Film !== 'undefined') (() => {
  const E = Film.ease, cl = (v, a, b) => Math.max(a, Math.min(b, v)), sub = (t, a, b) => E(cl((t - a) / (b - a), 0, 1)), light = Film.lightAt;
  const T1 = 1.8, T2 = 1.6, T3 = 2.9, STOP = 1.0;
  /* Yolun açık bir yeri: at(s) → [x, y, yön]. Kasabadan ve sudan uzak, düz, iki yandan biri boş; side: kameranın yanı */
  function openPlace(at, len, d0, d1) {
    const W = G.world; let best = null;
    for (let k = 3; k < 18; k++) {
      const s = len * k / 20, a0 = at(s)[2];
      for (const side of [1, -1]) {
        let v = 0;
        for (const e of [-160, -60, 40, 140, 260]) {
          if (s + e < 0 || s + e > len) { v -= 6; continue; }
          const p = at(s + e), c = Math.cos(p[2]), n = Math.sin(p[2]); if (W.townAt(p[0], p[1], 90)) v -= 5; v -= Math.abs(angDiff(p[2], a0)) * 3;
          for (let d = d0; d <= d1; d += 22) { const x = p[0] - n * d * side, y = p[1] + c * d * side; if (!W.blocked(x, y, 8) && !W.isWaterPx(x, y) && Math.abs(W.groundZ(x, y) - W.groundZ(p[0], p[1])) < 14) v++; }
        }
        if (!best || v > best.v) best = { v, s, side };
      }
    }
    return best;
  }
  /* iki filmin ortak kurgusu. mid: { at, s0, side, v } yoldaki yer ve hız; K: çekimlerin ölçüleri; end: varıştaki aracın yeri [x, y, yön] */
  function trip(S, o, mid, K, end) {
    const P = G.player, h0 = o.h0, h1 = o.h1, hr = (k) => h0 + (h1 - h0) * k, H = (h) => ((h % 24) + 24) % 24, sAt = (t) => mid.s0 - mid.v * T1 * 0.75 + mid.v * t;
    const p0 = mid.at(mid.s0), pos = (s, d, h) => { const p = mid.at(s), x = p[0] - Math.sin(p[2]) * d * mid.side, y = p[1] + Math.cos(p[2]) * d * mid.side; return [x, S.z(x, y) + h, y]; };
    S.enter = 'game'; S.exit = 'game'; S.noCam = true; S.at = [p0[0], p0[1]]; S.places[0].radius = 390; S.wait = 0.4; S.hour = H(h0); S.endHour = H(h1); S.look = light(h0);
    S.place([P.x, P.y]); S.places[1].radius = 420; S.sAt = sAt;
    for (const d of [K.d1 * 0.5, K.d1]) { const a = pos(sAt(0) - 80, d, 0), b = pos(sAt(T1 + T2) + 120, d, 0); S.clearLine([a[0], a[2]], [b[0], b[2]], 26); }
    // ikinci çekimin görüşünü kapatan ağaçlar (yalnız film süresince)
    const cm = sAt(T1 + T2 * 0.5), e2 = pos(cm + 75, K.d2, 0); for (const d of [-90, -30, 30, 80]) { const q = mid.at(cm + d); S.clearLine([e2[0], e2[2]], [q[0], q[1]], 40); }
    // 1: aracın yanında, önden
    S.shot(T1, (t, u) => ({ eye: pos(sAt(S.t) + K.ahead - 16 * u, K.d1, K.h1), at: pos(sAt(S.t) + K.look1, 0, K.at1), fov: 42, look: Object.assign(light(hr(0.12 * u)), { dof: 0.45, focus: K.d1 * 1.2, shutter: 0.6 }) }));
    // 2: uzaktan; güneş yürür
    S.shot(T2, (t, u) => { const c = sAt(T1 + T2 * 0.5); return { eye: pos(c + 70 + 10 * u, K.d2, K.h2 + 5 * u), at: pos(c + (sAt(S.t) - c) * 0.55, 0, K.at1), fov: 36, look: Object.assign(light(hr(0.2 + 0.65 * u)), { dof: 0.2, focus: K.d2 }) }; }, { hour: H(hr(0.5)) });
    // 3: varış
    const W = G.world, e = end, c = Math.cos(e[2]), n = Math.sin(e[2]), sd = Math.sign((P.x - e[0]) * -n + (P.y - e[1]) * c) || 1, z = S.z(P.x, P.y);
    // varış kamerası: oyuncuyu gören, önü açık yer. K.cam: [yön (0 aracın önü, PI/2 oyuncunun yanı), uzaklık, yükseklik]
    const h = G.horse, near = [], O = (x, y) => W.obj[(y >> 4) * WW + (x >> 4)]; if (h && !h.dead) near.push([h.x, h.y, 34]); near.push(...K.body);
    const GC = S.gameCam(), first = (eye) => ({ eye, at: [P.x + (e[0] - P.x) * 0.3, z + 13, P.y + (e[1] - P.y) * 0.3], fov: 40, look: { dof: 0.3, focus: 74 } }); let cam = null, bv = 1e9; const [ka, kd, kh] = K.cam;
    for (let i = -10; i <= 10; i++) for (const d of [kd, kd * 0.8, kd * 1.25]) {
      const a = ka * (K.flip || 1) + i * 0.17, dx = Math.cos(a) * d, dy = Math.sin(a) * d, q = [P.x + c * dx - n * sd * dy, P.y + n * dx + c * sd * dy]; let v = Math.abs(i) * 0.5 + Math.abs(d - kd) * 0.05 + (dy < 3 ? 20 : 0);
      for (let u = 0; u <= 1; u += 0.125) { const x = P.x + (q[0] - P.x) * u, y = P.y + (q[1] - P.y) * u; if (u > 0.1 && (W.blocked(x, y, u > 0.8 ? 10 : 5) || W.indoorPx(x, y))) v += 6; if (u > 0.4 && O(x, y)) v += 3; }
      for (const [x, y, r] of near) { const g = Math.sqrt(segDist2(x, y, q[0], q[1], P.x + (q[0] - P.x) * 0.2, P.y + (q[1] - P.y) * 0.2)); if (g < r) v += (r - g) * 0.5; const l = Math.hypot(x - q[0], y - q[1]); if (l < r + 14) v += (r + 14 - l) * 0.4; }
      // oyunun kamerasına yükselirken karşı evin çatısına girmesin
      const w1 = first([q[0], S.z(q[0], q[1]) + kh, q[1]]); for (let k = 0.08; k < 0.7; k += 0.08) { const g = S.glide(w1, GC, k).eye; if (g[1] - z < 100 && (W.indoorPx(g[0], g[2]) || W.flags[(g[2] >> 4) * WW + (g[0] >> 4)] & 8)) v += 7; }
      if (v < bv) { bv = v; cam = [q[0], S.z(q[0], q[1]) + kh, q[1]]; }
    }
    S.clear(cam[0], cam[2], 14);
    const W1 = first(cam);
    for (let k = 0; k <= 0.62; k += 0.04) { const g = S.glide(W1, GC, k), y = g.eye[1] - S.z(P.x, P.y); if (y < 170) S.clear(g.eye[0], g.eye[2], 34); }   // yükselen kamera ağacın içinden geçmez
    S.shot(T3, (t, u) => S.glide(W1, S.gameCam(), cl((u - 0.5) / 0.5, 0, 1)), { place: 1, hour: S.endHour, look: light(h1), mow: [[cam[0], cam[2], 28]] });
    // inen oyuncu: araç durunca basamaktan perona
    const from = [e[0] + (P.x - e[0]) * 0.35, e[1] + (P.y - e[1]) * 0.35], look = P.lookNow ? P.lookNow() : P.look, A0 = Math.atan2(P.y - e[1], P.x - e[0]);
    const me = S.actor('P', look, P.x, P.y, P.ang, { age: G.age, fn(a, t) { const q = sub(t - T1 - T2, STOP - 0.1, STOP + 0.7); a.n.hide = t < T1 + T2 + STOP - 0.1; a.x = from[0] + (P.x - from[0]) * q; a.y = from[1] + (P.y - from[1]) * q; a.ang = A0; } });
    P.ang = A0; me.act.look = () => null;
    S.card(T1 + T2 + 0.05, 1.9, `<small>${escapeHtml(o.sub || '')}</small>${escapeHtml(o.name || '')}`, 'place');
    const night = S.endHour < 6 || S.endHour > 19.5; return { night, brake: (t) => { const u = cl((t - T1 - T2 + 0.25) / (STOP + 0.25), 0, 1); return (1 - u) * (1 - u); } };
  }

  /* peron boyunca bakan kamera istasyonun açık kapısından uzak yanda durur */
  function away(e) { const P = G.player, c = Math.cos(e[2]), n = Math.sin(e[2]); let D = null, d = 1e12; for (const b of G.world.buildings) if (b.type === 'station' && b.door) { const q = dist2(b.door.x, b.door.y, P.x, P.y); if (q < d) { d = q; D = b.door; } } return D && (D.x - P.x) * c + (D.y - P.y) * n > 0 ? Math.PI / 0.22 - 1 : 1; }

  Film.add('tren', (S, o) => {
    const tr = new Train(o.line, 0), T2_ = new Train(o.end.line, 0), at = (s) => tr.at(cl(s, 0, o.line.len)), m = openPlace(at, o.line.len, 34, 144), V = 112;
    for (const t of [tr, T2_]) { t.wait = 0; t.dir = 1; }
    T2_.dir = o.end.dir;
    const cars = []; for (let i = -2; i < 18; i++) { const p = T2_.at(o.end.s - o.end.dir * i * T2_.gap / 3); cars.push([p[0], p[1], TRAIN_HW + 10]); }   // kamera vagonların içine girmez
    const Q = trip(S, o, { at, s0: m.s, side: m.side, v: V }, { ahead: 66, look1: -8, d1: 44, h1: 13, at1: 15, d2: 132, h2: 34, cam: [0.22, 74, 26], body: cars, flip: away(o.end.car) }, o.end.car);
    // trenlerin yeri filmin saatinden; dumanı lokomotifin bacasından (oyunun treni yalnız oyuncunun yanında tüter)
    let sm = 0; const set = (t, s, v) => { t.s = s; t.spd = 0; t.wait = 9; t.whistleT = 0; t.update(0); t.spd = v; };
    S.start = () => { G.trains = [tr]; };
    S.tick = (t, dt) => {
      const end = t >= T1 + T2, q = end ? T2_ : tr, b = end ? Q.brake(t) : 0, v = end ? 170 * Math.sqrt(b) : V; if (G.trains[0] !== q) { G.trains = [q]; G.parts.list = []; }
      set(q, end ? o.end.s - o.end.dir * 118 * b : S.sAt(t), v);
      if ((sm -= dt) <= 0) { sm = v > 20 ? 0.06 : 0.28; const p = q.pos[0], c = Math.cos(p[2]), n = Math.sin(p[2]); G.parts.add('smoke', p[0] + c * 9 * TRAIN_K, p[1] + n * 9 * TRAIN_K - 6 * TRAIN_K, rnd(-6, 6) - c * v * 0.3, -12 - n * v * 0.3, 2.2 * TRAIN_K, 3, '60,58,56'); }
    };
    S.amb = { wind: 0.10, train: 0.22, crickets: Q.night ? 0.03 : 0 }; S.ambAt = (t) => ({ wind: 0.10, train: 0.22 * (1 - sub(t, T1 + T2, T1 + T2 + STOP)), crickets: Q.night ? 0.03 : 0 });
    S.cue(T1 + T2 + 0.15, 'train_bell', { vol: 0.22 }); S.cue(T1 + T2 + STOP, 'step_wood', { vol: 0.35 }); S.cue(T1 + T2 + STOP + 0.35, 'step_wood', { vol: 0.3, rate: 0.9 });
  });

  Film.add('araba', (S, o) => {
    const pts = [o.pts[0]], cum = [0]; for (const q of o.pts) { const l = pts[pts.length - 1], d = Math.hypot(q[0] - l[0], q[1] - l[1]); if (d > 1) { cum.push(cum[cum.length - 1] + d); pts.push(q); } }
    const len = cum[cum.length - 1], xy = (s) => { s = cl(s, 0, len); let i = 1; while (i < cum.length - 1 && cum[i] < s) i++; const a = pts[i - 1], b = pts[i] || a, f = (s - cum[i - 1]) / Math.max(1e-6, (cum[i] || s) - cum[i - 1]); return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; };
    const at = (s) => { const p = xy(s), a = xy(s - 24), b = xy(s + 24); return [p[0], p[1], Math.atan2(b[1] - a[1], b[0] - a[0])]; }, m = openPlace(at, len, 28, 116), V = 112;
    const w0 = G.stageW && o.stage ? G.stageW : G.coach || null, eg = o.end || (w0 ? [w0.x, w0.y, w0.ang, w0.bx, w0.by, w0.bang] : [...xy(len), at(len)[2]]);
    const Q = trip(S, o, { at, s0: m.s, side: m.side, v: V }, { ahead: 58, look1: -2, d1: 40, h1: 11, at1: 12, d2: 104, h2: 27, cam: [2.0, 70, 21], body: [34, 52].map(f => [eg[0] + Math.cos(eg[2]) * f, eg[1] + Math.sin(eg[2]) * f, 20]) }, eg);
    const mk = (p) => { const w = S.add(new Wagon(null, 0, 1, !!o.stage, { x: p[0], y: p[1], ang: p[2] })); return Object.assign(w, { cab: !o.stage, coach: true, cargo: false, max: 0, body: o.body || w.body, hc: o.hc || w.hc, driver: o.driver || w.driver }); };
    const roll = (w, p, v, dt) => { w.x = p[0]; w.y = p[1]; w.ang = p[2]; w.spd = v; w.mv = v / 60; w.phase = (w.phase || 0) + dt * v * 0.15; };
    // yoldaki araba ve durağa giren araba (ikincisi oyunun arabasının durduğu yerde, aynı duruşta biter)
    const w1 = mk(at(S.sAt(0))), a = eg[2], w2 = mk([eg[0] - Math.cos(a) * 84, eg[1] - Math.sin(a) * 84, a]);
    w1.update = function (dt) { const t = Math.max(0, S.t); this.hide = t >= T1 + T2; roll(this, at(S.sAt(t)), V, dt); this.trail(!this._f); this._f = true; if (Math.random() < dt * 14 && !this.hide) G.parts.add('dust', this.bx - Math.cos(this.bang) * 12, this.by - Math.sin(this.bang) * 12, rnd(-10, 10), rnd(-8, 8), 0.9, 3.4); };
    w2.update = function (dt) { const b = Q.brake(S.t); this.hide = S.t < T1 + T2; roll(this, [eg[0] - Math.cos(a) * 84 * b, eg[1] - Math.sin(a) * 84 * b, a], 146 * Math.sqrt(b), dt); this.trail(!this._f || b === 0 && eg[5] === undefined); this._f = true; if (eg[5] !== undefined) { const c = b * b; this.bang = eg[5] + angDiff(eg[5], this.bang) * c; this.bx = eg[3] + (this.bx - eg[3]) * c; this.by = eg[4] + (this.by - eg[4]) * c; } };
    if (o.horse && G.horse) S.horse(G.horse.look, G.horse.x, G.horse.y, G.horse.ang);
    S.amb = { wind: 0.10, crickets: Q.night ? 0.05 : 0 };
    for (let t = 0.1, g = 0.17; t < T1 + T2 + STOP - 0.1; t += g) { const b = t > T1 + T2 ? Q.brake(t) : 1; g = 0.17 / Math.max(0.35, Math.sqrt(b)); S.cue(t, 'hoof_dirt', { vol: t < T1 ? 0.34 : t < T1 + T2 ? 0.18 : 0.30 }); }
    S.cue(T1 + T2 + STOP, 'step_dirt', { vol: 0.35 }); S.cue(T1 + T2 + STOP + 0.35, 'step_dirt', { vol: 0.3 });
  });
})();
