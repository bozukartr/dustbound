'use strict';
/* =====================================================================
   YERDEKİ FENER VE MEZAR
   Fener: L tuşuna kısa basınca yakılır ve söner, basılı tutunca yere konur (çantadan da konur). Yanan fener yerde de yanar,
   çevresini aydınlatır; E ile yeniden alınır ve yanıyorsa elde de yanar. Bırakıldığı katta kalır (mahzende bırakılan fener
   mahzeni aydınlatır) ve kayda girer.
   Gömme: kürekle gerçekten bir çukur kazılır; kürek toprak yığınına saplanır, oyuncu cesedin ayak ucuna yürür, iki bileğinden
   tutar, geri geri çekerek çukurun başına sürükler ve içine savurur; küreğe döner, üstünü kapatır, düzler. Geriye alçak bir kabarıklık kalır. Yürüyerek yarıda bırakılabilir, açık mezara dönüp sürdürülür.
   Kurallar bütün çizimlerde aynıdır; 3B çizim js/view3d.js'te.
   ===================================================================== */

/* yere konmuş fener */
class GroundLamp extends Ent {
  constructor(x, y, lit, lv = '') {
    super(x, y);
    this.kind = 'lamp'; this.r = 0; this.low = true; this.keep = true; this.lit = !!lit; this.lv = lv; this.ang = 0;
  }
  get name() { return Tr('Fener'); }
  update() {}
  draw(ctx) {
    const x = Math.round(this.x), y = Math.round(this.y);
    Spr.shadow(ctx, x, y + 1, 3, 1.8, 0.25);
    if (this.lit) { ctx.fillStyle = 'rgba(255,206,120,0.22)'; ctx.beginPath(); ctx.arc(x, y - 3, 6 + Math.sin(G.t * 9 + this.id) * 0.4, 0, TAU); ctx.fill(); }
    ctx.strokeStyle = '#3a2a1a'; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.arc(x, y - 5.4, 1.7, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = '#3a2a1a'; ctx.fillRect(x - 1.8, y - 5.4, 3.6, 0.9); ctx.fillRect(x - 1.8, y - 0.8, 3.6, 1.2);
    ctx.fillStyle = this.lit ? '#ffd890' : '#8a9494'; ctx.fillRect(x - 1.3, y - 4.5, 2.6, 3.7);
    if (this.lit) { ctx.fillStyle = '#fff4cc'; ctx.fillRect(x - 0.5, y - 3.4, 1, 1.8); }
  }
}

/* mezar: dig 0..1 kazıldı, lay 0..1 kişi indirildi, fill 0..1 dolduruldu, flat 0..1 düzlendi */
/* GO, GRAB, TOSS: cesede yürüme hızı (px/sn), bilekleri tutma ve savurma süreleri; PULL: çekiş hızı, ARM: el ile gövde merkezi arası, BODY: bilekten başa */
const GRAVE = { STROKE: 0.98, DIGS: 4, GO: 58, GRAB: 0.6, PULL: 25, TOSS: 0.95, ARM: 6.6, BODY: 17, FILLS: 3, PATS: 2, PAT: 0.55, HL: 15, HW: 6.2, DEPTH: 7.5, STAND: 13.5, OLD: 1440 * 12 };
class Grave extends Ent {
  constructor(x, y, ang, body) {
    super(x, y);
    this.kind = 'grave'; this.r = 0; this.low = true; this.keep = true; this.ang = ang; this.body = body || null;
    this.dig = 0; this.lay = 0; this.fill = 0; this.flat = 0; this.born = G.clock || 0; this.t = 0; this.col = this.soil();
  }
  get name() { return Tr('Mezar'); }
  get done() { return this.flat >= 1; }
  get pile() { return clamp(this.dig - this.fill, 0, 1); }
  // toprak yığını kazanın sağında durur (mezarın eksenlerinde: boyuna, enine)
  pileAt() { const s = this.side || 1; return [s * 14, s * (GRAVE.STAND + 1)]; }
  soil() { const c = (Phys.soil(this.x, this.y) || [0.62, 0.48, 0.34]), q = c[0] + c[1] + c[2] > 2.4 ? [0.5, 0.38, 0.27] : c; return [q[0] * 0.56, q[1] * 0.52, q[2] * 0.48]; }
  update() {}
  /* Klasik ve Melez: kuşbakışı çukur, kenarda toprak yığını, sonra alçak kabarıklık */
  draw(ctx) {
    const rgb = (k) => `rgb(${this.col.map(v => Math.round(Math.min(1, v * k) * 255)).join(',')})`, L = GRAVE.HL * 0.86, H = GRAVE.HW * 0.86, s = 0.55 + 0.45 * this.dig;
    ctx.save(); ctx.translate(this.x, this.y); ctx.rotate(this.ang);
    const blob = (rx, ry, k) => { ctx.fillStyle = rgb(k); ctx.beginPath(); for (let i = 0; i <= 22; i++) { const a = i / 22 * TAU, n = 1 + 0.06 * Math.sin(a * 5 + this.id) + 0.05 * Math.sin(a * 9 + this.id * 2), c = Math.cos(a), q = Math.sin(a), x = Math.sign(c) * Math.abs(c) ** 0.6 * rx * n, y = Math.sign(q) * Math.abs(q) ** 0.6 * ry * n; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); } ctx.fill(); };
    if (this.done) { const old = this.fade(); ctx.globalAlpha *= 0.35 + 0.65 * old; blob(L * 1.02, H * 1.04, 1.12); ctx.globalAlpha *= 0.9; blob(L * 0.8, H * 0.62, 1.35); ctx.restore(); return; }
    if (this.dig > 0) {
      blob(L * s * 1.08, H * s * 1.12, 1.25); blob(L * s, H * s, 0.42); if (this.dig > 0.4) { ctx.translate(0, 0.8); blob(L * s * 0.9, H * s * 0.8, 0.28); ctx.translate(0, -0.8); }
      if (this.pile > 0.03) { const p = Math.sqrt(this.pile), q = this.pileAt(); ctx.translate(q[0], q[1]); blob(8 * p, 6.4 * p, 1.2); ctx.translate(0, -0.8); blob(5.6 * p, 4 * p, 1.5); ctx.translate(-q[0], 0.8 - q[1]); }
    }
    ctx.restore();
    this.drawFill(ctx);
  }
  /* kapanan mezarın üstüne çizilen dolgu (gövde çiziminden sonra) */
  drawFill(ctx) {
    if (this.fill <= 0 || this.done) return;
    const c = this.col.map(v => Math.round(Math.min(1, v * (0.7 + 0.5 * this.fill)) * 255)).join(',');
    ctx.save(); ctx.translate(this.x, this.y); ctx.rotate(this.ang); ctx.fillStyle = `rgba(${c},${Math.min(1, this.fill * 2.2)})`;
    ctx.beginPath(); ctx.ellipse(0, 0, GRAVE.HL * 0.86, GRAVE.HW * 0.84, 0, 0, TAU); ctx.fill(); ctx.restore();
  }
  // taze toprak günler içinde zeminin rengine döner (kabarıklık da çöker)
  fade() { return clamp(1 - ((G.clock || 0) - this.born) / GRAVE.OLD, 0, 1); }
}

