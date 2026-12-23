'use strict';
module.exports = {
  name: '3B kalabalıkta karakter ağları ve ekran dışı gölgeler',
  async run(t) {
    const p = await t.page({ init: () => { window.__d3Soft = true; } });
    await t.step('indeksli kasabalı aynı köşeleri aynı sırada çizer ve daha az bellek kullanır', async () => {
      const r = await p.evaluate(() => {
        const R = window.crowdRenderer = new D3.Renderer(), gl = R.gl;
        const m = D3.buildHuman({ skin: '#fed', coat: '#899', shirt: '#abc', pants: '#456', outfit: 'poncho' }, true);
        const g = new D3.GPUMesh(gl, m, gl.TRIANGLES, true);
        gl.bindVertexArray(g.vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, g.buf);
        const v = new Uint8Array(gl.getBufferParameter(gl.ARRAY_BUFFER, gl.BUFFER_SIZE));
        const ix = new Uint16Array(m.count);
        gl.getBufferSubData(gl.ARRAY_BUFFER, 0, v);
        gl.getBufferSubData(gl.ELEMENT_ARRAY_BUFFER, 0, ix);
        const same = m.bytes().every((b, i) => v[ix[i >> 5] * 32 + (i & 31)] === b);
        gl.bindVertexArray(null);
        g.dispose();
        return { same, original: m.count * 32, packed: v.byteLength + ix.byteLength, freed: !gl.isBuffer(g.ibo), err: gl.getError() };
      });
      t.ok(r.same && r.freed && !r.err, 'köşeler bayt bayt aynı, ek tampon bırakıldı', r);
      t.ok(r.packed < r.original / 2, 'ağ yarıdan küçük', r);
    });

    await t.step('yalnız gölgesi görünen, uzak ve bir kemiği ekranda kalan modeller ayrılır', async () => {
      const r = await p.evaluate(() => {
        const R = window.crowdRenderer, gl = R.gl, calls = [];
        const model = (name, x, bone = 0) => {
          const m = new D3.Mesh(64);
          m.set({ bone });
          m.box(x, 20, 0, 2, 20, 2, [1, 1, 1]);
          const mesh = new D3.GPUMesh(gl, m);
          const draw = mesh.draw.bind(mesh);
          mesh.draw = () => { calls.push(name); draw(); };
          return mesh;
        };
        const parts = [{ mesh: model('ev', 90) }, { mesh: model('uzak', -90) }];
        const scene = { parts, tiles: { tex: R.tileTexture(new Uint8Array(4), 1, 1), rect: [0, 0, 1, 1] }, pal: D3.palette() };
        const cam = { c: 1, s: 0, st: 0.6, ct: 0.8, cx: 0, cz: 0, zc: 0, u: 0, w: 0 };
        const view = { cam, ds: 1, lw: 128, lh: 96, shadows: 2 };
        const white = [1, 1, 1];
        const env = { sunDir: [1, 1, 0], sunK: 1, sunCol: white, sky: white, ground: white, ambK: 1, nightMul: 1 };
        const actor = (name, x) => {
          const bones = new Float32Array(24 * 16);
          bones.set(D3.M4.translate(x, 0, 0), 3 * 16);
          return { mesh: model(name, 0, 3), bones };
        };
        const actors = [actor('yakın', 0), actor('gölge', 90), actor('uzak', -90)];
        const render = () => { R.render(scene, view, actors, [], env, 0); return calls.splice(0); };
        const day = render();
        env.sunDir = [-1, 1, 0];
        const evening = render();
        // düşük gölge: duran nesnelerin gölgesi önbellekte (kutudaki hepsi bir kez), sonraki karede yalnız canlılar çizilir
        view.shadows = 1;
        const first = render(), kept = render();
        parts[0].cut = true; const cut = render(); parts[0].cut = false;
        env.sunDir = [-1, 1.2, 0]; const sun = render();
        view.shadows = 0;
        const off = render();
        for (const a of [...parts, ...actors]) a.mesh.dispose();
        gl.deleteTexture(scene.tiles.tex);
        return { day, evening, first, kept, cut, sun, off, err: gl.getError() };
      });
      t.eq(r.day, ['ev', 'yakın', 'gölge', 'yakın'], 'ışık sağdan');
      t.eq(r.evening, ['uzak', 'yakın', 'uzak', 'yakın'], 'ışık soldan');
      t.eq(r.first, ['ev', 'uzak', 'yakın', 'uzak', 'yakın'], 'düşük gölgede ilk kare: kutudaki duran nesneler ve gölgesi görünen canlılar');
      t.eq(r.kept, ['yakın', 'uzak', 'yakın'], 'sonraki kare: duranların gölgesi önbellekten');
      t.eq(r.cut, r.first, 'bina kesiti değişince yeniden çizilir');
      t.eq(r.sun.slice(0, 2), ['ev', 'uzak'], 'güneş kayınca yeniden çizilir');
      t.eq(r.off, ['yakın'], 'gölge kapalı');
      t.eq(r.err, 0, 'WebGL hatası yok');
    });
  },
};
