'use strict';
/* Karakter yaratma: adım adım bölümler, isim korunur, bakılmamış bölüm varsa başlanmaz */
module.exports = {
  name: 'Karakter yaratma',
  async run(t) {
    const p = await t.page({});
    const st = () => p.evaluate(() => ({
      tab: [...document.querySelectorAll('.cr-tab')].findIndex(n => n.classList.contains('on')),
      go: document.querySelector('#cr-go') && document.querySelector('#cr-go').textContent.trim(),
      name: document.querySelector('#cr-pn') && document.querySelector('#cr-pn').textContent,
      seen: [...document.querySelectorAll('.cr-tab')].map(n => n.classList.contains('seen')),
      state: G.state,
    }));
    // tuşlar her karede bir okunur: ardışık basışlar arasında iki kare beklenir (yük altında kare uzar)
    const frames = (n) => p.evaluate((n) => new Promise(res => { const f0 = G.fno || 0, k = () => ((G.fno || 0) - f0 >= n ? res() : requestAnimationFrame(k)); requestAnimationFrame(k); }), n);
    const tabIs = (i) => p.waitForFunction((i) => [...document.querySelectorAll('.cr-tab')].findIndex(n => n.classList.contains('on')) === i, i, { timeout: 10000 }).catch(() => {});
    await t.step('portre: her şapka çiziliyor, kafa şapka çizgisinden kesik kalmıyor (oyundaki bütün şapkalar)', async () => {
      const r = await p.evaluate(() => {
        const c = document.createElement('canvas'); c.width = 200; c.height = 240; const g = c.getContext('2d', { willReadFrequently: true }), out = [];
        const top = (hat, sex) => { Spr.portrait(g, 200, 240, { sex, skin: '#f0c8a0', hair: '#1a1410', hairStyle: 3, beard: 0, beardLen: 0.4, hat, hatCol: '#2e3a2c', coat: '#444444', shirt: '#8898a8', pants: '#444444', eyes: '#3a2a1a', coatLen: 0 }, 18); const d = g.getImageData(80, 62, 40, 10).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 185 && d[i + 1] > 140 && d[i + 2] < 190) n++; return n / 400; };
        for (const h in LOOKS.hatN) for (const s of ['m', 'f']) if (top(h, s) > 0.3) out.push(h + ' ' + s); return { out, n: Object.keys(LOOKS.hatN).length, eksik: LOOKS.hat.filter(h => !LOOKS.hatN[h]) };
      });
      t.eq([r.out, r.eksik], [[], []], 'tepesi açık kalan şapka yok'); t.ok(r.n >= 16, 'şapka sayısı', r.n);
    });

    await t.step('ekran açılınca isim yazılabilir, ana düğme bir sonraki bölüme götürür', async () => {
      await t.sleep(300); await p.keyboard.press('Enter'); await tabIs(0); await frames(2); await t.sleep(200);
      const r = await st();
      const focus = await p.evaluate(() => document.activeElement && document.activeElement.id);
      t.eq(r.tab, 0, 'Kimlik bölümü'); t.eq(focus, 'cr-name', 'isim kutusu odakta');
      t.ok(/İleri/.test(r.go) && !/Hayata/.test(r.go), 'ana düğme İleri', r.go);
      t.eq(await p.evaluate(() => [...document.querySelectorAll('.cr-tab')].map(n => n.textContent)), ['Kimlik', 'Görünüm', 'Kıyafet', 'Yolculuk'], 'dört bölüm');
    });
    await t.step('isim yazıp iki kez Enter: oyun başlamaz, sıradaki bölüme geçer', async () => {
      await p.keyboard.press('Control+A'); await p.keyboard.type('Jesse <Callahan>');
      await p.keyboard.press('Enter'); await frames(2); await t.sleep(200); await p.keyboard.press('Enter'); await frames(2); await tabIs(1);
      const r = await st();
      t.eq(r.state === 'play', false, 'oyun başlamadı');
      // isim kutusu odaktayken bölüm değişirse yazı modu kapanır
      const tf = await p.evaluate(() => { document.querySelectorAll('.cr-tab')[0].click(); const i = document.querySelector('#cr-name'); i.focus(); const a = Input.textFocus; document.querySelector('#cr-go').click(); return { a, b: Input.textFocus }; });
      t.ok(tf.a && !tf.b, 'bölüm değişince yazı modu kapanır', tf);
      t.eq(r.tab, 1, 'Görünüm bölümüne geçti'); t.ok(r.seen[0], 'Kimlik görüldü işareti');
    });
    await t.step('yazılan isim cinsiyet değişince ve Rastgele\'de korunur, zar yeni isim verir', async () => {
      const r = await p.evaluate(() => {
        document.querySelectorAll('.cr-tab')[0].click();
        const sex = [...document.querySelectorAll('.opt')].find(n => /Cinsiyet/.test(n.textContent)); sex.click();
        const a = document.querySelector('#cr-pn').textContent;
        document.querySelector('#cr-rand').click();
        const b = document.querySelector('#cr-pn').textContent;
        document.querySelector('#cr-rn').click();
        const c = document.querySelector('#cr-pn').textContent;
        return { a, b, c };
      });
      t.eq(r.a, 'Jesse <Callahan>', 'cinsiyet değişince isim kaldı'); t.eq(r.b, 'Jesse <Callahan>', 'Rastgele görünüm, isim kaldı');
      t.ok(r.c !== r.a, 'zar yeni isim verdi', r.c);
      await p.evaluate(() => { const i = document.querySelector('#cr-name'); i.value = 'Jesse <Callahan>'; i.dispatchEvent(new Event('input')); });
    });
    await t.step('bölüm atlanırsa Hayata Başla yerine sıradaki bölüm istenir; Esc bir önceki bölüme döner', async () => {
      const r = await p.evaluate(async () => {
        document.querySelectorAll('.cr-tab')[3].click();
        const lab = document.querySelector('#cr-go').textContent;
        document.querySelector('#cr-go').click();
        const after = [...document.querySelectorAll('.cr-tab')].findIndex(n => n.classList.contains('on'));
        return { lab, after };
      });
      t.ok(/Kıyafet|Görünüm/.test(r.lab) && !/Hayata/.test(r.lab), 'Sırada: bakılmamış bölüm', r.lab);
      t.ok(r.after === 1 || r.after === 2, 'bakılmamış bölüme götürdü', r.after);
      await p.evaluate(() => document.activeElement && document.activeElement.blur());
      await p.keyboard.press('Escape'); await frames(2); await tabIs(r.after - 1);
      const s1 = await st();
      t.eq(s1.tab, r.after - 1, 'Esc bir önceki bölüm'); t.ok(!!(await p.evaluate(() => document.querySelector('.create'))), 'ekran açık');
    });
    await t.step('başta şapkasız; Kıyafet adımından önce Rastgele şapka takmaz; pantolon satırı yok', async () => {
      const r = await p.evaluate(() => {
        const tab = i => document.querySelectorAll('.cr-tab')[i].click();
        const row = l => [...document.querySelectorAll('.opt')].find(x => x.querySelector('.cr-l').textContent === l);
        const hat = () => row('Şapka').querySelector('.v').textContent;
        tab(2);
        const out = { cams: row('Şapka').querySelectorAll('.cr-cam canvas').length, hats: LOOKS.hat.length, start: hat(), labels: [...document.querySelectorAll('.opt .cr-l')].map(n => n.textContent), early: [], late: new Set() };
        // saç ve sakal seçilirken (Görünüm) Rastgele şapka takmaz
        for (let k = 0; k < 12; k++) { tab(1); document.querySelector('#cr-rand').click(); tab(2); out.early.push(hat()); }
        // Kıyafet adımında Rastgele şapkayı da seçer
        for (let k = 0; k < 20; k++) { document.querySelector('#cr-rand').click(); out.late.add(hat()); }
        // oyuna şapkasız başlasın
        for (let k = 0; k < 20 && hat() !== 'Şapkasız'; k++) row('Şapka').click();
        out.late = [...out.late]; out.end = hat();
        return out;
      });
      t.ok(r.cams >= r.hats - 2, 'her şapkanın küçük portresi var', r);
      t.eq(r.start, 'Şapkasız', 'ekran açılınca şapkasız');
      t.ok(r.early.every(h => h === 'Şapkasız'), 'Kıyafet adımından önce Rastgele şapka takmaz', r.early);
      t.ok(r.late.some(h => h !== 'Şapkasız'), 'Kıyafet adımında Rastgele şapka da seçer', r.late);
      t.ok(!r.labels.includes('Pantolon') && r.labels.includes('Şapka') && r.labels.includes('Ceket') && r.labels.includes('Gömlek'), 'Kıyafet: pantolon satırı yok', r.labels);
      t.eq(r.end, 'Şapkasız', 'şapka satırından şapkasıza dönülür');
    });
    await t.step('geçmiş seçilmez: Yolculuk yalnızca zorluk, yaşlanma, hikâye; ekranın hiçbir yeri hikâyeyi ele vermez', async () => {
      const r = await p.evaluate(() => {
        document.querySelectorAll('.cr-tab')[3].click();
        const back = document.querySelector('#cr-desc').textContent;
        const T = document.querySelectorAll('.cr-tab'), whole = [...T].map(b => { b.click(); return document.querySelector('.create').textContent; }).join(' '); T[3].click();
        return { whole, rows: [...document.querySelectorAll('.opt .cr-l')].map(n => n.textContent), cards: document.querySelectorAll('.cr-card').length, all: document.querySelector('.create').textContent, back };
      });
      t.eq(r.rows, ['Zorluk', 'Yaşlanma', 'Hikâye'], 'üç seçenek'); t.eq(r.cards, 0, 'geçmiş kartı yok');
      t.ok(!/Tam Sürümde|Göçmen|Kanun Kaçağı|Tuzakçı/.test(r.all), 'kilitli geçmişlerden söz edilmez', r.all);
      t.ok(/Harlow/.test(r.back), 'arka yüzde yaşadığı yer', r.back);
      t.ok(!/Silas|Hollow Rock|kinin|atlı|dört yaş|Bilinmiyor|1876|on dört yıl/i.test(r.whole), 'dört bölümde de hikâyeden söz edilmez', r.whole);
    });

    await t.step('saç küçük portreden, zorluk yazının üstünden seçilir; Geri ilk bölümde ana menüye döner', async () => {
      const q = await t.page({}); await t.sleep(300); await q.keyboard.press('Enter'); await q.waitForSelector('#cr-go', { timeout: 20000 });
      const r = await q.evaluate(async () => {
        const tab = i => document.querySelectorAll('.cr-tab')[i].click(), row = l => [...document.querySelectorAll('.opt')].find(x => x.querySelector('.cr-l').textContent === l);
        tab(1); row('Saç').querySelectorAll('.cr-cam')[7].click(); const hair = row('Saç').querySelector('.v').textContent;
        for (let k = 0; k < 40; k++) await new Promise(requestAnimationFrame);
        // portre gerçekten çizildi: ortasında ten ya da saç rengi var, zemin rengi değil
        const drawn = [...row('Saç').querySelectorAll('canvas')].filter(c => c.getContext('2d').getImageData(48, 58, 1, 1).data[3] > 200).length;
        tab(3); row('Zorluk').querySelectorAll('[data-j]')[1].click(); const hard = row('Zorluk').textContent, wait = document.querySelector('.bk-stamp2').classList.contains('wait');
        tab(2); const ok = !document.querySelector('.bk-stamp2').classList.contains('wait');
        tab(0); document.querySelector('#cr-prev').click();
        return { hair, drawn, hard, wait, ok, closed: !document.querySelector('.create'), menu: !document.querySelector('#mainmenu').classList.contains('hidden') };
      });
      t.eq(r.hair, 'Kıvırcık', 'sekizinci portre'); t.eq(r.drawn, 10, 'on saç portresi çizildi');
      t.ok(/Ölünce kayıt silinir/.test(r.hard), 'Tek Hayat uyarısı satırında', r.hard); t.ok(r.wait && r.ok, 'Geçerlidir damgası bütün bölümler görülünce', r);
      t.ok(r.closed && r.menu, 'ilk bölümde Geri ana menüye döner', r); await q.close();
    });
    await t.step('bütün bölümler görülünce Hayata Başla; isim temizlenir, seçimler oyuna geçer', async () => {
      await p.evaluate(() => { document.querySelectorAll('.cr-tab')[3].click(); [...document.querySelectorAll('.opt')].find(n => n.querySelector('.cr-l').textContent === 'Yaşlanma').querySelectorAll('[data-j]')[2].click(); });
      for (let k = 0; k < 6 && (await st()).state !== 'play'; k++) { await p.evaluate(() => document.querySelector('#cr-go') && document.querySelector('#cr-go').click()); await t.sleep(150); }
      await p.waitForFunction(() => G.state === 'play', null, { timeout: 150000 });
      const r = await p.evaluate(() => ({ name: G.player.name, bg: G.background, pace: G.pace, want: LIFE_PACES[2].id, tf: Input.textFocus, hat: G.player.look.hat, pants: LOOKS.pants.includes(G.player.look.pants) }));
      t.eq(r.tf, false, 'oyunda klavye yazı moduna takılı kalmaz');
      t.eq(r.hat, 'none', 'şapka seçilmedikçe şapkasız'); t.ok(r.pants, 'pantolon rengi yine var (seçilmeden)');
      t.eq(r.name, 'Jesse Callahan', 'isimde < > kalmaz'); t.eq(r.bg, 'farm', 'tek geçmiş'); t.eq(r.pace, r.want, 'seçilen yaşlanma');
    });
  },
};
