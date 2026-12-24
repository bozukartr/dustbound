'use strict';

module.exports = {
  name: 'Alışverişte liste konumu',
  async run(t) {
    const p = await t.newGame({ viewport: { width: 960, height: 540 }, init: () => { window.__testSeed = 13; } });
    await p.evaluate(async () => {
      await document.fonts.ready;
      UI.closeAll();
      G.player.money = 300;
      G.player.inv.bait = 0;
      UI.openShop('general');
    });
    const position = () => p.evaluate(() => {
      const m = UI.top(), row = m.focusEl, list = m.el.querySelector('.p-list');
      return { y: row.getBoundingClientRect().top - list.getBoundingClientRect().top,
        scroll: list.scrollTop, label: row.querySelector('.pi-l').textContent, count: G.player.count('bait') };
    });
    await t.step('Fare ile art arda alımda ürün imlecin altında kalır', async () => {
      const point = await p.evaluate(() => {
        const m = UI.top(), i = m.items.findIndex(it => it.qe?.[1]?.id === 'bait');
        const row = m.el.querySelector('[data-i="' + i + '"]');
        row.scrollIntoView({ block: 'center' });
        const r = row.getBoundingClientRect();
        return [r.left + 54, r.top + r.height / 2];
      });
      await p.mouse.move(...point);
      const before = await position();
      t.ok(before.scroll > 0, 'Test kaydırılmış listede başlamalı', before);
      for (let i = 1; i <= 3; i++) {
        await p.mouse.click(...point);
        const after = await position();
        t.eq(after.count, i, 'Aynı üründen alındı');
        t.eq(after.label, before.label, 'Seçim değişmedi');
        t.near(after.y, before.y, 1, 'Ürün yerinde kaldı');
        t.near(after.scroll, before.scroll, 1, 'Liste kaymadı');
      }
    });
    await t.step('Onay tuşunda konum korunur, sekme ve yön tuşları çalışır', async () => {
      await p.mouse.move(2, 2);
      const before = await position();
      await p.keyboard.press('Enter');
      await p.waitForFunction(count => G.player.count('bait') > count, before.count, { timeout: 3000 });
      const after = await position();
      t.eq(after.count, before.count + 1, 'Onay tuşuyla aynı ürün alındı');
      t.near(after.y, before.y, 1, 'Ürün yerinde kaldı');
      await p.evaluate(() => UI.top().opts.onTab(1));
      t.eq((await position()).scroll, 0, 'Yeni sekme eski konumu devralmadı');
      await p.evaluate(() => {
        const m = UI.top();
        m.opts.onTab(-1);
        for (let i=0; i<14; i++) m.move(0,1);
      });
      t.ok((await position()).scroll > 0, 'Aşağı gezinirken liste seçimi izliyor');
    });
    await t.step('Para yetmezse seçim ve kaydırma konumu değişmez', async () => {
      const saved = await p.evaluate(() => {
        const old = G.player.money;
        G.player.money = 0;
        return old;
      });
      const before = await position();
      await p.evaluate(() => UI.top().activate());
      const after = await position();
      await p.evaluate(money => { G.player.money = money; }, saved);
      t.eq(after, before, 'Başarısız işlem listeyi değiştirmedi');
    });
    await t.step('Satışta miktar azalınca da satır yerinde kalır', async () => {
      await p.evaluate(() => {
        const m = UI.top();
        for (const id of SHOPS.general.sell) if (G.sellPrice(id, 'general') > 0) G.player.inv[id] = 2;
        m.opts.onTab(1);
        const i = m.items.findIndex(it => it.qe?.[1]?.id === 'bait');
        const row = m.el.querySelector('[data-i="' + i + '"]');
        row.scrollIntoView({ block:'center' });
        m.setFocus(row,true);
      });
      const before = await position();
      await p.evaluate(() => UI.top().activate());
      const after = await position();
      t.ok(before.scroll > 0 && after.count === before.count - 1, 'Kaydırılan listeden satış yapıldı', after);
      t.eq(after.label, before.label, 'Satılan ürün seçili kaldı');
      t.near(after.y, before.y, 1, 'Satış satırı kaymadı');
    });
    await t.step('Terzide sipariş satırı eklense bile seçilen giysi aynı yerde kalır', async () => {
      await p.evaluate(() => {
        UI.closeAll();
        const coat = TAILOR[7];
        Object.assign(G.player.inv,coat.need);
        UI.openTailor({type:'tailor',town:G.world.towns[0].id});
        const m = UI.top(), row = m.navs()[7];
        row.scrollIntoView({block:'center'});
        m.setFocus(row,true);
      });
      const before = await position();
      await p.evaluate(() => UI.top().activate());
      const after = await position();
      t.ok(await p.evaluate(() => G.orders.some(o => o.id === TAILOR[7].id)), 'Sipariş alındı');
      t.eq(after.label, before.label, 'Yeni siparişlerin eklenmesi seçimi kaydırmadı');
      t.near(after.y, before.y, 1, 'Giysi aynı yerde');
    });

    await t.step('Ev sandığında da (ızgara): art arda koyup alırken hücre imlecin altında kalır, bölme kaymaz, biten eşyanın yerine sıradaki gelir', async () => {
      await p.evaluate(() => { UI.closeAll(); const P = G.player, ids = Object.keys(ITEMS).filter(id => id !== 'canteen' && !ITEMS[id].heir && !ITEMS[id].tale).slice(0, 80); P.inv = {}; G.stash = {}; for (const id of ids) P.inv[id] = Math.min(4, P.cap(id)); window.IDS = ids; UI.openStash(); });
      for (const pane of [0, 1]) {
        const q = await p.evaluate((pane) => {
          const m = UI.top(); if (pane) { for (const id of IDS) G.stash[id] = 4; G.player.inv = {}; m.render(); }
          const i = m.items.findIndex((it, k) => it.pane === pane && m.items.slice(0, k).filter(x => x.pane === pane).length >= 32 && G.player.cap(it.id) >= 4), c = m.el.querySelector(`[data-i="${i}"]`); c.scrollIntoView({ block: 'center' });
          const r = c.getBoundingClientRect(), l = c.closest('.p-list'); return { x: r.left + 20, y: r.top + r.height / 2, s: l.scrollTop, over: l.scrollHeight - l.clientHeight, id: m.items[i].id };
        }, pane);
        t.ok(q.s > 20 && q.over > 60, 'uzun bölme kaydırılmış', q); await p.mouse.move(2, 2); await p.mouse.move(q.x, q.y);
        for (let i = 1; i <= 4; i++) {
          await p.mouse.click(q.x, q.y);
          const a = await p.evaluate(([id, x, y]) => { const m = UI.top(), r = m.focusEl.getBoundingClientRect(); return { on: r.top <= y && r.bottom >= y && r.left <= x && r.right >= x, key: m.items[m.focusEl.dataset.i].id, s: m.focusEl.closest('.p-list').scrollTop, bag: G.player.inv[id] || 0, st: G.stash[id] || 0 }; }, [q.id, q.x, q.y]);
          t.ok(a.on, 'seçili hücre imlecin altında', a); t.near(a.s, q.s, 1, 'bölme kaymadı'); t.eq(pane ? a.bag : a.st, i, 'eşya taşındı: ' + JSON.stringify([q, a])); t.eq(a.key === q.id, i < 4, 'bitene dek aynı eşya');
        }
      }
      await p.evaluate(() => UI.closeAll());
    });
  },
};
