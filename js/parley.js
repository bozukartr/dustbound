'use strict';
/* ==========================================================
   FRONTIER'S END — toplantılar (G nesnesine eklenir)
   Baş başa: patron bir otelin ya da saloonun masasında bekler, karşısına
   oturursun. Konuyu sen açarsın (ateşkes, fiyat, satın alma, ortak iş,
   ucuz mal, gözdağı); dilediğini almak için övgü, hesap, içtenlik ya da
   baskıdan birini seçersin. Hangisinin işlediği huyuna bağlıdır
   (MAG_MOD). Sabrı biterse kalkar gider.
   Baronlar Masası: üç dört patron, iki önerge. Herkes oyunu söyler, sen
   birine kulis yapabilir, sonra oy verirsin; geçen önerge uygulanır.
   Kayıt: G.meet { k 'one'|'table', who, b yapı anahtarı, at saat }
   ========================================================== */
const PAR = { EARLY: 50, LATE: 130, WARN: 180, SEE: 700 };
/* Baronlar Masası: önergeler. lean: huya göre eğilim; w: ek ilgi (id → puan); m: kişi başı ödenecek; ap: geçince */
const MOTIONS = {
  varil: { if: () => G.year >= OIL.year, lean: { proud: 20, cold: 15, warm: -15, sly: 25, hot: 0, old: -10 }, oil: 25, ap: () => { const O_ = G.tycoon.oil; O_.mk = Math.min(SAB.TOP, O_.mk + 0.25); return Tr('Petrolün fiyatı yükseldi.'); } },
  ates: { lean: { proud: 5, cold: 20, warm: 30, sly: -20, hot: -15, old: 25 }, oil: 10, ap: (M) => { for (const id of M.who) G.dealTruce(id, 1); return Tr('Masadaki herkesle ateşkes.'); } },
  bolge: { lean: { proud: 15, cold: 20, warm: -5, sly: 15, hot: -20, old: 5 }, ap: () => { G.dealD().calm = Math.max(G.day, G.dealD().calm) + DEAL.CALM; return Tr('Bir süre fiyat savaşı yok.'); } },
  okul: { m: 60, lean: { proud: 25, cold: -20, warm: 35, sly: 0, hot: 5, old: 20 }, ap: () => { G.addHonor(7); G.fameUp(8); return Tr('Okulun yeni kanadında adın yazıyor.'); } },
  vali: { m: 100, lean: { proud: 20, cold: 5, warm: -20, sly: 30, hot: -10, old: 0 }, ap: () => { G.dealD().gov = G.day + DEAL.GOV; return Tr('Valinin kapısı bir süre sana açık.'); } },
  toptan: { lean: { proud: -5, cold: 30, warm: 15, sly: 10, hot: 5, old: 10 }, ap: () => { G.dealD().supply = Math.max(G.day, G.dealD().supply) + DEAL.SUPPLY; return Tr('Toptan mal bir süre ucuz.'); } },
  esnaf: { lean: { proud: 15, cold: 15, warm: -40, sly: 25, hot: 10, old: -25 }, ap: () => { const L = G.world.buildings.filter(b => b.town && G.bizOfferable(b)); for (let k = 0; k < 3 && L.length; k++) G.tycoon.dist[G.bKey(L.splice(Math.floor(Math.random() * L.length), 1)[0])] = { y: G.year }; G.secDirty(); G.addHonor(-6); return Tr('Üç dükkân ucuza satılığa çıktı.'); } },
  gazete: { m: 40, lean: { proud: 10, cold: 5, warm: -15, sly: 30, hot: 0, old: -10 }, ap: () => { G.sabD().heat = Math.max(0, G.sabD().heat - 45); G.addHonor(-1); return Tr('Gazete sorularını bıraktı.'); } },
  senlik: { m: 30, lean: { proud: 5, cold: -25, warm: 35, sly: 0, hot: 30, old: 15 }, ap: (M) => { G.addHonor(3); G.fameUp(5); for (const id of M.who) G.magRel(id, 4); return Tr('Şenlik günlerce konuşuldu.'); } },
  dogu: { m: 80, lean: { proud: 20, cold: 15, warm: 5, sly: -10, hot: 25, old: 10 }, ap: () => { G.dealD().calm = Math.max(G.day, G.dealD().calm) + DEAL.CALM; for (const id of G.magList()) G.magRel(id, 3); return Tr('Doğulular geri döndü.'); }, no: () => { for (const z of G.biz) if (!z.site && chance(0.5)) z.ev.push({ k: 'rival', until: G.bday + 4, d: G.bday }); return Tr('Doğulu şirket geldi, fiyatları kırdı.'); } },
};

