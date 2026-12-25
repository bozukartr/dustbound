'use strict';
/* Sokakta panayır (js/streetfair.js): yer seçimi, tezgâhlar, çalışanlar, sakinler, at yarışı, turnuvalar, kapanış ve kayıt */
module.exports = {
  name: 'Sokakta panayır',
  timeout: 240000,
  async run(t) {
    const p = await t.newGame();
    await p.evaluate(() => {
      window.run = (s, f) => { for (let i = 0; i < 30 * s; i++) { G.update(1 / 30); if (f && f(i)) return true; } return false; };
      window.fair = (id, h) => { const q = TH.town(id); G.firm.fair = { t: q.id, until: G.bday + 2 }; if (h !== undefined) G.clock = Math.floor(G.clock / 1440) * 1440 + h * 60; G.weather = { type: 'clear', t: 99999, i: 0, cloud: 0.1, fogI: 0 }; return q; };
      window.off = () => { if (G._fairS) G.fairClean(); G.firm.fair = null; };
    });

    await t.step('her kasabada boş bir alan ve bayrağa kadar temiz bir yarış yolu bulunur', async () => {
      const r = await p.evaluate(() => {
        const W = G.world, bad = [], out = { n: 0, race: 0 }; const f0 = G.firm.fair;
        for (const q of W.towns) {
          G.firm.fair = { t: q.id, until: G.bday + 2 }; const s = G.fairSite(q); out.n++; if (!s || s.none) { bad.push([q.id, 'yer yok']); continue; }
          for (let y = 1; y < FAIR.D; y++) for (let x = -8; x <= 8; x++) { const px = s.x + x * 16, py = s.y + y * 16; if (W.buildingAtPx(px, py) || W.isWaterPx(px, py) || W.railNear(px, py, 20)) bad.push([q.id, 'engel', x, y]); }
          if (W.lots.some(l => l.x * 16 < s.x + 130 && (l.x + l.w) * 16 > s.x - 130 && l.y * 16 < s.y + 185 && (l.y + l.h) * 16 > s.y)) bad.push([q.id, 'arsa']);
          const R = G.fairRoute(q); if (!R) continue; out.race++; if (R.L < FAIR.MIN || R.pts.some(a => W.railNear(a[0], a[1], 40) || W.isWaterPx(a[0], a[1]) || W.blocked(a[0], a[1], 6))) bad.push([q.id, 'yarış yolu']);
        }
        G.firm.fair = f0; return Object.assign(out, { bad: bad.slice(0, 6) });
      });
      t.eq(r.bad, [], 'panayır yeri'); t.eq(r.race, r.n, 'yarış yolu olan kasaba');
    });

    await t.step('tezgâhlar, bando ve çalışanlar gelir; sakinler işten sonra oradadır, kimse tezgâhın içinde durmaz', async () => {
      const r = await p.evaluate(() => {
        const q = fair('harlow', 16.2), s = G.fairSite(q); TH.goto(s.x + 20, s.y + 176); run(62); run(40, () => G._fairS.ppl.filter(n => !n.remove && dist(n.x, n.y, n.cer.x, n.cer.y) < 26).length >= 7); const S = G._fairS, L = G.ents.filter(e => e.res && e.plan && e.plan.act === 'cer' && !e.remove), at = L.filter(e => dist(e.x, e.y, e.plan.x, e.plan.y) < 9);
        return { late: S.ppl.filter(n => n.remove || dist(n.x, n.y, n.cer.x, n.cer.y) >= 26).map(n => [n.cer.k, Math.round(n.x - n.cer.x), Math.round(n.y - n.cer.y), n.state, n.remove, n.dead, n.cer.until, n.pauseT, n.stuck, !!n.nav, G.world.blocked(n.cer.x, n.cer.y, 4), n.t, n.hp]), props: S.props.map(o => o.type).sort().join(), staff: S.ppl.filter(n => !n.remove && dist(n.x, n.y, n.cer.x, n.cer.y) < 26).map(n => n.cer.k).sort().join(), n: L.length, at: at.length, band: G._band.L.length, bx: G._band.L.every(e => dist(e.x, e.y, s.x, s.y + 96) < 60),
          inside: G.ents.filter(e => e.kind === 'npc' && !(e.cer && e.cer.k === 'tezgah') && S.hits.some(o => Math.abs(e.x - o.x) < o.hit[0] - 1 && Math.abs(e.y - o.y) < o.hit[1] - 1)).map(e => e.name), rid: S.rid.length, rum: 1, seen: G.firm.fair.seen };
      });
      t.eq(r.props, 'dartstand,flags,flags,gate,pole,poster,stall,stall,stall,stall,table', 'eşyalar'); t.eq(r.staff, 'bilek,dart,hakem,tezgah,tezgah,tezgah,tezgah', 'çalışanlar ' + JSON.stringify(r.late));
      t.ok(r.n >= 10 && r.at >= r.n * 0.55, 'sakinler panayırda', r); t.ok(r.band === 3 && r.bx, 'bando alanda', r); t.eq(r.inside, [], 'tezgâhın içinde kimse yok'); t.eq(r.rid, 4, 'dört binici'); t.eq(r.seen, 1, 'panayır bildirimi');
    });

    await t.step('tezgâhtan alışveriş; bilek güreşi turnuvası üç galibiyetle ödül verir, dartta yenilen elenir', async () => {
      const r = await p.evaluate(() => {
        const S = G._fairS, P = G.player, st = S.ppl.filter(n => n.cer.k === 'tezgah'), out = {}; P.money = 20;
        out.shops = st.map(n => { const a = G.fairActs(n); a[0].fn(); const m = UI.top(), k = m.opts || m, items = document.querySelectorAll('.modal .m-item, .modal [data-i]').length; UI.closeAll(); return items > 1; });
        const arm = S.ppl.find(n => n.cer.k === 'bilek'), a0 = P.money; let foes = [];
        for (let k = 0; k < 3; k++) { G.fairActs(arm)[0].fn(); const m = UI.top(); foes.push(document.querySelector('.modal.arm .p-sub').textContent); m.arm.start = 0; m.arm.pos = 0.06; m.born = -9; m.update(0.001); Input.pressed0 = Input.pressed; Input.pressed = (q) => q === 'confirm'; m.arm.pos = 0.05; m.update(0.001); m.update(0.001); Input.pressed = Input.pressed0; if (m.alive) UI.pop(m); }
        out.arm = Math.round((P.money - a0) * 100) / 100; out.foes = new Set(foes).size; out.after = G.fairActs(arm).map(a => a.n);
        const dart = S.ppl.find(n => n.cer.k === 'dart'); G.fairActs(dart)[0].fn(); const d = UI.top(), D = d.darts; out.mode = D.g.mode; out.bets = !!document.querySelector('.darts .pk-ante') || !!document.querySelector('.darts .gt-seg'); const m1 = P.money;
        document.querySelector('.darts [data-a="go"]').click(); out.live = D.phase !== 'bet'; out.free = P.money === m1; d.opts.onBack(); d.opts.onBack(); out.closed = !d.alive; out.out = S.f.dart.out === 1; out.dn = G.fairActs(dart).map(a => a.n).join(); UI.closeAll(); return out;
      });
      t.eq(r.shops, [true, true, true, true], 'dört tezgâh açılır'); t.eq(r.arm, 5, '1$ giriş, 6$ ödül'); t.ok(r.foes >= 2 && r.after.length === 1, 'üç rakip, bir kez', r);
      t.ok(r.mode === 'sum' && !r.bets && r.live && r.free, 'dart: tek girişle, bahissiz', r); t.ok(r.closed && r.out && !/Turnuva/.test(r.dn), 'masadan kalkan elenir', r);
    });

    await t.step('at yarışı: eyerden yazılınır, çizgide sayılır, bayraktan dönülür; derece ve ödül verilir, eski hedef geri gelir', async () => {
      const r = await p.evaluate(() => {
        const S = G._fairS, R = S.route, P = G.player, h = G.horse, out = {}, a = G.raceSlot(R, 4, -14); G.clock = Math.floor(G.clock / 1440) * 1440 + 15 * 60 + 5; S.auto = G.day * 24 + 15; if (!S.open) run(2); run(60, () => !G._race && G.raceReady(S) === 4);
        h.dead = false; h.x = a[0]; h.y = a[1]; h.spd = 0; TH.goto(h.x, h.y); P.mount(h, true); P.mountAnim = null; run(3); const ref = S.ppl.find(n => n.cer.k === 'hakem'); h.x = P.x = ref.x + 20; h.y = P.y = ref.y; G.waypoint = { x: 1000, y: 1000, n: 'Eski' };
        const it = G.findInteraction(); out.act = it.actions[0].n; it.actions[0].fn(); out.st = G._race && G._race.st; const Z = G._race, m0 = P.money; h.x = P.x = Z.s[0]; h.y = P.y = Z.s[1]; h.spd = 0; run(6, () => Z.st === 'run'); out.go = Z.st; out.wp = G.waypoint.n;
        // oyuncu yol boyunca sabit hızla sürer; bayrağın çevresinden döner
        let s = 0, away = 0; const jump = []; const last = new Map(), V = 172, dt = 1 / 30;
        const end = (i) => { if (!Z.me) return true; s += V * dt; const [x, y] = G.raceAt(R, s < R.L ? s : R.L * 2 - s); h.x = P.x = x; h.y = P.y = y; h.spd = 0; for (const n of S.rid) { const b = last.get(n); if (b && dist(b[0], b[1], n.x, n.y) > 14) jump.push([i, n.race && n.race.k, n.race && n.race.fin, n.state, b.map(Math.round), Math.round(n.x), Math.round(n.y), n.race && Math.round(n.race.s), Math.round(R.L), n.race && n.race.arc]); last.set(n, [n.x, n.y]); if (n.race && !n.race.fin) { const k = R.pts.reduce((m, q) => Math.min(m, dist2(q[0], q[1], n.x, n.y)), 1e9); if (k > 80 * 80) away++; } } return false; };
        for (let i = 0; i < 30 * 60 && !end(i); i++) G.update(dt); out.done = !Z.me; out.rank = Z.ord.indexOf('me') + 1; out.gain = Math.round((P.money - m0) * 100) / 100; out.away = away; out.jump = jump; out.wp2 = G.waypoint && G.waypoint.n; out.win = S.f.win;
        run(40, () => !G._race); out.over = !G._race; run(6); out.back = S.rid.filter(n => { const q = G.raceSlot(R, ...FAIR.SLOT[n.race.k]); return dist(n.x, n.y, q[0], q[1]) < 60; }).length; out.hud = document.getElementById('hud-race').className; P.dismount(); return out;
      });
      t.ok(/Yarışa Yazıl/.test(r.act) && r.st === 'line' && r.go === 'run', 'yazılma ve sayım', r); t.eq(r.wp, 'Dönüş bayrağı', 'işaret bayrakta'); t.ok(r.done && r.rank === 1 && r.gain === 12 && r.win === 1, 'birincilik ve ödül', r);
      t.eq(r.away, 0, 'biniciler yolda kalır'); t.ok(r.jump.length < 4 && r.jump.every(j => Math.hypot(j[5] - j[4][0], j[6] - j[4][1]) < 26), 'sıçramaz (arabadan yana kaçış sayılmaz)', r.jump); t.ok(r.over && r.back === 4 && r.wp2 === 'Eski' && r.hud === 'hidden', 'yarış biter, biniciler çizgiye döner', r);
    });

    await t.step('panayır biterken ekrandaki binici oyunu bozmaz: kasabadan dışarı sürer', async () => {
      const r = await p.evaluate(() => { const S = G._fairS, n = S.rid[0], keep = G.onScreen; G.onScreen = () => true; G.fairFolkOff(S); const x0 = n.x, y0 = n.y; for (let i = 0; i < 90; i++) n.update(1 / 30); G.onScreen = keep; const out = { go: dist(x0, y0, n.x, n.y), race: n.race, home: n.goHome }; n.target = null; n.state = 'walk'; n.goHome = false; n.update(1 / 30); out.st = n.state; for (const o of S.ppl) if (o.cer) o.cer.until = 20; n.remove = true; G.fairClean(); run(1.2); run(60, () => G._fairS && G._fairS.rid.length === 4); return out; });
      t.ok(r.go > 10 && !r.race && r.home && r.st !== 'walk', 'binici uzaklaşır', r);
    });

    await t.step('gece kapanır, sakinler gider; süre bitince toplanır; sahne kaydedilmez, panayırın kendisi kayıtta kalır', async () => {
      const r = await p.evaluate(() => {
        const out = {}, S = G._fairS, s = S.site; TH.goto(s.x, s.y + 176); run(4); S.rid.concat(S.ppl).forEach((n, i) => { n.name = 'Panayir' + i; }); G.saveGame(true); const raw = JSON.parse(Platform.get(slotKey(G.slot, 'auto')));
        const W = JSON.stringify(raw); out.leak = S.rid.concat(S.ppl).filter(n => W.includes('"' + n.name + '"')).map(n => n.name); out.kept = raw.biz.firm.fair && raw.biz.firm.fair.t; out.arm = raw.biz.firm.fair.arm && raw.biz.firm.fair.arm.n;
        G.clock = Math.floor(G.clock / 1440) * 1440 + 20.6 * 60; run(75); out.open = S.open; out.staff = S.ppl.filter(n => !n.remove && !n.dead).length; out.props = S.props.filter(o => !o.remove).length; out.plan = G.residents(S.t).filter(q => G.fairPlan(q)).length;
        S.f.until = G.bday; G.firm.fair = null; TH.goto(s.x + 6000, s.y); run(8, () => !G._fairS); out.gone = !G._fairS && S.props.every(o => o.remove); out.dbg = [G.state, !!G._fairS, G._fairS === S, !!G._race, S.props.filter(o => !o.remove).length]; return out;
      });
      t.eq(r.leak, [], 'panayırcılar kaydedilmez'); t.ok(r.kept === 'harlow' && r.arm === 3, 'panayır kayıtta', r); t.ok(!r.open && r.staff === 0 && r.props === 11 && r.plan === 0, 'gece kapalı', r); t.ok(r.gone, 'toplandı', r.dbg);
    });
  },
};
