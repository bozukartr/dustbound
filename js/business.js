'use strict';
/* ==========================================================
   FRONTIER'S END — işletmeler (G nesnesine eklenir)
   - Kasabadaki dükkânları sahibinden satın al; eski sahibi yönetici olarak kalır. Satılık arsaya yeni işletme kur.
   - Bu dosya alım satımı, arsa inşaatını, toptan malın elle taşınmasını (omuz, at, yük arabası) ve kaydı tutar.
     Dükkânın içi (ürün, raf, müşteri, üretim, sipariş, günlük defter): js/bizcore.js. Çalışan, olay, sözleşme, kredi
     ve şirket: js/bizfirm.js. Arayüz: js/bizui.js. Tablolar: js/bizdata.js.
   - Mal kaynağı üç türlüdür (z.src): toptancı sabah kapıya getirir (pahalı), nakliyecilerin taşır, ya da sen getirirsin.
     Kendi zincirin (değirmen → fırın, imalathane → saloon) malı doğrudan deposundan gönderir.
   ========================================================== */

/* ---------------- Yerdeki mal sandığı ---------------- */
class Crate extends Ent {
  constructor(x, y, g) {
    super(x, y);
    this.kind = 'crate'; this.g = g; this.r = 0; this.ang = 0;
  }
  get name() { return GOODS[this.g].n; }
  update() {}
  draw(ctx) { Spr.goods(ctx, this.x, this.y, this.g, 1.25); }
}

