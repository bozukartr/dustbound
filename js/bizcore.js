'use strict';
/* ==========================================================
   FRONTIER'S END — işletme çekirdeği (G nesnesine eklenir)
   Her işletme (z) yaşayan bir dükkândır:
   - z.g depodaki toptan mal (sandık), z.sh raftaki ürün (adet), z.pm ürün fiyat çarpanı, z.off satıştan kaldırılan ürün.
   - Zaman BIZ_SLICE dakikalık dilimlerle akar (bizTick, advanceClock'tan): saat eğrisine göre müşteri gelir, tezgâhın
     bakabildiği kadarı alışveriş yapar; ustalar rafı doldurur, artan zamanda toptan mal üretir.
   - Müşteri istediğini bulamazsa, pahalı bulursa ya da beklerse eli boş çıkar; memnuniyeti dükkânın puanını (z.rat, 1–5)
     yavaşça değiştirir ve bazen yorum bırakır. Puan, fiyat, temizlik, görünüm, çeşit, tanıtım ve rakipler çekiciliği belirler.
   - Gün bitince ücret, bakım, bozulma, vergi payı işlenir; günün defteri z.led'e yazılır (bizDaily).
   - Oyuncu dükkânın içindeyken gelecek müşteriler gerçekten kapıdan girer (bizLive); alışverişi tezgâhta yaparlar.
   Çalışanlar, olaylar, sözleşmeler ve şirket: js/bizfirm.js. Arayüz: js/bizui.js. Tablolar: js/bizdata.js.
   ========================================================== */
const BIZ_SLICE = 10, BIZ_LED = 30, BULK_DEEP = 70;   // BULK_DEEP: bir günde satılan toptan malın ($) fiyatı düşürme derinliği
/* Tek mallı eski kayıtların depo sınırı (yalnızca geçiş için) */
const BIZ_OLDCAP = { bakery: 4, butcher: 4, tailor: 4, smith: 5, pharmacy: 5, cantina: 6, stable: 6, general: 6, saloon: 6, hotel: 8, brewery: 8, gambling: 6 };
const bizR2 = (v) => Math.round(v * 100) / 100;
for (const k in BIZ_CURVE) { const s = BIZ_CURVE[k].reduce((a, v) => a + v, 0); BIZ_CURVE[k] = BIZ_CURVE[k].map(v => v / s); }

