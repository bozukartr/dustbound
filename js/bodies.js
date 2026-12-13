'use strict';
/* ==========================================================
   FRONTIER'S END — gövde çarpışmaları (G nesnesine eklenir; her karede G.update'ten bodyTick)
   Oyuncu, yayalar, atlılar, atlar ve hayvanlar birbirinin içinden geçmez. Oyuncunun çevresindeki (BODY.R) canlı
   gövdeler arasındaki örtüşme her karede kütlelerine göre paylaştırılarak açılır: ağır olan (at, atlı, bizon) az
   itilir, iki yaya birbirini yarı yarıya iter, oyuncu yayadan biraz ağırdır. Uzun gövdeler (at, atlı, uzun hayvan)
   iki daireyle (ön ve arka) temsil edilir. İtilen gövde duvara, ağaca, arabaya ya da trene girmez; giremiyorsa itişin
   tamamını öbürü alır. Sayılmayanlar: oturan, uyuyan, yatan (yaralı, baygın), bağlı, kementteki, ölü, gizli ve
   başka kattaki gövdeler, hikâye kişileri. Yerinden oynamayan (sabit): bağlı at; olduğu yerde duran NPC (esnaf, nöbetçi)
   ağırdır, zorla itilir (yolu kapatıp kimseyi kilitlemez).
   Yırtıcı ile avladığı (kovaladığı) hayvan ya da kişi birbirini itmez: yetişip ısırabilir.
   Kaçış: ilerleyemeden yürümeye çalışan NPC ya da hayvan (dar kapıda karşılaşma, park etmiş arabanın arkasında
   sıkışma) kısa süre gövdelerin ve arabaların içinden geçebilir (ghostT): kimse kalıcı olarak takılmaz.
   ========================================================== */
const BODY = {
  R: 520,          // oyuncunun bu çevresindeki gövdeler çözülür (px)
  CELL: 48,        // komşu arama ızgarası
  K: 0.6,          // 60 FPS'lik karede açılan örtüşme payı (yumuşak itişme; titreme olmaz). Kare uzadıkça pay büyür:
                   // düşük kare hızında da gövdeler birbirine aynı ölçüde girer (saniyede açılan pay sabit)
  STUCK: 0.8,      // bu kadar süre ilerleyemeyen NPC/hayvan ...
  GHOST: 1.4,      // ... bu kadar süre gövdelerin ve arabaların içinden geçebilir (sn)
};

const HITC = new Float32Array(9);   // isabet kutusu daireleri (G.hitCircles; mermi ve ok)

