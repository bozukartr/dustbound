'use strict';
/* ==========================================================
   FRONTIER'S END — gövde çarpışmaları (G nesnesine eklenir; her karede G.update'ten bodyTick)
   Oyuncu, yayalar, atlılar, atlar, hayvanlar ve arabalar birbirinin içinden geçmez. Oyuncunun çevresindeki (BODY.R)
   canlı gövdeler arasındaki örtüşme her karede kütlelerine göre paylaştırılarak açılır: ağır olan (at, atlı, bizon) az
   itilir, iki yaya birbirini yarı yarıya iter, oyuncu yayadan biraz ağırdır. Gövdeler gerçek modelin boyunda kapsüldür
   (js/traffic.js Traffic.caps: at burundan sağrıya). Araba itilmez, değdiğini yana iter; at ve atlı araba itince çekilir.
   İtilen gövde duvara, ağaca, arabaya ya da trene girmez; giremiyorsa itişin tamamını öbürü alır. Sayılmayanlar: oturan,
   uyuyan, yatan (yaralı, baygın), bağlı, kementteki, ölü, gizli ve başka kattaki gövdeler, hikâye kişileri. Yerinden
   oynamayan (sabit): bağlı at; olduğu yerde duran NPC (esnaf, nöbetçi) ağırdır, zorla itilir (yolu kapatıp kimseyi
   kilitlemez).
   Yırtıcı ile avladığı (kovaladığı) hayvan ya da kişi birbirini itmez: yetişip ısırabilir.
   Kaçış: ilerleyemeden yürümeye çalışan yaya ya da hayvan (dar kapıda karşılaşma) kısa süre öbür yayaların içinden
   geçebilir (ghostT). İri gövdelerin (at, araba) içinden ancak uzun süre çıkamazsa geçer (ghostB); atlı önce geri çekilir.
   ========================================================== */
const BODY = {
  R: 520,          // oyuncunun bu çevresindeki gövdeler çözülür (px)
  CELL: 48,        // komşu arama ızgarası
  K: 0.6,          // 60 FPS'lik karede açılan örtüşme payı (yumuşak itişme; titreme olmaz). Kare uzadıkça pay büyür:
                   // düşük kare hızında da gövdeler birbirine aynı ölçüde girer (saniyede açılan pay sabit)
  STUCK: 0.8,      // bu kadar süre ilerleyemeyen NPC/hayvan ...
  GHOST: 1.4,      // ... bu kadar süre öbür yayaların içinden geçebilir (sn)
  BIG: 3, BIGM: 7, // bu kadar kez üst üste ilerleyemeyen yaya ve atlı, at ve arabaların içinden de geçebilir
};

const HITC = new Float32Array(9);   // isabet kutusu daireleri (G.hitCircles; mermi ve ok)

