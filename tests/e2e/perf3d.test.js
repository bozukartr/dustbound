'use strict';
/* 3B akıcılık: nesne bloğu ve zemin penceresi karelere bölünerek kurulur (sonuç tek seferdekiyle aynı), zemin izi dokusu
   boşken yüklenmez, kasabaya girince yeni kasabalı ağları aynı karede topluca kurulmaz (kare başı süre bütçesi) */
module.exports = {
  name: '3B akıcılık: bölünen kurulum, iz dokusu, ağ bütçesi',
  timeout: 300000,
  async run(t) {
    const p = await t.newGame({ init: () => { window.__d3Soft = true; } });
    await p.evaluate(() => { G.settings.gfx = 2; G.settings.hyRes = 1; G.applySettings(); });
    await p.waitForFunction(() => D3.on3D() && D3.renderer && D3.stream.terr, null, { timeout: 60000 });
    const frames = (n) => p.evaluate((n) => new Promise(res => { const f0 = G.fno; const k = () => (G.fno - f0 >= n ? res() : requestAnimationFrame(k)); requestAnimationFrame(k); }), n);

    await t.step('nesne bloğu karo karo kurulunca tek seferdekiyle aynı (köşe sayısı, sınır kutusu, efekt listeleri)', async () => {
      const r = await p.evaluate(() => {
        const gl = D3.renderer.gl, W = G.world, P = G.player, out = [];
        // oyuncunun çevresinde nesnesi en çok olan blok
        let best = null;
        for (let by = -3; by <= 3; by++) for (let bx = -3; bx <= 3; bx++) {
          const tx = (Math.floor(P.x / 256) + bx) * 16, ty = (Math.floor(P.y / 256) + by) * 16;
          let n = 0; for (let y = ty; y < ty + 16; y++) for (let x = tx; x < tx + 16; x++) if (x >= 0 && y >= 0 && x < WW && y < WH && W.obj[y * WW + x]) n++;
          if (!best || n > best[2]) best = [tx, ty, n];
        }
        const [tx, ty] = best;
        const a = D3.objectsPart(gl, W, tx, ty, tx + 16, ty + 16);
        const job = D3.objectsBegin(gl, W, tx, ty, tx + 16, ty + 16);
        let steps = 0; while (!job.step(0)) steps++;   // süre hiç yok: her adımda tek karo
        const b = job.finish();
        const sum = (r) => r.mesh ? [r.mesh.count, ...r.mesh.bb.map(v => Math.round(v * 1000))] : [0];
        out.push(best[2], steps, JSON.stringify(sum(a)) === JSON.stringify(sum(b)), ['fires', 'leafy', 'herbs', 'arts', 'steam'].every(k => JSON.stringify(a[k]) === JSON.stringify(b[k])));
        if (a.mesh) a.mesh.dispose(); if (b.mesh) b.mesh.dispose();
        return out;
      });
      t.ok(r[0] > 0 && r[1] > 10, 'blok birçok adımda kuruldu', r);
      t.ok(r[2] && r[3], 'sonuç aynı', r);
    });

    await t.step('zemin penceresi satır satır kurulunca tek seferdekiyle aynı; yolda pencere arka planda yenilenir', async () => {
      const r = await p.evaluate(() => {
        const gl = D3.renderer.gl, W = G.world, P = G.player, tx = Math.floor(P.x / 16) - 128, ty = Math.floor(P.y / 16) - 128;
        // doku yüklemesi yakalanır: iki kurulumun baytları karşılaştırılır
        const up = D3.renderer.tileTexture, got = [];
        D3.renderer.tileTexture = function (bytes, w, h) { got.push(bytes.slice()); return up.call(this, bytes, w, h); };
        const a = D3.terrainPart(gl, W, tx, ty, 256, 256);
        const job = D3.terrainBegin(gl, W, tx, ty, 256, 256);
        let steps = 0; while (!job.step(0)) steps++;
        const b = job.finish();
        D3.renderer.tileTexture = up;
        const same = got.length === 2 && got[0].length === got[1].length && got[0].every((v, i) => v === got[1][i]);
        a.mesh.dispose(); gl.deleteTexture(a.tex); b.mesh.dispose(); gl.deleteTexture(b.tex);
        return { steps, same };
      });
      t.ok(r.steps >= 200 && r.same, 'satır satır, aynı doku', r);
      // 50 karo öteye: sert sınırın (64) altında, yumuşak sınırın (40) üstünde → yeni pencere birkaç karede gelir
      const s = await p.evaluate(() => { window.__T0 = D3.stream.terr; const P = G.player; TH.goto(P.x + 50 * 16, P.y); return !!D3.stream.terr; });
      await frames(2);
      const mid = await p.evaluate(() => ({ same: D3.stream.terr === __T0, job: !!D3.stream.terrJob }));
      await p.waitForFunction(() => D3.stream.terr !== __T0, null, { timeout: 30000 });
      t.ok(s && mid.same && mid.job, 'yeni pencere arka planda kuruluyor, eskisi görünür', mid);
    });

    await t.step('zemin izi dokusu: iz yokken yüklenmez, iz düşünce yüklenir', async () => {
      const r = await p.evaluate(async () => {
        const fr = (n) => new Promise(res => { const f0 = G.fno; const k = () => (G.fno - f0 >= n ? res() : requestAnimationFrame(k)); requestAnimationFrame(k); });
        const R = D3.renderer, up = R.decalUpload; let n = 0;
        R.decalUpload = function (cv) { n++; return up.call(this, cv); };
        FX.tracks.length = 0; FX.snowTracks.length = 0; FX.ripples.length = 0; Juice.decals.length = 0; Juice.hats.length = 0; Juice.wet = 0;
        await fr(4); const n0 = n;
        await fr(10); const empty = n - n0;
        const P = G.player; FX.tracks.push({ x: P.x + 4, y: P.y + 4, life: 20, c: '96,70,40', kind: 'foot' });
        await fr(4); const withTrack = n - n0 - empty;
        R.decalUpload = up;
        return { empty, withTrack };
      });
      t.eq(r.empty, 0, 'iz yokken yükleme yok');
      t.ok(r.withTrack >= 1, 'iz düşünce yüklendi', r);
    });

    await t.step('yeni kasabalı ağları karelere yayılır: bir karede topluca kurulmaz, hepsi birkaç karede görünür', async () => {
      const r = await p.evaluate(async () => {
        const fr = () => new Promise(res => requestAnimationFrame(() => res()));
        const P = G.player, S = D3.state, made = [];
        for (let i = 0; i < 10; i++) {
          const n = new NPC(P.x + 30 + (i % 5) * 18, P.y + 20 + Math.floor(i / 5) * 20, 'traveler', {});
          n.look = Object.assign({}, n.look, { shirt: '#' + (0x102030 + i * 0x0a1b2c).toString(16).slice(-6), coat: '#' + (0x405060 + i * 0x1c2b0a).toString(16).slice(-6) });
          n.update = () => {};   // yerinde dursun
          G.addEnt(n);
        }
        let prev = S.meshes.size, maxStep = 0;
        for (let k = 0; k < 40; k++) { await fr(); const d = S.meshes.size - prev; prev = S.meshes.size; maxStep = Math.max(maxStep, d); made.push(d); }
        return { maxStep, total: made.reduce((a, b) => a + b, 0), made: made.join(',') };
      });
      t.ok(r.total >= 10, 'on yeni kasabalının ağı kuruldu', r);
      t.ok(r.maxStep <= 4, 'bir karede en çok birkaç ağ', r);
    });
  },
};
