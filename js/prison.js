'use strict';
/* ==========================================================
   FRONTIER'S END — Ironstone hapishanesi (G nesnesine eklenir)
   Yalnız mahkûmlar kalır: at hırsızı, soyguncu, haydut, katil.
   Kasaba hücresinde iki gün bekleyen ağır suçlular buraya sevk
   edilir (js/jail.js jailSend), cezası bitince çıkar. Sabah
   sayımla kalkar, taş kırar, blokta yemek yer, avluda gezinir,
   gece iki kişilik hücrelerde uyurlar; kuleler ve gardiyanlar
   başlarındadır (surlar, kapı, alarm: js/compound.js).
   Ağır suçtan teslim olan oyuncu da burada yatar: silahları
   emanete alınır, çizgili giyer. Cezasını çeker, taş kırarak
   kısaltır ya da son hücrenin oynayan taşını kazıp kaçar.
   ========================================================== */
CMP.prison = {
  get n() { return Tr('Ironstone Hapishanesi'); }, icon: 'fort', W: 46, H: 38, wall: O.SWALL, gate: [21, 24], sites: [[844, 2028], [900, 1916], [1588, 2052], [1708, 1348]],
  b: [['cellblock', 14, 3, 20, 10], ['warden', 35, 4, 9, 7], ['guardhut', 5, 5, 6, 5]],
  tw: [[2, 2], [43, 2], [2, 35], [43, 35]], loose: [12, 0],
  o: [[O.BOULDER, 7, 21], [O.BOULDER, 11, 19], [O.BOULDER, 13, 24], [O.BOULDER, 6, 26], [O.ROCK, 9, 22], [O.ROCK, 10, 25], [O.ROCK, 12, 21], [O.ROCK, 8, 19], [O.ROCK, 5, 23], [O.ROCK, 11, 27], [O.WELL, 40, 15], [O.BENCH, 36, 20], [O.BENCH, 36, 26], [O.BENCH, 41, 23], [O.BARREL, 34, 13], [O.CRATE, 5, 12], [O.CRATE, 6, 12], [O.HAY, 3, 14],
    [O.LAMP, 13, 15], [O.LAMP, 34, 15], [O.LAMP, 13, 31], [O.LAMP, 32, 31], [O.LAMP, 19, 35], [O.LAMP, 26, 35], [O.LAMP, 19, 40], [O.LAMP, 26, 40]],
  yard: [16, 16, 33, 30], look: { coat: '#3c3c41', pants: '#2f3035', shirt: '#c8c0ae', hatCol: '#2a2a2e' },
};
const PRISON = { MAX: 10, MIN: 8, FINE: 75, DAYS: [6, 20], KEEP: 24, WORK: 8, DIG: 3 };   // görünen mahkûm, en az mahkûm, bu ödülden sonrası hapishane, ceza günü, kayıttaki en çok mahkûm, yarım güne kırılan taş, kaçış için kazılan gece
const PRISON_ROCKS = [[8.4, 21.6, Math.PI], [9.6, 19.6, 0], [11.6, 24.4, 0], [7.4, 26.4, Math.PI], [9.4, 23.6, -1.6], [11.4, 26, 1.7], [6.4, 22.8, 2.2], [12.4, 20.4, 2.4], [10.6, 21.4, 2.8], [8.6, 24.8, 2]];   // taş kıranların yeri

