'use strict';
/* ==========================================================
   FRONTIER'S END — irade: kasabalının kendi aklı (G nesnesine eklenir)
   Herkes bir oyuncu gibi kendi hesabına yaşar:
   - huyu vardır (cesaret, hırs, öfke, merhamet, zekâ, delişmenlik);
   - kesesi ve derdi vardır: kumar borcu, evde hasta, işsizlik, kin,
     sevda, bir at ya da yeni bir hayat düşü. Derdi yaptırır;
   - yaptığından öğrenir: tutan iş bir daha yapılır, tutmayan bırakılır;
   - karar anında önündeki seçenekleri tartar (kazancı, tutma ihtimali,
     ters giderse kaybı, huyuna uyup uymadığı) ve birini seçer. Zeki
     olan ihtimali doğru okur, delişmen olan bazen kimsenin
     beklemediğini yapar.
   Yalnız gördüğünü ve duyduğunu bilir. Suç sahnesi js/npccrime.js +
   js/crimemind.js, gündelik işler js/npcdaily.js bu akılla karar verir.
   Kayıt: G.mem(r).w = { m kese farkı, woe dert, x deneyim, ... }; yalnız
   bir şey yaşamış olanlarda bulunur.
   ========================================================== */
const WILL_MOOD = {
  jolly: { whim: 0.22, heart: 0.08 }, grumpy: { temper: 0.28, heart: -0.12 }, shy: { nerve: -0.3, wits: 0.06 },
  gossip: { wits: 0.08, whim: 0.1, greed: 0.06 }, pious: { heart: 0.36, greed: -0.2, whim: -0.1 }, plain: {},
};
const WILL_OCC = {
  drifter: { nerve: 0.1, greed: 0.2, heart: -0.06, whim: 0.12 }, laborer: { nerve: 0.08, greed: 0.08 }, miner: { nerve: 0.12, temper: 0.06 }, dockhand: { nerve: 0.1, temper: 0.1 },
  lumberman: { nerve: 0.1 }, farmhand: { heart: 0.05 }, elder: { nerve: -0.12, wits: 0.16, whim: -0.1 }, keeper: { wits: 0.12, greed: 0.05 }, homemaker: { heart: 0.1 },
  law: { nerve: 0.26, heart: 0.12, whim: -0.08 }, hunter: { nerve: 0.3, greed: 0.2 }, con: { heart: -0.18, nerve: 0.14, greed: 0.12 },
};
const WILL_PURSE = { keeper: 16, employee: 7, laborer: 4, sweeper: 3, homemaker: 6, drifter: 1.6, elder: 7, miner: 7, farmhand: 5, dockhand: 6, lumberman: 6 };
/* dertler: w: hangi kapıya iter; g: gözü para mı görür */
const WOES = { debt: { g: 1 }, sick: { g: 1 }, fired: { g: 1 }, bottle: { g: 0.7 }, dream: { g: 0.45 }, grudge: { g: 0 }, rival: { g: 0 }, robbed: { g: 0.5 } };
const WOE_DAYS = 5;

