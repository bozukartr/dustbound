'use strict';
/* Kayıt yuvaları, otomatik/manuel kayıt; eski biçimli kayıtlar (tek dünyadan önce) görünmez ve açılmaz */
module.exports = {
  name: 'Kayıt yuvaları ve eski kayıtlar',
  async run(t) {
    const p = await t.newGame();
    await t.step('otomatik ve manuel kayıt ayrı tutulur, istenen yüklenir', async () => {
      const r = await p.evaluate(async () => {
        G.player.money = 123.45; G.saveGame();          // manuel
        G.player.money = 999; G.saveGame(true);         // otomatik
        const L = G.slotList()[0];
        const out = { auto: !!L.auto, manual: !!L.manual, thumb: !!(L.manual && L.manual.thumb), place: L.manual && L.manual.place, latest: G.latestSave().kind };
        await G.loadGame(1, 'manual');
        out.loadedManual = G.player.money;
        await G.loadGame(1, 'auto');
        out.loadedAuto = G.player.money;
        return out;
      });
      t.ok(r.auto && r.manual, 'iki kayıt da olmalı', r);
      t.ok(r.thumb, 'yuva özetinde ekran görüntüsü olmalı');
      t.eq(r.latest, 'auto', 'en yeni kayıt');
      t.near(r.loadedManual, 123.45, 0.01, 'manuel kayıttaki para');
      t.near(r.loadedAuto, 999, 0.01, 'otomatik kayıttaki para');
    });
    await t.step('oyun akarken otomatik kayıtta küçük resim ertelenir, oyun durunca (menü) alınır; elle kayıtta hemen', async () => {
      await p.waitForFunction(() => G.state === 'play');
      const r = await p.evaluate(async () => {
        UI.closeAll(); await new Promise(res => setTimeout(res, 100));
        const meta = () => G.slotMetaAll()[G.slot].auto;
        G.saveGame(true);
        const due = !!G._thumbDue, before = meta().thumb;
        UI.openPause();
        const after = meta().thumb, left = !!G._thumbDue;
        UI.closeAll();
        G.saveGame();   // elle: resim hemen
        return { due, left, changed: !!after && after !== before, jpeg: /^data:image\/jpeg/.test(after || ''), manual: /^data:image\/jpeg/.test(G.slotMetaAll()[G.slot].manual.thumb || '') };
      });
      t.ok(r.due && !r.left, 'otomatik kayıtta resim beklemeye alındı, menü açılınca alındı', r);
      t.ok(r.changed && r.jpeg, 'yuvada yeni küçük resim', r);
      t.ok(r.manual, 'elle kayıtta resim hemen yazılır', r);
    });
    await t.step('Kayıt Yükle ekranı yuvaları gösterir', async () => {
      await p.waitForFunction(() => G.state === 'play');
      await p.evaluate(() => UI.openSlots('load')); await t.sleep(300);
      const r = await p.evaluate(() => ({ cards: document.querySelectorAll('.sl-card').length, empty: document.querySelectorAll('.sl-card.empty').length, btns: document.querySelectorAll('.sl-btn.nav[data-act="load"]').length }));
      t.eq(r.cards, 3, 'yuva sayısı'); t.eq(r.empty, 2, 'boş yuva sayısı'); t.eq(r.btns, 2, 'yüklenebilir kayıt düğmesi');
      // defter: solda yuvalar, sağda seçilenin sayfası; karta tıklamak seçer, seçiliye tıklamak en yeni kaydı açmayı sorar
      const d = await p.evaluate(async () => {
        const m = UI.top(), on = () => +m.el.querySelector('.sl-page.on').dataset.n, C = (k) => m.el.querySelector(`.sl-card[data-n="${k}"]`), o = { book: m.el.classList.contains('defter'), a: on() };
        C(2).click(); o.b = on(); o.kal = UI.top() === m; m.move(1, 0); o.dosya = m.focusEl.dataset.act; m.move(-1, 0); o.geri = m.focusEl === C(2); m.move(0, -1); o.c = on(); m.move(1, 0); o.yuk = m.focusEl.dataset.act; m.move(0, 1); o.elle = m.focusEl.dataset.kind; m.move(-1, 0);
        C(1).click(); o.sor = UI.top() !== m && UI.top().el.classList.contains('ev'); UI.pop(); return o;
      });
      t.eq(d, { book: true, a: 1, b: 2, kal: true, dosya: 'file', geri: true, c: 1, yuk: 'load', elle: 'manual', sor: true }, 'kayıt sayfası');
      await p.evaluate(() => UI.closeAll());
    });
    await t.step('ana menüden 2. yuvaya yeni hayat', async () => {
      await p.evaluate(() => { G.saveGame(true); UI.closeAll(); UI.showMainMenu(); }); await t.sleep(400);
      const items = await p.evaluate(() => [...document.querySelectorAll('#mm-items .mm-item')].map(n => n.dataset.id));
      t.ok(items.includes('cont') && items.includes('load'), 'kayıt varken Devam Et ve Kayıt Yükle görünmeli', items);
      await p.evaluate(() => UI.openSlots('new')); await t.sleep(300);
      const focus = await p.evaluate(() => UI.top().focusEl && UI.top().focusEl.dataset.n);
      t.eq(focus, '2', 'yeni hayatta ilk boş yuva seçili gelmeli');
      await p.evaluate(() => document.querySelector('.sl-card[data-n="2"]').click()); await t.sleep(500);
      await p.evaluate(() => { for (let k = 0; k < 8 && document.querySelector('#cr-go'); k++) document.querySelector('#cr-go').click(); });
      await p.waitForFunction(() => G.state === 'play', null, { timeout: 150000 }); await t.sleep(500);
      const L = await p.evaluate(() => G.slotList().map(s => !!s.auto));
      t.eq(await p.evaluate(() => G.slot), 2, 'yeni hayat 2. yuvada');
      t.eq(L, [true, true, false], 'dolu yuvalar');
    });
    await t.step('Tek Hayat: ölünce yuva silinir', async () => {
      const L = await p.evaluate(() => { G.difficulty = 'hard'; G.saveGame(true); G.playerDied('test'); return G.slotList().map(s => !!(s.auto || s.manual)); });
      t.eq(L, [true, false, false], 'yalnız 1. yuva kalmalı');
    });
    await t.step('eski biçimli (4 öncesi) kayıt görünmez ve açılmaz; yuvası yeni hayata açık', async () => {
      const r = await p.evaluate(async () => {
        // 1. yuvanın iki kaydı da eski biçime çevrilir (yuva bilgisinde biçim yok, kayıtta v: 3)
        const M = G.slotMetaAll();
        for (const kind of ['auto', 'manual']) {
          const raw = Platform.get(slotKey(1, kind));
          if (!raw) continue;
          const d = JSON.parse(raw); d.v = 3; Platform.set(slotKey(1, kind), JSON.stringify(d));
          delete M[1][kind].v;
        }
        Platform.set(SLOT_META, JSON.stringify(M));
        TH.feeds.length = 0;
        const loaded = await G.loadGame(1, 'auto');
        return { list: G.slotList().map(s => !!(s.auto || s.manual)), has: G.hasSave(), free: G.freeSlot(), loaded, feed: TH.feeds.slice(-1)[0] || '' };
      });
      t.eq(r.list, [false, false, false], 'yuva boş görünür'); t.ok(!r.has, 'Devam Et yok');
      t.eq(r.free, 1, 'yeni hayat 1. yuvaya yazılabilir');
      t.ok(!r.loaded && /eski bir sürümüne ait/.test(r.feed), 'doğrudan yüklenmek istenince açılmaz, uyarı verir', r);
    });
    await t.step('bozuk kayıt: oyun içinden açılamazsa oyun sürer; ana menüden açılamazsa ya da yükleme yarıda kalırsa ana menüye dönülür', async () => {
      await t.sleep(2000);   // önceki adımdaki ölümün ekranı (1,8 sn sonra açılır) araya girmesin
      const r = await p.evaluate(async () => {
        const out = {}, wait = (ms) => new Promise(res => setTimeout(res, ms));
        const seen = () => {
          const top = UI.top();
          return { state: G.state, menu: !document.getElementById('mainmenu').classList.contains('hidden'), loading: !document.getElementById('loading').classList.contains('hidden'),
            modal: top && top.el ? top.el.textContent.replace(/\s+/g, ' ') : '' };
        };
        // 3. yuvada geçerli bir kayıt; sonra dosyası yarıda kesilir (eşitleme ya da disk hatası gibi)
        UI.closeAll(); G.startPlay(); G.difficulty = 'story'; G.slot = 3; G.saveGame(true);
        const raw = Platform.get(slotKey(3, 'auto'));
        Platform.set(slotKey(3, 'auto'), raw.slice(0, raw.length >> 1));
        // oyun içinden (Kayıt Yükle): açılmaz, oyun sürer, uyarı verilir
        TH.feeds.length = 0;
        out.inGame = Object.assign(seen(), { ok: await UI.loadSave(3, 'auto'), feed: TH.feeds.slice(-1)[0] || '' });
        // ana menüden Devam Et
        UI.showMainMenu(); await wait(300);
        const cont = document.querySelector('#mm-items .mm-item[data-id="cont"]');
        out.cont = !!cont;
        if (cont) cont.click();
        for (let i = 0; i < 40 && !(UI.top() && UI.top().el.classList.contains('soru')); i++) await wait(100);   // yedekler ayrı depodan okunur
        out.menu = seen(); UI.closeAll();
        // dosya sağlam ama yükleme yarıda hata verirse yükleme ekranında kalınmaz
        G.startPlay(); G.saveGame(true);
        const ld = G.rebuildFog; G.rebuildFog = () => { throw new Error('deneme'); };   // bölümlere ayrılmayan çekirdek (js/game.js loadGame)
        let ok;
        try { ok = await UI.loadSave(3, 'auto'); } finally { G.rebuildFog = ld; }
        out.thrown = Object.assign(seen(), { ok });
        UI.closeAll();
        return out;
      });
      const bad = /Kayıt dosyası açılamadı/;
      t.ok(!r.inGame.ok && r.inGame.state === 'play' && !r.inGame.menu && bad.test(r.inGame.feed), 'oyun içinden: açılmaz, oyun sürer, uyarı', r.inGame);
      t.ok(r.cont, 'Devam Et görünür');
      t.ok(r.menu.state === 'menu' && r.menu.menu && !r.menu.loading && /Kayıt Açılamadı/.test(r.menu.modal) && bad.test(r.menu.modal), 'ana menüden: menüye dönülür ve neden söylenir', r.menu);
      t.ok(!r.thrown.ok && r.thrown.state === 'menu' && r.thrown.menu && !r.thrown.loading && /Kayıt Açılamadı/.test(r.thrown.modal), 'yükleme yarıda kalınca: yükleme ekranında kalınmaz, ana menüye dönülür', r.thrown);
    });
  },
};
