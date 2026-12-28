'use strict';
/* ==========================================================
   FRONTIER'S END — çeteler (G nesnesine eklenir)
   Haritadaki dokuz haydut kampının her biri bir çetedir (GANGS, data.js
   CAMPS sırasıyla): reisi, işi ve sana bakışı (gang.rel) vardır.
   Katılma: saloonda haber yollanır, üç gün kampına girilebilir. Reis
   önce bir iş ister; bitirince üyesin. İş yaptıkça sözün geçer
   (GANG_RANK): üye, sağ kol; sonunda reisliği isteyebilirsin: kampın
   önünde yumrukla. Ayrılabilir ya da çeteyi şerife ihbar edebilirsin.
   Kendi çeten: kurulu kampında kurulur. Adam saloonlardan, bağladığın
   haydutlardan, mektupla gelir. Üyeler kampta yaşar, yanına alırsın
   (js/guards.js üstünden: izler, savaşır), işe yollarsın ya da beraber
   gidersiniz. Kasa, yemek, pay, sadakat; adın duyulunca baskın, kötü
   yönetince kaçan ve ihbar eden olur. Öteki çetelerle barış ya da kan
   davası.
   Kayıt: G.gang { rel, dead, inv, mem { g, rep, test, job, of, d },
   own { n, g, hq, crew [], purse, food, heat, pol, up, out [], job } }
   ========================================================== */
const GANGS = [
  { lead: 'Roy Maddox', sex: 'm', seed: 21, fav: 'till', tr: 'loyal' },
  { lead: "Sean O'Malley", sex: 'm', seed: 33, fav: 'cart', tr: 'brute' },
  { lead: 'Inez Calderon', sex: 'f', seed: 45, fav: 'parcel', tr: 'sharp' },
  { lead: 'Clay Barlow', sex: 'm', seed: 57, fav: 'mug', tr: 'brute' },
  { lead: 'Orrin Stagg', sex: 'm', seed: 69, fav: 'horse', tr: 'sharp' },
  { lead: 'Lemuel Lemon', sex: 'm', seed: 81, fav: 'tax', tr: 'cheap' },
  { lead: 'Rosa Quintero', sex: 'f', seed: 93, fav: 'horse', tr: 'loyal' },
  { lead: 'Frank Tillman', sex: 'm', seed: 105, fav: 'cart', tr: 'sharp' },
  { lead: 'Enoch Marsh', sex: 'm', seed: 117, fav: 'parcel', tr: 'loyal' },
];
const GANG = {
  RANK: [0, 1, 55, 100], SHARE: [0, 0.5, 0.65, 0.65], INV: 3, DAYS: 4, FOUND: 25,
  SEE: 720, MAX: 4, TENT: 2, FOOD: 0.3, WITH: 3, CAUGHT: 6, BAIL: 18,
  UP: { cadir: [40, 3], cephane: [60, 1], ocak: [35, 1], gozcu: [50, 1], atlar: [70, 1] },   // bedel, en çok kaç kez
};
/* işler: c suç türleri (G.crime), need kaç kez, pay ödeme, diff adam yollarken zorluğu, heat adının duyulması */
const GANG_JOB = {
  till: { c: ['storerob', 'storeNight', 'bankrob'], need: 1, pay: [18, 38], diff: 0.16, heat: 12, town: 1 },
  mug: { c: ['robbery'], need: 3, pay: [12, 24], diff: 0.05, heat: 8 },
  horse: { c: ['horsetheft'], need: 2, pay: [16, 32], diff: 0.08, heat: 8 },
  cart: { c: ['cartheft'], need: 1, pay: [18, 36], diff: 0.12, heat: 10 },
  free: { c: ['jailbreak'], need: 1, pay: [40, 70], diff: 0.3, heat: 22, solo: 1 },
  camp: { need: 1, pay: [32, 60], diff: 0.26, heat: 2 },
  parcel: { need: 1, pay: [14, 28], diff: 0.02, heat: 3, town: 1 },
  tax: { need: 2, pay: [16, 30], diff: 0.06, heat: 7, town: 1 },
};
const GANG_JOBN = () => ({ till: Tr('Dükkân Soygunu'), mug: Tr('Yol Kesme'), horse: Tr('At Hırsızlığı'), cart: Tr('Araba Kaçırma'), free: Tr('Mahkûm Kaçırma'), camp: Tr('Rakip Kamp'), parcel: Tr('Gizli Paket'), tax: Tr('Haraç') });
const GANG_POL = () => ({ eq: [Tr('Eşit Pay'), Tr('Yarısı kasaya, gerisi herkese eşit.')], me: [Tr('Reisin Payı'), Tr('Çoğu senin. Adamların bunu görür.')], they: [Tr('Adamların Payı'), Tr('Çoğu adamlarına. Sana sadık kalırlar.')] });
const GANG_UPN = () => ({ cadir: [Tr('Yeni Çadır'), Tr('İki kişilik daha yer.')], cephane: [Tr('Cephane Sandığı'), Tr('Adamların daha iyi silahlanır, işler daha kolay yürür.')], ocak: [Tr('Kazan ve Ocak'), Tr('Yemek yarı masrafa çıkar, sadakat artar.')], gozcu: [Tr('Gözcü Yeri'), Tr('Baskın önceden haber alınır.')], atlar: [Tr('At Çiti'), Tr('Yolladığın adamlar daha çabuk döner.')] });
/* kendi çetene ad */
const GANG_NAMES = () => [Tr('Toz Süvarileri'), Tr('Kırık Nal'), Tr('Son Tren'), Tr('Kuzgunlar'), Tr('Sarı Fener'), Tr('Pas Kardeşliği'), Tr('Gece Yarısı Kumpanyası'), Tr('Uzun Yol'), Tr('Kara Çember'), Tr('Boş Mezar'), Tr('Dokuz Parmak'), Tr('Kurt Kapanı')];
/* reislerin sözleri: ilk karşılaşma, iş isterken, iş bitince */
const GANG_SAY = {
  0: () => ({ hi: Tr('Dur orada. Ellerini göreyim. Tamam, gel. Roy Maddox derler bana. Haberin geldi, "biriniz konuşmak istiyor" dediler. Konuş bakalım.'), job: Tr('Bizde lafla girilmez. Bir işimiz var, birlikte değil, tek başına yapacaksın. Dönersen ateşin başında yerin olur.'), ok: Tr('Döndün demek. İddiaya girmiştim, iki dolar kazandım sayende. Otur, ye bir şeyler.') }),
  1: () => ({ hi: Tr('Hoş geldin, hoş geldin! Çocuklar, indirin şu tüfekleri, ayıptır. Sean O\'Malley. Yemek yedin mi? Yemeden iş konuşmam.'), job: Tr('Seni sevdim. Ama geçen yıl bir çocuğu da sevmiştim, meğer şerifin yeğeniymiş. O yüzden önce bir iş. Alınma.'), ok: Tr('Ha, işte bu! Annem görse gurur duyardı, sonra da ikimizi döverdi. Gel, tanıştırayım seni.') }),
  2: () => ({ hi: Tr('Sessiz geldin, bunu sevdim. Inez Calderon. Burada kimse bağırmaz, kimse sarhoş olmaz, kimse adını duvara yazdırmaz. Uyar mı sana?'), job: Tr('Bir paket var. İçinde ne olduğunu sormayacaksın, açmayacaksın, yolda konuşmayacaksın. Yapabilirsen konuşuruz.'), ok: Tr('Vaktinde ve mühürlü. İnsanlar bunun ne kadar zor olduğunu bilmez. Artık bizdensin.') }),
  3: () => ({ hi: Tr('Yukarıdan seni bir saattir izliyoruz. İki kere arkana baktın, iyi. Üçüncüde bakmadın, kötü. Clay Barlow.'), job: Tr('Kanyonun yolundan geçen herkes bize bir şey bırakır. Git, birkaçıyla sen konuş. Kimseyi öldürme, ölü bir daha geçmez.'), ok: Tr('Üç kişi, bir kurşun yok. Temiz iş. Şu battaniye senin, bu gece nöbet de senin.') }),
  4: () => ({ hi: Tr('Yolu şaşırdın sanmıştım. Pek kimse çıkmaz buraya. Orrin Stagg. Kahve var, şeker yok.'), job: Tr('Kış geliyor, at lazım. İki tane. Yaşlı olmasın, aksamasın. Kimin olduğu beni ilgilendirmez.'), ok: Tr('İyi hayvanlar. Dişlerine baktım, ikisi de genç. Sen attan anlıyorsun. Kal istersen.') }),
  5: () => ({ hi: Tr('Lemuel Lemon! Evet, gerçek adım. Gülebilirsin, herkes bir kere güler. İkinci kere gülen olmadı. Otur, limonata yok.'), job: Tr('Kasabada iki dükkân var, ödemeyi geciktirdiler. Git, hatırlat. Kibar ol. Kibarlık insanı daha çok korkutuyor.'), ok: Tr('Son sente kadar tam. Kendine ayırmadığını da biliyorum, çünkü saydırdım. Hoş geldin.') }),
  6: () => ({ hi: Tr('Atından in de konuşalım. Yukarıdan bakana laf anlatmam. Rosa Quintero. Bu sınırı benden iyi bilen yok, şerifler dahil.'), job: Tr('Öte yakada iyi at yüksek para ediyor. İki tane getir. Yolda su ver, terli getirme bana.'), ok: Tr('Terlememişler. Sözümü dinlemişsin, bu nadirdir. Ateşin sağ tarafı senin, sol taraf duman alır.') }),
  7: () => ({ hi: Tr('Frank Tillman. On yıl demiryolunda çalıştım, bir gün maaş vermediler. O günden beri kendim alıyorum. Sen nesin, işsiz mi, kızgın mı?'), job: Tr('Bir araba lazım bize, sağlam tekerlekli. Alacağın yeri sen seç. Atlara iyi davran, onların suçu yok.'), ok: Tr('Tekerlekleri yağlanmış bile. Kimin arabasıysa titiz adammış. Tamam, artık vardiyadasın.') }),
  8: () => ({ hi: Tr('Rüzgârda bağırmadan konuşulmuyor burada, yaklaş. Enoch Marsh. Tuz taşırız. Bazen altında başka şey olur.'), job: Tr('Bir kutu gidecek kasabaya. Gece gideceksin. Biri "tuz mu" derse "tuz" dersin.'), ok: Tr('Adam kutuyu almış, haberi geldi. "Konuşmadı" demiş senin için. Bundan iyi övgü bilmem ben.') }),
};
/* üyelerin ateş başı sözleri */
const GANG_CHAT = {
  any: () => [Tr('Dün gece nöbetteyken bir geyik geldi, burnumun dibine kadar. Ateş edemedim, uyandırırım diye.'), Tr('Yahninin içinde ne var diye sorma. Aşçı da bilmiyor.'), Tr('Anneme demiryolunda çalışıyorum diye yazdım. Bir anlamda doğru.'), Tr('Şu yamacın ardında dere var, yıkanmak istersen. İstersin bence.'), Tr('Eskiden çiftçiydim. Üç yıl yağmur yağmadı. Gerisini biliyorsun.'), Tr('Afişte burnumu çok büyük çizmişler. Gidip düzelttirmek istiyorum.'), Tr('Uyumadan önce çizmeni ters çevir. Akrep dün kime girdi, onu anlatmayayım.'), Tr('Kart oynayalım mı? Paran varsa oynayalım, yoksa sohbet edelim.'), Tr('Reis bağırıyorsa sorun yok. Susunca kork.'), Tr('Bir gün bırakıp dükkân açacağım. Küçük bir şey. Şapka satacağım.'), Tr('Sol dizim yağmuru iki gün önceden haber verir. Yarın değil, öbür gün.'), Tr('Atım senden hoşlandı. Bana bile böyle bakmaz.')],
  good: () => [Tr('Bir ihtiyacın olursa söyle reis. Uyuyor olsam da söyle.'), Tr('Çocuklar arasında konuşuyoruz, burası iyi gidiyor diyorlar.'), Tr('Son işin payını karıma yolladım. Ev için kiremit almış.'), Tr('Seninle gelirim nereye dersen. Yalnız haber ver, çizmemi giyeyim.')],
  bad: () => [Tr('Üç gündür aynı fasulye. Bir şey demiyorum, yalnız söylüyorum.'), Tr('Payımı bir daha saydım reis. Yanlış saydım herhalde.'), Tr('Öteki kampta et varmış diyorlar. Laf işte.'), Tr('Dün gece gitmeyi düşündüm. Atı eyerledim, sonra geri çıkardım.')],
};

