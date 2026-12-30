'use strict';
/* ==========================================================
   FRONTIER'S END — kement, taşıma ve teslim (G nesnesine eklenir)
   - Kementle yakala, bağla; yaralı ya da baygın düşenleri bağla
   - Cesetleri, bağlı kişileri, leşleri ve büyük postları omuzda
     ya da atın eyerinde taşı
   - Aranan suçluları şerif ofisine teslim et (canlı: tam ödül)
   - Postları ve leşleri kasaba/tuzakçıya sat
   - Kanıt: masum birinin cesedi bulunursa ve sen yakındaysan
     suç sana yazılır; ceset taşırken görülmek de öyle
   ========================================================== */

const HORSE_CAP = 4;   // eyer kapasitesi (ceset/leş 2, küçük leş ve post 1); saraç büyütür: G.horseCap() (js/legends.js)

const CarrySystems = {
  /* ---------------- yük ---------------- */
  carryWeight(e) { if (e.kind === 'crate') return 2; return e.kind === 'pelt' || (e.kind === 'animal' && e.def.len < 9) ? 1 : 2; },
  /* Yükün kilosu: kişi 58-96, hayvan boyundan ve eninden (tavşan 2, kurt 40, geyik 70, ayı 390), post, çuval, sandık */
  loadKg(e) {
    if (!e) return 0;
    if (e.kind === 'crate') { const l = (GOODS[e.g] || {}).look; return l === 'barrel' ? 48 : l === 'sack' ? 40 : l === 'ties' ? 52 : 34; }
    if (e.kind === 'pelt') return e.big ? 22 : 6;
    if (e.kind === 'npc') { let k = 7; for (const c of String(e.name || '')) k = (k * 31 + c.charCodeAt(0)) % 997; return (e.look && e.look.sex === 'f' ? 58 : 72) + k % 25; }
    const d = e.def || {}, L = d.len || 8, W = d.wid || 3;
    return Math.max(2, Math.round(L * W * W * 0.23 * clamp((L - 2) / 9, 0.05, 1)));
  },
  /* Omuzdaki yükün baskısı: 0 yüksüz, geyik ya da insan ~0,55. Yürüyüşü, kalkış ve duruşu, dönüşü, adım sesini, duruşu etkiler */
  carryLoad() { const e = this.player.carry; if (!e) return 0; const kg = this.loadKg(e); return kg / (kg + 62); },
  loadWeight(list) { let w = 0; for (const e of list) w += this.carryWeight(e); return w; },
  carryName(e) {
    if (e.kind === 'crate') return GOODS[e.g].n;
    if (e.kind === 'npc') return e.dead ? Tr`${e.name} (ceset)` : e.state === 'tied' ? Tr`${e.name} (bağlı)` : Tr`${e.name} (baygın)`;
    if (e.kind === 'animal') return e.dead ? Tr`${e.def.n} Leşi` : Tr`${e.def.n} (bağlı)`;
    return e.name;
  },
  /* Bu büyüklükteki bir hayvan omuza alınamaz: derisi yüzülür ya da yanındaki arabaya çekilir (hoistOnWagon) */
  heavyCarcass(a) { return a.def.len >= 16; },
  isEvidence(e) { return e.kind === 'npc' && e.dead && e.evidence; },
  isBountyTarget(e) { const B = this.activeBounty; return !!(B && e.kind === 'npc' && e.bountyId === B.id); },

  pickUp(e) {
    const P = this.player;
    if (P.carry || P.riding || !e) return;
    if (P.rope === e) P.rope = null;
    const i = this.ents.indexOf(e);
    if (i >= 0) this.ents.splice(i, 1);
    P.carry = e; P.crouch = false; e.die = null; e.pose = null;
    if (e.dead && e.bl && e.kind !== 'pelt' && this.rotStage(e) < 3 && (e.deadT || 0) > 4) this.remMarkAt('stain', e.x, e.y, e.kind === 'npc' ? 7 : clamp(e.def.len * 0.5, 3, 11));   // kaldırılan ölünün altındaki kan
    if (e.dead && this.rotStage(e) === 2) { P.clean = Math.max(0, P.clean - 25); UI.feed(Tr('Koku üstüne sindi.'), 'warn'); }
    Juice.lift(P, e);   // eğilip kaldırır, omzuna alır (js/juice.js)
    Audio_.play(e.kind === 'crate' ? 'crate' : 'cloth', { vol: 0.7, rate: 1.1 }) || Audio_.thud(0.25);
    this.hintOnce('carry', Tr`${Input.glyph('interact')} ile yere bırak. Atının yanındayken eyere yükle.`, 10);
  },
  /* Yükü dünyaya geri koy (x, y verilmezse oyuncunun önüne) */
  placeDown(e, x, y) {
    const W = this.world;
    if (x === undefined) { const P = this.player; x = P.x + Math.cos(P.ang) * 8; y = P.y + Math.sin(P.ang) * 8; if (W.blocked(x, y, 2)) { x = P.x; y = P.y; } }
    e.x = x; e.y = y; e.remove = false; e.ang = rnd(-Math.PI, Math.PI);
    if (e.kind === 'npc' || e.kind === 'animal') e.deadT = 0;
    if (!this.ents.includes(e)) this.ents.push(e);
  },
  dropCarry(silent) {
    const P = this.player, e = P.carry;
    if (!e) return;
    const h0 = P.lift ? Juice.liftH(P) : 1;   // kaldırırken bırakılırsa o yükseklikten iner
    P.carry = null; P.lift = null;
    this.placeDown(e);
    if (!silent && !P.riding) Juice.lower(P, e, h0);   // omuzdan indirip önüne koyar (yere değince tok ses)
    else if (!silent) Audio_.thud(0.2);
  },
  stowOnHorse(h) {
    const P = this.player, e = P.carry;
    if (!e) return true;
    if (!h || h.dead || h !== this.horse) { UI.feed(Tr('Yükü yalnızca kendi atına yükleyebilirsin.'), 'warn'); return false; }
    if (this.loadWeight(h.load) + this.carryWeight(e) > this.horseCap()) { UI.feed(Tr`${h.name} daha fazla taşıyamaz. Önce bir yükü indir.`, 'warn'); return false; }
    P.carry = null; P.lift = null;
    h.load.push(e);
    Audio_.thud(0.2);
    UI.feed(Tr`${this.carryName(e)} eyere yüklendi.`);
    return true;
  },
  unloadHorse(h, e) {
    const P = this.player;
    if (P.carry) { UI.feed(Tr('Elin dolu. Önce taşıdığını bırak.'), 'warn'); return; }
    const k = h.load.indexOf(e);
    if (k < 0) return;
    h.load.splice(k, 1);
    P.carry = e;
    Audio_.thud(0.2);
  },
  dropHorseLoad(h) {
    for (const e of h.load) this.placeDown(e, h.x + rnd(-10, 10), h.y + rnd(-10, 10));
    h.load = [];
  },
  /* Oyuncunun yakınındaki kendi atı (dükkân ve şerif ofisi önüne bağlanmış olabilir) */
  nearHorse(r = 300) { const h = this.horse, P = this.player; return h && !h.dead && dist(h.x, h.y, P.x, P.y) < r ? h : null; },
  /* Taşınan, yakındaki eyerdeki ve yük arabanın kasasındaki yükler: [{ e, h }] (h: yüklendiği at ya da araba, omuzdaysa null) */
  carriedAll() {
    const out = [], P = this.player;
    if (P.carry) out.push({ e: P.carry, h: null });
    const h = this.nearHorse();
    if (h) for (const e of h.load) out.push({ e, h });
    // yakındaki yüklü arabalardakiler: kendi yük araban ve ele geçirdiğin yük ya da posta arabası (sandıklar ayrı:
    // işletmeye teslim)
    for (const w of this.ents) if (w.kind === 'wagon' && w.load && w.load.length && this.cargoWagon(w) && dist2(w.bx, w.by, P.x, P.y) < 300 * 300) for (const e of w.load) out.push({ e, h: w });
    return out;
  },
  /* Dünyada yatmayan, bir yere yüklenmiş her şey: omuz, eyer, arabalar */
  stowedAll() {
    const P = this.player, h = this.horse, out = P && P.carry ? [P.carry] : [];
    if (h && h.load) out.push(...h.load);
    for (const w of this.ents) if (w.kind === 'wagon' && !w.remove && w.load && w.load.length) out.push(...w.load);
    return out;
  },
  takeCarried(it) {
    if (it.h) { const k = it.h.load.indexOf(it.e); if (k >= 0) it.h.load.splice(k, 1); }
    else if (this.player.carry === it.e) this.player.carry = null;
    it.e.remove = true;
  },
  /* Suya at: ceset ve leş batar, kanıt ortadan kalkar */
  sinkCarry() {
    const P = this.player, e = P.carry;
    if (!e) return;
    if (this.isBountyTarget(e)) { UI.feed(Tr('Ödül için onu şerife teslim etmelisin.'), 'warn'); return; }
    P.carry = null;
    e.remove = true;
    this.parts.burst('splash', P.x + Math.cos(P.ang) * 10, P.y + Math.sin(P.ang) * 10, 8, 25, 0.7, 3);
    Phys.splash(P.x + Math.cos(P.ang) * 12, P.y + Math.sin(P.ang) * 12, null, 0.85);
    Audio_.play('splash', { x: P.x, y: P.y });
    UI.feed(e.kind === 'npc' ? Tr('Ceset suyun dibini boyladı.') : Tr('Leşi suya attın.'));
  },

  /* ---------------- kement ---------------- */
  /* Bağlı ya da baygın birinin üstünü ara: cesetteki gibi para, kemerdeki yedek mermi, cepteki eşyalar. Haydut ya da
     sana saldıran biriyse suç değildir; masumsa soygundur (görülürse ödül konur). Bir kez aranır; ölse de cesedi
     yeniden aranmaz */
  searchNpc(e) {
    if (!e || e.looted || e.dead) return;
    e.looted = true; e.robbed = true;
    const P = this.player, innocent = !(e.role === 'bandit' || e.role === 'target' || e.hostile || this.outlawed(e));
    if (e.money > 0.05) { this.earn(e.money * (this.hasPerk('devil') ? 1.5 : 1), Tr('Üstünü aradın')); e.money = 0; }
    if (e.weapon) { const W = WEAPONS[e.weapon]; if (W && W.ammo) { const n = rndi(2, 6); P.ammo[W.ammo] = Math.min(AMMO[W.ammo].max, (P.ammo[W.ammo] || 0) + n); UI.gainAmmo(W.ammo, n); } }
    for (const id of this.pockets(e, { live: true })) P.addItem(id);   // js/loot.js
    if (e.state === 'tied' && chance(0.6)) e.say(sayPick(LINES.robbed));
    if (innocent) this.crime('robbery', e.x, e.y, e);
    Audio_.ui('pick');
  },
  /* ıskalanan ya da bırakılan ilmek: ip ele geri sarılır (js/rope.js, game.js 'lassoback') */
  ropeBack(p) { if (p && p.rope) this.projs.push({ type: 'lassoback', rope: p.rope, x: p.x, y: p.y, t: 0, owner: p.owner }); },
  lassoHit(e) {
    const P = this.player;
    if (e.mounted) {
      // at binicisiz kalır ve olduğu yerde durur (ürküp şahlanır): çalınabilir
      const ha = e.hAng === undefined ? e.ang : e.hAng, hp = this.horseFree(e.x, e.y, ha) ? [e.x, e.y] : this.horseDrop(e.x, e.y, ha);
      const h = this.mountDrop(e, hp);
      h.ang = ha; h.spd = 30;
      this.addEnt(h); Juice.rear(h);
      e.mounted = null;
      // ip binicisini eyerden çeker: oyuncuya doğru savrulup düşer, sonra yerde kementli kalır
      const a = Math.atan2(P.y - hp[1], P.x - hp[0]), land = this.fallSpot(hp[0], hp[1], a, 14, P);
      Juice.fall(e, { x0: hp[0], y0: hp[1], x1: land[0], y1: land[1], dur: 0.42, peak: 6 });
    }
    const outlaw = e.role === 'bandit' || e.role === 'target' || this.outlawed(e);
    // hikâyenin hedef kişisine (ör. atından düşürülen Kızıl Jack) inip bağlamak için biraz daha zaman
    e.state = 'lassoed'; e.lasT = (outlaw ? rnd(4, 6) : rnd(6, 9)) + (e.quest === 'rival' ? 5 : 0); e.wrig = 0; e.aggro = false; e.path = null;
    P.rope = e;
    Audio_.thud(0.3);
    e.say(sayPick([Tr('Hey! Bırak beni!'), Tr('Ne yapıyorsun?!'), Tr('Lanet olsun!')]), 2);
    if (e.isLaw) e.hostile = true;
    if (!e.hostile && !outlaw && !e.assaulted) { e.assaulted = true; this.crime(e.isLaw ? 'assaultLaw' : 'assault', e.x, e.y, e); }
    this.hintOnce('lasso', Tr`Yaklaş, ${Input.glyph('work')} basılı tutup bağla. Uzaklaşırsan peşinden sürüklersin.`, 9);
    this.skillXp('riding', 2);
  },
  /* Hayvanı kementle yakala: küçük ve orta boy hayvanlar bağlanabilir, yabani at evcilleştirilebilir */
  lassoAnimal(a) {
    const P = this.player, d = a.def;
    a.state = 'lassoed'; a.wrig = 0; a.spd = 0;
    a.lasT = a.legend ? rnd(0.6, 1) : a.type === 'whorse' ? rnd(7, 10) : a.type === 'bear' ? rnd(1, 1.6) : d.beh === 'hostile' ? rnd(2.2, 3.2) : clamp(11 - d.len * 0.45, 2, 9);   // efsane kemente dayanmaz
    a.lasT *= 1 + this.skill('riding') * 0.04;
    a.leadLength = dist(P.x,P.y,a.x,a.y); a.leadStep = 0;
    P._ropeX = P.x; P._ropeY = P.y;
    P.rope = a;
    Audio_.thud(0.3);
    if (a.type === 'whorse') Audio_.neigh();
    a.strain = a.strainMax = 0;
    if (this.ropeBreaks(a)) {
      // iri hayvan ipe gelmez: asılır, tutanı peşinden sürükler ve bir süre sonra ipi koparır (strainStep)
      a.strainMax = (a.legend ? rnd(1, 1.6) : a.def.beh === 'hostile' ? rnd(2.4, 3.4) : rnd(3.8, 5.4)) * (1 + this.skill('riding') * 0.04);
      a.leadLength = Math.max(ROPE.HOLD, a.leadLength);
      a.ang = Math.atan2(a.y - P.y, a.x - P.x) + rnd(-0.5, 0.5);
      if (a.def.beh === 'hostile') Audio_.growl(a.type, a.x, a.y);
      return;
    }
    this.hintOnce('lassoAnimal', Tr`İp kısalınca yaklaşır. Atından inip ${Input.glyph('work')} basılı tutarak bağla.`, 9);
    this.skillXp('riding', 1);
  },
  /* Kementin tutamayacağı kadar güçlü hayvan: bizon, ayı ve efsaneler */
  ropeBreaks(a) { return a.kind === 'animal' && !a.def.tame && a.def.shape !== 'snake' && (!!a.legend || a.def.len >= 17); },
  /* İpteki iri hayvan her karede: kaçış yönüne hamle hamle asılır; ip gerilince oyuncuyu (ya da atını) sürükler. Oyuncu ne
     kadar asılırsa ip o kadar çabuk kopar. */
  strainStep(a, dt) {
    const P = this.player, R = P.riding, d = Math.max(0.01, dist(P.x, P.y, a.x, a.y)), L = a.leadLength;
    a.strain += dt;
    const sg = Math.pow(0.5 + 0.5 * Math.sin(a.strain * 6.2), 2), taut = d > L - 1.5;
    const away = Math.atan2(a.y - P.y, a.x - P.x) + Math.sin(a.strain * 1.9 + a.id) * 0.55;
    a.ang = turnTo(a.ang, away, dt * 5);
    // ip boştayken koşar; gerilince ancak hamlesinin gücü kadar ilerler
    const x0 = a.x, y0 = a.y, sp = taut ? (14 + 62 * sg) * (R ? 0.7 : 1) : a.def.spd * 0.9;
    a.move(Math.cos(a.ang) * sp * dt, Math.sin(a.ang) * sp * dt);
    const d1 = Math.max(0.01, dist(P.x, P.y, a.x, a.y)), over = d1 - L;
    if (over > 0) {
      const o = R && R.kind === 'horse' ? R : P, k = Math.min(over, 90 * dt) / d1, px = o.x, py = o.y;
      if (!R || R.kind === 'horse') { o.move((a.x - o.x) * k, (a.y - o.y) * k); if (R) { P.x = R.x; P.y = R.y; R.spd *= Math.max(0, 1 - dt * 2.5); } }
      const left = dist(P.x, P.y, a.x, a.y) - L;
      a.strain += dt * clamp(left / 6, 0, 1.6);   // karşı koyan ipi daha çok gerer
      if (left > 14) { const q = (left - 14) / Math.max(0.01, dist(P.x, P.y, a.x, a.y)); a.move((P.x - a.x) * q, (P.y - a.y) * q); }
      if (!R && dist(px, py, P.x, P.y) > 0.2 && chance(dt * 9)) this.parts.add('dust', P.x + rnd(-2, 2), P.y + rnd(-2, 2), rnd(-6, 6), rnd(-6, 6), 0.7, 2);
      this.fx.shake = Math.max(this.fx.shake, 0.9 * sg);
    }
    // toynakları toprağı kazar; her hamlede ip gıcırdar
    a.leadStep = dist(x0, y0, a.x, a.y); a.dig = taut ? sg : 0;
    if (taut && chance(dt * (4 + 14 * sg))) this.parts.add('dust', a.x - Math.cos(a.ang) * a.def.len * 0.4 + rnd(-3, 3), a.y - Math.sin(a.ang) * a.def.len * 0.4 + rnd(-3, 3), -Math.cos(a.ang) * 14 + rnd(-8, 8), -Math.sin(a.ang) * 14 + rnd(-8, 8), 0.8, 2.4);
    const beat = Math.floor((a.strain * 6.2 - Math.PI / 2) / TAU);
    if (beat !== a.strainBeat) { a.strainBeat = beat; if (taut) { Audio_.play('rope', { x: a.x, y: a.y, vol: 0.5, rate: 0.8 + 0.25 * a.strain / a.strainMax }); Input.rumble(0.35, 0.2, 120); } }
    if (a.strain >= a.strainMax) this.ropeSnap(a);
  },
  /* İp ortasından kopar: bir ucu oyuncunun eline geri savrulur, öbür ucu hayvanın boynunda sürüklenir */
  ropeSnap(a) {
    const P = this.player, r = P.ropeSim, back = Math.atan2(P.y - a.y, P.x - a.x);
    P.rope = P.ropeSim = null;
    if (r) {
      const n = r.P.length, m = r.P[n >> 1], tail = Rope.make(m);
      for (let i = 0; i < n; i++) { const q = r.P[n - 1 - (i >> 1)], t = tail.P[i]; t.x = t.px = q.x; t.y = t.py = q.y; t.z = t.pz = q.z; }
      this.ropeBack({ rope: r, x: m.x + Math.cos(back) * 6, y: m.y + Math.sin(back) * 6, owner: P });
      this.projs.push({ type: 'ropeend', rope: tail, e: a, x: a.x, y: a.y, t: 0, life: 9, len: dist(m.x, m.y, a.x, a.y) * 0.9 });
      a.ropeCut = this.t + 9;
    }
    a.strain = a.strainMax = 0; a.dig = 0;
    Audio_.play('rope', { x: a.x, y: a.y, rate: 1.7 }); Audio_.play('swing', { x: P.x, y: P.y, rate: 1.5 });
    this.fx.shake = Math.max(this.fx.shake, 3); Input.rumble(0.8, 0.5, 200);
    if (!P.riding) Juice.flinch(P, back, 0.9);
    UI.feed(Tr`${a.def.n} kementi kopardı!`, 'warn');
    a.freeUp(); a.t = Math.max(a.t, 9);
  },
  canTieAnimal(a) { return !a.legend && !a.def.tame && a.def.shape !== 'snake' && a.def.len <= (a.def.beh === 'hostile' ? 13 : 16); },
  hogtieAnimal(a) {
    const P = this.player;
    if (P.rope !== a || a.state !== 'lassoed' || a.dead || a.remove || !this.canTieAnimal(a) || dist2(P.x,P.y,a.x,a.y) > 30*30) return;
    P.rope = P.ropeSim = null;
    a.mv = a.spd = 0;
    a.state = 'tied'; a.tieT = rnd(150, 220) + this.skill('hunting') * 10;
    Audio_.play('rope', { x: a.x, y: a.y });
    this.skillXp('hunting', 2);
  },
  /* Atlı birini eyerden çek: yere düşer, atı olduğu yerde kalır */
  /* Oyuncu uzanıp yakalar, eyerden çeker: binici kalkıp havada yay çizerek oyuncunun yanına düşer, toz kalkar, yere
     inince sersemler (bağlanabilir). At ürküp şahlanır ve olduğu yerde kalır (çalınabilir). */
  pullOffHorse(e) {
    if (!e.mounted) return;
    const P = this.player, ha = e.hAng === undefined ? e.ang : e.hAng, hp = this.horseFree(e.x, e.y, ha) ? [e.x, e.y] : this.horseDrop(e.x, e.y, ha);
    const h = this.mountDrop(e, hp);
    h.ang = ha;
    this.addEnt(h); Juice.rear(h);
    e.mounted = null; e.path = null;
    Audio_.thud(0.22);
    const outlaw = e.role === 'bandit' || e.role === 'target' || this.outlawed(e);
    if (e.isLaw) e.hostile = true;
    if (!e.hostile && !outlaw && !e.assaulted) { e.assaulted = true; this.crime(e.isLaw ? 'assaultLaw' : 'assault', e.x, e.y, e); }
    // oyuncunun yan çaprazına düşer (üstüne değil): çekiş yönünden bir yana sapar
    const a = Math.atan2(hp[1] - P.y, hp[0] - P.x), sd = chance(0.5) ? 1 : -1;
    const land = this.fallSpot(hp[0], hp[1], a + Math.PI + sd * 0.95, 17, P);
    P.startYank(a);
    Juice.fall(e, { x0: hp[0], y0: hp[1], x1: land[0], y1: land[1], delay: 0.1, dur: 0.48, peak: 7, avoid: P, then: (n) => { if (!n.dead && !n.bound) n.down(rnd(3, 5), true); } });   // havadayken ölmüş ya da bağlanmışsa olduğu gibi kalır
    if (chance(0.5)) Juice.hatOff(e, a + Math.PI, 45);
    this.skillXp('strength', 2);
  },
  hogtie(e) {
    const P = this.player;
    if (P.rope === e) P.rope = null;
    const outlaw = e.role === 'bandit' || e.role === 'target' || this.outlawed(e);
    e.state = 'tied'; e.tieT = rnd(110, 170) + this.skill('survival') * 8; e.wrig = 0; e.aggro = false; e.anim = null;
    Audio_.play('rope', { x: e.x, y: e.y });
    e.say(sayPick([Tr('Bunu ödeyeceksin!'), Tr('Çöz beni!'), Tr('Hmmf!')]), 2);
    if (!e.hostile && !outlaw && !e.assaulted) { e.assaulted = true; this.crime(e.isLaw ? 'assaultLaw' : 'assault', e.x, e.y, e); }
    if (e.bountyId) this.bountyTargetDown(e);
    this.skillXp('strength', 2);
  },
  untie(e) {
    const innocent = !(e.role === 'bandit' || e.role === 'target' || this.outlawed(e));
    e.recover();
    if (innocent) { this.addHonor(1); e.say(sayPick([Tr('Bir daha yaklaşma bana!'), Tr('Deli misin sen?!')]), 2); }
  },

  /* ---------------- ödül avı ---------------- */
  bountyTargetDown(e) {
    const B = this.activeBounty;
    if (!B || e.bountyId !== B.id || B.noted) return;
    B.noted = 1;
    UI.toast(Tr('Hedef Etkisiz'), Tr`${e.name} — bağla ve şerif ofisine canlı teslim et: ${fmtMoney(B.reward)}`, 'bounty');
  },
  /* Süren ödül avını bırak (günlükten ya da ilan panosundan): ilan panoya döner, istersen yeniden alınır. Aranan ve adamları sıradan
     haydut olur, uzaklaşınca kaybolur; haritadaki işareti ve hedefi silinir. Etkisiz hâle getirilenin ödülü beklerken bırakılmaz */
  bountyDrop() {
    const B = this.activeBounty; if (!B || B.done) return false;
    for (const e of [...this.ents, ...this.stowedAll()]) if (e.camp === 'b' + B.id || e.bountyId === B.id) { e.keep = false; if (e.bountyId) { e.bountyId = undefined; e.role = 'bandit'; } }
    const w = this.waypoint; if (w && [[B.x, B.y], [B.bx, B.by]].some(q => q[0] === w.x && q[1] === w.y)) this.setWaypoint(null);
    const { done, spawned, status, bx, by, noted, ...I } = B, back = this.bounties && String(B.id)[0] === 'b'; void [done, spawned, status, bx, by, noted];
    if (back) this.bounties.unshift(I); else if (B.nc) { const q = this.ncr.w.find(q => q.id === B.nc); if (q) q.on = 0; }
    this.activeBounty = null; UI.feed(Tr`${B.name} peşini bıraktın.`); return true;
  },
  /* Şerifin bu kişi için ödeyeceği para (0: aranmıyor) */
  wantedValue(e) {
    if (e.kind !== 'npc') return 0;
    const B = this.activeBounty;
    if (B && e.bountyId === B.id) return e.dead ? Math.round(B.reward * 0.5) : B.reward;
    if (this.outlawed(e)) return e.dead ? 1.5 : NC.PAY[e.ncw.k] + 1;   // suçüstü yakalanan (js/npccrime.js)
    if (e.role === 'bandit' || e.role === 'target') return e.dead ? 2 : 5;
    return 0;
  },
  deliverToSheriff(it) {
    this.townNote(this.player.x, this.player.y, 'bounty');
    const e = it.e, v = this.wantedValue(e);
    if (!v) { UI.subtitle(Tr('Şerif'), Tr`${e.name} aranan biri değil. Onu buraya neden getirdin?`, 3); return; }
    this.devNote(this.player.x, this.player.y, 'bounty');   // teslim edilen kaçak kasabayı güvenli kılar
    const alive = !e.dead, target = this.isBountyTarget(e);
    this.takeCarried(it);
    this.taleBounty(this.shopHere('sheriff'));   // ödülü Reddick öderse (js/tale.js)
    this.earn(v, alive ? Tr('Canlı teslim') : Tr('Ceset teslimi'));
    if (alive) { const sb = this.shopHere('sheriff'), st = this.world.towns.find(t => sb && t.id === sb.town); if (st) { const w = e.ncw, wr = w && w.r ? this.jailFind(w.r) : null; this.jailPut(st, w ? w.k : (target && this._bountyK) || 'bandit', wr && !wr.dead ? { res: wr, ent: e, by: 1, v } : { lk: w ? w.lk : e.look, nm: w ? w.nm : e.name, by: 1, v }); if (w && this.ncr.s && this.ncr.s.by.nm === w.nm) this.ncr.s = null; this.jailTick(); if (sb._jd) this.jailDoorOpen(sb, 1.2); } }   // hücreye konur (js/jail.js)
    this.addHonor(alive ? 3 : 1);
    this.stat('captures', 1);
    Audio_.ui('cash');
    if (target) {
      this.activeBounty = null;
      UI.toast(Tr('Ödül Alındı'), alive ? Tr`${e.name} canlı teslim edildi. Adalet yerini bulacak.` : Tr`${e.name} ölü teslim edildi. Yarı ödül ödendi.`, 'bounty');
      UI.subtitle(Tr('Şerif'), alive ? Tr('İyi iş. Mahkeme onu bekliyor.') : Tr('Canlı getirseydin tamamını alırdın.'), 3);
    } else UI.subtitle(Tr('Şerif'), alive ? Tr('Bir haydut daha parmaklıklar ardında. Al, hak ettin.') : Tr('Bir haydut eksik. Al şu parayı.'), 3);
  },

  /* ---------------- av satışı ---------------- */
  loadValue(e, shop) {
    if (e.kind === 'pelt') return this.sellPrice(e.id, shop) * e.q * [1, 0.5, 0][this.remWorn(e)];   // yerde kalıp bozulan post (js/remains.js)
    if (e.kind === 'animal') {
      const d = e.def, s = e.dead ? this.rotStage(e) : 0; let v = 0;   // beklemiş leşin eti, çürüyenin postu para etmez
      if (d.pelt && s < 2) v += this.sellPrice(d.pelt[0], shop) * d.pelt[1];
      if (d.meat && s < 1) v += this.sellPrice(d.meat[0], shop) * d.meat[1];
      return v * (s ? 0.7 : 1.1);   // bütün leş, parça parça satmaktan biraz iyi
    }
    return 0;
  },
  sellables(shop) { return this.carriedAll().filter(it => (it.e.kind === 'pelt' || it.e.kind === 'animal') && this.loadValue(it.e, shop) > 0); },
  sellCarried(shop, only) {
    const list = only ? [only] : this.sellables(shop);
    let sum = 0;
    for (const it of list) { sum += this.loadValue(it.e, shop); this.takeCarried(it); }
    if (sum <= 0) return;
    this.earn(sum, Tr('Av satışı'));
    this.skillXp('trade', 1 + list.length);
    this.qEvent('sell', { carried: list.length });
    Audio_.ui('cash');
  },
  /* Bulunduğun binanın dükkânı (hayvan ürünü alıyorsa) */
  shopHere(kind) {
    const P = this.player, b = this.world.buildingAtPx(P.x, P.y);
    if (!b) return null;
    if (kind === 'sheriff') return b.type === 'sheriff' ? b : null;
    const S = b.def.shop && SHOPS[b.def.shop];
    return S && S.buy && S.buy.animal ? b : null;
  },

  /* ---------------- etkileşim ---------------- */
  /* Oyuncu bir şey taşırken etkileşim tuşu yalnızca yükle ilgilidir */
  carryInteraction() {
    const P = this.player, e = P.carry, W = this.world;
    const acts = [];
    const sh = this.shopHere('sheriff');
    if (sh && e.kind === 'npc') {
      const v = this.wantedValue(e);
      acts.push({ n: v ? Tr`Şerife Teslim Et (${fmtMoney(v)})` : Tr('Şerife Göster'), fn: () => this.deliverToSheriff({ e, h: null }) });
    }
    const shop = this.shopHere('shop');
    if (shop && e.kind !== 'npc') { const v = this.loadValue(e, shop.def.shop); if (v > 0) acts.push({ n: Tr`Sat (${fmtMoney(v)})`, fn: () => this.sellCarried(shop.def.shop, { e, h: null }) }); }
    if (e.kind === 'crate') this.bizCarryActions(e, acts);
    if (e.kind === 'crate' && e.wreck) this.wrCarryActs(e, acts);   // devrilmiş arabanın sandığı (js/roadevents.js)
    // sürücüsüz bir yük ya da posta arabasının herhangi bir yanında (arkası, yanları, atlar): her yük kasaya (posta
    // arabasında arka bagaja) konur
    const w = this.wagonReach(P.x, P.y);
    if (w) acts.push({ hintId: 'stow.wagon', n: Tr`Arabaya Yükle (${this.wagonUsed(w)}/${this.wagonCap(w)})`, fn: () => this.stowOnWagon(w) });
    const h = this.horse;
    if (h && !h.dead && dist(h.x, h.y, P.x, P.y) < 34) acts.push({ hintId: 'stow.horse', n: Tr`${h.name} Atına Yükle`, fn: () => this.stowOnHorse(h) });
    if (e.dead || e.kind === 'animal') {
      for (const [dx, dy] of [[0, 0], [12, 0], [-12, 0], [0, 12], [0, -12]]) {
        const t = W.tileAtPx(P.x + dx, P.y + dy);
        if (t === T.WATER || t === T.DEEP) { acts.push({ n: Tr('Suya At'), fn: () => this.sinkCarry() }); break; }
      }
    }
    acts.push({ n: Tr('Yere Bırak'), fn: () => this.dropCarry() });
    return { x: P.x, y: P.y, label: this.carryName(e) + ' · ' + this.loadKg(e) + ' kg', actions: acts, riding: true };
  },
  /* Yerdeki bir ceset, bağlı/baygın kişi, leş ya da post için eylemler; null: bu varlık bizim değil */
  carryableActions(e, add, d) {
    if (e.fire && e.dead) return true;   // yanan bedene el sürülmez (js/blaze.js)
    const P = this.player;
    const take = { n: Tr('Omzuna Al'), fn: () => this.pickUp(e) };
    // iri hayvan omza sığmaz; yanında yük konabilen bir araba varsa doğrudan ona çekilir
    const lift = () => {
      if (!this.heavyCarcass(e)) return take;
      const w = this.wagonReach(e.x, e.y, 34 + e.def.len * 0.5);
      return w ? { n: Tr`Arabaya Yükle (${this.wagonUsed(w)}/${this.wagonCap(w)})`, fn: () => this.hoistOnWagon(w, e) } : null;
    };
    if (e.kind === 'pelt' || e.kind === 'crate') {
      const acts = [take];
      // devrilmiş arabadan saçılan sandık: açılıp yağmalanabilir (js/roadevents.js)
      if (e.wreck && !e.wreck.gone) acts.push({ n: Tr('Sandığı Aç'), hold: 1.2, kneel: 'work', fn: () => this.wrLoot(e) });
      add(e.x, e.y, e.kind === 'crate' ? GOODS[e.g].n : e.name, acts);
      return true;
    }
    if (e.kind === 'animal' && !e.dead && e.state === 'lassoed') {
      const acts = [];
      const check = () => this.player.rope === e && e.state === 'lassoed' && !e.remove && !e.dead &&
        dist2(this.player.x,this.player.y,e.x,e.y) <= 30*30;
      if (this.canTieAnimal(e)) acts.push({ n: Tr('Bağla'), hold: 1, kneel: 'work', check, fn: () => this.hogtieAnimal(e) });
      if (e.def.tame) acts.push({ n: Tr('Sakinleştir ve Evcilleştir'), hold: 2, check, fn: () => this.tameHorse(e, true) });
      if (!acts.length) return false;
      add(e.x, e.y, e.def.n, acts, this.player.rope === e ? 50 : 2);
      return true;
    }
    if (e.kind === 'animal' && !e.dead && e.state === 'tied') {
      add(e.x, e.y, Tr`${e.def.n} (bağlı)`, [{ n: Tr('Kes'), hold: 0.8, kneel: 'work', fn: () => e.hurt(9999, 'player', 'knife') }, { n: Tr('Serbest Bırak'), hold: 0.6, kneel: 'work', fn: () => e.freeUp() }], 2, lift());
      return true;
    }
    if ((e.kind === 'animal' || e.kind === 'horse' && e !== this.horse) && e.dead && (this.rotStage(e) > (e.skinned || e.kind === 'horse' ? 0 : 1) || e.char > 0.5)) {   // çürümüş leş, kemik (js/remains.js)
      const L = this.remActs(e); add(e.x, e.y, this.remName(e), L); return true;
    }
    if (e.kind === 'animal' && e.dead && !e.skinned) {
      const acts = [{ n: Tr('Derisini Yüz'), hold: 1.3, kneel: 'work', fn: () => this.skin(e) }];
      add(e.x, e.y, this.remName(e), acts, 0, lift());
      return true;
    }
    if (e.kind !== 'npc') return false;
    if (e.tale === 'silas' && !e.dead) return false;   // hikâyenin yaşlı adamı (js/tale.js)
    // hikâyenin yaralısı (ör. Tuzakçı'nın babası): bağlanmaz, soyulmaz; omuza alınır, eyere yüklenir
    // Kızıl Jack: tapuyu üstünden alma eylemi öbür seçeneklerin başına eklenir
    if (e.dead) {
      const bone = this.rotStage(e) > 2, nm = this.remName(e);
      if (!e.looted) add(e.x, e.y, nm, [{ n: Tr('Cesedi Ara'), hold: ActorMotion.lootDuration, kneel: 'loot', check: () => e.dead && !e.looted && !e.remove, fn: () => this.lootBody(e) }], 0, bone ? null : take);
      else {
        const acts = bone ? [] : [take];
        if (P.has('shovel')) acts.push({ n: Tr('Göm'), hold: 0.6, nofade: true, fn: () => this.buryBody(e) });   // çukuru kazar, indirir, kapatır (js/groundwork.js)
        if (this.rotStage(e)) acts.push(...this.remActs(e));
        if (acts.length) add(e.x, e.y, nm, acts);
      }
      return true;
    }
    if (e.state === 'lassoed') { add(e.x, e.y, e.name, [{ n: Tr('Bağla'), hold: 1, kneel: 'work', fn: () => this.hogtie(e) }], 2); return true; }
    if (e.state === 'surrender') { add(e.x, e.y, Tr`${e.name} (teslim oldu)`, [{ n: Tr('Bağla'), hold: 1, kneel: 'work', fn: () => this.hogtie(e) }, ...this.gangBoundActs(e)], 2); return true; }
    // bağlı ya da baygın birinin üstü öldürmeden aranır (masumsa soygun sayılır)
    const search = { n: Tr('Üstünü Ara'), hold: ActorMotion.lootDuration, kneel: 'loot', check: () => (e.state === 'downed' || e.state === 'tied') && !e.looted && !e.dead && !e.remove, fn: () => this.searchNpc(e) };
    if (e.state === 'downed') { add(e.x, e.y, Tr`${e.name} (yaralı)`, [{ n: Tr('Bağla'), hold: 1, kneel: 'work', fn: () => this.hogtie(e) }].concat(e.looted ? [] : [search]), 2, take); return true; }
    if (e.state === 'tied') {
      const acts = [take, { n: Tr('Serbest Bırak'), hold: 0.8, kneel: 'work', fn: () => this.untie(e) }];
      if (!e.looted) acts.push(search);
      acts.push(...this.gangBoundActs(e));   // çetene katılmasını iste (js/gang.js)
      add(e.x, e.y, Tr`${e.name} (bağlı)`, acts, 2);
      return true;
    }
    return false;
  },
  /* Kendi atının eyerindeki yükler için eylemler */
  horseLoadActions(h) {
    return h.load.map(e => ({ n: Tr`İndir: ${this.carryName(e)}`, fn: () => this.unloadHorse(h, e) }));
  },

  /* ---------------- kanıt ---------------- */
  /* Saniyede bir: masum cesedi bulan ya da ceset taşıdığını gören biri var mı? */
  evidenceTick() {
    const P = this.player;
    const seer = (x, y, r) => {
      for (const n of this.ents) {
        if (n.kind !== 'npc' || n.dead || n.remove || n.hostile || n.bound || n.role === 'bandit' || n.role === 'hunter' || n.role === 'spouse' || n.role === 'child' || n.state === 'report' || this.floorHid(n)) continue;
        if (Math.abs(n.x - x) > r || Math.abs(n.y - y) > r) continue;
        if (dist2(n.x, n.y, x, y) < r * r && this.los(n.x, n.y, x, y)) return n;
      }
      return null;
    };
    const night = this.hour >= 21 || this.hour < 5;
    // yerdeki cesetler (haberi henüz yayılmamış çatışmada görenler zaten bilir: js/lawword.js)
    if (!this.lawLoc) for (const b of this.ents) {
      if (b.kind !== 'npc' || !b.dead || !b.evidence || b.remove || this.floorHid(b)) continue;   // oyuncu otelin üst katındayken alt kat beklemede: ceset bulunmaz
      if (dist2(b.x, b.y, P.x, P.y) > 900 * 900) continue;
      const n = seer(b.x, b.y, night ? 60 : 110);
      if (!n) continue;
      b.evidence = false;
      n.say(sayPick([Tr('Aman Tanrım! Burada bir ceset var!'), Tr('Yardım edin! Biri öldürülmüş!'), Tr('Şerifi çağırın! Ölü biri var!')]), 3);
      if (dist(P.x, P.y, b.x, b.y) < 320) this.crime(b.isLaw ? 'murderLaw' : 'murder', b.x, b.y, null, { noHonor: true });
      else { n.state = 'flee'; n.t = 8; if (dist(P.x, P.y, b.x, b.y) < 700) UI.feed(Tr('Biri bir ceset buldu. Neyse ki sen uzaktaydın.'), 'law'); }
    }
    // omuzda taşınan ceset ya da bağlı biri görülürse
    const c = P.carry;
    if (c && c.kind === 'npc' && c.quest !== 'ward' && !c.seenCarry && (c.evidence || (!c.dead && !c.hostile && c.role !== 'bandit' && c.role !== 'target'))) {
      const n = seer(P.x, P.y, night ? 50 : 100);
      if (n) {
        c.seenCarry = true;
        n.say(c.dead ? pick([Tr('Omzundaki... bir ceset mi o?!'), Tr('Katil! Birini öldürmüş!')]) : pick([Tr('O adamı nereye götürüyorsun?!'), Tr('İmdat! Adam kaçırıyor!')]), 3);
        if (c.dead) c.evidence = false;
        this.crime(c.dead ? 'murder' : 'assault', P.x, P.y, null, { noHonor: true });
      }
    }
  },

  /* ---------------- kayıt ---------------- */
  serCarry(e) {
    if (e.kind === 'crate') return { k: 'crate', g: e.g };
    if (e.kind === 'pelt') return { k: 'pelt', id: e.id, q: e.q, rd: this.remWorn(e) ? e.rd : undefined };
    if (e.kind === 'animal') return { k: 'animal', type: e.type, male: e.male, look: e.look, legend: e.legend || undefined, live: e.dead ? undefined : 1, tieT: e.dead ? undefined : e.tieT, ...(e.dead ? this.remMark(e) : {}) };
    return { k: 'npc', role: e.role, name: e.name, look: e.look, dead: e.dead, state: e.state, tieT: e.tieT, money: e.money, weapon: e.weapon, looted: e.looted, bountyId: e.bountyId || null, quest: e.quest || null, evidence: !!e.evidence, hostile: e.hostile, assaulted: !!e.assaulted, ...(e.dead ? this.remMark(e) : {}) };
  },
  deserCarry(d) {
    if (d.k === 'crate') return new Crate(0, 0, d.g);
    if (d.k === 'pelt') { const e = new Pelt(0, 0, d.id, d.q || 1); if (d.rd !== undefined) e.rd = d.rd; return e; }
    if (d.k === 'animal') { const a = new Animal(0, 0, d.type); a.dead = true; a.state = 'dead'; a.hp = 0; a.male = d.male; if (d.look) a.look = d.look; if (d.legend && LEGENDS[d.legend]) { this.legendApply(a, d.legend); a.keep = true; } if (d.live) { a.dead = false; a.state = 'tied'; a.hp = a.maxHp; a.tieT = d.tieT || 120; } this.remMark(d, a); return a; }
    const n = new NPC(0, 0, d.role, { name: d.name, look: d.look, hostile: d.hostile, weapon: d.weapon, money: d.money });
    n.looted = d.looted; n.evidence = d.evidence; n.assaulted = d.assaulted;
    if (d.bountyId) { n.bountyId = d.bountyId; n.keep = true; }
    if (d.quest) { n.quest = d.quest; n.keep = true; }
    if (d.dead) { n.dead = true; n.hp = 0; n.state = 'dead'; this.remMark(d, n); } else { n.state = 'tied'; n.tieT = d.tieT || 120; n.hp = Math.max(1, n.maxHp * 0.3); }
    if (d.quest === 'ward' && !d.dead) { n.state = 'downed'; n.downT = 9999; }   // hikâyenin yaralısı bağlı değil, baygın
    return n;
  },
  saveCarry() {
    const h = this.horse;
    return { p: this.player.carry ? this.serCarry(this.player.carry) : null, h: h && h.load ? h.load.map(e => this.serCarry(e)) : [] };
  },
  loadCarry(d) {
    if (!d) return;
    if (d.p) this.player.carry = this.deserCarry(d.p);
    if (this.horse && d.h) this.horse.load = d.h.map(x => this.deserCarry(x));
  },
  /* Kayıt öncesi ödül hedefinin durumu: ceset/bağlı yerde mi, taşınıyor mu */
  noteBountyState() {
    const B = this.activeBounty;
    if (!B || B.done) return;
    if (this.stowedAll().some(e => e.bountyId === B.id)) { B.status = 'carried'; return; }
    const t = this.ents.find(e => e.kind === 'npc' && e.bountyId === B.id && !e.remove);
    if (t) {
      if (t.dead) { B.status = 'dead'; B.bx = t.x; B.by = t.y; }
      else if (t.bound) { B.status = 'tied'; B.bx = t.x; B.by = t.y; }
      else B.status = null;
    } else if (B.status === 'carried') B.status = null;   // taşınan yük kayboldu: hedef yerinde yeniden belirir
  },
};
