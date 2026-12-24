'use strict';
/* ==========================================================
   FRONTIER'S END — kasabada ev (G nesnesine eklenir)
   - Arsaya ev: kasabada satın alınan arsaya işletme yerine ev kurulur
     (baraka, kütük kulübe, çiftlik evi ya da kendi tasarımın; arsaya
     sığan boyda). Arsanın tapusu evin tapusudur: kaçak sayılmaz, kazık
     ve arazi tapusu istemez. Ahır, kuyu, bostan sığmaz.
   - Satılık evler: arada bir (nadiren) bir aile kasabadan ayrılır, evi
     satılığa çıkar; önüne tabela dikilir, tapu dairesinde listelenir.
     Alınca ev senin olur: içindeki eşyayla gelir, yatak ve sandık
     eklenir, döşenir. Süresi dolan ilan kalkar.
   - Nüfusa göre konut: kasabaların ev sayısı sakinlerine uydurulur
     (js/devworld.js bina kaydıyla: yeni evler kayda girer, numaraları
     kayıttan kayda aynı kalır).
   Kasabadaki evin kaydı da G.homes'tadır (js/homestead.js): h.lot arsanın
   numarası ya da h.bk alınan evin anahtarı; h.box arsanın ya da evin yeri.
   ========================================================== */

const HSALE_MAX = 3;                 // aynı anda en çok bu kadar ilan
const HSALE_GAP = [12, 26];          // iki ilan arası gün
const HSALE_STAY = [18, 34];         // ilanın kaldığı gün
const HOUSE_PER = 6;                 // bir eve düşen kişi (konut hedefi)
const HOUSE_ADD = { s: 4, m: 6, l: 6 };   // kasabaya en çok bu kadar ek ev

