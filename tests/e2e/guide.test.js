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
      const r = await p.evaluate(() => ({ title: document.querySelector('.welcome .p-title').textContent, name: G.player.name.split(' ')[0], tabs: [...document.querySelectorAll('.welcome .tab')].map(n => n.textContent), cards: document.querySelectorAll('.wl-card').length, portrait: !!document.querySelector('#wl-portrait') }));
      t.eq(r.title, 'Hoş Geldin, ' + r.name, 'oyuncuyu adıyla karşılar');
      t.eq([r.tabs, r.cards], [['Hayatta Kal', 'Kazan ve Büyü'], 6], 'iki sekme, sekmede altı kart'); t.ok(r.portrait, 'karakterin portresi');
    });
    await t.step('sekmeler arasında yön ve sekme tuşlarıyla gezilir, ikinci sekmede maceraya başlanır', async () => {
      const at = () => p.evaluate(() => ({ tab: document.querySelector('.welcome .tab.on').dataset.tab, body: document.querySelector('.wl-cards').textContent, go: document.querySelector('.welcome [data-go]').dataset.go, h: Math.round(document.querySelector('.welcome').getBoundingClientRect().height), scroll: (e => e.scrollHeight - e.clientHeight)(document.querySelector('.wl-cards')) }));
      const press = async (k) => { await p.keyboard.press(k); await t.sleep(250); return at(); };
      const a = await at(), b = await press('ArrowRight'), c = await press('ArrowLeft'), d = await press('KeyE'), e = await press('KeyQ'), f = await press('Enter');
      t.eq([a, b, c, d, e, f].map(x => x.tab + x.go), ['0next', '1done', '0next', '1done', '0next', '1done'], 'ok, Q/E ve Enter');
      t.ok(/İşletme Defteri/.test(b.body) && /Atını Çağır/.test(a.body), 'ilk sekme hayat, ikinci sekme kazanç', [a.body, b.body]);
      t.ok(Math.abs(a.h - b.h) <= 1 && a.scroll <= 1 && b.scroll <= 1, 'sekme değişince pencere zıplamaz, kartlar kaydırmadan sığar', [a, b]);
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
      const r = await p.evaluate(() => ({ title: document.querySelector('.welcome .p-title').textContent, portrait: !!document.querySelector('#wl-portrait') }));
      t.ok(/Batıya Hoş Geldin/.test(r.title) && !r.portrait, 'genel karşılama', r);
      await p.keyboard.press('Escape'); await t.sleep(250);
      t.ok(await p.evaluate(() => G.state === 'menu' && UI.top().el.id === 'mainmenu'), 'kapanınca ana menü');
    });
  },
};
