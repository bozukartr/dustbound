'use strict';
/* ==========================================================
   FRONTIER'S END — "Geriye Kalan İsim": oyun içi sinematikler
   Yönetmen: js/film.js; sözler: js/tale_text.js; hikâyenin motoru: js/tale.js.
     tas        Hollow Rock'taki küçük mezar. Müzik ve söz yoktur, Silas da susar; yalnız rüzgâr.
     uyanis     ilk ölümden dönüş: karanlıkta bir kadın sesi, sonra Dr. Marsh'ın yüzü
     yuz        beş yüzleşme (o.who): bankada, muayenehanede, şerif ofisinde, kilisede, yıkık mağazada
     ates       ateşin başı: Silas anlatır, oyuncu sorar ve ismine karar verir; şafakla biter
     sonkis     bir kış sabahı: ateş sönmüş, kupa ters çevrilmiş
     cenaze     Tek Hayat'ta finalden önce ölünce oyuncunun cenazesi: Silas uzakta bekler, herkes gidince taşa gelir
     tren       trenle yolculuğun kısa sahnesi (js/trainride.js)
   Bina içi: çekimler gerçek odada, tezgâhın iki yanında kurulur; kamera duvarın içine giremez (room).
   ========================================================== */
(() => {
  const E = Film.ease, V = Film.V, mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), sub = (t, a, b) => E((t - a) / (b - a)), cl = (v, a, b) => Math.max(a, Math.min(b, v));
  const L = FILM_LIGHT, myLook = () => Object.assign({}, G.player.lookNow ? G.player.lookNow() : G.player.look, { gun: false, backGun: false });
  const slow = (t, k = 11) => 1 - Math.exp(-t / k);   // konuşma boyunca süren, giderek yavaşlayan kamera yolu
  const ROOM = { env: { sunCol: [1.0, 0.90, 0.74], sunK: 1.05, ambK: 0.155, sky: [0.74, 0.76, 0.86], ground: [0.62, 0.50, 0.38], nightMul: 1, night: false }, cloud: 0.3, fogD: 2600, bloom: 0.14, thr: 1.05, rays: 0, exposure: 1.32, sat: 0.92, con: 1.04, motes: 0.2, dof: 1.0 };
  const NIGHT = Object.assign({}, L.night, { sat: 0.78, fogD: 1700, mtn: [0.05, 2.0, 0], cloud: 0.3 });

  /* iki kişilik konuşmanın kameraları: A anlatan, B dinleyen. fit: kamerayı odanın içinde tutar */
  function pair(S, A, B, fit = (p) => p, o = {}) {
    const hd = (a) => { const h = a.head; return [h[0], h[1], h[2]]; }, base = (a) => [a.x, S.z(a.x, a.y), a.y];
    const dir = () => { const a = base(A), b = base(B), l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1; return [(b[0] - a[0]) / l, (b[2] - a[2]) / l]; };
    const at = (p, d, s, h, k = 1) => { const [x, y] = dir(); return fit([p[0] + x * d * k - y * s, p[1] + h, p[2] + y * d * k + x * s]); }, eyeH = 21.6, side = o.side || 1;
    const lift = (h) => [h[0], h[1] - 1.1, h[2]];
    return {
      A1: (t) => ({ eye: at(base(A), 25 - 2.6 * slow(t), 8.5 * side, eyeH), at: lift(hd(A)), fov: 27, look: { dof: 1.15, focus: 26 } }),
      A2: (t) => ({ eye: at(base(A), 20.5 - 1.6 * slow(t), 3.2 * side, eyeH - 0.5), at: [hd(A)[0], hd(A)[1] - 0.9, hd(A)[2]], fov: 25, look: { dof: 1.35, focus: 20.5 } }),
      OA: (t) => ({ eye: at(base(B), 11.5, 7.6 * side - 0.9 * slow(t), eyeH + 2.4), at: lift(hd(A)), fov: 31, look: { dof: 1.0, focus: 44 } }),
      B1: (t) => ({ eye: at(base(B), -(23 - 2.0 * slow(t)), 7.5 * side, eyeH), at: lift(hd(B)), fov: 25, look: { dof: 1.25, focus: 24 } }),
      B2: (t) => ({ eye: at(base(B), -(18.5 - 1.2 * slow(t)), 3 * side, eyeH - 0.2), at: [hd(B)[0], hd(B)[1] - 0.6, hd(B)[2]], fov: 21, look: { dof: 1.4, focus: 18.5 } }),
      W: (t) => { const m = mix(base(A), base(B), 0.5); return { eye: at(m, -4, (o.wide || 52) * side - 3 * slow(t), 27), at: [m[0], m[1] + 16, m[2]], fov: 42, look: { dof: 0.45, focus: 52 } }; },
    };
  }
  const listen = (a, b) => { a.act.look = () => b.head; };

  /* ================= yüzleşmeler ================= */
  Film.add('yuz', (S, o) => {
    const W = G.world, P = G.player, p = TALE_PEOPLE[o.who], e = o.e, store = o.who === 'reyes', b = store ? W.buildings.find(q => q.type === 'ruin' && q.rk === 'store') : G.insideB || (e && W.buildingAtPx(e.x, e.y)) || (o.town && W.towns.find(t => t.id === o.town).buildings.find(q => q.type === p.type));
    S.enter = 'black'; S.exit = 'black'; S.fadeIn = 1.5; S.fadeOut = 1.3; S.inB = b; S.at = [(b.x + b.w / 2) * 16, (b.y + b.h / 2) * 16]; S.radius = 900;
    const x0 = b.x * 16 + 7, x1 = (b.x + b.w) * 16 - 7, y0 = b.y * 16 + 14, y1 = (b.y + b.h) * 16 - 7, fit = (q) => [cl(q[0], x0, x1), q[1], cl(q[2], y0, y1)];
    // yerleri: esnaf tezgâhının arkasında, oyuncu önünde; yıkık mağazada Reyes rafın önünde
    // bankada parmaklığın önünde, salonda konuşurlar
    const bank = b.type === 'bank', ax = store ? (b.x + 5) * 16 + 2 : bank ? b.staff.x - 19 : b.staff.x, ay = store ? (b.y + 2) * 16 + 9 : bank ? b.staff.y + 44 : b.staff.y, free = (x, y) => !W.blocked(x, y, 5) && W.buildingAtPx(x, y) === b; let bx = ax, by = ay + 38;
    for (const [dx, dy] of store ? [[-34, 14], [-30, 24], [-20, 28], [-40, 4], [0, 34]] : bank ? [[36, 5], [36, 12], [32, 18], [-36, 6]] : [[0, 38], [-8, 40], [8, 40], [0, 46], [-18, 38], [18, 38], [0, 54]]) if (free(ax + dx, ay + dy)) { bx = ax + dx; by = ay + dy; break; }
    const A = S.actor('A', STORY_CAST[p.look], ax, ay, Math.atan2(by - ay, bx - ax), { age: { garrick: 61, marsh: 41, reddick: 63, oakes: 74, reyes: 52 }[o.who] }), B = S.actor('P', myLook(), bx, by, Math.atan2(ay - by, ax - bx), { age: G.age });
    listen(A, B); listen(B, A); A.act.other = B; B.act.other = A; A.act.arms = o.who === 'garrick' ? 'hang' : undefined;
    const night = store || G.isNight, side = (ax - x0) > (x1 - ax) ? -1 : 1, cams = pair(S, A, B, fit, { side, wide: Math.min(58, Math.max(ax - x0, x1 - ax) - 4) });
    S.hour = store ? 22.4 : G.isNight ? 20.6 : 10.5;
    // ışık: gündüz kapıdan ve pencereden, gece tezgâhtaki lambadan
    const lk = night ? Object.assign({}, NIGHT, { exposure: 1.25, env: Object.assign({}, L.night.env, { ambK: 0.16 }) }) : Object.assign({}, L.day, ROOM, { sun: [S.sunAz || 128, 34] }); S.look = lk;
    const gz = S.z(ax, ay), kx = cl(ax + side * 34, x0 + 4, x1 - 4), ky = cl((ay + by) / 2 + 10, y0, y1); S.light(kx, ky, gz + 33, { r: night ? 105 : 128, c: night ? [1.0, 0.62, 0.30] : [1.0, 0.86, 0.66], k: night ? 1.35 : 0.8, flick: night ? 1 : 0 });
    S.light(cl(ax - side * 30, x0 + 4, x1 - 4), cl(ay - 2, y0, y1), gz + 36, { r: 80, c: night ? [0.30, 0.40, 0.62] : [0.62, 0.72, 0.92], k: 0.5, flick: 0 });
    S.amb = night ? { wind: 0.10, crickets: 0.06 } : { wind: 0.025, crowd: 0.02, meadow: 0.015 };
    const T0 = 3.0; S.shot(T0, (t, u) => { const w = cams.W(t); return Object.assign(w, { fov: 46 - 3 * E(u) }); });
    S.cue(0.5, store ? 'step_wood' : 'door_open', { vol: 0.5 }); S.cue(1.5, 'step_wood', { vol: 0.35 }); S.cue(2.0, 'step_wood', { vol: 0.3 }); if (!night) S.cue(1.2, 'bird', { vol: 0.14 });
    let turn = 1e9, shot = 1e9; const top = gz + (b.type === 'church' ? 13 : 12.4), mx = ax + (bx - ax) * 0.42, my = ay + (by - ay) * 0.42;
    A.fn = (a, t) => { const k = sub(t, turn, turn + 1.3) * (1 - sub(t, shot - 0.01, shot)); a.ang = Math.atan2(by - ay, bx - ax) + k * 2.5 * side; };
    if (store) { A.act.pose = (q, t) => { const k = 1 - sub(t, 1.6, 2.6); if (k > 0) { q[4] = mix(q[4] || [0, 0, 0], [0.2, 0, 1.5], k); q[6] = mix(q[6] || [0, 0, 0], [-0.2, 0, 1.5], k); } }; S.add(new TaleProp(ax + 6, (b.y + 1) * 16 + 4.6, 'kinin', { n: Math.max(1, G.year - TALE.FIRST + 1), z: 9.9 })); }
    S.dialog(TALE_TALK[o.key](), {
      who: { [p.who]: 'A' }, names: false, cams, order: { [p.who]: ['A1', 'OA', 'A2'] }, askCam: 'B1', actCam: { gun: 'A1', shot: 'B2', page: 'OA' },
      acts: {
        // Reddick tabancasını masaya, kabzası oyuncuya dönük koyar; arkasını döner
        gun: (Z, t0) => { const g = new TaleProp(mx, my, 'tabanca', { z: top - S.z(mx, my), ang: Math.atan2(by - ay, bx - ax) }); S.add(g); G.ents.push(g); Audio_.cineSfx('hit_wood', { vol: 0.28, rate: 1.3 }); turn = t0 + 1.4; A.act.reach = () => { const w = sub(S.t, t0 - 0.5, t0 + 0.1) * (1 - sub(S.t, t0 + 0.7, t0 + 1.3)); return w > 0.01 ? [{ side: 1, w, p: [mx, top + 1, my] }] : null; }; A.act.look = (t) => (t < turn ? [mx, top, my] : [ax - 60, gz + 24, ay - 60]); },
        shot: (Z, t0, d) => { shot = t0 + d - 0.35; S.black = (t) => (t > shot ? 1 : 0); setTimeout(() => { if (Film.cur === S) Audio_.shot('pistol', 0.8); }, Math.max(0, (d - 0.35) * 1000)); },
        page: (Z, t0) => { const l = Math.hypot(bx - ax, by - ay), hx = ax + (bx - ax) / l * 9, hy = ay + (by - ay) / l * 9, g = new TaleProp(hx, hy, 'sayfa', { z: gz + 15.2 - S.z(hx, hy), ang: Math.atan2(by - ay, bx - ax) }); S.add(g); G.ents.push(g); A.act.reach = () => { const w = sub(S.t, t0, t0 + 0.7) * (1 - sub(S.t, t0 + 7, t0 + 8)); return w > 0.01 ? [{ side: 1, w, p: [hx, gz + 14.6, hy] }] : null; }; Audio_.cineSfx('paper', { vol: 0.6 }); A.act.look = (t) => (t < t0 + 1.9 ? [hx, gz + 15, hy] : B.head); },
      },
      tail() { S.shot(2.7, (t, u) => { const w = cams.W(2 + t); return Object.assign(w, { fov: 43 + 2 * E(u) }); }); if (turn > 1e8) B.act.look = null; },
    });
  });

  /* ================= ilk ölümden dönüş ================= */
  Film.add('uyanis', (S, o) => {
    const b = o.b, W = G.world; S.enter = 'black'; S.exit = 'black'; S.fadeIn = 0.1; S.fadeOut = 1.4; S.inB = b; S.at = [(b.x + b.w / 2) * 16, (b.y + b.h / 2) * 16]; S.radius = 700; S.hour = 7.4;
    let bed = null; for (let y = b.y + 1; y < b.y + b.h - 1; y++) for (let x = b.x + 1; x < b.x + b.w - 1; x++) if (!bed && W.obj[y * WW + x] === O.BED) bed = [x * 16 + 8, y * 16 + 10];
    const q = bed || [b.staff.x + 30, b.staff.y + 30], gz = S.z(q[0], q[1]), x0 = b.x * 16 + 7, x1 = (b.x + b.w) * 16 - 7, y0 = b.y * 16 + 14, y1 = (b.y + b.h) * 16 - 7, sd = q[0] - x0 > x1 - q[0] ? -1 : 1;
    const M = S.actor('A', STORY_CAST.marsh, cl(q[0] + sd * 15, x0 + 5, x1 - 5), cl(q[1] + 7, y0 + 5, y1 - 5), 0, { age: 41 }), eye = [q[0], gz + 11.5, q[1] - 2];
    M.fn = (a) => { a.ang = Math.atan2(eye[2] - a.y, eye[0] - a.x); }; M.act.look = () => eye; M.act.pose = (p, t) => { const k = 1 - sub(t, 15, 17); p[2] = [p[2] ? p[2][0] : 0, p[2] ? p[2][1] : 0, (p[2] ? p[2][2] : 0) - 0.34 * k]; };
    S.look = Object.assign({}, L.dawn, ROOM, { sun: [104, 20] }); S.light(cl(q[0] + sd * 40, x0 + 4, x1 - 4), cl(q[1] + 26, y0, y1), gz + 32, { r: 130, c: [1.0, 0.82, 0.60], k: 0.95, flick: 0 });
    S.amb = { wind: 0.02 }; const DARK = 5.4;
    // karanlıkta üç söz; göz kapakları aralanır, kapanır, yeniden açılır
    S.line(1.4, null, Tr('Nefes al. Bir daha. Güzel.'), { dir: {} }); S.black = (t) => (t < DARK ? 1 : t < DARK + 0.9 ? 1 - 0.75 * sub(t, DARK, DARK + 0.9) : t < DARK + 1.5 ? 0.25 + 0.75 * sub(t, DARK + 0.9, DARK + 1.4) : 1 - sub(t, DARK + 1.6, DARK + 2.6));
    const blur = (t) => 3.4 * (1 - sub(t, DARK + 1.6, DARK + 4.6)), cam = (t) => ({ eye: [eye[0], eye[1], eye[2]], at: [M.head[0], M.head[1] - 0.5, M.head[2]], fov: 34, roll: 0.10 * (1 - sub(t, 6, 11)), look: { dof: 1 + blur(S.t), focus: S.t < DARK + 3 ? 60 : 19 } });
    S.shot(DARK + 4.2, cam);
    const cams = { M1: (t) => cam(S.t), M2: (t) => ({ eye: [cl(M.x - sd * 27, x0, x1), gz + 20, cl(M.y + 8, y0, y1)], at: [M.head[0], M.head[1] - 1, M.head[2]], fov: 27, look: { dof: 1.2, focus: 27 } }) };
    S.dialog(TALE_TALK.marsh1(), { who: { M: 'A' }, names: false, cams, order: { M: ['M1', 'M2'] }, tail() { S.shot(2.4, () => cams.M2(0)); } });
    S.cue(0.3, 'heart', { vol: 0.5 }); S.cue(1.3, 'heart', { vol: 0.45 }); S.cue(4.4, 'heart', { vol: 0.35 }); S.cue(DARK + 1.8, 'bird', { vol: 0.3 }); S.cue(DARK + 5, 'bird', { vol: 0.25 });
  });

  /* ================= mezar taşı ================= */
  /* taşa oyulmuş yazı: yazı tuvale büyük boyda çizilir, satır satır ince levhalara çevrilir. cx, cy orta, w en çok genişlik, h harf boyu */
  function carve(m, txt, cx, cy, z, w, h, col, italic) {
    const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }), H = 58, f = `${italic ? 'italic ' : ''}${H}px "IM Fell English", "IM Fell English SC", Georgia, serif`; g.font = f; const tw = Math.ceil(g.measureText(txt).width) + 12; c.width = tw; c.height = H + 30; g.font = f; g.fillStyle = '#fff'; g.textBaseline = 'alphabetic'; g.fillText(txt, 6, H + 4);
    const d = g.getImageData(0, 0, tw, c.height).data, k = Math.min(h / H, w * 2 / tw), n = [0, 0, 1];
    for (let y = 0; y < c.height; y += 2) for (let x = 0; x < tw; x++) { if (d[(y * tw + x) * 4 + 3] < 120) continue; let e = x; while (e < tw && d[(y * tw + e) * 4 + 3] >= 120) e++; const xa = cx + (x - tw / 2) * k, xb = cx + (e - tw / 2) * k, ya = cy + (H * 0.62 - y) * k, yb = ya - 2.05 * k; m.quad([xa, yb, z], [xb, yb, z], [xb, ya, z], [xa, ya, z], col, n); x = e; }
  }
  /* mezar taşı; geri verdiği işlev taşa yazı oyar: (yazı, yükseklik, en, boy, italik) */
  function headstone(S, m, D, x, y) {
    const z = S.z(x, y), C = D.C, st = C('#a09c90'), dk = C('#2f2c27'); m.set({ bone: 0, mat: D.MAT.STONE, flags: 0, wind: 0 });
    m.box(x, z + 5.4, y - 2.2, 5.6, 5.6, 1.0, st); m.ell(x, z + 10.9, y - 2.2, 5.6, 2.5, 1.0, st, { nu: 18, nv: 8 }); return (txt, cy, pw, ph, it) => carve(m, txt, x, z + cy, y - 1.17, pw, ph, dk, it);
  }
  /* taşın üstündeki yazı: oyuncunun adı, iki tarih, bir cümle */
  function stoneMesh(S, x, y, two) {
    const T = G.tale, nm = (T && T.name0) || G.player.name;
    S.mesh((m, D) => {
      const z = S.z(x, y), C = D.C, w = headstone(S, m, D, x, y); w(nm, 9.4, 4.8, 1.75); w('1872 – 1876', 7.1, 3.6, 1.2); w(Tr('Sabahı bekledi.'), 5.2, 4.2, 1.15, true); if (two) w(tSex(Tr`${taleBorn()} Whitlock onun yerine yaşadı.`), 3.3, 4.9, 0.8, true);
      m.ell(x, z + 0.05, y + 5, 6.2, 0.75, 7.2, C('#6b4c38'), { nu: 22, nv: 8 });   // çapalanmış toprak
    });
  }
  Film.add('tas', (S) => {
    const P = G.player, s = G.taleStone(), [X, Y] = s, g = G.taleGhost(), yrs = Math.max(1, G.year - TALE.FIRST + 1); S.enter = 'game'; S.exit = 'game'; S.at = [X - 60, Y - 20]; S.hour = G.hour < 6 || G.hour > 20 ? 18.4 : G.hour;
    S.obj(X, Y, 0, 0); stoneMesh(S, X, Y); S.add(new TaleProp(X, Y + 12, 'cakil', { n: Math.min(40, yrs) }));
    S.clear(X - 4, Y + 40, 30); const GO = [X - 16, Y + 86], ST = [X - 2, Y + 27], WALK = 15.5, a = Math.atan2(ST[1] - GO[1], ST[0] - GO[0]);
    const me = S.actor('P', myLook(), GO[0], GO[1], a, { age: G.age, fn(q, t) { const k = Math.min(1, Math.max(0, t - 3.2) / (WALK - 4.0)), u = k < 1 ? k : 1; q.x = GO[0] + (ST[0] - GO[0]) * u; q.y = GO[1] + (ST[1] - GO[1]) * u; q.ang = u < 1 ? a : -Math.PI / 2; } });
    me.act.look = () => S.pt(X, Y, 8); me.act.pose = (p, t) => { const k = sub(t, 21, 24); p[3] = [p[3] ? p[3][0] : 0, p[3] ? p[3][1] : 0, (p[3] ? p[3][2] : 0) - 0.16 * k]; };
    const lk = Object.assign({}, S.hour > 17 ? L.dusk : S.hour < 8 ? L.dawn : L.day, { sat: 0.80, fogD: 2100 }); S.look = lk;
    const start = S.gameCam(), W1 = { eye: S.pt(X - 74, Y + 96, 26), at: S.pt(X - 6, Y + 8, 14), fov: 36, look: { dof: 0.4, focus: 90 } };
    S.shot(4.6, (t, u) => S.glide(start, W1, u)); S.shot(5.4, (t, u) => ({ eye: S.pt(X - 74 + 10 * E(u), Y + 96 - 8 * E(u), 26 - 3 * u), at: S.pt(X - 6, Y + 8, 13), fov: 36 - 2 * u, look: { dof: 0.4, focus: 88 } }));
    // yerden: her yaz için bir çakıl
    S.shot(5.2, (t, u) => ({ eye: S.pt(X - 15 + 9 * E(u), Y + 23, 3.0), at: S.pt(X - 7 + 9 * E(u), Y + 11, 1.2), fov: 27, look: { dof: 1.6, focus: 14 } }));
    // yazı
    S.shot(7.6, (t, u) => ({ eye: S.pt(X + 2.2 - 1.6 * E(u), Y + 21 - 3.4 * E(u), 9.4), at: S.pt(X, Y - 1, 7.1), fov: 25, look: { dof: 1.2, focus: 21 - 3 * u } }));
    // yüzü
    S.shot(5.4, (t, u) => { const h = me.head; return { eye: [h[0] + 9, h[1] - 1.4, h[2] - 20 + 1.6 * u], at: [h[0], h[1] - 0.8, h[2]], fov: 23, look: { dof: 1.5, focus: 21 } }; });
    S.shot(5.0, (t, u) => { const A = { eye: S.pt(ST[0] - 12, ST[1] + 34, 27), at: S.pt(X, Y, 9), fov: 36, look: { dof: 0.4, focus: 52 } }; return S.glide(A, S.gameCam(), u); }, { enter() { S.noCam = true; P.x = ST[0]; P.y = ST[1]; P.ang = -Math.PI / 2; if (P.riding) P.dismount(); } });
    S.amb = { wind: 0.20, meadow: 0.045 }; for (let k = 0; k < 9; k++) S.cue(4.0 + k * 1.28, 'step_dirt', { vol: 0.35 - k * 0.012 }); S.cue(11, 'hawk', { vol: 0.12, rev: 1 }); S.cue(19, 'crow', { vol: 0.16, rev: 1 });
  });

  /* ================= ateşin başı ================= */
  /* iki kişi ateşin iki yanında, arkada oyuncunun kasabasının ışıkları */
  function fireStage(S, H, o = {}) {
    const x = H[0], y = H[1], C = ROADEV.CAMP; S.at = [x, y]; S.clear(x, y, 46); const f = S.add(new TaleProp(x, y, o.out ? 'ash' : 'fire')); if (o.out) f.warm = 0;
    const lx = x + C.LOG[0] - 4, ly = y + C.LOG[1], px = x + 15, py = y + 9; S.mesh((m, D) => { const z = S.z(lx - 2, ly); m.set({ bone: 0, mat: D.MAT.LOG || D.MAT.SOLID, flags: 0, wind: 0 }); m.tube([lx - 2, z + 1.9, ly - 9], [lx - 2.5, z + 1.9, ly + 9], 2.0, 1.8, D.C('#5a4330'), { seg: 10 }); m.tube([px + 3, z + 1.7, py - 7], [px + 2.4, z + 1.7, py + 7], 1.8, 1.7, D.C('#513c2b'), { seg: 10 }); });
    if (!o.out) { S.light(x, y, S.z(x, y) + 9, { r: 112, c: [1.0, 0.60, 0.28], k: 0.86 }); S.light(x + 2, y + 1, S.z(x, y) + 4, { r: 38, c: [1.0, 0.72, 0.40], k: 0.5 }); }
    return { x, y, lx, ly, px, py, f };
  }
  const seat = (S, a) => { a.n.state = 'sit'; };
  Film.taleKit = { pair, fireStage, stoneMesh, headstone, seat, myLook };   // hikâye filminin köprü sahneleri aynı parçalarla kurulur (tools/story-film)
  Film.add('ates', (S, o) => {
    const H = o.at, F = fireStage(S, H), T = G.tale; S.enter = 'black'; S.exit = 'game'; S.fadeIn = 2.2; S.hour = 22.6; S.look = Object.assign({}, NIGHT, { sat: 0.70 }); S.noCam = true; S.endHour = 5.6;   // son: şafak (js/tale.js taleEnded)
    const A = S.actor('A', STORY_CAST.silas, F.lx, F.ly, Math.atan2(F.y - F.ly, F.x - F.lx), { age: 66 }), B = S.actor('P', myLook(), F.px, F.py, Math.atan2(F.y - F.py, F.x - F.px), { age: G.age }); seat(S, A); seat(S, B);
    const hx = F.x + 26, hy = F.y - 62, kara = S.horse({ col: '#2e2620', mane: '#120e0c' }, hx, hy, 0.4), MY = [F.x + 66, F.y - 34, 2.7]; if (G.horse && !G.horse.dead) S.horse(G.horse.look, ...MY); let rise = null;
    let sat = 1e9, away = -9; const cup = A.act; A.act.look = (t) => (t < sat - 1.2 ? S.pt(F.x + 130, F.y + 60, 18) : t < away + 4 && t > away ? S.pt(F.x - 80, F.y + 60, 14) : t % 13 > 9.4 ? S.pt(F.x, F.y, 6) : B.head); B.act.look = (t) => (t % 11 > 8.6 ? S.pt(F.x, F.y, 6) : A.head); A.act.other = B; B.act.other = A;
    // oyuncu karanlıktan gelir, oturur
    B.fn = (b, t) => { const W0 = [F.x + 95, F.y + 70], k = sat > 1e8 ? 0 : Math.min(1, Math.max(0, t - sat) / 3.2), kk = k * k * (3 - 2 * k); b.x = W0[0] + (F.px - W0[0]) * kk; b.y = W0[1] + (F.py - W0[1]) * kk; const go = k < 1; if (rise) { const q = sub(t, rise.t + 0.5, rise.t + 2.2); b.n.state = 'idle'; b.x = F.px + (rise.x - F.px) * q; b.y = F.py + (rise.y - F.py) * q; b.ang = rise.ang; return; } b.n.state = go ? 'idle' : 'sit'; b.ang = go ? Math.atan2(F.py - W0[1], F.px - W0[0]) : Math.atan2(F.y - F.py, F.x - F.px); };
    const cams = pair(S, A, B, (p) => p, { side: 1, wide: 74 }), hS = () => A.head, hP = () => B.head, z = S.z(F.x, F.y);
    Object.assign(cams, {
      A1: (t) => ({ eye: [hS()[0] + 24 - 2.5 * slow(t), hS()[1] + 0.6, hS()[2] + 13], at: [hS()[0] + 0.4, hS()[1] - 1.2, hS()[2]], fov: 26, look: { dof: 1.2, focus: 27 } }), A2: (t) => ({ eye: [hS()[0] + 18.5 - 1.6 * slow(t), hS()[1] - 0.6, hS()[2] + 4.5], at: [hS()[0], hS()[1] - 0.8, hS()[2]], fov: 21, look: { dof: 1.4, focus: 19 } }),
      OA: (t) => {
        const p = hP(), q = hS(), dx = p[0] - q[0], dz = p[2] - q[2], l = Math.hypot(dx, dz) || 1; if (l < 60) { const ux = dx / l, uz = dz / l, k = 10.5 - 0.6 * slow(t); return { eye: [p[0] + ux * 15 - uz * k, p[1] + 2.8, p[2] + uz * 15 + ux * k], at: [q[0] + ux * 5 + uz * 4, q[1] - 2, q[2] + uz * 5 - ux * 4], fov: 32, look: { dof: 0.9, focus: l + 14 } }; }   // omzunun yanından: şapka Silas'ın yüzünü örtmez
        return { eye: [p[0] + dx / l * 30 + dz / l * 11, p[1] + 3, p[2] + dz / l * 30 - dx / l * 11], at: [q[0] + dz / l * 6, q[1] + 1, q[2] - dx / l * 6], fov: 24, look: { dof: 0.6, focus: l + 30 } };   // daha oturmamış: arkasında, uzaktan
      }, B1: (t) => ({ eye: [hP()[0] - 22 + 2 * slow(t), hP()[1] + 0.4, hP()[2] + 9], at: [hP()[0], hP()[1] - 1, hP()[2]], fov: 26, look: { dof: 1.25, focus: 24 } }),
      W: (t) => ({ eye: [F.x + 6 - 8 * slow(t, 16), z + 23, F.y + 78], at: [F.x, z + 11, F.y], fov: 40, look: { dof: 0.35, focus: 78 } }), BK: (t) => ({ eye: [hS()[0] - 27 + 2 * slow(t), hS()[1] + 5, hS()[2] - 12], at: [hS()[0] + 14, hS()[1] - 1.5, hS()[2] + 6], fov: 36, look: { dof: 0.6, focus: 34 } }),
      FR: (t) => ({ eye: [F.x + 13, z + 5.5, F.y + 16 - 2 * slow(t)], at: [F.x, z + 4.2, F.y], fov: 28, look: { dof: 1.5, focus: 20 } }),
    });
    S.shot(6.4, (t, u) => ({ eye: [F.x - 96 + 22 * E(u), z + 30 - 5 * E(u), F.y - 66 + 14 * E(u)], at: [F.x + 20, z + 13, F.y + 12], fov: 42 - 4 * E(u), look: { dof: 0.25, focus: 110 } }));
    S.dialog(TALE_TALK.ates(), {
      who: { S: 'A' }, names: false, cams, order: { S: ['A1', 'OA', 'A2'] }, askCam: 'B1', actCam: { twig: 'BK', away: 'A2', fire: 'FR' },
      acts: { back: () => {}, twig: (Z, t0) => { sat = t0 + 1.2; Audio_.cineSfx('step_dirt', { vol: 0.5, rate: 1.6 }); }, away: (Z, t0) => { away = t0; }, fire: () => {} },
      tail() {
        // şafak: iki kişi ateşin başında; aşağıda ışıklar söner, uzaktan tren düdüğü duyulur
        const t0 = S.dur, D = Object.assign({}, L.dawn, { sun: [98, 6], fogD: 2300, mtn: [0.045, 1.9, 0], cloud: 0.5 });
        S.shot(11.5, (t, u) => ({ eye: [F.x - 44 - 70 * E(u), z + 22 + 22 * E(u), F.y - 30 - 46 * E(u)], at: [F.x + 12, z + 13, F.y + 10], fov: 40, look: { dof: 0.3, focus: 70 + 60 * u } }), { cut: 'dip', dipD: 1.5, hour: 5.7, look: D, enter() { kara.hide = true; } });
        S.lines.push(Object.assign({ at: t0 + 4.2, t: t0 + 4.2, who: null, dir: {}, x: Tr('Günün sonunda geriye bir isim kalır.'), vt: Tr('Günün sonunda geriye bir isim kalır.'), text: Tr('Günün sonunda geriye bir isim kalır.'), env: null, d: 4.4 })); S.cues.push({ at: t0 + 1.6, name: 'bird', o: { vol: 0.4 } }, { at: t0 + 2.6, name: 'train_whistle', o: { vol: 0.12, rev: 1 } }, { at: t0 + 6.5, name: 'bird', o: { vol: 0.35 } });
        S.music = { start: 0, at: t0 + 1.0, from: 0, vol: 0.9, fade: 5 }; S.ambAt = (t) => (t > t0 ? { wind: 0.09, crickets: 0.015, meadow: 0.07, fire: 0.10 } : { wind: 0.07, crickets: 0.09, fire: 0.26 });
        S.shot(4.6, (t, u) => S.glide({ eye: [F.x - 114, z + 44, F.y - 76], at: [F.x + 12, z + 13, F.y + 10], fov: 40, look: { dof: 0.3, focus: 130 } }, S.gameCam(), u), { look: D, enter() {
          // oyuncu ayağa kalkar; oyun tam buradan sürer: aynı yer, aynı yön, atı aynı yerde
          const P = G.player, KP = Cinema.kit.P; P.x = F.px; P.y = F.py + 6; P.ang = Math.atan2(F.y - P.y, F.x - P.x); if (P.riding) P.dismount(); if (G.horse && !G.horse.dead) { G.horse.x = MY[0]; G.horse.y = MY[1]; G.horse.ang = MY[2]; }
          rise = { t: S.t, x: P.x, y: P.y, ang: P.ang }; B.act.base = (t) => KP.mix(KP.sit(t, 1), KP.stand(t, 1), sub(t, rise.t + 0.3, rise.t + 1.9)); B.act.look = (t) => (t < rise.t + 2.2 ? A.head : null);
        } });
      },
    });
    S.amb = { wind: 0.07, crickets: 0.09, fire: 0.26 }; S.cue(3.4, 'owl', { vol: 0.22, rev: 1 }); S.cue(24, 'coyote_howl', { vol: 0.12, rev: 1 });
  });

  /* ================= bir kış sabahı ================= */
  Film.add('sonkis', (S, o) => {
    const H = o.at, F = fireStage(S, H, { out: 1 }), P = G.player; S.enter = 'game'; S.exit = 'game'; S.hour = 7.2; S.look = Object.assign({}, L.dawn, { sat: 0.66, sun: [112, 9], fogD: 1300 });
    const A = S.actor('A', STORY_CAST.silas, F.lx, F.ly, Math.atan2(F.y - F.ly, F.x - F.lx), { age: 68 }); seat(S, A); A.act.eyesShut = 1; A.act.blink = 0; A.act.look = () => S.pt(F.x, F.y, 2); A.act.pose = (p) => { p[2] = [0.05, 0, -0.22]; p[3] = [0.12, 0, -0.42]; }; S.add(new TaleProp(F.x - 12, F.y + 10, 'cupdown'));
    const W0 = [F.x + 90, F.y + 84], B = S.actor('P', myLook(), W0[0], W0[1], 0, { age: G.age, fn(b, t) { const k = sub(t, 3.4, 11); b.x = W0[0] + (F.x + 24 - W0[0]) * k; b.y = W0[1] + (F.y + 26 - W0[1]) * k; b.ang = Math.atan2(F.ly - W0[1], F.lx - W0[0]); } }); B.act.look = () => A.head;
    const z = S.z(F.x, F.y), st = S.gameCam(), W1 = { eye: [F.x + 70, z + 30, F.y + 104], at: [F.x, z + 9, F.y], fov: 36, look: { dof: 0.35, focus: 120 } };
    S.shot(4.4, (t, u) => S.glide(st, W1, u)); S.shot(5.6, (t, u) => ({ eye: [F.x + 12 - 5 * E(u), z + 4.2, F.y + 27 - 3 * u], at: [F.x - 8, z + 1.4, F.y + 11], fov: 27, look: { dof: 1.5, focus: 26 } }));
    S.shot(6.0, (t, u) => { const h = A.head; return { eye: [h[0] + 27 - 3 * u, h[1] + 1, h[2] + 17], at: [h[0], h[1] - 1.5, h[2]], fov: 26, look: { dof: 1.2, focus: 30 } }; }); S.shot(4.4, (t, u) => { const h = B.head; return { eye: [h[0] - 20, h[1] - 0.6, h[2] - 9], at: [h[0], h[1] - 0.9, h[2]], fov: 24, look: { dof: 1.4, focus: 22 } }; });
    S.shot(4.6, (t, u) => S.glide({ eye: [F.x + 40, z + 34, F.y + 86], at: [F.x, z + 8, F.y], fov: 38, look: { dof: 0.3, focus: 96 } }, S.gameCam(), u), { enter() { S.noCam = true; if (P.riding) P.dismount(); P.x = F.x + 24; P.y = F.y + 26; P.ang = B.ang; A.raw = true; A.n.state = 'dead'; A.n.dead = true; A.n.deadT = 0; A.ang = 0; } });   // onu yere yatırmıştır: oyun da böyle bulur
    S.amb = { wind: 0.24 }; for (let k = 0; k < 6; k++) S.cue(4.4 + k * 1.15, 'step_dirt', { vol: 0.3 - k * 0.02 }); S.cue(14, 'crow', { vol: 0.14, rev: 1 });
  });

  /* ================= oyuncunun cenazesi (Tek Hayat, finalden önce) ================= */
  Film.add('cenaze', (S, o) => {
    const [X, Y] = o.at, K = Cinema.kit.P, M4 = D3.M4, C = STORY_CAST.silas; S.at = [X - 40, Y + 10]; S.radius = 900; S.enter = 'black'; S.exit = 'black'; S.fadeIn = 1.3; S.fadeOut = 1.5; S.hour = 17.6; S.wx = { type: 'clear', i: 0, cloud: 0.55 };
    S.look = Object.assign({}, L.dusk, { sat: 0.66, fogD: 1500, cloud: 0.8, rays: 0.15 }); S.clear(X, Y + 10, 34); const face = (x, y) => Math.atan2(Y + 12 - y, X - x);
    S.mesh((m, D) => { const w = headstone(S, m, D, X, Y); w(G.player.name, 9.2, 4.8, 1.75); w(`${START_YEAR - START_AGE} – ${G.year}`, 6.8, 3.6, 1.25); });
    // çukur, yanında çıkan toprak, üstünde tabut; herkes gidince yerinde taze toprak
    const pit = S.add(new TaleProp(X, Y + 13, 'cukur')), box = S.add(new TownProp(X, Y + 13, 'coffin', { ang: Math.PI / 2 }));
    const at = [[-15, 2], [-17, 12], [-15, 23], [11, -4], [-24, 7], [-23, 19], [16, 24]]; o.folk.slice(0, 7).forEach((f, i) => { const [dx, dy] = at[i], a = S.actor('F' + i, Object.assign({}, f.look, f.kid ? {} : { coat: '#24211f' }), X + dx, Y + dy, face(X + dx, Y + dy), { age: f.age || 40, scale: f.kid ? 0.72 : 1, headK: f.kid ? 1.12 : 0, headY: f.kid ? -0.5 : 0 }); a.act.look = () => S.pt(X, Y + 13, 4); a.act.arms = 'hang'; a.act.pose = (p) => { p[3] = [0, 0, -0.2]; }; });
    const pr = S.actor('R', { sex: 'm', skin: '#caa080', hair: '#8c867c', hairStyle: 6, beard: 2, beardLen: 0.5, hat: 'none', hatCol: '#1a1614', coat: '#1c1a1a', shirt: '#e6e1d6', pants: '#1c1a1a', eyes: '#5d6a74', coatLen: 0.9 }, X - 9, Y - 7, face(X - 9, Y - 7), { age: 58 }); pr.act.look = () => S.pt(X, Y + 13, 4); pr.act.pose = (p) => { p[3] = [0, 0, -0.16]; };
    // Silas: kalabalıktan uzakta, atının yanında
    const sx = X - 104, sy = Y + 15, sa = Math.atan2(Y + 11 - sy, X - sx), side = (o, f, h, s) => [o.x + Math.cos(o.ang) * f - Math.sin(o.ang) * s, S.z(o.x, o.y) + h, o.y + Math.sin(o.ang) * f + Math.cos(o.ang) * s]; S.clear(sx, sy, 30);
    const hp = side({ x: sx, y: sy, ang: sa }, -30, 0, 21), kara = S.horse({ col: '#2e2620', mane: '#120e0c' }, hp[0], hp[2], sa + 0.55);
    const A = S.actor('S', C, sx, sy, sa, { age: 66 }); A.act.look = () => S.pt(X, Y + 13, 8); A.act.arms = 'hang';
    // aynı kişi, şapkası elinde; sonra taşın başında diz çökmüş, avucunda bir çakıl
    const T1 = 4.8, T2 = 3.2, T3 = 5.6, t3 = T1 + T2, z = S.z(X, Y), top = [X - 2.5, z + 13.2, Y - 2.2]; let down = false;
    const B = S.actor('A', Object.assign({}, C, { hat: 'none' }), sx, sy, sa, { age: 66 }), fr = (f, h, s) => side(B, f, h, s), put = () => sub(S.t, t3 + 1.0, t3 + 2.3), set = () => S.t > t3 + 2.45; B.n.hide = true;
    const hand = () => { const w = put(), a = fr(5.2, 11.5, 3.2), k = sub(S.t, t3 + 2.7, t3 + 3.6), b = [top[0] - 1.6 * k, top[1] + 1.5 - 1.2 * k, top[2] + 0.5 * k]; return a.map((v, i) => v + (b[i] - v) * w + (i === 1 ? Math.sin(w * Math.PI) * 1.6 : 0)); };
    B.props = [
      { mesh: D3.meshFor('film|sapkaSilas', () => D3.hatMesh(C.hat, C.hatCol)), on: () => true, at: () => { const p = down ? fr(1.6, 8.2, -4.7) : fr(5.0, 9.6, 0); return M4.mul(M4.translate(p[0], p[1], p[2]), M4.mul(M4.rotY(-B.ang), M4.rotZ(-1.25))); } },
      { mesh: D3.meshFor('film|cakil', () => { const m = new D3.Mesh(120); m.set({ bone: 0, mat: D3.MAT.STONE, flags: 0, wind: 0 }); m.ell(0, 0, 0, 0.85, 0.5, 0.7, D3.C('#c2bcae'), { nu: 10, nv: 6 }); return m; }), on: () => down, at: () => { const h = hand(), p = set() ? [top[0], top[1] + 0.05, top[2]] : [h[0], h[1] - 0.75, h[2]]; return M4.translate(p[0], p[1], p[2]); } },
    ];
    B.act.reach = () => (down ? [{ side: 1, w: 1, p: hand() }, { side: -1, w: 1, p: fr(2.2, 9.4, -4.2) }] : [{ side: 1, w: 1, p: fr(4.6, 10.9, 3.3) }, { side: -1, w: 1, p: fr(4.6, 10.9, -3.3) }]);
    B.act.look = (t) => (down ? (t < t3 + 2.6 ? top : [X + 0.5, z + 8.4, Y - 1]) : t < 6.0 ? S.pt(X, Y + 13, 6) : fr(14, 3, 0)); B.act.brow = -0.5; B.act.blink = 0.34;
    B.act.pose = (p, t) => { const k = down ? 0.25 + 0.75 * sub(t, t3 + 3.2, t3 + 4.4) : sub(t, 5.3, 7.2); if (!down) p[2] = [0, 0, (p[2] ? p[2][2] : 0) - 0.07 * k]; p[3] = [p[3] ? p[3][0] : 0, p[3] ? p[3][1] : 0, (p[3] ? p[3][2] : 0) - 0.24 * k]; B.act.blink = down ? 0.34 : 0.34 + 0.66 * sub(t, 6.9, 7.3); };
    // tabutun başı; netlik yavaşça uzaktaki yabancıya kayar
    S.shot(T1, (t, u) => ({ eye: [X + 66 - 12 * E(u), z + 21 - 2 * u, Y + 56 - 9 * E(u)], at: [X - 16 - 20 * E(u), z + 12.5, Y + 5 - 1 * E(u)], fov: 33 - 3 * E(u), look: { dof: 1.1, focus: 76 + 86 * E(cl((u - 0.36) / 0.36, 0, 1)) } }), { mow: [[X, Y + 12, 15]] });
    S.shot(T2, (t, u) => { const h = [sx, S.z(sx, sy) + 21.5, sy], c = Math.cos(sa), s = Math.sin(sa), d = 29 - 3.5 * E(u); return { eye: [h[0] + c * d - s * 9, h[1] - 2.2, h[2] + s * d + c * 9], at: [h[0], h[1] - 3.2, h[2]], fov: 27, look: { dof: 1.25, focus: d + 1, exposure: 1.12 } }; }, { enter() { A.n.hide = true; B.n.hide = false; } });
    // herkes gitmiş: taşın önünde diz çöker, üstüne bir çakıl bırakır
    const kx = X - 9.4, ky = Y + 2.2, ka = Math.atan2(top[2] - ky, top[0] - kx);
    S.shot(T3, (t, u) => ({ eye: [X + 21 - 3 * E(u), z + 11.5, Y + 42 - 6 * E(u)], at: [X - 5.2, z + 9.4, Y + 1], fov: 31 - 2 * E(u), look: { dof: 0.9, focus: 49 - 7 * E(u) } }), { cut: 'dip', dipD: 0.55, hour: 18.7, mow: [[X, Y + 12, 17]], enter() {
      for (const a of S.actors) if (a !== B) a.n.hide = true; box.hide = pit.hide = true; G.ents.push(S.add(new TaleProp(X, Y + 13, 'toprak'))); down = true; B.x = B.n.x = kx; B.y = B.n.y = ky; B.ang = ka; kara.x = X - 78; kara.y = Y - 40; kara.ang = 0.5;
      B.act.base = () => { const p = K.kneel(); p[2] = [0, 0, -0.1 - 0.16 * put()]; return p; };
    } });
    S.line(1.5, null, TALE_GRAVE.yola(), { dir: {} }); S.line(t3 + 2.5, 'A', TALE_GRAVE.el(), { dir: { gest: 0 } });
    S.amb = { wind: 0.20, meadow: 0.02 }; S.cue(0.25, 'church_bell', { vol: 0.26, rev: 1 }); S.cue(3.6, 'church_bell', { vol: 0.2, rev: 1 }); S.cue(T1 + 1.2, 'crow', { vol: 0.13, rev: 1 }); S.cue(t3 + 0.2, 'cloth', { vol: 0.25 }); S.music = { at: 0.6, from: 0, vol: 0.45, fade: 3 };
  });
})();
