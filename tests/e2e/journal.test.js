'use strict';
/* Oyuncunun defteri (js/journal.js): açık defterde iki sayfa, altı sekme, Rehber yerine Wiki düğmesi; süren işler tek listede ve haritada; yön tuşlarıyla kayma */
module.exports = {
  name: 'Günlük',
  timeout: 120000,
  async run(t) {
    const p = await t.newGame();
    await p.evaluate(() => {
      UI.closeAll(); window.__testNoGuide = true;
      window.J = () => document.querySelector('.journal'); window.on = () => J().querySelector('.tab.on').textContent; window.tx = () => J().innerText.replace(/\s+/g, ' ');
      window.bos = () => { G.gang.mem = G.gang.own = G.gang.inv = null; G.activeBounty = null; G.fav.cur = null; G.meet = null; G.setWaypoint(null); };
    });
    const key = async (k) => { await p.keyboard.press(k, { delay: 60 }); await t.sleep(180); };

    await t.step('altı sekme, Rehber yok; süren iş yokken Karakter, varken İşler açılır; Q ve E gezdirir', async () => {
      await p.evaluate(() => { bos(); });
      await key('j');
      const a = await p.evaluate(() => ({ tabs: [...J().querySelectorAll('.tab')].map(q => q.textContent), on: on() }));
      t.eq([a.tabs, a.on], [['Karakter', 'İşler', 'İnsanlar', 'Dünya', 'İlerleme', 'Posta'], 'Karakter'], 'sekmeler');
      await key('e'); t.eq(await p.evaluate(() => on()), 'İşler', 'E'); await key('q'); await key('q'); t.eq(await p.evaluate(() => on()), 'Posta', 'Q başa sarar');
      await key('Escape'); t.ok(await p.evaluate(() => !J()), 'kapanır');
      await p.evaluate(() => { G.gang.mem = { g: 1, rep: 20, test: 0, job: G.gangJob('tax', G.gangPoi(1)), d: G.day }; });
      await key('j'); t.eq(await p.evaluate(() => on()), 'İşler', 'iş varken İşler');
      await p.evaluate(() => UI.closeAll());
    });

    await t.step('İşler: çete işi, davet, ödül avı, rica ve toplantı; haritada gösterir, toplantı iptal edilir; tuşlarla da', async () => {
      const r = await p.evaluate(() => {
        const o = {}; bos(); UI.openJournal('is'); o.bos = tx(); UI.closeAll();
        const S = G.gang, JB = G.gangJob('tax', G.gangPoi(1)); S.mem = { g: 1, rep: 20, test: 0, job: JB, d: G.day }; G.gangOwn('Toz Süvarileri', 3); S.own.job = G.gangJob('horse', G.player); S.own.job.u = G.day;
        S.inv = { g: 2, d: G.day + 2 }; G.activeBounty = { id: 1, name: 'Zehir Buck', reward: 45, x: 9000, y: 8000 };
        const T = G.world.towns[0], res = G.residents(T).find(q => !q.dead && q.home), c = G.favMake(res, 'med') || G.favMake(res, 'horse'); c.u = G.clock + 300; G.fav.cur = c;
        const hk = G.world.buildings.find(b => b.type === 'hotel' && b.door); G.meet = { k: 'pair', who: ['latch'], b: G.bKey(hk), at: G.clock + 900 };
        UI.openJournal(); o.on = on(); o.t = [...J().querySelectorAll('.jb h4')].map(q => q.textContent); o.x = tx(); o.late = [...J().querySelectorAll('.jb small b')].map(q => q.textContent);
        const B = (i) => J().querySelector(`[data-job="${i}"]`), W = () => [G.waypoint.x, G.waypoint.y];
        B(0).click(); const d = G.gangJobAt(JB); o.w0 = W()[0] === d.x && W()[1] === d.y; o.b0 = B(0).textContent; B(3).click(); o.w3 = W(); o.b03 = [B(0).textContent, B(3).textContent]; B(4).click(); const q = G.favPoint(); o.w4 = W()[0] === q[0] && !!G.waypoint.fav;
        G.activeBounty.done = true; UI.closeAll(); UI.openJournal('is'); B(3).click(); const s = G.world.buildings.find(b => b.door && b.door.x === W()[0] && b.door.y === W()[1]); o.serif = s && s.type; o.nav1 = J().querySelectorAll('[data-job]').length;
        J().querySelector('[data-no]').click(); o.nav2 = J().querySelectorAll('[data-job]').length; o.meet = G.meet; return o;
      });
      t.ok(/Şu an üstünde bir iş yok/.test(r.bos), 'boş', r.bos);
      t.eq([r.on, r.t.length, r.t[0], r.t[1], r.t[3]], ['İşler', 6, 'Haraç0/2', 'At Hırsızlığı0/2', 'Ödül Avı: Zehir Buck'], 'altı iş');
      t.ok(/Toz Süvarileri/.test(r.x) && /\$45/.test(r.x) && /Canlı getirirsen/.test(r.x) && /seni bekliyorlar/.test(r.x) && !/undefined|NaN/.test(r.x), 'yazılar', r.x); t.ok(r.late.includes('son gün'), 'son gün kırmızı', r.late);
      t.eq([r.w0, r.b0, r.w3, r.b03, r.w4, r.serif], [true, 'İşaretlendi', [9000, 8000], ['Haritada Göster', 'İşaretlendi'], true, 'sheriff'], 'haritada göster'); t.eq([r.nav1 - r.nav2, r.meet], [2, null], 'toplantı iptal');
      await p.evaluate(() => { G.setWaypoint(null); });
      await key('ArrowDown'); await key('Enter'); t.eq(await p.evaluate(() => [!!G.waypoint, J().querySelector('.jb-g.on').dataset.job]), [true, '0'], 'yön tuşu ve Enter');
      await p.evaluate(() => { UI.closeAll(); bos(); });
    });

    await t.step('Karakter, İnsanlar, İlerleme bir arada; tanınmayanlar yazılmaz; yeni not ve mektup noktası', async () => {
      const r = await p.evaluate(() => {
        const o = {}, V = [...G.visited], tl = G.tale; UI.openJournal('ben'); o.ben = [J().querySelectorAll('.skill').length === Object.keys(SKILLS).length, J().querySelectorAll('.df-f').length >= 27, !!J().querySelector('img.df-fig'), J().querySelectorAll('.df-g').length, J().querySelector('.df-l .ev-t').textContent === G.player.name];
        G.visited.clear(); G.visited.add(G.world.towns[0].id); G.taleNew(true); G.tale.nt.push([Object.keys(TALE_NOTES)[0], G.day]); G.tale.fresh = 1; const m = G.mail.in.length; G.mail.in.push({ i: 99999, k: 'x', st: 1 }); UI.closeAll(); UI.openJournal('ben'); o.nokta = [...J().querySelectorAll('.tab-new')].map(q => q.parentNode.textContent); G.mail.in.length = m;
        UI.closeAll(); UI.openJournal('insan'); o.insan = [J().querySelectorAll('.rel').length, /\?\?\?/.test(tx()), J().querySelectorAll('.tale-n').length > 0, /daha tanımadığın \d+ kişi/.test(tx()), G.tale.fresh]; G.tale = tl; G.visited.clear(); for (const v of V) G.visited.add(v);
        const A = ACHIEVEMENTS[9].id, a0 = G.achieved[A]; G.achieved[A] = 1; UI.closeAll(); UI.openJournal('iler'); o.iler = [J().querySelectorAll('.pg').length, J().querySelectorAll('.ach').length === ACHIEVEMENTS.length, J().querySelector('.ach').classList.contains('got')]; if (!a0) delete G.achieved[A];
        UI.closeAll(); return o;
      });
      t.eq(r.ben, [true, true, true, 2, true], 'karakter'); t.eq(r.nokta, ['İnsanlar', 'Posta'], 'noktalar'); t.eq(r.insan, [1, false, true, true, 0], 'insanlar'); t.eq(r.iler, [1, true, true], 'ilerleme');
    });

    await t.step('Wiki düğmesi ve X tuşu rehberi oyunun diliyle açar; seçilecek öğe yokken yön tuşu sayfayı kaydırır', async () => {
      await p.evaluate(() => { window.__opened = []; window.open = (u, w, f) => { window.__opened.push(u); return null; }; UI.openJournal('iler'); });
      await p.click('.journal .pf-wiki'); await t.sleep(250);
      const a = await p.evaluate(() => [window.__opened.slice(), J().querySelector('.pf-wiki span').textContent, on()]); t.eq(a, [['https://bozukartr.github.io/frontiersend/?lang=tr'], 'Rehber tarayıcında açıldı', 'İlerleme'], 'düğme');
      await key('x'); t.eq(await p.evaluate(() => window.__opened.length), 2, 'X');
      await key('ArrowDown'); t.ok(await p.evaluate(() => J().querySelector('.df-l').scrollTop > 60), 'aşağı: sol sayfa kayar');
      await key('ArrowRight'); await key('ArrowDown'); t.ok(await p.evaluate(() => J().querySelector('.df-r').scrollTop > 60), 'sağ tuşuyla sağ sayfaya geçilir');
      await p.evaluate(() => UI.closeAll());
    });

    await t.step('portre bir kez çizilir, görünüş değişince yenilenir; defterin üstüne koyu pencere açılınca defter gizlenir', async () => {
      const r = await p.evaluate(async () => {
        const o = {}, bekle = async (f) => { for (let i = 0; i < 60 && !f(); i++) await new Promise(q => setTimeout(q, 50)); }, src = () => (document.querySelector('img.df-fig') || { getAttribute() {} }).getAttribute('src');
        UI.closeAll(); UI.openJournal('ben'); await bekle(src); const a = src(); o.a = /^blob:/.test(a || ''); UI.closeAll(); UI.openJournal('ben'); o.ayni = src() === a; UI.closeAll();
        const h = G.player.look.hat; G.player.look.hat = h === 'none' ? 'cowboy' : 'none'; UI.openJournal('ben'); await bekle(() => src() && src() !== a); o.yeni = src() !== a && !!src(); G.player.look.hat = h; UI.closeAll();
        UI.openPause(); const v = () => getComputedStyle(document.querySelector('.defter')).visibility; o.v = [v()]; UI.openSettings(); o.v.push(v()); UI.pop(); o.v.push(v()); UI.confirm('Soru', 'x', () => {}); o.v.push(v()); UI.closeAll(); return o;
      });
      t.eq(r, { a: true, ayni: true, yeni: true, v: ['visible', 'hidden', 'visible', 'visible'] }, 'portre ve üst üste pencereler');
    });

    await t.step('iki dilde bütün sekmeler dolu, bozuk değer yok, yana taşma yok', async () => {
      const r = await p.evaluate(() => {
        const o = []; if (G.horse) G.horse.name = 'Buck'; for (const l of ['en', 'tr']) { I18N.setLang(l); for (const [k] of UI.jrTabs()) { UI.closeAll(); UI.openJournal(k); const x = J().innerText; if (/undefined|NaN|\[object/.test(x) || (l === 'en' && /[ğışĞİŞ]/.test(x))) o.push(l + ' ' + k + ' ' + x.slice(0, 90)); for (const s of J().querySelectorAll('.jr')) if (s.scrollWidth > s.clientWidth + 1) o.push(l + ' ' + k + ' taşma'); } } UI.closeAll(); return o;
      });
      t.eq(r, [], 'sekmeler');
    });
  },
};
