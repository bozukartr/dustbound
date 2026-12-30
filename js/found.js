'use strict';
/* ==========================================================
   FRONTIER'S END — sıfırdan kasaba kurma (G ve UI nesnelerine eklenir)
   - Berat: tapu dairesinden kuruluş beratı alınır, kamp beğenilen yere
     kurulur ve kamptan "Kasaba Kur" denir. Zemin, su, yakındaki kasaba,
     haydut kampı ve ray incelenir; en yakın yola yol bağlanır.
   - Kasaba gerçek bir kasabadır: world.towns'a girer (t.fd = kaydı), harita,
     sakinler, seçim, dedikodu, işletme, suç, yangın onu da görür. Binaları
     gelişim kaydıyla dikilir (js/devworld.js): numaraları kayıttan kayda aynı.
   - İmar: yapı seçilir, yeri yürüyerek gösterilir ya da kalfa bulur. Önce
     şantiye (kereste, sandık), yarısında iskeleli bina, bitince açılır.
     Halk çalışır, oyuncu da şantiyede çalışabilir.
   - Halk: aileler geçimine, suyuna, kanununa bakarak gelir ya da gider.
     Herkes kayıtlı bir kişidir (F.p); dükkânların esnafı kirasını öder.
   - Yönetim: kurucu başkandır (js/mayor.js: vergi, okul, yardımcı, maaş);
     nüfus artınca seçim başlar.
   Kayıt: G.fnd { ch: berat } ya da { id, n, k: tür, cx, cy, o: yön, d: gün,
   st: yan sokaklar, pl: planlananlar, rd: yol, ob: kuyu ve pano, site: şantiyeler, p: halk… }
   ========================================================== */
const FND = {
  CHARTER: 200, BASE: 90, ROAD: 0.3, ROADMAX: 460, RX: 42, RY: 30, GAP: 150, EDGE: 60, CAMP: 46, POI: 27,
  BEDS: 5, WELL: 16, CAP: 64, TIER: [0, 14, 30, 52, 90], ELECT: 18, RENT: 0.02, SHARE: 0.3, STREETS: 5,
};
/* yapı: [fiyat (0: işletme değerinden), iş günü, gereken nüfus, bölüm] */
const FND_B = {
  house: [70, 2, 0, 0], general: [0, 3, 0, 1], saloon: [0, 3, 0, 1], stable: [0, 3, 0, 1], doctor: [180, 3, 0, 1], smith: [0, 3, 0, 1], sheriff: [220, 3, 0, 1], church: [200, 4, 0, 1],
  butcher: [0, 2, 8, 2], bakery: [0, 2, 8, 2], laundry: [0, 2, 10, 2], barber: [0, 2, 10, 2], tailor: [0, 2, 14, 2], gunsmith: [0, 3, 14, 2], pharmacy: [0, 3, 14, 2], hotel: [0, 5, 12, 2], cantina: [0, 3, 6, 2],
  mine: [300, 3, 6, 3], lumber: [0, 4, 6, 3], mill: [0, 4, 6, 3], brewery: [0, 5, 24, 3], warehouse: [0, 4, 20, 3], gambling: [0, 5, 24, 3],
  gas: [240, 3, 10, 2],   // otomobil çağında (js/fuel.js)
  post: [170, 3, 8, 4], school: [140, 3, 8, 4], land: [160, 2, 16, 4], bank: [0, 5, 24, 4], county: [420, 5, 30, 4],
};
const FND_WORKS = { mine: ['mine'], lumber: ['lumber'], farm: ['mill'], cattle: ['mill'], desert: [] };   // türüne göre iş yeri
const FND_IMAR = { well: [35, 0], lamp: [40, 6], street: [90, 8], gravel: [160, 14] };
const FND_NAMES = ['Hopewell', 'Kettle Bend', 'Mercy Flats', 'Two Wells', 'Cedar Rest', 'Lantern Hill', 'Dry Fork', 'Juniper', 'Redbud', 'Stillwater', 'Larkspur', 'Copper Bend', 'Willow Ford', 'Plainview', 'Barlow', 'Sparrow Creek', 'Ash Grove', 'Long Table'];
const FND_BN = () => ({
  house: Tr('Beş kişi barındırır. Evi olmayan aile gelmez.'), general: Tr('Un, tuz, çivi. Yokluğu ilk hissedilen dükkân.'), saloon: Tr('Akşamları herkes burada. Biraz gürültü, çok kira.'),
  stable: Tr('Posta arabası uğrar, at bakılır.'), doctor: Tr('Hastalık çıkınca kasaba boşalmaz.'), smith: Tr('Çivi, nal, menteşe. İnşaatlar da hızlanır.'), sheriff: Tr('İki kanun adamı. Baskınlar azalır.'), church: Tr('Pazar günü, düğün ve cenaze burada olur.'),
  butcher: Tr('Avcının getirdiği eti alır, halka satar.'), bakery: Tr('Sabah ekmeği.'), laundry: Tr('Çamaşır ve sıcak banyo.'), barber: Tr('Tıraş ve kasabanın bütün dedikodusu.'), tailor: Tr('Kumaş ve dikiş.'), gunsmith: Tr('Silah ve fişek.'), pharmacy: Tr('Doktorun yazdığı ilaçlar.'), hotel: Tr('Yolcu kalınca para bırakır.'), cantina: Tr('Saloonun ucuzu. Yemeği daha iyi.'),
  gas: Tr('Otomobili olan burada durur.'),
  mine: Tr('Altı kişiye iş. Damar burada, taşı çıkaran lazım.'), lumber: Tr('Altı kişiye iş. Kereste yerinden gelir, inşaat ucuzlar.'), mill: Tr('Altı kişiye iş. Çevredeki tarlaların unu.'), brewery: Tr('Dört kişiye iş, saloona ucuz bira.'), warehouse: Tr('Mal toptan gelir, dükkânlar boş kalmaz.'), gambling: Tr('Kirası yüksek, kavgası da.'),
  post: Tr('Mektup ve telgraf. Uzaktaki akrabalar da gelmeye başlar.'), school: Tr('Çocuklu aileler kalır.'), land: Tr('Tapu işleri burada görülür.'), bank: Tr('Parası olan da yerleşir.'), county: Tr('Artık haritada küçük harfle yazılmaz.'),
});
const FND_GRP = () => [Tr('Barınma'), Tr('Temel'), Tr('Esnaf'), Tr('İş Yerleri'), Tr('Kurumlar')];
const FND_NEED = () => ({ water: Tr('Su'), food: Tr('Yiyecek'), home: Tr('Barınma'), work: Tr('İş'), law: Tr('Güvenlik'), health: Tr('Sağlık'), faith: Tr('Kilise'), fun: Tr('Eğlence'), mail: Tr('Haberleşme'), school: Tr('Okul') });
/* halkın ağzından: eksik olan ne */
const FND_WISH = () => ({
  water: [Tr('Kuyuda sabah sıra oluyor. Geç kalan çamurlu su alıyor.'), Tr('Hanım kovayı dereden taşıyor. Günde altı kez. Saydım.'), Tr('Bir kuyu daha lazım bize. Kazması benden, küreği sizden.')],
  food: [Tr('Üç gündür fasulye yiyoruz. Çocuklar fasulyeye isim taktı.'), Tr('Un almak için yarım gün yol gidiyorum. Dönünce yemek yapacak halim kalmıyor.'), Tr('Tuz bitti. Komşuda da bitti. Onun komşusunda zaten yoktu.')],
  home: [Tr('Kardeşim gelmek istiyor ama nerede yatacak? Bizim evde ayakta uyunuyor artık.'), Tr('Arabada yatıyoruz hâlâ. Sırtım artık arabanın şeklini aldı.'), Tr('Bir göz oda yeter bize. Çatısı da olsun ama.')],
  work: [Tr('Sabah kalkıyorum, gidecek yerim yok. Kahveyi yavaş içiyorum.'), Tr('Elim iş tutar. Yeter ki biri iş göstersin.'), Tr('Böyle giderse Harlow\'a döneceğim. Orada en azından yük taşıyordum.')],
  law: [Tr('Dün gece birileri ahırın kilidini yokladı. Uyuyamadım.'), Tr('Şerif yok, kilit yok. Kapının arkasına sandalye koyuyorum.'), Tr('İki yabancı geçti dün. Hiçbir şey almadılar ama her şeye baktılar.')],
  health: [Tr('Küçük olan öksürüyor. En yakın doktor bir günlük yol.'), Tr('Dişimi demirci çekti. Demirciye bir sözüm yok ama...'), Tr('Annem yaşlı. Bir doktor olsa içimiz rahat ederdi.')],
  faith: [Tr('Pazar duasını ambarda yaptık. Tavuklar da katıldı.'), Tr('Kızım evlenecek. Nerede, onu bilmiyoruz.')],
  fun: [Tr('Akşam olunca herkes evine giriyor. Mezarlık gibi oluyor burası.'), Tr('Bir masa, bir şişe, dört sandalye. Fazlasını istemiyorum.')],
  mail: [Tr('Ablama yazdım, mektubu götürecek kimse yok. İki haftadır cebimde.'), Tr('Dünyada ne oluyor bilmiyoruz. Belki savaş çıktı, belki bitti.')],
  school: [Tr('Oğlan ona kadar sayıyor, sonra yine baştan başlıyor.'), Tr('Çocuklar bütün gün damda. Biri düşecek sonunda.')],
});
const FND_GLAD = () => [Tr('Dün gece ilk defa kapıyı kilitlemeyi unuttum. Sabah fark ettim.'), Tr('Kayınvalidem gelmiş, "burası fena değil" dedi. Siz onu tanımıyorsunuz, bu büyük laf.'), Tr('Bahçeye domates diktim. Demek ki kalıyoruz.'), Tr('Köpek de alıştı. Artık herkese havlamıyor, yalnız terziye.')];

