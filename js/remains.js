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
   dokunmaz.
   ========================================================== */
const REM = {
  NEAR: 760, FAR: 1000,          // geri gelme ve kayda dönüşme uzaklığı (px)
  MAX: 160,                      // dünyada en çok bu kadar kalıntı; aşınca en eski ve en küçükler gider
  STAGE: [0.5, 1.5, 3, 5.5],     // aşamaların başı (ılık havada gün): soluk, çürüyen, yarı iskelet, iskelet
  BONES: 40, SMALL: 14,          // kemiklerin toprağa karıştığı yaş: iri beden, küçük av
  CIVIL: 600,                    // yerleşik yerde cenazecinin gelmesi (dakika)
  ROAD: 80, FOUND: 0.35,         // yol kıyısı (px) ve günde bulunma olasılığı
  KEYS: {
    npc: ['ang', 'money', 'looted', 'weapon', 'evidence', 'assaulted', 'child', 'kk', 'memorialId', 'town', 'hostile'],
    animal: ['ang', 'skinned', 'male', 'look', 'clean', 'legend'],
    horse: ['ang', 'saddle', 'owner'],
  },
  BODY: ['rot', 'rotC', 'rd', 'road', 'eaten', 'bl'],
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
    return clamp(0.15 + 0.047 * T, 0.15, 1.6) * (d ? d.len < 8 ? 1.7 : d.len < 14 ? 1.15 : 0.9 : 1) * (o.skinned ? 1.3 : 1) * 12 / this.dpy;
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
    if (e.kind === 'npc') return s > 2 ? Tr`${n} · kemikleri` : n; return s > 2 ? Tr`${n} İskeleti` : s === 2 ? Tr`${n} Leşi · çürümüş` : n + Tr(' Leşi');
  },
  /* çürümüş beden ve kemik: ne zamandır yattığı okunur; geyiğin boynuzu yıllarca durur */
  remActs(e) {
    const acts = [], s = this.rotStage(e), d = e.def, x = d && d.extra; if (e.kind === 'animal' && s > 2 && x && e.male && !e.eaten) acts.push({ n: Tr('Boynuzunu Al'), hold: 0.8, kneel: 'work', fn: () => { e.eaten = 1; this.player.addItem(x[0], 1); } });
    acts.push({ n: Tr('İncele'), kneel: 'look', hold: 0.6, fn: () => UI.feed(this.remTell(e)) }); return acts;
  },
  remTell(e) {
    const d = Math.floor((this.clock - (e.rd === undefined ? this.clock : e.rd)) / 1440), s = this.rotStage(e);
    const a = d < 1 ? Tr('Bugün ölmüş.') : d === 1 ? Tr('Dünden beri burada yatıyor.') : Tr`${d} gündür burada yatıyor.`;
    return a + ' ' + (s > 3 ? Tr('Geriye kemikleri kalmış.') : s === 3 ? Tr('Kemikleri görünüyor.') : s === 2 ? e.kind === 'npc' ? Tr('Çürümeye başlamış.') : Tr('Çürümüş. Ne postu ne eti işe yarar.') : '');
  },

  /* ---------------- kayda çevirme ---------------- */
  remPack(e) {
    const b = { k: e.kind, x: Math.round(e.x * 10) / 10, y: Math.round(e.y * 10) / 10 }, take = (L) => { for (const q of L) if (e[q] !== undefined && e[q] !== null && e[q] !== false) b[q] = e[q]; };
    take(REM.KEYS[e.kind]); take(REM.BODY); if (b.ang !== undefined) b.ang = Math.round(b.ang * 100) / 100; if (b.rot !== undefined) b.rot = Math.round(b.rot * 1000) / 1000;
    if (e.kind === 'npc') { b.role = e.role; b.name = e.name; b.look = e.look; const q = typeof Phys !== 'undefined' && Phys.poseOf ? Phys.poseOf(e) : e.pose; if (q) b.pose = q; }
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
      if (!e.dead || e.remove || !this.remCan(e)) continue;
      this.rotStep(e); if (e.bl === undefined) e.bl = /drown|poison|fist|choke|strangle|fire|burn|cold|starve/.test(e._how || '') ? 0 : 1;   // kan izi
      const d2 = dist2(e.x, e.y, P.x, P.y);
      if (d2 > F2) { const r = this.remPack(e); r.road = this.remRoad(e.x, e.y); L.push(r); e.remove = true; }
      else if (d2 > 200 * 200 && !this.onScreen(e.x, e.y, 60) && (e.rot > this.rotEnd(e) || this.remTaken(e))) e.remove = true;
    }
    const day = this.day !== this._remDay; this._remDay = this.day;
    for (let i = L.length - 1; i >= 0; i--) {
      const r = L[i]; this.rotStep(r);
      if (r.rot > this.rotEnd(r) || this.remTaken(r)) { L.splice(i, 1); continue; }
      const d2 = dist2(r.x, r.y, P.x, P.y);
      if (d2 < N2) { L.splice(i, 1); let e = null; try { e = this.remUnpack(r); } catch (err) { console.warn('kalıntı açılamadı', r, err); } if (e) this.addEnt(e); continue; }
      if (day && r.k === 'npc' && r.road && r.rot > 0.6 && r.rot < REM.STAGE[3] && chance(REM.FOUND)) { L.splice(i, 1); this.remBury(r); }
    }
    if (L.length > REM.MAX) { const w = (r) => r.rot / this.rotEnd(r) + (r.k === 'npc' ? 0 : 0.4); L.sort((a, b) => w(a) - w(b)); L.length = REM.MAX; }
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

  /* ---------------- kayıt ---------------- */
  saveRem() { return [...(this.rem || []), ...this.ents.filter(e => !e.remove && this.remCan(e)).map(e => this.remPack(e))]; },
  loadRem(L) {
    this.rem = []; if (!Array.isArray(L)) return; const W = this.world;
    for (const r of L) if (r && REM.KEYS[r.k] && isFinite(r.x) && isFinite(r.y) && (r.k !== 'animal' || ANIMALS[r.type]) && !(W.blocked(r.x, r.y, 1, true, true) && !W.indoorPx(r.x, r.y))) this.rem.push(r);
  },
};
