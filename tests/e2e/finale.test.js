'use strict';
/* Ömrün sonu (js/finale.js): ömür sınırı, son yılın haberi, yıl dolunca sakin anda kapanış; köşeye çekilme yalnız kendi yatağında ve
   60'tan sonra; Normal'de kayıt durur, Tek Hayat'ta silinir; yaşı çoktan geçmiş eski kayda bir yıl kalır; filmler ve özet sayfası */
module.exports = {
  name: 'Ömrün sonu', timeout: 240000,
  async run(t) {
    const p = await t.newGame({ gfx: 2, viewport: { width: 480, height: 270 }, init: () => { window.__d3Soft = true; window.__filmTier = 0; } });
    await p.evaluate(() => {
      UI.closeAll(); G.settings.gfx = 2; G.settings.gfxAuto = false; G.applySettings(); G.godMode = true; G.eventT = G.travelT = 1e9; if (!G.tale) G.taleNew(true);
      window.wait = (f, sn = 40) => new Promise(r => { const t0 = performance.now(), q = () => (f() || performance.now() - t0 > sn * 1000 ? r(!!f()) : setTimeout(q, 50)); q(); });
      window.atAge = (a) => { G.cal = null; G.clock = Math.ceil((a - START_AGE) * G.dpy) * 1440 + 600; };
      window.fit = () => Object.assign(G.player, { hp: 100, hunger: 100, thirst: 100, energy: 100 });
      window.back = () => { UI.closeAll(); G.state = 'play'; G._fin = null; G.life = G.finNew(); fit(); };
      const s = TH.openSpot(300 * TS, 300 * TS) || [300 * TS, 300 * TS]; TH.goto(s[0], s[1]); TH.clearNpcs();
    });

    await t.step('ömür 79 ile 84 arasındadır; kalıcı izler kısaltır, aynı hayatta hep aynıdır', async () => {
      const r = await p.evaluate(() => { const n0 = G.player.name, S = new Set(), sc = G.scars; for (let i = 0; i < 40; i++) { G.player.name = 'Kişi ' + i; for (const s of [0, 30]) { G.scars = s; S.add(G.finSpan()); } } G.scars = 0; const a = G.finSpan(), b = (G.scars = 30, G.finSpan()); G.scars = sc; G.player.name = n0; return { min: Math.min(...S), max: Math.max(...S), a, b, same: G.finSpan() === G.finSpan() }; });
      t.ok(r.min === 79 && r.max === 84 && r.a - r.b === 3 && r.same, 'ömür', r);
    });

    await t.step('köşene çekil: 60 yaşından önce yoktur, sonra kendi yatağında Uyu\'nun yanında durur', async () => {
      const r = await p.evaluate(() => { atAge(59.5); const a = G.finActs().length; atAge(60.1); const b = G.finActs().map(x => x.n); G.finActs()[0].fn(); const ask = UI.isModal(), txt = UI.top().el.innerText; UI.pop(); return { a, b, ask, txt, play: G.state }; });
      t.ok(r.a === 0 && r.b.length === 1 && r.ask && /duvara/.test(r.txt) && r.play === 'play', 'seçenek', r);
    });

    await t.step('son yıl haber verilir, tam bir yıl sürer; kavgada, yolda ve pencere açıkken kapanmaz', async () => {
      const r = await p.evaluate(() => {
        back(); window.__testNoCine = true; G.difficulty = 'story'; atAge(G.finSpan() - 1.3); const T = [], tt = UI.toast; UI.toast = (a) => { T.push(a); }; const go = G.finGo, calls = []; G.finGo = (k) => calls.push(k);
        let said = null; for (let i = 0; i < G.dpy * 2.6 && !calls.length; i++) { fit(); G.law.level = 0; G.advanceClock(1440); if (G.life.last !== null && said === null) said = G.day; if (G.life.due !== null && !calls.length) { G.law.level = 2; G.finTick(); const n1 = calls.length; G.law.level = 0; UI.openWait(); G.finTick(); const n2 = calls.length; UI.closeAll(); G.finTick(); calls.push(n1, n2); } }
        UI.toast = tt; G.finGo = go; return { T: T.filter(x => x === Tr('Son Yılın')).length, len: G.day - said, calls, dpy: G.dpy, age: G.age, span: G.finSpan() };
      });
      t.ok(r.T === 1 && r.len === r.dpy && JSON.stringify(r.calls) === '["ecel",0,0]' && Math.abs(r.age - r.span) <= 1, 'son yıl', r);
    });

    await t.step('yaşı çoktan geçmiş eski kayıtta hemen bitmez, bir yıl kalır', async () => {
      const r = await p.evaluate(async () => { back(); atAge(141); G.saveGame(true, 'manual'); const k = slotKey(G.slot, 'manual'), d = JSON.parse(Platform.get(k)); delete d.life; Platform.set(k, JSON.stringify(d)); const ok = await G.loadGame(G.slot, 'manual'); fit(); const a = G.state, l0 = G.life.last; G.advanceClock(1440); G.finTick(); return { ok, a, l0, left: G.life.last - G.day, dpy: G.dpy, st: G.state, age: G.age }; });
      t.ok(r.ok && r.a === 'play' && r.l0 === null && r.left === r.dpy && r.st === 'play' && r.age >= 141, 'eski kayıt', r);
    });

    await t.step('Normal\'de eceliyle ölüm: iki film, ardından özet; kayıt durur ve son günlerden açılır', async () => {
      const r = await p.evaluate(async () => {
        back(); window.__testNoCine = false; G.difficulty = 'story'; atAge(82); G.life.last = G.day; G.life.due = G.day; const key = slotKey(G.slot, 'auto'), out = {}; G.saveGame(true); G.finTick(); out.st = G.state;
        out.play = await wait(() => Film.cur && Film.cur.phase === 'play'); const S = Film.cur; if (!S) return out; out.a = S.id; out.dur = S.total; out.lines = S.lines.length; out.town = !G.world.townAt(S.at[0], S.at[1], 4); Film.seek(S.total - 0.05, 0.25);
        out.next = await wait(() => Film.cur && Film.cur.id === 'taslar' && Film.cur.phase === 'play'); const Q = Film.cur; if (!Q) return out; out.cem = G.cemeteries.some(c => Math.hypot(c.x - Q.at[0], c.y - Q.at[1]) < 260); out.dur2 = Q.total; Film.seek(Q.total - 0.05, 0.25);
        out.end = await wait(() => !!document.querySelector('.legacy')); out.txt = document.querySelector('.legacy').innerText; out.saved = !!Platform.get(key); const ok = await G.loadGame(G.slot, 'auto'); out.re = [ok, G.state, G.age]; window.__testNoCine = true; return out;
      });
      t.ok(r.st === 'dead' && r.play && r.a === 'veda' && r.dur > 20 && r.dur < 30 && r.lines === 2 && r.town, 'son akşam', r); t.ok(r.next && r.cem && r.dur2 > 18 && r.dur2 < 27, 'taşın başı', r);
      t.ok(r.end && /uykusunda/.test(r.txt) && /1872/.test(r.txt), 'özet', r); t.ok(r.saved && r.re[0] && r.re[1] === 'play' && r.re[2] === 82, 'kayıt durur', r);
    });

    await t.step('Tek Hayat\'ta ecel kaydı siler; köşene çekilince kayıt durur ve ölüm filmi oynamaz', async () => {
      const r = await p.evaluate(async () => {
        back(); UI.closeAll(); G.difficulty = 'hard'; const key = slotKey(G.slot, 'auto'), out = {}, c0 = Film.can, p0 = Film.play, L = []; Film.can = () => true; Film.play = (id) => { L.push(id); return Promise.resolve(true); };
        atAge(63); G.saveGame(true); G.finGo('emekli'); out.e = await wait(() => !!document.querySelector('.legacy'), 8); out.film = L.join(); out.keep = !!Platform.get(key); out.txt = document.querySelector('.legacy').innerText;
        back(); L.length = 0; G.difficulty = 'hard'; atAge(82); G.saveGame(true); G.finGo('ecel'); out.o = await wait(() => !!document.querySelector('.legacy'), 8); out.film2 = L.join(); out.gone = !Platform.get(key); Film.can = c0; Film.play = p0; return out;
      });
      t.ok(r.e && r.film === 'veda' && r.keep && /köşesine çekildi/.test(r.txt), 'köşene çekil', r); t.ok(r.o && r.film2 === 'veda,taslar' && r.gone, 'Tek Hayat', r);
    });
  },
};