const BizSystems = {
  /* ---------------- sorgular ---------------- */
  bizOf(b) { return b && this.biz.find(z => z.bid === b.id) || null; },
  bizBuilding(z) { return this.world.buildings[z.bid]; },
  bizTown(id) { return this.world.towns.find(t => t.id === id); },
  bizTownMul(t) { return t ? { s: 0.85, m: 1, l: 1.2 }[t.sz] || 1 : 1; },
  /* Sahibi satmaya razı mı: dünya tohumuna bağlı, her oyunda aynı */
  bizForSale(b) {
    if (!b || !BIZ[b.type] || !b.town || b.def.lock || b.shut || this.bizOf(b)) return false;
    if (BIZ[b.type].big) return true;   // büyük fabrika: parası olana (js/factory.js)
    // banka satılık çıkmaz (zor durumda değilse): teklifle alınır (js/tycoon.js)
    return this.bizDistress(b) || (b.type !== 'bank' && hash2(b.id, 17, (this.seed % 9973) + 3) < 0.6);
  },
  /* zor durumdaki rakip ucuza satar (js/tycoon.js) */
  bizPrice(b) { return Math.round(BIZ[b.type].p * this.bizTownMul(this.bizTown(b.town)) * (this.bizDistress(b) ? DISTRESS_MUL : 1) / 5) * 5; },
  bizBuildPrice(type, town, tier = 'std') { return Math.round(BIZ[type].p * 0.9 * this.bizTownMul(town) * BUILD_TIERS[tier].k / 5) * 5; },
  /* Bir malı üreten ya da toptan tutan kendi işletmelerin (zincir) */
  bizMakers(g) { return this.biz.filter(z => !z.site && !z.fin && (z.type === 'warehouse' ? this.bizTakes(z, g) : (PRODS[z.type] || []).some(p => p.out === g || (p.by && p.by[g])))); },
  bizChain(g) { return this.bizMakers(g).length > 0; },
  /* Kendi deposundan verilebilecek sandık: üreticide saklanacak paydan artanı, toptancıda bir sandık dışında hepsi */
  bizSpare(z, g) { return Math.max(0, Math.floor((z.g[g] || 0) - (z.type === 'warehouse' ? 0 : Math.min(1, z.exp[g] === undefined ? 1 : z.exp[g])) + 0.001)); },
  bizStockWord(z) { const f = this.bizFillness(z); return f > 0.6 ? Tr('dolu') : f > 0.3 ? Tr('azalıyor') : Tr('boş'); },
  bizStockCls(z) { const f = this.bizFillness(z); return f > 0.6 ? 'ok' : f > 0.3 ? 'mid' : 'low'; },
  bizName(z) { if (z.nm) return z.nm; const b = this.bizBuilding(z); return b ? b.name : BUILDINGS[z.type].n; },

  /* ---------------- satın alma ---------------- */
  newManager(R) {
    const sex = chance(0.7) ? 'm' : 'f';
    const traits = Object.keys(MGR_TRAITS);
    return { name: randomName(sex), look: randomLook(sex), trait: R !== undefined ? traits[Math.floor(R * traits.length) % traits.length] : pick(traits) };
  },
  /* pr: satmak istemeyen işletmeye yapılan teklifin bedeli (js/tycoon.js) */
  buyBiz(b, pr = this.bizPrice(b), quiet = false) {
    if (this.law.level > 0) { UI.feed(Tr('Aranırken kimse sana tapu vermez.'), 'warn'); return false; }
    if (!this.spend(pr)) return false;
    if (this.tycoon) delete this.tycoon.dist[this.bKey(b)];
    this.townNote(b.door.x, b.door.y, 'rich');
    const kr = this.keeperOf(b);
    const mgr = this.newManager(hash2(b.id, 29, this.seed % 7919));
    if (kr) { mgr.name = kr.name; mgr.res = true; }
    this.biz.push(this.bizNew({ bid: b.id, dk: b.dkey, type: b.type, town: b.town, mgr }));
    this.stat('businesses', 1);
    this.addHonor(1);
    this.tyBought(this.biz[this.biz.length - 1]);
    if (quiet) return true;   // toptan alınan şirketin dükkânları (js/succession.js)
    Audio_.ui('cash');
    UI.toast(Tr('İşletme Satın Alındı'), kr ? Tr`${b.name} artık senin. ${kr.name} işletmeci olarak kalıyor.` : Tr`${b.name} artık senin.`, 'ok');
    this.bizIntro();
    return true;
  },

  bizIntro() { this.hintOnce('biz', Tr`${Input.glyph('firm')} İşletme Defteri'nden yönet, kasayı tezgâhtan al.`, 13); },

  /* ---------------- inşaat ve kasa ---------------- */
  /* Arsa inşaatları: süresi dolan binayı dikip işletmeyi açar */
  bizBuildTick() {
    for (const z of this.biz) {
      if (!z.site || this.day < z.ready) continue;
      const lot = this.world.lots.find(l => l.id === z.lot);
      if (!lot) continue;
      const b = this.world.buildOnLot(lot, z.type, z.tier);
      z.site = false; z.bid = b.id; z.g = null; this.bizNorm(z); this.bizStarter(z, 1.2); this.bizTouch(z);   // ilk mallar inşaatla gelir
      this.world.buildMapImage(true);
      this.tyBought(z);
      UI.toast(Tr('İnşaat Bitti'), Tr`${b.name} kapılarını açtı. İşletmecin ${z.mgr.name} seni bekliyor.`, 'ok');
    }
  },
  bizCollect(z) {
    if (z.cash < 0.01) { UI.feed(Tr('Kasa boş.')); return; }
    const v = z.cash; z.cash = 0;
    this.player.money += v;
    UI.gainMoney(v, Tr('@işletme|Kasa'));
    Audio_.ui('cash');
    this.skillXp('trade', 2);
  },
  bizNewMgr(z) {
    if (!this.spend(5)) return;
    const old = z.mgr.name;
    z.mgr = this.newManager();
    UI.feed(Tr`${old} gönderildi. Yeni işletmecin: ${z.mgr.name} (${MGR_TRAITS[z.mgr.trait].n}).`);
  },

  /* ---------------- toptan mal ---------------- */
  /* Mal piyasada mı (benzin otomobil çağında çıkar) */
  goodOn(g) { return !(this.year < GOODS[g].from); },
  /* Bu binada satılan mallar: [{ g, p, own }]. Kendi işletmende deposundaki mal, bedelsiz alınır (own: kaç sandık) */
  goodsAt(b) {
    const out = [];
    if (b.shut) return out;
    const z = this.bizOf(b);
    if (z) { if (!z.site && !z.fin) for (const g in GOODS) { const n = GOODS[g].src.length ? Math.floor((z.g[g] || 0) + 0.001) : 0; if (n > 0) out.push({ g, p: 0, own: n }); } return out; }
    for (const g in GOODS) {
      const s = GOODS[g].src.find(x => x[0] === b.type);
      if (!s || !this.goodOn(g)) continue;
      // kasabaya ve güne göre değişir; hakim olduğun pazarda tedarikçi indirim yapar (js/tycoon.js)
      if (b.type === 'armsworks' && this.fabStock(g) < 1) continue;   // fabrikada ancak yapılan sandık satılır (js/factory.js)
      out.push({ g, lim: b.type === 'armsworks' ? this.fabStock(g) : undefined, p: bizR2(this.goodTown(g, b.town) * s[1] * this.secGoodsMul(g) * (1 - FIRM_LV[this.firmLv()].disc)) });
    }
    return out;
  },
  /* İşletmelerinin eksiği: iki günlüğün altına düşen mallar */
  goodsNeeded() {
    const need = {};
    for (const z of this.biz) { if (z.site || z.fin) continue; for (const s of this.bizShort(z, 2)) need[s.g] = (need[s.g] || 0) + Math.max(1, Math.ceil(s.need * 3 - (z.g[s.g] || 0))); }
    return need;
  },
  /* Haritada: bu malı satan en yakın yer */
  goodsSource(g, x, y) {
    let best = null, bd = 1e18;
    for (const b of this.world.buildings) { if (b.shut || !GOODS[g].src.some(s => s[0] === b.type) || this.bizOf(b)) continue; const d = dist2(x, y, b.door.x, b.door.y); if (d < bd) { bd = d; best = b; } }
    return best;
  },
  /* Yakındaki yük taşıyan araban: önce kendi yük araban, yoksa ele geçirdiğin yük ya da posta arabası */
  myWagonNear(x, y, r = 90) {
    const w = this.myWagon;
    if (w && !w.remove && dist(w.x, w.y, x, y) < r) return w;
    return this.ents.find(e => e.kind === 'wagon' && e.owner === 'player' && this.cargoWagon(e) && dist2(e.x, e.y, x, y) < r * r) || null;
  },
  /* Yük konabilen araba: başında sürücüsü olmayan yük ya da posta arabası (kendi yük araban, ele geçirdiğin, sahipsiz).
     Otomobil, fayton, nakliyecinin ve yol olaylarının arabası sayılmaz */
  cargoWagon(w) { return w.kind === 'wagon' && !w.remove && !w.motor && !w.driver && !w.hauler && !w.coach && !w.cab && !w.kidnap && !w.wreck && w.bx !== undefined; },
  /* Herhangi bir yanına (atlar, gövdenin önü ya da arkası) r px'ten yakın olunan yük konabilir en yakın araba */
  wagonReach(x, y, r = 16) {
    let best = null, bd = r;
    for (const w of this.ents) {
      if (w.kind !== 'wagon' || Math.abs(w.x - x) > 130 || Math.abs(w.y - y) > 130 || !this.cargoWagon(w)) continue;
      for (const c of w.circles()) { const d = dist(c[0], c[1], x, y) - c[2]; if (d < bd) { bd = d; best = w; } }
    }
    return best;
  },
  /* Arabanın yük yeri (posta arabasında arka bagaj) ve dolu yer sayısı: sandıklar ve omuzdan konanlar (post, leş, ceset,
     bağlı kişi) birer yer, omza alınamayan iri hayvan iki yer */
  wagonCap(w) { return w.stage ? STAGE_CAP : WAGON_CAP; },
  loadSlots(e) { return e.kind === 'animal' && this.heavyCarcass(e) ? 2 : 1; },
  wagonUsed(w) { let n = w.crates.length; if (w.load) for (const e of w.load) n += this.loadSlots(e); return n; },
  /* Satın alınan sandıkları yerleştir: önce yakındaki yük arabası, sonra at, sonra omuz, kalanı kapının önüne */
  buyGoods(b, g, p, n) {
    const own = this.bizOf(b);
    if (own) { n = Math.min(n, Math.floor((own.g[g] || 0) + 0.001)); if (n < 1) return; own.g[g] -= n; own._pk = 0; }
    else { if (b.type === 'armsworks') n = Math.min(n, this.fabStock(g)); if (n < 1 || !this.spend(p * n)) return; if (b.type === 'armsworks') this.fabTake(g, n); }
    const P = this.player, D = this.goodsDoor(b), w = this.myWagonNear(D.x, D.y, 120), h = this.nearHorse(160);
    let toW = 0, toH = 0, toP = 0, toG = 0;
    for (let k = 0; k < n; k++) {
      if (w && this.wagonUsed(w) < this.wagonCap(w)) { w.crates.push(g); toW++; continue; }
      if (h && this.loadWeight(h.load) + 2 <= this.horseCap()) { h.load.push(new Crate(0, 0, g)); toH++; continue; }
      if (!P.carry && !P.riding) { P.carry = new Crate(0, 0, g); toP++; continue; }
      const a = rnd(0, TAU);
      this.addEnt(new Crate(D.x + Math.cos(a) * rnd(8, 18), D.y + 8 + Math.abs(Math.sin(a)) * 12, g));
      toG++;
    }
    const parts = [];
    if (toW) parts.push(Tr`${toW} arabaya`);
    if (toH) parts.push(Tr`${toH} ata`);
    if (toP) parts.push(Tr`${toP} omzuna`);
    if (toG) parts.push(Tr`${toG} kapının önüne`);
    UI.feed(Tr`📦 ${n} ${GOODS[g].n}: ${parts.join(', ')}.`);
    this.qEvent('goods', { g, n, b, wagon: toW });
    Audio_.play('crate') || Audio_.thud(0.25);
    this.hintOnce('crate', Tr`Dükkânının kapısında ya da tezgâhında Teslim Et. Atın 2, yük araban ${WAGON_CAP} sandık taşır.`, 10);
  },
  /* b işletmesine gidebilecek yakındaki yük: [{ g, from, … }]; et alan dükkâna leş de olur */
  deliverables(b) {
    const z = this.bizOf(b);
    if (!z || z.site || z.fin) return [];
    const out = this.cratesNear(b).filter(it => this.bizTakes(z, it.g)), P = this.player;
    if (!this.bizTakes(z, 'meat')) return out;
    const dead = (e) => e && e.kind === 'animal' && e.dead, h = this.nearHorse(200), D = this.goodsDoor(b), w = this.myWagonNear(D.x, D.y, 140);
    if (dead(P.carry)) out.push({ g: 'meat', from: 'p', meat: P.carry });
    if (h) for (const e of h.load) if (dead(e)) out.push({ g: 'meat', from: 'h', h, e, meat: e });
    if (w) for (const e of w.load) if (dead(e)) out.push({ g: 'meat', from: 'h', h: w, e, meat: e });
    return out;
  },
  deliverGoods(b) {
    const z = this.bizOf(b), got = {};
    let n = 0, full = false;
    for (const it of this.deliverables(b)) {
      const v = it.meat ? (it.meat.def.len >= 9 ? 1 : 0.5) : 1;
      if (this.depotFree(z) < v * 0.5) { full = true; break; }
      this.crateTake(it); z.g[it.g] = (z.g[it.g] || 0) + v; got[it.g] = (got[it.g] || 0) + v; n += v;
    }
    if (!n) { UI.feed(full ? Tr('Depo dolu, daha fazla mal alamaz.') : Tr('Yakında bu işletmeye uygun mal yok.'), 'warn'); return 0; }
    z._pk = 0;
    Audio_.play('crate') || Audio_.thud(0.3);
    this.skillXp('strength', 1); this.firmXp(n * 0.5);
    UI.feed(Tr`📦 ${this.bizName(z)}: ${Object.keys(got).map(g => got[g] + ' ' + GOODS[g].n).join(', ')} teslim edildi. Depo ${Math.round(this.depotUsed(z))}/${this.depotCap(z)}.`);
    return n;
  },
  /* Omuzdaki sandık için ek eylemler (taşıma menüsü; Arabaya Yükle her yük için: carryInteraction) */
  bizCarryActions(e, acts) {
    const P = this.player, W = this.world;
    const b = W.buildingAtPx(P.x, P.y) || W.buildings.find(bb => dist2(bb.door.x, bb.door.y, P.x, P.y) < 40 * 40);
    if (!b) return;
    const z = this.bizOf(b), c = this.conAt(b);
    if (c && c.g === e.g) { acts.unshift({ n: Tr`Siparişi Teslim Et: ${c.who}`, fn: () => this.conDeliver(c, b) }); return; }
    if (z && !z.site && !z.fin) {
      if (this.bizTakes(z, e.g)) acts.unshift({ n: Tr`Teslim Et: ${this.bizName(z)}`, fn: () => this.deliverGoods(b) });
      else acts.push({ n: Tr('Bu işletme bu malı kullanmaz'), fn: () => UI.feed(Tr`${this.bizName(z)} şunları kullanır: ${this.bizGoods(z).slice(0, 5).map(g => GOODS[g].n).join(', ')}.`, 'warn') });
      return;
    }
    const q = this.goodsBuyer(b, e.g);
    if (q && this.isOpen(b)) acts.push({ n: Tr`Toptan Sat (${fmtMoney(this.goodsBuyPrice(b, e.g))})`, fn: () => this.sellGoods(b, e.g, 1) });
  },
  /* Omuzdaki yük arabanın kasasına: mal sandığı (işletmeye teslim için sayılır) ya da post, leş, ceset, bağlı kişi */
  stowOnWagon(w) {
    const P = this.player, e = P.carry;
    if (!e) return true;
    if (this.wagonUsed(w) + this.loadSlots(e) > this.wagonCap(w)) { UI.feed(Tr('Araba dolu.'), 'warn'); return false; }
    P.carry = null; P.lift = null;
    if (e.kind === 'crate') w.crates.push(e.g); else w.load.push(e);
    Audio_.play('crate') || Audio_.thud(0.2);
    UI.feed(Tr`${this.carryName(e)} arabaya yüklendi (${this.wagonUsed(w)}/${this.wagonCap(w)}).`);
    return true;
  },
  /* Omza alınamayan iri hayvan (bizon, ayı, at...) arabanın yanındaysa halatla doğrudan kasaya çekilir; indirilince
     arabanın arkasına, yere iner */
  hoistOnWagon(w, e) {
    if (!this.cargoWagon(w) || !e || e.remove) return false;
    if (this.wagonUsed(w) + this.loadSlots(e) > this.wagonCap(w)) { UI.feed(Tr('Araba dolu.'), 'warn'); return false; }
    const i = this.ents.indexOf(e), P = this.player;
    if (i >= 0) this.ents.splice(i, 1);
    if (P.rope === e) P.rope = P.ropeSim = null;
    e.die = null; w.load.push(e);
    Audio_.play('rope', { x: w.bx, y: w.by }); Audio_.thud(0.35);
    this.skillXp('strength', 2);
    UI.feed(Tr`${this.carryName(e)} arabaya yüklendi (${this.wagonUsed(w)}/${this.wagonCap(w)}).`);
    return true;
  },
  /* Yükü arabadan indir: omza alınır, iri hayvan arabanın arkasına konur */
  unloadWagon(w, e) {
    const P = this.player, heavy = this.loadSlots(e) > 1;
    if (P.carry && !heavy) { UI.feed(Tr('Elin dolu.'), 'warn'); return; }
    const k = w.load.indexOf(e);
    if (k < 0) return;
    w.load.splice(k, 1);
    if (heavy) { const p = this.wagonTail(w); this.placeDown(e, p[0], p[1]); } else P.carry = e;
    Audio_.thud(heavy ? 0.35 : 0.2);
  },
  wagonTail(w, side = 0) {
    const c = Math.cos(w.bang), s = Math.sin(w.bang), W = this.world;
    for (const d of [WAGON_HL + 18, WAGON_HL + 10]) { const x = w.bx - c * d - s * side, y = w.by - s * d + c * side; if (!W.blocked(x, y, 3)) return [x, y]; }
    return [this.player.x, this.player.y];
  },
  /* Sürücüsü geri gelen arabadaki yükler arkasına indirilir */
  wagonDump(w) {
    let k = 0;
    for (const g of w.crates.splice(0)) { const p = this.wagonTail(w, (k++ % 3 - 1) * 9), c = new Crate(p[0], p[1], g); this.addEnt(c); }
    for (const e of w.load.splice(0)) { const p = this.wagonTail(w, (k++ % 3 - 1) * 9); this.placeDown(e, p[0], p[1]); }
    return k;
  },
  /* Kendi yük arabanın eylemleri */
  myWagonActions(w) { return (w.ridable ? [{ n: Tr('Arabayı Sür'), fn: () => this.player.mount(w) }] : []).concat(this.wagonLoadActs(w)); },
  /* Arabadaki yükleri indirme eylemleri (kendi ve ele geçirilen arabalar) */
  wagonLoadActs(w) {
    const P = this.player, acts = [];
    const kinds = [...new Set(w.crates)];
    for (const g of kinds) acts.push({ n: Tr`İndir: ${GOODS[g].n} (${w.crates.filter(x => x === g).length})`, fn: () => { if (P.carry) { UI.feed(Tr('Elin dolu.'), 'warn'); return; } w.crates.splice(w.crates.indexOf(g), 1); P.carry = new Crate(0, 0, g); Audio_.thud(0.2); } });
    // kasadaki öbür yükler (post, leş, ceset, bağlı kişi) tek tek omza alınır
    for (const e of w.load) acts.push({ n: Tr`İndir: ${this.carryName(e)}`, fn: () => this.unloadWagon(w, e) });
    return acts;
  },
  /* At ya da araba üstünden, kendi işletmenin kapısında: malı boşalt */
  bizRidingActions(acts) {
    const P = this.player, W = this.world;
    const b = W.buildings.find(bb => dist2(bb.door.x, bb.door.y, P.x, P.y) < 70 * 70 && (this.bizOf(bb) || this.conAt(bb)));
    if (!b) return;
    const c = this.conAt(b), n = this.deliverables(b).length;
    if (c && this.cratesNear(b).some(it => it.g === c.g)) acts.push({ n: Tr`Siparişi Teslim Et: ${c.who}`, fn: () => this.conDeliver(c, b) });
    if (n) acts.push({ n: Tr`Malı Boşalt: ${this.bizName(this.bizOf(b))} (${n})`, fn: () => this.deliverGoods(b) });
  },

  /* ---------------- yük arabası ---------------- */
  buyWagon(b) {
    if (this.myWagon) { UI.feed(Tr('Zaten bir yük araban var.')); return; }
    const pr = WAGON_PRICE * this.priceMul(true);
    if (!this.spend(pr)) return;
    const p = this.vehSpot(b, false, 1);   // kapının sağ önünde; lamba, direk, çit ya da başka bir araç varsa boş bir yerde
    this.spawnMyWagon(p.x, p.y, p.ang, []);
    UI.toast(Tr('Yük Arabası'), Tr`Ahırın önünde seni bekliyor. ${WAGON_CAP} sandık taşır.`, 'horse');
    this.hintOnce('mywagon', Tr('Omzundaki yükü arabanın yanında yükle, dükkânın kapısında boşalt.'), 10);
  },
  spawnMyWagon(x, y, ang, crates) {
    const w = Wagon.owned(x, y, ang);
    w.crates = crates.slice();
    this.myWagon = w;
    this.addEnt(w);
    return w;
  },
  /* Otomobil (CAR_YEAR'dan sonra ahırda) */
  buyCar(b) {
    if (this.myCar) { UI.feed(Tr('Zaten bir otomobilin var.')); return; }
    if (!this.spend(CAR_PRICE * this.priceMul(true))) return;
    const p = this.vehSpot(b, true, -1);   // kapının sol önünde; lamba, direk, çit ya da başka bir araç varsa boş bir yerde
    this.spawnMyCar(p.x, p.y, p.ang);
    UI.toast(Tr('Otomobil'), Tr('Ahırın önünde seni bekliyor.'), 'horse');
    this.driveHint(this.myCar);
  },
  spawnMyCar(x, y, ang) {
    const w = Wagon.ownedCar(x, y, ang);
    this.myCar = w;
    this.addEnt(w);
    return w;
  },
  fetchCar(b) {
    const w = this.myCar;
    if (!w) return;
    if (this.player.riding === w) { UI.feed(Tr('Zaten direksiyondasın.')); return; }
    if (!this.spend(SVC.fetchWagon)) return;
    const p = this.vehSpot(b, true, -1, w);
    w.x = p.x; w.y = p.y; w.ang = p.ang; w.spd = 0; w.acc = 0; w.bx = undefined; w.trail(true); w.fuel = Math.max(this.fuelOf(w), FUEL.SPARE);
    if (!this.ents.includes(w)) { w.remove = false; this.addEnt(w); }
    UI.feed(Tr('Seyis otomobilini ahırın önüne getirdi.'));
  },
  fetchWagon(b) {
    const w = this.myWagon;
    if (!w) return;
    if (this.player.riding === w) { UI.feed(Tr('Zaten arabadasın.')); return; }
    if (!this.spend(SVC.fetchWagon)) return;
    const p = this.vehSpot(b, false, 1, w);
    w.x = p.x; w.y = p.y; w.ang = p.ang; w.spd = 0; w.acc = 0; w.bx = undefined; w.trail(true);
    if (!this.ents.includes(w)) { w.remove = false; this.addEnt(w); }
    UI.feed(Tr('Seyis arabanı ahırın önüne getirdi.'));
  },

  /* ---------------- arsalar ---------------- */
  lotOwned(lot) { return this.lotsOwned.includes(lot.id); },
  lotBiz(lot) { return this.biz.find(z => z.lot === lot.id) || null; },
  buyLot(lot) {
    if (this.law.level > 0) { UI.feed(Tr('Aranırken kimse sana tapu vermez.'), 'warn'); return false; }
    if (!this.spend(lot.price)) return false;
    this.lotsOwned.push(lot.id);
    Audio_.ui('cash');
    UI.toast(Tr('Arsa Satın Alındı'), Tr('İnşaata arsanın tabelasından başlanır.'), 'ok');
    return true;
  },
  /* Bu arsaya sığan işletme türleri */
  lotTypes(lot) { return Object.keys(BIZ).filter(k => !BIZ[k].big && TIER_PLANS[k] && !(this.year < BIZ[k].from) && BUILDINGS[k].w <= lot.w && BUILDINGS[k].h <= lot.h); },
  startBuild(lot, type, tier = 'std') {
    if (!BUILD_TIERS[tier]) return false;
    const why = this.bizBuildWhy(type, lot);
    if (why) { UI.feed(why, 'warn'); return false; }
    const t = this.bizTown(lot.town), pr = this.bizBuildPrice(type, t, tier);
    if (!this.spend(pr)) return false;
    const mgr = this.newManager();
    this.biz.push(this.bizNew({ lot: lot.id, bid: -1, site: true, ready: this.day + BUILD_DAYS, type, tier, town: lot.town, mgr }));
    this.world.lotSite(lot);
    this.stat('businesses', 1);
    Audio_.ui('cash');
    UI.toast(Tr('İnşaat Başladı'), Tr`${BUILDINGS[type].n} ${BUILD_DAYS} gün içinde hazır olacak. İşletmecin: ${mgr.name}.`, 'ok');
    return true;
  },
  /* Kayıttan yüklenince: arsa durumlarını dünyaya yeniden uygula */
  bizApplyWorld() {
    const W = this.world;
    // kayıt sırası korunur: binalar aynı numarayı alsın diye kayıttaki numaralarıyla sırayla dikilir (kasabaların yeni
    // binalarıyla birlikte; bkz. bqAdd)
    const built = this.biz.filter(z => z.lot && !z.site).sort((a, c) => a.bid - c.bid);
    for (const z of built) { const lot = W.lots.find(l => l.id === z.lot); if (lot) this.bqAdd(z.bid, () => { z.bid = W.buildOnLot(lot, z.type, z.tier).id; W.buildMapImage(true); }); }
    for (const z of this.biz) if (z.site) { const lot = W.lots.find(l => l.id === z.lot); if (lot) W.lotSite(lot); }
    // satın alınmış, gelişimle gelen bina: numarası anahtarından (yeni binalar dikildikten sonra)
    for (const z of this.biz) if (z.dk) this.bqAdd(Infinity, () => { const b = this.bByKey(z.dk); if (b) z.bid = b.id; });
  },

  /* ---------------- kayıt ---------------- */
  saveBiz() {
    const w = this.myWagon;
    const ground = this.ents.filter(e => e.kind === 'crate' && !e.remove).map(e => ({ x: Math.round(e.x), y: Math.round(e.y), g: e.g }));
    const c = this.myCar;
    return { list: this.biz.map(z => this.bizPack(z)), firm: this.firm, gbuy: this.gBuy, lots: this.lotsOwned, wagon: w ? { x: Math.round(w.x), y: Math.round(w.y), ang: w.ang, crates: w.crates, load: (w.load || []).map(e => this.serCarry(e)), riding: this.player.riding === w } : null, ground,
      car: c ? { x: Math.round(c.x), y: Math.round(c.y), ang: c.ang, fuel: Math.round(this.fuelOf(c) * 1000) / 1000, riding: this.player.riding === c } : null };
  },
  loadBiz(d) {
    if (!d) return;
    this.lotsOwned = d.lots || []; this.gBuy = d.gbuy || null;
    this.firm = Object.assign(this.firmInit(), d.firm);
    this.biz = d.list || [];
    this.bizApplyWorld();
    this._bizOld = !d.firm && this.biz.length > 0;   // işletme güncellemesinden önceki kayıt: yeni düzene bizReady geçirir
    if (d.wagon) {
      const w = this.spawnMyWagon(d.wagon.x, d.wagon.y, d.wagon.ang || 0, d.wagon.crates || []);
      w.load = (d.wagon.load || []).map(x => this.deserCarry(x));
      if (d.wagon.riding && !this.player.riding) { w.x = this.player.x; w.y = this.player.y; w.trail(true); this.player.mount(w, true); }
    }
    if (d.car) {
      const w = this.spawnMyCar(d.car.x, d.car.y, d.car.ang || 0); if (isFinite(d.car.fuel)) w.fuel = clamp(+d.car.fuel, 0, 1);
      if (d.car.riding && !this.player.riding) { w.x = this.player.x; w.y = this.player.y; w.trail(true); this.player.mount(w, true); }
    }
    for (const c of d.ground || []) this.addEnt(new Crate(c.x, c.y, c.g));
  },
};
