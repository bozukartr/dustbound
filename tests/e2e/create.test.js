'use strict';
/* Karakter oluşturma: Harlow kataloğu (js/catalog.js, çizimi js/inkart.js) */
module.exports = {
  name: 'Karakter yaratma (katalog)', timeout: 170000,
  async run(t) {
    const p = await t.page({});
    const st = () => p.evaluate(() => ({ tab: [...document.querySelectorAll('.cr-tab')].findIndex(n => n.classList.contains('on')), go: ((document.querySelector('#cr-go') || {}).textContent || '').trim(), name: (document.querySelector('#cr-name') || {}).value, state: G.state }));
    const frames = (n) => p.evaluate((n) => new Promise(res => { const f0 = G.fno || 0, k = () => ((G.fno || 0) - f0 >= n ? res() : requestAnimationFrame(k)); requestAnimationFrame(k); }), n);
    const tab = (i) => p.evaluate((i) => document.querySelectorAll('.cr-tab')[i].click(), i), sum = () => p.evaluate(() => [...document.querySelectorAll('.ct-sum b')].map(n => n.textContent));
    const buy = (id) => p.evaluate((id) => { document.querySelector(`.ct-it[data-id="${id}"]`).click(); const n = document.querySelector(`.ct-it[data-id="${id}"]`); return n.classList.contains('on'); }, id);
    await t.step('portre: her şapka çiziliyor, kafa şapka çizgisinden kesik kalmıyor (oyundaki bütün şapkalar)', async () => {
      const r = await p.evaluate(() => {
        const c = document.createElement('canvas'); c.width = 200; c.height = 240; const g = c.getContext('2d', { willReadFrequently: true }), out = [];
        const top = (hat, sex) => { Spr.portrait(g, 200, 240, { sex, skin: '#f0c8a0', hair: '#1a1410', hairStyle: 3, beard: 0, beardLen: 0.4, hat, hatCol: '#2e3a2c', coat: '#444444', shirt: '#8898a8', pants: '#444444', eyes: '#3a2a1a', coatLen: 0 }, 18); const d = g.getImageData(80, 62, 40, 10).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 185 && d[i + 1] > 140 && d[i + 2] < 190) n++; return n / 400; };
        for (const h in LOOKS.hatN) for (const s of ['m', 'f']) if (top(h, s) > 0.3) out.push(h + ' ' + s); return { out, n: Object.keys(LOOKS.hatN).length, eksik: LOOKS.hat.filter(h => !LOOKS.hatN[h]) };
      });
      t.eq([r.out, r.eksik], [[], []], 'tepesi açık kalan şapka yok'); t.ok(r.n >= 16, 'şapka sayısı', r.n);
    });
    await t.step('figür oyunun modelinden çiziliyor: her saç, sakal, şapka ve üstlük ayrı; çizim hızlı', async () => {
      const r = await p.evaluate(() => {
        const L = (o) => Object.assign({ sex: 'm', skin: '#dcb08a', hair: '#5a3018', hairStyle: 0, beard: 0, beardLen: 0.4, hat: 'none', hatCol: '#8a5f3a', coat: '#3a4a5c', shirt: '#e6dcc4', pants: '#4a5468', eyes: '#5a4a3a' }, o), V = { k: 9, x: 0, y: 13.5 };
        const ink = (l, w) => { const c = InkModel.figure(l, w, 124, 262, V), d = c.getContext('2d').getImageData(0, 0, 124, 262).data; let n = 0, k = 0, h = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 40) { n++; if (d[i] < 90) k++; h = (h * 31 + d[i] + d[i + 1] * 3) | 0; } return { n, k, h }; };
        const out = {}, base = ink(L({}), null); out.base = base.n > 4000 && base.k > 400; const seen = new Set([base.h]), miss = [];
        for (const sex of ['m', 'f']) for (let i = sex === 'm' ? 1 : 0; i < LOOKS.hairStyle.length; i++) { const q = ink(L({ sex, hairStyle: i }), null); if (q.n < 4000 || seen.has(q.h)) miss.push(sex + i); seen.add(q.h); }
        for (let i = 1; i < LOOKS.beard.length; i++) { const q = ink(L({ beard: i }), null); if (seen.has(q.h)) miss.push('beard' + i); seen.add(q.h); }
        for (const h of OUTFITTER.HATS) { const q = ink(L({ hat: h, sex: LOOKS.hatF.includes(h) ? 'f' : 'm' }), null); if (seen.has(q.h)) miss.push(h); seen.add(q.h); }
        for (const id of OUTFITTER.COATS) { const q = ink(L({}), ITEMS[id].coat); if (seen.has(q.h)) miss.push(id); seen.add(q.h); }
        const t0 = performance.now(); InkModel.figure(L({ hat: 'cowboy' }), ITEMS.coat_vest.coat, 520, 1000, { k: 33, x: 0, y: 14 }); return Object.assign(out, { miss, ms: Math.round(performance.now() - t0) });
      });
      t.ok(r.base, 'figür dolu', r); t.eq(r.miss, [], 'hepsi ayrı çizim'); t.ok(r.ms < 900, 'süre', r);
    });

    await t.step('ekran açılınca isim yazılabilir; Enter başlatmaz, sıradaki sayfaya geçer', async () => {
      await p.evaluate(() => { UI.closeAll(); document.querySelector('#mainmenu').classList.add('hidden'); UI.showCreate(1); }); await frames(4);
      t.ok(await p.evaluate(() => document.activeElement && document.activeElement.id === 'cr-name' && Input.textFocus), 'imleç ad kutusunda');
      await p.keyboard.type('Clara Quinn'); await p.keyboard.press('Enter'); await frames(3); t.eq(await p.evaluate(() => Input.textFocus), false); let s = await st(); t.eq([s.name, s.tab, s.state], ['Clara Quinn', 0, 'menu']);
      await p.evaluate(() => UI.top().setFocus(document.querySelector('#cr-go'), true)); await p.keyboard.press('Enter'); await frames(4); s = await st(); t.eq([s.tab, s.state], [1, 'menu'], 'sıradaki sayfa');
    });
    await t.step('yazılan ad cinsiyet değişince ve Rastgele\'de korunur; zar yeni ad verir; at adı da öyle', async () => {
      await tab(0); const r = await p.evaluate(() => { const $ = (s) => document.querySelector(s), v = () => [$('#cr-name').value, $('#cr-horse').value], o = {}; $('#cr-horse').value = 'Papatya'; $('#cr-horse').oninput(); const sex = $('.opt[data-i="0"] i:not(.on)'); sex.click(); $('#cr-rand').click(); o.keep = v(); $('#cr-name-rn').click(); $('#cr-horse-rn').click(); o.roll = v(); return o; });
      t.eq(r.keep, ['Clara Quinn', 'Papatya']); t.ok(r.roll[0] !== 'Clara Quinn' && r.roll[1] !== 'Papatya' && r.roll.every(Boolean), 'zar', r);
    });
    await t.step('sayfa atlanırsa Siparişi Ver yerine bakılmayan sayfa istenir; Esc geri döner', async () => {
      await p.evaluate(() => { UI.closeAll(); UI.showCreate(1); document.activeElement.blur(); document.querySelectorAll('.cr-tab')[2].click(); }); t.ok(/^Mağaza/.test((await st()).go), 'bakılmayan sayfa'); await p.evaluate(() => document.querySelector('#cr-go').click()); t.eq((await st()).tab, 1);
      await p.evaluate(() => UI.top().setFocus(document.querySelector('#cr-go'), true)); await p.keyboard.press('Escape'); await frames(4); t.eq((await st()).tab, 0); await tab(2); t.ok(/Siparişi Ver/.test((await st()).go), 'hepsine bakıldı');
    });
    await t.step('ekranın hiçbir yeri hikâyeyi ele vermez', async () => {
      const w = await p.evaluate(() => [0, 1, 2].map(i => { document.querySelectorAll('.cr-tab')[i].click(); return document.querySelector('.create').textContent; }).join(' '));
      t.ok(!/Silas|Hollow Rock|kinin|atlı|dört yaş|Bilinmiyor|1876|on dört yıl|Tam Sürümde/i.test(w), 'metin', w);
    });
    await t.step('mağaza: gerçek fiyatlar; tutar ve kalan para; yetmeyen alınmaz; yeniden dokununca geri konur', async () => {
      await p.evaluate(() => { UI.closeAll(); UI.showCreate(1); document.activeElement.blur(); document.querySelectorAll('.opt[data-i="0"] i')[0].click(); }); await tab(1);
      const pr = await p.evaluate(() => [...document.querySelectorAll('.ct-it')].filter(n => n.querySelector('b').textContent !== fmtMoney(ITEMS[n.dataset.id].p)).length); t.eq(pr, 0, 'fiyatlar eşyanınki'); t.eq(await sum(), ['$0.00', '$12.00']);
      t.eq([await buy('hat_gambler'), await buy('coat_vest'), await buy('harmonica')], [true, true, true]); t.eq(await sum(), ['$11.00', '$1.00'], 'üç eşya'); t.eq(await buy('hat_cowboy'), false, 'para yetmez'); t.eq(await buy('bedroll'), false); t.eq((await sum())[1], '$1.00');
      t.ok(await p.evaluate(() => document.querySelector('.ct-it[data-id="bedroll"]').classList.contains('dear')), 'yetmeyen soluk'); t.eq(await buy('hat_straw'), true, 'şapka değişir'); t.eq((await sum())[1], '$7.00'); t.eq(await buy('hat_straw'), false, 'geri kondu'); t.eq((await sum())[1], '$8.00');
      const f = await p.evaluate(() => { const q = () => !!document.querySelector('.ct-it[data-id="hat_floral"]'), T = (i) => document.querySelectorAll('.cr-tab')[i].click(), sx = (j) => { T(0); document.querySelectorAll('.opt[data-i="0"] i')[j].click(); T(1); }; const o = [q()]; sx(1); o.push(q()); document.querySelector('.ct-it[data-id="hat_floral"]').click(); sx(0); o.push(q(), document.querySelectorAll('.ct-shelf.hat .on').length); return o; }); t.eq(f, [false, true, false, 0], 'kadın şapkaları');
    });
    await t.step('sipariş: adlar temizlenir; aldıkların üstünde ve heybende, kalan para cebinde', async () => {
      await tab(1); await p.evaluate(() => { for (const n of [...document.querySelectorAll('.ct-it.on')].map(q => q.dataset.id)) document.querySelector(`.ct-it[data-id="${n}"]`).click(); }); await buy('hat_straw'); await buy('coat_vest'); await buy('harmonica');
      await tab(2); await p.evaluate(() => { [...document.querySelectorAll('.opt')].find(n => n.querySelector('.cr-l') && n.querySelector('.cr-l').textContent === 'Yaşlanma').querySelectorAll('[data-j]')[2].click(); for (const [id, v] of [['cr-name', ' Jesse  <b>Callahan'], ['cr-horse', 'Ihlamur<>']]) { const i = document.getElementById(id); i.value = v; i.oninput(); } });
      await p.evaluate(() => { document.querySelector('#cr-go').click(); const g = document.querySelector('#cr-go'); if (g) g.click(); }); await p.waitForFunction(() => G.state === 'play', null, { timeout: 150000 });
      const r = await p.evaluate(() => ({ name: G.player.name, horse: G.horse.name, named: G.horse.named, pace: G.pace === LIFE_PACES[2].id, tf: Input.textFocus, hat: G.player.look.hat, coat: G.player.coat, inv: ['hat_straw', 'coat_vest', 'harmonica', 'apple'].map(id => G.player.inv[id] || 0), money: G.player.money, bg: G.background, st: G.player.lookNow().outfit || (G.player.lookNow().coatStyle || '') }));
      t.eq([r.name, r.horse, r.named, r.pace, r.tf, r.bg], ['Jesse bCallahan', 'Ihlamur', true, true, false, 'farm']); t.eq([r.hat, r.coat, r.inv, r.money], ['straw', 'coat_vest', [1, 1, 1, 2], 7], 'donanım');
    });
  },
};
