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
    if (LETTERS[k].tel || o.tel) e.tel = 1; M.in.push(e); M.cd[k] = this.day;
    const old = M.in.filter(q => q.st === 2); while (M.in.length > MAIL.KEEP && old.length) M.in.splice(M.in.indexOf(old.shift()), 1); return e;
  },
  mailWaiting() { return this.mail ? this.mail.in.filter(e => e.st === 0 && e.at <= this.clock) : []; },
  mailUnread() { return this.mail ? this.mail.in.filter(e => e.st === 1) : []; },
  /* metin her açılışta yeniden kurulur: dil değişse de doğru dilde görünür */
  mailView(e) {
    const L = LETTERS[e.k]; try { const X = L.x(e.c).filter(Boolean), acts = L.acts && e.a === undefined ? L.acts(e.c).map((a, i) => Object.assign({ i }, a)).filter(a => !a.if || a.if()) : []; return { who: L.who(e.c), x: L.all ? X : [X[e.v % X.length]], acts, tel: !!e.tel, day: Math.floor(e.at / 1440) }; }
    catch (x) { return { who: Tr('Okunmuyor'), x: [Tr('Mürekkep dağılmış.')], acts: [], tel: !!e.tel, day: this.day }; }
  },
  /* cevap: bedeli yetmezse olmaz */
  mailAct(e, a) {
    const f = a.fx || {}, P = this.player; if (e.a !== undefined) return false; if (f.m < 0 && P.money < -f.m) { UI.feed(Tr('Yeterli paran yok.'), 'warn'); Audio_.ui('error'); return false; }
    e.a = a.i; if (f.m < 0) P.money = Math.max(0, Math.round((P.money + f.m) * 100) / 100); else if (f.m > 0) { P.money += f.m; this.stats.earned += f.m; Audio_.ui('cash'); }
    if (f.r && e.c.m) this.magRel(e.c.m, f.r); if (f.met && e.c.m) this.magS(e.c.m).met = 1; if (f.ro && e.c.o) this.magRel(e.c.o, f.ro); if (f.rall) for (const id of this.magList()) this.magRel(id, f.rall);
    if (f.hon) this.addHonor(f.hon); if (f.op) this.mailOp(e.c, f.op); if (f.inf) this.fameUp(f.inf); if (f.mood) for (const z of this.biz) for (const s of z.staff || []) s.mood = clamp(s.mood + f.mood, 0, 100);
    if (f.it && ITEMS[f.it]) P.addItem(f.it, f.n || 1); if (a.go) a.go.call(this); if (a.say) UI.feed('✉️ ' + a.say); if (a.next) this.mailPut(a.next, Object.assign({}, e.c, a.ctx || {}), { delay: Math.round((a.d || 3) * 1440 + rnd(-300, 300)) });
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
    const M = this.mail; if (!M || this.state !== 'play') return; this.meetTick();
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
    const s = this.magS(id), T = this.magTier(), r = s.r, m = MAGNATES[id], n = mMe(), L = [], put = (k, t, x, o = {}) => L.push(Object.assign({ k, t, x, why: this.sentAgo(k + ':' + id) < 3 ? Tr('Cevabını beklemeden bir daha yazma.') : '' }, o));
    if (!s.met) put('hello', Tr('Kendini Tanıt'), [Tr`Adımı duymuş olabilirsiniz. Ben ${n}. Duyduklarınızın yarısı doğru.`, Tr`Komşu sayılırız. ${n} derler bana. Selam ederim.`]); else put('chat', Tr('Hâl Hatır Sor'), [Tr('İşler nasıl? Bizim tarafta toz var, bir de umut.'), Tr('Uzun zamandır ses çıkmadı. İyisinizdir umarım.'), Tr('Gazetede adınızı gördüm. Resim sizi yaşlı göstermiş.')]);
    if (T >= 2) put('meet', Tr('Görüşme İste'), [Tr`Yazıyla olmuyor. Oturup konuşalım. Yeri siz seçin. — ${n}`], this.meet ? { why: Tr('Zaten bir randevun var.') } : {});
    if (m.oil !== undefined && !this.truceOn(id) && (r < 0 || this.tycoon.oil.f.some(f => f.own === 'p'))) put('truce', Tr('Ateşkes Öner'), [Tr('Ne senin kuyun yansın ne benimki. Var mısın?')]);
    if (this.magHas(id) && !this.pactOn(this.secKey(id))) put('pact', Tr('Fiyat Anlaşması Öner'), [Tr('Fiyat kırmayı bırakalım. Aynı rakam, iki tabela.')]);
    put('gift', Tr('Hediye Yolla'), [Tr('Küçük bir şey. Karşılık beklemiyorum. Bekliyorsam da yazmam.')], { gift: 1, letter: 1 });
    if (r >= 10) put('gossip', Tr('Ötekileri Sor'), [Tr('Sen herkesi tanırsın. Kim ne işler çeviriyor?')], { letter: 1 });
    if (r < 0) put('sorry', Tr('Özür Dile'), [Tr('Ağzımdan çıkanı kulağım duymadı. Kusuruma bakma.'), Tr('Haklıydın. Bunu yazmak bir saatimi aldı.')]);
    put('threat', Tr('Gözdağı Ver'), [Tr('Yolumdan çekil. İkinci mektup daha kısa olacak.')]); return L;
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
  bizWire(z) { const m = (z.staff || []).length ? Math.round(z.staff.reduce((a, s) => a + s.mood, 0) / z.staff.length) : null; return [Tr`KASADA ${fmtMoney(z.cash || 0)} STOP`, z.rat ? Tr`PUAN ${z.rat.toFixed(1)} STOP` : '', m === null ? '' : m < 40 ? Tr('ÇALIŞANLAR HOMURDANIYOR STOP') : Tr('ÇALIŞANLAR KEYİFLİ STOP'), z.ev && z.ev.length ? Tr('SENİ BEKLEYEN BİR MESELE VAR STOP') : Tr('BAŞKA HABER YOK STOP')].filter(Boolean).join(' '); },
  /* katalog */
  catPrice(i) { return Math.round(ITEMS[i].p * 1.2 * this.priceMul(true) * 20) / 20; },
  catOrder(i) { const x = i === '?', p = x ? 2 : this.catPrice(i); if (!this.spend(p)) return false; this.mailPut(x ? 'p_mystery' : 'p_order', { i: x ? pick(CATALOG_X) : i }, { delay: rndi(2, 4) * 1440 }); Audio_.ui('cash'); UI.feed(Tr('📦 Sipariş yolda. Birkaç güne postaneye gelir.')); return true; },
};
