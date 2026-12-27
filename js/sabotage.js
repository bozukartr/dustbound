'use strict';
/* ==========================================================
   FRONTIER'S END — karanlık rekabet (G nesnesine eklenir)
   Rakibin petrol kulesi, deposu ve rafinerisi yanar, patlar: meşale,
   kibrit, molotof, dinamit, depoya sıkılan kurşun. Kule çöker ve kuyu
   fışkıran aleve döner; depo patlayınca yakınındakileri de tutuşturur.
   Yıkılan üretmez: petrolün fiyatı artar, pazardaki payın büyür.
   Üst üste darbe yiyen şirket sahasını ucuza satar, sonunda çekilir.
   Bedeli: sahada işçiler ve bekçi vardır (gören haber verir, silahlı
   olan ateş eder), şüphe birikir (dedektif), şirket misilleme yapar.
   Kendi elini kirletmek istemeyen kaçakçıya para verip yaptırır.
   Yanan dükkânın sahibi de zorlanır, dükkânını ucuza satar.
   Kayıt: G.tycoon içinde: kuyu { s: 'burn', t: onarım günü, g },
   saha tk (depo), hurt (şirketin yarası), gd (bekçi), left; oil.ref ve
   oil.rr[] (rakip rafineriler) burnt; dark { heat, rev, job }.
   ========================================================== */
const SAB = {
  LIFE: { well: 80, tank: 62, ref: 95 },            // yanma süresi (sn)
  BLOW: { well: 13, tank: 9, ref: 11 },             // kule bu kadar yanınca çöker, depo patlar
  FIX: { well: [4, 6], tank: [3, 5], ref: [8, 11] },   // şirketin onarım süresi (gün)
  PAY: { well: 225, tank: 180, ref: 1200 },         // senin onarım bedelin
  HURT: { well: 22, tank: 28, ref: 60 }, HEAL: 4,   // şirketin yarası ve günlük iyileşmesi
  WEAK: 55, QUIT: 115,                              // ucuza satar, çekilir
  MK: { well: 0.05, tank: 0.07, ref: 0.16 }, TOP: 1.6,   // piyasaya etkisi ve fiyat çarpanının tavanı
  HEAT: 14, MASKED: 7, SEEN: 4, FIND: 60,           // şüphe: görülmeden, maskeli, görülünce; dedektifin sınırı
  RIVREF: [1904, 1912], RIVCUT: 0.06,               // rakip rafinerilerin açılış yılları; çalışan her biri fiyatını bu kadar kırar
  GUARD: 3,                                         // saha bekçisinin günlüğü
  JOB: { well: 150, ref: 340, shop: 80, scare: 50 }, OK: 0.68, CAUGHT: 0.14,
};