const TownHomeSystems = {
  /* ---------------- arsaya ev ---------------- */
  lotHome(lot) { return this.homes.find(h => h.lot === lot.id) || null; },
  /* Arsa boş mu: üzerinde işletme de ev de yok */
  lotFree(lot) { return !this.lotBiz(lot) && !this.lotHome(lot); },
  lotBox(lot) { return { x: lot.x, y: lot.y, w: lot.w, h: lot.h }; },
  /* Arsaya sığan tasarım: hazır boy büyükse arsaya göre küçülür */
  lotDesign(lot, type, tier) {
    const x = this.homeDesign(type, tier);
    x.w = Math.min(x.w, lot.w); x.h = Math.min(x.h, lot.h);
    return x;
  },
  lotHomeStart(lot, type, tier = 'std', design) {
    if (!this.lotOwned(lot) || !this.lotFree(lot)) return false;
    return this.homeStart(lot.x, lot.y, type, true, tier, design || this.lotDesign(lot, type, tier), lot);
  },

  /* ---------------- satılık evler ---------------- */
  hsaleInit() { this.hsale = { next: this.day + rndi(4, 10), list: [] }; },
  hsaleOf(b) { return b && this.hsale ? this.hsale.list.find(e => this.bByKey(e.k) === b) || null : null; },
  /* Satılığa çıkabilecek ev: kasabanın sıradan evi; hikâyenin, oyuncunun, içinde bulunduğu ya da kapanmış ev değil */
  hsaleOk(b) { return b.type === 'house' && b.enter && !b.shut && b.home === undefined && b.town && !this.devProtected(b) && !this.hsaleOf(b) && !this.taleHouse(b); },
  taleHouse(b) { return typeof this.taleBldgActs === 'function' && this.tk ? this.taleBldgActs(b).length > 0 : false; },
  hsalePrice(t, b) {
    const S = this.devOf(t), k = (S && !S.ghost ? S.tier : 0);
    return Math.round((95 + 42 * k) * (t.rich ? 1.6 : 1) * (0.88 + 0.3 * hash2(b.x, b.y, 83)) / 5) * 5;
  },
  /* Tabelanın yeri: kapının yanındaki boş karo (kapının önü açık kalır) */
  hsaleSpot(b) {
    const W = this.world, dx = b.doorI % WW, y = b.y + b.h;
    for (const [ox, oy] of [[-2, 0], [2, 0], [-2, 1], [2, 1], [-3, 0], [3, 0], [-3, 1], [3, 1]]) {
      const x = dx + ox, i = (y + oy) * WW + x, t = W.tile[i];
      if (W.inb(x, y + oy) && !(W.flags[i] & 8) && (!W.obj[i] || devVeg(W.obj[i])) && t !== T.ROAD && !isStoneT(t)) return i;
    }
    return -1;
  },
  hsaleSign(e, on) {
    const W = this.world, i = e.i;
    if (i === undefined || i < 0) return;
    if (on) { if (W.obj[i] && !devVeg(W.obj[i]) && W.obj[i] !== O.LOTSIGN) { e.i = -1; return; } W.obj[i] = O.LOTSIGN; }
    else if (W.obj[i] === O.LOTSIGN) W.obj[i] = 0;
    W.solid[i] = W.baseSolid(i); W.pathVer++;
    W.invalidateChunkAt((i % WW) * TS + 8, Math.floor(i / WW) * TS + 8, true);
  },
  hsaleAdd(b, t) {
    const e = { k: this.bKey(b), t: t.id, p: this.hsalePrice(t, b), until: this.day + rndi(HSALE_STAY[0], HSALE_STAY[1]), i: this.hsaleSpot(b) };
    this.hsale.list.push(e); this.hsaleSign(e, true);
    if (this.visited.has(t.id)) UI.feed(Tr`🏠 ${t.n} kasabasında satılık bir ev var: ${fmtMoney(e.p)}. Tapu dairesine sor.`);
    return e;
  },
  hsaleDrop(e) { this.hsaleSign(e, false); this.hsale.list = this.hsale.list.filter(q => q !== e); },
  /* Her gün: süresi dolan ya da evi kapanan ilan kalkar; nadiren yeni ilan çıkar */
  hsaleDaily() {
    const H = this.hsale || (this.hsaleInit(), this.hsale);
    for (const e of H.list.slice()) { const b = this.bByKey(e.k); if (!b || b.shut || b.home !== undefined || this.day > e.until) this.hsaleDrop(e); }
    if (this.day < H.next) return;
    H.next = this.day + rndi(HSALE_GAP[0], HSALE_GAP[1]);
    if (H.list.length >= HSALE_MAX) return;
    const towns = this.world.towns.filter(t => !t.ghost && !H.list.some(e => e.t === t.id) && t.buildings.some(b => this.hsaleOk(b)));
    if (!towns.length) return;
    const t = pick(towns), hs = t.buildings.filter(b => this.hsaleOk(b));
    if (hs.length > 1) this.hsaleAdd(pick(hs), t);   // kasabanın tek evi satılmaz
  },
  /* Evin içindeki eşyadan plan; yatak, sandık ve ocak yoksa boş yerlere eklenir */
  housePlan(b) {
    const W = this.world, w = b.w - 2, F = b.h - 2, P = { m: [], rug: [], rot: {}, walls: [], doors: [], reno: [] };
    for (let ly = 1; ly <= F; ly++) {
      let r = '';
      for (let lx = 1; lx <= w; lx++) { const o = W.obj[(b.y + ly) * WW + b.x + lx], k = HE_OK[o]; r += k && !HE_TWO[k] ? k : '.'; }
      P.m.push(r);
    }
    const src = planOfB(b);
    if (src && src.rug) P.rug = src.rug.map(r => r.slice());
    const D = b.w >> 1, free = (x, y) => x >= 1 && x <= w && y >= 1 && y <= F && !(x === D && y >= F - 1) && this.heCell(P, x, y) === '.';
    const put = (k) => {
      for (let y = 1; y <= F; y++) for (const x of [...Array(w).keys()].map(i => i % 2 ? w - (i >> 1) : 1 + (i >> 1))) {
        const c = this.heCells(k, x, y);
        if (!c.every(([cx, cy]) => free(cx, cy))) continue;
        const old = P.m.slice(); for (const [cx, cy, ch] of c) this.heSet(P, cx, cy, ch);
        if (!this.heBlocked(P, b)) return true;
        P.m = old;
      }
      return false;
    };
    // yer açmak için: sığmazsa kapıya uzak süs eşyaları birer birer kalkar
    for (const k of ['B', 'H', 'S']) {
      if (P.m.some(r => r.includes(k)) || put(k)) continue;
      for (let y = 1; y <= F && !P.m.some(r => r.includes(k)); y++) for (let x = 1; x <= w; x++) { const c = this.heCell(P, x, y); if (c === '.' || 'BHS|='.includes(c)) continue; this.heSet(P, x, y, '.'); if (put(k)) break; }
    }
    return P;
  },
  hsaleBuy(e) {
    const b = this.bByKey(e.k), t = b && this.world.towns.find(q => q.id === b.town);
    if (!b || !t) return false;
    if (this.law.level > 0) { UI.feed(Tr('Aranırken kimse sana tapu vermez.'), 'warn'); return false; }
    if (!this.spend(e.p)) return false;
    this.hsaleDrop(e);
    const plan = this.housePlan(b);
    const h = { id: (this.homeSeq = (this.homeSeq || 0) + 1), tx: b.x, ty: b.y, type: 'house', design: 0, legal: true, work: 1, need: 1, since: this.day, done: true, addons: [], notice: 0, sealed: false,
      ext: { w: b.w, h: b.h }, cost: e.p, bk: this.bKey(b), box: { x: b.x, y: b.y, w: b.w, h: b.h }, plan, sg: e.i !== undefined ? e.i : -1 };
    this.homes.push(h);
    this.homeApply(h, true); this.homePoi(h);
    // eski sakinleri kasabada başka eve taşınır
    this.devRefresh(t, [b]);
    this.stat('homesBuilt', 1);
    Audio_.ui('cash');
    UI.toast(Tr('Ev Senin'), Tr`${t.n} kasabasındaki ev artık senin. Yatağında uyuyup oyunu kaydedebilir, içini kendin döşeyebilirsin.`, 'ok');
    return true;
  },
  /* Alınan kasaba evi: bina kasabanınki, içi oyuncunun planı */
  houseApply(h) {
    const W = this.world, b = this.bByKey(h.bk);
    if (!b) return;
    b.home = h.id; h.bid = b.id; b.name = this.homeName(h);
    h.box = { x: b.x, y: b.y, w: b.w, h: b.h }; h.tx = b.x; h.ty = b.y;
    if (h.plan) { b.plan = h.plan; W.refurnish(b); }
    h.sign = h.sg !== undefined && h.sg >= 0 ? h.sg : this.hsaleSpot(b);
    if (h.sign >= 0 && (!W.obj[h.sign] || devVeg(W.obj[h.sign]) || W.obj[h.sign] === O.LOTSIGN)) {
      h.sg = h.sign; W.obj[h.sign] = O.SIGN; W.solid[h.sign] = W.baseSolid(h.sign); W.pathVer++;
      W.invalidateChunkAt((h.sign % WW) * TS + 8, Math.floor(h.sign / WW) * TS + 8, true);
    } else h.sign = -1;
  },

  /* ---------------- nüfusa göre konut ---------------- */
  houseWant(t) {
    const n = t.buildings.filter(b => b.type === 'house').length;
    return clamp(Math.round(this.devPop(t) / HOUSE_PER) - n, 0, HOUSE_ADD[t.sz] || 4);
  },
  /* Kasabaların eksik evleri (yeni oyunda ve bu özellikten önceki kayıt açılırken bir kez). Oyuncunun gözü önünde olmaz:
     dünya kurulurken çağrılır. Evler gelişimin bina kaydına girer (D.hs: kaçı konut için; gelişimin payından düşülmez) */
  housingFill() {
    const D = this.dev;
    if (!D || D.hs) return 0;
    D.hs = {}; let all = 0;
    for (const t of this.world.towns) {
      const S = D.towns[t.id]; if (!S || S.ghost) continue;
      const want = this.houseWant(t), made = []; let n = 0;
      for (; n < want; n++) { const b = this.devPlace(t, 'house', { tier: S.tier }, true); if (!b) break; made.push(b); }
      D.hs[t.id] = n; all += n;
      if (n) this.devRefresh(t, new Set(made));
    }
    if (all) this.world.buildMapImage(true);
    return all;
  },

  /* ---------------- kayıt ---------------- */
  saveHsale() { return this.hsale; },
  loadHsale(d) {
    if (!d || !Array.isArray(d.list)) { this.hsaleInit(); return; }
    this.hsale = d;
    d.list = d.list.filter(e => { const b = this.bByKey(e.k); return b && b.type === 'house' && b.home === undefined; });
    for (const e of d.list) this.hsaleSign(e, true);
  },
};

