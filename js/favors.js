'use strict';
/* ==========================================================
   FRONTIER'S END — komşu ricaları (G nesnesine eklenir)
   Seni seven bir sakin sokakta seslenir: atı kaçmıştır, ilacı
   doktorda bekliyordur ya da alacağını toplayamıyordur. Karşılığı
   hep para değildir: dükkânında indirim yapar, bildiği bir yeri
   haritana işaretler ya da başın derde girince bir kez senden yana
   tanıklık eder. Aynı anda tek rica; kabul etmezsen küsmez,
   söz verip yapmazsan küser.
   ========================================================== */
const FAV = {
  OP: 20,          // bundan az seven rica etmez
  GAP: 1.4,        // iki rica arası (gün)
  HAIL: 85, WAIT: 24,
  DISC: 0.8, DAYS: 10,
  H: { horse: 30, med: 9, debt: 30 },   // süre (oyun saati)
  SHY: 105,        // koşarak yaklaşınca at bu uzaklıkta ürker
};

const FavorSystems = {
  favNew() { return { cur: null, next: 1 + FAV.GAP, n: 0 }; },
  favLoad(d) { const f = this.favNew(); return d && typeof d === 'object' ? Object.assign(f, d, { cur: d.cur && FAV.H[d.cur.k] ? d.cur : null }) : f; },
  favTown(c = this.fav?.cur) { return c ? this.world.towns.find(t => t.id === c.t) || null : null; },
  favRes(id, c = this.fav?.cur) { const t = this.favTown(c); return t ? this.residents(t).find(r => r.id === id && !r.dead) || null : null; },
  favEnt(r) { const e = r && r.ent; return e && !e.remove && !e.dead ? e : null; },
  favB(id) { return this.world.buildings.find(b => b.id === id) || null; },

  /* ---------------- kim, ne ister ---------------- */
  favCan(e) {
    const r = e.res, P = this.player, F = this.fav;
    return !!F && !F.cur && this.day + this.hour / 24 >= F.next && !!r && !!r.t && !r.temp && !r.dead && !OCCS[r.occ].kid && r.occ !== 'baby' && !e.talk && !e.job && !e.hostile && !e.bound && !e.hiWait && !e.mourning && !e.witness
      && !e.cer && !['flee', 'sleep', 'hurt', 'cower', 'report', 'robbed'].includes(e.state) && this.hour >= 6.5 && this.hour < 18.5 && !P.masked && !P.carry && this.law.level === 0 && this.opOf(r) >= FAV.OP;
  },
  favSpot(t) {
    const W = this.world, L = [], out = (x, y) => Math.max(t.x * TS - x, x - (t.x + t.w) * TS, t.y * TS - y, y - (t.y + t.h) * TS, 0);
    for (const R of W.roads) for (let i = 0; i < R.pts.length; i += 3) { const [x, y] = R.pts[i], d = out(x, y); if (d > 420 && d < 1300 && !W.townAt(x, y, 25)) L.push([x, y]); }
    for (let k = 0; k < 40 && L.length; k++) {
      const p = pick(L), a = Math.random() * TAU, x = p[0] + Math.cos(a) * rnd(60, 130), y = p[1] + Math.sin(a) * rnd(60, 130);
      if (!W.blocked(x, y, 12) && !W.isWaterPx(x, y) && !W.indoorPx(x, y) && TownPath.walkable([x, y], p, 6)) return [Math.round(x), Math.round(y)];
    }
    return null;
  },
  /* Ricayı kurar; uygun bir şey yoksa null */
  favMake(r, k) {
    const t = r.t, c = { id: r.id, who: r.name, t: t.id, st: 0 };
    for (k of k ? [k] : ['horse', 'med', 'debt'].sort((a, b) => (a === this.fav.last) - (b === this.fav.last) || Math.random() - 0.5)) {
      if (k === 'horse') { const p = this.favSpot(t); if (p) return Object.assign(c, { k, x: p[0], y: p[1], nm: pick(HORSE_NAMES), breed: pick(['mustang', 'morgan', 'nag']) }); }
      else if (k === 'med') {
        const b = t.buildings.find(b => b.type === 'doctor' && !b.shut && b.enter && !this.bizOf(b)), h = r.home;
        if (!b || !h || h.shut || !h.door || h === b || !this.shopHours(b) || this.hour > 16.5) continue;
        const s = this.kinOf(r).find(q => q.r.home === h && !q.r.dead);
        return Object.assign(c, { k, b: b.id, h: h.id, hn: s ? this.firstName(s.r) : '' });
      } else {
        const L = this.residents(t).filter(q => q !== r && !q.dead && !q.temp && !OCCS[q.occ].kid && q.occ !== 'baby' && q.occ !== 'deputy' && q.home !== r.home && !(this.resMem[q.id] || {}).slain && this.favEnt(q) && !q.ent.isLaw);
        if (L.length) { const q = pick(L); return Object.assign(c, { k, o: q.id, on: q.name, p: Math.round(rnd(3, 9) * 2) / 2 }); }
      }
    }
    return null;
  },
  favAsk(e, k) {
    const c = this.favMake(e.res, k); if (!c) { this.fav.next = this.day + this.hour / 24 + 0.2; return false; }
    e.favAsk = { c, t: this.t }; this._favE = e; this.favHold(e);
    e.say(Tr`${this.player.name.split(' ')[0]}, bir dakikan var mı?`, 3.2); this.setAnim(e, 'wave');
    return true;
  },
  favHold(e) { const P = this.player; e.pauseT = Math.max(e.pauseT || 0, 2.2); if (e.state !== 'sit') e.ang = Math.atan2(P.y - e.y, P.x - e.x); },
  favText(c) {
    if (c.k === 'horse') return pick([Tr('Atım ipini koparmış, kasabanın dışında dolanıyor. Getirir misin? Koşarak yaklaşma, ürker.'), Tr('Atım yine kaçtı. Beni görünce uzaklaşıyor, belki senden kaçmaz. Yavaş yaklaş.')]);
    if (c.k === 'med') return c.hn ? Tr`${c.hn} hasta yatıyor. İlacı doktorda hazır, ben yetişemeyeceğim. Bizim eve bırakır mısın?` : Tr('Doktorda ilacım hazır, bugün oraya gidecek hâlim yok. Bizim eve bırakır mısın?');
    return pick([Tr`${c.on} bana ${fmtMoney(c.p)} borçlu. Beni görünce yolunu değiştiriyor. Sen bir sorar mısın?`, Tr`${c.on} benden ${fmtMoney(c.p)} aldı, aylar oldu. Senden çekinir. Alıp getirir misin?`]);
  },
  favTake(e) {
    const c = e.favAsk?.c; if (!c) return; e.favAsk = null; this._favE = null;
    c.u = Math.round(this.clock + FAV.H[c.k] * 60); this.fav.cur = c; this.fav.last = c.k;
    e.say(sayPick([Tr('Eksik olma.'), Tr('Bunu unutmam.')]), 2.4); this.favMark(true); Audio_.ui('ok');
  },
  favDrop(e, line) { e.favAsk = null; this._favE = null; this.fav.next = this.day + this.hour / 24 + 0.6; if (line) e.say(line, 2.4); },

  /* ---------------- iş ---------------- */
  /* haritadaki işaret: [x, y, ad] */
  favPoint(c = this.fav?.cur) {
    if (!c) return null; const at = (r, n) => { const e = this.favEnt(r), b = r && (r.home?.door ? r.home : null); return e && !e.hide ? [e.x, e.y, n] : b ? [b.door.x, b.door.y + 6, n] : null; };
    const back = () => at(this.favRes(c.id), c.who);
    if (c.k === 'horse') return c.st ? back() : [c.x, c.y, c.nm];
    if (c.k === 'med') { const b = this.favB(c.st ? c.h : c.b); return b ? [b.door.x, b.door.y + 6, c.st ? Tr`Ev: ${c.who}` : b.name] : null; }
    return c.st ? back() : at(this.favRes(c.o), c.on);
  },
  favMark(fresh) {
    const p = this.favPoint(), w = this.waypoint; if (w && !w.fav) return; if (!p) { if (w) this.setWaypoint(null); return; }
    if (!w && !fresh) return;
    if (w && w.n === p[2] && dist2(w.x, w.y, p[0], p[1]) < 30 * 30) return;
    this.waypoint = { x: p[0], y: p[1], n: p[2], fav: 1 }; if (fresh) this.computeGps();
  },
  favStep(st) { const c = this.fav.cur; c.st = st; this.favMark(true); },
  favHorse() {
    const c = this.fav.cur, P = this.player; let h = this._favH; if (h && (h.remove || !this.ents.includes(h))) h = this._favH = null;
    if (!h) {
      let p = c.st ? this.horseNear(P) || [P.x, P.y + 20, 0] : dist2(P.x, P.y, c.x, c.y) < 1000 * 1000 ? [c.x, c.y, hash2(c.x, c.y, 3) * TAU] : null; if (!p) return null;
      const R = new RNG(this.personalSeed('at:' + c.nm + c.id)), B = HORSE_BREEDS[c.breed], col = R.pick(B.cols);
      h = this._favH = new Horse(p[0], p[1], c.breed, { owner: 'npc', name: c.nm, look: horseCoat(c.breed, R.next()) });
      h.ang = p[2]; h.fav = 1; this.addEnt(h);
    }
    return h;
  },
  /* saniyede bir (lifeTick) */
  favTick() {
    const F = this.fav, P = this.player; if (!F || !P || P.dead || this.state !== 'play') return;
    const e = this._favE;
    if (e) {
      if (!e.favAsk) this._favE = null;
      else if (e.remove || e.dead || e.hostile || e.state === 'flee' || this.law.level > 0) this.favDrop(e);
      else if (dist2(e.x, e.y, P.x, P.y) > 190 * 190 || this.t - e.favAsk.t > FAV.WAIT) this.favDrop(e, Tr('Neyse, önemli değil.'));
      else this.favHold(e);
      return;
    }
    const c = F.cur;
    if (!c) {
      if (this.insideB || this.cine || UI.isModal() || (P.riding && P.riding.spd > 60) || !this.curTown || !chance(0.2)) return;
      const n = this.ents.find(n => n.kind === 'npc' && n.res && !n.hide && !n.staffOf && dist2(n.x, n.y, P.x, P.y) < FAV.HAIL * FAV.HAIL && this.favCan(n) && this.los(n.x, n.y, P.x, P.y));
      if (n) this.favAsk(n); return;
    }
    const r = this.favRes(c.id);
    if (!r) return this.favEnd(null, Tr`${c.who} artık aramızda değil. Ricası da kaldı.`);
    if (c.k === 'debt' && !c.st && !this.favRes(c.o)) return this.favEnd(r, Tr`${c.on} öldü. ${c.who} alacağını sildi.`, 0);
    if (this.clock > c.u) return c.got ? this.favKept(r, c) : this.favEnd(r, c.k === 'med' ? Tr`${c.who} ilacı kendisi almış. Sözünü tutmadın.` : Tr`${c.who} ricasından umudu kesti.`, -8);
    if (c.k === 'horse') {
      const h = this.favHorse();
      if (h) {
        if (h.dead) return this.favEnd(r, Tr`${c.nm} öldü. ${c.who} bunu unutmayacak.`, -18);
        c.x = Math.round(h.x); c.y = Math.round(h.y); const d = dist(h.x, h.y, P.x, P.y);
        if (c.st) { if (d > 620) { const q = this.horseNear(P, h); if (q) { h.x = q[0]; h.y = q[1]; h.ang = q[2]; h.spd = 0; } } else if (d > 44 && h.state !== 'come') { h.state = 'come'; h.t = 30; } }
        else if (h.state !== 'flee' && d < FAV.SHY && (P.sprinting || (P.riding && P.riding.spd > 70)) && (c.shy || 0) < 3) { c.shy = (c.shy || 0) + 1; h.state = 'flee'; h.t = 1.5; h.ang = Math.atan2(h.y - P.y, h.x - P.x) + rnd(-0.5, 0.5); Audio_.neigh(h.x, h.y); }
      }
    }
    if (!this._favW) { this._favW = 1; if (!this.waypoint) this.favMark(true); }
    this.favMark();
  },
  favLead(h) { const P = this.player; h.graze = false; h.state = 'come'; h.t = 30; Audio_.neigh(h.x, h.y); UI.subtitle(P.name, sayPick([Tr('Tamam, tamam. Eve gidiyoruz.'), Tr('Sakin ol. Seni bekliyorlar.')]), 1.8, true); this.favStep(1); },

  /* ---------------- eylemler ---------------- */
  /* npcActions'ın başı: rica eden, borçlu */
  favActs(e) {
    const F = this.fav, P = this.player, r = e.res; if (!F || !r || e.hostile || e.bound || (P.aiming && P.isArmed)) return null;
    const hi = { n: Tr('Selamla'), mt: 1, fn: () => this.greet(e) };
    if (e.favAsk) {
      if (!e.favAsk.on) return [{ n: Tr('Dinle'), mt: 1, fav: 1, fn: () => { e.favAsk.on = 1; e.favAsk.t = this.t; this.favHold(e); e.say(this.favText(e.favAsk.c), 5.5); UI._scanT = 0; } }, hi];
      return [{ n: Tr('Hallederim'), mt: 1, fav: 1, fn: () => this.favTake(e) }, { n: Tr('Şimdi Olmaz'), mt: 1, fn: () => this.favDrop(e, pick([Tr('Olsun. Başkasına sorarım.'), Tr('Anlıyorum. Yine de sağ ol.')])) }];
    }
    const c = F.cur; if (!c) return null;
    if (r.id === c.id) {
      if (c.k === 'horse' && c.st) { const h = this._favH; return h && dist2(h.x, h.y, e.x, e.y) < 170 * 170 ? [{ n: Tr('Atı Teslim Et'), mt: 1, fav: 1, fn: () => { h.fav = 0; h.state = 'idle'; h.spd = 0; this._favH = null; this.favDone(e); } }] : null; }
      if (c.k === 'debt') { const pay = { n: Tr`Parayı Ver (${fmtMoney(c.p)})`, mt: 1, fav: 1, fn: () => { if (this.spend(c.p)) this.favDone(e); } }; if (c.got) return [pay, hi]; if (c.no) return [Object.assign(pay, { n: Tr`Kendi Cebinden Öde (${fmtMoney(c.p)})` }), this.favQuit(e), hi]; }
      return [hi, { n: Tr('Sohbet Et'), mt: 1, fn: () => this.smallTalk(e) }, this.favQuit(e)];
    }
    if (c.k === 'debt' && !c.st && r.id === c.o) {
      const to = c.who.split(' ')[0];
      if (!c.no) return [{ n: Tr('Borcunu Hatırlat'), mt: 1, fav: 1, fn: () => {
        UI.subtitle(P.name, Tr`${to} alacağını soruyor.`, 1.6, true); this.favHold(e);
        const ok = chance(clamp(0.4 + this.skill('charisma') * 0.05 + this.opOf(r) * 0.004 + (this.honor > 30 ? 0.12 : 0), 0.2, 0.92));
        setTimeout(() => { if (e.dead || e.remove || this.fav.cur !== c) return; if (ok) this.favGot(e, Tr('Ben de getirecektim. Al, sayması senden.')); else { c.no = 1; e.say(sayPick([Tr('Haftaya. Geçen hafta da öyle demiştim, biliyorum.'), Tr('Üstümde yok. Evde de yok.')]), 3); } }, 1500);
      } }, hi];
      return [{ n: Tr('Sıkıştır'), fn: () => { UI.subtitle(P.name, Tr('Şimdi. Burada.'), 1.4, true); this.favHold(e); this.addHonor(-1); this.resOpinion(e, -12); setTimeout(() => { if (!e.dead && !e.remove && this.fav.cur === c) this.favGot(e, Tr('Tamam! Al, elini çek.')); }, 1200); } }, hi];
    }
    return null;
  },
  favQuit(e) { return { n: Tr('Ricadan Vazgeç'), mt: 1, fn: () => { this.resOpinion(e, -4); const c = this.fav.cur; if (c.got) this.player.money = Math.max(0, this.player.money - c.p); this.favClear(); e.say(Tr('Peki. Başkasını bulurum.'), 2.4); } }; },
  favGot(e, line) { const c = this.fav.cur; e.say(line, 2.8); this.setAnim(e, 'shrug'); c.got = 1; this.earn(c.p, Tr`${c.who} için`); this.favStep(1); },
  /* yerdeki noktalar: kaçan at, doktorun tezgâhı, evin kapısı */
  favScan(add, R) {
    const c = this.fav?.cur, P = this.player; if (!c) return;
    if (c.k !== 'med') return;
    const b = this.favB(c.st ? c.h : c.b); if (!b) return;
    if (!c.st) { const s = b.staffNpc; if (this.insideB === b && s && !s.dead && !s.remove && dist2(P.x, P.y, s.x, s.y) < 60 * 60) add(s.x, s.y, s.name, [{ n: Tr`İlacı Al: ${c.who}`, fn: () => { s.say(sayPick([Tr('Yemekten sonra bir kaşık. Fazlası işe yaramaz.'), Tr('Hazır. Şişeyi güneşte bırakma.')]), 3); Audio_.ui('ok'); this.favStep(1); } }], 9); }
    else if (dist2(P.x, P.y, b.door.x, b.door.y) < (R || 26) ** 2) add(b.door.x, b.door.y, b.name, [this.favDrug()], 9);
  },
  favDrug() { return { n: Tr('İlacı Bırak'), mt: 1, fn: () => { Audio_.play('door_knock') || Audio_.thud(0.3); const r = this.favRes(this.fav.cur?.id); if (r) this.favDone(this.favEnt(r), r); } }; },
  /* eyerden: atın dizgini, evin kapısı */
  favRide() {
    const c = this.fav?.cur, P = this.player, h = this._favH; if (!c) return null;
    if (c.k === 'horse' && !c.st && h && !h.dead && dist2(h.x, h.y, P.x, P.y) < 46 * 46) return { n: Tr('Dizginini Tut'), fn: () => this.favLead(h) };
    if (c.k === 'med' && c.st) { const b = this.favB(c.h); if (b && dist2(P.x, P.y, b.door.x, b.door.y) < 48 * 48) return this.favDrug(); }
    return null;
  },

  /* ---------------- karşılık ---------------- */
  favShop(r) { const k = [r, ...this.kinOf(r).map(q => q.r)].find(q => q.occ === 'keeper' && !q.dead && q.work && !q.work.shut && this.tradingHouse(q.work) && !this.bizOf(q.work)); return k || null; },
  favGift(r) {
    const k = this.favShop(r), lands = this.world.pois.filter(p => p.kind === 'landmark' && !p.gone && !this.discovered.has(p.id) && !this.rumored.has(p.id) && dist2(p.x, p.y, r.t.cx, r.t.cy) < 6000 * 6000), m = this.mem(r);
    if (k && !((this.resMem[k.id] || {}).disc >= this.day)) return { g: 'disc', k };
    if (lands.length && (['elder', 'drifter'].includes(r.occ) || this.moodOf(r) === 'gossip' || chance(0.3))) return { g: 'info', p: lands.sort((a, b) => dist2(a.x, a.y, r.t.cx, r.t.cy) - dist2(b.x, b.y, r.t.cx, r.t.cy))[0] };
    if (!m.alibi && this.opOf(r) >= 30 && chance(0.6)) return { g: 'alibi' };
    return { g: 'cash', v: Math.round(rnd(2, 4.5) * 4) / 4 };
  },
  favDone(e, r = e && e.res) {
    const c = this.fav.cur, near = e && dist2(e.x, e.y, this.player.x, this.player.y) < 130 * 130, say = (x) => near ? e.say(x, 4.2) : UI.subtitle(c.k === 'med' ? Tr('İçeriden bir ses') : c.who, x, 3.6);
    const g = this.favGift(r), m = this.mem(r), th = { horse: Tr('Gel buraya, yaramaz.'), med: Tr('Tam vaktinde geldi.'), debt: Tr('Vay, gerçekten almışsın.') }[c.k]; let x;
    m.op = clamp((m.op || 0) + 12, -100, 100); this.addHonor(2); this.fav.n++;
    if (g.g === 'disc') { this.mem(g.k).disc = this.day + FAV.DAYS; x = Tr('On gün boyunca dükkânımızda beşte bir eksik öde.'); UI.feed(Tr`🗝 ${g.k.work.name}: 10 gün beşte bir indirim`, 'ok'); }
    else if (g.g === 'info') { this.rumored.add(g.p.id); x = Tr`Sana bir yer söyleyeyim: ${g.p.n}. Haritana işaretledim.`; UI.feed(Tr`🗝 Haritaya işlendi: ${g.p.n}`, 'ok'); }
    else if (g.g === 'alibi') { m.alibi = 1; x = Tr('Başın derde girerse yanımdaydı derim. Bir kereliğine.'); UI.feed(Tr`🗝 ${c.who} bir kez senden yana tanıklık edecek`, 'ok'); }
    else { x = Tr('Al şunu. İtiraz etme.'); this.earn(g.v, c.who); }
    say(th + ' ' + x); if (near) this.setAnim(e, 'tiphat');
    this.rumAdd('help', { t: r.t, v: c.who, x: this.player.x, y: this.player.y }); this.favClear();
  },
  favClear() { this.fav.cur = null; this.fav.next = this.day + this.hour / 24 + FAV.GAP; if (this._favH) { this._favH.fav = 0; if (this._favH.state === 'come') this._favH.state = 'idle'; this._favH = null; } if (this.waypoint?.fav) this.setWaypoint(null); },
  favEnd(r, text, op) { if (r && op) { const m = this.mem(r); m.op = clamp((m.op || 0) + op, -100, 100); } this.favClear(); UI.feed(text, op ? 'warn' : ''); },
  /* alacağı topladı, sahibine vermedi */
  favKept(r, c) { this.addHonor(-5); this.favEnd(r, Tr`${c.who} parasını cebine attığını anladı.`, -35); },
  /* başın derde girince: bir kez, cinayet ve kanun adamına saldırı dışında */
  favAlibi(r) {
    if (r.masked || !(r.bounty > 0) || /murder|Law/.test(r.type)) return;
    const t = this.world.townAt(r.x, r.y, 60) || this.nearestTown(r.x, r.y), q = t && this.residents(t).find(q => !q.dead && (this.resMem[q.id] || {}).alibi && this.opOf(q) > 0); if (!q) return;
    delete this.resMem[q.id].alibi; r.bounty = Math.round(r.bounty * 50) / 100; UI.feed(Tr`🗝 ${q.name} o saatte yanında olduğunu söyledi. Ödül yarıya indi.`, 'ok');
  },
  favDisc(r) { return (this.resMem[r.id] || {}).disc >= this.day ? FAV.DISC : 1; },
  /* üstlendiğin rica: { who, x: ne yapılacak, h: kalan saat } (Günlük → İşler) */
  favNow() { const c = this.fav?.cur; return c ? { who: c.who, h: Math.max(1, Math.round((c.u - this.clock) / 60)), x: c.k === 'horse' ? (c.st ? Tr`${c.nm} yanında. Sahibine götür.` : Tr`Atı ${c.nm} kasabanın dışında dolanıyor.`) : c.k === 'med' ? (c.st ? Tr('İlaç sende. Evine bırak.') : Tr('İlacı doktorda hazır.')) : c.st ? Tr`${fmtMoney(c.p)} sende. Sahibine ver.` : Tr`${c.on} ona ${fmtMoney(c.p)} borçlu.` } : null; },
  /* sana borçlu olanlar: indirim, tanıklık */
  favJournal() {
    const L = [];
    for (const t of this.world.towns) { if (!this.visited.has(t.id)) continue; for (const r of this.residents(t)) { const m = this.resMem[r.id]; if (!m || r.dead) continue; if (m.disc >= this.day && r.work) L.push([r.work.name, Tr('Beşte bir indirim'), Tr`${m.disc - this.day + 1} gün`]); if (m.alibi) L.push([r.name, Tr('Bir kez senden yana tanıklık edecek.'), t.n]); } }
    return L.length ? `<h3 class="jr-sub">${Tr('Ricalar')}</h3><ul class="jr-news">${L.map(([a, b, d]) => `<li><b>${escapeHtml(a)}</b> · ${escapeHtml(b)} <span>${escapeHtml(d)}</span></li>`).join('')}</ul>` : '';
  },
};
