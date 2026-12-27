'use strict';
/* ==========================================================
   FRONTIER'S END — hücre ve tutuklular (G nesnesine eklenir)
   Şerif ofisinin hücresi duvardan duvara parmaklıktır; kapısı
   kilitlidir (O.CELLDOOR), kanadı ayrı bir eşya olarak döner.
   Tutukluların kaydı tutulur (G.jail): kasabanın sarhoşu,
   kavgacısı, hırsızı ya da oyuncunun getirdiği haydut. İçeride
   yatar, volta atar, parmaklığa yaslanır, laf atar. Süresi
   dolan kapıdan yürüyerek çıkar; ağır suçlu birkaç gün sonra
   hapishaneye sevk edilir (js/prison.js).
   Oyuncu hapse girince aynı hücrede yatar.
   ========================================================== */
/* d: hücrede yatılan gün · y: yıl (hapishane) · w: ayık bir gecede tutuklanma payı (gündelik suçlar) */
const JAILK = {
  drunk:  { d: [1, 1], w: 4 }, brawl: { d: [1, 2], w: 3 }, cheat: { d: [2, 3], w: 1.5 }, debt: { d: [2, 4], w: 1.5 }, pick: { d: [3, 5], w: 1 },
  burgle: { d: [4, 7] }, horse: { y: [2, 4] }, rob: { y: [3, 6] }, bandit: { y: [4, 8] }, murder: { y: [12, 20] }, arson: { y: [5, 9] },
};
const JAIL_MAX = 3, JAIL_WAIT = 2;   // hücrenin aldığı kişi; ağır suçlunun sevke dek beklediği gün
const JAIL_OCC = ['drifter', 'laborer', 'farmhand', 'miner', 'lumberman', 'dockhand', 'sweeper'];   // gündelik suçtan alınabilecek sakinler
const JAIL_FOOD = ['bread', 'beans', 'jerky', 'apple', 'corn', 'cooked_game', 'cooked_big', 'sausage', 'bacon', 'stew', 'pie', 'bun', 'peaches'];

const JailCells = new WeakMap();   // bina → hücrenin ölçüleri

