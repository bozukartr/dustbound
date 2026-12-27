'use strict';
/* ==========================================================
   FRONTIER'S END — ateşin kuralları: sıcaklık yakar, alev tutuşturur
   Isı kaynakları (yanan bina, ağaç, araba, beden, yerdeki ateş) her
   karede toplanır; yaklaşan oyuncu, insan, hayvan ve at yanar, alevin
   içinde kalan tutuşur. Tutuşan koşuşturur, yuvarlanır, suya atlar;
   söndürülmezse ölür ve kömürleşir. Ağaç ve çalı yanındakine sıçrar
   (sayısı sınırlı), yağmur söndürür. Araba yanınca sürücü atlar, atlar
   koşumu koparıp kaçar, geriye enkaz kalır.
   Kasabadaki ev yangınının oyunu js/townfire.js, binanın yanışı
   js/burning.js, burada yananların görünüşü js/blazeview.js.
   Kayıt: G.burnt (yanmış ağaç, çalı: karo → { o, day, k }); beden
   yanığı kalıntılarla saklanır (js/remains.js char).
   ========================================================== */
const BLZ = {
  LIFE: { npc: 19, player: 17, animal: 17, horse: 21, body: 30, wagon: 38, tree: 38, bush: 11, hay: 22, pool: 11 },   // yanma süresi (sn)
  DPS: { npc: 7.5, player: 6.5, animal: 9, horse: 13 },   // tutuşmuşken saniyede can (hayvan ve atta gövdeyle artar)
  TICK: 0.45,      // hasar bu aralıkla işler
  CATCH: 0.75,     // alevin içinde bu kadar kalınca tutuşur (sn)
  SPREAD: 1.15,    // ağaç bu aralıkla yanındakini yoklar (sn)
  GEN: 4,          // ateş en çok bu kadar kuşak sıçrar
  MAX: [20, 9],    // aynı anda yanan ağaç ve çalı (bilgisayar, telefon)
  REGROW: { t: 24, b: 9, h: 6 },   // yanan ağaç, çalı, saman kaç günde yenilenir
};
const BLZ_TREE = new Set([O.OAK, O.PINE, O.SNOWPINE, O.BIRCH, O.DEAD, O.CYPRESS, O.APPLE]), BLZ_BUSH = new Set([O.BUSH, O.DRYBUSH, O.REED, O.BERRY]);

