'use strict';
module.exports = {
  name: 'Ana menüde canlı kasaba ve kamp',
  async run(t) {
    const media = [];
    const p = await t.page({ before: async page => {
      page.on('request', req => { if (/video\/menu\.(mp4|webm|jpg)/i.test(req.url())) media.push(req.url()); });
    }});
    await t.step('Sahne video indirmeden çizilir; plaka ve kasaba son hayata göre kurulur', async () => {
      await p.waitForFunction(() => UI.camp.time > 0);
      t.eq(media, [], 'Menü medyası istenmedi');
      t.ok(await p.evaluate(() => !document.querySelector('#mainmenu video')), 'Menüde video etiketi yok');
      const r = await p.evaluate(() => {
        const si = G.saveInfo;
        G.saveInfo = () => ({ name: 'Deneme Kişi', age: 30, money: 100, bg: 'farmer', place: '', year: 1891, playtime: 60, biz: 2 });
        UI.showMainMenu();
        const box = (e) => { const b = e.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom }; };
        const out = { hero: box(document.querySelector('.mm-hero')), title: box(document.querySelector('.mm-title')), id: document.querySelector('.mm-hero').dataset.id, biz: /2 işletme/.test(document.querySelector('.mm-facts').textContent), life: UI.camp.life, w: innerWidth };
        G.saveInfo = si; UI.showMainMenu();
        out.none = [document.querySelector('.mm-hero').dataset.id, UI.camp.life.biz];
        return out;
      });
      t.ok(r.id === 'cont' && r.biz && r.hero.r < r.w / 2 && r.hero.t > r.title.b, 'son hayatın plakası solda, başlığın altında; işletme sayısı yazar', r);
      t.eq(r.life, { biz: 2, name: 'KIŞI' }, 'kasabada oyuncunun kendi tabelası');
      t.eq(r.none, ['new', 0], 'kayıt yoksa plaka Yeni Hayat, kasabada satılık dükkân');
    });

    await t.step('Film dokusu döngüden bağımsız sıçrama yaratmaz', async () => {
      const r = await p.evaluate(() => {
        const bad = [...document.querySelectorAll('#mainmenu, #mainmenu *, #loading, #loading *')].filter(n => { const m = getComputedStyle(n).mixBlendMode; return !!m && m !== 'normal'; }).map(n => n.id || String(n.className));
        const cs = getComputedStyle(document.querySelector('#mainmenu .mm-grain'));
        return { bad, tex: cs.backgroundImage.includes('feTurbulence'), op: +cs.opacity, anim: cs.animationName };
      });
      t.eq(r.bad, [], 'karışım kipi kullanan katman yok');
      t.ok(r.tex && r.op > 0 && r.anim === 'none', 'film greni sabit', r);
    });



    await t.step('Döngü sınırında piksel farkı komşu karelerden büyük değil', async () => {
      const result = await p.evaluate(() => {
        const canvas = document.createElement('canvas'), scene = new MenuCamp(canvas);
        scene.resize(544,306,1);
        const sample = time => {
          scene.draw(time);
          return scene.c.getImageData(0,0,canvas.width,canvas.height).data;
        };
        const delta = (a,b) => a.reduce((sum,v,i) => sum+Math.abs(v-b[i]),0);
        const end=MenuCamp.PERIOD, a=sample(0), b=sample(end);
        return { seam:delta(a,b), before:delta(sample(end-1/60),a),
          after:delta(a,sample(1/60)), action:delta(a,sample(end*.58)),
          train:delta(sample(9),(() => { const tr=scene.train; scene.train=()=>{}; const d=sample(9); scene.train=tr; return d; })()) };
      });
      t.ok(result.train>0, 'döngünün ortasında tren kadrajda', result);
      t.ok(result.seam===0 && result.after>0 && result.before<result.after*2 &&
        result.action>result.after, 'Kamp döngüsü kesintisiz ve hareketli', result);
    });

    await t.step('Menüden çıkınca durur, döndüğünde hareket eder', async () => {
      await p.keyboard.press('Enter');
      await p.waitForFunction(() => document.getElementById('mainmenu').classList.contains('hidden'));
      const stopped = await p.evaluate(() => UI.camp.time);
      await t.sleep(250);
      t.eq(await p.evaluate(() => UI.camp.time), stopped, 'Gizli kamp durdu');
      await p.evaluate(() => UI.showMainMenu());
      await p.waitForFunction(old => UI.camp.time !== old, stopped, { timeout: 5000 });
      t.ok(true, 'Menüde devam etti');
    });
  },
};
