'use strict';
/* ==========================================================
   FRONTIER'S END — ateş aletleri: kibrit, çakmak, meşale, molotof
   Kibrit   kutuda on çöp; rüzgâr söndürebilir, ıslakta yanmaz.
   Çakmak   bitmez, rüzgârdan etkilenmez; boşta açık tutulunca eli
            aydınlatır.
   Meşale   elde ışık verir (yakan bir şey ister), vurunca tutuşturur;
            süresi dolunca tükenir, suda ve sağanakta söner.
   Molotof  viski ve bezle yapılır; nişan alınca fitili yakılır, atılır,
            kırıldığı yerde ateş gölü açar.
   Yanmanın kuralları js/blaze.js'te.
   ========================================================== */
const FTL = {
  BOX: 10,           // kutudaki çöp
  TORCH: 420,        // meşalenin yanma süresi (sn)
  LIGHT: { matches: 0.95, lighter: 0.7 },   // meşaleyi ya da fitili yakma süresi
  RANGE: 140,        // molotof menzili
  POOL: 23,          // ateş gölünün yarıçapı
  // kundaklanabilen binalar: kasabanın evleri ve dükkânları (banka, şerif, kilise, istasyon, belediye ve doktor yanmaz)
  B: new Set(['house', 'barn', 'tailor', 'barber', 'laundry', 'bakery', 'brewery', 'warehouse', 'gunsmith', 'fence', 'hotel', 'smith', 'butcher', 'mill', 'cantina', 'stable', 'general', 'saloon', 'gambling', 'lumber']),
};

