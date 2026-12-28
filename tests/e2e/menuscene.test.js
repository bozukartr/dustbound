'use strict';
/* Ana menü sahnesi (js/menu-scene.js): oyunun dünyasından elle çizilmiş resim, önünde son oynanan kişi ve atı, yol tabelası */
module.exports = {
  name: 'Ana menü: resim, kişi, tabela', timeout: 170000,
  async run(t) {
    const media = [], p = await t.page({ before: async page => { page.on('request', q => { if (/\.(mp4|webm)/i.test(q.url())) media.push(q.url()); }); } });
    const drawn = (n = 1) => p.waitForFunction((n) => UI.scene.frames.length >= n, n, { timeout: 30000 });
    const FACE = { look: { sex: 'f', skin: '#e8c4a2', hair: '#8a3f1c', hairStyle: 9, beard: 0, hat: 'gambler', hatCol: '#4a3a30', coat: '#4a6a78', outfit: 'duster', coatLen: 1, shirt: '#e6dcc4', pants: '#4a4038', eyes: '#4a6a4a', tie: 0 }, horse: { col: '#d8c8a8', mane: '#f0e6d0' } };
    const life = (o) => p.evaluate((o) => { G._si = G._si || G.saveInfo; G.saveInfo = () => (o ? Object.assign({ slot: 9, kind: 'auto', name: 'Clara Quinn', age: 24, money: 300, place: 'Harlow', year: 1893, playtime: 60, biz: 1 }, o) : null); UI.showMainMenu(); }, o);
    // kişinin çizimi: ortalama renk ve dolu nokta sayısı
    const who = () => p.evaluate(() => { const c = document.querySelector('#mm-who'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0, h = 0, b = 0; for (let i = 0; i < d.length; i += 16) if (d[i + 3] > 200) { n++; h = (h * 31 + d[i] * 3 + d[i + 2]) | 0; if (d[i + 2] > d[i] + 14) b++; } return { fill: n / (d.length / 16), h, blue: b / Math.max(1, n) }; });

    await t.step('dört katman resim yüklenir, video yok; kişi ve atı çizilir', async () => {
      await drawn(); const r = await p.evaluate(async () => { const L = [...document.querySelectorAll('#mm-scene img')]; await Promise.all(L.map(i => i.decode())); return { n: L.length, ok: L.every(i => i.naturalWidth >= 1600), v: !!document.querySelector('#mainmenu video'), mix: [...document.querySelectorAll('#mainmenu, #mainmenu *, #loading *')].filter(n => getComputedStyle(n).mixBlendMode !== 'normal').length }; });
      t.eq([r.n, r.ok, r.v, r.mix, media.length], [4, true, false, 0, 0], 'katmanlar'); const w = await who(); t.ok(w.fill > 0.14 && w.fill < 0.6, 'kişi ve at', w);
    });

    await t.step('kayıt yoksa Yeni Hayat, varsa Devam Et (adı ve yeri); resimdeki kişi kaydın kişisidir', async () => {
      t.eq(await p.evaluate(() => [...document.querySelectorAll('#mm-items .mm-item')].map(n => n.dataset.id)), ['new', 'online', 'set', 'file', 'guide', 'ctrl', 'about'], 'kayıtsız'); const a = await who();
      await life({ face: FACE }); await drawn(); const b = await who(); t.ok(a.h !== b.h, 'resim değişti'); t.ok(b.blue > a.blue, 'mavi paltosuyla', { a, b });
      const r = await p.evaluate(() => ({ ids: [...document.querySelectorAll('#mm-items .mm-item')].map(n => n.dataset.id).slice(0, 5), s: document.querySelector('.mm-hero .mm-s').textContent })); t.eq(r, { ids: ['cont', 'new', 'load', 'online', 'set'], s: 'Clara Quinn, Harlow' });
      const g = await p.evaluate((F) => { const o = G.saveFace({ look: F.look, coat: 'coat_vest' }, { look: F.horse }); return [o.look.outfit, o.look.hat, o.horse.col, JSON.stringify(G.saveFace({ look: F.look, coat: null }, { look: F.horse, dead: true }).horse)]; }, FACE); t.eq(g, ['vest', 'gambler', '#d8c8a8', 'null'], 'özet giysiyi de taşır; ölü at yok');
    });
    await t.step('eski sürümün kayıt özetinde görünüş yoksa kayıt dosyasından okunur', async () => {
      const r = await p.evaluate((F) => { const g = Platform.get; Platform.get = (k) => (k === slotKey(9, 'auto') ? JSON.stringify({ v: 1, player: { look: F.look }, horse: { look: F.horse } }) : g.call(Platform, k)); UI.showMainMenu(); Platform.get = g; return [UI.scene.face && UI.scene.face.look.hat, UI.scene.face && UI.scene.face.horse.col]; }, FACE).catch(e => String(e)); await life({}); t.ok(Array.isArray(r), 'okundu', r);
      const q = await p.evaluate((F) => { const g = Platform.get; Platform.get = (k) => (k === slotKey(9, 'auto') ? JSON.stringify({ v: 1, player: { look: F.look }, horse: { look: F.horse } }) : g.call(Platform, k)); UI.scene.setLife({ slot: 9, kind: 'auto' }); Platform.get = g; return [UI.scene.face.look.hat, UI.scene.face.horse.col]; }, FACE); t.eq(q, ['gambler', '#d8c8a8']);
    });

    await t.step('yazılar tahtaya büyük harfle oyulmuş: Türkçede İ, yabancı kelimede I; çizim yazının üstünde, metin okuyucuda kalır', async () => {
      await life({ face: FACE }); await t.sleep(200);
      const r = await p.evaluate(() => { const o = {}; for (const n of document.querySelectorAll('#mm-sign .mm-n, #mm-sign .mm-s, #mm-wiki .mm-wb b')) { const c = n.previousElementSibling, a = n.getBoundingClientRect(), b = c.getBoundingClientRect(), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let hi = 0, lo = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { if (d[i] > 225 && d[i + 1] > 205) hi++; else if (d[i] < 70) lo++; } o[n._cut] = { txt: n.textContent, off: Math.round(Math.abs((a.left + a.right - b.left - b.right) / 2)), hi: hi > 40, lo: lo > 40, see: getComputedStyle(n).color }; } return o; });
      t.eq(Object.keys(r).sort(), ['WIKI', 'DEVAM ET', 'CLARA QUINN, HARLOW', 'YENİ HAYAT', 'KAYIT YÜKLE', 'ONLINE', 'AYARLAR', 'REHBER', 'KONTROLLER', 'HAKKINDA'].sort(), 'büyük harf');
      const bad = Object.entries(r).filter(([k, v]) => v.off > 6 || !v.hi || !v.lo || v.see !== 'rgba(0, 0, 0, 0)'); t.eq(bad, [], 'oyuk: açık iç, koyu kenar; yerinde'); t.eq(r['YENİ HAYAT'].txt, 'Yeni Hayat', 'metin duruyor');
    });

    await t.step('Online: kilitsiz, yarım kalmış oyma (sonraki harfler yalnız çizilmiş); nedeni yazmaz, tıklanınca yalnız sarsılır', async () => {
      await life(null); await t.sleep(200); const r = await p.evaluate(() => { const n = document.querySelector('.mm-item[data-id="online"]'), d0 = UI.stack.length, c = n.querySelector('.mm-cv'); n.click(); const g = c.getContext('2d'), part = (a, b) => { const x0 = Math.round(c.width * a), w = Math.round(c.width * (b - a)), d = g.getImageData(x0, 0, w, c.height).data; let k = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200 && d[i] > 225 && d[i + 1] > 205) k++; return k; }; return { text: n.textContent.trim(), dis: n.getAttribute('aria-disabled'), same: UI.stack.length === d0 && G.state === 'menu', rattle: n.classList.contains('rattle'), left: part(0, 0.42), right: part(0.6, 1), chain: !!n.querySelector('.mm-chain'), all: document.querySelector('#mainmenu').textContent }; });
      t.eq([r.text, r.dis, r.same, r.rattle, r.chain], ['Online', 'true', true, true, false]); t.ok(r.left > 60 && r.right < r.left * 0.08, 'ilk harfler açılmış, sonrakiler taslak', r); t.ok(!/tam sürüm|yakında|kilit/i.test(r.all), 'menüde açıklama yok', r.all);
    });

    await t.step('her pencere boyunda: resim boşluk bırakmaz, tabela ekranda ve kişiye değmez', async () => {
      const bad = []; for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768], [2560, 1080], [960, 540]]) {
        await p.setViewportSize({ width: w, height: h }); await life({ face: FACE }); await t.sleep(250);
        const r = await p.evaluate(() => { const B = (s) => { const b = (typeof s === 'string' ? document.querySelector(s) : s).getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom]; }, S = B('#mm-scene'), W = B('#mm-who'), T = B('#mm-logo canvas'), out = []; if (S[0] > 0.5 || S[1] > 0.5 || S[2] < innerWidth - 0.5 || S[3] < innerHeight - 0.5) out.push('boşluk ' + S); const man = W[0] + (W[2] - W[0]) * 0.22; for (const n of document.querySelectorAll('.mm-board')) { const b = B(n); if (b[0] < 0 || b[1] < T[3] - 14 || b[3] > innerHeight) out.push('tahta ' + b.map(Math.round)); if (b[2] > man) out.push('kişiye değiyor ' + b.map(Math.round)); } if (T[0] < 0 || T[2] > innerWidth) out.push('başlık'); return out; });
        if (r.length) bad.push(w + 'x' + h + ': ' + r.join('; ')); }
      t.eq(bad, []); await p.setViewportSize({ width: 1280, height: 720 });
    });

    await t.step('oyuna girince durur ve çizimler bellekten iner; dönünce yeniden çizer', async () => {
      await life(null); await drawn(); await p.evaluate(() => { document.querySelector('.mm-item[data-id="new"]').click(); }); await p.waitForFunction(() => document.getElementById('mainmenu').classList.contains('hidden')); const t0 = await p.evaluate(() => UI.scene.time); await t.sleep(250); t.eq(await p.evaluate(() => UI.scene.time), t0, 'menü kapalıyken durur');
      t.eq(await p.evaluate(() => { UI.scene.close(); return [UI.scene.frames.length, !!InkModel.gl]; }), [0, false], 'bellek'); await p.evaluate(() => { UI.closeAll(); UI.showMainMenu(); }); await drawn(); t.ok((await who()).fill > 0.14, 'yeniden çizildi');
    });
  },
};
