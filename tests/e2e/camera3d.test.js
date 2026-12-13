'use strict';
module.exports = {
  name: '3B kamera takibi ve yerinde dönüş',
  async run(t) {
    const p = await t.page();
    await t.step('Sabit hareket ve dönüşte takip noktası görüntüde sabit kalır', async () => {
      const result = await p.evaluate(() => {
        const S = D3.state;
        const saved = { cam: S.cam, yaw: S.yaw, aim: S.aim, ahead: S.ahead, la: S.la, camZ: S.camZ };
        let jitter = 0, phase = 0, inverse = 0, shake = 0;
        try {
          for (const ds of [1, 2]) for (const hz of [60, 120, 144]) for (const mode of ['walk', 'ride', 'turn']) {
            const dt = 1 / hz, dir = 1.2, speed = mode === 'ride' ? 132 : mode === 'walk' ? 39 : 0;
            const P = { x: 17652.12, y: 12649.37 };
            const lead = mode === 'ride' ? (speed - 15) * 0.2 : 0;
            if (lead) P.riding = { ang: dir, spd: speed };
            const cam = { x: P.x + Math.cos(dir) * lead, y: P.y + Math.sin(dir) * lead };
            const g = { cam, player: P, vw: 861, vh: 481, ds, fx: { shake: 0 }, settings: { shake: true },
              zoomUpdate: () => ({ k: 0 }), floorZ: () => 0 };
            Object.assign(S, { cam: {}, yaw: 0.69, aim: 110, la: null });
            const frame = () => {
              G.updateCamera.call(g, dt);
              D3.camFrame(g, dt);
              return D3.w2s(P.x, P.y, 11);
            };
            const [x, y] = frame();
            for (let i = 0; i < 2 * hz; i++) {
              if (mode === 'turn') D3.lookBy(4, 0);
              P.x += Math.cos(dir) * speed * dt;
              P.y += Math.sin(dir) * speed * dt;
              const [u, v] = frame(), [wx, wy] = D3.s2w(u, v, 11);
              jitter = Math.max(jitter, ds * Math.hypot(u - x, v - y));
              inverse = Math.max(inverse, Math.hypot(wx - P.x, wy - P.y));
              if (mode === 'turn') phase = Math.max(phase, Math.hypot(S.cam.phaseX, S.cam.phaseY));
            }
            g.fx.kx = 0.37;
            const [u, v] = frame();
            shake = Math.max(shake, Math.hypot(u - x + S.cam.c * g.fx.kx, v - y + S.cam.s * g.fx.kx * S.cam.st));
          }
          return { jitter, phase, inverse, shake };
        } finally { Object.assign(S, saved); }
      });
      t.near(result.jitter, 0, 1e-6, 'takip titreşimi');
      t.near(result.phase, 0, 1e-6, 'yerinde dönüşte ton deseninin kayması');
      t.near(result.inverse, 0, 1e-6, 'ekrandan dünyaya dönüş');
      t.near(result.shake, 0, 1e-6, 'kasıtlı kamera sarsıntısı korunur');
    });
  },
};
