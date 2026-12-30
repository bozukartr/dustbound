'use strict';
/* ==========================================================
   FRONTIER'S END — düğün ve cenaze (G nesnesine eklenir)
   Törenler kasabanın takvimindedir (G.kin.ev, js/families.js):
   - Düğün: iki gün önceden kararlaşır. Çift ya da ailesi seni
     seviyorsa çağırır. Kilisenin önünde konuklar toplanır, öğlene
     doğru nikâh kıyılır, ardından bando çalar, dans edilir. Çifti
     tebrik edip hediye verebilirsin; çağrılıp gelmezsen kırılırlar.
   - Cenaze: ölen sakin ertesi sabah kilisenin önünden uğurlanır,
     öğleyin mezarlıkta başında ailesi durur. Başsağlığı dilersin;
     onu sen öldürdüysen kimse seni orada istemez.
   Törendeki sakinler günlük programlarını bırakıp yerlerine yürür
   (townlife: act 'cer'); mezarlıktakiler oyuncu yaklaşınca belirir.
   ========================================================== */
const CER = {
  WED: [10.5, 14], PAIR: 10.9, VOW: 11.7, KISS: 12, FARE: [9.4, 10.9], GRAVE: [11.4, 14.4], AWAY: 15, GUESTS: 16, MOURN: 9, NEAR: 620, GIFT: 5,
};

