'use strict';
/* Tek Hayat'ta hikâyenin finalinden önce ölüm (js/tale.js taleFuneral, js/tale_film.js cenaze): ölüm ekranından önce kısa cenaze
   sinematiği oynar, Silas uzaktan izler ve taşa bir çakıl bırakır; silinen kayıt geri gelmez. Başka hiçbir ölümde oynamaz */
module.exports = {
  name: 'Son yolculuk',
  timeout: 240000,
  async run(t) {
    const p = await t.newGame({ gfx: 2, viewport: { width: 480, height: 270 }, init: () => { window.__d3Soft = true; window.__filmTier = 0; } });
    await p.evaluate(() => {
      G.settings.gfx = 2; G.settings.gfxAuto = false; G.applySettings(); G.taleNew(true); G.day = 45; G.clock = 45 * 1440 + 700;
      window.wait = (f, n = 900) => new Promise(r => { let k = 0; const q = () => (f() || ++k > n ? r(!!f()) : setTimeout(q, 50)); q(); });
      window.revive = () => { UI.closeAll(); G.state = 'play'; const P = G.player; P.dead = false; P.hp = P.maxHp; P.lastFall = null; };
    });

    await t.step('yalnız Tek Hayat\'ta ve finalden önce oynar; öbür ölümlerde ölüm ekranı doğrudan gelir', async () => {
      const r = await p.evaluate(() => {
        const c0 = Film.can, p0 = Film.play, L = []; Film.can = () => true; Film.play = (id) => { L.push(id); return Promise.resolve(true); };
        const go = (d, end, silas) => { L.length = 0; let n = 0; G.difficulty = d; G.tale.end = end; const s0 = G.tale.silas; if (silas) G.tale.silas = silas; G.taleFuneral(() => { n++; }); G.tale.silas = s0; return [L.join(), n]; };
        const out = { hard: go('hard', null), normal: go('normal', null), end: go('hard', 'affet'), dead: go('hard', null, 'öldü') }; const T = G.tale; G.tale = null; L.length = 0; let n = 0; G.difficulty = 'hard'; G.taleFuneral(() => { n++; }); out.none = [L.join(), n]; G.tale = T;
        T.end = null; Film.can = c0; Film.play = p0; return out;
      });
      t.eq(r, { hard: ['cenaze', 0], normal: ['', 1], end: ['', 1], dead: ['', 1], none: ['', 1] }, 'ne zaman oynar');
    });

    await t.step('gerçek ölüm: 12-14 saniyelik cenaze; kalabalık, uzakta Silas, taşta ad ve yıllar, sonunda çakıl; ardından ölüm ekranı, kayıt silinmiş', async () => {
      const r = await p.evaluate(async () => {
        revive(); G.difficulty = 'hard'; window.__testNoCine = false; G.saveGame(true); const P = G.player, key = slotKey(G.slot, 'auto'), out = { had: !!Platform.get(key) };
        P.hp = 1; P.hurt(40, 'bear', false, null); out.state = G.state;
        out.play = await wait(() => Film.cur && Film.cur.phase === 'play'); const S = Film.cur; if (!S) return out;
        const see = () => S.actors.filter(a => !a.n.hide).map(a => a.key), kneel = () => S.actors.find(a => a.key === 'A');
        Object.assign(out, { id: S.id, dur: S.total, early: !document.querySelector('.deathscreen'), at: S.at.slice(), cem: G.cemeteries.some(c => Math.hypot(c.x - S.at[0], c.y - S.at[1]) < 260), lines: S.lines.map(l => l.text) });
        Film.seek(2, 0.25); out.first = see(); const s = S.actors.find(a => a.key === 'S'), f = S.actors.find(a => a.key === 'R'); out.away = Math.hypot(s.x - f.x, s.y - f.y);
        Film.seek(6, 0.25); out.second = see(); Film.seek(12, 0.25); out.third = see(); const a = kneel(), pb = a.props[1]; out.pebble = pb.on(); out.kneel = Math.hypot(a.x - f.x, a.y - f.y);
        Film.seek(S.total - 0.02, 0.25); out.end = await wait(() => !Film.cur); out.screen = await wait(() => !!document.querySelector('.deathscreen')); await new Promise(q => setTimeout(q, 400));
        out.n = document.querySelectorAll('.deathscreen').length; out.saved = !!Platform.get(key); out.st = G.state; window.__testNoCine = true; return out;
      });
      t.ok(r.had && r.state === 'dead' && r.play, 'ölünce film başlar', r); t.eq(r.id, 'cenaze', 'sahne'); t.ok(r.dur >= 12 && r.dur <= 14, 'süre', r.dur);
      t.ok(r.early && r.cem, 'ölüm ekranından önce, mezarlıkta', r); t.eq(r.lines.length, 2, 'iki söz');
      t.ok(r.first.includes('R') && r.first.includes('S') && r.away > 70, 'kalabalık başta, Silas uzakta', r); t.ok(r.second.includes('A') && !r.second.includes('S'), 'yakın planda Silas, şapkası elinde', r.second); t.eq(r.third, ['A'], 'taşın başında yalnız Silas');
      t.ok(r.pebble && r.kneel < 20, 'taşa çakıl bırakır', r); t.ok(r.end && r.screen && r.n === 1 && r.st === 'dead', 'ardından ölüm ekranı', r); t.ok(!r.saved, 'silinen kayıt geri gelmez', r);
    });
  },
};
