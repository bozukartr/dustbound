'use strict';
/* Sinematik oyuncular (js/cineactors.js): oyunun iskeletli modelleri kemik kemik çizilir; konuşanın ağzı seslendirmenin
   şiddet zarfıyla açılır, vurgularda jest yapar; dinleyen konuşana bakar; gözler kırpılır; binici eyerde oturur.
   Kurgu (K.cutDialog): açılış çekimi, konuşana düz kesme (kararmasız), duygulu satırda yakın çekim, uzağa bakılan
   satırda ikili çekim, sonda kapanış. Çiftçi Çocuğu'nun sahneleri bu oyuncularla hatasız çizilir. */
module.exports = {
  name: 'Sinematik oyuncular ve kurgu',
  timeout: 420000,
  async run(t) {
    const p = await t.page({ cine: true });
    // çizici (GL) bir kez kurulsun: kısa bir sahne dondurulup geçilir
    await p.evaluate(async () => {
      const pr = Cinema.play('q_fire', { look: randomLook('m', new RNG(3)), seed: 5, freeze: 1, cap: { k: '', n: '', s: '' } });
      for (let k = 0; k < 2; k++) await new Promise(r => requestAnimationFrame(r));
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); await pr;
      window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape' })); await new Promise(r => setTimeout(r, 720));
    });

    await t.step('konuşma takvimi: ağız sesin şiddetiyle açılır, satır dışında kapalı; vurgu ve jest', async () => {
      const r = await p.evaluate(() => {
        const K = Cinema.kit, env = new Float32Array(100);
        for (let i = 0; i < 100; i++) env[i] = i < 5 || i > 92 ? 0 : 0.5 + 0.5 * Math.sin(i / 50 * Math.PI * 6) ** 2;
        const T = K.talk([{ t: 1, d: 2.4, k: 'S', x: 'Thirty-one years since I first rode this road.', env }, { t: 3.7, d: 1.4, k: 'P', self: true, x: 'And now?' }]);
        const m = (k, tt) => +T.mouth(k, tt).toFixed(2);
        let peak = 0, acc = 0; for (let tt = 1; tt < 3; tt += 0.02) { peak = Math.max(peak, T.mouth('S', tt)); acc = Math.max(acc, T.accent('S', tt)); }
        return { before: m('S', 0.5), peak: +peak.toFixed(2), after: m('S', 3.2), listener: m('P', 2), p: m('P', 4.1) > 0, acc: +acc.toFixed(2), nAcc: T.L[0].acc.length, gest: +T.gest('S', 2)[1].toFixed(2), who: T.L.map(l => l.who), g: T.L.map(l => l.g) };
      });
      t.ok(r.before === 0 && r.after === 0 && r.listener === 0, 'satır dışında ve dinlerken ağız kapalı', r);
      t.ok(r.peak > 0.6 && r.p, 'konuşurken ağız açılır (kayıt yoksa hece ritmiyle)', r);
      t.ok(r.nAcc >= 2 && r.acc > 0.5 && r.gest > 0.5, 'vurgular ve jest', r);
      t.eq(r.who, ['S', 'P'], 'konuşanlar'); t.eq(r.g[1], 'ask', 'soruda soran jest');
    });

    await t.step('kurgu: açılış, konuşana düz kesme, duygulu satırda yakın çekim, uzağa bakılan satırda ikili, kısa sorudan sonra geç kesme, kapanış', async () => {
      const r = await p.evaluate(() => {
        const K = Cinema.kit, cam = (kind, who) => { const f = () => ({ e: [0, 0, 0], c: [0, 0, 1] }); f.k = kind + ':' + who; return f; };
        const T = K.talk([
          { t: 3.4, d: 3, k: 'S', x: 'Last month I was riding to the bank.' },
          { t: 6.7, d: 2.2, k: 'P', self: true, x: 'What did they take?' },
          { t: 9.2, d: 2.4, k: 'S', x: '...No Martha.' },
          { t: 11.9, d: 3.2, k: 'S', x: 'Martha would have laughed.', dir: { l: 'horizon' } },
        ]);
        const est = () => ({}), out = () => ({}); est.k = 'est'; out.k = 'out';
        const sh = K.cutDialog({ talk: T, total: 20, est: { d: 3, cam: est }, out: { d: 4, cam: out }, cam });
        // kısa bir satırın (soru) ardından gelen satırda da konuşana kesilir: kesme en kısa çekim dolunca, satırın ilk yarısında
        const T2 = K.talk([
          { t: 3.4, d: 3, k: 'S', x: 'Martha sat up on the wagon and I walked alongside.' },
          { t: 6.7, d: 1.3, k: 'P', self: true, x: 'And now?' },
          { t: 8.3, d: 1.8, k: 'S', x: 'Now there is a horse.', dir: { g: 'touch' } },
        ]);
        const sh2 = K.cutDialog({ talk: T2, total: 14, min: 1.8, est: { d: 3, cam: est }, out: { d: 3, cam: out }, cam });
        let t0 = 0; const st2 = sh2.map(s => { const o = { k: s.cam.k, t0: +t0.toFixed(2) }; t0 += s.d; return o; });
        return { kinds: sh.map(s => s.cam.k), cuts: sh.map(s => s.cut || 'dip'), sum: +sh.reduce((a, s) => a + s.d, 0).toFixed(2), st2 };
      });
      t.eq(r.kinds, ['est', 'ots:S', 'ots:P', 'cu:S', 'two:S', 'out'], 'çekimler');
      t.eq(r.st2.map(s => s.k), ['est', 'ots:S', 'ots:P', 'ots:S', 'out'], 'kısa sorudan sonra da konuşana kesilir');
      t.ok(r.st2[3].t0 >= 8.3 && r.st2[3].t0 < 8.3 + 0.9 && r.st2[3].t0 - r.st2[2].t0 >= 1.79, 'kesme en kısa çekim dolunca, satırın ilk yarısında', r.st2);
      t.eq(r.cuts.slice(1, 5), ['hard', 'hard', 'hard', 'hard'], 'konuşmada düz kesme');
      t.near(r.sum, 20, 0.01, 'çekimlerin toplamı sahnenin süresi');
    });

    await t.step('oyuncular: konuşana bakar, ağzı açılır, gözler kırpılır, binici eyerde, adım yola bağlı', async () => {
      const r = await p.evaluate(() => {
        const K = Cinema.kit, { M4, V } = K, L = { dir: V.norm([0.5, 0.6, 0.4]), amb: 0.5, dif: 0.7, ambC: [1, 1, 1], sunC: [1, 1, 1] };
        const A = new K.Human(L, STORIES.sully.mentor.look, { seed: 1 }), B = new K.Human(L, randomLook('f', new RNG(4)), { seed: 2 });
        const env = new Float32Array(150).fill(0.9);
        const T = K.talk([{ t: 0.5, d: 3.4, k: 'S', x: 'There is something I need to tell you.', env }]);
        const D = [], RA = A.root([0, 0, 0], 0), RB = B.root([1.4, 0, 1.2], -1.6);
        B.act(D, 1.0, { R: RB, talk: T, key: 'P', other: A, otherKey: 'S' });
        A.act(D, 1.0, { R: RA, talk: T, key: 'S', other: B, otherKey: 'P' });
        B.act(D, 2.0, { R: RB, talk: T, key: 'P', other: A, otherKey: 'S' });
        const look = (H, Q) => { const f = M4.dir(M4.mul(H.R, H.W[3]), [1, 0, 0]), d = V.norm(V.sub(Q, H.head)); return Math.acos(Math.max(-1, Math.min(1, f[0] * d[0] + f[2] * d[2]) / Math.hypot(f[0], f[2]) / Math.hypot(d[0], d[2]))) * 180 / Math.PI; };
        const lookB = look(B, A.head), mouth = A.W[12][5] / A.W[3][5];
        // göz kırpma: 12 saniyede en az iki kez gözler ezilir
        let blinks = 0, was = false; for (let tt = 0; tt < 12; tt += 1 / 30) { A.act([], tt, { R: RA }); const sh = A.W[13][5] / A.W[3][5] < 0.5; if (sh && !was) blinks++; was = sh; }
        // binici: kalçanın altı eyerin oturağında
        const H = new K.Horse(L, { col: '#6a4a2e', saddle: true }), RD = new K.Human(L, randomLook('m', new RNG(9)), { seed: 3 });
        H.draw([], H.root([5, 0, 0], 0.4), D3.HPOSE.stand(1, 0, 0));
        RD.act([], 1, { R: H.seat(), base: K.P.ride(1, 0, 0), arms: 'reins' });
        const hip = RD.at(1, [-0.1, 7.0, 0]), seat = H.at(1, [0.3, 27.4, 0]);
        return { lookB: Math.round(lookB), mouth: +mouth.toFixed(2), blinks, seat: +(hip[1] - seat[1]).toFixed(3), dyn: D.filter(d => d[0].dyn).length, parts: A.parts.filter(Boolean).length,
          gait: [K.gait(1.45, 'h'), K.gait(2.9, 'h')].map(v => +v.toFixed(2)) };
      });
      t.ok(r.lookB < 25, 'dinleyen konuşana bakar', r);
      t.ok(r.mouth > 1.8, 'konuşanın ağzı açık', r);
      t.ok(r.blinks >= 2, 'gözler arada kırpılır', r);
      t.ok(Math.abs(r.seat) < 0.06, 'binici eyerde oturur', r);
      t.ok(r.parts >= 14 && r.dyn >= 28, 'kemik kemik parçalar, ışığı gölgelendiricide', r);
      t.near(r.gait[1], r.gait[0] * 2, 0.01, 'adım evresi gidilen yolla orantılı');
    });

    await t.step('Çiftçi Çocuğu sahneleri: kemikli oyuncular, satırlara göre kurgu, hatasız', async () => {
      const R = await p.evaluate(async () => {
        const out = {};
        const L = [['S', 'Thirty-one years since I first rode this road.', 2.8], ['P', 'And now?', 1.3, { g: 'ask' }], ['S', '...No Martha.', 1.8, { g: 'still', l: 'down', m: 'sad' }], ['S', 'Anyway. The chickens are waiting on me.', 2.6, { g: 'small' }]];
        for (const sc of ['farm', 'q_ride', 'q_coyote', 'q_porch', 'q_fire', 'q_dawn', 'q_finale']) {
          let tt = sc === 'farm' ? 0 : 3.4;
          const lines = L.map(([k, x, d, dir]) => { const o = { t: tt, d, w: k === 'P' ? 'Ben' : 'Sully', x, raw: x, self: k === 'P', k, dir: dir || null }; tt += d + 0.3; return o; });
          const opts = { look: randomLook('m', new RNG(3)), seed: 9, freeze: sc === 'farm' ? 7 : 8, sully: STORIES.sully.mentor.look, jack: JACK_LOOK, lines, probe: true, cap: { k: '', n: '', s: '' }, props: { deed: true } };
          if (sc !== 'farm') opts.dur = tt + 1.2;
          const pr = Cinema.play(sc, opts);
          for (let k = 0; k < 2; k++) await new Promise(r => requestAnimationFrame(r));
          const st = Cinema.stat();
          out[sc] = { dyn: st.dyn, glErr: st.glErr, std: Math.round(st.std), shadow: st.shadow, hard: st.shots.filter(s => s.cut === 'hard').length, n: st.shots.length, dur: +st.dur.toFixed(1), end: +tt.toFixed(1) };
          window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); await pr;
          window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape' })); await new Promise(r => setTimeout(r, 720));
        }
        return out;
      });
      for (const [sc, r] of Object.entries(R)) {
        t.ok(r.glErr === 0 && r.std > 8 && r.shadow, `${sc}: hatasız, boş değil, gölge açık`, r);
        t.ok(r.dyn >= 28, `${sc}: en az iki kemikli oyuncu`, r);
        t.ok(r.hard >= 1 && r.n >= 3, `${sc}: konuşmada düz kesmeler`, r);
        t.ok(r.dur >= r.end, `${sc}: sahne satırlardan uzun`, r);
      }
    });
  },
};