const SabotageSystems = {
  sabD() { const T = this.tycoon; return T.dark || (T.dark = { heat: 0, rev: [], job: null }); },
  /* oyunun petrolle ya da dükkânla işi var mı: karanlık işler o zaman anlamlı */
  darkOpen() { return !!this.tycoon && (this.biz.some(z => !z.site) || this.tycoon.oil.f.some(f => f.own === 'p')); },

  /* ---------------- tesisler ---------------- */
  /* ayakta duran kule, depo ve rafineriler: { k, i (saha ya da rakip rafineri sırası, -1 senin rafinerin), w, x, y, own, r } */
  sabPlants() {
    const O_ = this.tycoon && this.tycoon.oil, L = []; if (!O_) return L; const Fs = this.oilFields();
    O_.f.forEach((f, i) => {
      if (f.own === null || !Fs[i]) return; const X = (d) => (Fs[i].x + d) * TS + 8, Y = (d) => (Fs[i].y + d) * TS + 8;
      OIL_WELLS.forEach(([a, b], w) => { if (OIL_OK(f.w[w])) L.push({ k: 'well', i, w, x: X(a), y: Y(b), own: f.own, r: 9 }); });
      if (this.oilTankUp(f)) L.push({ k: 'tank', i, w: 0, x: X(OIL_TANK[0]), y: Y(OIL_TANK[1]) + 1.5, own: f.own, r: 9 });
    });
    this.refList().forEach(([R, i]) => { if (R.done && !R.burnt) L.push({ k: 'ref', i, w: 0, x: R.x * TS + 8, y: R.y * TS + 8, own: i < 0 ? 'p' : R.co, r: 24 }); });
    return L;
  },
  refList() { const O_ = this.tycoon.oil; return [...(O_.ref ? [[O_.ref, -1]] : []), ...(O_.rr || []).map((R, i) => [R, i])]; },
  oilTankUp(f) { return !(f.tk > this.day) && f.w.some(w => w && w.s !== 'dry' && w.s !== 'dig'); },
  /* (x, y) çevresindekiler, yakından uzağa */
  sabNear(x, y, R) { const d = (p) => Math.hypot(Math.max(0, Math.abs(x - p.x) - p.r), Math.max(0, Math.abs(y - p.y) - p.r)); return this.sabPlants().map(p => [d(p), p]).filter(q => q[0] < R).sort((a, b) => a[0] - b[0]); },
  sabName(p) { return p.k === 'well' ? Tr('Sondaj Kulesi') : p.k === 'tank' ? Tr('Petrol Deposu') : Tr('Rafineri'); },
  sabFire(k, i, w = 0) { return (this.blz || []).find(q => q.k === 'oil' && q.o === k && q.f === i && q.w === w) || null; },

  /* ---------------- tutuşma ve patlama ---------------- */
  /* blast: patlamayla (kule hemen çöker, depo hemen patlar) */
  sabIgnite(p, by = null, blast = false) {
    if (!p || this.sabFire(p.k, p.i, p.w)) return false; if (!this.blz) this.blzNew(); const me = by === this.player;
    const q = { k: 'oil', o: p.k, f: p.i, w: p.w, x: p.x, y: p.y, r: p.k === 'ref' ? 22 : 8, t: blast ? SAB.BLOW[p.k] - (p.k === 'well' ? 1.1 : 0.4) : 0, h: 0.3, life: SAB.LIFE[p.k], by, gen: 99, sp: 1e9, sd: Math.random() * 40, ch: 0, st: 0, e: [] };
    this.blz.push(q); this.blzFlare(p.x, p.y, 1); this.fx.shake = Math.max(this.fx.shake || 0, 1.2); this.sabMark(p);
    if (me && p.own !== 'p') this.sabBlame(p); else if (p.own === 'p') UI.feed(Tr`${this.sabName(p)} yanıyor!`, 'warn');
    if (!blast) this.hintOnce('oilfire', Tr('Petrol yanıyor. Uzaklaş, patlar.'), 6); return true;
  },
  /* tesis artık üretmez (yanarken ayakta görünür; kayıtta yıkılmış sayılır) */
  sabMark(p) {
    const O_ = this.tycoon.oil, mine = p.own === 'p', t = mine ? 1e9 : this.day + rndi(...SAB.FIX[p.k]);
    if (p.k === 'ref') { const R = p.i < 0 ? O_.ref : O_.rr[p.i]; R.burnt = t; }
    else { const f = O_.f[p.i]; if (p.k === 'tank') f.tk = t; else { const w = f.w[p.w]; w.g = w.s === 'gush' ? 1 : 0; w.s = 'burn'; w.t = t; } }
    if (!mine) O_.f.forEach(f => { if (f.own === p.own) f.hurt = (f.hurt || 0) + SAB.HURT[p.k]; });
    O_.mk = Math.min(SAB.TOP, O_.mk + SAB.MK[p.k]); this.secDirty();
  },
  /* sahnedeki yangın (js/blaze.js blzStatic): çöküş, patlama, alevin yerleri */
  sabBurn(q) {
    const by = q.by, up = clamp(q.t / SAB.BLOW[q.o], 0.12, 1);
    if (q.o === 'well') {
      if (!q.st && q.t >= SAB.BLOW.well) { q.st = 1; this.oilApply(q.f); this.sabCrash(q.x, q.y, 1); }
      q.e = q.st ? [[0, 0, 2, 58, 2.4, 9, 9]] : [[0, 0, 1, 46 * up, 7.6, 2.4, 5.4]];
    } else if (q.o === 'tank') {
      if (!q.st && q.t >= SAB.BLOW.tank) { q.st = 1; this.oilApply(q.f); this.sabBoom(q.x, q.y, by); }
      q.e = q.st ? [[0, 0, 0, 36, 12, 5, 8.6]] : [[0, 0, 7, 12 + 12 * up, 8.4, 5, 5.6]];
    } else {
      const R = q.f < 0 ? this.tycoon.oil.ref : this.tycoon.oil.rr[q.f], B = SAB.BLOW.ref; if (!R) return;
      if (q.st < 1 && q.t >= B) { q.st = 1; this.sabBoom(q.x - 12, q.y + 9, by); }
      if (q.st < 2 && q.t >= B + 3.6) { q.st = 2; this.sabBoom(q.x + 12, q.y + 10, by); }
      if (q.st < 3 && q.t >= B + 7.5) { q.st = 3; this.refApply(); this.sabCrash(q.x + 6, q.y - 8, 1.5); }
      q.e = [[-12, 9, q.st ? 0 : 8, q.st ? 30 : 12 + 10 * up, q.st ? 10 : 7.5, 5, q.st ? 8 : 5], [12, 10, q.st > 1 ? 0 : 9, q.st > 1 ? 34 : 14 + 10 * up, q.st > 1 ? 11 : 8, 5, q.st > 1 ? 8.4 : 5], [q.st > 2 ? 4 : 9, -8, 2, q.st > 2 ? 24 : 50 * up, 5, 4, q.st > 2 ? 7 : 5]];
    }
  },
  sabCrash(x, y, k) {
    Audio_.play('tree_fall', { x, y, dist: 1100 }); Audio_.play('debris', { x, y, vol: 1, rate: 0.7, dist: 900 }); this.fx.shake = Math.max(this.fx.shake || 0, 3 * k);
    if (Phys.on) { const z = this.world.groundZ(x, y); Phys.debris('wood', x, z + 8, y, 12, 70, { up: 60 }); Phys.dust(x, y, 14, 1.6); if (typeof Blaze !== 'undefined') Blaze.fallout(x, y, 1.8); }
    Juice.decals.push({ x, y: y + 2, r: 15, seed: Math.random() * 1000, age: 0, life: 420 }); while (Juice.decals.length > 20) Juice.decals.shift();
  },
  /* depo patlaması: dinamitten büyük; çevresindeki tesisi, ağacı ve çalıyı tutuşturur */
  sabBoom(x, y, by) {
    this.explode(x, y, by); this.ignitePool(x, y, 27, by, 24); if (Phys.on) { const z = this.world.groundZ(x, y); Phys.fireball(x, y, z + 6, 1.7); Phys.debris('wood', x, z + 5, y, 8, 130, { up: 120 }); if (typeof Blaze !== 'undefined') Blaze.fallout(x, y, 2); }
    this.fx.shake = Math.max(this.fx.shake || 0, 11); for (const [d, p] of this.sabNear(x, y, 92)) if (d > 0 && chance(0.72)) this.sabIgnite(p, by);
    const cx = x >> 4, cy = y >> 4; for (let b = cy - 4; b <= cy + 4; b++) for (let a = cx - 4; a <= cx + 4; a++) if (this.world.inb(a, b) && chance(0.4)) this.igniteTile(b * WW + a, by, 1);
  },
  /* her patlama (js/systems.js explode): dibindeki tesis ve oyuncunun dinamitiyse dükkân */
  sabBlast(x, y, by) { if (!this.tycoon) return; for (const [, p] of this.sabNear(x, y, 38)) this.sabIgnite(p, by, true); if (by === this.player) { const b = this.fireBNear(x, y, 26)[0]; if (b) this.igniteB(b, by); } },
  /* oyuncunun mermisi depoyu deler; üçüncü isabet (tüfek ve çiftede ikinci) tutuşturur */
  sabShot(ox, oy, dx, dy, hd, dmg) {
    if (!this.tycoon) return; const L = this.sabNear(ox + dx * Math.min(hd, 200), oy + dy * Math.min(hd, 200), 460); for (const [, p] of L) {
      if (p.k === 'well') continue; for (const [a, b, r] of p.k === 'tank' ? [[0, 0, 9]] : [[-12, 9, 8], [12, 10, 9]]) {
        const c = rayCircle(ox, oy, dx, dy, p.x + a, p.y + b, r); if (c < 0 || c > hd + 14) continue; const H = this._sabH || (this._sabH = {}), k = p.k + p.i, x = ox + dx * c, y = oy + dy * c; H[k] = (H[k] || 0) + (dmg >= 40 ? 1.5 : 1);
        Audio_.play('ricochet', { x, y, vol: 0.9, rate: 0.7 }); if (Phys.on) { const z = this.world.groundZ(x, y); for (let i = 0; i < 10; i++) Phys.bit({ x, y: z + 6, z: y, vx: -dx * 26 + rnd(-10, 10), vy: rnd(4, 22), vz: -dy * 26 + rnd(-10, 10), s: 0.7, c: [0.07, 0.05, 0.04], a: 0.95, d: 0.8, g: 0.9, drag: 0.2, tail: 0.03 }); }
        if (H[k] >= 3) { H[k] = 0; this.sabIgnite(p, this.player); } return;
      }
    }
  },
  /* yanına dinamit bırak: fitili uzun, kaçacak vakit kalır */
  sabCharge(p) { const P = this.player; if (!P.has('dynamite')) return; P.removeItem('dynamite', 1); this.projs.push({ type: 'dynamite', x: P.x, y: P.y, sx: P.x, sy: P.y, tx: P.x, ty: P.y, t: 1, dur: 0.1, fuse: 9, wait: 0, owner: P, set: 1 }); Audio_.play('gun_dry', { vol: 0.6, rate: 1.5 }); UI.feed(Tr('Fitil yanıyor. Dokuz saniyen var.'), 'warn'); },
  sabActs(p) { const P = this.player; return p && p.own !== 'p' && P.has('dynamite') && !P.riding ? [{ n: Tr('Dinamit Yerleştir'), hold: 1.1, kneel: 'pick', fn: () => this.sabCharge(p) }] : []; },

  /* ---------------- suç, şüphe, haber ---------------- */
  sabBlame(p) {
    const D = this.sabD(), n = () => this.reports.reduce((a, r) => a + r.ws.length, 0) + this.law.level * 10 + (this.lawLoc ? 1 : 0), co = OIL_COS[p.own], t = p.k === 'ref' ? this.bizTown((this.tycoon.oil.rr[p.i] || {}).town) : this.oilTown(p.i);
    // art arda tutuşanlar tek suçtur
    if (!(this.t - (this._sabC === undefined ? -99 : this._sabC) < 25)) {
      const n0 = n(); this.crime('sabotage', p.x, p.y); this.magHurt(this.magOil(p.own), n() > n0 && !this.anonymous()); D.heat = Math.min(100, D.heat + (n() > n0 ? SAB.SEEN : this.anonymous() ? SAB.MASKED : SAB.HEAT)); D.rev.push({ d: this.day + rndi(2, 5), c: p.own }); if (D.rev.length > 4) D.rev.shift();
      UI.toast(Tr('Sabotaj'), p.k === 'ref' ? Tr`${co} rafinerisi yanıyor.` : Tr`${co} sahası yanıyor.`); this.ecoLog(p.k === 'ref' ? 'rafyan' : 'sahayan', t, { c: p.own }); if (t) this.rumAdd('fire', { t, x: p.x, y: p.y, n: Tr`${co} tesisi` });
    }
    this._sabC = this.t; for (const e of this.ents) if (e.oilPost !== undefined && !e.dead && !e.bound && !e.hostile) { if (e.weapon && this.witnessSees(e, this.player.x, this.player.y)) { e.say(sayPick([Tr('Kundakçı! Vurun!'), Tr('Sahaya ateş verdi!')]), 2.5); this.cmTurnOn(e); } else if (!e.weapon && e.state !== 'report') { e.state = 'flee'; e.t = 12; e.say(sayPick([Tr('Kaçın, patlayacak!'), Tr('Petrol tutuştu!')]), 2.5); } }
  },
  /* yanan dükkân: kundaklandıysa sahibi zorlanır, dükkân yeniden yapılınca ucuza satılır */
  sabShop(b, by) {
    if (!by || !this.tycoon || !b || !BIZ[b.type] || b.type === 'bank' || this.bizOf(b)) return; this.tycoon.dist[this.bKey(b)] = { y: this.year }; this.secDirty();
    if (by === 'player') { const D = this.sabD(); D.heat = Math.min(100, D.heat + (this.anonymous() ? SAB.MASKED : SAB.HEAT) * 0.6); this.magHurt(this.magSec(this.secOf(b.type)), false); }
    if (by !== 'npc') UI.feed(Tr`${b.name}: sahibi pes etti. Yeniden yapılınca ucuza satacak.`);
  },

  /* ---------------- günlük ---------------- */
  sabDaily() {
    const T = this.tycoon, O_ = T.oil, D = this.sabD(), P = this.player, Fs = this.oilFields(), far = (x, y, r = 760) => dist2(P.x, P.y, x, y) > r * r;
    D.heat = Math.max(0, D.heat - 2.5);
    O_.f.forEach((f, i) => {
      const p = Fs[i] && this.oilPos(i); if (!p || f.own === null) return;
      if (f.own === 'p') { if (f.gd && !this.sabWage()) { f.gd = 0; UI.feed(Tr`Parasını alamayan bekçi ${this.oilTown(i).n} sahandan ayrıldı.`, 'warn'); } return; }
      f.hurt = Math.max(0, (f.hurt || 0) - SAB.HEAL);
      if (f.hurt >= SAB.QUIT && far(p.x, p.y)) return this.sabQuit(f, i);
      if (f.hurt >= SAB.WEAK && !T.dist['o' + i]) { T.dist['o' + i] = { y: this.year }; this.ecoLog('zorla', this.oilTown(i), { c: f.own }); UI.feed(Tr`${OIL_COS[f.own]} zorda: ${this.oilTown(i).n} yakınındaki sahasını ucuza satar.`); }
      // onarım, oyuncunun gözü önünde olmaz
      if (!far(p.x, p.y)) return; let ch = false; for (const w of f.w) if (w && w.s === 'burn' && this.day >= w.t) { w.s = w.g ? 'gush' : 'ok'; delete w.t; delete w.g; ch = true; } if (f.tk && this.day >= f.tk) { f.tk = 0; ch = true; } if (ch) { this.oilApply(i); this.secDirty(); }
    });
    for (const [R, i] of this.refList()) { if (i < 0) { if (R.gd && !this.sabWage()) R.gd = 0; continue; } if (!R.done && this.day >= R.ready) { R.done = true; this.refApply(); this.ecoLog('rakipraf', this.bizTown(R.town), { c: R.co }); this.secDirty(); } else if (R.burnt && this.day >= R.burnt && far(R.x * TS, R.y * TS)) { R.burnt = 0; this.refApply(); this.secDirty(); } }
    this.rrNew(); this.sabJob(); this.sabRevenge(); this.sabFound();
  },
  sabWage() { return this.sabTake(SAB.GUARD); },
  sabTake(m) { if (this.bank >= m) { this.bank -= m; return true; } if (this.player.money >= m) { this.player.money -= m; return true; } return false; },
  /* şirket çekilir: saha sahipsiz kalır, kuyuları sökülür */
  sabQuit(f, i) {
    const c = f.own; Object.assign(f, { own: null, w: [], tk: 0, hurt: 0, left: this.year + 3 }); delete this.tycoon.dist['o' + i]; for (const R of this.tycoon.oil.rr || []) if (R.co === c) R.burnt = 1e9; this.oilApply(i); this.refApply(); this.secDirty();
    this.ecoLog('cekil', this.oilTown(i), { c }); UI.toast(Tr('Rakip Çekildi'), Tr`${OIL_COS[c]} battı. ${this.oilTown(i).n} yakınındaki saha sahipsiz.`, 'ok');
  },
  /* rakip rafineri: sahası olan bir şirket, istasyonlu bir kasabada; oyuncu uzaktayken kurulur */
  rrNew() {
    const O_ = this.tycoon.oil, L = O_.rr || (O_.rr = []); if (L.length >= SAB.RIVREF.filter(y => this.year >= y).length) return; const P = this.player, W = this.world;
    for (let i = 0; i < O_.f.length; i++) {
      const c = O_.f[i].own; if (typeof c !== 'number' || L.some(R => R.co === c)) continue; const f = this.oilPos(i);
      for (const t of W.towns.filter(t => t.station && !t.ghost && !this.refList().some(([R]) => R.town === t.id) && dist2(t.cx, t.cy, P.x, P.y) > 1500 * 1500).sort((a, b) => dist2(a.cx, a.cy, f.x, f.y) - dist2(b.cx, b.cy, f.x, f.y))) { const s = this.refSpot(t); if (!s) continue; L.push({ co: c, town: t.id, x: s[0], y: s[1], ready: this.day + OIL.refDays, done: false, burnt: 0 }); return; }
    }
  },
  /* çalışan rakip rafineriler senin petrolünün fiyatını kırar */
  rrCut() { const n = (this.tycoon.oil.rr || []).filter(R => R.done && !R.burnt).length; return 1 - SAB.RIVCUT * n; },
  /* misilleme: bekçisi olmayan tesisin yanar */
  sabRevenge() {
    const D = this.sabD(), P = this.player, O_ = this.tycoon.oil; for (let k = D.rev.length - 1; k >= 0; k--) {
      const v = D.rev[k]; if (this.day < v.d) continue; D.rev.splice(k, 1); if (!O_.f.some(f => f.own === v.c) || this.truceOn(this.magOil(v.c)) || !v.sure && !chance(0.3 + D.heat / 140)) continue;
      const L = this.sabPlants().filter(p => p.own === 'p' && dist2(p.x, p.y, P.x, P.y) > 1400 * 1400); if (!L.length) continue; const p = pick(L), g = p.k === 'ref' ? O_.ref.gd : O_.f[p.i].gd, co = OIL_COS[v.c];
      if (g && chance(0.78)) { UI.toast(Tr('Misilleme Boşa Çıktı'), Tr`Bekçin, ${co} adamlarını kovaladı.`, 'ok'); continue; }
      this.sabMark(p); if (p.k === 'ref') this.refApply(); else this.oilApply(p.i); const t = p.k === 'ref' ? this.bizTown(O_.ref.town) : this.oilTown(p.i);
      UI.toast(Tr('Misilleme'), Tr`${co} adamları gece geldi. ${t.n} yakınındaki tesisin yandı: ${this.sabName(p)}.`, 'warn'); this.ecoLog('misil', t, { c: v.c });
    }
  },
  /* biriken şüphe dedektifi getirir */
  sabFound() { const D = this.sabD(); if (D.heat < SAB.FIND || this.law.level > 0 || !chance(0.35)) return; D.heat -= 45; const v = this.lawAdd('sabotage', 25); UI.toast(Tr('Dedektif İz Buldu'), Tr`Sabotajlar için başına ${fmtMoney(v)} ödül kondu.`, 'wanted'); },

  /* ---------------- kendi tesisini onarma, bekçi ---------------- */
  sabFixList(i) {   // i: saha, -1 rafineri → [{ n, m, fn }]
    const O_ = this.tycoon.oil, L = []; if (i < 0) { const R = O_.ref; if (R && R.burnt) L.push({ n: Tr('Rafineriyi Onar'), m: SAB.PAY.ref, fn: () => { R.burnt = 0; this.refApply(); } }); return L; }
    const f = O_.f[i]; if (f.own !== 'p') return L; const n = f.w.filter(w => w && w.s === 'burn').length;
    if (n) L.push({ n: n > 1 ? Tr`Yanan ${n} Kuleyi Kur` : Tr('Yanan Kuleyi Kur'), m: SAB.PAY.well * n, fn: () => { for (const w of f.w) if (w && w.s === 'burn') { w.s = w.g ? 'gush' : 'ok'; delete w.t; delete w.g; } this.oilApply(i); } });
    if (f.tk > this.day) L.push({ n: Tr('Depoyu Yenile'), m: SAB.PAY.tank, fn: () => { f.tk = 0; this.oilApply(i); } }); return L;
  },
  sabFix(q) { if (!this.spend(q.m)) return false; q.fn(); this.secDirty(); Audio_.ui('cash'); UI.feed(Tr('Ustalar işi bitirdi. Tesis yeniden çalışıyor.')); return true; },

  /* ---------------- sahadaki insanlar ---------------- */
  /* saniyede bir (oilTick): yaklaşınca işçiler ve gece bekçisi; saldırıya uğramış sahada silahlı adamlar */
  sabPost() {
    const O_ = this.tycoon.oil, P = this.player, S = this._sabP;
    if (S) { const p = this.oilPos(S.i), f = O_.f[S.i]; if (typeof f.own !== 'number' || dist2(p.x, p.y, P.x, P.y) > 1300 * 1300) { for (const e of S.L) if (!e.dead && !e.held && !e.bound && !this.onScreen(e.x, e.y, 30)) e.remove = true; this._sabP = null; return; } return this.sabWatch(S); }
    for (let i = 0; i < O_.f.length; i++) {
      const f = O_.f[i]; if (typeof f.own !== 'number' || !f.w.some(OIL_OK)) continue; const p = this.oilPos(i); if (dist2(p.x, p.y, P.x, P.y) > 950 * 950) continue;
      const night = this.hour < 6 || this.hour >= 20, hot = (f.hurt || 0) > 10, L = [], put = (dx, dy, gun) => { for (let k = 0; k < 6; k++) { const x = p.x + dx + rnd(-10, 10) * k, y = p.y + dy + rnd(-10, 10) * k; if (this.world.blocked(x, y, 5) || this.onScreen(x, y, 10)) continue; const e = new NPC(x, y, 'stranger', { state: 'idle', home: { x, y, r: gun ? 46 : 26 }, weapon: gun ? pick(['repeater', 'shotgun']) : null, money: rnd(0.3, 1.6) }); e.weapon = gun ? e.weapon : null; e.oilPost = i; e.keep = true; if (gun) { e.maxHp = e.hp = 90; e.look = Object.assign({}, e.look, { hat: 'slouch' }); } this.addEnt(e); L.push(e); return; } };
      if (!night) { put(-14, 26); put(38, 6); } put(-70, 74, 1); if (hot) { put(70, -40, 1); put(10, 70, 1); } this._sabP = { i, L, w: 0 }; return;
    }
  },
  /* bekçi ateş görünce uyarır, söndürülmezse ateş eder */
  sabWatch(S) {
    const P = this.player, W = P.weapon, lit = P.torchOn || W === 'molotov' || W === 'dynamite' || P.wick, g = lit && !P.dead && S.L.find(e => e.weapon && !e.dead && !e.bound && !e.hostile && !e.remove && dist2(e.x, e.y, P.x, P.y) < 190 * 190 && this.witnessSees(e, P.x, P.y));
    if (!g) { S.w = Math.max(0, S.w - 0.5); return; } g.ang = Math.atan2(P.y - g.y, P.x - g.x); if (++S.w === 1) g.say(sayPick([Tr('O ateşi söndür! Burası petrol.'), Tr('Elindekini bırak ve uzaklaş!')]), 3); else if (S.w > 6) { g.say(Tr('Seni uyarmıştım!'), 2); this.cmTurnOn(g); }
  },

  /* ---------------- parayla yaptırılan iş ---------------- */
  /* hedefler: { k, n, m, i ya da b } */
  sabTargets(here) {
    const O_ = this.tycoon.oil, L = [], seen = new Set(); O_.f.forEach((f, i) => { if (typeof f.own === 'number' && f.known && f.w.some(OIL_OK)) L.push({ k: 'well', i, n: OIL_COS[f.own], s: this.oilName(i), m: SAB.JOB.well }); });
    (O_.rr || []).forEach((R, i) => { if (R.done && !R.burnt) L.push({ k: 'ref', i, n: Tr`${OIL_COS[R.co]} rafinerisi`, s: this.bizTown(R.town).n, m: SAB.JOB.ref }); });
    for (const z of [...this.biz].sort((a, b) => (b.town === here.id) - (a.town === here.id))) { if (z.site) continue; for (const b of this.bizRivals(z)) { if (seen.has(b.id) || this.bizOf(b) || this.bizDistress(b) || b.def.lock || seen.size >= 6) continue; seen.add(b.id); const s = this.bizTown(b.town).n; if (FTL.B.has(b.type) && !b.burnt && !b.wip) L.push({ k: 'shop', b: this.bKey(b), n: b.name, s, m: SAB.JOB.shop }); L.push({ k: 'scare', b: this.bKey(b), n: b.name, s, m: SAB.JOB.scare }); } }
    return L;
  },
  sabHire(q) { const D = this.sabD(); if (D.job || !this.spend(q.m)) return false; D.job = { k: q.k, i: q.i, b: q.b, n: q.n, d: this.day + 1 }; this.addHonor(-2); D.heat = Math.min(100, D.heat + 5); Audio_.ui('cash'); UI.feed(Tr('Adam şapkasını eğdi ve çıktı. Yarın belli olur.')); return true; },
  sabJob() {
    const D = this.sabD(), J = D.job, O_ = this.tycoon.oil, P = this.player; if (!J || this.day < J.d) return; const b = J.b !== undefined && this.bByKey(J.b), R = J.k === 'ref' && O_.rr && O_.rr[J.i], at = b ? b.door : R ? { x: R.x * TS, y: R.y * TS } : J.i !== undefined ? this.oilPos(J.i) : null;
    if (at && dist2(at.x, at.y, P.x, P.y) < 900 * 900) return;   // oyuncu oradayken adam bekler
    D.job = null; const r = Math.random(), ok = SAB.OK + this.skill('charisma') * 0.02;
    if (r > 1 - SAB.CAUGHT) { D.heat = Math.min(100, D.heat + 25); const v = this.lawAdd('sabotage', 18); UI.toast(Tr('Adamın Yakalandı'), Tr`Adını verdi. Başına ${fmtMoney(v)} ödül kondu.`, 'wanted'); return; }
    if (r > ok) { UI.feed(Tr`${J.n}: adamın eli boş döndü.`, 'warn'); return; }
    if (J.k === 'scare') { if (!b || this.bizOf(b)) return; this.tycoon.dist[J.b] = { y: this.year }; this.secDirty(); UI.toast(Tr('İş Bitti'), Tr`${J.n}: sahibi korktu, ucuza satar.`, 'ok'); return; }
    if (J.k === 'shop') { if (!b || b.burnt || b.shut || this.bizOf(b)) return; const t = this.world.towns.find(q => q.id === b.town); this.fireHomes(t, b); this.fireBurn(b); this.sabShop(b, 'npc'); this.ecoLog('dukyan', t, { q: b.name }); UI.toast(Tr('İş Bitti'), Tr`${J.n} yandı. Yeniden yapılınca ucuza satılır.`, 'ok'); return; }
    const L = this.sabPlants().filter(p => (J.k === 'ref' ? p.k === 'ref' : p.k !== 'ref') && p.i === J.i && p.own !== 'p'); if (!L.length) return; const c = L[0].own; for (const p of L.filter(p => p.k === 'tank' || p.k === 'ref').concat(L.filter(p => p.k === 'well').slice(0, 2))) this.sabMark(p);
    const t = J.k === 'ref' ? this.bizTown(R.town) : this.oilTown(J.i); if (J.k === 'ref') this.refApply(); else this.oilApply(J.i); this.ecoLog(J.k === 'ref' ? 'rafyan' : 'sahayan', t, { c }); D.rev.push({ d: this.day + rndi(3, 6), c }); UI.toast(Tr('İş Bitti'), Tr`${J.n}: gece alevler göğe çıktı.`, 'ok');
  },
};