const JailSystems = {
  jailNew() { return { c: {}, d: {}, n: 0, me: null, p: null, em: null }; },   // em: hapishanede emanette kalan silahlar (js/prison.js)
  jailLoad(d) {
    const J = this.jailNew(); this._jailR = null; if (!d || typeof d !== 'object') return J;
    const ok = (r) => r && JAILK[r.k] && typeof r.nm === 'string' && r.lk && isFinite(r.a) && isFinite(r.u);
    for (const id in d.c || {}) if (Array.isArray(d.c[id])) J.c[id] = d.c[id].filter(ok).slice(0, JAIL_MAX + 1);
    J.d = d.d && typeof d.d === 'object' ? d.d : {}; J.n = d.n | 0; J.p = Array.isArray(d.p) ? d.p.filter(ok) : null;
    if (d.me && isFinite(d.me.u) && d.me.pl) J.me = d.me; if (d.em && Array.isArray(d.em.w)) J.em = d.em; if (d.plot && Array.isArray(d.plot.w)) J.plot = d.plot; J.pd = d.pd; J.str = d.str | 0;
    return J;
  },
  jailCrime(k) {
    switch (k) {
      case 'drunk': return Tr('Sarhoşluk'); case 'brawl': return Tr('Kavga'); case 'cheat': return Tr('Kart hilesi'); case 'debt': return Tr('Ödenmeyen borç'); case 'pick': return Tr('Yankesicilik');
      case 'burgle': return Tr('Ev soygunu'); case 'horse': return Tr('At hırsızlığı'); case 'rob': return Tr('Silahlı soygun'); case 'bandit': return Tr('Haydutluk'); case 'murder': return Tr('Cinayet'); case 'arson': return Tr('Kundakçılık');
    }
    return '';
  },
  jailSay(rec) {
    const L = {
      drunk: [Tr('Başım... Biri şu gürültüyü kessin.'), Tr('Son bardağı içmeyecektim.'), Tr('Dün gece ne yaptım ben? Hayır, söyleme.')],
      brawl: [Tr('Öbürünü de görecektin.'), Tr('Önce o vurdu. Yani, hemen hemen.'), Tr('Bir sandalye kırıldı diye iki gün!')],
      cheat: [Tr('Beşinci as cebimden düşmüş. Olur böyle şeyler.'), Tr('Kâğıtlar yalan söylemez. Ben söylerim.'), Tr('Bir el çevirelim mi? Parasına değil, canım sıkıldı.')],
      debt: [Tr('Borcumu ödeyecektim. Haftaya.'), Tr('İçeride nasıl para kazanayım ki borç ödeyeyim?'), Tr('Sende üç dolar bulunur mu?')],
      pick: [Tr('Cebin açık kalmış. Alışkanlık, kusura bakma.'), Tr('Elimi cebinde yakaladılar. Cep kendininmiş.'), Tr('Parmaklarım üşüyor. Meslek hastalığı olacak.')],
      burgle: [Tr('Köpek yoktu. Halası vardı.'), Tr('Pencere açıktı. Davet sandım.'), Tr('Gümüş kaşık kaç gün eder, bilir misin? Ben artık biliyorum.')],
      horse: [Tr('At beni sevdi, ben ne yapayım?'), Tr('Sadece bir tur atacaktım.'), Tr('Sahibi arkamdan ağladı. Ata ağladı yani.')],
      rob: [Tr('Tabanca doluydu ama niyetim boştu.'), Tr('Yanlış arabayı seçtim. İçinden üç silah çıktı.'), Tr('Şu kapıya bir omuz atsan?')],
      bandit: [Tr('Bizimkiler gelir. Göreceksin.'), Tr('Yüzünü unutmam.'), Tr('Ödülüm kaçtı? Az vermişlerdir.')],
      arson: [Tr('Ateş güzeldi. Pişman değilim.'), Tr('Bir kibrit. Hepsi bir kibritti.'), Tr('Üşümüştüm, sayın yargıç.')],
      murder: [Tr('Hak etti.'), Tr('Uyuyamıyorum. Gözleri açıktı.'), Tr('Bana öyle bakma.')],
    }[rec.k];
    return this.freshLine ? this.freshLine({ id: 'jail' + rec.id, x: 0, y: 0 }, L, 'jail') : pick(L);
  },
  jailLeft(rec) { const n = Math.max(1, Math.ceil((rec.u - this.clock) / 1440)); return n >= this.dpy ? Tr`${Math.max(1, Math.round(n / this.dpy))} yıl` : Tr`${n} gün`; },

  /* ---------------- hücrenin ölçüleri ---------------- */
  jailOffice(t) { return t && t.buildings.find(b => b.type === 'sheriff' && b.enter && !b.shut && this.jailCell(b)); },
  jailCell(b) {
    if (!b || !b.enter || b.facing) return null;
    let C = JailCells.get(b); if (C !== undefined) return C;
    const W = this.world, at = (lx, ly) => W.obj[(b.y + ly) * WW + b.x + lx]; let d = null, bed = null;
    for (let ly = 1; ly < b.h - 1; ly++) for (let lx = 1; lx < b.w - 1; lx++) { const o = at(lx, ly); if (o === O.CELLDOOR) d = [lx, ly]; if (o === O.BED) bed = [lx, ly]; }
    if (!d) { JailCells.set(b, null); return null; }
    // kapının ardındaki boş karolar
    const Q = [[d[0], d[1] - 1]], seen = new Set([Q[0].join()]);
    for (let k = 0; k < Q.length; k++) for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const lx = Q[k][0] + x, ly = Q[k][1] + y, key = lx + ',' + ly; if (lx > 0 && ly > 0 && lx < b.w && ly < b.h && !seen.has(key) && !SOLID_O[at(lx, ly)]) { seen.add(key); Q.push([lx, ly]); } }
    const lx0 = Math.min(...Q.map(q => q[0])), lx1 = Math.max(...Q.map(q => q[0])), ly0 = Math.min(...Q.map(q => q[1])), ly1 = Math.max(...Q.map(q => q[1]));
    const X = b.x * TS, Y = b.y * TS, x0 = X + lx0 * TS, x1 = X + (lx1 + 1) * TS, y0 = Y + ly0 * TS, y1 = Y + (ly1 + 1) * TS, S = Math.PI / 2;
    C = { b, d, i: (b.y + d[1]) * WW + b.x + d[0], x0, x1, y0, y1, hinge: [X + d[0] * TS + 1, Y + d[1] * TS + 8], door: [X + d[0] * TS + 8, Y + d[1] * TS + 8],
      out: [X + d[0] * TS + 8, Y + d[1] * TS + 24], exit: [X + (b.w >> 1) * TS + 8, Y + (d[1] + 1) * TS + 8], gate: [b.door.x, b.door.y - 14], street: [b.door.x, b.door.y + 12],
      bars: [], seats: [], beds: [], pace: [[x0 + 6, y0 + 20], [x1 - 6, y0 + 20]], mid: [(x0 + x1) / 2, y1 - 10] };
    for (let lx = lx0; lx <= lx1; lx++) C.bars.push([X + lx * TS + 8, y1 + 2.5, S]);
    C.bars.push([x0 - 1.5, y0 + 20, Math.PI]);
    for (let lx = lx0; lx <= lx1; lx++) C.seats.push([X + lx * TS + 8, y0 + 5, S, 0]);
    if (bed) { const bx = X + bed[0] * TS + 8, by = Y + bed[1] * TS + 16; C.beds.push([bx, by, S, 5.4]); C.seats.push([bx - 6.5, by + 3, Math.PI, 1]); }
    C.beds.push([(x0 + x1) / 2 + 2, y0 + 9, 0, 0], [(x0 + x1) / 2 + 2, y1 - 7, 0, 0], [(x0 + x1) / 2 + 2, (y0 + y1) / 2, 0, 0]);
    JailCells.set(b, C); return C;
  },
  /* oyuncu hücrenin içinde mi */
  jailIn(C, e) { return !!C && e.x > C.x0 - 6 && e.x < C.x1 + 6 && e.y > C.y0 - 4 && e.y < C.y1 + 4; },

  /* ---------------- kayıt ---------------- */
  jailList(t) { const J = this.jail; return J.c[t.id] || (J.c[t.id] = []); },
  /* Birini içeri al. o: { res | nm, lk, sx; k suç; by: oyuncu getirdi }. Yer yoksa süresi en az kalan küçük suçlu salınır */
  jailPut(t, k, o = {}) {
    const J = this.jail, D = JAILK[k], L = this.jailList(t); if (!D) return null;
    while (L.length >= JAIL_MAX) { const m = L.filter(r => !JAILK[r.k].y).sort((a, b) => a.u - b.u)[0] || L[0]; if (JAILK[m.k].y) this.jailSend(t, m); else this.jailFree(t, m); }
    const r = o.res, days = D.y ? rnd(D.y[0], D.y[1]) * this.dpy : rndi(D.d[0], D.d[1]);
    const rec = { id: ++J.n, k, nm: r ? r.name : o.nm, sx: r ? r.sex : o.sx || (o.lk && o.lk.sex) || 'm', lk: Object.assign({}, r ? r.look : o.lk), a: Math.round(this.clock), u: Math.round(this.clock + Math.max(0.5, days - rnd(0, 0.3)) * 1440) };
    if (r) { rec.r = r.id; if (r.ent && !r.ent.remove && r.ent !== o.ent) r.ent.remove = true; r.ent = null; r.inside = 'away'; r.until = 0; }
    if (o.by) rec.by = 1; if (o.v) rec.v = o.v;
    L.push(rec); this._jailR = null; return rec;
  },
  jailRes() { if (this._jailR) return this._jailR; const S = new Set(), J = this.jail; for (const id in J.c) for (const r of J.c[id]) if (r.r) S.add(r.r); for (const r of J.p || []) if (r.r) S.add(r.r); return this._jailR = S; },
  jailPlan(r) { return this.jail && this.jailRes().has(r.id) ? { act: 'away' } : null; },
  jailFind(id) { for (const t of this.world.towns) { const r = this.residents(t).find(q => q.id === id); if (r) return r; } return null; },
  /* Süresi doldu, kefalet ödendi: hücre kapısı açılır, kapıdan yürüyerek çıkar (oyuncu yakında değilse görünmeden) */
  jailFree(t, rec) {
    const J = this.jail, L = this.jailList(t), k = L.indexOf(rec); if (k >= 0) L.splice(k, 1); this._jailR = null;
    const b = this.jailOffice(t), e = b && b._jail && b._jail.get(rec.id), r = rec.r ? this.residents(t).find(q => q.id === rec.r) : null;
    if (b && b._jail) b._jail.delete(rec.id);
    if (r) { r.inside = b || null; r.ent = null; r.until = 0; }
    if (!e || e.remove) return;
    if (e.dead) { if (r) { this.mem(r).dead = this.day; r.dead = true; } return; }
    if (!this.onScreen(e.x, e.y, 60)) { e.remove = true; return; }
    if (r) { r.inside = null; r.until = this.clock + 240; e.keepTown = true; }   // sokağa varınca kendi gününe döner
    this.jailWalk(e, 'out', r);
  },
  /* Ağır suçlu hapishaneye gider */
  jailSend(t, rec) {
    const J = this.jail, L = this.jailList(t), k = L.indexOf(rec); if (k >= 0) L.splice(k, 1); this._jailR = null;
    const b = this.jailOffice(t), e = b && b._jail && b._jail.get(rec.id); if (b && b._jail) b._jail.delete(rec.id); if (e) e.remove = true;
    if (!J.p) J.p = []; rec.f = t.id; rec.nw = this.clock; J.p.push(rec);   // nw: henüz kapıdan girmedi (js/prison.js prisonArrive)
  },

  /* ---------------- saniyede bir (js/ceremony.js lifeTick) ---------------- */
  jailTick() {
    const J = this.jail, P = this.player; if (!J) return;
    for (const t of this.world.towns) {
      const L = J.c[t.id];
      if (L) for (const rec of [...L]) { if (JAILK[rec.k].y) { if (this.clock - rec.a > JAIL_WAIT * 1440 && !(t.spawned && this.insideB && this.insideB.type === 'sheriff' && this.insideB.town === t.id)) this.jailSend(t, rec); } else if (this.clock >= rec.u) this.jailFree(t, rec); }
      const b = t.spawned ? this.jailOffice(t) : null;
      if (!b) { for (const q of t.buildings) if (q.type === 'sheriff' && q._jail) { for (const e of q._jail.values()) e.remove = true; q._jail = null; q._jd = null; } continue; }
      this.jailRoll(t); this.jailSync(t, b);
    }
    if (J.me && (this.clock >= J.me.u || (J.me.pl === 'prison' && !this.prison())) && UI.state !== 'fade') this.jailMeOut();
  },
  /* Geceden kalanlar: sarhoş, kavgacı, borçlu. Kasabaya ilk gelişte içeride çoğunlukla biri olur */
  jailRoll(t) {
    const J = this.jail, L = this.jailList(t), was = J.d[t.id]; if (was === this.day) return;
    let n = was === undefined ? (chance(0.9) ? chance(0.45) ? 2 : 1 : 0) : 0;
    if (was !== undefined) for (let k = Math.min(3, this.day - was); k > 0; k--) if (L.length + n < 2 && chance(0.55)) n++;
    J.d[t.id] = this.day; while (n-- > 0) this.jailPetty(t);
  },
  jailPetty(t, k) {
    if (!k) { const E = Object.entries(JAILK).filter(q => q[1].w); let s = Math.random() * E.reduce((a, q) => a + q[1].w, 0); k = E[0][0]; for (const [id, D] of E) if ((s -= D.w) < 0) { k = id; break; } }
    const busy = this.jailRes(), res = chance(0.6) ? this.residents(t).filter(r => !r.dead && !r.temp && !r.rec && JAIL_OCC.includes(r.occ) && !busy.has(r.id) && !(r.ent && this.onScreen(r.ent.x, r.ent.y, 80)) && !this.lifePlan(r) && (k !== 'drunk' || r.occ === 'drifter' || chance(0.4))) : [];
    let rec;
    if (res.length) rec = this.jailPut(t, k, { res: pick(res) });
    else { const lk = randomLook(chance(0.85) ? 'm' : 'f'); if (k === 'drunk' || k === 'debt') lk.hat = 'none'; rec = this.jailPut(t, k, { lk, nm: randomName(lk.sex) }); }
    if (rec) { rec.a -= Math.round(rnd(0, 0.5) * 1440); rec.u = Math.max(rec.u - Math.round(rnd(0, 0.35) * 1440), Math.round(this.clock + 300)); }
    return rec;
  },
  /* Kayıttaki tutuklular ile hücredeki kişiler ve kapı kanadı aynı olsun */
  jailSync(t, b) {
    const C = this.jailCell(b), L = this.jailList(t), P = this.player; if (!C) return;
    const near = dist2(b.door.x, b.door.y, P.x, P.y) < 620 * 620, M = b._jail || (b._jail = new Map());
    if (near && (!b._jd || b._jd.remove)) { b._jd = new TownProp(C.hinge[0], C.hinge[1], 'celldoor'); b._jd.town = t.id; b._jd.jd = { k: 0, to: 0 }; b._jd.update = function (dt) { G.jailDoorStep(this, dt); }; this.addEnt(b._jd); }
    if (!near) { if (b._jd) { b._jd.remove = true; b._jd = null; } for (const e of M.values()) e.remove = true; M.clear(); return; }
    for (const [id, e] of [...M]) if (e.remove || e.dead || !L.some(r => r.id === id)) { M.delete(id); if (!e.dead) e.remove = true; if (e.dead) { const rec = L.find(r => r.id === id); if (rec) this.jailFree(t, rec); } }
    L.forEach((rec, k) => {
      if (M.has(rec.id)) return;
      const z = C.pace[k % 2], e = new NPC(z[0], z[1], 'town', { look: rec.lk, name: rec.nm, money: 0 });
      this.jailInit(e, t, b, rec); this.addEnt(e); M.set(rec.id, e); this.jailNext(e, C, true);
    });
  },
  jailInit(e, t, b, rec) { e.town = t.id; e.keepTown = true; e.keep = true; e.silenced = true; e.smk = false; e.weapon = null; e.jail = { rec, b, k: 'idle', t: rnd(2, 6), say: rnd(3, 9) }; e.hostile = false; e.state = 'idle'; e.res = undefined; },

  /* ---------------- kapı kanadı ---------------- */
  jailDoorOpen(b, sec = 1.6, locked = true) {
    const d = b._jd; if (!d || d.remove) return; if (!d.jd.to) Audio_.play('door_open', { x: d.x, y: d.y, v: 0.5, rate: 0.72 });
    d.jd.to = 1; d.jd.t = Math.max(d.jd.t || 0, sec); d.jd.locked = locked;
  },
  jailDoorStep(d, dt) {
    const q = d.jd; if (q.t > 0 && (q.t -= dt) <= 0) { q.to = 0; q.shut = 1; }
    q.k = clamp(q.k + Math.sign(q.to - q.k) * Math.min(Math.abs(q.to - q.k), dt * 2.4), 0, 1); d.ang = ActorMotion.ease(q.k) * 1.75;
    if (q.shut && q.k <= 0) { q.shut = 0; Audio_.play('anvil', { x: d.x, y: d.y, v: 0.28, rate: 0.8 }); }
  },

  /* ---------------- içerideki kişi ---------------- */
  /* Yolu hücreden dışarı ('out') ya da kapıdan hücreye ('in'); bitince fn */
  jailWalk(e, way, res, fn) {
    const q = e.jail, C = this.jailCell(q.b); e.act3 = null; e.state = 'idle'; e.floorSit = false; q.k = 'walk'; q.res = res; q.fn = fn;
    const inside = [C.door[0], C.door[1] - 14]; q.way = way;
    q.path = way === 'out' ? [inside, C.door, C.out, C.exit, C.gate, C.street] : [C.gate, C.exit, C.out, C.door, inside]; q.sp = way === 'out' ? 30 : 26;
  },
  jailStep(e, x, y, dt, sp) {
    const dx = x - e.x, dy = y - e.y, d = Math.hypot(dx, dy); if (d < 0.6) { e.mv = 0; return true; }
    const a = Math.atan2(dy, dx); e.ang = turnTo(e.ang, a, dt * 6); const s = Math.min(d, sp * dt * (Math.abs(angDiff(e.ang, a)) > 1.2 ? 0.25 : 1)); e.x += dx / d * s; e.y += dy / d * s; e.mv = s / Math.max(dt, 0.001) / 50; e.phase += dt * sp * 0.2; return false;
  },
  jailNpc(e, dt, pd) {
    const q = e.jail, C = this.jailCell(q.b), P = this.player; if (!C) { e.remove = true; return; }
    if (e.talk) { e.mv = 0; return; }
    if (q.path) {
      const p = q.path[0], near = dist2(e.x, e.y, C.door[0], C.door[1]) < 20 * 20; if (near) this.jailDoorOpen(q.b, 0.7);
      const wait = near && q.b._jd && q.b._jd.jd.k < 0.55 && ((q.way === 'out' && e.y < C.door[1] - 6) || (q.way === 'in' && e.y > C.door[1] + 6));
      if (wait) { e.mv = 0; e.ang = turnTo(e.ang, Math.atan2(p[1] - e.y, p[0] - e.x), dt * 6); return; }
      if (!this.jailStep(e, p[0], p[1], dt, q.sp)) return;
      q.path.shift(); if (q.path.length) return; q.path = null;
      if (q.way === 'in') { q.k = 'idle'; q.t = 1.5; if (q.fn) q.fn(e); return; }
      // dışarıda: sakin gündelik hayatına döner, yabancı kasabadan çıkar
      e.jail = null; e.keep = false; e.silenced = false; const t = this.world.towns.find(z => z.id === e.town);
      if (q.res) { e.res = q.res; q.res.ent = e; q.res.until = 0; e.goal = null; e.plan = this.schedule(q.res); e.planKey = planKeyOf(e.plan); this.lifeExtras(e, t); }
      else { const g = t && t.gates && t.gates.length ? t.gates.reduce((a, z) => dist2(z.x * TS, z.y * TS, e.x, e.y) < dist2(a.x * TS, a.y * TS, e.x, e.y) ? z : a) : null; if (g) { e.target = { x: g.x * TS + 8, y: g.y * TS + 8 }; e.state = 'walk'; e.goHome = true; e.t = 40; } else { e.home = { x: e.x, y: e.y, r: 80 }; } }
      return;
    }
    const h = this.hour, night = h >= 22 || h < 6; q.t -= dt; q.say -= dt;
    if (q.go) { if (this.jailStep(e, q.go[0], q.go[1], dt, 20)) { const g = q.go; q.go = null; this.jailSettle(e, C, g); } return; }
    if (night !== (q.k === 'sleep')) { if (q.k === 'sleep' || q.t > 3) q.t = Math.min(q.t, rnd(0.2, 2.5)); }
    const see = this.insideB === q.b && !night && pd < 90 && !this.jailIn(C, P);
    if (see && q.say <= 0 && q.k !== 'sleep') { q.say = rnd(14, 26); e.say(this.jailSay(q.rec), 3); if (q.k !== 'bars') { q.want = 'bars'; q.t = 0; } }
    if (q.k === 'bars' && !e.anim && Math.random() < dt * 0.05) this.setAnim(e, 'scratch', 2.2);
    if (q.k === 'sit') this.sitTick(e, dt);
    if (q.k === 'pace' && !q.go) { q.pi = 1 - (q.pi || 0); q.go = [...C.pace[q.pi], null]; e.mv = 0; if (q.t > 0) return; }
    if (q.t <= 0) this.jailNext(e, C);
  },
  jailNext(e, C, now) {
    const q = e.jail, h = this.hour, night = h >= 22 || h < 6, P = this.player, M = q.b._jail, others = [...((M && M.values()) || [])].filter(o => o !== e && o.jail);
    const free = (s) => !others.some(o => o.jail.spot && Math.hypot(o.jail.spot[0] - s[0], o.jail.spot[1] - s[1]) < 9) && dist2(P.x, P.y, s[0], s[1]) > 81;
    let k = q.want || (night ? 'sleep' : ['bars', 'bars', 'sit', 'sit', 'pace', 'stand'][rndi(0, 5)]), L = k === 'sleep' ? C.beds : k === 'bars' ? C.bars : k === 'sit' ? C.seats : k === 'stand' ? [C.mid] : null; q.want = null;
    if (k === 'pace' && others.some(o => o.jail.k === 'pace')) { k = 'sit'; L = C.seats; }
    const F = L ? L.filter(free) : null, s = !L ? null : k === 'sleep' ? F[0] : F.length ? pick(F) : null; e.act3 = null; e.floorSit = false; if (e.state === 'sit' || e.state === 'sleep') e.state = 'idle';
    q.k = L && !s ? 'idle' : k; q.t = k === 'sleep' ? 60 : k === 'pace' ? rnd(14, 26) : rnd(9, 24); q.spot = s;
    if (k === 'sleep' && !s) { q.t = 8; return; }
    if (!s) return;
    // yatağa ve duvar dibine ortadan geçerek gider
    if (now) { e.x = s[0]; e.y = s[1]; this.jailSettle(e, C, s); if (e._seat !== undefined) e._seat = e.state; e.rise = null; } else q.go = s;
  },
  jailSettle(e, C, s) {
    const q = e.jail; e.mv = 0; if (s[2] !== null && s[2] !== undefined) e.ang = s[2];
    if (q.k === 'sleep') { const up = s[3] || 0; e.state = 'sleep'; e.act3 = up ? (pose, root) => { root[13] += up; } : null; }
    else if (q.k === 'sit') { e.state = 'sit'; e.floorSit = !s[3]; }
    else if (q.k === 'bars') e.act3 = JAIL_POSE.bars;
    else if (q.k === 'stand') this.setAnim(e, pick(['cross', 'hips', 'stretch', 'scratch']), rnd(3, 7));
  },

  /* ---------------- konuşma ---------------- */
  jailActs(e) {
    const q = e.jail, rec = q.rec, P = this.player, A = []; if (q.path || q.con) return this.prisonActs ? this.prisonActs(e) || A : A;
    const t = this.world.towns.find(z => z.id === e.town), C = this.jailCell(q.b);
    A.push({ n: Tr('Konuş'), fn: () => { q.say = 12; e.say(this.jailSay(rec), 3); } });
    A.push({ n: Tr('Suçunu Sor'), fn: () => { q.say = 14; UI.subtitle(e.name, Tr`${this.jailCrime(rec.k)}. ${this.jailLeft(rec)} daha buradayım.`, 3.5); } });
    const food = JAIL_FOOD.find(id => ITEMS[id] && P.has(id));
    if (food && rec.fed !== this.day) A.push({ n: Tr`Yemek Ver (${Tr(ITEMS[food].n)})`, fn: () => this.jailFeed(e, food) });
    const s = q.b.staffNpc, price = this.jailBail(rec);
    if (price && s && !s.dead && !s.remove && !this.jail.me) A.push({ n: Tr`Kefaletini Öde (${fmtMoney(price)})`, fn: () => this.jailPay(t, e, price) });
    return A;
  },
  jailBail(rec) { return JAILK[rec.k].y ? 0 : Math.round((1.5 + Math.ceil((rec.u - this.clock) / 1440) * 1.5) * 100) / 100; },
  jailFeed(e, food) {
    const q = e.jail, rec = q.rec; if (!this.player.has(food)) return; this.player.removeItem(food, 1); rec.fed = this.day; this.addHonor(1); this.setAnim(e, 'eat', 6);
    const r = rec.r ? this.jailFind(rec.r) : null; if (r) this.mem(r).op = clamp((this.mem(r).op || 0) + 8, -100, 100);
    e.say(sayPick([Tr('Şerifin çorbasından sonra bu ziyafet.'), Tr('Bunu unutmam.'), Tr('Tanrı ne verdiyse, sen de verdin.')]), 3); q.say = 16;
  },
  jailPay(t, e, price) {
    if (!this.spend(price)) return; const rec = e.jail.rec, r = rec.r ? this.jailFind(rec.r) : null, s = e.jail.b.staffNpc;
    this.addHonor(2); if (r) this.mem(r).op = clamp((this.mem(r).op || 0) + 25, -100, 100); if (s) s.say(Tr('Para tamam. Çık bakalım.'), 2.5);
    this.jailFree(t, rec); if (e.jail) setTimeout(() => { if (!e.remove) e.say(sayPick([Tr('Sana borçlandım.'), Tr('Gökyüzü! Ne kadar da büyükmüş.'), Tr('Bir daha mı? Asla. Bugün için konuşuyorum.')]), 3); }, 1500);
  },
  jailDoorActs(b) {
    const J = this.jail, P = this.player, C = this.jailCell(b), me = J.me && J.me.pl === 'cell'; if (!C) return null;
    if (me) return { label: Tr('Hücre Kapısı'), acts: this.jailMeActs() };
    if (this.jailIn(C, P) || !P.has('lockpick')) return null;   // dışarıdan maymuncukla açılır
    return { label: Tr('Hücre Kapısı'), acts: [{ n: Tr('Maymuncukla Aç'), toolId: 'lockpick', fn: () => UI.openLockpick(null, { name: Tr('Hücre Kapısı'), pins: 5, onOpen: () => this.jailBreak(b) }) }] };
  },
  /* Oyuncu hücreyi açtı: içeridekiler kaçar */
  jailBreak(b) {
    const t = this.world.towns.find(z => z.id === b.town), L = this.jailList(t), M = b._jail || new Map(); this.jailDoorOpen(b, 9, false);
    for (const rec of [...L]) { const e = M.get(rec.id); L.splice(L.indexOf(rec), 1); M.delete(rec.id); this._jailR = null; if (!e || e.remove || e.dead) continue; if (e.state === 'sleep' || e.state === 'sit') e.state = 'idle'; this.jailWalk(e, 'out', rec.r && !JAILK[rec.k].y ? this.jailFind(rec.r) : null); e.jail.sp = 62; }
    this.crime('jailbreak', this.player.x, this.player.y);
  },

  /* ---------------- oyuncu içeride ---------------- */
  jailMeActs() {
    const m = this.jail.me, n = Math.max(1, Math.ceil((m.u - this.clock) / 1440));
    return [{ n: Tr`Cezanı Çek (${n} gün)`, fn: () => UI.fade(() => { this.advanceClock(Math.max(0, m.u - this.clock)); this.jailMeOut(); }, Tr`${n} gün sonra...`) }];
  },
  jailMeIn(b, days) {
    const C = this.jailCell(b), J = this.jail, P = this.player; if (!C) return false;
    J.me = { pl: 'cell', t: b.town, b: b.id, d: days, u: Math.round(this.clock + days * 1440), w: [...P.weapons], wp: P.weapon };
    P.weapons = new Set(['fists']); P.weapon = P.lastWeapon = 'fists'; P.heldTool = null;
    P.x = C.mid[0]; P.y = C.mid[1]; P.vx = P.vy = 0; P.ang = P.aimAng = Math.PI / 2; this.cam.x = P.x; this.cam.y = P.y;
    if (this.horse && !this.horse.dead) this.horseBeside(this.horse, b.door.x, b.door.y + 16);
    this.jailTick(); if (b._jd) { b._jd.jd.k = 1; b._jd.jd.to = 0; b._jd.jd.shut = 1; }
    return true;
  },
  jailMeOut() {
    if (this.jail.me && this.jail.me.pl === 'prison') { this.prisonOut(); return; }
    const J = this.jail, m = J.me, P = this.player, b = m && this.world.buildings[m.b], C = b && this.jailCell(b); if (!m) return; J.me = null;
    P.weapons = new Set([...P.weapons, ...(m.w || [])]); if (P.weapons.has(m.wp)) P.weapon = m.wp;
    if (C) { P.x = C.out[0]; P.y = C.out[1] + 2; P.ang = P.aimAng = Math.PI; this.jailDoorOpen(b, 1.2); }
    P.hunger = Math.max(P.hunger, 45); P.thirst = Math.max(P.thirst, 45); P.energy = 80; P.clean = Math.max(0, P.clean - 25);
    this.addHonor(2); this.cam.x = P.x; this.cam.y = P.y; UI.toast(Tr('Serbest Bırakıldın'), Tr`${m.d} gün hapis yattın. Borcun ödendi.`, 'ok');
    const s = b && b.staffNpc; if (s && !s.dead && !s.remove) s.say(sayPick([Tr('Silahların burada. Seni bir daha o tarafta görmeyeyim.'), Tr('Çık. Kapıyı da çarpma.')]), 3);
  },
};
/* Duruşlar: kemik 4-5 sol kol, 6-7 sağ kol; z öne */
const JAIL_POSE = {
  bars(p, root, t) { const w = Math.sin(t * 0.7) * 0.03; p[2] = [0, 0, -0.1 + w]; p[3] = [0, Math.sin(t * 0.23) * 0.35, -0.04]; p[4] = [0.1, 0, 1.25 + w]; p[5] = [0, 0, 0.5]; p[6] = [-0.1, 0, 1.25 + w]; p[7] = [0, 0, 0.5]; },
};
/* Dünya yüklenirken bütün şerif ofisleri yeni plana göre döşenir (js/fixed-world.js); dünya dosyası ve kayıt değişmez */
const Jail = {
  mount(w) {
    for (const b of w.buildings) {
      if (b.type !== 'sheriff' || !b.enter || b.facing || b.rotatedPlan || b.w !== 9 || b.h !== 7) continue;
      const A = w._authored && w._authored.cells; let own = false;
      if (A) for (let ly = 1; ly < 6 && !own; ly++) for (let lx = 1; lx < 8; lx++) if (A.has((b.y + ly) * WW + b.x + lx)) { own = true; break; }
      if (own) continue;
      for (let ly = 1; ly < b.h - 1; ly++) for (let lx = 1; lx < b.w - 1; lx++) w.obj[(b.y + ly) * WW + b.x + lx] = 0;
      for (let k = w.lights.length - 1; k >= 0; k--) { const L = w.lights[k]; if (L.type === 'hearth' && L.b === b.id) w.lights.splice(k, 1); }
      w.furnish(b);
    }
  },
};
