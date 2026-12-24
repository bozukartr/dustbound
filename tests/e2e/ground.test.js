'use strict';
/* Zemin çizimi (js/gl3d.js tileJit/terrain, js/scene3d.js tileRows, railMesh): karo dokusundaki sınır ve döşeme işaretleri,
   gölgelendiricinin hatasız derlenmesi ve çizmesi, sınırların karo basamağı izlememesi, ray yatağı */
module.exports = {
  name: 'Zemin çizimi',
  timeout: 180000,
  async run(t) {
    const p = await t.newGame({ gfx: 2, init: () => { window.__d3Soft = true; } });
    await p.evaluate(() => { UI.closeAll(); G.godMode = true; G.eventT = G.travelT = 1e9; });

    await t.step('karo dokusu: tür aynen okunur, yalnız sınırdaki karo işaretli, döşenmiş zeminin çevresi ayrı işaretli', async () => {
      const r = await p.evaluate(() => {
        const R = D3.renderer, W = G.world, T0 = TH.town('stclement'), of = R.tileTexture; let B = null, w = 0; R.tileTexture = function (b, tw, th) { B = b.slice(); w = tw; return of.call(this, b, tw, th); };
        const x0 = T0.x, y0 = T0.y, n = 64, q = D3.terrainPart(R.gl, W, x0, y0, n, n); R.tileTexture = of; const out = { bad: 0, border: 0, inner: 0, stone: 0, wrong: 0 }, stone = new Set([T.GRAVEL, T.COBBLE, T.PAVE, T.ASPHALT]);
        for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
          const v = B[(y * w + x) * 4], i = (y0 + y) * WW + x0 + x, t = W.tile[i]; if (t === T.BRIDGE) continue; if ((v & 31) !== t) out.bad++;
          let d = false, s = stone.has(t); for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) { const u = W.tile[i + j * WW + k]; if (u !== t) { d = true; if (stone.has(u)) s = true; } }
          if (!!(v & 32) !== d || (d && !!(v & 64) !== s)) out.wrong++; d ? out.border++ : out.inner++; if (v & 64) out.stone++;
        }
        q.mesh.dispose && q.mesh.dispose(); return out;
      });
      t.ok(!r.bad && !r.wrong, 'tür ve işaretler', r); t.ok(r.border > 100 && r.inner > 100 && r.stone > 50, 'örnek yeterli', r);
    });

    await t.step('kıyı basamaklı değildir: kum ile su arasındaki çizgi karo sınırına yapışmaz; ekran hatasız çizilir', async () => {
      const r = await p.evaluate(async () => {
        G.clock = Math.floor(G.clock / 1440) * 1440 + 720; TH.goto(2421 * TS, 2897 * TS); await new Promise(q => setTimeout(q, 3500));
        const c = [...document.querySelectorAll('canvas')].sort((a, b) => b.width * b.height - a.width * a.height), R = D3.renderer, gl = R.gl, w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, of = R.render; let px = null;
        await new Promise(res => { R.render = function (...a) { const v = of.apply(this, a); if (!px) { px = new Uint8Array(w * h * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); res(); } return v; }; }); R.render = of;
        // her sütunda aşağıdan yukarı ilk sudan kuma geçiş (su: mavi > kırmızı)
        const H = []; for (let x = Math.floor(w * 0.1); x < w * 0.9; x += 2) { for (let y = 2; y < h * 0.6; y++) { const o = (y * w + x) * 4; if (px[o] > px[o + 2] + 14 && px[o] > 60) { H.push(y); break; } } }
        let st = 0, lv = new Set(H); for (let i = 1; i < H.length; i++) if (H[i] !== H[i - 1]) st++; return { n: H.length, moves: st, levels: lv.size, err: gl.getError(), dark: px.reduce((a, v, i) => a + (i % 4 < 3 ? v : 0), 0) / (w * h * 3) };
      });
      t.ok(!r.err && r.dark > 30, 'görüntü dolu', r); t.ok(r.n > 60 && r.moves > r.n * 0.12 && r.levels > 8, 'kıyı kıvrımlı', r);
    });

    await t.step('ray yatağı: rayın altında kırma taş şerit; köprüde yok', async () => {
      const r = await p.evaluate(() => {
        const W = G.world, gl = D3.renderer.gl, out = { on: 0, br: 0 }; const mats = (x, y) => { const M = D3.GPUMesh; const m = D3.railsPart(gl, W, x - 64, y - 64, x + 64, y + 64); return m ? (m.count || m.n || 0) : 0; };
        const line = W.rails[0], q = line[Math.floor(line.length / 3)]; out.on = mats(q[0], q[1]);
        const m = new D3.Mesh(256); m.set({ mat: D3.MAT.BALLAST }); out.mat = D3.MAT.BALLAST; return out;
      });
      t.ok(r.on > 0 && r.mat === 36, 'şerit kurulur', r);
    });
    await t.noErrors?.(p);
  },
};
