'use strict';
/* Hapiste geçen günler (js/jailcine.js): oyuncu hücrede beklemez; ceza kısa bir filmle geçer, sabah kapının önünde serbesttir */
module.exports = {
  name: 'Hapis süresi filmle geçer',
  timeout: 240000,
  async run(t) {
    const p = await t.newGame();
    await p.evaluate(() => {
      UI.closeAll(); G.godMode = true; G.spawnEvent = () => {}; const T = G.world.towns.find(q => q.id === 'harlow'); window.OFF = T.buildings.find(q => q.type === 'sheriff');
      window.ARR = (fine, h) => { const P = G.player; UI.closeAll(); P.x = OFF.door.x + 40; P.y = OFF.door.y + 50; P.money = 0; P.weapons = new Set(['fists', 'knife', 'cattleman']); P.weapon = 'cattleman'; P.hunger = 10; G.clock = Math.floor(G.clock / 1440) * 1440 + h * 60; G.law.bounty = fine; G.law.rec = []; G.law.maskBounty = 0; const cop = new NPC(P.x + 12, P.y, 'law', {}); G.addEnt(cop); window.C0 = G.clock; G.taleMercy = () => false; G.surrender(cop); cop.remove = true; };
      window.GO = () => TH.clickItem(/^(Hapse Gir|Hapishaneye Git)/);
      window.JOUT = () => { const P = G.player; return { d: (G.clock - C0) / 1440, h: (G.clock / 60) % 24, me: G.jail.me, w: P.weapons.has('cattleman') && P.weapon === 'cattleman', in: !!G.insideB || !!G.world.indoorPx(P.x, P.y), free: !G.world.blocked(P.x, P.y, P.r), near: dist(P.x, P.y, OFF.door.x, OFF.door.y), b: G.law.bounty, lv: G.law.level, hu: P.hunger, st: G.state }; };
    });
    const go = async (fine, h) => { await p.evaluate(([f, h]) => ARR(f, h), [fine, h]); await t.sleep(400); let ok = await p.evaluate(() => GO()); if (!ok) { await t.sleep(500); ok = await p.evaluate(() => GO()); } t.ok(ok, 'menüde hapis seçeneği'); };

    await t.step('film oynatılamıyorsa: günler geçer, oyuncu sabah kapının önünde, silahları üstünde', async () => {
      await go(24, 15); await t.sleep(2600); const r = await p.evaluate(() => JOUT());
      t.ok(r.st === 'play' && r.d > 2.4 && r.d < 4 && Math.abs(r.h - 8.6) < 0.6, 'üç gün sonra sabah', r); t.ok(!r.me && r.w && !r.in && r.free && r.near < 70, 'serbest, dışarıda', r); t.ok(!r.b && !r.lv && r.hu >= 44, 'borç kapandı, karnı tok', r);
    });

    await t.step('film: dört çekim, dokuz saniyeden kısa; duvarda gün kadar çentik; bitince oyun döner', async () => {
      await p.setViewportSize({ width: 480, height: 270 }); await p.evaluate(() => { window.__testNoCine = false; window.__d3Soft = true; window.__filmTier = 0; G.settings.gfx = 2; G.settings.gfxAuto = false; G.applySettings(); });
      await go(40, 21);
      const b = await p.waitForFunction(() => Film.cur && Film.cur.phase === 'play' && { total: Film.cur.total, n: Film.cur.shots.length, cine: G.cine, tally: Film.cur.actors.reduce((s, a) => s + (a.props ? a.props.length : 0), 0), card: Film.cur.cards.map(c => c.html).join('') }, null, { timeout: 110000 }).then(h => h.jsonValue());
      t.ok(b.total > 6 && b.total < 9 && b.n === 4 && b.cine && b.tally === 5 && /5 gün/.test(b.card), 'film', b);
      const seen = await p.evaluate(() => { const o = []; for (const x of [0.4, 3, 5, 7]) { Film.seek(x, 0.1); o.push(Film.cur.si); } return o; }); t.eq(seen.join(), '0,1,2,3', 'çekimler sırayla');
      await p.evaluate(() => { try { Film.seek(Film.cur.total - 0.15, 0.1); } catch (e) {} }); await p.waitForFunction(() => !Film.cur && !G.cine, null, { timeout: 60000 }); const r = await p.evaluate(() => JOUT());
      t.ok(r.st === 'play' && r.d > 4 && r.d < 6 && !r.me && r.w && !r.in && r.free, 'serbest', r);
    });
  },
};
