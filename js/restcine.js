'use strict';
/* ==========================================================
   FRONTIER'S END — oturup beklemek (G nesnesine eklenir)
   "Otur ve Bekle" ekranı karartmaz: oyuncu oturduğu yere gerçekten oturur, 4-5 saniyelik üç çekimlik bir film oynar
   (js/film.js 'otur'), saat bu arada ilerler: ışık, güneş ve gölgeler çekimden çekime değişir. Film oturulan yere göredir:
     ev      kendi evin, malikanen, bir ev: elinde fincan, ocağın ışığı
     lobi    otel lobisi: arkada görevli, geçen bir konuk
     salon   saloon, kantin, fırın: masada bardak, karşı masada biri
     sokak   kasabadaki bank: yoldan geçenler, bir atlı; gölge yolu süpürür
     kir     kasabanın dışındaki bank, tren istasyonu, kır
     ates    kamp ateşinin başı
   Bitince oyuncu oturur hâlde kalır; yürüyünce ya da Kalk deyince kalkar. Film oynatılamıyorsa (2B çizim yok, ekran kartı
   yetmiyor, sınama) yalnız kısa bir karartma olur, oyuncu yine oturur.
   ========================================================== */

const RestSystems = {
  /* Oyuncunun yanındaki oturulacak yer: { x, y, ang, chair, lift, k: filmin türü, b } (yoksa null). chair: sandalye yüksekliği,
     değilse yerde oturur */
  restSpot() {
    const P = this.player, W = this.world, b = this.insideB, tx = P.x >> 4, ty = P.y >> 4;
    let best = null;
    const add = (x, y, ang, o = {}) => { const d = dist(P.x, P.y, x, y); if (!best || d < best.d) best = Object.assign({ x, y, ang, d, chair: true }, o); };
    // kamp ateşi: yanında yerde
    if (!b && this.campLit() && dist(P.x, P.y, this.camp.x, this.camp.y) < 60) { const a = Math.atan2(P.y - this.camp.y, P.x - this.camp.x); return { x: this.camp.x + Math.cos(a) * 21, y: this.camp.y + Math.sin(a) * 17, ang: a + Math.PI, chair: false, k: 'ates', b: null, fire: [this.camp.x, this.camp.y] }; }
    for (let y = ty - 3; y <= ty + 3; y++) for (let x = tx - 3; x <= tx + 3; x++) {
      if (!W.inb(x, y)) continue;
      const o = W.obj[y * WW + x], cx = x * TS + 8, cy = y * TS + 8, r = b && b.plan && b.plan.rot ? b.plan.rot[(x - b.x) + ',' + (y - b.y)] || 0 : 0, [fx, fy] = heTurn(0, 1, r), a = Math.atan2(fy, fx);
      if (b ? W.buildingAtPx(cx, cy) !== b : W.indoorPx(cx, cy)) continue;
      if (o === O.BENCH) add(cx, cy + 1, Math.PI / 2);
      else if (o === O.SOFA || o === O.ARMCHAIR) add(cx + fx, cy + fy, a, { lift: 1.3 });
      else if (o === O.CHAIR) { const up = b && [W.obj[(y - 1) * WW + x], W.obj[(y - 1) * WW + x - 1]].includes(O.DESK); add(cx, cy, up && !r ? -Math.PI / 2 : a); }
      else if (b && (o === O.TABLE || o === O.CARDTABLE)) for (const s of [-1, 1]) {   // masanın iki yanındaki sandalyeler (js/scene3d.js furnItem)
        const lx = x - b.x + s, ly = y - b.y; if (r || lx < 1 || lx > b.w - 2 || W.obj[y * WW + x + s] || (lx === b.w >> 1 && ly >= b.h - 3)) continue;
        add(cx + s * 11, cy, s < 0 ? 0 : Math.PI, { table: [cx, cy] });
      }
    }
    if (!best || best.d > 46) return null;
    best.b = b || null;
    const t = W.townAt(best.x, best.y, 4), y = b && b.type;
    best.k = b ? (y === 'hotel' ? 'lobi' : ['saloon', 'cantina', 'bakery', 'gambling', 'club', 'station', 'general'].includes(y) ? 'salon' : 'ev') : t && !t.ghost ? 'sokak' : 'kir';
    return best;
  },
  /* Oturt: sandalye, bank, kanepe ya da ateşin başı. ev.rest: kalkınca eski yerine döner (js/roadevents.js campStand) */
  restSit(s) {
    const P = this.player, ev = { rest: true, x0: P.x, y0: P.y, spot: s };
    P.vx = P.vy = P.mv = 0; P.aiming = P.crouch = false; P.x = s.x; P.y = s.y; P.ang = s.ang;
    P.sitAt = { x: s.x, y: s.y, ang: s.ang, ev, chair: s.chair, lift: s.lift || 0 };
    UI.curInteract = null;
    return ev;
  },
  restStand(ev) {
    const P = this.player; ev.gone = true;
    if (P.sitAt && P.sitAt.ev === ev) P.sitAt = null;
    if (!P.dead && dist2(P.x, P.y, ev.x0, ev.y0) < 80 * 80) { P.x = ev.x0; P.y = ev.y0; }
    if (this.world.blocked(P.x, P.y, P.r - 0.5)) { const f = this.spiralFree(P.x, P.y, 80, (x, y) => !this.world.blocked(x, y, P.r) && !!this.world.indoorPx(x, y) === !!this.insideB ? [x, y] : null); if (f) { P.x = f[0]; P.y = f[1]; } }
  },
  /* Otur ve bekle: saatler önce geçer (tehlikede erken biter), film geçen saati gösterir */
  restWait(hours) {
    const P = this.player;
    if (P.riding || P.carry || P.dead) return;
    const sat = P.sitAt && P.sitAt.ev && P.sitAt.ev.spot, s = sat || this.restSpot(), h0 = this.clock;   // sat: zaten oturuyordu, beklemeyi uzatıyor
    const ok = !!s && (sat || !P.sitAt) && typeof Film !== 'undefined' && Film.has('otur') && Film.can();
    if (!ok) { if (s && !P.sitAt) this.restSit(s); this.passTime(hours); return; }
    if (!sat) this.restSit(s);
    const crowd = this._warmC || this.restCrowd(s), why = this.passHours(hours), done = (this.clock - h0) / 60;
    if (this.state !== 'play') return;
    if (why || done < 0.4) { UI.fade(() => {}, why ? Tr('Beklemeyi bıraktın...') : Tr`${hours} saat geçti...`); if (why) UI.help(Tr`Beklemeyi bıraktın. ${why}`, 8); return; }
    const hr = Math.max(1, Math.round(done)), H0 = (h0 / 60) % 24, end = () => { this.cine = false; this.camSnap && !P.sitAt && this.camSnap(); };
    this.cine = true; Bubbles.clear();
    Film.play('otur', { s, h0: H0, h1: H0 + done, txt: Tr`${hr} saat sonra`, crowd, sat: !!sat }).then((r) => { end(); if (r === false) UI.fade(() => {}, Tr`${hr} saat geçti...`); }, end);
  },
  /* Filmde görünecekler: çevredeki gerçek kişilerin görünüşleri (yoksa kasabalı) */
  restCrowd(s) {
    const L = this.ents.filter(e => e.kind === 'npc' && !e.dead && !e.remove && !e.hide && !e.hostile && !e.child && dist2(e.x, e.y, s.x, s.y) < 420 * 420).sort((a, b) => dist2(a.x, a.y, s.x, s.y) - dist2(b.x, b.y, s.x, s.y));
    const keep = s.b && s.b.staffNpc && !s.b.staffNpc.dead ? s.b.staffNpc : null;
    return { keeper: keep && { look: keep.look, x: keep.x, y: keep.y }, looks: L.filter(e => e !== keep && e.look).slice(0, 4).map(e => e.look) };
  },
  /* Beklemeden önce filmin geçeceği yer hazırlanır (pencere açıkken arka planda): başlarken beklenmez */
  restWarm(ms = 12) {
    if (typeof Film === 'undefined' || !Film.has('otur') || Film.on) return true;
    const P = this.player, sat = P.sitAt && P.sitAt.ev && P.sitAt.ev.spot, s = sat || this.restSpot(), h = (this.clock / 60) % 24; if (!s) return true;
    return Film.warm('otur', { s, h0: h, h1: h + 3, txt: '', crowd: this._warmC || (this._warmC = this.restCrowd(s)), sat: !!sat }, ms, [s.x, s.y, Math.round(s.ang * 9), this.day].join());
  },
};

