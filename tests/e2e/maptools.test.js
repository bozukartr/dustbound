'use strict';
/* Harita araçları: açıklamadaki türü gizleyip gösterme (ayarda saklanır), adlandırılmış işaretler (Shift+tık;
   listede ve haritada görünür, tıklayınca hedef olur, sağ tıkla silinir, kayıtta saklanır), konum kartında hedefe
   yol uzunluğu ve tahmini süre */
module.exports = {
  name: 'Harita araçları',
  timeout: 240000,
  async run(t) {
    const p = await t.newGame();
    await p.evaluate(() => {
      UI.closeAll(); G.eventT = 1e9; G.travelT = 1e9;
      const tw = TH.town('harlow'); TH.goto(tw.spawn.x, tw.spawn.y); G.visited.add('harlow');
      window.MP = {
        // haritanın durağan katmanında çizilen simgelerin adları
        icons() {
          const names = [], im0 = Icons.img;
          Icons.img = function (n, ...a) { names.push(n); return im0.call(this, n, ...a); };
          try { const c = document.createElement('canvas'); c.width = innerWidth; c.height = innerHeight; UI.drawMapStatic(c.getContext('2d'), innerWidth, innerHeight); } finally { Icons.img = im0; }
          return names;
        },
        list() { return [...document.querySelectorAll('#map-pins .mp-i em')].map(e => e.textContent); },
      };
    });

    await t.step('kartlar: açıklamalar konum kartına binmez, başlığından kapanır ve öyle kalır; alçak ekranda kapalı başlar, yer seçilince kapanır; rota kırmızı mürekkep', async () => {
      const r = await p.evaluate(async () => {
        const o = {}, w = (ms) => new Promise(f => setTimeout(f, ms)), L = () => document.querySelector('#map-legend'), box = (q) => document.querySelector(q).getBoundingClientRect(), old = G.settings.mapLg; delete G.settings.mapLg;
        UI.closeAll(); const P = G.player, q = G.world.towns.find(t => dist(t.cx, t.cy, P.x, P.y) > 3000); G.setWaypoint(q.cx, q.cy, 'Deneme'); G.pins = []; UI.openMap(); await w(900);
        o.acik = !L().classList.contains('kapali'); o.binme = box('#map-legend').bottom <= box('#map-me').top; const l = L().querySelector('.ml-l'); o.sigar = innerHeight < 700 || l.scrollHeight <= l.clientHeight + 1; o.pins = getComputedStyle(document.querySelector('#map-pins')).display;
        const c = UI.mapStatic, d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let k = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 150 && d[i + 1] < 85 && d[i + 2] < 75) k++; o.kizil = k > 60;
        L().querySelector('.ml-t').click(); o.kapandi = L().classList.contains('kapali'); UI.closeAll(); UI.openMap(); o.kaldi = L().classList.contains('kapali'); L().querySelector('.ml-t').click(); o.yine = !L().classList.contains('kapali');
        UI.closeAll(); G.setWaypoint(null); if (old === undefined) delete G.settings.mapLg; else G.settings.mapLg = old; return o;
      });
      t.eq(r, { acik: true, binme: true, sigar: true, pins: 'none', kizil: true, kapandi: true, kaldi: true, yine: true }, 'kartlar');
      const v = p.viewportSize(); await p.setViewportSize({ width: 844, height: 390 }); await t.sleep(300);
      const k = await p.evaluate(() => { const L = document.querySelector('#map-legend'), o = []; delete G.settings.mapLg; G.visited.add(G.world.towns[0].id); UI.openMap(); o.push(L.classList.contains('kapali')); L.querySelector('.ml-t').click(); o.push(L.classList.contains('kapali')); UI.mapLegendPick(2); o.push(L.classList.contains('kapali')); UI.closeAll(); G.setWaypoint(null); delete G.settings.mapLg; return o; });
      t.eq(k, [true, false, true], 'alçak ekran'); await p.setViewportSize(v); await t.sleep(300);
    });

    await t.step('harita çerçevesinin dışında oyun görünür: harita (keşfedilmemiş yerler de) opak, dışı yarı saydam; göstergeler gizli; boy değişince görüntü silinmez', async () => {
      const r = await p.evaluate(async () => {
        const wait = (ms) => new Promise(f => setTimeout(f, ms)), o = {}, hud = () => +getComputedStyle(document.getElementById('hud-bl')).opacity, dolu = () => { const c = document.createElement('canvas'); c.width = c.height = 24; const g = c.getContext('2d'); g.drawImage(G.canvas, 0, 0, 24, 24); const q = g.getImageData(0, 0, 24, 24).data; let n = 0; for (let i = 0; i < q.length; i += 4) if (q[i] + q[i + 1] + q[i + 2] > 30) n++; return n; };
        const at = (x, y) => UI.mapStatic.getContext('2d').getImageData(x * UI.mapDPR, y * UI.mapDPR, 1, 1).data[3] / 255, M = UI.map, tw = TH.town('harlow');
        G.reveal.fill(0); G.rebuildFog(); G.revealAt(tw.cx, tw.cy, 900); G.rebuildFog(); UI.openMap(); M.zoom = 0.24; M.cx = WW / 2; M.cy = WH / 2; UI.mapDirty = true; await wait(400);
        const S = (x, y) => [innerWidth / 2 + (x / TS - M.cx) * M.zoom, innerHeight / 2 + (y / TS - M.cy) * M.zoom], a = S(tw.cx + 260, tw.cy + 200);
        o.acik = at(a[0], a[1]); o.kapali = at(...S(WW * TS * 0.55, WH * TS * 0.8)); o.cevre = at(innerWidth - 60, innerHeight / 2); o.hud = hud(); o.zemin = getComputedStyle(document.getElementById('mapscreen')).backgroundColor;
        G.resize(); await wait(400); o.boy = dolu(); UI.closeAll(); await wait(300); o.sonra = hud(); return o;
      });
      t.ok(r.acik > 0.99 && r.kapali > 0.99, 'harita opak', r); t.ok(r.cevre > 0.35 && r.cevre < 0.7 && r.zemin === 'rgba(0, 0, 0, 0)', 'arkası görünür', r);
      t.ok(r.hud === 0 && r.sonra === 1, 'göstergeler yalnız haritada gizli', r); t.ok(r.boy > 400, 'boy değişince oyun yeniden çizildi', r);
    });

    await t.step('açıklamadaki göz türü haritada gizler ve gösterir; tercih saklanır, hedef konmaz', async () => {
      const r = await p.evaluate(() => {
        G.setWaypoint(null);
        const tw = TH.town('harlow');
        UI.openMap(); UI.map.zoom = 2.4; UI.map.cx = tw.cx / TS; UI.map.cy = tw.cy / TS;
        const n0 = MP.icons().filter(n => n === 'glass').length;
        const row = [...document.querySelectorAll('#map-legend .ml-i')].find(n => n.dataset.k === 'glass');
        row.querySelector('.ml-eye').click();
        const hidden = { off: row.classList.contains('off'), set: (G.settings.mapHide || []).includes('glass'), saved: (JSON.parse(Platform.get(SET_KEY) || '{}').mapHide || []).includes('glass'), n: MP.icons().filter(n => n === 'glass').length, wp: !!G.waypoint };
        row.querySelector('.ml-eye').click();
        const back = { off: row.classList.contains('off'), n: MP.icons().filter(n => n === 'glass').length };
        const eyes = document.querySelectorAll('#map-legend .ml-eye').length, rows = document.querySelectorAll('#map-legend .ml-i').length;
        UI.closeAll();
        return { n0, hidden, back, eyes, rows };
      });
      t.ok(r.n0 >= 1, 'saloon simgesi çizilir', r);
      t.ok(r.hidden.off && r.hidden.set && r.hidden.saved && r.hidden.n === 0, 'göz: saloon gizlenir, ayar saklanır', r.hidden);
      t.ok(!r.hidden.wp, 'göze tıklamak hedef koymaz');
      t.ok(!r.back.off && r.back.n === r.n0, 'yeniden tıklayınca görünür', r.back);
      t.eq(r.eyes, r.rows - 1, 'hedef dışındaki her türün gözü var');
    });

    await t.step('Shift+tık ile adlı işaret konur; listede ve haritada görünür, tıklayınca adıyla hedef, sağ tıkla silinir', async () => {
      await p.evaluate(() => { G.setWaypoint(null); G.pins = []; UI.openMap(); UI.map.zoom = 2; UI.map.cx = G.player.x / TS; UI.map.cy = G.player.y / TS; UI.mapDirty = true; });
      await t.sleep(300);
      await p.keyboard.down('Shift'); await p.mouse.click(760, 300); await p.keyboard.up('Shift'); await t.sleep(250);
      const ask = await p.evaluate(() => ({ title: UI.top() ? UI.top().el.querySelector('.p-title').textContent : '', val: (document.querySelector('.ask-in') || {}).value, focus: !!document.activeElement && document.activeElement.classList.contains('ask-in') }));
      t.ok(/İşaretin Adı/.test(ask.title) && ask.val === 'İşaret 1' && ask.focus, 'ad sorulur, önerilen ad yazılı ve kutu odakta', ask);
      await p.keyboard.type('Geyik yatağı'); await p.keyboard.press('Enter'); await t.sleep(250);
      const r = await p.evaluate(() => ({ pins: G.pins.map(x => x.n), list: MP.list(), map: !document.getElementById('mapscreen').classList.contains('hidden'), typing: Input.textFocus, drawn: MP.icons().includes('pin') }));
      t.eq(r.pins, ['Geyik yatağı'], 'işaret kondu');
      t.ok(r.list.length === 1 && r.list[0] === 'Geyik yatağı' && r.map && !r.typing && r.drawn, 'listede ve haritada görünür, harita açık kalır', r);
      await p.mouse.click(760, 300); await t.sleep(700);
      const wp = await p.evaluate(() => ({ n: G.waypoint && G.waypoint.n, card: document.getElementById('map-me').textContent }));
      t.eq(wp.n, 'Geyik yatağı', 'işarete tıklayınca adıyla hedef olur');
      t.ok(/Hedef: Geyik yatağı/.test(wp.card) && /Yol \d/.test(wp.card) && /~\d/.test(wp.card), 'konum kartı hedefe yol ve tahmini süre yazar', wp.card);
      await p.mouse.click(760, 300, { button: 'right' }); await t.sleep(250);
      const d = await p.evaluate(() => ({ pins: G.pins.length, list: MP.list().length, empty: !!document.querySelector('#map-pins .mp-e'), wp: !!G.waypoint }));
      t.ok(d.pins === 0 && d.list === 0 && d.empty, 'sağ tıkla işaret silinir, liste boş ipucunu gösterir', d);
      t.ok(d.wp, 'işaret silinirken hedef kalır');
    });

    await t.step('Q harita işareti koymaz; önerilen adla işaret kayıtta saklanır, yükleyince geri gelir', async () => {
      await p.mouse.move(600, 420);
      await p.keyboard.press('KeyQ'); await t.sleep(250);
      t.ok(await p.evaluate(() => !document.querySelector('.ask-in') && G.pins.length === 0), 'Q ile işaret sorulmaz');
      await p.keyboard.down('Shift'); await p.mouse.click(600, 420); await p.keyboard.up('Shift'); await t.sleep(250);
      await p.keyboard.press('Enter'); await t.sleep(250);
      t.eq(await p.evaluate(() => G.pins.map(x => x.n)), ['İşaret 1'], 'önerilen adla işaret');
      await p.evaluate(() => { UI.closeAll(); G.saveGame(true); });
      await p.evaluate(() => { G.state = 'menu'; G.ents = []; G.pins = []; return G.loadGame(); });
      await p.waitForFunction(() => G.state === 'play', null, { timeout: 120000 });
      const after = await p.evaluate(() => (G.pins || []).map(x => x.n));
      t.eq(after, ['İşaret 1'], 'yükleyince işaretler geri gelir');
    });
  },
};