const WillSystems = {
  /* ---------------- huy ---------------- */
  /* e: kişi (NPC) ya da sakin kaydı. Sakinin huyu hiç değişmez; yabancınınki adından gelir */
  wil(e) {
    const r = e.kind === 'npc' ? e.res : e; if (r) return r._wl || (r._wl = this.wilMake(this.personalSeed(r.id), this.moodOf(r), r.occ));
    return e._wl || (e._wl = this.wilMake(this.personalSeed('y:' + (e.name || e.id)), null, e.post && e.post.con ? 'con' : e.isLaw ? 'law' : e.role));
  },
  wilMake(seed, mood, occ) {
    const W = { seed }, M = WILL_MOOD[mood] || {}, O = WILL_OCC[occ] || {}; ['nerve', 'greed', 'temper', 'heart', 'wits', 'whim'].forEach((k, i) => { W[k] = clamp(0.12 + 0.76 * hash2(seed, 40 + i, 913) + (M[k] || 0) + (O[k] || 0), 0.03, 0.97); }); return W;
  },
  wilHas(r) { const m = r && this.resMem && this.resMem[r.id]; return m && m.w && typeof m.w === 'object' ? m.w : null; },
  wilMem(r) { const m = this.mem(r); return m.w && typeof m.w === 'object' ? m.w : (m.w = {}); },
  /* deneyim: iş (k) tuttu mu; -3..3. Yabancınınki sahneyle biter */
  wilX(e, k) { const r = e.kind === 'npc' ? e.res : e, w = r ? this.wilHas(r) : e._wx && { x: e._wx }; return (w && w.x && w.x[k]) || 0; },
  wilLearn(e, k, ok) { if (!e) return; const r = e.kind === 'npc' ? e.res : e, X = r ? (this.wilMem(r).x || (this.wilMem(r).x = {})) : (e._wx || (e._wx = {})); X[k] = clamp((X[k] || 0) + (ok ? 1 : -1), -3, 3); },

  /* ---------------- kese ---------------- */
  wilPurse(r) { const s = this.personalSeed(r.id), w = this.wilHas(r); return Math.round(Math.max(0, (WILL_PURSE[r.occ] || 3) * (0.3 + 1.4 * hash2(s, Math.floor(this.day / 6), 51)) + ((w && w.m) || 0)) * 100) / 100; },
  wilPay(r, d) { if (!r || !d) return; const w = this.wilMem(r); w.m = Math.round(clamp((w.m || 0) + d, -40, 300) * 100) / 100; const e = r.ent; if (e && !e.remove) e.money = Math.max(0, Math.round(((e.money || 0) + d) * 100) / 100); },

  /* ---------------- dert ---------------- */
  /* { k, a: dolar, who: kişi kimliği }. Çoğunun derdi yoktur; olanınki birkaç gün sürer. Yaşanan olay (soyulmak, işten olmak) yeni dert açar */
  wilWoe(r) {
    if (!r || r.temp || !OCCS[r.occ] || OCCS[r.occ].kid || r.occ === 'baby') return null; const w = this.wilHas(r); if (w && w.woe) { if (this.day <= w.woe.u) return w.woe.k === 'none' ? null : w.woe; delete w.woe; }
    const s = this.personalSeed(r.id), wk = Math.floor((this.day + (Math.abs(s) % WOE_DAYS)) / WOE_DAYS); if (r._woe && r._woe.wk === wk) return r._woe.v;
    const q = hash2(s, wk, 71), W = this.wil(r); let v = null;
    if (q < 0.22) {
      const L = [['debt', 0.8 + W.whim + W.greed * 0.6], ['sick', 0.7], ['bottle', r.occ === 'drifter' ? 1.4 : W.whim * 0.8], ['dream', 0.9], ['grudge', 0.3 + W.temper * 1.3], ['rival', r.sp ? 0 : 0.6], ['fired', r.occ === 'laborer' || r.occ === 'dockhand' || r.occ === 'miner' ? 0.7 : 0]], sum = L.reduce((a, x) => a + x[1], 0); let z = hash2(s, wk, 72) * sum, k = 'debt'; for (const [id, p] of L) if ((z -= p) <= 0) { k = id; break; }
      v = { k, a: Math.round(4 + hash2(s, wk, 73) * 14), n: Math.floor(hash2(s, wk, 74) * 4) }; if (k === 'grudge' || k === 'rival') { const o = this.wilFoe(r, hash2(s, wk, 75)); if (o) v.who = o.id; else v = null; }
    }
    r._woe = { wk, v }; return v;
  },
  wilFoe(r, q) { const L = this.residents(r.t).filter(o => o !== r && !o.dead && !o.temp && !OCCS[o.occ].kid && o.occ !== 'baby' && o.home !== r.home && o.occ !== 'elder' && !(o.record)); return L.length ? L[Math.floor(q * L.length) % L.length] : null; },
  wilSetWoe(r, k, o = {}) { if (!r || r.temp) return; const w = this.wilMem(r); w.woe = Object.assign({ k, u: this.day + (o.d || WOE_DAYS), a: o.a || 6, n: 0 }, o.who ? { who: o.who } : {}); },
  wilWho(r, id) { return id ? this.residents(r.t).find(q => q.id === id && !q.dead) || null : null; },
  /* derdini anlatırken */
  wilWoeText(r, v) {
    const o = this.wilWho(r, v.who), m = fmtMoney(v.a); switch (v.k) {
      case 'debt': return [Tr`Kumarda ${m} borçlandım. Alacaklı güler yüzlü değil.`, Tr`${m} borcum var. Dün iki kat olacaktı, kâğıtlar öyle demiyordu.`, Tr`Bir ata oynadım. At hâlâ koşuyor. ${m} gitti.`, Tr`${m} lazım. Cumaya kadar. Gerisini sorma.`][v.n];
      case 'sick': return [Tr`Evde hasta var. Doktor ${m} istiyor.`, Tr`İlaç ${m}. Bende yok.`, Tr`Öksürüğü geçmiyor. İlaç ${m}.`, Tr`Doktor parasız gelmiyor. ${m}.`][v.n];
      case 'fired': return [Tr('İşten çıkardılar. On bir yıl, bir el sıkışma.'), Tr('Bu hafta iş yok. Gelecek hafta da yokmuş.'), Tr('Sırtım tutuldu, yerime başkasını aldılar.'), Tr('Patron yüzüme bakmadan söyledi.')][v.n];
      case 'bottle': return [Tr('Şişe bitince her şey geri geliyor.'), Tr('Barmen veresiyeyi kesti.'), Tr('İçmediğim gün ellerim titriyor.'), Tr('Bir yudum. Sonra bırakacağım.')][v.n];
      case 'dream': return [Tr('Bir at alacağım. Sonra kimse beni burada göremez.'), Tr('Batıda toprak varmış. Yol parası yok.'), Tr('Küçük bir dükkân. Tabelasını bile düşündüm.'), Tr('Denizi hiç görmedim. Bu yıl göreceğim.')][v.n];
      case 'grudge': return o ? [Tr`${o.name} beni herkesin içinde küçük düşürdü.`, Tr`${o.name} sözünü yedi. Unutmam.`, Tr`${o.name} köpeğimi vurdu. Kaza dedi.`, Tr`${o.name} ile aynı kasaba bize dar.`][v.n] : null;
      case 'rival': return o ? [Tr`Sevdiğim kişi ${o.name} ile dans etti. Üç kere.`, Tr`${o.name} çiçek getirmiş. Benden önce.`, Tr`${o.name} gülünce herkes gülüyor. Ben hariç.`, Tr`Yüzüğü almıştım. ${o.name} daha önce davrandı.`][v.n] : null;
      case 'robbed': return Tr('Soyuldum. Param bir şey değil, uyuyamıyorum.');
    } return null;
  },
  /* oyuncu yakınsa söyler; güvenmediğine söylemez. Para derdi ödenebilir: suça giden yol kapanır, iyilik unutulmaz */
  wilActs(e) {
    const r = e.res; if (!r || r.temp || e.hostile || e.child || e.talk || this.player.masked) return []; const v = this.wilWoe(r), w = this.wilHas(r); if (!v || !r._told) return v && (v.seen || this.opOf(r) > -20) ? [{ n: Tr('Derdini Sor'), mt: 1, fn: () => this.wilAsk(e, v) }] : [];
    if (WOES[v.k].g === 1 && this.player.money >= v.a) return [{ n: Tr`Yardım Et (${fmtMoney(v.a)})`, fn: () => this.wilHelp(e, v) }]; if (v.k === 'grudge' && !(w && w.calm >= this.day)) return [{ n: Tr('Sakinleştir'), mt: 1, fn: () => this.wilCalm(e, v) }]; return [];
  },
  wilAsk(e, v) {
    const r = e.res, W = this.wil(r), op = this.opOf(r); if (op < 5 && !chance(0.35 + W.whim * 0.4 + op / 100 + (this.player.drunk > 0 ? 0.05 : 0))) { e.say(sayPick([Tr('Seni ilgilendirmez.'), Tr('Derdim mi? Uzun kuyruk. Sıraya gir.'), Tr('Tanımadığıma anlatmam.')]), 2.6); this.setAnim(e, 'cross'); r._told = 0; e.askNo = this.t + 40; return; }
    const s = this.wilWoeText(r, v); if (!s) return; r._told = 1; e.say(s, 3.6); this.setAnim(e, v.k === 'grudge' ? 'fist' : 'shrug');
  },
  wilHelp(e, v) {
    const r = e.res, P = this.player; if (P.money < v.a) return; P.money = Math.round((P.money - v.a) * 100) / 100; Audio_.ui('cash'); this.wilPay(r, v.a); const w = this.wilMem(r); w.woe = { k: 'none', u: this.day + WOE_DAYS * 2 }; w.owe = 1; r._told = 0; this.resOpinion(e, 32, 'helped'); this.addHonor(3); this.rumAdd('help', { t: r.t, x: e.x, y: e.y, v: r.name, who: 1 });
    e.say(sayPick([Tr('Bunu unutmam. Bir gün lazım olursam, seslen.'), Tr('Neden? Yok, sorma dedim. Sağ ol.'), Tr('Kimse bana böyle bir şey yapmadı.')]), 3.4); this.setAnim(e, 'tiphat');
  },
  wilCalm(e, v) {
    const r = e.res, W = this.wil(r), ok = chance(clamp(0.45 + this.skill('charisma') * 0.05 + this.opOf(r) / 160 - W.temper * 0.3, 0.1, 0.92)), w = this.wilMem(r); w.calm = this.day; if (ok) { w.woe = { k: 'none', u: this.day + WOE_DAYS }; this.addHonor(1); } e.say(ok ? pick([Tr('Haklısın. Bir kurşuna değmez.'), Tr('Peki. Bu geceyi uyuyarak geçireyim.')]) : pick([Tr('Kolay konuşuyorsun. Senin köpeğin değildi.'), Tr('Bu iş konuşarak bitmez.')]), 3); this.skillXp('charisma', 1);
  },

  /* ---------------- karar ---------------- */
  /* L: [{ k, v kazanç, p tutma ihtimali, c ters giderse kaybı, b huya uygunluk, why }] (v ve c 0..1).
     Kişi ihtimali kendi gözüyle görür, korkak kaybı büyütür. Çoğunlukla en iyisini seçer; delişmen, arada bir, aklındaki başka bir şeyi */
  wilPick(e, L, q) {
    const W = this.wil(e); L = L.filter(o => o && o.p > 0); if (!L.length) return null; let best = -1e9;
    for (const o of L) { const p = clamp(o.p + this.wilX(e, o.k) * 0.09 + (Math.random() - 0.5) * (1 - W.wits) * 0.34, 0.02, 0.99); o.u = o.v * p - (o.c || 0) * (1 - p) * (1.5 - W.nerve) + (o.b || 0); if (o.u > best) best = o.u; }
    L.sort((a, b) => b.u - a.u); let o = L[0]; const odd = L.filter(x => x !== o && x.u > best - 0.5); let wild = 0;
    if (odd.length && chance(W.whim * W.whim * 0.34)) { o = pick(odd); wild = 1; }
    else { const T = 0.035 + 0.07 * W.whim, z = L.map(x => Math.exp((x.u - best) / T)); let s = Math.random() * z.reduce((a, b) => a + b, 0); for (let i = 0; i < L.length; i++) if ((s -= z[i]) <= 0) { o = L[i]; break; } }
    e.mind = { q, k: o.k, why: o.why || '', wild, L: L.slice(0, 5).map(x => [x.k, Math.round(x.u * 100) / 100]), t: this.t }; return o;
  },

  /* ---------------- suça iten ---------------- */
  /* derdi, huyu ve kesesiyle bu kişi bu işe ne kadar yatkın (ağırlık) */
  wilUrge(r, k) {
    const W = this.wil(r), v = this.wilWoe(r), g = v ? WOES[v.k].g : 0, poor = this.wilPurse(r) < 3 ? 0.5 : 0, w = this.wilHas(r); let u;
    if (k === 'murder') u = (0.05 + W.temper * 0.5) * (1.12 - W.heart) * (v && (v.k === 'grudge' || v.k === 'rival') ? 4 : 0.35) * (0.3 + W.nerve);
    else u = (0.12 + W.greed) * (1.14 - W.heart) * (0.35 + g * 1.9 + poor) * (k === 'pick' || k === 'burgle' ? 0.4 + W.wits : 0.3 + W.nerve);
    u *= 1 + 0.25 * this.wilX(r, k); if (w && w.jail !== undefined && this.day - w.jail < 12) u *= 0.3; if (this.opOf(r) > 60) u *= 0.7; return Math.max(0.004, u * u);
  },
  wilDraw(L, f) { const z = L.map(f); let s = Math.random() * z.reduce((a, b) => a + b, 0); for (let i = 0; i < L.length; i++) if ((s -= z[i]) <= 0) return L[i]; return L[L.length - 1] || null; },
  /* soyulacak yer: zenginliği, ıssızlığı, evde kimse olup olmadığı, kanuna uzaklığı; daha önce gözetlenmişse bilinir */
  wilHouse(t, r, L) {
    const off = this.jailOffice(t), W = r ? this.wil(r) : { wits: 0.5, greed: 0.5 }; return this.wilDraw(L, b => {
      const rs = this.residents(t).filter(q => q.home === b && !q.dead), rich = b.type === 'house' ? 0.35 + Math.min(1, rs.reduce((a, q) => a + this.wilPurse(q), 0) / 26) : b.type === 'bank' ? 0.4 : 0.95, empty = b.type !== 'house' || !rs.some(q => q.inside === b) ? 1 : 0.55, far = off ? clamp(dist(b.door.x, b.door.y, off.door.x, off.door.y) / 420, 0.35, 1.2) : 1; let lit = 1; for (const l of this.world.lightsIn(b.door.x - 40, b.door.y - 30, b.door.x + 40, b.door.y + 50)) if (l.type === 'lamp') lit = 0.6;
      const kin = r && r.home && rs.some(q => (q.id === r.sp || q.id === r.ma || q.id === r.pa)) ? 0.02 : 1; return Math.pow(rich * (0.5 + W.greed) * (empty * far * lit) ** (0.5 + W.wits), 2) * kin + 0.001; });
  },
};