const BlazeSystems = {
  blzNew() { this.blz = []; this.blzEnts = new Set(); this.burnt = new Map(); this._heat = []; this._blzT = 0; if (this.world) this.world.fireTiles = null; },
  /* bir şey yanıyor mu (kare başına iş yapmaya değer mi) */
  get blzOn() { return !!(this.blz && (this.blz.length || this.blzEnts.size)); },
  blzWet(x, y) { return this.world.waterDepth(x, y) > 3; },
  blzRain(x, y) { const e = this.envCache || {}; return this.world.indoorPx(x, y) ? 0 : Math.max(e.rain || 0, (e.snow || 0) * 0.5); },

  /* ---------------- ısı ---------------- */
  // kaynaklar: d(x, y) uzaklık, R sıcaklığın yettiği yer, T alevin içi, h güç, e yananın kendisi
  blzSources() {
    const L = this._heat; L.length = 0; const S = this._fireS;
    if (S) { const h = S.end === 'lost' ? S.fs * 0.6 : S.end ? 0 : clamp(S.f.h, 0, 1); if (h > 0.05) { const b = S.b; L.push({ x: b.x * TS, y: b.y * TS, x1: (b.x + b.w) * TS, y1: (b.y + b.h) * TS, R: 14 + 34 * h, T: 13, h, by: S.f.by === 'player' ? this.player : null, b: S }); } }
    for (const q of this.blz) if (q.h > 0.05) L.push(q.k === 'pool' ? { x: q.x, y: q.y, R: q.r + 11, T: q.r * 0.82, h: q.h, by: q.by } : q.k === 'oil' ? { x: q.x, y: q.y, R: q.r + 30, T: q.r + 5, h: q.h, by: q.by } : { x: q.x, y: q.y, R: q.k === 'tree' ? 23 : 15, T: q.k === 'tree' ? 9 : 7, h: q.h, by: q.by });
    for (const e of this.blzEnts) { const f = e.fire; if (!f || f.h < 0.12) continue; if (e.kind === 'wagon') { const c = Math.cos(e.bang) * 13, s = Math.sin(e.bang) * 13; for (const k of [-1, 1]) L.push({ x: e.bx + c * k, y: e.by + s * k, R: 27, T: 11, h: f.h, by: f.by, e }); } else L.push({ x: e.x, y: e.y, R: 13, T: 5, h: f.h * 0.8, by: f.by, e }); }
    return L;
  },
  /* (x, y) noktasındaki sıcaklık: k 0-1, touch alevin içinde; (sx, sy) kaynağın o noktaya en yakın yeri */
  heatAt(x, y, self) {
    let k = 0, touch = 0, sx = x, sy = y, by = null;
    for (const q of this._heat) {
      if (q.e && (q.e === self || self && self.riding === q.e)) continue;
      const nx = q.x1 === undefined ? q.x : clamp(x, q.x, q.x1), ny = q.y1 === undefined ? q.y : clamp(y, q.y, q.y1); if (Math.abs(nx - x) > q.R || Math.abs(ny - y) > q.R) continue;
      const d = Math.hypot(nx - x, ny - y); if (d >= q.R) continue;
      const h = q.b ? q.h * this.blzNearFlame(q.b, x, y) : q.h, v = (1 - d / q.R) * Math.min(1, h * 1.25); if (v > k) { k = v; sx = nx; sy = ny; by = q.by; }
      if (d < q.T && h > 0.28) touch = Math.max(touch, h);
    }
    return { k, touch, sx, sy, by };
  },
  // bina tutuştuğu köşeden yayılır: henüz yanmayan ucunda sıcaklık azdır
  blzNearFlame(S, x, y) { const L = S.v && S.v.L; if (!L) return 1; let m = 1e9; for (const s of L) if (s.k > 0.2) m = Math.min(m, Math.hypot(s.p[0] - x, s.p[2] - y)); return m > 1e8 ? 0.25 : 0.3 + 0.7 * clamp(1 - (m - 26) / 60, 0, 1); },

  /* ---------------- tutuşma ---------------- */
  /* canlı, beden ya da araba tutuşur. by: tutuşturan (oyuncu, NPC ya da null) */
  ignite(e, by = null, h = 0.3) {
    if (!e || e.remove || e.fire || e.held || e.hide || e.tale === 'silas' || e.tale === 'edith') return false;
    const me = e === this.player, w = e.kind === 'wagon', k = me ? 'player' : e.dead ? 'body' : e.kind; if (!BLZ.LIFE[k]) return false;
    const x = w ? e.bx : e.x, y = w ? e.by : e.y; if (this.blzWet(x, y) || (e.dead && (e.char >= 1 || e.rot && this.rotStage(e) > 2 || e.gr))) return false;
    if (me && (this.state !== 'play' || this.godMode || e.dead)) return false; if (w && !this.blzWagonOK(e)) return false;
    e.fire = { t: 0, h, by, acc: 0, life: BLZ.LIFE[k] * rnd(0.9, 1.15), sd: Math.random() * 40, k, c0: e.char || 0 }; this.blzEnts.add(e); this.blzFlare(x, y, w ? 1 : 0.6);
    if (me) { if (e.riding) e.dismount(true); UI.help(Tr('Yanıyorsun! Yerde yuvarlan ya da suya gir.'), 5); this.fx.shake = Math.max(this.fx.shake || 0, 2); Input.rumble(0.8, 0.8, 350); }
    else if (e.kind === 'npc' && !e.dead) { e.low = null; e.talk = null; e.plan = null; e.fire.act = 'run'; e.fire.at = rnd(1.4, 3.4); e.fire.roll = chance(e.child ? 0.45 : 0.72); if (e.mounted) this.blzThrow(e); e.say(sayPick([Tr('Yanıyorum!'), Tr('Aaah! Ateş!'), Tr('Söndürün beni!')]), 2.5); this.blzWater(e); }
    else if (e.kind === 'horse') { if (e.rider === this.player) this.player.dismount(true); e.hitch = false; Audio_.neigh(); } else if (w) this.blzWagon(e, by);
    return true;
  },
  // tutuşma sesi: kısa, soluklu bir alev almanın sesi
  blzFlare(x, y, v = 0.6) { Audio_.flare(v, x, y); },
  // yanan atlı eyerden düşer, atı kaçar
  blzThrow(e) {
    const ha = e.hAng === undefined ? e.ang : e.hAng, hp = this.horseFree(e.x, e.y, ha) ? [e.x, e.y] : this.horseDrop(e.x, e.y, ha), h = this.mountDrop(e, hp); h.state = 'flee'; h.t = 6; h.ang = Math.random() * TAU; this.addEnt(h); e.mounted = null;
    const land = this.fallSpot(hp[0], hp[1], Math.random() * TAU, 14); Juice.fall(e, { x0: hp[0], y0: hp[1], x1: land[0], y1: land[1], dur: 0.45, peak: 5, then: (n) => { if (!n.dead && !n.bound) Juice.rise(n, 0.5); } });
  },
  // yanan kişi yakındaki suya koşar
  blzWater(e) {
    const W = this.world, cx = e.x >> 4, cy = e.y >> 4; let b = null, bd = 1e9; for (let y = cy - 9; y <= cy + 9; y++) for (let x = cx - 9; x <= cx + 9; x++) { if (!W.inb(x, y) || !isWaterT(W.tile[y * WW + x])) continue; const px = x * TS + 8, py = y * TS + 8, d = dist2(px, py, e.x, e.y); if (d < bd && W.waterDepth(px, py) > 5) { bd = d; b = [px, py]; } }
    if (b) e.fire.wat = b;
  },
  /* karodaki ağaç, çalı ya da saman tutuşur */
  blzKind(i) { const W = this.world, o = W.obj[i]; if (W.fireTiles && W.fireTiles.has(i)) return null; if (BLZ_TREE.has(o)) return this.burnt.has(i) ? null : W.solid[i] === 5 || o === O.APPLE ? 'tree' : null; return BLZ_BUSH.has(o) ? 'bush' : o === O.HAY ? 'hay' : null; },
  igniteTile(i, by = null, gen = 0) {
    const W = this.world, k = this.blzKind(i); if (!k) return false; const x = (i % WW) * TS + 8, y = Math.floor(i / WW) * TS + 8;
    if (this.blzWet(x, y) || this.blzRain(x, y) > 0.55 || W.indoorPx(x, y) || this.blz.length >= BLZ.MAX[Touch.on ? 1 : 0] + 6 || this.treeFall && this.treeFall.i === i) return false;
    const T = BLZ.LIFE[k] * rnd(0.85, 1.2); this.blz.push({ k, i, o: W.obj[i], x, y: y + (k === 'tree' ? 3 : 0), r: k === 'tree' ? 7 : 5, t: 0, h: 0.18, life: T, gen, by, sp: rnd(1, 3), sd: Math.random() * 40, ch: 0 });
    (W.fireTiles || (W.fireTiles = new Set())).add(i); W.invalidateRect(x - 35, y - 62, x + 35, y + 20); this.blzFlare(x, y, 0.45); return true;
  },
  /* yerde ateş gölü (kırılan molotof, dökülen gaz) */
  ignitePool(x, y, r = 20, by = null, life = BLZ.LIFE.pool) { if (this.blzWet(x, y)) return null; const q = { k: 'pool', x, y, r, t: 0, h: 0.5, life, by, gen: 0, sp: 0.4, sd: Math.random() * 40 }; this.blz.push(q); this.blzFlare(x, y, 1); return q; },

  /* ---------------- her kare ---------------- */
  blzTick(dt) {
    if (!this.blz) this.blzNew(); const P = this.player, any = this.blzOn || this._fireS; if (!any && !this._heatK) return;
    this.blzSources();
    for (let i = this.blz.length - 1; i >= 0; i--) this.blzStatic(this.blz[i], i, dt);
    for (const e of this.blzEnts) this.blzBurn(e, dt);
    this.blzPlayer(P, dt); if (!any) return;
    if ((this._blzT -= dt) <= 0) { this._blzT = 0.3; this.blzOthers(0.3); }
  },
  /* oyuncu: sıcaklık can yakar, alevin içinde kalırsa tutuşur */
  blzPlayer(P, dt) {
    if (P.kneel && P.kneel.k === 'roll' && P.kneel.low && P.kneel.a0 !== undefined) LowPose.rollMove(P, P.kneel.low, P.kneel.low.sd, P.kneel.a0);
    const H = P.dead || this.godMode ? { k: 0, touch: 0 } : this.heatAt(P.x, P.y, P), wet = this.blzWet(P.x, P.y); if (wet) H.k *= 0.4;
    const want = Math.max(P.fire ? 1 : 0, H.k); this._heatK = Math.abs(want - (this._heatK || 0)) < 0.004 ? want : (this._heatK || 0) + (want - (this._heatK || 0)) * Math.min(1, dt * (want > (this._heatK || 0) ? 7 : 2.4));
    P.scorch = H.touch && !wet && !P.fire ? (P.scorch || 0) + dt * (0.5 + H.touch) : Math.max(0, (P.scorch || 0) - dt * 0.7); if (P.scorch > BLZ.CATCH) { P.scorch = 0; this.ignite(P, H.by); }
    if (H.k > 0.04 && !P.fire) { P.burnAcc = (P.burnAcc || 0) + dt * (2.2 * H.k + 13 * H.k * H.k); P.shieldA = Math.atan2(H.sy - P.y, H.sx - P.x); this.hintOnce('fireheat', Tr('Alev yakar. Uzaklaş.'), 5); } else if (!P.fire) P.burnAcc = Math.max(0, (P.burnAcc || 0) - dt);
    P.shield = H.k > 0.16 && !P.fire ? H.k : 0; P.burnT = (P.burnT || 0) - dt;
    if (P.burnAcc > 0.4 && P.burnT <= 0) { P.burnT = BLZ.TICK; const d = P.burnAcc; P.burnAcc = 0; P.hurt(d, 'yangin', true, H.by && H.by !== P ? H.by : undefined); if ((P.ouch = (P.ouch || 0) - BLZ.TICK) <= 0) { P.ouch = rnd(1.3, 2.1); Audio_.play('cloth', { vol: 0.5, rate: 0.7 }); Input.rumble(0.3, 0.3, 120); } }
  },
  /* tutuşmuş canlı, beden, araba */
  blzBurn(e, dt) {
    const f = e.fire, me = e === this.player, w = e.kind === 'wagon', x = w ? e.bx : e.x, y = w ? e.by : e.y; if (!f || e.remove) { this.blzEnts.delete(e); e.fire = null; return; }
    f.t += dt; const rain = this.blzRain(x, y); if (this.blzWet(x, y)) { this.blzOut(e, 'water'); return; }
    if (e.dead && f.k !== 'body' && !w) { f.k = 'body'; f.life = Math.max(f.life, f.t + 14); if (me) { f.life = f.t + 20; } }
    const roll = me ? this.blzRolling(e) : e.low && e.low.k === 'roll' && !e.dead;
    if (f.t > f.life) f.h -= dt * 0.35; else f.h = Math.min(1, f.h + dt * (roll ? -0.85 : 0.42)); f.h -= dt * rain * 0.75; if (e.held || e.carried) f.h -= dt * 0.1;
    e.char = Math.min(1, (e.char || 0) + dt * f.h * (w ? 0.036 : e.dead ? 0.062 : 0.034)); if (f.h <= 0) { this.blzOut(e, roll ? 'roll' : rain > 0.2 ? 'rain' : 'end'); return; }
    // yanan kişi geçtiği çalıyı tutuşturur
    if (!w && !e.dead && (f.sp = (f.sp || 0.6) - dt) <= 0) { f.sp = 0.6; const i = (e.y >> 4) * WW + (e.x >> 4); if (this.blzKind(i) && chance(0.35)) this.igniteTile(i, f.by, 1); }
    if (typeof Phys === 'undefined' || !Phys.on) { if (Math.random() < dt * 14) this.parts.add(Math.random() < 0.6 ? 'ember' : 'smoke', x + rnd(-4, 4), y - rnd(2, 12), rnd(-4, 4), -14, 0.8, 2, '70,60,55'); }
    if (e.dead || w) return;
    f.acc += dt * f.h * (me ? BLZ.DPS.player : e.kind === 'npc' ? BLZ.DPS.npc : BLZ.DPS[e.kind] * (0.6 + (e.maxHp || 60) / 110)); f.tk = (f.tk || 0) - dt; if (f.tk > 0) return; f.tk = BLZ.TICK; const d = f.acc; f.acc = 0;
    if (me) { e.hurt(d, 'yangin', true, f.by && f.by !== e ? f.by : undefined); if (chance(0.3)) Audio_.play('cloth', { vol: 0.6, rate: 0.75 }); } else e.hurt(d, f.by === this.player ? 'player' : 'npc', 'fire');
  },
  // oyuncu yerde yuvarlanıyor (basılı tutulan iş)
  blzRolling(P) { const a = UI.workTarget && UI.wActs(UI.workTarget)[0]; return !!(a && a.kneel === 'roll' && UI.workT > 0.12) || (P.low && P.low.k === 'roll'); },
  /* söndü. how: water, roll, rain, end */
  blzOut(e, how) {
    const f = e.fire; if (!f) return; e.fire = null; this.blzEnts.delete(e); const w = e.kind === 'wagon', x = w ? e.bx : e.x, y = w ? e.by : e.y; e.scorch = 0;
    if (how === 'water' || how === 'rain') { Audio_.play('splash', { x, y, vol: how === 'water' ? 0.8 : 0.3 }); if (typeof Blaze !== 'undefined') Blaze.steam(x, y, w ? 16 : 7); } else if (typeof Blaze !== 'undefined') Blaze.puff(x, y, w ? 10 : 5);
    if (w) { this.blzWreck(e, how); return; } if (e.dead) return; e.char = Math.min(e.char || 0, 0.55);
    if (e === this.player) { e.burnAcc = 0; UI.feed(how === 'water' ? Tr('Su alevi söndürdü.') : Tr('Alev söndü.')); return; }
    if (e.kind === 'npc') { e.low = null; if (e.bound) return; if (e.hp < e.maxHp * 0.3 && how !== 'water') { e.down(rnd(14, 26)); return; } e.state = 'flee'; e.t = rnd(4, 8); e.getUp = how === 'roll' ? LOW.LAY : 0; if (how === 'roll') e.rollUp = this.t + LOW.LAY; if (chance(0.7)) e.say(sayPick([Tr('Söndü... Söndü mü?'), Tr('Az kalsın ölüyordum!'), Tr('Tanrım... Kollarım...')]), 2.5); }
  },

  /* ---------------- yanan kişi ve hayvan ne yapar ---------------- */
  /* js/entities.js NPC.update: true dönerse o karenin işi budur */
  blzNpc(e, dt) {
    const f = e.fire, W = this.world; if (!f) return false; e.talk = null; e.pauseT = 0; e.anim = null; if (e.state !== 'flee') { e.state = 'flee'; e.t = 6; }
    if (f.act === 'roll') { if (f.t > f.at + LowPose.ROLL.AT + LowPose.ROLL.T * 3) { f.act = 'run'; f.roll = false; f.up = LOW.LAY; } e.mv = 0; const L = LowPose.hold(e, 'roll'); if (!L.sd) L.sd = (e.id & 1) ? 1 : -1; LowPose.rollMove(e, L, L.sd, e.ang); return true; }
    if (f.up > 0) { f.up -= dt; e.mv = 0; return true; }   // yerden kalkıyor
    if (f.wat) { e.ang = turnTo(e.ang, Math.atan2(f.wat[1] - e.y, f.wat[0] - e.x), dt * 9); if (f.t > 9) f.wat = null; }
    else { if (f.t > f.at && f.roll && !W.indoorPx(e.x, e.y)) { f.act = 'roll'; f.at = f.t; return true; } if ((f.tn = (f.tn || 0) - dt) <= 0) { f.tn = rnd(0.35, 0.9); f.a = (f.a === undefined ? Math.random() * TAU : f.a) + rnd(-1.5, 1.5); } e.ang = turnTo(e.ang, f.a, dt * 7); }
    const sp = (e.child ? 62 : 84) * (0.75 + 0.25 * e.hp / e.maxHp) * dt * e.slow(); if (!e.move(Math.cos(e.ang) * sp, Math.sin(e.ang) * sp)) f.a = e.ang + rnd(1.5, 3.5);
    e.mv = 1; e.phase += dt * 13; return true;
  },
  blzBeast(e, dt) {
    const f = e.fire; if (!f) return; if ((f.tn = (f.tn || 0) - dt) <= 0) { f.tn = rnd(0.4, 1); f.a = e.ang + rnd(-1.3, 1.3); if (e.kind === 'horse' && chance(0.25)) Audio_.neigh(); }
    e.state = 'flee'; e.t = Math.max(e.t || 0, 2); e.ang = turnTo(e.ang, f.a, dt * 5);
  },
  /* oyuncudan başkaları: sıcaktan kaçar, alevin içinde kalan tutuşur */
  blzOthers(dt) {
    const L = this._heat; if (!L.length) return;
    for (const e of this.ents) {
      if (e.fire || e.remove || (e.kind !== 'npc' && e.kind !== 'animal' && e.kind !== 'horse' && e.kind !== 'wagon') || e.hide || this.floorHid(e)) continue;
      const w = e.kind === 'wagon', x = w ? e.bx : e.x, y = w ? e.by : e.y, H = this.heatAt(x, y, e); if (H.k < 0.05) { if (e.scorch) e.scorch = Math.max(0, e.scorch - dt); continue; }
      if (H.touch) { e.scorch = (e.scorch || 0) + dt * (0.4 + H.touch); if (e.scorch > (w ? 3 : e.dead ? 2.2 : BLZ.CATCH)) { this.ignite(e, H.by); continue; } }
      if (e.dead || w || e.bound || e.rider) continue; const fire = e.plan && e.plan.act === 'fire'; if (fire && H.k < 0.5) continue;
      if (H.k > 0.12 && (e.kind !== 'npc' || !(e.hostile && e.aggro)) && e.state !== 'static') { e.state = 'flee'; e.t = Math.max(e.t || 0, 1.4); e.ang = Math.atan2(y - H.sy, x - H.sx) + rnd(-0.3, 0.3); if (e.kind === 'animal') e.threat = null; else if (e.kind === 'npc' && chance(0.12)) e.say(sayPick([Tr('Çekilin, yanıyor!'), Tr('Çok sıcak!')]), 1.6); }
    }
  },

  /* ---------------- ağaç, çalı, saman, ateş gölü ---------------- */
  blzStatic(q, ix, dt) {
    const rain = this.blzRain(q.x, q.y); q.t += dt * (1 + rain * 3.2); q.n = (q.n || 0) + dt; const u = q.t / q.life; q.h = clamp(Math.min(0.18 + u * (q.k === 'pool' ? 14 : 5.5), 1, (1 - u) * (q.k === 'tree' ? 4.5 : 3.2)), 0, 1) * (1 - 0.6 * Math.min(1, rain)); q.ch = clamp(u * 1.35, 0, 1);
    if (!(typeof Phys !== 'undefined' && Phys.on) && Math.random() < dt * 12) this.parts.add(Math.random() < 0.6 ? 'ember' : 'smoke', q.x + rnd(-q.r, q.r), q.y - (q.k === 'tree' ? rnd(4, 34) : rnd(0, 6)), rnd(-4, 4), -16, 0.9, 2, '70,60,55');
    if (q.k === 'oil') this.sabBurn(q);   // petrol tesisi (js/sabotage.js)
    if ((q.sp -= dt) <= 0 && q.h > 0.5 && rain < 0.25) { q.sp = BLZ.SPREAD * rnd(0.8, 1.3); this.blzSpread(q); }
    if (u >= 1) { this.blz.splice(ix, 1); this.blzDone(q); }
  },
  /* yanındaki ağaca, çalıya sıçrar: rüzgârın estiği yana daha çok, kurak yerde ve güzün kolay, karda ve bataklıkta zor */
  blzSpread(q) {
    if (q.gen >= BLZ.GEN) return; let n = 0; for (const o of this.blz) if (o.k !== 'pool') n++; if (n >= BLZ.MAX[Touch.on ? 1 : 0]) return;
    const W = this.world, w = FX.wind || { x: 0, y: 0 }, cx = q.x >> 4, cy = (q.y - 1) >> 4, r = q.k === 'pool' ? Math.max(1, Math.ceil(q.r / 16)) : 2, dry = clamp(0.55 + (W.climateAt(q.x, q.y) - 0.3) * 1.4, 0.15, 1.3) * [1, 1.15, 1.35, 0.35][W.season || 0];
    for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) {
      if (!W.inb(x, y)) continue; const i = y * WW + x, k = this.blzKind(i); if (!k) continue; const dx = x * TS + 8 - q.x, dy = y * TS + 8 - q.y, d = Math.hypot(dx, dy) || 1; if (d > (q.k === 'pool' ? q.r + 7 : 38)) continue;
      const wd = 1 + (dx * w.x + dy * w.y) / d * 0.9; if (chance((q.k === 'pool' ? 0.4 : k === 'tree' ? 0.05 : 0.09) * dry * Math.max(0.25, wd) * (1 - q.gen * 0.18))) this.igniteTile(i, q.by, q.gen + 1);
    }
  },
  /* sönen yerin izi: ağaç kara bir gövde olarak kalır, çalı ve saman yanıp biter, yerde yanık lekesi */
  blzDone(q) {
    const W = this.world; Juice.decals.push({ x: q.x, y: q.y + (q.k === 'tree' ? 2 : 0), r: q.k === 'pool' ? q.r * 0.9 : q.k === 'tree' ? 9 : 6, seed: Math.random() * 1000, age: 0, life: 420 }); while (Juice.decals.length > 20) Juice.decals.shift(); if (q.i === undefined) return;
    if (W.fireTiles) W.fireTiles.delete(q.i); if (W.obj[q.i] !== q.o) { W.invalidateRect(q.x - 35, q.y - 62, q.x + 35, q.y + 20); return; }
    if (this.blzRain(q.x, q.y) > 0.2 && q.n < q.life * 0.55) { W.invalidateRect(q.x - 35, q.y - 62, q.x + 35, q.y + 20); return; }
    this.burnt.set(q.i, { o: q.o, day: this.day, k: q.k[0] }); if (q.k === 'tree') { Audio_.play('debris', { x: q.x, y: q.y, vol: 0.5, rate: 0.8 }); if (typeof Blaze !== 'undefined') Blaze.fallout(q.x, q.y); } this.blzSet(q.i, q.k === 'tree' ? O.DEAD : 0);
  },
  blzSet(i, o) { Woodcutting.setTree(this.world, i, o); UI._scanT = 0; },
  /* kayıttan: yanmış yerler yeniden kurulur (kesilmiş ağaçlardan önce) */
  blzRestore(L) { const W = this.world; this.burnt = new Map(); for (const [i, s] of L || []) { if (!Number.isInteger(i) || !s || !BLZ.REGROW[s.k] || W.obj[i] !== s.o) continue; this.burnt.set(i, { o: s.o, day: s.day | 0, k: s.k }); this.blzSet(i, s.k === 't' ? O.DEAD : 0); } },
  /* yangın yeri günler sonra yeniden yeşerir (oyuncu görmezken) */
  blzRegrow(day) {
    const W = this.world, P = this.player; for (const [i, s] of this.burnt) {
      if (day - s.day < BLZ.REGROW[s.k]) continue; const x = (i % WW) * TS + 8, y = Math.floor(i / WW) * TS + 8, now = W.obj[i]; if (dist2(P.x, P.y, x, y) < 700 * 700) continue;
      const cut = this.woodlots.get(i); if (cut) this.woodlots.delete(i); else if (now !== (s.k === 't' ? O.DEAD : 0) || (W.flags[i] & 15)) { this.burnt.delete(i); continue; } if (this.ents.some(e => !e.remove && dist2(e.x, e.y, x, y) < 32 * 32)) continue; this.burnt.delete(i); this.blzSet(i, s.o);
    }
  },
  /* oyundan çıkarken yanmakta olan ağaç: kayıtta yanmış sayılır */
  blzSave() { const L = [...(this.burnt || [])]; for (const q of this.blz || []) if (q.i !== undefined && q.t > q.life * 0.25) L.push([q.i, { o: q.o, day: this.day, k: q.k[0] }]); return L; },

  /* ---------------- at arabası ---------------- */
  blzWagonOK(w) { return !w.storyWagon && !w.coach && !w.kidnap && !w.hauler && !w.charred && !(w.event && w.event.quest); },
  /* tutuşan araba: sürücü atlar, atlar koşumu koparıp kaçar, araba durur */
  blzWagon(w, by) {
    const P = this.player, own = !!w.mine; if (P.riding === w) { P.mountAnim = null; P.dismount(true); } if (w.rider && w.rider !== P) w.rider = null; if (w.driver) { const n = w.throwDriver(); if (n) { n.state = 'flee'; n.t = 12; n.say(sayPick([Tr('Araba yanıyor!'), Tr('Kaçın!')]), 2); } }
    w.stopT = 0; w.parkT = 0; w.path = null; w.route = null; w.spd = 0; w.max = 0; if (!w.motor && w.hc) { const c = Math.cos(w.ang), s = Math.sin(w.ang); w.hc.forEach((col, i) => { const k = i ? 6 : -6, h = new Horse(w.x - s * k, w.y + c * k, 'morgan', { owner: 'npc' }); h.look = Object.assign({}, h.look, { col }); h.ang = w.ang + (i ? 0.35 : -0.35); h.saddle = false; h.state = 'flee'; h.t = 9; this.addEnt(h); }); w.hc = null; Audio_.neigh(); }
    if (by === P && !own) this.crime('arson', w.bx, w.by); else if (own) UI.feed(Tr`${w.name} yanıyor!`, 'warn');
  },
  /* ateş bitti: araba kömürleşti ya da yağmur vaktinde kurtardı (o zaman sürülebilir kalmaz, enkazı kalır) */
  blzWreck(w, how) { w.charred = 1; w.remove = true; const e = new RemMark(w.bx, w.by, 'cart', w.motor ? 12 : 15, this.clock); e.ang = w.bang; this.addEnt(e); if (w.mine) this.blzLostWagon(w); if (how !== 'water') Audio_.play('debris', { x: w.bx, y: w.by, vol: 0.8, rate: 0.75 }); if (typeof Blaze !== 'undefined') Blaze.fallout(w.bx, w.by, 1.6); },
  blzLostWagon(w) { if (this.myWagon === w) this.myWagon = null; if (this.myCar === w) this.myCar = null; UI.feed(Tr`${w.name} yandı, geriye enkazı kaldı.`, 'warn'); },

  /* ---------------- oyuncunun söndürmesi, ışık, ses ---------------- */
  blzHelp(e) { if (!e.fire) return; const mine = e.fire.by === this.player; this.blzOut(e, 'roll'); Audio_.play('cloth', { x: e.x, y: e.y, vol: 1, rate: 0.8 }); if (mine || e.dead) return; if (e.state === 'downed') return; e.pauseT = 2; e.state = 'idle'; e.say(sayPick([Tr('Hayatımı kurtardın!'), Tr('Sağ ol... Sağ ol!')]), 3); this.addHonor(2); if (e.res) { const m = this.mem(e.res); m.op = clamp((m.op || 0) + 25, -100, 100); } },
  blzScan(add) { const P = this.player; if (!P.fire || P.dead) return; add(P.x, P.y, Tr('Yanıyorsun!'), [{ n: Tr('Yerde Yuvarlan'), hold: 1.75, kneel: 'roll', nofade: true, live: true, check: () => !!P.fire && !P.dead, fn: () => { if (P.fire) this.blzOut(P, 'roll'); } }], -20); },
  blzLights(fn) {
    const P = this.cam || this.player, L = []; for (const q of this.blz) if (q.h > 0.1) L.push([dist2(q.x, q.y, P.x, P.y), q.x, q.y, q.h, q.k === 'tree' ? 24 : q.k === 'oil' ? 30 : 7, q.k === 'oil' ? 1.7 : q.k === 'tree' ? 1.15 : q.k === 'pool' ? 1 : 0.7, q.sd]); for (const e of this.blzEnts) if (e.fire && e.fire.h > 0.1) { const w = e.kind === 'wagon'; L.push([dist2(e.x, e.y, P.x, P.y), w ? e.bx : e.x, w ? e.by : e.y, e.fire.h, w ? 14 : 11, w ? 1.1 : 0.62, e.fire.sd]); }
    L.sort((a, b) => a[0] - b[0]); const n = typeof Pace !== 'undefined' && Pace.lite() ? 3 : 6; let c = 0; for (const [d, x, y, h, z, s, sd] of L) { if (c >= n || d > 620 * 620) break; if (c && L.slice(0, c).some(q => dist2(q[1], q[2], x, y) < 26 * 26)) continue; c++; fn({ x, y: y + 2, id: Math.round(sd * 10), h: z, r: (62 + 62 * h) * (0.6 + 0.5 * s), c: [1.0, 0.52, 0.2], k: [0.34 * h * s, 1.25 * h * s], fl: 0.13 }); }
  },
  // yakındaki alevin çıtırtısı (js/game.js checkFire): 0-18 derece
  blzWarm() { const P = this.player; let m = 0; for (const q of this.blz || []) { const d = dist(q.x, q.y, P.x, P.y), R = q.k === 'oil' ? 260 : q.k === 'tree' ? 190 : 110; if (d < R) m = Math.max(m, 18 * q.h * clamp((R - d) / (R * 0.6), 0, 1)); } for (const e of this.blzEnts || []) { const d = dist(e.x, e.y, P.x, P.y); if (e.fire && d < 130) m = Math.max(m, 16 * e.fire.h * clamp((130 - d) / 80, 0, 1)); } return m; },
};
