'use strict';
/* ==========================================================
   FRONTIER'S END — kement ipi: ip fiziği (Verlet) ve çizimi
   İp, oyuncunun elinden uçan ilmeğe ya da kementteki kişiye uzanan ROPE.N noktalı bir zincirdir. Noktalar yerçekimiyle
   sarkar, yere değince sürtünür; ip uzayamaz ama gevşeyebilir (tek yönlü uzunluk kısıtı): gevşekken yerde kıvrılır,
   çekilince düzleşip gerilir. Uçarken ilmek yay çizer ve döner; değince kişinin gövdesinde sıkılır; ıskalayınca yere
   düşer, ip ele geri sarılır. Yükseklik (z) yerden piksel: 3B'de gerçek yüksekliğiyle, 2B'de (y − z·ZK) çizilir.
   Nişanda başın üstünde dönen ilmek 3B'de de başın üstündedir (2B'de Juice.throwOver).
   ========================================================== */
const ROPE = {
  N: 14, G: 520, DAMP: 0.97, IT: 10, FRIC: 0.5,
  HAND: 16, HAND_HI: 30, RIDE: 8,   // ipi tutan el, nişanda baş üstündeki el, atlıyken ek yükseklik
  HOLD: 50,                          // yakalayınca ipin boyu (sürükleme kısıtı 44: yakındayken sarkar, çekince gerilir)
  ARC: 9, BACK: 0.5,                 // uçuşta ilmeğin yay yüksekliği; ıskalayınca ipin geri sarılma süresi (sn)
  LOOP: 6, TIGHT: 2.4, TIGHT_T: 0.28,  // ilmek yarıçapı; sıkılınca; sıkılma süresi
  ZK: 0.25,                          // 2B'de yükseklik izdüşümü
};
const Rope = {
  make(a) { const P = []; for (let i = 0; i < ROPE.N; i++) P.push({ x: a.x, y: a.y, z: a.z, px: a.x, py: a.y, pz: a.z }); return { P }; },
  /* a: el ucu, b: öbür uç ({x, y, z}); len: ipin boyu */
  step(r, a, b, len, dt) {
    const P = r.P, n = P.length, seg = Math.max(0.3, len / (n - 1)), g = ROPE.G * dt * dt;
    for (let i = 1; i < n - 1; i++) {
      const p = P[i], vx = (p.x - p.px) * ROPE.DAMP, vy = (p.y - p.py) * ROPE.DAMP, vz = (p.z - p.pz) * ROPE.DAMP;
      p.px = p.x; p.py = p.y; p.pz = p.z;
      p.x += vx; p.y += vy; p.z += vz - g;
    }
    const A = P[0], B = P[n - 1];
    A.x = A.px = a.x; A.y = A.py = a.y; A.z = A.pz = a.z;
    B.x = B.px = b.x; B.y = B.py = b.y; B.z = B.pz = b.z;
    for (let it = 0; it < ROPE.IT; it++) {
      for (let i = 0; i < n - 1; i++) {
        const p = P[i], q = P[i + 1], dx = q.x - p.x, dy = q.y - p.y, dz = q.z - p.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (d <= seg || d < 1e-6) continue;   // gevşek: ip kısalabilir
        const wa = i === 0 ? 0 : 1, wb = i + 1 === n - 1 ? 0 : 1, w = wa + wb;
        if (!w) continue;
        const k = (d - seg) / d / w;
        if (wa) { p.x += dx * k; p.y += dy * k; p.z += dz * k; }
        if (wb) { q.x -= dx * k; q.y -= dy * k; q.z -= dz * k; }
      }
      for (let i = 1; i < n - 1; i++) { const p = P[i]; if (p.z < 0.3) p.z = 0.3; }
    }
    // yere değen nokta sürtünür (yerde sürünen ip)
    for (let i = 1; i < n - 1; i++) { const p = P[i]; if (p.z <= 0.31) { p.pz = p.z; p.px = p.x - (p.x - p.px) * ROPE.FRIC; p.py = p.y - (p.y - p.py) * ROPE.FRIC; } }
  },
  /* ipi tutan el: nişanda baş üstünde, fırlatırken kol öne savrulur, sonra göğüs hizasında önde */
  hand(o) {
    const ride = o.riding ? ROPE.RIDE : 0, a = o.aiming ? o.aimAng : o.ang, c = Math.cos(a), s = Math.sin(a);
    let lx = 5, ly = 2.4, z = ROPE.HAND;
    if (o.aimKind && o.aimKind() === 'lasso' && o.swing > 0) { const h = Juice.throwHand('lasso', 1 - o.swing); lx = h[0]; ly = h[1]; z = ROPE.HAND + (ROPE.HAND_HI - ROPE.HAND) * o.swing; }
    else if (o.aiming && o.aimKind && o.aimKind() === 'lasso') { lx = 1.2; ly = 2.4; z = ROPE.HAND_HI; }
    return { x: o.x + c * lx - s * ly, y: o.y + s * lx + c * ly, z: z + ride };
  },
  /* ipin bağlandığı yer: kişinin göğsü (yerdeyse yere yakın), hayvanın sırtı, arabacının oturağı */
  anchor(e) {
    if (!e) return null;
    if (e.kind === 'wagon' && e.seat) return { x: e.seat.x, y: e.seat.y, z: 14 };
    if (e.kind === 'animal') return { x: e.x, y: e.y, z: Math.max(3, Math.min(12, (e.r || 4) * 1.4)) };
    const down = e.state === 'lassoed' || e.state === 'tied' || e.state === 'downed' || e.dead;
    return { x: e.x, y: e.y, z: (down ? 3 : 12) + (e.mounted ? ROPE.RIDE : 0) };
  },

  /* ---------------- 2B çizim (Klasik ve Melez) ---------------- */
  draw2D(ctx, r) {
    const P = r.P, K = ROPE.ZK;
    ctx.strokeStyle = 'rgba(30,20,10,0.28)'; ctx.lineWidth = 1.3;
    ctx.beginPath(); P.forEach((p, i) => i ? ctx.lineTo(p.x + 0.4, p.y + 0.7) : ctx.moveTo(p.x + 0.4, p.y + 0.7)); ctx.stroke();
    ctx.strokeStyle = '#c8a870'; ctx.lineWidth = 0.9;
    ctx.beginPath(); P.forEach((p, i) => i ? ctx.lineTo(p.x, p.y - p.z * K) : ctx.moveTo(p.x, p.y - p.z * K)); ctx.stroke();
  },
  /* ilmek: yatay halka (uçarken döner ve hafifçe yalpalar) */
  loop2D(ctx, x, y, z, R, spin) {
    const K = ROPE.ZK;
    ctx.strokeStyle = 'rgba(30,20,10,0.22)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.ellipse(x + 0.4, y + 0.7, R, R * 0.72, spin * 0.3, 0, TAU); ctx.stroke();
    ctx.strokeStyle = '#c8a870'; ctx.lineWidth = 0.9;
    ctx.beginPath(); ctx.ellipse(x, y - z * K, R, R * 0.72, spin * 0.3, 0, TAU); ctx.stroke();
    // düğüm (dönüşü belli eder)
    const a = spin * 2.2, nx = x + Math.cos(a) * R, ny = y - z * K + Math.sin(a) * R * 0.72;
    ctx.fillStyle = '#8a6a3a'; ctx.fillRect(nx - 0.7, ny - 0.7, 1.4, 1.4);
  },

  /* ---------------- 3B çizim (js/view3d.js: ekran izdüşümü w2s, zemin yüksekliği fz) ---------------- */
  draw3D(c, r, w2s, fz) {
    const P = r.P;
    c.strokeStyle = 'rgba(30,20,10,0.3)'; c.lineWidth = 1.4;
    c.beginPath(); P.forEach((p, i) => { const q = w2s(p.x, p.y, fz(p.x, p.y) + 0.2); if (i) c.lineTo(q[0], q[1]); else c.moveTo(q[0], q[1]); }); c.stroke();
    c.strokeStyle = '#d0b078'; c.lineWidth = 1.1;
    c.beginPath(); P.forEach((p, i) => { const q = w2s(p.x, p.y, fz(p.x, p.y) + p.z); if (i) c.lineTo(q[0], q[1]); else c.moveTo(q[0], q[1]); }); c.stroke();
  },
  loop3D(c, x, y, z, R, spin, w2s, fz, tilt = 0.25) {
    const f = fz(x, y), N = 14;
    c.strokeStyle = '#d0b078'; c.lineWidth = 1.1;
    c.beginPath();
    for (let i = 0; i <= N; i++) {
      const a = spin + i / N * TAU, px = x + Math.cos(a) * R, py = y + Math.sin(a) * R, pz = f + z + Math.sin(a + spin * 0.5) * R * tilt;
      const q = w2s(px, py, pz);
      if (i) c.lineTo(q[0], q[1]); else c.moveTo(q[0], q[1]);
    }
    c.stroke();
    const a = spin, q = w2s(x + Math.cos(a) * R, y + Math.sin(a) * R, f + z + Math.sin(a + spin * 0.5) * R * tilt);
    c.fillStyle = '#8a6a3a'; c.fillRect(q[0] - 1, q[1] - 1, 2, 2);
  },
  /* 3B: nişanda baş üstünde dönen ilmek ve elden ilmeğe kısa ip */
  overhead3D(c, P, w2s, fz) {
    const h = this.hand(P), a = G.t * 11, R = ROPE.LOOP + 0.5, cx = h.x + Math.cos(a) * R, cy = h.y + Math.sin(a) * R, z = h.z + 1.5;
    this.loop3D(c, cx, cy, z, R, a, w2s, fz, 0.15);
    const f = fz(h.x, h.y), q0 = w2s(h.x, h.y, f + h.z), q1 = w2s(cx + Math.cos(a + Math.PI) * R, cy + Math.sin(a + Math.PI) * R, f + z);
    c.strokeStyle = '#d0b078'; c.lineWidth = 1; c.beginPath(); c.moveTo(q0[0], q0[1]); c.lineTo(q1[0], q1[1]); c.stroke();
  },
  /* 3B'de kementle ilgili her şey: nişandaki ilmek, uçan ilmek ve ipi, geri sarılan ip, kementteki kişiye uzanan ip */
  all3D(c, g, w2s, fz) {
    const P = g.player;
    if (P.aiming && !P.carry && P.aimKind() === 'lasso' && !(P.swing > 0)) this.overhead3D(c, P, w2s, fz);
    for (const p of g.projs) {
      if ((p.type === 'lasso' || p.type === 'lassoback') && p.rope) {
        this.draw3D(c, p.rope, w2s, fz);
        if (p.type === 'lasso') this.loop3D(c, p.x, p.y, p.z || 10, ROPE.LOOP, p.t * 14, w2s, fz);
      }
    }
    if (P.rope && P.ropeSim) {
      this.draw3D(c, P.ropeSim, w2s, fz);
      const A = this.anchor(P.rope);
      if (A) { const k = Math.min(1, (P.ropeCatchT || 0) / ROPE.TIGHT_T); this.loop3D(c, A.x, A.y, A.z, ROPE.LOOP + (ROPE.TIGHT - ROPE.LOOP) * k, 0.6, w2s, fz, 0.05); }
    }
  },
};
