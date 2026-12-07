'use strict';
/* Kasaba sakinleri binalara yürüyerek girer, kapıda kaybolmaz (js/townlife.js walkIn, js/npcmind.js interiorRoute):
   dükkân sahibi sabah gelip kapıyı açar (saat gelince dükkân kendiliğinden açılmaz), içeri yürür, tezgâhın arkasına geçip
   tezgâhtar olur; müşteri içeri yürür, tezgâhın önünde bakınır, kapıdan yürüyerek çıkar; saloona gelen boş bir sandalyeye
   yürüyüp oturur; akşam sahibi tezgâhtan kalkar, kapıdan çıkar, çıkınca dükkânı kilitler. Her dükkânda tezgâhın arkasına
   kapıdan yürüyerek varılır (js/world.js staffPassage) */
module.exports = {
  name: 'Binalara yürüyerek girme, dükkânı sahibinin açması',
  timeout: 300000,
  async run(t) {
    const p = await t.newGame({});
    await p.evaluate(() => {
      UI.closeAll(); G.godMode = true; G.eventT = 1e9;
      window.RUN = (sec, fn) => { for (let f = 0; f < Math.round(sec * 30); f++) { G.fno++; G.update(1 / 30); G.player.hp = G.player.maxHp; if (fn && fn()) return true; } return false; };
      window.TW = G.world.towns.find(x => x.id === 'harlow');
      window.SB = TW.buildings.find(b => b.type === 'general');
      window.KR = G.keeperOf(SB);
      // dükkânın yakınında (60 px) iki kare arasındaki en büyük sıçrama: ışınlanma yok
      window.JUMP = () => { let last = null, m = 0; return (e, b) => { if (!e) return m; if (last && last.e === e && dist(e.x, e.y, b.door.x, b.door.y) < 120) m = Math.max(m, Math.hypot(e.x - last.x, e.y - last.y)); last = { e, x: e.x, y: e.y }; return m; }; };
    });

    await t.step('her dükkânda tezgâhın arkasına kapıdan yürüyerek varılır', async () => {
      const r = await p.evaluate(() => {
        const bad = [];
        for (const b of G.world.buildings) {
          if (!b.enter || !b.staff || b.shut || !b.door) continue;
          const R = G.interiorRoute(b, b.door.x, b.door.y - 10, b.staff.x, b.staff.y);
          if (R.length < 2) bad.push(b.type + '@' + b.town);
        }
        return bad;
      });
      t.eq(r, [], 'çalışanın yerine yol olmayan dükkân');
    });

    await t.step('sabah: sahibi gelmeden dükkân açılmaz; sahibi kapıyı açar, içeri yürür, tezgâhın arkasında tezgâhtar olur', async () => {
      const r = await p.evaluate(() => {
        const kr = KR, b = SB;
        G.clock = Math.floor(G.clock / 1440) * 1440 + 1440 + 5 * 60 + 40;   // ertesi gün 05:40: sahibi evinde
        TH.goto(b.door.x + 40, b.door.y + 60);
        if (b.staffNpc) { b.staffNpc.remove = true; b.staffNpc = null; }
        if (kr.ent) kr.ent.remove = true; kr.ent = null; kr.inside = kr.home; b.kOpen = false;
        G.ents = G.ents.filter(e => !e.remove);
        RUN(2);
        const before = { open: G.isOpen(b), hours: G.shopHours(b) };
        let early = false, atDoor = null, inside = 0, swapped = null, last = null;
        const J = JUMP();
        RUN(150, () => {
          const e = kr.ent;
          if (G.shopHours(b) && !G.isOpen(b) && !atDoor) early = true;
          if (e && !e.staffOf) {
            J(e, b); last = { x: e.x, y: e.y };
            if (!atDoor && G.isOpen(b)) atDoor = Math.round(dist(e.x, e.y, b.door.x, b.door.y));
            if (G.world.buildingAtPx(e.x, e.y) === b) inside++;
          }
          if (e && e.staffOf === b) { swapped = { d: last ? Math.round(dist(e.x, e.y, last.x, last.y)) : -1, counter: Math.round(dist(e.x, e.y, b.staff.x, b.staff.y)) }; return true; }
          return false;
        });
        return { before, early, atDoor, inside, swapped, jump: Math.round(J(null) * 10) / 10, staff: !!(b.staffNpc && b.staffNpc.res === kr), open: G.isOpen(b) };
      });
      t.ok(!r.before.hours && !r.before.open, 'gece kapalı', r.before);
      t.ok(r.early, 'saat geldi, sahibi gelmeden kapalı', r);
      t.ok(r.atDoor !== null && r.atDoor < 20, 'sahibi kapıya gelince açıldı', r);
      t.ok(r.inside > 10, 'içeri yürüdü', r);
      t.ok(r.swapped && r.swapped.d < 18 && r.swapped.counter < 3, 'yürüdüğü yerde, tezgâhın arkasında tezgâhtar oldu', r.swapped);
      t.ok(r.jump < 6, 'ışınlanma yok', r.jump);
      t.ok(r.staff && r.open, 'tezgâhta sahibi, dükkân açık', r);
    });

    await t.step('müşteri kapıda kaybolmaz: içeri yürür, tezgâhın önünde bakınır, kapıdan yürüyerek çıkar', async () => {
      const r = await p.evaluate(() => {
        const b = SB;
        TH.inside(b); RUN(0.5);
        const r0 = G.residents(TW).find(x => x.occ === 'homemaker' && !x.dead);
        if (r0.ent) r0.ent.remove = true; r0.ent = null; r0.inside = null; G.ents = G.ents.filter(e => !e.remove);
        const n = new NPC(b.door.x + 30, b.door.y + 50, 'town', { look: r0.look, name: r0.name }); n.town = TW.id; n.keepTown = true; n.res = r0; r0.ent = n;
        r0.errDay = G.day + (G.hour >= 14 ? 0.5 : 0); r0.ei = 0; r0.errands = [b];
        n.plan = { act: 'errand', b }; n.planKey = 'errand:' + b.id; G.addEnt(n);
        const S = G.schedule; G.schedule = (r) => r === r0 ? { act: 'errand' } : S.call(G, r);
        let inside = 0, browse = null, out = false, vanished = false;
        const J = JUMP();
        try {
          RUN(80, () => {
            const e = r0.ent;
            if (!e) { vanished = true; return true; }
            J(e, b);
            if (G.world.buildingAtPx(e.x, e.y) === b) inside++;
            if (e.browseB === b && !browse) browse = { front: e.y > b.staff.y + 16, d: Math.round(dist(e.x, e.y, b.staff.x, b.staff.y)) };
            if (browse && !G.world.buildingAtPx(e.x, e.y) && dist(e.x, e.y, b.door.x, b.door.y) > 20) { out = true; return true; }
            return false;
          });
        } finally { G.schedule = S; }
        return { inside, browse, out, vanished, jump: Math.round(J(null) * 10) / 10 };
      });
      t.ok(r.inside > 10, 'içeri yürüdü', r);
      t.ok(r.browse && r.browse.front && r.browse.d < 70, 'tezgâhın önünde bakındı', r.browse);
      t.ok(r.out && !r.vanished, 'kapıdan yürüyerek çıktı', r);
      t.ok(r.jump < 6, 'ışınlanma yok', r.jump);
    });

    await t.step('saloona gelen kapıda kaybolmaz: boş bir sandalyeye yürüyüp oturur', async () => {
      const r = await p.evaluate(() => {
        const b = TW.buildings.find(x => (x.type === 'saloon' || x.type === 'cantina') && x.seats && x.seats.length);
        if (!b) return { none: true };
        TH.inside(b); RUN(0.5);
        const r0 = G.residents(TW).find(x => x.occ === 'drifter' && !x.dead) || G.residents(TW).find(x => x.occ === 'laborer' && !x.dead);
        if (r0.ent) r0.ent.remove = true; r0.ent = null; r0.inside = null; G.ents = G.ents.filter(e => !e.remove);
        const n = new NPC(b.door.x + 20, b.door.y + 40, 'town', { look: r0.look, name: r0.name }); n.town = TW.id; n.keepTown = true; n.res = r0; r0.ent = n;
        n.plan = { act: 'saloon', b }; n.planKey = 'saloon:' + b.id; G.addEnt(n);
        const S = G.schedule; G.schedule = (r) => r === r0 ? { act: 'saloon', b } : S.call(G, r);
        let inside = 0, vanished = false;
        try {
          RUN(60, () => {
            const e = r0.ent;
            if (!e) { vanished = true; return true; }
            if (G.world.buildingAtPx(e.x, e.y) === b) inside++;
            return e.state === 'sit' && e.seatB === b;
          });
        } finally { G.schedule = S; }
        const e = r0.ent;
        return { inside, vanished, sat: !!(e && e.state === 'sit' && e.seatB === b && b.patrons.includes(e)) };
      });
      if (r.none) return;
      t.ok(r.inside > 10 && !r.vanished, 'içeri yürüdü', r);
      t.ok(r.sat, 'sandalyeye oturdu, müşteri sayıldı', r);
    });

    await t.step('akşam: sahibi tezgâhtan kalkar, kapıdan yürüyerek çıkar; çıkınca dükkânı kilitler', async () => {
      const r = await p.evaluate(() => {
        const b = SB, kr = KR;
        TH.goto(b.door.x + 40, b.door.y + 60); RUN(0.5);
        if (!(b.staffNpc && b.staffNpc.res === kr)) return { noStaff: true };
        G.clock = Math.floor(G.clock / 1440) * 1440 + 23 * 60 + 5;
        let start = null, outAt = null, lockedWhileIn = false;
        const J = JUMP();
        RUN(60, () => {
          const e = kr.ent;
          if (e && !e.staffOf && !e.remove) {
            if (!start) start = Math.round(dist(e.x, e.y, b.staff.x, b.staff.y));
            J(e, b);
            const inB = G.world.buildingAtPx(e.x, e.y) === b;
            if (inB && !b.kOpen) lockedWhileIn = true;
            if (!inB && outAt === null) outAt = Math.round(dist(e.x, e.y, b.door.x, b.door.y));
          }
          return outAt !== null && !b.kOpen;
        });
        return { start, outAt, lockedWhileIn, kOpen: b.kOpen, open: G.isOpen(b), door: G.doorOpen(b), staff: !!b.staffNpc, jump: Math.round(J(null) * 10) / 10 };
      });
      t.ok(!r.noStaff, 'tezgâhta sahibi vardı', r);
      t.ok(r.start !== null && r.start < 3, 'tezgâhın arkasından yürümeye başladı', r);
      t.ok(r.outAt !== null && r.outAt < 30 && !r.lockedWhileIn, 'kapıdan çıktı; içerideyken kilitlenmedi', r);
      t.ok(!r.kOpen && !r.open && !r.door && !r.staff, 'çıkınca dükkân kilitlendi', r);
      t.ok(r.jump < 6, 'ışınlanma yok', r.jump);
    });
  },
};
