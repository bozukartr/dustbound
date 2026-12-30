'use strict';
/* ==========================================================
   FRONTIER'S END — kendi dükkânından alma
   Oyuncu kendi işletmesinin alışveriş ekranında para ödemez; aldığı şey dükkânın stokundan düşer:
     raf   dükkânın sattığı hazır ürün (PRODS, k 'shelf'): raftan bir tane eksilir
     depo  tezgâhta hazırlanan (bira, yemek) ya da rafta tutulmayan eşya: depodaki toptan maldan payı düşer
     cost  dükkânın hiçbir malından çıkmayan tek tük eşya: toptancıdan alış fiyatına getirtilir (parayla)
   Hizmetler (banyo, tımar, tıraş, yemek) de bedavadır, malzemesi depodan gider. Alınanın bedeli o günün mal giderine yazılır.
   Rafta satılan bir şeyi kendi dükkânına "satmak" para getirmez: rafa konur. Silahlar da böyledir.
   ========================================================== */
const OWN_SRC = {   // rafta tutulmayan eşya hangi maldan çıkar: önce eşyanın adı, sonra türü (dükkânın kullandığı ilk mal)
  bread: ['flour'], milk: ['milk', 'veg', 'dry'], chocolate: ['sugar', 'dry'], candy: ['sugar'], coffee: ['coffee', 'dry'], corn: ['veg', 'flour', 'dry'], whiskey: ['drink'], beer: ['drink'], lemonade: ['sugar', 'veg'], tobacco: ['tobac'], cigarette: ['tobac'], peaches: ['dry', 'veg'],
  sarsaparilla: ['sugar', 'herbs', 'drink'], gascan: ['fuel', 'tools'], hay: ['feed', 'veg'], wildflower: ['veg', 'herbs'], bait: ['meat', 'dry'], dynamite: ['arms'], binoculars: ['guns', 'tools'], horse_reviver: ['herbs'], horse_tonic: ['herbs', 'dry'], stew: ['meat'],
};
const OWN_CAT = { food: ['dry', 'veg', 'flour', 'meat', 'milk'], med: ['meds', 'herbs', 'dry'], tool: ['tools', 'iron', 'arms'], clothing: ['wear', 'cloth', 'hide'], horse: ['feed', 'herbs', 'tools'], ammo: ['arms'], herb: ['herbs', 'veg'], doc: ['dry'], weapon: ['guns', 'iron'] };
const OWN_COST = 0.6, GUN_SELL = 0.45;   // toptan alış payı; silahçının kullanılmış silaha verdiği

const OwnShop = {   // G'ye katılır (js/game.js)
  /* b oyuncunun çalışan dükkânıysa ve bu alışveriş ekranı onunkiyse işletmesi, değilse null */
  ownZ(b, shopId) { const z = b && this.bizOf(b); return z && !z.site && !z.fin && z.g && (!shopId || b.def.shop === shopId) ? z : null; },
  /* Ürün satırı: kind 'i' eşya, 'w' silah, 'a' mermi kutusu */
  ownProd(z, kind, id) { return (PRODS[z.type] || []).find(p => p.k !== 'bulk' && (kind === 'w' ? p.wp === id : kind === 'a' ? p.am === id : p.it === id)) || null; },
  /* Nereden çıkar: { how: 'raf'|'depo'|'cost', n: kaç tane alınabilir, p, r, v: ödenecek para } */
  ownStock(z, kind, id) {
    const p = this.ownProd(z, kind, id), it = kind === 'w' ? WEAPONS[id] : kind === 'a' ? AMMO[id] : ITEMS[id];
    if (p && p.k === 'shelf') return { how: 'raf', n: Math.floor(z.sh[p.id] || 0), p, v: 0 };
    let r = p ? p.r : null;
    if (!r) {
      const have = this.bizGoods(z), g = (OWN_SRC[id] || []).concat(OWN_CAT[kind === 'w' ? 'weapon' : kind === 'a' ? 'ammo' : it.c] || []).find(q => have.includes(q));
      if (g) r = { [g]: Math.max(0.002, it.p * OWN_COST / GOODS[g].p) };
    }
    return r && Object.keys(r).length ? { how: 'depo', n: Math.min(99, Math.floor(this.goodsFor(z, r) + 1e-6)), p, r, v: 0 } : { how: 'cost', n: 99, p: null, v: bizR2(it.p * OWN_COST) };
  },
  /* Bir tane al: stoktan düşer, bedeli bugünün mal giderine yazılır */
  ownTake(z, S) {
    if (S.how === 'cost') return this.spend(S.v);
    if (S.n < 1) { UI.feed(S.how === 'raf' ? Tr('Rafta kalmadı.') : Tr('Depoda malzemesi kalmadı.'), 'warn'); Audio_.ui('error'); return false; }
    let c = 0; const r = S.p ? S.p.r : S.r; for (const g in r) c += r[g] * this.goodCost(z, g);
    if (S.how === 'raf') z.sh[S.p.id] = Math.max(0, z.sh[S.p.id] - 1); else this.goodsUse(z, r, 1);
    z.cur.cogs += c; return true;
  },
  /* Rafta satılan bir şey geri konur (kind, id); konduysa true */
  ownPut(z, kind, id) { const p = this.ownProd(z, kind, id); if (!p || p.k !== 'shelf') return false; z.sh[p.id] = (z.sh[p.id] || 0) + 1; return true; },
  /* Kendi dükkânının hizmeti: null (dükkân senin değil) ya da { ok, pay } */
  ownSvc(b, ids) {
    const z = this.ownZ(b); if (!z) return null;
    const p = (PRODS[z.type] || []).find(q => ids.includes(q.id)), S = p && { how: 'depo', n: Math.floor(this.goodsFor(z, p.r) + 1e-6), p, r: p.r, v: 0 };
    return { ok: !S || S.n >= 1, pay: () => !S || this.ownTake(z, S) };
  },
  /* Kullanılmış silahın bedeli; satılınca elden çıkar */
  gunPrice(w) { const W = WEAPONS[w]; return W && W.p ? bizR2(Math.min(W.p * GUN_SELL * this.priceMul(false), W.p * 0.55)) : 0; },
  gunDrop(w) {
    const P = this.player; P.weapons.delete(w); delete P.clip[w];
    if (P.weapon === w) P.equipWeapon('fists'); if (P.lastWeapon === w) P.lastWeapon = 'fists';
    P._lk = null; if (this.horse && this.horse._lk) this.horse._lk = null;
  },
};
