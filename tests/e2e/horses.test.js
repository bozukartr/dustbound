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
    await t.step('ad verme: atın yanından, satın alınca, evcilleştirince; ahırda ve kayıtta kalır', async () => {
      const say = (v) => p.evaluate((v) => { const m = UI.top(), i = m && m.el.querySelector('.ask-in'); if (!i) return null; const old = i.value; if (v !== null) i.value = v; const B = [...m.el.querySelectorAll('.p-item')].filter(b => /Kaydet|Vazgeç/.test(b.textContent)); B[v === null ? 1 : 0].click(); return { old, name: G.horse.name, open: !!UI.top() && !!UI.top().el.querySelector('.ask-in'), focus: Input.textFocus }; }, v);
      const act = () => p.evaluate(() => { UI.closeAll(); const P = G.player, h = G.horse, s = TH.openSpot(); if (P.riding) P.dismount(); TH.goto(s[0], s[1]); h.x = P.x + 14; h.y = P.y; h.dead = false; TH.clearNpcs(); const a = TH.actions(); return a.filter(n => /^Ad(ını)? /.test(n)); });
      await p.evaluate(() => { G.horse.named = undefined; }); t.eq(await act(), ['Ad Ver'], 'adsız at');
      await p.evaluate(() => TH.act(/^Ad Ver/)); const a = await say('  <b>Ihlamur</b>  '); t.eq([a.name, a.open, a.focus], ['bIhlamur/b', false, false], 'işaretler temizlenir');
      t.eq(await act(), ['Adını Değiştir'], 'adı konmuş at'); await p.evaluate(() => TH.act(/^Adını Değiştir/)); t.eq((await say('Ihlamur')).name, 'Ihlamur');
      await p.evaluate(() => TH.act(/^Adını Değiştir/)); t.eq((await say(null)).name, 'Ihlamur', 'vazgeçilince ad kalır');
      // satın alınan at: önerilen adla sorulur; eskisi ahıra adıyla gider
      const sug = await p.evaluate(() => { UI.closeAll(); const b = G.world.buildings.find(q => q.type === 'stable' && q.town === 'harlow'); TH.inside(b); G.player.money = 9000; const S = G.horseStock(b), i = S.findIndex(q => !q.sold); UI.openHorseShop(b); [...UI.top().el.querySelectorAll('.p-item')][i].click(); return S[i].name; });
      const c = await say('Papatya'); t.eq([c.old, c.name], [sug, 'Papatya'], 'yeni at');
      const s = await p.evaluate(async () => { const o = { st: G.stable.map(q => [q.name, !!q.named]).pop() }; UI.closeAll(); G.saveGame(true); await G.loadGame(G.slot); UI.closeAll(); o.h = [G.horse.name, G.horse.named]; o.st2 = G.stable.map(q => q.name).pop(); return o; });
      t.eq(s, { st: ['Ihlamur', true], h: ['Papatya', true], st2: 'Ihlamur' }, 'ahır ve kayıt');
      // evcilleştirilen at: eyere oturunca sorulur; başında ödül varken sorulmaz
      const tame = (lv) => p.evaluate(async (lv) => { const R0 = Math.random, P = G.player, w = TH.openSpot(); UI.closeAll(); TH.goto(w[0], w[1]); TH.clearNpcs(); const a = G.addEnt(new Animal(P.x + 16, P.y, 'whorse')); Math.random = () => 0.01; G.tameHorse(a, true); Math.random = R0; G.law.level = lv; await new Promise(r => setTimeout(r, 1700)); const q = !!(UI.top() && UI.top().el.querySelector('.ask-in')); G.law.level = 0; return { q, breed: G.horse.breed }; }, lv);
      t.eq(await tame(0), { q: true, breed: 'mustang' }, 'sorulur'); t.eq((await say('Şimşek')).name, 'Şimşek'); t.eq((await tame(2)).q, false, 'kovalanırken sorulmaz');
      await p.evaluate(() => { UI.closeAll(); G.law.level = 0; if (G.player.riding) G.player.dismount(); });
    });
    await t.step('yoldaki atlılar ve yabani atlar çeşitli', async () => {
      const r = await p.evaluate(() => { const A = new Set(), W = new Set(); for (let i = 0; i < 40; i++) { A.add(new NPC(0, 0, 'traveler', { mounted: true }).mounted.don); W.add(new Animal(0, 0, 'whorse').look.don); } return [A.size, W.size]; });
      t.ok(r[0] >= 6 && r[1] >= 4, 'don sayısı', r);
    });
  },
};