const FoundSystems = {
  /* ---------------- kurulum, kayıt ---------------- */
  fndInit() { this.fnd = null; this.fndT = null; this.fndPl = null; },
  saveFnd() { return this.fnd; },
  /* işletmelerden ve gelişimden önce: kasaba dünyaya yerleşir. d: bütün kayıt (harita değiştiyse yeri uymayabilir) */
  loadFnd(f, d) {
    this.fndInit(); if (!f || typeof f !== 'object') return; if (!f.id) { this.fnd = f.ch ? { ch: 1 } : null; return; }
    for (const k of ['st', 'pl', 'ob', 'site', 'p']) if (!Array.isArray(f[k])) f[k] = []; if (!f.paid) f.paid = {};
    if (this.world._mapId !== f.map) {   // başka bir harita: yer artık uygun değilse masrafı geri ödenir
      const c = this.fndCheck(f.cx, f.cy, true); if (c.why) { if (d && d.dev && d.dev.ops) d.dev.ops = d.dev.ops.filter(o => o[1] !== f.id); this.bank = (this.bank || 0) + (f.sp || 0); this.fnd = { ch: 1 }; return; } f.map = this.world._mapId;
    }
    this.fnd = f; this.fndMount(f);
  },
  /* binalar dikildikten sonra: süren inşaatların iskelesi */
  fndReady() { const F = this.fnd, t = this.fndT; if (!t) return; for (const s of F.site) { if (!s.k) { this.fndMark(s); continue; } const b = this.bByKey(s.k); if (b) { b.fw = 1; b.wip = true; b.shut = true; this.dev.shut[s.k] = 1; } else delete s.k; } t._res = null; },
  fndOf(t) { return !!(t && t.fd); },
  fndPop(t = this.fndT) { if (!t) return 0; const m = this.resMem || {}, dead = (id) => m[id] && m[id].dead !== undefined; return t.fd.p.filter(p => !dead(t.id + ':' + p.i)).length + (this.kin ? this.kin.b.filter(c => c.t === t.id && !dead(c.id)).length : 0); },
  fndPrice(ty) { const B = FND_B[ty], v = B[0] || (BIZ[ty] ? Math.round(BIZ[ty].p * 0.45 / 5) * 5 : 200); return Math.round(v * (this.fndT && ty !== 'lumber' && this.fndHas('lumber') ? 0.85 : 1) / 5) * 5; },
  fndHas(ty) { return !!this.fndT && this.fndT.buildings.some(b => b.type === ty && !b.shut && !b.fw && !b.burnt); },
  fndOpen() { return this.fndT ? this.fndT.buildings.filter(b => !b.shut && !b.fw && !b.burnt) : []; },
  fndShops() { return this.fndOpen().filter(b => b.enter && b.staff && b.type !== 'sheriff'); },
  fndBeds() { const F = this.fnd; return this.fndOpen().filter(b => b.type === 'house' && b.home === undefined).length * FND.BEDS + F.ob.filter(o => o[1] === O.TENT).length * 2; },

  /* ---------------- yer ---------------- */
  /* (cx, cy) karosunda kasaba kurulur mu: { why, k tür, wat su uzaklığı, bad } */
  fndCheck(cx, cy, load) {
    const W = this.world, E = FND, r = { why: '', k: 'cattle', wat: null, bad: 0 }, no = (s) => { r.why = s; return r; };
    if (cx < E.EDGE || cy < E.EDGE || cx > WW - E.EDGE || cy > WH - E.EDGE) return no(Tr('Haritanın kıyısına çok yakın.'));
    for (const t of W.towns) if (!t.fd && Math.hypot(t.cx / TS - cx, t.cy / TS - cy) < E.GAP) return no(Tr`${t.n} çok yakın. Biraz daha uzaklaş.`);
    if (!load) for (const p of this.gangCamps()) if (!p.gone && this.campCleared[p.pid] === undefined && dist2(p.tx, p.ty, cx, cy) < E.CAMP ** 2) return no(Tr('Yakında haydut kampı var. Önce orayı temizle.'));
    for (const p of W.pois) if (p.type !== 'home' && p.kind !== 'home' && !p.home && dist2(p.tx, p.ty, cx, cy) < E.POI ** 2) return no(Tr`Burada zaten bir yer var: ${p.n}.`);
    let n = 0, wat = 0, roc = 0, own = 0;
    for (let y = -E.RY; y <= E.RY; y += 2) for (let x = -E.RX; x <= E.RX; x += 2) {
      if (x * x / E.RX ** 2 + y * y / E.RY ** 2 > 1) continue; const i = (cy + y) * WW + cx + x, tt = W.tile[i], f = W.flags[i]; n++;
      if (f & 2) return no(Tr('Demiryolu tam ortasından geçiyor.'));
      if (f & 8) { const b = W.buildings[W.bid[i]]; if (!b || b.home === undefined) return no(Tr('Burada başka bir yapı var.')); own++; }
      if (tt === T.FARM) return no(Tr('Burası birinin tarlası.'));
      if (isWaterT(tt) || tt === T.SWAMP || tt === T.MUD || tt === T.HOTWATER) wat++; else if (isCliffT(tt) || tt === T.ROCK || tt === T.MESA || (W.obj[i] === O.BOULDER)) roc++;
    }
    r.bad = (wat + roc) / n; if (wat / n > 0.12) return no(Tr('Zemin çok sulak. Ev temeli tutmaz.')); if (roc / n > 0.16) return no(Tr('Zemin çok kayalık ve engebeli.'));
    // çevresi: türü buradan gelir
    let q = 0, wood = 0, rock = 0, dry = 0, wd = 1e9;
    for (let y = -78; y <= 78; y += 4) for (let x = -78; x <= 78; x += 4) { const X = cx + x, Y = cy + y, d = Math.hypot(x, y); if (d > 78 || !W.inb(X, Y)) continue; const i = Y * WW + X, tt = W.tile[i]; q++; if (tt === T.FOREST || (W.obj[i] >= O.PINE && W.obj[i] <= O.OAK)) wood++; else if (isCliffT(tt) || tt === T.ROCK || tt === T.MESA) rock++; else if (tt === T.DESERT || tt === T.SAND || tt === T.REDROCK || tt === T.DRY) dry++; if (isWaterT(tt) && d < wd) wd = d; }
    r.wat = wd < 80 ? Math.round(wd) : null; r.k = rock / q > 0.1 ? 'mine' : wood / q > 0.26 ? 'lumber' : dry / q > 0.5 ? 'desert' : r.wat !== null && r.wat < 60 ? 'farm' : 'cattle'; return r;
  },
  /* kampın çevresindeki en iyi merkez ve cadde: kamp caddenin dışında kalır */
  fndBest(px, py, o) {
    const cx = px >> 4, cy = py >> 4; let best = null, why = '';
    for (const [dx, dy] of o ? [[12, 0], [-12, 0], [12, 10], [-12, -10], [18, 4], [-18, 4]] : [[0, 11], [0, -11], [10, 11], [-10, -11], [4, 16], [-4, -16]]) {
      const c = this.fndCheck(cx + dx, cy + dy); if (c.why) { why = why || c.why; continue; } const pts = this.fndMain(cx + dx, cy + dy, o), bad = this.fndBlocked(pts, 2); if (bad > 0) { why = why || Tr('Caddenin geçeceği yer kapalı: su, kaya ya da yapı var.'); continue; }
      if (!best || c.bad < best.bad) best = Object.assign(c, { cx: cx + dx, cy: cy + dy, o: o ? 1 : 0 }); if (best.bad < 0.03) break;
    }
    return best || { why };
  },
  /* ana cadde (karo): merkezden iki uca hafif kıvrımlı */
  fndMain(cx, cy, o) {
    const R = new RNG(((cx * 7349 + cy * 911) ^ this.seed) >>> 0), a = (o ? Math.PI / 2 : 0) + R.range(-0.16, 0.16), L = o ? 34 : 39, core = [];
    for (let k = -2; k <= 2; k++) { const f = Math.abs(k) === 2 ? R.range(-2, 2) : R.range(-4, 4) * (k ? 1 : 0.3); core.push([cx + Math.cos(a) * L * k / 2 - Math.sin(a) * f, cy + Math.sin(a) * L * k / 2 + Math.cos(a) * f]); }
    const ex = (p, q) => { const d = Math.atan2(q[1] - p[1], q[0] - p[0]); return [q[0] + Math.cos(d) * 8, q[1] + Math.sin(d) * 8]; };
    return World.chaikin([ex(core[1], core[0]), ...core, ex(core[3], core[4])], 3);
  },
  fndEach(pts, fn) { for (let i = 0; i < pts.length - 1; i++) { const [ax, ay] = pts[i], [bx, by] = pts[i + 1], n = Math.max(1, Math.ceil(dist(ax, ay, bx, by) * 2)); for (let s = 0; s <= n; s++) if (fn(lerp(ax, bx, s / n), lerp(ay, by, s / n), i) === false) return; } },
  /* sokağın geçemeyeceği karo sayısı */
  fndBlocked(pts, r) { const W = this.world; let n = 0; this.fndEach(pts, (x, y) => { W.carveCircle(x, y, r, (tx, ty, d, i) => { const tt = W.tile[i]; if ((W.flags[i] & 10) || isWaterT(tt) || isCliffT(tt)) n++; }); }); return n; },
  /* en yakın yola bağlanan patika: { p: noktalar, len, b: hangi yol } ya da null */
  fndRoute(gates) {
    const W = this.world, C = W.cost, B = W.bcell; if (!C) return null; let L = [];
    W.roads.forEach((r, ri) => { if (r.a === 'fnd1') return; for (let k = 0; k < r.pts.length; k += 3) { const x = r.pts[k][0] / TS, y = r.pts[k][1] / TS, tt = W.tile[(y | 0) * WW + (x | 0)]; if (tt === T.BRIDGE || isWaterT(tt)) continue; gates.forEach((g, gi) => L.push([Math.hypot(g.x - x, g.y - y), x, y, gi, ri])); } });
    L.sort((a, b) => a[0] - b[0]); if (!L.length || L[0][0] > FND.ROADMAX) return null; const pick_ = [L[0]]; for (const q of L) { if (pick_.length >= 3) break; if (q[0] < FND.ROADMAX && pick_.every(p => Math.hypot(p[1] - q[1], p[2] - q[2]) > 60)) pick_.push(q); }
    const cost = (ni) => { const x = (ni % CW) * CG, y = ((ni / CW) | 0) * CG; if (B && B[ni]) return 1e6; let rail = 0; for (const [dx, dy] of [[1, 1], [3, 1], [1, 3], [3, 3]]) { const i = (y + dy) * WW + x + dx, tt = W.tile[i]; if ((W.flags[i] & 8) || isWaterT(tt) || isCliffT(tt)) return 1e6; if (W.flags[i] & 2) rail = 1; } return Math.min(40, C[ni] >= 1e5 ? 40 : C[ni]) + (rail ? 8 : 0); };
    for (const q of pick_) {
      const g = gates[q[3]], cl = (v, m) => clamp((v / CG) | 0, 0, m - 1), p = W.astar(cl(g.x, CW), cl(g.y, CHH), cl(q[1], CW), cl(q[2], CHH), cost); if (!p) continue;
      p[0] = [g.x, g.y]; p[p.length - 1] = [q[1], q[2]]; let len = 0; for (let i = 1; i < p.length; i++) len += dist(p[i - 1][0], p[i - 1][1], p[i][0], p[i][1]); if (len > FND.ROADMAX * 1.4) continue;
      return { p: p.map(a => [Math.round(a[0] * 10) / 10, Math.round(a[1] * 10) / 10]), len: Math.round(len), b: W.roads[q[4]].b || W.roads[q[4]].a || '' };
    }
    return null;
  },
  fndCost(rd) { return Math.round((FND.BASE + (rd ? rd.len * FND.ROAD : 0)) / 5) * 5; },

  /* ---------------- kasabayı dünyaya yerleştir ---------------- */
  fndMount(F) {
    const W = this.world, rx = F.o ? FND.RY + 5 : FND.RX, ry = F.o ? FND.RX - 5 : FND.RY, main = this.fndMain(F.cx, F.cy, F.o), px = (p) => [p[0] * TS + 8, p[1] * TS + 8];
    const t = { id: F.id, n: F.n, sz: 's', px: F.cx / WW, py: F.cy / WH, desc: '', b: [], x: F.cx - rx - 3, y: F.cy - ry - 3, w: (rx + 3) * 2, h: (ry + 3) * 2, cx: F.cx * TS, cy: F.cy * TS, buildings: [], streetPts: [], hitch: [], gates: [], rx, ry, modern: false, parks: [], lots: [], fd: F };
    Object.defineProperty(t, 'desc', { get: () => Tr('Senin kurduğun kasaba.'), enumerable: true, configurable: true });
    this.fndT = t; W.towns.push(t); this.fndCarve(main, 1.55); t.ridePath = main.map(px); t.gates.push({ x: Math.round(main[0][0]), y: Math.round(main[0][1]) }, { x: Math.round(main[main.length - 1][0]), y: Math.round(main[main.length - 1][1]) });
    const mid = main[main.length >> 1]; t.plaza = { x: mid[0], y: mid[1] }; t.spawn = { x: mid[0] * TS + 8, y: (mid[1] + 1) * TS + 8 }; this.fndPts(main); W.carveCircle(mid[0], mid[1], 3.4, (tx, ty, d, i) => { if (!(W.flags[i] & 10) && DEV_GROUND.has(W.tile[i])) { W.tile[i] = d < 2.8 ? T.ROAD : T.TOWN; W.flags[i] |= 5; if (devVeg(W.obj[i])) W.obj[i] = 0; } });
    for (const s of F.st) { this.fndCarve(s, 1.05); this.fndPts(s); }
    if (F.rd) { const sm = World.chaikin(F.rd, 2); W.rasterRoad(sm, 1.1, 'road'); this.fndEach(sm, (x, y) => { W.carveCircle(x, y, 1.7, (tx, ty, d, i) => { if (devVeg(W.obj[i])) W.obj[i] = 0; }); }); W.roads.push({ a: F.id, b: F.rb || '', pts: sm.map(px) }); for (let k = 0; k < sm.length; k += 20) { const S = sm.slice(k, k + 22), X = S.map(p => p[0]), Y = S.map(p => p[1]); W.refreshArea(Math.floor(Math.min(...X)) - 4, Math.floor(Math.min(...Y)) - 4, Math.ceil(Math.max(...X)) + 4, Math.ceil(Math.max(...Y)) + 4); } }
    for (const [i, o] of F.ob) if (!(W.flags[i] & 8) && (!W.obj[i] || devVeg(W.obj[i]))) W.obj[i] = o;
    this.devPrep(t); W.refreshArea(t.x - 12, t.y - 12, t.x + t.w + 12, t.y + t.h + 12); this._legendTown = null; return t;
  },
  /* planlanan sokakların karoları: açılana dek üstlerine yapı gelmez */
  fndPlan(t) { if (t._pl) return t._pl; const S = new Set(); for (const s of t.fd.pl || []) this.fndEach(s, (x, y) => { this.world.carveCircle(x, y, 2.1, (tx, ty, d, i) => { S.add(i); }); }); return (t._pl = S); },
  fndCarve(pts, r) {
    const W = this.world; this.fndEach(pts, (x, y) => { W.carveCircle(x, y, r + 5.4, (tx, ty, d, i) => {
      if (d > r + 2.4) { if (W.obj[i] >= O.PINE && devVeg(W.obj[i]) && !(W.flags[i] & 8) && SOLID_O[W.obj[i]] && hash2(tx, ty, 73) < 0.88) W.obj[i] = 0; return; }   // cadde kenarındaki ağaçlar kesilir, tek tük kalan olur
      const tt = W.tile[i]; if ((W.flags[i] & 10) || isWaterT(tt) || isCliffT(tt) || tt === T.BRIDGE) return;
      if (d <= r) { if (tt !== T.PLANK && !isStoneT(tt)) W.tile[i] = T.ROAD; W.flags[i] |= 5; W.obj[i] = 0; } else if (d <= r + 1.1 + hash2(tx, ty, 71) * 1.2) { if (DEV_GROUND.has(tt)) W.tile[i] = T.TOWN; W.flags[i] |= 5; if (devVeg(W.obj[i])) W.obj[i] = 0; }
    }); });
  },
  fndPts(pts) { const t = this.fndT; let k = 0; this.fndEach(pts, (x, y) => { if (k++ % 6 === 0 && x > t.x && y > t.y && x < t.x + t.w && y < t.y + t.h) t.streetPts.push({ x: x * TS + 8, y: y * TS + 8 }); }); },
  /* sokak eklenince: sokak karoları yeniden sayılır, döşeli yüzey yenilere de gelir */
  fndPrep(t) { const lv = this.devStreetLv(t), W = this.world, K = t._dv; if (lv && K) for (let k = 0; k < K.st.length; k++) W.tile[K.st[k]] = K.so[k]; this.devPrep(t); if (lv) this.devStreet(t, lv); },

  /* ---------------- kuruluş ---------------- */
  fndCharter() { if (this.fnd || !this.spend(FND.CHARTER)) return false; this.fnd = { ch: 1 }; Audio_.ui('cash'); UI.toast(Tr('Kuruluş Beratı'), Tr('Beğendiğin yerde kampını kur, kamptan Kasaba Kur\'u seç.'), 'ok'); return true; },
  /* kurucular: iki aile, iki çadır, bir kuyu, yapımı süren ilk ev */
  fndStart(c, name, free) {
    const W = this.world; if (!this.fnd || !this.fnd.ch || !this.camp) return false; const main = this.fndMain(c.cx, c.cy, c.o), G2 = [main[0], main[main.length - 1]].map(p => ({ x: Math.round(p[0]), y: Math.round(p[1]) })), rd = c.rd === undefined ? this.fndRoute(G2) : c.rd, cost = this.fndCost(rd);
    if (!free && !this.spend(cost)) return false;
    const F = this.fnd = { id: 'fnd1', n: String(name).slice(0, 22), map: W._mapId, k: c.k, cx: c.cx, cy: c.cy, o: c.o, d: this.day, sp: cost + FND.CHARTER, st: [], pl: [], rd: rd ? rd.p : null, rb: rd ? rd.b : '', ob: [], site: [], p: [], ps: 0, fs: 0, ss: 0, paid: {}, wat: c.wat };
    const t = this.fndMount(F); this.dev.towns[F.id] = { tier: 0, prog: 0.05, ghost: false, g: 0, pk: this.devV0(t) }; this.devMirror(); this.visited.add(F.id);
    for (let k = 0; k < FND.STREETS; k++) { const s = this.fndSide(); if (!s) break; F.pl.push(s); } t._pl = null;   // imar planı: yan sokakların yeri baştan ayrılır
    this.fndPut(O.WELL, 5); this.fndPut(O.BOARD, 3); this.fndPut(O.TENT, 6); this.fndPut(O.TENT, 6);
    const spot = this.devSpot(t, 'house', { x: this.player.x >> 4, y: this.player.y >> 4 }) || this.devSpot(t, 'house'); if (spot) { const s = this.fndSite('house', spot, 0); s.w = s.n / 2; this.fndRaise(s); }
    this.fndFamily({ k: 'fam' }); this.fndFamily({ k: 'pair' }); this.mayRec(t); W.buildMapImage(true); this.fndRefresh(true); t.spawned = false;
    this.dev.log.push({ y: this.year, t: F.id, k: 'found', v: this.player.name }); this.dev.fresh = this.dev.fresh || []; this.stat('founded', 1); this.addHonor(4); Audio_.ui('ok'); UI.toast(F.n, Tr('Kasaban kuruldu. Meydandaki panoda defterin duruyor.'), 'biz'); return true;
  },
  /* caddeye yakın boş bir yere kuyu, pano, çadır */
  fndPut(o, off, far = 0) {
    const W = this.world, t = this.fndT, F = this.fnd, PL = this.fndPlan(t), pl = t.plaza, c = [], ok = (x, y) => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const i = (y + dy) * WW + x + dx, tt = W.tile[i]; if (!W.inb(x + dx, y + dy) || PL.has(i) || (W.flags[i] & 10) || (W.obj[i] && !devVeg(W.obj[i])) || !DEV_GROUND.has(tt)) return false; } return !F.site.some(s => x >= s.x - 2 && x <= s.x + s.W + 1 && y >= s.y - 2 && y <= s.y + s.H + 2) && !t.buildings.some(b => Math.abs(b.doorI % WW - x) < 3 && y >= b.y + b.h && y < b.y + b.h + 5); };
    for (const p of t.streetPts) for (let k = 0; k < 8; k++) { const a = k * TAU / 8, x = Math.round(p.x / TS + Math.cos(a) * off), y = Math.round(p.y / TS + Math.sin(a) * off); if (!ok(x, y) || F.ob.some(q => q[1] === o && Math.hypot(q[0] % WW - x, (q[0] / WW | 0) - y) < (far || 4))) continue; c.push([Math.hypot(x - pl.x, y - pl.y) + hash2(x, y, 5) * 3, y * WW + x]); }
    if (!c.length) return false; c.sort((a, b) => a[0] - b[0]); const i = c[0][1], x = i % WW, y = (i / WW) | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const j = i + dy * WW + dx; if (devVeg(W.obj[j])) W.obj[j] = 0; W.flags[j] |= 5; } W.obj[i] = o; F.ob.push([i, o]); W.refreshArea(x - 2, y - 2, x + 2, y + 2); return true;
  },

  /* ---------------- imar: yapı ---------------- */
  /* önce kasanın parası, yetmezse cebin (yalnız başkanken) */
  fndCan(p) { const R = this.may.t[this.fndT.id]; return this.player.money + (this.mayMe(this.fndT) && R ? R.c : 0) >= p; },
  fndPay(p) { if (!this.fndCan(p)) return false; const R = this.may.t[this.fndT.id], c = this.mayMe(this.fndT) && R ? Math.min(R.c, p) : 0; if (p - c > 0.004 && !this.spend(Math.round((p - c) * 100) / 100)) return false; if (c) R.c = bizR2(R.c - c); this.fnd.sp = (this.fnd.sp || 0) + p; return true; },
  fndWhy(ty) { const n = FND_B[ty][2], pop = this.fndPop(); if (pop < n) return Tr`En az ${n} kişi gerek, şu an ${pop}.`; if (ty === 'school' && this.maySchool(this.fndT)) return Tr('Zaten var.'); return this.fndCan(this.fndPrice(ty)) ? '' : Tr('Yeterli para yok.'); },
  fndTypes() { const k = this.fnd.k; return Object.keys(FND_B).filter(ty => (FND_B[ty][3] !== 3 || !['mine', 'lumber', 'mill'].includes(ty) || (FND_WORKS[k] || []).includes(ty)) && (ty !== 'cantina' || k === 'desert' || k === 'cattle') && (ty !== 'gas' || this.year >= CAR_YEAR)); },
  /* elle seçilen yer: adım adım önünde gezen dikdörtgen */
  fndPlace(ty) { this.fndPl = { ty, t: 0 }; UI.closeAll(); this.fndGhost(true); UI.feed(Tr('Yürü ve dön; yapı önünde gezer. Kapısı güneye bakar.')); },
  fndGhost(force) {
    const Q = this.fndPl, P = this.player, t = this.fndT; if (!Q) return; if (!t || this.curTown !== t.id || P.riding || this.insideB || P.dead) { if (!force) this.fndPlaceEnd(); return; } if (!force && this.t < Q.t) return; Q.t = this.t + 0.18;
    const D = BUILDINGS[Q.ty], x = Math.round((P.x / TS) + Math.cos(P.ang) * (D.w / 2 + 2.2) - D.w / 2), y = Math.round((P.y / TS) + Math.sin(P.ang) * (D.h / 2 + 2.6) - D.h / 2); if (Q.x === x && Q.y === y && !force) return; Q.x = x; Q.y = y; Q.sp = this.devSpot(t, Q.ty, null, { x, y, r: 3 }); this.homePreview = { tx: Q.sp ? Q.sp.x : x, ty: Q.sp ? Q.sp.y : y, w: D.w, h: D.h, bad: !Q.sp };   // en yakın uygun yere oturur
  },
  fndPlaceEnd() { this.fndPl = null; this.homePreview = null; },
  fndPlaceOk() { const Q = this.fndPl; if (!Q) return; if (!Q.sp) { const I = this.devInside(this.fndT), D = BUILDINGS[Q.ty]; UI.feed(I(Q.x, Q.y, 2) && I(Q.x + D.w, Q.y + D.h, 2) ? Tr('Sığmıyor. Yol, bina ya da kapı önü var.') : Tr('Kasabanın dışında kalıyor.'), 'warn'); return; } const ty = Q.ty, sp = Q.sp; this.fndPlaceEnd(); this.fndBuild(ty, sp); },
  fndBuild(ty, spot, o = {}) {
    const t = this.fndT, P = this.player, p = o.free ? 0 : this.fndPrice(ty); if (!o.free) { const w = this.fndWhy(ty); if (w) { UI.feed(w, 'warn'); return null; } }
    const near = dist2(P.x, P.y, t.cx, t.cy) < 900 * 900, sp = spot || this.devSpot(t, ty, near ? { x: P.x >> 4, y: P.y >> 4 } : null) || this.devSpot(t, ty); if (!sp) { if (!o.free) UI.feed(Tr('Kalfa uygun yer bulamadı. Yan sokak açmak yer açar.'), 'warn'); return null; }
    if (!o.free && !this.fndPay(p)) return null; const s = this.fndSite(ty, sp, p, o); this.fndMark(s); Audio_.ui('cash'); this.world.refreshArea(s.x - 2, s.y - 2, s.x + s.W + 2, s.y + s.H + 3); if (!o.free) UI.feed(Tr`${BUILDINGS[ty].n}: temel atıldı, ${this.fndDays(s)} gün sürer.`); return s;
  },
  fndSite(ty, sp, p, o = {}) { const D = BUILDINGS[ty], s = Object.assign({ i: ++this.fnd.ss, ty, x: sp.x, y: sp.y, W: D.w, H: D.h, pa: sp.path, w: 0, n: FND_B[ty][1], p, d: this.day }, o.who ? { who: o.who } : null); this.fnd.site.push(s); return s; },
  fndCrew() { const n = this.fndT ? this.residents(this.fndT).filter(r => !r.dead && !OCCS[r.occ].kid && r.occ !== 'elder' && r.occ !== 'homemaker').length : 0; return Math.min(4, 1.2 + n * 0.08 + (this.fndHas('smith') ? 0.4 : 0)); },
  fndDays(s) { const L = this.fnd.site, k = L.indexOf(s); let need = 0; for (let i = 0; i <= k; i++) need += L[i].n - L[i].w; return Math.max(1, Math.ceil(Math.max((s.n - s.w) / 1.25, need / this.fndCrew()))); },
  /* şantiye: arsa düzlenir, kereste ve malzeme yığılır */
  fndMark(s) {
    const W = this.world, put = (lx, ly, o) => { const i = (s.y + ly) * WW + s.x + lx; if (!W.obj[i]) W.obj[i] = o; }; for (let y = s.y; y < s.y + s.H; y++) for (let x = s.x; x < s.x + s.W; x++) { const i = y * WW + x; if (W.flags[i] & 8) continue; if (devVeg(W.obj[i])) W.obj[i] = 0; if (DEV_GROUND.has(W.tile[i])) W.tile[i] = T.TOWN; W.flags[i] |= 5; }
    for (let x = 0; x < s.W; x++) put(x, 0, O.FENCEH); put(1, 2, O.CRATE); put(2, 2, O.CRATE); put(s.W - 2, 2, O.BARREL); put(2, s.H - 2, O.RUINWALL); put(s.W - 3, s.H - 2, O.RUINWALL);
  },
  /* yarı yol: iskeleli bina dikilir, kapısı kapalı */
  fndRaise(s) {
    const W = this.world, t = this.fndT, D = this.dev; for (let y = s.y; y < s.y + s.H; y++) for (let x = s.x; x < s.x + s.W; x++) { const i = y * WW + x; if (!(W.flags[i] & 8)) W.obj[i] = 0; }
    const b = this.devPlace(t, s.ty, { tier: 0, prog: 0 }, true, null, { x: s.x, y: s.y, path: s.pa }); if (!b) return null; s.k = b.dkey; b.fw = 1; this.devSetShut(b, true); (D.wip || (D.wip = {}))[s.k] = [this.day, 1e6, Math.max(1, bLv(b))]; b.wip = true; this.devRefresh(t, new Set([b])); this.unstickOwned(); return b;
  },
  fndDone(s, quiet) {
    const F = this.fnd, t = this.fndT, b = s.k && this.bByKey(s.k) || this.fndRaise(s); F.site.splice(F.site.indexOf(s), 1); if (!b) return; delete this.dev.wip[s.k]; delete b.wip; b.fw = 0; this.devSetShut(b, false); F.paid[s.k] = s.p; const R = this.mayRec(t); if (R) R.a = Math.min(100, R.a + 2);
    if (s.ty !== 'house') this.dev.log.push({ y: this.year, t: t.id, k: 'open', v: s.ty }); if (s.ty === 'school' && R) { R.s = 2; R.so = 1; } if (s.who) this.fndFamily({ k: 'keeper', w: s.k, n: s.who.n, s: s.who.s });
    if (s.ty === 'house' && t.buildings.filter(x => x.type === 'house' && !x.fw).length >= 3 && F.ob.some(o => o[1] === O.TENT)) { for (const o of F.ob) if (o[1] === O.TENT) { this.world.obj[o[0]] = 0; this.world.refreshArea(o[0] % WW - 1, (o[0] / WW | 0) - 1, o[0] % WW + 1, (o[0] / WW | 0) + 1); } F.ob = F.ob.filter(o => o[1] !== O.TENT); }
    this.fndHouse(); this.devRefresh(t, new Set([b])); if (!quiet) UI.feed(Tr`🔨 ${t.n}: ${BUILDINGS[s.ty].n} bitti.`, 'good');
  },
  /* şantiyede iki saat çalış */
  fndToil(s) {
    const P = this.player, k = 'fw' + s.i; if ((this.dailyTalk[k] || 0) >= 2) { UI.feed(Tr('Bugün bu şantiyede yeterince çalıştın.'), 'warn'); return; } if (P.energy < 15) { UI.feed(Tr('Çalışamayacak kadar yorgunsun.'), 'warn'); return; } this.dailyTalk[k] = (this.dailyTalk[k] || 0) + 1; s.w += 0.5; P.energy = Math.max(0, P.energy - 12); P.hunger = Math.max(0, P.hunger - 6); P.thirst = Math.max(0, P.thirst - 8); this.skillXp('strength', 6); Audio_.play('hammer') || Audio_.thud(0.25);
    const R = this.mayRec(this.fndT); if (R) R.a = Math.min(100, R.a + 0.6); this.advanceClock(120); this.fndSites(); if (this.fnd.site.includes(s)) UI.feed(Tr`🔨 İki saat çalıştın. İnşaat: %${Math.round(s.w / s.n * 100)}`);
  },
  fndSites() { for (const s of this.fnd.site.slice()) { if (!s.k && s.w >= s.n / 2) this.fndRaise(s); if (s.w >= s.n - 0.001) this.fndDone(s); } },

  /* ---------------- imar: altyapı ---------------- */
  fndImarWhy(k) { const [, n] = FND_IMAR[k], pop = this.fndPop(), F = this.fnd; if (pop < n) return Tr`En az ${n} kişi gerek, şu an ${pop}.`; if (k === 'street' && !F.pl.length) return Tr('Kasaba bu kadar sokağı doldursun önce.'); if (k === 'gravel' && this.devStreetLv(this.fndT) >= 1) return Tr('Zaten var.'); return this.fndCan(FND_IMAR[k][0]) ? '' : Tr('Yeterli para yok.'); },
  fndImar(k) {
    const w = this.fndImarWhy(k), t = this.fndT, F = this.fnd, D = this.dev, W = this.world; if (w) { UI.feed(w, 'warn'); return false; } const none = () => { UI.feed(Tr('Uygun yer yok.'), 'warn'); return false; };
    if (k === 'well') { if (!this.fndPut(O.WELL, 4, 13) && !this.fndPut(O.WELL, 6, 8)) return none(); }
    else if (k === 'lamp') { const L = this.devLampSpots(t, 5); if (!L.length) return none(); const op = ['l', t.id, L]; D.ops.push(op); this.devLampsApply(op); D.lamps[t.id] = (D.lamps[t.id] || 0) + L.length; this.devRefresh(t); }
    else if (k === 'street') { const s = F.pl.shift(); t._pl = null; if (!s) return none(); F.st.push(s); this.fndCarve(s, 1.05); this.fndPts(s); this.fndPrep(t); this.devRefresh(t); W.buildMapImage(true); }
    else if (k === 'gravel') { D.st[t.id] = 1; this.devStreet(t, 1); this.devRefresh(t); }
    this.fndPay(FND_IMAR[k][0]); const R = this.mayRec(t); if (R) R.a = Math.min(100, R.a + 2.5); Audio_.ui('cash'); return true;
  },
  /* yan sokak: caddeden dik ayrılır, bina ya da suya gelince durur */
  fndSide() {
    const F = this.fnd, W = this.world, I = this.devInside(this.fndT), main = this.fndMain(F.cx, F.cy, F.o), n = main.length, used = F.st.concat(F.pl).map(s => [s[0][0], s[0][1], s[s.length - 1]]), R = new RNG((F.cx * 31 + F.cy * 17 + (F.st.length + F.pl.length) * 977) >>> 0); let best = null;
    for (const f of [0.3, 0.68, 0.5, 0.4, 0.6, 0.24, 0.76]) for (const sd of (F.st.length + F.pl.length) % 2 ? [-1, 1] : [1, -1]) {
      const k = Math.round(f * (n - 1)), p = main[k], q = main[Math.min(n - 1, k + 1)], a0 = Math.atan2(q[1] - p[1], q[0] - p[0]) + sd * (Math.PI / 2 + R.range(-0.2, 0.2)), P = [[p[0], p[1]]]; let a = a0, x = p[0], y = p[1];
      for (let s = 0; s < 14; s++) { a += R.range(-0.09, 0.09); const nx = x + Math.cos(a) * 2, ny = y + Math.sin(a) * 2; let bad = !I(Math.round(nx), Math.round(ny), -1); if (s > 0) W.carveCircle(nx, ny, 2.2, (tx, ty, d, i) => { const tt = W.tile[i]; if ((W.flags[i] & 10) || isWaterT(tt) || isCliffT(tt) || F.site.some(z => tx >= z.x - 1 && tx <= z.x + z.W && ty >= z.y - 1 && ty <= z.y + z.H + 1) || F.ob.some(o => o[0] === i)) bad = true; }); if (bad) break; x = nx; y = ny; P.push([x, y]); }
      const len = (P.length - 1) * 2, near = used.some(u => (Math.hypot(u[0] - p[0], u[1] - p[1]) < 12) && Math.hypot(u[2][0] - x, u[2][1] - y) < 18); if (len < 9 || near) continue; if (!best || len > best.len + 4) best = { len, P }; if (len >= 22) break;
    }
    return best ? World.chaikin(best.P, 1).map(p => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10]) : null;
  },

  /* ---------------- halk ---------------- */
  fndFamily(o = {}) {
    const F = this.fnd, f = ++F.fs, L = [], wk = () => pick({ mine: ['miner', 'miner', 'laborer'], lumber: ['lumberman', 'lumberman', 'laborer'], farm: ['farmhand', 'farmhand', 'laborer'], cattle: ['farmhand', 'laborer'], desert: ['laborer', 'laborer', 'farmhand'] }[F.k] || ['laborer']), add = (occ, x) => { const p = Object.assign({ i: ++F.ps, f, o: occ, d: this.day, sd: rndi(1, 1e9) }, x); L.push(p); F.p.push(p); return p; };
    const k = o.k || (chance(0.62) ? 'fam' : chance(0.5) ? 'pair' : 'solo');
    if (k === 'keeper') { add('keeper', Object.assign({ w: o.w }, o.n ? { n: o.n, s: o.s } : null)); if (chance(0.45) && this.fndFree() >= 2) add('homemaker'); }
    else { add(o.occ || wk(), o.n ? { n: o.n, s: o.s, lk: o.lk } : null); if (k !== 'solo') add(chance(0.75) ? 'homemaker' : wk()); if (k === 'fam') { for (let q = rndi(1, 3); q > 0; q--) add('kid'); if (chance(0.16)) add('elder'); } }
    this.fndHouse(); return L;
  },
  fndFree() { return this.fndBeds() - this.fndPop(); },
  /* evler: aile bölünmeden, boş yatağı yeten eve; evi yanan ya da çadırda kalan boşalana geçer */
  fndHouse() {
    const F = this.fnd, H = this.fndOpen().filter(b => b.type === 'house' && b.home === undefined).map(b => [b.dkey, FND.BEDS]), M = new Map(H), fam = new Map(); for (const p of F.p) { if (!fam.has(p.f)) fam.set(p.f, []); fam.get(p.f).push(p); }
    const wait = []; for (const L of fam.values()) { const h = L[0].h; if (h && M.has(h) && M.get(h) >= L.length) { M.set(h, M.get(h) - L.length); for (const p of L) p.h = h; } else wait.push(L); }
    for (const L of wait.sort((a, b) => b.length - a.length)) { const h = H.map(q => q[0]).filter(k => M.get(k) >= Math.min(L.length, FND.BEDS)).sort((a, b) => M.get(a) - M.get(b))[0]; for (const p of L) if (h) p.h = h; else delete p.h; if (h) M.set(h, M.get(h) - L.length); }
  },
  /* sakin listesi (js/townlife.js residents): kayıtlı kişiler, aile aile */
  fndFolk(t, list, mk, setR) {
    const F = t.fd, H = new Map(), heat = this.world.climateAt(t.cx, t.cy), any = t.buildings.find(b => !b.shut && b.enter) || t.buildings[0], sn = this.kin.sn;
    for (const p of F.p) {
      setR(new RNG(p.sd)); const w = p.w && this.bByKey(p.w), ok = w && !w.shut && !w.fw, r = mk(p.o === 'keeper' && !ok ? 'laborer' : p.o, ok ? { work: w } : {}, t.id + ':' + p.i), hb = p.h && this.bByKey(p.h);
      if (p.n) { if (p.s && p.s !== r.sex) { r.sex = p.s; r.look = randomLook(p.s, new RNG(p.sd)); dressOcc(r.look, r.occ, r.work && r.work.type, heat); } if (p.lk) r.look = Object.assign({}, p.lk); r.name = p.n; }
      r.home = hb && !hb.shut && !hb.fw ? hb : ok ? w : any; r._p = p; if (p.d === this.day && this.day > F.d) r.inside = 'away'; if (!H.has(p.f)) H.set(p.f, []); H.get(p.f).push(r);
    }
    this.kin.sn = 1; for (const L of H.values()) { const nm = L.map(r => r._p.n); this.kinHouse(L); L.forEach((r, i) => { if (nm[i]) r.name = nm[i]; r.arr = r._p.d; delete r._p; }); } this.kin.sn = sn;
  },
  /* sakinler değişti: listeyi yenile, gidenleri dünyadan al */
  fndRefresh() { const t = this.fndT; t._res = null; if (!this.player) return; const L = this.residents(t), keep = new Set(L); for (const e of this.ents) if (e.res && e.res.t === t && !keep.has(e.res) && !e.dead) e.remove = true; },
  fndJobs() { return 3 + this.fnd.site.length * 2 + this.fndOpen().reduce((a, b) => a + ({ house: 0, mine: 6, lumber: 6, mill: 6, brewery: 4, warehouse: 4, hotel: 3, saloon: 3, stable: 2, gambling: 3, bank: 2 }[b.type] === undefined ? 1.5 : { house: 0, mine: 6, lumber: 6, mill: 6, brewery: 4, warehouse: 4, hotel: 3, saloon: 3, stable: 2, gambling: 3, bank: 2 }[b.type]), 0); },
  /* ihtiyaçlar: [ad, 0..1, ağırlık] (küçük yerleşim az şey ister) */
  fndNeeds() {
    const t = this.fndT, F = this.fnd, n = Math.max(1, this.fndPop()), h = (k) => (this.fndHas(k) ? 1 : 0), L = [], add = (k, v, w) => { if (w > 0) L.push([k, clamp(v, 0, 1), w]); }, R = this.may.t[t.id], kids = F.p.filter(p => p.o === 'kid').length, adults = F.p.filter(p => !['kid', 'elder', 'homemaker'].includes(p.o)).length || 1;
    add('water', (F.ob.filter(o => o[1] === O.WELL).length * FND.WELL + (F.wat !== null && F.wat < 34 ? 10 : 0)) / n, 1.3); add('food', h('general') * 0.6 + h('butcher') * 0.3 + h('bakery') * 0.3 + h('mill') * 0.2 + h('cantina') * 0.2 + (n < 8 ? 0.45 : n < 14 ? 0.15 : 0), 1.4); add('home', this.fndBeds() / n, 1.3); add('work', this.fndJobs() / adults, 1.2);
    add('law', h('sheriff') * 0.8 + (R ? R.l * 0.1 : 0) + (n < 12 ? 0.4 : 0.1), n < 8 ? 0 : 1); add('health', h('doctor') * 0.85 + h('pharmacy') * 0.15 + (n < 12 ? 0.3 : 0), n < 6 ? 0 : 0.9); add('fun', h('saloon') * 0.7 + h('cantina') * 0.4 + h('gambling') * 0.3 + h('hotel') * 0.1, n < 6 ? 0 : 0.6); add('faith', h('church'), n < 10 ? 0 : 0.6); add('mail', h('post'), n < 14 ? 0 : 0.5); add('school', this.maySchool(t) && !this.maySchool(t).fw ? 1 : 0, kids < 4 ? 0 : 0.6); return L;
  },
  fndWant() { let a = 0, w = 0; for (const [, v, q] of this.fndNeeds()) { a += v * q; w += q; } const R = this.may.t[this.fndT.id]; return clamp(12 + 80 * (w ? a / w : 0.5) + (R ? [6, 0, -9][R.x] : 0), 0, 100); },
  /* halkın dilindeki iki söz: en eksik iki ihtiyaç; eksik yoksa memnun olan konuşur */
  fndVoices() {
    const L = this.residents(this.fndT).filter(r => !r.dead && !OCCS[r.occ].kid && r.occ !== 'baby'), W = FND_WISH(), D = this.day, out = [], low = this.fndNeeds().filter(q => q[1] < 0.75).sort((a, b) => (1 - b[1]) * b[2] - (1 - a[1]) * a[2]).slice(0, 2); if (!L.length) return out; const who = (k) => L[Math.floor(hash2(D, k, 91) * L.length)];
    low.forEach(([k], i) => { const A = W[k]; let r = who(i + 3); if (k === 'health' || k === 'school') r = L.find(q => q.occ === 'homemaker' && !out.some(o => o[0] === q)) || r; out.push([r, A[Math.floor(hash2(D, i + 11, 92) * A.length)], k]); }); if (!low.length) { const A = FND_GLAD(); out.push([who(7), A[D % A.length], '']); } return out;
  },

  /* ---------------- gün ---------------- */
  fndDaily() {
    const F = this.fnd, t = this.fndT; if (!t) return; const m = this.resMem || {}, n0 = F.p.length, R = this.mayRec(t); let ch = false;
    F.p = F.p.filter(p => { const q = m[t.id + ':' + p.i]; return !(q && q.dead !== undefined && this.day - q.dead >= 3); }); if (F.p.length !== n0) ch = true;
    // inşaat: ekip en öndeki şantiyelere bölünür
    let c = this.fndCrew(); for (const s of F.site) { const q = Math.min(1.25, c, s.n - s.w); s.w += Math.max(0, q); c -= q; if (c <= 0) break; } this.fndSites();
    // kiralar ve kurucunun payı
    const inc = this.fndIncome(); if (R) { R.c = bizR2(R.c + inc * (1 - FND.SHARE)); if (this.mayMe(t)) R.w = bizR2((R.w || 0) + inc * FND.SHARE); R.a = clamp(R.a + (this.fndWant() - R.a) * 0.16, 0, 100); }
    const mood = R ? R.a : 50, pop = this.fndPop();
    // esnaf: boş dükkâna gelen olur
    for (const b of this.fndShops()) if (!this.bizOf(b) && !F.p.some(p => p.w === b.dkey) && !F.site.some(s => s.k === b.dkey) && chance(0.75)) { this.fndFamily({ k: 'keeper', w: b.dkey }); ch = true; }
    if (pop >= 10 && this.day % 3 === 0 && !F.p.some(p => p.o === 'sweeper')) { const p = F.p.find(p => p.o === 'laborer' || p.o === 'farmhand'); if (p) { p.o = 'sweeper'; ch = true; } }
    // gelenler
    if (mood > 40 && pop < FND.CAP) { let k = chance(0.18 + mood / 130 + (this.fndHas('post') ? 0.12 : 0)) ? 1 : 0; if (k && mood > 72 && chance(0.4)) k++; for (; k > 0 && this.fndFree() >= 2; k--) { const L = this.fndFamily({ k: this.fndFree() < 4 ? pick(['pair', 'solo']) : undefined }); ch = true; this.fndSay(L, 1); } }
    // gidenler
    if (mood < 38 && F.p.length > 2 && chance(clamp((40 - mood) / 22, 0.12, 0.85))) { const f = pick(F.p).f, L = F.p.filter(p => p.f === f); this.fndSay(L, 0); F.p = F.p.filter(p => p.f !== f); ch = true; }
    if (ch) { this.fndHouse(); this.fndRefresh(); } this.fndTier(); this.fndEvents(mood, pop);
  },
  fndIncome() { const S = this.fndShops().filter(b => !this.bizOf(b)), n = this.fndPop(), act = clamp(n / (4 + 5 * S.length), 0.15, 1); let v = 0; for (const b of S) if (this.fnd.p.some(p => p.w === b.dkey)) v += (this.fnd.paid[b.dkey] || 60) * FND.RENT * act * (['mine', 'lumber', 'mill', 'brewery'].includes(b.type) ? 1.5 : 1); return bizR2(v); },
  /* gelen ya da giden aile haberi (kasabadayken ya da haber postayla geliyorsa) */
  fndSay(L, on) { const t = this.fndT; if (!L.length) return; this.fndRefresh(); const r = this.residents(t).find(q => q.id === t.id + ':' + L[0].i); if (!r) return; const s = r.name.split(' ').pop(), n = L.length; UI.feed(on ? n > 1 ? Tr`🏘 ${t.n}: ${s} ailesi yerleşti, ${n} kişi.` : Tr`🏘 ${t.n}: ${r.name} yerleşti.` : n > 1 ? Tr`🏘 ${t.n}: ${s} ailesi eşyasını toplayıp gitti.` : Tr`🏘 ${t.n}: ${r.name} gitti.`, on ? '' : 'warn'); },
  /* basamak nüfusla değişir */
  fndTier() {
    const t = this.fndT, S = this.devOf(t), n = this.fndPop(), T_ = FND.TIER; if (!S) return; if (S.ghost && n > 0) { S.ghost = false; this.devLog(this.year, t, 'revive', 0); } if (!S.ghost && n === 0 && this.day - this.fnd.d > 6) { S.ghost = true; S.tier = 0; this.devLog(this.year, t, 'ghost', 0); }
    if (S.tier < 4 && n >= T_[S.tier + 1]) { S.tier++; this.devLog(this.year, t, 'up', S.tier); UI.toast(this.devTierName(t), Tr`${t.n} büyüdü: ${n} kişi.`, 'biz'); if (S.tier === 1 && !this.fnd.gr) { this.fnd.gr = 1; this.mailPut('f_gov', { t: t.id, v: 120 }, { delay: 600 }); } } else if (S.tier > 0 && n < T_[S.tier] * 0.6) { S.tier--; this.devLog(this.year, t, 'down', S.tier); }
    S.prog = clamp((n - T_[S.tier]) / (T_[Math.min(4, S.tier + 1)] - T_[S.tier] || 1), 0, 1); S.pk = Math.max(S.pk || 0, this.devVit(S)); this.devMirror();
  },
  fndEvents(mood, pop) {
    const F = this.fnd, t = this.fndT, R = this.mayRec(t), law = this.fndHas('sheriff');
    if (pop >= 8 && this.day - (F.rz || F.d) > 6 && chance(law ? 0.02 : 0.05)) { F.rz = this.day; this.fndRaid(law, R); }
    if (pop >= 12 && !this.fndHas('doctor') && chance(0.035) && R) { R.a = Math.max(0, R.a - 9); UI.feed(Tr`🤒 ${t.n}: birkaç evde ateş var, bakacak doktor yok.`, 'warn'); }
    if (pop >= 4 && this.day - (F.ak || F.d) > 5 && chance(0.2)) { const have = new Set(t.buildings.map(b => b.type).concat(F.site.map(s => s.ty))), K = this.fndTypes().filter(ty => BIZ[ty] && !have.has(ty) && FND_B[ty][2] <= pop + 4 && FND_B[ty][3] < 3); if (K.length) { const s = chance(0.3) ? 'f' : 'm'; F.ak = this.day; this.mailPut('f_ask', { t: t.id, ty: pick(K), n: randomName(s), s, q: rndi(0, 3) }, { delay: rndi(60, 900) }); } }
  },
  /* baskın: kasabadaysan karşılarsın, değilsen şerif ve halk */
  fndRaid(law, R) {
    const t = this.fndT, P = this.player, L = this.gangCamps().map((p, i) => i).filter(i => !this.gangPoi(i).gone && !this.gangFriend(i) && this.gang.dead[i] === undefined).sort((a, b) => dist2(this.gangPoi(a).x, this.gangPoi(a).y, t.cx, t.cy) - dist2(this.gangPoi(b).x, this.gangPoi(b).y, t.cx, t.cy)); if (!L.length) return; const N = this.gangN(L[0]);
    if (this.curTown === t.id && !this.insideB) { const g = pick(t.gates); for (let k = 0; k < 4; k++) { const s = this.findSpawnPos(g.x * TS + 8, g.y * TS + 8, 10, 90); if (!s) continue; const e = new NPC(s[0], s[1], 'bandit', { hostile: true, money: rnd(3, 10), weapon: pick(['cattleman', 'repeater']), home: { x: t.plaza.x * TS, y: t.plaza.y * TS, r: 160 } }); e.aggro = true; this.addEnt(e); } UI.toast(Tr('Baskın'), Tr`${N} caddeye giriyor.`, 'wanted'); return; }
    const us = (law ? 3 : 0) + (R ? R.l * 1.2 : 0) + this.fndPop() / 14 + (this.gang.own ? 1 : 0); if (us >= rnd(1.5, 6)) { if (R) R.a = Math.min(100, R.a + 3); UI.feed(Tr`${t.n}: ${N} geldi, halk pencerelerden karşılık verince döndü.`, 'good'); return; } const v = R ? Math.round(R.c * 0.4) : 0; if (R) { R.c = bizR2(R.c - v); R.a = Math.max(0, R.a - 11); } UI.toast(Tr`${t.n} Basıldı`, v ? Tr`${N} kasadan ${fmtMoney(v)} aldı.` : Tr`${N} dükkânları dağıttı.`, 'warn');
  },
  /* esnafın dükkânını sen devral */
  fndTakeP(b) { return Math.max(40, Math.round((this.bizBuildPrice(b.type, this.fndT) - (this.fnd.paid[b.dkey] || 0)) / 5) * 5); },
  fndTake(b) { const F = this.fnd; if (!this.buyBiz(b, this.fndTakeP(b))) return false; for (const p of F.p) if (p.w === b.dkey) { p.o = 'laborer'; delete p.w; } this.fndRefresh(); return true; },
  /* çetenden biri silahı bırakıp yerleşir */
  fndCrewIn(m) { const O_ = this.gang.own; if (!O_ || this.fndFree() < 1) return false; O_.crew.splice(O_.crew.indexOf(m), 1); for (const e of this.ents) if (e.gm === m.id) e.remove = true; if (m.st === 'with') this.gangBack(m); this.fndFamily({ k: 'solo', n: m.name, s: m.sex || 'm', lk: m.look }); this.fndRefresh(); return true; },
  fndRename(n) { const t = this.fndT, o = t.n; n = String(n).trim().slice(0, 22); if (!n || n === o) return; this.fnd.n = t.n = n; for (const b of t.buildings) if (b.name && b.name.startsWith(o + ' ')) b.name = n + b.name.slice(o.length); this.world.buildMapImage(true); this.world.refreshChunks(); },
  /* yıl dönümü (js/develop.js devStep): basamak nüfustan gelir; binaların cephesi öbür kasabalardaki gibi yenilenir */
  fndYear(t, S) { S.g = S.prog - (this.fnd.yp === undefined ? S.prog : this.fnd.yp); this.fnd.yp = S.prog; },

  /* ---------------- etkileşim ---------------- */
  fndScan(add) {
    const t = this.fndT, P = this.player; if (!t) return; if (this.fndPl) { this.fndGhost(); const Q = this.fndPl; if (Q) { add(P.x, P.y, BUILDINGS[Q.ty].n, [{ n: Q.sp ? Tr('Buraya Kur') : Tr('Buraya Sığmıyor'), fn: () => this.fndPlaceOk() }, { n: Tr('Vazgeç'), fn: () => this.fndPlaceEnd() }], 30); return; } }
    if (this.curTown !== t.id) return; for (const s of this.fnd.site) { const x = (s.x + s.W / 2) * TS, y = (s.y + s.H) * TS + 10; if (dist2(P.x, P.y, x, y) < 44 * 44) add(x, y, Tr`Şantiye: ${BUILDINGS[s.ty].n}`, [{ n: Tr('Çalış (2 saat)'), hold: 0.8, kneel: 'work', fn: () => this.fndToil(s) }], 5); }
  },
  fndNearBoard() { return this.fndT && this.curTown === this.fndT.id; },
  fndCampActs(e) { return this.fnd && this.fnd.ch && !e.hideout ? [{ n: Tr('Kasaba Kur'), fn: () => UI.openFndPlan() }] : []; },
};

