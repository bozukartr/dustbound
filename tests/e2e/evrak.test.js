'use strict';
/* Evrak: dükkân menüleri kâğıtta (js/evrak.js): hazır resimlerin hepsi yerinde, tek sayfa ve iki sayfa, kâğıt üstünde okunurluk,
   telefonda sığma ve ilk dokunuşla seçme, ilandaki yüzün hedefle aynı olması */
const fs = require('fs'), path = require('path');
module.exports = {
  name: 'Evrak: kâğıt menüler', timeout: 240000,
  async run(t) {
    const setup = (p) => p.evaluate(() => {
      UI.closeAll(); G.godMode = true; const P = G.player; P.money = 1246.5; G.bank = 320; G.clock = Math.floor(G.clock / 1440) * 1440 + 660; for (const q of G.world.towns) G.visited.add(q.id);
      for (const [i, n] of [['deer_hide', 3], ['bread', 2], ['wolf_pelt', 1], ['ginseng', 4]]) P.addItem(i, n, true);
      const F = (y, a) => { const L = G.world.buildings.filter(q => q.type === y && !q.shut); return L.find(q => q.town === (a || 'harlow')) || L[0]; }; window.GO = (y, a) => { const b = F(y, a); TH.inside(b); G.insideB = b; return b; };
      window.EV = {
        tapu: () => UI.openBuilding(GO('land')), mulk: () => { UI.openBuilding(GO('land')); UI.openLand(); }, pazar: () => UI.openBizMarket(GO('land')), dukkan: () => { const b = GO('general'); UI.openShop('general', b.name); }, silah: () => { const b = GO('gunsmith'); UI.openShop('gunsmith', b.name); },
        terzi: () => { const b = GO('tailor'); UI.openShop('tailor', b.name); }, banka: () => { UI.openBuilding(GO('bank')); UI.openBank(); }, ilan: () => { GO('sheriff'); UI.openBountyBoard(); }, tren: () => UI.openTrain(GO('station')), araba: () => UI.openStage(GO('post')), saloon: () => UI.openBuilding(GO('saloon')),
        berber: () => { GO('barber'); UI.openBarber(); }, nakliye: () => UI.openHaulers(GO('post')), koruma: () => UI.openGuards(GO('saloon')), ilce: () => UI.openBuilding(GO('county')), at: () => UI.openHorseShop(GO('stable')), soru: () => { const b = GO('general'); UI.openBuilding(b); UI.confirmBuyBiz(b); },
      };
      /* kâğıdın üstündeki her yazının zeminle karşıtlığı (4'ün altı okunmaz sayılır) ve ekrana sığma */
      window.PAPER = () => {
        const el = UI.top().el, L = (c) => { const a = c.map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2]; }, rgb = (s) => s.match(/[\d.]+/g).map(Number), bad = [], w = document.createTreeWalker(el, 4); let n;
        while ((n = w.nextNode())) {
          const s = n.textContent.trim(), e = n.parentElement; if (!s || !e.getClientRects().length || e.closest('.btn, .pf-btn[data-act="confirm"], .ev-t, .dis, .fb-stars')) continue; const cs = getComputedStyle(e); if (cs.visibility === 'hidden') continue;
          let bg = [232, 214, 176], op = 1; for (let q = e; q && q !== el; q = q.parentElement) { const g = getComputedStyle(q), b = rgb(g.backgroundColor); op *= +g.opacity; if ((b[3] === undefined ? 1 : b[3]) > 0.6) { bg = b.slice(0, 3); break; } }
          const c = rgb(cs.color), a = (c[3] === undefined ? 1 : c[3]) * op, x = L([0, 1, 2].map(i => c[i] * a + bg[i] * (1 - a))), y = L(bg), r = (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); if (r < 4) bad.push([s.slice(0, 30), +r.toFixed(1)]);
        }
        const R = el.getBoundingClientRect(), out = [...el.querySelectorAll('.p-item, .pf-btn, .p-wallet, .ps-t, .p-title, .tab')].filter(q => { const r = q.getBoundingClientRect(), ls = q.closest('.p-list'), v = ls ? ls.getBoundingClientRect() : null; return r.width && !(v && (r.bottom > v.bottom + 1 || r.top < v.top - 1)) && (r.left < R.left - 2 || r.right > R.right + 2 || r.bottom > R.bottom + 2); }).map(q => q.textContent.trim().slice(0, 24));
        return { ev: el.classList.contains('ev'), two: el.classList.contains('two'), bad: bad.slice(0, 6), out: out.slice(0, 4), box: R.left >= -1 && R.top >= -1 && R.right <= innerWidth + 1 && R.bottom <= innerHeight + 1 };
      };
    });
    const p = await t.newGame({ gfx: 0 }); await setup(p);
    await t.step('resimler: her binanın, mülkün ve aranan kişinin çizimi, bütün kâğıtlar dosyada', async () => {
      const L = await p.evaluate(() => ['kagit', 'kagit-kisa', 'yaprak', 'alt', 'ince', ...['yesil', 'mavi', 'kizil', 'kahve'].flatMap(k => ['belge-' + k, 'dugme-' + k]), ...[...Evrak.ART].map(k => 'bina-' + k), ...PROPERTIES.map(q => 'mulk-' + q.id), ...WANTED_LOOK.map((_, i) => 'yuz-' + i), 'yuz-yok', 'ilan', 'civi', 'baski']);
      const dir = path.join(__dirname, '../../img/evrak'); t.eq(L.filter(n => !fs.existsSync(path.join(dir, n + '.webp'))), [], 'eksik resim yok');
      t.eq(await p.evaluate(() => Object.keys(BUILDINGS).filter(k => BUILDINGS[k].svc && BUILDINGS[k].svc.length && k !== 'property' && G.world.buildings.some(b => b.type === k) && !Evrak.ART.has(k))), [], 'hizmet veren her binanın çizimi var');
    });
    await t.step('menüler kâğıtta: hizmet listesi tek sayfa, ayrıntılı liste iki sayfa; her yazı okunur, hiçbir şey taşmaz', async () => {
      const r = await p.evaluate(() => { const o = {}; for (const k in EV) { UI.closeAll(); EV[k](); o[k] = PAPER(); } UI.closeAll(); return o; });
      for (const k in r) { t.ok(r[k].ev, `${k}: kâğıtta`, r[k]); t.eq(r[k].bad, [], `${k}: okunur`); t.ok(!r[k].out.length && r[k].box, `${k}: sığar`, r[k]); }
      t.eq(Object.keys(r).filter(k => r[k].two), ['mulk', 'pazar', 'dukkan', 'silah', 'terzi', 'banka', 'ilan', 'nakliye', 'koruma', 'at'], 'ayrıntısı olanlar iki sayfa');
    });
    await t.step('duraklatma ve günlük defterde, sorusu kâğıtta; çanta ve hızlı seçenekler koyu panelde', async () => {
      const r = await p.evaluate(() => { const ev = () => UI.top().el.classList.contains('ev'), o = {}; UI.closeAll(); UI.openPause(); o.pause = ev() && UI.top().el.classList.contains('defter'); UI.confirm('Soru', 'Emin misin?', () => {}); o.ask = ev(); UI.closeAll(); UI.openJournal(); o.jr = ev() && UI.top().el.classList.contains('defter'); UI.closeAll(); UI.openSatchel(); o.bag = ev(); UI.closeAll(); UI.contextMenu({ label: 'Kapı', actions: [{ n: 'Aç', fn() {} }, { n: 'Kır', fn() {} }] }); o.ctx = ev(); UI.closeAll(); return o; });
      t.eq(r, { pause: true, ask: true, jr: true, bag: false, ctx: false }, 'defter, kâğıt, koyu panel');
    });
    await t.step('ilan: çizilmiş yüz ile dünyada beliren hedef aynı kişi', async () => {
      const r = await p.evaluate(async () => {
        UI.closeAll(); G.bounties = null; G.activeBounty = null; GO('sheriff'); UI.openBountyBoard(); const B = G.bounties.slice(), I = UI.top().el.querySelector('.p-side .ilan'), art = I.querySelector('.po-f').style.backgroundImage, txt = I.innerText.replace(/\s+/g, ' '), fits = [...I.querySelectorAll('.po-x')].map(x => [x.textContent, Math.round(x.getBoundingClientRect().width)]), wide = I.getBoundingClientRect().width, face = I.querySelector('.po-f').getBoundingClientRect().height / I.getBoundingClientRect().height, f = B.map(b => b.f); TH.clickItem(new RegExp(fmtMoney(B[0].reward).replace(/[$.]/g, '\\$&'))); UI.closeAll();
        const A = G.activeBounty; TH.goto(A.x + 90, A.y + 40); G.insideB = null; let n = null; for (let i = 0; i < 60 && !n; i++) { await new Promise(res => setTimeout(res, 100)); n = G.ents.find(e => e.bountyId === A.id); }
        const W = WANTED_LOOK[A.f]; return { art, txt, face, fits, wide, nm: B[0].name, where: B[0].where, f, uniq: new Set(f).size === f.length, sex: B.every(b => WANTED_LOOK[b.f].sex === b.lk.sex), n: !!n, same: !!n && ['skin', 'hair', 'hat', 'coat', 'beard'].every(k => n.look[k] === W[k]), af: A.f };
      });
      t.ok(new RegExp(`yuz-${r.f[0]}\\.webp`).test(r.art), 'ilandaki yüz', r);
      t.ok(r.fits.length === 3 && r.fits[0][0] === 'ARANIYOR' && Math.abs(r.fits[0][1] - r.wide) < 3, 'başlık ilanın enini doldurur', r.fits); t.ok(/ÖDÜL/.test(r.fits[2][0]) && r.fits[1][0].split(' ')[1] === r.nm.split(' ')[1].toUpperCase() && r.nm.split(' ').length === 2, 'lakap ve ad, ödül', r.fits); t.ok(r.txt.includes(r.where) && r.face > 0.4, 'yer yazar, portre ilanın yarısına yakın', r);
    });
    await p.close();
    await t.step('telefon: kâğıtlar sığar ve okunur; ilk dokunuş satırı seçer, belgedeki düğme satın alır', async () => {
      const q = await t.newGame({ gfx: 0, viewport: { width: 844, height: 390 }, touch: true }); await setup(q);
      const r = await q.evaluate(() => { const o = {}; for (const k of ['tapu', 'mulk', 'pazar', 'dukkan', 'banka', 'ilan', 'tren', 'soru']) { UI.closeAll(); EV[k](); o[k] = PAPER(); } UI.closeAll(); return o; });
      for (const k in r) { t.eq(r[k].bad, [], `${k}: okunur`); t.ok(!r[k].out.length && r[k].box, `${k}: sığar`, r[k]); }
      const xy = await q.evaluate(() => { EV.dukkan(); const n = [...UI.top().el.querySelectorAll('.p-item')].find(e => /^Ekmek/.test(e.textContent)), b = n.getBoundingClientRect(), c = UI.top().el.querySelector('.pf-btn[data-act="confirm"]').getBoundingClientRect(); return { n: [b.left + 60, b.top + b.height / 2], c: [c.left + c.width / 2, c.top + c.height / 2], h: c.height, had: G.player.count('bread') }; });
      await q.touchscreen.tap(...xy.n); await t.sleep(250); const a = await q.evaluate(() => ({ n: G.player.count('bread'), f: UI.top().focusEl.textContent.trim().slice(0, 5), doc: UI.top().el.querySelector('.p-side').textContent.includes('Ekmek') }));
      t.eq([a.n, a.f, a.doc], [xy.had, 'Ekmek', true], 'ilk dokunuş yalnız seçer, belgesi açılır'); t.ok(xy.h >= 40, 'düğme parmak boyunda', xy.h);
      await q.touchscreen.tap(...xy.c); await t.sleep(350); t.eq(await q.evaluate(() => G.player.count('bread')), xy.had + 1, 'düğme satın alır'); await q.close();
    });
  },
};