/* ---------------- arayüz ---------------- */
Object.assign(UI, {
  /* Satılık evin ilanı: kapıdan, tabeladan ya da tapu dairesinden */
  openHouseSale(e) {
    const b = G.bByKey(e.k), t = b && G.world.towns.find(q => q.id === b.town), P = G.player;
    if (!b || !t) return;
    this.menu({
      title: Tr('Satılık Ev'), cls: 'small', wallet: true, sub: t.n,
      build: () => [
        { html: `<div class="signboard"><div class="sign-row"><span class="sn">${Tr`${b.w} × ${b.h} m, eşyalı`}</span><span class="sm">${fmtMoney(e.p)}</span></div></div><p>${Tr`Sahipleri kasabadan ayrılıyor; ilan ${Math.max(1, e.until - G.day)} gün daha duracak. Ev tapusuyla gelir: içinde uyur, kaydeder, dilediğin gibi döşersin.`}</p>` },
        { icon: '📜', label: Tr('Evi Satın Al'), right: fmtMoney(e.p), disabled: P.money < e.p, why: Tr('Yeterli paran yok.'), fn: () => { if (G.hsaleBuy(e)) this.closeAll(); } },
        { icon: '📍', label: Tr('Haritada Göster'), fn: () => { this.closeAll(); G.setWaypoint(b.door.x, b.door.y, Tr('Satılık Ev')); this.feed(Tr('Satılık ev haritada işaretlendi.')); } },
        { label: Tr('Kapat'), fn: () => this.pop() },
      ],
    });
  },
  /* Arsaya ne kurulacak: işletme ya da ev */
  openLotPick(lot) {
    const t = G.world.towns.find(q => q.id === lot.town), lo = Math.min(...Object.keys(HOME_TYPES).map(k => G.homePrice(k, 'eco', G.lotDesign(lot, k, 'eco')))), bl = G.lotTypes(lot).length ? Math.min(...G.lotTypes(lot).map(k => G.bizBuildPrice(k, t, 'eco'))) : 0;
    this.menu({
      title: Tr('Arsaya Ne Kurulacak?'), cls: 'small', wallet: true, sub: `${t.n} · ${Tr`Arsa ${lot.w}×${lot.h}`}`,
      build: () => [
        { icon: '🏪', label: Tr('İşletme Kur'), right: bl ? Tr`${fmtMoney(bl)}'den` : '', disabled: !bl, why: Tr('Bu arsaya sığan işletme yok.'), fn: () => this.openBuildMenu(lot) },
        { icon: '🏠', label: Tr('Ev Kur'), right: Tr`${fmtMoney(lo)}'den`, fn: () => this.openLotHome(lot) },
      ],
    });
  },
  openLotHome(lot) {
    const t = G.world.towns.find(q => q.id === lot.town), P = G.player;
    this.menu({
      title: Tr('Arsaya Ev'), cls: 'small buildpick', wallet: true, sub: `${t.n} · ${Tr`Arsa ${lot.w}×${lot.h}`}`, side: (it) => it.side || '',
      build: () => {
        const it = [];
        for (const k of Object.keys(HOME_TYPES)) {
          const pr = (tr) => G.homePrice(k, tr, G.lotDesign(lot, k, tr)), lo = pr('eco'), hi = pr('lux'), glyph = k === 'hs_house' ? 'house' : 'hut';
          it.push({ icon: Icons.glyph(glyph, '#efe6d2'), label: BUILDINGS[k].n, right: fmtRange(lo, hi), side: this.homeSide(k, true), disabled: P.money < lo, why: Tr('Yeterli paran yok.'),
            fn: () => this.openTierPick({ type: k, glyph, title: BUILDINGS[k].n, sub: () => Tr`${t.n} · İnşaat: ${G.homeDays(G.lotDesign(lot, k, 'std'))} gün`, note: Tr('Arsanın tapusu evin tapusudur.'),
              price: pr, pick: (tr) => { if (G.lotHomeStart(lot, k, tr)) this.closeAll(); } }) });
        }
        if (dist2((lot.x + lot.w / 2) * TS, (lot.y + lot.h) * TS, P.x, P.y) < 260 * 260) it.push({ icon: Icons.glyph('house', '#f0cc60'), label: Tr('Kendi Tasarımın'), right: Tr('m² ile'),
          side: `<div class="ps-big">${Icons.glyph('house', '#f0cc60', 'ic big')}</div><div class="ps-t">${Tr('Kendi Tasarımın')}</div><div class="ps-d">${Tr`Evin boyunu, iç döşemesini, cephesini, çatısını, pervazını ve verandasını kendin seç. Arsa en çok ${lot.w} × ${lot.h} m eve izin verir.`}</div>`,
          fn: () => { this.closeAll(); G.homeExtNew(lot.x, lot.y, true, 'hs_cabin', lot); } });
        return it;
      },
    });
  },
});