const FireToolSystems = {
  /* yakacak bir şey: çakmak varsa çakmak */
  fireSrc() { const P = this.player; return P.has('lighter') ? 'lighter' : P.has('matches') ? 'matches' : null; },
  matchesLeft() { const P = this.player; return Math.max(0, P.count('matches') * FTL.BOX - (P.struck || 0)); },
  matchUse(n) { const P = this.player; P.struck = (P.struck || 0) + n; while (P.struck >= FTL.BOX) { P.struck -= FTL.BOX; P.removeItem('matches', 1); if (!P.has('matches')) { P.struck = 0; UI.feed(Tr('Son kibrit çöpüydü.')); } } },
  /* bir kez çakar; yanmazsa false. Kibrit çöpü her çakışta gider */
  strike(tool) {
    const P = this.player, w = FX.wind || { x: 0, y: 0 }, rain = this.blzRain(P.x, P.y), wind = this.insideB ? 0 : Math.hypot(w.x, w.y); if (!P.has(tool)) return false;
    if (this.blzWet(P.x, P.y) && this.world.waterDepth(P.x, P.y) > 10) return false;
    if (tool === 'matches') {
      this.matchUse(1); Audio_.play('cloth', { vol: 0.7, rate: 2.3 });
      if (rain > 0.3) { UI.feed(Tr('Kibrit ıslandı, yanmadı.'), 'warn'); return false; } if (chance(clamp((wind - 0.7) * 0.4, 0, 0.45))) { UI.feed(Tr('Rüzgâr kibriti söndürdü.'), 'warn'); return false; } return true;
    }
    Audio_.play('gun_dry', { vol: 0.5, rate: 1.7 }); if (rain > 0.8) { UI.feed(Tr('Bu yağmurda çakmak da tutmuyor.'), 'warn'); return false; } return true;
  },

  /* ---------------- neyi tutuşturabilirim ---------------- */
  /* (x, y) yakınındaki en yakın yanıcı: { x, y, n: adı, d, hi: ayakta mı tutuşturulur, go(by) } ya da null. R: yetişilen uzaklık; ang: yalnız bu yönde */
  fireTarget(x, y, R = 26, ang) {
    const W = this.world, P = this.player; let best = null; const put = (tx, ty, d, n, hi, go) => { if (d > R || best && d >= best.d) return; if (ang !== undefined && d > 7 && Math.abs(angDiff(ang, Math.atan2(ty - y, tx - x))) > 1.15) return; best = { x: tx, y: ty, d, n, hi, go }; };
    for (const e of this.ents) {
      if (e.remove || e.fire || e.hide || this.floorHid(e)) continue; if (e.kind === 'wagon') { if (e === P.riding || Math.abs(e.bx - x) > 60 || Math.abs(e.by - y) > 60 || !this.blzWagonOK(e)) continue; const c = Math.cos(e.bang), s = Math.sin(e.bang), u = clamp((x - e.bx) * c + (y - e.by) * s, -13, 13), px = e.bx + c * u, py = e.by + s * u; put(px, py, dist(px, py, x, y) - 8, e.name, 1, (by) => this.ignite(e, by)); continue; }
      if (Math.abs(e.x - x) > R || Math.abs(e.y - y) > R || e.held || e.gr) continue; const down = e.dead || e.bound || e.state === 'downed'; if (!down || (e.kind !== 'npc' && e.kind !== 'animal' && !(e.kind === 'horse' && e !== this.horse))) continue; if (e.dead && (e.char >= 1 || e.rot && this.rotStage(e) > 2)) continue;
      put(e.x, e.y, dist(e.x, e.y, x, y), e.dead && this.remName ? this.remName(e) : e.name || (e.def && e.def.n), 0, (by) => this.ignite(e, by));
    }
    const cx = x >> 4, cy = y >> 4; for (let b = cy - 2; b <= cy + 2; b++) for (let a = cx - 2; a <= cx + 2; a++) { if (!W.inb(a, b)) continue; const i = b * WW + a, k = this.blzKind(i); if (!k) continue; const px = a * TS + 8, py = b * TS + 8; put(px, py, dist(px, py, x, y), k === 'tree' ? Tr('Ağaç') : k === 'bush' ? Tr('Çalı') : Tr('Saman'), k === 'tree' ? 1 : 0, (by) => this.igniteTile(i, by)); }
    if (this.tycoon) for (const [d, p] of this.sabNear(x, y, R + 4)) put(p.x + clamp(x - p.x, -p.r, p.r), p.y + clamp(y - p.y, -p.r, p.r), d, this.sabName(p), 1, (by) => this.sabIgnite(p, by));   // petrol tesisi (js/sabotage.js)
    for (const b of this.fireBNear(x, y, R)) { const px = clamp(x, b.x * TS, (b.x + b.w) * TS), py = clamp(y, b.y * TS, (b.y + b.h) * TS); put(px, py, dist(px, py, x, y) + 2, b.name, 1, (by) => this.igniteB(b, by)); }
    return best;
  },
  // yanındaki, kundaklanabilir binalar
  fireBNear(x, y, R) {
    const W = this.world, t = W.townAt(x, y, 30); if (!t || t.ghost || W.indoorPx(x, y)) return []; return t.buildings.filter(b => { const px = clamp(x, b.x * TS, (b.x + b.w) * TS), py = clamp(y, b.y * TS, (b.y + b.h) * TS); return dist2(px, py, x, y) < R * R && this.blzCanB(b); });
  },
  blzCanB(b) { return !!(b && b.town !== undefined && b.door && FTL.B.has(b.type) && !b.burnt && !b.wip && !b.fire && this.tfire && !this.tfire.cur && !this._fireS && !this.devProtected(b) && !this.hsaleOf(b)); },
  /* bina kundaklanır: kasabanın yangını başlar (js/townfire.js) */
  igniteB(b, by = null) {
    if (!this.blzCanB(b) || this.blzRain(b.door.x, b.door.y + 20) > 0.55) return false; const t = this.world.towns.find(q => q.id === b.town); if (!t || t.ghost || !t.spawned) return false; if (!this.fireStart(t, b, by === this.player ? 'player' : 'npc')) return false; this.blzFlare(b.door.x, b.door.y, 1); if (by === this.player) { this.crime('arson', b.door.x, b.door.y + 10); this.tfire.cur.h = Math.max(this.tfire.cur.h, 0.32); } return true;
  },

  /* ---------------- elde kibrit ya da çakmak ---------------- */
  /* yakındaki yanıcı için "Ateşe Ver"; yalnız kibrit ya da çakmak elindeyken (ya da çarktan seçilince: scan) */
  fireToolScan(add, scan) {
    const P = this.player, held = P.heldTool === 'matches' || P.heldTool === 'lighter' ? P.heldTool : null; if (!held && !scan || P.riding || P.carry || P.fire) return; const T = this.fireTarget(P.x, P.y); if (!T) return;
    const acts = (held ? [held] : ['lighter', 'matches']).filter(id => P.has(id)).map(tool => ({ n: Tr('Ateşe Ver'), toolId: tool, hold: tool === 'lighter' ? 1.05 : 1.35, kneel: T.hi ? 'light' : 'lightlow', live: true, nofade: true, check: () => P.has(tool) && !P.fire && dist2(P.x, P.y, T.x, T.y) < 40 * 40, fn: () => { if (this.strike(tool)) { if (!T.go(P)) UI.feed(Tr('Tutuşmadı.'), 'warn'); } } })); if (acts.length) add(T.x, T.y, T.n, acts, 8);
  },
  /* boşta: çakmağı açar ya da kapatır, bir kibrit yakar */
  fireIdle(id) {
    const P = this.player; if (id === 'lighter') { if (P.flick) { P.flick = 0; Audio_.play('gun_dry', { vol: 0.4, rate: 1.3 }); } else if (this.strike(id)) P.flick = 1e9; return; }
    if (!(P.flick > 0) && this.strike(id)) P.flick = 7;
  },

  /* ---------------- her kare ---------------- */
  fireToolTick(dt) {
    const P = this.player; if (P.flick > 0) { const T = P.heldTool; P.flick -= dt; if (P.flick < 1e6 && P.flick <= 0 || T !== 'lighter' && T !== 'matches' || P.dead || P.riding && P.riding.kind === 'horse' && P.riding.spd > 110 || this.world.waterDepth(P.x, P.y) > 12) P.flick = 0; }
    if (P.torchT > 0 && !P.has('torch')) P.torchT = 0; const W = WEAPONS[P.weapon]; if (W && W.item && !P.has(W.item) && !(P.tossAt !== undefined && this.t - P.tossAt < 0.8)) { P.weapon = 'fists'; P.weapons.delete(W.item); }
    this.torchTick(P, dt); this.wickTick(P, dt); if (this.propEnts.size) this.propTick();
  },
  /* meşale: ele alınınca yakılır (kibrit, çakmak ya da yanındaki ateşle), süresi dolunca tükenir */
  torchTick(P, dt) {
    if (P.weapon !== 'torch' || P.heldTool || P.dead) { if (P.torchOn) { P.torchOn = 0; Audio_.play('cloth', { vol: 0.35, rate: 0.6 }); } if (P.lightA && P.lightA.k === 'torch') P.lightA = null; return; }
    const rain = this.blzRain(P.x, P.y), deep = this.world.waterDepth(P.x, P.y) > 10, busy = P.carry || P.swing > 0 || P.fire || P.mountAnim || UI.workTarget;
    if (P.torchOn) {
      P.torchT = (P.torchT || FTL.TORCH) - dt * (1 + rain); P.wetT = rain > 0.55 ? (P.wetT || 0) + dt : 0; if (deep || P.wetT > 7) { P.torchOn = 0; P.torchWait = 4; P.wetT = 0; UI.feed(deep ? Tr('Meşale suda söndü.') : Tr('Yağmur meşaleyi söndürdü.')); Audio_.play('splash', { vol: 0.4 }); return; }
      if (P.torchT <= 0) { P.torchOn = 0; P.torchT = 0; P.removeItem('torch', 1); UI.feed(P.has('torch') ? Tr('Meşale tükendi. Sıradakini yakıyorsun.') : Tr('Meşale tükendi.')); P.torchWait = 0.5; } return;
    }
    if (P.lightA) { if (busy) { P.lightA = null; return; } if ((P.lightA.t += dt) >= P.lightA.dur) { const q = P.lightA; P.lightA = null; if (q.free || this.strike(q.tool)) this.torchLit(P); else P.torchWait = 2.2; } return; }
    if ((P.torchWait = (P.torchWait || 0) - dt) > 0 || deep || rain > 0.55 || busy) return; const H = this._heat && this._heat.length ? this.heatAt(P.x, P.y, P) : null, camp = H && H.k > 0.25 || this.campFireNear(P.x, P.y, 26), tool = this.fireSrc();
    if (camp) P.lightA = { k: 'torch', t: 0, dur: 0.6, free: 1 }; else if (tool) P.lightA = { k: 'torch', t: 0, dur: FTL.LIGHT[tool], tool }; else { P.torchWait = 3; this.hintOnce('torchlight', Tr('Meşaleyi yakmak için kibrit, çakmak ya da yanan bir ateş gerekir.'), 6); }
  },
  torchLit(P) { P.torchOn = 1; if (!(P.torchT > 0)) P.torchT = FTL.TORCH; this.blzFlare(P.x, P.y, 0.7); },
  campFireNear(x, y, r) { const W = this.world, near = (a, b) => dist2(a, b, x, y) < r * r; const K = this.campLit(); if (K && near(K.x, K.y)) return true; if (this.nomads && this.nomads.some(c => c.spawned && near(c.x, c.y))) return true; const tx = x >> 4, ty = y >> 4; for (let b = ty - 2; b <= ty + 2; b++) for (let a = tx - 2; a <= tx + 2; a++) if (W.inb(a, b) && W.obj[b * WW + a] === O.CAMPFIRE && near(a * TS + 8, b * TS + 8)) return true; return false; },
  /* molotofun fitili: nişan alınca yakılır, nişan bırakılınca söndürülür */
  wickTick(P, dt) {
    if (P.weapon !== 'molotov' || P.heldTool || P.dead || P.carry) { P.wick = 0; P.throwQ = 0; if (P.lightA && P.lightA.k === 'rag') P.lightA = null; return; }
    const aim = P.aiming || P.rsAim || P.throwQ; if (P.wick) { P.wickT = aim ? 1.6 : (P.wickT || 0) - dt; if (P.wickT <= 0) { P.wick = 0; return; } if (P.throwQ) this.molotovThrow(P); return; }
    if (P.lightA) { if (!aim) { P.lightA = null; return; } if ((P.lightA.t += dt) >= P.lightA.dur) { const q = P.lightA; P.lightA = null; if (this.strike(q.tool)) { P.wick = 1; P.wickT = 1.6; this.blzFlare(P.x, P.y, 0.35); } else { P.throwQ = 0; P.torchWait = 1.5; } } return; }
    if (!aim || !(P.fireCd <= 0) || (P.torchWait = (P.torchWait || 0) - dt) > 0) return; const tool = this.fireSrc(); if (!tool) { P.throwQ = 0; P.torchWait = 2.5; UI.feed(Tr('Fitili yakacak kibritin ya da çakmağın yok.'), 'warn'); return; } P.lightA = { k: 'rag', t: 0, dur: FTL.LIGHT[tool] * 0.8, tool };
  },

  /* ---------------- molotof ---------------- */
  // Ateş tuşu: fitil yanıyorsa atar, yanmıyorsa yakar yakmaz atar
  molotovFire(P) { if (!P.has('molotov')) { UI.feed(Tr('Molotofun yok.'), 'warn'); return; } P.throwQ = 1; if (P.wick) this.molotovThrow(P); },
  molotovThrow(P) {
    P.throwQ = 0; P.wick = 0; if (!P.has('molotov')) return; P.removeItem('molotov', 1); P.fireCd = 1.1; P.swing = 1; P.tossAt = this.t; P.tossId = 'molotov'; const d = Math.min(P.aimDist, FTL.RANGE), a = P.aimAng; this.molotovShot(P, P.x + Math.cos(a) * d, P.y + Math.sin(a) * d, 0.11); Audio_.play('swing', { vol: 0.9, rate: 0.8 });
  },
  molotovShot(o, tx, ty, wait = 0) { const d = dist(o.x, o.y, tx, ty); this.projs.push({ type: 'molotov', x: o.x, y: o.y, sx: o.x, sy: o.y, tx, ty, t: 0, dur: 0.34 + d / 270, H: 9 + d * 0.11, wait, z: 14, owner: o, in: this.world.buildingAtPx(o.x, o.y) }); },
  /* uçuş (js/game.js updateProjectiles): kişiye, arabaya, duvara çarpınca ya da yere inince kırılır; bitince true */
  molotovStep(p, dt) {
    if (p.wait > 0) { p.wait -= dt; p.x = p.sx = p.owner.x; p.y = p.sy = p.owner.y; return false; } p.t += dt; const f = Math.min(1, p.t / p.dur), W = this.world; p.x = lerp(p.sx, p.tx, f); p.y = lerp(p.sy, p.ty, f); p.z = Math.sin(f * Math.PI) * p.H + 14 * (1 - f);
    if (p.t > 0.07 && p.z < 24) for (const e of this.ents) { if (e === p.owner || e.remove || e.dead || (e.kind !== 'npc' && e.kind !== 'animal' && e.kind !== 'horse' && e.kind !== 'wagon') || e.hide || e === p.owner.riding) continue; const w = e.kind === 'wagon'; if (dist2(w ? e.bx : e.x, w ? e.by : e.y, p.x, p.y) < (w ? 14 : e.kind === 'horse' ? 11 : 8) ** 2) { this.shatter(p.x, p.y, p.owner); return true; } }
    if (p.owner !== this.player && dist2(this.player.x, this.player.y, p.x, p.y) < 81 && p.z < 22) { this.shatter(p.x, p.y, p.owner); return true; }
    const b = W.buildingAtPx(p.x, p.y); if (b && b !== p.in && p.z < 40 || !b && p.t > 0.09 && p.z < 16 && W.blocked(p.x, p.y, 1, true)) { const k = 3 / Math.max(1, dist(p.sx, p.sy, p.tx, p.ty)); this.shatter(p.x - (p.tx - p.sx) * k, p.y - (p.ty - p.sy) * k, p.owner, b && b !== p.in ? b : null); return true; }
    if (f >= 1) { this.shatter(p.x, p.y, p.owner); return true; } return false;
  },
  /* şişe kırılır: cam saçılır, ateş gölü açılır, değdiği tutuşur */
  shatter(x, y, by, b) {
    const W = this.world, P = this.player; Audio_.play('cup', { x, y, vol: 1, rate: 1.35, dist: 700 }); if (this.blzWet(x, y)) { Audio_.play('splash', { x, y, vol: 0.7 }); if (typeof Blaze !== 'undefined') Blaze.steam(x, y, 6); return; }
    const wet = this.blzRain(x, y) > 0.6; this.ignitePool(x, y, wet ? FTL.POOL * 0.7 : FTL.POOL, by, wet ? 5 : BLZ.LIFE.pool); if (typeof Blaze !== 'undefined') Blaze.glass(x, y); Reflex.crack(x, y, 150, 1.1); this.fx.shake = Math.max(this.fx.shake || 0, 1.6);
    for (const e of [...this.ents, P]) { if (e.remove || this.floorHid(e)) continue; const w = e.kind === 'wagon', d = dist(w ? e.bx : e.x, w ? e.by : e.y, x, y); if (d < (w ? 24 : e.kind === 'horse' ? 18 : 13)) this.ignite(e, by, 0.5); }
    const B = b || this.fireBNear(x, y, 13)[0]; if (B) this.igniteB(B, by); if (this.tycoon) for (const [, p] of this.sabNear(x, y, 15)) this.sabIgnite(p, by); if (by === P) this.noise(x, y, 320, 'glass'); this.qEvent('molotov', { x, y, owner: by });
  },

  /* meşaleyle vuruş: önündeki tutuşur (js/entities.js melee) */
  torchHit(P, e, ang) { if (!P.torchOn) return; if (e) { if (chance(0.8)) this.ignite(e, P, 0.35); return; } const T = this.fireTarget(P.x + Math.cos(ang) * 6, P.y + Math.sin(ang) * 6, 20, ang); if (T) T.go(P); },

  /* ---------------- ışık ---------------- */
  // elde yanan meşale, çakmak, kibrit ve havadaki molotof (js/groundwork.js lampsIn)
  toolLights(fn) {
    const P = this.player, h = P._fl3 && this.t - P._fl3.t < 0.3 ? P._fl3 : null, at = (r, k, c, id, z) => fn({ x: h ? h.x : P.x + Math.cos(P.ang) * 7, y: h ? h.y : P.y + Math.sin(P.ang) * 7, id, h: h ? Math.max(4, h.z) : z, r, c, k, fl: 0.09 }); if (P.torchOn) at(132, [0.5, 1.6], [1.0, 0.62, 0.28], 901, 22); else if (P.flick > 0) at(46, [0.2, 0.95], [1.0, 0.76, 0.42], 902, 13); else if (P.wick) at(54, [0.22, 0.9], [1.0, 0.62, 0.28], 903, 16);
    for (const e of this.propEnts) if (e.prop3 && e.prop3.lit) fn({ x: e.x + Math.cos(e.ang) * 7, y: e.y + Math.sin(e.ang) * 7, id: e.id, h: 20, r: e.prop3.id === 'torch' ? 112 : 54, c: [1.0, 0.62, 0.28], k: [0.4, 1.4], fl: 0.09 }); for (const p of this.projs) if (p.type === 'molotov' && !(p.wait > 0)) fn({ x: p.x, y: p.y, id: 7, h: p.z, r: 60, c: [1.0, 0.6, 0.26], k: [0.3, 1.1], fl: 0.1 });
  },
  get toolLit() { const P = this.player; return !!(P && (P.torchOn || P.flick > 0 || P.wick)) || this.projs.some(p => p.type === 'molotov') || this.propEnts.size > 0; },

  /* ---------------- başkalarının elinde ---------------- */
  // elinde meşale ya da molotof olan NPC'ler (e.prop3: { id, lit }; çizimi js/view3d.js)
  get propEnts() { return this._propE || (this._propE = new Set()); },
  propSet(e, id, lit) { if (!id) { e.prop3 = null; this.propEnts.delete(e); return; } e.prop3 = { id, lit: lit ? 1 : 0 }; this.propEnts.add(e); },
  // sahibi düşerse elindeki de düşer: yanan şişe ayağının dibinde kırılır
  propTick() { for (const e of this.propEnts) { const down = e.dead || e.bound || e.state === 'downed', use = e.molA || e.nc && e.nc.C && e.nc.C.st === 'kindle'; if (!down && !e.remove && e.prop3 && use) continue; const q = e.prop3, shot = e.molA && e.molA.go; this.propSet(e, null); e.molA = null; if (down && q && q.lit && !shot && !e.remove) { if (q.id === 'molotov') this.shatter(e.x + rnd(-5, 5), e.y + rnd(-5, 5), e); else { const T = this.fireTarget(e.x, e.y, 18); if (T) T.go(null); } } } },
  /* Haydut: altıda birinin heybesinde bir molotof olur. Görürken, ne çok yakın ne çok uzakken bezi yakıp atar.
     Bez yanana kadar bir saniye geçer: görüp kaçılabilir, vurulursa şişe kendi ayağında kırılır */
  npcMolotov(e, dt, P, pd) {
    if (e.molo === undefined) e.molo = e.role === 'bandit' && chance(0.16) ? 1 : 0; const Q = e.molA;
    if (!Q) {
      if (!(e.molo > 0) || !e.sees || e.fire || e.reloadT > 0 || pd < 58 || pd > 132 || (e.molCd = (e.molCd === undefined ? rnd(1.5, 4) : e.molCd) - dt) > 0 || this._molT > this.t || this.insideB || this.blzWet(P.x, P.y) || this.blzRain(e.x, e.y) > 0.5) return false;
      for (const o of this.ents) if (o !== e && o.kind === 'npc' && !o.dead && o.hostile && dist2(o.x, o.y, P.x, P.y) < 34 * 34) return false;
      this._molT = this.t + 9; e.molA = { t: 0 }; this.propSet(e, 'molotov', 0); e.say(sayPick([Tr('Yak şunu!'), Tr('Şişeyi görüyor musun?'), Tr('Biraz ısınalım!')]), 2); return true;
    }
    Q.t += dt; e.mv = 0; e.ang = turnTo(e.ang, Math.atan2(P.y - e.y, P.x - e.x), dt * 8); if (!Q.lit && Q.t > 0.55) { Q.lit = 1; this.propSet(e, 'molotov', 1); this.blzFlare(e.x, e.y, 0.3); }
    if (!Q.go && Q.t > 1.15) { Q.go = 1; e.tossAt = this.t; const a = rnd(0, TAU), r = rnd(0, 13); this.molotovShot(e, P.x + (P.vx || 0) * 0.35 + Math.cos(a) * r, P.y + (P.vy || 0) * 0.35 + Math.sin(a) * r, 0.11); Audio_.play('swing', { x: e.x, y: e.y, vol: 0.9, rate: 0.8 }); }
    if (Q.go && Q.t > 1.26 && e.prop3) this.propSet(e, null); if (Q.t > 1.95) { e.molA = null; e.molo--; e.cool = Math.max(e.cool || 0, 0.8); return false; } return true;
  },
};
