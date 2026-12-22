'use strict';
/* Her yeni hayatta sinematikten sonra açılan hoş geldin rehberi */
module.exports = {
  name: 'Hoş geldin rehberi',
  async run(t) {
    const p = await t.page({ guide: true });
    await t.step('ilk oyunda rehber kendiliğinden açılır', async () => {
      await t.sleep(300);
      await p.keyboard.press('Enter'); await t.sleep(400);
      await p.evaluate(() => { for (let k = 0; k < 8 && document.querySelector('#cr-go'); k++) document.querySelector('#cr-go').click(); });
      await p.waitForFunction(() => G.state === 'play', null, { timeout: 150000 });
      await p.waitForFunction(() => !!document.querySelector('.panel.welcome'), null, { timeout: 8000 });
      const r = await p.evaluate(() => ({ title: document.querySelector('.welcome .p-title').textContent, name: G.player.name.split(' ')[0], tabs: [...document.querySelectorAll('.wl-tab')].map(n => n.textContent), rows: document.querySelectorAll('.wl-row').length }));
      t.eq(r.title, 'Hoş Geldin, ' + r.name, 'oyuncuyu adıyla karşılar');
      t.eq([r.tabs, r.rows], [['Kontroller', 'İhtiyaçlar ve Hedefler'], 8], 'iki sekme; ilkinde sekiz tuş satırı');
    });
    const at = () => p.evaluate(() => { const R = (e) => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom].map(Math.round); }; return { tab: document.querySelector('.wl-tab.on').dataset.tab, body: document.querySelector('.wl-body').textContent, rows: document.querySelectorAll('.wl-row').length, go: document.querySelector('.wl-go').dataset.go, btn: R(document.querySelector('.wl-go')), panel: R(document.querySelector('.welcome')) }; });
    await t.step('düzen: tuşların sağ kenarı aynı hizada ve satırın ortasında; cümle içinde tuş yok; sekme değişince pencere ve düğme oynamaz', async () => {
      const k = await p.evaluate(() => [...document.querySelectorAll('.wl-grid .wl-row')].map(e => { const r = e.getBoundingClientRect(), b = [...e.querySelectorAll('.btn')].map(x => x.getBoundingClientRect()); return { edge: Math.round(r.right - b[b.length - 1].right), mid: Math.max(...b.map(x => Math.abs((x.top + x.bottom) / 2 - (r.top + r.bottom) / 2))), h: Math.round(r.height), one: e.firstChild.getClientRects().length }; }));
      t.ok(k.every(x => x.edge === 0 && x.mid <= 1 && x.h === k[0].h && x.one === 1), 'sekiz satır aynı boyda, tuşlar hizalı', k);
      const a = await at();
      await p.keyboard.press('ArrowRight'); await t.sleep(250);
      const b = await at();
      t.eq([b.btn, b.panel], [a.btn, a.panel], 'pencere ve düğme aynı yerde');
      const r = await p.evaluate(() => { const R = [...document.querySelectorAll('.wl-life .wl-row')], x = (e) => e.getBoundingClientRect(); return { names: R.map(e => e.children[1].textContent), needs: document.querySelectorAll('.wl-life .need').length, keys: document.querySelectorAll('.wl-life .btn').length, edge: R.map(e => Math.round(x(e).right - x(e.lastChild).right)), fit: R.every(e => x(e.lastChild).height < 30 && x(e.children[1]).right + 8 <= x(e.lastChild).left + (e.lastChild.clientWidth - (() => { const g = document.createRange(); g.selectNodeContents(e.lastChild); return g.getBoundingClientRect().width; })())) }; });
      t.eq(r.names.slice(0, 4), ['Açlık', 'Susuzluk', 'Uyku', 'Temizlik'], 'solda dört günlük ihtiyaç');
      t.eq([r.names.slice(4), r.needs, r.keys, b.rows], [['İş', 'Dükkân', 'Ev', 'Para'], 4, 0, 8], 'sağda dört hedef; ihtiyaçlar HUD halkasıyla, tuş yok');
      t.ok(r.fit && r.edge.every(x => x === 0), 'açıklamalar tek satır, sağ kenarı hizalı, ada değmez', r);
      await p.keyboard.press('ArrowLeft'); await t.sleep(250);
    });
    await t.step('sekmeler arasında yön ve sekme tuşlarıyla gezilir, ikinci sekmede maceraya başlanır', async () => {
      const press = async (k) => { await p.keyboard.press(k); await t.sleep(250); return at(); };
      const a = await at(), b = await press('ArrowRight'), c = await press('ArrowLeft'), d = await press('KeyE'), e = await press('KeyQ'), f = await press('Enter');
      t.eq([a, b, c, d, e, f].map(x => x.tab + x.go), ['0next', '1done', '0next', '1done', '0next', '1done'], 'ok, Q/E ve Enter');
      await p.click('[data-go="done"]'); await t.sleep(300);
      const r = await p.evaluate(() => ({ open: !!document.querySelector('.panel.welcome'), on: G.settings.guideNew, modal: UI.isModal() }));
      t.ok(!r.open && !r.modal, 'rehber kapanır, oyun sürer', r);
      t.ok(r.on !== false, 'işaretlenmedikçe yeni hayatlarda yine açılır');
    });
    await t.step('yeni bir hayatta rehber yine açılır; "gösterme" işaretlenince açılmaz', async () => {
      const life = () => p.evaluate(async () => { UI.closeAll(); await G.newGame({ name: 'Test Kişi', look: randomLook('m'), bg: 'farm', difficulty: 'story', pace: 'normal', slot: 2 }); });
      await life();
      await p.waitForFunction(() => !!document.querySelector('.panel.welcome'), null, { timeout: 20000 });
      // işareti koy (fareyle), kapat
      await p.click('.wl-skip'); await t.sleep(250);
      t.ok(await p.evaluate(() => document.querySelector('.wl-skip').classList.contains('on')), 'işaret görünür');
      await p.keyboard.press('Escape'); await t.sleep(300);
      t.eq(await p.evaluate(() => JSON.parse(localStorage.getItem('frontiersend_settings_v1')).guideNew), false, 'tercih kaydedildi');
      await life();
      await t.sleep(2500);
      t.ok(await p.evaluate(() => !document.querySelector('.panel.welcome')), 'işaretliyken açılmaz');
      await p.evaluate(() => { G.settings.guideNew = true; G.saveSettings(); });
    });
    await t.step('duraklat menüsünden yeniden açılır', async () => {
      await p.evaluate(() => UI.openPause()); await t.sleep(200);
      await p.evaluate(() => { const e = [...UI.top().el.querySelectorAll('.p-item')].find(x => /Rehber/.test(x.textContent)); e.click(); });
      await t.sleep(300);
      t.ok(await p.evaluate(() => !!document.querySelector('.panel.welcome')), 'Rehber düğmesiyle açılır');
      await p.keyboard.press('Escape'); await t.sleep(250);
      t.ok(await p.evaluate(() => !document.querySelector('.panel.welcome')), 'Esc ile kapanır');
    });
    await t.step('ana menüdeki Rehber düğmesiyle de açılır (karakter olmadan)', async () => {
      await p.evaluate(() => { UI.closeAll(); UI.showMainMenu(); document.querySelector('.mm-item[data-id="guide"]').click(); }); await t.sleep(300);
      const r = await p.evaluate(() => ({ title: document.querySelector('.welcome .p-title').textContent, skip: !!document.querySelector('.wl-skip') }));
      t.ok(/Batıya Hoş Geldin/.test(r.title) && !r.skip, 'genel karşılama; "gösterme" işareti yalnız yeni hayatta çıkar', r);
      await p.keyboard.press('Escape'); await t.sleep(250);
      t.ok(await p.evaluate(() => G.state === 'menu' && UI.top().el.id === 'mainmenu'), 'kapanınca ana menü');
    });
  },
};
