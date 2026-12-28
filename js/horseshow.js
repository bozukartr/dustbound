'use strict';
/* ==========================================================
   FRONTIER'S END — at alışverişi: at karşında
   Ahırda "At Satın Al" kâğıt değil sahnedir: kamera ahırın içine iner, seçilen at bölmesinden çıkmış önünde durur; solda liste,
   altında adı ve gücü. Satır değişince at değişir. Sahne film motoruyla (js/film.js, o.menu) ama en küçük hâliyle çizilir:
   yalnız ahırın içi, dokuz at. Ahırın menüsü açıkken arka planda hazırlanır (HorseShow.warm), tıklayınca beklenmez.
   3B açılamıyorsa aynı liste evrak sayfasında durur (js/evrak.js).
   ========================================================== */
const HorseShow = (() => {
  let sel = 0, pickT = 0;
  const cl = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), ease = (k) => { k = cl(k); return k * k * (3 - 2 * k); };
  Film.add('atsat', (S, o) => {
    const b = o.b, X = b.x * 16, Y = b.y * 16, H = [X + b.w * 8 - 2, Y + 50], wall = (b.y + b.h - 1) * 16 - 1, hour = ((o.h % 24) + 24) % 24;
    S.menu = true; S.enter = S.exit = 'game'; S.at = [X + b.w * 8, Y + b.h * 8]; S.radius = 230; S.inB = b; S.hour = S.endHour = hour; S.look = Object.assign(Film.lightAt(hour, b), { motes: 0 });
    // atlar: yalnız seçilen yerindedir, ötekiler sahnenin dışında bekler (ağları hazır)
    o.L.forEach((q, i) => {
      const h = S.horse(q.look, H[0], H[1], Math.PI + 0.24, (a) => { a.x = H[0]; a.y = i === sel ? H[1] : H[1] - 5000; }); h.saddle = false; h.y -= i === sel ? 0 : 5000;
    });
    S.light(H[0] - 14, H[1] + 34, 36, { r: 160, c: [1.0, 0.87, 0.68], k: 1.05, flick: 0 }); S.light(X + b.w * 16 - 40, Y + 42, 30, { r: 120, c: [1.0, 0.70, 0.40], k: 0.7 });
    // kamera duvarın dışından, uzun mercekle bakar; duvar ve öndeki eşya yakın kırpma düzleminin gerisinde kalır. At ekranın sağında:
    // sol taraf listenin. Seçim değişince kamera hafifçe yerine süzülür
    S.shot(1e9, (t) => {
      const a = innerWidth / innerHeight, d = 92, near = H[1] + d - wall + 2, k = 1 - ease((t - pickT) / 0.9), wide = 104 / Math.min(1, Math.max(0.8, a / 1.7)), hf = wide / 2 / d, ox = wide * 0.155;
      return { eye: [H[0] + 3 + 5 * k, 21, H[1] + d], at: [H[0] - ox + 1.5 * k, 14.2, H[1]], near, far: 900, fov: 2 * Math.atan(hf / a) * 180 / Math.PI * (1 + 0.035 * k), hand: 0.35, shR: 120, look: { dof: 0.18, focus: d } };
    });
  });
  const key = (b) => `${b.id}:${Math.floor(G.day / 7)}:${G.hsold ? G.hsold.s.length : 0}`, opt = (b) => ({ b, h: G.hour, L: G.horseStock(b), menu: true });
  return {
    can: (b) => !!b && b.type === 'stable' && G.insideB === b && !Film.on && !Film.handing && D3.want3D() && Film.can(),
    /* ahır menüsü açıkken her çağrıda biraz iş (Film.warm); sahne ve atlar hazır olunca oyun da kaydedilir: film açılırken beklenmez */
    warm(b) { if (!this.can(b)) return true; if (!this._o || this._o.k !== key(b)) this._o = { k: key(b), o: opt(b) }; if (!Film.warm('atsat', this._o.o, 8, key(b))) return false; if (this._o.o.saved === undefined) { this._o.o.saved = true; try { G.saveGame(true); } catch (e) { console.warn(e); } } return true; },
    open(b) { if (!this.can(b)) return false; sel = Math.max(0, G.horseStock(b).findIndex(q => !q.sold)); pickT = 0; const w = this._o && this._o.k === key(b) ? this._o.o : opt(b); this._o = null; this.on = true; Film.play('atsat', w).then(() => { this.on = false; }); return Film.on; },
    pick(i) { if (i === sel) return; sel = i; const S = Film.cur; if (S && S.menu && S.phase === 'play') { pickT = S.t; S.blend(0.32); } },
    get sel() { return sel; }, close() { Film.finish(); },
  };
})();
