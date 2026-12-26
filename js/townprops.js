'use strict';
/* ==========================================================
   FRONTIER'S END — kasaba olaylarının geçici eşyaları
   Tören, panayır, yangın ve seçimde sokağa konan şeyler: nikâh
   takı, tabut, panayır tezgâhı, flama, start direği, kova, seçim
   sandığı, kürsü, afiş. Kaydedilmez; ilgili sistem kurar ve toplar.
   Klasik çizimde draw, 3B'de build3 (js/view3d.js 'tale' yolu).
   ========================================================== */
const TP_COL = [['#a5342b', '#efe3c8'], ['#2f5f7a', '#efe3c8'], ['#c28a2c', '#f3ead2'], ['#4d6b3a', '#efe3c8']];
class TownProp extends Ent {
  constructor(x, y, type, o = {}) { super(x, y); this.kind = 'tale'; this.type = type; this.town3 = 1; this.r = 0; this.low = !['stall', 'arch', 'gate', 'pole', 'dartstand'].includes(type); this.keep = true; this.ang = o.ang || 0; this.n = o.n || 0; this.label = o.label || ''; this.acts = o.acts || null; }
  get lit() { return false; }
  update() {}
  draw(ctx) {
    ctx.save(); ctx.translate(this.x, this.y); ctx.rotate(this.ang); const R = (c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); }, [a, b] = TP_COL[this.n % 4];
    switch (this.type) {
      case 'coffin': R('#3b2414', -11, -4.5, 22, 9); R('#6b4426', -10, -3.5, 20, 7); R('#d9cfb4', -4, -0.6, 8, 1.2); R('#d9cfb4', -1.6, -2.2, 1.2, 4.4); break;
      case 'arch': R('#7a5a38', -14, -1.5, 3, 3); R('#7a5a38', 11, -1.5, 3, 3); for (let k = 0; k < 14; k++) Spr.circ(ctx, -12 + k * 1.85, Math.sin(k * 2.1) * 1.4, 1.5, ['#f3e9ea', '#d98a98', '#6d8a4a'][k % 3]); break;
      case 'stall': R('rgba(0,0,0,.25)', -17, -9, 36, 21); for (let k = 0; k < 8; k++) R(k % 2 ? a : b, -17 + k * 4.25, -11, 4.25, 18); R('#6d4a2c', -17, 7, 34, 4); for (let k = 0; k < 6; k++) Spr.circ(ctx, -13 + k * 5, 9, 1.4, ['#b8402c', '#d9a23a', '#7a9a4a'][(k + this.n) % 3]); break;
      case 'gate': R('#5c4028', -34, -1.5, 3, 3); R('#5c4028', 31, -1.5, 3, 3); for (let k = 0; k < 13; k++) R(k % 2 ? a : b, -31 + k * 4.8, -1.4, 4.8, 2.8); break;
      case 'flags': R('#5c4028', -1.2, -1.2, 2.4, 2.4); for (let k = 0; k < 6; k++) R(TP_COL[k % 4][0], 4 + k * 5, -1, 3, 2); break;
      case 'dartstand': R('#5c4028', -9, -1.2, 18, 2.4); Spr.circ(ctx, 0, -0.4, 6, '#1f1a16'); Spr.circ(ctx, 0, -0.4, 5, '#d9c79a'); Spr.circ(ctx, 0, -0.4, 1.4, '#a5342b'); break;
      case 'pole': Spr.circ(ctx, 0, 0, 1.8, '#efe3c8'); R('#a5342b', 1.5, -1.6, 11, 5); break;
      case 'bucket': Spr.circ(ctx, 0, 0, 3, '#7c5a36'); Spr.circ(ctx, 0, 0, 2.1, this.n ? '#4f7f96' : '#2c2018'); break;
      case 'trough': R('#5b3f26', -11, -4, 22, 8); R('#4f7f96', -9.5, -2.6, 19, 5.2); break;
      case 'ballot': R('#6d4a2c', -9, -5, 18, 10); R('#8a6238', -4, -3, 8, 6); R('#1c120b', -2, -0.5, 4, 1); break;
      case 'podium': R('#6d4a2c', -13, -9, 26, 18); R('#8a6238', -12, -8, 24, 16); R(a, -12, 6, 24, 3); break;
      case 'poster': R('#6d4a2c', -0.8, -1, 1.6, 6); R('#eadfbe', -4, -7, 8, 9); R('#7a2b22', -3, -6, 6, 2); break;
      case 'cmpgate': { const q = this.n & 2 ? -31 : 0; R(this.n & 1 ? '#2e2e34' : '#5c4028', q, -1.6, 31, 3.2); for (let k = 0; k < 6; k++) R(this.n & 1 ? '#4a4b52' : '#7a5838', q + 1 + k * 5, -1.6, 3, 3.2); break; }
      case 'cmphole': R('#14110f', -6, -4, 12, 8); for (let k = 0; k < 4; k++) R(this.n ? '#3a3b41' : '#7a5838', -14 + k * 2.2, 5, 1, 6); break;
      case 'celldoor': for (let k = 0; k < 5; k++) R('#2e2e34', 0.6 + k * 3, -0.8, 1.2, 1.6); R('#2e2e34', 0, -0.4, 14, 0.8); break;
      case 'table': R('#5b3f26', -10, -7, 20, 14); R('#7c5836', -9, -6, 18, 12); break;
    }
    ctx.restore();
  }
  build3(m, D3) {
    const C = D3.C, M = D3.MAT, F = D3.F || {}, wood = C('#6f4c2d'), dark = C('#4a3120'), lite = C('#93704a'), S = (mat = M.SOLID, flags = 0, wind = 0) => m.set({ mat, flags, wind, bone: 0 }), [a, b] = TP_COL[this.n % 4].map(C); S();
    switch (this.type) {
      case 'coffin': {
        const y = this.n ? 0.6 : 6.4; if (!this.n) for (const x of [-7, 7]) { m.box(x, 5.5, 0, 0.6, 0.5, 4.6, dark); for (const z of [-3.6, 3.6]) m.tube([x - 1, 0, z * 1.1], [x, 5.2, z], 0.42, 0.42, dark, { seg: 6 }); }
        S(M.PLANKH); m.box(-1, y + 2, 0, 9.4, 2, 3.5, wood); m.box(9.2, y + 2, 0, 2, 2, 2.7, wood); m.box(-1, y + 4.2, 0, 9.8, 0.35, 3.8, lite); m.box(9.4, y + 4.2, 0, 2.1, 0.35, 2.9, lite); S();
        m.box(-1, y + 4.65, 0, 4.4, 0.12, 0.32, C('#d8cdb0')); m.box(-3, y + 4.66, 0, 0.32, 0.13, 1.7, C('#d8cdb0')); for (const x of [-6, 2, 7]) for (const z of [-3.7, 3.7]) m.box(x, y + 2.2, z, 0.9, 0.25, 0.25, C('#8d8370')); for (let k = 0; k < 7; k++) m.ell(3 + (k % 4) * 1.1, y + 4.9 + (k % 2) * 0.3, Math.sin(k * 2.3) * 1.2, 0.55, 0.4, 0.55, C(['#e9dfd6', '#b7586a', '#5f7a45'][k % 3]), { nu: 6, nv: 4 }); break;
      }
      case 'arch': {
        const P = []; for (let k = 0; k <= 16; k++) { const q = Math.PI * k / 16; P.push([-Math.cos(q) * 13, 20 + Math.sin(q) * 9, 0]); }
        for (const z of [-2, 2]) { for (const x of [-13, 13]) m.tube([x, 0, z], [x, 20, z], 0.7, 0.6, C('#e6dcc6'), { seg: 7 }); for (let k = 0; k < 16; k++) m.tube([P[k][0], P[k][1], z], [P[k + 1][0], P[k + 1][1], z], 0.55, 0.55, C('#e6dcc6'), { seg: 6, caps: false }); }
        for (let k = 0; k < 3; k++) for (const x of [-13, 13]) m.box(x, 5 + k * 5.6, 0, 0.35, 0.35, 2.2, C('#e6dcc6'));
        for (let k = 0; k < 70; k++) { const u = k / 69, q = u * Math.PI, side = k % 9 === 0, x = side ? (k % 2 ? 13 : -13) : -Math.cos(q) * 13, y = side ? 3 + (k * 1.7) % 17 : 20 + Math.sin(q) * 9, s = 0.8 + 0.5 * Math.abs(Math.sin(k * 3.1)); m.ell(x + Math.sin(k * 5) * 1.1, y + Math.cos(k * 3) * 0.9, Math.sin(k * 7) * 2.6, s, s * 0.8, s, C(['#f3ebea', '#e4a9b3', '#66834a', '#c9606f', '#7d9a5a'][k % 5]), { nu: 7, nv: 5 }); }
        break;
      }
      case 'stall': {
        for (const x of [-16, 16]) for (const z of [-9, 9]) m.tube([x, 0, z], [x, z > 0 ? 24 : 20, z], 0.7, 0.6, wood, { seg: 6 });
        S(M.PLANKH); m.box(0, 8.2, 8.2, 17, 0.6, 3.2, lite); m.box(0, 4, 10.6, 16.6, 3.8, 0.35, wood); m.box(0, 5, -8.6, 16.4, 0.45, 3, wood); S(M.CLOTH, F.TWOSIDED || 0, 0.12);
        for (let k = 0; k < 9; k++) { const x0 = -18 + k * 4, x1 = x0 + 4, c = k % 2 ? a : b; m.quad([x0, 20.2, -11], [x1, 20.2, -11], [x1, 25, 12], [x0, 25, 12], c); m.quad([x0, 25, 12], [x1, 25, 12], [x1, 21.8, 13.4], [x0, 21.8, 13.4], c); }
        S(); const g = this.n % 4;
        if (g === 0) for (let k = 0; k < 14; k++) m.ell(-14 + (k % 7) * 4.5, 9.6 + Math.floor(k / 7) * 0.4, 6.6 + Math.floor(k / 7) * 3, 1.5, 0.9, 1.4, C(['#b86a2c', '#c98a4a', '#9a4a24'][k % 3]), { nu: 9, nv: 6 });
        else if (g === 1) for (let k = 0; k < 9; k++) { m.cyl(-14 + k * 3.4, 8.8, 7 + (k % 2) * 2.4, 0.95, 3.2, C(['#6b8a4a', '#8a3a2c', '#c9a13e'][k % 3]), { seg: 8 }); m.cyl(-14 + k * 3.4, 12, 7 + (k % 2) * 2.4, 0.4, 1.1, C('#d8cba8'), { seg: 6 }); }
        else if (g === 2) for (let k = 0; k < 7; k++) { m.tube([-14 + k * 4.6, 20.4, 4], [-14 + k * 4.6, 16.2, 4], 0.1, 0.1, dark, { seg: 4 }); m.ell(-14 + k * 4.6, 14.8, 4, 1.5, 1.8, 1.2, C(['#c0563e', '#7a5a3a', '#d8b06a', '#54708a'][k % 4]), { nu: 8, nv: 6 }); }
        else { m.cyl(-9, 8.8, 8, 3.2, 3.6, C('#8a8d8f'), { seg: 14 }); m.cyl(-9, 12.2, 8, 2.9, 0.3, C('#d8a24a'), { seg: 14 }); for (let k = 0; k < 6; k++) m.cyl(0 + k * 2.6, 8.8, 7.5 + (k % 2) * 2, 0.85, 1.9, C('#b9bcbd'), { seg: 9 }); }
        break;
      }
      case 'gate': {
        for (const x of [-32, 32]) { m.tube([x, 0, 0], [x, 33, 0], 1, 0.8, wood, { seg: 7 }); m.ell(x, 34, 0, 1.4, 1.4, 1.4, C('#c9a13e'), { nu: 8, nv: 6 }); }
        S(M.CLOTH, F.TWOSIDED || 0, 0.1); for (let k = 0; k < 16; k++) { const x0 = -32 + k * 4, s = (u) => 31 - Math.sin(u / 64 * Math.PI) * 2.4; m.quad([x0, s(k * 4) - 6.5, 0], [x0 + 4, s(k * 4 + 4) - 6.5, 0], [x0 + 4, s(k * 4 + 4), 0], [x0, s(k * 4), 0], k % 2 ? a : b); } break;
      }
      case 'flags': {
        m.tube([0, 0, 0], [0, 27, 0], 0.8, 0.6, wood, { seg: 6 }); const L = this.n > 9 ? this.n : 60, y = (u) => 26 - Math.sin(u * Math.PI) * 4; for (let k = 0; k < 12; k++) m.tube([L * k / 12, y(k / 12), 0], [L * (k + 1) / 12, y((k + 1) / 12), 0], 0.14, 0.14, dark, { seg: 4, caps: false }); m.tube([L, 0, 0], [L, 27, 0], 0.8, 0.6, wood, { seg: 6 });
        S(M.CLOTH, F.TWOSIDED || 0, 0.5); for (let k = 0; k < Math.floor(L / 5); k++) { const u = (k + 0.5) / Math.floor(L / 5), x = L * u, yy = y(u); m.tri([x - 1.5, yy, 0], [x + 1.5, yy, 0], [x, yy - 3.6, 0], [0, 0, 1], [0, 0, 1], [0, 0, 1], C(TP_COL[k % 4][0]), C(TP_COL[k % 4][0]), C(TP_COL[k % 4][0])); } break;
      }
      case 'dartstand': {
        for (const x of [-7.5, 7.5]) { m.tube([x, 0, 1.5], [x * 0.92, 27, -0.6], 0.7, 0.6, wood, { seg: 6 }); m.tube([x * 0.95, 18, -0.2], [x, 0, -6], 0.5, 0.5, dark, { seg: 6 }); } S(M.PLANKV); m.box(0, 17, 0.2, 9, 9, 0.5, wood); S();
        const ring = (r, z, c) => { for (let k = 0; k < 20; k++) { const p = (q) => [Math.cos(q) * r, 18 + Math.sin(q) * r, z], q = k / 20 * Math.PI * 2, d = Math.PI / 10; m.tri([0, 18, z], p(q), p(q + d), [0, 0, 1], [0, 0, 1], [0, 0, 1], C(c[k % c.length]), C(c[k % c.length]), C(c[k % c.length])); } };
        ring(6.4, 0.95, ['#1f1a16']); ring(5.6, 1.02, ['#b8402c', '#4d6b3a']); ring(5.1, 1.08, ['#e2d2a6', '#221c18']); ring(3.3, 1.14, ['#b8402c', '#4d6b3a']); ring(2.8, 1.2, ['#e2d2a6', '#221c18']); ring(1.2, 1.26, ['#4d6b3a']); ring(0.55, 1.32, ['#b8402c']); break;
      }
      case 'pole': m.tube([0, 0, 0], [0, 40, 0], 0.9, 0.6, C('#efe3c8'), { seg: 8 }); for (let k = 0; k < 4; k++) m.cyl(0, 4 + k * 9, 0, 0.95, 4, C('#a5342b'), { seg: 8, r2: 0.9 }); m.ell(0, 40.6, 0, 1.2, 1.2, 1.2, C('#c9a13e'), { nu: 8, nv: 6 }); S(M.CLOTH, F.TWOSIDED || 0, 0.9); for (let k = 0; k < 5; k++) { const x0 = 0.6 + k * 3, x1 = x0 + 3, h = (x) => 5.4 * (1 - x / 20), d = (x) => Math.sin(x * 0.5) * 0.9; m.quad([x0, 35 - h(x0), d(x0)], [x1, 35 - h(x1), d(x1)], [x1, 35 + h(x1) * 0.6, d(x1)], [x0, 35 + h(x0) * 0.6, d(x0)], C(k % 2 ? '#efe3c8' : '#a5342b')); } break;
      case 'bucket': m.cyl(0, 0, 0, 2.1, 4.2, wood, { seg: 12, r2: 2.6 }); m.cyl(0, 1, 0, 2.35, 0.4, C('#6d7072'), { seg: 12 }); if (this.n) { m.cyl(0, 3.7, 0, 2.3, 0.25, C('#4b7487'), { seg: 12 }); } break;
      case 'trough': S(M.PLANKH); m.box(0, 3, -4, 12, 2.6, 0.5, wood); m.box(0, 3, 4, 12, 2.6, 0.5, wood); for (const x of [-11.6, 11.6]) m.box(x, 3, 0, 0.5, 2.8, 4.2, dark); m.box(0, 0.8, 0, 11.6, 0.4, 4, dark); S(); m.box(0, 4.7, 0, 11.2, 0.15, 3.6, C('#4b7487')); break;
      case 'ballot': S(M.PLANKH); m.box(0, 8, 0, 10, 0.5, 5.5, lite); S(); for (const x of [-9, 9]) for (const z of [-4.6, 4.6]) m.box(x, 3.8, z, 0.55, 3.8, 0.55, dark); S(M.PLANKV); m.box(0, 11.4, 0, 3.6, 3, 2.8, wood); m.box(0, 14.6, 0, 3.8, 0.3, 3, lite); S(); m.box(0, 14.95, 0, 1.7, 0.1, 0.3, C('#1a110a')); m.box(0, 11.6, 2.95, 2, 1.1, 0.12, C('#eadfbe')); for (let k = 0; k < 5; k++) m.box(-7 + (k % 3) * 0.7, 8.7 + k * 0.12, 1 + k * 0.3, 1.2, 0.05, 0.9, C('#e8dcba')); break;
      case 'podium': S(M.PLANKH); m.box(0, 5, 0, 13, 0.6, 9, lite); for (const z of [-8.6, 8.6]) m.box(0, 2.4, z, 12.6, 2.3, 0.35, wood); for (const x of [-12.6, 12.6]) m.box(x, 2.4, 0, 0.35, 2.3, 8.6, wood); m.box(16, 1.6, 0, 2.4, 1.6, 5, wood); S(M.CLOTH, F.TWOSIDED || 0, 0.06); for (let k = 0; k < 8; k++) m.quad([-13 + k * 3.25, 1.4, 9.4], [-9.75 + k * 3.25, 1.4, 9.4], [-9.75 + k * 3.25, 5.3, 9.3], [-13 + k * 3.25, 5.3, 9.3], C(['#a5342b', '#efe3c8', '#2f4f6a'][k % 3])); break;
      case 'poster': m.tube([0, 0, 0], [0, 17, 0], 0.55, 0.5, wood, { seg: 6 }); m.box(0, 13, 0.7, 4.4, 5, 0.2, C('#e9ddb9')); m.box(0, 16.2, 0.95, 3.6, 0.9, 0.06, C('#7a2b22')); m.box(0, 12.6, 0.95, 1.7, 2, 0.06, C('#5a4632')); for (let k = 0; k < 2; k++) m.box(0, 9.6 - k * 0.9, 0.95, 3 - k, 0.22, 0.06, C('#3a2c1e')); break;
      case 'cmpgate': {   // surun iki kanatlı kapısı: ahşap (kale) ya da demir (hapishane); menteşe kökte
        const g = this.n & 2 ? -1 : 1;
        if (this.n & 1) { const I = C('#2b2c31'); for (const y of [2, 14, 25]) m.box(g * 15.6, y, 0, 15.4, 0.9, 0.8, I); for (let k = 0; k < 9; k++) m.cyl(g * (0.8 + k * 3.7), 1, 0, 0.62, 27, I, { seg: 6 }); for (let k = 0; k < 9; k++) m.cyl(g * (0.8 + k * 3.7), 28, 0, 0.62, 2.6, I, { seg: 5, r2: 0.05 }); break; }
        S(M.PLANKV); m.box(g * 15.6, 13, 0, 15.4, 12.4, 1.1, C('#77552f')); S(); for (const y of [5, 21]) m.box(g * 15.6, y, 1.4, 15.2, 1.2, 0.5, dark); m.tube([g * 1.5, 5, 1.5], [g * 29.5, 21, 1.5], 1, 1, dark, { seg: 4 }); for (const y of [5, 21]) m.box(g * 4, y, 2.1, 3.6, 0.7, 0.25, C('#2c2c30')); break;
      }
      case 'cmphole': {   // kuzey duvarındaki açıklık: kalede sökülmüş kazık, hapishanede yana çekilmiş ızgara; kök duvarın ortasında
        const K = C('#0d0b0a'), st = this.n & 1, rim = st ? C('#96928a') : C('#4a331f');
        for (const s of [-1, 1]) {
          const z = s * (st ? 3.75 : 2.6); m.box(0, 4.8, z, 5.6, 4.8, 0.12, K); if (st) m.box(0, 9.9, z, 3.6, 0.7, 0.12, K);
          if (st) { for (const x of [-6.4, 6.4]) for (let k = 0; k < 3; k++) m.box(x + (k % 2 ? 0.3 : -0.2), 1.7 + k * 3.3, z, 1, 1.5, 0.4, rim); for (const [x, y] of [[-4.6, 10.6], [0, 11.6], [4.6, 10.6]]) m.box(x, y, z, 1.9, 0.9, 0.4, rim); }
          else for (const x of [-6.2, 6.2]) m.tube([x, 0, z], [x * 0.96, 12, z], 0.8, 0.7, rim, { seg: 6 });
        }
        if (st) { const I = C('#2f3035'), at = (u, v) => [-16.5 + u * 9, v * 10.5, 7.2 - v * 2.9]; for (let k = 0; k < 5; k++) m.tube(at(k / 4, 0), at(k / 4, 1), 0.42, 0.42, I, { seg: 5 }); for (const v of [0.08, 0.5, 0.95]) m.tube(at(0, v), at(1, v), 0.36, 0.36, I, { seg: 5 }); }
        else m.tube([-9, 0, 6.5], [-13.5, 21, 3.2], 1.9, 1.5, C('#6e4e30'), { seg: 7, caps: true });
        break;
      }
      case 'celldoor': {   // hücre kapısının kanadı: menteşe kökte, kilit kutusu uçta
        const I = C('#34353a'), K = C('#5a5348'); for (const y of [1.6, 13.6, 24.2]) m.box(7, y, 0, 7, 0.55, 0.55, I); for (const x of [0.5, 13.5]) m.box(x, 12.9, 0, 0.6, 11.8, 0.6, I);
        for (let k = 1; k < 5; k++) m.cyl(0.5 + k * 2.6, 1.6, 0, 0.42, 22.6, I, { seg: 6 }); m.box(12.6, 13.6, 0, 1.7, 1.9, 1.1, K); m.box(12.6, 13.3, 1.2, 0.3, 0.6, 0.12, C('#17130e')); break;
      }
      case 'table': S(M.PLANKH); m.box(0, 8, 0, 10, 0.5, 7, lite); S(); for (const x of [-8.6, 8.6]) for (const z of [-5.8, 5.8]) m.box(x, 3.8, z, 0.6, 3.8, 0.6, dark); break;
    }
  }
}
