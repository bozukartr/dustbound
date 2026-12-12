'use strict';
module.exports = {
  name: 'Adım, dönüş, oturma ve bekleme hareketleri',
  async run(t) {
    const page = await t.newGame({ viewport: { width: 800, height: 560 } });
    await t.step('Durduğu yerde dönen at adım atar ve durunca gevşer', async () => {
      const result = await page.evaluate(() => [30, 60, 120].map(fps => {
        const e = {}, st = { mv: 0 };
        let m, min = Infinity, max = -Infinity;
        for (let i = 0; i <= fps; i++) {
          const a = 3 + i * 1.6 / fps;
          m = ActorMotion.sample(e, 'horse', i / fps, 0, 0, a > Math.PI ? a - TAU : a, st);
          const p = D3.HPOSE.motion(m, i / fps, 0, st);
          min = Math.min(min, p[5][0]); max = Math.max(max, p[5][0]);
        }
        const phase = m.phase, angle = m.ang;
        for (let i = 1; i <= fps; i++) ActorMotion.sample(e, 'horse', 1 + i / fps, 0, 0, 4.6, st);
        return { phase, angle, range: max - min, end: m.pivot };
      }));
      t.ok(result.every(r => r.range > 0.12 && Math.abs(r.angle - 4.6) < 0.001 &&
        r.end < 0.001 && Math.abs(r.phase - result[1].phase) < 0.24), 'Dönüş temposu', result);
    });
    await t.step('Sandalye geçişi iki yönde kesintisiz', async () => {
      const ok = await page.evaluate(() => {
        const e = { x: G.player.x, y: G.player.y, ang: 0, _seat: null, state: 'sit' };
        for (const down of [true, false]) {
          e.state = down ? 'sit' : 'idle';
          Juice.seatTrack(e);
          let prev = down ? 0 : 1;
          for (let i = 0; i <= 20; i++) {
            e.rise.t = e.rise.dur * i / 20;
            const st = Juice.riseSt(Juice.risePose(e));
            if (!st.chair || Math.abs(st.seatK - (down ? i / 20 : 1 - i / 20)) > 0.001) return false;
            const q = ActorMotion.ease(st.seatK);
            if (Math.abs(q - prev) > 0.08) return false;
            prev = q;
          }
          e.rise = null;
        }
        return true;
      });
      t.ok(ok, 'Oturma ile kalkma aynı yolu izlemeli');
    });
    await t.step('Bekleme, duraklatma, sahne değişimi ve ortak eyer ritmi', async () => {
      const result = await page.evaluate(() => {
        const e = {}, st = { mv: 0.6 };
        ActorMotion.sample(e, 'human', 0, 0, 0, 0, st);
        const m = ActorMotion.sample(e, 'human', 0.1, 3, 0, 0, st), phase = m.phase;
        ActorMotion.sample(e, 'human', 0.1, 3, 0, 1, st);
        const frozen = m.phase === phase && m.ang === 0;
        const reset = ActorMotion.sample(e, 'human', 0.2, 300, 0, 2, { mv: 0 });
        const a = D3.POSE.stand(0, 0), b = D3.POSE.stand(1, 0), c = D3.POSE.stand(1, 1);
        const ride = p => D3.POSE.ride(0, 1, 0, p, 0)[8][2];
        return { frozen, reset: reset.ang === 2 && !reset.mv, breathe: a.t[2][1] !== b.t[2][1],
          unique: b[2][0] !== c[2][0], rider: ride(0) !== ride(1) };
      });
      t.ok(Object.values(result).every(Boolean), 'Hareketler ve zaman', result);
    });
  },
};