const CeremonySystems = {
  /* ---------------- takvim ---------------- */
  wedPlan(t, a, b, d, now = this.day) {
    const K = this.kin, church = t.buildings.find(q => q.type === 'church' && !q.shut), e = { k: 'wed', t: t.id, a: a.id, b: b.id, d };
    if (!church) { K.w.push([a.id, b.id, now]); this.kinWed(a, b); if (this.kinKnown(a) || this.kinKnown(b)) this.lifeSay(Tr`${this.firstName(a)} ile ${b.name} evlendi.`, now); return null; }
    if (this.kinKnown(a) || this.kinKnown(b)) e.kn = 1;
    if ([a, b].some(r => this.opOf(r) >= 25 || this.kinOf(r).some(q => ['ana', 'ata', 'kardes', 'evlat'].includes(q.k) && this.opOf(q.r) >= 40))) {
      e.inv = 1; UI.feed('💍 ' + Tr`${this.firstName(a)} ile ${b.name} seni düğününe çağırıyor: ${t.n} kilisesi, öbür gün öğlen.`);
    }
    K.ev.push(e); return e;
  },
  /* memorials.recordDeath: r mezar kaydı, res ölen sakin */
  funPlan(r, res) {
    if (!this.kin || !res || !res.t || res.temp) return; const fam = this.kinOf(res, true).length;
    if (!fam && this.opOf(res) < 15) return;
    if (this.mem(res).nat) this.rumAdd('fun', { t: res.t, v: r.name });
    this.kin.ev.push({ k: 'fun', t: res.t.id, d: this.day + 1, m: r.id, n: r.name, kn: 1 });
  },
  cerText(e) {
    const t = this.world.towns.find(q => q.id === e.t), n = (id) => { const r = t && this.kinIx(t).get(id); return r ? r.name : '?'; };
    return e.k === 'wed' ? Tr`${n(e.a).split(' ')[0]} ile ${n(e.b)} evleniyor: ${t.n} kilisesi, 11.00` : Tr`${e.n} toprağa veriliyor: ${t.n} kilisesi 9.30, mezarlık 12.00`;
  },
  /* gün dönümü: geçen törenler kapanır, bugünkü nikâhlar kütüğe geçer */
  cerDay(d) {
    const K = this.kin; this._cerR = null; this.cerClean();
    for (const e of K.ev) {
      if (e.d < d && e.k === 'wed' && e.inv && !e.att && e.ok) for (const id of [e.a, e.b]) { const m = this.mem({ id }); m.op = clamp((m.op || 0) - 6, -100, 100); m.missWed = e.d; }
      if (e.d === d && e.k === 'wed' && !e.ok) {
        const t = this.world.towns.find(q => q.id === e.t), a = t && this.kinIx(t).get(e.a), b = t && this.kinIx(t).get(e.b);
        if (!a || !b || a.dead || b.dead || t.ghost) { e.d = -1; continue; }
        e.ok = 1; K.w.push([e.a, e.b, d]); this.kinWed(a, b); if (e.kn || this.visited.has(t.id)) this.lifeSay(Tr`${this.firstName(a)} ile ${b.name} evlendi.`, d);
        if (e.inv) UI.feed('💍 ' + Tr`${this.firstName(a)} ile ${b.name} bugün evleniyor. ${t.n} kilisesi, 11.00.`);
      }
    }
    K.ev = K.ev.filter(e => e.d >= d);
  },
  /* bu kasabada bugünkü tören */
  cerAt(t) { const L = this.kin && this.kin.ev; if (!L || !L.length) return null; const d = this.day; for (const e of L) if (e.d === d && e.t === t.id) return e; return null; },

  /* ---------------- kim nerede durur ---------------- */
  /* yapının kapısından yana x, öne z kadar nokta ve o noktadan kapıya bakış */
  frontAt(b, x, z) { const [dx, dy] = Facade.vector(b.facing, x, z); return [b.door.x + dx, b.door.y + dy]; },
  cerSpots(b, rows, xs) {
    const W = this.world, out = [];
    for (const z of rows) for (const x of xs) { const [px, py] = this.frontAt(b, x, z); if (!W.blocked(px, py, 4) && !W.indoorPx(px, py) && !W.buildingAtPx(px, py)) out.push([px, py, z]); }
    return out;
  },
  cerRoles(e) {
    const key = e.k + e.d + (e.a || e.m), C = this._cerR || (this._cerR = {}); if (C[key]) return C[key];
    const R = C[key] = { by: new Map(), dance: [] }, t = this.world.towns.find(q => q.id === e.t), b = t && t.buildings.find(q => q.type === 'church' && !q.shut); if (!b) return R;
    R.b = b; const ix = this.kinIx(t), face = (x, y, tx, ty) => Math.atan2(ty - y, tx - x), at = this.frontAt(b, 0, 20), can = (r, kin) => r && !r.dead && !r.temp && r.occ !== 'baby' && !r.record?.to && (r.occ !== 'keeper' || (kin && r.work !== b && !this.bizOf(r.work) && !this.taleNeeds(r.work)));   // akrabaysa dükkânını kapatıp gelir
    if (e.k === 'wed') {
      const A = ix.get(e.a), B = ix.get(e.b); if (!A || !B) return R;
      const p = this.frontAt(b, -6, 22), q = this.frontAt(b, 6, 22); R.by.set(A.id, { k: 'gelin', x: p[0], y: p[1], ang: face(p[0], p[1], q[0], q[1]) }); R.by.set(B.id, { k: 'damat', x: q[0], y: q[1], ang: face(q[0], q[1], p[0], p[1]) });
      const fam = [...this.kinOf(A), ...this.kinOf(B)].map(o => o.r), rest = [...ix.values()].filter(r => r.home === A.home || r.home === B.home || hash2(this.kinSeed(r), e.d, 5) < 0.4);
      const L = [...new Set([...fam, ...rest])].filter(r => can(r, fam.includes(r)) && !R.by.has(r.id)).slice(0, CER.GUESTS), S = this.cerSpots(b, [42, 55, 68], [-9, 9, -21, 21, -33, 33, -45, 45]);
      L.forEach((r, i) => { const s = S[i]; if (s) R.by.set(r.id, { k: 'konuk', x: s[0], y: s[1], ang: face(s[0], s[1], at[0], at[1]) }); });
      // dans: çift ortada, konuklardan iki çift yanlarda
      const G = L.filter(r => R.by.has(r.id) && !OCCS[r.occ].kid), F = G.filter(r => r.sex === 'f'), M = G.filter(r => r.sex !== 'f'), D = [[A, B], ...F.slice(0, 3).map((f, i) => M[i] && [f, M[i]]).filter(Boolean)], X = [[0, 34], [-34, 40], [34, 40], [0, 66]];
      D.forEach((d, i) => { const c = this.frontAt(b, X[i][0], X[i][1]); if (this.world.blocked(c[0], c[1], 8)) return; d.forEach((r, k) => { const s = R.by.get(r.id); s.dc = c; s.dp = k * Math.PI; s.pt = d[1 - k].id; }); });
    } else {
      const X = this._funFam && this._funFam[e.m], dead = ix.get(e.m), fam = dead ? this.kinOf(dead).map(o => o.r) : (X || []).map(id => ix.get(id)), home = dead && dead.home;
      const L = [...new Set([...fam, ...[...ix.values()].filter(r => r.home === home || hash2(this.kinSeed(r), e.d, 7) < 0.16)])].filter(r => can(r, fam.includes(r)) && r.id !== e.m).slice(0, CER.MOURN);
      const S = this.cerSpots(b, [38, 50], [-7, 7, -19, 19, -31, 31]), c = this.frontAt(b, 0, 24);
      L.forEach((r, i) => { const s = S[i]; if (s) R.by.set(r.id, { k: fam.includes(r) ? 'aile' : 'yas', x: s[0], y: s[1], ang: face(s[0], s[1], c[0], c[1]) }); });
    }
    return R;
  },
  /* townlife.schedule: bugünkü törende yeri olan sakinin planı */
  cerPlan(r) {
    const e = this.cerAt(r.t); if (!e) return null; const h = this.hour, W = e.k === 'wed';
    if (h < (W ? CER.WED[0] : CER.FARE[0]) || h > (W ? CER.WED[1] : CER.AWAY)) return null;
    const s = this.cerRoles(e).by.get(r.id); if (!s) return null;
    if (W) { if ((s.k === 'gelin' || s.k === 'damat') && h < CER.PAIR) return { act: 'home', b: r.home }; if (h > CER.KISS + 0.25 && s.dc && this._cerS?.e === e) return { act: 'cer', k: 'dans', x: s.dc[0] + Math.cos(s.dp) * 5, y: s.dc[1] + Math.sin(s.dp) * 5, dc: s.dc, dp: s.dp, pt: s.pt, role: s.k }; return { act: 'cer', k: s.k, x: s.x, y: s.y, ang: s.ang, role: s.k }; }
    if (h < CER.FARE[1]) return { act: 'cer', k: s.k, x: s.x, y: s.y, ang: s.ang, role: s.k, fun: 1 };
    return { act: 'away' };   // mezarlığa gittiler
  },
  /* drive: yerine varmış konuk. dans eden çift birbirinin çevresinde döner */
  cerStand(e, dt) {
    const p = e.plan;
    if (p.dc) {
      // eşi gelene dek bekler
      const o = this.kinIx(e.res.t).get(p.pt)?.ent; if (!o || o.remove || dist2(o.x, o.y, p.dc[0], p.dc[1]) > 16 * 16) { if (dist2(e.x, e.y, p.x, p.y) > 12 * 12) return false; e.mv = 0; e.goal = null; e.ang = turnTo(e.ang, Math.atan2(p.dc[1] - e.y, p.dc[0] - e.x), dt * 4); return true; }
      const a = p.dp + this.t * 1.5, x = p.dc[0] + Math.cos(a) * 5.2, y = p.dc[1] + Math.sin(a) * 5.2; if (dist2(e.x, e.y, x, y) > 14 * 14) return false; e.x = x; e.y = y; e.ang = a + Math.PI; e.mv = 0.45; e.phase += dt * 6; return true; }
    if (dist2(e.x, e.y, p.x, p.y) > 6 * 6) return false;
    e.mv = 0; e.goal = null; e.ang = turnTo(e.ang, p.ang, dt * 4); if (p.fair) { if (!e.anim && Math.random() < dt * 0.14) this.setAnim(e, pick(['laugh', 'point', 'gesture', 'drink', 'hips'])); return true; }
    if (p.fun && !e.anim && Math.random() < dt * 0.25) this.setAnim(e, 'cross'); else if (!p.fun && !e.anim && Math.random() < dt * 0.05) this.setAnim(e, chance(0.5) ? 'hips' : 'gesture');
    return true;
  },

  /* akrabasının töreni var: dükkân kapalı (systems.shopHours) */
  cerShut(r) {
    const e = this.cerAt(r.t); if (!e) return false; const h = this.hour, W = e.k === 'wed';
    return h >= (W ? CER.WED[0] : CER.FARE[0]) && h <= (W ? CER.WED[1] : CER.AWAY) && this.cerRoles(e).by.has(r.id);
  },
  /* törende ya da panayırda o kasabanın sokağına yeni araba ve atlı çıkmaz */
  streetBusy(t) { const S = this._cerS; return !!(S && S.place === 'kilise' && S.e.t === t.id) || !!(this.fairOn && this.fairOn(t)) || this.mayBusy(t); },
  /* görüş dışında geciken konuk yolun sonuna alınır; tören onu beklemez */
  cerLate(S, h) {
    if (h < (S.e.k === 'wed' ? CER.PAIR + 0.35 : CER.FARE[0] + 0.3)) return;
    for (const e of this.ents) {
      if (!e.res || !e.plan || e.plan.act !== 'cer' || e.res.t.id !== S.e.t || e.remove || e.dead || e.talk || e.hostile) continue; const p = e.plan; if (dist2(e.x, e.y, p.x, p.y) < 110 * 110 || this.onScreen(e.x, e.y, 40)) continue;
      for (let k = 0; k < 8; k++) { const [x, y] = this.frontAt(S.at, (k % 2 ? 1 : -1) * (90 + (k >> 1) * 70), 40 + (k % 3) * 20); if (this.onScreen(x, y, 30) || this.world.blocked(x, y, 6) || this.world.buildingAtPx(x, y) || Math.hypot(x - p.x, y - p.y) > Math.hypot(e.x - p.x, e.y - p.y) - 60) continue; e.x = x; e.y = y; e.goal = null; e.nav = null; break; }
    }
  },

  /* ---------------- sahne: saniyede bir ---------------- */
  lifeTick(h) {   // h: yarısı (1, 2)
    if (h !== 2) { this.cerTick(); this.rumTick(); this.favTick(); this.fairTick(); this.fireTick(); this.mailTick(); }
    if (h !== 1) { this.gangTick(); this.mayTick(); this.jailTick(); this.ncTick(); this.cmpTick(); this.fabTick(); this.wlTick(); }
  },
  cerClean() {
    const S = this._cerS; if (!S) return; for (const p of S.props) p.remove = true; for (const n of S.ppl) if (!n.dead) { n.cer = Object.assign(n.cer || {}, { until: -1 }); if (!this.onScreen(n.x, n.y, 40)) n.remove = true; }
    if (S.hid && !S.hid.remove) S.hid.hide = false; this._cerS = null;
  },
  cerTick() {
    const P = this.player, h = this.hour, L = this.kin && this.kin.ev; let ev = null, at = null;
    if (L && L.length) for (const e of L) {
      if (e.d !== this.day) continue; const t = this.world.towns.find(q => q.id === e.t), b = t && t.buildings.find(q => q.type === 'church' && !q.shut);
      if (e.k === 'wed' ? h > CER.WED[0] && h < CER.WED[1] : h > CER.FARE[0] && h < CER.FARE[1]) { if (b && dist2(b.door.x, b.door.y, P.x, P.y) < CER.NEAR ** 2) { ev = e; at = b; break; } }
      if (e.k === 'fun' && h > CER.GRAVE[0] && h < CER.GRAVE[1]) { const r = this.memorials.find(q => q.id === e.m), site = r && this.world.memorialPlots.get(r.tile)?.site; if (site && dist2(site.x, site.y, P.x, P.y) < CER.NEAR ** 2) { ev = e; at = { site, r }; break; } }
    }
    let S = this._cerS; const place = at && (at.site ? 'mezar' : 'kilise');
    if (S && (S.e !== ev || S.place !== place)) { this.cerClean(); S = null; }
    if (!ev) return;
    if (!S) { S = this._cerS = { e: ev, place, at, props: [], ppl: [], n: 0, st: 0, near: 0 }; this.cerOpen(S); }
    S.n++; if (place === 'kilise') this.cerLate(S, h);
    if (ev.k === 'wed') this.wedTick(S, h); else this.funTick(S, h);
  },
  cerProp(S, type, x, y, n = 0, ang = 0) { const p = new TownProp(x, y, type, { n, ang }); this.addEnt(p); S.props.push(p); return p; },
  cerNpc(S, x, y, o, cer) { const n = new NPC(x, y, 'town', Object.assign({ money: 0.5 }, o)); n.cer = cer; n.keepTown = true; n.smk = false; this.addEnt(n); S.ppl.push(n); return n; },
  cerOpen(S) {
    const P = this.player, e = S.e;
    if (S.place === 'kilise') {
      const b = S.at, out = Facade.vector(b.facing, 0, 1), ang = Math.atan2(out[1], out[0]), wed = e.k === 'wed', c = this.frontAt(b, 0, wed ? 13 : 24);
      this.cerProp(S, wed ? 'arch' : 'coffin', c[0], c[1], 0, wed ? ang - Math.PI / 2 : ang);
      const s = b.staffNpc, p = this.frontAt(b, 0, wed ? 11 : 13), id = s && !s.dead && !s.remove ? s : null, R = new RNG(this.personalSeed('rahip:' + e.t)), look = id ? id.look : Object.assign(randomLook('m', R), { coat: '#1c1a1a', hat: 'none', coatLen: 0.9 });
      const n = this.cerNpc(S, p[0], p[1], { look, name: id ? id.name : Tr('Rahip') }, { k: 'rahip', x: p[0], y: p[1], ang, until: wed ? CER.WED[1] : CER.FARE[1] }); n.ang = ang; if (id) { n.tale = undefined; id.hide = true; S.hid = id; }
      return;
    }
    const { site, r } = S.at, x = r.tile % WW * TS + 8, y = Math.floor(r.tile / WW) * TS + 8, W = this.world, late = this.hour > CER.GRAVE[0] + 0.5 || dist2(site.x, site.y, P.x, P.y) > 420 ** 2, ix = this.kinIx(this.world.towns.find(q => q.id === e.t));
    S.g = [x, y]; if (this.hour < CER.GRAVE[0] + 1.2) this.cerProp(S, 'coffin', x, y + 22, 1, Math.PI / 2);
    const who = [...this.cerRoles(e).by.entries()].map(([id, s]) => [ix.get(id), s]).filter(q => q[0] && !q[0].dead), go = (i) => { const a = Math.PI / 2 + (i % 2 ? 1 : -1) * (0.55 + Math.floor(i / 2) * 0.42), d = 26 + (i > 5 ? 11 : 0); return [x + Math.cos(a) * d, y + 14 + Math.sin(a) * d * 0.9]; };
    let i = 0; const add = (o, cer) => { let q; for (let k = 0; k < 4; k++) { q = go(i++); if (!W.blocked(q[0], q[1], 4)) break; } const [px, py] = late ? q : [site.x + rnd(-14, 14), site.y + 13 * TS + rnd(0, 26)]; const n = this.cerNpc(S, px, py, o, Object.assign({ x: q[0], y: q[1], ang: Math.atan2(y + 14 - q[1], x - q[0]), until: CER.GRAVE[1], out: [site.x, site.y + 13 * TS] }, cer)); n.ang = n.cer.ang; return n; };
    add({ look: Object.assign(randomLook('m', new RNG(this.personalSeed('rahip:' + e.t))), { coat: '#1c1a1a', hat: 'none', coatLen: 0.9 }), name: Tr('Rahip') }, { k: 'rahip' });
    for (const [q, s] of who) { const n = add({ look: Object.assign({}, q.look, { coat: '#232021' }), name: q.name }, { k: s.k, rid: q.id }); n.cres = q; if (OCCS[q.occ].kid) { n.child = true; n.kk = q.kk; n.maxHp = n.hp = 40; } }
  },
  cerSay(S, k, line, t = 3) { const e = this.cerActor(S, k); if (e) { Bubbles.add(e, line, t); this.setAnim(e, 'gesture', t); } return e; },
  cerActor(S, k) { if (k === 'rahip') return S.ppl.find(n => n.cer && n.cer.k === 'rahip' && !n.remove && !n.dead); return this.ents.find(e => e.res && e.plan && e.plan.act === 'cer' && e.plan.role === k && !e.dead && !e.remove && e.res.t.id === S.e.t); },
  wedTick(S, h) {
    const e = S.e, P = this.player, b = S.at, c = this.frontAt(b, 0, 24), near = dist2(P.x, P.y, c[0], c[1]) < 170 ** 2, A = this.cerActor(S, 'gelin'), B = this.cerActor(S, 'damat');
    if (near && !P.masked) S.near++;
    const here = (q) => q && dist2(q.x, q.y, q.plan.x, q.plan.y) < 12 * 12;
    if (S.st < 9 && (S.v || (h >= CER.VOW && here(A) && here(B)))) {
      // nikâh: saniyelerle ilerler
      S.v = (S.v || 0) + 1; const v = S.v;
      if (v === 1) this.cerSay(S, 'rahip', Tr('Bugün iki yürek bir çatı altında birleşiyor.'), 3.2);
      else if (v === 5) this.cerSay(S, 'rahip', Tr('İyi günde ve kötü günde, birbirinizi kabul ediyor musunuz?'), 3.4);
      else if (v === 9) this.cerSay(S, 'gelin', Tr('Ediyorum.'), 2);
      else if (v === 11) this.cerSay(S, 'damat', Tr('Ediyorum. Hem de çoktan.'), 2.4);
      else if (v === 14) { this.cerSay(S, 'rahip', Tr('O hâlde sizi karı koca ilan ediyorum!'), 3); S.st = 9; S.fl = 9; if (near) Audio_.play('church_bell', { vol: 0.8 }); this.cerJoy(b, 260); }
    } else if (S.st < 9 && h >= CER.KISS + 0.6) S.st = 9;
    if (S.fl > 0) { S.fl--; for (let k = 0; k < 16; k++) this.parts.add('feather', c[0] + rnd(-26, 26), c[1] + rnd(-20, 14), rnd(-8, 8), rnd(6, 22), rnd(1.4, 2.6), 1, pick(['#f3e9ea', '#e9b7bf', '#f6e3b0'])); }
    if (S.st >= 9 && S.near > 6 && !e.att) {
      e.att = 1; const t = this.world.towns.find(q => q.id === e.t), R = this.cerRoles(e);
      for (const id of R.by.keys()) { const m = this.mem({ id }); m.op = clamp((m.op || 0) + (id === e.a || id === e.b ? 10 : 3), -100, 100); }
      this.addHonor(1); this.rumAdd('wed', { t, x: c[0], y: c[1], v: this.kinIx(t).get(e.b)?.name });
      UI.feed(Tr('💍 Düğüne katıldın. Kasaba bunu hatırlar.'));
    }
  },
  /* yakındaki sakinler sevinir */
  cerJoy(b, r, L) { for (const o of this.ents) if (o.res && !o.dead && !o.remove && dist2(o.x, o.y, b.door.x, b.door.y) < r * r) { this.setAnim(o, chance(0.6) ? 'wave' : 'laugh'); if (chance(0.3)) Bubbles.add(o, sayPick(L || [Tr('Yaşasın!'), Tr('Mutluluklar!'), Tr('Bir yastıkta kocayın!')]), 2.2); } },
  /* bandonun düğünde ve panayırda çalacağı yer (js/bizfirm.js) */
  partyBand() {
    const S = this._cerS; if (S && S.e.k === 'wed' && S.st >= 9) return { id: 'wed' + S.e.d, town: S.e.t, b: S.at, z: 46, party: 1 };
    return this.fairBand ? this.fairBand() : null;
  },
  funTick(S, h) {
    if (S.place === 'kilise') { if (S.n === 3) this.cerSay(S, 'rahip', Tr`${S.e.n} aramızdan ayrıldı. Yeri dolmaz.`, 3.6); if (S.n === 9) this.cerSay(S, 'aile', pick([Tr('Daha dün konuşmuştuk.'), Tr('Ev çok sessiz.')]), 3); return; }
    if (S.n === 4) this.cerSay(S, 'rahip', Tr('Topraktan geldik, toprağa döneriz.'), 3.6);
    if (S.n === 10) this.cerSay(S, 'rahip', Tr`${S.e.n}, huzur içinde yat.`, 3.6);
    if (S.props.length && h > CER.GRAVE[0] + 1.2) { for (const p of S.props) p.remove = true; S.props = []; const r = S.at.r; r.flowerDay = this.day; this.syncStone(r); }
  },
  /* törene çağrılmış kişi (cer): yerine yürür, durur, bitince çıkışa gider */
  cerStep(e, dt) {
    const c = e.cer, done = this.hour >= c.until || c.until < 0;
    if (done) { if (!c.out) { if (!this.onScreen(e.x, e.y, 30) || (c.leaveT = (c.leaveT || 0) + dt) > 1.5) e.remove = true; e.mv = 0; return; } const s = this.navStep(e, c.out[0], c.out[1], dt, 27, { near: 12 }); if (s !== 'moving' || !this.onScreen(e.x, e.y, 60)) e.remove = true; return; }
    if (dist2(e.x, e.y, c.x, c.y) > 5 * 5 && !c.ok) { const s = this.navStep(e, c.x, c.y, dt, 27, { near: 4 }); if (s === 'moving') return; c.ok = 1; }
    e.mv = 0; if (e.pauseT > 0) { e.pauseT -= dt; return; } e.ang = turnTo(e.ang, c.ang, dt * 3); if (!e.anim && Math.random() < dt * 0.3) this.setAnim(e, 'cross');
  },

  /* ---------------- oyuncu ---------------- */
  /* npcActions: törendeki kişiyle konuşma. null: olağan seçenekler */
  cerActs(n) {
    const S = this._cerS; if (!S) return null; const e = S.e, P = this.player, L = [], face = () => { n.pauseT = Math.max(n.pauseT || 0, 3); n.ang = Math.atan2(P.y - n.y, P.x - n.x); };
    if (n.cer && n.cer.k === 'rahip') return [{ n: Tr('Selamla'), mt: 1, fn: () => n.say(e.k === 'wed' ? Tr('Hoş geldin. Yer çok, gönül daha çok.') : Tr('Sessizce dur, dua yeter.'), 3) }];
    const r = n.cres || n.res, role = n.cer ? n.cer.k : n.plan && n.plan.act === 'cer' ? n.plan.role : null; if (!r || !role) return null;
    if (e.k === 'wed') {
      if (role !== 'gelin' && role !== 'damat') return null; if (S.st < 9) return [{ n: Tr('Selamla'), mt: 1, fn: () => { face(); n.say(Tr('Sesim titriyor mu?'), 2.4); } }];
      if (!e.gz) L.push({ n: Tr('Tebrik Et'), mt: 1, fn: () => { e.gz = 1; face(); this.setAnim(P, 'tiphat'); n.say(sayPick([Tr('Geldiğin için sağ ol. Kapımız sana açık.'), Tr('Sağ ol! Bugünü hiç unutmayacağız.')]), 3); for (const id of [e.a, e.b]) this.resOpinion({ res: { id } }, 5); } });
      if (!e.gift) L.push({ n: Tr`Hediye Ver (${fmtMoney(CER.GIFT)})`, fn: () => { if (!this.spend(CER.GIFT)) return; e.gift = 1; face(); n.say(Tr('Bu çok fazla... İlk sobamız senden olsun.'), 3); for (const id of [e.a, e.b]) this.resOpinion({ res: { id } }, 14); this.addHonor(2); } });
      return L.length ? L : [{ n: Tr('Selamla'), mt: 1, fn: () => { face(); n.say(Tr('Bir dans da sen et!'), 2.4); } }];
    }
    const m = this.resMem[r.id]; if (m && m.slain && m.slain.n === e.n) return [{ n: Tr('Başsağlığı Dile'), mt: 1, fn: () => { face(); n.say(this.kinLine(r) || Tr('Defol buradan!'), 3.4); this.setAnim(n, 'point'); } }];
    return [{ n: Tr('Başsağlığı Dile'), mt: 1, fn: () => { face(); const w = role === 'aile' ? pick([Tr('Sağ ol. Bugün geldiğini unutmam.'), Tr('Seni severdi. Sağ ol.')]) : Tr('Sağ ol. İyi insandı.'); n.say(w, 3); const M = this.mem(r); if (M.cond !== this.day) { M.cond = this.day; M.op = clamp((M.op || 0) + (role === 'aile' ? 12 : 4), -100, 100); if (!e.cd) { e.cd = 1; this.addHonor(1); } } } }];
  },
};