const BodySystems = {
  /* gövde tanımı: { e, r, m, fixed, len, c, s } ya da null (çarpışmaz) */
  bodyOf(e) {
    const P = this.player;
    if (!e || e.remove || e.hide || e.dead || e.fall || e.rise || e.hop) return null;
    if (this.floorHid(e)) return null;
    if (e === P) {
      if (P.riding || P.sitAt || P.lift || P.lower || P.yank || this.state !== 'play') return null;
      return { e, r: P.r || 3.6, m: 2, fixed: false, len: 0 };
    }
    if (e.kind === 'npc') {
      if (e.bound || e.quest || e.cine) return null;
      if (e.jail) return e.jail.path || e.state === 'sit' || e.state === 'sleep' ? null : { e, r: 3, m: 4, fixed: true, len: 0 };   // hücredeki (js/jail.js) itilmez
      const st = e.state;
      if (st === 'sit' || st === 'sleep' || st === 'tied' || st === 'downed' || st === 'hurt' || st === 'lassoed' || st === 'dead') return null;
      if (e.mounted) return { e, r: 5, m: 5, fixed: false, len: 11 };
      return { e, r: e.r || 3.6, m: st === 'static' ? 4 : e.role === 'child' ? 0.6 : 1, fixed: false, len: 0 };   // duran (tezgâh, nöbet) ağır: zorla itilir
    }
    if (e.kind === 'horse') {
      if (e.rider && e.rider !== P) return null;   // NPC'nin binili atı NPC'nin gövdesidir
      return { e, r: e.r || 5, m: 5, fixed: !!e.hitch && !e.rider, len: e.len || 11 };
    }
    if (e.kind === 'animal') {
      if (e.bound || e.state === 'lassoed' || e.state === 'tied' || (e.def && e.def.shape === 'snake') || (e.r || 0) < 2.4) return null;
      const D = e.def || {}, len = (D.len || 0) * 0.5;
      return { e, r: e.r, m: Math.max(0.25, ((D.len || 8) * (D.wid || 4)) / 50), fixed: false, len: len > e.r ? len : 0 };
    }
    return null;
  },
  /* gövdeyi (dx, dy) kadar it: duvara, ağaca, arabaya giremez (içindeki arabadan ancak
     dışarı doğru itilir). Binilen atı iterken oyuncu da gider */
  bodyPush(b, dx, dy) {
    if (b.fixed) return false;
    const e = b.e, nx = e.x + dx, ny = e.y + dy, W = this.world;
    if (W.blocked(nx, ny, b.r, e.canSwim)) return false;
    const o = this.solidAt && this.solidAt(nx, ny, b.r, e);
    if (o && !(o.kind === 'wagon' && o.penAt(nx, ny, b.r) <= o.penAt(e.x, e.y, b.r))) return false;
    if (e.noIndoor && W.indoorPx(nx, ny)) return false;
    e.x = nx; e.y = ny;
    const P = this.player;
    if (e === P.riding) { P.x = nx; P.y = ny; }
    return true;
  },
  bodyTick(dt) {
    const P = this.player;
    if (!P || !this.world || dt <= 0) return;
    const R = BODY.R, list = this._bodies || (this._bodies = []);
    list.length = 0;
    const cx = P.x, cy = P.y;
    const add = (e) => { const b = this.bodyOf(e); if (b) list.push(b); };
    for (const e of this.ents) {
      if (e === P || Math.abs(e.x - cx) > R || Math.abs(e.y - cy) > R) continue;
      if (e.kind !== 'npc' && e.kind !== 'animal' && e.kind !== 'horse') continue;
      this.bodyStuck(e, dt);
      add(e);
    }
    add(P);
    if (list.length < 2) return;
    // ızgara: her gövde merkezinin hücresinde; komşu hücrelerle (3x3) karşılaştırılır
    const C = BODY.CELL, grid = this._bgrid || (this._bgrid = new Map());
    grid.clear();
    for (let i = 0; i < list.length; i++) {
      const b = list[i], k = ((b.e.x / C) | 0) * 65536 + ((b.e.y / C) | 0);
      let a = grid.get(k);
      if (!a) grid.set(k, a = []);
      a.push(i);
    }
    const K = 1 - Math.pow(1 - BODY.K, Math.min(4, dt * 60)), T0 = this.t;
    for (let i = 0; i < list.length; i++) { const b = list[i]; b.C = b.e._caps || (b.e._caps = new Float32Array(5)); Traffic.caps(b.e, b.C); }
    for (let i = 0; i < list.length; i++) {
      const A = list[i], gx = (A.e.x / C) | 0, gy = (A.e.y / C) | 0;
      for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) {
        const cell = grid.get((gx + ox) * 65536 + (gy + oy));
        if (!cell) continue;
        for (const j of cell) {
          if (j <= i) continue;
          const B = list[j];
          if (A.fixed && B.fixed) continue;
          if (A.e.prey === B.e || B.e.prey === A.e) continue;   // yırtıcı ile avı: yetişip ısırabilsin
          const big = A.len || B.len;
          if (big ? A.e.ghostB > T0 || B.e.ghostB > T0 : A.e.ghostT > T0 || B.e.ghostT > T0) continue;
          const best = Traffic.pen(A.C, 1, B.C, 1), nx = PENR.x, ny = PENR.y;
          if (best <= 0) continue;
          this.bodyHit(A.e, B.e, best);
          const tot = best * K, wa = A.fixed ? 0 : B.fixed ? 1 : P.riding && A.e.guard && B.e === P.riding ? 1 : P.riding && B.e.guard && A.e === P.riding ? 0 : B.m / (A.m + B.m), wb = 1 - wa;   // koruman senin atını itmez, kendi çekilir
          const okA = wa > 0 && this.bodyPush(A, -nx * tot * wa, -ny * tot * wa);
          const okB = wb > 0 && this.bodyPush(B, nx * tot * wb, ny * tot * wb);
          // biri duvara dayandıysa itişin kalanını öbürü alır
          if (!okA && wa > 0 && !B.fixed) this.bodyPush(B, nx * tot * wa, ny * tot * wa);
          if (!okB && wb > 0 && !A.fixed) this.bodyPush(A, -nx * tot * wb, -ny * tot * wb);
        }
      }
    }
    // arabalar: itilmez, değdiğini iter (yanından geçen yayayı, atı, atlıyı)
    const WN = this.wagonsNow;
    if (WN) for (const w of WN) {
      if (Math.abs(w.x - cx) > R || Math.abs(w.y - cy) > R || w.bx === undefined) continue;
      let n = 0;
      for (const b of list) {
        const e = b.e;
        if (b.fixed || Math.abs(e.x - w.x) > 90 || Math.abs(e.y - w.y) > 90 || e.ghostB > T0 || w.driverEnt === e || (e.job && e.job.w === w) || (e.evAI && e.evAI.w === w)) continue;
        if (!n) n = Traffic.caps(w, this._wcaps || (this._wcaps = new Float32Array(15)));
        Traffic.caps(e, b.C);
        const p = Traffic.pen(this._wcaps, n, b.C, 1);
        if (p > 0) this.bodyPush(b, PENR.x * p * K, PENR.y * p * K);
      }
    }
  },
  /* çarpan ile çarpılan: hızlı olan ötekini sarsar (js/reflex.js bump) */
  bodyHit(a, b, pen) {
    if (pen < 0.15) return;
    const P = this.player, sp = (e) => e === P ? Math.hypot(P.vx || 0, P.vy || 0) : e.kind === 'npc' ? (e.wT !== undefined && this.t - e.wT < 0.2 ? e.wspd || 0 : 0) : e.spd || 0;
    const man = (e) => e === P || (e.kind === 'npc' && !e.mounted), va = sp(a), vb = sp(b), A = va >= vb ? a : b, B = A === a ? b : a, v = Math.max(va, vb); if (v < 18 || !man(B)) return;
    // yalnız üstüne gidiyorsa: yan yana yürüyenler sarsılmaz
    const m = A === P ? Math.atan2(P.vy || 0, P.vx || 0) : A.kind === 'horse' || A.hAng !== undefined ? A.hAng || A.ang : A.ang; if (Math.abs(angDiff(m, Math.atan2(B.y - A.y, B.x - A.x))) > 1.15) return;
    Reflex.bump(A, B, v, !man(A));
  },
  /* ilerleyemeyen yürüyen (NPC ya da hayvan): yürümek istediği yolun dörtte birini bile alamıyorsa (engele dayanıp
     kalmış ya da önünde ileri geri kayıp duruyor) bodyGhost */
  bodyStuck(e, dt) {
    if (e === this.player || e.dead) return;
    if (e.kind === 'npc' && !e.mounted && e.stuck > BODY.STUCK) { this.bodyGhost(e); e.stuck = 0; return; }
    const B = e._bd || (e._bd = { x: e.x, y: e.y, t: 0, want: 0 });
    const sp = e.kind === 'npc' ? (e.wT !== undefined && this.t - e.wT < 0.2 ? e.wspd || 0 : 0) : (e.spd || 0);
    if (sp > 8) {
      B.t += dt; B.want += sp * dt;
      if (B.t > BODY.STUCK) {
        if (B.want > 12 && Math.hypot(e.x - B.x, e.y - B.y) < B.want * 0.25) this.bodyGhost(e); else e.jamB = Math.max(0, (e.jamB || 0) - 0.3);
        B.t = 0; B.want = 0; B.x = e.x; B.y = e.y;
      }
    } else { B.t = 0; B.want = 0; B.x = e.x; B.y = e.y; }
  },
  /* sıkıştı: yaya öbür yayalardan sıyrılır, atlı geri çekilir; üst üste olursa iri gövdelerden de sıyrılır */
  bodyGhost(e) {
    e.jamB = (e.jamB || 0) + 1;
    if (e.mounted) { if (!(e.backT > 0)) e.backT = 0.7 + (e.id % 5) * 0.12; } else e.ghostT = this.t + BODY.GHOST;
    if (e.jamB > (e.mounted ? BODY.BIGM : BODY.BIG)) { e.ghostB = this.t + BODY.GHOST; e.jamB = 0; }
  },
};
