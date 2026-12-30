'use strict';
/* ==========================================================
   CEPTEN ÇIKANLAR (js/loot.js)
   Cesedin, bağlı ya da baygın birinin ve soyulan kişinin üstünden ne çıktığı tek yerden:
     lootWho(e)   kim olduğu: cinsiyet, yaş, meslek, çalıştığı yer, rol, kılık
     lootTable(e) o kişinin cebinde olabilecekler ve ağırlıkları
     pockets(e)   cebinden çıkanlar (aynı eşya iki kez çıkmaz)
   Sağlam cepten genelde bir üç parça çıkar; çoğu ucuz, takı seyrek. Çürüyen ölüde yiyecek, kemikleşende
   kâğıt ve kumaş kalmaz (js/remains.js).
   ========================================================== */

const LOOT = {
  N: [0.1, 0.33, 0.36, 0.21],   // hiç, bir, iki, üç parça
  /* Ağırlıklar: 10 sıradan, 4 arada bir, 1 seyrek */
  any: { matches: 6, tobacco: 6, cigarette: 6, pocket_knife: 6, jerky: 5, bread: 4, hardtack: 4, boiled_egg: 3, beans: 2, sardines: 3, horn_comb: 4, old_photo: 4, brass_key: 3, bandage: 3, cig_card: 3, ticket_stub: 2, card_deck: 2.5, pocket_book: 2, apple: 2, old_coin: 1, silver_ring: 1.2 },
  m: { pipe: 5, whiskey: 5, hip_flask: 2.5, straight_razor: 3, dice_pair: 2.5, belt_buckle: 3, spectacles: 1.5, pocket_watch: 0.9, wedding_band: 1.3, watch_chain: 1.2, spurs: 2, harmonica: 0.8, gold_ring: 0.25 },
  f: { lace_kerchief: 9, hairpin: 8, sewing_kit: 6, candy: 4, soap_bar: 2, earrings: 2, silver_locket: 2, cameo: 1.1, wedding_band: 1.5, silver_cross: 2, gold_ring: 0.35, prayer_book: 2, smelling_salts: 1.5, perfume: 0.4, necklace: 0.3, tobacco: -5, pocket_knife: -3 },
  elder: { spectacles: 9, prayer_book: 5, pipe: 5, snuffbox: 2, old_photo: 7, candy: 4, liniment: 3, silver_cross: 1.2, pocket_watch: 0.4 },
  child: { candy: 12, tin_whistle: 5, cig_card: 6, apple: 6, dice_pair: 1, feather: 4 },
  rich: { cigar: 7, snuffbox: 3, tie_pin: 3.5, watch_chain: 3, pocket_watch: 2.4, spectacles: 2, card_deck: 2, cognac: 1.5, gold_ring: 0.8, fine_coffee: 1 },
  /* meslekler (js/townlife.js OCCS) */
  laborer: { hardtack: 6, bandage: 4, sardines: 4, liniment: 1.5 },
  sweeper: { matches: 12, brass_key: 5 },
  homemaker: { sewing_kit: 8, bread: 5, brass_key: 4, soap_bar: 3 },
  drifter: { harmonica: 2, dice_pair: 5, old_coin: 0.8, ticket_stub: 5, whiskey: 6 },
  miner: { silver_ore: 2, iron_ore: 7, matches: 8, sardines: 7, hardtack: 5, gold_nugget: 0.5, bandage: 3 },
  farmhand: { corn: 7, apple: 6, boiled_egg: 7, horseshoe: 3, jerky: 4 },
  dockhand: { sardines: 9, salted_fish: 6, bait: 5, pocket_compass: 1, tin_whistle: 3 },
  lumberman: { pocket_knife: 8, jerky: 6, liniment: 3, whiskey: 4 },
  keeper: { brass_key: 9, pocket_book: 7, spectacles: 2.5, watch_chain: 0.6 },
  /* çalıştığı yer (bina türü) */
  saloon: { whiskey: 9, card_deck: 6, dice_pair: 5, beer: 4 }, cantina: { whiskey: 9, dice_pair: 6, card_deck: 4 }, gambling: { card_deck: 12, dice_pair: 10, tie_pin: 1.4 }, club: { cigar: 8, card_deck: 5, cognac: 2, tie_pin: 1.2 },
  hotel: { brass_key: 12, soap_bar: 6 }, doctor: { bandage: 12, spectacles: 6, laudanum: 2, smelling_salts: 5, health_cure: 1 }, pharmacy: { herbal_tonic: 4, smelling_salts: 6, laudanum: 2, spectacles: 5, quinine: 1.5 },
  butcher: { sausage: 8, bacon: 4, pocket_knife: 6 }, bakery: { bread: 10, bun: 9 }, general: { candy: 6, pocket_book: 6, beans: 4 }, barber: { straight_razor: 14, horn_comb: 10, soap_bar: 6 },
  tailor: { sewing_kit: 14, lace_kerchief: 6 }, church: { prayer_book: 14, silver_cross: 5 }, school: { pocket_book: 10, spectacles: 7, apple: 6, tin_whistle: 3 }, bank: { watch_chain: 1.6, tie_pin: 1.4, spectacles: 5, pocket_book: 8, brass_key: 6 },
  station: { tin_whistle: 10, ticket_stub: 12, pocket_watch: 0.9 }, post: { pocket_book: 8, spectacles: 4 }, stable: { horseshoe: 8, horse_brush: 4, spurs: 3 }, smith: { horseshoe: 9, belt_buckle: 5, spurs: 4 },
  mine: { iron_ore: 5, pocket_book: 5 }, docks: { pocket_compass: 2, sardines: 6 }, brewery: { beer: 10, corn: 4 }, mill: { bread: 8, corn: 6 }, warehouse: { brass_key: 8, pocket_book: 7 }, laundry: { soap_bar: 12, sewing_kit: 6 },
  gunsmith: { pocket_knife: 7, brass_key: 5 }, county: { pocket_book: 8, snuffbox: 1.5 },
  /* roller */
  bandit: { card_deck: 5, dice_pair: 5, hip_flask: 4, whiskey: 5, belt_buckle: 3, spurs: 3, lockpick: 1, gold_tooth: 1.5, snake_oil: 2, silver_ring: 1.6, watch_chain: 1.4, pocket_watch: 1.3, wedding_band: 1.4, earrings: 1, gold_ring: 0.7, old_coin: 1.6 },
  law: { lawman_badge: 7, tin_whistle: 6, pocket_book: 5, brass_key: 6, cigar: 1.5, spectacles: 1 },
  soldier: { hardtack: 12, old_photo: 7, tin_whistle: 3, belt_buckle: 5, pocket_compass: 1, bandage: 6, card_deck: 4 },
  jailer: { brass_key: 14, tin_whistle: 9, card_deck: 4 },
  convict: { dice_pair: 8, hardtack: 6, lockpick: 1, cig_card: 5 },
  traveler: { ticket_stub: 12, pocket_compass: 1.4, sardines: 4, hardtack: 5, coffee: 3, pocket_book: 4 },
  farmer: { corn: 7, boiled_egg: 7, apple: 5, pipe: 4, horseshoe: 3 },
  teamster: { horseshoe: 5, spurs: 3, coffee: 4, liniment: 2, whiskey: 4 },
  nomad: { feather: 5, silver_ring: 1.4, dice_pair: 4, coffee: 4, harmonica: 1.2, jerky: 5 },
  /* yalnız ölünün üstünden: soyulan kişi vermez */
  DEAD: ['gold_tooth'],
  /* soyarken istenen: silahı gören bunları uzatır */
  ROB: 0.5,
  PAPER: ['old_photo', 'cig_card', 'ticket_stub', 'card_deck', 'pocket_book', 'prayer_book', 'lace_kerchief', 'sewing_kit', 'bandage', 'tobacco', 'cigarette', 'cigar', 'matches', 'feather', 'soap_bar'],
};

