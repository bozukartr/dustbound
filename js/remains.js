'use strict';
/* ==========================================================
   FRONTIER'S END — geride kalanlar (G nesnesine eklenir)
   Dünya, arkanı döndüğün anda unutmaz. Öldürüp bıraktığın insan,
   hayvan ya da at düştüğü yerde, düştüğü duruşta kalır; uzaklaşınca
   kayda dönüşür (G.rem), dönünce aynı yerde geri gelir. Zaman onun
   için de geçer: solar, çürür, iskelete döner, yıllar sonra toprağa
   karışır. Hız sıcağa, mevsime ve boya bağlıdır.
   Yerleşik yerde ölü uzun süre yatmaz: cenazeci kaldırır. Yol
   kıyısındakini geçen biri bulup oracığa gömebilir. Issızda kimse
   dokunmaz. Düşen silah paslanır, bırakılan post çürür, kan ve kül
   izi günlerce solar, sürdüğün at bir süre oralarda otlar. Issızdaki
   ölünün üstünde akbabalar döner, sinek üşüşür, gece çakal gelir.
   ========================================================== */
const REM = {
  NEAR: 760, FAR: 1000,          // geri gelme ve kayda dönüşme uzaklığı (px)
  MAX: 160,                      // dünyada en çok bu kadar kalıntı; aşınca en eski ve en küçükler gider
  STAGE: [0.5, 1.5, 3, 5.5],     // aşamaların başı (ılık havada gün): soluk, çürüyen, yarı iskelet, iskelet
  BONES: 40, SMALL: 14,          // kemiklerin toprağa karıştığı yaş: iri beden, küçük av
  CIVIL: 600,                    // yerleşik yerde cenazecinin gelmesi (dakika)
  ROAD: 80, FOUND: 0.35,         // yol kıyısı (px) ve günde bulunma olasılığı
  KEYS: {
    npc: ['ang', 'money', 'looted', 'weapon', 'evidence', 'assaulted', 'child', 'kk', 'memorialId', 'town', 'hostile', 'lw'],
    animal: ['ang', 'skinned', 'male', 'look', 'clean', 'legend'],
    horse: ['ang', 'saddle', 'owner'],
  },
  // yerdeki eşyanın ömrü (gün) ve bozulmaya başladığı, büsbütün bozulduğu yaş
  THING: { gun: { end: 60, old: 3, bad: 10 }, pelt: { end: 8, old: 1.5, bad: 4 }, hat: { end: 5 }, stain: { end: 2.5 }, ash: { end: 7 }, ride: { end: 2 }, cart: { end: 9 } },
  BODY: ['rot', 'rotC', 'rd', 'road', 'eaten', 'bl', 'char'],
};
const RemainSystems = {
  /* Kalıntı sayılan beden. Kendi düzeni olanlar dışarıda: ödül hedefi, hikâyenin insanı, mezardaki, taşınan, derisi yüzülmemiş efsane */
  remCan(e) {
    if (!e.dead || (e.kind !== 'npc' && e.kind !== 'animal' && e.kind !== 'horse')) return false;
    return !(e.gr || e.held || e.hide || e.tale || e.quest || e === this.horse || (e.legend && !e.skinned) || this.isBountyTarget(e) || (e.kind === 'npc' && (e.eventType === 'captive' || e.rise)));
  },

  /* ---------------- zaman ---------------- */
  // ılık havada iri beden için 1: soğukta ve karda neredeyse durur, sıcakta hızlanır; küçük av çabuk çürür. Takvimin temposuna uyar
  rotRate(o) {
    const k = o.k || o.kind, d = k === 'animal' ? ANIMALS[o.type] : null, T = -4 + this.world.climateAt(o.x, o.y) * 36 + SEASON_TEMP[this.season];
    return clamp(0.15 + 0.047 * T, 0.15, 1.6) * (d ? d.len < 8 ? 1.7 : d.len < 14 ? 1.15 : 0.9 : 1) * (o.skinned ? 1.3 : 1) * 12 / this.dpe;
  },
  rotStep(o) {
    const c = this.clock; if (o.rotC === undefined || o.rot === undefined) { o.rot = o.rot || 0; o.rotC = c; if (o.rd === undefined) o.rd = c; return; }
    const m = c - o.rotC; if (m < 10 && m >= 0) return; o.rotC = c; if (m > 0) o.rot += m / 1440 * this.rotRate(o);
  },
  // 0 taze, 1 soluk, 2 çürüyen, 3 yarı iskelet, 4 iskelet
  rotStage(o) { const q = o.rot || 0; let s = 0; while (s < 4 && q >= REM.STAGE[s]) s++; return s; },
  rotEnd(o) { const d = (o.k || o.kind) === 'animal' ? ANIMALS[o.type] : null; return d && d.len < 8 ? REM.SMALL : REM.BONES; },

  // taşınan bedenin yaşı da saklanır (js/carry.js serCarry): süre omuzda ve arabada da işler
  remMark(e, to = {}) { for (const q of ['rot', 'rotC', 'rd', 'bl']) if (e[q] !== undefined) to[q] = e[q]; return to; },
  remName(e) {
    const s = this.rotStage(e), n = e.kind === 'animal' ? e.def.n : e.name || Tr('At');
    if (e.char > 0.5 && s < 3) return Tr`${n} · yanmış`; if (e.kind === 'npc') return s > 2 ? Tr`${n} · kemikleri` : n; return s > 2 ? Tr`${n} İskeleti` : s === 2 ? Tr`${n} Leşi · çürümüş` : n + Tr(' Leşi');
  },
  /* çürümüş beden ve kemik: ne zamandır yattığı okunur; geyiğin boynuzu yıllarca durur */
  remActs(e) {
    const acts = [], s = this.rotStage(e), d = e.def, x = d && d.extra; if (e.kind === 'animal' && s > 2 && x && e.male && !e.eaten) acts.push({ n: Tr('Boynuzunu Al'), hold: 0.8, kneel: 'work', fn: () => { e.eaten = 1; this.player.addItem(x[0], 1); } });
    acts.push({ n: Tr('İncele'), kneel: 'look', hold: 0.6, fn: () => UI.feed(this.remTell(e)) }); return acts;
  },
  remTell(e) {
    const d = Math.floor((this.clock - (e.rd === undefined ? this.clock : e.rd)) / 1440), s = this.rotStage(e);
    const a = d < 1 ? Tr('Bugün ölmüş.') : d === 1 ? Tr('Dünden beri burada yatıyor.') : Tr`${d} gündür burada yatıyor.`;
    if (e.char > 0.5) return a + ' ' + Tr('Yanarak ölmüş, tanınmaz hâlde.'); return a + ' ' + (s > 3 ? Tr('Geriye kemikleri kalmış.') : s === 3 ? Tr('Kemikleri görünüyor.') : s === 2 ? e.kind === 'npc' ? Tr('Çürümeye başlamış.') : Tr('Çürümüş. Ne postu ne eti işe yarar.') : '');
  },

  /* ---------------- yerdeki eşya ---------------- */
  // kaç gündür orada (takvimin temposuyla)
  remAge(o) { return o.rd === undefined ? 0 : (this.clock - o.rd) / 1440 * 12 / this.dpe; },
  // 0 iyi, 1 bozulmaya başlamış, 2 bozuk; efsanevi post bozulmaz
  remWorn(o) { const T = REM.THING[o.kind || o.k], a = this.remAge(o); return !T || !T.old || o.k === 'pelt' && ITEMS[o.id].legend || o.kind === 'pelt' && ITEMS[o.id].legend ? 0 : a >= T.bad ? 2 : a >= T.old ? 1 : 0; },
  // kayda geçen eşya: düşen silah, bırakılan post, iz ve sürüp bıraktığın eyerli at
  remThing(e) { return !e.dead && !e.remove && (e.kind === 'gun' || e.kind === 'pelt' && !e.keep || e.rem1 || e.kind === 'horse' && e.wasRid && e.owner !== 'player' && !e.rider && !e.hitch && e !== this.player.riding); },
  thingPack(e) {
    const b = { k: e.rem1 ? e.rem1 : e.kind === 'horse' ? 'ride' : e.kind, x: Math.round(e.x * 10) / 10, y: Math.round(e.y * 10) / 10, rd: e.rd === undefined ? this.clock : e.rd, ang: Math.round((e.ang || 0) * 100) / 100 };
    if (b.k === 'gun') { b.w = e.w; b.n = e.n; } else if (b.k === 'pelt') { b.id = e.id; b.q = e.q; } else if (b.k === 'ride') Object.assign(b, { breed: e.breed, name: e.name, look: e.look, saddle: e.saddle, rd: this.clock }); else b.s = e.s; return b;
  },
  thingUnpack(b) {
    let e = null; if (b.k === 'gun') { if (!WEAPONS[b.w]) return null; e = new GunDrop(b.x, b.y, b.w, b.n === undefined ? null : b.n); e.age = 99; } else if (b.k === 'pelt') { if (!ITEMS[b.id]) return null; e = new Pelt(b.x, b.y, b.id, b.q || 1); }
    else if (b.k === 'hat') { Juice.hats.push(Object.assign({ z: 0, vz: 0, vx: 0, vy: 0, vr: 0, age: 1, rd: b.rd, x: b.x, y: b.y }, b.h)); return null; }
    else if (b.k === 'ride') { const a = rnd(0, TAU), d = Math.min(130, this.remAge(b) * 90), x = b.x + Math.cos(a) * d, y = b.y + Math.sin(a) * d, ok = !this.world.blocked(x, y, 8) && !this.world.isWaterPx(x, y); e = new Horse(ok ? x : b.x, ok ? y : b.y, b.breed, { name: b.name, look: b.look, owner: 'npc' }); e.saddle = b.saddle; e.wasRid = 1; }   // oralarda otlamış
    else e = new RemMark(b.x, b.y, b.k, b.s, b.rd);
    e.ang = b.ang || 0; e.rd = b.rd; return e;
  },
  remHat(h) { if (h.z > 0 || this.clock - (h.rd || this.clock) > 5 * 1440) return; (this.rem || (this.rem = [])).push({ k: 'hat', x: Math.round(h.x), y: Math.round(h.y), rd: h.rd || this.clock, h: { hat: h.hat, col: h.col, rot: Math.round(h.rot * 100) / 100 } }); },
  remMarkAt(k, x, y, s) { const W = this.world; if (W.waterDepth(x, y) > 0 || W.indoorPx(x, y)) return; this.addEnt(new RemMark(x, y, k, s, this.clock)); },
  // eşyanın sonu: ömrü biter; kasabada biri alır, ıssızda bırakılan postu gece hayvanlar sürükler; yağmur kanı yıkar
  thingGone(o) {
    const T = REM.THING[o.k || (o.rem1 ? o.rem1 : o.kind === 'horse' ? 'ride' : o.kind)], a = this.remAge(o); if (!T || a > T.end) return !!T; const k = o.k || o.rem1 || o.kind;
    if (k === 'stain' || k === 'ash') return k === 'stain' && a > 0.05 && this.weather.i > 0.4 && (this.weather.type === 'rain' || this.weather.type === 'storm') && this.world.climateAt(o.x, o.y) > 0.27;
    if (this.clock - (o.rd || 0) < 240) return false; if (o.civil === undefined) o.civil = this.remCivil(o); if (o.civil && k !== 'hat') return true;
    return k === 'pelt' && !(ITEMS[o.id] || {}).legend && o.pd !== this.day && (o.pd = this.day, a > 1 && chance(0.18));
  },

  /* ---------------- kayda çevirme ---------------- */
  remPack(e) {
    const b = { k: e.kind, x: Math.round(e.x * 10) / 10, y: Math.round(e.y * 10) / 10 }, take = (L) => { for (const q of L) if (e[q] !== undefined && e[q] !== null && e[q] !== false) b[q] = e[q]; };
    take(REM.KEYS[e.kind]); take(REM.BODY); if (b.ang !== undefined) b.ang = Math.round(b.ang * 100) / 100; if (b.rot !== undefined) b.rot = Math.round(b.rot * 1000) / 1000;
    if (e.kind === 'npc') { b.role = e.role; b.name = e.name; b.look = e.look; if (!e.looted && !b.lw) b.lw = this.lootWho(e).join(' ');   // cebi hâlâ dolu: kimdi (js/loot.js)
      const q = typeof Phys !== 'undefined' && Phys.poseOf ? Phys.poseOf(e) : e.pose; if (q) b.pose = q; }
    else if (e.kind === 'animal') b.type = e.type; else { b.breed = e.breed; b.name = e.name; b.look = e.look; }
    return b;
  },
  remUnpack(b) {
    let e = null;
    if (b.k === 'npc') { e = new NPC(b.x, b.y, b.role || 'town', { name: b.name, look: b.look, weapon: b.weapon, money: b.money || 0 }); e.pose = b.pose || null; e.home = null; }
    else if (b.k === 'animal') { if (!ANIMALS[b.type]) return null; e = new Animal(b.x, b.y, b.type); if (b.legend && LEGENDS[b.legend]) this.legendApply(e, b.legend); }
    else if (b.k === 'horse') e = new Horse(b.x, b.y, b.breed, { name: b.name, look: b.look, owner: 'npc' });
    if (!e) return null;
    for (const q of REM.KEYS[b.k]) if (b[q] !== undefined && q !== 'legend' && q !== 'owner') e[q] = b[q]; for (const q of REM.BODY) if (b[q] !== undefined) e[q] = b[q];
    if (!b.looted) e.looted = b.k === 'npc' ? false : e.looted;
    e.dead = true; e.hp = 0; e.state = 'dead'; e.mv = 0; e.keep = false; e.hostile = false; e.deadT = this.rotStage(b) ? 1e4 : 300; e.poi = undefined; e.camp = undefined; e.town = undefined;
    return e;
  },

  /* Klasik ve Melez çizimde kemikler */
  remDraw2(ctx, e) {
    const L = e.kind === 'npc' ? 11 : Math.max(4, (e.def ? e.def.len : 18) * 0.5), W = L * 0.36; ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(e.ang || 0); ctx.strokeStyle = '#d8ccab'; ctx.fillStyle = '#e4d9bb'; ctx.lineWidth = 0.9; ctx.beginPath();
    ctx.moveTo(-L * 0.8, 0); ctx.lineTo(L * 0.7, 0); for (let i = 0; i < 5; i++) { const x = -L * 0.2 + i * L * 0.17; ctx.moveTo(x, -W * 0.7); ctx.lineTo(x + 1, W * 0.7); } for (const s of [-1, 1]) { ctx.moveTo(-L * 0.7, 0); ctx.lineTo(-L * 1.25, s * W); ctx.moveTo(L * 0.55, 0); ctx.lineTo(L * 0.3, s * W * 1.5); } ctx.stroke();
    ctx.beginPath(); ctx.arc(L * 0.95, 0, Math.max(1.4, L * 0.17), 0, TAU); ctx.fill(); ctx.restore();
  },

  /* ---------------- dünya işleyişi: saniyede bir (systems.js spawnTick) ---------------- */
  remTick() {
    const P = this.player, L = this.rem || (this.rem = []), F2 = REM.FAR * REM.FAR, N2 = REM.NEAR * REM.NEAR;
    for (const e of this.ents) {
      if (this.remThing(e)) {
        if (e.rd === undefined) e.rd = this.clock; const d2 = dist2(e.x, e.y, P.x, P.y);
        if (d2 > F2) { if (!this.thingGone(e)) L.push(this.thingPack(e)); e.remove = true; } else if (d2 > 150 * 150 && e.kind !== 'horse' && !this.onScreen(e.x, e.y, 40) && this.thingGone(e)) e.remove = true;
        continue;
      }
      if (e.kind === 'lamp' && e.lit) { if (e.rd === undefined) e.rd = this.clock; if (this.clock - e.rd > 16 * 60) { e.lit = false; e.rd = undefined; } } else if (e.kind === 'lamp') e.rd = undefined;   // yağı biten fener söner
      if (!e.dead || e.remove || !this.remCan(e)) continue;
      this.rotStep(e); if (e.bl === undefined) e.bl = /drown|poison|fist|choke|strangle|fire|burn|cold|starve/.test(e._how || '') ? 0 : 1;   // kan izi
      const d2 = dist2(e.x, e.y, P.x, P.y);
      if (d2 > F2) { const r = this.remPack(e); r.road = this.remRoad(e.x, e.y); L.push(r); e.remove = true; }
      else if (d2 > 200 * 200 && !this.onScreen(e.x, e.y, 60) && (e.rot > this.rotEnd(e) || this.remTaken(e))) e.remove = true;
    }
    const day = this.day !== this._remDay; this._remDay = this.day;
    for (let i = L.length - 1; i >= 0; i--) {
      const r = L[i]; if (REM.THING[r.k]) { if (this.thingGone(r)) { L.splice(i, 1); continue; } if (dist2(r.x, r.y, P.x, P.y) < N2) { L.splice(i, 1); let e = null; try { e = this.thingUnpack(r); } catch (err) { console.warn('kalıntı açılamadı', r, err); } if (e) this.addEnt(e); } continue; }
      this.rotStep(r);
      if (r.rot > this.rotEnd(r) || this.remTaken(r)) { L.splice(i, 1); continue; }
      const d2 = dist2(r.x, r.y, P.x, P.y);
      if (d2 < N2) { L.splice(i, 1); let e = null; try { e = this.remUnpack(r); } catch (err) { console.warn('kalıntı açılamadı', r, err); } if (e) { this.addEnt(e); this.remVisit(e); } continue; }
      if (day && r.k === 'npc' && r.road && r.rot > 0.6 && r.rot < REM.STAGE[3] && chance(REM.FOUND)) { L.splice(i, 1); this.remBury(r); }
    }
    if (L.length > REM.MAX) { const w = (r) => REM.THING[r.k] ? 0.5 + this.remAge(r) / REM.THING[r.k].end * 0.5 : r.rot / this.rotEnd(r) + (r.k === 'npc' ? 0 : 0.4); L.sort((a, b) => w(a) - w(b)); L.length = REM.MAX; }
  },
  // yerleşik yer: kasaba, kale, hapishane, çiftlik, kendi arsan değil. Issızda ve terk edilmiş kasabada kimse kaldırmaz
  remCivil(o) {
    const W = this.world, t = W.townAt(o.x, o.y, 24); if (t) return !t.ghost;
    if (this.cmpAt && this.cmpAt(o.x, o.y, 60)) return true;
    return W.pois.some(p => p.kind === 'farm' && !p.sully && dist2(p.x, p.y, o.x, o.y) < 220 * 220);
  },
  remTaken(o) {
    if (this.clock - (o.rd === undefined ? this.clock : o.rd) < REM.CIVIL || this.hour < 6 || this.hour > 21) return false;
    if (o.civil === undefined) o.civil = this.remCivil(o); return o.civil;
  },
  remRoad(x, y) {
    const R2 = REM.ROAD * REM.ROAD; for (const r of this.world.roads) { const p = r.pts; for (let i = 0; i < p.length; i++) if (dist2(p[i][0], p[i][1], x, y) < R2) return 1; } return 0;
  },
  // yoldan geçen biri bulmuş: oracıkta bir mezar
  remBury(r) { const g = new Grave(r.x, r.y, r.ang || 0); Object.assign(g, { dig: 1, lay: 1, fill: 1, flat: 1, who: r.name, born: this.clock }); this.addEnt(g); },

  /* ---------------- leşin çevresi ---------------- */
  // gece ya da alacakaranlıkta ıssızdaki leşin başında çakal ya da kurt bulunur; yedikçe leş çabuk tükenir
  remVisit(e) {
    const s = this.rotStage(e), P = this.player; if (s < 1 || s > 3 || e.civil === true || this.remCivil(e) || !(e.kind === 'npc' || e.kind === 'horse' || e.def.len >= 9)) return;
    if (!chance(this.isNight ? 0.6 : 0.22) || dist2(e.x, e.y, P.x, P.y) < 420 * 420) return; const ty = this.world.climateAt(e.x, e.y) < 0.34 ? 'wolf' : 'coyote', n = rndi(1, 2); e.rot += 0.3; if (e.kind === 'animal') e.eaten = e.eaten || 0;
    for (let i = 0; i < n; i++) { const a = rnd(0, TAU), x = e.x + Math.cos(a) * 11, y = e.y + Math.sin(a) * 11; if (this.world.blocked(x, y, 4)) continue; const c = new Animal(x, y, ty); c.ang = a + Math.PI; c.state = 'eat'; c.t = rnd(20, 60); c.home = { x: e.x, y: e.y, r: 40 }; this.addEnt(c); }
  },
  /* akbabalar: gündüz, yağışsız havada, ıssızdaki iri ölünün üstünde döner; kimse yokken yere iner, yaklaşınca havalanır. Kaydedilmez */
  vultTick(dt) {
    const V = this._vult || (this._vult = []), P = this.player, env = this.envCache || {}; if (this.state !== 'play') return;
    if ((this._vultT = (this._vultT || 0) - dt) <= 0) {
      this._vultT = 1.2; const day = this.hour > 6.5 && this.hour < 19 && (env.rain || 0) < 0.25 && (env.snow || 0) < 0.25; const near = [];
      if (day && !this.insideB) for (const e of this.ents) if (e.dead && !e.remove && e.rot > 0.12 && e.rot < 4.2 && (e.kind === 'npc' || e.kind === 'horse' || e.def && e.def.len >= 11) && dist2(e.x, e.y, P.x, P.y) < 620 * 620 && this.remCan(e)) { if (e.civil === undefined) e.civil = this.remCivil(e); if (!e.civil && !this.world.indoorPx(e.x, e.y)) near.push(e); }
      for (const v of V) if (!near.includes(v.b) && !v.off) v.off = 1; near.sort((a, b) => dist2(a.x, a.y, P.x, P.y) - dist2(b.x, b.y, P.x, P.y));
      for (const e of near.slice(0, 2)) { const n = 2 + (e.id || 0) % 3; if (V.some(v => v.b === e)) continue; const calm = dist2(e.x, e.y, P.x, P.y) > 230 * 230; for (let i = 0; i < n; i++) V.push({ b: e, i, a: rnd(0, TAU), r: 46 + i * 15 + rnd(0, 12), h: calm && i < 2 ? 0 : 78 + i * 13, w: rnd(0.34, 0.46) * (i % 2 ? 1 : 1), ph: rnd(0, 6), land: calm && i < 2 ? 1 : 0, x: e.x, y: e.y, ang: 0, id: (e.id || 0) * 7 + i }); }
    }
    for (let i = V.length - 1; i >= 0; i--) {
      const v = V[i], b = v.b, pd = dist2(P.x, P.y, b.x, b.y); v.ph += dt * (v.land ? 0 : v.h < 66 ? 9 : 2.2);
      if (v.land && (pd < 120 * 120 || v.off || this.t - (this._bangT || -9) < 1.5)) { v.land = 0; v.up = 1; if (v.i === 0) Audio_.play('crow', { x: b.x, y: b.y, vol: 0.5, rate: 0.62 }); }
      if (v.land) { const a = v.id * 2.4; const l = b.def ? b.def.len : b.kind === 'horse' ? 18 : 10, W = this.world; if (v.sa === undefined || v.sb !== b) { v.sb = b; v.sa = a; for (let q = 0; q < 6; q++) { const u = a + q * 1.05, x = b.x + Math.cos(u) * (8 + l * 0.75), y = b.y + 2 + Math.sin(u) * (7 + l * 0.55); if (W.waterDepth(x, y) < 0.5 && !W.blocked(x, y, 2)) { v.sa = u; break; } } }   // suya ve kayaya konmaz
        v.x = b.x + Math.cos(v.sa) * (8 + l * 0.75); v.y = b.y + 2 + Math.sin(v.sa) * (7 + l * 0.55); v.ang = Math.atan2(b.y - v.y, b.x - v.x); v.h = 0; continue; }
      const H = v.off ? 210 : 78 + v.i * 13; v.h += clamp(H - v.h, -26 * dt, (v.up ? 40 : 22) * dt); v.a += v.w * dt; const R = v.r * (v.off ? 1 + (v.h / 120) : Math.min(1, 0.25 + v.h / 80)), x = b.x + Math.cos(v.a) * R, y = b.y + Math.sin(v.a) * R; v.ang = v.a + Math.PI / 2; v.x += (x - v.x) * Math.min(1, dt * 3); v.y += (y - v.y) * Math.min(1, dt * 3);
      if (v.off && v.h > 200) V.splice(i, 1); else if (!v.off && !v.land && v.i < 2 && v.h > 60 && pd > 300 * 300 && chance(dt * 0.04)) v.down = 1; if (v.down) { v.h -= 48 * dt; if (pd < 200 * 200) v.down = 0; else if (v.h <= 0) { v.land = 1; v.down = 0; v.up = 0; } }
    }
  },
  /* yerdeki lekeler: 3B zeminin iz katmanına çizilir (js/view3d.js decals), her zemine oturur. Durağandır: imzası değişmedikçe yenilenmez */
  remStains() {
    const P = this.player, L = []; for (const e of this.ents) {
      if (e.remove || Math.abs(e.x - P.x) > 480 || Math.abs(e.y - P.y) > 380) continue;
      if (e.rem1) { const a = clamp(this.remAge(e) / REM.THING[e.rem1].end, 0, 1); L.push([e.x, e.y, e.s, e.rem1 !== 'stain' ? 5 : a < 0.25 ? 0 : 1, Math.round((1 - a) * 8) / 8, e.id]); continue; }
      if (!e.dead || e.gr || e.held || e === this.horse || !this.remCan(e)) continue; const s = e.rot ? this.rotStage(e) : 0; if (e.bl === 0 && s < 2 || s > 1 && this.world.indoorPx(e.x, e.y) || this.world.waterDepth(e.x, e.y) > 1) continue;
      const k = s ? 1 : 0.3 + 0.7 * Math.min(1, Math.floor((e.deadT || 0) / 1.4) / 5); L.push([e.x, e.y, (e.kind === 'npc' ? 8 : e.kind === 'horse' ? 12 : Math.max(2.6, e.def.len * 0.55)) * k * (s > 1 ? 1.15 : 1), s, 1, e.id]);
    }
    return L;
  },
  remSig(L) { let h = L.length; for (const q of L) h = (h * 31 + q[5] * 7 + q[3] * 3 + Math.round(q[2] * 4) + q[4] * 8) % 1e9; return h; },
  remGround(ctx, x0, y0, x1, y1) {
    const C = [[92, 14, 10, 0.8], [58, 20, 14, 0.75], [38, 29, 18, 0.62], [48, 40, 25, 0.42], [66, 56, 38, 0.24], [26, 23, 20, 0.7]];
    for (const [x, y, r, s, a, id] of this.remStains()) {
      if (x < x0 - 20 || x > x1 + 20 || y < y0 - 20 || y > y1 + 20) continue; const c = C[s];
      for (const [k, q] of [[1.12, 0.4], [0.9, 0.6], [0.55, 0.5]]) { ctx.fillStyle = `rgba(${c[0]},${c[1]},${c[2]},${(c[3] * q * a).toFixed(3)})`; ctx.beginPath(); for (let i = 0; i <= 18; i++) { const t = i / 18 * TAU, R = r * k * (0.82 + 0.2 * Math.sin(t * 3 + id) + 0.12 * Math.sin(t * 5 + id * 2.3)); ctx.lineTo(x + Math.cos(t) * R, y + Math.sin(t) * R * 0.74); } ctx.fill(); }
      if (s === 5) { ctx.fillStyle = `rgba(150,144,134,${(0.5 * a).toFixed(3)})`; ctx.beginPath(); ctx.ellipse(x + 0.6, y - 0.3, r * 0.42, r * 0.34, 0, 0, TAU); ctx.fill(); }
    }
  },
  /* sinekler: yerleri beden ve saatten hesaplanır, durum tutulmaz. fn(x, y, yükseklik) */
  remBuzz() { const P = this.player; return this.ents.some(e => e.dead && e.rot > 0.25 && e.rot < 6 && Math.abs(e.x - P.x) < 330 && Math.abs(e.y - P.y) < 230); },
  remFlies(fn) {
    const P = this.player, env = this.envCache || {}; if ((env.rain || 0) > 0.3 || (env.snow || 0) > 0.2) return; const t = this.t;
    for (const e of this.ents) {
      if (!e.dead || !(e.rot > 0.25) || e.remove || Math.abs(e.x - P.x) > 330 || Math.abs(e.y - P.y) > 230 || !this.remCan(e)) continue; const s = this.rotStage(e), n = [2, 4, 9, 5, 0][s] * (this.isNight ? 0.3 : 1), R = e.def ? 2 + e.def.len * 0.42 : 8;
      for (let i = 0; i < n; i++) { const q = i * 2.4 + (e.id || 0), u = t * (2.1 + (i % 4) * 0.55) + q * 3; fn(e.x + Math.sin(u) * R * (0.5 + 0.5 * Math.sin(q)) + Math.sin(u * 3.7) * 1.3, e.y + Math.cos(u * 0.83 + q) * R * 0.6 + Math.cos(u * 4.3) * 1.1, 3.5 + 3 * Math.sin(u * 1.3 + q) + Math.abs(Math.sin(u * 5)) * 1.4); }
    }
  },

  // mezar kütüğündeki kişinin cesedi hâlâ dışarıda yatıyor (js/memorials.js)
  remLost(id) { return (this.rem || []).some(r => r.memorialId === id) || this.ents.some(e => e.dead && !e.remove && !e.gr && e.memorialId === id && this.remCan(e)); },

  /* ---------------- kayıt ---------------- */
  saveRem() {
    const o = [...(this.rem || []), ...this.ents.filter(e => !e.remove && this.remCan(e)).map(e => this.remPack(e)), ...this.ents.filter(e => this.remThing(e) && e.kind !== 'gun' && e.kind !== 'pelt').map(e => this.thingPack(e))];   // yakındaki silah ve post js/worldsave.js'te
    return o;
  },
  loadRem(L) {
    this.rem = []; if (!Array.isArray(L)) return; const W = this.world;
    for (const r of L) if (r && (REM.KEYS[r.k] || REM.THING[r.k]) && isFinite(r.x) && isFinite(r.y) && (r.k !== 'animal' || ANIMALS[r.type]) && !(W.blocked(r.x, r.y, 1, true, true) && !W.indoorPx(r.x, r.y))) this.rem.push(r);
  },
};

