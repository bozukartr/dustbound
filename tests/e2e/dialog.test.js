'use strict';
/* Söz hazinesi (js/dialog.js): bolluk, tekrar etmeyen seçim, duruma göre sözler, hayat hikâyesi, cevaplı sorular, kayıt */
module.exports = {
  name: 'Diyaloglar: söz hazinesi, hafıza, hayat hikâyesi, cevap seçme', timeout: 100000,
  async run(t) {
    const p = await t.newGame({ gfx: 0 });
    await p.evaluate(() => { UI.closeAll(); G.godMode = true; G.player.clean = 100; window.RS = G.residents(G.world.towns.find(t => t.id === 'harlow')).filter(r => !r.dead && !OCCS[r.occ].kid && !r.temp); window.MAKE = (r) => { const L = []; return { res: r, id: r.id, role: 'town', x: G.player.x + 10, y: G.player.y, said: L, say: l => L.push(l) }; }; });
    await t.step('bolluk: havuzlarda 1700\'den çok ayrı söz, hiçbiri upuzun değil; boş ya da bozuk satır yok', async () => {
      const r = await p.evaluate(() => { const A = new Set(), bad = []; const w = (o) => { if (typeof o === 'string') { if (!o.trim() || o.includes('|') && !o.startsWith('@') || o.length > 135) bad.push(o); A.add(o); } else if (o && typeof o === 'object') for (const k in o) w(o[k]); }; for (const T of [GREETS, LINES, HELLO, SNUB, THANKS, RES_LINES, OCC_GREET, TEASE, RETORT, REACT, PASS, SMALL_TALK, TALKS, CHAT, CTX, KEEP, LIFE, ASKS, HOME_LINES, HUNTER_LINES, GUARD_LINES, NEWS_SHOUT, PASSENGER, DRUNK]) w(T); return { n: A.size, bad }; });
      t.eq(r.bad, []); t.ok(r.n > 1700, 'söz sayısı', r.n);
    });
    await t.step('tekrar etmez: on beş kişi aynı havuzdan on beş ayrı söz seçer; hafıza kayıtta kalır', async () => {
      const r = await p.evaluate(async () => { G.said = {}; const pool = GREETS.day, n = Math.min(pool.length, 20), L = RS.slice(0, n).map(r => G.freshLine(MAKE(r), pool)); const S0 = [...G.said.greet].join(); const P = Array.from({ length: 12 }, () => sayPick(LINES.bandit.slice(0, 6))); let rep = 0; for (let i = 1; i < 12; i++) if (P.slice(Math.max(0, i - 5), i).includes(P[i])) rep++; G.saveGame(true); const sz = JSON.stringify(G.said).length; await G.loadGame(G.slot); UI.closeAll(); return { u: new Set(L).size, n: L.length, kept: G.said.greet.join() === S0, rep, sz }; });
      t.ok(r.u === r.n && r.n >= 12, 'ayrı sözler', r); t.eq([r.kept, r.rep], [true, 0]); t.ok(r.sz < 6000, 'kayıttaki yeri', r.sz);
    });
    await t.step('duruma göre: kasaba, mevsim, at, giysi, yapılanlar; yer tutucu kalmaz', async () => {
      const r = await p.evaluate(() => { const e = MAKE(RS[0]), P = G.player; P.coat = 'coat_frock'; P.hat = 'hat_gambler'; P.money = 900; G.stats.firesOut = 1; G.stats.bears = 2; G.horse.x = P.x + 20; G.horse.y = P.y; const K = G.ctxKeys(e), out = [], S = new Set(); for (let i = 0; i < 160; i++) { const l = G.ctxLine(e); S.add(l); if (/[{}]/.test(l) || /undefined|null/.test(l)) out.push(l); } G.honor = -80; const f = G.ctxKeys(e); G.honor = 0; return { K, out, n: S.size, f: f.includes('korku') && !f.includes('at'), coat: [...S].some(l => /redingot/.test(l)), town: [...S].some(l => /Harlow/.test(l)) }; });
      t.eq(r.out, []); for (const k of ['harlow', 'at', 'giysi', 'sapka', 'zengin', 'yangin', 'avci']) t.ok(r.K.includes(k), k, r.K); t.ok(r.n >= 25 && r.f && r.coat && r.town, 'çeşit', r);
    });
    await t.step('hayat hikâyesi: günde en çok iki parça, yakınlaştıkça sürer, günler sonra devamı gelir; kişiden kişiye değişir, kayıtta kalır', async () => {
      const r = await p.evaluate(async () => { const a = RS[1], e = MAKE(a), d0 = G.clock, m = G.mem(a); m.op = 0; delete m.lf; const one = [G.lifeTalk(e), G.lifeTalk(e), G.lifeTalk(e)], n1 = m.lf.n; m.op = 90; const all = [], F = []; for (let d = 1; d <= 14; d++) { G.clock = d0 + d * 1440; for (let i = 0; i < 2; i++) { const q = G.lifeTalk(e); if (q) (LIFE.yurt.a.concat(LIFE.is.a, LIFE.merak.a, LIFE.dert.a, LIFE.dilek.a, LIFE.yurek.a, LIFE.sir.a).some(A => A[1] === q[0]) ? F : all).push(q.join('|')); } } const done = m.lf.n, L = JSON.stringify(G.lifeOf(a)); G.clock = d0; const uniq = new Set(RS.map(r => JSON.stringify(G.lifeOf(r)))).size; const mem = JSON.stringify(m.lf); G.saveGame(true); await G.loadGame(G.slot); UI.closeAll(); const b = G.residents(G.world.towns.find(t => t.id === 'harlow')).find(r => r.id === a.id); const o = { one: one.map(x => !!x), n1, tell: all.length, fol: F.length, done, kept: JSON.stringify(G.mem(b).lf) === mem && JSON.stringify(G.lifeOf(b)) === L, uniq, n: RS.length }; delete G.mem(b).lf; G.mem(b).op = -30; o.cold = G.lifeTalk(MAKE(b)); return o; });
      t.eq([r.one, r.n1], [[true, true, false], 2]); t.eq([r.tell, r.done, r.fol], [6, 8, 7]); t.ok(r.kept && r.uniq === r.n && r.cold === null, 'kişiye özel, kalıcı', r);
    });
    await t.step('cevaplı soru: kasabalı sorar, seçenekler çıkar, seçilen cevap yakınlığı değiştirir', async () => {
      const r = await p.evaluate(async () => { const R = G.residents(G.world.towns.find(t => t.id === 'harlow')).filter(r => !r.dead && !OCCS[r.occ].kid)[2], e = MAKE(R), m = G.mem(R); m.op = 10; G.askStart(e); const q = e.askQ.q, A = G.npcActions(e); const lab = A.map(a => a.n); A[0].fn(); const gone = e.askQ === null; await new Promise(r => setTimeout(r, 1000)); G.askStart(e); e.askQ.until = G.t - 1; return { said: e.said[0] === q.q, n: lab.length, at: lab.some(l => /[@|]/.test(l)), rep: e.said[1] === q.o[0][1], op: m.op === 10 + q.o[0][2], gone, late: G.askActs(e) }; });
      t.eq(r, { said: true, n: 3, at: false, rep: true, op: true, gone: true, late: null });
    });
    await t.step('Sohbet Et art arda: on beş basışta aynı cevap yinelenmez', async () => {
      const r = await p.evaluate(async () => { const R = G.residents(G.world.towns.find(t => t.id === 'harlow')).filter(r => !r.dead && !OCCS[r.occ].kid)[3], P = G.player, A = []; const so = window.setTimeout; const e = MAKE(R); G.mem(R).op = 20; window.setTimeout = (f) => { f(); return 0; }; try { for (let i = 0; i < 15; i++) { e.askQ = null; G.smallTalk(e); } } finally { window.setTimeout = so; } return { n: e.said.length, u: new Set(e.said).size, br: e.said.filter(l => /[{}]/.test(l)) }; });
      t.ok(r.n === 15 && r.u >= 13, 'cevaplar', r); t.eq(r.br, []);
    });
  },
};
