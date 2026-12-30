'use strict';
/* Oyun (G) ve arayüz (UI) onlarca dosyaya bölünmüştür; her dosya kendi yöntemlerini aynı nesneye ekler. İki dosya aynı adı
   kullanırsa sonradan yüklenen öncekini sessizce ezer (ör. mektupla hediye menüsü, kasabalıya hediye verme menüsünü ezmişti).
   Burada bütün eklentilerin adları birbirinden ve ana nesneden farklı mı diye bakılır; bilerek sarılanlar (js/view3d.js,
   js/debug.js, "UI.x = function") bu denetime girmez. */
const fs = require('fs'), path = require('path');
module.exports = {
  name: 'Eklentiler birbirini ezmez',
  async run(t) {
    const p = await t.page();
    await t.step('G ve UI eklentilerinde aynı adlı iki yöntem yok', async () => {
      const ROOT = path.join(__dirname, '..', '..'), src = {}, L = [], bad = [];
      for (const m of fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').matchAll(/<script[^>]*src="(js\/[^"?]+)/g)) src[m[1]] = fs.readFileSync(path.join(ROOT, m[1]), 'utf8');
      for (const T of ['G', 'UI']) for (const f in src) for (const m of src[f].matchAll(new RegExp('^Object\\.(?:defineProperties\\(' + T + ', Object\\.getOwnPropertyDescriptors\\((\\w+)\\)|assign\\(' + T + ', (\\w+)\\))', 'gm'))) L.push([T, m[1] || m[2]]);
      // eklentinin yöntem adları sayfadan (hesaplanan adlar da görünsün)
      const names = await p.evaluate(`[${L.map(q => q[1]).join(',')}].map(X => Object.keys(X).filter(k => typeof Object.getOwnPropertyDescriptor(X, k).value === 'function'))`);
      for (const [T, base] of [['G', 'js/game.js'], ['UI', 'js/ui.js']]) {
        const own = new Map([...src[base].matchAll(/^ {2}(?:async )?\*?([a-zA-Z_]\w*)\(.*\) \{/gm)].map(m => [m[1], base]));
        L.forEach(([t2, X], i) => { if (t2 === T) for (const k of names[i]) { if (own.has(k)) bad.push(`${T}.${k}: ${own.get(k)} ve ${X}`); own.set(k, X); } });
      }
      const r = { bad, n: { G: L.filter(q => q[0] === 'G').length, UI: L.filter(q => q[0] === 'UI').length } };
      t.eq(r.bad, [], 'ezilen yöntem'); t.ok(r.n.G > 40 && r.n.UI >= 1, 'eklentiler okundu', r.n);
    });
    await t.step('kur yapılan kişiye hediye: menü açılır, eşya gider, yakınlık artar', async () => {
      await t.newGame({ page: p });
      const r = await p.evaluate(() => {
        UI.closeAll(); const P = G.player, tw = G.world.towns[0], R = G.romances[tw.id], e = new NPC(P.x + 20, P.y, 'romance', { name: R.name, look: R.look }); e.town = tw.id; G.addEnt(e);
        P.addItem('chocolate', 2, true); const n0 = P.count('chocolate'), r0 = R.rel;
        G.npcActions(e).find(a => a.n === Tr('Hediye Ver')).fn(); const m = UI.top(), it = m.items.find(q => q.label === ITEMS.chocolate.n); it.fn();
        return { d: n0 - P.count('chocolate'), up: R.rel > r0, closed: UI.top() !== m };
      });
      t.eq(r, { d: 1, up: true, closed: true }, 'hediye verildi');
    });
  },
};
