'use strict';
/* Kayıt yedekleri (js/savekeep.js): silinen ya da yarım kalan kayıt kendiliğinden geri gelir, yedekler seyreltilir,
   Yedekler ekranından dönülür, kayıt dosyaya aktarılıp geri alınır */
module.exports = {
  name: 'Kayıt yedekleri',
  timeout: 200000,
  async run(t) {
    const p = await t.newGame();
    const reload = async () => { await p.reload(); await p.waitForFunction(() => typeof G !== 'undefined' && G.state === 'menu'); await p.evaluate(() => SaveKeep.ready); };
    await t.step('tarayıcı kayıtları silerse ikinci depodaki kopyadan geri gelir', async () => {
      const a = await p.evaluate(async () => { G.player.money = 777; G.saveGame(); G.player.money = 888; G.saveGame(true); await SaveKeep._q; const L = await SaveKeep.infos(); G.state = 'menu'; for (const k of [slotKey(1, 'auto'), slotKey(1, 'manual'), SLOT_META]) localStorage.removeItem(k); return { ids: L.map(i => i.id).filter(i => i[0] === 'c'), has: G.hasSave() }; });
      t.eq(a.ids.sort(), ['c:1:auto', 'c:1:manual'], 'kopyalar'); t.ok(!a.has, 'silindi');
      await reload();
      const r = await p.evaluate(async () => { const L = G.slotList()[0], top = UI.top(); const o = { auto: !!L.auto, manual: !!L.manual, money: L.auto && L.auto.money, note: top.el.textContent, cont: !!document.querySelector('#mm-items [data-id="cont"]') }; await UI.loadSave(1, 'manual'); o.loaded = G.player.money; return o; });
      t.ok(r.auto && r.manual && r.cont, 'iki kayıt da geri geldi', r); t.eq(r.money, 888, 'özeti'); t.ok(/Kayıtların Geri Geldi/i.test(r.note), 'haber verilir', r.note); t.eq(r.loaded, 777, 'açılır');
    });
    await t.step('yarım kalmış kayıt ve kaybolan özet açılışta onarılır; silinen yuva geri gelmez', async () => {
      await p.evaluate(async () => { G.player.money = 555; G.saveGame(true); await SaveKeep._q; G.state = 'menu'; const k = slotKey(1, 'auto'), raw = Platform.get(k); Platform.set(k, raw.slice(0, 5000)); });
      await reload();
      const a = await p.evaluate(() => ({ ok: !!SaveKeep.parse(Platform.get(slotKey(1, 'auto'))), money: G.slotList()[0].auto.money }));
      t.ok(a.ok && a.money === 555, 'yarım dosya onarıldı', a);
      await p.evaluate(() => localStorage.removeItem(SLOT_META)); await reload();
      const b = await p.evaluate(() => { const s = G.slotList()[0]; return { a: s.auto && [s.auto.money, s.auto.age, s.auto.year, s.auto.name.length > 2], free: G.freeSlot() }; });
      t.eq(b.a, [555, 18, 1890, true], 'özet kayıttan yeniden çıkar'); t.eq(b.free, 2, 'yuva boş sanılmaz');
      const c = await p.evaluate(async () => { G.deleteSlot(1); await SaveKeep._q; return (await SaveKeep.infos()).map(i => i.id[0] + (i.why || '')); });
      t.ok(!c.includes('c') && c.length > 0, 'kopyalar silindi, yedek kaldı', c);
      await reload();
      t.ok(await p.evaluate(() => !G.hasSave()), 'silinen yuva kendiliğinden geri gelmez');
    });
    await t.step('Yedekler ekranı: silinen hayat geri alınır, yuvadaki kayıt dönmeden önce yedeklenir', async () => {
      await p.evaluate(async () => { UI.closeAll(); UI.showMainMenu(); UI.openSlots('load'); }); await t.sleep(200);
      const a = await p.evaluate(async () => { const b = [...document.querySelectorAll('.sl-btn[data-n="1"]')].map(n => n.textContent.trim()); document.querySelector('.sl-btn[data-act="keep"][data-n="1"]').click(); await new Promise(r => setTimeout(r, 400)); return { b, rows: [...UI.top().el.querySelectorAll('.p-item')].map(n => n.innerText.replace(/\s+/g, ' ')) }; });
      t.ok(a.b.includes('Dosyadan Al') && a.b.includes('Yedekler'), 'boş yuvada düğmeler', a.b); t.ok(a.rows.length >= 1 && /18 yaşında/.test(a.rows[0]), 'yedek satırı', a.rows);
      await p.evaluate(() => { UI.top().el.querySelector('.p-item').click(); }); await t.sleep(200);
      await p.evaluate(() => { [...UI.top().el.querySelectorAll('.p-item')].find(n => /Aç/.test(n.textContent)).click(); });
      await p.waitForFunction(() => G.state === 'play', null, { timeout: 60000 });
      const m = await p.evaluate(async () => { G.render = () => {}; const o = { money: G.player.money, slot: G.slot }; G.player.money = 4000; G.saveGame(); await SaveKeep._q; const L = await SaveKeep.list(1); await SaveKeep.restore(L[L.length - 1].id, 1); await SaveKeep._q; o.after = (await SaveKeep.list(1)).map(i => [i.why, i.meta.money]); return o; });
      t.ok([555, 777, 888].includes(m.money) && m.slot === 1, 'hayat geri geldi', m); t.ok(m.after.some(x => x[1] === 4000), 'yuvadaki kayıt yedeklendi', m.after);
    });
    await t.step('seyreltme: son 4, haftanın günleri, ayın haftaları; Tek Hayat yalnız en yenisi', async () => {
      const r = await p.evaluate(() => {
        const D = 864e5, now = 20000 * D + 20 * 36e5, mk = (h, o) => Object.assign({ id: 'b:' + h + (o && o.hard ? 'h' : ''), slot: 1, who: 'A', t: now - h * 36e5 }, o);
        const L = []; for (let h = 0; h < 24 * 60; h++) L.push(mk(h)); const drop = new Set(SaveKeep.thin(L, now)), keep = L.filter(i => !drop.has(i.id)).map(i => (now - i.t) / 36e5);
        const H = [0, 5, 30].map(h => mk(h, { hard: true, who: 'B' })), dh = SaveKeep.thin(H, now); return { n: keep.length, first: keep.slice(0, 4), max: Math.max(...keep), hard: dh };
      });
      t.eq(r.first, [0, 1, 2, 3], 'son dört'); t.ok(r.n >= 11 && r.n <= 16, 'toplam az', r.n); t.ok(r.max > 14 * 24 && r.max <= 28 * 24, 'haftalar öncesine dönülebilir', r.max); t.eq(r.hard, ['b:5h', 'b:30h'], 'Tek Hayat');
    });
    await t.step('dosyaya aktar, başka yuvaya al; bozuk dosya reddedilir', async () => {
      const r = await p.evaluate(async () => {
        G.saveGame(); const tx = JSON.stringify(SaveKeep.fileOf(1)); const ok = SaveKeep.importText(tx, 3), L = G.slotList()[2];
        const f = JSON.parse(tx); f.files.manual.meta.thumb = 'x" onerror="1'; SaveKeep.importText(JSON.stringify(f), 2);
        return { ok, both: !!L.manual, money: L.manual && L.manual.money, bad: [SaveKeep.importText('{', 2), SaveKeep.importText('{"app":"x"}', 2), SaveKeep.importText(JSON.stringify({ app: 'frontiersend-save', files: { auto: { d: { v: 5 } } } }), 2)], thumb: G.slotList()[1].manual.thumb, live: G.player.money };
      });
      t.ok(r.ok && r.both && r.money === r.live, 'alındı', r); t.eq(r.bad, [false, false, false], 'bozuk dosyalar'); t.eq(r.thumb, null, 'özetteki yabancı veri alınmaz');
      const [dl] = await Promise.all([p.waitForEvent('download'), p.evaluate(() => { SaveKeep.exportSlot(1); })]);
      t.ok(/^frontiersend-.+\.json$/.test(dl.suggestedFilename()), 'dosya adı', dl.suggestedFilename());
    });
    await t.step('başka pencere aynı yuvaya kaydettiyse üstüne yazmadan önce yedeklenir', async () => {
      const r = await p.evaluate(async () => {
        G.saveGame(true); const d = JSON.parse(Platform.get(slotKey(1, 'auto'))); d.savedAt += 5; d.player.money = 31415; Platform.set(slotKey(1, 'auto'), JSON.stringify(d)); const M = G.slotMetaAll(); M[1].auto.savedAt = d.savedAt; M[1].auto.money = 31415; Platform.set(SLOT_META, JSON.stringify(M));
        G.saveGame(true); await SaveKeep._q; return (await SaveKeep.list(1)).filter(i => i.why === 'other').map(i => i.meta.money);
      });
      t.ok(r.includes(31415), 'öbür pencerenin kaydı', r);
    });
    await t.step('ikinci depo yanıt vermezse oyun beklemez: kayıt açılır, kaydedilir', async () => {
      const r = await p.evaluate(async () => {
        G.saveGame(true); await SaveKeep._q; const o = SaveKeep.open, w = SaveKeep.WAIT, db = SaveKeep._db; SaveKeep.WAIT = 300; SaveKeep.open = () => new Promise(() => {}); SaveKeep.boot(); UI.closeAll();
        const t0 = performance.now(), ok = await UI.loadSave(1, 'auto'); G.player.money = 99; G.saveGame(true); const saved = JSON.parse(Platform.get(slotKey(1, 'auto'))).player.money, L = await SaveKeep.list(1); const ms = performance.now() - t0;
        SaveKeep.open = o; SaveKeep.WAIT = w; SaveKeep._db = db; return { ok, saved, L: L.length, ms };
      });
      t.ok(r.ok && r.saved === 99 && r.L === 0 && r.ms < 20000, 'depo olmadan', r);
    });
    await t.step('Tek Hayat: ölünce kopya ve yedek de silinir', async () => {
      const r = await p.evaluate(async () => { G.slot = 2; G.difficulty = 'hard'; G.player.name = 'Tek Can'; G.saveGame(true); await SaveKeep._q; await SaveKeep._backup(2, 'auto', 'boot'); const a = (await SaveKeep.infos()).filter(i => i.who === 'Tek Can').length, shown = (await SaveKeep.list(2)).filter(i => i.who === 'Tek Can').length; G.deleteSave(); await SaveKeep._q; return { a, shown, b: (await SaveKeep.infos()).filter(i => i.who === 'Tek Can').length }; });
      t.ok(r.a >= 2 && r.shown === 0 && r.b === 0, 'geri dönülemez', r);
    });
  },
};
