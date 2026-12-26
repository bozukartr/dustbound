/* Kasabalının ceset sürüklemesi, gömmesi ve kilit açması 3B'de hatasız çizilir (3B kapanmaz) */
module.exports = { name: 'Kasabalıların suçları 3B', timeout: 110000, async run(t) {
  const p = await t.newGame({ gfx: 2, viewport: { width: 480, height: 300 }, init: () => { window.__d3Soft = true; } });
  await p.evaluate(() => { G.settings.gfx = 2; G.settings.gfxAuto = false; G.applySettings(); UI.closeAll(); });
  await p.waitForFunction(() => D3.on3D && D3.on3D(), null, { timeout: 30000 });
  await t.step('sürükleme, kazma, çukura savurma ve kapatma çizilir', async () => {
    const r = await p.evaluate(async () => { const T = TH.town('harlow'), P = G.player, seen = {}; const wait = (n) => new Promise(q => { let k = 0; const f = () => (++k >= n ? q() : requestAnimationFrame(f)); requestAnimationFrame(f); });
      G.clock = (Math.floor(G.clock / 1440) + 1) * 1440 + 13 * 60; for (const w of G.world.towns) G.ncr.d[w.id] = { d: Math.floor((G.clock - 720) / 1440), L: [] }; P.x = T.cx; P.y = T.cy; for (let i = 0; i < 40; i++) G.update(0.05); for (const o of G.ents) if (o.isLaw) o.remove = true; G.witnessSees = () => false; G.ncWatched = () => null; let C = null;
      for (let k = 0; k < 14; k++) { C = G.ncStart(T, 'murder'); if (!C) continue; C.force = 'grave'; for (let i = 0; i < 2600 && !C.over && C.st !== 'haul'; i++) G.update(0.05); if (C.st === 'haul') break; } if (!C || C.st !== 'haul') return 'sahne yok'; const e = C.e;
      for (let i = 0; i < 90 && !C.over && C.st !== 'home'; i++) { P.x = e.x + 30; P.y = e.y + 24; G.cam.x = P.x; G.cam.y = P.y; for (let k = 0; k < 14 && C.st !== 'home'; k++) G.update(0.05); if (e.bury && e.bury.ph) seen[e.bury.ph] = 1; await wait(1); } await wait(3); return [Object.keys(seen), D3.on3D(), G.settings.gfx, C.hid]; });
    t.ok(Array.isArray(r) && ['drag', 'dig', 'toss', 'fill'].every(k => r[0].includes(k)), 'evreler', r); t.ok(r[1] && r[2] === 2 && r[3] === 1, '3B açık kaldı', r);
  });
} };
