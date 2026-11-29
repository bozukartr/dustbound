'use strict';
/* Görev konuşmaları: Enter/Boşluk ya da (önünde etkileşim yokken) etkileşim tuşuyla satır geçilir, basılı tutunca
   konuşmanın tamamı geçilir ve sıradaki hedef hemen gelir. Konuşma sürerken görev satırında "…" değil sıradaki hedef
   görünür; bu sırada yapılanlar o hedefte sayılır. */
module.exports = {
  name: 'Görev konuşmasını geçme',
  async run(t) {
    const p = await t.newGame({ story: true });
    const S = () => p.evaluate(() => { const s = G.story; return { ch: s.ch, st: s.st, n: s.n, wait: s.wait, talking: G.storyTalking(), q: s.talkQ ? s.talkQ.length : -1 }; });
    const hud = () => p.evaluate(() => { const o = document.querySelector('#hud-quest .hq-o'); return { txt: o ? o.textContent : '', done: !!(o && o.classList.contains('done')), all: document.getElementById('hud-quest').textContent }; });
    await p.waitForFunction(() => G.story && G.story.ch === 0 && G.story.st === 0 && !G.story.wait && !G.storyTalking(), null, { timeout: 30000 });
    await p.evaluate(() => UI.el.help.classList.add('hidden'));

    await t.step('Sully ile konuşurken görev satırında sıradaki hedef görünür ("…" değil, üstü çizili değil)', async () => {
      // Sully dünyaya hikâye başladıktan sonra gelir: yük altında gecikebilir
      await p.waitForFunction(() => !!G.sullyEnt(), null, { timeout: 30000 }).catch(() => {});
      const ok = await p.evaluate(() => { const e = G.sullyEnt(); const a = G.sullyActions(e).find(x => x.n === Tr('Konuş')); if (!a) return false; a.fn(); return true; });
      t.ok(ok, 'Konuş seçeneği');
      // görev satırı kare döngüsünde güncellenir: yük altında gecikir, sıradaki hedef yazılana kadar (en çok 8 sn) beklenir
      const next = await p.evaluate(() => G.qCh().steps[1].t.call(G, G.story));
      await p.waitForFunction((n) => { const o = document.querySelector('#hud-quest .hq-o'); return !!(o && o.textContent.includes(n)); }, next, { timeout: 8000 }).catch(() => {});
      const s = await S(), h = await hud();
      t.ok(s.wait && s.talking && s.st === 0, 'konuşma sürüyor, adım henüz bitmedi', s);
      t.ok(h.txt.includes(next) && !h.done && !/…/.test(h.txt), 'sıradaki hedef görünüyor', h);
      t.eq(await p.evaluate(() => G.sullyActions(G.sullyEnt()).length), 0, 'konuşma sürerken Sully ile etkileşim yok (tuş konuşmayı geçer)');
      t.ok(await p.evaluate(() => /Geç/.test(document.getElementById('subtitle').textContent)), 'altyazıda geçme ipucu');
    });

    await t.step('Enter\'a dokununca satır geçer (beklemeden)', async () => {
      const q0 = (await S()).q;
      await p.keyboard.press('Enter');
      await p.waitForFunction((q0) => (G.story.talkQ ? G.story.talkQ.length : -1) < q0, q0, { timeout: 8000 }).catch(() => {});
      const q1 = (await S()).q;
      t.eq(q1, q0 - 1, 'bir satır geçti');
    });

    await t.step('konuşma sürerken yapılan iş (selamlaşma) sıradaki hedefte sayılır; basılı tutunca konuşmanın hepsi geçer, hedef hemen gelir', async () => {
      // konuşma bitmeden bir kasabalıyı selamla
      await p.evaluate(() => { const P = G.player; const e = G.ents.filter(e => e.kind === 'npc' && !e.quest && !e.dead && !e.hostile && e.role !== 'law').sort((a, b) => dist(a.x, a.y, P.x, P.y) - dist(b.x, b.y, P.x, P.y))[0]; G.greet(e); });
      // basılı tutma oyun saatiyle dolar (0,6 sn): yük altında gerçek zamanla daha uzun sürer; konuşma geçilene kadar basılı tutulur
      const g0 = await p.evaluate(() => G.t);
      await p.keyboard.down('Enter');
      await p.waitForFunction(() => G.story.st === 1 && !G.story.wait, null, { timeout: 8000 }).catch(() => {});
      await p.keyboard.up('Enter');
      await p.waitForFunction(() => G.story.st === 1 && !G.story.wait, null, { timeout: 15000 });
      const s = await S(), h = await hud(), dg = await p.evaluate((a) => G.t - a, g0);
      t.ok(dg < 3, 'beklemeden sıradaki adım (oyun saniyesi)', dg);
      t.eq(s.n, 1, 'konuşma sırasındaki selamlaşma sayıldı');
      t.ok(!h.done && /selamla/i.test(h.txt), 'görev satırı yeni hedef', h);
    });

    await t.step('önünde etkileşim yokken etkileşim tuşu (E) da satırı geçer', async () => {
      await p.evaluate(() => {
        // oyuncuyu önünde etkileşim olmayan boş bir yere al (yerdeki parlayan eşya, bitki gibi nesneler de etkileşimdir)
        // ve Sully'ye kısa bir konuşma söylet
        const P = G.player, x0 = P.x, y0 = P.y;
        for (let k = 0; k < 24; k++) { const s = TH.openSpot(x0 + (k % 6) * 400, y0 + ((k / 6) | 0) * 400); TH.goto(s[0], s[1]); TH.clearNpcs(); if (!G.findInteraction()) break; }
        G.qSay([['S', Tr('Bir.')], ['S', Tr('İki.')], ['S', Tr('Üç.')]]);
      });
      // arayüzün etkileşim taraması boş yeri görene kadar beklenir (yük altında gecikir)
      await t.sleep(400); await p.waitForFunction(() => !UI.curInteract, null, { timeout: 8000 }).catch(() => {});
      const r0 = await p.evaluate(() => ({ q: G.story.talkQ.length, it: !!UI.curInteract }));
      await p.keyboard.press('KeyE');
      await p.waitForFunction((q0) => (G.story.talkQ ? G.story.talkQ.length : 0) < q0, r0.q, { timeout: 8000 }).catch(() => {});
      const q1 = await p.evaluate(() => G.story.talkQ ? G.story.talkQ.length : 0);
      t.ok(!r0.it, 'önünde etkileşim yok', r0);
      t.eq(q1, r0.q - 1, 'E ile bir satır geçti');
      await p.keyboard.down('KeyE');
      await p.waitForFunction(() => !G.storyTalking(), null, { timeout: 8000 }).catch(() => {});
      await p.keyboard.up('KeyE');
      t.ok(await p.evaluate(() => !G.storyTalking()), 'basılı tutunca konuşma bitti');
    });

    await t.step('bölüm başı konuşmasında görev satırı "…" yerine bölümün ilk hedefini gösterir', async () => {
      await p.evaluate(() => { G.story.wait = false; G.qChapter(2); });
      await t.sleep(250);
      const s = await S(), h = await hud();
      const first = await p.evaluate(() => G.storyDef().chapters[2].steps[0].t.call(G, G.story));
      t.ok(s.ch === 2 && s.st === -1 && s.talking, 'bölüm 3 açılış konuşması sürüyor', s);
      t.ok(h.txt.includes(first) && !/…/.test(h.txt), 'ilk hedef görünüyor', h);
      await p.keyboard.down('Space');
      await p.waitForFunction(() => !G.storyTalking(), null, { timeout: 8000 }).catch(() => {});
      await p.keyboard.up('Space');
      await p.waitForFunction(() => G.story.ch === 2 && G.story.st === 0 && !G.story.wait, null, { timeout: 15000 });
      t.ok(true, 'Boşluk ile geçildi, ilk adım başladı');
    });

    await t.step('hedef değişince parlayan seçenek konuşmayı beklemez: mağazada Alışveriş ve yiyecekler parlar; alınan yiyecek sayılır', async () => {
      // 2. bölüm (Karnını Doyur): açılış konuşması sürerken görev panosunda "Mağazadan yiyecek satın al" yazar
      await p.evaluate(() => { UI.closeAll(); G.story.wait = false; G.qChapter(1); });
      await p.waitForFunction(() => G.story.ch === 1 && G.storyTalking(), null, { timeout: 8000 });
      const r = await p.evaluate(() => {
        const S = G.story, buy = G.qCh().steps[0], P = G.player, b = G.sBld('general'), m = G.questMark();
        const prompt = m ? G.qPromptGoal({ x: m.x, y: m.y, actions: [{ n: Tr('Konuş') }, { n: Tr('Alışveriş') }] }) : -2;
        TH.inside(b); P.money = Math.max(P.money, 5);
        UI.openBuilding(b);
        const bq = [...UI.top().el.querySelectorAll('.p-item.q-goal .pi-l')].map(n => n.textContent);
        TH.clickItem(/Alışveriş/);
        const M = UI.top(), food = [...M.el.querySelectorAll('.p-item.q-goal')];
        const banner = (M.el.querySelector('.p-quest') || {}).textContent || '';
        const n0 = Object.keys(P.inv).filter(id => ITEMS[id] && ITEMS[id].c === 'food').reduce((s, id) => s + P.count(id), 0);
        if (food[0]) food[0].click();   // konuşma bitmeden bir yiyecek al
        const n1 = Object.keys(P.inv).filter(id => ITEMS[id] && ITEMS[id].c === 'food').reduce((s, id) => s + P.count(id), 0);
        return { st: S.st, talking: G.storyTalking(), goal: G.qGoalStep() === buy, prompt, bq, food: food.map(n => n.querySelector('.pi-l').textContent), banner, want: buy.t.call(G, S), bought: n1 - n0 };
      });
      t.ok(r.st === -1 && r.talking && r.goal, 'açılış konuşması sürüyor; rehberin hedefi bölümün ilk adımı', r);
      t.eq(r.prompt, 1, 'etkileşim isteminde Alışveriş parlıyor');
      t.ok(r.bq.some(x => /Alışveriş/.test(x)), 'mağaza menüsünde Alışveriş parlıyor', r.bq);
      t.ok(r.food.length > 0, 'alışverişte yiyecekler parlıyor', r.food);
      t.ok(r.banner.includes(r.want), 'menünün başındaki hatırlatma sıradaki hedefi yazar', r.banner);
      t.eq(r.bought, 1, 'konuşma sürerken yiyecek alındı');
      // konuşma geçilince adım başlar ve konuşma sırasında yapılan alışveriş sayılır: sıradaki adım "Bir şeyler ye"
      await p.evaluate(() => UI.closeAll());
      await p.keyboard.down('Space');
      await p.waitForFunction(() => !G.storyTalking(), null, { timeout: 8000 }).catch(() => {});
      await p.keyboard.up('Space');
      await p.waitForFunction(() => G.story.ch === 1 && G.story.st === 1 && !G.story.wait, null, { timeout: 15000 }).catch(() => {});
      const s = await S();
      t.ok(s.ch === 1 && s.st === 1, 'alışveriş sayıldı, sıradaki adım başladı', s);
    });
  },
};
