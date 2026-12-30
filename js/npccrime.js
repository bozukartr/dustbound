'use strict';
/* ==========================================================
   FRONTIER'S END — kasabalıların suçları (G nesnesine eklenir)
   Suç yalnız oyuncunun işi değildir. Her kasabada geceleri ev ve
   dükkân soyulur, bağlı at çalınır, yol kesilir, arada bir can
   alınır; gündüz cep boşaltılır. Suçlu kasabanın gerçek bir sakini
   ya da yoldan gelen bir yabancıdır: evinden çıkar, çevresine
   bakar, işini görür, izini gizler (ceset toprağa ya da suya gider).
   Gören kanuna koşar, kanun adamı kovalar, yakalanan elleri bağlı
   yürütülüp hücreye konur (js/jail.js). Oyuncu uzaktaysa ya da
   uyuyorsa aynı şeyler görünmeden olur; haberi sokakta konuşulur.
   Oyuncu karışabilir: durdurur, bağlar, bildirir ya da susar.
   Sahne bir kerede bir tanedir (G._ncS), kaydedilmez.
   ========================================================== */
const NC = {
  R: 1000,          // sahnenin oynandığı uzaklık (oyuncudan, px)
  NIGHT: { burgle: 0.30, horse: 0.13, rob: 0.16, murder: 0.07, arson: 0.045 }, DAY: { pick: 0.26 },   // kasaba başına olasılık (gece, gün)
  SNEAK: 34, WALK: 44, RUN: 70, COP: 77, RIDE: 118,
  PAY: { pick: 1.5, burgle: 4, horse: 6, rob: 6, murder: 12, arson: 9 },                 // ihbar ya da teslim karşılığı ($)
  BRAVE: { pick: 0.05, burgle: 0.12, horse: 0.1, rob: 0.42, murder: 0.55, arson: 0.25 },  // köşeye sıkışınca silaha davranma
  LONG: 1.6, WANT: 2 * 1440,   // WANT: suçu bilinen kişinin aranan sayıldığı süre (dk)
};
const NC_HOT = new Set(['pick', 'smash', 'out', 'sack', 'swipe', 'mount', 'ride', 'demand', 'scrap', 'chase', 'flee', 'kill', 'watch', 'purse', 'haul', 'dump', 'bury', 'lift', 'kindle']);   // görenin suç sayacağı anlar

