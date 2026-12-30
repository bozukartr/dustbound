'use strict';
/* ==========================================================
   FRONTIER'S END — gardırop: bez maskeler, giysi kesimleri, desenler ve kasabalıların giyimi
   Görünüş (look) alanları, çizimi js/models3d.js:
     outfit  jacket | vest | linen (ceketsiz gömlek) | overall | denim | frock | cavalry | fringe | poncho | fur
     cp, sp, pp  ceketin, gömleğin, pantolon ya da eteğin deseni: 1 çizgi, 2 ekose, 3 benek, 4 kuşak, 5 pötikare, 6 ince
                 çizgi, 7 basma, 8 zikzak; +10 ikinci rengi koyu
     susp askı rengi, vestC/vestP ceket altındaki yelek, tie 1 ip, 2 papyon, 3 fular, 4 kravat, 5 rahip yakası (tieC, tieP),
     skirt 1 etek, 2 kısa etek, 3 farbalı etek (rengi pants), apron önlük, chaps deri tozluk, glove eldiven, boot çizme
     maskV  yüzdeki bezin çeşidi (MASKV)
   Kasabalının giyimi zar atmaz: görünüşün kendi alanlarından türer (dressLook). Böylece tohumla üretilen adlar, yüzler ve
   eski kayıtlar değişmez.
   ========================================================== */
/* bez çeşitleri: c [bez, kenar, ikinci renk], p desen (0 düz, 1 kareli, 2 benek, 3 ekose, 4 çizgi, 5 kurukafa, 6 kuşak, 7 ipek), long uzun atkı */
const MASKV = [
  { c: ['#a82b21', '#edd9bd', '#d4574b'], p: 1 }, { c: ['#211e22', '#3b363c'], p: 0 }, { c: ['#2c4a72', '#e2d8c2', '#e2d8c2'], p: 2 }, { c: ['#2f5638', '#d8cca8', '#1c3524'], p: 3 },
  { c: ['#d9cdb2', '#8a4a34', '#8a4a34'], p: 4 }, { c: ['#1b1a1e', '#1b1a1e', '#e6dfcd'], p: 5 }, { c: ['#6b2647', '#c9a24a', '#c9a24a'], p: 7 }, { c: ['#c39d62', '#7a4e28', '#94683a'], p: 6, long: 1 },
  { c: ['#5b5868', '#8d8996', '#8a3a34'], p: 6, long: 1 }, { c: ['#8a6d42', '#edd9bd', '#6f5531'], p: 9 }, { c: ['#242026', '#242026'], p: 0 }, { c: ['#957450', '#5c4026', '#3b2817'], p: 8 },
];
const maskV = (id) => (ITEMS[id] && ITEMS[id].mv !== undefined ? ITEMS[id].mv : ITEMS[id] && ITEMS[id].mask === 'sack' ? 9 : 0);

