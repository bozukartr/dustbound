'use strict';
/* At alışverişi (js/horseshow.js): ahır menüsü açıkken hazırlanan sahne beklemeden açılır; satıra tıklamak yalnız atı değiştirir, düğme
   satın alır; sahne kapanınca dünya olduğu gibi döner; 3B yoksa aynı liste kâğıtta */
module.exports = {
  name: 'At alışverişi sahnesi', timeout: 260000,
  async run(t) {
    const p = await t.newGame({ gfx: 2, viewport: { width: 900, height: 506 }, init: () => { window.__d3Soft = true; window.__filmTier = 0; try { localStorage.setItem('frontiersend_settings_v1', JSON.stringify({ lang: 'tr', gfx: 2 })); } catch (e) { /* depolama yok */ } } });
    await p.evaluate(() => { UI.closeAll(); G.godMode = true; Object.assign(G.settings, { gfx: 2, gfxAuto: false }); G.applySettings(); window.__testNoCine = false; G.player.money = 5000; G.clock = Math.floor(G.clock / 1440) * 1440 + 660; const b = G.world.buildings.find(q => q.type === 'stable' && q.town === 'harlow'); window.BB = b; TH.inside(b); G.player.x = b.staff.x; G.player.y = b.staff.y + 38; });
    await p.waitForFunction(() => D3.on3D() && G.insideB === BB, null, { timeout: 40000 });
    await t.step('ahır menüsü açıkken sahne arka planda hazırlanır; tıklayınca beklemeden açılır', async () => {
      await p.evaluate(() => { window.N0 = G.ents.length; UI.openBuilding(BB); }); await p.waitForFunction(() => Film.pre && Film.pre.id === 'atsat' && Film.pre.ok, null, { timeout: 90000 });
      const r = await p.evaluate(async () => { TH.clickItem(/^At Satın Al/); const t0 = performance.now(); while (!(Film.cur && Film.cur.phase === 'play') && performance.now() - t0 < 20000) await new Promise(q => setTimeout(q, 10)); return { on: Film.on, menu: !!(Film.cur && Film.cur.menu), work: Film.stat.busy, frames: Film.stat.n, cls: UI.top().el.className, body: document.body.classList.contains('film-menu'), n: UI.top().navs().length }; });
      t.ok(r.on && r.menu && /atsahne/.test(r.cls) && r.body, 'sahne açık, liste üstünde', r); t.eq(r.n, 9, 'dokuz at'); t.ok(r.work < 400 && r.frames <= 4, 'hazırlık kalmamış', r);
    });
    await t.step('satıra tıklamak yalnız atı getirir; parası yetmeyene satılmaz', async () => {
      const xy = await p.evaluate(() => { const n = UI.top().navs()[4].getBoundingClientRect(); return [n.left + 60, n.top + n.height / 2]; }), m0 = await p.evaluate(() => [G.player.money, G.horse.name]); await p.mouse.click(...xy); await t.sleep(600);
      const r = await p.evaluate(() => ({ sel: HorseShow.sel, money: G.player.money, name: document.querySelector('.as-n').textContent, want: G.horseStock(BB)[4].name, z: +getComputedStyle(document.querySelector('#film')).zIndex, film: document.querySelector('#film').nextElementSibling === UI.el.modals }));
      t.eq([r.sel, r.money, r.name], [4, m0[0], r.want], 'beşinci at karşında, para yerinde'); t.ok(r.film, 'sahne pencerelerin altında', r);
      const s = await p.evaluate(() => { G.player.money = 1; UI.top().activate(); const o = { on: Film.on, money: G.player.money }; G.player.money = 5000; return o; }); t.eq(s, { on: true, money: 1 }, 'parası yetmeyene satılmaz, sahne sürer');
    });
    await t.step('düğme satın alır: sahne kapanır, dünya yerine döner, at ahırın önünde doğar, adı sorulur', async () => {
      const r = await p.evaluate(async () => { const h0 = G.horse, look = G.horseStock(BB)[4].look; UI.top().activate(); await new Promise(q => setTimeout(q, 80)); return { on: Film.on, cine: G.cine, neu: G.horse !== h0, col: G.horse.look.col === look.col, paid: G.player.money < 5000, ask: !!UI.top().el.querySelector('.ask-in'), ents: G.ents.length >= N0, inB: G.insideB === BB, sold: G.horseStock(BB)[4].sold, far: dist(G.horse.x, G.horse.y, BB.door.x, BB.door.y) < 90 }; });
      t.ok(!r.on && !r.cine && r.neu && r.col && r.paid && r.sold, 'at alındı', r); t.ok(r.ask && r.ents && r.inB && r.far, 'dünya yerinde, ad sorusu açık', r);
      await p.evaluate(() => UI.closeAll()); await p.waitForFunction(() => !Film.handing && !document.body.classList.contains('film') && !document.body.classList.contains('film-menu'), null, { timeout: 30000 });
    });
    await t.step('Geri sahneyi kapatır ve menüde yeniden hazırlanır; 3B film açılamıyorsa liste kâğıtta açılır', async () => {
      const a = await p.evaluate(() => { const o = {}; UI.openBuilding(BB); UI.openHorseShop(BB); o.on = Film.on; UI.pop(); o.off = Film.on; o.cls = UI.top().el.className; return o; });
      await p.waitForFunction(() => !Film.handing && Film.pre && Film.pre.id === 'atsat' && Film.pre.ok, null, { timeout: 90000 });
      const r = await p.evaluate(async () => {
        const o = {}; UI.closeAll();
        window.__testNoCine = true; UI.openHorseShop(BB); o.paper = UI.top().el.className; o.n = UI.top().navs().length; o.film = Film.on; UI.closeAll(); return o;
      });
      t.ok(a.on && !a.off && /building/.test(a.cls), 'ahırın menüsüne dönülür', a); t.ok(/ ev /.test(r.paper) && r.n === 9 && !r.film, 'kâğıtta dokuz at', r);
    });
  },
};
