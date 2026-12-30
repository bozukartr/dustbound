'use strict';
/* ==========================================================
   FRONTIER'S END — yol aklı: iri gövdeler (at, atlı, araba, otomobil) birbirinin içinden geçmez, sıkışınca da zorlamaz
   Gövde: her iri varlık gerçek modelinin boyunda bir ya da birkaç kapsüldür (kapsül: iki ucu yuvarlak çizgi). At burundan
   sağrıya, araba koşumdaki iki atı, oku ve kasasıyla ölçülür (Traffic.caps). Yaya ve küçük hayvan tek noktadır.
   Şerit: yolda giden araba ve atlı, yolunun ilerisine bakar (laneFind). Önünde duran ya da karşıdan gelen biri varsa daha
   ona varmadan boş olan en yakın şeride süzülür, geçince kendi şeridine döner. Boş şerit yoksa durur.
   Yol verme (jamThink): iki araba burun buruna kalırsa biri geri çekilir (geri çekilebilen, ikisi de çekilebiliyorsa
   kimliği küçük olan), öbürü bekler ve geçer. Yer yoksa geri dönüp başka yoldan gider. İçinden geçmek yalnızca uzun
   süre hiçbir şey işe yaramazsa olur (TRAF.LAST); görünmüyorsa araba yoluna gitmiş sayılır.
   ========================================================== */
const WALL_C = [0, 1, 2, 3, 4, 5, 6, 7].map(k => Math.cos(k * Math.PI / 4));
const TRAF = {
  H: [-6.5, 12.5, 4.8],        // at ve atlı: merkezden geriye, ileriye ve yarıçap
  TEAM: [-5, 10, 9.6],         // koşumdaki iki at (yan yana)
  NOSE: 19,                    // arabada atların burnu (merkezden); otomobilin burnu 6
  STEP: 4, WIDE: 64,           // şerit aranırken adım ve en çok açılma (px)
  EVERY: 0.22,                 // şerit bu sürede bir yeniden aranır
  BACK: 18,                    // geri çekilme hızı (px/sn)
  THINK: 1.6,                  // bu kadar duran düşünmeye başlar
  LAST: 26,                    // hiçbir şey işe yaramadıysa (sn)
};
const SEGS = { d: 0, x: 0, y: 0 };   // iki parçanın en yakın noktaları arası: uzaklık ve B'ye doğru vektör
function segSeg(ax, ay, bx, by, cx, cy, dx, dy) {
  const ux = bx - ax, uy = by - ay, vx = dx - cx, vy = dy - cy, wx = ax - cx, wy = ay - cy;
  const a = ux * ux + uy * uy, e = vx * vx + vy * vy, f = vx * wx + vy * wy;
  let s = 0, t = 0;
  if (a < 1e-6) t = e < 1e-6 ? 0 : clamp(f / e, 0, 1);
  else {
    const c = ux * wx + uy * wy;
    if (e < 1e-6) s = clamp(-c / a, 0, 1);
    else {
      const b = ux * vx + uy * vy, den = a * e - b * b;
      s = den > 1e-6 ? clamp((b * f - c * e) / den, 0, 1) : 0;
      t = (b * s + f) / e;
      if (t < 0) { t = 0; s = clamp(-c / a, 0, 1); } else if (t > 1) { t = 1; s = clamp((b - c) / a, 0, 1); }
    }
  }
  SEGS.x = cx + vx * t - ax - ux * s; SEGS.y = cy + vy * t - ay - uy * s;
  return SEGS.d = Math.hypot(SEGS.x, SEGS.y);
}
const PENR = { p: 0, x: 1, y: 0 };   // Traffic.pen sonucu: derinlik ve A'dan B'ye ayrılma yönü
const TPT = { x: 0, y: 0, a: 0 }, LANES = [], CAPS_A = new Float32Array(15), CAPS_B = new Float32Array(15);