/* ---------------- mektuplar ---------------- */
const fndTy = (c) => (BUILDINGS[c.ty] || BUILDINGS.general).n;
Object.assign(LETTERS, {
  /* esnaf kendi parasıyla dükkân açmak ister */
  f_ask: { w: 0, hi: 'inst', who: (c) => c.n, x: (c) => [[
    Tr`Kurduğunuz kasabayı arabacıdan duydum. ${fndTy(c)} açmak istiyorum. Param var, çok değil ama binaya yeter. Bana yalnız yer gösterin, gerisini ben hallederim.`,
    Tr`On bir yıldır başkasının yanında bu işi yapıyorum. Artık kendi tabelamı asmak istiyorum. Kasabanızda ${fndTy(c)} yokmuş, doğru mu? Doğruysa eşyamı topluyorum.`,
    Tr`Yangında dükkânım gitti, sigortadan biraz para kaldı. Aynı yerde yeniden başlamak içimden gelmiyor. Sizin oralarda ${fndTy(c)} açsam müşteri bulur muyum? Bulmasam da gelirim galiba.`,
    Tr`Kız kardeşim size komşu çiftlikte. "Buraya bir ${fndTy(c)} lazım" diye yazdı, altını iki kere çizmiş. Kardeşim bir şeyin altını iki kere çiziyorsa doğrudur. Yeriniz var mı?`,
  ][(c.q || 0) % 4]], acts: (c) => (G.fndT ? [{ t: Tr('"Gel, Yerin Hazır"'), can: () => !!G.devSpot(G.fndT, c.ty), go: () => { if (G.fndBuild(c.ty, null, { free: 1, who: { n: c.n, s: c.s } })) UI.feed(Tr`${G.fndT.n}: ${c.n} için temel atıldı.`, 'good'); } }, { t: Tr('"Yer Yok"'), ...OK('', {}) }] : []) },
  /* bölge idaresi: kasaba kayda geçti */
  f_gov: { w: 0, hi: 'inst', who: () => Tr('Bölge Tapu İdaresi'), x: () => [Tr`${G.fndT ? G.fndT.n : ''} adlı yerleşim bölge kütüğüne kasaba olarak geçmiştir. Yol ve kuyu masrafları için ayrılan ödenek zarftadır. Makbuzu imzalayıp geri göndermenizi rica ederiz. Geçen kasaba göndermedi, hâlâ yazışıyoruz.`], acts: (c) => [{ t: Tr('Ödeneği Al'), ...OK('', {}), go: () => { G.earn(c.v || 120, Tr('Bölge ödeneği')); } }] },
});