/* yerde kalan iz: kan lekesi (stain) ve sönmüş ocak (ash). Solarak kaybolur, kaydı js/remains.js tutar */
class RemMark extends Ent {
  constructor(x, y, k, s, rd) { super(x, y); this.kind = 'tale'; this.type = 'rem' + k; this.rem1 = k; this.r = 0; this.low = true; this.s = s || 7; this.rd = rd; this.ang = 0; this.keep = true; }
  get lit() { return false; }
  // çizim aşaması: modelin anahtarı (js/view3d.js 'tale' yolu)
  get n() { const T = REM.THING[this.rem1], a = clamp(G.remAge(this) / T.end, 0, 0.99); return Math.floor(a * 4) + (Math.abs(this.id) % 3) * 4 + Math.round(this.s) * 100; }
  set n(v) {}
  update() {}
  draw(ctx) { const a = 1 - clamp(G.remAge(this) / REM.THING[this.rem1].end, 0, 1); ctx.globalAlpha = 0.25 + 0.6 * a; Spr.circ(ctx, this.x, this.y, this.s * (this.rem1 === 'ash' ? 0.7 : 0.8), this.rem1 !== 'stain' ? '#3a3632' : '#4a1814'); ctx.globalAlpha = 1; }
  build3(m) {
    if (this.rem1 === 'cart') { Blaze.cart(m, this.s < 13, (this.id % 5) + 1); return; }   // yanmış arabanın enkazı (js/blazeview.js)
    const n = this.n, a = n % 4, seed = Math.floor(n / 4) % 3 + 1;   // ocağın taşları ve yarı yanmış odunu; külü zemin izinde (remGround)
    const C = D3.C; m.set({ mat: D3.MAT.STONE, flags: 0, bone: 0 }); for (let k = 0; k < 9 - a; k++) { const q = k / 9 * TAU + seed, R = 5.6 + (a > 1 ? (k % 3) * 0.9 : 0); m.ell(Math.cos(q) * R, 0.7, Math.sin(q) * R, 1.4, 1.0, 1.2, C(k % 2 ? '#7a756c' : '#8a857b'), { nu: 7, nv: 5 }); }
    m.set({ mat: D3.MAT.SOLID }); for (let k = 0; k < 3 - Math.min(2, a); k++) { const q = k * 1.1 + seed; m.tube([Math.cos(q) * -3, 0.6, Math.sin(q) * -3], [Math.cos(q) * 2.8, 1.1, Math.sin(q) * 2.8], 0.5, 0.36, C('#1f1a17'), { seg: 6 }); }
  }
}
