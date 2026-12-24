'use strict';
/* Izgara envanter (js/invgrid.js): çanta, ev sandığı, kamp ve ocak. Tık bir tane, Shift+tık ve X hepsi, sürükle bırak hepsi,
   R benzerlerini koyar; hiçbir yolda eşya çoğalmaz ya da kaybolmaz; taşıma sınırı ve giyili eşya korunur; çiğ et ve balık
   ateşe sürüklenince pişer; telefonda ilk dokunuş seçer, ikincisi yapar, yana çekince sürüklenir, dikey çekince kayar. */
module.exports = {
  name: 'Izgara envanter',
  timeout: 240000,
  async run(t) {
    const setup = (p) => p.evaluate(() => {
      window.BOX = (k) => { const m = UI.top(), i = m.items.findIndex(q => q.pane + ':' + q.key === k), n = i < 0 ? null : m.el.querySelector(`[data-i="${i}"]`); if (!n) return null; n.scrollIntoView({ block: 'nearest' }); const r = n.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
      window.FOC = () => { const m = UI.top(), it = m.focusEl && m.items[+m.focusEl.dataset.i]; return it ? it.pane + ':' + it.key : null; };
      window.SET = (k) => { const m = UI.top(); m.setFocus(m.el.querySelector(`[data-i="${m.items.findIndex(q => q.pane + ':' + q.key === k)}"]`), true); };
      window.BAG = (inv, stash) => { UI.closeAll(); const P = G.player; P.inv = Object.assign({ canteen: 1 }, inv); P.coat = null; if (stash) G.stash = stash; };
      window.NOW = () => ({ inv: Object.assign({}, G.player.inv), st: Object.assign({}, G.stash) });
      window.ACTS = () => [...UI.top().el.querySelectorAll('.ig-acts .pf-btn > span:last-child')].map(n => n.textContent);
    });
    const p = await t.newGame();
    await setup(p);
    const now = (q = p) => q.evaluate(() => NOW()), box = (k, q = p) => q.evaluate((k) => BOX(k), k), key = async (k) => { await p.keyboard.press(k); await t.sleep(140); };
    const drag = async (from, to) => { await p.mouse.move(...from); await p.mouse.down(); await p.mouse.move((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, { steps: 3 }); await p.mouse.move(...to, { steps: 3 }); await p.mouse.up(); };

    await t.step('çanta: ilk sekme her şeyi gösterir, adet köşede; sekmeler türe ayırır; kullan, at, giy; silahlar ayrı', async () => {
      const r = await p.evaluate(() => {
        BAG({ bread: 6, bandage: 2, gold_nugget: 3, shovel: 1, coat_poncho: 1, lantern: 1 }); const P = G.player, o = {}; P.hunger = 40;
        const m = UI.openSatchel(); o.all = TH.menuLabels(); o.badge = m.el.querySelectorAll('.p-item')[m.items.findIndex(i => i.key === 'bread')].querySelector('.pi-r').textContent; o.empty = m.el.querySelectorAll('.ig-e').length;
        o.tabs = [1, 2, 3, 4].map(k => { m.tab = k; m.render(); return TH.menuLabels().length; }); m.tab = 0; m.render();
        SET('0:bread'); o.word = ACTS(); m.activate(); o.ate = [P.inv.bread, P.hunger > 40, FOC()];
        SET('0:coat_poncho'); m.activate(); o.worn = [P.coat, m.el.querySelectorAll('.ig-c.on').length, ACTS()[0]]; m.activate(); o.off = P.coat;
        SET('0:lantern'); o.lamp = ACTS(); m.tab = 5; m.render(); o.guns = TH.menuLabels().length >= P.weapons.size; UI.closeAll(); return o;
      });
      t.eq(r.all.length, 7, 'matara ve altı eşya'); t.eq(r.badge, '6', 'adet köşede'); t.ok(r.empty > 5, 'boş hücreler', r.empty); t.eq(r.tabs, [2, 1, 1, 3], 'sekmeler (matara yiyecekte)');
      t.eq(r.word, ['Ye', 'Bir Tane At'], 'yiyecekte Ye'); t.eq(r.ate, [5, true, '0:bread'], 'yenir, seçim aynı eşyada');
      t.eq(r.worn, ['coat_poncho', 1, 'Çıkar'], 'giyilen işaretli'); t.eq(r.off, null, 'çıkarılır'); t.ok(r.lamp.includes('Feneri Yere Bırak'), 'fener yere bırakılır', r.lamp); t.ok(r.guns, 'silahlar');
    });
    await t.step('sandık: tık bir tane, Shift+tık hepsi; biten eşyanın yerine sıradaki gelir', async () => {
      await p.evaluate(() => { BAG({ bread: 6, corn: 2, gold_nugget: 3 }, { bread: 12 }); UI.openStash(); });
      const q = await box('0:bread'); await p.mouse.click(...q); let a = await now(); t.eq([a.inv.bread, a.st.bread], [5, 13], 'bir tane kondu');
      await p.keyboard.down('Shift'); await p.mouse.click(...q); await p.keyboard.up('Shift'); a = await now(); t.eq([a.inv.bread, a.st.bread], [undefined, 18], 'hepsi kondu');
      const f = await p.evaluate(([x, y]) => { const r = UI.top().focusEl.getBoundingClientRect(); return [FOC(), r.left <= x && r.right >= x && r.top <= y && r.bottom >= y]; }, q); t.ok(/^0:/.test(f[0]) && f[1], 'imlecin altında sıradaki eşya', f);
    });
    await t.step('sürükle bırak: öbür bölmeye hepsi; aynı bölmeye ya da dışarı bırakınca hiçbir şey olmaz', async () => {
      await p.evaluate(() => { BAG({ corn: 4, gold_nugget: 3 }, { peaches: 5 }); UI.openStash(); });
      await drag(await box('0:corn'), await box('1:peaches')); let a = await now(); t.eq([a.inv.corn, a.st.corn], [undefined, 4], 'çantadan sandığa');
      await drag(await box('1:peaches'), await box('0:gold_nugget')); a = await now(); t.eq([a.inv.peaches, a.st.peaches], [5, undefined], 'sandıktan çantaya');
      const b = await now(); await drag(await box('0:gold_nugget'), await box('0:peaches')); await drag(await box('0:gold_nugget'), [4, 4]);
      t.eq(await now(), b, 'değişmedi'); t.ok(await p.evaluate(() => !document.querySelector('.ig-ghost, .ig-drag, .held') && UI.stack.length === 1), 'sürüklenen simge kalmadı');
      await p.mouse.click(...await box('0:gold_nugget')); t.eq((await now()).inv.gold_nugget, 2, 'sürüklemeden hemen sonra tık çalışır');
    });
    await t.step('klavye: oklar bölmeler arasında gezer, X hepsi, R benzerlerini koyar; taşıma sınırı ve giyili eşya korunur', async () => {
      await p.evaluate(() => { BAG({ bread: 2, coat_poncho: 1, ginseng: 3 }, { bread: 30, ginseng: 1 }); G.player.coat = 'coat_poncho'; UI.openStash(); SET('0:ginseng'); }); await p.mouse.move(2, 2);
      for (let i = 0; i < 9 && !/^1:/.test(await p.evaluate(() => FOC())); i++) await key('ArrowRight'); t.ok(/^1:/.test(await p.evaluate(() => FOC())), 'sağdaki bölmeye geçti');
      await p.evaluate(() => SET('1:bread')); await key('KeyX'); let a = await now(); const cap = await p.evaluate(() => G.player.cap('bread')); t.eq([a.inv.bread, a.st.bread], [cap, 32 - cap], 'sınıra kadar aldı, kalanı sandıkta');
      await key('Enter'); a = await now(); t.eq([a.inv.bread, a.st.bread], [cap, 32 - cap], 'doluyken almaz');
      await p.evaluate(() => SET('0:coat_poncho')); await key('Enter'); await key('KeyR'); a = await now(); t.eq(a.inv.coat_poncho, 1, 'giyili ceket sandığa gitmez'); t.eq(a.st, { bread: 32, ginseng: 4 }, 'benzerleri bir kerede kondu'); t.eq(a.inv, { canteen: 1, coat_poncho: 1 }, 'kalan');
    });
    await t.step('kamp: eylemler üstte; çiğ et ve balık ateşe sürüklenince hepsi pişer, odun ateşi harlar; süre geçer', async () => {
      await p.evaluate(() => { BAG({ raw_game: 5, fish_trout: 3, raw_fish: 1, firewood: 2, bread: 1, harmonica: 1 }); const P = G.player; G.camp = { x: P.x, y: P.y, stokedUntil: 0 }; UI.openCamp(); });
      const top = await p.evaluate(() => [...document.querySelectorAll('.ig-tile .pi-l')].map(n => n.textContent)); t.eq(top, ['Uyu', 'Ateş Başında Bekle', 'Mızıka Çal', 'Oyunu Kaydet', 'Kampı Topla'], 'eylemler');
      const t0 = await p.evaluate(() => G.clock); await drag(await box('0:fish_trout'), await box('1:stew')); let a = await now(); t.eq([a.inv.fish_trout, a.inv.raw_fish, a.inv.cooked_fish], [undefined, 1, 3], 'yalnız sürüklenen balıklar pişti'); t.near(await p.evaluate(() => G.clock) - t0, 30, 3, 'üç balık yarım saat');
      await drag(await box('0:firewood'), await box('1:stew')); t.eq(await p.evaluate(() => [G.player.inv.firewood, G.camp.stokedUntil > G.clock]), [1, true], 'odun atıldı');
      await drag(await box('0:bread'), await box('1:stew')); t.eq((await now()).inv.bread, 1, 'ekmek ateşe atılmaz');
      await p.mouse.click(...await box('1:cook_game')); a = await now(); t.eq([a.inv.raw_game, a.inv.cooked_game], [4, 1], 'tariften bir tane');
      await p.evaluate(() => SET('0:raw_game')); const w = await p.evaluate(() => [ACTS(), [...document.querySelectorAll('.ig-c.rel')].length]); t.ok(w[0].length === 3 && /Pişir/.test(w[0][0]) && w[0][2] === 'Çiğ Ye', 'çiğ ette pişir, hepsini pişir, çiğ ye', w); t.ok(w[1] >= 2, 'eti kullanan tarifler işaretli', w[1]);
      await p.mouse.move(2, 2); await p.evaluate(() => SET('0:raw_game')); await key('KeyX'); a = await now(); t.eq([a.inv.raw_game, a.inv.cooked_game], [undefined, 5], 'hepsi pişti');
    });
    await t.step('tarifler: yapılabilen sayısı yazar, eksik malzeme kırmızı; yer yoksa malzeme harcanmaz', async () => {
      const r = await p.evaluate(() => {
        const o = {}, P = G.player; BAG({ ginseng: 2, yarrow: 5, raw_game: 3 }); UI.openCook(); const m = UI.top(), cell = (k) => m.items.find(i => i.key === k);
        o.tiles = m.el.querySelectorAll('.ig-tile').length; o.n = [cell('herbal').n, cell('stew').n, cell('stew').dis]; SET('1:stew'); o.no = m.el.querySelectorAll('.ig-rows .no').length; o.ok = m.el.querySelectorAll('.ig-rows .ok').length; m.activate(); o.same = NOW().inv;
        SET('1:herbal'); m.activate(); o.made = NOW().inv; UI.closeAll();
        BAG({ raw_game: 3 }); P.inv.cooked_game = P.cap('cooked_game'); UI.openCook(); SET('0:raw_game'); UI.top().activate(); o.full = P.inv.raw_game; UI.closeAll(); return o;
      });
      t.eq(r.tiles, 0, 'evin ocağında kamp eylemi yok'); t.eq(r.n, ['×2', '', true], 'yapılabilen sayısı'); t.eq([r.no, r.ok], [2, 1], 'güveçte eksik iki, tamam bir malzeme'); t.eq(r.same, { canteen: 1, ginseng: 2, yarrow: 5, raw_game: 3 }, 'eksikken bir şey harcanmaz');
      t.eq([r.made.herbal_tonic, r.made.ginseng, r.made.yarrow], [1, 1, 3], 'tonik yapıldı'); t.eq(r.full, 3, 'çantada yer yokken et ziyan olmaz');
    });
    await p.context().close();

    const m = await t.newGame({ touch: true, viewport: { width: 844, height: 390 } });
    await setup(m);
    const cdp = await m.context().newCDPSession(m), touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
    const swipe = async (a, b, n = 8) => { await touch('touchStart', ...a); for (let i = 1; i <= n; i++) { await touch('touchMove', a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n); await t.sleep(16); } await touch('touchEnd'); await t.sleep(120); };
    const tap = async (q) => { await m.touchscreen.tap(...q); await t.sleep(140); };
    await t.step('telefon: ilk dokunuş seçer, ikincisi aktarır; düğmeler çalışır; yana çekince sürüklenir', async () => {
      await m.evaluate(() => { BAG({ bread: 6, corn: 4, gold_nugget: 3 }, { peaches: 5 }); UI.openStash(); SET('0:corn'); });
      const q = await box('0:bread', m); await tap(q); t.eq([(await now(m)).inv.bread, await m.evaluate(() => FOC())], [6, '0:bread'], 'yalnız seçildi');
      await tap(q); t.eq((await now(m)).inv.bread, 5, 'ikinci dokunuş bir tane koydu');
      const all = await m.evaluate(() => { const r = UI.top().el.querySelector('.ig-acts [data-act="alt"]').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }); await tap(all); const a = await now(m); t.eq([a.inv.bread, a.st.bread], [undefined, 6], 'Hepsini Koy düğmesi');
      await swipe(await box('0:corn', m), await box('1:peaches', m)); const b = await now(m); t.eq([b.inv.corn, b.st.corn], [undefined, 4], 'parmakla sürüklendi'); t.ok(await m.evaluate(() => !document.querySelector('.ig-ghost')), 'simge kalmadı');
    });
    await t.step('telefon: dikey çekince bölme kayar, eşya oynamaz; hücreler ve düğmeler parmak boyunda, pencere taşmaz', async () => {
      await m.evaluate(() => { const inv = {}; for (const id of Object.keys(ITEMS).filter(i => i !== 'canteen' && !ITEMS[i].heir && !ITEMS[i].tale).slice(0, 60)) inv[id] = 1; BAG(inv, {}); UI.openStash(); });
      const l = await m.evaluate(() => { const r = UI.top().el.querySelector('.ig-pane .p-list').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height * 0.8, r.top + 10]; }), a = await now(m);
      await swipe([l[0], l[1]], [l[0] + 3, l[2]], 10); await t.sleep(250); t.ok(await m.evaluate(() => UI.top().el.querySelector('.ig-pane .p-list').scrollTop) > 20, 'bölme kaydı'); t.eq(await now(m), a, 'eşya oynamadı');
      for (const f of ['openStash', 'openSatchel', 'openCamp']) {
        const r = await m.evaluate((f) => { UI.closeAll(); G.camp = G.camp || { x: G.player.x, y: G.player.y, stokedUntil: 0 }; UI[f](); const e = UI.top().el, R = e.getBoundingClientRect(), c = [...e.querySelectorAll('.ig-c, .ig-tile, .pf-btn')].map(n => n.getBoundingClientRect()).filter(q => q.width && q.bottom <= innerHeight); const s = e.querySelector('.p-side').getBoundingClientRect(), L = e.querySelector('.ig-pane .p-list').getBoundingClientRect();
          return { in: R.left >= 0 && R.top >= 0 && R.right <= innerWidth && R.bottom <= innerHeight, min: Math.min(...c.map(q => Math.min(q.height, 99))), side: Math.round(s.width), rows: Math.floor(L.height / 55) }; }, f);
        t.ok(r.in && r.min >= 34 && r.side >= 150 && r.rows >= 3, `${f}: ekrana sığar, en az üç sıra görünür`, r);
      }
      await m.evaluate(() => UI.closeAll());
    });
  },
};
