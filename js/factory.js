'use strict';
/* ==========================================================
   FRONTIER'S END — büyük silah fabrikası (G nesnesine eklenir)
   Harlow'un doğusunda, ana yolun öte yanında, kasabadan ayrı duran
   çitli bir bahçede çalışan fabrika. Dünya dosyasında yoktur: oyun açılırken bütün
   binalardan sonra kurulur (bina numaraları kaymaz), seçilen yer ve
   deposu kayda yazılır (G.fab).
   - Üretim gerçektir: makineler ancak kömür, demir ve kereste varken,
     vardiya saatinde döner. Demir eksilirse örsler susar, kömür biterse
     kazan söner. Dünyanın fabrikasını burada (fabSim), oyuncununkini
     işletme düzeni (js/bizcore.js bizMake) çalıştırır; ikisi de aynı
     tarifi kullanır (js/bizdata.js PRODS.armsworks).
   - İşçiler Harlow'un gerçek sakinleridir (js/townlife.js, meslek
     'factory'): evleri, aileleri ve adları vardır. Fabrika kurulunca
     kasabaya üç ev ve on dört kişi gelir, dört hamal da işe girer.
     Sabah kasabadan fabrikaya yürürler, öğlen bahçede otururlar,
     akşam evlerine dönerler. Oyuncu uzaktayken yolda geçen süre
     saatten hesaplanır: yaklaşınca yolun o yerinde görülürler.
   - Fabrika durunca silah ve cephane pahalanır (fabMk).
   Modeller ve dönen makineler: js/factory3d.js
   ========================================================== */
const FAB = {
  KEY: 'd900001',   // binanın kalıcı anahtarı (js/devworld.js bKey)
  W: 38, H: 25, b: [7, 2], gate: [14, 17], SHIFT: [7, 18], LUNCH: [12, 13],
  // t: kasaba, p: bahçenin sol üst karosu, rd: kapıdan yola patika (verilmezse en yakın yola iner), hs: işçi evlerinin sol üst karoları
  sites: [
    { t: 'harlow', p: [1708, 1238], rd: [[1702, 1254], [1692, 1255.6], [1678, 1257.6], [1662, 1257], [1650, 1254], [1643, 1250.6], [1637, 1246.6], [1635, 1241.5]], hs: [[1642, 1240], [1649, 1242], [1656, 1245]] },
    { t: 'harlow', p: [1618, 1249], rd: [[1611, 1264.6], [1600, 1263.4], [1590, 1263.6], [1582, 1261.4], [1576.5, 1256.5]] },
    { t: 'fortmercy', p: [1147, 1765] }, { t: 'stclement', p: [2664, 1747] }, { t: 'longhorn', p: [1923, 1734] },
  ],
  // kasabaya gelen haneler (bir ev, bir satır) ve eski sakinlerden işe girenler
  FOLK: [['factory', 'factory', 'factory', 'factory', 'homemaker', 'kid'], ['factory', 'factory', 'factory', 'homemaker', 'kid'], ['factory', 'factory', 'factory']], HIRE: 4, SPD: 56,
  DAY: { guns: 4, arms: 5 },        // dünyanın fabrikasının tam günlük üretimi (sandık)
  RAW: ['iron', 'wood', 'coal'], MISS: 0.07,   // bir malın o sabah gelmeme olasılığı
  // bahçedeki eşyalar: [nesne, x, y]
  o: [[O.LAMP, 2, 12], [O.LAMP, 2, 19], [O.LAMP, 17, 17], [O.LAMP, 24, 17], [O.HITCH, 12, 18], [O.TROUGH, 9, 18], [O.CRATE, 8, 21], [O.CRATE, 13, 22], [O.BARREL, 34, 16], [O.BARREL, 35, 16], [O.BARREL, 5, 9]],
  // görünmez dolu karolar: baca, su kulesi ve yığınların altı: [x0, y0, x1, y1]
  bl: [[3, 4, 4, 5], [34, 3, 35, 4], [26, 20, 29, 22], [31, 19, 34, 20], [31, 22, 34, 23]],
  // yığınlar: tür, kök karosu (köşe), dolu sayılan miktar
  heaps: [['fcoal', 28, 21.5, 10], ['fwood', 33, 20, 6], ['firon', 33, 23, 12]],
};
/* İşçiler: iş, yer (binanın karoları), baktığı yön, girdiği ara yol (binanın karosu). Telefonda ilk 10'u gelir */
const FAB_CREW = [
  { w: 'stoke', at: [2.6, 3.7], a: -1, ay: 3.6 }, { w: 'engine', at: [8.4, 3.7], a: -1, ay: 3.6 }, { w: 'smith', at: [15.5, 3.35], a: -1, ay: 3.6 }, { w: 'hammer', at: [16.6, 2.75], a: -1, ay: 3.6 },
  { w: 'lathe', at: [5.2, 5.5], a: -1, ay: 5.6 }, { w: 'lathe', at: [16.2, 5.5], a: -1, ay: 5.6 }, { w: 'bench', at: [8.4, 6.5], a: 1, ay: 6.4 }, { w: 'pack', at: [17, 8.5], a: 1, ay: 8.5 },
  { w: 'test', at: [24.5, 7.6], a: -1, ay: 8.5 }, { w: 'porter', at: [11, 9.5], a: 1, ay: 8.5 }, { w: 'fore', at: [13.5, 6], a: 1, ay: 6.4 }, { w: 'bench', at: [19.2, 6.5], a: 1, ay: 6.4 },
  { w: 'smith', at: [19.5, 3.35], a: -1, ay: 3.6 }, { w: 'hammer', at: [20.6, 2.75], a: -1, ay: 3.6 },
];
/* Hamalın turu (sandık elde mi) ve ustabaşının uğradığı yerler */
const FAB_ROUTE = { porter: [[11, 9.5, 1, 8.5, 0], [14.5, 2.9, -1, 3.6, 1], [18.6, 8.5, 1, 8.5, 0], [19.5, 9.6, 0, 8.5, 1]], fore: [[13.5, 6, 1, 6.4], [10.8, 5.6, 2, 5.6], [13.5, 3.6, 0, 3.6], [22, 8.5, 1, 8.5], [6.5, 8.6, 1, 8.5]] };
const FAB_LINES = {
  any: () => [Tr('Makine durunca kulağım çınlıyor. Dönerken bir şey duymuyorum zaten.'), Tr('Akşam düdüğü şu dünyanın en güzel şarkısı.'), Tr('Babam tarlada ölçerdi günü, ben namluyla ölçüyorum.'), Tr('Kayışa ceketini kaptıran bir daha ceket giymiyor.')],
  stoke: () => [Tr('Kazan aç bir hayvan gibi. Beslemezsen homurdanır.'), Tr('Basınç altmışı geçerse ben koşarım, sen de koş.')],
  smith: () => [Tr('Demir kırmızıyken laf dinler. Soğuyunca kimseyi dinlemez.')], hammer: () => [Tr('Bu çekiç yarım ton. Elini öğretene kadar bir kere vurması yeter.')],
  lathe: () => [Tr('Saç kılı kadar kayarsan kurşun komşunun ineğine gider.')], test: () => [Tr('Günde elli kere ateş ederim, bir kere bile kimse karşılık vermez.')], pack: () => [Tr('On iki tüfek, bir avuç talaş, dört çivi. Sandık budur.')],
  fore: () => [Tr('Ziyaretçiler kayışlardan bir adım uzak dursun.'), Tr('Günde dört sandık söz verdim. Söz, sözdür.')],
};