const BodySystems = {
  /* gövde tanımı: { e, r, m, fixed, len, c, s } ya da null (çarpışmaz) */
  bodyOf(e) {
    const P = this.player;
    if (!e || e.remove || e.hide || e.dead || e.fall || e.rise || e.hop) return null;
    if (e.ghostT > this.t || this.floorHid(e)) return null;
    if (e === P) {
      if (P.riding || P.passenger || P.sitAt || P.lift || P.lower || P.yank || this.state !== 'play') return null;
      return { e, r: P.r || 3.6, m: 2, fixed: false, len: 0 };
    }
    if (e.kind === 'npc') {
      if (e.bound || e.quest || e.storyNpc || e.cine) return null;
      const st = e.state;
      if (st === 'sit' || st === 'sleep' || st === 'tied' || st === 'downed' || st === 'hurt' || st === 'lassoed' || st === 'dead') return null;
      if (e.mounted) { const a = e.hAng === undefined ? e.ang : e.hAng; return { e, r: 5, m: 5, fixed: false, len: 11, c: Math.cos(a), s: Math.sin(a) }; }
      return { e, r: e.r || 3.6, m: st === 'static' ? 4 : e.role === 'child' ? 0.6 : 1, fixed: false, len: 0 };   // duran (tezgâh, nöbet) ağır: zorla itilir
    }
    if (e.kind === 'horse') {
      if (e.rider && e.rider !== P) return null;   // NPC'nin binili atı NPC'nin gövdesidir
      return { e, r: e.r || 5, m: 5, fixed: !!e.hitch && !e.rider, len: e.len || 11, c: Math.cos(e.ang), s: Math.sin(e.ang) };
    }
    if (e.kind === 'animal') {
      if (e.bound || e.state === 'lassoed' || e.state === 'tied' || (e.def && e.def.shape === 'snake') || (e.r || 0) < 2.4) return null;
      const D = e.def || {}, len = (D.len || 0) * 0.5;
      return { e, r: e.r, m: Math.max(0.25, ((D.len || 8) * (D.wid || 4)) / 50), fixed: false, len: len > e.r ? len : 0, c: Math.cos(e.ang), s: Math.sin(e.ang) };
    }
    return null;
  },
  /* gövdenin daireleri: uzun gövde ön ve arka, kısa gövde tek */
  bodyCircles(b, out) {
    const e = b.e;
    if (!b.len) { out[0] = e.x; out[1] = e.y; return 1; }
    const f = b.len * 0.45, r = b.len * 0.35;
    out[0] = e.x + b.c * f; out[1] = e.y + b.s * f;
    out[2] = e.x - b.c * r; out[3] = e.y - b.s * r;
    return 2;
  },
  /* gövdeyi (dx, dy) kadar it: duvara, ağaca, arabaya giremez. Binilen atı iterken oyuncu da gider */
  bodyPush(b, dx, dy) {
    if (b.fixed) return false;
    const e = b.e, nx = e.x + dx, ny = e.y + dy, W = this.world;
    if (W.blocked(nx, ny, b.r, e.canSwim) || (this.solidAt && this.solidAt(nx, ny, b.r, e))) return false;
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
    const ca = this._bca || (this._bca = new Float32Array(4)), cb = this._bcb || (this._bcb = new Float32Array(4));
    const K = 1 - Math.pow(1 - BODY.K, Math.min(4, dt * 60));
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
          // en derin örtüşen daire çifti
          const na = this.bodyCircles(A, ca), nb = this.bodyCircles(B, cb), rr = A.r + B.r;
          let best = 0, nx = 0, ny = 0;
          for (let p = 0; p < na; p++) for (let q = 0; q < nb; q++) {
            const dx = cb[q * 2] - ca[p * 2], dy = cb[q * 2 + 1] - ca[p * 2 + 1], d2 = dx * dx + dy * dy;
            if (d2 >= rr * rr) continue;
            const d = Math.sqrt(d2), ov = rr - d;
            if (ov <= best) continue;
            best = ov;
            if (d > 1e-4) { nx = dx / d; ny = dy / d; } else { const a = ((A.e.id * 7 + B.e.id * 13) % 16) / 16 * TAU; nx = Math.cos(a); ny = Math.sin(a); }
          }
          if (best <= 0) continue;
          const tot = best * K, wa = A.fixed ? 0 : B.fixed ? 1 : B.m / (A.m + B.m), wb = 1 - wa;
          const okA = wa > 0 && this.bodyPush(A, -nx * tot * wa, -ny * tot * wa);
          const okB = wb > 0 && this.bodyPush(B, nx * tot * wb, ny * tot * wb);
          // biri duvara dayandıysa itişin kalanını öbürü alır
          if (!okA && wa > 0 && !B.fixed) this.bodyPush(B, nx * tot * wa, ny * tot * wa);
          if (!okB && wb > 0 && !A.fixed) this.bodyPush(A, -nx * tot * wb, -ny * tot * wb);
        }
      }
    }
  },
  /* ilerleyemeyen yürüyen (NPC ya da hayvan): yürümek istediği yolun dörtte birini bile alamıyorsa (engele dayanıp
     kalmış ya da önünde ileri geri kayıp duruyor) kısa süre gövdelerin ve arabaların içinden geçebilir */
  bodyStuck(e, dt) {
    if (e === this.player || e.dead || e.ghostT > this.t) return;
    if (e.kind === 'npc' && e.stuck > BODY.STUCK) { e.ghostT = this.t + BODY.GHOST; e.stuck = 0; return; }
    const B = e._bd || (e._bd = { x: e.x, y: e.y, t: 0, want: 0 });
    const sp = e.kind === 'npc' ? (e.wT !== undefined && this.t - e.wT < 0.2 ? e.wspd || 0 : 0) : (e.spd || 0);
    if (sp > 8) {
      B.t += dt; B.want += sp * dt;
      if (B.t > BODY.STUCK) {
        if (B.want > 12 && Math.hypot(e.x - B.x, e.y - B.y) < B.want * 0.25) e.ghostT = this.t + BODY.GHOST;
        B.t = 0; B.want = 0; B.x = e.x; B.y = e.y;
      }
    } else { B.t = 0; B.want = 0; B.x = e.x; B.y = e.y; }
  },
};
