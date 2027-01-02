'use strict';
module.exports = {
  name: 'Yol notları, göç ve kişisel programlar',
  async run(t) {
    const page = await t.newGame({ init: () => { window.__testSeed = 13; } });
    await t.step('Her iz yürünebilir ve son sayfadan da başlanabilir', async () => {
      const result = await page.evaluate(() => {
        const W = G.world, pages = W.pois.filter(p => p.type === 'trail');
        const open = pages.every(p => W.obj[p.ty*WW+p.tx] === O.FIELDNOTE && !W.blocked(p.x,p.y+16,4));
        const g = Object.create(G);
        let paid = 0;
        Object.assign(g, { fieldNotes: {}, discovered: new Set(), rumored: new Set(),
          earn: n => { paid += n; }, skillXp() {}, revealAt() {} });
        const info = UI.info;
        try {
          UI.info = () => {};
          for (const p of [...pages].reverse()) { g.readTrail(p); g.readTrail(p); }
        } finally { UI.info = info; }
        return { open, total: pages.length, read: Object.keys(g.fieldNotes).length, hints: g.rumored.size, paid };
      });
      t.ok(result.open && result.total === 24 && result.read === 24 && result.hints >= 6 && result.paid === 72,
        'Altı öykü ayrı ayrı ve birer defa ödül vermeli', result);
    });
    await t.step('Kişilik sabit kalır, yorgunluk ve tedirginlik kararı değiştirir', async () => {
      const result = await page.evaluate(() => {
        const g = Object.create(G), town = G.world.towns[0];
        const r = { id: 'schedule-test', t: town, occ: 'laborer', jit: 0, soc: .7, home: town.buildings[0] };
        g.resMem = {}; g.clock = 1440 + 17*60;
        const first = g.personalDay(r);
        g.resMem[r.id] = { lateNight: 1, threat: 1 };
        g.clock += 1440;
        const next = g.personalDay(r), plan = g.schedule(r);
        let line = '';
        g.askPlans({ res:r, plan, say: l => { line = l; } });
        const replay = g.personalDay({ ...r, today:null });
        return next.tired && next.scared && next.duty === first.duty && next.short > 0 &&
          plan.act === 'home' && !!line && JSON.stringify(next) === JSON.stringify(replay);
      });
      t.ok(result, 'Ertesi günkü program aynı kayıtta yinelenebilmeli');
    });
    await t.step('Kepenk, tezgâhtar ve işyeri aynı saatleri izler', async () => {
      const result = await page.evaluate(() => {
        const g = Object.create(G), town = G.world.towns.find(t => t.buildings.some(b => b.type === 'general'));
        const shop = { ...town.buildings.find(b => b.type === 'general'), kOpen:true };
        const owner = { id:'owner-test', t:town, jit:0, occ:'keeper', work:shop, home:town.buildings[0] };
        g.keeperRun = () => owner; g.bizOf = () => null;
        g.resMem = { 'owner-test': { robbed: 0 } }; g.clock = 1440+12*60;
        const open = g.isOpen(shop) && g.schedule(owner).act === 'in';
        g.clock = 1440+21*60;
        return open && !g.isOpen(shop) && g.schedule(owner).act === 'home' && !!g.shopNotice(shop);
      });
      t.ok(result, 'Erken paydosla birlikte dükkânın hizmeti de bitmeli');
    });
    await t.step('Göç eden kişi tek bir kasabada yaşar, emekli şerif kimliğini korur', async () => {
      const result = await page.evaluate(() => {
        const g = Object.create(G);
        const towns = G.world.towns.map(t => ({ ...t, _res:null, spawned:false,
          buildings:t.buildings.map(b => ({ ...b, staffNpc:null })) }));
        Object.assign(g, { world: { towns, climateAt: (x, y) => G.world.climateAt(x, y) }, ents:[], settlement:null, resMem:{}, clock:0, horse:null });
        const office = towns.find(t => t.buildings.some(b => b.type === 'sheriff' && !b.shut));
        const id = g.sheriffId(office), start = g.population(), term = g.serviceYears(office);
        let steady = true, top = 0;
        for (let d = 1; d <= g.dpy*term; d++) {
          g.clock = d*1440+480;
          g.settleDay(d);
          const now = g.population();
          g.settleDay(d);
          steady &&= g.population() === now; top = Math.max(top, now);
          if (d === 1) {
            const p = g.settlement.people[0];
            p.to = towns.find(t => t.id !== p.town && !t.ghost).id;
            g.resMem[p.id] = { op: 22 };
          }
        }
        g.settlement = JSON.parse(JSON.stringify(g.settlement));
        const all = towns.flatMap(t => g.residents(t));
        const migrant = all.find(r => r.id === 'arrival:1:0');
        const cap = towns.reduce((a, t) => a + g.popCap(t), 0); return { steady, grew: g.settlement.people.length > 3, held: top < Math.max(start, cap) * 1.25, distinct: new Set(all.map(r => r.id)).size === all.length,
          moved: !!migrant?.record.from && g.opOf(migrant) === 22, employee: all.some(r => r.occ === 'employee' && r.work),
          retired: all.some(r => r.id === id && r.occ === 'elder' && r.record.retired === term) && id !== g.sheriffId(office) };
      });
      t.ok(Object.values(result).every(Boolean), 'Göç, çalışanlar ve görev değişimi', result);
    });
    await t.step('Kayıt yuvası yerleşimi ve okunan notu korur', async () => {
      const ok = await page.evaluate(async () => {
        const p = G.world.pois.find(p => p.type === 'trail');
        G.fieldNotes[p.id] = true;
        G.advanceClock(1440);
        const saved = G.settlement.people[0];
        G.saveGame(true,'manual');
        if (!await G.loadGame(G.slot,'manual')) return false;
        const town = G.world.towns.find(t => t.id === saved.town);
        return G.fieldNotes[p.id] && G.residents(town).filter(r => r.id === saved.id).length === 1;
      });
      t.ok(ok, 'Yükleme göçmeni çoğaltmamalı');
    });
  },
};
