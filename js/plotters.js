'use strict';
/* ==========================================================
   FRONTIER'S END — kalede ve hapishanede akıl (G nesnesine eklenir)
   Mahkûm ceza çekmekle yetinmez: gözü kara ve zeki olanlar avluda
   fısıldaşıp firar planlar, gece hücresinden süzülüp kuzey
   duvarındaki kırık ızgaradan sürünür; görülürse çan çalar, kuleler
   ateş eder, gardiyanlar kovalar. Hücre komşusu olan oyuncuyu da
   çağırırlar; oyuncu katılır, susar ya da ispiyonlar. Bazen iki
   mahkûm avluda dövüşür, bazen hepsi taş kırmayı bırakıp oturur.
   Gardiyanların da huyu vardır: kimi gece nöbette uyuklar, kimi para
   alır, titiz olan her sese bakmaya gider. Erlerden biri canı sıkılınca
   yatağından kalkıp ateşin başına iner, bıkan gece tüfeğiyle kaçar;
   komutan onu ertesi gün aratır.
   Plan kayda yazılır (G.jail.plot), sahne yazılmaz.
   ========================================================== */
const PLOT = { P: 0.38, H: [1.4, 3.6], ADD: 3, EYE: { tower: 210, patrol: 200, gate: 150, watch: 130, squad: 90 } };   // günlük plan ihtimali, firar saati, yakalanana eklenen gün, gece görüşü