const PrisonSystems = {
  prison() { const C = this.cmp && this.cmp.prison; return C && C.X !== undefined ? C : null; },
  /* Ağır suç mu: ödül büyükse ya da dosyada kan ve büyük soygun varsa */
  prisonFor(fine) { return !!this.prison() && (fine >= PRISON.FINE || (this.law.rec || []).some(r => ['murder', 'murderLaw', 'bankrob', 'armoryrob', 'jailbreak'].includes(r.t))); },
  prisonDays(fine) { return clamp(Math.ceil(fine / 14), PRISON.DAYS[0], PRISON.DAYS[1]); },
  prisonFill() {
    const J = this.jail; if (!J.p) J.p = []; J.p = J.p.filter(r => this.clock < r.u); this._jailR = null;
    while (J.p.length > PRISON.KEEP) { const k = J.p.findIndex(r => !r.r); J.p.splice(k < 0 ? 0 : k, 1); }
    for (let n = 0; J.p.length < PRISON.MIN && n < 20; n++) { const k = pick(['horse', 'rob', 'rob', 'bandit', 'bandit', 'murder']), lk = randomLook('m'), D = JAILK[k], y = rnd(D.y[0], D.y[1]) * this.dpy; J.p.push({ id: ++J.n, k, nm: randomName('m'), sx: 'm', lk, a: Math.round(this.clock - rnd(0.1, 0.7) * y * 1440), u: Math.round(this.clock + rnd(0.3, 0.9) * y * 1440) }); }
  },
  conLook(lk) { return Object.assign({}, lk, { coat: '#d2cab6', pants: '#cbc3af', shirt: '#d2cab6', coatLen: 0, outfit: 'jacket', hat: 'none', stripes: 1, mask: null }); },
  inmateLook(L) { return this._inL && this._inK === L ? this._inL : (this._inK = L, this._inL = this.conLook(L)); },

  /* ---------------- hücreler ---------------- */
  prisonCells(b) {
    if (b._cells) return b._cells; const W = this.world, L = []; for (let lx = 1; lx < b.w - 1; lx++) if (W.obj[(b.y + 3) * WW + b.x + lx] === O.CELLDOOR) L.push(lx);
    const X = b.x * TS, Y = b.y * TS, cy = Y + 4.6 * TS; return b._cells = L.map((lx, k) => { const x = X + lx * TS + 8, via = [[b.door.x, cy], [x, cy], [x, Y + 3.5 * TS], [x, Y + 2.5 * TS]]; return { k, i: (b.y + 3) * WW + b.x + lx, door: [x, Y + 3.5 * TS], hinge: [X + lx * TS + 1, Y + 3.5 * TS], via, in: [x, Y + 2.1 * TS],
      bed: { x: x - 16, y: Y + 2 * TS, up: 5.4, ang: Math.PI / 2 }, floor: { x, y: Y + 2.05 * TS, up: 0, ang: Math.PI / 2 }, bars: { x, y: Y + 3 * TS + 2.5, ang: Math.PI / 2 }, edge: { x: x - 9.5, y: Y + 2.25 * TS, ang: 0, up: 1 } }; });
  },
  /* gündüz kapılar açık, gece kilitli */
  prisonDoors(C) {
    const b = this.cmpB(C, 'cellblock'), h = this.hour, open = h >= 6 && h < 20 && C.al < 2; if (!b) return; const L = this.prisonCells(b), W = this.world;
    L.forEach((c, k) => { const p = C.doors && C.doors[k]; if (p) { p.jd.day = open; if (open) { p.jd.to = 1; p.jd.t = 0; } else if (!(p.jd.t > 0) && p.jd.to) { p.jd.to = 0; p.jd.shut = 1; } } const s = open || (C.cells && C.cells.has(k)) ? 0 : 1; if (!s && !open && p) { p.jd.to = 1; p.jd.t = Math.max(p.jd.t || 0, 1.6); } if (W.solid[c.i] !== s) { W.solid[c.i] = s; W.pathVer++; } });
  },
  prisonOpen(C, k) { const p = C.doors && C.doors[k]; if (!p || p.jd.day) return; if (!p.jd.to) Audio_.play('door_open', { x: p.x, y: p.y, vol: 0.4, rate: 0.72 }); p.jd.to = 1; p.jd.t = Math.max(p.jd.t || 0, 0.8); },

  prisonSpawn(C) {
    this.prisonFill(); const b = this.cmpB(C, 'cellblock'), w = this.cmpB(C, 'warden'), D = C.D; C.doors = [];
    for (const c of this.prisonCells(b)) { const p = new TownProp(c.hinge[0], c.hinge[1], 'celldoor'); p.jd = { k: 0, to: 0 }; p.update = function (dt) { G.jailDoorStep(this, dt); }; this.addEnt(p); C.doors.push(p); C.ents.push(p); }
    this.prisonDoors(C); for (const p of C.doors) { p.jd.k = p.jd.to; p.jd.shut = 0; }
    this.cmpAdd(C, 'avlu0', 'watch', 16, 22, { rank: this.cmpRank(C, 0), post: { ang: Math.PI } }); this.cmpAdd(C, 'avlu1', 'watch', 34.4, 23, { rank: this.cmpRank(C, 1), post: { ang: Math.PI } });
    this.cmpAdd(C, 'blok', 'watch', (b.door.x + 34) / TS - C.X, (b.y + 5.4) - C.Y, { rank: this.cmpRank(C, 0), post: { ang: -Math.PI / 2 } });
    if (w && w.staff) this.cmpAdd(C, 'mudur', 'desk', w.staff.x / TS - C.X, w.staff.y / TS - C.Y, { rank: this.cmpRank(C, 2), look: { hat: 'bowler', coat: '#4a3a30', hatCol: '#2c2420', beard: 3 }, weapon: 'cattleman', post: { cmd: 2 } });
    const day = this.hour >= 7 && this.hour < 17.5, L = this.jail.p.filter(r => { if (r.nw !== undefined && (!day || this.clock - r.nw > 4320)) delete r.nw; return r.nw === undefined; }).sort((a, q) => (q.r ? 1 : 0) - (a.r ? 1 : 0) || q.a - a.a).slice(0, PRISON.MAX);
    L.forEach((rec, i) => { const e = this.prisonCon(C, rec, i, C.gx, C.gy - 200); this.cmpSnap(e, e.post, this.prisonPlan(C, i, this.hour, b)); this.prisonTool(e, this.prisonAct(this.hour)); });
  },
  prisonCon(C, rec, i, x, y) {
    const e = new NPC(x, y, 'town', { look: this.conLook(rec.lk), name: rec.nm, money: 0, state: 'idle' }); e.keep = true; e.silenced = true; e.smk = false; e.weapon = null; e.post = { C, id: 'mahkum' + rec.id, r: 'con', con: 1, rec, i, x, y, t: rnd(0, 3), say: rnd(3, 12) }; this.addEnt(e); C.ents.push(e); return e;
  },
  /* Sevk: kasabadan gelen mahkûm elleri bağlı, arkasında gardiyanla yoldan yürür; kapı onlar için açılır */
  prisonArrive(C) {
    const h = this.hour, P = this.player; if (h < 7 || h >= 17.5 || C.al || dist2(P.x, P.y, C.gx, C.gy) > 760 * 760) return; const cons = C.ents.filter(e => e.post && e.post.con && !e.remove); if (cons.some(e => e.post.arr)) return;
    const rec = this.jail.p.find(r => r.nw !== undefined); if (!rec) return; const used = new Set(cons.map(e => e.post.i)); let i = 0; while (used.has(i)) i++; if (i >= PRISON.MAX) { delete rec.nw; return; }
    const rx = C.rd ? C.rd[0] * TS - C.gx : 0, ry = C.rd ? C.rd[1] * TS - C.gy : 200, L = Math.hypot(rx, ry) || 1, r = [170, 230, 300, 370, 450, 540, 640].find(d => { const x = C.gx + rx / L * d, y = C.gy + ry / L * d; return !this.world.blocked(x, y, 5) && !this.onScreen(x, y, 24); }); if (!r) return;
    const x = C.gx + rx / L * r, y = C.gy + ry / L * r, e = this.prisonCon(C, rec, i, x, y); e.post.arr = 1; e.act3 = JAIL_POSE.cuff; const g = this.cmpAdd(C, 'sevk' + rec.id, 'escort', (x + rx / L * 17) / TS - C.X, (y + ry / L * 17) / TS - C.Y, { rank: this.cmpRank(C, 0), post: { of: e } }); if (g) e.post.by = g;
  },
  prisonMarch(e, q, C, dt) {   // yol, kapının önü, kapıdan içeri
    const g = q.by, wait = g && !g.dead && !g.remove && dist2(g.x, g.y, e.x, e.y) > 60 * 60; e.act3 = JAIL_POSE.cuff; if (wait) { e.mv = 0; return; }
    if (q.arr === 1) { if (this.navGo(e, C.gx, C.gy + 30, dt, 30, { near: 6 }) !== 'moving') q.arr = 2; return; }
    C.van = 3; if (!C.open || (C.leaf && C.leaf[0].jd.k < 0.7)) { e.mv = 0; this.cmpGate(C, this.cmpGateWant(C)); return; } if (this.jailStep(e, C.gx, C.gy - 62, dt, 30)) { q.arr = 0; q.tk = null; e.act3 = null; delete q.rec.nw; }
  },
  prisonEscort(e, q, C, dt) {   // mahkûmu bırakınca nöbetçi kulübesine girer
    const c = q.of; if (c && !c.dead && !c.remove && c.post.arr) { if (c.post.arr === 2 && e.y > C.gy - 20) { C.van = 3; if (C.open) this.jailStep(e, C.gx, c.y > C.gy - 6 ? C.gy + 44 : c.y + 18, dt, 31); else e.mv = 0; } else if (dist2(e.x, e.y, c.x, c.y) > 20 * 20) this.navGo(e, c.x, c.y, dt, 34, { near: 17 }); else { e.mv = 0; e.ang = turnTo(e.ang, Math.atan2(c.y - e.y, c.x - e.x), dt * 4); } return; }
    if (e.y > C.gy - 24) { C.van = 3; if (C.open) this.jailStep(e, C.gx, C.gy - 40, dt, 34); else e.mv = 0; return; }
    const b = this.cmpB(C, 'guardhut'); if (!b || this.navGo(e, b.door.x, b.door.y + 6, dt, 32, { near: 7 }) !== 'moving') e.remove = true;
  },

  /* ---------------- günün düzeni ---------------- */
  prisonAct(h) { if (this.jail.str === this.day && h >= 7 && h < 11.5) return 'strike'; return h < 6 || h >= 22 ? 'sleep' : h < 7 ? 'roll' : h < 11.5 || (h >= 15.5 && h < 18) ? 'work' : h < 13 || (h >= 18 && h < 19) ? 'mess' : h >= 20 ? 'cell' : 'yard'; },
  prisonPlan(C, i, h, b = this.cmpB(C, 'cellblock')) {
    const A = this.prisonAct(h), at = (x, y) => [(C.X + x) * TS, (C.Y + y) * TS], cells = this.prisonCells(b), c = cells[(i >> 1) % 5], mk = (s, k, id) => Object.assign({}, s, { id: id + i, k, b, via: c.via });
    if (A === 'sleep') return mk(i & 1 ? c.floor : c.bed, 'sleep', 'uyku'); if (A === 'cell') return mk(i & 1 ? c.bars : c.edge, i & 1 ? 'bars' : 'sit', 'hucre');
    if (A === 'roll') { const p = at(17 + i * 1.5, 18); return { id: 'sayim' + i, x: p[0], y: p[1], ang: Math.PI / 2, k: 'stand' }; }
    if (A === 'strike') { const r = PRISON_ROCKS[i % PRISON_ROCKS.length], p = at(r[0], r[1]); return { id: 'grev' + i, x: p[0], y: p[1], ang: r[2] + Math.PI, k: 'sit' }; }   // taş kırmayı bıraktılar
    if (A === 'work') { const r = PRISON_ROCKS[i % PRISON_ROCKS.length], p = at(r[0], r[1]); return { id: 'tas' + i, x: p[0], y: p[1], ang: r[2], k: 'stand' }; }
    if (A === 'mess') { const s = b.seats && b.seats[i]; if (s) return { id: 'yemek' + i, x: s.x, y: s.y, ang: s.ang, k: 'sit', up: 1, b, via: [[b.door.x, (b.y + 7.4) * TS], [s.x, (b.y + 7.4) * TS]] }; const p = at(28 + (i - 8) * 1.6, 15.2); return { id: 'sira' + i, x: p[0], y: p[1], ang: -Math.PI / 2, k: 'stand' }; }
    const S = [null, null, null, [36, 21.2, 1.4, 'sit'], [36.8, 27.2, 1.6, 'sit'], [29, 27, 0, 'stand'], [30.6, 27, Math.PI, 'stand'], [18.4, 28, 0.4, 'sit'], [20, 29, 3.6, 'sit'], [40, 18, -1.6, 'stand']][i % 10]; if (!S) { const a = this.t * 0.16 + i * TAU / 3; return { id: 'volta' + i, k: 'walk', x: (C.X + 24.5) * TS + Math.cos(a) * 74, y: (C.Y + 22.5) * TS + Math.sin(a) * 58 }; } const p = at(S[0], S[1]); return { id: 'avlu' + i, x: p[0], y: p[1], ang: S[2], k: S[3] };
  },
  prisonTool(e, A) { const w = A === 'work'; e.carry2 = w ? 'pick' : null; },
  prisonNpc(e, q, C, dt, pd, h) {
    if (q.r === 'escort') { this.prisonEscort(e, q, C, dt); return true; } if (q.arr) { this.prisonMarch(e, q, C, dt); return true; }
    if (q.r === 'watch') { if (dist2(e.x, e.y, q.x, q.y) > 40) { this.navGo(e, q.x, q.y, dt, 40, { near: 5, enter: true }); return true; } if (this.guardDoze(e, dt)) return true; e.mv = 0; e.ang = turnTo(e.ang, pd < 70 ? Math.atan2(this.player.y - e.y, this.player.x - e.x) : q.ang + Math.sin(this.t * 0.4 + e.id) * 0.7, dt * 2); this.standTick(e, dt, 0.05); return true; }
    const A = this.prisonAct(h), tg = this.prisonPlan(C, q.i, h), b = this.cmpB(C, 'cellblock'); if (!q.at && e.carry2) e.carry2 = null;
    const c = this.prisonCells(b)[(q.i >> 1) % 5]; if (Math.abs(e.x - c.door[0]) < 14 && Math.abs(e.y - c.door[1]) < 20 && !q.at) this.prisonOpen(C, c.k);
    if (tg.k === 'walk') {   // avluda volta: aynı çemberde, aralıklı
      const { x, y } = tg; if (q.tk !== tg.id) { if (!this.cmpTo(e, q, { id: 'giris' + q.i, x, y, k: 'stand' }, dt, 40)) { if (dist2(e.x, e.y, x, y) < 60 * 60 && !this.world.buildingAtPx(e.x, e.y)) q.tk = tg.id; return true; } q.tk = tg.id; }
      const d = Math.hypot(x - e.x, y - e.y); if (d > 90) { q.tk = null; return true; } this.jailStep(e, x, y, dt, Math.min(40, 10 + d * 2)); return true;
    }
    if (!this.cmpTo(e, q, tg, dt, A === 'roll' ? 40 : 32)) return true;
    if (A === 'work') { this.prisonTool(e, A); if (!e.act3) e.act3 = (p, root, t) => PRISON_POSE.dig(p, root, t, e.id); const u = ((this.t + e.id * 0.37) % 1.7) / 1.7; if (u > 0.55 && !q.hit) { q.hit = 1; const x = e.x + Math.cos(e.ang) * 14, y = e.y + Math.sin(e.ang) * 14; if (pd < 420) { Audio_.play('chip', { x, y, vol: 0.4 }) || Audio_.thud(0.1, x, y); for (let i = 0; i < 3; i++) { const s = this.parts.add('chip', x, y, rnd(-22, 22), rnd(-16, 16), 0.5, rnd(0.8, 1.5), '#8d8880'); if (s) s.vz = rnd(20, 46); } } } else if (u < 0.3) q.hit = 0; }
    else if (tg.k === 'sit') { if (A === 'mess' && !e.anim && Math.random() < dt * 0.3) this.setAnim(e, 'eat', 5); else this.sitTick(e, dt); } else if (tg.k === 'stand' && A !== 'roll') this.standTick(e, dt, 0.12);
    if ((q.say -= dt) <= 0 && pd < 80 && A !== 'sleep' && A !== 'roll') { q.say = rnd(20, 40); e.say(A === 'strike' ? pick([Tr('Çorba düzelene kadar taş yok!'), Tr('Müdür gelsin, o kırsın!')]) : this.jail.me && this.jail.me.rat && chance(0.5) ? pick([Tr('Kuş cıvıldıyormuş buralarda.'), Tr('Gece gözünü açık tut, ispiyoncu.')]) : this.prisonLine(q.rec), 3); } return true;
  },
  prisonLine(rec) { return chance(0.45) ? this.jailSay(rec) : this.freshLine({ id: 'tas' + rec.id, x: 0, y: 0 }, [Tr('Taş kıra kıra taş oldum.'), Tr('Çorbada bir patates varmış. Gören var mı?'), Tr('Kuledeki nişancı şaşıymış. Denemek istemem.'), Tr('Karım yazmış. Mektubu müdür okumuş, ağlamış.'), Tr('Çizgiler zayıf gösteriyor derler.'), Tr('Bin dört yüz on iki. Yarın bin dört yüz on bir.')], 'mahkum'); },

  /* ---------------- konuşma ---------------- */
  prisonStaffActs(e, q, C) {
    const P = this.player, me = this.jail.me && this.jail.me.pl === 'prison', pa = this.plotActs(e, q, C); if (q.con && pa) return pa;
    if (q.con) {
      const rec = q.rec, A = [{ n: Tr('Konuş'), fn: () => { q.say = 14; e.say(this.prisonLine(rec), 3); } }, { n: Tr('Suçunu Sor'), fn: () => { q.say = 16; UI.subtitle(e.name, Tr`${this.jailCrime(rec.k)}. ${this.jailLeft(rec)} daha buradayım.`, 3.5); } }], g = ['cigarette', 'tobacco', 'whiskey'].find(id => P.has(id));
      if (g && rec.fed !== this.day) A.push({ n: Tr`Ver: ${Tr(ITEMS[g].n)}`, fn: () => { P.removeItem(g, 1); rec.fed = this.day; this.addHonor(1); q.say = 18; const m = this.jail.me; if (me && !m.tip) { m.tip = 1; e.say(Tr('Son hücrenin arka duvarında bir taş oynar. Gece dene. Benden duymadın.'), 5); } else { const r = rec.r ? this.jailFind(rec.r) : null; if (r) this.mem(r).op = clamp((this.mem(r).op || 0) + 10, -100, 100); e.say(pick([Tr('Bunu unutmam. Unutacak yerim de yok zaten.'), Tr('Dışarıda bir dost, içeride altın eder.')]), 3); } } });
      return A;
    }
    if (me) return [{ n: Tr('Konuş'), fn: () => e.say(q.cmd ? Tr('Uslu dur, taş kır, çorbanı iç. Üçü de zor değil.') : pick([Tr('Sıraya gir.'), Tr('Ellerini görebileyim.'), Tr('Akşam sekizde hücrende ol.')]), 2.6) }, ...pa];
    const A = this.prisonGive(q).concat(pa); if (q.r === 'gate') { if (C.pass > this.clock) A.push({ n: Tr('Konuş'), fn: () => e.say(Tr('Yediye kadar. Parmaklıklara elini sokma.'), 2.6) }); else A.push({ n: Tr('Ziyaret İzni İste'), fn: () => this.cmpAsk(e, C) }); return A; }
    A.push({ n: Tr('Konuş'), fn: () => e.say(this.freshLine(e, q.cmd ? [Tr('Burada herkes masum. Bir tek ben suçluyum, kapıyı kilitleyen benim.'), Tr('On yılda iki kaçış. İkisi de çorba yüzünden.')] : [Tr('Gözüm üstlerinde. Onların gözü de çorbada.'), Tr('Gece ıslık çalan biri var. Hangisi, bulamadım.')], 'gardiyan'), 3) }); return A;
  },
  /* emanetteki silahlar: ceza bitince ya da ödül ödenince geri istenir */
  prisonGive(q) { const E = this.jail.em; return E && (q.r === 'gate' || q.cmd) && !(this.law.bounty > 0) ? [{ n: Tr('Emanetini İste'), fn: () => this.prisonGear() }] : []; },
  prisonGear() { const E = this.jail.em, P = this.player; if (!E) return; P.weapons = new Set([...P.weapons, ...(E.w || []).filter(w => WEAPONS[w])]); if (P.weapons.has(E.wp)) P.weapon = E.wp; this.jail.em = null; UI.feed(Tr('Silahların geri verildi.')); Audio_.ui('pick'); },
  prisonFurn(b, o, i, C) {
    const m = this.jail.me, me = m && m.pl === 'prison', P = this.player;
    if (b.type === 'warden' && o === O.WARDROBE) return this.jail.em ? { label: Tr('Emanet Dolabı'), acts: [{ n: Tr('Silahlarını Al'), hold: 1.4, fn: () => this.prisonGear() }] } : null;
    if (b.type !== 'cellblock') return undefined; if (o === O.CELLDOOR || o === O.CELL) return null;
    if (o === O.BED) { if (!me) return null; const c = this.prisonCells(b)[5], n = Math.max(1, Math.ceil((m.u - this.clock) / 1440)); if (Math.abs(i % WW * TS + 8 - c.bed.x) > 4) return null; return { label: Tr('Yatağın'), acts: [{ n: Tr`Cezanı Çek (${n} gün)`, fn: () => UI.fade(() => { this.advanceClock(Math.max(0, m.u - this.clock)); this.jailMeOut(); }, Tr`${n} gün sonra...`) }, ...(this.hour >= 19 || this.hour < 6 ? [{ n: Tr('Sabaha Kadar Uyu'), fn: () => UI.fade(() => { const go = (m.join && this.jail.plot && this.jail.plot.st === 'plan') || m.open === this.plotNight(); this.advanceClock((((go ? 1.5 : 6.1) - this.hour + 24) % 24) * 60); P.energy = 90; }, Tr('Sabah oldu.')) }] : [])] }; }
    return undefined;
  },
  /* oyuncunun yapabildikleri: taş kırmak, oynayan taş */
  prisonSpots(add) {
    const m = this.jail.me, C = this.prison(), P = this.player; if (!C || !m || m.pl !== 'prison') return; const b = this.cmpB(C, 'cellblock'), c = this.prisonCells(b)[5], h = this.hour, night = h >= 20 || h < 6;
    if (!night) for (const [o, x, y] of C.D.o) if (o === O.BOULDER) { const X = (C.X + x) * TS + 8, Y = (C.Y + y) * TS + 8; if (dist2(P.x, P.y, X, Y) < 27 * 27) add(X, Y, Tr('Taş Ocağı'), [{ n: Tr('Taş Kır'), hold: 1.8, kneel: 'work', fn: () => this.prisonWork(X, Y) }], 4); }
    const X = c.in[0] + 14, Y = b.y * TS + 17; if (night && dist2(P.x, P.y, X, Y) < 26 * 26) add(X, Y, Tr('Oynayan Taş'), m.dig >= PRISON.DIG ? [{ n: Tr('Tünele Gir'), hold: 1.2, kneel: 'work', fn: () => this.prisonEscape() }] : m.dn === this.prisonNight() ? [] : [{ n: Tr`Taşı Kaz (${m.dig || 0}/${PRISON.DIG})`, hold: 3, kneel: 'work', fn: () => { m.dig = (m.dig || 0) + 1; m.dn = this.prisonNight(); Audio_.play('chip', { x: X, y: Y, vol: 0.4 }); this.advanceClock(180); UI.feed(m.dig >= PRISON.DIG ? Tr('Taş yerinden çıktı. Arkasından hava geliyor.') : Tr('Bu gecelik bu kadar. Taşı yerine koydun.')); } }], 5);
  },
  prisonNight() { return Math.floor((this.clock - 720) / 1440); },
  prisonWork(x, y) {
    const m = this.jail.me, P = this.player; Audio_.play('chip', { x, y }) || Audio_.thud(0.2, x, y); for (let i = 0; i < 6; i++) { const s = this.parts.add('chip', x, y, rnd(-30, 30), rnd(-22, 22), 0.6, rnd(1, 2), '#8d8880'); if (s) s.vz = rnd(24, 60); }
    P.energy = Math.max(5, P.energy - 2); m.wk = (m.wk || 0) + 1; this.skillXp('strength', 2); if (m.wk % PRISON.WORK) return; if (m.wd === this.day && m.wn >= 2) { UI.feed(Tr('Bugünlük yeter. Yarın devam edersin.')); return; }
    m.wn = m.wd === this.day ? m.wn + 1 : 1; m.wd = this.day; m.u -= 720; UI.feed(Tr`⛏ İyi çalıştın: cezan yarım gün kısaldı. Kalan ${Math.max(1, Math.ceil((m.u - this.clock) / 1440))} gün.`);
  },

  /* ---------------- oyuncu mahkûm ---------------- */
  prisonIn(fine, days) {
    const C = this.prison(), P = this.player, b = C && this.cmpB(C, 'cellblock'); if (!C || !b) return false; const c = this.prisonCells(b)[5], J = this.jail;
    this.advanceClock(((6.3 - this.hour + 24) % 24) * 60); J.me = { pl: 'prison', t: null, b: b.id, d: days, f: fine, u: Math.round(this.clock + days * 1440), w: [...P.weapons], wp: P.weapon };
    P.weapons = new Set(['fists']); P.weapon = P.lastWeapon = 'fists'; P.heldTool = null; P.mask = null; P.x = c.in[0]; P.y = c.in[1]; P.vx = P.vy = 0; P.ang = P.aimAng = Math.PI / 2; this.cam.x = P.x; this.cam.y = P.y; P.hunger = Math.max(P.hunger, 40); P.thirst = Math.max(P.thirst, 40);
    if (this.horse && !this.horse.dead) { this.horse.x = C.gx + 70; this.horse.y = C.gy + 60; } this.discovered.add('cmp_prison'); if (C.up) this.cmpClear(C); this.cmpTick();
    UI.locationTitle(Tr(C.D.n), Tr`${days} gün`); UI.help(Tr('Taş kırarak cezanı kısaltabilir, yatağından cezanı çekebilirsin. Akşam sekizde hücrende ol.'), 10); return true;
  },
  /* saniyede bir (js/compound.js cmpTick) */
  prisonTick(C) {
    if (!C.up) return; this.prisonDoors(C); this.prisonArrive(C);
    for (const e of C.ents) if (e.dead && e.post && e.post.con && !e.post.gone) { e.post.gone = 1; const k = this.jail.p.indexOf(e.post.rec), r = e.post.rec.r && this.jailFind(e.post.rec.r); if (k >= 0) this.jail.p.splice(k, 1); if (r) { this.mem(r).dead = this.day; r.dead = true; } this._jailR = null; }   // ölen mahkûm listeden düşer
    this.plotTick(C);
    if (this.jail.p && this.jail.p.some(r => this.clock >= r.u)) this.prisonFill(); const m = this.jail.me, P = this.player; if (!m || m.pl !== 'prison' || UI.state === 'fade' || P.hp <= 0) return;
    P.hunger = Math.max(P.hunger, 25); P.thirst = Math.max(P.thirst, 25);   // karavana
    if (m.day !== this.day) { if (m.day !== undefined) UI.feed(Tr`📅 ${Math.max(1, Math.ceil((m.u - this.clock) / 1440))} gün kaldı.`); m.day = this.day; }
    const h = this.hour, b = this.cmpB(C, 'cellblock'), c = this.prisonCells(b)[5], inC = Math.abs(P.x - c.in[0]) < 26 && P.y < c.door[1] - 6 && P.y > b.y * TS; if (!this.cmpIn(C, P.x, P.y, 6)) { this.prisonEscape(true); return; }
    if (C.hole && !inC && (h >= 20 || h < 6)) { const s = this.cmpEye(C, 210); if (!s) { m.late = 0; return; } m.late = (m.late || 0) + 4; }   // firar gecesi: görülmedikçe kimse aramaz
    if ((h >= 20 || h < 6) && !inC && this.law.level === 0) { m.late = (m.late || 0) + 1; if (m.late === 1) { const e = this.cmpEye(C, 600); if (e) e.say(Tr('Sayım vakti! Hücrene!'), 3); UI.feed(Tr('🔔 Hücrene dön.'), 'warn'); } else if (m.late > 14) { m.late = 0; UI.fade(() => { P.x = c.in[0]; P.y = c.in[1]; P.vx = P.vy = 0; this.cam.x = P.x; this.cam.y = P.y; }, Tr('Gardiyanlar seni hücrene götürdü.'), true); } } else m.late = 0;
  },
  prisonOut() {   // ceza bitti: kapının önü, silahlar geri
    const C = this.prison(), m = this.jail.me, P = this.player; this.jail.me = null; this._inK = null; P.weapons = new Set([...P.weapons, ...(m.w || [])]); if (P.weapons.has(m.wp)) P.weapon = m.wp;
    if (C) { P.x = C.gx; P.y = C.gy + 26; C.warn = C.al = 0; if (C.up) this.cmpClear(C); if (this.horse && !this.horse.dead) this.horseBeside(this.horse, P.x + 24, P.y + 14); } P.vx = P.vy = 0; P.ang = P.aimAng = Math.PI / 2; P.hunger = Math.max(P.hunger, 45); P.thirst = Math.max(P.thirst, 45); P.energy = 80; P.clean = Math.max(0, P.clean - 30);
    this.addHonor(3); this.cam.x = P.x; this.cam.y = P.y; UI.toast(Tr('Serbest Bırakıldın'), Tr`${m.d} gün hapis yattın. Borcun ödendi.`, 'ok');
  },
  /* tünelden (ya da başka yoldan) dışarı: silahlar emanette kalır, başına ödül konur */
  prisonEscape(now) {
    const C = this.prison(), m = this.jail.me, P = this.player, go = () => { this.jail.me = null; this._inK = null; this.jail.em = { w: m.w, wp: m.wp }; const add = Math.round(Math.max(40, (m.f || 0) * 0.6)); this.law.bounty = Math.round((this.law.bounty + add) * 100) / 100; this.recAdd('jailbreak', add); this.stat('escapes', 1);
      if (!now) { P.x = (C.X + C.D.loose[0]) * TS + 8; P.y = C.Y * TS - 14; P.vx = P.vy = 0; this.cam.x = P.x; this.cam.y = P.y; if (this.horse && !this.horse.dead) this.horseBeside(this.horse, P.x + 40, P.y - 20); } UI.toast(Tr('Firar'), Tr`Başına ${fmtMoney(add)} kondu. Silahların müdürün dolabında.`, 'bounty'); };
    if (now) go(); else UI.fade(go, Tr('Karanlıkta sürünüyorsun...'));
  },
};
/* Kazma sallama: başın üstüne kaldırır, gövdesiyle birlikte indirir */
const PRISON_POSE = {
  dig(p, root, t, id) {
    const u = ((G.t + id * 0.37) % 1.7) / 1.7, E = ActorMotion.ease, up = E(u / 0.42) * (1 - E((u - 0.46) / 0.12)), k = up;
    p[2] = [0, 0.12, lerp(-0.72, 0.12, k)]; p[3] = [0, 0, lerp(0.3, 0, k)]; p[6] = [-0.1, 0, lerp(1.0, 2.75, k)]; p[7] = [0, 0, lerp(0.12, 0.75, k)]; p[4] = [-0.24, 0, lerp(1.05, 2.6, k)]; p[5] = [-0.2, 0, lerp(0.2, 0.9, k)];
    p[8] = [0.09, 0, 0.32]; p[9] = [0, 0, -0.42]; p[10] = [-0.09, 0, -0.12]; p[11] = [0, 0, -0.22]; root[13] -= 0.5 * (1 - k);
  },
};
