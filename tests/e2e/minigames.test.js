'use strict';
/* Mini oyunlar: Texas Hold'em, yirmi bir, bilardo ve dart (kurallar, para, dokunmatik ve fare, telefonda yerleşim) */
module.exports = {
  name: 'Mini oyunlar',
  async run(t) {
    const p = await t.newGame();
    await p.evaluate(() => {
      G.godMode = true; Poker.speed = 25; BJ.speed = 25; G.settings.gfxMobile = false;
      window.MG = {
        b: (type) => G.world.buildings.find(b => b.type === type),
        H: s => s.split(' ').map(x => ({ r: { A: 1, K: 13, Q: 12, J: 11, T: 10 }[x[0]] || +x[0], s: 'shcd'.indexOf(x[1]) })),
        pt: (el, type, x, y, kind = 'mouse', id = 5) => { const R = el.getBoundingClientRect(); el.dispatchEvent(new PointerEvent(type, { pointerId: id, button: 0, bubbles: true, cancelable: true, pointerType: kind, clientX: R.left + x, clientY: R.top + y })); },
        run: (m, on, n = 6000, dt = 0.05) => { let k = 0; while (k++ < n && on()) m.update(dt); return k < n; },
        // ekrandan taşan ya da birbirini örten düğme var mı
        fits: (sel) => [...document.querySelectorAll(sel)].filter(e => e.offsetParent).map(e => e.getBoundingClientRect()).filter(r => r.width && (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1)).length,
      };
    });

    await t.step("Hold'em: yedi karttan en iyi beş, yan pot, eşit bölüşüm, geri dönen fazla bahis", async () => {
      const r = await p.evaluate(() => {
        const H = MG.H, cat = s => Math.floor(Poker.evalHand(Holdem.best(H(s)))[0]), more = (a, b) => Math.sign(Holdem.score(H(a)) - Holdem.score(H(b)));
        const out = { cats: ['As Ks Qs Js Ts 2h 2d', '9h 8h 7h 6h 5h Ac Kd', '3s 3h 3c 2d 2s 2c 9h', 'Ah 2s 3c 4d 5h Kd Kc'].map(cat), kick: more('Ah As 9d 7c 4s 3h 2d', 'Kh Ks Qd 7c 4s 3h 2d') };
        // üç oyuncu, farklı paralar, hepsi içeride: para korunur, kısa parası olan yalnız payı kadar kazanır
        let bad = 0, hands = 0, side = 0;
        for (let k = 0; k < 250; k++) {
          const seats = [{ name: 'Sen', me: true, stack: 1000 }, ...[60, 300, 900].map((s, i) => ({ name: 'R' + i, stack: s, o: { stack: s, name: 'R' + i, style: i } }))];
          const st = { seats: seats.map(s => ({ ...s, hand: [] })), btn: k % 4, blind: 10, ante: 10, table: { hands: 0, push: 0 }, board: [] };
          let e = 0; try { Holdem.deal(st); while (st.phase !== 'idle' && e++ < 400) { const i = Holdem.toAct(st); if (i < 0) { Holdem.tick(st) || Holdem.next(st); continue; } const R = Holdem.range(st, st.seats[i]); Holdem.act(st, i, R && Math.random() < 0.4 ? 'raise' : 'call', R && R.max); } } catch (x) { out.err = String(x && x.stack).slice(0, 300); break; }
          hands++; const sum = st.seats.reduce((a, s) => a + s.stack, 0); if (sum !== 2260 || st.pot) bad++; if (st.seats.filter(s => s.win).length > 1) side++;
        }
        return Object.assign(out, { bad, hands, side });
      });
      t.eq(r.cats, [9, 8, 6, 4], 'yedi karttan en iyi el'); t.eq(r.kick, 1, 'as peri kral perini yener');
      t.ok(!r.err, 'el hatasız biter', r); t.eq(r.bad, 0, 'her elde masadaki para korunur', r); t.eq(r.hands, 250, 'bütün eller oynandı', r);
    });

    await t.step("Hold'em masası: kaydırıcı ve düğmelerle bahis, çekilince el hızla biter, para korunur", async () => {
      const r = await p.evaluate(() => {
        delete G.settings.poker; G.player.money = 60; UI.openPoker(MG.b('saloon')); const m = UI.top(), st = m.poker, total = () => Math.round(G.player.money * 100) + st.table.opps.reduce((a, o) => a + o.stack, 0) + st.pot, t0 = total(), out = { hold: m.game() === Holdem };
        m.pokerAct('deal'); MG.run(m, () => st.phase !== 'idle' && Holdem.toAct(st) !== 0); out.mine = Holdem.toAct(st) === 0; out.cards = document.querySelectorAll('.gcard.mine').length;
        const R = Holdem.range(st, st.seats[0]), s = m.el.querySelector('input[type=range]'); out.range = !!R; if (s) { s.value = s.max; s.dispatchEvent(new Event('input', { bubbles: true })); out.hot = (m.el.querySelector('.pk-b.hot') || {}).textContent || ''; }
        out.to = m.pokerTo && m.pokerTo(); m.pokerAct('fold'); out.end = MG.run(m, () => st.phase !== 'idle'); out.keep = total() === t0; out.msg = st.msg; m.pokerAct('leave'); return out;
      });
      t.ok(r.hold && r.mine, "varsayılan oyun Texas Hold'em, sıra oyuncuya gelir", r); t.eq(r.cards, 2, 'iki kart'); t.ok(r.range && r.hot, 'kaydırıcı artırma düğmesini değiştirir', r);
      t.ok(r.end && r.keep && r.msg, 'çekilince el biter, para korunur', r);
    });

    await t.step('yirmi bir: üçe iki, berabere, battı, ikiye katlama, bölme, sigorta', async () => {
      const r = await p.evaluate(() => {
        const c = (...v) => v.map(r => ({ r, s: 0 })), R = (h, d, sp) => BJ.result({ c: c(...h), bet: 100 }, c(...d), sp);
        const out = { bj: R([1, 13], [10, 9]), push: R([10, 9], [10, 9]), pushBj: R([1, 13], [1, 12]), bust: R([10, 9, 5], [10, 6]), dBust: R([10, 5], [10, 6, 9]), split21: R([1, 13], [10, 9], true), soft: [BJ.text(c(1, 6)), BJ.text(c(1, 6, 10)), BJ.val(c(1, 1, 9))[0]] };
        G.player.money = 100; UI.openBlackjack(MG.b('gambling')); const m = UI.top(), st = m.bj; st.bet = 100;
        const play = (deck, acts) => { st.deck = [...Cards.deck(2), ...c(...deck).reverse()]; st.bet = 100; const m0 = Math.round(G.player.money * 100); m.bjAct('deal'); for (const a of acts) { MG.run(m, () => st.wait > 0 || st.phase === 'deal'); m.bjAct(a); } MG.run(m, () => st.phase !== 'bet' || st.wait > 0); return Math.round(G.player.money * 100) - m0; };
        out.dbl = play([6, 5, 5, 10, 10, 13], ['dbl']);                 // 11 → 21, krupiye 15 → battı: +200
        out.split = play([8, 6, 8, 10, 10, 10, 9], ['split', 'stand', 'stand']);   // 18 ve 18, krupiye 16 + 9 battı: +200
        out.hands = st.hands.length;
        out.ins = play([10, 1, 9, 13], ['ins']);                        // sigorta 50 → krupiyede yirmi bir: başa baş
        out.noins = play([10, 1, 9, 13], ['noins']); m.bjAct('leave'); return out;
      });
      t.eq([r.bj, r.push, r.pushBj, r.bust, r.dBust, r.split21], [[150, 'bj'], [0, 'push'], [0, 'push'], [-100, 'bust'], [100, 'win'], [100, 'win']], 'el sonuçları');
      t.eq(r.soft, ['7/17', '17', 21], 'as 1 ya da 11');
      t.eq([r.dbl, r.split, r.hands, r.ins, r.noins], [200, 200, 2, 0, -100], 'masada para', r);
    });

    await t.step('bilardo fiziği: düz vuruşta cep, bantta sekme, alttan vuruş geri çeker, üstten izletir', async () => {
      const r = await p.evaluate(() => {
        const mk = (balls) => ({ mode: '7', balls, potted: [], first: null, snd: { click: 0, cush: 0, pot: 0 } }), run = (st) => { let k = 0; while (BL.moving(st) && k++ < 9000) BL.step(st, 1 / 360); };
        const [px, py] = BL.pockets()[5], o = BL.ball(1, px - 40, py - 20), a = Math.atan2(20, 40), c = BL.ball(0, o.x - Math.cos(a) * 60, o.y - Math.sin(a) * 60), s1 = mk([c, o]); BL.strike(c, a, 0.45); run(s1);
        const c2 = BL.ball(0, 100, 90), s2 = mk([c2]); let minY = 999; BL.strike(c2, -Math.PI / 2, 0.6); while (BL.moving(s2)) { BL.step(s2, 1 / 360); minY = Math.min(minY, c2.y); }
        const spin = (top) => { const q = BL.ball(0, 60, 62), w = BL.ball(1, 100, 62), st = mk([q, w]); BL.strike(q, 0, 0.3, top); for (let k = 0; k < 260; k++) BL.step(st, 1 / 360); return Math.round(q.x - 94.4); };
        const side = (e) => { const q = BL.ball(0, 100, 90), st = mk([q]); BL.strike(q, -Math.PI / 2, 0.4, 0, e); for (let k = 0; k < 420; k++) BL.step(st, 1 / 360); return Math.round(q.x - 100); };
        return { pot: [o.in, c.in], minY: minY >= BL.T + BL.r - 0.05, back: c2.y > minY + 15, spin: [-1, 0, 0.8].map(spin), side: [-1, 0, 1].map(side) };
      });
      t.eq(r.pot, [true, false], 'hedef top cebe girdi, beyaz masada kaldı'); t.ok(r.minY && r.back, 'bant topu geri seker', r);
      t.ok(r.spin[0] < -5 && r.spin[1] > r.spin[0] + 10 && r.spin[2] > r.spin[1] + 5, 'çek ve izle', r.spin); t.ok(r.side[0] * r.side[2] < 0 && Math.abs(r.side[1]) <= 1, 'yan falso bantta iki yana ayırır', r.side);
    });

    await t.step('bilardo kuralları: takım, sıra, faul, siyah top', async () => {
      const r = await p.evaluate(() => {
        const mk = (group, gone, turn = 0) => { const st = { mode: '8', balls: BL.rack('8'), potted: [], first: null, group, score: [0, 0], turn, brk: false }; for (const b of st.balls) if (gone.includes(b.n) && !b.cue) b.in = true; return st; };
        const B = (st, n) => st.balls.find(b => b.n === n), go = (st, first, pot) => { const ok = BL.legal(st, st.turn); st.first = first === null ? null : B(st, first); st.potted = pot.map(n => { B(st, n).in = true; return B(st, n); }); const j = BL.judge(st, ok); return [j.foul, j.again, j.over, j.win, st.turn, st.group.join()]; };
        const rack = BL.rack('8'), k = rack.slice(1); const dz = [1, 2, 3, 4, 5, 6, 7];
        return { black: k[4].n, corners: (k[10].n > 8) !== (k[14].n > 8), n: new Set(rack.map(b => b.n)).size, open: go(mk([null, null], []), 3, [3]), wrong: go(mk(['dz', 'st'], []), 9, []), none: go(mk(['dz', 'st'], []), null, []), scratch: go(mk(['dz', 'st'], []), 1, [1, 0]), miss: go(mk(['dz', 'st'], []), 1, []),
          early: go(mk(['dz', 'st'], []), 1, [8]), win: go(mk(['dz', 'st'], dz), 8, [8]), winScratch: go(mk(['dz', 'st'], dz), 8, [8, 0]), oppWin: go(mk(['st', 'dz'], dz, 1), 8, [8]), only8: BL.legal(mk(['dz', 'st'], dz), 0).map(b => b.n) };
      });
      t.ok(r.black === 8 && r.corners && r.n === 16, 'dizilim: siyah ortada, köşelerde bir düz bir çizgili', r);
      t.eq(r.open, ['', true, false, false, 0, 'dz,st'], 'ilk düşen top takımı belirler, sokan yine vurur');
      t.eq([r.wrong[0], r.none[0], r.scratch[0]], ['wrong', 'none', 'scratch'], 'fauller'); t.eq([r.wrong[4], r.scratch[4], r.miss[4], r.miss[0]], [1, 1, 1, ''], 'faulde ve ıskada sıra döner');
      t.eq([r.early.slice(2, 4), r.win.slice(2, 4), r.winScratch.slice(2, 4), r.oppWin.slice(2, 4)], [[true, false], [true, true], [true, false], [true, false]], 'siyah: erken kaybettirir, takım bitince kazandırır'); t.eq(r.only8, [8], 'takım bitince yalnız siyah');
    });

    await t.step('bilardo: farede geri çekip bırakma, dokunmatikte nişan çevirme ve istaka çubuğu, faulden sonra beyazı taşıma', async () => {
      const r = await p.evaluate(async () => {
        const w = (n) => new Promise(res => { let k = 0; const f = () => (++k > n ? res() : requestAnimationFrame(f)); f(); });
        G.player.money = 60; UI.openBilliards(null); const m = UI.top(), st = m.billiards, cv = m.el.querySelector('.bl-cv'); await w(3); m.el.querySelector('[data-a="go"]').click(); await w(2);
        const R = cv.getBoundingClientRect(), S = Math.min(R.width / BL.W, R.height / BL.H), ox = (R.width - BL.W * S) / 2, oy = (R.height - BL.H * S) / 2, X = (x) => ox + x * S, Y = (y) => oy + y * S, c = st.balls[0], out = {};
        MG.pt(cv, 'pointermove', X(c.x), Y(c.y - 40)); out.hover = Math.abs(st.ang + Math.PI / 2) < 0.03;
        MG.pt(cv, 'pointerdown', X(c.x), Y(c.y - 30)); MG.pt(cv, 'pointermove', X(c.x), Y(c.y - 4)); out.pull = Math.round(st.pull * 100); MG.pt(cv, 'pointermove', X(c.x), Y(c.y - 30)); MG.pt(cv, 'pointerup', X(c.x), Y(c.y - 30)); out.cancel = st.phase === 'aim' && st.pull === 0;
        // dokunmatik: kısa dokunuş topa döner, parmak gezdirme ince çevirir
        const b = st.balls.find(q => q.n === 8); MG.pt(cv, 'pointerdown', X(b.x), Y(b.y), 'touch'); MG.pt(cv, 'pointerup', X(b.x), Y(b.y), 'touch'); out.tap = Math.abs(st.ang - Math.atan2(b.y - c.y, b.x - c.x)) < 0.05;
        const a0 = st.ang; MG.pt(cv, 'pointerdown', X(c.x + 80), Y(c.y), 'touch'); for (let k = 1; k <= 10; k++) MG.pt(cv, 'pointermove', X(c.x + 80), Y(c.y + k * 2), 'touch'); out.lens = st.lens; MG.pt(cv, 'pointerup', X(c.x + 80), Y(c.y + 20), 'touch'); out.turn = st.ang - a0; out.still = st.phase;
        const pw = m.el.querySelector('.bl-pw'), H = pw.getBoundingClientRect().height; st.ang = 0; MG.pt(pw, 'pointerdown', 20, 20, 'touch'); MG.pt(pw, 'pointermove', 20, 20 + H * 0.6, 'touch'); out.power = Math.round(st.pull * 100); MG.pt(pw, 'pointerup', 20, 20 + H * 0.6, 'touch'); out.shot = st.phase;
        MG.run(m, () => st.phase === 'roll', 4000); out.after = st.phase !== 'roll';
        // beyaz serbest: sürüklenir, başka topun üstüne konmaz
        st.phase = 'aim'; st.turn = 0; st.hand = true; st.move = false; BL.respot(st); const x0 = c.x, y0 = c.y; MG.pt(cv, 'pointerdown', X(x0), Y(y0), 'touch'); MG.pt(cv, 'pointermove', X(x0 + 20), Y(y0 + 12), 'touch'); MG.pt(cv, 'pointerup', X(x0 + 20), Y(y0 + 12), 'touch'); out.moved = Math.round(Math.hypot(c.x - x0 - 20, c.y - y0 - 12)) <= 6 && !st.move && st.phase === 'aim';
        const q = st.balls.find(v => !v.cue && !v.in); BL.spot(st, c, q.x, q.y); out.free = Math.hypot(c.x - q.x, c.y - q.y) >= 2 * BL.r; m.update(0.01); UI.pop(m); return out;
      });
      t.ok(r.hover, 'fare nişanı gösterir', r); t.ok(r.pull > 30 && r.cancel, 'geri çekince güç artar, geri itince vazgeçilir', r); t.ok(r.tap && r.turn > 0.05 && r.turn < 0.4 && r.lens && r.still === 'aim', 'dokunmatik nişan', r);
      t.ok(r.power > 60 && r.shot === 'roll' && r.after, 'istaka çubuğu bırakınca vurur', r); t.ok(r.moved && r.free, 'beyaz taşınır, üst üste binmez', r);
    });

    await t.step('dart: sayılar, 301 fazla gelen tur, Saat Turu, Sayı Toplama', async () => {
      const r = await p.evaluate(() => {
        const bad = []; for (const n of DT.N) for (const k of [1, 2, 3]) { const h = DT.score(...DT.spot(n, k)); if (h.n !== n || h.k !== k || h.p !== n * k) bad.push([n, k]); }
        const g = DT.fresh('301'); g.sc[0] = 40; const h = (n, k) => DT.score(...DT.spot(n, k)); DT.apply(g, h(10, 1)); const bust = DT.apply(g, h(20, 3)), sc = g.sc[0]; DT.endTurn(g); g.turn = 0; const w = DT.apply(g, h(20, 2));
        const c = DT.fresh('clock'); DT.apply(c, h(1, 1)); DT.apply(c, h(5, 1)); DT.apply(c, h(2, 3)); const cl = c.sc[0]; c.sc[0] = 12; const cw = DT.apply(c, h(12, 2)).win;
        const s = DT.fresh('sum'); let end = null, k = 0; while (end === null && k++ < 40) { for (let i = 0; i < 3; i++) DT.apply(s, h(s.turn ? 1 : 20, 1)); end = DT.endTurn(s); }
        return { bad, bull: [DT.score(0, 0).p, DT.score(12, 0).p, DT.score(0, 200).p], bust: bust.bust, sc, win: w.win, cl, cw, end, rounds: s.rounds[0].length, spread: [DT.spread(0), DT.spread(0.85), DT.spread(1.8), DT.spread(4), DT.spread(0.85, 80)].map(Math.round) };
      });
      t.eq(r.bad, [], 'yirmi sayının tek, çift ve üçlü yerleri'); t.eq(r.bull, [50, 25, 0], 'orta ve tahta dışı'); t.ok(r.bust && r.sc === 40 && r.win, 'fazla gelen tur silinir, tam sıfır kazanır', r);
      t.ok(r.cl === 3 && r.cw, 'Saat Turu sırayla ilerler', r); t.ok(r.end === 0 && r.rounds === 5, 'Sayı Toplama beş turda biter', r); t.ok(r.spread[1] < r.spread[0] / 2 && r.spread[1] === r.spread[2] && r.spread[3] > r.spread[2] && r.spread[4] > r.spread[1], 'halka küçülür, el yorulur, sarhoşluk büyütür', r.spread);
    });

    await t.step('dart: basılı tutup bırakınca atılır, kısa dokunuş yalnız nişanı taşır, rakip oynar, oyun biter', async () => {
      const r = await p.evaluate(async () => {
        const w = (n) => new Promise(res => { let k = 0; const f = () => (++k > n ? res() : requestAnimationFrame(f)); f(); });
        G.player.money = 10; UI.openDarts(MG.b('saloon')); const m = UI.top(), st = m.darts, cv = m.el.querySelector('.bl-cv'), out = {}; st.bet = 0.5; await w(3); const m0 = G.player.money; m.el.querySelector('[data-a="go"]').click(); out.paid = Math.round((m0 - G.player.money) * 100); await w(2);
        const R = cv.getBoundingClientRect(); MG.pt(cv, 'pointerdown', R.width * 0.3, R.height * 0.5, 'touch'); MG.pt(cv, 'pointerup', R.width * 0.3, R.height * 0.5, 'touch'); out.tap = st.g.n === 0 && !st.fly;
        const x0 = st.rx; MG.pt(cv, 'pointerdown', 200, 200, 'touch'); MG.pt(cv, 'pointermove', 220, 200, 'touch'); out.drag = st.rx > x0; for (let k = 0; k < 18; k++) m.update(0.05); out.zoom = st.zoom > 1.2; const spr = st.spr; MG.pt(cv, 'pointerup', 220, 200, 'touch'); out.fly = !!st.fly && spr < 30;
        MG.run(m, () => st.fly, 100); out.n = st.g.n; out.stuck = st.darts.length;
        for (let k = 0; k < 600 && st.phase !== 'over'; k++) { if (st.phase === 'aim' && !st.fly) { const [x, y] = DT.target(st.g, 10); st.rx = x; st.ry = y; st.hold = 0.86; m.update(0.001); MG.pt(cv, 'pointerdown', 5, 5, 'touch'); st.rx = x; st.ry = y; st.hold = 0.9; m.update(0.01); MG.pt(cv, 'pointerup', 5, 5, 'touch'); } MG.run(m, () => st.fly || (st.phase !== 'aim' && st.phase !== 'over'), 4000); }
        out.over = st.phase; out.zero = st.g.sc.includes(0); out.gain = Math.round((G.player.money - m0) * 100); out.won = st.won; UI.pop(m); return out;
      });
      t.eq(r.paid, 50, 'bahis ödendi'); t.ok(r.tap && r.drag && r.zoom && r.fly, 'dokunmatik nişan ve atış', r); t.ok(r.n === 1 && r.stuck === 1, 'dart saplanır', r);
      t.ok(r.over === 'over' && r.zero, 'oyun sıfırda biter', r); t.eq(r.gain, r.won === 0 ? 50 : -50, 'kazanan bahsin iki katını alır', r);
    });

    await t.step('dünyada: salon, kumarhane ve cantinalarda dart tahtası; bilardo masası olan yerde bilardo; tahtanın önünde durulur', async () => {
      const r = await p.evaluate(() => {
        UI.closeAll(); const L = G.world.buildings.filter(b => ['saloon', 'gambling', 'cantina'].includes(b.type) && b.enter), out = { n: L.length, no: L.filter(b => !G.hasFurn(b, O.DARTBOARD)).length, solid: SOLID_O[O.DARTBOARD] };
        const s = MG.b('saloon'), find = (b, o) => { for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) if (G.world.obj[y * WW + x] === o) return y * WW + x; return -1; }, i = find(s, O.DARTBOARD);
        out.acts = G.furnActions(s, O.DARTBOARD, i).acts.map(a => a.n); out.menu = UI.svcItems(s, 'darts').length; const bl = L.find(b => G.hasFurn(b, O.BILLIARD)); out.bil = bl ? G.furnActions(bl, O.BILLIARD, find(bl, O.BILLIARD)).acts.map(a => a.n) : ['yok']; out.noBil = UI.svcItems(L.find(b => !G.hasFurn(b, O.BILLIARD)), 'billiards').length;
        G.clock = 13 * 60; TH.goto((i % WW) * 16 + 8, Math.floor(i / WW) * 16 + 20); out.here = TH.actions(); return out;
      });
      t.ok(r.n > 5 && r.no === 0, 'hepsinde tahta var', r); t.ok(!r.solid, 'tahtanın altından geçilir'); t.eq([r.acts, r.menu, r.bil, r.noBil], [['Dart Oyna'], 1, ['Bilardo Oyna'], 0], 'eylemler'); t.ok(r.here.includes('Dart Oyna'), 'yanına gidince çıkar', r.here);
    });

    await t.step('gerçek fareyle: bilardoda geri çek ve bırak, dartta basılı tut ve bırak', async () => {
      const box = (sel) => p.evaluate((q) => { const r = UI.top().el.querySelector(q).getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }, sel), wait = (fn) => p.waitForFunction(fn, null, { timeout: 8000 }).then(() => true, () => false), out = {};
      await p.evaluate(() => { UI.closeAll(); G.player.money = 40; UI.openBilliards(null); }); await t.sleep(200); await p.click('.gtable [data-a="go"]'); await t.sleep(100);
      let [x, y, w, h] = await box('.bl-cv'); await p.mouse.move(x + w * 0.7, y + h * 0.5, { steps: 4 }); await p.mouse.down(); await p.mouse.move(x + w * 0.35, y + h * 0.5, { steps: 8 }); out.pull = await p.evaluate(() => Math.round(UI.top().billiards.pull * 100)); await p.mouse.up();
      out.roll = await wait(() => UI.top().billiards.phase !== 'aim'); out.moved = await wait(() => UI.top().billiards.balls.some(b => !b.cue && Math.hypot(b.vx, b.vy) > 1));
      await p.evaluate(() => { UI.closeAll(); UI.openDarts(null); }); await t.sleep(200); await p.click('.gtable [data-a="go"]'); await t.sleep(100);
      [x, y, w, h] = await box('.bl-cv'); await p.mouse.move(x + w * 0.5, y + h * 0.45, { steps: 4 }); await p.mouse.down(); await t.sleep(700); await p.mouse.up(); out.thrown = await wait(() => UI.top().darts.g.n >= 1 && UI.top().darts.darts.length >= 1); await p.evaluate(() => UI.closeAll());
      t.ok(out.pull > 25 && out.roll && out.moved, 'bilardo vuruşu', out); t.ok(out.thrown, 'dart atışı', out);
    });

    await t.step('telefon: dört oyun ekrana sığar, düğmeler dokunulacak boyda', async () => {
      await p.setViewportSize({ width: 740, height: 340 });
      const r = await p.evaluate(async () => {
        const w = (n) => new Promise(res => { let k = 0; const f = () => (++k > n ? res() : requestAnimationFrame(f)); f(); }), out = {}; Input.device = 'touch'; document.body.classList.add('touch'); G.player.money = 60;
        const look = (k) => { const el = UI.top().el, P = el.getBoundingClientRect(), bar = [...el.querySelectorAll('.gt-bar button, .gt-seg button')].filter(e => e.offsetParent).map(e => e.getBoundingClientRect()), main = el.querySelector('.gt-main').getBoundingClientRect(); out[k] = { full: P.width >= innerWidth - 2 && P.height >= innerHeight - 2, taş: MG.fits('.gtable button, .gtable .bl-pl, .gtable canvas'), küçük: bar.filter(q => q.height < 32 || q.width < 32).length, masa: Math.round(main.height / innerHeight * 100) }; };
        UI.openPoker(MG.b('saloon'), 'holdem'); await w(4); UI.top().pokerAct('deal'); MG.run(UI.top(), () => Holdem.toAct(UI.top().poker) !== 0 && UI.top().poker.phase !== 'idle'); await w(3); look('poker'); UI.top().pokerAct('leave');
        UI.openBlackjack(MG.b('saloon')); await w(4); look('yirmi bir'); UI.pop(); UI.openBilliards(null); await w(4); look('bilardo'); UI.top().el.querySelector('[data-a="go"]').click(); await w(3); look('bilardo2'); UI.pop(); UI.openDarts(null); await w(4); look('dart'); UI.pop(); UI.closeAll(); return out;
      });
      for (const k in r) t.ok(r[k].full && !r[k].taş && !r[k].küçük && r[k].masa > 75, k + ': tam ekran, taşma yok, düğmeler büyük', r[k]);
    });
  },
};
