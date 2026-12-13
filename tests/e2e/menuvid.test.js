'use strict';
module.exports = {
  name: 'Ana menüde gerçek zamanlı gece kampı',
  async run(t) {
    const media = [];
    const p = await t.page({ before: async page => {
      page.on('request', req => { if (/video\/menu\.(mp4|webm|jpg)/i.test(req.url())) media.push(req.url()); });
    }});
    await t.step('Kamp video indirmeden çizilir, kayıt kartı gökyüzünde kalır', async () => {
      await p.waitForFunction(() => UI.camp.time > 0);
      t.eq(media, [], 'Menü medyası istenmedi');
      t.ok(await p.evaluate(() => !document.querySelector('#mainmenu video')), 'Menüde video etiketi yok');
      const card = await p.evaluate(() => { const si = G.saveInfo; G.saveInfo = () => ({ name: 'Deneme', age: 30, money: 100, bg: 'farmer', place: '', year: 1891, playtime: 60 }); UI.showMainMenu(); const b = document.getElementById('mm-card').getBoundingClientRect(), rg = document.createRange(); rg.selectNodeContents(document.querySelector('.mm-title h1')); const tt = rg.getBoundingClientRect(); G.saveInfo = si; UI.showMainMenu(); return { left: b.left, bottom: b.bottom, h: innerHeight, titleR: tt.right }; });
      t.ok(card.bottom < card.h * 0.3 && card.left > card.titleR, 'son hayat kartı sağ üst köşede, başlığa değmiyor', card);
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
          after:delta(a,sample(1/60)), action:delta(a,sample(end*.58)) };
      });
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
