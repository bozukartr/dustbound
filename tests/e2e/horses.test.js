'use strict';
/* Atlar (js/horses.js): don, akıtma, seki; ahırın haftalık stoğu; kayıt */
module.exports = {
  name: 'Atlar: donlar, ırklar, ahırdaki stok', timeout: 100000,
  async run(t) {
    const p = await t.newGame({ gfx: 0 });
    await p.evaluate(() => { UI.closeAll(); G.godMode = true; });
    await t.step('her ırkın donu tabloda; aynı sayı aynı atı verir; çeşit bol', async () => {
      const r = await p.evaluate(() => { const K = Object.keys(HORSE_BREEDS), bad = K.filter(k => !HORSE_BREEDS[k].dons.every(d => DONS[d])), L = []; for (const k of K) for (let i = 0; i < 12; i++) L.push(horseCoat(k, (i * 0.0771 + 0.013) % 1)); return { n: K.length, d: Object.keys(DONS).length, bad, same: JSON.stringify(horseCoat('paint', 0.42)) === JSON.stringify(horseCoat('paint', 0.42)), uniq: new Set(L.map(l => JSON.stringify(l))).size / L.length, pat: new Set(L.map(l => l.pat | 0)).size, fr: horseCoat('friesian', 0.3), mule: horseCoat('mule', 0.5).ear }; });
      t.ok(r.n >= 17 && r.d >= 15, 'sayılar', r); t.eq(r.bad, []); t.ok(r.same && r.uniq > 0.85 && r.pat >= 8, 'çeşit', r); t.ok(r.fr.feather && r.fr.maneS === 2 && r.mule > 1.3, 'yapı', r);
    });
    await t.step('ahır: dokuz at, hafta içinde değişmez, haftaya değişir; seçilen at gelir, sıradan çıkar', async () => {
      const r = await p.evaluate(() => {
        const o = {}, b = G.world.buildings.find(q => q.type === 'stable' && q.town === 'harlow'), key = (S) => S.map(q => q.k + q.look.don + q.look.col).join(); TH.inside(b); const S = G.horseStock(b); o.n = S.length; o.cheap = S[0].k; o.morgan = S.some(q => q.k === 'morgan'); o.same = key(S) === key(G.horseStock(b)); const c0 = G.clock; G.clock += 7 * 1440; o.next = key(S) !== key(G.horseStock(b)); G.clock = c0;
        const P = G.player; P.money = 5000; UI.openHorseShop(b); const rows = [...UI.top().el.querySelectorAll('.p-item')]; o.rows = rows.length; o.lab = rows[2].querySelector('.pi-l').textContent; const q = S[2]; rows[2].click(); o.got = [G.horse.breed === q.k, JSON.stringify(G.horse.look) === JSON.stringify(q.look), G.horse.name === q.name]; o.sold = G.horseStock(b)[2].sold; UI.closeAll(); return o;
      });
      t.eq([r.n, r.cheap, r.morgan, r.rows], [9, 'mule', true, 9]); t.ok(r.same && r.next, 'haftalık', r); t.ok(/ · /.test(r.lab), 'don yazar', r.lab); t.eq([r.got, r.sold], [[true, true, true], true], 'seçilen at', r);
    });
    await t.step('kayıt: atın donu ve satılanlar korunur; eski kayıttaki yalın at bozulmaz', async () => {
      const r = await p.evaluate(async () => { const L = JSON.stringify(G.horse.look), sp = Math.round(horseCoat('paint', 0.2).pat); G.saveGame(true); await G.loadGame(G.slot); UI.closeAll(); const a = JSON.stringify(G.horse.look) === L, b = !!(G.hsold && G.hsold.s.length === 1); const h = new Horse(0, 0, 'morgan', { look: { col: '#5a3b24', mane: '#1a1410', blaze: true, blanket: '#8a2a20' } }); return { a, b, sp, old: Object.keys(h.look).length, team: G.teamLook({ hc: ['#3a2418', '#1a1410'] }, 1).col }; });
      t.eq(r, { a: true, b: true, sp: r.sp, old: 4, team: '#1a1410' }); t.ok(r.sp === 1 || r.sp === 6, 'paint alaca ya da karnı ak', r);
    });
    await t.step('yoldaki atlılar ve yabani atlar çeşitli', async () => {
      const r = await p.evaluate(() => { const A = new Set(), W = new Set(); for (let i = 0; i < 40; i++) { A.add(new NPC(0, 0, 'traveler', { mounted: true }).mounted.don); W.add(new Animal(0, 0, 'whorse').look.don); } return [A.size, W.size]; });
      t.ok(r[0] >= 6 && r[1] >= 4, 'don sayısı', r);
    });
  },
};
