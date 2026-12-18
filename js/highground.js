'use strict';
/* ==========================================================
   FRONTIER'S END — yüksek zemin (G nesnesine eklenir)
   - Yükseltisi (js/world.js kabartma) hedefinkinden fazla olan atıcının
     isabeti ve menzili artar; aşağıdan yukarı ateş edeninki azalır.
     Oyuncu, haydutlar, kanun adamları, korumalar ve savunan NPC'ler
     (js/npcfeud.js) aynı kurala uyar. HG.DH yükselti farkında üstünlük
     tamdır.
   - Haydutlar pusu kurarken yakındaki en yüksek yerleri seçer; çatışmada
     siper ararken yüksek olanı yeğler, yanlarken yokuş yukarı kayar.
   - Nişan alırken yüksek zemindeysen nişangâhın yanında altın bir ok
     (▲) görünür, aşağıdaysan kırmızı ok (▼); dağılım çizgileri de buna
     göre daralır ya da açılır.
   ========================================================== */

const HG = {
  DH: 30,                       // üstünlüğün tam olduğu yükselti farkı (kabartma birimi; dik yamaçta ~200 px yol)
  SPREAD: [0.4, 0.35],          // dağılım: yukarıdan en çok %40 dar, aşağıdan en çok %35 geniş
  RANGE: [0.25, 0.12],          // menzil: yukarıdan en çok %25 uzun, aşağıdan en çok %12 kısa
  NPC_ACC: [0.025, 0.03],       // NPC atışında sapma açısına ek (radyan): yukarıdan eksi, aşağıdan artı
  COVER: 3,                     // siper puanında yükselti farkının ağırlığı (birim başına px)
  MARK: 0.35,                   // nişangâh işaretinin göründüğü üstünlük
};

const HighGround = {
  elevAt(x, y) { return typeof D3 !== 'undefined' && D3.on3D?.() ? this.world.groundZ(x, y) : this.world.reliefPt(x, y, this._hgp || (this._hgp = new Float32Array(3)))[0]; },
  /* a'nın b'ye göre yükseklik üstünlüğü (-1..1); bina içinde yok */
  hgK(a, b) {
    if (!a || !b || !this.world) return 0;
    const W = this.world;
    if (W.indoorPx(a.x, a.y) || W.indoorPx(b.x, b.y)) return 0;
    return clamp((this.elevAt(a.x, a.y) - this.elevAt(b.x, b.y)) / HG.DH, -1, 1);
  },
  hgSpreadMul(k) { return k > 0 ? 1 - HG.SPREAD[0] * k : 1 - HG.SPREAD[1] * k; },
  hgRangeK(k) { return 1 + (k > 0 ? HG.RANGE[0] : HG.RANGE[1]) * k; },
  /* NPC atışı: sapma açısına ek ve menzil çarpanı */
  hgSpread(a, b) { const k = this.hgK(a, b); return k > 0 ? -HG.NPC_ACC[0] * k : -HG.NPC_ACC[1] * k; },
  hgRange(a, b) { return this.hgRangeK(this.hgK(a, b)); },
  /* oyuncunun nişanı: nişan noktasına göre üstünlük */
  hgAim(P, d) {
    const sa = P.shotAng ? P.shotAng() : P.ang, r = clamp(d || P.aimDist || 140, 50, 700);
    return this.hgK(P, { x: P.x + Math.cos(sa) * r, y: P.y + Math.sin(sa) * r });
  },
  /* (x, y) çevresinde (r0-r1 px) açık ve en yüksek nokta: pusu yeri */
  highSpot(x, y, r0, r1, n = 12) {
    let best = null, be = -1;
    for (let k = 0; k < n; k++) {
      const p = this.findSpawnPos(x, y, r0, r1);
      if (!p) continue;
      const e = this.elevAt(p[0], p[1]);
      if (e > be) { be = e; best = p; }
    }
    return best;
  },
  /* yokuş yukarı birim yön (düzlükte null) */
  uphill(x, y) {
    const R = this.world.reliefPt(x, y, this._hgu || (this._hgu = new Float32Array(3))), m = Math.hypot(R[1], R[2]);
    return m > 0.02 ? [R[1] / m, R[2] / m] : null;
  },
  /* nişangâhın yanındaki üstünlük oku: yukarıdan altın ▲, aşağıdan kırmızı ▼ (2D ve 3B ortak) */
  hgMark(ctx, rx, ry, sp, k) {
    if (Math.abs(k) < HG.MARK) return;
    const x = rx + sp + 5, y = ry - 1, up = k > 0;
    ctx.fillStyle = 'rgba(20,12,8,0.5)';
    ctx.beginPath(); if (up) { ctx.moveTo(x - 3, y + 2.6); ctx.lineTo(x + 3, y + 2.6); ctx.lineTo(x, y - 2.6); } else { ctx.moveTo(x - 3, y - 2.6); ctx.lineTo(x + 3, y - 2.6); ctx.lineTo(x, y + 2.6); } ctx.fill();
    ctx.fillStyle = up ? '#f0c850' : '#ff5a40';
    ctx.beginPath(); if (up) { ctx.moveTo(x - 2, y + 1.8); ctx.lineTo(x + 2, y + 1.8); ctx.lineTo(x, y - 1.8); } else { ctx.moveTo(x - 2, y - 1.8); ctx.lineTo(x + 2, y - 1.8); ctx.lineTo(x, y + 1.8); } ctx.fill();
  },
};
