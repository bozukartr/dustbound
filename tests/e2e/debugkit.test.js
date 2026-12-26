'use strict';
/* Hata ayıklama aletleri (js/debugkit.js): arama, sabitler, Yenilikler listesi, küçülen gösterge ve son güncellemelerin araçları gerçekten işler */
module.exports = {
  name: 'Hata ayıklama aletleri',
  timeout: 200000,
  async run(t) {
    const p = await t.newGame({ viewport: { width: 1280, height: 720 } }), errs = []; await p.evaluate(() => { G.wlTick = () => {}; });   // yanına gelen kasabalı oyuncuyu itmesin
    p.on('pageerror', (e) => errs.push(e.message));
    await p.evaluate(() => {
      Debug.unlocked = true; if (!Debug.open) Debug.toggle(); G.debugUsed = false;
      window.tick = (s) => { for (let i = 0; i < s * 20; i++) G.update(1 / 20); };   // oyunu ileri sarar
      window.go = (id) => { const T = TH.town(id); G.weather = { type: 'clear', t: 99999, i: 0, cloud: 0, fogI: 0 }; G.law.level = 0; G.law.bounty = 0; TH.goto(T.spawn.x, T.spawn.y); tick(2); return T; };
    });

    await t.step('panel dar ve ekrana sığar; bütün sekmeler çizilir, aletlerin kimlikleri tekildir', async () => {
      const r = await p.evaluate(() => {
        const out = { w: Debug.el.offsetWidth, over: [], tabs: 0, h: 0 }, ids = Debug.tools().map(x => x.id);
        for (const [k] of Debug.TABS()) { Debug.tab = k; Debug.renderTab(); const b = document.querySelector('#dbg-body'), q = Debug.el.getBoundingClientRect(); if (b.scrollWidth > b.clientWidth + 1 || !b.textContent.trim() || q.bottom > innerHeight || q.right > innerWidth) out.over.push(k); out.tabs++; out.h = Math.max(out.h, q.height); }
        out.dup = ids.filter((x, i) => ids.indexOf(x) !== i); out.lost = Debug.NEWS().flatMap(n => n[2]).concat(Debug.prefs().pins).filter(x => !Debug.tool(x)); out.used = !!G.debugUsed; return out;
      });
      t.ok(r.w <= 310 && r.h <= 545, 'boyu', r); t.eq(r.over, [], 'taşan ya da boş sekme yok'); t.ok(r.tabs === 11 && !r.dup.length && !r.lost.length, 'liste tutarlı', r); t.ok(!r.used, 'bakmak hile sayılmaz');
    });

    await t.step('arama: Türkçe harf gözetmez, listedeki satırı bulup seçer; oklar ve Enter çalıştırır, yazarken oyuncu yürümez', async () => {
      const q = async (s) => { await p.fill('#dbg-q', s); await t.sleep(60); return p.evaluate(() => Debug.found().map(x => x.id)); };
      t.eq((await q('yangin'))[0], 'fireStart', 'yangın'); t.ok((await q('olumsuz')).includes('god'), 'ölümsüzlük'); const b = await q('boz ayi'); t.eq(b[0], 'spawnAni', 'boz ayı', b);
      t.eq(await p.evaluate(() => document.querySelector('[data-pk="spawnAni"]').value), 'bear', 'listede boz ayı seçili');
      const n0 = await p.evaluate(() => [G.ents.filter(e => e.type === 'bear').length, G.player.x]); await p.press('#dbg-q', 'Enter'); await t.sleep(80);
      const n1 = await p.evaluate(() => [G.ents.filter(e => e.type === 'bear').length, G.player.x]); t.eq(n1[0], n0[0] + 1, 'Enter çalıştırır');
      await p.fill('#dbg-q', 'doldur'); await p.press('#dbg-q', 'ArrowDown'); t.eq(await p.evaluate(() => Debug.sel), 1, 'ok aşağı');
      await p.type('#dbg-q', 'wwww'); await t.sleep(200); t.near((await p.evaluate(() => G.player.x)), n1[1], 0.01, 'yazarken yürümez');
      await p.press('#dbg-q', 'Escape'); t.eq(await p.evaluate(() => [Debug.q, Debug.open]), ['', true], 'Esc aramayı temizler');
      await p.evaluate(() => { for (const e of G.ents) if (e.type === 'bear') e.remove = true; document.activeElement.blur(); });
    });

    await t.step('sabitler: sağ tık sabitler, saklanır, hileler saklanmaz; anahtar ve kaydırıcı işler', async () => {
      const r = await p.evaluate(() => {
        const out = {}, F = Debug.prefs(); Debug.tab = 'spawn'; Debug.renderTab(); const el = document.querySelector('[data-t="horse"]'); el.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })); out.on = F.pins.includes('horse');
        out.saved = JSON.parse(localStorage.getItem('frontiersend_debug_v1')).pins.includes('horse'); Debug.tab = 'pins'; Debug.renderTab(); out.shown = !!document.querySelector('#dbg-body [data-t="horse"]');
        const g = document.querySelector('[data-opt="god"]'); g.click(); out.god = Debug.opt.god; out.mark = !!G.debugUsed; g.click(); const s = document.querySelector('[data-sl="timeScale"]'); s.value = 2; s.dispatchEvent(new Event('input', { bubbles: true })); out.ts = Debug.opt.timeScale; s.value = 1; s.dispatchEvent(new Event('input', { bubbles: true }));
        out.leak = /"god":|opt/.test(localStorage.getItem('frontiersend_debug_v1')); Debug.pinTool('horse'); out.off = !F.pins.includes('horse'); return out;
      });
      t.eq(r, { on: true, saved: true, shown: true, god: true, mark: true, ts: 2, leak: false, off: true }, 'sabit ve anahtar');
    });

    await t.step('küçülür: yalnız kare hızı kalır, basınca açılır', async () => {
      await p.evaluate(() => Debug.setMin(true)); await t.sleep(80); const a = await p.evaluate(() => { const q = Debug.el.getBoundingClientRect(); return [q.width, q.height, document.querySelector('#dbg-fps').textContent]; });
      t.ok(a[0] < 270 && a[1] < 40 && +a[2] > 0, 'gösterge', a); await p.click('#dbg-drag', { position: { x: 10, y: 10 } }); await t.sleep(80); t.ok(await p.evaluate(() => !Debug.min), 'basınca açılır');
    });

    await t.step('yangın araçları: çıkar, harla, söndür, çökert, onar', async () => {
      const r = await p.evaluate(() => {
        const o = {}; go('dustcreek'); G.clock = G.day * 1440 + 11 * 60; o.none = typeof Debug.run('fireOut'); o.a = Debug.run('fireStart'); tick(3); o.on = !!G._fireS; Debug.run('fireGrow'); o.h = G._fireS.f.h > 0.9; Debug.run('fireOut'); tick(1); o.off = !G.tfire.cur;
        tick(30); G.fireClean(); o.b = Debug.run('fireStart'); tick(3); Debug.run('fireLost'); o.burnt = G.world.buildings.some(b => b.burnt); tick(1); Debug.run('fireFix'); o.fixed = !G.world.buildings.some(b => b.burnt); G.fireClean(); return o;
      });
      t.eq(r, { none: 'string', a: undefined, on: true, h: true, off: true, b: undefined, burnt: true, fixed: true }, 'yangın');
    });

    await t.step('panayır, seçim, düğün, cenaze, rica ve haber araçları', async () => {
      const r = await p.evaluate(() => {
        const o = {}; const T = go('harlow'); G.clock = G.day * 1440 + 11.2 * 60; o.fair = Array.isArray(Debug.run('fairOn')); const st = G.fairSite(T); TH.goto(st.x, st.y + 120); tick(4); o.stand = !!G._fairS && !!G._fairS.open; Debug.run('fairOff'); tick(2); o.gone = !G._fairS && !G.firm.fair;
        o.camp = Debug.run('mayCamp'); const R = G.mayRec(T); o.el = !!R.el && R.n - G.day === 3; o.vote = Debug.run('mayVote'); o.today = R.n === G.day; Debug.run('mayCount'); o.res = !!R.res && !R.el; Debug.run('mayMe'); o.me = G.mayMe(T); UI.closeAll();
        o.wed = Debug.run('wed'); o.ev = G.kin.ev.some(e => e.k === 'wed' && e.t === T.id && e.d === G.day + 1); const d = G.day; o.go = Debug.run('riteGo'); o.next = G.day === d + 1 && G.hour > 10 && G.hour < 12; tick(2); o.crowd = G.ents.some(n => n.cer);
        o.fun = Debug.run('fun'); o.dead = G.kin.ev.some(e => e.k === 'fun' && e.d === G.day + 1); Debug.run('rumBad'); o.rum = G.rum.some(q => q.k === 'kill' && q.who); Debug.run('rumAll'); o.all = G.rum.every(q => Object.values(q.tw).every(w => w.all)); Debug.run('rumClear'); o.clr = !G.rum.length; return o;
      });
      t.eq(r, { fair: true, stand: true, gone: true, camp: undefined, el: true, vote: undefined, today: true, res: true, me: true, wed: undefined, ev: true, go: undefined, next: true, crowd: true, fun: undefined, dead: true, rum: true, all: true, clr: true }, 'kasaba araçları');
      const f = await p.evaluate(() => { const o = {}; go('harlow'); G.clock = G.day * 1440 + 11 * 60; tick(4); o.a = Debug.run('favDebt'); o.ask = !!(G._favE && G._favE.favAsk); if (G._favE) { G.favTake(G._favE); } o.cur = !!G.fav.cur; o.done = Debug.run('favDone'); o.end = !G.fav.cur; return o; });
      t.eq(f, { a: undefined, ask: true, cur: true, done: undefined, end: true }, 'rica');
    });

    await t.step('refleks, bina seviyesi, at, yol olayı, oyun masaları', async () => {
      const r = await p.evaluate(() => {
        const o = {}; go('harlow'); G.clock = G.day * 1440 + 11 * 60; tick(3); const e = Debug.person(2000); TH.goto(e.x + 30, e.y + 10); Debug._pick = { reflex: 'push' }; Debug.tab = 'town'; Debug.renderTab(); Debug.run('reflex'); o.rf = G.ents.some(n => n.rf && n.rf.k === 'push');
        const b = Debug.near(G.world.buildings, q => q.door && !q.burnt && !q.ext && !q.wip && bLvCap(q.type) > 1), lv = bLv(b); TH.goto(b.door.x, b.door.y + 24); const up = Debug.run('bldUp'), c = bLv(b); Debug.run('bldDown'); o.lv = Array.isArray(up) ? c === lv + 1 && bLv(b) === lv : /en yüksek/.test(up);
        if (G.player.riding) G.player.dismount(true); o.ride = Debug.run('horseMount'); tick(2); o.on = !!G.player.riding; o.shy = Debug.run('horseShy'); G.player.dismount(true); tick(1); Debug.setMin(false);
        for (const k of ['tHoldem', 'tDraw', 'tBj', 'tPool', 'tDarts', 'tArm']) { Debug.run(k); o[k] = UI.isModal() || !!document.querySelector('.gt-felt,.gt-seg'); UI.closeAll(); document.querySelectorAll('.gt').forEach(q => q.remove()); }
        o.rep = /FPS/.test(Debug.report()); return o;
      });
      t.eq(r, { rf: true, lv: true, ride: undefined, on: true, shy: undefined, tHoldem: true, tDraw: true, tBj: true, tPool: true, tDarts: true, tArm: true, rep: true }, 'öbür araçlar');
    });

    await t.step('yolculuk araçları: trenle ve arabayla seçilen kasabaya varılır, bulunulan kasaba listede yoktur', async () => {
      for (const [id, to] of [['tripTrain', 'longhorn'], ['tripStage', 'harlow']]) {
        const r = await p.evaluate(async ([id, to]) => {
          UI.closeAll(); Debug.setMin(false); const L = Debug.tool(id).L().map(x => x[0]), here = Debug.town().id, c = G.clock; Debug._pick = { [id]: to }; Debug.tab = 'play'; Debug.renderTab(); const e = Debug.run(id);
          const near = () => { const T = G.world.towns.find(q => q.id === to); return G.state === 'play' && !G.cine && dist(G.player.x, G.player.y, T.cx, T.cy) < 1600; }; for (let k = 0; k < 160 && !near(); k++) await new Promise(z => setTimeout(z, 50)); return [e || 'ok', L.includes(here), near(), G.clock > c + 30];
        }, [id, to]);
        t.eq(r, ['ok', false, true, true], id);
      }
    });

    await t.step('Yenilikler denenenleri sayar; sayfada hata yok', async () => {
      const r = await p.evaluate(() => { UI.closeAll(); Debug.setMin(false); Debug.find(''); Debug.tab = 'news'; Debug.renderTab(); return [...document.querySelectorAll('.dk-new')].map(s => s.querySelector('em').textContent); });
      t.ok(r.length >= 17 && r.includes('5/5') && r.includes('1/1'), 'sayaç', r); t.eq(errs, [], 'sayfa hatası'); t.eq(await p.evaluate(() => Debug.log.filter(l => l.kind === 'error').map(l => l.msg)), [], 'günlükte hata');
    });
  },
};