if (typeof Film !== 'undefined') (() => {
  const E = Film.ease, L = FILM_LIGHT, cl = (v, a, b) => Math.max(a, Math.min(b, v)), sub = (t, a, b) => E((t - a) / (b - a));
  const NIGHT = Object.assign({}, L.night, { sat: 0.80, fogD: 1700, cloud: 0.3 });
  const ROOM = { cloud: 0.3, fogD: 2600, bloom: 0.14, thr: 1.05, rays: 0, exposure: 1.30, sat: 0.94, con: 1.04, motes: 0.25 };
  /* saate göre ışık: güneş doğudan batıya yürür, gece ay */
  function lightAt(h, room) {
    h = ((h % 24) + 24) % 24;
    const night = h < 5.4 || h > 20.2, base = night ? NIGHT : h < 7.6 ? L.dawn : h > 17.4 ? L.dusk : L.day, k = cl((h - 5.4) / 14.8, 0, 1);
    const sun = night ? [150, 26] : [70 + 220 * k, 7 + 46 * Math.sin(Math.PI * k)];
    if (!room) return Object.assign({}, base, { sun });
    const env = night ? Object.assign({}, L.night.env, { ambK: 0.17 }) : { sunCol: h < 7.6 || h > 17.4 ? [1.0, 0.70, 0.42] : [1.0, 0.90, 0.74], sunK: 1.05, ambK: 0.16, sky: [0.74, 0.76, 0.86], ground: [0.62, 0.50, 0.38], nightMul: 1, night: false };
    return Object.assign({}, base, ROOM, { env, sun, exposure: night ? 1.24 : 1.30 });
  }
  Film.lightAt = lightAt;   // yolculuk filmi de aynı ışıkla (js/tripcine.js)
  Film.add('otur', (S, o) => {
    const s = o.s, P = G.player, W = G.world, b = s.b, k = s.k, look = Object.assign({}, P.lookNow ? P.lookNow() : P.look, { gun: false, backGun: false, hat: b && k !== 'salon' ? 'none' : (P.lookNow ? P.lookNow() : P.look).hat });
    const X = s.x, Y = s.y, ax = Math.cos(s.ang), ay = Math.sin(s.ang), rx = -ay, ry = ax, z = (b ? 0 : S.z(X, Y)), hm = o.h0 + (o.h1 - o.h0) * 0.55;
    S.enter = 'game'; S.exit = 'game'; S.at = [X, Y]; S.places[0].radius = 560; S.radius = 560; S.inB = b; S.hour = ((o.h0 % 24) + 24) % 24; S.endHour = ((o.h1 % 24) + 24) % 24; S.look = lightAt(o.h0, b);
    // kamera odanın içinde kalır; koltuğun önü duvarsa kare yandan kurulur (wall: önündeki boşluk)
    const x0 = b ? b.x * 16 + 8 : -1e9, x1 = b ? (b.x + b.w) * 16 - 8 : 1e9, y0 = b ? b.y * 16 + 15 : -1e9, y1 = b ? (b.y + b.h) * 16 - 8 : 1e9;
    const wall = b ? Math.min(ax > 0.5 ? x1 - X : ax < -0.5 ? X - x0 : 1e9, ay > 0.5 ? y1 - Y : ay < -0.5 ? Y - y0 : 1e9) : 1e9;
    const LOW = [O.TABLE, O.CARDTABLE, O.CHAIR, O.SOFA, O.ARMCHAIR, O.BENCH, O.BED, O.STOOL, O.COUNTER, O.BAR, O.DESK];
    const sight = (e, h) => { let n = 0; for (let i = 0; i < 12; i++) { const u = i / 12, x = e[0] + (h[0] - e[0]) * u, y = e[2] + (h[2] - e[2]) * u; if (Math.hypot(h[0] - x, h[2] - y) < 9) break; const c = W.buildingAtPx(x, y); if (b ? c !== b || W.solid[(y >> 4) * WW + (x >> 4)] && !LOW.includes(W.obj[(y >> 4) * WW + (x >> 4)]) : !!c || W.solid[(y >> 4) * WW + (x >> 4)] && W.obj[(y >> 4) * WW + (x >> 4)] !== O.BENCH) n++; else if (!b && W.obj[(y >> 4) * WW + (x >> 4)] === O.BUSH) n += 0.7; } return n; };
    const at = (f, r, h) => { const x = cl(X + ax * f + rx * r, x0, x1), y = cl(Y + ay * f + ry * r, y0, y1); return [x, b ? z + h : Math.max(z + h, S.z(x, y) + Math.min(h, 13)), y]; };
    // oyuncu: ayakta bir an durur, oturur (kalça iner); sonra soluk alır, çevreye bakar
    const SIT = 0.9, me = S.actor('P', look, X, Y, s.ang, { age: G.age, fn(a, t) { const q = !o.sat && t < SIT * 0.45; a.n.state = q ? 'idle' : 'sit'; a.x = X + (q && s.chair ? ax * 3 : 0); a.y = Y + (q && s.chair ? ay * 3 : 0); } });
    if (!s.chair) me.n.camp = true; if (s.lift) me.root = (root) => { if (me.n.state === 'sit') root[13] += s.lift; };
    const drink = k === 'ev' || k === 'salon', T1 = 1.75, T2 = 1.45, T3 = 1.75;
    if (k === 'ates') me.act.arms = 'fire'; else me.act.arms = drink ? 'cup' : 'lap';
    if (drink) S.prop(me, 'fincan', (m, D) => { m.cyl(0, 0, 0, 0.75, 1.5, D.C(k === 'ev' ? '#d8d0c0' : '#a9b4b8'), { seg: 10, r2: 0.9, topCol: D.C(k === 'ev' ? '#3a2214' : '#a8641e') }); m.tube([0.85, 0.4, 0], [0.85, 1.1, 0], 0.16, 0.16, D.C('#d8d0c0'), { seg: 5 }); }, { on: (t) => t > SIT, at: (B) => { const M = D3.M4, h = M.xform(B.subarray(112, 128), D3.HAND_R); return M.mul(M.translate(h[0], h[1] - 0.4, h[2]), M.ident()); } });
    const far = [X + ax * 90, z + 18, Y + ay * 90], glance = (t) => { const w = Math.sin(t * 0.9 + 1) * 22; return [far[0] + rx * w, far[1] - 5, far[2] + ry * w]; };
    me.act.look = (t) => k === 'ates' ? (t < SIT ? null : [s.fire[0] + ax * 30, z + 11, s.fire[1] + ay * 30]) : t < SIT ? null : glance(t);
    me.act.pose = (p, t) => { const q = sub(t, SIT, SIT + 0.9), br = Math.sin(t * 2.2) * 0.012; p[2] = [p[2] ? p[2][0] : 0, p[2] ? p[2][1] : 0, (p[2] ? p[2][2] : 0) + (s.chair ? 0.10 : -0.10) * q + br]; };   // sırtını yaslar
    // çevre: görevli, konuklar, yoldan geçenler, bir atlı
    const C = o.crowd || { looks: [] }, R = new RNG(Math.floor(o.h0 * 60) + (X | 0)), lookN = (i) => C.looks[i] || randomLook(R.chance(0.45) ? 'f' : 'm', new RNG(900 + i * 37 + (Y | 0)));
    const walker = (i, a, c, t0, d) => { const n = S.actor('Y' + i, lookN(i), a[0], a[1], Math.atan2(c[1] - a[1], c[0] - a[0]), { fn(q, t) { const u = (t - t0) / d; q.x = a[0] + (c[0] - a[0]) * u; q.y = a[1] + (c[1] - a[1]) * u; } }); return n; };
    const open = (x, y) => (b ? W.buildingAtPx(x, y) === b : !W.indoorPx(x, y)) && !W.blocked(x, y, 5);
    if (b && C.keeper && dist2(C.keeper.x, C.keeper.y, X, Y) > 24 * 24) { const n = S.actor('K', C.keeper.look, C.keeper.x, C.keeper.y, Math.PI / 2); n.act.look = (t) => (t % 5 > 3 ? me.head : null); }
    if (b && (k === 'lobi' || k === 'salon')) {   // kapıdan girip tezgâha yürüyen bir konuk: ikinci çekimde arkada
      const dx = b.door.x, y2 = (b.y + b.h) * 16 - 12, q = C.keeper || { x: (b.x + b.w / 2) * 16, y: b.y * 16 + 30 }, e = [dx + (q.x - dx) * 0.7, Math.min(y2 - 30, q.y + 34)]; if (open(dx, y2 - 8) && open(e[0], e[1])) walker(0, [dx, y2], e, T1 - 0.9, 3.6);
    }
    if (!b && k === 'sokak') { for (let i = 0; i < 3; i++) { const f = 62 + i * 15, dir = i % 2 ? 1 : -1, a = [X + ax * f - rx * 74 * dir, Y + ay * f - ry * 74 * dir], c = [X + ax * f + rx * 74 * dir, Y + ay * f + ry * 74 * dir]; if (open(...a) || open((a[0] + c[0]) / 2, (a[1] + c[1]) / 2)) walker(i, a, c, -0.6 + i * 0.7, 5.2 + i * 0.5); } }
    if (!b && k !== 'ates') { const f = 122, h = S.horse({ col: '#6b4a2e', mane: '#22160e' }, X + ax * f + rx * 130, Y + ay * f + ry * 130, Math.atan2(-ry, -rx), (q, t) => { const u = (t - 0.6) / 5; q.x = X + ax * f + rx * (130 - 260 * u); q.y = Y + ay * f + ry * (130 - 260 * u); }); void h; }
    if (k === 'ates') { S.add(new TaleProp(s.fire[0], s.fire[1], 'fire')); S.light(s.fire[0], s.fire[1], z + 9, { r: 115, c: [1.0, 0.60, 0.28], k: 0.9 }); if (G.horse && !G.horse.dead) S.horse(G.horse.look, X - ax * 30 + rx * 44, Y - ay * 30 + ry * 44, s.ang + 0.5); }
    if (b) {   // odanın ışığı: ocak ya da lamba; gece belirgin, gündüz yumuşak
      let hx = (b.x + b.w / 2) * 16, hy = b.y * 16 + 26, fire = false; for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) { const q = W.obj[y * WW + x]; if (q === O.STOVE || q === O.FIREPLACE) { hx = x * 16 + 8; hy = y * 16 + 14; fire = true; } }
      const nt = S.hour < 6 || S.hour > 18.5 || S.endHour < 6 || S.endHour > 18.5; S.light(hx, hy, z + (fire ? 9 : 30), { r: 120, c: [1.0, 0.64, 0.32], k: nt ? 1.2 : 0.55, flick: fire ? 1 : 0 }); S.light(cl(X + ax * 26, x0 + 6, x1 - 6), cl(Y + ay * 26 + 10, y0, y1), z + 32, { r: 95, c: nt ? [1.0, 0.70, 0.42] : [1.0, 0.92, 0.78], k: nt ? 1.0 : 0.8, flick: 0 });
    }
    // çekimler. Kameranın yanı: açık taraf; içeride odanın ortasına bakan, araya dolap ya da duvar girmeyen taraf
    let sd = 1; const clear = (q) => { let n = 0; for (let i = 1; i <= 6; i++) { const e = at(30 * i / 6 + 8, q * 34 * i / 6, 0); if (open(e[0], e[2])) n++; } return n; };
    if (b) sd = Math.sign(((b.x + b.w / 2) * 16 - X) * rx + ((b.y + b.h / 2) * 16 - Y) * ry) || 1; else sd = clear(1) >= clear(-1) ? 1 : -1;
    const near = wall < 44, fm = (f) => Math.min(f, wall - 1), H = [X, z + 14, Y];
    // istenen yer görülmüyorsa önce öbür yan, sonra daha yakını
    const pick = (f, r, h) => { let best = null; for (const q of [1, 0.82, 0.64, 0.5]) for (const w of [sd, -sd]) { const e = at(fm(f) * Math.max(q, 0.7), w * r * q, h), n = sight(e, H) + (w === sd ? 0 : 0.4) + (1 - q) * 1.5; if (!best || n < best.n - 1e-6) best = { e, n, w }; } return best; };
    const A1 = near ? pick(26, 46, 20) : pick(46, 27, 23); sd = A1.w;
    let g0 = null; const mow = (e) => b ? null : [[e[0], e[2], 30], [e[0] + (X - e[0]) * 0.4, e[2] + (Y - e[2]) * 0.4, 26]];   // kameranın önündeki ot yatar
    // 1: oturuşu. Dışarıda oyunun kamerasından iner; içeride (çatı kesilmez) oyunun görüntüsü çekime erir, kamera ağır ağır yaklaşır
    const W1 = { eye: A1.e, at: at(2, 0, near ? 14.5 : b ? 13 : 10.5), fov: b ? 40 : 36, look: { dof: 0.5, focus: 54 } };
    S.shot(T1, (t, u) => b ? { eye: [0, 1, 2].map(i => W1.eye[i] + (W1.at[i] - W1.eye[i]) * 0.10 * E(u)), at: W1.at, fov: (near ? 48 : 42) - 2 * u, look: W1.look } : S.glide(g0 = g0 || S.gameCam(), W1, Math.min(1, u * 1.04)), { look: lightAt(o.h0, b), mow: mow(W1.eye) });
    // 2: ayrıntı. Işık bu çekimde yürür (zaman geçer). Sokakta omuz üstünden yol; lobide ve salonda yüzünün yanından tezgâh ve gelen konuk;
    // evde fincan ve eller, kampta ateşe uzanan eller
    const slide = (t) => lightAt(o.h0 + (o.h1 - o.h0) * (0.25 + 0.5 * t / T2), b), hh = { hour: ((hm % 24) + 24) % 24 };
    const K = b && (k === 'lobi' || k === 'salon') ? (C.keeper ? [C.keeper.x, C.keeper.y] : [(b.x + b.w / 2) * 16, b.y * 16 + 30]) : null, kd = K ? Math.hypot(K[0] - X, K[1] - Y) : 0, kx = K ? (K[0] - X) / kd : 0, ky = K ? (K[1] - Y) / kd : 0;
    let O2 = null; if (K && kd > 44) for (const w of [1, -1]) { const e = [cl(X - kx * 21 - ky * 11 * w, x0, x1), z + 19, cl(Y - ky * 21 + kx * 11 * w, y0, y1)], n = sight(e, [K[0], 0, K[1]]) + (Math.hypot(e[0] - X, e[2] - Y) < 13 ? 3 : 0); if (!O2 || n < O2.n) O2 = { e, n }; }
    if (k === 'sokak' || k === 'kir') S.shot(T2, (t, u) => ({ eye: at(-17, sd * (12 - 3 * u), 21), at: at(60, -sd * 6, 9), fov: 40, look: Object.assign(slide(t), { dof: 0.7, focus: 92 }) }), hh);
    else if (O2 && O2.n < 3) S.shot(T2, (t, u) => ({ eye: [O2.e[0] + kx * 2 * u, O2.e[1], O2.e[2] + ky * 2 * u], at: [K[0], z + 15, K[1]], fov: 46, look: Object.assign(slide(t), { dof: 0.8, focus: kd * 0.9 }) }), hh);
    else S.shot(T2, (t, u) => { const h = me.head, f = Math.min(17, wall - 1); const c = k === 'ates' ? 8 : 3.5; return { eye: at(f - 2 * u, -sd * (13 + (17 - f) * 0.7 + (c - 3.5) * 1.6), k === 'ates' ? 9 : 12.5), at: [h[0] + ax * c, z + (k === 'ates' ? 7.4 : 10.4), h[2] + ay * c], fov: 32, look: Object.assign(slide(t), { dof: 1.2, focus: 19 }) }; }, Object.assign({ mow: mow(at(17, -sd * 13, 0)) }, hh));
    // 3: yüzü. Dışarıda sonunda kamera oyunun yerine çekilir; içeride biraz geri çekilir, görüntü oyuna erir
    const lk1 = lightAt(o.h1, b), ff = Math.min(25, wall - 1), fr = 11 + (25 - ff) * 0.95, F0 = (q = 0) => { const h = me.head, v = [cl(h[0] + ax * ff + rx * sd * fr, x0, x1), h[1] + (k === 'ates' ? -1.4 : 1.2) + q * 1.5, cl(h[2] + ay * ff + ry * sd * fr, y0, y1)]; return { eye: v, at: [h[0], h[1] - 2.2 - q, h[2]], fov: 29 + q * 7, look: Object.assign({}, lk1, { dof: 1.0, focus: 27 }) }; };
    S.shot(T3, (t, u) => b ? F0(E(u)) : S.glide(F0(), S.gameCam(), cl((u - 0.34) / 0.66, 0, 1)), { hour: S.endHour, look: lk1, mow: mow(at(25, sd * 11, 0)) });
    S.card(T1 + T2 + 0.05, 1.5, `<small>${escapeHtml(o.txt || '')}</small>`, 'place');
    const night = S.endHour < 6 || S.endHour > 19.5;
    S.amb = b ? { wind: 0.02, fire: k === 'ev' ? 0.10 : 0.03, crowd: k === 'ev' ? 0 : 0.05, crickets: night ? 0.03 : 0 } : { wind: 0.09, crickets: night ? 0.09 : 0, crowd: k === 'sokak' && !night ? 0.05 : 0, meadow: night ? 0 : 0.05, fire: k === 'ates' ? 0.26 : 0 };
    S.cue(SIT * 0.55, b || k === 'sokak' ? 'step_wood' : 'step_dirt', { vol: 0.35, rate: 0.8 }); if (drink) S.cue(T1 + 0.5, 'hit_wood', { vol: 0.10, rate: 1.7 }); if (k === 'sokak') for (let i = 0; i < 6; i++) S.cue(T1 + i * 0.24, 'hoof_dirt', { vol: 0.16 }); if (!b && !night) S.cue(T1 + 0.3, 'bird', { vol: 0.2 });
  });
})();