/* giyim renkleri */
const WARD = {
  shirts: ['#d8cdb4', '#8a9ab0', '#a8483a', '#e8e4dc', '#6a7a5a', '#4a5f82', '#c9a878', '#7a4a5a', '#4f6e6a', '#b98a4a', '#5a4a3e', '#2a272b'],
  dress: ['#7a3a44', '#4a5a7a', '#5a6a4a', '#8a6a4a', '#6a4a6a', '#a8895a', '#3d4a4c', '#9a5a3a', '#c2b092', '#4d6b66', '#3a3038', '#8c4a5e'],
  denim: ['#3f5a80', '#34496a', '#566f8c'], ponch: ['#9a4a2a', '#4a5f56', '#7a2f2a', '#8a7a52', '#3d4a66'], vests: ['#6a2f2a', '#3a3440', '#4a5a4a', '#7a6238', '#2f3e52', '#5a3a4a'],
  neck: ['#a8281f', '#2c4a72', '#c39a3a', '#2f5638', '#5a2a4a', '#d9cdb2'], ties: ['#2a2024', '#5a1f24', '#24344e', '#3a4a3a'], boots: ['#3b2818', '#1f1916', '#6a4426', '#57402c'], hide: ['#6a4426', '#4a3020', '#8a6238'],
};
/* görünüşten türeyen sayı dizisi (oyunun zarlarına dokunmaz) */
function lookRng(L, salt = 0) {
  let h = 2166136261 ^ salt; const s = '' + L.skin + L.hair + L.hatCol + L.coat + L.shirt + L.pants + L.eyes + (L.hairStyle | 0) + (L.beard | 0) + L.sex; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  const next = () => { h = (h + 0x6D2B79F5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return { next, pick: (a) => a[Math.floor(next() * a.length)], chance: (p) => next() < p };
}
/* oyuncunun kendi görünüşünde kesim ve desen yoktur: üstündekiler eşyadan gelir */
const plainLook = (L) => { for (const f of ['outfit', 'sp', 'cp', 'pp', 'susp', 'vestC', 'vestP', 'tie', 'tieC', 'tieP', 'skirt', 'apron', 'chaps', 'glove', 'boot', 'badge']) delete L[f]; return L; };
const FEM_SKIRT = (y) => (y < 1920 ? 0.86 : y < 1940 ? 0.78 : 0.62);
/* sıradan kasabalı: kesim, desen, boyun, askı, etek. y: yıl */
function dressLook(L, y = START_YEAR) {
  if (L.outfit || L.faceRig) return L;
  const R = lookRng(L), late = y >= 1908, fem = L.sex === 'f'; L.shirt = R.pick(WARD.shirts); L.boot = R.pick(WARD.boots);
  const linen = () => { L.outfit = 'linen'; L.coat = L.shirt; L.coatLen = 0; };
  if (fem) {
    L.sp = R.chance(0.6) ? R.pick([7, 7, 5, 1, 3, 6]) : 0;
    if (R.chance(FEM_SKIRT(y))) {
      L.skirt = R.pick([1, 1, 3, y >= 1920 ? 2 : 1]); L.pants = R.pick(WARD.dress); const u = R.next();
      if (u < 0.42) { L.shirt = L.pants; L.pp = L.sp; linen(); }                 // tek parça elbise
      else if (u < 0.72) { L.pp = R.chance(0.3) ? R.pick([5, 6, 2]) : 0; linen(); }   // bluz ve etek
      else { L.outfit = 'jacket'; L.coat = L.pants; }                          // ceketli takım
      if (R.chance(0.2)) L.apron = R.pick(['#e2dac6', '#cfc4aa', '#b9c0c2']);
      if (R.chance(0.22)) { L.tie = 3; L.tieC = R.pick(WARD.neck); }
    } else { const u = R.next(); if (u < 0.4) linen(); else if (u < 0.65) { L.outfit = 'vest'; } else if (u < 0.8) { L.outfit = 'overall'; L.pants = R.pick(WARD.denim); L.coatLen = 0; } else L.outfit = 'jacket'; if (R.chance(0.3)) { L.tie = 3; L.tieC = R.pick(WARD.neck); } }
    if (L.hat === 'wide' && R.chance(0.6)) L.hat = 'floral';
    return L;
  }
  L.sp = R.chance(0.5) ? R.pick([1, 2, 12, 5, 6, 3, 11]) : 0; const u = R.next(), coat = L.coat;
  if (u < 0.2) { linen(); if (R.chance(0.65)) L.susp = R.pick(WARD.hide); }
  else if (u < 0.42) { L.outfit = 'vest'; L.coat = R.pick(WARD.vests); L.coatLen = 0; if (R.chance(0.4)) L.cp = R.pick([6, 7, 5]); }
  else if (u < 0.5) { L.outfit = 'overall'; L.pants = R.pick(WARD.denim); L.coatLen = 0; }
  else if (u < 0.57) { L.outfit = 'denim'; L.coat = R.pick(WARD.denim); L.coatLen = 0; }
  else if (u < 0.64 && !late) { L.outfit = 'frock'; L.coatLen = 0.95; L.vestC = R.pick(WARD.vests); if (R.chance(0.4)) L.vestP = 7; }
  else if (u < 0.69) { L.outfit = 'jacket'; L.cp = R.chance(0.6) ? 12 : 2; L.coat = R.pick(['#8a2f28', '#3f5a40', '#4a5470', '#7a5a34']); }
  else if (u < 0.72 && !late) { L.outfit = 'fringe'; L.coat = R.pick(['#a8763f', '#8a5f36']); L.coatLen = 0; }
  else { L.outfit = 'jacket'; if (R.chance(0.25)) L.vestC = R.pick(WARD.vests); if (R.chance(0.12)) L.cp = 6; }
  L.pp = R.chance(0.24) ? R.pick([6, 6, 5]) : 0; if (L.outfit !== 'overall' && R.chance(0.2)) L.pants = R.pick(WARD.denim);
  const n = R.next(), smart = L.outfit === 'frock' || L.outfit === 'vest' || (L.outfit === 'jacket' && !L.cp);
  if (n < 0.24) { L.tie = 3; L.tieC = R.pick(WARD.neck); L.tieP = R.pick([0, 3, 5]); } else if (smart && n < 0.4) { L.tie = 1; L.tieC = '#1d181a'; } else if (smart && n < 0.52) { L.tie = 2; L.tieC = R.pick(WARD.ties); } else if (smart && n < (late ? 0.86 : 0.58)) { L.tie = 4; L.tieC = R.pick(WARD.ties); }
  if (L.hat === 'boss' && R.chance(0.45)) L.hat = 'gambler'; else if (L.hat === 'wide' && R.chance(0.5)) L.hat = 'slouch';
  if (R.chance(0.1)) L.glove = R.pick(WARD.hide); if (coat && L.outfit === 'jacket' && !L.coat) L.coat = coat;
  return L;
}
/* meslek ve iklim: dükkâncı önlüklü, madenci tulumlu, serseri yamalı; çölde panço, dağda kürk. heat 0 soğuk, 1 sıcak */
const OCC_WEAR = {
  miner: { outfit: 'overall', pants: '#4a5058', sp: 6, hat: 'flat' }, farmhand: { outfit: 'overall', pants: '#3f5a80', sp: 2 }, laborer: { outfit: 'linen', susp: '#4a3020', sp: 1 }, lumberman: { outfit: 'linen', sp: 12, shirt: '#8a2f28', susp: '#2a1f18' },
  dockhand: { outfit: 'linen', sp: 1, shirt: '#2f4560', tie: 3, tieC: '#a8281f' }, factory: { outfit: 'linen', shirt: '#7a7466', susp: '#2a1f18', apron: '#4a3a2c', glove: '#3a2618', hat: 'flat' }, sweeper: { outfit: 'vest', apron: '#6a6458' }, newsboy: { outfit: 'vest', sp: 1, susp: 0 }, drifter: { outfit: 'jacket', cp: 0, coat: '#5e5242', pants: '#4c4438', glove: '#4a3a2c', hat: 'slouch' },
};
const SHOP_WEAR = {
  general: { outfit: 'vest', apron: '#d8cfb8' }, saloon: { outfit: 'vest', shirt: '#ece8de', sp: 1, tie: 2, tieC: '#2a2024', apron: '#e2dac6', hat: 'none' }, cantina: { outfit: 'vest', shirt: '#ece8de', tie: 3, tieC: '#a8281f', apron: '#d8cfb8' }, bakery: { outfit: 'linen', shirt: '#ece8de', apron: '#efe9da', hat: 'none' },
  butcher: { outfit: 'linen', shirt: '#d8cdb4', sp: 1, apron: '#c9b8a4', hat: 'flat' }, smith: { outfit: 'linen', shirt: '#5a4a3e', apron: '#4a3020', glove: '#3a2618', hat: 'none' }, barber: { outfit: 'vest', shirt: '#ece8de', tie: 2, tieC: '#5a1f24', hat: 'none' }, doctor: { outfit: 'frock', coat: '#2f3238', vestC: '#4a5a4a', tie: 2, tieC: '#2a2024' },
  armsworks: { outfit: 'frock', coat: '#3a3430', vestC: '#4a4a52', vestP: 7, tie: 4, tieC: '#5a1f24', hat: 'bowler' }, bank: { outfit: 'frock', coat: '#26262e', vestC: '#6a2f2a', vestP: 7, tie: 4, tieC: '#24344e', hat: 'bowler' }, tailor: { outfit: 'vest', cp: 6, tie: 4, tieC: '#5a1f24', hat: 'none' }, church: { outfit: 'frock', coat: '#1a1a1e', vestC: '#1a1a1e', shirt: '#f0ece0', tie: 5, hat: 'none' }, gunsmith: { outfit: 'vest', apron: '#5a4030' }, stable: { outfit: 'overall', pants: '#4a5058', sp: 2 },
  gambling: { outfit: 'vest', cp: 7, coat: '#6a2230', shirt: '#ece8de', tie: 2, tieC: '#1d181a', hat: 'gambler' }, laundry: { outfit: 'linen', apron: '#e8e4dc' }, gas: { outfit: 'linen', shirt: '#6a7684', apron: '#4a3a30', glove: '#5a4432', hat: 'flat' }, station: { outfit: 'cavalry', coat: '#2a3040', hat: 'flat' }, hotel: { outfit: 'vest', shirt: '#ece8de', tie: 4, tieC: '#2a2024' }, mill: { outfit: 'linen', apron: '#e2dac6' }, brewery: { outfit: 'linen', apron: '#6a5a44', susp: '#4a3020' }, lumber: { outfit: 'linen', sp: 12, shirt: '#3f5a40' }, pharmacy: { outfit: 'vest', apron: '#e8e4dc', tie: 2, tieC: '#24344e' },
};
function wearSet(L, W, fem) {
  const skirt = fem && L.skirt, k = Object.assign({}, W); if (skirt) { delete k.pants; if (k.outfit === 'overall' || k.outfit === 'vest') k.outfit = 'linen'; delete k.susp; } if (fem && k.hat === 'flat') delete k.hat;
  for (const f of ['cp', 'susp', 'vestC', 'vestP', 'apron', 'tie', 'tieC', 'tieP', 'glove']) if (k[f] === undefined && !(f === 'apron' && skirt)) L[f] = 0; if (k.outfit && k.outfit !== 'frock') L.coatLen = 0;
  Object.assign(L, k); if (L.outfit === 'linen') L.coat = L.shirt; if (L.outfit === 'frock') L.coatLen = 0.95; return L;
}
function dressOcc(L, occ, shop, heat = 0.5) {
  const R = lookRng(L, 77), fem = L.sex === 'f', W = occ === 'keeper' || occ === 'employee' ? SHOP_WEAR[shop] : OCC_WEAR[occ]; if (occ === 'kid' || occ === 'baby') { L.skirt = fem && R.chance(0.8) ? 2 : 0; if (!L.skirt) wearSet(L, { outfit: R.pick(['linen', 'overall', 'vest']), pants: R.pick(WARD.denim.concat(['#4a4034'])) }, fem); L.tie = 0; L.apron = 0; return L; }
  if (W && R.chance(occ === 'keeper' ? 0.9 : 0.72)) wearSet(L, W, fem); else if (occ === 'homemaker' && L.skirt && R.chance(0.5)) L.apron = R.pick(['#e2dac6', '#c9b8a4', '#b9c0c2']);
  else if (heat < 0.3 && R.chance(0.45)) wearSet(L, R.chance(0.5) ? { outfit: 'fur', coat: R.pick(['#4a3a2c', '#6a5238', '#7a7068']) } : { outfit: 'jacket', cp: 12, coat: R.pick(['#8a2f28', '#3f5a40', '#4a5470']), tie: 3, tieC: R.pick(WARD.neck) }, fem);
  else if (heat > 0.72 && R.chance(0.45)) { wearSet(L, R.chance(0.45) ? { outfit: 'poncho', cp: R.chance(0.6) ? 4 + R.next() : 8, coat: R.pick(WARD.ponch) } : { outfit: 'linen', shirt: R.pick(['#ece8de', '#d8cdb4', '#c9a878']) }, fem); if (!fem && L.hat !== 'none' && R.chance(0.4)) { L.hat = 'sombrero'; L.hatCol = R.pick(['#c0a880', '#8a6a44', '#3a2a1e']); } }
  return L;
}
/* yoldakiler: haydut (kimi yüzü sarılı), kanun adamı, yolcu, ödül avcısı */
function dressRole(L, role) {
  const R = lookRng(L, 31), fem = L.sex === 'f';
  if (role === 'law') { wearSet(L, R.pick([{ outfit: 'vest', coat: '#3a3440', tie: 1, tieC: '#1d181a' }, { outfit: 'jacket', coat: '#3a3a42', vestC: '#4a5a4a', tie: 4, tieC: '#24344e' }, { outfit: 'frock', coat: '#2c2a30', vestC: '#6a2f2a', tie: 1, tieC: '#1d181a' }, { outfit: 'linen', shirt: '#8a9ab0', susp: '#4a3020', tie: 3, tieC: '#a8281f' }]), fem); L.hat = R.pick(['cowboy', 'gambler', 'boss', 'slouch']); L.badge = 1; }
  else if (role === 'bandit' || role === 'target' || role === 'hunter') {
    wearSet(L, R.pick([{ outfit: 'jacket', coat: '#2a2622' }, { outfit: 'poncho', coat: R.pick(WARD.ponch), cp: R.chance(0.5) ? 4 + R.next() : 0 }, { outfit: 'vest', coat: '#3a2a22' }, { outfit: 'fringe', coat: '#8a5f36' }, { outfit: 'linen', shirt: '#5a4a3e', sp: 12, susp: '#2a1f18' }, { outfit: 'denim', coat: '#34496a' }, { outfit: 'cavalry', coat: '#4a4a44' }]), fem);
    if (R.chance(0.35)) L.chaps = R.pick(WARD.hide); if (R.chance(0.4)) L.glove = R.pick(WARD.hide); L.hat = R.pick(['cowboy', 'slouch', 'gambler', 'sombrero', 'boss', 'wide', 'none']); if (role === 'bandit' && R.chance(0.45)) { L.mask = R.chance(0.86) ? 'bandana' : 'sack'; L.maskV = L.mask === 'sack' ? R.pick([9, 10, 11]) : R.pick([0, 1, 2, 3, 4, 5, 7, 8]); } else { L.tie = 3; L.tieC = R.pick(WARD.neck); }
  } else if (role === 'traveler' || role === 'stranger') { if (R.chance(0.3)) wearSet(L, R.pick([{ outfit: 'poncho', coat: R.pick(WARD.ponch), cp: 4 + R.next() }, { outfit: 'fringe', coat: '#a8763f' }, { outfit: 'frock', coat: '#4a4238', vestC: '#7a6238' }]), fem); if (!L.skirt && R.chance(0.25)) L.chaps = R.pick(WARD.hide); }
  return L;
}
/* maskeli suçlu: her kişinin kendi bezi */
const crimeMask = (L) => { const R = lookRng(L, 53); const s = !R.chance(0.88); return { mask: s ? 'sack' : 'bandana', maskV: s ? R.pick([9, 10, 11]) : R.pick([0, 1, 2, 3, 4, 5, 6, 7, 8]) }; };

/* ---------------- oyuncunun giydikleri (G nesnesine eklenir) ----------------
   P.wear: { s gömlek, p pantolon ya da etek, n boyun }: eşya kimlikleri. Alınmış gömlek paltosuz giyilince ceket çıkar */
const WardrobeSystems = {
  wearItem(id) {
    const P = this.player, it = ITEMS[id], W = P.wear || (P.wear = {}); if (W[it.wear] === id) { W[it.wear] = null; UI.feed(Tr`${it.n} çıkarıldı`); } else { W[it.wear] = id; UI.feed(`${it.n} giyildi`); } P._lk = null;
  },
  wearLook(P, L) {   // lookNow: giysilerin görünüşe kattığı
    const W = P.wear; if (!W) return null; let o = null; for (const k of ['s', 'p', 'n']) { const id = W[k]; if (!id) continue; if (!P.inv[id]) { W[k] = null; continue; } o = Object.assign(o || {}, ITEMS[id].lk); }
    if (o && W.s && W.s !== null && !P.coat) { o.outfit = 'linen'; o.coat = o.shirt; o.coatLen = 0; } if (o && o.overall && !P.coat) o.outfit = 'overall'; return o;
  },
  wearKey(P) { const W = P.wear; return W ? (W.s || '') + '|' + (W.p || '') + '|' + (W.n || '') : ''; },
};
