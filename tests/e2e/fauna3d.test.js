'use strict';
module.exports = {
  name: '3B hayvan anatomisi ve hareketleri',
  timeout: 180000,
  async run(t) {
    const p = await t.page({ viewport: { width: 800, height: 560 } });
    await t.step('Tüm türlerde ve efsanelerde kemikler, hareket ve yüzme', async () => {
      const problems = await p.evaluate(() => {
        const errors = [], I = D3.M4.ident();
        function check(name, mesh, sk, poses) {
          if (sk.n > 24 || !mesh.count || !mesh.bb.every(Number.isFinite)) errors.push(name + ': sınırlar');
          const used = new Set();
          for (let i = 0; i < mesh.count; i++) {
            used.add(mesh.u8[i * 32 + 28]);
            for (let j = 0; j < 6; j++) if (!Number.isFinite(mesh.f32[i * 8 + j])) throw Error(name + ': köşe/normal');
          }
          if ([...used].some(i => i >= sk.n)) errors.push(name + ': kemik');
          const states = poses.map(pose => {
            const B = new Float32Array(24 * 16);
            D3.skelPose(sk, pose, I, B);
            if (!B.every(Number.isFinite)) errors.push(name + ': poz');
            return B;
          });
          if (![...used].some(i => states[0].slice(i * 16, i * 16 + 16).some((v, j) =>
            Math.abs(v - states[1][i * 16 + j]) > 0.001))) errors.push(name + ': hareketsiz');
        }
        for (const key of [...Object.keys(ANIMALS), ...Object.keys(LEGENDS)]) {
          const L = LEGENDS[key], type = L ? L.base : key;
          const def = L ? { ...ANIMALS[type], ...L.def } : ANIMALS[type];
          const sk = D3.animalSkel(def, type), mesh = D3.buildAnimal(def, type, true, L && key, sk);
          const pose = (t, mv, swim = 0, state = 'idle') => {
            const a = { type, def, id: 3, phase: t * 7, mv, state, atkCd: 0.93, pivot: 0, turn: 0 };
            return D3.animalPose(a, t, swim, a, sk);
          };
          check(key, mesh, sk, [pose(0, 0), pose(0.8, 1), pose(1, 0, 0, 'eat'), pose(1.3, 0.7, 0, 'attack'),
            pose(2, 0.3, 0.5), pose(3, 0.5, 1)]);
          if (def.antler && mesh.count <= D3.buildAnimal(def, type, false).count) errors.push(key + ': boynuz');
          if (type === 'gator' && (D3.animalWaterline(def, type) >= sk.piv[16][1] ||
            pose(0, 0, 0, 'attack')[19][2] >= -0.4)) errors.push(key + ': su/çene');
        }
        check('sürü', D3.flightMesh(), D3.flightSkel, [D3.flightPose(0), D3.flightPose(1)]);
        return errors;
      });
      t.eq(problems.join(', '), '', 'Model hataları');
    });
    await t.step('Aynı yolda kare hızından bağımsız adım', async () => {
      const phases = await p.evaluate(() => [30, 60, 120].map(fps => {
        const a = { mv: 0.8, phase: 0 }, sk = D3.animalSkel(ANIMALS.deer), m = { ang: 0, pivot: 0 };
        for (let j = 0; j <= fps; j++) D3.trackAnimal(m, a, sk, 24 * j / fps, 0, j / fps);
        return m.gait;
      }));
      t.ok(phases[0] > 1 && Math.max(...phases) - Math.min(...phases) < 0.001, 'Adım', phases);
    });
    await t.newGame({ page: p });
    await t.step('Kalabalık sahnede sürü, at ve tüm diğer türler birlikte çizilir', async () => {
      await p.evaluate(() => {
        window.__d3Soft = true;
        G.settings.gfxAuto = false; G.settings.gfx = 2; G.settings.hyRes = 1; G.applySettings();
        const [x, y] = TH.openSpot(undefined, undefined, 90);
        TH.goto(x, y);
        G.ambientLife = () => {}; // Kamera yer değiştirdiğinde sürü eski görüş alanından silinmesin.
        G.eventT = 1e9;
        const render = D3.Renderer.prototype.render;
        window.faunaCheck = { frames: 0, missing: [] };
        D3.Renderer.prototype.render = function(scene, view, actors, ...rest) {
          const drawn = new Set(actors.map(a => a.mesh));
          const keys = [...D3.state.meshes].filter(([, mesh]) => drawn.has(mesh)).map(([k]) => k);
          const names = ['flight', ...Object.keys(ANIMALS).map(k => k === 'whorse' ? 'horse|' : 'an|' + k + '|')];
          faunaCheck.missing = names.filter(name => !keys.some(key => key.startsWith(name)));
          faunaCheck.frames++;
          return render.call(this, scene, view, actors, ...rest);
        };
        Object.keys(ANIMALS).forEach((type, i) => {
          const a = new Animal(x + (i % 5 - 2) * 24, y + (Math.floor(i / 5) - 1.5) * 28, type);
          a.update = () => {}; a.keep = true; a.mv = 0.65; a.ang = 0.42;
          G.addEnt(a);
        });
        G.amb.birds.push({ x, y, vx: 0, vy: 0, ph: 1 });
      });
      await p.waitForFunction(() => faunaCheck.frames > 0 && (!faunaCheck.missing.length || faunaCheck.frames >= 45),
        null, { timeout: 90000 });
      t.eq(await p.evaluate(() => faunaCheck.missing), [], 'Çizim listesinde eksik model');
      t.eq(await p.evaluate(() => G.settings.gfx), 2, '3B etkin kaldı');
    });
  },
};
