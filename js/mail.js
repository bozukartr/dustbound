'use strict';
/* ==========================================================
   FRONTIER'S END — posta ve telgraf (G nesnesine eklenir)
   Gelen: her gün js/mail_text.js türlerinden uygun olanlar seçilir,
   postaneye düşer (postanesi olmayan kasabada bakkala). Kasabaya
   girince haber verilir; telgrafı kasabada çırak koşturup getirir;
   kendi evinde uyanınca kapının altından atılmıştır. Cevap mektubun
   altındaki seçeneklerle verilir, ardından yenisi gelebilir.
   Giden: patronlara, tanıdıklara, dükkânlarına, gazeteye, şerife;
   telgraf saatler, mektup bir iki gün sonra cevaplanır. Katalogdan
   ısmarlanan eşya paketle gelir.
   Kayıt: { in: [{ k tür, c bağlam, v çeşit, at varış, st 0 yolda ya
   da postanede, 1 alındı, 2 okundu, a cevap }], out, cd, seq }
   ========================================================== */
const MAIL = { STAMP: 0.02, WIRE: 0.35, KEEP: 40, WAIT: 12, FOLK: 0.55, MAG: [0, 0.4, 0.55, 0.65] };
/* katalogda bulunanlar; fiyat üstüne posta payı */
const CATALOG = ['binoculars', 'lighter', 'harmonica', 'pocket_watch', 'fishing_rod', 'gold_pan', 'horse_tonic', 'health_cure', 'fine_coffee', 'chocolate', 'perfume', 'necklace', 'tie_bow', 'tie_string', 'hat_top', 'hat_floral', 'coat_brocade', 'mask_silk'];
const CATALOG_X = ['harmonica', 'soap_bar', 'candy', 'mask_stitch', 'hat_straw', 'old_coin', 'snake_oil', 'gold_ring', 'horseshoe', 'feather', 'tie_bow', 'pocket_watch'];
/* hediye olabilecekler */
const MAIL_MONTHS = () => [Tr('Mart'), Tr('Nisan'), Tr('Mayıs'), Tr('Haziran'), Tr('Temmuz'), Tr('Ağustos'), Tr('Eylül'), Tr('Ekim'), Tr('Kasım'), Tr('Aralık'), Tr('Ocak'), Tr('Şubat')];   // yıl ilkbaharla başlar
const MAIL_GIFTS = ['cognac', 'champagne', 'whiskey', 'beer', 'cigar', 'tobacco', 'fine_coffee', 'coffee', 'chocolate', 'pastry', 'pie', 'cheese', 'candy', 'perfume', 'pocket_watch', 'necklace', 'gold_ring', 'oysters', 'wildflower', 'peaches'];

