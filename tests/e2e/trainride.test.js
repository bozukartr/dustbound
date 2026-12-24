'use strict';
/* Trenle, posta arabasıyla yolculuk (js/trainride.js, js/tripcine.js) ve arabaların yolu (js/roadbed.js): bilet alınınca
   yolculuk beklemeden kısa bir filmdir; saat yolun süresi kadar ilerler, oyuncu peronda ya da durakta, atı yanındadır. Film
   oynatılamıyorsa karartma. Eski kayıtta yolda yakalanmış yolculuk varılmış sayılır. Yollar rayın üstünden gitmez */
module.exports = {
  name: 'Trenle ve posta arabasıyla yolculuk',
  timeout: 300000,
  async run(t) {
    const p = await t.newGame();
    await p.evaluate(() => {
      UI.closeAll(); G.godMode = true; G.eventT = 1e9; G.travelT = 1e9; G.hunterTick = () => {};
      const T = G.world.towns.filter(x => x.station);
      let best = null, cut = null;
      for (const a of T) for (const b of T) if (a !== b) { const R = G.railRoute(a, b); if (R && (!best || R.len < best.len)) best = { a, b, len: R.len }; if (!R && !cut) cut = { a, b }; }
      window.TR = { a: best.a, b: best.b, cut };
      window.TX = () => { const P = G.player, h = G.horse, tw = G.world.townAt(P.x, P.y, 12); return { h: G.clock / 60, town: (tw || {}).id, horse: h ? Math.round(dist(P.x, P.y, h.x, h.y)) : -1, blocked: G.world.blocked(P.x, P.y, 4), cam: Math.round(Math.hypot(G.cam.x - P.x, G.cam.y - P.y)), cine: !!G.cine, film: Film.on }; };
      window.IDLE = () => !G.cine && !Film.on && !Film.handing && UI.state !== 'fade' && !UI.isModal();
    });

    await t.step('tren: bilette süre yazar; bilet alınınca bekleme yok, varış peronunda inilir', async () => {
      const r0 = await p.evaluate(() => {
        const st = TR.a.station; TH.inside(st); G.player.money = 100; G.player.weapon = 'fists'; UI.openTrain(st);
        const row = [...UI.top().el.querySelectorAll('.p-item')].find(n => n.textContent.includes(TR.b.n)), right = row && row.querySelector('.pi-r').textContent;
        window.C0 = G.clock; const ev = []; const q = G.qEvent; G.qEvent = function (k, d) { ev.push(k); return q.call(this, k, d); }; window.EV = ev; TH.clickItem(new RegExp(TR.b.n));
        return { right, mins: Math.round(G.trainMins(TR.a, TR.b)) };
      });
      t.ok(/ • ~\d/.test(r0.right || '') && r0.mins > 30, 'bilette süre yazar', r0);
      await p.waitForFunction(() => IDLE() && G.clock - C0 > 30, null, { timeout: 15000 });
      const r = await p.evaluate(() => { const tr = G.trains.find(x => x.ride), P = G.player; return Object.assign(TX(), { mins: Math.round(G.clock - C0), to: TR.b.id, tr: !!tr, car: tr && Math.round(dist(P.x, P.y, tr.pos[2][0], tr.pos[2][1])), feed: TH.feeds.slice(-3).join(' '), st: G.stats.trainRides, ev: EV.includes('train') }); });
      t.ok(Math.abs(r.mins - r0.mins) < 20, 'saat biletteki süre kadar ilerler', [r.mins, r0.mins]);
      t.ok(r.town === r.to && r.tr && r.car < 60 && !r.blocked && r.horse < 90, 'yolcu vagonunun yanında, atı da orada', r);
      t.ok(/istasyonuna vardın/.test(r.feed) && r.st === 1 && r.ev, 'bildirim, sayaç, olay', r); t.ok(r.cam < 40, 'kamera oyuncunun üstünde', r.cam);
    });

    await t.step('varış treni: hiçbir istasyonda vagonlar üst üste binmez; yolcusunu bırakınca çıkar, hattın treni sürer', async () => {
      const r = await p.evaluate(() => {
        const W = G.world, P = G.player, bad = [], n0 = G.world.lines.length; let n = 0; const T = W.towns.filter(x => x.station);
        for (const A of T) for (const B of T) if (A !== B) {
          n++; const e = G.trainArrive(B, G.railRoute(A, B)); if (!e) continue; const tr = G.trains.find(x => x.ride); let m = 1e9;
          for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) m = Math.min(m, dist(tr.pos[i][0], tr.pos[i][1], tr.pos[j][0], tr.pos[j][1]));
          if (m < tr.gap - 10 || W.blocked(P.x, P.y, 4) || dist(P.x, P.y, B.station.door.x, B.station.door.y) > 260) bad.push([A.id, B.id, Math.round(m)]);
        }
        G.trainArrive(TR.b, G.railRoute(TR.a, TR.b)); const tr = G.trains.find(x => x.ride), s0 = tr.s; let k = 0; for (; k < 60 * 95 && G.trains.includes(tr); k++) { G.trains.forEach(x => x.update(1 / 60)); G.trainTick(1 / 60); }
        return { n, bad, moved: Math.round(Math.abs(tr.s - s0)), sec: Math.round(k / 60), gone: !G.trains.some(x => x.ride), all: G.trains.length === n0 };
      });
      t.ok(r.n > 50 && !r.bad.length, 'vagonlar düzgün dizilir, oyuncu istasyonda', r); t.ok(r.gone && r.moved > 100 && r.sec >= 6 && r.all, 'tren çıkıp gider', r);
    });

    await t.step('rayı bağlı olmayan istasyona da varılır; istasyonsuz ya da aynı yere yola çıkılmaz', async () => {
      const r = await p.evaluate(async () => {
        const wait = (f) => new Promise(r => { let k = 0; const q = () => (f() || ++k > 200 ? r() : setTimeout(q, 50)); q(); }), out = { none: G.trainStart(TR.a, { n: 'x' }) }; if (!TR.cut) return Object.assign(out, { cut: null });
        const c0 = G.clock; TH.goto(TR.cut.a.station.door.x, TR.cut.a.station.door.y + 14); G.trainStart(TR.cut.a, TR.cut.b); await wait(() => G.clock - c0 > 30 && IDLE()); return Object.assign(out, TX(), { cut: TR.cut.b.id });
      });
      t.ok(r.none === false, 'geçersiz varış', r); t.ok(r.cut === null || r.town === r.cut, 'bağlı olmayan hat', r);
    });

    await t.step('posta arabası: durakta inilir, araba kaldırımda bekler; tekerlek kırılırsa gecikir', async () => {
      const r = await p.evaluate(async () => {
        const wait = (f) => new Promise(r => { let k = 0; const q = () => (f() || ++k > 200 ? r() : setTimeout(q, 50)); q(); }), A = TH.town('harlow'), B = TH.town('stclement'), s = G.stageStop(A), out = [];
        for (const late of [0, 1]) { TH.goto(s.x + 10, s.y + 16); if (G.horse) { G.horse.x = s.x + 40; G.horse.y = s.y + 20; } const ch = window.chance; window.__late = late; const c0 = G.clock, R = Math.random; Math.random = () => (late ? 0.01 : 0.99); try { G.stageStart(A, B); } finally { Math.random = R; } await wait(() => G.clock - c0 > 30 && IDLE()); const w = G.stageW; out.push(Object.assign(TX(), { mins: Math.round(G.clock - c0), est: Math.round(G.stageMins(A, B)), w: w ? Math.round(dist(w.x, w.y, G.player.x, G.player.y)) : -1, stops: G.ents.filter(e => e === w).length, late: TH.feeds.some(f => /tekerlek kırıldı/.test(f)) })); }
        G.law.level = 1; const wanted = G.stageStart(B, A); G.law.level = 0; return { out, wanted, st: G.stats.stageRides };
      });
      const [a, b] = r.out; t.ok(a.town === 'stclement' && a.w >= 0 && a.w < 70 && a.stops === 1 && !a.blocked && a.horse < 90, 'yolcu durakta, araba ve at yanında', a);
      t.ok(Math.abs(a.mins - a.est) < 5 && !a.late && b.late && b.mins > a.mins + 50, 'süre ve gecikme', r.out); t.ok(!r.wanted && r.st === 2, 'aranırken yola çıkılmaz', r);
    });

    await t.step('film: üç çekim, 6-7 saniye; bitince oyuncu varış yerinde, araç aynı yerde, oyun sürer', async () => {
      const q = await t.newGame({ gfx: 2, init: () => { window.__d3Soft = true; window.__filmTier = 0; } });
      for (const id of ['tren', 'araba']) {
        const a = await q.evaluate(async (id) => {
          window.__testNoCine = false; UI.closeAll(); G.godMode = true; G.eventT = G.travelT = 1e9; for (let i = 0; i < 60 && !Film.can(); i++) await new Promise(f => setTimeout(f, 100));
          const T = (n) => G.world.towns.find(x => x.id === n), A = T('harlow'), B = T('stclement'), s = id === 'tren' ? A.station.door : G.stageStop(A); TH.goto(s.x, s.y + 16); window.C1 = G.clock;
          id === 'tren' ? G.trainStart(A, B) : G.stageStart(A, B); return { film: Film.on, town: (G.world.townAt(G.player.x, G.player.y, 12) || {}).id, mins: G.clock - C1, cine: G.cine };
        }, id);
        t.ok(a.film && a.cine && a.town === 'stclement' && a.mins > 30, 'film hemen başlar, varış uygulanmıştır', a);
        await q.waitForFunction(() => Film.cur && Film.cur.phase === 'play', null, { timeout: 60000 });
        const f = await q.evaluate(() => {
          const S = Film.cur, out = { total: S.total, shots: S.shots.length, card: S.cards.map(c => c.html).join('') }, std = []; S.test = () => {};
          for (const at of [1.2, 2.8, 5.2]) { Film.seek(at, 0.1); const c = document.querySelector('.fm-a'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let x = 0, y = 0, n = 0; for (let i = 0; i < d.length; i += 164) { const l = d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11; x += l; y += l * l; n++; } std.push(Math.round(Math.sqrt(y / n - (x / n) ** 2))); }
          out.std = std; out.gl = D3.renderer.gl.getError(); const me = S.actors.find(k => k.key === 'P'); out.me = !!me && !me.n.hide; S.test = null; Film.seek(S.total - 0.05, 0.2); return out;
        });
        t.ok(f.shots === 3 && f.total > 5.5 && f.total < 7 && /Saint Clement/.test(f.card), 'üç çekim, varış yerinin adı', f); t.ok(f.std.every(v => v > 5) && !f.gl && f.me, 'kareler dolu, oyuncu inmiş', f);
        await q.waitForFunction(() => !Film.cur && !G.cine && !Film.handing, null, { timeout: 60000 });
        const e = await q.evaluate((id) => { const P = G.player, v = id === 'tren' ? G.trains.find(x => x.ride) : G.stageW; return { st: G.state, town: (G.world.townAt(P.x, P.y, 12) || {}).id, v: !!v, d: v && Math.round(id === 'tren' ? dist(P.x, P.y, v.pos[2][0], v.pos[2][1]) : dist(P.x, P.y, v.x, v.y)), feed: TH.feeds.slice(-4).join(' ') }; }, id);
        t.ok(e.st === 'play' && e.town === 'stclement' && e.v && e.d < 90 && /vardın|Yolculuk bitti/.test(e.feed), 'oyun varış yerinde sürer', e);
      }
    }, { page: p });

    await t.step('eski kayıt: trende ya da posta arabasında kaydedilmiş oyun varış yerinde açılır', async () => {
      const r = await p.evaluate(async () => {
        const out = []; for (const o of [{ train: { from: TR.a.id, to: TR.b.id, s: 900 } }, { ride: { x: 1000, y: 1000, ang: 0, d: { n: 'Harlow', x: 0, y: 0, icon: 'store', town: 'harlow' }, stage: true, late: 0 } }]) {
          if (o.ride) { const s = G.stageStop(TH.town('harlow')); o.ride.d.x = s.x; o.ride.d.y = s.y; } G.saveGame(true, 'manual');
          const j = JSON.stringify; JSON.stringify = function (v, ...a) { return j.call(this, v && v.player && v.world !== undefined || v && v.player && v.clock !== undefined ? Object.assign({}, v, o) : v, ...a); }; try { G.saveGame(true, 'manual'); } finally { JSON.stringify = j; }
          const ok = await G.loadGame(G.slot, 'manual'); out.push(Object.assign(TX(), { ok, want: o.train ? TR.b.id : 'harlow', n: G.trains.length }));
        } return out;
      });
      for (const x of r) t.ok(x.ok && x.town === x.want && !x.blocked, 'varış yerinde', x);
    });

    await t.step('yollar rayın üstünden gitmez; arabalar yolu izler', async () => {
      const r = await p.evaluate(() => {
        const W = G.world, RD = RoadBed.rails(W), len = (q, f) => { let l = 0; for (let i = 1; i < q.length; i++) { const d = dist(q[i - 1][0], q[i - 1][1], q[i][0], q[i][1]); const n = Math.ceil(d / 12); for (let k = 0; k < n; k++) if (f(lerp(q[i - 1][0], q[i][0], k / n), lerp(q[i - 1][1], q[i][1], k / n))) l += d / n; } return l; };
        let all = 0, on = 0; for (const o of W.roads) { all += len(o.pts, () => true); on += len(o.pts, (x, y) => RD(x, y) < 12 && !W.townAt(x, y, 40)); }
        const T = W.towns, R = []; for (const [a, b] of [[0, 1], [1, 2], [2, 3], [0, 4]]) { const A = T[a], B = T[b], q = [[A.cx, A.cy], ...G.haulRoute(A.cx, A.cy, B.cx, B.cy)], L = len(q, () => true); R.push([A.id, B.id, Math.round(len(q, (x, y) => RD(x, y) < 12 && !W.townAt(x, y, 40)) / L * 1000) / 10, Math.round(L / dist(A.cx, A.cy, B.cx, B.cy) * 10) / 10]); }
        return { all: Math.round(all), on: Math.round(on), R };
      });
      t.ok(r.on < r.all * 0.01, 'ray üstünde yol yok (yalnız geçitler)', r); t.ok(r.R.every(q => q[2] < 2), 'arabanın güzergâhı ray boyunca gitmez', r.R);
    });
  },
};