const Traffic = {
  /* gövdenin kapsülleri: C'ye [x0, y0, x1, y1, r] × n yazar, n döner. (x, y, a) verilirse varlık orada duruyormuş gibi */
  caps(e, C) {
    if (e.kind === 'wagon') {
      if (e.motor) return this.cap(C, 0, e.bx, e.by, e.bang, -(CAR_DIM.len - CAR_DIM.w) / 2, (CAR_DIM.len - CAR_DIM.w) / 2, CAR_DIM.w / 2);
      this.cap(C, 0, e.x, e.y, e.ang, TRAF.TEAM[0], TRAF.TEAM[1], TRAF.TEAM[2]);
      const h = WAGON_HL - WAGON_HW;
      this.cap(C, 1, e.bx, e.by, e.bang, -h - (e.stage ? 2.6 : 0), h, WAGON_HW - 0.4);
      const i = 10; C[i] = e.x; C[i + 1] = e.y; C[i + 2] = e.bx + Math.cos(e.bang) * h; C[i + 3] = e.by + Math.sin(e.bang) * h; C[i + 4] = 4;   // çeki oku
      return 3;
    }
    if (e.kind === 'horse') return this.cap(C, 0, e.x, e.y, e.ang, TRAF.H[0], TRAF.H[1], TRAF.H[2]);
    if (e.mounted) return this.cap(C, 0, e.x, e.y, e.hAng === undefined ? e.ang : e.hAng, TRAF.H[0], TRAF.H[1], TRAF.H[2]);
    if (e.kind === 'animal' && e.def) { const r = e.r || 3, h = Math.max(0, (e.def.len || 0) * 0.55 - r); return this.cap(C, 0, e.x, e.y, e.ang, -h, h, r); }
    C[0] = C[2] = e.x; C[1] = C[3] = e.y; C[4] = e.r || 3.6;
    return 1;
  },
  cap(C, k, x, y, a, b, f, r) {
    const c = Math.cos(a), s = Math.sin(a), i = k * 5;
    C[i] = x + c * b; C[i + 1] = y + s * b; C[i + 2] = x + c * f; C[i + 3] = y + s * f; C[i + 4] = r;
    return k + 1;
  },
  /* iki gövde ne kadar iç içe (> 0) ve hangi yöne ayrılır (PENR) */
  pen(A, na, B, nb) {
    PENR.p = -1e9;
    for (let i = 0; i < na; i++) for (let j = 0; j < nb; j++) {
      const p = i * 5, q = j * 5, r = A[p + 4] + B[q + 4];
      const d = segSeg(A[p], A[p + 1], A[p + 2], A[p + 3], B[q], B[q + 1], B[q + 2], B[q + 3]);
      if (r - d <= PENR.p) continue;
      PENR.p = r - d;
      if (d > 0.05) { PENR.x = SEGS.x / d; PENR.y = SEGS.y / d; }
      else {   // çizgiler kesişiyor: ortalarından ayrılırlar
        const x = (B[q] + B[q + 2] - A[p] - A[p + 2]) / 2, y = (B[q + 1] + B[q + 3] - A[p + 1] - A[p + 3]) / 2, l = Math.hypot(x, y);
        if (l > 0.05) { PENR.x = x / l; PENR.y = y / l; } else { PENR.x = -Math.sin(i + 1); PENR.y = Math.cos(i + 1); }
      }
    }
    return PENR.p;
  },
  overlap(a, b) { return this.pen(CAPS_A, this.caps(a, CAPS_A), CAPS_B, this.caps(b, CAPS_B)); },
  /* yolun s px ilerisi: arabada rota ya da yol, atlıda cpts. TPT'ye yazar */
  pathAt(e, s) {
    let pts, i, d = 1;
    if (e.kind === 'wagon') { if (e.route) { pts = e.route; i = e.ri; } else { pts = e.path; i = e.pi + e.dir; d = e.dir; } }
    else { pts = e.cpts; i = e.cpi; }
    let q = pts && pts[i];
    if (!q) return false;
    let x = e.x, y = e.y, a = e.ang;
    // yol çizgisindeki yeri; gövdesi noktayı geçtiyse sonraki parçadan bakar (en çok üç parça)
    for (let k = 0; k < 3; k++) {
      const p = pts[i - d];
      if (!p) break;
      const vx = q[0] - p[0], vy = q[1] - p[1], L = vx * vx + vy * vy, t = L > 1 ? ((e.x - p[0]) * vx + (e.y - p[1]) * vy) / L : 1;
      if (t > 1 && k < 2 && pts[i + d]) { i += d; q = pts[i]; continue; }
      const u = clamp(t, 0, 1); x = p[0] + vx * u; y = p[1] + vy * u; if (L > 1) a = Math.atan2(vy, vx);
      break;
    }
    for (;;) {
      const dx = q[0] - x, dy = q[1] - y, L = Math.hypot(dx, dy);
      if (L > 0.5) a = Math.atan2(dy, dx);
      if (L >= s || !pts[i + d]) { TPT.x = x + Math.cos(a) * s; TPT.y = y + Math.sin(a) * s; TPT.a = a; return true; }
      s -= L; x = q[0]; y = q[1]; i += d; q = pts[i];
    }
  },
  /* p noktasından q'ya giden yolda q'nun hizasını geçti mi (gövdenin baktığı yöne göre değil, yolun yönüne göre) */
  passed(e, p, q) { return (q[0] - e.x) * (q[0] - p[0]) + (q[1] - e.y) * (q[1] - p[1]) < 0; },
  /* şu an yol çizgisinden ne kadar yanda (sağ +) */
  latOf(e) { return this.pathAt(e, 0) ? -(e.x - TPT.x) * Math.sin(TPT.a) + (e.y - TPT.y) * Math.cos(TPT.a) : 0; },
  speed(o) { return o.kind === 'npc' ? (o.wT !== undefined && G.t - o.wT < 0.25 ? o.wspd || 0 : 0) : o.spd || 0; },
  /* yolunun ilerisinde yanından geçilecek engel mi: 1 duran, 2 karşıdan gelen, 0 sayılmaz */
  inWay(e, o, a) {
    if (o === e || o.remove || o.hide || o.dead || o.fall || o === e.driverEnt || (o.evAI && o.evAI.w === e) || (e.evAI && e.evAI.w === o)) return 0;
    const k = o.kind;
    if (o === G.player) return o === e.skirt && e.skirtT > 0 ? 1 : 0;
    if (k === 'npc' && !o.mounted) {
      if (o === e.skirt && e.skirtT > 0) return 1;
      return o.bound || o.state === 'sit' || o.state === 'static' || o.state === 'sleep' ? 1 : 0;
    }
    if (k !== 'wagon' && k !== 'horse' && k !== 'npc') return 0;
    if (k === 'horse' && o.rider && o.rider !== G.player) return 0;
    const v = this.speed(o);
    if (v < 4) return o === e.skirt || k !== 'wagon' || !this.yields(o) || o.hold > 3 ? 1 : Math.cos(angDiff(o.ang, a)) < 0.2 ? 1 : 0;
    const oa = k === 'npc' && o.hAng !== undefined ? o.hAng : o.ang;
    return Math.cos(angDiff(oa, a)) < -0.35 ? 2 : 0;
  },
  /* kendi aklıyla yol verebilen araba (park etmiş, sürücüsüz, oyuncunun ya da nakliyecinin arabası veremez) */
  yields(w) { return w.kind === 'wagon' && !!w.driver && !w.rider && !w.driverEnt && !(w.parkT > 0) && !w.hauler && !w.coach && !w.fabT; },
  /* Boş şerit: yol çizgisine göre yan uzaklık (sağ +); hiç yoksa null. base: kendi şeridi, hw: yarı eni, reach: ne kadar
     ileriye bakar */
  laneFind(e, base, hw, reach) {
    const W = G.world, P = G.player, N = 5, S = this._S || (this._S = Array.from({ length: 5 }, () => ({ s: 0, x: 0, y: 0, a: 0 })));
    for (let k = 0; k < N; k++) {
      const s = k * reach / (N - 1);
      if (!this.pathAt(e, s)) return base;
      S[k].s = s; S[k].x = TPT.x; S[k].y = TPT.y; S[k].a = TPT.a;
    }
    const L = LANES, back = e.kind === 'wagon' ? (e.motor ? -36 : -52) : -10, R = reach * 1.6 + 60, C = CAPS_B;
    const cur = e.lnNow === undefined ? base : e.lnNow;
    let n = 0;
    const E = G.ents;
    for (let i = -1; i < E.length; i++) {
      const o = i < 0 ? P : E[i];
      if (i < 0 ? (P.riding || !(e.skirt === P && e.skirtT > 0)) : Math.abs(o.x - e.x) > R || Math.abs(o.y - e.y) > R) continue;
      const w = i < 0 ? 1 : this.inWay(e, o, S[0].a);
      if (!w) continue;
      const nc = this.caps(o, C);
      let s0 = 1e9, s1 = -1e9, l0 = 1e9, l1 = -1e9;
      for (let c = 0; c < nc; c++) for (let q = 0; q < 2; q++) {
        const x = C[c * 5 + q * 2], y = C[c * 5 + 1 + q * 2], r = C[c * 5 + 4];
        let bf = 1e9, bs = 0, bl = 0;
        for (let k = 0; k < N; k++) {
          const dx = x - S[k].x, dy = y - S[k].y, ca = Math.cos(S[k].a), sa = Math.sin(S[k].a), f = dx * ca + dy * sa;
          if (Math.abs(f) < Math.abs(bf)) { bf = f; bs = S[k].s + f; bl = -dx * sa + dy * ca; }
        }
        s0 = Math.min(s0, bs - r); s1 = Math.max(s1, bs + r); l0 = Math.min(l0, bl - r); l1 = Math.max(l1, bl + r);
      }
      if (s1 < back || s0 > (w === 2 ? reach * 1.6 : reach)) continue;
      const I = L[n] || (L[n] = [0, 0]); n++;
      const pad = i < 0 || (o.kind === 'npc' && !o.mounted) ? 5 : 1.6;   // yayanın yanından biraz daha açıktan
      I[0] = l0 - hw - pad; I[1] = l1 + hw + pad;
      if (w === 2 && (l0 + l1) / 2 < cur + 12) I[0] = -1e9;   // karşıdan gelen hep solda kalır: herkes sağdan geçer, ikisi aynı yana kırmaz
    }
    if (!n && Math.abs(cur - base) < 2) return base;
    let best = null, bc = 1e9;
    for (let k = 0; k <= TRAF.WIDE / TRAF.STEP * 2; k++) {
      const off = base + (k & 1 ? 1 : -1) * ((k + 1) >> 1) * TRAF.STEP, cost = Math.abs(off - base) + 0.45 * Math.abs(off - cur) + (off > base ? 0.5 : 0);
      if (cost >= bc) continue;
      let ok = true;
      for (let i = 0; i < n && ok; i++) if (off > L[i][0] && off < L[i][1]) ok = false;
      for (let j = 1; j < N && ok && k; j++) {
        const x = S[j].x - Math.sin(S[j].a) * off, y = S[j].y + Math.cos(S[j].a) * off;
        if (W.blocked(x, y, hw - 1) || W.indoorPx(x, y) || W.waterDepth(x, y) > 3) ok = false;
      }
      if (ok) { best = off; bc = cost; }
    }
    return best;
  },
  /* her karede: şeridi arada bir yeniden arar, ona yumuşakça süzülür (e.lnNow). Çizgisinden ayrıysa true döner.
     rate: yana kayma hızı */
  laneTick(e, base, hw, reach, dt, rate) {
    e.skirtT = Math.max(0, (e.skirtT || 0) - dt);
    if (!((e.lnT = (e.lnT === undefined ? (e.id % 7) * 0.03 : e.lnT) - dt) > 0)) {
      e.lnT = TRAF.EVERY;
      const l = this.laneFind(e, base, hw, reach);
      e.lnNone = l === null; if (l !== null) e.lnTo = l;
    }
    if (e.lnTo === undefined) e.lnTo = base;
    if (e.lnNow === undefined) e.lnNow = base;
    e.lnNow += clamp(e.lnTo - e.lnNow, -rate * dt, rate * dt);
    if (Math.abs(e.lnNow - base) > 1.2 || Math.abs(e.lnTo - base) > 1.2) e.lnOff = true;
    if (!e.lnOff) return false;
    const l = this.latOf(e), far = Math.abs(l - base);
    // hedef şerit gövdenin gerçek yerinden kopmaz: yoksa önü kapanana kadar kırar, sonra keskin döner
    if (Math.abs(l) < 90) { const m = e._ah && e._ah.o && e._ah.d < 24 ? 26 : 15; e.lnNow = clamp(e.lnNow, l - m, l + m); }
    // gövdesi de çizgisine dönene kadar ileriye bakarak süzülür: yanında kalan yol noktasına dönmeye kalkıp tur atmaz
    if (Math.abs(e.lnNow - base) <= 1.2 && Math.abs(e.lnTo - base) <= 1.2 && far < 3) e.lnOff = false;
    e.lnLat = Math.abs(l);
    return e.lnOff;
  },
  /* Arabanın bu yeni duruşunda birine değme derinliği: arabalar, atlar, atlılar. Kiminle olduğu w._ovO'da */
  touch(w) {
    const E = G.ents, C = CAPS_A, n = this.caps(w, C);
    let m = 0; w._ovO = null;
    for (let i = 0; i < E.length; i++) {
      const o = E[i], k = o.kind;
      if (o === w || o.remove || o.hide || o.dead || Math.abs(o.x - w.x) > 130 || Math.abs(o.y - w.y) > 130) continue;
      if (k === 'horse' ? o.rider && o.rider !== G.player : k === 'npc' ? !o.mounted || (o.evAI && o.evAI.w === w) : k !== 'wagon') continue;
      const p = this.pen(C, n, CAPS_B, this.caps(o, CAPS_B)) - (k === 'wagon' ? 0 : 2.5);   // at ve atlı itilir (js/bodies.js): biraz pay
      if (p > m) { m = p; w._ovO = o; }
    }
    return m;
  },
  save(w) { const q = w._pose || (w._pose = {}); q.x = w.x; q.y = w.y; q.bx = w.bx; q.by = w.by; q.ang = w.ang; q.bang = w.bang; q.tr = w.wheelTravel; return q; },
  restore(w) { const q = w._pose; w.x = q.x; w.y = q.y; w.bx = q.bx; w.by = q.by; w.ang = q.ang; w.bang = q.bang; w.wheelTravel = q.tr; },
  /* Oyuncunun sürdüğü araba ya da otomobil: adım bir gövdenin içine giriyorsa atılmaz. before: adımdan önceki değme */
  hold(w, before, dt) {
    w.trail();
    const now = this.touch(w);
    if (now <= 0.6 || now <= before + 0.002) return false;
    const v = w.spd;
    this.restore(w);
    if (w.motor) return true;   // çarpmanın gerisi: js/driving.js carCrash
    if (v > 45 && !(w._bumpT > G.t)) { w._bumpT = G.t + 0.6; G.fx.shake = Math.max(G.fx.shake, Math.min(4, v / 40)); Audio_.thud(0.3); if (w._ovO && w._ovO.kind === 'horse') Juice.rear(w._ovO, true); }
    w.spd *= Math.max(0, 1 - dt * 14);
    return true;
  },
  /* gövdenin ve atların kaç noktası bir binanın ya da verandanın içinde (js/townlife.js TownPath.porch) */
  wall(w) {
    const C = w.circles(); let n = 0;
    for (let k = 0; k < 3; k++) { const r = C[k][2] * 0.7; for (let a = 0; a < 8; a++) if (TownPath.porch(C[k][0] + WALL_C[a] * r, C[k][1] + WALL_C[(a + 6) & 7] * r)) n++; }
    return n;
  },
  /* değen noktaların tersi: binadan uzağa birim yön (değen yoksa null) */
  wallDir(w, m) {
    const C = w.circles(); let hx = 0, hy = 0;
    for (let k = 0; k < 3; k++) { const r = C[k][2] * 0.7 + m; for (let a = 0; a < 8; a++) { const cx = WALL_C[a], cy = WALL_C[(a + 6) & 7]; if (TownPath.porch(C[k][0] + cx * r, C[k][1] + cy * r)) { hx -= cx; hy -= cy; } } }
    const l = Math.hypot(hx, hy); return l > 0.1 ? [hx / l, hy / l] : null;
  },
  /* köşeyi dar alan araba duvara sürtmeden dışa açılır: bütün gövde binadan uzağa kayar (en çok saniyede 26 px) */
  wallSlide(w, wl0, dt) {
    const d = this.wallDir(w, 0); if (!d) return false;
    const W = G.world, x = w.x, y = w.y, bx = w.bx, by = w.by, v = 26 * dt;
    for (const k of [0.5, 1]) {
      w.x = x + d[0] * v * k; w.y = y + d[1] * v * k; w.bx = bx + d[0] * v * k; w.by = by + d[1] * v * k;
      if (this.wall(w) <= wl0 && !W.blocked(w.x, w.y, 6)) return true;
    }
    w.x = x; w.y = y; w.bx = bx; w.by = by; return false;
  },
  /* önü duvar: biraz geri çekilir, yolunu yeniden çizer. Birkaç kez olmazsa (sıkışmış) geçmesine göz yumulur */
  wallStop(w, dt) {
    w.spd = 0; w.wallT = (w.wallT || 0) + dt; if (w.wallT < 0.3) return;
    if (w.wallX === undefined || Math.hypot(w.x - w.wallX, w.y - w.wallY) > 80) { w.wallX = w.x; w.wallY = w.y; w.wallK = 0; }
    w.wallAway = this.wallDir(w, 4);
    w.wallT = 0; w.wallK++; w.wayT = 0; if (w.wallK > 5) {
      w.wallK = 0;
      // görünmüyorsa yolunun açık bir noktasından sürdürür
      if (w.route && !G.onScreenResident(w, 90)) for (let i = w.ri; i < w.route.length - 1; i++) {
        const p = w.route[i], q = w.route[i + 1], a = Math.atan2(q[1] - p[1], q[0] - p[0]); this.save(w);
        w.x = p[0]; w.y = p[1]; w.ang = w.bang = a; w.bx = w.x - Math.cos(a) * (WAGON_HITCH + WAGON_OFF); w.by = w.y - Math.sin(a) * (WAGON_HITCH + WAGON_OFF); w.ri = i + 1;
        if (!this.wall(w) && this.touch(w) <= 0) return; this.restore(w); w.ri = i;
      }
      w.wallPass = G.t + 5; return;
    }
    if (w.wallK % 2 || !w.route) { w.backD = 18 + w.wallK * 5; w.reway = true; } else w.wayCheck(true);
  },
  /* geri çekilme adımı: kasası arkaya, atlar arkasından; arkası kapalıysa biter */
  backStep(w, dt) {
    const v = TRAF.BACK * dt, W = G.world, P = G.player;
    this.save(w);
    const ov = this.touch(w), wl = this.wall(w);
    if (w.motor) {
      w.ang = turnTo(w.ang, w.bang, dt * 2); w.bx -= Math.cos(w.bang) * v; w.by -= Math.sin(w.bang) * v;
      w.x = w.bx + Math.cos(w.bang) * CAR_DIM.l; w.y = w.by + Math.sin(w.bang) * CAR_DIM.l;
    } else {
      w.ang = turnTo(w.ang, w.bang, dt * 1.6); w.bx -= Math.cos(w.bang) * v; w.by -= Math.sin(w.bang) * v;
      w.x = w.bx + Math.cos(w.bang) * WAGON_OFF + Math.cos(w.ang) * WAGON_HITCH; w.y = w.by + Math.sin(w.bang) * WAGON_OFF + Math.sin(w.ang) * WAGON_HITCH;
    }
    w.wheelTravel = (w.wheelTravel || 0) - v;
    const h = (w.motor ? CAR_DIM.len / 2 : WAGON_HL) + 3, rx = w.bx - Math.cos(w.bang) * h, ry = w.by - Math.sin(w.bang) * h;
    let bad = W.blocked(rx, ry, 8) || W.waterDepth(rx, ry) > 3 || (!P.riding && dist2(P.x, P.y, rx, ry) < 15 * 15);
    if (!bad && !(w.wallPass > G.t)) bad = this.wall(w) > wl;
    if (!bad) { const n = this.touch(w); bad = n > 0.6 && n > ov + 0.002; }
    if (bad) { this.restore(w); w.backD = 0; w.backNo = G.t + 5; return false; }
    w.backD -= v; w.spd = 0; w.mv = 0.3; w.phase -= dt * 3;
    return true;
  },
  /* Yolu kapalı kalan araba ne yapar: bekler, geri çekilir, yanından dolanır, geri döner. ob: önündeki, gap: arası */
  /* Duran iri gövdeler (bağlı ve başıboş at, park etmiş araba, duran atlı) kaçınılacak daireler olarak: araba yolunu bunların
     çevresinden çizer (TownPath.cartRoute) */
  statics(w, R = 320) {
    const out = [], C = CAPS_B, E = G.ents, q = w.skirt, P = G.player;
    if (q && w.skirtT > 0 && !q.remove && q.kind !== 'wagon' && q.kind !== 'horse') out.push({ x: q.x, y: q.y, r: 5 }); if (!P.riding && !P.dead && Math.abs(P.x - w.x) < R && Math.abs(P.y - w.y) < R && (P.mv || 0) < 0.05) out.push({ x: P.x, y: P.y, r: 5 });
    for (let i = 0; i < E.length; i++) {
      const o = E[i], k = o.kind;
      if (o === w || o.remove || o.hide || o.dead || !(k === 'horse' || k === 'wagon' || (k === 'npc' && o.mounted)) || Math.abs(o.x - w.x) > R || Math.abs(o.y - w.y) > R) continue;
      if (this.speed(o) > 4 || (k === 'wagon' && this.yields(o) && (o.spd || 0) > 1)) continue;
      const n = this.caps(o, C);
      for (let c = 0; c < n; c++) for (const f of [0, 0.5, 1]) out.push({ x: C[c * 5] + (C[c * 5 + 2] - C[c * 5]) * f, y: C[c * 5 + 1] + (C[c * 5 + 3] - C[c * 5 + 1]) * f, r: C[c * 5 + 4] });
    }
    return out;
  },
  /* araba (x, y) noktasında, a yönünde dursa gövdesi ve atları kimseye ve hiçbir duvara değmez mi */
  fitsAt(w, x, y, a) {
    this.save(w); w.x = x; w.y = y; w.ang = a; w.trail(true);
    const ok = this.touch(w) <= 0 && !this.wall(w); this.restore(w); return ok;
  },
  /* a'dan b'ye giderken duran bir gövdeye sürtünür mü */
  segFree(L, a, b, pad) {
    for (const c of L) if (segSeg(a[0], a[1], b[0], b[1], c.x, c.y, c.x, c.y) < c.r + pad) return false;
    return true;
  },
  jamThink(w, ob, gap, dt) {
    // aynı yerde geçen süre ve yapılan manevra: başka yola dönmeye karar verse de sıfırlanmaz, ancak oradan uzaklaşınca
    if (w.mvX === undefined || Math.hypot(w.x - w.mvX, w.y - w.mvY) > 130) { w.mvX = w.x; w.mvY = w.y; w.mvN = 0; w.mvT = 0; }
    w.mvT += dt;
    // deneme sayısı ancak takıldığı yerden iyice uzaklaşınca sıfırlanır (ileri geri gidip aynı yerde dönüp durmasın)
    if (w.jamN && Math.hypot(w.x - w.jamX, w.y - w.jamY) > 70) w.jamN = w.jamAll = 0;
    if (w.jamN || w.jamAll) w.jamAll += dt;
    if (w.spd > 7 || !ob) { w.hold = Math.max(0, (w.hold || 0) - dt * 2); return; }
    if (!w.jamN && !w.hold) { w.jamX = w.x; w.jamY = w.y; w.jamAll = 0; }
    w.hold = (w.hold || 0) + dt; w.jamAll = Math.max(w.jamAll || 0, w.hold);
    if (w.hold < TRAF.THINK) return;
    const P = G.player, back = (px) => { w.backD = px; w.hold = 0; w.jamN = (w.jamN || 0) + 1; w.mvN++; w.lnT = 0; if (w.route && !w.city) { w.reway = true; w.wayT = 0; } };   // kasabada: geri çekilince yolunu duranların çevresinden yeniden çizer
    const big = ob.kind === 'wagon' || ob.kind === 'horse' || ob.mounted, noBack = w.backNo > G.t;
    if (!big) {
      // yaya ya da hayvan: seslenir, bekler; çekilmiyorsa etrafından dolaşır, dolaşacak yer yoksa geri döner
      if (w.hold > 3.2 && !(w.skirtT > 0) && w.mvN < 3) { w.skirt = ob; w.skirtT = 7; w.lnT = 0; w.hold = 1.7; if (gap < 12 && !noBack) { back(24); w.hold = 1.7; } else w.jamN = (w.jamN || 0) + 1; }
      if ((w.jamN > 4 || w.mvN >= 3) && w.hold > 3 && w.leg !== 'out') { this.turnAway(w); w.mvN = 2; }
      return;
    }
    w.skirt = ob; w.skirtT = 5;
    const other = ob.kind === 'wagon' && this.yields(ob), face = other && ob._ah && ob._ah.o === w && Math.cos(angDiff(ob.ang, w.ang)) < 0.2;
    if (other && !face && ob._ah && ob._ah.o && w.jamAll < 9) return;   // sıra: öndeki de bekliyor
    if (face) {
      // burun buruna: geri çekilebilen çekilir; ikisi de çekilebiliyorsa kimliği küçük olan. Öbürü bekler
      const mine = noBack ? false : ob.backNo > G.t || w.id < ob.id;
      if (!mine && w.hold < 7 && !(noBack && ob.backNo > G.t)) return;
    }
    const tired = w.mvN >= 4 || w.mvT > 34;   // burada yeterince uğraştı: ileri geri gitmeyi bırakır
    if (!noBack && !tired && (w.jamN || 0) < 3) { back(face ? 34 + 14 * (w.jamN || 0) : (w.lnNone ? 26 : 16) + 14 * (w.jamN || 0)); return; }
    if (w.jamAll > TRAF.LAST || (tired && w.hold > 2.5)) {
      if (!G.onScreen(w.x, w.y, 60)) { w.remove = true; return; }
      w.ghostT = 2.8; w.jamAll = w.hold = w.jamN = 0; w.mvX = undefined; w.ignoreO = ob; w.ignoreT = 2.8;
      return;
    }
    if ((w.jamN || 0) >= 3 && w.hold > 2.5) { this.turnAway(w); w.hold = 0; w.jamN = 1; }
  },
  /* (x, y)'de ang yönüne bakan at ya da araba (veh: 'car', 'wagon') başka bir atın, atlının ya da arabanın içine mi girer.
     Binicisi inmekte olan at kendi binicisini saymaz */
  clash(x, y, ang, self, veh) {
    const q = this._q || (this._q = {}), A = CAPS_A;
    q.x = x; q.y = y; q.ang = q.bang = ang; q.kind = veh ? 'wagon' : 'horse'; q.motor = veh === 'car';
    const off = veh === 'car' ? CAR_DIM.l : WAGON_HITCH + WAGON_OFF; q.bx = x - Math.cos(ang) * off; q.by = y - Math.sin(ang) * off;
    const n = this.caps(q, A);
    for (const o of G.ents) {
      if (o === self || o.remove || o.hide || o.dead || Math.abs(o.x - x) > 110 || Math.abs(o.y - y) > 110) continue;
      if (o.kind === 'horse' ? o.rider && o.rider !== G.player : o.kind === 'npc' ? !o.mounted || dist2(o.x, o.y, x, y) < 4 : o.kind !== 'wagon' || o.bx === undefined) continue;
      if (this.pen(A, n, CAPS_B, this.caps(o, CAPS_B)) > 0) return o;
    }
    return null;
  },
  /* çevredeki duran iri gövdeler, rota bulucunun kaçınacağı çemberler olarak ([{x, y, r}]); yoksa null */
  blocks(x, y, R, self) {
    const L = [];
    for (const o of G.ents) {
      if (o === self || o.remove || o.hide || o.dead || Math.abs(o.x - x) > R || Math.abs(o.y - y) > R || this.speed(o) > 4) continue;
      if (o.kind === 'horse' ? o.rider : o.kind === 'npc' ? !o.mounted : o.kind !== 'wagon') continue;
      if (o.kind === 'wagon') { for (const c of o.circles()) L.push({ x: c[0], y: c[1], r: c[2] + 1 }); continue; }
      const a = o.mounted && o.hAng !== undefined ? o.hAng : o.ang, c = Math.cos(a), s = Math.sin(a);
      L.push({ x: o.x - c * 3, y: o.y - s * 3, r: 6 }, { x: o.x + c * 9, y: o.y + s * 9, r: 6 });
    }
    return L.length ? L : null;
  },
  /* Yolu iri bir gövdeyle (at, atlı, araba) kapanan at için ara nokta: çevresindeki noktalardan, kendisine ve oradan
     hedefe doğru yolu açık olan en yakını; yoksa null (js/entities.js Horse.comeAim) */
  around(e, tx, ty) {
    const W = G.world, C = CAPS_B, L = [];
    for (const o of G.ents) {
      if (o === e || o.remove || o.hide || o.dead || Math.abs(o.x - e.x) > 110 || Math.abs(o.y - e.y) > 110) continue;
      if (o.kind === 'horse' ? o.rider && o.rider !== G.player : o.kind === 'npc' ? !o.mounted : o.kind !== 'wagon') continue;
      const n = this.caps(o, C); for (let k = 0; k < n * 5; k++) L.push(C[k]);
    }
    if (!L.length) return null;
    const r = TRAF.H[2] + 1.5, cut = (ax, ay, bx, by) => { let m = 0; for (let i = 0; i < L.length; i += 5) m = Math.max(m, L[i + 4] + r - segSeg(ax, ay, bx, by, L[i], L[i + 1], L[i + 2], L[i + 3])); return m; };
    const d0 = Math.hypot(tx - e.x, ty - e.y) || 1, a0 = Math.atan2(ty - e.y, tx - e.x), here = cut(e.x, e.y, e.x, e.y), f = Math.min(d0, 70);
    let best = null, bc = 1e9;
    for (const R of [30, 46, 64]) for (let k = 0; k < 16; k++) {
      const a = a0 + (k & 1 ? 1 : -1) * ((k + 1) >> 1) * Math.PI / 8, x = e.x + Math.cos(a) * R, y = e.y + Math.sin(a) * R, l = Math.hypot(tx - x, ty - y) || 1;
      if (W.blocked(x, y, e.r + 1) || W.indoorPx(x, y) || cut(x, y, x, y) > 0 || !TownPath.walkable([e.x, e.y], [x, y], e.r)) continue;
      const g = Math.min(l, f), c = R + l + cut(e.x, e.y, x, y) * (here > 0 ? 3 : 12) + cut(x, y, x + (tx - x) / l * g, y + (ty - y) / l * g) * 5;
      if (c < bc) { bc = c; best = [x, y]; }
    }
    return best;
  },
  /* oyuncunun yakınında mı (konuşma balonu) */
  near(e) { const P = G.player; return dist2(e.x, e.y, P.x, P.y) < 300 * 300; },
  /* geri dönüp başka yoldan gitme: yolda yön değiştirir, park yerine giderken vazgeçip çıkar, şehirde yeni rota çizer */
  turnAway(w) {
    w.hold = w.jamN = w.jamAll = 0; w.lnT = 0;
    if (w.city) {
      const c = w.cnode; w.cnode = w.cprev; w.cprev = c; w.route = null; G.cityNext(w);
    } else if (w.route && w.leg === 'in' && w.exitPt) {
      w.route = TownPath.find(w.stopT, w.x, w.y, w.exitPt[0], w.exitPt[1], 6) || [w.exitPt.slice()]; w.ri = 0; w.leg = 'out'; w.slot = null;
    } else if (!w.route) w.dir = -w.dir; else { w.reway = true; w.wayT = 0; }
    if (this.near(w)) Bubbles.add(w, sayPick([Tr('Buradan geçilmez, dönelim.'), Tr('Öbür yoldan gideyim bari.')]), 2.2);
  },
  /* uzun gövdenin (at, atlı) burnu bu adımda bir arabanın içine daha çok giriyor mu (js/entities.js moveOk) */
  noseHit(e, x, y, c, s) {
    const L = G.wagonsNow;
    if (!L || !L.length || e.ghostB > G.t) return false;
    const f = TRAF.H[1], r = TRAF.H[2];
    for (const o of L) {
      if (o === e || Math.abs(o.x - x) > 100 || Math.abs(o.y - y) > 100 || o.rider === e || o.driverEnt === e || (o.evAI && o.evAI.w === e) || (e.evAI && e.evAI.w === o)) continue;
      const n = this.caps(o, CAPS_B);
      const at = (px, py) => { CAPS_A[0] = CAPS_A[2] = px + c * f; CAPS_A[1] = CAPS_A[3] = py + s * f; CAPS_A[4] = r; return this.pen(CAPS_A, 1, CAPS_B, n); };
      const p = at(x, y);
      if (p > 0.5 && p > at(e.x, e.y) + 0.01) return true;
    }
    return false;
  },
};