const CrimeSystems = {
  ncNew() { return { d: {}, w: [], b: [], s: null, n: 0, k: [] }; },   // k: susan ya da bildiğini satan görenler (js/crimemind.js)
  ncLoad(d) {
    const N = this.ncNew(); this._ncS = null; if (!d || typeof d !== 'object') return N;
    if (d.d && typeof d.d === 'object') for (const k in d.d) if (d.d[k] && Array.isArray(d.d[k].L)) N.d[k] = d.d[k];
    N.w = Array.isArray(d.w) ? d.w.filter(q => q && q.nm && q.lk && JAILK[q.k]).slice(-4) : []; N.b = Array.isArray(d.b) ? d.b.filter(q => q && isFinite(q.x) && q.by).slice(-12) : []; N.s = d.s && d.s.by ? d.s : null; N.k = Array.isArray(d.k) ? d.k.filter(q => q && q.r && q.s && q.s.by).slice(-8) : []; N.n = d.n | 0; N.md = d.md; N.cd = d.cd && typeof d.cd === 'object' ? d.cd : {}; return N;
  },
  /* suçu bilinen kişi: durdurmak, bağlamak, teslim etmek suç değildir */
  outlawed(e) { return !!(e && e.ncw && this.clock < e.ncw.u); },
  ncTag(C) { return { k: C.k, u: this.clock + NC.WANT, nm: C.nm, lk: C.look, r: C.who.res ? C.who.res.id : null }; },   // suçüstü kaydı: eskisi dolmuşsa yenilenir

  /* ---------------- plan: öğleden öğleye bir gün ---------------- */
  ncRoll(t) {
    const L = [], safe = Math.max(0.5, 1 - 0.12 * (this.mayLaw(t) || 0)) * (t.sz === 's' ? 0.75 : 1);
    for (const k in NC.DAY) if (chance(NC.DAY[k])) L.push({ k, m: Math.round(rnd(70, 400)) });
    for (const k in NC.NIGHT) if ((k !== 'horse' || (t.hitch && t.hitch.length)) && chance(NC.NIGHT[k] * safe)) L.push({ k, m: Math.round(rnd(590, 930)) });
    return L;
  },
  ncTick() {
    const N = this.ncr; if (!N || this.state !== 'play') return;
    const cd = Math.floor((this.clock - 720) / 1440), now = this.clock - 720 - cd * 1440; if (N.md !== this.day) { N.md = this.day; this.cmMorning(); }
    for (const t of this.world.towns) {
      if (t.ghost) continue; let p = N.d[t.id];
      if (!p || p.d !== cd) {
        if (p && cd > p.d) for (const q of p.L) if (!q.x) this.ncResolve(t, q.k);
        const first = !p; p = N.d[t.id] = { d: cd, L: this.ncRoll(t) }; if (first) for (const q of p.L) if (q.m < now) q.x = 1;
      }
      for (const q of p.L) {
        if (!q.x && now < q.m) { if (!q.r0) this.cmPlot(t, q, now); else if (q.b && !q.cs && q.m - now > 120 && this.ncLive(t)) this.cmCase(t, q); }
        if (q.x || now < q.m) continue;
        const live = now - q.m < 60 && this.ncLive(t); if (live && (this._ncS || this._fireS)) continue;   // sahne dolu: biraz sonra
        q.x = 1; if (!live || !(this.ncStart(t, q.k, this.ncOpt(t, q)) || this.ncStart(t, q.k))) this.ncResolve(t, q.k);
      }
    }
    this.ncScene();
  },
  /* gündüzden seçilmiş kişi ve hedef (js/crimemind.js cmPlot) */
  ncOpt(t, q) { const r = q.r && this.residents(t).find(z => z.id === q.r), ok = r && !r.dead && !this.jailRes().has(r.id) && !this.lifePlan(r) && !this.ncKeep(r) && (r.ent ? !r.ent.remove && !r.ent.dead && !r.ent.seatB && !r.ent.hostile && !r.ent.talk && !r.ent.wl && r.ent.state !== 'sit' : r.inside && r.inside === r.home); return ok ? { who: { res: r, nm: r.name, lk: r.look, sx: r.sex }, b: q.b && this.world.buildings.find(z => z.id === q.b) } : {}; },
  ncLive(t) { const P = this.player; return !!t.spawned && !this.upB && !(this.jail && this.jail.me) && !(typeof Film !== 'undefined' && Film.cur) && P.x > t.x * TS - 420 && P.x < (t.x + t.w) * TS + 420 && P.y > t.y * TS - 420 && P.y < (t.y + t.h) * TS + 420; },

  /* ricası, adaylığı ya da koltuğu olan kişi suç sahnesine girmez */
  ncKeep(r) { const f = this.fav && this.fav.cur, M = r.t && this.may && this.may.t[r.t.id]; return !!(f && JSON.stringify(f).includes('"' + r.id + '"')) || !!(M && ((M.m && M.m.id === r.id) || (M.el && M.el.L && M.el.L.some(q => q.id === r.id)))); },
  /* Suçlu: çoğu kasabanın geçimsizi, kalanı yabancı. { res } ya da { nm, lk } */
  ncWho(t, k, live) {
    const busy = this.jailRes(), L = this.residents(t).filter(r => !r.dead && !r.temp && !r.rec && !busy.has(r.id) && !OCCS[r.occ].kid && (JAIL_OCC.includes(r.occ) || (k === 'murder' && r.occ === 'homemaker')) && !this.lifePlan(r) && !this.ncKeep(r)
      && (!live || (r.ent ? !r.ent.remove && !r.ent.dead && !r.ent.seatB && !r.ent.hostile && !r.ent.talk && r.ent.state !== 'sit' : r.inside && r.inside === r.home)));
    if (L.length && chance(0.68)) { const r = this.wilDraw(L, q => this.wilUrge(q, k)); return { res: r, nm: r.name, lk: r.look, sx: r.sex }; }   // derdi, huyu ve kesesi kimi iterse (js/npcwill.js)
    const lk = randomLook(chance(0.85) ? 'm' : 'f'); return { nm: randomName(lk.sex), lk, sx: lk.sex };
  },
  /* Oyuncu orada değilken: yakalanan hücreye girer, kaçan aranır, haberi yayılır */
  ncResolve(t, k) {
    if (!this.visited.has(t.id)) return;
    const w = this.ncWho(t, k), caught = !!this.jailOffice(t) && chance(k === 'pick' ? 0.6 : k === 'murder' ? 0.4 : 0.48);
    if (caught) this.jailPut(t, k, w.res ? { res: w.res } : w); else if (chance(0.5)) this.ncWanted(t, k, w);
    if (k !== 'pick') this.ncNews(t, k, { c: caught ? 1 : 0, nm: caught ? w.nm : null, v: this.ncName(t, k), hid: k === 'murder' && !caught && chance(0.5) ? 1 : 0 });
  },
  ncName(t, k) {   // zarar gören: ev ya da dükkân, kişi
    if (k === 'burgle') { const b = pick(t.buildings.filter(q => q.enter && !q.shut && this.ncCanRob(q))); return b ? this.ncPlace(t, b) : t.n; }
    if (k === 'horse') return ''; if (k === 'arson') { const b = pick(t.buildings.filter(q => this.blzCanB(q) && (q.type === 'house' || q.type === 'barn'))); return b ? this.ncPlace(t, b) : t.n; } return randomName(chance(0.6) ? 'm' : 'f');
  },
  ncPlace(t, b) { if (b.type !== 'house') return Tr(b.def.n); const r = this.residents(t).find(q => q.home === b && !q.dead && !OCCS[q.occ].kid); return r ? Tr`${r.name} evi` : Tr(b.def.n); },
  ncCanRob(b) { return (b.type === 'house' || (b.def.shop && b.type !== 'market' && b.type !== 'gunsmith' && b.type !== 'armsworks')) && b.home === undefined && !b.owned && !this.bizOf(b) && b.type !== 'sheriff'; },
  ncWanted(t, k, w) { const L = this.ncr.w; if (k === 'burgle' || k === 'pick' || L.some(q => q.nm === w.nm)) return; L.push({ id: ++this.ncr.n, nm: w.nm, lk: w.lk, k, t: t.id, d: this.day, r: w.res ? w.res.id : undefined }); while (L.length > 4) L.shift(); },
  ncNews(t, k, o) { if (this.rum.filter(r => r.k === 'nc').length >= 5) return; this.rumAdd('nc', { t, x: o.x, y: o.y, who: 0, v: o.v || '', n: { k, c: o.c ? 1 : 0, nm: o.nm || null, h: o.hid ? 1 : 0 } }); },

  /* ---------------- sahne ---------------- */
  ncStart(t, k, opt = {}) {
    const P = this.player, C = { k, t, st: 'go', tm: 0, wit: 0, age: 0, x: 0, y: 0, len: rnd(12, 19), hold: 0 };
    if (k === 'burgle') {
      const L = t.buildings.filter(b => b.enter && !b.shut && this.ncCanRob(b) && b !== this.insideB && (b.type === 'house' || !this.isOpen(b)) && !b.facing && dist2(b.door.x, b.door.y, P.x, P.y) > 70 * 70).sort((a, b) => Math.abs(dist(a.door.x, a.door.y, P.x, P.y) - 220) - Math.abs(dist(b.door.x, b.door.y, P.x, P.y) - 220));
      const near = L.filter(b => dist2(b.door.x, b.door.y, P.x, P.y) < 620 * 620); C.b = opt.b && L.includes(opt.b) ? opt.b : L.length ? this.wilHouse(t, opt.who && opt.who.res, near.length > 2 ? near : L.slice(0, 5)) : null; if (!C.b) return null; C.v = null; C.pl8 = this.ncPlace(t, C.b);
    } else if (k === 'horse') { C.h = pick(this.ents.filter(h => h.kind === 'horse' && h.hitch && h.owner === 'npc' && !h.rider && !h.dead && !h.remove && !h.fav && h.town === t.id)); if (!C.h) return null; }
    else if (k === 'arson') {   // kundakçı: gözden uzak bir ev ya da ambar (js/firetools.js igniteB)
      if (this.tfire.cur || this._fireS || this.blzRain(P.x, P.y) > 0.2) return null; const L = t.buildings.filter(b => (b.type === 'house' || b.type === 'barn') && !b.facing && this.blzCanB(b) && b !== this.insideB && dist2(b.door.x, b.door.y, P.x, P.y) > 90 * 90 && dist2(b.door.x, b.door.y, P.x, P.y) < 900 * 900); while (L.length && !C.b) { const b = L.splice(Math.floor(Math.random() * L.length), 1)[0]; if (this.fireLayout(t, b)) C.b = b; } if (!C.b) return null; this.ncKindle(C);
    }
    const w = opt.who || this.ncWho(t, k, true); let e = null;
    if (w.res) { const r = w.res; if (r.ent && !r.ent.remove) e = r.ent; else { r.inside = r.home; r.until = 0; this.spawnResident(r, { act: 'stroll' }); e = r.ent; } if (C.b && C.b === r.home) return null; }
    if (!e) {
      const at = this.ncEdge(t); if (!at) return null; if (w.res) { w.res = null; w.lk = randomLook('m'); w.nm = randomName('m'); w.sx = 'm'; }
      e = new NPC(at[0], at[1], 'town', { look: w.lk, name: w.nm, money: rnd(0.2, 2) }); e.town = t.id; e.keepTown = true; e.home = { x: at[0], y: at[1], r: 60 }; this.addEnt(e); C.alien = at;
    }
    if (k === 'rob' || k === 'murder' || k === 'pick') { C.v = this.ncVictim(t, k, e, w.res); if (!C.v) { if (C.alien) e.remove = true; return null; } C.vn = C.v === P ? P.name : C.v.name; if (C.v !== P) C.v.nc = { r: 'vic', C, st: 'free' }; }
    if (k === 'arson' && w.res) { const v = this.wilWoe(w.res), f = v && v.who && this.wilWho(w.res, v.who); if (f && f.home && f.home !== w.res.home && !f.home.facing && this.blzCanB(f.home) && this.fireLayout(t, f.home)) { C.b = f.home; this.ncKindle(C); } }   // kini olan, kin tuttuğunun evini yakar
    this.wil(e); C.e = e; C.who = w; C.look = e.look; C.nm = e.name; C.hp = e.hp; C.why = w.res ? this.wilWoe(w.res) : null; e.wl = null; e.nc = { r: 'crim', C }; e.anim = null; e.talk = null; e.goal = null; e.nav = null; e.carry2 = null; e.weapon = k === 'rob' || k === 'murder' ? 'cattleman' : null; if (e.state !== 'idle') e.state = 'idle';
    return this._ncS = C;
  },
  // duvarın dibi: kapının bir yanı
  ncKindle(C) { const b = C.b, W = this.world; C.pl8 = this.ncPlace(C.t, b); C.at = [b.door.x, b.door.y + 5]; for (const d of [18, -18, 26, -26, 12, -12]) { const x = b.door.x + d; if (x > b.x * TS + 4 && x < (b.x + b.w) * TS - 4 && !W.blocked(x, b.door.y + 5, 4)) { C.at = [x, b.door.y + 5]; return; } } },
  /* Kasabanın kenarında, ekranın dışında boş bir yer (yabancı buradan girer, kaçan buraya koşar) */
  ncEdge(t, from) {
    const P = this.player, L = (t.gates || []).map(g => [g.x * TS + 8, g.y * TS + 8]).filter(p => !this.world.blocked(p[0], p[1], 5)); if (!L.length) return null;
    const off = from ? L : L.filter(p => !this.onScreen(p[0], p[1], 50)); return (off.length ? off : L).sort((a, b) => from ? dist2(b[0], b[1], P.x, P.y) - dist2(a[0], a[1], P.x, P.y) + (dist2(a[0], a[1], from.x, from.y) - dist2(b[0], b[1], from.x, from.y)) * 0.5 : Math.random() - 0.5)[0];
  },
  ncVictim(t, k, e, r, live) {
    const P = this.player, ok = (o) => o !== e && o.kind === 'npc' && !o.dead && !o.remove && !o.hide && !o.bound && !o.hostile && !o.nc && !o.jail && !o.feud && !o.cer && !o.race && !o.job && !o.quest && !o.tale && !o.event && !o.staffOf && !o.seatB && !o.child && o.town === t.id && o.role === 'town' && o.res && !o.res.temp && o.state !== 'sit' && !this.world.indoorPx(o.x, o.y);
    if (k === 'pick' && !P.riding && !P.carry && P.money > 1 && !this.insideB && !P.masked && this.law.level === 0 && chance(0.25)) return P;
    // yol kesen, gece yalnız gezen oyuncuyu da seçebilir (en çok üç günde bir)
    if (k === 'rob' && !P.riding && !P.carry && P.money > 3 && !this.insideB && !P.masked && this.law.level === 0 && !(this.ncr.pv > this.day - 3) && chance(0.2 + Math.min(0.2, P.money / 200) - (P.isArmed ? 0.1 : 0))) { this.ncr.pv = this.day; return P; }
    if (k === 'murder' && r) { const v = this.wilWoe(r), f = v && v.who && this.wilWho(r, v.who); if (f && f.ent && ok(f.ent) && !this.ncKeep(f)) return f.ent; }   // kini olan, kin tuttuğunu arar
    const L = this.ents.filter(o => ok(o) && (k !== 'murder' || (o.res.occ !== 'keeper' && this.opOf(o.res) < 30 && !this.ncKeep(o.res))));
    if (L.length && (k === 'pick' || chance(0.6))) return this.wilDraw(L, o => (k === 'murder' ? 1 : 0.4 + Math.min(3, o.money || 0)) / (1 + this.ents.reduce((n, q) => n + (q !== o && q !== e && q.kind === 'npc' && !q.hide && !q.dead && dist2(q.x, q.y, o.x, o.y) < 120 * 120 ? 1 : 0), 0)));   // parası çok, yanında kimse yok
    if (k === 'pick') return null; if (live) return L.length ? pick(L) : null;
    // gece sokakta kimse yoksa: geç kalmış bir yolcu
    const s = pick((t.streetPts || []).filter(p => !this.onScreen(p.x, p.y, 40) && !this.world.blocked(p.x, p.y, 5))) || null; if (!s) return null;
    const lk = randomLook(), n = new NPC(s.x, s.y, 'town', { look: lk, money: rnd(1, 6) }); n.town = t.id; n.keepTown = true; n.home = { x: s.x, y: s.y, r: 130 }; n.ncTmp = 1; this.addEnt(n); return n;
  },
  ncGo(C, st) { C.st = st; C.tm = 0; const e = C.e; e.nav = null; e.navFb = null; e.act3 = null; e.gAim = false; e.mv = 0; },
  ncMask(C, on) { const e = C.e; if (on === !!C.mask) return; C.mask = on; e.look = on ? Object.assign({}, C.look, crimeMask(C.look)) : C.look; e.name = on ? Tr('Maskeli Kişi') : C.nm; },

  /* saniyede bir: gözler, süre, sahneden kopan oyuncu */
  ncScene() {
    const C = this._ncS; if (!C) return; const e = C.e, P = this.player; C.age++; if (C.ear) { const c = C.ear; C.ear = null; if (!c.nc && !c.dead && !c.remove) this.ncAlarm(C, c); }
    if (!e || e.dead) { this.ncEnd(C, 'dead'); return; }
    if (e.bound) { this.ncEnd(C, 'tied'); return; }
    if (e.remove) { this.ncEnd(C, C.did ? 'free' : 'off'); return; }
    if (C.v && C.v !== P && C.v.remove && !C.did && C.st !== 'lure') { this.cmGone(C); return; }
    const d2 = dist2(e.x, e.y, P.x, P.y);
    if (C.age > 420 || d2 > 1500 * 1500 || !C.t.spawned) { if (C.st === 'march' || C.st === 'held') this.ncJail(C, true); else this.ncEnd(C, C.did ? 'free' : 'off'); return; }
    if (e.hide || C.st === 'stash' || C.st === 'blend' || C.st === 'held' || C.st === 'march' || C.st === 'fight') return;
    if (NC_HOT.has(C.st)) {
      if (!this.outlawed(e) || e.ncw.k !== C.k) e.ncw = this.ncTag(C);
      if (!C.pl && d2 < 300 * 300 && this.onScreen(e.x, e.y, -20) && this.los(P.x, P.y, e.x, e.y)) { C.pl = 1; this.ncSeen(C); }
      for (const o of this.ents) {
        if (o === e || o === C.v || (C.mum && C.mum.has(o)) || o.kind !== 'npc' || o.dead || o.remove || o.hide || o.hostile || o.bound || o.nc || o.jail || o.child || o.cer || o.guard || o.staffOf || o.state === 'sleep' || o.role === 'bandit' || o.role === 'target' || o.role === 'hunter' || this.floorHid(o)) continue;
        if (Math.abs(o.x - e.x) > 340 || Math.abs(o.y - e.y) > 340 || !this.witnessSees(o, e.x, e.y)) continue;
        if (o.isLaw && !o.work && !o.post) this.ncAlarm(C, o); else if (!o.isLaw && C.wit < 2 && chance(0.4)) this.ncWitness(C, o);
      }
    }
  },
  ncSeen(C) { this.hintOnce('nc', Tr('Bir suça tanık oldun. Durdurabilir ya da bir kanun adamına bildirebilirsin.'), 8); this.ncr.s = { k: C.k, t: C.t.id, c: Math.round(this.clock), by: { nm: C.nm, lk: C.look, sx: C.who.sx, r: C.who.res ? C.who.res.id : null }, v: C.vn || C.pl8 || '' }; },

  /* ---------------- NPC.update kancası ---------------- */
  ncNpc(e, dt, pd) {
    const q = e.nc, C = q.C; if (!C || C.over) { e.nc = null; return false; }
    if (e.dead || e.bound) return false;
    if (q.r === 'crim') return this.ncCrim(e, C, dt, pd);
    if (e.hostile) { e.nc = null; return false; }   // oyuncuyla çatışmaya girdi
    if (q.r === 'cop') return this.ncCop(e, q, C, dt);
    if (q.r === 'quiz') return this.cmQuiz(e, q, dt);
    if (q.r === 'wit') return this.ncWit(e, q, C, dt);
    return this.ncVic(e, q, C, dt);
  },
  /* yakında onu görebilecek biri var mı */
  ncWatched(C) {
    const e = C.e, P = this.player; if (dist2(P.x, P.y, e.x, e.y) < (P.crouch ? 60 : 150) ** 2 && this.los(P.x, P.y, e.x, e.y)) return P;
    for (const o of this.ents) if (o !== e && o !== C.v && o.kind === 'npc' && !o.dead && !o.remove && !o.hide && !o.nc && !o.jail && o.state !== 'sleep' && !(o.rfLook && o.rfLook.off && o.rfLook.until > this.t) && dist2(o.x, o.y, e.x, e.y) < 130 * 130 && !this.floorHid(o) && !this.world.indoorPx(o.x, o.y) && this.los(o.x, o.y, e.x, e.y)) return o;
    return null;
  },
  ncCrim(e, C, dt, pd) {
    const P = this.player; C.tm += dt; e.talk = null; if (e.res) e.goal = null;
    if (e.hp < C.hp - 1) { C.hp = e.hp; if (C.st !== 'fight' && C.st !== 'held' && C.st !== 'march' && pd < 200) { if (e.hide) e.hide = false; return this.ncCorner(C, P); } }
    if (C.st === 'fight') {   // kanunla çatışma: kalan savaş aklı js/entities.js fight
      if (e.hp < e.maxHp * 0.42) { this.ncHeld(C, C.cop); return true; }
      if (!e.foe || e.foe.dead || e.foe.remove || C.tm > 30) { e.hostile = false; e.aggro = false; e.foe = null; this.ncGo(C, 'flee'); }
      return C.st !== 'fight';
    }
    // oyuncu silah doğrulttu
    if (!C.aim && !e.hide && C.st !== 'held' && C.st !== 'march' && C.st !== 'home' && P.isArmed && (P.aiming || P.rsAim) && pd < 150 && Math.abs(angDiff(P.aimAng !== undefined ? P.aimAng : P.ang, Math.atan2(e.y - P.y, e.x - P.x))) < 0.4 && this.los(P.x, P.y, e.x, e.y)) { C.aim = 1; return this.ncCorner(C, P); }
    if (e.swing > 0) e.swing -= dt * 4; if (C.fool > 0) { C.fool -= dt; e.mv = 0; return true; }
    if ((C.st === 'go' || C.st === 'shake' || C.st === 'sack' || C.st === 'home') && !C.alarm && this.cmTail(C, dt, pd)) return true;
    const go = (x, y, sp, near = 6, ig) => this.navGo(e, x, y, dt, sp, { near, ignore: ig || null });
    const sneak = () => { e.act3 = NC_POSE.sneak; };
    switch (C.st) {
      case 'go': {
        const tg = C.at ? C.at : C.b ? [C.b.door.x, C.b.door.y + 5] : C.h ? this.ncFlank(C) : [C.v.x, C.v.y], d = dist(e.x, e.y, tg[0], tg[1]);
        if (C.v && C.v !== P && (C.v.dead || C.v.hide || this.world.indoorPx(C.v.x, C.v.y))) return this.cmGone(C);
        if (C.v === P && (P.riding || this.insideB || P.hp <= 0)) { this.ncEnd(C, 'off'); return true; }
        if (d < 150 && C.k !== 'pick' && !C.chat) { this.ncMask(C, true); sneak(); } if ((C.k === 'murder' || C.k === 'rob') && C.v !== P && !C.chat && !C.rush && this.cmHear(C, d, dt)) return true;
        const near = C.b ? 6 : C.h ? 5 : C.k === 'rob' ? 26 : C.k === 'murder' ? 13 : 11;
        const r = go(tg[0], tg[1], C.rush ? NC.RUN + 6 : d < 150 ? (C.k === 'pick' ? 48 : NC.SNEAK) : NC.WALK + (C.v ? 10 : 0), near, C.v || null);
        if (r === 'fail' || C.tm > 75) { if (C.v && C.v !== P) return this.cmGone(C); if (C.b && !C.at && !C.far) { C.far = 1; const b = this.cmOther(C); if (b) { C.b = b; C.pl8 = this.ncPlace(C.t, b); this.ncGo(C, 'go'); return true; } } this.ncEnd(C, 'off'); return true; }
        if (r === 'arrived' || d < near + 2) this.ncGo(C, C.b || C.h ? 'look' : C.k === 'rob' ? 'demand' : C.k === 'murder' ? 'kill' : 'lift');
        return true;
      }
      case 'look': {
        sneak(); const to = C.b ? -Math.PI / 2 : Math.atan2(C.h.y - e.y, C.h.x - e.x); e.mv = 0; e.ang = turnTo(e.ang, to + Math.PI + Math.sin(C.tm * 2.1) * 1.5, dt * 5);
        if (C.tm < 2.8) return true;
        const w = C.pal || C.bold ? null : this.ncWatched(C); if (w) return this.cmSeen(C, w, pd); if (C.k !== 'arson') return this.cmDoor(C); this.ncGo(C, 'kindle'); return true;
      }
      case 'kindle': {   // meşaleyi yakar, duvara tutar
        e.mv = 0; e.act3 = NC_POSE.torch; e.ang = turnTo(e.ang, -Math.PI / 2, dt * 7); if (!e.prop3) this.propSet(e, 'torch', 0); if (!e.prop3.lit && C.tm > 1.1) { this.propSet(e, 'torch', 1); this.blzFlare(e.x, e.y, 0.5); } if (C.tm < 3.6) return true;
        if (!this.igniteB(C.b, e)) { this.propSet(e, null); this.ncEnd(C, 'off'); return true; } C.did = 1; e.say(sayPick([Tr('Şimdi ödeştik.'), Tr('Yan bakalım.'), Tr('Sabaha kül olur.')]), 2.2); this.propSet(e, null); this.ncGo(C, 'flee'); C.run = 1; return true;
      }
      case 'lure': {   // kinli olduğu kişinin kapısını çalar
        const b = C.lb, x = b.door.x, y = b.door.y + 5; if (!C.lk) { sneak(); const r = go(x, y, NC.WALK, 6); if (r === 'fail' || C.tm > 40) { this.ncEnd(C, 'off'); return true; } if (r !== 'arrived') return true; C.lk = 1; C.tm = 0; this.ncMask(C, false); Audio_.play('door_knock', { x: e.x, y: e.y }); return true; }
        e.mv = 0; e.act3 = null; e.ang = turnTo(e.ang, -Math.PI / 2, dt * 7); if (C.tm < 3.2) return true; const r = C.lr; if (!r || r.dead || r.ent || r.inside !== b || !chance(0.85 - this.wil(r).wits * 0.35)) { this.wilLearn(e, 'lure', false); e.say(sayPick([Tr('Açmıyor. Biliyor.'), Tr('Sabah da var.')]), 2.2); this.ncEnd(C, 'off'); return true; }
        this.spawnResident(r, { act: 'stroll' }); const o = r.ent; if (!o) { this.ncEnd(C, 'off'); return true; } o.x = x + 9; o.y = y + 5; o.say(sayPick([Tr('Sen mi? Bu saatte?'), Tr('Ne istiyorsun yine?')]), 2.2); o.nc = { r: 'vic', C, st: 'free' }; C.v = o; C.vn = r.name; C.chat = 1; o.pauseT = 5; e.weapon = e.weapon || 'cattleman'; this.ncGo(C, 'kill'); C.tm = -1.6; return true;
      }
      case 'lurk': {   // kuytuda: gözler gidene dek
        const s = C.sp; if (dist2(e.x, e.y, s.x, s.y) > 10 * 10 && C.tm < 14) { sneak(); if (go(s.x, s.y, NC.WALK, 6) !== 'fail') return true; }
        e.mv = 0; sneak(); e.ang += Math.sin(C.tm * 1.7) * dt * 1.6; C.lw = (C.lw || 0) + dt; if (C.lw > 5) { C.lw = 0; const tg = C.b ? C.b.door : C.h || C.v, by = this.ents.some(o => o !== e && o.kind === 'npc' && !o.dead && !o.hide && !o.nc && o.state !== 'sleep' && !this.world.indoorPx(o.x, o.y) && dist2(o.x, o.y, tg.x, tg.y) < 130 * 130) || dist2(P.x, P.y, tg.x, tg.y) < 140 * 140; if (!by || C.tm > 26) this.ncGo(C, by && C.tm > 26 && chance(0.5) ? 'act' : 'go'); }
        return true;
      }
      case 'act': {   // masum: sigara yakar, bekler, gökyüzüne bakar
        e.mv = 0; e.act3 = null; if (C.tm > 1.2 && !e.anim) this.setAnim(e, this.smoker(e) || C.b ? 'smoke' : 'watch'); if (C.tm < 6.5) return true; e.anim = null; const w = this.ncWatched(C); if (w && C.tm < 13) return true; if (w) return this.cmSeen(C, w, pd); this.ncGo(C, 'go'); return true;
      }
      case 'stone': {   // uzağa taş atar, bakan sese döner
        const w = C.act; e.mv = 0; if (!w || w.remove) { this.ncGo(C, 'look'); return true; } if (!C.thr) { C.thr = 1; e.swing = 1; const a = Math.atan2(w.y - e.y, w.x - e.x), x = w.x + Math.cos(a) * 80, y = w.y + Math.sin(a) * 80; C.sx = [x, y]; Audio_.play('swing', { x: e.x, y: e.y, vol: 0.5 }); }
        if (C.tm > 0.6 && C.thr === 1) { C.thr = 2; Audio_.thud(0.35, C.sx[0], C.sx[1]); const W = this.wil(w), hit = chance(0.88 - W.wits * 0.3); if (hit) { w.rfLook = { x: C.sx[0], y: C.sx[1], until: this.t + 9, off: 1 }; w.ang = Math.atan2(C.sx[1] - w.y, C.sx[0] - w.x); w.pauseT = Math.max(w.pauseT || 0, 7); if (w.say) w.say(sayPick([Tr('Kim var orada?'), Tr('Kedi herhalde.')]), 2); } else if (w.say) w.say(Tr('Taşı kim attı?'), 2); }
        if (C.tm > 1.5) { C.thr = 0; this.ncGo(C, 'look'); C.tm = 2; } return true;
      }
      case 'shake': { const s = C.sp, r = go(s.x, s.y, 58, 12); if (r !== 'moving' || C.tm > 14) { const lost = pd > 280 || !this.los(e.x, e.y, P.x, P.y); if (!lost && C.tn < 3) return this.cmTailed(C, pd); this.ncGo(C, C.did ? 'home' : 'go'); C.tail = 0; } return true; }
      case 'face': {   // döner sorar; cevap: ncActs
        e.mv = 0; e.ang = turnTo(e.ang, Math.atan2(P.y - e.y, P.x - e.x), dt * 7); if (!C.fs) { C.fs = 1; e.say(sayPick([Tr('Neden peşimdesin?'), Tr('Bir şey mi istedin?'), Tr('Gölgem gibisin. Ne var?')]), 3.4); this.setAnim(e, 'hips'); }
        if (C.tm > 9 || pd > 300) { C.fs = 0; e.anim = null; if (pd > 200 || chance(0.4)) this.ncGo(C, C.did ? 'home' : 'go'); else { e.say(Tr('Cevap da yok. Peki.'), 2); this.ncEnd(C, C.did ? 'free' : 'off'); } } return true;
      }
      case 'offer': {   // ortaklık
        e.ang = turnTo(e.ang, Math.atan2(P.y - e.y, P.x - e.x), dt * 7); if (pd > 34 && C.tm < 8) { go(P.x, P.y, NC.WALK, 26, P); return true; } e.mv = 0; if (!C.off) { C.off = 1; C.tm = 0; C.pl = 1; e.say(C.b ? Tr('Şu ev boş. Köşede dur, gelen olursa ıslık çal. Üçte biri senin.') : C.h ? Tr('Şu ata bir alıcım var. Gözünü dört aç, payını al.') : Tr('Bu gece kolay para var. Arkamı kolla, üçte biri senin.'), 5); this.setAnim(e, 'gesture'); }
        if (C.tm > 14 || pd > 260) { e.say(sayPick([Tr('Bir şey demedim say.'), Tr('Unut gitsin.')]), 2.2); this.ncGo(C, chance(0.5) ? 'go' : 'act'); } return true;
      }
      case 'ambush': {   // köşede bekler; gelen oyuncunun yolunu keser
        const s = C.sp; if (dist2(e.x, e.y, s.x, s.y) > 9 * 9 && C.tm < 7) { if (go(s.x, s.y, 66, 6) !== 'fail') return true; } sneak(); e.mv = 0; e.ang = turnTo(e.ang, Math.atan2(P.y - e.y, P.x - e.x), dt * 5); e.weapon = e.weapon || 'cattleman';
        if (pd < 62 && !P.riding && this.los(e.x, e.y, P.x, P.y)) { if (C.v && C.v !== P && C.v.nc) C.v.nc = null; C.k = 'rob'; C.b = C.h = null; C.v = P; C.vn = P.name; C.amb = 1; this.ncMask(C, true); this.ncGo(C, 'demand'); return true; } if (C.tm > 20) { this.ncMask(C, false); this.ncGo(C, 'go'); C.tail = 0; } return true;
      }
      case 'split': {   // iş bitti: ortağın payı
        if (pd > 420 || C.tm > 26) { this.ncGo(C, 'home'); return true; } if (pd > 30) { go(P.x, P.y, 62, 24, P); return true; } e.mv = 0; e.ang = turnTo(e.ang, Math.atan2(P.y - e.y, P.x - e.x), dt * 7); const m = Math.max(1, Math.round((C.cash || 4) * 0.5 * 100) / 100); C.cash = Math.max(0, C.cash - m); C.pal = 2; this.earn(m, Tr('Payın')); this.addHonor(-2); e.say(sayPick([Tr('Seninle iş yapılır.'), Tr('Üçte biri. Say istersen.')]), 3); this.ncGo(C, 'home'); return true;
      }
      case 'knock': {   // önce kapıyı çalar: ses yoksa ev boştur
        e.mv = 0; e.act3 = null; e.ang = turnTo(e.ang, -Math.PI / 2, dt * 7); if (!C.knk) { C.knk = 1; this.ncMask(C, false); Audio_.play('door_knock', { x: e.x, y: e.y }); } if (C.tm < 3) return true;
        const r = this.residents(C.t).find(q => q.home === C.b && !q.dead && !q.ent && q.inside === C.b && !OCCS[q.occ].kid && q !== C.who.res); if (r && chance(0.72)) { this.spawnResident(r, { act: 'stroll' }); const o = r.ent; if (o) { o.x = C.b.door.x + 7; o.y = C.b.door.y + 9; o.say(sayPick([Tr('Bu saatte kim o?'), Tr('Evet? Ne var?')]), 2.4); o.pauseT = 5; e.say(sayPick([Tr('Yanlış kapı. Kusura bakmayın.'), Tr('Doktor burada mı oturuyor?')]), 2.6); } C.shy = (C.shy || 0) + 1; const b = C.shy < 3 && this.cmOther(C); if (b && chance(0.6)) { C.b = b; C.knk = 0; C.pl8 = this.ncPlace(C.t, b); this.ncGo(C, 'go'); } else this.ncEnd(C, 'off'); return true; }
        this.ncMask(C, true); if (!r) C.wake = -1; this.ncGo(C, 'pick'); C.pn = -1; return true;
      }
      case 'smash': {
        e.mv = 0; e.ang = turnTo(e.ang, -Math.PI / 2, dt * 8); if (C.tm > 0.7 && !C.brk) { C.brk = 1; e.swing = 1; const x = C.b.door.x + 22, y = C.b.door.y - 4; Audio_.play('bottle', { x, y }) || Audio_.thud(0.7, x, y); this.noise(x, y, 260, 'loud'); this.parts.burst('chip', x, y, 8, 30, 0.6, 1.6); const c = this.ncCops(C, x, y, 260)[0]; if (c) C.ear = c; }
        if (C.tm > 1.8) { C.brk = 0; this.cmIn(C, true); } return true;
      }
      case 'pick': {
        LowPose.hold(e, 'lock'); e.mv = 0; e.ang = turnTo(e.ang, -Math.PI / 2, dt * 7);
        const n = Math.floor(C.tm / 0.85); if (n !== C.pn) { C.pn = n; Audio_.play('lock_pin', { x: e.x, y: e.y, vol: 0.5 }); }
        if (C.tm > 1.5 && C.tm < 7 && !C.pal && !C.bold && (C.pw = (C.pw || 0) - dt) <= 0) { C.pw = 1.1; const w = this.ncWatched(C); if (w) return this.cmSeen(C, w, pd); }
        if (C.tm > 7.5) { if (!C.bad && chance(0.16 - this.wil(e).wits * 0.12)) { C.bad = 1; this.wilLearn(e, 'pick', false); e.say(sayPick([Tr('Lanet kilit!'), Tr('Uç kırıldı.')]), 2); return this.cmDoor(C); } this.wilLearn(e, 'pick', true); Audio_.play('door_open', { x: e.x, y: e.y, vol: 0.5 }); this.cmIn(C, false); }
        return true;
      }
      case 'in': {
        e.x = C.b.door.x; e.y = C.b.door.y + 4; e.mv = 0;
        if (C.wake && C.tm > C.wake) { C.wake = 0; if (this.ncWake(C)) { this.cmTrap(C, 'awake'); if (C.st !== 'in') return true; } }
        if (C.alarm && !C.sg && this.cmCops(C).some(c => dist2(c.x, c.y, e.x, e.y) < 60 * 60)) { C.sg = 1; this.cmTrap(C, 'siege'); if (C.st !== 'in') return true; }
        if (C.warn) { C.warn = 0; C.run = 1; C.tm = Math.max(C.tm, C.len); }
        if (C.tm > C.len) { e.hide = false; e.ang = Math.PI / 2; Audio_.play('door_open', { x: e.x, y: e.y, vol: 0.4 }); const cut = C.pal && this.wil(e).greed > 0.62 && this.wil(e).heart < 0.42; this.ncGo(C, C.run ? 'flee' : C.pal && !cut ? 'split' : 'sack'); e.carry2 = 'crate'; if (cut && !C.run) { C.pal = 0; C.sold = 1; e.say(sayPick([Tr('Pay mı? Ne payı?'), Tr('Hesap değişti, ortak.')]), 2.6); this.ncGo(C, 'flee'); C.run = 1; } }
        return true;
      }
      case 'calm': {
        const h = C.h; if (!h || h.remove || h.dead || h.rider) { this.ncEnd(C, 'off'); return true; }
        e.mv = 0; e.ang = turnTo(e.ang, Math.atan2(h.y - e.y, h.x - e.x), dt * 6); if (!e.anim) this.setAnim(e, 'pat', 3); if (C.tm < 2.8) return true;
        if (!C.kik && chance(0.1)) { C.kik = 1; Audio_.neigh(h.x, h.y); this.noise(h.x, h.y, 160, 'loud'); C.tm = 0.6; return true; }   // at huysuzlandı
        this.ncGo(C, 'mount'); return true;
      }
      case 'swipe': { const h = C.h; if (!h || h.remove || h.rider) { this.ncGo(C, 'flee'); return true; } const r = go(h.x + 12, h.y + 8, NC.RUN + 2, 10, h); if (r === 'arrived' || dist2(e.x, e.y, h.x, h.y) < 20 * 20) this.ncGo(C, 'mount'); else if (r === 'fail' || C.tm > 9) { C.h = null; this.ncGo(C, 'flee'); } return true; }
      case 'mount': {
        const h = C.h; if (!h || h.remove || h.rider) { this.ncEnd(C, 'off'); return true; } e.anim = null;
        const sx = e.x, sy = e.y; h.remove = true; e.mounted = Object.assign({ col: '#7a5434', mane: '#1a1410', blanket: '#5a4a3a' }, h.look); e.x = h.x; e.y = h.y; e.ang = e.hAng = h.ang; C.did = 1;
        Juice.hop(e, true, { sx, sy, hx: h.x, hy: h.y, ha: h.ang }); if (chance(0.7)) Audio_.neigh(e.x, e.y); this.ncGo(C, 'ride'); this.ncOwner(C); return true;
      }
      case 'ride': {
        if (!C.way) { const g = this.ncEdge(C.t, e) || [e.x, e.y], a = Math.atan2(g[1] - C.t.cy, g[0] - C.t.cx); C.way = [g, [g[0] + Math.cos(a) * 1300, g[1] + Math.sin(a) * 1300]]; }
        if (!e.mounted) { this.ncGo(C, 'flee'); return true; }
        const w = C.way[0], r = this.navGo(e, w[0], w[1], dt, NC.RIDE, { near: 40 }); if (r === 'arrived' || (r === 'fail' && C.way.length > 1)) C.way.shift(); if (!C.way.length || r === 'fail') C.way = [[e.x + (e.x - P.x), e.y + (e.y - P.y)]];
        if (pd > 640 && !this.onScreen(e.x, e.y, 60)) { this.ncEnd(C, 'free'); e.remove = true; } return true;
      }
      case 'demand': {
        const v = C.v; if (v.dead || v.remove) { this.ncGo(C, 'flee'); return true; } if (v === P) return this.ncStick(C, dt, pd);
        e.mv = 0; e.ang = turnTo(e.ang, Math.atan2(v.y - e.y, v.x - e.x), dt * 7); e.gAim = true; if (v.nc) v.nc.st = 'held';
        if (!C.said) { C.said = 1; e.say(sayPick([Tr('Ellerini kaldır! Neyin varsa ver!'), Tr('Sessiz ol. Keseni çıkar.'), Tr('Bağırma. İkimiz de evimize gidelim.')]), 3); }
        if (C.tm > 1.5 && !C.vk) { this.cmVictim(C); if (C.st !== 'demand') return true; }
        if (C.ran > 0 && (C.ran -= dt) <= 0) { this.cmRan(C); return true; }
        if (C.tm > 5) { C.did = 1; const m = Math.round((v.money || 0) * 100) / 100; v.money = 0; C.cash = m; if (v.nc) v.nc.st = 'robbed'; this.ncGo(C, 'flee'); C.run = 1; }
        return true;
      }
      case 'chase': { const v = C.v; if (v.dead || v.remove || C.tm > 6 || this.ncCops(C, e.x, e.y, 200).length) { C.run = 1; this.ncGo(C, 'flee'); return true; } const d = dist(e.x, e.y, v.x, v.y); if (d < 17) { if (v.nc) v.nc.st = 'held'; C.vk = 'give'; C.ran = 0; this.ncGo(C, 'demand'); C.tm = 2; v.say(sayPick([Tr('Tamam! Al!'), Tr('Dur, vurma!')]), 2); return true; } go(v.x, v.y, NC.RUN + 4, 12, v); return true; }
      case 'scrap': {   // kurbanla yumruk yumruğa
        const v = C.v; if (v.dead || v.remove || v.bound) { C.did = 1; const m = Math.round((v.money || 0) * 100) / 100; v.money = 0; C.cash = m; C.run = 1; if (v.nc) v.nc = null; this.ncGo(C, 'flee'); return true; } const r = this.npcBout(e, v, dt, C); if (r === 'x') { C.run = 1; this.ncGo(C, 'flee'); return true; } if (r === 'b') { e.collapse = null; if (v.nc) { v.nc = null; } this.ncHeld(C, null); C.by = 0; C.cop = v; v.nc = { r: 'cop', C, t: 60 }; v.say(sayPick([Tr('Şimdi şerife gidiyoruz.'), Tr('Bir daha kime bulaştığına bak.')]), 3); } return true;
      }
      case 'purse': { const b = C.body; if (!b || !this.bodyOn(b)) { this.ncGo(C, 'flee'); return true; } if (dist2(e.x, e.y, b.x, b.y) > 13 * 13 && C.tm < 4) { go(b.x, b.y, 40, 11); return true; } e.mv = 0; C.pt = (C.pt || 0) + dt; LowPose.hold(e, 'loot', { x: b.x, y: b.y, dur: 3 }); e.ang = turnTo(e.ang, Math.atan2(b.y - e.y, b.x - e.x), dt * 8); if (C.pt < 3) return true; C.cash = Math.round(((C.cash || 0) + rnd(1, 5)) * 100) / 100; this.ncGo(C, 'watch'); C.tm = 2.6; return true; }
      case 'cry': {   // kendi cinayetini ihbar eder
        e.weapon = null; const c = this.ncCops(C, e.x, e.y, 900)[0]; if (!C.cs) { C.cs = 1; e.say(sayPick([Tr('Yardım edin! Birini öldürmüşler!'), Tr('Cinayet! Gelin, çabuk!')]), 3); this.setAnim(e, 'gasp'); } if (!c || C.tm > 26) { this.ncEnd(C, 'free'); return true; }
        if (dist2(e.x, e.y, c.x, c.y) > 30 * 30) { go(c.x, c.y, 62, 24, c); return true; } e.mv = 0; e.ang = turnTo(e.ang, Math.atan2(c.y - e.y, c.x - e.x), dt * 6); if (!C.ct) { C.ct = C.tm; e.say(C.acc ? Tr('Şu yabancı! Cesedin başındaydı!') : Tr('Karanlıkta biri kaçtı. Yüzünü görmedim!'), 3.4); this.setAnim(e, 'point'); if (C.acc) this.cmBlame(C, c); else c.say(Tr('Sen burada kal. Bakıyorum.'), 2.6); } if (C.tm - C.ct > (C.acc ? 14 : 5)) { if (c.nc && c.nc.r === 'quiz') return true; this.ncEnd(C, 'free'); } return true;
      }
      case 'stash': {   // kuytuda: arayanlar gidene dek
        const s = C.sp; if (dist2(e.x, e.y, s.x, s.y) > 9 * 9 && C.tm < 9) { if (go(s.x, s.y, NC.RUN, 6) !== 'fail') return true; } sneak(); e.mv = 0; const [c, cd] = this.cmNear(C); if (c) e.ang = turnTo(e.ang, Math.atan2(c.y - e.y, c.x - e.x), dt * 3); else e.ang += Math.sin(C.tm * 1.4) * dt;
        C.sw = !c || cd > 230 ? (C.sw || 0) + dt : 0; if (C.sw > 7 || C.tm > 70) { this.ncMask(C, false); C.run = 0; C.to = null; this.ncGo(C, 'home'); } return true;
      }
      case 'blend': {   // üstünü değiştirdi: kalabalığın içinde
        const s = C.sp, x = s.who && !s.who.remove && !s.who.hide ? s.who.x + 16 : s.x, y = s.who && !s.who.remove && !s.who.hide ? s.who.y + 6 : s.y; if (dist2(e.x, e.y, x, y) > 14 * 14 && C.tm < 22 && !C.bs) { if (go(x, y, 36, s.b ? 7 : 9, s.who || null) !== 'fail') return true; } e.mv = 0; if (!C.bs) { C.bs = 1; if (s.sit) { e.state = 'sit'; e.x = s.x; e.y = s.y; if (s.ang !== undefined) e.ang = s.ang; } else if (s.b) { e.remove = true; if (C.who.res) { C.who.res.inside = s.b; C.who.res.until = this.clock + 60; } this.ncEnd(C, 'free'); return true; } }
        if (s.sit) this.sitTick(e, dt); else this.standTick(e, dt, 0.6); C.sw = (C.sw || 0) + dt; if (C.sw > 15 && this.cmNear(C)[1] > 150) { e.state = 'idle'; C.run = 0; C.to = null; this.ncGo(C, 'home'); } return true;
      }
      case 'kill': {
        const v = C.v; if (C.tm < 0) { e.mv = 0; e.ang = turnTo(e.ang, Math.atan2(v.y - e.y, v.x - e.x), dt * 8); return true; } if (!C.sw1) { C.sw1 = 1; e.swing = 1; Audio_.play('swing', { x: e.x, y: e.y, rate: 1.2 }); } e.mv = 0; e.ang = turnTo(e.ang, Math.atan2(v.y - e.y, v.x - e.x), dt * 12); e.swing = Math.max(0, 1 - C.tm * 3.2);
        if (C.tm > 0.24 && !C.did) { C.did = 1; C.body = v; v.nc = null; v.act3 = null; v.hurtBy = null; v.hurt(999, 'npc', 'melee'); v.looted = true; Audio_.play('hit_flesh', { x: v.x, y: v.y }); }
        if (C.tm > 1.1) { e.swing = 0; this.ncGo(C, 'watch'); } return true;
      }
      case 'watch': {
        sneak(); e.mv = 0; e.ang += Math.sin(C.tm * 2.6) * dt * 2.4; if (C.tm < 3.4) return true;
        if (!C.body) { this.ncGo(C, 'flee'); C.run = 1; return true; } this.cmAfter(C); return true;
      }
      case 'haul': {
        const B = e.bury, b = C.body; if (!B || !b || !this.bodyOn(b)) { e.bury = null; this.ncGo(C, 'flee'); return true; }
        B.t += dt; this.graveHaul(e, B, B.g, b, dt, dt); B.w = 1; if (B.ph !== 'done') return true;
        if (C.wet) { this.ncGo(C, 'dump'); return true; }
        this.buryDrop(e); const s = this.graveSpot(b); if (!s) { this.ncGo(C, 'flee'); return true; }
        const g = new Grave(s[0], s[1], s[2], b); this.addEnt(g); const c = Math.cos(g.ang), n = Math.sin(g.ang), bd = (b.x - g.x) * -n + (b.y - g.y) * c; let sd = bd > 0 ? -1 : 1; if (this.world.blocked(g.x - n * sd * GRAVE.STAND, g.y + c * sd * GRAVE.STAND, 3)) sd = -sd; g.side = sd;
        this.ncGo(C, 'bury'); e.bury = { g, t: 0, w: 0, x: g.x - n * sd * GRAVE.STAND, y: g.y + c * sd * GRAVE.STAND, stroke: -1, out: 0, tip: null }; C.g = g; return true;
      }
      case 'bury': {
        if (!e.bury) { this.ncGo(C, 'home'); return true; }
        this.buryTick(e, dt, null); if (C.g && C.g.done) { C.hid = 1; e.bury = null; this.ncGo(C, 'home'); } return true;
      }
      case 'dump': {
        const b = C.body, B = e.bury, q = B && B.g.hb; e.mv = 0; if (!q) { this.ncGo(C, 'home'); return true; }
        const k = clamp(C.tm / 1.1, 0, 1); q.fx = lerp(C.sh[0], C.wet[0], k); q.fy = lerp(C.sh[1], C.wet[1], k); b.x = q.fx; b.y = q.fy; B.bend = 1 - k; e.ang = turnTo(e.ang, Math.atan2(b.y - e.y, b.x - e.x), dt * 6);
        if (k >= 1) { this.buryDrop(e); b.x = C.wet[0]; b.y = C.wet[1]; Audio_.play('splash', { x: b.x, y: b.y }); if (Phys.on) Phys.splash(b.x, b.y, null, 0.9); this.parts.burst('splash', b.x, b.y, 9, 24, 0.7, 3); C.hid = 2; this.ncGo(C, 'home'); }
        return true;
      }
      case 'lift': {
        const v = C.v; e.mv = 0.3; e.ang = turnTo(e.ang, Math.atan2(v.y - e.y, v.x - e.x), dt * 9); if (C.tm < 0.55) return true;
        C.did = 1; C.run = 1; if (v === P) { C.cash = Math.round(Math.min(4, Math.max(0.2, P.money * 0.06)) * 100) / 100; P.money -= C.cash; C.mine = 1; C.pl = 1; this.ncSeen(C); UI.feed(Tr`Cebinden ${fmtMoney(C.cash)} çaldılar!`, 'warn'); Juice.kick && Juice.kick(0.4); }
        else { C.cash = Math.round((v.money || 0) * 100) / 100; v.money = 0; if (v.nc) { v.nc.st = 'robbed'; v.nc.t = 1.2; } }
        this.ncGo(C, 'flee'); return true;
      }
      case 'sack': case 'home': case 'flee': {
        if (C.st === 'flee' && (C.thk = (C.thk === undefined ? 1.2 : C.thk) - dt) <= 0) { C.thk = rnd(2, 3.2); if (this.cmFlee(C, pd)) return true; }
        const run = C.st === 'flee', H = C.who.res && !run ? C.who.res.home : null; if (!C.to || C.toR !== run) { C.toR = run; C.to = H ? this.frontAt(H, 0, 6) : this.ncEdge(C.t, run ? e : null) || [e.x, e.y]; }
        if (C.st === 'home' && C.tm > 1.5) this.ncMask(C, false);
        // koşan yorulur; kanun adamı yakınsa bir çıkıştan ötekine kaçar
        const cop = run && C.alarm ? this.ents.find(o => o.nc && o.nc.r === 'cop' && o.nc.C === C && dist2(o.x, o.y, e.x, e.y) < 280 * 280) : null, r = go(C.to[0], C.to[1], run ? NC.RUN + (C.leg || (C.leg = rnd(-5, 9))) - clamp((C.tm - 5) * 2, 0, 24) : NC.WALK, 8);
        if (r === 'arrived' || r === 'fail' || C.tm > 70 || (run && !C.alarm && C.tm > 9 && pd > 380 && !this.onScreen(e.x, e.y, 30))) { if (cop && r !== 'moving' && (C.lap = (C.lap || 0) + 1) < 4) { const L = (C.t.gates || []).map(g => [g.x * TS + 8, g.y * TS + 8]).filter(p => dist2(p[0], p[1], e.x, e.y) > 90 * 90); C.to = L.length ? pick(L) : null; e.nav = null; if (!C.to) C.toR = null; } else this.ncEnd(C, 'free'); }
        return true;
      }
      case 'scrap2': if (C.tm > 0.5 && !this.ents.some(o => o.nc && o.nc.civ && o.nc.C === C)) { C.run = 1; this.ncGo(C, 'flee'); } return true;   // araya girenle dövüş: ncCop yürütür
      case 'held': {
        e.mv = 0; e.act3 = null; if (!e.anim || e.anim.k !== 'handsup') e.anim = { k: 'handsup', t: 0, dur: 1e9 }; const f = C.by ? P : C.cop; if (f) e.ang = turnTo(e.ang, Math.atan2(f.y - e.y, f.x - e.x), dt * 6);
        if (C.by) { if (C.cop) C.by = 0; else if (pd > 260 || C.tm > 60) { e.anim = null; e.say(sayPick([Tr('Şanslı gecem!'), Tr('Görüşmemek üzere!')]), 2); this.ncGo(C, 'flee'); C.run = 1; C.aim = 0; } return true; }
        if (!C.cop || C.cop.dead || C.cop.remove || C.cop.hostile) { e.anim = null; this.ncGo(C, 'flee'); C.run = 1; return true; }
        if (C.tm > 2.4 && dist2(C.cop.x, C.cop.y, e.x, e.y) < 26 * 26) { e.anim = null; this.ncGo(C, 'march'); } return true;
      }
      case 'march': {
        const c = C.cop, b = this.jailOffice(C.t); if (!b) { this.ncEnd(C, 'off'); return true; }
        if (!c || c.dead || c.remove || c.hostile) { e.anim = null; this.ncGo(C, 'flee'); C.run = 1; return true; }
        if (dist2(c.x, c.y, e.x, e.y) > 60 * 60) { e.mv = 0; e.act3 = JAIL_POSE.cuff; return true; }
        const r = go(b.door.x, b.door.y + 5, 31, 6, c); e.act3 = JAIL_POSE.cuff; if (r === 'arrived' || r === 'fail' || C.tm > 70) this.ncJail(C); return true;
      }
    }
    return false;
  },
  ncFlank(C) { const h = C.h, a = h.ang + Math.PI / 2; for (const s of [1, -1]) { const x = h.x + Math.cos(a) * 13 * s, y = h.y + Math.sin(a) * 13 * s; if (!this.world.blocked(x, y, 4)) return [x, y]; } return [h.x, h.y + 13]; },

  /* ---------------- cesedi gizle ---------------- */
  ncPathLen(L) { let d = 0; for (let i = 1; i < L.length; i++) d += Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]); return d; },
  ncHide(C) {
    const b = C.body, W = this.world, e = C.e; let best = null;
    const tryTo = (x, y, bonus) => { const L = TownPath.local(b.x, b.y, x, y, 4.2, 12); if (!L || L.length < 2) return null; const d = this.ncPathLen(L) - bonus; if (d < 640 && (!best || d < best.d)) best = { d, L, x, y }; return best; };
    // su: en yakın kıyı
    let sh = null; for (let r = 2; r <= 34 && !sh; r += 2) for (let k = 0; k < 20; k++) { const a = k / 20 * TAU, x = b.x + Math.cos(a) * r * 16, y = b.y + Math.sin(a) * r * 16; if (W.isWaterPx(x, y)) { let q = r * 16; while (q > 0 && W.isWaterPx(b.x + Math.cos(a) * q, b.y + Math.sin(a) * q)) q -= 6; const lx = b.x + Math.cos(a) * (q - 5), ly = b.y + Math.sin(a) * (q - 5); if (!W.blocked(lx, ly, 4) && !W.indoorPx(lx, ly) && W.waterDepth(x, y) > 2) { sh = { lx, ly, wx: b.x + Math.cos(a) * (q + 20), wy: b.y + Math.sin(a) * (q + 20) }; break; } } }
    if (sh && (C.force === 'water' || (C.force !== 'grave' && chance(0.6)))) { tryTo(sh.lx, sh.ly, 0); if (best) C.wet = [sh.wx, sh.wy]; }
    if (!best) for (let k = 0; k < 26; k++) { const a = Math.random() * TAU, r = rnd(90, 420), x = b.x + Math.cos(a) * r, y = b.y + Math.sin(a) * r; if (!this.diggable(x, y) || W.blocked(x, y, 14) || W.townAt(x, y, -6) || !this.graveSpot({ x, y, ang: b.ang || 0 })) continue; tryTo(x, y, 0); if (best && best.d < 240) break; }
    if (!best) return false;
    this.ncGo(C, 'haul'); const L = best.L.slice(1).map(p => [p[0], p[1]]), g = { x: -1e6, y: -1e6, ang: 0, dig: 0, lay: 0, fill: 0, turn: 0, body: b, hb: null, from3: null, drawFill() {} }; C.sh = L[L.length - 1];
    e.bury = { g, t: 0, w: 0, ph: null, goal: L, x: e.x, y: e.y, stroke: -1, out: 0, tip: null }; return true;
  },
  /* çekilen kişi bırakılır */
  buryDrop(e) { const B = e.bury; if (B && B.g && B.g.body && B.g.body.gr === B.g) { B.g.body.gr = null; if (!B.g.kind) { B.g.hb = B.g.from3 = null; } } e.bury = null; },
  /* toprağa verilen (js/groundwork.js buried): yeri unutulmaz, kazılırsa katilin adı çıkar */
  ncBuried(g, e) {
    const b = g.body, C = e.nc && e.nc.C; g.body = null; g.who = b.name; b.remove = true; if (!C) return;
    this.ncr.b.push({ x: Math.round(g.x), y: Math.round(g.y), vn: b.name, d: this.day, t: C.t.id, by: { nm: C.nm, lk: C.look, sx: C.who.sx, r: C.who.res ? C.who.res.id : null } }); while (this.ncr.b.length > 12) this.ncr.b.shift();
  },
  ncCase(g) { return this.ncr.b.find(q => Math.abs(q.x - g.x) < 6 && Math.abs(q.y - g.y) < 6) || null; },
  ncExhume(g) {
    const q = this.ncCase(g); if (!q) return; this.ncr.b.splice(this.ncr.b.indexOf(q), 1); g.flat = 0.99; g.born = this.clock; Audio_.play('shovel', { x: g.x, y: g.y });
    this.ncr.s = { k: 'murder', t: q.t, c: Math.round(this.clock), by: q.by, v: q.vn, sure: 1 }; UI.feed(Tr`Toprağın altında ${q.vn} yatıyor. Avucunda ${q.by.nm} adına işli bir mendil var.`, 'warn'); UI.help(Tr('Kanıtı bir kanun adamına götür.'), 7);
  },

  /* ---------------- görenler ---------------- */
  ncWitness(C, o, sure) {
    if (!sure && o.res) { const w = this.cmWitness(C, o); if (w && (w.k === 'hush' || w.k === 'sell')) { C.wit += w.k === 'sell' ? 0.5 : 0.25; (C.mum || (C.mum = new Set())).add(o); this.cmSecret(C, o, w.k === 'sell'); if (dist2(o.x, o.y, C.e.x, C.e.y) < 200 * 200) { o.state = 'flee'; o.t = 4; o.threat = C.e; } return; } if (w && w.k === 'stop') { C.wit++; o.nc = { r: 'cop', C, t: 26, civ: 1 }; o.goal = null; o.nav = null; o.anim = null; o.state = 'idle'; o.say(sayPick([Tr('Hey! Bırak onu!'), Tr('Dur orada, serseri!'), Tr('Benim kasabamda olmaz!')]), 2.6); this.cmFace(C, o); return; } }
    C.wit++; o.nc = { r: 'wit', C, t: 45, tt: 0 }; o.goal = null; o.nav = null; o.anim = null; if (o.state === 'sit' || o.state === 'walk') o.state = 'idle';
    o.say({ burgle: pick([Tr('Hırsız var!'), Tr('Hey! Orası senin evin değil!')]), horse: pick([Tr('Atı çalıyorlar!'), Tr('Durdurun şu atlıyı!')]), rob: pick([Tr('Soygun var!'), Tr('Şerif! Şerif!')]), murder: pick([Tr('Cinayet! Yardım edin!'), Tr('Onu öldürdü! Gördüm!')]), arson: pick([Tr('Kundakçı! Evi yakıyor!'), Tr('Ateş! Durdurun onu!')]), pick: pick([Tr('Yankesici! Tutun!'), Tr('Keseyi aldı! Koşuyor!')]) }[C.k], 2.8); this.ncShout(C, o);
  },
  /* Bağırışı duyan kanun adamı koşar gelir */
  cmFace(C, o) { const e = C.e; if (e.hide || C.st === 'held' || C.st === 'march' || C.st === 'fight' || C.st === 'scrap' || C.st === 'flee' || C.st === 'ride') return; const W = this.wil(e), k = this.cmThink(C, 'stopped', [{ k: 'flee', v: 0.6, p: 0.65, c: 0.25, why: 'kaçar' }, { k: 'stand', v: 0.6, p: 0.15 + W.nerve * 0.5, c: 0.4, b: W.temper * 0.12, why: 'karşı durur' }]); if (C.v && C.v !== this.player && C.v.nc && C.v !== o) { C.v.nc.st = 'run'; C.v.nc.t = 5; C.v.anim = null; } if (k && k.k === 'stand') C.stand = o; this.ncGo(C, 'flee'); C.run = 1; },
  ncShout(C, o) { const c = this.ncCops(C, o.x, o.y, 380)[0]; if (c && !C.alarm) C.ear = c; },   // ncScene: bir an sonra
  /* Devriye: kasabanın bir kanun adamı sokakları dolaşır, gece elinde fenerle */
  lawPatrol(e) {
    if (e.work || e.post || e.guard || !e.town) return null; const t = this.world.towns.find(q => q.id === e.town); if (!t || !t.streetPts || !t.streetPts.length) return null;
    const first = this.ents.find(o => o.kind === 'npc' && o.isLaw && !o.work && !o.post && !o.dead && !o.remove && o.town === e.town), night = this.hour >= 21 || this.hour < 5; e.lantern = night && first === e ? 1 : undefined;
    if (first !== e && !(night && chance(0.5))) return null;
    for (let k = 0; k < 6; k++) { const s = pick(t.streetPts), d = dist2(s.x, s.y, e.x, e.y); if (d > 120 * 120 && d < 620 * 620 && !this.world.blocked(s.x, s.y, 5)) return { x: s.x, y: s.y }; } return null;
  },
  ncWit(o, q, C, dt) {
    if ((q.t -= dt) <= 0) { o.nc = null; return false; } q.tt -= dt; if (q.tt <= 0) { q.tt = 1.5; q.tg = this.reportTarget(o); }
    const g = q.tg; if (!g || (C.alarm && q.t < 40)) { o.nc = null; o.state = 'flee'; o.t = 5; o.threat = C.e; return false; }
    const x = g.door ? g.door.x : g.x, y = g.door ? g.door.y + 4 : g.y, near = g.door ? 9 : 22, r = this.navGo(o, x, y, dt, 64, { near, ignore: g.door ? null : g });
    if (r === 'arrived' || dist2(o.x, o.y, x, y) < (near + 4) ** 2) { o.say({ burgle: Tr`Şerif! ${C.pl8} soyuluyor!`, horse: Tr('Bir at çaldılar! Şu yana sürdü!'), rob: Tr('Silahlı biri yol kesiyor!'), murder: Tr('Birini öldürdü! Koşun!'), arson: Tr`Şerif! ${C.pl8} yakılıyor!`, pick: Tr('Şu koşan! Hırsız o!') }[C.k], 3); o.nc = null; const cop = g.kind === 'npc' ? g : this.ncCops(C, x, y, 900)[0]; if (cop) this.ncAlarm(C, cop); o.state = 'idle'; o.t = 3; }
    return true;
  },
  ncCops(C, x, y, r) { return this.ents.filter(o => o.kind === 'npc' && o.isLaw && !o.dead && !o.remove && !o.hide && !o.bound && !o.hostile && !o.work && !o.post && !o.nc && !o.feud && !o.guard && dist2(o.x, o.y, x, y) < r * r).sort((a, b) => dist2(a.x, a.y, x, y) - dist2(b.x, b.y, x, y)); },
  /* Kanun haberdar: en yakın iki kanun adamı peşine düşer */
  ncAlarm(C, cop, told) {
    if (C.over || !this.jailOffice(C.t)) return; const L = [cop, ...this.ncCops(C, cop.x, cop.y, 480)].filter((o, i, a) => o && !o.nc && !o.work && !o.post && !o.hostile && a.indexOf(o) === i).slice(0, 2 - Math.min(1, (C.cops || 0)));
    for (const o of L) { o.nc = { r: 'cop', C, t: 60, m: 'last' }; if (C.cops && !C.gate && C.did && this.wil(o).wits > 0.38) { C.gate = 1; o.nc.m = 'cut'; } o.anim = null; o.talk = null; o.nav = null; if (o.state !== 'idle') o.state = 'idle'; C.cops = (C.cops || 0) + 1; }
    if (!L.length) return; if (!C.alarm) L[0].say(told ? Tr('Göster, nerede?') : pick([Tr('Dur! Kanun!'), Tr('Olduğun yerde kal!'), Tr('Kıpırdama!')]), 2.5); C.alarm = 1; C.px = C.e.x; C.py = C.e.y;
    const e = C.e; if (e.hide || C.st === 'held' || C.st === 'march' || C.st === 'fight' || C.st === 'flee' || C.st === 'ride' || C.st === 'swipe' || C.st === 'stash' || C.st === 'blend') { C.run = 1; return; } if (C.st === 'cry') { C.cry = 0; e.say(Tr('Ne? Hayır! Ben haber verdim!'), 2.6); }
    if (C.v && C.v !== this.player && C.v.nc && C.st === 'demand') { C.v.nc.st = 'run'; C.v.nc.t = 4; C.v.anim = null; }
    if (dist2(cop.x, cop.y, e.x, e.y) < 260 * 260 || C.did) this.ncSpook(C);
  },
  ncSpook(C) { const e = C.e; if (e.bury) this.buryStop(e); e.bury = null; e.hide = false; C.run = 1; if (C.did && C.k !== 'horse') { this.ncGo(C, 'flee'); if (!e.said3) { e.said3 = 1; e.say(sayPick([Tr('Kahretsin!'), Tr('Tüh!'), Tr('Beni tanımıyorsunuz!')]), 2); } } else if (!C.did) { this.ncGo(C, 'flee'); } },
  ncCop(c, q, C, dt) {
    const e = C.e; if ((q.t -= dt) <= 0 || !e || e.remove || e.dead) { this.ncFree(c); return false; }
    if (C.st === 'held' || C.st === 'march') {
      if (C.by && !C.cop) C.cop = c; if (C.cop !== c) { this.ncFree(c); return false; } q.t = Math.max(q.t, 20); const d = dist(c.x, c.y, e.x, e.y);
      c.gAim = C.st === 'held'; if (d > 18) this.ncRun(c, q, e, dt, C.st === 'march' ? 42 : 70, 15); else { c.mv = 0; c.ang = turnTo(c.ang, Math.atan2(e.y - c.y, e.x - c.x), dt * 7); } return true;
    }
    if (q.civ && (C.st === 'stash' || C.st === 'blend' || (!this.los(c.x, c.y, e.x, e.y) && (q.ls = (q.ls || 0) + dt) > 2.5) || dist2(c.x, c.y, e.x, e.y) > 330 * 330)) { c.say(sayPick([Tr('Kaçtı, tabansız!'), Tr('Bacaklarım yetmedi.')]), 2.4); this.ncFree(c); return true; }
    if (!q.civ && !e.hide && this.cmCopMind(c, q, C, dt)) return true; if (c.nc !== q) return true;
    const tx = e.hide && C.b ? C.b.door.x + 12 : e.x, ty = e.hide && C.b ? C.b.door.y + 14 : e.y, d = dist(c.x, c.y, tx, ty);
    if (e.hide) { if (d > 12) this.navGo(c, tx, ty, dt, 62, { near: 8 }); else { c.mv = 0; c.gAim = true; c.ang = turnTo(c.ang, -Math.PI * 0.75, dt * 5); if ((q.kn = (q.kn || 0) - dt) <= 0) { q.kn = 5; Audio_.play('door_knock', { x: c.x, y: c.y }); c.say(sayPick([Tr('Çık dışarı! Ellerini görelim!'), Tr('Ev sarıldı! Yani, ikimiz varız!')]), 2.5); } } return true; }
    if (e.mounted && d > 430) { c.say(sayPick([Tr('Atı var! Yetişemeyiz.'), Tr('Yüzünü gördün mü? İlanını asarız.')]), 3); this.ncFree(c); return false; }
    if (!C.fo && !q.civ && e.weapon && !e.mounted && d < 140 && C.st !== 'home' && this.los(c.x, c.y, e.x, e.y)) { C.fo = 1; const W = this.wil(e), o = this.cmThink(C, 'cop', [{ k: 'run', v: 0.6, p: clamp(0.25 + d / 300, 0.2, 0.75), c: 0.3, why: 'kaçar' }, { k: 'yield', v: d < 60 ? 0.38 : 0.26, p: 1, c: 0, b: (1 - W.nerve) * 0.16 + W.heart * 0.08 - (C.k === 'murder' ? 0.2 : 0), why: 'teslim olur' }, { k: 'shoot', v: 0.62, p: 0.14 + W.nerve * 0.5, c: 0.7, b: (C.k === 'murder' ? 0.16 : 0) + W.temper * 0.1 - W.heart * 0.18, why: 'silahına davranır' }]); if (o && o.k === 'shoot') { this.ncFight(C, c); return true; } if (o && o.k === 'yield') { this.ncHeld(C, c); return true; } }
    if (d < 17) { if (q.civ && !q.won) { if (!e.weapon || C.stand === c || chance(0.5)) { const r = this.npcBout(c, e, dt, q); if (C.st !== 'scrap') { this.ncGo(C, 'scrap2'); } if (r === 'a') { q.won = 1; e.state = 'idle'; e.collapse = null; this.ncHeld(C, c); c.nc = q; q.t = 60; } else if (r) { C.run = 1; this.ncGo(C, 'flee'); } } else { e.say(Tr('Geri bas!'), 2); Reflex.play(c, 'push', Math.atan2(c.y - e.y, c.x - e.x), { pow: 1, go: 60 }); c.nc = null; c.state = 'cower'; c.cowerT = 4; } return true; } this.ncHeld(C, c); return true; }
    c.gAim = !q.civ && d < 110; this.ncRun(c, q, e, dt, e.mounted ? 92 : NC.COP, 12); if (!q.civ && (q.sh = (q.sh || rnd(4, 7)) - dt) <= 0) { q.sh = rnd(6, 10); c.say(sayPick([Tr('Durdurun şunu!'), Tr('Dur, yoksa ateş ederim!'), Tr('Bacaklarım bunun için yaşlı!')]), 2.2); }
    return true;
  },
  /* koşan birinin peşinden: önü açıksa düz koşar, değilse yolunu yarım saniyede bir tazeler (her karede yeni yol aranmaz) */
  ncRun(c, q, e, dt, sp, near) {
    const d = dist(c.x, c.y, e.x, e.y), a = Math.atan2(e.y - c.y, e.x - c.x); if (d < near) { c.mv = 0; return 'arrived'; }
    if ((q.lt = (q.lt || 0) - dt) <= 0) { q.lt = 0.25; q.str = d < 420 && !(c.stuck > 0.3) && TownPath.walkable([c.x, c.y], [e.x, e.y], 4.2); if (c.stuck > 0.3) c.stuck = 0; }
    if (q.str) { c.nav = null; c.navFb = null; c.ang = turnTo(c.ang, a, dt * 8); c.walk(dt, sp, a); return 'moving'; }
    if (!q.tx || (q.rt = (q.rt || 0) - dt) <= 0) { q.rt = 0.55; q.tx = [e.x, e.y]; }
    return this.navGo(c, q.tx[0], q.tx[1], dt, sp, { ignore: e, near: 6 });
  },
  ncFree(c) { c.nc = null; c.gAim = false; c.nav = null; c.state = 'idle'; c.t = rnd(1, 3); },
  ncFight(C, cop) {
    const e = C.e; if (e.bury) this.buryStop(e); e.hide = false; e.carry2 = null; this.ncGo(C, 'fight'); C.cop = cop; e.hostile = true; e.weapon = e.weapon || 'cattleman'; e.maxHp = Math.max(e.maxHp, 80); if (e.ammoInit && e.mag === undefined) e.ammoInit();
    this.defStart(cop, e, pick([Tr('Silahını at!'), Tr('Son şansın! Bırak onu!')])); for (const o of this.ents) if (o !== cop && o.nc && o.nc.r === 'cop' && o.nc.C === C) this.defStart(o, e);
  },
  /* köşeye sıkıştı (oyuncu): silaha davranır, teslim olur ya da kaçar */
  ncCorner(C, by) {
    const e = C.e; if (e.bury) this.buryStop(e); e.hide = false;
    if (C.st === 'home' && !C.did) { this.ncEnd(C, 'off'); return true; }
    const W = this.wil(e), P = this.player, weak = e.hp < e.maxHp * 0.5, o = this.cmThink(C, 'corner', [
      !weak && { k: 'fight', v: 0.66, p: 0.05 + NC.BRAVE[C.k] * 0.5 + W.nerve * 0.4 - (P.isArmed && P.aiming ? 0.2 : 0), c: 0.75, b: W.temper * 0.12 - W.heart * 0.12, why: 'silaha davranır' },
      { k: 'yield', v: 0.45, p: 1, c: 0, b: (1 - W.nerve) * 0.18 + (weak ? 0.3 : 0), why: 'teslim olur' }, { k: 'flee', v: 0.6, p: 0.5, c: 0.3, b: W.whim * 0.06, why: 'kaçmayı dener' },
      !C.beg && C.why && { k: 'plead', v: 0.6, p: 0.25 + W.wits * 0.35, c: 0.1, b: W.heart * 0.1, why: 'derdini anlatır' }]), k = o ? o.k : 'yield';
    if (k === 'fight') { e.say(sayPick([Tr('Bunu görmeyecektin.'), Tr('Yanlış yerde duruyorsun!')]), 2.5); this.ncMask(C, false); this.ncEnd(C, 'fight'); this.cmTurnOn(e); return true; }
    if (e.mounted) { C.run = 1; return true; }
    if (k === 'plead') { C.beg = 1; this.ncHeld(C, null); const t = C.who.res && this.wilWoeText(C.who.res, C.why); if (t) e.say(t, 4); return true; }
    if (k === 'yield') { this.ncHeld(C, null); return true; }
    e.say(sayPick([Tr('Beni görmedin!'), Tr('Konuşacak vaktim yok!')]), 2); C.run = 1; this.ncGo(C, 'flee'); return true;
  },
  ncHeld(C, cop) {
    const e = C.e, P = this.player, near = dist2(e.x, e.y, P.x, P.y) < 420 * 420; if (e.bury) this.buryStop(e); if (e.mounted) e.alight(); e.hide = false; e.carry2 = null; e.hostile = false; e.aggro = false; e.foe = null; e.state = 'idle'; if (e.weapon) { this.dropNpcWeapon(e); e.weapon = null; }
    this.ncMask(C, false); this.ncGo(C, 'held'); C.cop = cop || null; C.by = cop ? 0 : 1; e.anim = { k: 'handsup', t: 0, dur: 1e9 }; if (cop && cop.nc === null) cop.nc = { r: 'cop', C, t: 60 };
    e.say(sayPick([Tr('Tamam! Vurma!'), Tr('Peki, peki. Yavaş ol.'), Tr('Açıklayabilirim. Yani, belki.')]), 2.6);
    if (C.mine && near) { this.earn(C.cash, Tr('Geri aldın')); C.mine = 0; } if (near) UI.feed(`⚖ ${C.nm}: ${this.jailCrime(C.k)}`, 'law');
  },
  /* ofise varıldı: hücreye yürür */
  ncJail(C, quiet) {
    const e = C.e, t = C.t, b = this.jailOffice(t), w = C.who; if (!b) { this.ncEnd(C, 'off'); return; } this.ncMask(C, false);
    const rec = this.jailPut(t, C.k, Object.assign(w.res ? { res: w.res } : { nm: w.nm, lk: w.lk, sx: w.sx }, { ent: e })); if (rec && w.res && C.why) rec.wy = { k: C.why.k, a: C.why.a, n: C.why.n, who: C.why.who }; e.nc = null; e.act3 = null; e.anim = null; e.gAim = false; e.ncw = null; this.cmDone(C, 'jail'); this.ncDone(C, 1);
    if (!quiet && rec && b._jail && dist2(e.x, e.y, this.player.x, this.player.y) < 620 * 620) { this.jailInit(e, t, b, rec); e.name = rec.nm; b._jail.set(rec.id, e); this.jailWalk(e, 'in'); } else e.remove = true;
    if (C.told) { this.addHonor(1); this.earn(NC.PAY[C.k], Tr('İhbar ödülü')); }
    if (this.ncr.s && this.ncr.s.by.nm === C.nm) this.ncr.s = null; this.ncClose(C);
  },
  ncDone(C, caught) { if (C.did && C.k !== 'pick') this.ncNews(C.t, C.k, { x: C.e.x, y: C.e.y, c: caught, nm: caught ? C.nm : null, v: C.vn || C.pl8 || '', hid: C.hid }); if (C.did) this.devNote(C.t.cx, C.t.cy, 'crime'); },
  ncClose(C) { C.over = 1; if (this._ncS === C) this._ncS = null; for (const o of this.ents) if (o.nc && o.nc.C === C) { if (o.nc.r === 'cop') this.ncFree(o); else { o.nc = null; o.act3 = null; if (o.anim && o.anim.k === 'handsup') o.anim = null; if (o.state === 'cower') o.state = 'idle'; } } },
  /* how: free (kaçtı), off (vazgeçti), tied (oyuncu bağladı), dead, fight (oyuncuya döndü) */
  ncEnd(C, how) {
    const e = C.e; if (C.over) return; if (C.v && C.v !== this.player && C.v.nc) C.v.anim = C.v.anim && C.v.anim.k === 'handsup' ? null : C.v.anim; this.cmDone(C, how); this.ncClose(C); if (!e) return; if (e.state === 'sit') e.state = 'idle'; if (e.bury) this.buryStop(e); e.bury = null; e.hide = false; e.nc = null; e.act3 = null; e.gAim = false; e.carry2 = null; if (e.anim && e.anim.k === 'handsup') e.anim = null; this.ncMask(C, false); e.nav = null;
    if (how === 'free') { if (C.did) { this.ncDone(C, 0); if (C.wit || C.alarm) this.ncWanted(C.t, C.k, C.who); } }
    else if (how === 'dead') this.ncDone(C, 0); else if (how === 'tied') { if (!this.outlawed(e) || e.ncw.k !== C.k) e.ncw = this.ncTag(C); if (C.mine) { this.earn(C.cash, Tr('Geri aldın')); C.mine = 0; } this.ncDone(C, 1); return; }
    if (how === 'fight' || how === 'dead') return; e.weapon = null; if (how === 'off') e.ncw = null; e.state = 'idle';
    if (C.who.res && e.res) { e.goal = null; e.planKey = null; }
    else if (!e.remove) { const g = this.ncEdge(C.t, e); if (g) { e.target = { x: g[0], y: g[1] }; e.state = 'walk'; e.goHome = true; e.t = 60; } }
  },

  /* ---------------- zarar gören ---------------- */
  ncVic(v, q, C, dt) {
    const e = C.e; if (q.st === 'free') return false;
    if (q.st === 'held') { v.mv = 0; v.state = 'idle'; v.goal = null; v.ang = turnTo(v.ang, Math.atan2(e.y - v.y, e.x - v.x), dt * 5); if (!v.anim || v.anim.k !== 'handsup') v.anim = { k: 'handsup', t: 0, dur: 1e9 }; return true; }
    if (q.st === 'scrap') { v.state = 'idle'; v.goal = null; return true; }   // dövüşü suçlunun adımı yürütür (npcBout)
    if (q.st === 'run') { v.goal = null; if (v.anim && v.anim.k === 'handsup') v.anim = null; if ((q.t -= dt) > 0 && dist2(v.x, v.y, e.x, e.y) < 520 * 520) { this.fleeStep(v, e.x, e.y, dt, 68); return true; } v.nc = null; v.fleePt = null; this.ncWitness(C, v, true); return true; }
    q.t = (q.t === undefined ? 2.6 : q.t) - dt; v.mv = 0; if (q.t > 0) return true; v.anim = null; v.nc = null; this.ncWitness(C, v, true); return true;
  },
  /* uyanan ev sahibi kapıya çıkar */
  ncWake(C) {
    const t = C.t, r = this.residents(t).find(q => q.home === C.b && !q.dead && !q.ent && q.inside === C.b && !OCCS[q.occ].kid); if (!r || r === C.who.res) return false; this.spawnResident(r, { act: 'stroll' }); const o = r.ent; if (!o) return false; o.x = C.b.door.x + 9; o.y = C.b.door.y + 12; C.wit++; o.nc = { r: 'wit', C, t: 45, tt: 0 }; o.say(sayPick([Tr('Evimde biri var!'), Tr('Hırsız! Gümüşleri bırak!')]), 3); return true;
  },
  ncOwner(C) { const o = this.ents.filter(q => q.kind === 'npc' && q.res && !q.nc && !q.dead && !q.remove && !q.hide && !q.child && !q.staffOf && dist2(q.x, q.y, C.e.x, C.e.y) < 260 * 260).sort((a, b) => dist2(a.x, a.y, C.e.x, C.e.y) - dist2(b.x, b.y, C.e.x, C.e.y))[0]; if (o && C.wit < 2) { this.ncWitness(C, o, true); o.say(Tr('Atım! O benim atım!'), 3); } },

  /* ---------------- oyuncu ---------------- */
  ncActs(e) {
    const q = e.nc, C = q.C, P = this.player; if (q.r === 'quiz') return q.said ? this.cmQuizActs(e) : []; if (C.over) return null; if (q.r === 'cop' && !q.civ) return this.cmCopActs(e, q); if (q.r !== 'crim') return null;
    if (C.st === 'demand' && C.v === P) return this.ncStickActs(C);
    if (C.st === 'offer' && C.off) return [{ n: Tr('Ortak Ol'), mt: 1, fn: () => { C.pal = 1; C.hush = 1; this.addHonor(-2); e.say(sayPick([Tr('Akıllı insan. Gözünü yoldan ayırma.'), Tr('Islığı unutma.')]), 2.8); UI.help(Tr('Kanun adamı yaklaşırsa ıslık çal.'), 7); this.ncGo(C, 'go'); C.bold = 1; } }, { n: Tr('Reddet'), mt: 1, fn: () => { e.say(sayPick([Tr('O zaman hiç konuşmadık.'), Tr('Senin kaybın.')]), 2.4); this.ncGo(C, 'home'); C.aim = 1; } }, { n: Tr('Durdur'), mt: 1, fn: () => { this.addHonor(1); this.ncCorner(C, P); } }];
    if (C.st === 'face') return [{ n: Tr('Sadece Yürüyordum'), mt: 1, fn: () => { C.fs = 0; e.anim = null; const ok = chance(clamp(0.5 - this.wil(e).wits * 0.4 + this.skill('charisma') * 0.05 + this.honor / 300, 0.08, 0.9)); e.say(ok ? pick([Tr('Tabii. İyi yürüyüşler.'), Tr('Gece insanı kuruntulu yapıyor.')]) : pick([Tr('Öyle mi? O zaman önden buyur.'), Tr('Sana inanmıyorum.')]), 2.6); if (ok) this.ncGo(C, C.did ? 'home' : 'go'); else this.ncEnd(C, C.did ? 'free' : 'off'); } }, { n: Tr('Ne Yaptığını Biliyorum'), mt: 1, fn: () => { C.fs = 0; e.anim = null; if (C.did) this.ncCorner(C, P); else { this.addHonor(1); e.say(sayPick([Tr('Hiçbir şey yapmadım! Daha.'), Tr('Peki. Eve gidiyorum.')]), 2.6); this.ncEnd(C, 'off'); } } }];
    if (C.st === 'cry') return C.pl ? [{ n: Tr('Seni Gördüm'), mt: 1, fn: () => this.ncCorner(C, P) }] : null;
    if (C.st === 'march' || C.st === 'fight' || e.hide) return [];
    if (C.st === 'held') return C.by ? [...(C.beg && C.why && WOES[C.why.k].g === 1 && P.money >= C.why.a && !C.did ? [{ n: Tr`Yardım Et (${fmtMoney(C.why.a)})`, fn: () => { const v = C.why; this.ncEnd(C, 'off'); this.wilHelp(e, v); } }] : []), { n: Tr('Bağla'), hold: 1, kneel: 'work', fn: () => { e.anim = null; this.hogtie(e); this.ncScene(); } }, { n: Tr('Bırak Gitsin'), fn: () => { this.addHonor(-1); e.say(sayPick([Tr('Tanrı seni korusun.'), Tr('Bunu unutmam. Sen unut.')]), 3); this.ncGo(C, 'home'); C.aim = 1; } }] : [];
    if (!NC_HOT.has(C.st)) return null;
    const A = [{ n: Tr('Durdur'), mt: 1, fn: () => { this.addHonor(1); this.ncCorner(C, this.player); } }];
    if (!C.hush && C.k !== 'pick') A.push({ n: Tr('Sus Payı İste'), mt: 1, fn: () => this.ncHush(C) });
    return A;
  },
  ncHush(C) {
    const e = C.e; C.hush = 1; if (!chance(C.k === 'murder' ? 0.5 : 0.68)) { this.ncCorner(C, this.player); return; }
    const m = Math.round((C.k === 'murder' ? rnd(6, 14) : C.k === 'horse' ? rnd(3, 7) : (C.cash || rnd(2, 5)) * 0.5) * 100) / 100; this.earn(m, Tr('Sus payı')); this.addHonor(-3); this.ncr.s = null; C.told = 0; e.say(sayPick([Tr('Al. Beni hiç görmedin.'), Tr('Yarısı senin. Dilin de senin, tut onu.')]), 3);
  },
  /* ıslık (js/systems.js whistle): ortağına haber */
  ncWarn() { const C = this._ncS; if (!C || !C.pal || C.pal > 1 || C.over) return; C.warn = 1; if (!C.e.hide && C.st !== 'split' && C.st !== 'home') { C.run = 1; if (C.did) this.ncGo(C, 'flee'); else { this.ncGo(C, 'home'); C.aim = 1; } } UI.feed(Tr('Islığın duyuldu.')); },
  /* kanun adamına söylenecek bir şey var mı */
  ncTellActs(e) {
    const C = this._ncS, s = this.ncr && this.ncr.s; if (!e.isLaw) return this.cmSecretActs(e).concat(this.wilActs(e)); if (e.hostile || e.post) return [];
    if (C && C.pl && !C.alarm && !C.over && this.jailOffice(C.t)) return [{ n: Tr('Suçu Bildir'), mt: 1, fn: () => { C.told = 1; this.addHonor(1); const c = e.work ? this.ncCops(C, e.x, e.y, 900)[0] : e; if (c) this.ncAlarm(C, c, true); else e.say(Tr('Adamlarımın hepsi dışarıda. Yazdım bir yere.'), 3); } }];
    if (s && this.clock - s.c < 2 * 1440 && !(C && C.nm === s.by.nm)) return [{ n: Tr`Gördüğünü Anlat (${this.jailCrime(s.k)})`, mt: 1, fn: () => this.ncTell(e, s) }];
    return [];
  },
  ncTell(e, s) {
    const t = this.world.towns.find(q => q.id === s.t), at = this.world.towns.find(q => q.id === e.town) || t; this.ncr.s = null; const r = s.by.r ? this.jailFind(s.by.r) : null, gone = r && (r.dead || this.jailRes().has(r.id));
    if (gone || !this.jailOffice(t) || !(s.sure || chance(0.65))) { e.say(gone ? Tr('O zaten içeride.') : pick([Tr('Söz var, kanıt yok. Gözümü açık tutarım.'), Tr('Karanlıkta herkes birbirine benzer.')]), 3.5); return; }
    this.jailPut(t, s.k, r ? { res: r } : { nm: s.by.nm, lk: s.by.lk, sx: s.by.sx }); this.ncr.w = this.ncr.w.filter(q => q.nm !== s.by.nm); this.addHonor(3); this.earn(NC.PAY[s.k], Tr('İhbar ödülü')); e.say(Tr`${s.by.nm} demek. Gidip alalım. Sağ ol.`, 3.5); this.ncNews(t, s.k, { c: 1, nm: s.by.nm, v: s.v }); if (at !== t) UI.feed(`⚖ ${t.n}: ${s.by.nm}`, 'law');
  },
};
/* Duruşlar (js/view3d.js act3) */
const NC_POSE = {
  torch(p, root, t) { p[2] = [0, 0.1, (p[2] ? p[2][2] : 0) - 0.12]; p[3] = [0, Math.sin(t * 2.3) * 0.5, 0.05]; p[6] = [-0.12, 0, 1.15 + Math.sin(t * 2) * 0.04]; p[7] = [0, 0, 0.4]; p[4] = [0.2, 0, 0.3]; p[5] = [0, 0, 0.6]; },
  sneak(p, root, t) { const k = 0.34; p[2] = [0, 0, (p[2] ? p[2][2] : 0) - k]; p[3] = [0, Math.sin(t * 1.7) * 0.75, k * 0.8]; p[4] = [0.14, 0, 0.45]; p[5] = [0, 0, 0.9]; p[6] = [-0.14, 0, 0.5]; p[7] = [0, 0, 0.9]; root[13] -= 0.6; },
  kneel(p, root, t) { const K = D3.POSE.kneel(); for (const i in K) p[i] = K[i]; const w = Math.sin(t * 9) * 0.05; p[6] = [-0.16, 0, 1.35 + w]; p[7] = [0, 0, 0.55]; p[4] = [0.16, 0, 1.25 - w]; p[5] = [0, 0, 0.6]; p[3] = [0, Math.sin(t * 0.9) * 0.35, 0.05]; },
};
JAIL_POSE.cuff = (p) => { p[4] = [0.16, 0, 0.62]; p[5] = [-0.5, 0, 0.75]; p[6] = [-0.16, 0, 0.62]; p[7] = [0.5, 0, 0.75]; p[3] = [0, 0, -0.16]; };
