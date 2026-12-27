'use strict';
/* Telefonda uzaklaşan harita: bölgeler Safari'nin çizim sırasında da kendi yerinde; ekrandaki bölgeler birden gelir; orta
   yakınlıkta ara boy parçalar; silinen resim yeniden kurulur; traversler ayrı ayrı görünür */
module.exports = {
  name: 'Haritayı uzaklaştırma (telefon)',
  timeout: 120000,
  async run(t) {
    const p = await t.newGame({ touch: true, dpr: 3, viewport: { width: 926, height: 428 } });
    await p.evaluate(() => { UI.closeAll(); G.reveal.fill(1); G.rebuildFog(); window.kosu = (j) => { let r; do r = j.next(); while (!r.done); return r.value; }; });

    await t.step('Safari sırası: bekleyen çizimler sonraya kalsa da her bölge kendi yerinde (Harlow yerinde komşu arazi yok)', async () => {
      const r = await p.evaluate(() => {
        const W = G.world, A = CanvasRenderingContext2D.prototype, D = A.drawImage, R = A.getImageData, q = []; const bosalt = () => { while (q.length) q.shift()(); };
        // genel resme yapılan drawImage bekler, putImageData beklemez; okuma bekleyenleri çizdirir
        A.drawImage = function (s, ...a) { if (this.canvas === W.mapCanvas && s instanceof HTMLCanvasElement) { q.push(() => D.call(this, s, ...a)); return; } return D.call(this, s, ...a); };
        A.getImageData = function (...a) { bosalt(); return R.apply(this, a); };
        const P = G.player; W.mapCanvas = null; W.buildMapImage(true); W.mapNear(4, P.x / TS, P.y / TS); while (W._mapQ) W.mapFill(1000, P.x / TS, P.y / TS, true); bosalt(); A.drawImage = D; A.getImageData = R;
        const k = W.mapK, g = W.mapCanvas.getContext('2d'), h = W.towns.find(q => q.n === 'Harlow'), o = { k, kotu: 0 };
        for (const [x, y] of [[Math.floor(h.cx / TS / 256), Math.floor(h.cy / TS / 256)], [5, 4], [2, 7], [9, 6], [0, 0], [11, 11]]) {
          const a = g.getImageData(x * 256 * k, y * 256 * k, 256 * k, 256 * k).data, b = kosu(W.mapHalf(x * 256, y * 256, 256, 256)).data; let f = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 12) f++; if (f > a.length / 4 * 0.002) o.kotu++;
        }
        return o;
      });
      t.eq([r.k, r.kotu], [0.5, 0], 'bölgeler yerinde');
    });

    await t.step('yarım boy resim, tam boy resmin küçültülmüşüyle aynı görünür; taslak da aynı renktedir', async () => {
      const r = await p.evaluate(() => {
        const W = G.world, c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d', { willReadFrequently: true }), o = { yarim: 0, taslak: 0 };
        const ort = (a, b) => { let s = 0; for (let i = 0; i < a.length; i += 4) s += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]); return s / (a.length / 4) / 3; }, renk = (a) => { const m = [0, 0, 0]; for (let i = 0; i < a.length; i += 4) for (let q = 0; q < 3; q++) m[q] += a[i + q]; return m.map(v => v / (a.length / 4)); };
        const eski = W.mapCanvas; W.mapCanvas = makeCanvas(1536, 1536); W.mapDraft(); const T = W.mapCanvas.getContext('2d'); W.mapCanvas = eski;
        for (const [x, y] of [[6, 4], [2, 7], [9, 6], [7, 2]]) {
          const f = kosu(W.mapRegion(x * 256, y * 256, 256, 256, 1)), s = makeCanvas(256, 256); s.getContext('2d').putImageData(f, 0, 0); g.imageSmoothingEnabled = true; g.drawImage(s, 0, 0, 128, 128); const a = g.getImageData(0, 0, 128, 128).data;
          o.yarim = Math.max(o.yarim, ort(a, kosu(W.mapHalf(x * 256, y * 256, 256, 256)).data)); const u = renk(a), v = renk(T.getImageData(x * 128, y * 128, 128, 128).data); o.taslak = Math.max(o.taslak, Math.abs(u[0] - v[0]), Math.abs(u[1] - v[1]), Math.abs(u[2] - v[2]));
        }
        return o;
      });
      t.ok(r.yarim < 6, 'yarım boy aynı', r); t.ok(r.taslak < 9, 'taslağın rengi', r);
    });

    await t.step('uzaklaşınca ekrandaki bölgeler hep birlikte gelir: kaba taslağın içinde ayrıntılı yamalar görünmez', async () => {
      const r = await p.evaluate(async () => {
        const W = G.world, M = UI.map, o = {}; UI.closeAll(); UI.openMap(); M.zoom = 0.3; W.mapCanvas = null; W.buildMapImage(true);
        const view = () => [M.cx - innerWidth / 2 / M.zoom, M.cy - innerHeight / 2 / M.zoom, M.cx + innerWidth / 2 / M.zoom, M.cy + innerHeight / 2 / M.zoom], put = W.mapPut, gor = (x, y) => { const v = view(); return x < v[2] && x + 256 > v[0] && y < v[3] && y + 256 > v[1]; };
        o.say = 0; W.mapPut = function (img, x, y) { if (gor(x, y)) { o.say++; if (o.kalan === undefined) o.kalan = [...W._mapQ.left].filter(k => gor((k % 64) * 256, (k >> 6) * 256)).length; } return put.call(this, img, x, y); };
        const t0 = performance.now(); while (W._mapQ && performance.now() - t0 < 30000) await new Promise(q => setTimeout(q, 40)); delete W.mapPut; o.bitti = !W._mapQ; return o;
      });
      t.ok(r.bitti && r.say > 40 && r.kalan === 0, 'görünen bölgeler birlikte', r);
    });

    await t.step('orta yakınlıkta ara boy parçalar, yakında tam boy; parça bellekte sınırlı kalır', async () => {
      const bak = (z) => p.evaluate(async (z) => {
        const W = G.world; W._mapD = null; UI.map.zoom = z; UI.map.cx = G.player.x / TS; UI.map.cy = G.player.y / TS; await new Promise(q => setTimeout(q, 300)); const t0 = performance.now(); while (W._mapD && W._mapD.jobs.size && performance.now() - t0 < 30000) await new Promise(q => setTimeout(q, 40));
        const L = W._mapD ? [...W._mapD.tiles.entries()] : []; return { n: L.length, orta: L.filter(([k]) => k >= 4096).length, en: L.map(([, c]) => c.width)[0] || 0 };
      }, z);
      const a = await bak(0.69), b = await bak(0.9), c = await bak(0.3);
      t.ok(a.n > 10 && a.orta === a.n && a.en === 256, 'orta yakınlık', a); t.ok(b.n > 8 && b.orta === 0 && b.en === 512, 'yakın', b); t.eq(c.n, 0, 'uzakta yalnız genel resim');
    });

    await t.step('demiryolu traversleri düz uçlu (hat kalın siyah çizgiye dönmez); arka planda silinen resim yeniden kurulur', async () => {
      const r = await p.evaluate(async () => {
        const W = G.world, o = { uc: new Set() }, A = CanvasRenderingContext2D.prototype, S = A.stroke; A.stroke = function (...a) { const d = this.getLineDash(); if (d.length === 2 && Math.abs(d[0] - 1.2) < 0.01) o.uc.add(this.lineCap); return S.apply(this, a); };
        UI.map.zoom = 0.4; UI.mapDirty = true; await new Promise(q => setTimeout(q, 300)); A.stroke = S; o.uc = [...o.uc];
        o.saglam = W.mapAlive(); UI.closeAll(); const c = W.mapCanvas; c.getContext('2d').clearRect(0, 0, c.width, c.height); UI.openMap(); o.yeni = W.mapCanvas !== c && !!W._mapQ; const d = W.mapCanvas.getContext('2d').getImageData(700, 700, 1, 1).data; o.dolu = d[3]; UI.closeAll(); return o;
      });
      t.eq(r.uc, ['butt'], 'travers uçları'); t.ok(r.saglam && r.yeni && r.dolu === 255, 'silinen resim', r);
    });
  },
};