const ParleySystems = {
  saveMeet() { const M = this.meet; return M ? { k: M.k, who: M.who, b: M.b, at: M.at, told: M.told } : null; },
  loadMeet(d) { this.meet = d && Array.isArray(d.who) && d.who.every(id => MAGNATES[id]) && isFinite(d.at) ? Object.assign({}, d) : null; },

  /* ---------------- anlaşmalar ---------------- */
  /* bu sektörde işin var mı */
  magHas(id) { const m = MAGNATES[id]; return m.oil !== undefined ? this.tycoon.oil.f.some(f => f.own === 'p') : this.biz.some(z => !z.site && this.secOf(z.type) === m.sec); },
  dealTruce(id, quiet) { this.dealD().truce[id] = this.day + DEAL.TRUCE; const D = this.sabD(), m = MAGNATES[id]; if (m.oil !== undefined) D.rev = D.rev.filter(v => v.c !== m.oil); if (!quiet) UI.toast(Tr('Ateşkes'), Tr`${MAGNATES[id].n}: ${DEAL.TRUCE} gün kimse kimsenin malına dokunmaz.`, 'ok'); },
  dealPact(k, n = DEAL.PACT) { this.dealD().pact[k] = this.day + n; UI.toast(Tr('Fiyat Anlaşması'), Tr`${SECTORS[k].n}: ${n} gün, gelirin artar.`, 'ok'); },
  dealSupply(n = DEAL.SUPPLY) { const D = this.dealD(); D.supply = Math.max(this.day, D.supply) + n; UI.toast(Tr('Ucuz Mal'), Tr`${n} gün toptan mal ${this.pct(1 - DEAL.SUPPLYX)} ucuz.`, 'ok'); },
  jvSum() { return clamp(Math.round(this.netWorth() * 0.05 / 10) * 10, 40, 1500); },
  /* ortak iş: tutarsa kazandırır; kurnaz patronda risk, dost patronda güven çoktur */
  dealJv(id, a) { const r = this.magR(id), sly = MAGNATES[id].tr === 'sly', ok = chance(clamp(0.62 + r / 250 - (sly ? 0.12 : 0), 0.3, 0.88)); this.dealD().jv.push({ id, m: a, x: ok ? rnd(1.25, sly ? 2.1 : 1.75) : rnd(0.1, 0.6), t: this.day + rndi(5, 9) }); UI.feed(Tr`🤝 Ortak işe ${fmtMoney(a)} koydun. Haberi mektupla gelir.`); },
  /* pazarlık konusu olan mal: petrolcünün sahası, ötekinin bir dükkânı */
  parGood(id) {
    const m = MAGNATES[id]; if (m.oil !== undefined) { const i = this.tycoon.oil.f.findIndex(f => f.own === m.oil); return i < 0 || this.year < OIL.year ? null : { oil: i, n: Tr`${this.oilTown(i).n} yakınındaki saha`, p: this.oilOfferPrice(i) }; }
    const L = this.world.buildings.filter(b => b.town && SECTORS[m.sec].types.includes(b.type) && this.bizOfferable(b)); if (!L.length) return null; const P = this.player, b = L.sort((a, c) => dist2(a.door.x, a.door.y, P.x, P.y) - dist2(c.door.x, c.door.y, P.x, P.y))[0]; const tn = this.bizTown(b.town).n; return { b, n: b.name.includes(tn) ? b.name : `${b.name}, ${tn}`, p: this.bizOfferPrice(b) };
  },
  parBuy(q, pr) {
    if (q.oil !== undefined) { const f = this.tycoon.oil.f[q.oil], c = f.own; if (!this.spend(pr)) return false; Object.assign(f, { own: 'p', known: true, since: this.day, hurt: 0 }); delete this.tycoon.dist['o' + q.oil]; this.ecoLog('sahaal', this.oilTown(q.oil), { c }); this.secDirty(); this.oilApply(q.oil); this.ecoCheck(); Audio_.ui('cash'); UI.toast(Tr('Petrol Sahası'), Tr('Arazinin tapusu artık senin.'), 'ok'); return true; }
    if (this.player.money < pr) { UI.feed(Tr('Yeterli paran yok.'), 'warn'); return false; } return this.buyBiz(q.b, pr);
  },

  /* ---------------- randevu ---------------- */
  /* yapının içindeki masa: { cx, cy, s: [oyuncunun yeri, patronun yeri] } */
  meetTable(b) {
    if (!b || b.shut || b.burnt || !b.enter) return null; if (b._mt && b._mt.n === (b.plan ? 1 : 0)) return b._mt.q; const W = this.world; let q = null;
    for (let y = b.y + 1; y < b.y + b.h - 1 && !q; y++) for (let x = b.x + 2; x < b.x + b.w - 2; x++) {
      const o = W.obj[y * WW + x]; if (o !== O.TABLE && o !== O.CARDTABLE || W.obj[y * WW + x - 1] || W.obj[y * WW + x + 1]) continue; const lx = x - b.x; if ([lx - 1, lx + 1].includes(b.w >> 1) && y - b.y >= b.h - 3) continue; const cx = x * TS + 8, cy = y * TS + 8; if (W.blocked(cx - 26, cy, 3) && W.blocked(cx + 26, cy, 3)) continue; q = { cx, cy, s: [[cx - 11, cy, 0], [cx + 11, cy, Math.PI]] }; break;
    }
    b._mt = { n: b.plan ? 1 : 0, q }; return q;
  },
  /* toplantının yeri: masa için kulüp (üyeysen) ya da büyük otel; baş başa patronun kasabası */
  meetPlace(who, table) {
    const W = this.world, ok = (b) => b.town && !b.def.lock && this.meetTable(b), T = (id) => W.towns.find(t => t.id === id);
    if (table && this.club) { const c = W.buildings.find(b => b.type === 'club' && this.meetTable(b)); if (c) return c; }
    const L = [T(table ? 'stclement' : MAGNATES[who[0]].town), ...W.towns].filter(t => t && !t.ghost); for (const t of L) for (const ty of ['hotel', 'saloon', 'cantina', 'bakery']) { const b = t.buildings.find(q => q.type === ty && ok(q)); if (b) return b; } return null;
  },
  meetB() { return this.meet ? this.bByKey(this.meet.b) : null; },
  meetHour(at) { const h = this.hour + (at - this.clock) / 60, x = ((h % 24) + 24) % 24; return String(Math.floor(x + 0.01)).padStart(2, '0') + ':00'; },
  meetDay(at) { const n = Math.floor((this.hour * 60 + at - this.clock) / 1440); return n <= 0 ? Tr('bugün') : n === 1 ? Tr('yarın') : Tr`${n} gün sonra`; },
  meetWhen() { const b = this.meetB(), M = this.meet; return { b: b ? `${b.name}, ${this.bizTown(b.town).n}` : '', h: Tr`${this.meetDay(M.at)} saat ${this.meetHour(M.at)}` }; },
  meetSet(o) {
    if (this.meet) { UI.feed(Tr('Zaten bir randevun var.'), 'warn'); return false; } const table = o.k === 'table', b = this.meetPlace(o.who, table); if (!b) { UI.feed(Tr('Uygun bir masa bulunamadı.'), 'warn'); return false; }
    const h = table ? 20 : pick([13, 16, 18]), wait = ((h - this.hour + 24) % 24) * 60, far = dist(this.player.x, this.player.y, b.door.x, b.door.y) > 4000; this.meet = { k: o.k, who: o.who, b: this.bKey(b), at: Math.round(this.clock + wait + (wait < 300 || far ? 1440 : 0)), told: 0 };
    const w = this.meetWhen(); UI.toast(table ? Tr('Baronlar Masası') : Tr`Randevu: ${MAGNATES[o.who[0]].n}`, `${w.b} · ${w.h}`, 'ok'); if (!this.waypoint) this.setWaypoint(b.door.x, b.door.y, Tr('Toplantı')); return true;
  },
  meetDrop() { const M = this.meet; if (!M) return; for (const id of M.who) this.magRel(id, -6); this.meetClear(); UI.feed(Tr('Toplantıyı iptal ettin.')); },
  /* masadakiler ve korumaları kalkar, gözden uzakta kaybolur */
  meetLeave(M) { if (!M || !M.L) return; const L = M.L.concat(M.G || []); for (const e of L) { if (e.dead || e.bound || e.hostile) { e.keep = false; continue; } e.leaveT = this.t; } this._meetGone = (this._meetGone || []).concat(L.filter(e => e.leaveT !== undefined)); },
  /* patrona dokununca koruması ateş açar */
  meetGuard(M) { for (const g of M.G || []) if (!g.dead && !g.hostile) { g.hostile = true; g.aggro = true; g.weapon = 'cattleman'; g.state = 'idle'; } },
  meetClear() { const M = this.meet; this.meetLeave(M); this.meet = null; if (this.waypoint && this.waypoint.n === Tr('Toplantı')) this.setWaypoint(null); },
  /* masaya davet edilecekler: tanıdığın, düşman olmayanlar */
  tableGuests() { if (this.susp() >= SUC.BAN) return []; const L = this.magList().filter(id => this.magS(id).met && this.magR(id) > -60 && !this.magS(id).dead), out = []; while (L.length && out.length < 4) { const i = Math.floor(Math.random() * L.length); out.push(L.splice(i, 1)[0]); } return out.sort((a, b) => (MAGNATES[b].tr === 'old') - (MAGNATES[a].tr === 'old')); },
  /* saniyede bir (mailTick) */
  meetTick() {
    if (this._meetGone) { this._meetGone = this._meetGone.filter(e => { if (e.remove || e.dead || e.bound) return false; const out = this.t - e.leaveT; if (out > 5 && (!this.onScreen(e.x, e.y, 20) || this.world.indoorPx(e.x, e.y) && !this.insideB) || out > 25) { e.remove = true; return false; } return true; }); if (!this._meetGone.length) this._meetGone = null; }
    const M = this.meet; if (!M || M.on) return; const b = this.meetB(), left = M.at - this.clock, P = this.player; if (!b || !this.meetTable(b)) { this.meetClear(); return; }
    if (left < PAR.WARN && left > 0 && !M.told) { M.told = 1; const w = this.meetWhen(); UI.feed(Tr`⏰ Toplantı yaklaşıyor: ${w.b}, ${w.h}.`); }
    if (left < -PAR.LATE) { const id = M.who[0]; for (const q of M.who) this.magRel(q, -10); this.meetClear(); this.mailPut('m_wait', { m: id }, { delay: 200 }); UI.feed(Tr('Toplantıyı kaçırdın.'), 'warn'); return; }
    if (left < PAR.EARLY && !M.L && (this.insideB === b || dist2(P.x, P.y, b.door.x, b.door.y) < PAR.SEE ** 2)) this.meetSpawn(M, b);
    if (M.L) { const bad = M.L.find(e => e.dead || e.hostile || e.bound); if (bad) { this.meetGuard(M); for (const id of M.who) this.magRel(id, -40); this.meetClear(); } }
  },
  meetSpawn(M, b) {
    const T = this.meetTable(b), W = this.world, Q = T.s.slice(), side = [[-13, -20], [13, -20], [0, 21], [-16, 21], [16, 21], [-34, -10], [34, -10]]; if (W.blocked(T.cx - 26, T.cy, 3)) Q.reverse(); M.me = Q[0]; M.t = T; M.L = [];
    M.who.forEach((id, i) => { let p = Q[1], sit = i === 0; if (!sit) { const s = side.find(q => !q.u && !W.blocked(T.cx + q[0], T.cy + q[1], 3.4) && W.buildingAtPx(T.cx + q[0], T.cy + q[1]) === b); if (s) { s.u = 1; p = [T.cx + s[0], T.cy + s[1], Math.atan2(-s[1], -s[0])]; } else p = [T.cx + 24 * (i % 2 ? 1 : -1), T.cy - 24, Math.PI / 2]; } const e = new NPC(p[0], p[1], 'stranger', { state: sit ? 'sit' : 'static', look: this.magLook(id), name: MAGNATES[id].n, sex: MAGNATES[id].sex, money: rnd(20, 60) }); e.weapon = null; e.keep = true; e.patron = id; e.ang = p[2]; e.home = { x: p[0], y: p[1], r: 4 }; this.addEnt(e); M.L.push(e); });
    // bir patron öldürülmüşse ya da sana güvenmiyorsa koruması arkasında durur (js/succession.js)
    M.G = []; if (this.susp() >= SUC.GUARD || this.magR(M.who[0]) < -40 || this.magHeir(M.who[0])) { const s = side.find(q => !q.u && !W.blocked(T.cx + q[0], T.cy + q[1], 3.4) && W.buildingAtPx(T.cx + q[0], T.cy + q[1]) === b); if (s) { const g = new NPC(T.cx + s[0], T.cy + s[1], 'stranger', { state: 'static', name: Tr('Koruma'), money: rnd(2, 8) }); g.weapon = null; g.keep = true; g.pg = 1; g.ang = Math.atan2(-s[1], -s[0]); g.home = { x: g.x, y: g.y, r: 4 }; this.addEnt(g); M.G.push(g); } }
  },
  /* patrona ya da masaya yaklaşınca */
  meetScan(add) { const M = this.meet; if (!M || !M.L || M.on || this.tk) return; const e = M.L[0]; add(M.t.cx, M.t.cy, M.k === 'table' ? Tr('Baronlar Masası') : MAGNATES[M.who[0]].n, [{ n: Tr('Masaya Otur'), fn: () => this.meetSit() }], 44); },
  meetSit() {
    const M = this.meet, P = this.player; if (!M || !M.L || M.on) return false; if (P.masked) { UI.feed(Tr('Maskeyle toplantıya oturulmaz.'), 'warn'); return false; } if (this.law.level > 0) return false; if (P.weapon !== 'fists') P.weapon = 'fists';
    M.on = 1; M.told = 1; M.sit = this.restSit({ x: M.me[0], y: M.me[1], ang: M.me[2], chair: true }); return M.k === 'table' ? this.tabStart(M) : this.parStart(M);
  },
  meetEnd(ok) { const M = this.meet; if (!M) return; if (M.sit) this.restStand(M.sit); if (ok) { for (const id of M.who) { const s = this.magS(id); s.no = (s.no || 0) + 1; s.met = 1; } this.stat('meetings', 1); this.fameUp(M.k === 'table' ? 3 : 1); } this.meetClear(); },

  /* ---------------- baş başa ---------------- */
  parQ(...L) { if (this.tk) this.tk.q.unshift(...L); },
  parTr(id) { return MAGNATES[id].tr; },
  parStart(M) {
    const id = M.who[0], S = M.S = { id, mood: clamp(46 + this.magR(id) * 0.45, 6, 94), pat: 3, used: {}, chat: 0, won: 0 };
    return this.taleTalk('toplanti', { e: M.L[0], far: true, names: { M: MAGNATES[id].n, P: this.player.name }, nodes: [...this.parIntro(M, S), () => this.parMenu(S)], done() { this.meetEnd(true); }, fail() { this.meetEnd(false); } });
  },
  /* karşılama: ilk görüşme, yeniden görüşme ya da soğuk; geç kaldıysan, ıslandıysan; yanan yeri; mektupta anlattığı derdi */
  parIntro(M, S) {
    const id = S.id, s = this.magS(id), tr = this.parTr(id), U = (x) => parU(x, id), L = [], sour = s.r < -25, first = !s.no;
    const heir = this.magHeir(id); L.push(['M', U(pick(heir && first ? HEIR_HI()[sour ? 'bad' : 'ok'] : sour ? PAR_HI.sour() : (first ? PAR_HI.first() : PAR_HI.again())[tr]))]); if (this.clock - M.at > 45) L.push(['M', U(PAR_HI.late()[0])]); else if (['rain', 'storm'].includes(this.weather.type) && chance(0.6)) L.push(['M', U(PAR_HI.wet()[0])]);
    L.push(['P', pick(first || sour ? PAR_HI.me1() : PAR_HI.me2())]);
    if (s.hd !== undefined && this.day - s.hd < 14 && s.hk !== s.hd) {
      s.hk = s.hd; const A = PAR_HURT_A(), o = (k, f) => ({ t: A[k][0], k, go: [['M', U(A[k][1])], () => f()] });
      L.push(['M', U(pick(PAR_HURT()))], { ask: [o('no', () => { this.magRel(id, chance(0.5) ? 4 : -3); }), o('yes', () => { this.magRel(id, 6); this.addHonor(2); S.mood = clamp(S.mood - 6, 0, 100); }), { t: A.pay[0], k: 'pay', go: [() => { if (this.sabTake(80)) { this.magRel(id, 18); S.mood = clamp(S.mood + 12, 0, 100); this.parQ(['M', U(A.pay[1])]); } else UI.feed(Tr('Yeterli paran yok.'), 'warn'); }] }] });
    } else {
      const e = this.mail.in.filter(e => e.a !== undefined && e.k.startsWith('m_q_' + id + '_')).pop(); if (e && !heir && s.ar !== e.i) { s.ar = e.i; L.push(['M', PAR_ARC()[id]]); S.mood = clamp(S.mood + 8, 0, 100); }
    }
    return L;
  },
  parMenu(S) {
    const id = S.id, m = MAGNATES[id], tr = m.tr, U = (x) => parU(x, id), A = [], add = (k, t, f) => { if (!S.used[k]) A.push({ t, k, go: [() => { S.used[k] = 1; f(); }] }); };
    if (S.pat <= 0) { this.magRel(id, -4); return this.parQ(['M', PAR_GONE()[tr]]); }
    if (!S.askd && (S.chat || S.won) && chance(0.55)) return this.parAsk(S);
    if (m.oil !== undefined && !this.truceOn(id)) add('truce', Tr('"Bu yangınlar bitsin istiyorum."'), () => this.parTopic(S, 'truce'));
    if (this.magHas(id) && !this.pactOn(this.secKey(id))) add('pact', Tr('"Fiyatları konuşalım mı?"'), () => this.parTopic(S, 'pact'));
    const q = this.parGood(id); if (q) add('buy', Tr`"${q.n} için konuşmak istiyorum."`, () => this.parTopic(S, 'buy', q));
    if (this.biz.some(z => !z.site)) add('supply', U(Tr('"Depo{nuzda|nda} fazla mal varmış, duydum."')), () => this.parTopic(S, 'supply'));
    if (this.player.money + this.bank >= 40) add('jv', Tr('"Birlikte bir işe girelim diyorum."'), () => this.parTopic(S, 'jv'));
    const L = A.slice(0, 3); if (A.length > 3) L.push(pick(A.slice(3)));
    if (S.chat < 2) L.push({ t: S.chat ? Tr('"Başka ne var ne yok?"') : Tr('"İşten önce biraz laflayalım."'), k: 'chat', go: [() => this.parChat(S)] });
    if (!S.used.threat) L.push({ t: Tr('(Gözdağı ver.)'), k: 'threat', go: [() => { S.used.threat = 1; this.parThreat(S); }] });
    L.push({ t: Tr('"Ben kalkayım artık."'), k: 'bye', go: [() => { this.magRel(id, 2 + S.won * 2); this.parQ(['M', pick(PAR_BYE()[S.won ? 'good' : 'none'][tr])]); }] }); this.parQ({ ask: L.slice(-6) });
  },
  /* sohbet: anlatır, sorarsın, devam eder; anlatacakları bitince günlük hayatından */
  parChat(S) {
    const id = S.id, s = this.magS(id), T = this.magTalks(id), t = T[(s.tl || 0) % T.length], cold = this.parTr(id) === 'cold', back = () => this.parMenu(S);
    s.tl = (s.tl || 0) + 1; S.chat++; S.mood = clamp(S.mood + (cold ? 4 : S.chat === 1 ? 10 : 5), 0, 100); this.magRel(id, cold ? 1 : 2.5); if (t.length < 2) return this.parQ(['M', t[0]], back);
    this.parQ(['M', t[0]], { ask: t.slice(1).map(([q, a], i) => ({ t: q, k: 'c' + i, go: [['M', a], back] })) });
  },
  /* o da sana sorar */
  parAsk(S) {
    const id = S.id, s = this.magS(id), L = PAR_ASK(), U = (x) => parU(x, id); S.askd = 1; if (s.aq === undefined) s.aq = rndi(0, L.length - 1); const [q, ...A] = L[s.aq++ % L.length];
    this.parQ(['M', U(q)], { ask: A.map(([t, r, x], i) => ({ t: U(t), k: 'a' + i, go: [() => { this.magRel(id, r); S.mood = clamp(S.mood + r * 2, 0, 100); }, ['M', U(x)], () => this.parMenu(S)] })) });
  },
  /* bir konu: patron söze girer, sen nasıl konuşacağını seçersin */
  parTopic(S, k, q) {
    const id = S.id, A = PAR_ARG[k](), K = ['ov', 'hes', 'dost', 'sert'].sort(() => Math.random() - 0.5).slice(0, 3);
    this.parQ(['M', pick(PAR_TOP[k]()[this.parTr(id)])], { ask: [...K.map(w => ({ t: parU(pick(A[w]), id), k: w, go: [() => this.parTry(S, k, w, q)] })), { t: Tr('"Neyse, başka şey konuşalım."'), k: 'x', go: [() => this.parMenu(S)] }] });
  },
  parScore(S, w, hard) { return S.mood + MAG_MOD[MAGNATES[S.id].tr][w] * 1.15 + this.skill('charisma') * 2 + this.influence() / 9 + rnd(-13, 13) - hard; },
  parTry(S, k, w, q) {
    const id = S.id, U = (x) => parU(x, id), v = this.parScore(S, w, { truce: 4, pact: 10, buy: 16, supply: 4, jv: 0 }[k]), full = v >= 60, half = !full && v >= 42; S.mood = clamp(S.mood + (full ? 6 : half ? 1 : -7), 0, 100);
    const cost = clamp(Math.round(this.netWorth() * 0.015 / 5) * 5, 15, 400), pr = k === 'buy' ? Math.round(q.p * (full ? 0.62 : 0.84) / 5) * 5 : cost, R = PAR_RES[k]({ m: fmtMoney(pr), j: pick(PAR_JV()) }), hand = () => ['M', pick(PAR_HAND()[this.parTr(id)])];
    if (!full && !half) { S.pat--; delete S.used[k]; this.magRel(id, -1.5); return this.parQ(['M', U(pick(R.no))], () => this.parMenu(S)); }
    const back = () => this.parMenu(S), win = () => { S.won++; this.magRel(id, 4); this.parQ(hand()); }, poor = () => UI.feed(Tr('Yeterli paran yok.'), 'warn'), pay = (m, f) => ({ t: Tr`Öde (${fmtMoney(m)})`, k: 'pay', go: [() => { back(); if (this.sabTake(m)) { Audio_.ui('cash'); f(); win(); } else poor(); }] }), no = { t: Tr('"Bu bana fazla."'), k: 'x', go: [back] };
    const line = ['M', U(pick(full ? R.yes : R.half))];
    if (k === 'buy') return this.parQ(line, ['M', U(pick(R.price))], { ask: [{ t: Tr`Satın Al (${fmtMoney(pr)})`, k: 'ok', go: [() => { back(); if (this.parBuy(q, pr)) win(); }] }, no] });
    if (k === 'jv') { const a = this.jvSum(); return this.parQ(line, { ask: [a, Math.round(a / 20) * 10].filter((x, i, L) => x >= 20 && L.indexOf(x) === i).map(x => ({ t: Tr`${fmtMoney(x)} Koy`, k: 'jv' + x, go: [() => { back(); if (this.sabTake(x)) { this.dealJv(id, x); win(); } else poor(); }] })).concat(no) }); }
    const f = { truce: () => this.dealTruce(id), pact: () => this.dealPact(this.secKey(id)), supply: () => this.dealSupply() }[k]; if (full) return this.parQ(line, () => { f(); back(); win(); }); return this.parQ(line, { ask: [pay(cost, f), no] });
  },
  parThreat(S) {
    const id = S.id, T = PAR_THREAT(), tr = this.parTr(id), v = this.parScore(S, 'sert', 22) + this.influence() / 6, say = parU(pick(T.me), id); this.addHonor(-1);
    if (v >= 60) { this.magYield(id); this.magRel(id, -14); S.mood = clamp(S.mood - 15, 0, 100); return this.parQ(['P', say], ['M', T.ok[tr]], () => { UI.feed(Tr`${MAGNATES[id].n} geri adım attı.`); this.parMenu(S); }); }
    this.magRel(id, -24); if (MAGNATES[id].oil !== undefined && chance(0.4)) this.sabD().rev.push({ d: this.day + rndi(2, 4), c: MAGNATES[id].oil }); this.parQ(['P', say], ['M', T.no[tr]]);
  },

  /* ---------------- Baronlar Masası ---------------- */
  tabWho(M, L) { return L.map(([i, x]) => ['M' + i % M.who.length, x]); },
  tabStart(M) {
    const all = Object.keys(MOTIONS).filter(k => (!MOTIONS[k].if || MOTIONS[k].if()) && this.mags.lastM !== k), S = M.S = { L: [], i: 0 }; while (S.L.length < 2 && all.length) S.L.push(all.splice(Math.floor(Math.random() * all.length), 1)[0]); this.mags.lastM = S.L[1]; const names = { P: this.player.name }, ents = {}; M.who.forEach((id, i) => { names['M' + i] = MAGNATES[id].n; ents['M' + i] = M.L[i]; });
    return this.taleTalk('masa', { e: M.L[0], ents, far: true, names, nodes: [...this.tabWho(M, pick(TABLE_IN(mMe()))), () => this.tabNext(M)], done() { this.meetEnd(true); }, fail() { this.meetEnd(false); } });
  },
  /* sıradaki önerge: isteyenlerden biri sunar, ötekiler sırayla söz alır */
  tabNext(M) {
    const S = M.S, k = S.L[S.i++], n = M.who.length; if (!k) return this.parQ(...this.tabWho(M, pick(TABLE_OUT(mMe())))); const D = MOTIONS[k], W = M.who.map(id => { const m = MAGNATES[id]; return D.lean[m.tr] + (m.oil !== undefined ? D.oil || 0 : 0) + rnd(-22, 22); }), V = S.V = W.map(w => w > 4), p = W.indexOf(Math.max(...W)); V[p] = true;
    const T = MOT_SAY[k]({ m: fmtMoney(D.m || 0) }), mix = (L) => L.slice().sort(() => Math.random() - 0.5), Y = mix(T.y), N = mix(T.n), rest = mix(M.who.map((id, i) => i).filter(i => i !== p)), ay = V.filter(Boolean).length;
    this.parQ(...(S.i > 1 && chance(0.6) ? this.tabWho(M, pick(TABLE_MID())) : []), ['M' + p, pick(T.x)], ...rest.map(i => ['M' + i, (V[i] ? Y : N).pop() || (V[i] ? T.y[0] : T.n[0])]), ['M0', pick(TABLE_ASK(mMe(), ay, n - ay))], () => this.tabAsk(M, k, true));
  },
  tabAsk(M, k, lobby) {
    const D = MOTIONS[k], S = M.S, V = S.V, ay = V.filter(Boolean).length, L = [{ t: D.m ? Tr`"Evet, varım." (${fmtMoney(D.m)})` : Tr('"Evet, varım."'), k: 'aye', go: [() => this.tabVote(M, k, 1)] }, { t: Tr('"Ben hayır diyorum."'), k: 'nay', go: [() => this.tabVote(M, k, -1)] }, { t: Tr('"Karışmak istemiyorum."'), k: 'abs', go: [() => this.tabVote(M, k, 0)] }];
    if (lobby) M.who.map((id, i) => i).sort(() => Math.random() - 0.5).slice(0, 2).forEach((i) => { const id = M.who[i]; L.push({ t: V[i] ? Tr`(${MAGNATES[id].n.split(' ')[0]} hayır desin diye kulağına eğil.)` : Tr`(${MAGNATES[id].n.split(' ')[0]} evet desin diye kulağına eğil.)`, k: 'l' + i, go: [() => this.tabLobby(M, k, i)] }); }); else UI.feed(Tr`Oylar: ${ay} evet, ${V.length - ay} hayır.`); this.parQ({ ask: L });
  },
  tabLobby(M, k, i) {
    const id = M.who[i], K = ['ov', 'hes', 'dost', 'sert'].sort(() => Math.random() - 0.5).slice(0, 2), go = (w) => () => { const ok = clamp(46 + this.magR(id) * 0.45, 6, 94) + MAG_MOD[MAGNATES[id].tr][w] * 1.15 + this.skill('charisma') * 2 + this.influence() / 9 + rnd(-13, 13) >= 58; if (ok) M.S.V[i] = !M.S.V[i]; this.magRel(id, ok ? 2 : -3); this.parQ(['M' + i, parU(pick(TABLE_LOB[ok ? 'yes' : 'no']()), id)], () => this.tabAsk(M, k, false)); };
    this.parQ({ ask: K.map(w => ({ t: parU(pick(TABLE_LOB[w]()), id), k: w, go: [go(w)] })) });
  },
  tabVote(M, k, v) {
    const D = MOTIONS[k], S = M.S; if (v > 0 && D.m && !this.sabTake(D.m)) { UI.feed(Tr('Yeterli paran yok, çekimser sayıldın.'), 'warn'); v = 0; } const ay = S.V.filter(Boolean).length + (v > 0 ? 1 : 0), no = S.V.length - S.V.filter(Boolean).length + (v < 0 ? 1 : 0), pass = ay > no;
    if (v) M.who.forEach((id, i) => this.magRel(id, (S.V[i] ? 1 : -1) === v ? 3.5 : -2.5)); if (v > 0 && D.m && !pass) this.bank += D.m; const x = pass ? D.ap(M) : D.no ? D.no(M) : '', R = TABLE_RES(), ix = M.who.map((id, i) => i).slice(1), sad = ix.filter(i => S.V[i] !== pass), joy = ix.filter(i => S.V[i] === pass), after = sad.length && chance(0.6) ? ['M' + pick(sad), pick(R.sour)] : joy.length && chance(0.6) ? ['M' + pick(joy), pick(R.glad)] : null;
    UI.toast(pass ? Tr`Kabul: ${ay} – ${no}` : Tr`Ret: ${ay} – ${no}`, x, pass ? 'ok' : 'biz'); this.parQ(...[['M0', pick(pass ? R.pass : R.fail)], after, ['-', 0.8]].filter(Boolean), () => this.tabNext(M));
  },
};
