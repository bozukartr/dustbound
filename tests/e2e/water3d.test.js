'use strict';
/* Küçük sabit bir kıyı: kara, su ve aralarına uzanan bir köprü. Tam dünyayı üretmeden
   gerçek WebGL2 çizicisiyle çıktı ızgarası, zaman, ışık ve kamera birlikte sınanır. */
module.exports = {
  name: '3B su yüzeyi',
  async run(t) {
    const p = await t.page({ init: () => { window.__d3Soft = true; } });
    const r = await p.evaluate(() => {
      const R = D3.renderer = new D3.Renderer(), gl = R.gl;
      const tile = new Uint8Array(WW * 32);
      for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
        tile[y * WW + x] = y === 16 && x >= 16 && x < 19 ? T.BRIDGE : x < 16 ? T.SAND : x < 18 ? T.WATER : T.DEEP;
      }
      const part = D3.terrainPart(gl, { tile }, 0, 0, 32, 32);
      const scene = { parts: [part], tiles: part, pal: D3.palette() };
      const st = Math.sin(38 * Math.PI / 180);
      const cam = { c: 1, s: 0, st, ct: Math.sqrt(1 - st * st), cx: 256, cz: 256, u: 256, w: 256 * st, zc: 256 };
      const view = { lw: 256, lh: 128, ds: 2, water: true, waterScale: 2, cam };
      const env = { soft: 0, sunDir: [0.3, 0.9, 0.3], sunK: 0.56, ambK: 0.34, sunCol: [1, 0.93, 0.8], sky: [0.84, 0.87, 0.95], ground: [0.92, 0.82, 0.66], nightMul: 1, waterSun: 1, chop: 0.2 };
      const draw = t => {
        R.render(scene, view, [], [], env, t);
        const pix = new Uint8Array(R.cv.width * R.cv.height * 4);
        gl.readPixels(0, 0, R.cv.width, R.cv.height, gl.RGBA, gl.UNSIGNED_BYTE, pix);
        return pix;
      };
      const a = draw(10), size = [R.cv.width, R.cv.height, R.lowW, R.lowH], b = draw(10.5);
      const diff = (a, b, x0, y0, x1, y1, shift) => {
        let n = 0;
        for (let y = y0; y < y1; y += 2) for (let x = x0; x < x1; x += 2) {
          const i = (y * 512 + x) * 4;
          if (Math.abs(a[i + 1] - b[i + 1 + shift * 4]) > 1) n++;
        }
        return n;
      };
      const land = diff(a, a, 0, 0, 220, 256, 1), sea = diff(a, a, 300, 130, 512, 256, 1);
      const motion = diff(a, b, 300, 130, 512, 256, 0), bridge = diff(a, b, 262, 94, 434, 120, 0);
      cam.u += 2;
      const move = diff(a, draw(10), 300, 130, 512, 256, -8);
      cam.u -= 2;
      env.chop = 1;
      const wind = diff(a, draw(10), 300, 130, 512, 256, 0);
      // 90° dönünce deniz sağdan ekranın altına gelir. Ters dönüş hatası kuru karayı okutur.
      Object.assign(cam, { c: 0, s: 1, u: -256 });
      const rotated = draw(10);
      let blue = 0;
      for (let y = 0; y < 48; y += 2) for (let x = 0; x < 160; x += 2) {
        const i = (y * 512 + x) * 4;
        if (rotated[i + 2] > rotated[i] + 12) blue++;
      }
      env.sunK = 0; env.nightMul = 0.5; env.waterSun = 0; env.soft = 1;
      const night = draw(10);
      let peak = 0;
      for (let i = 1; i < night.length; i += 4) peak = Math.max(peak, night[i]);
      view.waterScale = 1; view.ds = 1; view.lw /= 2; view.lh /= 2;
      draw(10);
      return { size, land, sea, motion, bridge, move, wind, blue, peak, half: [R.cv.width, R.cv.height], error: gl.getError() };
    });
    await t.step('suda 4×4 bağımsız örnek, karada 2×2 ve yarımda 1×1', async () => {
      t.eq(r.size, [512, 256, 256, 128], 'çıktı ve G-tamponu');
      t.ok(r.land === 0 && r.sea > 200, 'yalnız su alt pikselleri değişiyor', r);
      t.eq(r.half, [128, 64], 'yarım çözünürlük');
    });
    await t.step('dalga hareketi, köprü, rüzgâr ve sabit dünya koordinatları', async () => {
      t.ok(r.motion > 1000 && r.wind > 300 && r.bridge === 0, 'hareket su ile sınırlı', r);
      t.ok(r.blue > 1200, 'dönen kamerada deniz yine doğru konumda', r);
      t.ok(r.move < 50, 'kamera kayınca aynı su noktası aynı renkte', r);
    });
    await t.step('gece ve kenar yumuşatma', async () => {
      t.ok(r.peak > 10 && r.peak < 145, 'gece beyaz pırıltı yok', r);
      t.eq(r.error, 0, 'WebGL hatası yok');
    });
  },
};