const FactorySystems = {
  /* ---------------- kurulum ve kayıt ---------------- */
  fabNew() { return { s: -1, g: { iron: 9, wood: 5, coal: 8, guns: 3, arms: 4 }, c: undefined, made: { guns: 0, arms: 0 }, last: { guns: FAB.DAY.guns, arms: FAB.DAY.arms }, low: { guns: 0, arms: 0 }, tot: 0, sd: -1, miss: '', hs: null }; },
  fabLoad(d) {
    const F = this.fabNew(); if (!d || typeof d !== 'object') return F;
    if (Number.isInteger(d.s) && FAB.sites[d.s]) F.s = d.s;
    for (const k of ['g', 'made', 'last', 'low']) for (const g in F[k]) if (d[k] && isFinite(d[k][g])) F[k][g] = clamp(+d[k][g], 0, 200);
    for (const k of ['c', 'tot', 'sd']) if (isFinite(d[k])) F[k] = +d[k]; if (FAB.RAW.includes(d.miss)) F.miss = d.miss;
    if (Array.isArray(d.hs)) F.hs = d.hs.filter(Number.isInteger);
    return F;
  },
  fabSave() { const F = this.fab, r = (o) => { const q = {}; for (const k in o) q[k] = bizR2(o[k]); return q; }; return F ? { s: F.s, b: this._fabB ? this._fabB.id : undefined, g: r(F.g), made: r(F.made), last: r(F.last), low: r(F.low), c: F.c, tot: bizR2(F.tot), sd: F.sd, miss: F.miss, hs: F.hs || undefined } : undefined; },
  fabMount(saved, keep = []) {
    this._fabB = null; const F = this.fab = this.fabLoad(saved);
    if (F.s < 0) F.s = FAB.sites.findIndex(q => this.fabFree(q, keep)); if (F.s < 0) return;
    try { this.fabBuild(F, keep); } catch (e) { console.warn('fabrika kurulamadı', e); }
  },
  fabFree(S, keep) {
    const W = this.world, [X, Y] = S.p, x0 = X - 4, y0 = Y - 3, x1 = X + FAB.W + 3, y1 = Y + FAB.H + 3, hit = (x, y, r = 0) => x + r >= x0 && x - r <= x1 && y + r >= y0 && y - r <= y1;
    if (!W.towns.some(t => t.id === S.t && !t.ghost)) return false; const bx = X + FAB.b[0], by = Y + FAB.b[1], on = (q) => q.r >= 3 && (q.x + 3 >= bx && q.x - 3 <= bx + BUILDINGS.armsworks.w && q.y + 3 >= by && q.y - 2 <= by + BUILDINGS.armsworks.h || FAB.bl.some(L => q.x + 2 >= X + L[0] && q.x - 2 <= X + L[2] && q.y + 2 >= Y + L[1] && q.y - 2 <= Y + L[3]));   // oyuncu, atı ve arabası bahçenin boş yerinde durabilir
    if (keep.some(on) || (this.homes || []).some(h => hit(h.tx, h.ty, 14))) return false;
    if (this.camp && hit(this.camp.x >> 4, this.camp.y >> 4, 6)) return false; if (this.hideout && hit(this.hideout.x >> 4, this.hideout.y >> 4, 14)) return false;
    if ((W.lots || []).some(L => L.x <= x1 && L.x + L.w >= x0 && L.y <= y1 && L.y + L.h >= y0) || W.towns.some(t => t.fd && t.x <= x1 && t.x + t.w >= x0 && t.y <= y1 && t.y + t.h >= y0)) return false;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { if (!W.inb(x, y)) return false; const i = y * WW + x, t = W.tile[i]; if (W.flags[i] & 10 || t === T.ROAD || isWaterT(t) || isCliffT(t)) return false; }
    return true;
  },
  fabBuild(F, keep) {
    const W = this.world, S = FAB.sites[F.s], [X, Y] = S.p, t = W.towns.find(q => q.id === S.t), gy = Y + (FAB.gate[0] + FAB.gate[1] + 1) / 2, put = (x, y, o) => { const i = (Y + y) * WW + X + x; W.obj[i] = o; W.flags[i] |= 1; };
    Object.assign(F, { X, Y, t, up: false, ents: [], heaps: [], hb: [] });
    for (let y = -2; y < FAB.H + 2; y++) for (let x = -2; x < FAB.W + 2; x++) { const i = (Y + y) * WW + X + x; W.obj[i] = 0; W.flags[i] |= 1; if (x >= 0 && y >= 0 && x < FAB.W && y < FAB.H) W.tile[i] = T.TOWN; }
    for (let x = 0; x < FAB.W; x++) { put(x, 0, O.FENCEH); put(x, FAB.H - 1, O.FENCEH); }
    for (let y = 1; y < FAB.H - 1; y++) { if (y < FAB.gate[0] || y > FAB.gate[1]) put(0, y, O.FENCEV); put(FAB.W - 1, y, O.FENCEV); }
    // kapıdan yola patika; bahçede kapıdan yükleme yerine araba yolu
    let rd = S.rd; if (!rd) { let q = null; for (let r = 3; r < 90 && !q; r++) for (let k = -r; k <= r && !q; k++) for (const [a, b] of [[X - r, gy + k], [X - k, gy + r], [X - k, gy - r]]) { const x = Math.floor(a), y = Math.floor(b); if (x < X && W.inb(x, y) && (W.tile[y * WW + x] === T.ROAD || isStoneT(W.tile[y * WW + x]))) { q = [x + 0.5, y + 0.5]; break; } } rd = q ? [[lerp(X, q[0], 0.4), lerp(gy, q[1], 0.25)], [lerp(X, q[0], 0.75), lerp(gy, q[1], 0.7)], q] : []; }
    W.rasterRoad([[X + 32, Y + 17.6], [X + 14, Y + 17.4], [X + 5, gy], [X - 1, gy], ...rd], 1.3, 'road');
    [[X - 1, gy], ...rd].forEach((a, k, L) => { const c = L[k + 1]; if (!c) return; for (let s = 0, n = Math.ceil(dist(a[0], a[1], c[0], c[1]) * 2); s <= n; s++) W.carveCircle(lerp(a[0], c[0], s / n), lerp(a[1], c[1], s / n), 2.4, (x, y, d, i) => { if (!(W.flags[i] & 8) && devVeg(W.obj[i])) { W.obj[i] = 0; W.flags[i] |= 1; } }); });   // yolun üstünde ağaç kalmaz
    for (const [x0, y0, x1, y1] of FAB.bl) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) put(x, y, O.IBLOCK); for (const [o, x, y] of FAB.o) put(x, y, o);
    const b = W.addBuilding('armsworks', X + FAB.b[0], Y + FAB.b[1], t, Tr`${t.n} Silah Fabrikası`, { dkey: FAB.KEY }); t.buildings.push(b); t._res = null; this._fabB = b; F.rd = rd; F.gx = X * TS; F.gy = gy * TS;
    F.way = [...rd.slice().reverse(), [X - 1, gy], [X + 5, gy], [X + 14, Y + 17.4], [b.door.x / TS, b.door.y / TS + 1.2]].map(p => [p[0] * TS, p[1] * TS]);   // kasabadan kapıya yürüyüş yolu
    this.fabCottages(F, S, keep);
    for (const [o, x, y] of FAB.o) if (o === O.LAMP) W.lights.push({ x: (X + x) * TS + 8, y: (Y + y) * TS - 4, r: 74, type: 'lamp' }); W._lN = -1;
    if (!W.pois.some(p => p.id === 'fab')) W.addPOI({ kind: 'comp', id: 'fab', n: b.name, icon: 'factory', tx: X - 2, ty: Math.round(gy) });
    W.refreshArea(Math.min(X, ...rd.map(p => p[0] | 0)) - 4, Math.min(Y, ...rd.map(p => p[1] | 0), ...F.hb.map(q => q.y)) - 4, X + FAB.W + 4, Math.max(Y + FAB.H, ...rd.map(p => p[1] | 0)) + 4);
  },
  fabB() { return this._fabB || null; },
  fabIn(tx, ty) { const F = this.fab; return !!F && F.X !== undefined && tx >= F.X - 1 && ty >= F.Y - 1 && tx <= F.X + FAB.W && ty <= F.Y + FAB.H; },

  /* ---------------- üretim ve pazar ---------------- */
  fabRec(g) { return PRODS.armsworks.find(p => p.out === g).r; },
  fabNeed(r) { let n = 0; for (const g in FAB.DAY) n += FAB.DAY[g] * (this.fabRec(g)[r] || 0); return n; },   // bir günlük ham madde
  fabStock(g) { const b = this.fabB(), z = b && this.bizOf(b); return Math.floor(((z ? z.g[g] : this.fab && this.fab.g[g]) || 0) + 0.001); },
  fabTake(g, n) { const F = this.fab, z = this.bizOf(this.fabB()); if (z) z.g[g] = Math.max(0, (z.g[g] || 0) - n); else if (F) F.g[g] = Math.max(0, F.g[g] - n); this._fabN = null; },
  fabGive(g, n) { const F = this.fab; if (!F || F.g[g] === undefined) return; F.g[g] += n; if (F.miss === g && F.g[g] > this.fabNeed(g) * 0.5) F.miss = ''; this._fabN = null; },
  /* Fabrikaya ham madde satmak: eksik kalan mala piyasanın üstünde öder */
  fabBuyer(b, g) { const F = this.fab; if (!F || !FAB.RAW.includes(g)) return null; const N = this.fabNeed(g), h = F.g[g]; return { k: h < N * 0.4 ? 1.12 : 0.95, n: Math.max(0, Math.min(16, Math.ceil(N * 2 - h))) }; },
  /* Silah ve cephanenin değeri: fabrika günlerce az üretirse artar */
  fabMk(g) { const F = this.fab; return F && F.X !== undefined && F.low[g] ? 1 + 0.22 * F.low[g] : 1; },
  fabDay(made) {
    const F = this.fab; if (!F) return; let s = 0;
    for (const g in FAB.DAY) { const n = made[g] || 0; s += n; F.last[g] = bizR2(n); F.low[g] = clamp(F.low[g] * 0.55 + (1 - clamp(n / FAB.DAY[g], 0, 1)) * 0.45, 0, 1); if (F.low[g] < 0.03) F.low[g] = 0; } F.tot += s;
  },
  /* Şu an: { b, z, g: depo, shift: vardiyada mı, on: makineler dönüyor mu, why: neden durdu } */
  fabNow() {
    const N0 = this._fabN; if (N0 && Math.abs(this.t - N0.t) < 0.5 && Math.abs(this.clock - N0.c) < 5) return N0;
    const b = this.fabB(), F = this.fab; if (!b || !F) return null; const z = this.bizOf(b), h = this.hour, H = z ? z.hrs : FAB.SHIFT, dead = b.shut || b.fire || b.burnt;
    const N = { t: this.t, c: this.clock, b, z, g: z ? z.g : F.g, H, shift: !dead && (z ? this.bizSched(z) : h >= H[0] && h < H[1]), lunch: h >= FAB.LUNCH[0] && h < FAB.LUNCH[1], why: '' };
    N.why = !N.shift ? 'off' : N.lunch ? 'lunch' : this.fabWhy(N.g, z); N.on = !N.why; return (this._fabN = N);
  },
  fabWhy(g, z) {
    if (z && z.off.b_guns && z.off.b_arms) return 'idle'; for (const k of ['coal', 'iron', 'wood']) if ((g[k] || 0) < 0.05) return k;
    return z && this.depotFree(z) < 0.2 ? 'full' : '';
  },
  /* Dünyanın fabrikası: 10 dakikalık dilimler. Sabah malzeme gelir, akşam sandıklar trene yüklenir */
  fabSim() {
    const F = this.fab, b = this.fabB(), z = this.bizOf(b); if (F.c === undefined || F.c > this.clock) F.c = this.clock; if (z) { F.c = this.clock; return; }
    let n = 0; const per = (FAB.SHIFT[1] - FAB.SHIFT[0] - FAB.LUNCH[1] + FAB.LUNCH[0]) * 6;
    while (F.c + 10 <= this.clock && n++ < 1500) {
      const c = (F.c += 10), d = Math.floor(c / 1440), h = (c % 1440) / 60;
      if (h < 0.2 && F.dd !== d) { F.dd = d; this.fabDay(F.made); F.made = { guns: 0, arms: 0 }; }
      if (h >= 6.5 && F.sd !== d) {
        F.sd = d; F.miss = ''; FAB.RAW.forEach((g, i) => { if (hash2(d, 41 + i, this.seed % 7919) < FAB.MISS) { if (F.g[g] < this.fabNeed(g) * 0.9) F.miss = g; } else F.g[g] = Math.max(F.g[g], this.fabNeed(g) * 1.35); });
      }
      if (h >= 17.9 && h < 18.1) for (const g in FAB.DAY) F.g[g] = Math.min(F.g[g], 3 + Math.floor(3 * hash2(d, 47, g.length)));
      if (b.shut || b.burnt || b.fire || h < FAB.SHIFT[0] || h >= FAB.SHIFT[1] || (h >= FAB.LUNCH[0] && h < FAB.LUNCH[1]) || this.fabWhy(F.g, null)) continue;
      for (const g in FAB.DAY) { const r = this.fabRec(g); let k = FAB.DAY[g] / per; for (const q in r) k = Math.min(k, F.g[q] / r[q]); if (k <= 0) continue; for (const q in r) F.g[q] = Math.max(0, F.g[q] - r[q] * k); F.g[g] += k; F.made[g] += k; }
    }
    if (n >= 1500) F.c = this.clock;
  },

  /* ---------------- saniyede bir: üretim, düdük, işçiler, yığınlar ---------------- */
  fabTick() {
    const F = this.fab, b = this.fabB(); if (!F || !b) return; this.fabSim(); const P = this.player, cx = b.door.x, cy = b.door.y, d2 = dist2(P.x, P.y, cx, cy), N = this.fabNow();
    const wk = N.shift && !N.lunch; if (F.wk !== undefined && F.wk !== wk && Math.abs(this.clock - (F.wc || 0)) < 30 && d2 < 2600 * 2600) this.fabWhistle(); F.wk = wk; F.wc = this.clock;
    if (!F.up && d2 < 1050 * 1050) this.fabSpawn(F, N); else if (F.up && d2 > 1450 * 1450) this.fabClear(F);
    if (d2 < 3000 * 3000) this.fabCrew(F, N); if (!F.up) return;   // yoldaki ve iş başındaki sakinler; oyuncu kasabadayken de
    F.ents = F.ents.filter(e => !e.remove); for (const h of F.heaps) { const n = this.fabHeap(N, h.hp); if (h.n !== n) h.n = n; }
    if (!F.t.spawned) this.townStaff(F.t, b);   // kasaba uzakta kaldı: müdürün masası yine dolu
  },
  fabWhistle() { const b = this.fabB(); Audio_.play('train_whistle', { x: b.door.x - 200, y: b.door.y - 160, vol: 0.6, rate: 1.42, dist: 2900 }); this._fabN = null; },
  fabHeap(N, H) { if (H[0] === 'fcrate') return clamp(Math.ceil((N.g.guns || 0) + (N.g.arms || 0) - 0.5), 0, 12); return clamp(Math.ceil((N.g[H[0].slice(1)] || 0) / H[3] * 4 - 0.05), 0, 4); },
  fabSpawn(F, N) {
    F.up = true; F.ents = []; F.heaps = []; const b = N.b;
    for (const H of [...FAB.heaps, ['fcrate', FAB.b[0] + 22.5, FAB.b[1] + 9.5]]) { const h = new FabProp((F.X + H[1]) * TS, (F.Y + H[2]) * TS, H[0], { n: this.fabHeap(N, H) }); h.hp = H; this.addEnt(h); F.ents.push(h); F.heaps.push(h); }
    for (const [k, x, y] of [['ftank', 35, 4]]) { const h = new FabProp((F.X + x) * TS, (F.Y + y) * TS, k); h.low = false; this.addEnt(h); F.ents.push(h); }
  },
  fabClear(F) { F.up = false; for (const e of F.ents) e.remove = true; F.ents = []; F.heaps = []; },

  /* ---------------- işçiler: kasabanın sakinleri ---------------- */
  /* Kasabaya gelen haneler: kendi evlerinde otururlar (js/townlife.js residents). mk: sakin kurar */
  fabFolk(t, list, mk, setR) {
    const F = this.fab, b = this.fabB(); if (!b || b.town !== t.id) return; const H = this.fabHouses();
    FAB.FOLK.forEach((L, k) => {
      const G_ = L.map((o, j) => { const id = t.id + ':f' + k + j; setR(new RNG(this.personalSeed(id))); const r = mk(o, o === 'factory' ? { work: b } : {}, id); if (H.length) r.home = H[k % H.length]; return r; });
      this.kinHouse(G_); for (const r of G_) r.arr = this.kin.d0;
    });
  },
  /* Eski sakinlerden birkaç hamal ve çiftlik işçisi fabrikada iş bulur */
  fabHire(t, list) {
    const b = this.fabB(); if (!b || b.town !== t.id) return; let n = FAB.HIRE;
    for (const r of list) { if (n <= 0) break; if (!['laborer', 'farmhand'].includes(r.occ) || r.record || (this.kin.p[r.id] && this.kin.p[r.id].o)) continue; r.occ = 'factory'; r.work = b; wearSet(r.look, OCC_WEAR.factory, r.sex === 'f'); n--; }
  },
  fabPop(t) { return this.fab && this.fab.t === t && this._fabB ? FAB.FOLK.reduce((n, L) => n + L.length, 0) : 0; },
  fabHouses() { return (this.fab && this.fab.hb || []).filter(b => !b.shut && b.home === undefined); },
  fabHome(b) { return !!b.fh; },
  /* İşçi evleri: kasabanın doğu ucunda, fabrikaya giden yolun kıyısında. Bir kez seçilir, kayda yazılır (F.hs) */
  fabCottages(F, S, keep) {
    const W = this.world, t = F.t, H = BUILDINGS.house; F.hb = []; const first = !F.hs; if (first) F.hs = [];
    (S.hs || []).forEach(([x, y], k) => {
      if (first) { for (let yy = y - 1; yy <= y + H.h + 1; yy++) for (let xx = x - 1; xx <= x + H.w; xx++) { const i = yy * WW + xx; if (W.flags[i] & 10 || W.tile[i] === T.ROAD || isWaterT(W.tile[i])) return; } if (keep.some(q => q.x + 3 >= x && q.x - 3 <= x + H.w && q.y + 3 >= y && q.y - 3 <= y + H.h + 1) || (this.homes || []).some(h => Math.abs(h.tx - x) < 14 && Math.abs(h.ty - y) < 14)) return; F.hs.push(k); } else if (!F.hs.includes(k)) return;
      const cx = x + (H.w >> 1); for (let yy = y - 1; yy < y + H.h + 8; yy++) for (let xx = x - 1; xx <= x + H.w; xx++) { if (yy > y + H.h + 1 && Math.abs(xx - cx) > 1) continue; const i = yy * WW + xx; if (W.flags[i] & 8 || W.tile[i] === T.ROAD) continue; if (devVeg(W.obj[i])) W.obj[i] = 0; W.flags[i] |= 5; W.tile[i] = T.TOWN; }
      const key = 'd' + (900002 + k), b = W.addBuilding('house', x, y, t, undefined, { dkey: key, fh: 1 }); t.buildings.push(b); F.hb.push(b); if (this.dev && this.dev.face && this.dev.face[key] !== undefined) b.face = this.dev.face[key];
    });
  },
  /* Fabrikada çalışanlar: [sakin, sıra]. Müdürün sırası -1 */
  fabStaff() {
    const F = this.fab, b = this.fabB(), L = this.residents(F.t); if (F._sl === L && F._sd === this.day) return F._st;   // liste kasaba açılınca yenilenir
    F._sl = L; F._sd = this.day; F._st = []; let i = 0; for (const r of L) if (!r.dead && r.work === b) { if (r.occ === 'keeper') F._st.unshift([r, -1]); else if (r.occ === 'factory' && i < FAB_CREW.length) { r.fi = i; if (FAB_CREW[i].w === 'fore') wearSet(r.look, { outfit: 'vest', shirt: '#ece8de', vestC: '#4a3a30', tie: 2, tieC: '#2a2024', hat: 'bowler' }); F._st.push([r, i++]); } } return F._st;
  },
  /* Yürüyüş yolu: evinin kapısından fabrikanın kapısına; uzunluğu ve süresi (saat) */
  fabWay(r) {
    if (r._fw && r._fw.h === r.home) return r._fw; const d = r.home.door, W = [[d.x, d.y + 7], ...this.fab.way]; let L = 0; const D = [0]; for (let k = 1; k < W.length; k++) D.push(L += dist(W[k - 1][0], W[k - 1][1], W[k][0], W[k][1])); return (r._fw = { h: r.home, W, D, L, T: L * 1.28 / FAB.SPD * MIN_PER_SEC / 60 });
  },
  fabWayAt(w, u) { const d = clamp(u, 0, 1) * w.L; let k = 1; while (k < w.W.length - 1 && w.D[k] < d) k++; const a = w.W[k - 1], b = w.W[k], q = clamp((d - w.D[k - 1]) / Math.max(1, w.D[k] - w.D[k - 1]), 0, 1); return [lerp(a[0], b[0], q), lerp(a[1], b[1], q), k]; },
  /* Bugünkü mesaisi: evden çıkış, işten çıkış (saat). Geç kalan geç gelir */
  fabHours(r) {
    const H = this.bizOf(r.work) ? this.bizOf(r.work).hrs : FAB.SHIFT, T_ = this.fabWay(r).T, a = this.personalDay(r), i = r.fi === undefined ? -1 : r.fi; if (r.occ === 'keeper') return { from: H[0] - T_ - 0.45, to: H[1] + 0.4, T: T_ };
    return { from: H[0] - T_ - 0.24 - (i % 4) * 0.05 + (a.late ? 0.35 : 0), to: H[1] + 0.02 + (i % 5) * 0.03, T: T_ };
  },
  fabDuty(r) { const b = r.work; if (b.shut || b.fire || b.burnt || r.dead || this.lifePlan(r)) return false;   // düğünü, cenazesi varsa gitmez
    const z = this.bizOf(b); if (z && (z.closed || z.hrs[1] <= z.hrs[0])) return false; const q = this.fabHours(r), h = this.hour; return h >= q.from && h < q.to; },
  /* Yolda, iş başında ya da dönüşte: kasabanın programı ona karışmaz (js/townlife.js townTick) */
  fabBusy(r) { if (!this._fabB || r.work !== this._fabB) return false; const q = this.fabHours(r), h = this.hour; if (this.fabDuty(r) || (h >= q.to && h < q.to + q.T && !this.lifePlan(r))) return true; if (r.inside === this._fabB) r.inside = r.home; return false; },   // uyuyunca, bekleyince: mesai geçmişse evindedir
  fabCrew(F, N) {
    const P = this.player, h = this.hour, max = Touch.on ? 10 : FAB_CREW.length, see = (x, y) => this.onScreen(x, y, 24);
    for (const [r, i] of this.fabStaff()) {
      let e = r.ent; if (e && (e.remove || e.dead)) { if (e.dead) { this.mem(r).dead = this.day; r.dead = true; F._sl = null; continue; } if (e.staffOf) r.inside = e.staffOf; r.ent = e = null; }
      if (e && e.post) { if (dist2(e.x, e.y, P.x, P.y) > 1500 * 1500) { e.remove = true; r.ent = null; } continue; }
      const q = this.fabHours(r), on = this.fabDuty(r); if (i >= max) { if (!e) r.inside = on ? N.b : r.inside === N.b ? r.home : r.inside; continue; }
      const back = !on && e && h >= q.to && dist2(e.x, e.y, N.b.door.x, N.b.door.y) < 700 * 700;   // masasından kalkan müdür
      if (e) { if ((on || back) && !e.staffOf && !e.nc && !e.jail && !e.wl && !e.cer && !e.talk && !e.hostile && !e.bound && e.state !== 'downed' && e.state !== 'flee') { if (e.seatB) { e.seatB.patrons = (e.seatB.patrons || []).filter(x => x !== e); e.seatB = null; e.seat = null; } this.fabPost(e, r, i, back ? this.fabWay(r).W.length : 0); } continue; }
      const w = this.fabWay(r), u = on ? (h - q.from) / q.T : 1 - (h - q.to) / q.T; if (!on && (h < q.to || u <= 0)) { if (r.inside === N.b) r.inside = r.home; continue; }
      if (on && u >= 1) {   // iş başında
        r.inside = N.b; if (i < 0 || !F.up) continue; const d = N.b.door, n = this.fabBorn(r, i, d.x, d.y - 4, w.W.length); if (!(this.insideB === N.b && F.in0)) this.cmpSnap(n, n.post, this.fabPlan(F, N, n.post)); continue;   // oyuncu içerideyken gözünün önünde belirmez, kapıdan girer
      }
      const at = this.fabWayAt(w, u), d2 = dist2(at[0], at[1], P.x, P.y); r.inside = on ? N.b : r.home; if (d2 > 1150 * 1150 || (see(at[0], at[1]) && !(on && u < 0.06))) continue;
      this.fabBorn(r, i, on && u < 0.06 ? w.W[0][0] : at[0] + rnd(-9, 9), on && u < 0.06 ? w.W[0][1] : at[1] + rnd(-7, 7), at[2] - (on ? 0 : 1));
    }
    F.in0 = this.insideB === N.b;
  },
  /* k: yolun sıradaki noktası */
  fabBorn(r, i, x, y, k) {
    const n = new NPC(x, y, 'town', { look: r.look, name: r.name, money: rnd(0.3, 1.6) }); n.town = r.t.id; n.keepTown = true; n.res = r; n.plan = { act: 'in', b: r.work }; n.planKey = planKeyOf(n.plan); r.ent = n; r.inside = null; r.until = 0; this.addEnt(n); this.fabPost(n, r, i, k); return n;
  },
  fabPost(e, r, i, k) { e.post = { C: this.fab, id: r.id, r: 'fab', i: Math.max(0, i), w: i < 0 ? 'boss' : FAB_CREW[i].w, k, leg: 0, pt: rnd(2, 6), tol: 7, t: 0, x: e.x, y: e.y, ang: Math.PI / 2 }; e.goal = null; e.nav = null; e.pauseT = 0; e.browseB = null; e.anim = null; if (e.state === 'sit' || e.state === 'walk') e.state = 'idle'; e.floorSit = false; },
  /* Kasabaya vardı: kendi akşamına döner */
  fabFree2(e, r) {
    e.act3 = null; e.prop3 = null; e.carry2 = null; e.post = null; if (!r.t.spawned) { e.remove = true; r.ent = null; r.inside = r.home; return; }
    const p = this.schedule(r); e.plan = p.act === 'errand' ? { act: 'home', b: r.home } : p; e.planKey = planKeyOf(e.plan); e.goal = null; e.nav = null;
  },
  /* Fabrikadayken nerede olmalı */
  fabPlan(F, N, q) {
    const b = N.b, C = FAB_CREW[q.i], px = (x) => (b.x + x) * TS, py = (y) => (b.y + y) * TS, A = [Math.PI / 2, -Math.PI / 2, 0, Math.PI];
    if (q.w === 'boss') return { id: 'masa', k: 'boss', b, x: b.staff.x, y: b.staff.y, ang: Math.PI / 2, via: [[b.door.x, py(8.5)], [px(4.6), py(8.5)]] };
    if (N.shift && N.lunch) { const g = q.i % 2, a = (q.i >> 1) / 7 * TAU + 0.3, c = [(F.X + (g ? 13.5 : 8.5)) * TS, (F.Y + (g ? 22.5 : 21.5)) * TS]; return { id: 'ogle', k: 'sit', x: c[0] + Math.cos(a) * 27, y: c[1] + Math.sin(a) * 21, ang: a + Math.PI }; }
    const R = FAB_ROUTE[q.w], S = R ? R[q.leg % R.length] : null, at = S || [C.at[0], C.at[1], C.a, C.ay], an = at[2] === 1 ? A[0] : at[2] === -1 ? A[1] : at[2] === 0 ? A[2] : A[3];
    return { id: 'is' + (S ? q.leg % R.length : ''), k: 'work', b, x: px(at[0]), y: py(at[1]), ang: an, via: [[b.door.x, py(at[3])], [px(at[0]), py(at[3])]], crate: S && S[4] };
  },
  /* Kasaba ile fabrika arasındaki yol: noktadan noktaya. Vardıysa true */
  fabWalk(e, q, r, dt, back) {
    const W = this.fabWay(r).W, B = this.world.buildingAtPx(e.x, e.y), sp = FAB.SPD * (0.94 + (q.i % 5) * 0.03) * (this.personalDay(r).hurry && !back ? 1.2 : 1);
    if (back && B === r.work) { this.cmpTo(e, q, { id: 'cik', k: 'stand', x: W[W.length - 1][0], y: W[W.length - 1][1] }, dt, 42); q.k = W.length - 2; return false; }
    if (q.tk) { q.tk = null; q.via = null; q.legs = null; q.at = false; }
    if (q.way !== back) { q.way = back; if (back) q.k = Math.min(q.k, W.length - 2); } if (back ? q.k < 1 : q.k >= W.length) return true;
    const p = W[Math.max(0, q.k)], o = back ? 5 : -5, near = q.k === 0 || q.k === W.length - 1 ? 9 : 26, res = this.navGo(e, p[0], p[1] + (near > 9 ? o + ((q.i % 3) - 1) * 6 : 0), dt, sp, { near }); if (res === 'fail' && !this.onScreen(e.x, e.y, 60)) { e.x = p[0]; e.y = p[1]; } if (res !== 'moving' || dist2(e.x, e.y, p[0], p[1]) < near * near) { q.k += back ? -1 : 1; e.nav = null; } return false;
  },
  fabNpc(e, q, F, dt, pd) {
    const r = e.res; if (r && r.work !== this._fabB) { this.fabFree2(e, r); return true; }   // işten ayrıldı: kasabanın sakini olarak sürer
    if (!r || e.hostile || e.nc || e.feud || e.state === 'flee' || e.state === 'report' || e.state === 'downed') { q.legs = null; q.tk = null; e.act3 = null; e.prop3 = null; e.carry2 = null; e.floorSit = false; return false; }
    if (e.talk) { e.mv = 0; return true; } const N = this.fabNow(); if (!N) return true; const on = this.fabDuty(r), end = this.fabWay(r).W.length; if (!q.at) e.ghostT = Math.max(e.ghostT || 0, this.t + 0.3);   // kapıda yığılmasınlar
    if (e.weapon && (!on || N.why)) { e.weapon = null; e.gAim = false; } q.yol = !on || (q.k < end && this.world.buildingAtPx(e.x, e.y) !== N.b);
    if (q.yol) { e.prop3 = null; e.carry2 = null; e.act3 = null; if (e.floorSit || e.state === 'sit') { e.floorSit = false; e.state = 'idle'; } if (on && q.k === 0) q.k = 1; if (this.fabWalk(e, q, r, dt, !on)) { if (!on) this.fabFree2(e, r); else q.k = end; } return true; }
    q.k = end; const tg = this.fabPlan(F, N, q);
    if (tg.k === 'boss') { if (this.cmpTo(e, q, tg, dt, 40)) { r.inside = N.b; r.ent = null; e.entered = true; e.remove = true; this.townStaff(r.t, N.b); } return true; }
    if (tg.k !== 'work') { e.prop3 = null; e.carry2 = null; if (this.cmpTo(e, q, tg, dt, 54)) this.sitTick(e, dt); return true; }
    const R = FAB_ROUTE[q.w]; e.carry2 = tg.crate && N.on ? 'crate' : null;
    if (!this.cmpTo(e, q, tg, dt, q.w === 'porter' ? 36 : q.w === 'fore' ? 28 : 42)) { e.prop3 = null; return true; }
    e.ang = turnTo(e.ang, tg.ang, dt * 6); if (R) { if ((q.pt -= dt) <= 0 && N.on) { q.pt = q.w === 'porter' ? rnd(1.2, 2.4) : rnd(5, 11); q.leg = (q.leg + 1) % R.length; } }
    if (q.w === 'test' && N.on) { e.weapon = 'repeater'; e.gAim = true; e.mag = 9; e.mv = 0; if (pd < 420) this.fabWork(e, q, N, dt); return true; }
    const P = N.on ? FAB_POSE[q.w] : null; if (!P) { e.act3 = null; e.prop3 = null; if (q.w !== 'porter' || !N.on) this.standTick(e, dt, 0.08); return true; }
    e.act3 = P; if (e.anim) e.anim = null; const tool = FAB_POSE.tool[q.w]; if (tool && !e.prop3) e.prop3 = { id: tool, lit: 0 }; if (pd < 420) this.fabWork(e, q, N, dt); return true;
  },
  /* İşin sesi ve kıvılcımı: vuruş, makinenin vuruşuyla aynı ana denk gelir (FabBeat) */
  fabWork(e, q, N, dt) {
    const k = FabBeat.of(q.w, q.i), u = k ? FabBeat.at(k, this.t) : 0, hit = k && q.u !== undefined && q.u < k.hit && u >= k.hit; q.u = u; const inn = this.insideB === N.b, v = inn ? 1 : 0.45;
    if (q.w === 'test') return this.fabTest(e, q, N, dt, v); if (!hit) return;
    const x = e.x, y = e.y - (q.w === 'hammer' ? 26 : 15); if (q.w === 'smith') { Audio_.play('anvil', { x, y, vol: 0.34 * v, rate: 0.94 + (q.i % 3) * 0.05 }); if (inn) for (let i = 0; i < 4; i++) this.parts.add('spark', x + 3, y - 9, rnd(-34, 34), rnd(-34, 4), 0.28, 1); }
    else if (q.w === 'hammer') { Audio_.play('thud', { x, y, vol: 0.62 * v, rate: 0.6 }); Audio_.play('anvil', { x, y, vol: 0.16 * v, rate: 0.55 }); if (inn) for (let i = 0; i < 7; i++) this.parts.add('spark', x, y - 8, rnd(-52, 52), rnd(-30, 8), 0.32, 1); }
    else if (q.w === 'stoke') Audio_.play('shovel', { x, y, vol: 0.3 * v }); else if (q.w === 'pack') Audio_.play('hammer', { x, y, vol: 0.28 * v });
  },
  /* Deneme atışı: yeni tüfekle kum sandığına */
  fabTest(e, q, N, dt, v) {
    q.sh = (q.sh === undefined ? rnd(2, 7) : q.sh) - dt; if (q.sh > 0) return; q.n = (q.n || 0) + 1; q.sh = q.n % 3 ? 1.5 : rnd(9, 17); q.fire = this.t;
    Audio_.play('gun_repeater', { x: e.x, y: e.y, vol: 0.34 * v, rate: rnd(0.95, 1.05) }) || Audio_.thud(0.2); if (this.insideB === N.b) { this.parts.add('flash', e.x + 1, e.y - 34, 0, 0, 0.05, 2.6); this.parts.add('smoke', e.x + 1, e.y - 36, rnd(-4, 4), -9, 0.7, 2); }
  },

  /* ---------------- konuşma, pano, eşyalar ---------------- */
  fabActs(e, q) {
    if (e.hostile || e.state === 'flee') return []; if (q.yol || q.w === 'boss') return null;   // yolda: kasabanın her sakini gibi konuşur
    const N = this.fabNow(), own = N && N.z, W = N ? N.why : '';
    const L = W === 'coal' ? [Tr('Kömür yok. Kazan soğudu, biz de seyrediyoruz.')] : W === 'iron' ? [Tr('Demir bitti. Örse ekmek mi koyayım?')] : W === 'wood' ? [Tr('Kereste gelmedi. Kabzasız tüfek de satılmıyor.')] : W === 'lunch' ? [Tr('Öğle paydosu. Lokmamı say, sorunu sonra sor.')] : W === 'full' ? [Tr('Depo ağzına kadar dolu. Sandık koyacak yer kalmadı.')] : [...(FAB_LINES[q.w] ? FAB_LINES[q.w]() : []), ...FAB_LINES.any(), ...(own ? [Tr('Patron gelmiş, herkes birden çalışkan oldu.')] : [])];
    return [{ n: Tr('Konuş'), fn: () => e.say(this.freshLine(e, L), 3) }, ...(q.w === 'fore' ? [{ n: Tr('Üretim Panosu'), fn: () => this.fabBoard() }] : [])];
  },
  fabWhyText(w) { return { '': Tr('Makineler çalışıyor'), off: Tr('Vardiya kapalı'), lunch: Tr('Öğle paydosu'), coal: Tr('Durdu: kömür bitti'), iron: Tr('Durdu: demir bitti'), wood: Tr('Durdu: kereste bitti'), full: Tr('Durdu: depo dolu'), idle: Tr('Durdu: üretim kapalı') }[w]; },
  fabBoard() {
    const N = this.fabNow(), F = this.fab; if (!N) return; const z = N.z, made = z ? z.made || {} : F.made, n = (g) => (Math.floor((N.g[g] || 0) * 10) / 10).toFixed(1).replace('.0', '');
    const row = (g, v, w) => `<div class="fabrow">${Icons.good(g)}<span>${GOODS[g].n}</span><b${w ? ' class="bad"' : ''}>${v}</b></div>`;
    UI.menu({ title: Tr('Üretim Panosu'), sub: N.b.name, cls: 'small', items: [
      { html: `<p class="fabst ${N.on ? 'ok' : N.why === 'off' || N.why === 'lunch' ? '' : 'bad'}">${this.fabWhyText(N.why)}</p><p class="dim">${Tr`Vardiya ${pad2(N.H[0])}:00 – ${pad2(N.H[1] % 24)}:00`}</p>` },
      { header: Tr('Ham madde (sandık)') }, { html: FAB.RAW.map(g => row(g, n(g), (N.g[g] || 0) < 0.5)).join('') },
      { header: Tr('Bugün yapılan / depoda') }, { html: Object.keys(FAB.DAY).map(g => row(g, `${(made[g] || 0).toFixed(1)} / ${this.fabStock(g)}`)).join('') },
      ...(!z && F.miss ? [{ html: `<p>${Tr`Bu sabah gelmedi: ${GOODS[F.miss].n}. Getirene fazlasıyla ödenir.`}</p>` }] : []),
    ] });
  },
  fabFurn(b, o) {
    if (o === O.PBOARD) return { label: Tr('Üretim Panosu'), acts: [{ n: Tr('Oku'), fn: () => this.fabBoard() }] };
    return o === O.SAFE || o === O.DESK || o === O.CRATE ? undefined : null;
  },
};
/* Makinelerle işçilerin ortak vuruşu: p süre (sn), hit vuruş anı (0–1) */
const FabBeat = {
  K: { smith: { p: 1.15, hit: 0.52 }, hammer: { p: 1.7, hit: 0.62 }, stoke: { p: 2.6, hit: 0.3 }, pack: { p: 0.8, hit: 0.5 } },
  of(w, i) { const k = this.K[w]; return k ? { p: k.p, hit: k.hit, o: i * 0.37 } : null; },
  at(k, t) { return (t / k.p + k.o) % 1; },
  /* şahmerdanın tokmağı: 0 örsün üstünde, 1 tepede */
  ram(i, t) { const k = this.of('hammer', i), u = this.at(k, t); return u < k.hit - 0.1 ? Math.min(1, u / 0.42) : u < k.hit ? 1 - ((u - k.hit + 0.1) / 0.1) ** 2 : u < k.hit + 0.08 ? 0.05 * Math.sin((u - k.hit) / 0.08 * Math.PI) : 0; },
};
