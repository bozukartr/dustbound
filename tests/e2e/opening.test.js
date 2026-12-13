'use strict';
/* Açılış sinematikleri: beş geçmişin sahnesi hatasız çizilir (boş değil, gölge açık, GL hatası yok),
   hikâye açıkken akıl hocası ve satırlar, kapalıyken satırsız; yeni oyunda sinematik oynar, basılı tutunca geçilir
   (kısa basış geçirmez), hikâye başlar */
module.exports = {
  name: 'Açılış sinematikleri',
  timeout: 420000,
  async run(t) {
    const BGS = ['farm', 'outlaw', 'immigrant', 'rail', 'trapper'];
    const p = await t.page({ cine: true });
    // bir sahneyi verilen anda dondurup çiz, istatistikleri ve ekrandaki yazıları oku, sonra geç
    const shot = (bg, at, story) => p.evaluate(async ([bg, at, story]) => {
      const D = story ? STORIES[STORY_FOR_BG[bg]] : null, look = randomLook('f', new RNG(5));
      let tt = 0;
      const lines = D && D.opening ? D.opening().map(([w, x, dir]) => { const o = { t: tt, d: 2.5, w, x, raw: x, dir, k: w, self: w === 'P' }; tt += 2.8; return o; }) : null;
      const pr = Cinema.play(bg, { look, seed: 77, freeze: at, story, sully: D && D.mentor.look, lines, probe: true });
      for (let k = 0; k < 3; k++) await new Promise(r => requestAnimationFrame(r));
      const st = Object.assign({}, Cinema.stat());
      const el = document.getElementById('cinema');
      const out = { st, line: el.querySelector('.cn-line').textContent, cap: el.querySelector('.cn-n').textContent, sub: el.querySelector('.cn-s').textContent, on: el.classList.contains('on') };
      await new Promise(r => setTimeout(r, 450));
      // Esc basılı tutulur (bırakılmaz): bir saniyede geçer
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      await pr;
      return out;
    }, [bg, at, story]);

    for (const bg of BGS) {
      await t.step(`${bg}: üç çekimde çizilir, boş değil, gölge açık, hata yok`, async () => {
        const R = [];
        for (const at of bg === 'farm' ? [6, 9, 31.5] : [1.5, 7, 13.5]) R.push(await shot(bg, at, true));
        for (const r of R) {
          t.ok(r.on && r.st.frames >= 2, 'oynadı', r.st);
          t.eq(r.st.glErr, 0, 'GL hatası yok');
          t.ok(r.st.shadow, 'gölge haritası açık', r.st);
          t.ok(r.st.std > 12 && r.st.mean > 20 && r.st.mean < 235, 'görüntü boş ya da tek renk değil', r.st);
        }
        t.ok(R[0].st.dur >= 13, 'sahne en az 13 sn', R[0].st.dur);
        // açılış satırları sahnenin istediği anda başlar (çiftlikte şafak ve ilan çekiminden sonra): örneklerden birinde altyazıda
        t.ok(R.some(r => r.line.length > 5), 'hikâye satırı altyazıda', R.map(r => r.line));
        if (bg === 'farm') {
          const dawn = await shot(bg, 1.5, true), st = dawn.st;
          t.eq(dawn.line, '', 'önce çiftlik görünür, konuşma başlamaz');
          t.ok(st.dur >= 30 && st.dur <= 40 && st.shots.length >= 10, 'veda ve yol için süre ayrıldı', st);
          t.ok(R[0].line.includes('Son kez') && R[1].line.includes('ovadan'), 'baba ve oyuncu sırayla konuşur');
          t.ok(R[2].st.shot === st.shots.length - 1 && !R[2].line, 'batı yolunda konuşma biter');
        }
        t.ok(R[2].cap.length > 3 && R[2].sub.length > 5, 'son çekimde yer adı ve alt başlık', [R[2].cap, R[2].sub]);
      });
    }

    await t.step('yakın planda dudak, iris ve kapaklar sesle ve bakışla birlikte hareket eder', async () => {
      const r = await p.evaluate(() => {
        const K = Cinema.kit, L = { dir: [0, 1, 0], amb: 1, dif: .5, ambC: [1, 1, 1], sunC: [1, 1, 1] };
        const env = new Float32Array(65); env.fill(.85, 25);
        const talk = K.talk([{ t: 0, d: 1.7, x: 'Baba.', k: 'P', env }]);
        return ['m', 'f'].map(sex => {
          const actor = new K.Human(L, randomLook(sex, new RNG(7))), rig = actor.hl.faceRig;
          const frame = (time, blink) => {
            let pose;
            actor.act([], time, { R: actor.root([0, 0, 0], 0), talk, key: 'P', blink, pose: p => { pose = p; } });
            return [pose.t[rig.lowerLip][1], pose.s[rig.upperLid][1], pose.s[rig.eye][1]];
          };
          return { parts: Object.values(rig).every(i => actor.parts[i]), quiet: frame(.2, 0),
            speaking: frame(.8, 0), shut: frame(.8, 1), open: frame(.8, 0),
            jump: Math.abs(talk.mouth('P', .49999) - talk.mouth('P', .50001)) };
        });
      });
      for (const f of r) {
        t.ok(f.parts && f.quiet[0] === 0 && f.speaking[0] < -.1 && f.jump < .002, 'dudak ses örnekleri arasında sıçramaz', f);
        t.ok(f.shut[1] > f.open[1] && f.shut[2] < f.open[2], 'üst kapak gözü örter', f);
        t.eq(f.open, f.speaking, 'aynı an tekrar çizilince poz değişmez');
      }
    });

    await t.step('hikâye kapalıyken satır yok, sahne yine çizilir', async () => {
      const r = await shot('outlaw', 2, false);
      t.ok(r.st.frames >= 2 && r.st.std > 12, 'çizildi', r.st); t.eq(r.st.lines, 0, 'satır yok'); t.eq(r.line, '', 'altyazı boş');
    });

    await t.step('İngilizcede yer adı ve alt başlık çevrilir', async () => {
      await p.evaluate(() => I18N.setLang('en'));
      const r = await shot('farm', 13.5, true);
      await p.evaluate(() => I18N.setLang('tr'));
      t.eq(r.cap, 'Harlow Plains', 'yer adı'); t.ok(!/[ğüşıöçİ]/.test(r.sub), 'alt başlık İngilizce', r.sub);
    });

    await t.step('yeni oyun: Çiftçi açılışı babanın sözüyle başlar, geçilince hikâye açılır', async () => {
      const q = await t.page({ cine: true, story: true });
      await t.sleep(300); await q.keyboard.press('Enter'); await t.sleep(400);
      await q.evaluate(() => { for (let k = 0; k < 8 && document.querySelector('#cr-go'); k++) document.querySelector('#cr-go').click(); });
      await q.waitForFunction(() => { const c = document.getElementById('cinema'); return c && c.classList.contains('on'); }, null, { timeout: 150000 });
      await q.waitForFunction(() => /baba|{ad}|Sully/i.test(document.querySelector('#cinema .cn-line').textContent) || document.querySelector('#cinema .cn-line').textContent.length > 10, null, { timeout: 20000 });
      const r = await q.evaluate(() => ({ line: document.querySelector('#cinema .cn-line').textContent, st: Cinema.stat() }));
      t.ok(r.st.scene === 'farm' && r.st.lines === 4, 'çiftçi sahnesi, dört satır', r.st);
      t.ok(/Baban/.test(r.line) && !/\{ad\}/.test(r.line), 'konuşan baba, isim yerleşti', r.line);
      // geçmek için basılı tutulur: kısa basış geçirmez, tutarken halka dolar, bırakınca boşalır
      const ring = () => q.evaluate(() => { const c = document.getElementById('cinema'), p = c.querySelector('.cn-ring .p');
        return { on: c.classList.contains('on') && !c.classList.contains('out'), hold: c.querySelector('.cn-skip').classList.contains('hold'), off: parseFloat(p.style.strokeDashoffset), txt: c.querySelector('.cn-skip').textContent }; });
      await q.keyboard.press('Enter'); await t.sleep(700);
      let k = await ring();
      t.ok(k.on && /basılı tut/.test(k.txt), 'kısa basış sinematiği geçmez', k);
      await q.keyboard.down('Enter'); await t.sleep(450);
      k = await ring();
      t.ok(k.on && k.hold && k.off > 15 && k.off < 85, 'basılı tutarken halka doluyor', k);
      await q.keyboard.up('Enter'); await t.sleep(500);
      k = await ring();
      t.ok(k.on && k.off > 93, 'bırakınca halka boşalır, sinematik sürer', k);
      await q.keyboard.down('Enter'); await t.sleep(1300); await q.keyboard.up('Enter');
      await q.waitForFunction(() => G.state === 'play' && !document.getElementById('cinema').classList.contains('on'), null, { timeout: 20000 });
      await t.helpers(q);
      await q.evaluate(() => { const w = document.querySelector('.modal.welcome'); if (w) UI.closeAll(); });
      await q.waitForFunction(() => G.story && G.story.on && G.story.id === 'sully', null, { timeout: 20000 });
      // sinematik kasabalar haritadaki kasabadan kurulur: aynı binalar, aynı türler
      const w = await q.evaluate(() => {
        const K = Cinema.kit, L = { dir: [0, 1, 0], amb: 1, dif: 0.5, ambC: [1, 1, 1], sunC: [1, 1, 1] };
        return ['harlow', 'stclement', 'dustcreek', 'fortmercy', 'cedarfalls'].map(id => {
          const W = K.worldTown(new K.Mesh(L), new K.Mesh(L), id, {}), real = G.world.buildings.filter(b => b.town === id);
          return { id, n: W ? W.buildings.length : -1, real: real.length, types: W && W.buildings.map(b => b.type).sort().join() === real.map(b => b.type).sort().join() };
        });
      });
      for (const r of w) t.ok(r.n === r.real && r.n > 5 && r.types, `${r.id}: haritadaki bütün binalar`, r);
    });
  },
};