const PlotSystems = {
  /* ---------------- gardiyanın huyu ---------------- */
  guardLazy(e) { const W = this.wil(e); return clamp(W.whim * 0.55 + (1 - W.wits) * 0.45 - (W.heart - 0.5) * 0.3, 0, 1); },
  /* gece nöbette uyuklar mı (js/compound.js cmpEye uyuklayanı saymaz) */
  guardDoze(e, dt) {
    const h = this.hour, q = e.post, ok = (h >= 0.5 && h < 5) && (q.r === 'tower' || q.r === 'gate' || q.r === 'watch') && !e.hostile && q.C.al === 0 && !q.C.hunt && this.guardLazy(e) > 0.5 && !(q.wake > this.t) && ((this.t + e.id * 17) % 110) < 62; if (!ok) { if (e.doze) { e.doze = 0; e.act3 = null; } return false; }
    if (!e.doze) { e.doze = 1; const up = q.r === 'tower' ? CMP_H : 0; e.act3 = (p, root) => { if (up) root[13] += up; p[3] = [0, 0.12, 0.62]; p[2] = [0, 0, -0.1]; }; } e.mv = 0; if ((q.zz = (q.zz || 0) - dt) <= 0) { q.zz = 3; if (dist2(e.x, e.y, this.player.x, this.player.y) < 260 * 260) Bubbles.add(e, 'z z z', 1.8); } return true;
  },
  /* ses: uyuyan uyanır, titiz devriye bakmaya gider */
  guardNoise(x, y, r) {
    for (const k in this.cmp || {}) { const C = this.cmp[k]; if (!C.up || !this.cmpIn(C, x, y, 220)) continue; let b = null, bd = 1e12; for (const e of C.ents) { const q = e.post; if (!q || q.con || e.dead || e.hostile) continue; const d = dist2(e.x, e.y, x, y); if (d > (r * 1.2) ** 2) continue; if (e.doze) { q.wake = this.t + 40; e.doze = 0; if (e.act3) e.act3 = null; e.say(pick([Tr('Ha? Uyumuyordum!'), Tr('Kim? Ne?')]), 2); } if (q.r === 'patrol' && !q.pl && this.guardLazy(e) < 0.72 && d < bd) { bd = d; b = e; } } if (b && !C.hunt && this.law.level === 0) { b.post.pl = { k: 'look', x, y, tm: 0 }; b.nav = null; b.say(pick([Tr('Şu ses neydi?'), Tr('Kim var orada?')]), 2.4); } }
  },
  /* gardiyana para: ziyaretçiye gece geçişi, mahkûma açık kapı */
  guardBribe(e, C) {
    const q = e.post, me = this.jail.me && this.jail.me.pl === 'prison', m = me ? 18 : 10, P = this.player; if (q.con || q.cmd || q.sut || q.r === 'tower' || P.money < m || q.no === this.day || (!me && C.pass > this.clock) || this.law.level > 0) return []; if (me && this.jail.me.open === this.plotNight()) return [];
    return [{ n: Tr`Rüşvet Ver (${fmtMoney(m)})`, fn: () => {
      const W = this.wil(e), o = this.wilPick(e, [{ k: 'take', v: 0.7, p: 0.55, c: 0.35, b: W.greed * 0.3 - W.heart * 0.3, why: 'cebi boş' }, { k: 'no', v: 0.4, p: 1, c: 0, b: W.heart * 0.12, why: 'yemini var' }, { k: 'cheat', v: 0.6, p: 0.6, c: 0.2, b: W.greed * 0.2 - W.heart * 0.4, why: 'parayı alır, sözü tutmaz' }], 'bribe'); if (o.k === 'no') { q.no = this.day; e.say(pick([Tr('Bunu duymamış olayım. Bir kez.'), Tr('Paran cebinde dursun. Ellerin de.')]), 3); if (me && chance(0.4)) { this.jail.me.u += 1440; UI.feed(Tr('Cezana bir gün eklendi.'), 'law'); } return; }
      P.money = Math.round((P.money - m) * 100) / 100; Audio_.ui('cash'); q.no = this.day; if (o.k === 'cheat') { e.say(pick([Tr('Para mı? Hangi para?'), Tr('Teşekkürler. Şimdi yürü.')]), 2.8); return; }
      if (me) { this.jail.me.open = this.plotNight(); e.say(Tr('Bu gece son hücrenin kilidi tutmayacak. Kuzey duvarı. Ben bir şey bilmiyorum.'), 5); } else { C.pass = this.clock + 180; C.warn = C.al = 0; e.say(pick([Tr('Üç saat. Seni görmedim.'), Tr('Geç. Ayak seslerine dikkat et.')]), 3); this.cmpGate(C, this.cmpGateWant(C)); } } }];
  },

  plotNight() { return this.hour < 6 ? this.day - 1 : this.day; },   // gündüz: bu gece; gece yarısından sonra: süren gece

  /* ---------------- plan ---------------- */
  plotTick(C) {   // hapishane açıkken saniyede bir (js/prison.js prisonTick)
    const J = this.jail, h = this.hour, P = this.player, m = J.me && J.me.pl === 'prison' ? J.me : null, cons = C.ents.filter(e => e.post && e.post.con && !e.dead && !e.bound && !e.remove && !e.post.arr), near = this.cmpIn(C, P.x, P.y, 460), night = this.plotNight();
    if (J.pd !== this.day && h >= 9 && h < 20) { J.pd = this.day; if (!J.plot && chance(PLOT.P) && cons.length > 3) { const a = this.wilDraw(cons, e => { const W = this.wil(e); return (W.nerve * (0.3 + W.wits)) ** 2 + 0.01; }), b = chance(0.6) ? this.wilDraw(cons.filter(e => e !== a), e => this.wil(e).nerve ** 2 + 0.01) : null; J.plot = { d: this.day, n: this.day, w: [a.post.rec.id, ...(b ? [b.post.rec.id] : [])], st: 'plan', kn: 0 }; } J.str = chance(0.07) && !J.plot ? this.day : 0; if (J.str) C.strike = 0; }
    const L = J.plot, who = L ? cons.filter(e => L.w.includes(e.post.rec.id)) : []; if (L && (!who.length || this.day - L.d > 4 || L.st === 'done')) { J.plot = null; if (m) m.join = 0; return; }
    if (L && L.st === 'plan' && near && this.prisonAct(h) === 'yard' && !C.whT) { C.whT = 1; C.wh = this.t; const o = who[1] || pick(cons.filter(e => e !== who[0])); if (o) { who[0].post.pl = { k: 'talk', o, tm: 0, i: 0 }; o.post.pl = { k: 'hear', o: who[0], tm: 0 }; } } if (this.prisonAct(h) !== 'yard') C.whT = 0;
    if (L && L.st === 'plan' && m && !m.ask && this.prisonAct(h) === 'yard' && C.whT && this.t - C.wh > 26 && !who[0].post.pl) { m.ask = 1; who[0].post.pl = { k: 'ask', tm: 0 }; }
    // iki mahkûm avluda ya da ocakta kapışır
    if (near && !C.hunt && (this.prisonAct(h) === 'yard' || this.prisonAct(h) === 'work') && !cons.some(e => e.post.pl) && chance(0.0035)) { const a = this.wilDraw(cons, e => this.wil(e).temper ** 3 + 0.001), b = a && cons.filter(e => e !== a).sort((x, y) => dist2(x.x, x.y, a.x, a.y) - dist2(y.x, y.y, a.x, a.y))[0]; if (a && b && dist2(a.x, a.y, b.x, b.y) < 200 * 200) this.plotFight(a, b); }
    if (h >= PLOT.H[0] && h < PLOT.H[1]) { if (L && L.st === 'plan' && L.n <= night && near) this.plotGo(C, who); if (m && m.open === night && !C.cells) { C.cells = new Set([5]); C.hole = 1; UI.feed(Tr('Kilit tutmamış. Kapı aralık.')); this.prisonDoors(C); } }
    if (C.hole && !C.hunt && !(L && L.st === 'go') && !cons.some(e => e.post.pl && (e.post.pl.k === 'run' || e.post.pl.k === 'back')) && !(m && m.open === night && h < PLOT.H[1])) { C.cells = null; C.hole = 0; this.prisonDoors(C); }
    if (C.hunt && (C.hunt.dead || C.hunt.remove || !C.hunt.post.pl)) { C.hunt = null; C.bellT = 0; }
  },
  /* oyuncu uzaktayken: günde bir, seyrek firar haberi */
  plotDay() { const J = this.jail, C = this.prison(); if (!C || C.up || !J.p || J.p.length < 5 || !chance(0.045)) return; const r = pick(J.p.filter(q => q.nw === undefined)); if (r) this.plotFree(r); },
  plotFree(rec) { const J = this.jail, k = J.p.indexOf(rec); if (k >= 0) J.p.splice(k, 1); this._jailR = null; const r = rec.r ? this.jailFind(rec.r) : null, t = this.world.towns.find(q => q.id === rec.f) || (r && r.t) || this.nearestTown(this.player.x, this.player.y); if (t) { this.ncWanted(t, rec.k, { res: r, nm: rec.nm, lk: rec.lk }); } UI.feed(Tr`🔔 Ironstone hapishanesinden firar: ${rec.nm}.`, 'law'); if (r) { r.inside = r.home; r.until = this.clock + 1440; } },
  plotGo(C, who) {
    const L = this.jail.plot, m = this.jail.me; L.st = 'go'; C.cells = new Set(who.map(e => (e.post.i >> 1) % 5)); if (m && m.join) C.cells.add(5); C.hole = 1; this.prisonDoors(C); who.forEach((e, i) => { e.post.pl = { k: 'run', st: 'cell', tm: -i * 5, i, c: (e.post.i >> 1) % 5 }; if (e.state === 'sleep') e.state = 'idle'; e.act3 = null; e.floorSit = false; }); if (m && m.join) UI.feed(Tr('Kapın tıkırdadı. Vakit geldi.'));
  },
  plotFight(a, b) { const S = {}; a.post.pl = { k: 'fist', o: b, S, tm: 0, lead: 1 }; b.post.pl = { k: 'fist', o: a, S, tm: 0 }; for (const e of [a, b]) { e.carry2 = null; e.act3 = null; e.floorSit = false; if (e.state === 'sit') e.state = 'idle'; } Bubbles.add(a, pick([Tr('Çorbama bakıyordun!'), Tr('O yatak benimdi!')]), 2.4); },
  plotEnd(e) { const q = e.post, o = q.pl && q.pl.o; q.pl = null; q.tk = null; q.at = false; q.legs = []; q.via = null; e.act3 = null; e.swing = 0; e.nav = null; e.anim = null; if (o && o.post && o.post.pl && o.post.pl.o === e) this.plotEnd(o); },

  /* ---------------- adımlar (js/compound.js postNpc) ---------------- */
  plotStep(e, q, C, dt, pd) {
    const w = q.pl, P = this.player; w.tm += dt; const face = (o) => { e.ang = turnTo(e.ang, Math.atan2(o.y - e.y, o.x - e.x), dt * 6); };
    if (w.k === 'look') { if (w.tm < 14 && !w.at) { if (this.navGo(e, w.x, w.y, dt, 48, { near: 22 }) === 'moving') return true; w.at = 1; w.tm = 0; } e.mv = 0; e.ang += Math.sin(w.tm * 2) * dt * 3; if (w.tm > 4) { if (pd < 200) e.say(pick([Tr('Rüzgâr herhalde.'), Tr('Fare. Hep fare.')]), 2); q.pl = null; e.nav = null; } return true; }
    if (w.k === 'fist') { const o = w.o; if (!o || o.dead || o.remove || !o.post.pl) { q.pl = null; q.tk = null; return true; } if (!w.lead) return true; const g = w.tm > 7 && C.ents.find(z => z.post && !z.post.con && z.post.r !== 'tower' && z.post.r !== 'desk' && !z.dead && !z.hostile); if (g) { g.say(pick([Tr('Ayrılın! Çubuklar konuşmadan!'), Tr('İkiniz de hücreye!')]), 2.6); this.plotEnd(e); return true; } if (this.npcBout(e, o, dt, w.S)) this.plotEnd(e); return true; }
    if (w.k === 'talk' || w.k === 'hear') {   // fısıldaşma: yakında çömelen duyar
      const o = w.o; if (!o || !o.post.pl || o.dead) { this.plotEnd(e); return true; } if (w.k === 'hear') { e.mv = 0; face(o); return true; } if (dist2(e.x, e.y, o.x, o.y) > 20 * 20 && w.tm < 9 && !w.on) { this.navGo(e, o.x, o.y, dt, 32, { near: 16, ignore: o }); return true; } w.on = 1; e.mv = 0; face(o); e.act3 = (p) => { p[2] = [0, 0, -0.22]; p[3] = [0, 0.3, 0.1]; };
      if (w.tm > 9) w.tm = 9; w.s = (w.s || 0) + dt; if (w.s > w.i * 3) { const T = [Tr('Bu gece. İkiden sonra.'), Tr('Kuzey duvarı. Izgara gevşek.'), Tr('Kuledekiler?'), Tr('Biri uyur, öbürü şaşı.')][w.i]; w.i++; if (!T) { this.plotEnd(e); return true; } const a = w.i === 3 ? o : e, hear = pd < 85 && (P.crouch || pd < 34); Bubbles.add(a, hear ? T : '...', 2.6); if (hear && this.jail.plot && !this.jail.plot.kn) { this.jail.plot.kn = 1; UI.feed(Tr('Firar planını duydun. Bir gardiyana söyleyebilir ya da susabilirsin.')); } } return true;
    }
    if (w.k === 'ask') { const m = this.jail.me; if (!m || pd > 420 || w.tm > 34) { this.plotEnd(e); return true; } if (!w.said) { if (pd > 26) { this.navGo(e, P.x, P.y, dt, 40, { near: 22, ignore: P }); return true; } w.said = 1; w.tm = 18; e.say(Tr('Bu gece çıkıyoruz. İkiden sonra kapını itele, kuzey duvarına gel. Var mısın?'), 5.5); } e.mv = 0; face(P); return true; }
    if (w.k === 'run') return this.plotRun(e, q, C, w, dt, pd);
    if (w.k === 'back') { const c = this.prisonCells(this.cmpB(C, 'cellblock'))[w.c], g = w.g; e.act3 = JAIL_POSE.cuff; if (g && !g.dead && dist2(g.x, g.y, e.x, e.y) > 70 * 70) { e.mv = 0; return true; } const b = this.cmpB(C, 'cellblock'); if (w.st === 'door') { if (this.navGo(e, b.door.x, b.door.y + 9, dt, 34, { near: 6 }) !== 'moving' || w.tm > 40) { if (g) g.post.pl = null; this.plotEnd(e); C.cells = null; C.hole = 0; } return true; } return true; }
    if (w.k === 'chase' || w.k === 'guard') { const o = w.o; if (!o || o.dead || o.remove || !o.post || !o.post.pl || (w.k === 'chase' && w.tm > 32)) { q.pl = null; e.nav = null; e.gAim = false; return true; } if (w.k === 'guard') { const d = dist(e.x, e.y, o.x, o.y); e.gAim = true; if (d > 20) this.ncRun(e, w, o, dt, 44, 17); else { e.mv = 0; face(o); } return true; } if (this.ncRun(e, w, o, dt, 78, 15) === 'arrived') this.plotCaught(o, e, C); return true; }
    if (w.k === 'camp') {   // yatağından kaçan er: ateşin başında
      const D = C.D, x = (C.X + D.fire[0] + 0.5) * TS + 22, y = (C.Y + D.fire[1] + 1.4) * TS; if (!w.at) { if (this.cmpExit(e, dt, 26)) return true; e.act3 = NC_POSE.sneak; if (this.navGo(e, x, y, dt, 30, { near: 7 }) === 'moving' && w.tm < 60) return true; w.at = 1; w.tm = 0; e.act3 = null; e.state = 'sit'; e.floorSit = true; e.ang = Math.PI; }
      e.mv = 0; if (!e.anim) this.setAnim(e, 'drink', 8); const g = C.ents.find(z => z.post && z.post.r === 'patrol' && !z.dead && dist2(z.x, z.y, e.x, e.y) < 70 * 70); if (g && w.tm > 6) { g.say(pick([Tr('Er! Yatağa! Hemen!'), Tr('O şişe nereden çıktı? Ver bakayım.')]), 2.8); w.tm = 1e3; } if (w.tm > 60) { e.state = 'idle'; this.plotEnd(e); } return true;
    }
    if (w.k === 'desert') return this.plotDesert(e, q, C, w, dt, pd);
    q.pl = null; return false;
  },
  /* firar: hücre, koridor, karanlık avlu, ızgara, çöl */
  plotRun(e, q, C, w, dt, pd) {
    if (w.tm < 0) { e.mv = 0; return true; } const b = this.cmpB(C, 'cellblock'), c = this.prisonCells(b)[w.c], X = (C.X + C.D.loose[0]) * TS + 8, Y = C.Y * TS; if (w.st !== 'out') e.act3 = NC_POSE.sneak;
    if (w.st === 'cell') { if (!w.L) w.L = [...c.via].reverse().concat([[b.door.x, b.door.y - 14], [b.door.x, b.door.y + 10]]); this.prisonOpen(C, w.c); if (this.jailStep(e, w.L[0][0], w.L[0][1], dt, 27)) { w.L.shift(); if (!w.L.length) { w.st = 'yard'; w.tm = 0; } } return true; }
    if ((w.ck = (w.ck || 0) - dt) <= 0 && !w.hot) { w.ck = 0.5; for (const g of C.ents) { const z = g.post; if (!z || z.con || g.dead || g.doze || g.bound || z.pl || !PLOT.EYE[z.r]) continue; const R = PLOT.EYE[z.r] * (g.lantern ? 1.15 : 1), d2 = dist2(g.x, g.y, e.x, e.y); if (d2 > R * R || !chance(0.05 + this.wil(g).wits * 0.16) || !this.los(g.x, g.y, e.x, e.y)) continue; this.plotAlarm(C, e, g); break; } }
    if (w.st === 'yard') { const r = this.navGo(e, X, Y + 25, dt, w.hot ? 74 : 30, { near: 6 }); if (r !== 'moving') { if (dist2(e.x, e.y, X, Y + 25) > 20 * 20 && w.tm < 40) { e.nav = null; e.navFb = null; return true; } w.st = 'crawl'; w.tm = 0; } return true; }
    if (w.st === 'crawl') { e.mv = 0; e.act3 = NC_POSE.kneel; e.ang = turnTo(e.ang, -Math.PI / 2, dt * 8); if (w.tm < (w.hot ? 1.6 : 2.6)) return true; e.x = X; e.y = Y - 15; w.st = 'out'; w.tm = 0; e.act3 = null; if (pd < 220) e.say(pick([Tr('Temiz hava. On bir yıl sonra.'), Tr('Koş! Arkana bakma!')]), 2.4); return true; }
    this.navGo(e, X + (w.i ? 160 : -160), Y - 640, dt, 72, { near: 20 }); if ((pd > 380 && !this.onScreen(e.x, e.y, 40)) || w.tm > 40) { const L = this.jail.plot; this.wilLearn(e, 'escape', true); this.plotFree(q.rec); e.remove = true; if (L) { L.w = L.w.filter(i => i !== q.rec.id); if (!L.w.length) L.st = 'done'; } } return true;
  },
  plotAlarm(C, e, g) {
    e.post.pl.hot = 1; C.hunt = e; g.say(pick([Tr('Firar var! Işıkları yakın!'), Tr('Biri kaçıyor! Kuzey duvarı!')]), 3); Audio_.play('bell', { x: C.gx, y: C.gy }) || Audio_.play('anvil', { x: C.gx, y: C.gy, vol: 0.8 }); const L = C.ents.filter(z => z.post && (z.post.r === 'patrol' || z.post.r === 'watch') && !z.dead && !z.post.pl && !z.hostile && !this.world.buildingAtPx(z.x, z.y)).sort((a, b) => dist2(a.x, a.y, e.x, e.y) - dist2(b.x, b.y, e.x, e.y)).slice(0, 2); for (const z of L) { z.post.pl = { k: 'chase', o: e, tm: 0 }; z.nav = null; z.doze = 0; } for (const z of C.ents) if (z.doze) { z.doze = 0; z.post.wake = this.t + 60; z.act3 = null; }
    if (this.cmpIn(C, this.player.x, this.player.y, 400)) UI.feed(Tr('🔔 Hapishanede firar!'), 'law');
  },
  /* kuledeki nişancı kaçana ateş eder (js/compound.js cmpTower) */
  plotTower(e, q, C, dt) {
    const o = C.hunt; if (!o || !o.post || !o.post.pl || o.post.pl.k !== 'run' || e.hostile || dist2(e.x, e.y, o.x, o.y) > 420 * 420) return false; const a = Math.atan2(o.y - e.y, o.x - e.x); e.gAim = true; e.ang = turnTo(e.ang, a, dt * 4); if ((q.hc = (q.hc === undefined ? 1.2 : q.hc) - dt) > 0 || Math.abs(angDiff(e.ang, a)) > 0.3) return true; q.hc = rnd(1.8, 3.2);
    const x = e.x + Math.cos(a) * 8, y = e.y + Math.sin(a) * 8 - 20; Audio_.shot('rifle', 0.7, e.x, e.y); this.parts.add('flash', x, y, 0, 0, 0.06, 3.5); const t = this.parts.add('tracer', x, y, 0, 0, 0.08, 1); if (t) { t.x2 = o.x + rnd(-14, 14); t.y2 = o.y + rnd(-14, 14); } if (chance(0.09) && this.los(e.x, e.y, o.x, o.y)) { o.hurtBy = null; o.hurt(24, 'npc', 'gun'); if (!o.dead) { o.say(Tr('Vuruldum! Yeter, teslim!'), 2.4); const g = C.ents.find(z => z.post && z.post.pl && z.post.pl.k === 'chase'); if (g) this.plotCaught(o, g, C); } } return true;
  },
  plotCaught(o, g, C) {
    const w = o.post.pl, L = this.jail.plot, rec = o.post.rec; if (!w || w.k !== 'run') return; this.wilLearn(o, 'escape', false); g.say(pick([Tr('Nereye? Çorba soğuyor.'), Tr('Bir adım daha atarsan son adımın olur.')]), 2.8); o.say(pick([Tr('Az kalmıştı!'), Tr('Tamam, tamam.')]), 2); rec.u += PLOT.ADD * 1440; o.post.pl = { k: 'back', st: 'door', tm: 0, c: w.c, g }; o.nav = o.navFb = null; for (const z of C.ents) if (z.post && z.post.pl && z.post.pl.k === 'chase' && z.post.pl.o === o) z.post.pl = z === g ? { k: 'guard', o, tm: 0 } : null; C.hunt = null; if (L) { L.w = L.w.filter(i => i !== rec.id); const n = C.ents.find(z => z.post && z.post.pl && z.post.pl.k === 'run'); if (n) this.plotAlarm(C, n, g); else L.st = 'done'; }
  },

  /* ---------------- oyuncuyla ---------------- */
  plotActs(e, q, C) {
    const L = this.jail.plot, m = this.jail.me && this.jail.me.pl === 'prison' ? this.jail.me : null; if (q.con) { const w = q.pl; if (w && w.k === 'ask' && w.said) return [{ n: Tr('Varım'), fn: () => { m.join = 1; L.kn = 1; e.say(pick([Tr('Ayakkabılarını bağlama. Ses yapar.'), Tr('İkiden sonra. Geç kalırsan bekleyemem.')]), 3.4); this.plotEnd(e); } }, { n: Tr('Yokum'), fn: () => { L.kn = 1; e.say(pick([Tr('Duymadın say.'), Tr('Peki. Dilini de tut.')]), 2.8); this.plotEnd(e); } }]; return w && (w.k === 'run' || w.k === 'back' || w.k === 'fist') ? [] : null; }
    const A = []; if (L && L.kn && L.st === 'plan' && q.r !== 'tower') A.push({ n: Tr('Firarı Bildir'), fn: () => { L.st = 'done'; this.addHonor(-1); if (m) { m.u -= 2 * 1440; UI.feed(Tr('Cezandan iki gün düşüldü. Mahkûmlar bunu öğrenecek.'), 'law'); m.rat = 1; } else this.earn(8, Tr('İhbar ödülü')); e.say(pick([Tr('Kim? Bana isimleri ver.'), Tr('Izgarayı bu gece kaynatırız.')]), 3); for (const z of C.ents) if (z.post && z.post.con && L.w.includes(z.post.rec.id)) z.post.rec.u += 1440; } }); return A.concat(this.guardBribe(e, C));
  },

  /* ---------------- kale ---------------- */
  fortTick(C) {
    const h = this.hour, L = C.ents.filter(e => e.post && e.post.r === 'squad' && !e.dead && !e.hostile && !e.bound); if (!L.length) return; const N = Math.floor((this.clock - 720) / 1440); if (h >= 22.6 || h < 3) { if (C.nt === N) return; C.nt = N; const a = this.wilDraw(L, e => this.wil(e).whim ** 2 + 0.01), run = chance(0.16) && !C.loot.des; if (!a || a.post.pl) return; if (run) { const d = this.wilDraw(L, e => { const W = this.wil(e); return (W.nerve * (1.1 - W.heart)) ** 2 + 0.01; }); d.post.pl = { k: 'desert', st: 'bed', tm: -rnd(4, 16) }; } else if (chance(0.55)) a.post.pl = { k: 'camp', tm: 0 }; else return; const e = run ? L.find(z => z.post.pl && z.post.pl.k === 'desert') : a; if (e.state === 'sleep') e.state = 'idle'; e.act3 = null; e.floorSit = false; }
  },
  plotDesert(e, q, C, w, dt, pd) {
    if (w.tm < 0) { e.mv = 0; return true; } const X = (C.X + C.D.loose[0]) * TS + 8, Y = C.Y * TS, P = this.player; if (w.st === 'bed') { if (this.cmpExit(e, dt, 26)) return true; w.st = 'yard'; w.tm = 0; }
    if (w.st === 'yard') { e.act3 = NC_POSE.sneak; if (pd < 90 && !w.hey && this.los(e.x, e.y, P.x, P.y)) { w.hey = 1; e.say(pick([Tr('Beni görmedin. Lütfen.'), Tr('Annem hasta. İki yıldır izin yok.')]), 3); } if (this.navGo(e, X, Y + 25, dt, 32, { near: 6 }) === 'moving' && w.tm < 60) return true; w.st = 'crawl'; w.tm = 0; return true; }
    if (w.st === 'crawl') { e.mv = 0; e.act3 = NC_POSE.kneel; if (w.tm < 2.4) return true; e.x = X; e.y = Y - 15; e.act3 = null; w.st = 'out'; w.tm = 0; return true; } this.navGo(e, X - 200, Y - 620, dt, 66, { near: 20 }); if ((pd > 380 && !this.onScreen(e.x, e.y, 40)) || w.tm > 40) { C.loot.des = { nm: e.name, lk: Object.assign({}, e.look), d: this.day }; C.dead[q.id] = this.day; e.remove = true; } return true;
  },
};