const BizCore = {
  /* ---------------- kayıt biçimi ---------------- */
  bizDay0(d = this.bday) { return { d, rev: 0, cogs: 0, wage: 0, up: 0, ad: 0, tax: 0, oth: 0, bulk: 0, tip: 0, n: 0, ls: 0, lp: 0, lw: 0, it: {}, mo: {}, ms: {} }; },
  /* Yeni işletme: satın alınan (bid), arsaya kurulan (lot, site) ya da hikâyeden gelen */
  bizNew(o) {
    const B = BIZ[o.type], z = Object.assign({ since: this.bday, bank: false, total: 0, last: 0, cash: 0, fresh: !!o.site }, o);
    if (!z.mgr) z.mgr = this.newManager();
    this.bizNorm(z);
    if (!z.site) this.bizStarter(z, 1.6);
    return z;
  },
  /* Eksik alanları doldurur; eski kayıttaki işletmeyi (tek stok) yeni düzene geçirir */
  bizNorm(z) {
    const T_ = BIZ_T[z.type];
    if (!z.g) {
      z.g = {};
      // eski kayıt: tek malın stoğu; öbür mallar da aynı dolulukla gelir
      if (!z.site && z.stock !== undefined && T_) { const c = BIZ_OLDCAP[z.type], f = c ? clamp(z.stock / c, 0.15, 1) : 1; z.off = {}; this.bizStarter(z, 1 + 2 * f); }
    }
    delete z.stock;
    const D = { sh: {}, pm: {}, off: {}, pr: {}, con: {}, exp: {}, wear: {}, store: {}, use: {}, rev: [], ads: [], staff: [], ord: [], led: [], ev: [] };
    for (const k in D) if (!z[k]) z[k] = D[k];
    if (z.rat === undefined) z.rat = 3;
    if (z.cln === undefined) z.cln = 75;
    if (z.aw === undefined) z.aw = z.fresh ? 0.25 : 0.5;
    if (!z.hrs && T_) z.hrs = T_.hrs.slice();
    if (!z.src) z.src = this.haulers && this.haulers.length ? 'haul' : 'auto';   // mal kaynağı: auto toptancı getirir, haul nakliyeciler, self sen
    if (z.fill === undefined) z.fill = 1;
    if (!z.cur) z.cur = this.bizDay0();
    for (const k of ['acc', 'cap', 'mt', 'pend']) if (z[k] === undefined) z[k] = 0;
    if (z.mgr && z.mgr.mood === undefined) z.mgr.mood = 70;
    return z;
  },
  /* Kayıt yüklendikten ve binalar dikildikten sonra: alanlar tamamlanır, döşeme ve tabela dünyaya uygulanır */
  bizReady() {
    this._bizC = this.clock;   // yüklenen oyunda benzetim kaydın saatinden sürer
    for (const z of this.biz) {
      this.bizNorm(z);
      const b = this.bizBuilding(z);
      if (!b || z.site) continue;
      if (z.plan) { b.plan = z.plan; this.world.refurnish(b); }
      if (z.nm) this.bizSign(z);
      this.bizTouch(z);
    }
    if (this._bizOld) { this._bizOld = false; UI.toast(Tr('İşletme Defteri Yenilendi'), Tr`Defteri ${Input.glyph('firm')} ile aç.`, 'ok'); }
  },
  /* Başlangıç malı: n günlük */
  bizStarter(z, n) {
    if (!BIZ_T[z.type]) return;
    z.g = z.g || {}; z.sh = z.sh || {};
    if (z.type === 'warehouse') { for (const p of this.whProds()) if (GOODS[p.good].p < 7) z.g[p.good] = 2; return; }
    const need = this.bizNeed(z);
    for (const g in need) z.g[g] = bizR2(Math.max(0.4, need[g] * n));
    for (const p of PRODS[z.type]) if (p.k === 'shelf') z.sh[p.id] = Math[p.wp ? 'floor' : 'round'](p.par * 0.5);   // silah pahalıdır: yarımı yuvarlanmaz
  },

  /* ---------------- ürünler ve fiyat ---------------- */
  /* Toptancının ürünleri deposunda tuttuğu mallardır */
  whProds() { const n = Object.keys(GOODS).filter(g => this.goodOn(g)).length; if (this._whN !== n) { this._whN = n; this._whP = null; } return this._whP || (this._whP = Object.keys(GOODS).filter(g => this.goodOn(g) && GOODS[g].src.some(s => s[0] === 'warehouse')).map(g => ({ id: 'g_' + g, good: g, w: 6 / Math.sqrt(GOODS[g].p), r: { [g]: 1 }, k: 'svc', t: 6 }))); },
  bizProds(z) {
    if (z.type === 'warehouse') return this.whProds();
    const L = PRODS[z.type] || [], y = this.year, F = z.site ? null : this.bizFx(z);
    return L.filter(p => (!p.from || y >= p.from) && (!p.only || (F && F.prod[p.only])));
  },
  prodName(p) { return p.good ? GOODS[p.good].n : p.out ? GOODS[p.out].n : p.it ? ITEMS[p.it].n : p.wp ? WEAPONS[p.wp].n : p.am ? AMMO[p.am].n : p.n; },
  prodIcon(p, cls = 'ic') {
    if (p.good || p.out) return UI.goodIcon(p.good || p.out, cls);
    if (p.wp) return Icons.weapon(p.wp, cls); if (p.am) return Icons.ammo(p.am, cls);
    const s = p.it || p.ic || 'g:coin';
    return s.startsWith('g:') ? Icons.glyph(s.slice(2), '#e8d8b0', cls + ' g') : s.startsWith('w:') ? Icons.weapon(s.slice(2), cls) : s.startsWith('gd:') ? UI.goodIcon(s.slice(3), cls) : Icons.item(s, cls);
  },
  /* Önerilen (piyasa) fiyat; toptancıda malın o kasabadaki değeri */
  prodBase(z, p) { return p.good ? this.goodTown(p.good, z.town) * 1.24 : p.it ? ITEMS[p.it].p : p.wp ? WEAPONS[p.wp].p : p.am ? AMMO[p.am].p : p.p || 0; },
  prodMul(z, p) { return z.pm[p.id] || 1; },
  bizCut(z) { let c = 1; for (const a of z.ads) if (BIZ_ADS[a.k].cut) c = Math.min(c, 1 - BIZ_ADS[a.k].cut); return c; },
  prodPrice(z, p) { return bizR2(Math.max(0.01, this.prodBase(z, p) * this.prodMul(z, p) * this.bizCut(z))); },
  /* Bir birimin mal gideri (piyasa değeriyle) */
  prodCost(z, p) { let c = 0; for (const g in p.r) c += p.r[g] * this.goodCost(z, g); return c; },
  /* Malın deftere yazılan bedeli: kasabadaki değeri; toptancı üreticiden doğrudan alır */
  goodCost(z, g) { return this.goodTown(g, z.town) * (z.type === 'warehouse' ? 0.88 : 1); },
  prodSet(z, id, m) { m = clamp(Math.round(m * 20) / 20, 0.5, 2); if (m === 1) delete z.pm[id]; else z.pm[id] = m; z._pk = 0; },

  /* ---------------- toptan mal piyasası ---------------- */
  /* Malın bugünkü çarpanı: dalga ve haber (firm.mk) */
  goodMk(g) { const F = this.firm; return F && F.mk[g] ? F.mk[g] : 1; },
  /* Malın o kasabadaki değeri: kasabaya göre farklı; üreticisi oradaysa ucuz */
  goodTown(g, tid) {
    const t = typeof tid === 'string' ? this.bizTown(tid) : tid, K = GOODS[g];
    if (!t) return K.p * this.goodMk(g) * (this.fabMk ? this.fabMk(g) : 1);
    const C = this._gt || (this._gt = {}), k = t.id + g;
    let f = C[k];
    if (f === undefined || C._s !== this.seed) {
      if (C._s !== this.seed) { this._gt = { _s: this.seed }; return this.goodTown(g, tid); }
      const i = Object.keys(GOODS).indexOf(g), maker = K.src[0] && t.buildings.some(b => b.type === K.src[0][0]);
      f = C[k] = (0.88 + 0.3 * hash2(t.cx | 0, i * 31 + (t.cy | 0), 611)) * (maker ? 0.88 : 1.06);
    }
    return K.p * f * this.goodMk(g) * (this.fabMk ? this.fabMk(g) : 1);
  },
  /* b dükkânına toptan mal satılır mı: { k: ödenen pay, n: bugün alacağı sandık } */
  goodsBuyer(b, g) {
    if (!b || b.shut || !b.town || this.bizOf(b) || !GOODS[g] || !GOODS[g].src.length) return null;
    const day = this.gBuy && this.gBuy.d === this.bday ? this.gBuy : (this.gBuy = { d: this.bday, m: {} }), used = day.m[b.id + g] || 0;
    if (b.type === 'warehouse') return { k: 0.76, n: Math.max(0, 14 - used) };
    if (b.type === 'docks') return { k: 0.8, n: Math.max(0, 10 - used) };
    if (b.type === 'market') return ['veg', 'milk', 'fish', 'meat', 'flour', 'wheat'].includes(g) ? { k: 0.88, n: Math.max(0, 5 - used) } : null;
    const L = PRODS[b.type];
    if (!L || !L.some(p => p.r[g])) return null;
    if (b.type === 'armsworks') return this.fabBuyer(b, g, used);   // fabrika malı çok alır, eksilen malzemeye fazla öder (js/factory.js)
    return { k: 0.92, n: Math.max(0, 3 - used) };
  },
  goodsBuyPrice(b, g) { const q = this.goodsBuyer(b, g); return q ? bizR2(this.goodTown(g, b.town) * q.k * (1 + this.skill('trade') * 0.01)) : 0; },
  /* Toptan sat: önce arabadan, attan, omuzdan */
  sellGoods(b, g, n) {
    const q = this.goodsBuyer(b, g), pr = this.goodsBuyPrice(b, g);
    if (!q) return 0;
    n = Math.min(n, q.n);
    let done = 0;
    for (const it of this.cratesNear(b)) { if (done >= n) break; if (it.g !== g) continue; this.crateTake(it); done++; }
    if (!done) { UI.feed(q.n ? Tr('Yanında bu maldan yok.') : Tr('Bugün bundan daha fazla almazlar.'), 'warn'); return 0; }
    this.gBuy.m[b.id + g] = (this.gBuy.m[b.id + g] || 0) + done; if (b.type === 'armsworks') this.fabGive(g, done);
    this.earn(bizR2(pr * done), Tr`${done} ${GOODS[g].n}`);
    this.skillXp('trade', 2 * done); this.firmXp(pr * done * 0.25);
    Audio_.play('crate', { vol: 0.8 }) || Audio_.thud(0.2);
    return done;
  },
  /* Yanındaki sandıklar: omuz, at, araba: [{ g, from, h, w, e }] */
  cratesNear(b) {
    const P = this.player, out = [], D = this.goodsDoor(b), h = this.nearHorse(200), w = this.myWagonNear(D.x, D.y, 140);
    if (P.carry && P.carry.kind === 'crate') out.push({ g: P.carry.g, from: 'p' });
    if (h) for (const e of h.load) if (e.kind === 'crate') out.push({ g: e.g, from: 'h', h, e });
    if (w) for (const g of w.crates) out.push({ g, from: 'w', w });
    for (const e of this.ents) if (e.kind === 'crate' && !e.remove && dist2(e.x, e.y, D.x, D.y) < 64 * 64) out.push({ g: e.g, from: 'g', e });   // kapının önüne indirilmiş sandık
    return out;
  },
  crateTake(it) {
    if (it.from === 'p') this.player.carry = null;
    else if (it.from === 'h') { const k = it.h.load.indexOf(it.e); if (k >= 0) it.h.load.splice(k, 1); }
    else if (it.from === 'g') it.e.remove = true;
    else { const k = it.w.crates.indexOf(it.g); if (k >= 0) it.w.crates.splice(k, 1); }
  },

  /* ---------------- depo ve raf ---------------- */
  depotCap(z) { return Math.round((BIZ_T[z.type] ? BIZ_T[z.type].cap : 6) + (z.site ? 0 : this.bizFx(z).depot)); },
  depotUsed(z) { let n = 0; for (const g in z.g) n += z.g[g]; return n; },
  depotFree(z) { return Math.max(0, this.depotCap(z) - this.depotUsed(z)); },
  /* İşletmenin kullandığı mallar: { mal: günlük tahmini harcama } */
  bizNeed(z) {
    const T_ = BIZ_T[z.type], out = {};
    if (!T_) return out;
    const L = (z.type === 'warehouse' ? this.whProds() : PRODS[z.type]).filter(p => !(z.off && z.off[p.id])), W = L.reduce((a, p) => a + p.w, 0) || 1, n = T_.cust * T_.items * this.bizTownPull(z) * 0.9;
    for (const p of L) for (const g in p.r) if (p.w) out[g] = (out[g] || 0) + n * p.w / W * p.r[g] * (1 + (p.sp || 0) * 0.5);
    // toptan üretimin ham maddesi: ustaların boş zamanı kadar (üretim açık ise)
    const bulk = L.filter(p => p.k === 'bulk');
    if (bulk.length) { const mins = this.bizMakePool(z) * 11 * 0.85 * this.bizWorkUnit(z.type).b / (this.bizWorkUnit(z.type).b + this.bizWorkUnit(z.type).m * 0.6) / bulk.length; for (const p of bulk) for (const g in p.r) out[g] = (out[g] || 0) + mins / p.t * p.r[g]; }
    for (const g in z.use || {}) if (out[g] !== undefined) out[g] = Math.max(out[g] * 0.7, Math.min(out[g] * 2.5, z.use[g]));
    // kendi ürettiği malı satın almaz (değirmenin unu)
    for (const p of bulk) if (out[p.out] !== undefined && this.bizMakePool(z) > 25) delete out[p.out];
    return out;
  },
  /* Kabul ettiği mallar (sipariş, teslimat, nakliyeci) */
  bizTakes(z, g) { return z.type === 'warehouse' ? GOODS[g] && GOODS[g].src.some(s => s[0] === 'warehouse') : (PRODS[z.type] || []).some(p => p.r[g]); },
  bizGoods(z) { if (z.type === 'warehouse') return this.whProds().map(p => p.good); const s = new Set(); for (const p of PRODS[z.type] || []) for (const g in p.r) s.add(g); return [...s]; },
  /* Bir malın kaç günlüğü var; en darda olan ve genel doluluk */
  goodDays(z, g) { const n = this.bizNeed(z)[g]; return n ? (z.g[g] || 0) / n : 99; },
  bizFillness(z) {
    if (z.fin) return 1;
    if (z.type === 'warehouse') return clamp(this.depotUsed(z) / (this.depotCap(z) * 0.4), 0, 1);
    const need = this.bizNeed(z); let s = 0, w = 0;
    for (const g in need) { const v = need[g] * GOODS[g].p; s += v * clamp((z.g[g] || 0) / (need[g] * 2), 0, 1); w += v; }
    let a = 0, b = 0;
    for (const p of PRODS[z.type]) if (p.k === 'shelf' && !z.off[p.id]) { a += p.w * clamp((z.sh[p.id] || 0) / (p.par * 0.6), 0, 1); b += p.w; }
    const dep = w ? s / w : 1;
    return b ? dep * 0.55 + a / b * 0.45 : dep;
  },
  /* Eksik mallar: önce en dar olan */
  bizShort(z, days = 1.2) { const need = this.bizNeed(z), out = []; for (const g in need) { const inc = z.ord.reduce((a, o) => a + (o.g === g ? o.n : 0), 0), d = ((z.g[g] || 0) + inc) / need[g]; if (d < days) out.push({ g, d, need: need[g] }); } return out.sort((a, c) => a.d - c.d); },

  /* ---------------- donanımın etkisi ---------------- */
  /* Binadaki eşyalar: { harf: adet }; plan değişince yeniden sayılır */
  bizEqCount(z) {
    const b = this.bizBuilding(z), out = {};
    if (!b) return out;
    const P = planOfB(b);
    if (P && P.m) for (const r of P.m) for (const c of r) if (BIZ_EQ[c]) out[c] = (out[c] || 0) + 1;
    out._rug = P && P.rug ? P.rug.length : 0;
    return out;
  },
  bizFx(z) {
    if (z._fx && z._fxK === this.bday + ':' + (z.ver || 0)) return z._fx;
    const F = { serve: 0, make: 0, qual: 0, attr: 0, shelf: 0, depot: 0, spoil: 0, skim: 0, sec: 0, clean: 0, joy: 0, decor: 0, up: 0, prod: {}, n: 0 };
    const C = this.bizEqCount(z), t = z.type;
    for (const k in BIZ_EQ) {
      const E = BIZ_EQ[k];
      if (E.t && !E.t.includes(t)) continue;
      const have = C[k] || 0, base = E.base || 0, n = Math.min(have, E.max) - (E.fx.decor && !E.t ? 0 : base);
      if (!have && !base) continue;
      const w = E.wear ? z.wear[k] : undefined, cond = w === undefined ? 1 : w <= 0 ? 0 : w < 25 ? 0.55 : 1, m = n > 0 ? n * cond : n;
      for (const f in E.fx) {
        if (f === 'prod') { if (have && cond > 0) F.prod[E.fx.prod] = Math.min(have, E.max); continue; }
        if (n < 0 && !['make', 'shelf', 'serve'].includes(f)) continue;
        F[f] += E.fx[f] * m;
      }
      if (E.up && have) F.up += E.up * Math.min(have, E.max);
      if (E.fx.decor || E.fx.make || E.fx.serve) F.n += Math.min(have, E.max);
    }
    F.decor += Math.min(4, C._rug || 0) * 3 + ({ eco: -6, adv: 8, lux: 16 }[z.tier] || 0);
    const b = this.bizBuilding(z);
    if (b && b.modern) F.decor += 8;
    F.decor = clamp(F.decor, -10, 60); F.make = Math.max(-0.7, F.make); F.spoil = Math.min(0.8, F.spoil); F.skim = Math.min(0.9, F.skim); F.shelf = clamp(F.shelf, -0.5, 1.2);
    z._fx = F; z._fxK = this.bday + ':' + (z.ver || 0);
    return F;
  },
  bizTouch(z) { z.ver = (z.ver || 0) + 1; z._fx = null; z._pk = 0; },

  /* ---------------- iş gücü ---------------- */
  staffEff(s) {
    if (s.sick > this.bday) return 0;
    const tr = s.tr === 'quick' ? 1.33 : s.tr === 'lazy' ? 0.7 : s.tr === 'gossip' ? 0.92 : 1;
    return (0.55 + 0.15 * s.sk) * tr * clamp(0.55 + 0.45 * s.mood / 65, 0.55, 1.12);
  },
  roleSum(z, role) { let v = 0; for (const s of z.staff) if (s.role === role) v += this.staffEff(s); return v; },
  hasTrait(z, tr) { return z.staff.some(s => s.tr === tr && s.sick <= this.bday); },
  /* Saatte bakılabilen müşteri */
  bizServeCap(z) { return BIZ_T[z.type].cust / 11 * (0.66 * (MGR_TRAITS[z.mgr.trait].serve || 1) + 0.6 * this.roleSum(z, 'clerk') + 0.08 * this.bizFx(z).serve); },
  /* Ustaların saatteki iş dakikası */
  bizMakePool(z) {
    const F = z.site ? { make: 0 } : this.bizFx(z), mk = this.roleSum(z, 'maker');
    const U = this.bizWorkUnit(z.type);
    return (U.m * (0.75 + 0.7 * mk) + U.b * (0.75 + 0.6 * mk)) * (1 + F.make) * (1 + Math.min(0.1, 0.05 * this.roleSum(z, 'porter')));
  },
  /* Türün iş yükü: m orta kasabadaki müşterinin saatte istediği usta dakikası, b toptan üretime ayrılan dakika */
  bizWorkUnit(type) {
    const C = this._wu || (this._wu = {});
    if (C[type]) return C[type];
    const T_ = BIZ_T[type], L = type === 'warehouse' ? this.whProds() : PRODS[type], W = L.reduce((a, p) => a + p.w, 0) || 1;
    return (C[type] = { m: L.reduce((a, p) => a + p.w / W * (p.t || 0), 0) * T_.cust * T_.items / 11, b: L.some(p => p.k === 'bulk') ? T_.bulk || 14 : 0 });
  },
  bizQual(z) {
    let best = 1.6;
    for (const s of z.staff) if (s.role === 'maker' && s.sick <= this.bday) best = Math.max(best, s.sk + (s.tr === 'master' ? 1.4 : 0));
    return clamp(Math.round(36 + best * 8 + this.bizFx(z).qual + (z.recipe || 0)), 5, 100);
  },

  /* ---------------- çekicilik ---------------- */
  /* Kasabanın büyüklüğü ve yaşayanı (gelişimle değişir) */
  bizTownPull(z) {
    const t = this.bizTown(z.town);
    if (!t) return 1;
    const pop = this.devPop ? this.devPop(t) : TOWN_POP[t.sz] || 30;
    return clamp(Math.sqrt(pop / 38), 0.45, 1.9);
  },
  /* Aynı kasabadaki aynı tür dükkânlar: rakiplerin toplam ağırlığı */
  bizRivals(z) { const t = this.bizTown(z.town); return t ? t.buildings.filter(b => b.type === z.type && b.id !== z.bid && !b.shut && b.enter) : []; },
  /* Bileşenleriyle çekicilik: { v, parts: [[ad, çarpan]] } (arayüzde nedenleriyle gösterilir) */
  bizPull(z) {
    const key = Math.floor(this.clock / 30) + ':' + (z.ver || 0) + ':' + z.ads.length + ':' + Math.round(z.rat * 10);
    if (z._pk === key && z._pull) return z._pull;
    const F = this.bizFx(z), L = this.bizProds(z).filter(p => p.w > 0);
    let pw = 0, ps = 0, av = 0;
    for (const p of L) { if (z.off[p.id]) continue; const m = this.prodMul(z, p) * this.bizCut(z); pw += p.w; ps += p.w * m; if (this.prodReady(z, p)) av += p.w; }
    const all = L.reduce((a, p) => a + p.w, 0) || 1, price = pw ? ps / pw : 1, rv = this.bizRivals(z), S = SECTOR_LV[this.secLv(z.type)];
    let ad = 0; for (const a of z.ads) ad += BIZ_ADS[a.k].attr;
    const war = z.ev.some(e => e.k === 'rival') ? 0.8 : 1, fair = this.firm && this.firm.fair && this.firm.fair.t === z.town && this.firm.fair.until > this.bday ? 1.6 : 1;
    const wet = this.bizWeather(z), parts = [
      ['price', Math.pow(1 / clamp(price, 0.5, 2), 1.15)],
      ['rat', (0.55 + z.rat * 0.15) * (MGR_TRAITS[z.mgr.trait].pull || 1)],
      ['aw', 0.7 + 0.6 * z.aw],
      ['stock', 0.5 + 0.5 * av / all],
      ['clean', 0.75 + 0.3 * z.cln / 100],
      ['decor', 0.95 + F.decor * 0.0045 + F.attr],
      ['bld', this.bizBuilding(z) ? 0.95 + 0.05 * bLv(this.bizBuilding(z)) : 1],
      ['rival', (rv.length ? 1 / (1 + 0.14 * rv.filter(b => !this.bizOf(b)).length + 0.07 * rv.filter(b => this.bizOf(b)).length) : 1.08) * war],
      ['sector', S.inc * this.dealInc(z.type)],
      ['ad', 1 + ad],
      ['season', (BIZ_SEASON[z.type] || [1, 1, 1, 1])[this.season] * wet * fair],
    ];
    let v = 1; for (const p of parts) v *= p[1];
    z._pk = key;
    return (z._pull = { v: clamp(v, 0.05, 4), parts });
  },
  bizWeather(z) { const e = this.weather; return e && e.type === 'storm' && e.i > 0.5 ? 0.6 : e && e.type === 'rain' ? 0.85 : 1; },
  /* Ürün şu an verilebilir mi */
  prodReady(z, p) {
    if (p.k === 'bulk') return false;
    if (p.k === 'shelf') return (z.sh[p.id] || 0) >= 1;
    for (const g in p.r) if ((z.g[g] || 0) < p.r[g]) return false;
    return true;
  },
  /* Açık mı: çalışma saatleri (bizSched) ya da oyuncunun kendi eliyle açıp kapattığı hâl (z.man: { o: açık mı, t: bitişi }, bizSet).
     h başka bir saatse yalnız çalışma saatlerine bakılır */
  bizOpenAt(z, h = this.hour) { const M = z.man; return M && this.clock < M.t && Math.abs(h - this.hour) < 1.1 ? !!M.o : this.bizSched(z, h); },
  bizSched(z, h = this.hour) { const [o, c] = z.hrs; return !z.closed && (c > o ? h >= o && h < c : h >= o || h < c); },
  /* Çalışma saati dışında oyuncunun açtığı dükkân: yönetici ve çalışanlar yoktur, tezgâha oyuncu bakar */
  bizAfterHours(z) { return !!z && this.bizOpenAt(z) && !this.bizSched(z); },
  /* Oyuncu kendi dükkânını istediği an açar ya da kapatır. Mesai dışında açılan dükkân oyuncu çıkınca (bizLive) ya da çalışma
     saati gelince, mesaide kapatılan bir sonraki açılış saatinde kendi düzenine döner */
  bizSet(z, open) {
    if (!z || z.site) return false;
    if (open === this.bizOpenAt(z)) return false;
    if (open && z.closed) z.closed = false;
    if (open === this.bizSched(z)) z.man = null;
    else { const left = ((z.hrs[0] - this.hour) % 24 + 24) % 24 || 24; z.man = { o: open ? 1 : 0, t: this.clock + left * 60 }; }
    z._pk = 0; const b = this.bizBuilding(z); if (b && this._krC) this._krC.delete(b);
    if (!open && this.counter && this.counter.z === z) this.counterEnd();
    UI.feed(open ? Tr`🏪 ${this.bizName(z)} açıldı.` : Tr`🏪 ${this.bizName(z)} kapatıldı.`); Audio_.play('door_open');
    if (open && this.bizAfterHours(z)) this.hintOnce('bizNight', Tr('Mesai dışında tezgâha sen bakarsın.'), 8);
    return true;
  },
  /* Bir saatte gelecek müşteri adayı */
  bizRate(z, h = Math.floor(this.hour)) { const T_ = BIZ_T[z.type]; return T_ ? T_.cust * this.bizTownPull(z) * BIZ_CURVE[T_.cv][h % 24] * this.bizPull(z).v * (this.hasPerk('fivestar') ? 1.05 : 1) : 0; },

  /* ---------------- bir müşteri ---------------- */
  /* want: önceden seçilmiş istek listesi (tezgâhtarlık); live: içeride görünen müşteri. { sum, got, miss, sat } */
  bizWish(z) {
    const T_ = BIZ_T[z.type], F = this.bizFx(z), L = this.bizProds(z).filter(p => p.w > 0 && !z.off[p.id]);
    if (!L.length) return [];
    const w = L.map(p => { let m = p.w; for (const k in F.prod) { const X = BIZ_PRODFX[k]; if (X && X[p.id]) m *= k === 'slot' ? F.prod[k] * 0.7 : X[p.id]; } if (p.it && this.season === 1 && p.it === 'lemonade') m *= 1.6; return m; });
    const n = Math.max(1, Math.floor(T_.items + Math.random())), out = [];
    for (let k = 0; k < n; k++) { let r = Math.random() * w.reduce((a, v) => a + v, 0), i = 0; while (i < w.length - 1 && (r -= w[i]) > 0) i++; if (!out.includes(L[i])) out.push(L[i]); }
    return out;
  },
  /* Müşterinin göze aldığı fiyat çarpanı */
  bizTol(z) { return 0.9 + z.rat * 0.05 + this.bizQual(z) * 0.002 + this.secLv(z.type) * 0.04; },
  bizServe(z, o = {}) {
    const D = z.cur, L = o.want || this.bizWish(z), tol = this.bizTol(z), q = this.bizQual(z), F = this.bizFx(z), cut = this.bizCut(z);
    const R = { sum: 0, got: [], miss: null, why: '', tip: 0 };
    let sp = 0, ns = 0;
    for (const p of L) {
      const m = this.prodMul(z, p) * cut;
      sp += clamp(0.62 + (tol - m) * 1.1, 0, 1);
      if (!this.prodReady(z, p)) { R.miss = p; R.why = 'stock'; D.ls++; D.ms[p.id] = (D.ms[p.id] || 0) + 1; ns++; continue; }
      if (Math.random() > clamp(1 - (m - tol) * 2.2, 0, 1)) { R.miss = p; R.why = 'price'; D.lp++; ns++; continue; }
      if (p.k === 'svc' && !o.self && z.mt < p.t * 0.5) { R.miss = p; R.why = 'wait'; D.lw++; ns++; continue; }
      this.prodUse(z, p, o.self);
      const pr = this.prodPrice(z, p);
      R.sum += pr; R.got.push(p); D.it[p.id] = (D.it[p.id] || 0) + 1; D.mo[p.id] = bizR2((D.mo[p.id] || 0) + pr); D.cogs += this.prodCost(z, p);
    }
    this.bizConsign(z, R);
    D.n++;
    // memnuniyet: fiyat, kalite, aradığını bulma, bekleme, temizlik, görünüm
    const charm = (this.hasTrait(z, 'charm') ? 0.12 : 0) + (MGR_TRAITS[z.mgr.trait].charm || 0), gift = z.ads.some(a => BIZ_ADS[a.k].sat) ? 0.12 : 0;
    const C = { price: L.length ? sp / L.length : 0.6, qual: q / 100, stock: L.length ? 1 - ns / L.length : 0.4, wait: clamp((o.wait === undefined ? 0.35 + 0.5 * Math.min(1, z.cap / (this.bizServeCap(z) * 0.4 + 0.01)) : o.wait) + charm, 0, 1), clean: z.cln / 100, decor: clamp(0.45 + F.decor * 0.013 + F.joy * 0.01, 0, 1) };
    const sat = clamp(C.price * 0.24 + C.qual * 0.24 + C.stock * 0.22 + C.wait * 0.13 + C.clean * 0.1 + C.decor * 0.07 + gift, 0, 1);
    R.sat = sat;
    const stars = clamp(sat * 7.2 - 1.5, 1, 5);
    z.rat = clamp(z.rat + (stars - z.rat) * 0.012, 1, 5); z.rn = (z.rn || 0) + 1;
    if (R.sum && sat > 0.68 && Math.random() < 0.12 + charm) { R.tip = bizR2(Math.max(0.01, R.sum * rnd(0.05, 0.15))); D.tip += R.tip; }
    if (Math.random() < (o.live ? 0.3 : 0.05)) this.bizReview(z, C, stars, R.miss || R.got[0], o.name);
    z.cln = Math.max(0, z.cln - 0.18 * (1 - Math.min(0.6, F.clean)));
    if (R.sum) { z.cash += R.sum + R.tip; D.rev += R.sum; }
    return R;
  },
  prodUse(z, p, self) {
    if (p.k === 'shelf') z.sh[p.id] = Math.max(0, (z.sh[p.id] || 0) - 1);
    else { this.goodsUse(z, p.r, 1); if (!self) z.mt = Math.max(0, z.mt - p.t); }
  },
  goodsUse(z, r, n) {
    const k = this.hasTrait(z, 'thrift') ? 0.9 : 1;
    for (const g in r) { const v = r[g] * n * k; z.g[g] = Math.max(0, (z.g[g] || 0) - v); z.used = z.used || {}; z.used[g] = (z.used[g] || 0) + v; }
  },
  /* Emanet raf: oyuncunun koyduğu eşyalardan biri satılabilir (tam fiyatına, payı %10) */
  bizConsign(z, R) {
    const ks = Object.keys(z.con);
    if (!ks.length || Math.random() > 0.16) return;
    const id = pick(ks), pr = ITEMS[id].p;
    if (Math.random() > clamp(1.1 - pr / 60, 0.12, 1)) return;
    if (--z.con[id] <= 0) delete z.con[id];
    const v = bizR2(pr * 0.9);
    R.sum += v; R.con = id; z.cur.mo._con = bizR2((z.cur.mo._con || 0) + v); z.cur.it._con = (z.cur.it._con || 0) + 1;
  },
  bizReview(z, C, stars, p, name) {
    // en belirgin neden: ortalamadan en çok sapan
    let k = 'qual', bd = -1; for (const c in C) { const d = Math.abs(C[c] - 0.6); if (d > bd) { bd = d; k = c; } }
    const good = C[k] >= 0.6, i = rndi(0, 1);
    z.rev.unshift({ s: Math.round(clamp(stars + (good ? 0.4 : -0.6), 1, 5)), k, g: good ? 1 : 0, i, p: p ? p.id : '', n: name || NAMES[chance(0.5) ? 'm' : 'f'][rndi(0, 11)] + ' ' + NAMES.last[rndi(0, NAMES.last.length - 1)][0] + '.', d: this.bday });
    if (z.rev.length > 14) z.rev.length = 14;
  },
  reviewText(z, r) { const p = this.bizProds(z).concat(PRODS[z.type] || []).find(q => q.id === r.p); return BIZ_REVIEWS[r.k][r.g ? 0 : 1][r.i].replace('{x}', p ? this.prodName(p) : BUILDINGS[z.type].n); },

  /* ---------------- zaman ---------------- */
  /* İşlenen günün numarası: uzun atlamada (uyku, yolculuk) her gün kendi sırasında işlenir, saat ise çoktan ilerlemiştir */
  get bday() { return this._bd === undefined ? this.day : this._bd; },
  /* Dükkânları until saatine (oyun dakikası) kadar BIZ_SLICE dilimleriyle yürüt. advanceClock'un sonunda ve her günün
     hesabından önce çağrılır (bizDaily): günün satışı o günün defterine yazılır */
  bizTick(until = this.clock) {
    if (this._bizC === undefined || this._bizC > this.clock) this._bizC = this.clock;
    if (!this.biz.length) { this._bizC = until; return; }
    let n = 0;
    while (this._bizC + BIZ_SLICE <= until && n++ < 1200) {
      const c = (this._bizC += BIZ_SLICE), h = Math.floor(c / 60) % 24, d = this._bd = Math.floor(c / 1440);
      for (const z of this.biz) if (!z.site && !z.fin) this.bizFlow(z, h, d, c);
    }
    if (n >= 1200) this._bizC = until;
    this._bd = undefined;
  },
  bizFlow(z, h, d, c) {
    const open = this.bizOpenAt(z, h + 0.01), work = open || this.bizOpenAt(z, (h + 2) % 24 + 0.01);
    if (z.ord.length) this.bizArrive(z, c);
    if (work) {
      z.mt = Math.min(90, z.mt + this.bizMakePool(z) * BIZ_SLICE / 60);
      this.bizMake(z);
    }
    if (h === 17 && z.od !== d) { z.od = d; if (z.src === 'auto') this.bizAutoOrder(z, d); }
    if (!open) { z.acc = 0; z.cap = Math.min(2, z.cap); return; }
    const cap = this.bizServeCap(z);
    z.cap = Math.min(cap * 0.6 + 1, z.cap + cap * BIZ_SLICE / 60);
    z.acc += this.bizRate(z, h) * BIZ_SLICE / 60 * rnd(0.4, 1.6);
    const here = this.insideB && this.insideB.id === z.bid && c > this.clock - 60;
    while (z.acc >= 1) {
      z.acc--;
      if (here) { z.pend = Math.min(8, z.pend + 1); continue; }   // oyuncu içeride: müşteri gerçekten gelir (bizLive)
      this.bizGuest(z);
    }
  },
  /* Bir müşteri kapıdan girdi: tezgâh yetişirse alışveriş, yoksa bekleyip çıkar */
  bizGuest(z, o) {
    if (z.cap < 1 && !(o && o.self)) { z.cur.lw++; z.cur.n++; z.rat = clamp(z.rat - 0.006, 1, 5); return { sum: 0, got: [], why: 'wait', sat: 0.2 }; }
    if (!(o && o.self)) z.cap--;
    return this.bizServe(z, o);
  },
  parOf(z, p) { return Math.max(1, Math.round(p.par * (1 + this.bizFx(z).shelf) * z.fill * (z.pr[p.id] || 1))); },
  /* Üretim: rafta payı en düşük ürün; raf doluysa toptan mal. Hizmet verilen dükkânda zamanın bir kısmı müşteriye ayrılır */
  bizMake(z) {
    const L = this.bizProds(z), svc = L.some(p => p.k === 'svc' && p.t > 4 && !z.off[p.id]), keep = svc ? 30 : 0;
    for (let n = 0; n < 12 && z.mt > keep; n++) {
      let best = null, bf = 0.999;
      for (const p of L) {
        if (p.k !== 'shelf' || z.off[p.id]) continue;
        const f = (z.sh[p.id] || 0) / this.parOf(z, p);
        if (f < bf && this.goodsFor(z, p.r) >= 1) { bf = f; best = p; }
      }
      if (!best) break;
      const k = Math.min(Math.max(1, Math.ceil(this.parOf(z, best) * 0.2)), Math.floor(this.goodsFor(z, best.r)), Math.max(1, Math.floor((z.mt - keep) / best.t)));
      if (z.mt - keep < best.t && best.t > 12) { z.sh['~' + best.id] = (z.sh['~' + best.id] || 0) + (z.mt - keep) / best.t; z.mt = keep; if (z.sh['~' + best.id] >= 1) { z.sh['~' + best.id] -= 1; this.goodsUse(z, best.r, 1); z.sh[best.id] = (z.sh[best.id] || 0) + 1; this.bizByprod(z, best, 1); } return; }   // uzun iş: günlere yayılır
      this.goodsUse(z, best.r, k); z.sh[best.id] = (z.sh[best.id] || 0) + k; z.mt = Math.max(keep, z.mt - best.t * k);
      this.bizByprod(z, best, k);
    }
    if (z.mt <= keep) return;
    const B = L.filter(p => p.k === 'bulk' && !z.off[p.id]);
    if (!B.length || this.depotFree(z) < 0.2) return;
    const sel = B.filter(p => this.goodsFor(z, p.r) >= 0.05).sort((a, c) => (z.g[a.out] || 0) - (z.g[c.out] || 0))[0];
    if (!sel) return;
    let f = Math.min((z.mt - keep) / sel.t, this.goodsFor(z, sel.r), this.depotFree(z) + Object.values(sel.r).reduce((a, v) => a + v, 0) * 0.5);
    // saklanacak paydan fazlası ancak satışı malzemesini karşılıyorsa yapılır (çok üretilen mal ucuza gider)
    const more = (z.g[sel.out] || 0) + (z.shp && z.shp[sel.out] || 0) - this.bizKeep(z, sel.out);
    if (more > 0) { let mc = 0; for (const g in sel.r) mc += sel.r[g] * this.goodCost(z, g) * 1.12; const pv = this.goodTown(sel.out, z.town); if (0.86 * pv * Math.exp(-pv * more / this.bulkDeep(z.type)) < mc) f = 0; }
    if (f <= 0) return;
    this.goodsUse(z, sel.r, f); z.g[sel.out] = (z.g[sel.out] || 0) + f; z.mt -= f * sel.t;
    z.made = z.made || {}; z.made[sel.out] = (z.made[sel.out] || 0) + f;
    let c = 0; for (const g in sel.r) c += sel.r[g] * f * this.goodTown(g, z.town);
    z.cur.cogs += c;
  },
  bizByprod(z, p, k) { if (p.by && this.depotFree(z) > 0) for (const g in p.by) z.g[g] = (z.g[g] || 0) + p.by[g] * k; },
  /* Depodaki malla kaç birim yapılır */
  goodsFor(z, r) { let n = 1e9; for (const g in r) n = Math.min(n, (z.g[g] || 0) / r[g]); return n; },

  /* ---------------- sipariş ve teslimat ---------------- */
  /* Toptancının dükkâna getirdiği malın fiyatı: kasaba değeri, taşıma payı, şirket indirimi */
  orderPrice(z, g) { return bizR2(this.goodTown(g, z.town) * (z.type === 'warehouse' ? 0.88 : 1.18) * this.secGoodsMul(g) * (1 - FIRM_LV[this.firmLv()].disc) * (MGR_TRAITS[z.mgr.trait].buy || 1)); },
  bizPay(z, v) {   // önce dükkânın kasası, yetmezse banka
    const a = Math.min(z.cash, v), b = Math.min(Math.max(0, this.bank), v - a);
    if (a + b < v - 0.005) return false;
    z.cash -= a; this.bank -= b;
    return true;
  },
  bizOrder(z, g, n, d = this.bday, h = 7) {
    n = Math.min(n, Math.floor(this.depotFree(z) - z.ord.reduce((a, o) => a + o.n, 0) + 0.5));
    if (n < 1) return 0;
    let got = 0;
    // önce kendi deponu: mal piyasa değeriyle el değiştirir, para öbür işletmenin kasasına girer
    for (const o of this.bizMakers(g)) {
      if (o === z || n - got < 1) continue;
      const q = this.chainPrice(z, g); let k = Math.min(n - got, this.bizSpare(o, g));
      while (k > 0 && z.cash + this.bank < q * k) k--;
      if (k < 1 || !this.bizPay(z, q * k)) continue;
      o.g[g] -= k; o.cash += q * k; o.cur.bulk = bizR2(o.cur.bulk + q * k); this.bizMoved(o, g, k, q * k);
      z.ord.push({ g, n: k, p: q, at: (d + 1) * 1440 + h * 60, own: o.bid }); got += k; z.cur.oth += (q - this.goodCost(z, g)) * k;
    }
    n -= got;
    const p = this.orderPrice(z, g);
    while (n > 0 && z.cash + this.bank < p * n) n--;
    if (n < 1 || !this.bizPay(z, p * n)) return got;
    z.ord.push({ g, n, p, at: (d + 1) * 1440 + h * 60 }); z.cur.oth += (p - this.goodCost(z, g)) * n;   // taşıma payı
    return got + n;
  },
  /* Bir maldan kaç sandık istenir: üç günlük; depo dar ise her malın payı kadar (tek mal depoyu kapatmasın) */
  orderTarget(z, g, need) {
    const N = this.bizNeed(z), have = (z.g[g] || 0) + z.ord.reduce((a, o) => a + (o.g === g ? o.n : 0), 0);
    let s = 0; for (const k in N) s += Math.max(0.35, N[k] * 3);
    const f = Math.min(1, this.depotCap(z) * 0.8 / (s || 1));
    return Math.max(have < need ? 1 : 0, Math.ceil(Math.max(0.35, need * 3) * f - have));
  },
  chainPrice(z, g) { return bizR2(this.goodTown(g, z.town) * 0.9); },
  /* Kendi zincirine giden mal: üreticinin defterinde toptan satış */
  bizMoved(o, g, n, v) { o.cur.mo['c_' + g] = bizR2((o.cur.mo['c_' + g] || 0) + v); o.cur.it['c_' + g] = (o.cur.it['c_' + g] || 0) + n; if (o.type === 'warehouse') o.cur.cogs += this.goodTown(g, o.town) * 0.9 * n; },
  /* Bekleyen siparişi geri çevir: parası geri gelir */
  bizUnorder(z, o) { const k = z.ord.indexOf(o); if (k < 0) return; z.ord.splice(k, 1); const m = o.own !== undefined && this.biz.find(q => q.bid === o.own); if (m) { m.g[o.g] = (m.g[o.g] || 0) + o.n; m.cash = Math.max(0, m.cash - o.p * o.n); } z.cash += bizR2(o.p * o.n); },
  bizAutoOrder(z, d) {
    let miss = 0;
    for (const s of this.bizShort(z, 1.6)) { const n = this.orderTarget(z, s.g, s.need); if (n > 0 && !this.bizOrder(z, s.g, n, d) && s.d < 0.5) miss++; }
    z.broke = miss > 0 && z.cash + this.bank < 5;
  },
  bizArrive(z, c) {
    for (let i = z.ord.length - 1; i >= 0; i--) if (c >= z.ord[i].at && !(z.ord[i].w !== undefined && this.fabHeld(z.ord[i]))) {   // fabrikanın malı arabayla gelir (js/factoryyard.js)
      const o = z.ord.splice(i, 1)[0]; z.g[o.g] = (z.g[o.g] || 0) + o.n; z._pk = 0; }
  },

  /* Ürettiği maldan depoda saklanan pay (kendi zinciri, sözleşme ve dükkânın kendi kullanımı için) */
  bizKeep(z, g) { return z.exp[g] === undefined ? 2 : z.exp[g]; },
  /* Toptancıya verilen fazlalık: v sandığın bedeli; bir günde ne kadar çok satılırsa o kadar ucuza gider */
  bulkPrice(g, town, v, type) { const V = this.goodTown(g, town) * v, D = this.bulkDeep(type); return bizR2(0.86 * D * (1 - Math.exp(-V / D))); },
  bulkDeep(type) { return type && BIZ_T[type] && BIZ_T[type].deep || BULK_DEEP; },   // fabrikanın pazarı bütün bölgedir
  crewWage(type) { const T_ = BIZ_T[type]; return T_ && T_.crew ? T_.crew * T_.cw : 0; },   // fabrikanın gündelikçi işçileri (js/factory.js)

  /* ---------------- gün sonu ---------------- */
  bizDaily(day = this.day) {
    this.bizTick(day * 1440);
    this._bd = day;
    let sum = 0, bank = 0, warn = [], n = 0;
    for (const z of this.biz.slice()) {
      if (z.site || z.fin) continue;
      const D = z.cur, B = BIZ[z.type], F = this.bizFx(z);
      // toptan fazlası: saklanacak paydan artanı satılır
      for (const p of PRODS[z.type] || []) if (p.k === 'bulk' || p.by) for (const g of p.k === 'bulk' ? [p.out] : Object.keys(p.by)) {
        const keep = this.bizKeep(z, g), gone = z.shp && z.shp[g] || 0, left = keep >= 99 ? 0 : Math.max(0, Math.floor((z.g[g] || 0) - keep)), v = left + gone;   // gone: gün içinde arabayla giden (js/factoryyard.js)
        if (v < 1) continue; if (gone) z.shp[g] = 0;
        const pr = this.bulkPrice(g, z.town, v, z.type);
        z.g[g] -= left; z.cash += pr; D.bulk += pr; D.mo['b_' + g] = pr; D.it['b_' + g] = v;
      }
      // ücretler ve bakım
      let wage = MGR_WAGE[B.tier] + this.crewWage(z.type); for (const s of z.staff) wage += s.w;
      D.wage = wage; D.up = bizR2(B.p * 0.0007 + F.up); D.tax = bizR2(B.p * this.bizTownMul(this.bizTown(z.town)) * FIRM_FIN.tax * this.mayFirm(z.town) / this.dpy);
      if (z.ins) D.up += bizR2(this.bizValue(z) * FIRM_FIN.ins);
      this.firm.tax += D.tax;
      z.broke = !this.bizPay(z, wage + D.up) && (z.cash = 0, true);
      // kasadan eksilen
      const T = MGR_TRAITS[z.mgr.trait];
      if (T.skim && chance(T.skim)) { const v = bizR2(D.rev * 0.3 * (1 - F.skim)); if (v > 0.05) { z.cash = Math.max(0, z.cash - v); D.oth += v; z.skimmed = (z.skimmed || 0) + v; warn.push('skim'); } }
      // bozulan ürün
      let sp = 0;
      for (const p of PRODS[z.type] || []) if (p.sp && z.sh[p.id]) { const k = Math.floor(z.sh[p.id] * p.sp * (1 - F.spoil) + Math.random() * 0.6); if (k > 0) { z.sh[p.id] -= k; sp += k; D.cogs += this.prodCost(z, p) * k; } }
      D.sp = sp;
      // kullanım ortalaması
      for (const g in z.used || {}) z.use[g] = z.use[g] ? z.use[g] * 0.6 + z.used[g] * 0.4 : z.used[g];
      if (z.type === 'armsworks') this.fabDay(z.made || {}, z);   // günün üretimi pazarı etkiler (js/factory.js)
      z.used = {}; z.made = {};
      // temizlik, tanınırlık, puan; donanım aşınması
      const po = this.roleSum(z, 'porter'), neat = this.hasTrait(z, 'neat') ? 14 : 0;
      z.cln += (clamp(56 + po * 34 + neat + F.clean * 14, 0, 100) - z.cln) * 0.4;   // yönetici akşam süpürür, hamal parlatır
      z.aw += (clamp(0.5 + (z.rat - 3) * 0.17 + (this.hasTrait(z, 'gossip') ? 0.1 : 0), 0.1, 0.9) - z.aw) * (this.hasPerk('boss') ? 0.1 : 0.07);   // adı puanına göre yayılır; ilan üstüne ekler, etkisi yavaşça söner
      z.ads = z.ads.filter(a => a.until > this.bday);
      const C = this.bizEqCount(z);
      for (const k in C) if (BIZ_EQ[k] && BIZ_EQ[k].wear && (!BIZ_EQ[k].t || BIZ_EQ[k].t.includes(z.type))) { const w0 = z.wear[k] === undefined ? 100 : z.wear[k]; if (w0 > 0) z.wear[k] = Math.max(1, w0 - BIZ_EQ[k].wear * rnd(0.6, 1.4)); }
      this.staffDaily(z);
      D.rev += 0; const rev = D.rev + D.bulk + D.tip, net = rev - D.cogs - D.wage - D.up - D.ad - D.tax - D.oth;
      D.net = bizR2(net); z.last = D.net; z.total += D.net;
      sum += D.net; n++;
      this.stats.earned += Math.max(0, D.net); this.stat('bizEarned', Math.max(0, D.net));
      this.firmXp(rev * 0.12 + (z.rat > 4 ? 0.5 : 0));
      // kasayı bankaya yolla
      if (z.bank && z.cash > 4) { const v = z.cash - 4; z.cash = 4; this.bank += v * (1 - FIRM_FIN.wire); bank += v * (1 - FIRM_FIN.wire); }
      for (const k of ['rev', 'cogs', 'wage', 'up', 'ad', 'tax', 'oth', 'bulk', 'tip']) D[k] = bizR2(D[k]);
      z.led.push(D); if (z.led.length > BIZ_LED) z.led.shift();
      z.cur = this.bizDay0();
      if (this.bizFillness(z) < 0.3) warn.push('stock');
      if (z.broke) warn.push('broke');
      this.bizTouch(z);
      this.bizEventRoll(z);
    }
    this.firmDaily();
    this._bd = undefined;
    if (!n) return;
    UI.feed(sum >= 0 ? Tr`🏪 İşletmelerin dün ${fmtMoney(sum)} kâr etti${bank ? Tr` (${fmtMoney(bank)} bankaya)` : ''}.` : Tr`🏪 İşletmelerin dün ${fmtMoney(-sum)} zarar etti.`, sum >= 0 ? '' : 'warn');
    const cnt = (k) => warn.filter(x => x === k).length;
    if (cnt('broke')) UI.feed(Tr`📉 ${cnt('broke')} işletmenin kasası ücretlere yetmedi.`, 'warn');
    if (cnt('stock')) UI.feed(Tr`📦 ${cnt('stock')} işletmenin malı azaldı.`, 'warn');
    if (cnt('skim') && chance(0.5)) UI.feed(Tr('Bir işletmende kasa beklenenden az çıktı...'), 'warn');
  },

  /* ---------------- özet ---------------- */
  bizAvg(z, k = 'net', n = 5) { const L = z.led.slice(-n); return L.length ? L.reduce((a, d) => a + (d[k] || 0), 0) / L.length : 0; },
  /* Beklenen günlük kâr: son günlerin ortalaması, yeni işletmede türünün tahmini */
  bizDailyEst(z) { return z.fin ? z.fin.avg || 0 : z.led.length ? this.bizAvg(z) : this.bizTypeEst(z.type, this.bizTown(z.town)).net; },
  /* Bir türün ortalama işletilince bir günü (satın alma ekranları): { rev, cost, net, n } */
  bizTypeEst(type, t) {
    const T_ = BIZ_T[type], B = BIZ[type];
    if (!T_) return { rev: 0, cost: 0, net: 0, n: 0 };
    const z = { type, town: t ? t.id : null, off: {}, pm: {}, ads: [] }, L = type === 'warehouse' ? this.whProds() : PRODS[type].filter(p => p.w && !p.only), W = L.reduce((a, p) => a + p.w, 0) || 1;
    const n = T_.cust * this.bizTownPull(z) * 0.72;
    let rev = 0, cost = 0;
    for (const p of L) { const q = n * T_.items * p.w / W; rev += q * this.prodBase(z, p); cost += q * this.prodCost(z, p); }
    const bulk = type === 'warehouse' ? [] : PRODS[type].filter(p => p.k === 'bulk');
    if (bulk.length) { const m = this.bizWorkUnit(type).b * 0.75 * 11; let bv = -1e9, br = 0, bc = 0; for (const p of bulk) { const q = m / p.t, r = this.bulkPrice(p.out, z.town, q, type), c = q * Object.keys(p.r).reduce((a, g) => a + p.r[g] * this.goodTown(g, z.town), 0); if (r - c > bv) { bv = r - c; br = r; bc = c; } } rev += br; cost += bc; }
    const fix = MGR_WAGE[B.tier] + this.crewWage(type) + B.p * 0.0007 + B.p * FIRM_FIN.tax / this.dpy;
    return { rev, cost, fix, net: rev - cost - fix, n };
  },
  /* İşletmenin değeri: yapı, donanım, mal */
  bizValue(z) {
    let v = BIZ[z.type].p * this.bizTownMul(this.bizTown(z.town));
    if (z.site) return v * 0.9;
    if (z.plan) { const C = this.bizEqCount(z); for (const k in C) if (BIZ_EQ[k]) v += C[k] * BIZ_EQ[k].p * 0.6; }
    for (const g in z.g) v += z.g[g] * GOODS[g].p * 0.8;
    return v;
  },

  /* ---------------- oyuncu dükkânının içindeyken ---------------- */
  /* Her karede: bekleyen müşteriler kapıdan girer; çıkınca kalanlar görünmeden işlenir */
  bizLive(dt) {
    const b = this.insideB, z = b && this.bizOf(b), was = this._bizIn;
    if (was && was !== z && this.bizAfterHours(was)) { was.man = null; was.pend = 0; UI.feed(Tr`🔒 ${this.bizName(was)} kilitlendi.`); }
    if (was && was !== z) { while (was.pend > 0) { was.pend--; this.bizGuest(was); } this.bizCrewOut(was); this._bizIn = null; if (this.counter) this.counterEnd(true); }
    if (!z || z.site || z.fin) return;
    this._bizIn = z;
    this.bizCrew(z, b, dt);
    // tek karoluk kapıda giren ile çıkan birbirini beklemez: kısa süre yan yana geçerler (js/bodies.js ghostT)
    for (const e of this.ents) if (e.kind === 'npc' && e.res && !e.dead && (e.shopFor !== undefined || e.bizDone === b.id) && dist2(e.x, e.y, b.door.x, b.door.y - 6) < 34 * 34) { e.ghostT = Math.max(e.ghostT || 0, this.t + 0.3); e.passT = this.t + 0.3; }
    this._callT = (this._callT || 0) - dt;
    if (z.pend > 0 && this._callT <= 0 && this.isOpen(b)) {
      this._callT = 1.6;
      if (this.customers(b) < WALKIN.MAX && this.bizCaller(z, b)) z.pend--;
      else if (z.pend > 5) { z.pend--; this.bizGuest(z); }
    }
  },
  /* Sokaktan bir müşteri çağır: kasabanın sakini ekranın dışındaki sokaktan (yer yoksa yakındaki bir kapıdan) gelir, içeri yürür */
  bizCaller(z, b) {
    const t = this.bizTown(z.town);
    if (!t) return false;
    const L = this.residents(t).filter(r => !r.dead && !r.ent && r.occ !== 'keeper' && r.occ !== 'employee' && !(OCCS[r.occ] || {}).kid);
    if (!L.length) return false;
    const r = pick(L), W = this.world;
    let way = 0;
    for (const e of this.ents) if (e.kind === 'npc' && e.shopFor === z.bid && !e.remove && !e.dead && W.buildingAtPx(e.x, e.y) !== b) way++;
    if (way > 2) return false;   // yolda yeterince müşteri var
    const near = t.buildings.filter(q => q !== b && q.enter !== false && !q.shut && q.door && dist2(q.door.x, q.door.y, b.door.x, b.door.y) < 420 * 420);
    for (let k = 0; k < 14; k++) {
      const side = chance(0.5) ? 1 : -1, q = k > 9 && near.length ? pick(near) : null;
      const x = q ? q.door.x : this.cam.x + side * (this.vw / 2 + 12 + k * 14 + rnd(0, 24)), y = q ? q.door.y + 9 : b.door.y + rnd(12, 60);
      if (W.blocked(x, y, 4) || W.buildingAtPx(x, y) || (!q && this.onScreenResident({ x, y }, 10))) continue;
      const n = new NPC(x, y, 'town', { look: r.look, name: r.name, money: rnd(0.1, 2) }), plan = { act: 'errand', b };
      n.town = t.id; n.keepTown = true; n.res = r; n.plan = plan; n.planKey = 'errand:' + b.id; n.ang = -Math.PI / 2; n.shopFor = z.bid; n.want = this.bizWish(z);
      r.inside = null; r.until = this.clock + 40; r.ent = n; r.errands = [b]; r.ei = 0; r.errDay = this.bday + (this.hour >= 14 ? 0.5 : 0);
      this.addEnt(n);
      return true;
    }
    return false;
  },
  /* Tezgâhtaki müşterinin işi bitti (js/townlife.js browseDone): alışverişi gör ve göster */
  bizVisitDone(e, b) {
    const z = this.bizOf(b);
    if (!z || z.site || z.fin || e.bizDone === b.id) return;
    e.bizDone = b.id;
    if (this.counter && this.counter.z === z) return;   // oyuncu tezgâhta: siparişi o verir (js/bizui.js)
    if (e.shopFor === undefined && z.acc > -2) z.acc -= 1;   // sakinin kendi alışverişi günlük müşteriden sayılır
    const R = this.bizGuest(z, { live: true, name: e.name, want: e.want });
    this.bizShow(z, e, R);
  },
  bizShow(z, e, R) {
    const here = this.insideB && this.insideB.id === z.bid;
    if (!here && dist2(e.x, e.y, this.player.x, this.player.y) > 260 * 260) return;
    if (R.sum > 0) { UI.bizFloat(e.x, e.y - 22, '+' + fmtMoney(R.sum + R.tip), R.tip ? 'tip' : ''); if (here) { Audio_.ui('cash'); if (chance(0.35)) e.say(sayPick([Tr('Teşekkürler!'), Tr('Tam aradığım buydu.'), Tr('Hayırlı işler.')]), 2); } }
    else { UI.bizFloat(e.x, e.y - 22, R.why === 'stock' ? Tr('Yok mu?') : R.why === 'price' ? Tr('Pahalı') : Tr('Çok bekledim'), 'bad'); if (here) e.say(R.why === 'stock' && R.miss ? Tr`${this.prodName(R.miss)} kalmamış mı?` : R.why === 'price' ? Tr('Bu fiyata almam.') : Tr('Bakan yok, gidiyorum.'), 2.2); }
  },
};