const MailSystems = {
  mailInit() { this.mail = { in: [], out: [], cd: {}, seq: 0 }; this._post = null; },
  saveMail() { return { mail: this.mail, mags: this.saveMags(), meet: this.saveMeet() }; },
  loadMail(d) {
    this.mailInit(); this.loadMags(d && d.mags); this.loadMeet(d && d.meet); const M = d && d.mail; if (!M || typeof M !== 'object') return; const A = this.mail;
    A.in = (Array.isArray(M.in) ? M.in : []).filter(e => e && LETTERS[e.k] && isFinite(e.at)); A.out = (Array.isArray(M.out) ? M.out : []).filter(o => o && o.k && isFinite(o.at)); A.cd = M.cd || {}; A.seq = M.seq | 0;
  },
  /* postanın verildiği yer: postane, yoksa bakkal */
  mailAt(b) { if (!b || !b.town) return false; if (b.type === 'post') return true; const t = this.bizTown(b.town); return b.type === 'general' && !!t && !t.buildings.some(q => q.type === 'post' && !q.shut); },
  /* yazışılabilecek kasabalılar: tanıştıkların, yakınlığa göre */
  mailFolk(op = 0, max = 40) {
    const L = []; for (const t of this.world.towns) { if (t.ghost || !this.visited.has(t.id)) continue; for (const r of this.residents(t)) { if (r.dead || r.temp || r.occ === 'baby' || !this.resMem || !this.resMem[r.id]) continue; const o = this.opOf(r); if (o >= op) L.push({ r, t, o }); } }
    return L.sort((a, b) => b.o - a.o).slice(0, max);
  },
  mailOp(c, v) { const t = this.world.towns.find(q => q.id === c.t), r = t && c.r !== undefined && this.residents(t).find(q => q.id === c.r); if (r) { const m = this.mem(r); m.op = clamp((m.op || 0) + v, -100, 100); } },

  /* ---------------- gelen ---------------- */
  /* o: { delay dakika, tel } */
  mailPut(k, c = {}, o = {}) {
    if (!LETTERS[k] || !this.mail) return null; const M = this.mail, e = { i: ++M.seq, k, c: Object.assign({}, c), v: Math.floor(Math.random() * 997), at: this.clock + (o.delay === undefined ? 30 : o.delay), st: 0 }; if (e.c.s === undefined) e.c.s = M.seq;
    if (!this.mailDress(e, o)) return null; if (LETTERS[k].tel || o.tel) e.tel = 1; M.in.push(e); M.cd[k] = this.day;
    const old = M.in.filter(q => q.st === 2); while (M.in.length > MAIL.KEEP && old.length) M.in.splice(M.in.indexOf(old.shift()), 1); return e;
  },
  /* mektuba yazıldığı andaki gerçekler: tarih, kasabada olanlar, sıradaki günlük hayat parçası (tekrar etmesin). Ölüden mektup gelmez */
  mailDress(e, o) {
    const L = LETTERS[e.k], c = e.c, boss = /^[ma]/.test(e.k) && MAGNATES[c.m]; if (boss) { const s = this.magS(c.m); if (s.dead) return false; c.rr = Math.round(s.r); if (L.life) c.q = this.mailBag('L' + c.m, MAG_LIFE[c.m]().length); }
    if (c.r !== undefined) { const t = this.world.towns.find(q => q.id === c.t), r = t && this.residents(t).find(q => q.id === c.r); if (r && r.dead) return false; }
    if (L.bag) { const kid = c.o === 'kid' || c.o === 'newsboy', g = kid ? 'kid' : FOLK_LIFE[c.o] && chance(0.62) ? c.o : 'any'; c.g = g; c.q = this.mailBag('F' + g, FOLK_LIFE[g]().length); }
    if (L.nw && c.o !== 'kid' && c.o !== 'newsboy' && chance(0.8)) { const N = this.mailNews(c); if (N) c.nw = N; }
    const y = 365 / this.dpy; c.dt = (((this.yearDay() + this.hour / 24 + (o.delay || 0) / 1440) * y - rnd(5, 13)) % 365 + 365) % 365; return true;
  },
  mailBag(k, n) { const B = this.mail.bag || (this.mail.bag = {}); if (B[k] === undefined) B[k] = rndi(0, n - 1); return B[k]++ % n; },
  /* yazanın kasabasında gerçekten olan bir şey (js/gossip.js), pazar, ailesi, dükkânın ya da mevsim */
  mailNews(c) {
    const t = this.world.towns.find(q => q.id === c.t); if (!t) return null; const M = this.mail, L = [], old = M.nwl || (M.nwl = []), put = (N, w) => { if (N.v !== c.n && !old.includes(N.k + (N.v || N.g || N.i || ''))) L.push([N, w]); };
    for (const R of this.rum || []) {
      if (!R.tw || !R.tw[t.id]) continue; const far = R.src !== t.id, N = { k: R.k, v: R.v, s: this.rumSrc(R) }; if (far) N.far = 1;
      if (R.k === 'nc') { const q = R.n || {}; if (far) continue; N.k = q.k === 'murder' ? (q.h ? 'lost' : 'murder') : { arson: 'arson', horse: 'horse', rob: 'mug' }[q.k] || 'theft'; if (q.nm) N.w = q.nm; } else if (typeof R.n === 'string') N.n = R.n;
      if (R.k === 'kill' || R.k === 'rob') { if (far) continue; if (R.who) N.k += 'u'; } if (far && !['fire', 'help', 'race', 'rich', 'bounty'].includes(R.k)) continue; put(N, far ? 2 : 6);
    }
    for (const n of (this.firm && this.firm.news) || []) if (GOODS[n.g]) put({ k: n.k > 1 ? 'up' : 'down', g: n.g }, 2.5);
    const r = c.r !== undefined && this.residents(t).find(q => q.id === c.r); if (r && this.kinOf) for (const q of this.kinOf(r)) if (q.k === 'es') put({ k: 'es', v: q.r.name.split(' ')[0] }, 3); else if (q.k === 'evlat' && (OCCS[q.r.occ] || {}).kid && q.r.occ !== 'baby') put({ k: 'evlat', v: q.r.name.split(' ')[0] }, 2);
    for (const z of this.biz) if (!z.site && z.rat && this.bizTown(z.town) === t) put({ k: z.rat >= 3.4 ? 'shop' : 'shopbad', v: this.bizName(z) }, z.rat >= 3.4 || z.rat < 2.6 ? 3 : 0.5);
    if (this.law.bounty > 5) put({ k: 'wanted' }, 2.5); put({ k: 'se', s: this.season, i: rndi(0, 2) }, 3); if (!L.length) return null;
    let s = L.reduce((a, q) => a + q[1], 0) * Math.random(), N = L[L.length - 1][0]; for (const q of L) if ((s -= q[1]) <= 0) { N = q[0]; break; } old.push(N.k + (N.v || N.g || N.i || '')); if (old.length > 14) old.shift(); return N;
  },
  mailDate(c) { if (c.dt === undefined) return ''; const D = [31, 30, 31, 30, 31, 31, 30, 31, 30, 31, 31, 28]; let d = Math.floor(c.dt), m = 0; while (m < 11 && d >= D[m]) d -= D[m++]; const id = c.m && MAGNATES[c.m] ? MAGNATES[c.m].town : c.t, t = this.world.towns.find(q => q.id === id); return t ? Tr`@mektup|${t.n}, ${d + 1} ${MAIL_MONTHS()[m]}` : ''; },
  mailWaiting() { return this.mail ? this.mail.in.filter(e => e.st === 0 && e.at <= this.clock) : []; },
  mailUnread() { return this.mail ? this.mail.in.filter(e => e.st === 1) : []; },
  /* metin her açılışta yeniden kurulur: dil değişse de doğru dilde görünür */
  mailView(e) {
    const L = LETTERS[e.k], c = e.c; try {
      const X = L.x(c).filter(Boolean), A = L.acts ? L.acts(c) : [], acts = e.a === undefined ? A.map((a, i) => Object.assign({ i }, a)).filter(a => !a.if || a.if()) : [], main = X[e.v % X.length].split('\n'), v = { who: L.who(c), x: main, pre: main[0], acts, tel: !!e.tel, day: Math.floor(e.at / 1440) };
      const said = e.a !== undefined && A[e.a]; if (said && said.t[0] === '"') v.ans = said.t; if (v.tel || L.bare) return v;
      const boss = /^[ma]/.test(e.k), T = boss ? MAGNATES[c.m].tr : '', kid = !boss && (c.o === 'kid' || c.o === 'newsboy'), inst = L.hi === 'inst', S = (n) => hash2(e.v + 1, e.i || 1, n), one = (Q, n) => (Array.isArray(Q) ? Q[Math.floor(S(n) * Q.length) % Q.length] : Q), P = this.player, ad = P.name.split(' ')[0], hot = (c.rr || 0) >= 40, B = MAIL_BYE();
      v.date = this.mailDate(c); v.hi = inst ? Tr`Sayın ${P.name},` : kid ? Tr`Selam ${ad}!` : boss ? (T === 'warm' || hot && T !== 'hot' && T !== 'old' ? Tr`Sevgili ${ad},` : T === 'hot' ? Tr`${ad},` : T === 'old' ? Tr`Evladım ${ad},` : Tr`Sayın ${P.name},`) : [Tr`Sevgili ${ad},`, Tr`Sevgili ${ad},`, Tr`Selam ${ad},`][Math.floor(S(3) * 3) % 3];
      v.bye = boss ? B[T] : inst ? B.inst : kid ? B.kid : one(B.folk, 4); if (boss && !hot) v.co = this.magCo(c.m); if (L.plain || L.arc || inst) return v;
      const op = kid ? '' : L.re ? (boss ? MAIL_RE()[T] : one(MAIL_OPEN.re(), 5)) : one(MAIL_OPEN[boss ? T : 'folk'](), 5), nw = c.nw && one(mailFact(c.nw), 6), ask = kid || S(7) < 0.25 ? '' : one(MAIL_ASK[boss ? T : 'folk'](), 8), x = main.slice(); if (op) x[0] = op + ' ' + x[0]; if (nw) x.push(nw); if (ask) { if (x.length > 1) x[x.length - 1] += ' ' + ask; else x.push(ask); } v.x = x; if (!boss && !kid && S(9) < 0.17) v.ps = one(MAIL_PS(), 10); return v;
    }
    catch (x) { return { who: Tr('Okunmuyor'), x: [Tr('Mürekkep dağılmış.')], acts: [], tel: !!e.tel, day: this.day }; }
  },
  /* cevap: bedeli yetmezse olmaz */
  mailAct(e, a) {
    const f = a.fx || {}, P = this.player; if (e.a !== undefined) return false; if (a.can && !a.can()) { UI.feed(this.law.level > 0 ? Tr('Aranırken kimse sana tapu vermez.') : Tr('Yeterli paran yok.'), 'warn'); Audio_.ui('error'); return false; } if (f.m < 0 && P.money < -f.m) { UI.feed(Tr('Yeterli paran yok.'), 'warn'); Audio_.ui('error'); return false; }
    e.a = a.i; if (f.m < 0) P.money = Math.max(0, Math.round((P.money + f.m) * 100) / 100); else if (f.m > 0) { P.money += f.m; this.stats.earned += f.m; Audio_.ui('cash'); }
    if (f.r && e.c.m) this.magRel(e.c.m, f.r); if (f.met && e.c.m) this.magS(e.c.m).met = 1; if (f.ro && e.c.o) this.magRel(e.c.o, f.ro); if (f.rall) for (const id of this.magList()) this.magRel(id, f.rall);
    if (f.hon) this.addHonor(f.hon); if (f.op) this.mailOp(e.c, f.op); if (f.inf) this.fameUp(f.inf); if (f.mood) for (const z of this.biz) for (const s of z.staff || []) s.mood = clamp(s.mood + f.mood, 0, 100);
    if (f.it && ITEMS[f.it]) P.addItem(f.it, f.n || 1); if (a.go) a.go.call(this); if (a.say) UI.feed('✉️ ' + a.say); if (a.next && (a.nx === undefined || chance(a.nx))) this.mailPut(a.next, Object.assign({}, e.c, a.ctx || {}), { delay: Math.round((a.d || 3) * 1440 + rnd(-300, 300)) });
    if (e.k[0] === 'm' && !f.met && e.c.m) this.magS(e.c.m).met = 1; return true;
  },
  /* ün: gazete, kitap, bağış; haftalarca süren küçük nüfuz payı (js/influence.js) */
  fameUp(v) { const M = this.mags; M.fame = clamp((M.fame || 0) + v, 0, 20); },
  fame() { return this.mags ? Math.min(8, (this.mags.fame || 0) * 0.4) : 0; },

  /* günde bir: yeni mektuplar */
  mailDaily() {
    if (!this.mail) return; const M = this.mail, T = this.magTier(); if (this.mags.fame) this.mags.fame = Math.max(0, this.mags.fame - 0.35); this.magDaily();
    M.in = M.in.filter(e => e.st !== 0 || this.clock - e.at < 1440 * 30); if (this.mailWaiting().length >= MAIL.WAIT) return;
    const draw = (f) => {
      const L = []; let s = 0; for (const k in LETTERS) { const D = LETTERS[k]; if (!D.w || !f(k) || (D.tier || 0) > T || (D.once && M.cd[k] !== undefined) || (M.cd[k] !== undefined && this.day - M.cd[k] < (D.cd || 8))) continue; L.push([k, D.w]); s += D.w; }
      for (let n = 0; n < 5 && L.length; n++) { let r = Math.random() * s, i = 0; while (i < L.length - 1 && (r -= L[i][1]) > 0) i++; const [k, w] = L.splice(i, 1)[0]; s -= w; let c = null; try { c = LETTERS[k].ok ? LETTERS[k].ok() : {}; } catch (e) { c = null; } if (c) return this.mailPut(k, c, { delay: rndi(60, 1000) }); } return null;
    };
    if (chance(MAIL.FOLK)) draw(k => k[0] !== 'm'); if (T && chance(MAIL.MAG[T])) draw(k => k[0] === 'm');
  },
  /* saniyede bir (lifeTick) */
  mailTick() {
    const M = this.mail; if (!M || this.state !== 'play') return; this.meetTick(); this.outTick(); this.sucTick();
    for (let i = M.out.length - 1; i >= 0; i--) if (M.out[i].at <= this.clock) { const o = M.out.splice(i, 1)[0]; try { this.mailSent(o); } catch (e) { console.warn('posta', e); } }
    if (this._post) return; const P = this.player, t = this.world.townAt(P.x, P.y, 10); if (!t || t.ghost || !this.taleQuiet() || this.tk) return;
    const W = this.mailWaiting().filter(e => !e.told); if (!W.length) return; const tel = W.filter(e => e.tel);
    if (tel.length && !this.insideB && !P.riding && !P.carry && this.law.level === 0 && t.spawned) { if (this.postRun(tel)) return; }
    if (this.insideB && tel.length === W.length) return;   // telgraf varsa dışarı çıkınca çırak getirir
    for (const e of W) e.told = 1; const n = this.mailWaiting().length, b = t.buildings.find(q => this.mailAt(q)); UI.feed(n > 1 ? Tr`✉️ ${b ? b.name : t.n}: adına ${n} mektup bekliyor.` : Tr`✉️ ${b ? b.name : t.n}: adına bir mektup var.`);
  },
  /* evde uyanınca: kapının altından atılmış */
  mailHome() { const W = this.mailWaiting(); if (!W.length) return; for (const e of W) e.st = 1; UI.feed(W.length > 1 ? Tr`✉️ Kapının altından ${W.length} mektup atılmış. Günlükten okuyabilirsin.` : Tr('✉️ Kapının altından bir mektup atılmış. Günlükten okuyabilirsin.')); },

  /* ---------------- telgrafçı çırağı ---------------- */
  postRun(L) {
    const P = this.player, s = this.findSpawnPos(P.x, P.y, 190, 300); if (!s) return false; const e = new NPC(s[0], s[1], 'town', { state: 'static', money: 0.1 }); e.weapon = null; e.keep = true; e.look = Object.assign({}, e.look, { hat: 'flat', beard: 0, coat: '#3a4a5a' }); e.postie = 1; e.child = false; this.addEnt(e);
    for (const q of L) q.told = 1; this._post = { e, L, t: 0, g: null, say: 0 }; return true;
  },
  /* her kare: koşar, yetişince verir */
  postTick(dt) {
    const S = this._post; if (!S) return; const e = S.e, P = this.player; S.t += dt; if (e.remove || e.dead || e.bound || e.hostile) { this._post = null; return; }
    if (S.done) { if (S.t > 1.6 && !S.g2) { const a = Math.atan2(e.y - P.y, e.x - P.x); S.g2 = { x: e.x + Math.cos(a) * 260, y: e.y + Math.sin(a) * 260 }; } if (S.g2) this.routeFollow(e, S.g2, dt, 46); if (S.t > 9 && !this.onScreen(e.x, e.y, 20) || S.t > 24) { e.remove = true; this._post = null; } return; }
    if (S.t > 34 || P.riding && P.spd > 90 || this.insideB) { e.remove = !this.onScreen(e.x, e.y, 10); if (e.remove || S.t > 60) { e.remove = true; this._post = null; } if (S.t > 34 || this.insideB) return; }
    const d = dist(e.x, e.y, P.x, P.y); if (d < 150 && !S.say) { S.say = 1; e.say(sayPick([Tr`Telgraf! ${P.name.split(' ')[0]} adına telgraf!`, Tr('Durun! Telgrafınız var!'), Tr('Sizi üç sokaktır kovalıyorum! Telgraf!')]), 2.4); }
    if (d < 21) { e.ang = Math.atan2(P.y - e.y, P.x - e.x); e.mv = 0; if (!this.taleQuiet() && UI.isModal()) return; for (const q of S.L) q.st = 1; S.done = 1; S.t = 0; e.say(sayPick([Tr('Buyurun. İmza istemez.'), Tr('Cevap varsa postanedeyim.'), Tr('Kötü haberse ben getirmedim.')]), 2.2); Audio_.play('paper', { vol: 0.7 }) || Audio_.ui('pick'); const L = S.L; setTimeout(() => { if (this.state === 'play' && !UI.isModal() && this.law.level === 0) UI.openLetters(L); }, 700); return; }
    if (!S.g || dist2(S.g.x, S.g.y, P.x, P.y) > 60 * 60) S.g = { x: P.x, y: P.y }; if (d < 90) { const a = Math.atan2(P.y - e.y, P.x - e.x); e.ang = turnTo(e.ang, a, dt * 6); e.walk(dt, 72); } else this.routeFollow(e, S.g, dt, 78);
  },

  /* ---------------- giden ---------------- */
  /* bir kişiye üç günde bir aynı şey yazılır */
  sentAgo(key) { const S = this.mail.snt || (this.mail.snt = {}); return S[key] === undefined ? 99 : this.day - S[key]; },
  mailSend(k, to, tel, d = {}) {
    const P = this.player, c = tel ? MAIL.WIRE : MAIL.STAMP; if (P.money < c) { UI.feed(Tr('Yeterli paran yok.'), 'warn'); return false; } P.money = Math.round((P.money - c) * 100) / 100; (this.mail.snt || (this.mail.snt = {}))[k + ':' + (to.m || to.r || '')] = this.day;
    this.mail.out.push(Object.assign({ k, to, tel: tel ? 1 : 0, at: this.clock + (tel ? rndi(25, 90) : rndi(900, 1900)) }, d)); Audio_.play(tel ? 'gun_dry' : 'paper', { vol: 0.5, rate: tel ? 2.2 : 1 }) || Audio_.ui('ok'); UI.feed(tel ? Tr('📨 Telgraf çekildi.') : Tr('✉️ Mektup postaya verildi.')); this.stat('mailSent', 1); return true;
  },
  /* patrona yazılabilecekler: { k, t, x: gidecek metin, if, why } */
  magMsgs(id) {
    const s = this.magS(id), T = this.magTier(), r = s.r, m = MAGNATES[id], L = [], P = this.player, put = (k, t, x, o = {}) => L.push(Object.assign({ k, t, x, why: this.sentAgo(k + ':' + id) < 3 ? Tr('Cevabını beklemeden bir daha yazma.') : '' }, o));
    const sen = 'warm hot old'.includes(m.tr), my = this.biz.find(z => !z.site), dk = my ? this.bizName(my) : '';
    if (!s.met) put('hello', Tr('Kendini Tanıt'), sen ? [dk ? Tr`Ben ${P.name}. ${dk} benim. Adını herkesten duydum, bir de kendim yazayım dedim. İyi komşu olalım isterim.` : Tr`Ben ${P.name}. Yolda, saloonda, istasyonda hep senin adını duyuyorum. Tanışalım istedim.`] : [dk ? Tr`Ben ${P.name}. ${dk} benim. Bu bölgede iş yapacaksam sizi tanımam gerektiğini söylediler. Kendimi tanıtmak istedim.` : Tr`Ben ${P.name}. Adınızı birkaç yerde duydum. Fırsat bulmuşken kendimi tanıtmak istedim.`]);
    else put('chat', Tr('Hâl Hatır Sor'), [...(sen ? [Tr('Epeydir haber alamadım, merak ettim. İşler nasıl, sen nasılsın? Buralarda değişen bir şey yok.'), Tr('Bugün yolda senin adamlardan birine rastladım, selam söyledi. Ben de yazayım dedim. İyisindir umarım.'), Tr('Bu hafta çok yoruldum, oturup kimseye yazamadım. İlk mektup senin. Ne var ne yok?')] : [Tr('Uzun zamandır yazışmadık. Umarım işleriniz yolundadır. Benim tarafta sakin bir hafta geçti.'), Tr('Gazetede adınızı gördüm, aklıma yazmak geldi. Sizin tarafta işler nasıl gidiyor?'), Tr('Özel bir sebebi yok, hatırınızı sormak istedim.')]), ...(dk ? [Tr`${dk} bu ara kalabalık, başımı kaşıyacak vaktim yok. Sizin tarafta durum nasıl?`] : [])]);
    if (T >= 2) put('meet', Tr('Görüşme İste'), sen ? [Tr('Seninle oturup konuşmak istiyorum. Yazıyla uzuyor. Yeri sen seç, ben gelirim.')] : [Tr('Sizinle yüz yüze görüşmek isterim. Yeri ve saati siz belirleyin, ben uyarım.')], this.meet ? { why: Tr('Zaten bir randevun var.') } : {});
    if (m.oil !== undefined && !this.truceOn(id) && (r < 0 || this.tycoon.oil.f.some(f => f.own === 'p'))) put('truce', Tr('Ateşkes Öner'), sen ? [Tr('Bu iş böyle gitmez. Benim adamlarım da korkuyor, seninkiler de. İki hafta kimse kimsenin kuyusuna yaklaşmasın. Ne dersin?')] : [Tr('İkimiz de yangına para veriyoruz. İki haftalık bir ateşkes öneriyorum. Uzatmak isterseniz sonra konuşuruz.')]);
    if (this.magHas(id) && !this.pactOn(this.secKey(id))) put('pact', Tr('Fiyat Anlaşması Öner'), sen ? [Tr('Sen indiriyorsun, ben indiriyorum, ikimiz de yoruluyoruz. Aynı fiyatı yazalım, müşteri kimi severse ona gitsin.')] : [Tr('Fiyatlarımızı birbirimize göre indirmekten ikimiz de zarar ediyoruz. Ortak bir liste üzerinde anlaşabilir miyiz?')]);
    put('gift', Tr('Hediye Yolla'), sen ? [Tr('Çarşıda görünce aklıma sen geldin. Küçük bir şey, güle güle kullan.')] : [Tr('Küçük bir hediye yolluyorum. Umarım beğenirsiniz.')], { gift: 1, letter: 1 });
    if (r >= 10) put('gossip', Tr('Ötekileri Sor'), sen ? [Tr('Sen herkesi tanırsın, ben daha yeniyim. Ötekilerden ne haber? Kiminle konuşurken dikkat edeyim?')] : [Tr('Öteki patronları benden iyi tanıyorsunuz. Bilmem gereken bir şey var mı?')], { letter: 1 });
    if (r < 0) put('sorry', Tr('Özür Dile'), sen ? [Tr('Olanları düşündüm. Haksızlık ettim, bunu başkasından duymanı istemedim, kendim yazıyorum. Kusura bakma.')] : [Tr('Aramızda olanlardan ötürü özür dilerim. Bunu yazmak bana kolay gelmedi, ama yazılması gerekiyordu.')]);
    put('threat', Tr('Gözdağı Ver'), sen ? [Tr('Bunu bir kere yazıyorum. Benim yerlerimden uzak dur. Adamlarını da uzak tut.')] : [Tr('Bir uyarı olarak yazıyorum. İşlerimden uzak durun. Bir dahaki sefere mektup yollamam.')]); return L;
  },
  /* gönderilen yerine ulaştı: sonuç ve cevap */
  mailSent(o) {
    const c = o.to, back = (k, x = {}) => this.mailPut(k, Object.assign({}, c, x), { tel: o.tel, delay: o.tel ? rndi(50, 200) : rndi(700, 1700) });
    if (c.m) {
      const id = c.m, m = MAGNATES[id], s = this.magS(id); if (!this.magOn(id)) return; const ch = this.skill('charisma') * 0.015;
      switch (o.k) {
        case 'hello': s.met = 1; this.magRel(id, { proud: 10, cold: 4, warm: 10, sly: 6, hot: 5, old: 11 }[m.tr]); return back('a_hello');
        case 'chat': this.magRel(id, m.tr === 'cold' ? 1.5 : 4); return back('a_hello');
        case 'meet': { if (this.meet || !chance(clamp(0.6 + s.r / 90 + ch, 0.08, 0.97))) return back('a_no'); this.meetSet({ k: 'one', who: [id] }); return this.meet && back('a_meet', this.meetWhen()); }
        case 'truce': { const ok = chance(clamp(0.5 + s.r / 130 + (this.tycoon.oil.f.find(f => f.own === m.oil) || {}).hurt / 160 + ch, 0.05, 0.95)); if (ok) { this.dealTruce(id); this.magRel(id, 8); } return back(ok ? 'a_yes' : 'a_dealno'); }
        case 'pact': { const ok = chance(clamp(0.4 + s.r / 90 + ch, 0.03, 0.92)); if (ok) { this.dealPact(this.secKey(id)); this.magRel(id, 6); } return back(ok ? 'a_yes' : 'a_dealno'); }
        case 'gift': { const ok = o.it === m.gift; this.magRel(id, ok ? 20 : Math.min(9, 2 + (ITEMS[o.it] ? ITEMS[o.it].p : 0))); return back('a_gift', { ok: ok ? 1 : 0 }); }
        case 'gossip': { const L = this.magList().filter(x => x !== id); if (!L.length) return; const x = pick(L); this.magS(x).gk = 1; this.magRel(id, 1); return back('a_gossip', { o: x, q: rndi(0, 3) }); }
        case 'sorry': { const ok = chance(clamp(0.62 + s.r / 200 + ch - (m.tr === 'proud' ? 0.15 : 0), 0.1, 0.95)); this.magRel(id, ok ? 16 : 4); return back('a_sorry', { ok: ok ? 1 : 0 }); }
        case 'threat': { const ok = chance(clamp(this.influence() / 140 + { proud: -0.2, cold: 0.05, warm: 0.12, sly: 0, hot: -0.22, old: -0.08 }[m.tr], 0.04, 0.8)); this.magRel(id, ok ? -10 : -20); this.addHonor(-1); if (ok) this.magYield(id); else if (m.oil !== undefined && chance(0.5)) this.sabD().rev.push({ d: this.day + rndi(2, 4), c: m.oil }); return back('a_threat', { ok: ok ? 1 : 0 }); }
      } return;
    }
    if (c.r !== undefined) switch (o.k) {
      case 'folk': this.mailOp(c, 5); return back('f_reply');
      case 'cash': this.mailOp(c, clamp(o.a * 2.5, 5, 25)); this.addHonor(o.a >= 5 ? 2 : 1); return back('f_thanks');
      case 'help': this.mailOp(c, -6); return back('f_help', { a: o.a });
    }
    if (o.k === 'slur') { const id = c.mm, bad = chance(0.28 - this.influence() / 600); if (!this.magOn(id)) return; if (bad) { const v = Math.min(this.player.money, 40); this.player.money -= v; this.magRel(id, -28); UI.toast(Tr('Hakaret Davası'), Tr`Haberin kaynağı ortaya çıktı. ${MAGNATES[id].n} davayı kazandı: ${fmtMoney(v)}.`, 'warn'); } else { this.magRel(id, -6); this.magYield(id); UI.feed(Tr`📰 Gazete ${MAGNATES[id].n} hakkında yazdı. Müşterisi azalıyor.`); } return; }
    if (o.k === 'tip') { const id = c.mm; if (!this.magOn(id)) return; if (chance(0.55)) { this.magYield(id); UI.feed(Tr`🤠 Kanun adamları ${MAGNATES[id].n} hesaplarına bakıyor.`); } else { UI.feed(Tr('🤠 İhbarın dosyada kaldı.')); if (chance(0.25)) { this.magRel(id, -22); UI.feed(Tr`${MAGNATES[id].n} ihbarı kimin yazdığını biliyor.`, 'warn'); } } }
  },
  /* patron geri adım atar: petrolcünün şirketi sarsılır, ötekinin bir dükkânı ucuza düşer */
  magYield(id) {
    const m = MAGNATES[id]; if (m.oil !== undefined) { for (const f of this.tycoon.oil.f) if (f.own === m.oil) f.hurt = (f.hurt || 0) + 16; return; }
    const L = this.world.buildings.filter(b => b.town && SECTORS[m.sec].types.includes(b.type) && this.bizOfferable(b)); if (L.length) { this.tycoon.dist[this.bKey(pick(L))] = { y: this.year }; this.secDirty(); }
  },
  bizWire(z) { const m = (z.staff || []).length ? Math.round(z.staff.reduce((a, s) => a + s.mood, 0) / z.staff.length) : null; return [Tr`KASADA ${fmtMoney(z.cash || 0)}`, z.rat ? Tr`MÜŞTERİ PUANI ${z.rat.toFixed(1)}` : '', m === null ? '' : m < 40 ? Tr('ÇALIŞANLAR HALİNDEN MEMNUN DEĞİL') : Tr('ÇALIŞANLAR İYİ'), z.ev && z.ev.length ? Tr('KARAR BEKLEYEN BİR KONU VAR UĞRARSANIZ İYİ OLUR') : Tr('BAŞKA HABER YOK')].filter(Boolean).join(' STOP '); },
  /* katalog */
  catPrice(i) { return Math.round(ITEMS[i].p * 1.2 * this.priceMul(true) * 20) / 20; },
  catOrder(i) { const x = i === '?', p = x ? 2 : this.catPrice(i); if (!this.spend(p)) return false; this.mailPut(x ? 'p_mystery' : 'p_order', { i: x ? pick(CATALOG_X) : i }, { delay: rndi(2, 4) * 1440 }); Audio_.ui('cash'); UI.feed(Tr('📦 Sipariş yolda. Birkaç güne postaneye gelir.')); return true; },
};
