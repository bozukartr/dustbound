'use strict';
/* =====================================================================
   FRONTIER'S END — arabaya ve otomobile biniş, iniş (oyuncu ve kasabalılar)
   Kişi önce basamağın yanına yürür; sonra gerçek basamaklara basarak çıkar:
     at arabası      bir ayak tekerlek göbeğine, öbürü jantın üstüne; eller yan tahtada. Tahtayı aşar, döner, oturur, dizgini alır
     posta arabası   aynı yoldan sürücü yerinin önündeki ayak tahtasına çıkar
     kabin           posta arabasının yolcusu yan kapıdan demir basamağa, oradan yere iner
     otomobil        kapıyı açar, marşpiyeye basar, koltuğa kayar, kapıyı çeker, direksiyonu tutar
   Ayak yere ya da basamağa bastığı sürece orada kalır; gövde ayakları izler. İniş aynı yolun tersidir.
   Yerler aracın gövde çerçevesinde (x ileri, y yukarı, z sağ). Çizim: js/view3d.js (Board.pose); oyun: Player.mount, Juice.hop.
   ===================================================================== */
const Board = (() => {
  const E = (q) => { q = q < 0 ? 0 : q > 1 ? 1 : q; return q * q * (3 - 2 * q); };
  const mixv = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  /* zaman anahtarlı yumuşak eğri: K = [[u, v0, v1, ...], ...]; anahtarlarda durmaz, uçlarda durur */
  function curve(K, u) {
    const n = K.length; if (u <= K[0][0]) return K[0].slice(1); if (u >= K[n - 1][0]) return K[n - 1].slice(1);
    let i = 0; while (u > K[i + 1][0]) i++;
    const a = K[i], b = K[i + 1], h = b[0] - a[0], s = (u - a[0]) / h, s2 = s * s, s3 = s2 * s, out = [];
    for (let j = 1; j < a.length; j++) {
      const ma = i ? (b[j] - K[i - 1][j]) / (b[0] - K[i - 1][0]) : 0, mb = i + 2 < n ? (K[i + 2][j] - a[j]) / (K[i + 2][0] - a[0]) : 0;
      out.push((2 * s3 - 3 * s2 + 1) * a[j] + (s3 - 2 * s2 + s) * h * ma + (-2 * s3 + 3 * s2) * b[j] + (s3 - s2) * h * mb);
    }
    return out;
  }
  /* ayak: p0'dan başlar; adımlar [u0, u1, yer, yay]. Aradaki sürede bastığı yerde durur */
  function track(p0, S, u) {
    let p = p0; for (const [a, b, to, arc] of S) { if (u >= b) { p = to; continue; } if (u <= a) break; const q = E((u - a) / (b - a)); p = mixv(p, to, q); p[1] += arc * Math.sin(Math.PI * q); break; } return p;
  }
  /* el: [u, yer, ağırlık] anahtarları */
  function grab(K, u) {
    if (u <= K[0][0]) return { p: K[0][1], w: K[0][2] }; const n = K.length; if (u >= K[n - 1][0]) return { p: K[n - 1][1], w: K[n - 1][2] };
    let i = 0; while (u > K[i + 1][0]) i++; const a = K[i], b = K[i + 1], q = E((u - a[0]) / (b[0] - a[0])); return { p: mixv(a[1], b[1], q), w: a[2] + (b[2] - a[2]) * q };
  }
  const HALF = Math.PI / 2;

  /* ---------------- planlar ----------------
     s: hangi yandan (−1 sol, 1 sağ), g: basamağın yanındaki yer, seat: oturan kişinin kökü.
     root: [u, x, y, z, yön]; lead: öne yakın ayak (s), rear: arkaya yakın ayak (−s) */
  function wagon(s, g, seat, stage) {
    const k = WAGON_K, hub = [8 * k, 4 * k, s * 7.0 * k], rim = [8.7 * k, 8.1 * k, s * 6.35 * k];
    const F = stage ? [12.6 * k, 9.5 * k] : [10.35 * k, 8.05 * k], top = stage ? 12.7 * k : 11.95 * k, over = top + 1.6;   // oturağın önündeki taban, aşılan tahta
    const fz = stage ? 4.3 * k : 5.2 * k, rail = stage ? [[10.4 * k, 16.6 * k, s * 4.9 * k], [12.0 * k, 12.9 * k, s * 4.6 * k]] : [[6.2 * k, 11.9 * k, s * 5.2 * k], [11.4 * k, 11.9 * k, s * 5.0 * k]];
    const Y = [-HALF * s, -HALF * s * 0.92, -HALF * s * 0.8, -HALF * s * 0.62, -0.5 * s, -0.12 * s, 0];
    return {
      root: [[0, g[0], g[1], g[2], Y[0]], [0.2, 8.0 * k, g[1] + 0.5, s * 8.9 * k, Y[1]], [0.38, 8.1 * k, hub[1] - 0.2, s * 7.9 * k, Y[2]], [0.54, 8.7 * k, rim[1] - 1.0, s * 6.5 * k, Y[3]],
        [0.7, (F[0] + 8.9 * k) / 2, F[1] + 1.4, s * 3.6 * k, Y[4]], [0.84, (F[0] + seat[0]) / 2, F[1] + 0.8, s * 1.0 * k + seat[2] * 0.5, Y[5]], [1, seat[0], seat[1], seat[2], 0]],
      rear: [[0.05, 0.22, hub, 1.2], [0.46, 0.68, [F[0], F[1], seat[2] - s * 1.9], over - rim[1] - 0.6]],
      lead: [[0.24, 0.42, rim, 1.6], [0.66, 0.86, [F[0] + 0.3, F[1], seat[2] + s * 1.9], over - F[1] - 2.4]],
      hand: { rear: [[0.04, rail[0], 0], [0.18, rail[0], 1], [0.6, rail[0], 1], [0.72, rail[0], 0]], lead: [[0.02, rail[1], 0], [0.16, rail[1], 1], [0.72, rail[1], 1], [0.84, rail[1], 0]] },
      lean: [[0, 0], [0.2, -0.3], [0.4, -0.34], [0.58, -0.42], [0.72, -0.36], [0.86, -0.2], [1, 0]], sit: [0.8, 1], reach: 0.86,
    };
  }
  /* posta arabasının yolcusu: kabinin içinden kapıya, demir basamağa, yere (iniş dışarı bakarak) */
  const CAB = { x: 1.8, step: [3.9, 6.75], w: 2.5 };
  function cabin(s, g) {
    const k = WAGON_K, x = CAB.x * k, fl = 8.0 * k, st = [x, CAB.step[0] * k + 0.4, s * CAB.step[1] * k], jamb = (d) => [x + d * CAB.w * k, 15.2 * k, s * 5.4 * k], Y = Math.PI / 2 * s;
    return {
      root: [[0, g[0], g[1], g[2], Y], [0.3, x, g[1] + 2.6, s * 8.6 * k, Y], [0.52, x, st[1] + 0.6, s * 6.6 * k, Y], [0.78, x, fl + 0.2, s * 3.6 * k, Y], [1, x, fl, s * 0.6 * k, Y]], face: Y,
      rear: [[0.1, 0.32, [x + s * 1.2, st[1], st[2]], 1.2], [0.56, 0.78, [x + s * 1.6, fl, s * 2.6 * k], 1.6]],
      lead: [[0.34, 0.56, [x - s * 1.8, fl, s * 4.4 * k], 2.2], [0.8, 0.96, [x - s * 1.8, fl, s * 0.6 * k], 0.6]],
      hand: { rear: [[0.1, jamb(1), 0], [0.24, jamb(1), 1], [0.7, jamb(1), 1], [0.84, jamb(1), 0]], lead: [[0.14, jamb(-1), 0], [0.3, jamb(-1), 1], [0.74, jamb(-1), 1], [0.88, jamb(-1), 0]] },
      lean: [[0, 0], [0.24, -0.12], [0.5, -0.36], [0.72, -0.34], [1, -0.2]], sit: [2, 3], reach: 2,
    };
  }
  const cabK = (k) => E(k / 0.12) * E((0.97 - k) / 0.13);
  /* otomobil: direksiyon solda. Sol kapıdan doğrudan, sağ kapıdan binince koltukta sola kayar */
  const CAR = { open: [0.07, 0.24], shut: [0.8, 0.95] };
  function car(s, g, seat) {
    const k = CAR_K / 1.75, bz = s * 8.2 * k, far = s > 0, X = 2.7 * k, fl = 8.3, z0 = far ? 3.3 * k : seat[2];
    const top = [3.9 * k, 14.6, s * 6.8 * k], back = [-3.4 * k, 18.6, s * 5.0 * k], post = [9.0 * k, 21.0, s * 6.2 * k], wheel = [5.2 * k, 19.2, -3.6 * k];
    const root = [[0, g[0], g[1], g[2], -HALF * s], [0.2, X + 0.6, g[1], s * 13.2 * k, -0.95 * s], [0.4, X, 5.6, s * 9.6 * k, -0.42 * s], [0.58, X - 0.5, 7.4, s * 6.4 * k * (far ? 1 : 1), -0.2 * s]];
    if (far) root.push([0.72, seat[0] + 0.3, seat[1], z0, -0.06]); root.push([far ? 0.92 : 0.8, seat[0], seat[1], seat[2], 0], [1, seat[0], seat[1], seat[2], 0]);
    const inn = -s;   // araca yakın ayak önce girer
    return {
      root, first: inn,
      inner: [[0.16, 0.34, [X + 0.5, 6.1, bz], 1.4], [0.42, 0.6, [6.4 * k, fl, z0 + inn * 1.7], 3.0], ...(far ? [[0.74, 0.88, [6.6 * k, fl, seat[2] + inn * 1.7], 0.8]] : [])],
      outer: [[0.3, 0.46, [X - 0.2, 6.1, bz + s * 0.6], 1.2], [0.6, 0.76, [6.2 * k, fl, z0 + s * 1.7], 3.4], ...(far ? [[0.8, 0.92, [6.4 * k, fl, seat[2] + s * 1.7], 0.8]] : [])],
      hand: { inner: [[0.2, post, 0], [0.32, post, 1], [0.56, wheel, 1], [0.8, wheel, 1], [0.9, wheel, 0]], outer: [[0, [2.2 * k, 14.2, s * 7.2 * k], 0], [0.06, [2.2 * k, 14.2, s * 7.2 * k], 1], [0.2, 'door', 1], [0.3, back, 0.2], [0.42, back, 1], [0.62, back, 1], [0.76, 'door', 0.6], [0.82, 'door', 1], [0.93, 'door', 1], [0.98, top, 0]] },
      lean: [[0, 0], [0.12, -0.18], [0.3, -0.1], [0.5, -0.34], [0.66, -0.3], [0.8, -0.05], [1, 0]], sit: [far ? 0.6 : 0.56, far ? 0.78 : 0.8], reach: 0.9,
    };
  }
  /* kapının açıklığı (0 kapalı, 1 açık); k: binişin ilerleyişi */
  const doorK = (k) => E((k - CAR.open[0]) / (CAR.open[1] - CAR.open[0])) * (1 - E((k - CAR.shut[0]) / (CAR.shut[1] - CAR.shut[0])));
  const DOOR = { ang: 1.18 };
  const doorEdge = (s, a) => { const k = CAR_K / 1.75, h = P3door(k), L = h[0] - h[1]; return [h[0] - Math.cos(a) * L, 14.4, s * (6.9 * k + Math.sin(a) * L)]; };
  const P3door = (k) => (D3.P3.carDoorX ? D3.P3.carDoorX(CAR_K) : [6.6 * k, 1.2 * k]);

  /* ---------------- duruş ----------------
     Döner: { p, at, yaw, hold: { left, right, wl, wr } } (hepsi aracın gövde çerçevesinde) */
  function pose(t, ph, k, kind, s, g, seat, sitP, end) {
    const veh = kind === 'car' ? car(s, g, seat) : kind === 'cabin' ? cabin(s, g) : wagon(s, g, seat, kind === 'stage'), R = curve(veh.root, k), at = R, yaw = R[3], c = Math.cos(yaw), n = Math.sin(yaw);
    const w = E((k - veh.sit[0]) / (veh.sit[1] - veh.sit[0])), p = D3.POSE.mix(D3.POSE.stand(t, ph), sitP, w), lean = curve(veh.lean, k)[0];
    p.t = { 1: sitP.t[1].map(v => v * w) };
    p[2] = [(p[2] || [0, 0, 0])[0], (p[2] || [0, 0, 0])[1], (p[2] || [0, 0, 0])[2] + lean]; p[3] = [(p[3] || [0, 0, 0])[0], (p[3] || [0, 0, 0])[1], (p[3] || [0, 0, 0])[2] - lean * 0.75];
    const local = (P) => { const x = P[0] - at[0], z = P[2] - at[2]; return [x * c + z * n, P[1] - at[1] + 1.05, z * c - x * n]; };   // gövde çerçevesi → kişinin ekseni
    const g0 = (f) => { const f0 = veh.face || -HALF * s; return [g[0] - Math.sin(f0) * f * 1.85, g[1], g[2] + Math.cos(f0) * f * 1.85]; };
    const A = kind === 'car' ? { [veh.first]: veh.inner, [-veh.first]: veh.outer } : veh.face ? { [-s]: veh.lead, [s]: veh.rear } : { [s]: veh.lead, [-s]: veh.rear };
    for (const f of [-1, 1]) Rider.leg(p, f, local(track(g0(f), A[f], k)), 0.16, 0.1, 1 - w);
    const H = kind === 'car' ? { [veh.first]: veh.hand.inner, [-veh.first]: veh.hand.outer } : veh.face ? { [-s]: veh.hand.lead, [s]: veh.hand.rear } : { [s]: veh.hand.lead, [-s]: veh.hand.rear };
    const out = { wl: 0, wr: 0 }, dA = doorK(k) * DOOR.ang, er = E((k - veh.reach) / (1 - veh.reach));
    for (const f of [-1, 1]) {
      const K = H[f].map(q => (q[1] === 'door' ? [q[0], doorEdge(s, dA), q[2]] : q)), q = grab(K, k), e = end && (f < 0 ? end.left : end.right); let P = q.p, W = q.w;
      if (e && er > 0) { P = W > 0.01 ? mixv(P, e, er) : e; W = Math.max(W * (1 - er), er); }   // sonunda dizgin ya da direksiyon
      if (f < 0) { out.left = P; out.wl = W; } else { out.right = P; out.wr = W; }
    }
    return { p, at: [at[0], at[1], at[2]], yaw, hold: out };
  }

  /* ---------------- oyun ---------------- */
  const kindOf = (w) => (w.motor ? 'car' : w.stage && !w.cab ? 'stage' : 'wagon');
  const TIME = { car: [1.3, 1.05], wagon: [1.25, 1.0], stage: [1.4, 1.1] };
  /* basamağın yanındaki yer (dünya) */
  function spot(w, s) {
    const c = Math.cos(w.bang), n = Math.sin(w.bang), x = w.motor ? 3.4 * CAR_K / 1.75 : 8 * WAGON_K, z = s * (w.motor ? 14.6 * CAR_K / 1.75 : 10.2 * WAGON_K);
    return [w.bx + c * x - n * z, w.by + n * x + c * z];
  }
  const sideOf = (w, x, y) => ((y - w.by) * Math.cos(w.bang) - (x - w.bx) * Math.sin(w.bang) >= 0 ? 1 : -1);
  const free = (w, s, r = 4) => { const [x, y] = spot(w, s); return !G.world.blocked(x, y, r, true); };
  /* (x, y)'den basamağa: aracın köşesinden dolanan kısa yol. Döner: { s, pts, len } ya da yer yoksa null */
  function way(w, x, y) {
    const c = Math.cos(w.bang), n = Math.sin(w.bang), dx = x - w.bx, dy = y - w.by, lx = dx * c + dy * n, lz = dy * c - dx * n, HW = (w.motor ? 11.5 : WAGON_HW + 7), HL = w.motor ? CAR_DIM.len / 2 + 5 : WAGON_HL + 7;
    const go = (s) => {
    if (!free(w, s)) return null;
    const pts = [[x, y]], add = (a, b) => pts.push([w.bx + c * a - n * b, w.by + n * a + c * b]), end = spot(w, s);
    if (lz * s < HW - 1) { const ex = w.motor ? (lx >= 0 ? HL : -HL) : -HL; if (lz * s < -HW + 1) add(ex, -s * HW); add(Math.abs(lx) > Math.abs(ex) - 4 ? lx : ex, s * HW); }
    pts.push(end); let len = 0; for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    let hit = 0; for (let d = 8; d < len; d += 8) { const q = along(pts, d); if (G.world.blocked(q[0], q[1], 3, true)) hit++; }
    return { s, pts, len, cost: len + hit * 40 };
    };
    const s = lz >= 0 ? 1 : -1, A = go(s), B = !A || A.cost > A.len ? go(-s) : null;   // yol kapalıysa öbür yandan
    return A && B ? (B.cost < A.cost ? B : A) : A || B;
  }
  /* yolda d kadar ilerlemiş nokta ve yön */
  function along(pts, d) {
    for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d <= l || i === pts.length - 1) { const q = l ? Math.min(1, d / l) : 1; return [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q, l > 0.5 ? Math.atan2(b[1] - a[1], b[0] - a[0]) : null]; } d -= l; }
    return [pts[0][0], pts[0][1], null];
  }
  /* araca şu an binen ya da inen kişinin ilerleyişi (kapı için): { s, k } ya da null */
  function on(w) {
    const e = w.boarder, H = e && (e.mountAnim || e.hop); if (!H || H.h !== w || H.wk > 0) { if (e && !H) w.boarder = null; return null; }
    const u = Math.min(1, H.t / H.dur); return { s: H.side || 1, k: H.on ? u : 1 - u };
  }
  /* kabinin kapısı: inen yolculara göre açıklığı; döner { s, k } ya da null */
  function fare(w) {
    if (!w.fare) return null; let k = 0, s = 1; w.fare = w.fare.filter(e => !e.remove && e.hop && e.hop.h === w);
    for (const e of w.fare) { const u = Math.max(0, Math.min(1, e.hop.t / e.hop.dur)), q = cabK(e.hop.on ? u : 1 - u); if (q > k) { k = q; s = e.hop.side; } }
    if (!w.fare.length) w.fare = null; return k > 0.004 ? { s, k } : null;
  }
  return { pose, fare, CAB, kindOf, TIME, spot, sideOf, free, way, along, on, doorK, DOOR, curve, track };
})();
/* basamak, kapı ve oturma sesleri: A.snd çalınmışların bitleri; k binişte de inişte de zamanla ilerler */
function boardSounds(A, k) {
  const w = A.h, car = !!w.motor, L = car ? (A.on ? [[0.1, 'door'], [0.3, 'step'], [0.62, 'seat'], [0.92, 'slam']] : [[0.1, 'door'], [0.5, 'step'], [0.9, 'step'], [0.94, 'slam']]) : (A.on ? [[0.2, 'step'], [0.42, 'wood'], [0.68, 'wood'], [0.94, 'seat']] : [[0.2, 'wood'], [0.56, 'wood'], [0.96, 'step']]);
  A.snd = A.snd || 0;
  for (let i = 0; i < L.length; i++) if (k >= L[i][0] && !(A.snd & (1 << i))) {
    A.snd |= 1 << i; const n = L[i][1], at = { x: w.bx, y: w.by };
    if (n === 'step') Audio_.step(0.22, true); else if (n === 'wood') Audio_.play('step_wood', at) || Audio_.step(0.24, true); else if (n === 'door') Audio_.play('door_open', { ...at, rate: 1.5 }) || Audio_.step(0.12, true); else Audio_.thud(n === 'slam' ? 0.26 : 0.14, w.bx, w.by);
    if (typeof Phys !== 'undefined' && Phys.on && Phys.rock) Phys.rock(w, A.side || 1, n === 'slam' ? 0.5 : n === 'seat' ? 0.8 : 1);
  }
}