const GangSystems = {
  gangInit() { this._gc = null; this.gang = { rel: {}, dead: {}, inv: null, mem: null, own: null, seq: 0, notor: 0 }; this._gsp = {}; },
  saveGang() { const S = this.gang; if (!S) return null; this.guardSync(); return JSON.parse(JSON.stringify(S)); },
  loadGang(d) {
    this.gangInit(); if (!d || typeof d !== 'object') return; const S = this.gang; Object.assign(S.rel, d.rel || {}); Object.assign(S.dead, d.dead || {}); S.inv = d.inv && GANGS[d.inv.g] ? d.inv : null; S.mem = d.mem && GANGS[d.mem.g] ? d.mem : null; S.seq = d.seq | 0;
    const O = d.own; if (O && O.n && Array.isArray(O.crew)) S.own = Object.assign({ purse: 0, heat: 0, pol: 'eq', up: {}, out: [], food: 0 }, O, { crew: O.crew.filter(m => m && m.name && GUARD_TRAITS[m.tr]) }); if (S.own && !Array.isArray(S.own.out)) S.own.out = [];
    // yanındakiler ile kayıt tutsun
    const C = S.own ? S.own.crew : []; this.guards = this.guards.filter(g => !g.crew || g.tmp && S.mem || C.some(m => m.id === g.crew)); for (const m of C) if (m.st === 'with' && !this.guards.some(g => g.crew === m.id)) m.st = 'camp';
  },
  /* yanındaki adamların canını kayda geçir */
  guardSync() { const O = this.gang && this.gang.own; if (!O) return; for (const g of this.guards) if (g.crew && !g.tmp) { const m = O.crew.find(m => m.id === g.crew); if (m && g.ent) m.hp = Math.round(g.ent.hp); } },

  /* ---------------- çeteler ve kampları ---------------- */
  gangCamps() { const W = this.world; if (this._gcW !== W || !this._gc) { this._gcW = W; this._gc = W.pois.filter(p => p.kind === 'camp' && !p.dyn); } return this._gc; },
  gangIx(p) { return this.gangCamps().indexOf(p); },
  gangPoi(i) { return this.gangCamps()[i]; },
  gangN(i) { return Tr(CAMPS[i].n).replace(/ Kampı$| Camp$/, ''); },
  gangRel(i, v) { const R = this.gang.rel; if (v) R[i] = clamp((R[i] || 0) + v, -100, 100); return R[i] || 0; },
  gangFriend(i) { const S = this.gang; return !!S && (S.mem && S.mem.g === i || S.own && S.own.g === i || S.inv && S.inv.g === i && this.day <= S.inv.d || (S.rel[i] || 0) >= 45); },
  gangSize() { const O = this.gang.own; return O ? O.crew.length : 0; },
  gangMax() { const O = this.gang.own; return O ? GANG.MAX + GANG.TENT * (O.up.cadir || 0) : 0; },
  gangHQ() { const O = this.gang && this.gang.own; if (!O) return null; if (O.g !== undefined && O.g !== null) { const p = this.gangPoi(O.g); return p && !p.gone ? { x: p.x, y: p.y } : null; } const C = this.camp; return C && !C.hideout && !C.remove && C.tent !== false ? { x: C.x, y: C.y - 6 } : null; },

  /* js/systems.js kampı kurunca: dost kampta haydutlar düşman değildir; reis de oradadır */
  gangSpawnCamp(p, L) {
    const i = this.gangIx(p); if (i < 0 || !this.gang || !L.length) return; const fr = this.gangFriend(i), G_ = GANGS[i], own = this.gang.own && this.gang.own.g === i;
    if (own) { for (const e of L) e.remove = true; return; }
    for (const e of L) { e.gc = i; if (fr) { e.role = 'gang'; e.hostile = false; e.aggro = false; } }
    if (this.gang.dead[i] !== undefined && this.day - this.gang.dead[i] < 12) return; const e = L[0]; e.gl = 1; e.name = G_.lead; e.sex = G_.sex; e.look = Object.assign(randomLook(G_.sex, new RNG(G_.seed * 131 + 7)), { sex: G_.sex }); e.maxHp = e.hp = 190; e.weapon = GUARD_TRAITS[G_.tr].weapon; e.money = rnd(12, 34);
  },
  /* kamp yakındayken dostluk değişti: oradakiler tavır değiştirir */
  gangFace(i) { const fr = this.gangFriend(i); for (const e of this.ents) if (e.kind === 'npc' && e.gc === i && !e.dead && !e.bound) { e.role = fr ? 'gang' : 'bandit'; e.hostile = !fr; e.aggro = false; if (fr) { e.lkp = null; e.awState = null; e.state = 'idle'; } } },
  /* dost çetenin adamına el kalktı */
  gangTurn(e) {
    const i = e.gc, S = this.gang; if (i === undefined || i === 'own' || e.gduel) return; const p = this.gangPoi(i); if (S.mem && S.mem.g === i) { S.mem = null; this.gangSendMates(); UI.toast(Tr('Çeteden Atıldın'), this.gangN(i), 'wanted'); } if (S.inv && S.inv.g === i) S.inv = null; this.gang.rel[i] = Math.min(this.gangRel(i), -60);
    for (const o of this.ents) if (o.kind === 'npc' && o.gc === i && !o.dead && !o.bound) { o.role = 'bandit'; o.hostile = true; o.aggro = true; if (p && !o.camp) o.camp = p.pid; }
  },
  /* NPC.update'ten: kampta yaşam (dost çete ve kendi adamların) */
  gangNpc(e, dt, pd) { if (e.hostile || e.state === 'fightFist' || e.state === 'glare' || e.bound || e.talkK) return false; if (this.campLife(e, dt)) return true; if (e.state === 'sit' || e.state === 'sleep') { e.state = 'idle'; e.asleep = false; } e.idleUpdate(dt, pd); return true; },
  /* öldürülen: reis ya da kendi adamın (js/systems.js onNpcKill) */
  gangKill(e) {
    if (e.gc === undefined) return; if (e.gc === 'own') { const O = this.gang.own, m = O && O.crew.find(m => m.id === e.gm); if (m) { O.crew.splice(O.crew.indexOf(m), 1); for (const q of O.crew) q.loy = Math.max(0, q.loy - 30); UI.feed(Tr`${m.name} öldü. Adamların sana bakıyor.`, 'warn'); } return; }
    this.gangRel(e.gc, -12); if (e.gl) { this.gang.dead[e.gc] = this.day; UI.feed(Tr`${this.gangN(e.gc)} reissiz kaldı.`); this.stat('gangLeads', 1); }
  },

  /* ---------------- iş ---------------- */
  gangJob(k, from, mul = 1) {
    const D = GANG_JOB[k], J = { k, n: 0, need: D.need, pay: Math.round(rnd(D.pay[0], D.pay[1]) * mul * this.priceMul(true)), u: this.day + GANG.DAYS }, W = this.world, T = W.towns.filter(t => !t.ghost).sort((a, b) => dist2(a.cx, a.cy, from.x, from.y) - dist2(b.cx, b.cy, from.x, from.y)).slice(0, 5);
    if (k === 'camp') { const L = this.gangCamps().map((p, i) => i).filter(i => !this.gangPoi(i).gone && !this.gangFriend(i) && this.campCleared[this.gangPoi(i).pid] === undefined).sort((a, b) => dist2(this.gangPoi(a).x, this.gangPoi(a).y, from.x, from.y) - dist2(this.gangPoi(b).x, this.gangPoi(b).y, from.x, from.y)).slice(0, 3); if (!L.length) return null; J.c = pick(L); return J; }
    if (D.town) { const ok = (b, t) => !b.shut && !b.def.lock && BIZ[b.type] && !this.bizOf(b) && b.type !== 'bank', L = T.filter(t => t.buildings.filter(b => ok(b, t)).length >= 2); if (!L.length) return null; const t = pick(L.slice(0, 3)); J.t = t.id; const B = t.buildings.filter(b => ok(b, t)).sort(() => Math.random() - 0.5); if (k === 'tax') J.b = B.slice(0, 2).map(b => this.bKey(b)); if (k === 'parcel') J.b = [this.bKey(B.find(b => ['saloon', 'cantina', 'stable', 'warehouse'].includes(b.type)) || B[0])]; }
    return J;
  },
  gangJobText(J) {
    const t = J.t && this.world.towns.find(q => q.id === J.t), T = t ? t.n : '', nm = (q) => q.name.replace(T + ' ', ''), dn = J.dn || [], b = J.b ? J.b.map((k, i) => J.done || !dn.includes(i) ? this.bByKey(k) : null).filter(Boolean) : [];   // yapılmış kapılar yazılmaz, kasabanın adı bir kez geçer
    return { till: () => Tr`${T}: bir dükkânın kasasını boşalt.`, mug: () => Tr`Yolda ${J.need} kişiyi soy.`, horse: () => Tr`${J.need} at çal.`, cart: () => Tr('Bir at arabası kaçır.'), free: () => Tr('Şerif ofisinden ya da hapishaneden bir mahkûm kaçır.'), camp: () => Tr`${this.gangN(J.c)}: kampını dağıt.`, parcel: () => Tr`${T}: paketi gece ${b[0] ? nm(b[0]) : ''} kapısına bırak.`, tax: () => Tr`${T}: ${b.map(nm).join(', ')} haracını topla.` }[J.k]() + (J.need > 1 && J.n ? ` (${J.n}/${J.need})` : '');
  },
  /* işin yeri: rakip kamp, sıradaki kapı ya da kasaba; iş bittiyse payın alınacağı kamp. Belli bir yeri yoksa null */
  gangJobAt(J) {
    if (J.done) { const S = this.gang, own = S.own && S.own.job === J; return (own ? this.gangHQ() : S.mem && this.gangPoi(S.mem.g)) || null; }
    if (J.k === 'camp') return this.gangPoi(J.c) || null;
    if (J.b) { const b = J.b.map(k => this.bByKey(k)).find((b, i) => b && !(J.dn || []).includes(i)); return b ? b.door : null; }
    const t = J.t && this.world.towns.find(q => q.id === J.t); return t ? { x: t.cx, y: t.cy } : null;
  },
  gangJobGo(J) { const p = this.gangJobAt(J); if (!p) return false; if (!J.done && J.k === 'camp') this.discovered.add(p.id); this.setWaypoint(p.x, p.y, J.done ? Tr('Çete Kampı') : GANG_JOBN()[J.k]); return true; },
  /* işin son günü: bugün son gün, geçtiyse gecikti (pay azalır) */
  gangJobLeft(J) { const n = J.u - this.day; return n > 0 ? Tr`${n} gün` : n === 0 ? Tr('son gün') : Tr('gecikti'); },
  gangJobNote(J) { return !J.done ? this.gangJobText(J) : this.gang.own && this.gang.own.job === J ? Tr('Kampa dön, payı böl.') : Tr('Reise dön, payını al.'); },
  gangJobs() { const S = this.gang; return S ? [S.mem && S.mem.job, S.own && S.own.job].filter(Boolean) : []; },
  /* G.crime'dan: işin suçu mu, doğru kasabada mı */
  gangCrime(type, x, y) { for (const J of this.gangJobs()) { const D = GANG_JOB[J.k]; if (J.done || !D.c || !D.c.includes(type)) continue; if (J.t) { const t = this.world.townAt(x, y, 80); if (!t || t.id !== J.t) continue; } this.gangStep(J); } if (this.gang.own && ['storerob', 'bankrob', 'murder', 'murderLaw', 'jailbreak'].includes(type) && !this.anonymous()) this.gang.own.heat = Math.min(100, this.gang.own.heat + 5); },
  gangCampOut(pid) { for (const J of this.gangJobs()) if (!J.done && J.k === 'camp' && this.gangPoi(J.c).pid === pid) this.gangStep(J); },
  gangStep(J) { if (++J.n < J.need) { Audio_.ui('ok'); return; } J.done = 1; UI.toast(Tr('İş Tamam'), this.gangJobNote(J), 'ok'); this.gangJobGo(J); },
  /* haraç ve paket: kapıda ya da tezgâhta */
  gangScan(add) {
    const P = this.player; for (const J of this.gangJobs()) { if (J.done || !J.b) continue; J.b.forEach((k, i) => { if ((J.dn || []).includes(i)) return; const b = this.bByKey(k); if (!b || !b.door) return; const inn = this.insideB === b, near = dist2(P.x, P.y, b.door.x, b.door.y + 8) < 34 * 34; if (J.k === 'parcel') { if (near && !inn) add(b.door.x, b.door.y + 6, b.name, [{ n: Tr('Paketi Bırak'), hold: 1, kneel: 'work', check: () => true, fn: () => this.gangParcel(J, i) }], 8); } else if (inn && b.counter ? dist2(P.x, P.y, b.counter.x, b.counter.y) < 46 * 46 : inn || near) add(P.x, P.y - 4, b.name, [{ n: Tr('Haracı İste'), hold: 0.8, fn: () => this.gangTax(J, i, b) }], 9); }); }
    const H = this.gangHQ(), O = this.gang.own; if (O && O.g !== undefined && O.g !== null && H && dist2(P.x, P.y, H.x, H.y) < 34 * 34) add(H.x, H.y, O.n, [{ n: Tr('Çeteyi Yönet'), fn: () => UI.openGang() }], 4);
  },
  gangParcel(J, i) { if (this.hour > 5 && this.hour < 20) { UI.feed(Tr('Gündüz olmaz. Hava kararınca bırak.'), 'warn'); return; } if (this.law.level > 0) { UI.feed(Tr('Peşinde kanun varken olmaz.'), 'warn'); return; } J.dn = (J.dn || []).concat(i); Audio_.thud(0.3); this.gangStep(J); },
  gangTax(J, i, b) {
    J.dn = (J.dn || []).concat(i); const kr = this.keeperOf ? this.keeperOf(b) : null, e = this.ents.find(e => e.kind === 'npc' && !e.dead && kr && e.res === kr), m = Math.round(rnd(3, 9) * 4) / 4, ok = chance(0.72 + this.skill('charisma') * 0.03); this.addHonor(-3); if (kr) this.resOpinion ? (this.mem(kr).op = clamp((this.mem(kr).op || 0) - 25, -100, 100)) : 0;
    const say = (s) => { if (e) e.say(s, 3); else UI.subtitle(kr ? kr.name : b.name, s, 3); }; if (ok) { this.player.money += m; this.stat('earned', m); Audio_.ui('cash'); say(sayPick([Tr('Alın. Lütfen çocukların yanında gelmeyin bir daha.'), Tr('Geçen ay da verdim. Kime verdiğimi bile bilmiyorum artık.'), Tr('Hepsi bu. Çekmeceye bakabilirsiniz.')])); UI.feed(Tr`Haraç: ${fmtMoney(m)}.`); } else { say(sayPick([Tr('Vermiyorum! Bağırırım!'), Tr('Şerife gideceğim, duydun mu? Gideceğim!')])); this.crime('assault', b.door.x, b.door.y + 10, e || undefined); }
    this.gangStep(J);
  },

  /* ---------------- katılma ---------------- */
  /* saloonda: yakındaki çetelere haber */
  gangNear(b) { const x = b.door.x, y = b.door.y; return this.gangCamps().map((p, i) => i).filter(i => !this.gangPoi(i).gone && this.gang.dead[i] === undefined).sort((a, c) => dist2(this.gangPoi(a).x, this.gangPoi(a).y, x, y) - dist2(this.gangPoi(c).x, this.gangPoi(c).y, x, y)).slice(0, 4); },
  gangAsk(i) { if (this.gangRel(i) <= -60) { UI.feed(Tr('Bu isimle seninle konuşmazlar.'), 'warn'); return false; } if (!this.spend(2)) return false; this.gang.inv = { g: i, d: this.day + GANG.INV }; const p = this.gangPoi(i); this.discovered.add(p.id); this.setWaypoint(p.x, p.y, this.gangN(i)); this.gangFace(i); UI.toast(Tr('Haber Gitti'), Tr`${this.gangN(i)} ${GANG.INV} gün boyunca kampa girmene izin veriyor. Silahını çekme.`, 'ok'); return true; },
  gangRank(m = this.gang.mem) { return !m || m.test ? 0 : m.rep >= GANG.RANK[3] ? 3 : m.rep >= GANG.RANK[2] ? 2 : 1; },
  gangRankN(r) { return [Tr('Aday'), Tr('Üye'), Tr('Sağ Kol'), Tr('Sağ Kol')][r]; },
  /* reisle konuşma */
  gangTalkLead(e) {
    const i = e.gc, S = this.gang, M = S.mem && S.mem.g === i ? S.mem : null, O = S.own, L = GANG_SAY[i](), say = (x) => ['M', x], n = this.player.name.split(' ')[0], end = [], back = () => this.parQ({ ask: menu() });
    const menu = () => {
      const A = [], r = this.gangRank(M), J = M && M.job;
      if (!M && !O) A.push({ t: Tr('"Size katılmak istiyorum."'), k: 'join', go: S.mem ? [say(Tr('Senin bir reisin var zaten. İki ateşin başında birden oturulmaz.'))] : [say(L.job), () => this.gangJoin(i)] });
      if (O) A.push({ t: Tr`"Barış öneriyorum." (${fmtMoney(40)})`, k: 'peace', if: () => this.gangRel(i) < 45, go: [() => { if (!this.spend(40)) return; this.gangRel(i, 55); this.parQ(say(Tr('İki çete aynı yolda birbirini vurursa yolcu güler. Tamam. Sizinkiler bizim tarafta iş yapmasın, yeter.'))); }] });
      if (M && J && J.done) A.push({ t: Tr('"İş tamam."'), k: 'pay', go: [() => this.gangPaid(e, L)] });
      if (M && J && !J.done) A.push({ t: Tr('"Şu iş neydi bir daha?"'), k: 'rem', go: [say(this.gangJobText(J)), () => this.gangJobGo(J)] }, { t: Tr('"Bu işi yapmayacağım."'), k: 'drop', go: [() => { M.job = null; M.rep = Math.max(0, M.rep - 8); if (M.test) { S.mem = null; } this.gangSendMates(); }, say(Tr('Peki. Not ettim.'))] });
      if (M && !M.test && !J) A.push({ t: Tr('"İş var mı?"'), k: 'work', go: [() => this.gangOffer(e)] });
      if (M && r >= 2 && J && !J.done && !this.guards.some(g => g.tmp)) A.push({ t: Tr('"Yanıma birini ver."'), k: 'mate', go: [() => this.gangMates(i, r >= 3 ? 2 : 1), say(Tr('Al. Sağ getir, sağ giden sağ döner bende.'))] });
      if (M && r >= 3) A.push({ t: Tr('"Artık burayı ben yöneteyim."'), k: 'lead', go: (M.no || 0) > this.day ? [say(Tr('Yüzündeki morluk geçsin de öyle gel.'))] : [say(Tr('Bunu diyeceğini biliyordum. Herkes duysun o zaman. Silahlar yere, yumruklar yukarı. Ayakta kalan yönetir.')), () => this.gangDuel(e)] });
      if (M && !M.test) A.push({ t: Tr('"Ayrılmak istiyorum."'), k: 'quit', go: [say(Tr('Kapı yok ki burada, nereden çıkarsan çık. Ama ağzını kapalı tut.')), () => { S.mem = null; this.gang.rel[i] = Math.min(this.gangRel(i), 10); this.gangSendMates(); S.inv = { g: i, d: this.day }; UI.feed(Tr`${this.gangN(i)} ile yollarını ayırdın.`); }] });
      A.push({ t: Tr('"Yolum düştü, uğradım."'), k: 'bye', go: [say(pick([Tr('İyi etmişsin. Ateşe yakın otur, gece soğuk.'), Tr('Eyvallah. Kimseye yerimizi söyleme yeter.')]))] }); return A;
    };
    const hi = M ? pick([Tr`Gel ${n}. Ne var ne yok?`, Tr`${n}! Biz de seni konuşuyorduk. İyi şeyler, korkma.`, Tr('Otur. Kahve yeni oldu.')]) : O ? Tr`Demek ${O.n} reisi sensin. Seni daha uzun sanıyordum. Ne istiyorsun?` : S.rel[i] >= 45 ? Tr`Hoş geldin ${n}. Buranın kapısı sana açık.` : L.hi;
    return this.taleTalk('cete', { e, far: false, names: { M: e.name, P: this.player.name }, nodes: [say(hi), back] });
  },
  gangJoin(i) { const S = this.gang, J = this.gangJob(GANGS[i].fav, this.gangPoi(i), 0.6) || this.gangJob('mug', this.gangPoi(i), 0.6); S.mem = { g: i, rep: 0, test: 1, job: J, d: this.day }; S.inv = null; this.addHonor(-2); UI.toast(Tr`${this.gangN(i)}: Deneme İşi`, this.gangJobText(J), 'biz'); this.gangJobGo(J); },
  gangOffer(e) {
    const i = e.gc, M = this.gang.mem, K = [GANGS[i].fav, ...Object.keys(GANG_JOB).filter(k => k !== GANGS[i].fav && (k !== 'free' || this.gangRank(M) >= 2)).sort(() => Math.random() - 0.5)].slice(0, 5), L = []; for (const k of K) { if (L.length >= 3) break; const J = this.gangJob(k, this.gangPoi(i)); if (J) L.push(J); } const N = GANG_JOBN(), sh = GANG.SHARE[this.gangRank(M)];
    this.parQ(['M', pick([Tr('Var tabii. Hangisi gözünü kesiyor?'), Tr('Birkaç şey dönüyor kafamda. Seç.'), Tr('Çocukların beğenmediği işler bunlar. Sen beğenirsin belki.')])], { ask: [...L.map((J, q) => ({ t: `${N[J.k]} (${fmtMoney(Math.round(J.pay * sh))})`, k: 'j' + q, go: [() => { M.job = J; this.gangJobGo(J); UI.toast(N[J.k], this.gangJobText(J), 'biz'); }, ['M', this.gangJobText(J)]] })), { t: Tr('"Bugün değil."'), k: 'x', go: [] }] });
  },
  gangPaid(e, L) {
    const M = this.gang.mem, J = M.job, test = M.test, late = this.day > J.u, sh = test ? 1 : GANG.SHARE[this.gangRank(M)], v = Math.round(J.pay * sh * (late ? 0.6 : 1)), r0 = this.gangRank(M); this.player.money += v; this.stat('earned', v); this.stat('gangJobs', 1); Audio_.ui('cash'); M.job = null; if (test) { M.test = 0; M.rep = Math.max(M.rep, 1); } M.rep += late ? 8 : 16 + GANG_JOB[J.k].diff * 30; this.gangSendMates(); this.addHonor(-1);
    this.parQ(['M', test ? L.ok : late ? Tr('Geç oldu ama oldu. Payından biraz kestim, alınma.') : pick([Tr('Güzel iş. Payın burada, say istersen.'), Tr('Duyduk, bütün kasaba bunu konuşuyormuş. Al, hak ettin.'), Tr('Bunu senden başkası yapamazdı. Yüzüne söyledim, bir daha söylemem.')])]);
    if (test) UI.toast(Tr('Çeteye Girdin'), this.gangN(M.g), 'ok'); else if (this.gangRank(M) > r0) UI.toast(this.gangRankN(this.gangRank(M)), this.gangRank(M) >= 3 ? Tr('Artık reisliği isteyebilirsin.') : Tr('İşe giderken yanına adam alabilirsin.'), 'ok');
  },
  /* reislik için yumruklaşma: silahsız, ölüm yok */
  gangDuel(e) { const P = this.player; if (P.weapon !== 'fists') P.weapon = 'fists'; e.gduel = 1; e.role = 'stranger'; e.brawl = { hits: 0, t: this.t }; e.hp = e.maxHp = 150 + (this.gang.mem ? 0 : 20); this.brawlStart(e); for (const o of this.ents) if (o.gc === e.gc && o !== e && !o.dead && dist2(o.x, o.y, e.x, e.y) < 260 * 260 && chance(0.6)) o.say(sayPick([Tr('Reise bir dolar!'), Tr('Yeni gelene iki dolar!'), Tr('Dizine vur, dizi kötü!')]), 2.4); },
  gangDuelEnd(e, won) {
    const S = this.gang, M = S.mem, i = e.gc; e.gduel = 0; e.role = 'gang'; if (!M || M.g !== i) return; if (!won) { M.no = this.day + 5; M.rep = Math.max(GANG.RANK[2], M.rep - 25); setTimeout(() => { if (!e.dead && !e.remove) e.say(Tr('İyi denedin. Kahveni ben koyarım bugün.'), 3); }, 1800); return; }
    S.mem = null; this.gangOwn(this.gangN(i), i); const O = S.own, m = this.gangMate({ name: e.name, sex: e.sex, seed: GANGS[i].seed * 131 + 7, tr: GANGS[i].tr, sk: 4, loy: 45 }); O.crew.push(m); for (let k = 0; k < 3; k++) O.crew.push(this.gangMate({ loy: 52 })); O.purse = Math.round(rnd(20, 45)); for (const o of this.ents) if (o.gc === i) { o.gc = undefined; o.gone = 1; o.remove = !this.onScreen(o.x, o.y, 20); if (!o.remove) { o.state = 'walk'; o.t = 6; o.goHome = true; o.keep = false; } } setTimeout(() => { if (!e.dead && !e.remove) e.say(Tr('Tamam. Tamam! Burası senin. Çocuklar, reisiniz bu artık.'), 3.4); }, 900); UI.toast(Tr('Reis Sensin'), Tr`${O.n} artık senin sözünle yürüyor.`, 'ok');
  },
  /* ihbar: şerif kampı basar */
  gangInform() { const S = this.gang, M = S.mem; if (!M) return; const i = M.g, p = this.gangPoi(i), v = 30 + Math.round(M.rep * 0.5); S.mem = null; this.gangSendMates(); S.rel[i] = -100; S.dead[i] = this.day; this.campCleared[p.pid] = this.day; for (const e of this.ents) if (e.gc === i) e.remove = true; this.player.money += v; this.stat('earned', v); this.addHonor(9); this.law.bounty = Math.round(this.law.bounty * 0.5 * 100) / 100; UI.toast(Tr('Çete Dağıtıldı'), Tr`Şerif ${this.gangN(i)} kampını bastı. Payın: ${fmtMoney(v)}. Kaçanlar adını biliyor.`, 'bounty'); },

  /* ---------------- kendi çeten ---------------- */
  gangMate(o = {}) { const S = this.gang, sex = o.sex || (chance(0.8) ? 'm' : 'f'), seed = o.seed || rndi(1, 1e9), tr = o.tr || pick(Object.keys(GUARD_TRAITS)); return { id: 'c' + (++S.seq), name: o.name || randomName(sex), sex, seed, look: o.look || Object.assign(randomLook(sex, new RNG(seed)), { sex }), tr, sk: o.sk || rndi(1, 3), loy: o.loy === undefined ? rndi(45, 62) : o.loy, hp: GUARD_TRAITS[tr].hp, st: 'camp', d: this.day }; },
  gangOwn(n, g) { this.gang.own = { n, g: g === undefined ? null : g, crew: [], purse: 0, heat: 0, pol: 'eq', up: {}, out: [], job: null, d: this.day }; this.gang.inv = null; return this.gang.own; },
  gangWhy() { const S = this.gang; if (S.own) return Tr('Zaten bir çeten var.'); if (S.mem) return Tr('Önce üyesi olduğun çeteden ayrıl.'); if (this.campFree()) return Tr('Önce kendi kampını kur.'); return this.player.money < GANG.FOUND ? Tr('Yeterli paran yok.') : ''; },
  gangFound(n) { const why = this.gangWhy(); if (why) { UI.feed(why, 'warn'); return false; } if (!this.spend(GANG.FOUND)) return false; this.gangOwn(n); this.addHonor(-4); this.stat('gangs', 1); Audio_.ui('ok'); UI.toast(n, Tr('Çeten kuruldu. Saloonlardan adam topla, bağladığın haydutları da yanına çekebilirsin.'), 'ok'); return true; },
  /* saloonda iş arayanlar: gün boyunca aynı */
  gangCands(b) { const R = new RNG((this.seed ^ (b.id * 7919) ^ (this.day * 4447)) >>> 0), K = Object.keys(GUARD_TRAITS), out = []; for (let k = 0; k < 3; k++) { const sex = R.chance(0.8) ? 'm' : 'f', name = R.pick(NAMES[sex]) + ' ' + R.pick(NAMES.last), tr = R.pick(K), sk = R.int(1, 3), seed = R.int(1, 1e9); if (this.gang.own && this.gang.own.crew.some(m => m.name === name)) continue; out.push({ name, sex, tr, sk, seed, p: Math.round((6 + sk * 5) * (tr === 'cheap' ? 0.6 : 1)) }); } return out; },
  gangHire(c) { const O = this.gang.own; if (O.crew.length >= this.gangMax()) { UI.feed(Tr('Kampta yer yok. Yeni çadır gerek.'), 'warn'); return false; } if (!this.spend(c.p)) return false; O.crew.push(this.gangMate(c)); Audio_.ui('ok'); UI.feed(Tr`${c.name} kampın yolunu tuttu.`); return true; },
  /* bağlı ya da teslim olmuş haydut */
  gangBoundActs(e) {
    const O = this.gang && this.gang.own; if (!O || e.role !== 'bandit' || !(e.bound || e.state === 'surrender') || e.gAsked || e.dead) return []; return [{ n: Tr('Çeteme Katıl'), fn: () => { e.gAsked = 1; if (O.crew.length >= this.gangMax()) { UI.feed(Tr('Kampta yer yok. Yeni çadır gerek.'), 'warn'); return; } const ok = chance(clamp(0.38 + this.skill('charisma') * 0.05 + O.crew.length * 0.03 - (e.gl ? 0.3 : 0), 0.05, 0.85)); if (!ok) { e.say(sayPick([Tr('Seninle mi? İpi sıkı bağla sen, bana yeter.'), Tr('Benim reisim var. Sen onu daha tanımadın.')]), 3); return; }
      O.crew.push(this.gangMate({ name: e.name, sex: e.sex, look: e.look, loy: 40, sk: e.gl ? 4 : rndi(1, 3) })); if (e.bound) this.untie(e); e.hostile = false; e.role = 'gang'; e.gc = undefined; e.camp = null; e.state = 'walk'; e.t = 20; e.goHome = true; e.say(sayPick([Tr('Bana daha iyi bir teklif eden olmadı. Kampın nerede?'), Tr('Öteki yüzüme bakmadı bile. Tamam, seninleyim.')]), 3); UI.feed(Tr`${e.name} artık seninle.`); } }];
  },
  /* yanına al, kampa yolla */
  gangTake(m) { const n = this.guards.filter(g => g.crew).length; if (n >= GANG.WITH) { UI.feed(Tr`Yanında en çok ${GANG.WITH} adam gezdirebilirsin.`, 'warn'); return false; } m.st = 'with'; for (const e of this.ents) if (e.gm === m.id) e.remove = true; const g = { id: 'g' + m.id, name: m.name, look: m.look, trait: m.tr, hp: m.hp, unpaid: 0, since: this.day, wait: null, hits: 0, crew: m.id }; this.guards.push(g); this.guardSpawn(g); if (g.ent) g.ent.say(sayPick([Tr('Geliyorum reis.'), Tr('Sonunda. Ateşe bakmaktan sıkılmıştım.'), Tr('Atım hazır.')]), 2.4); return true; },
  gangBack(m) { const g = this.guards.find(g => g.crew === m.id); if (g) { if (g.ent) { m.hp = Math.round(g.ent.hp); g.ent.guard = null; g.ent.keep = false; g.ent.role = 'traveler'; g.ent.state = 'walk'; g.ent.goHome = true; g.ent.t = 20; } this.guards.splice(this.guards.indexOf(g), 1); } m.st = 'camp'; },
  /* üyesi olduğun çeteden ödünç adam */
  gangMates(i, n) { for (let k = 0; k < n; k++) { const m = this.gangMate({ sk: 2 }), g = { id: 'g' + m.id, name: m.name, look: m.look, trait: m.tr, hp: m.hp, unpaid: 0, since: this.day, wait: null, hits: 0, crew: m.id, tmp: 1 }; this.guards.push(g); this.guardSpawn(g); } },
  gangSendMates() { for (const g of this.guards.filter(g => g.tmp)) { if (g.ent) { g.ent.guard = null; g.ent.keep = false; g.ent.role = 'traveler'; g.ent.state = 'walk'; g.ent.goHome = true; g.ent.t = 20; } this.guards.splice(this.guards.indexOf(g), 1); } },
  /* yanındaki adam öldü ya da vurulup gitti (js/guards.js) */
  gangLost(g, why) { const O = this.gang.own, m = O && O.crew.find(m => m.id === g.crew); if (!m) return; O.crew.splice(O.crew.indexOf(m), 1); for (const q of O.crew) q.loy = Math.max(0, q.loy - (why === 'mine' ? 35 : 8)); },
  /* yanındaki adamın seçenekleri */
  gangMateActs(e, g) { const O = this.gang.own, m = O && O.crew.find(m => m.id === g.crew), A = [g.wait ? { n: Tr('Peşimden Gel'), mt: 1, fn: () => { g.wait = null; e.say(sayPick(GUARD_LINES.follow), 2); } } : { n: Tr('Burada Bekle'), mt: 1, fn: () => { g.wait = { x: Math.round(e.x), y: Math.round(e.y) }; this.npcDismount(e); e.say(sayPick(GUARD_LINES.wait), 2); } }]; if (m) A.push({ n: Tr('Konuş'), mt: 1, fn: () => this.gangChat(e, m) }, { n: Tr('Kampa Dön'), mt: 1, fn: () => { e.say(Tr('Kampta görüşürüz.'), 2); this.gangBack(m); } }); return A; },
  gangChat(e, m) { const L = m && m.loy >= 66 && chance(0.5) ? GANG_CHAT.good() : m && m.loy < 34 && chance(0.7) ? GANG_CHAT.bad() : GANG_CHAT.any(), k = this.gang.ck = ((this.gang.ck || 0) + 1) % 997; e.say(L[(k * 5 + (e.id || 0)) % L.length], 4); e.lookAt = Math.atan2(this.player.y - e.y, this.player.x - e.x); if (m && m.cd !== this.day) { m.cd = this.day; m.loy = Math.min(100, m.loy + 2); } },
  gangActs(e) {
    if (e.gc === undefined || e.hostile || e.bound || e.dead) return null; if (e.gc === 'own') { const O = this.gang.own, m = O && O.crew.find(m => m.id === e.gm); return m ? [{ n: Tr('Konuş'), fn: () => this.gangChat(e, m) }, { n: Tr('Yanıma Gel'), fn: () => this.gangTake(m) }, { n: Tr('Çeteyi Yönet'), fn: () => UI.openGang() }] : []; }
    if (e.gduel || e.state === 'fightFist') return null; if (e.gl) return [{ n: Tr('Konuş'), fn: () => this.gangTalkLead(e) }]; return [{ n: Tr('Konuş'), fn: () => this.gangChat(e, null) }];
  },

  /* ---------------- her saniye: kendi adamların kampta ---------------- */
  gangTick() {
    const S = this.gang; if (!S || this.state !== 'play') return; const P = this.player, O = S.own; if (S.inv && this.day > S.inv.d) { const i = S.inv.g; S.inv = null; if (!this.gangFriend(i)) { this.gangFace(i); UI.feed(Tr`${this.gangN(i)} artık seni beklemiyor.`); } }
    if (!O) return; const H = this.gangHQ(), near = H && dist2(P.x, P.y, H.x, H.y) < GANG.SEE ** 2; for (const e of this.ents) if (e.gc === 'own' && !e.dead && !e.remove) { const m = O.crew.find(m => m.id === e.gm); if (!m || m.st !== 'camp' || !H || dist2(P.x, P.y, e.x, e.y) > (GANG.SEE + 380) ** 2) e.remove = true; }
    if (!near) return; for (const m of O.crew) if (m.st === 'camp' && !this.ents.some(e => e.gm === m.id && !e.remove)) { const s = this.findSpawnPos(H.x, H.y, 16, 64); if (!s) continue; const e = new NPC(s[0], s[1], 'gang', { name: m.name, look: Object.assign({}, m.look), sex: m.sex, home: { x: H.x, y: H.y, r: 58 }, money: 0 }); e.weapon = GUARD_TRAITS[m.tr].weapon; e.gc = 'own'; e.gm = m.id; e.camp = 'own'; e.hp = e.maxHp = GUARD_TRAITS[m.tr].hp; this.addEnt(e); }
  },

  /* ---------------- günlük ---------------- */
  gangDaily() {
    const S = this.gang; if (!S) return; const D = this.day; for (const i in S.rel) if (Math.abs(S.rel[i]) < 90 && !(S.mem && S.mem.g === +i)) S.rel[i] -= Math.sign(S.rel[i]) * 0.8; for (const i in S.dead) if (D - S.dead[i] > 12) delete S.dead[i];
    if (S.mem && S.mem.job && !S.mem.job.done && D > S.mem.job.u + 2) { S.mem.job = null; S.mem.rep = Math.max(0, S.mem.rep - 14); this.gangSendMates(); UI.feed(Tr('Reis işi başkasına verdi.'), 'warn'); if (S.mem.test) S.mem = null; }
    const O = S.own; if (!O) return; const n = O.crew.length, U = O.up;
    // yolladıkların döner
    for (let k = O.out.length - 1; k >= 0; k--) if (D >= O.out[k].d) this.gangReturn(O.out.splice(k, 1)[0]);
    for (const m of O.crew) { if (m.st === 'hurt' && D >= m.u) { m.st = 'camp'; m.hp = GUARD_TRAITS[m.tr].hp; } if (m.st === 'jail' && D >= m.u) { m.st = 'camp'; m.loy = Math.max(0, m.loy - 12); UI.feed(Tr`${m.name} hapisten çıktı.`); } }
    // yemek ve ufak işler
    const food = Math.round(n * GANG.FOOD * (U.ocak ? 0.5 : 1) * this.priceMul(true) * 100) / 100, camp = O.crew.filter(m => m.st === 'camp'), inc = camp.reduce((a, m) => a + m.sk * 0.34, 0) * (O.heat > 60 ? 0.4 : 1); O.purse = Math.round((O.purse + inc) * 100) / 100; let hungry = false; if (O.purse >= food) O.purse = Math.round((O.purse - food) * 100) / 100; else { hungry = n > 0; O.purse = 0; }
    const hq = !!this.gangHQ(), base = 46 + { eq: 8, me: -14, they: 24 }[O.pol] + (U.ocak ? 8 : 0) + (hq ? 0 : -20) - (hungry ? 26 : 0); for (const m of O.crew) m.loy = clamp(m.loy + clamp((base - m.loy) * 0.14, -6, 4), 0, 100); if (hungry) UI.feed(Tr`${O.n}: kasa boş, adamların aç yattı.`, 'warn'); O.heat = Math.max(0, O.heat - (camp.length > 6 ? 1.5 : 3));
    // kaçan, ihbar eden
    for (const m of O.crew.slice()) if (m.loy < 14 && m.st === 'camp' && chance(0.35)) { O.crew.splice(O.crew.indexOf(m), 1); for (const e of this.ents) if (e.gm === m.id) e.remove = true; if (chance(0.4)) { O.heat = Math.min(100, O.heat + 38); const v = Math.round(O.purse * 0.5); O.purse -= v; UI.toast(Tr('İhanet'), Tr`${m.name} kasadan ${fmtMoney(v)} alıp şerife gitti.`, 'wanted'); } else UI.feed(Tr`${m.name} gece atını alıp gitmiş.`, 'warn'); }
    if (O.job && !O.job.done && D > O.job.u + 3) { O.job = null; UI.feed(Tr('Çetenin işi kaçtı, vakti geçti.'), 'warn'); }
    if (O.heat >= 55 && chance(0.16)) this.gangRaid(); else if (hq) for (const i in S.rel) if (S.rel[i] <= -30 && this.gangPoi(i) && !this.gangPoi(i).gone && chance(0.05)) { this.gangRival(+i); break; }
    if (n < this.gangMax() && chance(0.09)) this.mailPut('s_join', { q: rndi(0, 2), n: randomName('m'), sd: rndi(1, 1e9) }, { delay: rndi(60, 900) });
  },
  /* adam yolla: ids, iş; bir iki gün */
  gangSend(ids, k) { const O = this.gang.own, L = ids.map(id => O.crew.find(m => m.id === id)).filter(m => m && m.st === 'camp'); if (!L.length) return false; const D = GANG_JOB[k], sk = L.reduce((a, m) => a + m.sk, 0) / L.length, p = clamp(0.36 + sk * 0.09 + (L.length - 1) * 0.08 + (O.up.cephane ? 0.08 : 0) - D.diff, 0.08, 0.93), d = this.day + (O.up.atlar ? 1 : rndi(1, 2)); for (const m of L) { m.st = 'job'; for (const e of this.ents) if (e.gm === m.id) { e.gc = undefined; e.gm = undefined; e.state = 'walk'; e.goHome = true; e.t = 20; } } O.out.push({ ids: L.map(m => m.id), k, d, p, v: Math.round(rnd(D.pay[0], D.pay[1]) * (0.6 + 0.35 * L.length) * this.priceMul(true)) }); this.addHonor(-1); UI.feed(Tr`${L.map(m => m.name.split(' ')[0]).join(', ')} yola çıktı.`); return true; },
  gangChance(ids, k) { const O = this.gang.own, L = ids.map(id => O.crew.find(m => m.id === id)).filter(Boolean); if (!L.length) return 0; return clamp(0.36 + L.reduce((a, m) => a + m.sk, 0) / L.length * 0.09 + (L.length - 1) * 0.08 + (O.up.cephane ? 0.08 : 0) - GANG_JOB[k].diff, 0.08, 0.93); },
  gangReturn(R) {
    const O = this.gang.own, L = R.ids.map(id => O.crew.find(m => m.id === id)).filter(Boolean), D = GANG_JOB[R.k], ok = chance(R.p), N = GANG_JOBN()[R.k]; if (!L.length) return; for (const m of L) { m.st = 'camp'; if (chance(0.3)) m.sk = Math.min(5, m.sk + 1); } O.heat = Math.min(100, O.heat + D.heat * (ok ? 0.7 : 1));
    if (ok) { this.gangSplit(R.v); UI.toast(Tr`${N}: Döndüler`, Tr`${L.map(m => m.name.split(' ')[0]).join(', ')} ${fmtMoney(R.v)} ile geldi.`, 'ok'); } else { const m = pick(L), r = Math.random(); if (r < 0.45) { m.st = 'hurt'; m.u = this.day + 3; UI.toast(Tr`${N}: Olmadı`, Tr`${m.name} yaralı döndü.`, 'warn'); } else if (r < 0.88) { m.st = 'jail'; m.u = this.day + GANG.CAUGHT; UI.toast(Tr`${N}: Olmadı`, Tr`${m.name} yakalandı. Kefaleti ${fmtMoney(GANG.BAIL)}.`, 'warn'); } else { O.crew.splice(O.crew.indexOf(m), 1); for (const q of O.crew) q.loy = Math.max(0, q.loy - 10); UI.toast(Tr`${N}: Olmadı`, Tr`${m.name} dönmedi.`, 'warn'); } }
  },
  /* pay: eq yarısı kasaya, me çoğu sana, they çoğu adamlara */
  gangSplit(v) { const O = this.gang.own, P = this.player, [me, kasa, loy] = { eq: [0.3, 0.4, 3], me: [0.7, 0.2, -4], they: [0.12, 0.28, 8] }[O.pol], a = Math.round(v * me * 100) / 100; P.money += a; this.stat('earned', a); O.purse = Math.round((O.purse + v * kasa) * 100) / 100; for (const m of O.crew) m.loy = clamp(m.loy + loy, 0, 100); Audio_.ui('cash'); return a; },
  gangOwnPaid() { const O = this.gang.own, J = O.job; if (!J || !J.done) return; const w = this.guards.filter(g => g.crew && !g.tmp).length, v = Math.round(J.pay * (0.8 + w * 0.15)), a = this.gangSplit(v); O.job = null; O.heat = Math.min(100, O.heat + GANG_JOB[J.k].heat); this.stat('gangJobs', 1); for (const m of O.crew) if (m.st === 'with' && chance(0.4)) m.sk = Math.min(5, m.sk + 1); UI.toast(Tr('Pay Bölündü'), Tr`İşten ${fmtMoney(v)} çıktı, sana ${fmtMoney(a)} düştü.`, 'ok'); },
  gangBail(m) { if (m.st !== 'jail' || !this.spend(GANG.BAIL)) return; m.st = 'camp'; m.loy = Math.min(100, m.loy + 25); UI.feed(Tr`${m.name} serbest. Bunu unutmaz.`); },
  gangUpgrade(k) { const O = this.gang.own, [p, mx] = GANG.UP[k], c = Math.round(p * (1 + (O.up[k] || 0) * 0.5)); if ((O.up[k] || 0) >= mx) return false; if (O.purse >= c) O.purse -= c; else if (!this.spend(c)) return false; O.up[k] = (O.up[k] || 0) + 1; Audio_.ui('ok'); return true; },
  gangEnd() { const S = this.gang, O = S.own; if (!O) return; for (const m of O.crew.slice()) if (m.st === 'with') this.gangBack(m); for (const e of this.ents) if (e.gc === 'own') e.remove = true; this.player.money += O.purse; S.own = null; UI.toast(O.n, Tr('Çete dağıldı. Herkes kendi yoluna gitti.'), 'biz'); },
  /* kanun baskını: kamptaysan çatışma, uzaktaysan kayıp */
  gangRaid() {
    const O = this.gang.own, H = this.gangHQ(), P = this.player; O.heat = Math.max(0, O.heat - 40); if (H && dist2(P.x, P.y, H.x, H.y) < 900 * 900) { this.law.level = Math.max(this.law.level, 2); this.law.resist = true; this.law.lastX = H.x; this.law.lastY = H.y; this.law.spawnT = 3; this.law.unseen = 0; this.lawAdd('assaultLaw', 4); UI.toast(Tr('Baskın!'), Tr('Kanun adamları kampın yolunu bulmuş.'), 'wanted'); return; }
    const L = O.crew.filter(m => m.st === 'camp'), sv = O.up.gozcu ? 0.25 : 0.6; let k = 0; for (const m of L) if (chance(sv * 0.5)) { m.st = 'jail'; m.u = this.day + GANG.CAUGHT; k++; } const v = Math.round(O.purse * (O.up.gozcu ? 0.15 : 0.4)); O.purse -= v; UI.toast(Tr('Kampa Baskın'), k ? Tr`${k} adamın yakalandı, kasadan ${fmtMoney(v)} gitti.` : Tr`Gözcü erken gördü. Kasadan ${fmtMoney(v)} gitti.`, 'wanted');
  },
  /* rakip çete */
  gangRival(i) {
    const O = this.gang.own, H = this.gangHQ(), P = this.player, N = this.gangN(i); if (dist2(P.x, P.y, H.x, H.y) < 700 * 700) { for (let k = 0; k < 3; k++) { const s = this.findSpawnPos(H.x, H.y, 220, 360); if (!s) continue; const e = new NPC(s[0], s[1], 'bandit', { hostile: true, money: rnd(3, 10), weapon: pick(['cattleman', 'repeater']), home: { x: H.x, y: H.y, r: 60 } }); e.aggro = true; this.addEnt(e); } UI.toast(Tr('Kampa Saldırı'), N, 'wanted'); return; }
    const L = O.crew.filter(m => m.st === 'camp'), us = L.reduce((a, m) => a + m.sk, 0) + (O.up.cephane ? 3 : 0), win = us >= 6 || chance(us / 8); if (win) { this.gangRel(i, 12); UI.feed(Tr`${N} kampına saldırdı, adamların püskürttü.`); } else { const v = Math.round(O.purse * 0.35), m = L.length && pick(L); O.purse -= v; if (m) { m.st = 'hurt'; m.u = this.day + 3; } UI.toast(Tr('Kampa Saldırı'), Tr`${N} kasadan ${fmtMoney(v)} aldı.`, 'warn'); }
  },
};
Object.assign(LETTERS, {
  s_join: { w: 0, hi: 'inst', who: (c) => c.n, x: (c) => [[Tr('Adınızı saloonda duydum, yüksek sesle söylemediler, o yüzden kulak verdim. Çiftlikte üç yıl çalıştım, çiftlik satıldı. Ata binerim, soru sormam. Yeriniz varsa haber edin.'), Tr('Ordudan ayrıldım, nasıl ayrıldığımı sormazsanız sevinirim. Silah temizlemeyi, yürümeyi ve beklemeyi bilirim. Üçünü de iyi yaparım. Kampınız olduğunu söylediler.'), Tr('Kardeşim geçen ay sizin yüzünüzden soyuldu, bana anlattı. "Kibardılar" dedi. Benim de paraya ihtiyacım var ve kibar biriyim. Bu mektubu ciddi yazıyorum.')][c.q || 0]], acts: (c) => { const O = G.gang && G.gang.own; return O ? [{ t: Tr('"Kampa Gel"'), can: () => O.crew.length < G.gangMax(), go: () => { O.crew.push(G.gangMate({ name: c.n, seed: c.sd, sex: 'm', loy: 58 })); UI.feed(Tr`${c.n} kampın yolunu tuttu.`); } }, { t: Tr('"Yer Yok"'), ...OK('', {}) }] : []; } },
});
/* ---------------- ekranlar ---------------- */
const GangUI = {
  /* HUD'da süren iş: saatin altında silik tek satır (ad, kaçı bitti, kalan gün). İş alınınca, ilerleyince, bitince ve yerine
     yaklaşınca parlayıp ne yapılacağını söyler, sonra yine solar. Geniş Radar tuşu ya da telefonda dokunmak da parlatır.
     İş bitene ya da bırakılana dek orada kalır; ayrıntısı Günlük → İşler'dedir. */
  gangHud() {
    const el = this.cache.gjob || (this.cache.gjob = $('#hud-job')); if (!el) return; if (!el._tap) { el._tap = 1; el.addEventListener('click', () => { if (G.state === 'play') { el._t = 7; Audio_.ui('move'); } }); }
    const L = G.state === 'play' || G.state === 'dead' ? G.gangJobs() : [], P = G.player, N = L.length && GANG_JOBN(), lit = (n) => { el._t = Math.max(el._t || 0, n); }; let h = '', k = '';
    for (const J of L) {
      const p = G.gangJobAt(J), near = p && dist2(P.x, P.y, p.x, p.y) < 760 * 760; k += J.k + J.pay + ':' + J.n + (J.done ? 'b' : '') + '|'; if (near && el._near !== J) lit(6); if (near) el._near = J; else if (el._near === J && p && dist2(P.x, P.y, p.x, p.y) > 1100 * 1100) el._near = null;
      h += `<div class="hj${J.done ? ' done' : J.u <= G.day ? ' late' : ''}"><p><b>${J.done ? Tr('İş Tamam') : N[J.k]}</b>${J.need > 1 && !J.done ? `<em>${J.n}/${J.need}</em>` : ''}${J.done ? '' : `<i>${G.gangJobLeft(J)}</i>`}</p><div class="hj-x">${escapeHtml(G.gangJobNote(J).replace(/ \(\d+\/\d+\)$/, ''))}</div></div>`;
    }
    if (el._k !== k) { el._k = k; if (k) lit(8); } if (el._t > 0) el._t -= 0.1;   // hudUpdate saniyede 10 kez
    if (el._h !== h) { el._h = h; el.innerHTML = h; el.classList.toggle('hidden', !h); } const on = !!h && (el._t > 0 || this.hudX > 0); if (el._on !== on) { el._on = on; el.classList.toggle('lit', on); }
  },
  gangSide(m) { const T = GUARD_TRAITS[m.tr], S = { camp: Tr('kampta'), with: Tr('yanında'), job: Tr('işte'), hurt: Tr('yaralı'), jail: Tr('hapiste') }[m.st]; return `<div class="mg-card"><img src="${this.gangFacePic(m)}" alt=""><div><b>${escapeHtml(m.name)}</b><small>${T.n} · ${S || ''}</small><small>${Tr('Ustalık')} ${'★'.repeat(m.sk)}${'☆'.repeat(5 - m.sk)}</small><div class="mg-bar"><i style="left:${clamp(m.loy, 2, 98)}%"></i></div><em>${m.loy >= 70 ? Tr('sadık') : m.loy >= 40 ? Tr('memnun') : m.loy >= 20 ? Tr('huzursuz') : Tr('gitmeyi düşünüyor')}</em></div></div>`; },
  gangFacePic(m) { const C = this._gfp || (this._gfp = {}); return C[m.id + m.name] || (C[m.id + m.name] = this.facePic(m.look, 36)); },
  /* kendi çeten */
  openGang() {
    const O = G.gang.own; if (!O) return this.openGangFound(); const N = GANG_JOBN(), P_ = GANG_POL();
    this.menu({
      title: escapeHtml(O.n), wallet: true, cls: 'post gangmenu', side: (it) => it.sideHtml || '', sub: () => Tr`Kasa ${fmtMoney(O.purse)} · ${O.crew.length}/${G.gangMax()} adam${O.heat >= 55 ? ' · ' + Tr('aranıyor') : O.heat >= 25 ? ' · ' + Tr('konuşuluyor') : ''}`, build: () => {
        const it = []; if (O.job) it.push({ icon: '🎯', label: O.job.done ? Tr('Payı Böl') : N[O.job.k], right: O.job.done ? '' : Tr('Haritada Göster'), cls: O.job.done ? 'pref' : '', sideHtml: `<div class="ps-e">${G.gangJobText(O.job)}</div>`, fn: () => { if (O.job.done) { const H = G.gangHQ(); if (H && dist2(G.player.x, G.player.y, H.x, H.y) > 300 * 300) { this.feed(Tr('Payı kampta böl.'), 'warn'); return; } G.gangOwnPaid(); } else { G.gangJobGo(O.job); this.closeAll(); } } }, ...(O.job.done ? [] : [{ label: Tr('İşten Vazgeç'), cls: 'dim', fn: () => { O.job = null; } }]));
        else it.push({ icon: '🎯', label: Tr('İşe Çık'), sideHtml: `<div class="ps-e">${Tr('Yanındaki adamlarla kendin yaparsın. Kaç kişi giderseniz pay o kadar büyür.')}</div>`, fn: () => this.openGangJob() });
        it.push({ icon: '🐎', label: Tr('Adam Yolla'), right: O.out.length ? Tr`${O.out.length} iş sürüyor` : '', sideHtml: `<div class="ps-e">${Tr('Bir iki günde dönerler. Yakalanan ya da yaralanan olabilir.')}</div>`, fn: () => this.openGangSend() });
        it.push({ header: Tr('Adamların') }); if (!O.crew.length) it.push({ html: `<p class="dim">${Tr('Henüz kimse yok. Saloonlarda sor, bağladığın haydutlara teklif et.')}</p>` });
        for (const m of O.crew) it.push({ label: `${escapeHtml(m.name)} <span class="dim">— ${GUARD_TRAITS[m.tr].n}</span>`, right: m.st === 'camp' ? Tr('Yanına Al') : m.st === 'with' ? Tr('Kampa Yolla') : m.st === 'jail' ? Tr`Kefalet ${fmtMoney(GANG.BAIL)}` : m.st === 'hurt' ? Tr('yaralı') : Tr('işte'), sideHtml: this.gangSide(m), fn: () => { if (m.st === 'camp') { const H = G.gangHQ(); if (!H || dist2(G.player.x, G.player.y, H.x, H.y) > 700 * 700) { this.feed(Tr('Adamını kamptan alabilirsin.'), 'warn'); return; } G.gangTake(m); } else if (m.st === 'with') G.gangBack(m); else if (m.st === 'jail') G.gangBail(m); } });
        it.push({ header: Tr('Yönetim') }, { icon: '⚖', label: Tr('Paylaşım'), right: P_[O.pol][0], sideHtml: `<div class="ps-e">${P_[O.pol][1]}</div>`, fn: () => { O.pol = { eq: 'they', they: 'me', me: 'eq' }[O.pol]; } }, { icon: '⛺', label: Tr('Kampı Geliştir'), fn: () => this.openGangUp() });
        for (const v of [10, 50]) it.push({ icon: '💵', label: Tr`Kasaya ${fmtMoney(v)} Koy`, disabled: G.player.money < v, why: Tr('Yeterli paran yok.'), fn: () => { if (G.spend(v)) O.purse += v; } }); it.push({ icon: '💵', label: Tr('Kasadan Al'), right: fmtMoney(Math.min(20, O.purse)), disabled: O.purse < 1, why: Tr('Kasa boş.'), fn: () => { const v = Math.min(20, O.purse); O.purse = Math.round((O.purse - v) * 100) / 100; G.player.money += v; for (const m of O.crew) m.loy = Math.max(0, m.loy - 1.5); } });
        it.push({ label: Tr('Çeteyi Dağıt'), cls: 'danger', fn: () => this.confirm(Tr('Çeteyi Dağıt'), Tr('Herkes kendi yoluna gider. Kasa sana kalır.'), () => { G.gangEnd(); this.closeAll(); }) }); return it;
      },
    });
  },
  openGangJob() { const O = G.gang.own, H = G.gangHQ() || G.player, N = GANG_JOBN(), L = Object.keys(GANG_JOB).map(k => G.gangJob(k, H)).filter(Boolean); this.menu({ title: Tr('İşe Çık'), cls: 'post', side: (it) => it.sideHtml || '', build: () => L.map(J => ({ label: N[J.k], right: '~' + fmtMoney(J.pay), sideHtml: `<div class="ps-e">${G.gangJobText(J)}</div>`, fn: () => { O.job = J; G.gangJobGo(J); this.closeAll(); this.toast(N[J.k], G.gangJobText(J), 'biz'); } })) }); },
  openGangSend() {
    const O = G.gang.own, N = GANG_JOBN(), S = { ids: [], k: 'mug' }, K = Object.keys(GANG_JOB); this.menu({ title: Tr('Adam Yolla'), cls: 'post', side: (it) => it.sideHtml || '', sub: () => (S.ids.length ? Tr`${N[S.k]}: şans %${Math.round(G.gangChance(S.ids, S.k) * 100)}` : Tr('Kim gidecek?')), build: () => {
      const it = [{ icon: '🎯', label: Tr('İş'), right: N[S.k], fn: () => { S.k = K[(K.indexOf(S.k) + 1) % K.length]; } }], L = O.crew.filter(m => m.st === 'camp'); if (!L.length) it.push({ html: `<p class="dim">${Tr('Kampta boşta adamın yok.')}</p>` }); for (const m of L) it.push({ label: escapeHtml(m.name), right: S.ids.includes(m.id) ? '✔' : '', sideHtml: this.gangSide(m), fn: () => { if (S.ids.includes(m.id)) S.ids = S.ids.filter(q => q !== m.id); else if (S.ids.length < 4) S.ids.push(m.id); } }); it.push({ icon: '🐎', label: Tr('Yola Çıkar'), cls: S.ids.length ? 'pref' : '', disabled: !S.ids.length, why: Tr('Kim gidecek?'), fn: () => { if (G.gangSend(S.ids, S.k)) this.pop(); } }); return it;
    } });
  },
  openGangUp() { const O = G.gang.own, U = GANG_UPN(); this.menu({ title: Tr('Kampı Geliştir'), wallet: true, cls: 'post', side: (it) => it.sideHtml || '', sub: () => Tr`Kasa ${fmtMoney(O.purse)}`, build: () => Object.keys(GANG.UP).map(k => { const [p, mx] = GANG.UP[k], n = O.up[k] || 0, c = Math.round(p * (1 + n * 0.5)); return { label: U[k][0] + (mx > 1 ? ` (${n}/${mx})` : ''), right: n >= mx ? Tr('Var') : fmtMoney(c), sideHtml: `<div class="ps-e">${U[k][1]}</div>`, disabled: n >= mx || O.purse < c && G.player.money < c, why: n >= mx ? Tr('Zaten var.') : Tr('Yeterli paran yok.'), fn: () => G.gangUpgrade(k) }; }) }); },
  /* çete kur: ad seç */
  openGangFound() {
    const why = G.gangWhy(); if (why) { this.feed(why, 'warn'); return; } const S = { L: null }, mix = () => GANG_NAMES().sort(() => Math.random() - 0.5).slice(0, 5), sn = G.player.name.split(' ').slice(-1)[0]; S.L = mix();
    this.menu({ title: Tr('Çete Kur'), wallet: true, cls: 'small', sub: () => Tr`Masrafı ${fmtMoney(GANG.FOUND)}. Adı ne olsun?`, build: () => [{ label: Tr`${sn} Çetesi`, fn: () => { if (G.gangFound(Tr`${sn} Çetesi`)) this.closeAll(); } }, ...S.L.map(n => ({ label: n, fn: () => { if (G.gangFound(n)) this.closeAll(); } })), { label: Tr('Başka Adlar'), cls: 'dim', fn: () => { S.L = mix(); } }] });
  },
  /* saloon: haber yolla, adam topla */
  gangSaloon(b) { const S = G.gang; if (!S) return []; if (S.own) return [{ icon: '🤠', label: Tr('Çetene Adam Topla'), right: `${S.own.crew.length}/${G.gangMax()}`, fn: () => this.openGangHire(b) }]; if (S.mem) return []; return [{ icon: '🤠', label: Tr('Çetelere Haber Yolla'), right: fmtMoney(2), fn: () => this.openGangAsk(b) }]; },
  openGangHire(b) { this.menu({ title: Tr('Çetene Adam Topla'), wallet: true, cls: 'post', side: (it) => it.sideHtml || '', sub: () => b.name, build: () => { const O = G.gang.own, L = G.gangCands(b); return L.length ? L.map(c => ({ label: `${escapeHtml(c.name)} <span class="dim">— ${GUARD_TRAITS[c.tr].n}</span>`, right: fmtMoney(c.p), sideHtml: `<div class="ps-t">${escapeHtml(c.name)}</div><div class="ps-e">${GUARD_TRAITS[c.tr].d}<br>${Tr('Ustalık')} ${'★'.repeat(c.sk)}</div>`, disabled: G.player.money < c.p || O.crew.length >= G.gangMax(), why: O.crew.length >= G.gangMax() ? Tr('Kampta yer yok. Yeni çadır gerek.') : Tr('Yeterli paran yok.'), fn: () => G.gangHire(c) })) : [{ html: `<p class="dim">${Tr('Bugün iş arayan yok.')}</p>` }]; } }); },
  openGangAsk(b) { const J = GANG_JOBN(); this.menu({ title: Tr('Çetelere Haber Yolla'), wallet: true, cls: 'post', side: (it) => it.sideHtml || '', sub: () => b.name, build: () => G.gangNear(b).map(i => ({ label: G.gangN(i), right: GANGS[i].lead, sideHtml: `<div class="ps-t">${G.gangN(i)}</div><div class="ps-e">${Tr`Reisi ${GANGS[i].lead}.`}<br>${Tr`En çok yaptıkları: ${J[GANGS[i].fav]}.`}${G.gangRel(i) <= -30 ? '<br>' + Tr('Seninle kan davaları var.') : ''}</div>`, disabled: G.player.money < 2, why: Tr('Yeterli paran yok.'), fn: () => { if (G.gangAsk(i)) this.closeAll(); } })) }); },
  /* şerif: üyesi olduğun çeteyi ele ver */
  gangSheriff() { const M = G.gang && G.gang.mem; return M && !M.test ? [{ icon: '🤐', label: Tr`${G.gangN(M.g)}: İhbar Et`, right: fmtMoney(30 + Math.round(M.rep * 0.5)), fn: () => this.confirm(Tr('İhbar Et'), Tr('Kampı basılır, çete seni affetmez.'), () => { G.gangInform(); this.closeAll(); }) }] : []; },
};
Object.assign(UI, GangUI);