const GroundworkSystems = {
  /* oyuncunun bulunduğu kat: '' yer seviyesi, yoksa bina, kat ve mahzen düzeyi */
  lampLv(x = this.player.x, y = this.player.y) { const B = this.upB; return B && this.upAt(x, y) ? B.id + ':' + B.floor + ':' + (B.depth ? B.depth.level : 0) : ''; },
  lampsIn(fn) { if (this._fireS) this.fireLights(fn); if (this.blzOn) this.blzLights(fn); if (this.toolLit) this.toolLights(fn); for (const e of this.ents) if ((e.kind === 'lamp' ? e.lit : e.glow) && !e.remove && !this.floorHid(e)) fn(e); },
  /* yanında (r içinde) yanan bir fener var mı */
  lampNear(x, y, r = 62) { let hit = false; this.lampsIn(e => { if (dist2(e.x, e.y, x, y) < r * r) hit = true; }); return hit; },
  dropLantern() {
    const P = this.player, W = this.world;
    if (!P.has('lantern')) { UI.feed(Tr('Fenerin yok. Genel mağazadan alabilirsin.'), 'warn'); return; }
    if (P.riding || P.mountAnim || (this.skiff && this.skiff.aboard)) { UI.feed(Tr('Feneri bırakmak için önce in.'), 'warn'); return; }
    if (P.carry || P.rope || P.bury || P.dead) { UI.feed(Tr('Elin dolu. Önce taşıdığını bırak.'), 'warn'); return; }
    // önündeki boş yere; orası doluysa ayağının dibine
    const ok = (x, y) => !W.blocked(x, y, 2) && W.waterDepth(x, y) < 1 && W.indoorPx(x, y) === W.indoorPx(P.x, P.y);
    let x = P.x + Math.cos(P.ang) * 10, y = P.y + Math.sin(P.ang) * 10;
    if (!ok(x, y)) { x = P.x + Math.cos(P.ang) * 5; y = P.y + Math.sin(P.ang) * 5; }
    if (!ok(x, y)) { x = P.x; y = P.y; }
    if (W.waterDepth(x, y) >= 1) { UI.feed(Tr('Fener suya bırakılmaz.'), 'warn'); return; }
    UI.startReach({ key: 'lampdrop', x, y, label: Tr('Fener') }, { n: Tr('Feneri Bırak'), kneel: 'place', nofade: true, fn: () => {
      if (!P.has('lantern')) return;
      const lit = P.lantern;
      P.removeItem('lantern', 1); P.lantern = false;
      if (P.heldTool === 'lantern') P.heldTool = null;
      const e = new GroundLamp(x, y, lit, this.lampLv(x, y));
      this.addEnt(e);
      Audio_.play('cup', { x, y, vol: 0.8 }) || Audio_.thud(0.10, x, y);
      UI.feed(lit ? Tr('🏮 Fener yerde yanıyor') : Tr('🏮 Fener yere bırakıldı'));
      this.qEvent('lampDrop', e);
    } });
  },
  takeLamp(e) {
    const P = this.player;
    if (e.remove) return;
    if (P.has('lantern')) { UI.feed(Tr('Zaten bir fenerin var.'), 'warn'); return; }
    e.remove = true;
    P.addItem('lantern', 1, true); P.lantern = e.lit;
    Audio_.ui('pick');
    UI.feed(e.lit ? Tr('🏮 Yanan feneri aldın') : Tr('🏮 Feneri aldın'));
  },
  lampActions(e) {
    return [{ n: Tr('Feneri Al'), dip: true, fn: () => this.takeLamp(e) },
      { n: e.lit ? Tr('Feneri Söndür') : Tr('Feneri Yak'), hold: 0.35, kneel: 'pick', fn: () => { e.lit = !e.lit; Audio_.ui('pick'); } }];
  },

  /* ================= gömme ================= */
  diggable(x, y) {
    const W = this.world, t = W.tileAtPx(x, y);
    return !W.indoorPx(x, y) && !isWaterT(t) && W.waterDepth(x, y) < 0.5 && !isStoneT(t) && t !== T.ROAD && t !== T.TOWN && t !== T.BRIDGE && t !== T.PLANK && t !== T.ROCK && t !== T.CLIFF && t !== T.SNOWCLIFF && !this.upB;
  },
  /* cesedin yanında kazılacak yer: bütünü toprak, boş, düz ve başka mezara değmiyor */
  graveSpot(e) {
    const W = this.world, a0 = Number.isFinite(e.ang) ? e.ang : 0;
    const fits = (x, y, a) => {
      const c = Math.cos(a), s = Math.sin(a), z = W.groundZ(x, y);
      for (const u of [-1, -0.33, 0.33, 1]) for (const v of [-1, 0, 1]) { const X = x + c * u * (GRAVE.HL + 1) - s * v * (GRAVE.HW + 2), Y = y + s * u * (GRAVE.HL + 1) + c * v * (GRAVE.HW + 2); if (!this.diggable(X, Y) || W.blocked(X, Y, 2) || Math.abs(W.groundZ(X, Y) - z) > 0.6) return false; }
      for (const q of [-1, 1]) if (!W.blocked(x - s * q * GRAVE.STAND, y + c * q * GRAVE.STAND, 3) && this.diggable(x - s * q * GRAVE.STAND, y + c * q * GRAVE.STAND)) return !this.ents.some(g => g.kind === 'grave' && !g.remove && dist2(g.x, g.y, x, y) < 30 * 30);
      return false;
    };
    // çukur cesedin altına değil yanına açılır
    const c0 = Math.cos(a0), s0 = Math.sin(a0), clear = (x, y) => { const u = (x - e.x) * c0 + (y - e.y) * s0, v = -(x - e.x) * s0 + (y - e.y) * c0; return Math.abs(v) > 15 || Math.abs(u) > 30; };
    const P = this.player, q0 = (P.x - e.x) * -s0 + (P.y - e.y) * c0 < 0 ? -1 : 1;
    for (const q of [q0, -q0]) for (const d of [30, 26, 21, 17]) if (fits(e.x - s0 * q * d, e.y + c0 * q * d, a0)) return [e.x - s0 * q * d, e.y + c0 * q * d, a0];
    return this.spiralFree(e.x, e.y, 80, (x, y) => { if (clear(x, y)) for (const a of [a0, a0 + Math.PI / 2, 0]) if (fits(x, y, a)) return [x, y, a]; return null; });
  },
  /* ceset yerde mi: omuza, eyere ya da arabaya alınan dünyadan çıkar */
  bodyOn(e) { return !e.remove && this.ents.includes(e); },
  /* henüz kapatılmamış çukurun başında bekleyen, üstü aranmış en yakın ceset (başka mezarın kişisi değil) */
  graveNear(g) {
    if (g.done || g.fill >= 0.6) return null;
    let best = null, bd = 60 * 60;
    for (const e of this.ents) {
      if (e.kind !== 'npc' || !e.dead || !e.looted || e.remove || e.gr) continue;
      const d = dist2(e.x, e.y, g.x, g.y);
      if (d < bd && !this.isBountyTarget(e) && !this.ents.some(o => o.kind === 'grave' && o !== g && !o.done && o.body === e)) { bd = d; best = e; }
    }
    return best;
  },
  buryBody(e) {
    const P = this.player;
    if (this.isBountyTarget(e)) { UI.feed(Tr('Ödül için onu şerife teslim etmelisin.'), 'warn'); return; }
    if (P.riding || P.carry) return;
    // yakında kazılıp boş kalmış bir çukur varsa o kullanılır
    const old = this.ents.find(g => g.kind === 'grave' && !g.remove && !g.done && g.dig > 0.3 && g.fill < 0.6 && (!g.body || g.body === e) && dist2(g.x, g.y, e.x, e.y) < 60 * 60);
    if (old) { if (old.body !== e) this.graveSet(old, e); this.buryGo(old); return; }
    const s = this.graveSpot(e);
    if (!s) { UI.feed(Tr('Burada mezar kazılmaz. Cesedi yumuşak, boş bir toprağa taşı.'), 'warn'); return; }
    const g = new Grave(s[0], s[1], s[2], e);
    this.addEnt(g);
    this.buryGo(g);
  },
  /* mezarın içindeki kişi değişir (çıkarılıp götürüldü ya da başkası getirildi) */
  graveSet(g, e) {
    if (g.body && g.body.gr === g) g.body.gr = null;
    g.body = e; g.from3 = g.hb = null; g.turn = 0; if (g.fill < 0.6) g.lay = 0;
  },
  /* kazmaya başla ya da yarım kalan mezarı sürdür */
  buryGo(g) {
    const P = this.player, W = this.world, c = Math.cos(g.ang), s = Math.sin(g.ang);
    if (!P.has('shovel')) { UI.feed(Tr('Kazmak için bir küreğe ihtiyacın var.'), 'warn'); return; }
    if (g.body && (!this.bodyOn(g.body) || dist2(g.body.x, g.body.y, g.x, g.y) > 90 * 90)) this.graveSet(g, null);
    if (!g.body) { const n = this.graveNear(g); if (n) this.graveSet(g, n); }   // başında ceset varken çukur boş kapatılmaz
    // çukurun oyuncuya yakın, boş yanında durur; toprak sağına yığılır
    const e = g.body && g.lay < 1 ? g.body : null, bd = e ? (e.x - g.x) * -s + (e.y - g.y) * c : 0;
    let sd = g.side || (Math.abs(bd) > 8 ? (bd > 0 ? -1 : 1) : (P.x - g.x) * -s + (P.y - g.y) * c < 0 ? -1 : 1);   // ceset öbür yanda kalır
    const free = (q) => !W.blocked(g.x - s * q * GRAVE.STAND, g.y + c * q * GRAVE.STAND, 3);
    if (!g.side && !free(sd)) sd = -sd;
    g.side = sd;
    P.bury = { g, t: 0, w: 0, x: g.x - s * sd * GRAVE.STAND, y: g.y + c * sd * GRAVE.STAND, stroke: -1, out: 0, tip: null };
    P.kneel = null; P.aiming = false; P.crouch = false;
    UI.curInteract = UI.holdTarget = UI.autoSearch = UI.workTarget = null;
    this.hintOnce('bury', Tr('Yürürsen yarıda kalır, dönünce sürer.'), 7);
  },
  buryStop(P = this.player) {
    const g = P.bury && P.bury.g;
    if (!g) return;
    if (g.hb && g.body) {   // yarıda kesildi: çekilen kişi bırakıldığı yerde yatar, savrulan çukura düşmüş sayılır
      if (g.lay > 0) { g.lay = 1; g.body.x = g.x; g.body.y = g.y; } else { g.body.gr = null; g.hb = g.from3 = null; }
    }
    P.bury = null; UI._scanT = 0;
  },
  /* yatan kişinin başı ve ayakları (bez bebekten, yoksa hazır yatıştan: başı baktığı yanda) */
  lieAxis(e) {
    const r = e._rag, p = r && r.p;
    if (p) { const fx = (p[39] + p[42]) / 2, fy = (p[41] + p[44]) / 2; let dx = p[6] - fx, dy = p[8] - fy, d = Math.hypot(dx, dy); if (d < 6) { dx = p[0] - fx; dy = p[2] - fy; d = Math.hypot(dx, dy); } if (d > 2) return { fx, fy, dx: dx / d, dy: dy / d }; }
    const c = Math.cos(e.ang || 0), s = Math.sin(e.ang || 0);
    return { fx: e.x - c * 11, fy: e.y - s * 11, dx: c, dy: s };
  },
  /* çukurun çevresinden dolaşan yol: kazılmış yerin üstünden geçilmez */
  graveRoute(g, a, b) {
    const c = Math.cos(g.ang), s = Math.sin(g.ang), L = GRAVE.HL + 3, H = GRAVE.HW + 3, loc = (p) => [(p[0] - g.x) * c + (p[1] - g.y) * s, -(p[0] - g.x) * s + (p[1] - g.y) * c], wd = (u, v) => [g.x + c * u - s * v, g.y + s * u + c * v];
    const A = loc(a), Z = loc(b); let hit = false;
    for (let i = 1; i < 16; i++) { const k = i / 16; if (Math.abs(A[0] + (Z[0] - A[0]) * k) < L && Math.abs(A[1] + (Z[1] - A[1]) * k) < H) hit = true; }
    if (!hit) return [b];
    let best = null;
    for (const q of [1, -1]) { const m = [Math.abs(A[1]) < H ? null : wd(q * (L + 3), Math.sign(A[1]) * Math.min(Math.abs(A[1]), H + 5)), Math.abs(Z[1]) < H ? null : wd(q * (L + 3), Math.sign(Z[1]) * Math.min(Math.abs(Z[1]), H + 5)), b].filter(Boolean); let d = 0, o = a; for (const p of m) { d += Math.hypot(p[0] - o[0], p[1] - o[1]); o = p; } if (!best || d < best.d) best = { d, m }; }
    return best.m;
  },
  /* cesedi çukura koyma: go (ayak ucuna yürü), grab (bileklerinden tut), drag (geri geri çek), toss (savur), back (küreğe dön).
     g.hb gövdenin durumu: ayak bilekleri (fx, fy), ayaktan başa yön (dx, dy), up: ayaklar elde, arm: kollar başının üstüne açılır */
  graveHaul(P, B, g, e, h, dt) {
    const K = GRAVE, c = Math.cos(g.ang), s = Math.sin(g.ang);
    const walk = (L, v) => { while (L.length) { const dx = L[0][0] - P.x, dy = L[0][1] - P.y, d = Math.hypot(dx, dy), st = v * h; if (d <= st + 0.3) { P.x = L[0][0]; P.y = L[0][1]; L.shift(); if (L.length) continue; return true; } P.x += dx / d * st; P.y += dy / d * st; P.ang = turnTo(P.ang, Math.atan2(dy, dx), dt * 12); P.mv = 0.6; P.phase = (P.phase || 0) + h * 9; return false; } return true; };
    if (B.ph !== 'go' && B.ph !== 'grab' && B.ph !== 'drag' && B.ph !== 'toss') {
      const A = this.lieAxis(e), at = [A.fx - A.dx * K.ARM, A.fy - A.dy * K.ARM];
      B.ph = 'go'; B.t = 0; B.ax = A; B.way = this.graveRoute(g, [P.x, P.y], at);
      Audio_.thud(0.12, g.x, g.y);   // kürek yığına saplanır
    }
    if (B.ph === 'go') { if (!walk(B.way, K.GO)) return; B.ph = 'grab'; B.t = 0; e.gr = g; g.by = P; g.from3 = null; g.hb = { fx: B.ax.fx, fy: B.ax.fy, dx: B.ax.dx, dy: B.ax.dy, k: 0, up: 0, arm: 0, pull: 0 }; Audio_.thud(0.08, e.x, e.y); }
    const q = g.hb, lie = () => { e.x = q.fx + q.dx * 11; e.y = q.fy + q.dy * 11; e.ang = Math.atan2(q.dy, q.dx); e.kb = null; };
    if (B.ph === 'grab') {
      P.ang = turnTo(P.ang, Math.atan2(q.dy, q.dx), dt * 12);
      q.k = ActorMotion.ease(B.t / (K.GRAB * 0.8)); q.up = ActorMotion.ease((B.t - K.GRAB * 0.45) / (K.GRAB * 0.55)); B.bend = ActorMotion.ease(B.t / (K.GRAB * 0.5));
      if (B.t < K.GRAB) return;
      // çukurun yakın başına çekilir (ayak ucundan oraya dolaşmadan varılan)
      const end = B.goal ? { L: B.goal, w: 1 } : [1, -1].map(w => ({ w, p: [g.x + c * w * (K.HL + 7), g.y + s * w * (K.HL + 7)] })).map(o => Object.assign(o, { L: this.graveRoute(g, [P.x, P.y], o.p) })).map(o => { let d = 0, a = [P.x, P.y]; for (const p of o.L) { d += Math.hypot(p[0] - a[0], p[1] - a[1]); a = p; } o.d = d + (this.world.blocked(o.p[0], o.p[1], 3) ? 60 : 0); return o; }).sort((a, b) => a.d - b.d)[0];
      B.ph = 'drag'; B.t = 0; B.way = end.L; B.end = end.w; B.step = 0; B.hv = 0;
    }
    if (B.ph === 'drag') {
      B.hv += h; q.up = 1; q.k = 1;
      const surge = 0.45 + 1.1 * Math.max(0, Math.sin(B.hv * 4.6)) ** 0.7, L = B.way, o = [P.x, P.y]; let left = K.PULL * surge * h;   // yükü soluk soluğa, hamle hamle çeker
      while (left > 0 && L.length) { const dx = L[0][0] - P.x, dy = L[0][1] - P.y, d = Math.hypot(dx, dy), st = Math.min(d, left); if (d > 1e-4) { P.x += dx / d * st; P.y += dy / d * st; } left -= st; if (d <= st + 1e-3) L.shift(); else break; }
      const mv = Math.hypot(P.x - o[0], P.y - o[1]);
      // gövde ayaklarından gelir, başı arkada iz sürer
      const tx = q.fx + q.dx * K.BODY - P.x, ty = q.fy + q.dy * K.BODY - P.y, l = Math.hypot(tx, ty) || 1;
      q.dx = tx / l; q.dy = ty / l; q.fx = P.x + q.dx * K.ARM; q.fy = P.y + q.dy * K.ARM;
      q.arm = Math.min(1, q.arm + mv / 16); q.pull = surge - 0.45; B.step += mv * 0.62; B.gone = (B.gone || 0) + mv;
      P.ang = Math.atan2(q.dy, q.dx); lie();
      const hx = q.fx + q.dx * 14, hy = q.fy + q.dy * 14;
      if (Math.floor(B.gone / 3) !== B.gn) { B.gn = Math.floor(B.gone / 3); Ruts.scuff(hx, hy, B.lx, B.ly); B.lx = hx; B.ly = hy; if (Phys.on) Phys.dust(q.fx + q.dx * 9 + rnd(-3, 3), q.fy + q.dy * 9 + rnd(-3, 3), 1, 0.45, 0, 0, 0.14); if (B.gn % 2) Audio_.step(0.06, false, hx, hy); }
      if (L.length) return;
      if (B.goal) { B.ph = 'done'; return; }   // çukursuz sürükleme (js/npccrime.js)
      B.ph = 'toss'; B.t = 0; B.d0 = Math.atan2(q.dy, q.dx); g.turn = B.end > 0 ? 0 : Math.PI; q.f0 = [q.fx, q.fy]; q.pull = 0;
    }
    if (B.ph === 'toss') {
      // başı çukurun içine döner, bir hamlede savrulur, dibe düşer
      const u = clamp(B.t / K.TOSS, 0, 1), w = ActorMotion.ease(u / 0.62), a1 = Math.atan2(-s * B.end, -c * B.end), a = B.d0 + angDiff(B.d0, a1) * w, f1 = [g.x + c * B.end * 11.3, g.y + s * B.end * 11.3];
      q.dx = Math.cos(a); q.dy = Math.sin(a); q.fx = lerp(q.f0[0], f1[0], w); q.fy = lerp(q.f0[1], f1[1], w);
      q.air = Math.sin(Math.PI * clamp(u / 0.66, 0, 1)) * 3.4; q.fall = clamp((u - 0.42) / 0.34, 0, 1) ** 2; q.up = 1 - ActorMotion.ease((u - 0.38) / 0.34); q.arm = 1 - 0.9 * ActorMotion.ease((u - 0.3) / 0.45);
      P.ang = turnTo(P.ang, a1, dt * 9); B.bend = 1 - ActorMotion.ease((u - 0.62) / 0.38); lie();
      g.lay = Math.max(0.01, u);
      if (u >= 0.76 && !B.down) { B.down = true; Audio_.play('body_fall', { x: g.x, y: g.y, vol: 0.8 }) || Audio_.thud(0.24, g.x, g.y); if (Phys.on) Phys.dust(g.x, g.y, 7, 0.8); if (Juice.motion) this.fx.shake = Math.max(this.fx.shake || 0, 1.2); }
      if (u < 1) return;
      g.lay = 1; e.x = g.x; e.y = g.y; B.ph = 'back'; B.t = 0; B.way = this.graveRoute(g, [P.x, P.y], [B.x, B.y]);
    }
  },
  /* her karede (Player.update): evreler sırayla ilerler */
  buryTick(P, dt, mv) {
    const B = P.bury, g = B.g, e = g.body, K = GRAVE, me = P === this.player;   // P: oyuncu ya da ceset gömen bir kasabalı
    P.vx = P.vy = 0; P.mv = 0; P.aiming = false;
    if (g.remove || P.hp <= 0) { this.buryStop(P); return; }
    if (e && !this.bodyOn(e)) { P.bury = null; UI._scanT = 0; this.graveSet(g, null); return; }
    B.out = mv && mv.m > 0.4 ? B.out + dt : 0;
    if (B.out > 0.28) { this.buryStop(); UI.feed(Tr('Mezar yarım kaldı.')); return; }
    // önce yerine geçer
    const dx = B.x - P.x, dy = B.y - P.y, d = Math.hypot(dx, dy);
    if (B.w < 1) {
      const step = Math.min(d, 62 * dt);
      if (d > 0.5 && (B.wt = (B.wt || 0) + dt) < 1.6) { P.x += dx / d * step; P.y += dy / d * step; P.ang = turnTo(P.ang, Math.atan2(dy, dx), dt * 12); P.mv = 0.6; P.phase = (P.phase || 0) + dt * 9; return; }
      B.w = 1;
    }
    const face = Math.atan2(g.y - P.y, g.x - P.x), work = !(g.dig >= 1 && (g.lay < 1 || B.ph === 'back') && e);
    if (work) P.ang = turnTo(P.ang, face, dt * 7);
    const speed = me && (Input.down('work') || Input.down('sprint')) ? 1.7 : 1, h = dt * speed;   // basılı tutunca daha çabuk
    B.t += h;
    const stroke = (k, n, cb) => {   // vuruş: u vuruşun evresi; 0,30'da kürek saplanır, 0,57'de toprak savrulur
      const q = B.t / K.STROKE, i = Math.floor(q), u = q - i;
      B.u = u;
      if (B.stroke !== i && u >= 0.30) { B.stroke = i; Audio_.play('shovel', { x: g.x, y: g.y }) || Audio_.thud(0.10, g.x, g.y); }
      if (B.toss !== i && u >= 0.57) { B.toss = i; cb(i); }
      g[k] = clamp(Math.max(g[k], (i + ActorMotion.ease((u - 0.36) / 0.3)) / n), 0, 1);
      return i >= n;
    };
    if (g.dig < 1 || B.ph === 'dig') {
      if (B.ph !== 'dig') { B.ph = 'dig'; B.t = g.dig * K.DIGS * K.STROKE; B.stroke = B.toss = Math.floor(g.dig * K.DIGS) - 1; }
      if (stroke('dig', K.DIGS, () => this.graveDirt(B, g, true, P))) { g.dig = 1; B.ph = null; }
      if (g.dig < 1 || B.ph) return;
    }
    if (!e && g.fill < 0.6) g.lay = 1;   // boş çukur: yalnız kapatılır
    if (g.lay < 1 && e) { this.graveHaul(P, B, g, e, h, dt); if (g.lay < 1) return; }
    if (B.ph === 'back') {   // küreğinin başına döner
      const L = B.way;
      while (L.length) { const dx = L[0][0] - P.x, dy = L[0][1] - P.y, d = Math.hypot(dx, dy), st = K.GO * h; if (d <= st + 0.3) { P.x = L[0][0]; P.y = L[0][1]; L.shift(); continue; } P.x += dx / d * st; P.y += dy / d * st; P.ang = turnTo(P.ang, Math.atan2(dy, dx), dt * 12); P.mv = 0.6; P.phase = (P.phase || 0) + h * 9; return; }
      B.ph = null;
    }
    if (g.fill < 1 || B.ph === 'fill') {
      if (B.ph !== 'fill') { B.ph = 'fill'; B.t = g.fill * K.FILLS * K.STROKE; B.stroke = B.toss = Math.floor(g.fill * K.FILLS) - 1; }
      const end = stroke('fill', K.FILLS, () => this.graveDirt(B, g, false, P));
      if (g.fill > 0.62 && g.body) { if (me) this.buried(g); else this.ncBuried(g, P); }   // üstü örtüldü
      if (end) { g.fill = 1; B.ph = null; }
      if (g.fill < 1 || B.ph) return;
    }
    if (B.ph !== 'pat') { B.ph = 'pat'; B.t = 0; B.stroke = -1; }
    const q = B.t / K.PAT, i = Math.floor(q);
    B.u = q - i;
    if (B.stroke !== i && B.u >= 0.5) { B.stroke = i; Audio_.thud(0.24, g.x, g.y); if (Phys.on) Phys.dust(g.x, g.y, 4, 0.55, 0, 0, 0.2); }
    g.flat = clamp(B.t / (K.PAT * K.PATS), 0, 0.99);
    if (i >= K.PATS) { g.flat = 1; g.born = this.clock; this.buryStop(P); }
  },
  /* küreğin savurduğu toprak: kazarken yığına, doldururken çukura düşer */
  graveDirt(B, g, out, P = this.player) {
    const q = out ? g.pileAt() : [0, 0], c = Math.cos(g.ang), s = Math.sin(g.ang), tx = g.x + c * q[0] - s * q[1], ty = g.y + s * q[0] + c * q[1], tip = B.tip || [P.x + Math.cos(P.ang) * 9, 7, P.y + Math.sin(P.ang) * 9];
    if (Phys.on) { Phys.dirt(tip[0], tip[1], tip[2], (tx - tip[0]) * 2.1, 40, (ty - tip[2]) * 2.1, 34, 11, g.col); Phys.dust(tx, ty, 2, 0.5, 0, 0, 0.16); }
    else for (let i = 0; i < 9; i++) { const p = this.parts.add('chip', tip[0], tip[2], (tx - tip[0]) * 2 + rnd(-14, 14), (ty - tip[2]) * 2 + rnd(-10, 10), rnd(0.5, 0.9), rnd(0.8, 1.6), pick(['#5a4530', '#6b5238', '#4a3826'])); if (p) p.vz = rnd(24, 60); }
    Audio_.step(0.07, false, tx, ty);
  },
  /* kişi toprağın altında: dünyadan kalkar, dua gibi küçük bir iyilik sayılır */
  buried(g) {
    const e = g.body;
    g.body = null; g.who = e.name; e.remove = true;   // e.gr kalır: son karede de çukurun dibinde çizilir
    this.addHonor(1);
    this.skillXp('strength', 3);
    this.player.clean = Math.max(0, this.player.clean - 10);
    UI.feed(Tr`${e.name} toprağa verildi.`);
    this.qEvent('bury', e);
  },
  graveActions(g) {
    if (g.done) return this.ncCase(g) && this.player.has('shovel') ? [{ n: Tr('Toprağı Aç'), hold: 2.4, kneel: 'work', fn: () => this.ncExhume(g) }] : [];   // bir cinayetin izi (js/npccrime.js)
    return [{ n: g.dig < 1 || g.body || this.graveNear(g) ? Tr('Gömmeye Devam Et') : Tr('Mezarı Kapat'), fn: () => this.buryGo(g) }];
  },
  /* eski mezarlar sınırlı tutulur: uzaktaki en eskiler silinir */
  graveSweep() {
    const L = this.ents.filter(e => e.kind === 'grave' && !e.remove), P = this.player;
    for (const g of L) if (!g.done && !g.body && g.dig < 0.05 && (!P.bury || P.bury.g !== g)) g.remove = true;
    if (L.length > 24) L.filter(g => g.done && dist2(g.x, g.y, P.x, P.y) > 900 * 900).sort((a, b) => a.born - b.born).slice(0, L.length - 24).forEach(g => { g.remove = true; });
  },
};