const LootSystems = {
  /* Kim olduğu; kayda da bu yazılır (js/remains.js), çünkü ölünün mesleği kayıttan sonra bilinmez */
  lootWho(e) {
    if (e.lw) return e.lw.split(' ');
    const w = [e.child ? 'child' : e.sex === 'f' ? 'f' : 'm'], r = e.res, L = e.look || {}, h = L.hair ? hexToRgb(L.hair) : [0, 0, 0], put = (k) => { if (k && LOOT[k] && !w.includes(k)) w.push(k); };
    if (e.child) return w;
    const post = e.post && e.post.C && e.post.C.k;
    if (post) put(e.post.con ? 'convict' : post === 'fort' ? 'soldier' : post === 'fab' ? 'laborer' : 'jailer');
    else if (e.role === 'law' || e.role === 'guard') put('law'); else if (e.role === 'bandit' || e.role === 'target' || e.role === 'gang') put('bandit'); else put(e.role);
    if (r) { put(r.occ); if (r.work && (r.occ === 'keeper' || r.occ === 'employee')) put(r.work.type); }
    const b = e.staffOf; if (b && b.type) { put('keeper'); put(b.type); }
    if (Math.min(...h) > 130 && Math.max(...h) - Math.min(...h) < 34) put('elder');   // ak saçlı
    if (L.hat === 'top' || (L.hat === 'bowler' && L.outfit === 'frock')) put('rich');
    return w;
  },
  lootTable(e, live) {
    const T = Object.assign({}, LOOT.any), P = this.player, rot = e.dead ? this.rotStage(e) : 0;
    for (const k of this.lootWho(e)) for (const id in LOOT[k]) T[id] = (T[id] || 0) + LOOT[k][id] * (LOOT[k][id] > 0 ? 1.25 : 1);   // onu anlatan eşya öne çıksın
    for (const id in T) if (!ITEMS[id] || T[id] <= 0 || (rot > 0 && ITEMS[id].c === 'food' && !/whiskey|cognac/.test(id)) || (rot > 2 && LOOT.PAPER.includes(id)) || (live && LOOT.DEAD.includes(id)) || P.count(id) >= P.cap(id)) delete T[id];   // çantada yeri olmayan da cepte kalır
    return T;
  },
  /* n verilmezse kaç parça çıkacağı da çekilir; live: kişi sağ (soyulan, bağlı, baygın) */
  pockets(e, { n, live } = {}) {
    const T = this.lootTable(e, live), out = [];
    if (n === undefined) { let u = Math.random(); n = LOOT.N.findIndex(q => (u -= q) < 0); if (n < 0) n = 1; }
    for (; n > 0; n--) {
      let s = 0; for (const id in T) s += T[id]; if (!s) break;
      let u = Math.random() * s, k = null; for (const id in T) { k = id; if ((u -= T[id]) < 0) break; }
      out.push(k); delete T[k];
    }
    return out;
  },
};