/* ---------------- ekranlar ---------------- */
const FoundUI = {
  fndWord(v) { return v >= 0.95 ? Tr('tamam') : v >= 0.6 ? Tr('idare eder') : v >= 0.3 ? Tr('az') : Tr('yok gibi'); },
  /* yer raporu, cadde yönü, ad */
  openFndPlan() {
    if (!G.camp || !G.fnd || !G.fnd.ch) return; const S = { o: 0, c: null, n: pick(FND_NAMES) }, calc = () => { for (const o of [S.o, 1 - S.o]) { const c = G.fndBest(G.camp.x, G.camp.y, o); if (!c.why) { const m = G.fndMain(c.cx, c.cy, c.o); c.rd = G.fndRoute([m[0], m[m.length - 1]].map(p => ({ x: Math.round(p[0]), y: Math.round(p[1]) }))); S.o = o; S.c = c; if (!c.rd) c.why = Tr('Buraya yol inmiyor: arada su ya da uçurum var.'); return; } S.c = S.c && !S.c.why ? S.c : c; } }; calc();
    if (S.c.why) { this.feed('📍 ' + S.c.why, 'warn'); return; }
    this.menu({ title: Tr('Kasaba Kur'), wallet: true, cls: 'small fndplan', build: () => {
      const c = S.c, row = (a, b) => `<tr><td>${a}</td><td>${b}</td></tr>`, cost = G.fndCost(c.rd);
      return [{ html: `<table class="may-t">${row(Tr('Yöre'), TOWN_KINDS[c.k].n)}${row(Tr('Su'), c.wat === null ? Tr('yakında yok, kuyuya kalırsın') : c.wat < 34 ? Tr('hemen yanında') : Tr`${c.wat} adım ötede`)}${row(Tr('Yol'), Tr`${c.rd.len} adım yol açılacak`)}${row(Tr('Masraf'), fmtMoney(cost))}</table>` },
        { focusKey: 'n', label: Tr('Adı'), right: escapeHtml(S.n), fn: () => { S.n = FND_NAMES[(FND_NAMES.indexOf(S.n) + 1) % FND_NAMES.length]; } }, { focusKey: 'w', label: Tr('Adını Kendim Yazayım'), cls: 'dim', fn: () => this.askText(Tr('Kasabanın Adı'), S.n, (v) => { S.n = v; const m = this.top && this.top(); if (m && m.render) m.render(); }, 22) },
        { focusKey: 'o', label: Tr('Cadde Yönü'), right: S.o ? Tr('Kuzey – güney') : Tr('Doğu – batı'), fn: () => { const o = S.o, was = S.c; S.o = 1 - o; calc(); if (S.o === o || S.c.why) { S.o = o; S.c = was; this.feed(Tr('Bu yönde caddeye yer yok.'), 'warn'); } } },
        { focusKey: 'go', label: Tr('Temeli At'), cls: 'pref', right: fmtMoney(cost), disabled: G.player.money < cost, why: Tr('Yeterli paran yok.'), fn: () => { this.closeAll(); this.fade(() => { G.fndStart(S.c, S.n); }); } }];
    } });
  },
  fndSideB(ty) { const D = BUILDINGS[ty], w = G.fndWhy(ty); return `<div class="ps-t">${D.n}</div><div class="ps-e">${FND_BN()[ty] || ''}</div>${w && !/para|money/i.test(w) ? `<div class="ps-p">${w}</div>` : ''}`; },
  openFnd() {
    const t = G.fndT; if (!t) return; const N = FND_NEED();
    this.menu({ title: escapeHtml(t.n), wallet: true, cls: 'post fndmenu', side: (it) => it.sideHtml || '', sub: () => { const R = G.mayRec(t); return Tr`${G.devTierName(t)} · ${G.fndPop(t)} kişi · Kasa ${fmtMoney(R ? R.c : 0)}`; }, build: () => {
      const F = G.fnd, R = G.mayRec(t), it = [], inc = G.fndIncome(), L = G.fndNeeds(), v = G.fndVoices(), side = `<div class="fnd-n">${L.map(([k, q]) => `<span>${N[k]}</span><i><b style="width:${Math.round(q * 100)}%" class="${q < 0.4 ? 'lo' : q < 0.75 ? 'md' : ''}"></b></i>`).join('')}</div>`;
      it.push({ focusKey: 'st', label: Tr('Durum'), right: R ? Tr`%${Math.round(R.a)} memnun` : '', sideHtml: side, fn: () => {} });
      for (const [r, s] of v) it.push({ html: `<p class="fnd-q"><b>${escapeHtml(r.name)}</b> ${s}</p>` });
      it.push({ focusKey: 'b', icon: '🔨', label: Tr('Yapı Kur'), cls: 'pref', sideHtml: side, fn: () => this.openFndBuild() }, { focusKey: 'i', icon: '⛏', label: Tr('Altyapı'), sideHtml: side, fn: () => this.openFndImar() });
      if (F.site.length) { it.push({ header: Tr('Şantiyeler') }); for (const s of F.site) it.push({ label: BUILDINGS[s.ty].n, right: Tr`${G.fndDays(s)} gün`, sideHtml: `<div class="ps-e">${Tr('Başında durup sen de çalışabilirsin.')}</div>`, fn: () => { const x = (s.x + s.W / 2) * TS, y = (s.y + s.H) * TS + 14; G.waypoint = { x, y, n: BUILDINGS[s.ty].n }; G.computeGps(); this.closeAll(); } }); }
      const S = G.fndShops(); if (S.length) { it.push({ header: Tr('Dükkânlar') }); for (const b of S) { const z = G.bizOf(b), kr = G.keeperOf(b), biz = BIZ[b.type] && !z; it.push({ label: BUILDINGS[b.type].n, right: z ? Tr('Senin') : kr ? escapeHtml(kr.name) : Tr('esnaf bekliyor'), sideHtml: `<div class="ps-e">${z ? Tr('İşletme Defteri\'nden yönetirsin.') : biz ? Tr`Kirası kasaya gider. İstersen ${fmtMoney(G.fndTakeP(b))} verip kendin işletirsin.` : Tr('Kasabanın malı.')}</div>`, fn: () => { if (!biz) return; this.confirm(BUILDINGS[b.type].n, Tr`${fmtMoney(G.fndTakeP(b))} verip dükkânı devral?`, () => { G.fndTake(b); }); } }); } it.push({ html: `<p class="dim">${Tr`Günlük kira geliri ${fmtMoney(inc)}`}</p>` }); }
      it.push({ header: Tr('Yönetim') }, { focusKey: 'm', icon: '🏛', label: Tr('Belediye'), sideHtml: `<div class="ps-e">${Tr('Vergi, şerif yardımcısı, maaşın.')}</div>`, fn: () => G.mayPanel(t) });
      const O_ = G.gang && G.gang.own; if (O_ && O_.crew.some(m => m.st === 'camp')) it.push({ focusKey: 'g', icon: '🤠', label: Tr('Çetenden Adam Yerleştir'), sideHtml: `<div class="ps-e">${Tr('Silahını bırakır, kasabalı olur.')}</div>`, fn: () => this.openFndCrew() });
      it.push({ focusKey: 'r', label: Tr('Adını Değiştir'), cls: 'dim', fn: () => this.askText(Tr('Kasabanın Adı'), t.n, (n) => { G.fndRename(n); this.closeAll(); this.openFnd(); }, 22) }); return it;
    } });
  },
  openFndBuild() {
    this.menu({ title: Tr('Yapı Kur'), wallet: true, cls: 'post fndmenu', side: (it) => it.sideHtml || '', sub: () => { const R = G.mayRec(G.fndT); return Tr`Kasa ${fmtMoney(R ? R.c : 0)}, yetmezse cebinden`; }, build: () => {
      const it = [], H = FND_GRP(), K = G.fndTypes(); H.forEach((h, g) => { const L = K.filter(ty => FND_B[ty][3] === g); if (!L.length) return; it.push({ header: h }); for (const ty of L) { const w = G.fndWhy(ty), n = G.fndT.buildings.filter(b => b.type === ty).length + G.fnd.site.filter(s => s.ty === ty && !s.k).length; it.push({ focusKey: ty, icon: BICON[ty] ? Icons.glyph(BICON[ty], '#efe6d2') : '🏠', label: BUILDINGS[ty].n + (n ? ` <span class="dim">(${n})</span>` : ''), right: fmtMoney(G.fndPrice(ty)), disabled: !!w, why: w, sideHtml: this.fndSideB(ty), fn: () => this.openFndWhere(ty) }); } }); return it;
    } });
  },
  openFndWhere(ty) { const here = G.curTown === G.fndT.id; this.menu({ title: BUILDINGS[ty].n, cls: 'small', build: () => [{ label: Tr('Yerini Ben Göstereyim'), cls: 'pref', disabled: !here, why: Tr('Kasabada olman gerek.'), fn: () => G.fndPlace(ty) }, { label: Tr('Kalfa Yer Bulsun'), fn: () => { if (G.fndBuild(ty)) this.pop(); } }] }); },
  openFndImar() {
    const X = { well: [Tr('Kuyu Kaz'), Tr('On altı kişinin suyu.')], lamp: [Tr('Sokak Lambası (5)'), Tr('Gece caddede yürünür.')], street: [Tr('Yan Sokak Aç'), Tr('Yeni yapılara yer açılır.')], gravel: [Tr('Caddeye Çakıl Dök'), Tr('Yağmurda çamur olmaz.')] };
    this.menu({ title: Tr('Altyapı'), wallet: true, cls: 'post fndmenu', side: (it) => it.sideHtml || '', sub: () => { const R = G.mayRec(G.fndT); return Tr`Kasa ${fmtMoney(R ? R.c : 0)}, yetmezse cebinden`; }, build: () => Object.keys(X).map(k => { const w = G.fndImarWhy(k); return { focusKey: k, label: X[k][0], right: fmtMoney(FND_IMAR[k][0]), disabled: !!w, why: w, sideHtml: `<div class="ps-e">${X[k][1]}</div>${w ? `<div class="ps-p">${w}</div>` : ''}`, fn: () => G.fndImar(k) }; }) });
  },
  openFndCrew() { this.menu({ title: Tr('Çetenden Adam Yerleştir'), cls: 'post', side: (it) => it.sideHtml || '', build: () => { const O_ = G.gang.own; return (O_ ? O_.crew : []).filter(m => m.st === 'camp').map(m => ({ label: escapeHtml(m.name), right: Tr('Yerleştir'), sideHtml: this.gangSide(m), disabled: G.fndFree() < 1, why: Tr('Boş yatak yok.'), fn: () => { if (G.fndCrewIn(m)) this.feed(Tr`${m.name} artık ${G.fndT.n} halkından.`, 'good'); } })); } }); },
  /* tapu dairesi: berat */
  fndLandRow() { return G.fnd ? [] : [{ icon: '🏘', label: Tr('Kuruluş Beratı'), right: fmtMoney(FND.CHARTER), disabled: G.player.money < FND.CHARTER, why: Tr('Yeterli paran yok.'), side: `<div class="ps-t">${Tr('Kuruluş Beratı')}</div><div class="ps-e">${Tr('Boş bir araziye kendi kasabanı kurma izni.')}</div>`, fn: () => G.fndCharter() }]; },
};
Object.assign(UI, FoundUI);
