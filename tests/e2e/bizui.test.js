'use strict';
/* İşletme Defteri, dükkân kartı, tezgâh ve dükkânı döşeme (js/bizui.js, js/bizfurn.js): klavyeyle ve telefonda parmakla. */
module.exports = {
  name: 'İşletme arayüzü',
  timeout: 240000,
  async run(t) {
    const p = await t.newGame();
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    const setup = (q) => q.evaluate(() => {
      G.player.money = 5000; G.bank = 300; const b = window.B = TH.town('stclement').buildings.find(b => b.type === 'bakery' && !b.shut); G.buyBiz(b, 135); window.Z = G.bizOf(b); G.hints = new Proxy(G.hints, { get: (o, k) => (typeof k === 'string' ? 1 : o[k]) });
      window.NOON = () => { G.clock = Math.floor(G.clock / 1440) * 1440 + 11 * 60; G.bizTick(); }; NOON(); UI.closeAll(); TH.goto(b.door.x, b.door.y + 24);
    });
    await setup(p);
    const wait = (ms) => p.waitForTimeout(ms), key = async (k) => { await p.keyboard.press(k, { delay: 60 }); await wait(90); };

    await t.step('dükkân kartı: kapıya yaklaşınca ad, puan, kasa ve müşteri; uzaklaşınca kalkar', async () => {
      await p.waitForFunction(() => !document.querySelector('#hud-biz').classList.contains('hidden'), null, { timeout: 8000 });
      const a = await p.evaluate(() => document.querySelector('#hud-biz').textContent.replace(/\s+/g, ' ')); t.ok(/Fırın/.test(a) && /Açık/.test(a) && /Defter/.test(a), 'kart', a);
      await p.evaluate(() => TH.goto(B.door.x + 400, B.door.y + 60)); await p.waitForFunction(() => document.querySelector('#hud-biz').classList.contains('hidden'), null, { timeout: 8000 });
      await p.evaluate(() => TH.goto(B.door.x, B.door.y + 24)); await wait(400);
    });

    await t.step('K defteri açar; bütün sayfalar taşmadan çizilir; Q ve E sekme değiştirir', async () => {
      await key('KeyK'); t.ok(await p.evaluate(() => !!document.querySelector('.firmbook') && UI.top().sel === Z), 'kapıdayken o dükkânın sayfası');
      const tab0 = await p.evaluate(() => UI.top().tab); await key('KeyE'); t.eq(await p.evaluate(() => UI.top().tab), tab0 + 1, 'E sonraki sekme'); await key('KeyQ'); t.eq(await p.evaluate(() => UI.top().tab), tab0, 'Q önceki sekme');
      const r = await p.evaluate(() => { QUIET = 1; G.advanceClock(1440 * 2); NOON(); const out = []; for (const [z, n] of [[Z, 7], [null, 4]]) for (let i = 0; i < n; i++) { UI.closeAll(); UI.openFirm(z, i); const e = document.querySelector('.fb-main'), tx = e.textContent; if (e.scrollWidth > e.clientWidth + 1) out.push('taşma ' + i); if (/undefined|NaN|\[object/.test(tx)) out.push('metin ' + i + ' ' + tx.match(/.{20}(undefined|NaN|\[object).{10}/)); if (tx.length < 60) out.push('boş ' + i); } UI.closeAll(); return out; });
      t.eq(r, [], 'on bir sayfa');
    });

    await t.step('rafta fiyat oklarla değişir; çalışan tutulur; donanım alınıp yerleşir; tanıtım başlar', async () => {
      const r = await p.evaluate(() => { const out = {}; const go = (tab) => { UI.closeAll(); UI.openFirm(Z, tab); }, hit = (d, a) => { const n = [...document.querySelectorAll(`[data-do="${d}"]`)].find(n => a === undefined || n.dataset.a === a); if (n) n.click(); return !!n; };
        go(1); const s = [...document.querySelectorAll('[data-do="price"]')].find(n => n.dataset.a === 'bread'); s.querySelector('[data-d="1"]').click(); s.isConnected; out.pm = Z.pm.bread;
        go(3); out.hire = hit('hire'); out.staff = Z.staff.length; go(4); out.buy = hit('eqbuy', 'α') || hit('eq', 'α') || [...document.querySelectorAll('.fb-eqs [data-a="α"]')].some(n => (n.click(), true)); out.till = G.bizEqCount(Z)['α']; go(5); out.ad = hit('ad', 'bills'); out.ads = Z.ads.map(a => a.k); UI.closeAll(); return out; });
      t.near(r.pm, 1.05, 0.001, 'ekmek %5 zam', r); t.ok(r.hire && r.staff === 1, 'çalışan', r); t.ok(r.buy && r.till === 1, 'yazar kasa', r); t.eq(r.ads, ['bills'], 'el ilanları');
    });

    await t.step('tezgâh: müşteriler gelir, numarayla sipariş verilir, bahşiş ve satış yazılır; Esc bırakır', async () => {
      await p.evaluate(() => { G.staffFire(Z, Z.staff[0]); for (const k in Z.sh) Z.sh[k] = 20; NOON(); TH.inside(B); Z.cap = 9; });
      await wait(500); t.ok(await p.evaluate(() => G.counterStart(Z, B)), 'tezgâha geçilir');
      await p.waitForFunction(() => G.counter && G.counter.cur, null, { timeout: 40000 });
      // selam ve sohbet (E): sabır artar, müşteri karşılık verir; en çok bir selam, iki sohbet
      const tk = await p.evaluate(async () => {
        const C = G.counter, c = C.cur, e = c.e, B0 = document.querySelector('#counter .ct-t'), out = { btn: B0 && B0.textContent.trim(), said: [] }, s0 = e.say; e.say = function (x, ...a) { out.said.push(x); return s0.call(this, x, ...a); };
        c.pat = 8; C.next = 99; G.counterTalk(); out.p1 = c.pat; out.hi = c.hi; out.fast = G.counterTalk(); out.nm = G.counterTalkN(c); await new Promise(r => setTimeout(r, 1100)); out.ans = out.said.length;
        C.talkT = 0; c.pat = 8; G.counterTalk(); C.talkT = 0; G.counterTalk(); C.talkT = 0; out.last = G.counterTalk(); out.chat = c.chat; out.p2 = c.pat; clearTimeout(e.chatTimer); c.pat = c.max; C.next = 1; return out;
      });
      t.ok(/Selamla/.test(tk.btn) && tk.hi === 1 && tk.p1 > 12 && tk.ans > 0, 'selam: düğme, sabır ve karşılık', tk); t.ok(!tk.fast && /Sohbet/.test(tk.nm) && tk.chat === 2 && !tk.last && tk.p2 > 14, 'sonra iki sohbet', tk);
      const c0 = await p.evaluate(() => [Z.cash, G.counter.n]);
      for (let k = 0; k < 4; k++) { const n = await p.evaluate(() => { const C = G.counter; if (!C || !C.cur || C.n) return -1; const w = C.cur.want.find(q => !q.ok); return w ? G.counterShelf(Z).findIndex(q => q.id === w.p.id) : -1; }); if (n < 0) break; await key('Digit' + (n + 1)); }
      await p.waitForFunction(() => G.counter && G.counter.n >= 1, null, { timeout: 8000 });
      const r = await p.evaluate(() => ({ n: G.counter.n, sum: G.counter.sum, cash: Z.cash, vis: getComputedStyle(document.querySelector('#hud-bl')).visibility, y: G.player.y - B.staff.y })); t.ok(r.n >= 1 && r.sum > 0 && r.cash > c0[0], 'satış', r); t.eq(r.vis, 'hidden', 'radar tezgâhta gizli'); t.near(r.y, 0, 2, 'tezgâhın arkasında');
      await key('Escape'); t.ok(await p.evaluate(() => !G.counter && !UI.isModal() && document.querySelector('#counter').classList.contains('hidden')), 'Esc yalnız tezgâhı bırakır');
    });

    await t.step('kapanış saatinde kendi dükkânına girilir, dükkân istenen saatte açılıp kapatılır; çıkınca kilitlenir', async () => {
      const r = await p.evaluate(async () => {
        const o = {}, W = G.world, hrs = Z.hrs.slice(), at = (h) => { G.clock = Math.floor(G.clock / 1440) * 1440 + h * 60; if (G._krC) G._krC.clear(); }, i = B.door.x, wait = (ms) => new Promise(r => setTimeout(r, ms));
        Z.hrs = [8, 18]; at(23); TH.goto(B.door.x + 300, B.door.y + 60); await wait(300); B.kOpen = false; o.far = G.doorOpen(B);   // eski sahibi evine gidip kilitlemiş
        TH.goto(B.door.x, B.door.y + 20); o.near = G.doorOpen(B); o.closed = !G.bizOpenAt(Z) && !G.isOpen(B);
        UI.openBuilding(B); o.menu = TH.menuLabels(); UI.closeAll(); TH.inside(B); await wait(300); o.in = G.insideB === B; o.kick = !!G.closing;
        o.desk = G.counterStart(Z, B); o.open = G.isOpen(B) && G.bizAfterHours(Z); o.next = [G.bizOpenAt(Z, 12), G.bizOpenAt(Z, 3)]; G.townStaff && G.townStaff(TH.town('stclement')); o.staff = !!(B.staffNpc && !B.staffNpc.remove); G.counterEnd(true);
        TH.goto(B.door.x, B.door.y + 60); await wait(400); o.left = !G.bizOpenAt(Z) && !Z.man;
        at(12); TH.inside(B); await wait(200); o.day = G.bizOpenAt(Z); G.bizSet(Z, false); o.shut = !G.bizOpenAt(Z) && !G.isOpen(B); at(8.2); G.clock += 1440; o.morning = G.bizOpenAt(Z); Z.man = null;
        // kapanış saati tezgâhta geçerse dükkân açık kalır
        at(17.98); TH.inside(B); await wait(200); G.counterStart(Z, B); at(18.1); G.counterTick(0.01); o.late = !!G.counter && G.bizOpenAt(Z); G.counterEnd(true); Z.man = null; Z.hrs = hrs; NOON(); TH.inside(B); await wait(200); return o;
      });
      t.ok(!r.far && r.near && r.closed && r.in && !r.kick, 'kapı yalnız sahibine açılır, içeride kovulmaz', r); t.ok(r.menu.some(x => /Dükkânı Aç/.test(x)) && r.menu.some(x => /Kasayı Al/.test(x)), 'kapalıyken de menü', r.menu);
      t.ok(r.desk && r.open && r.next[0] && !r.next[1] && !r.staff, 'tezgâha geçince açılır; öbür saatler değişmez, yönetici belirmez', r); t.ok(r.left, 'çıkınca kilitlenir', r); t.ok(r.day && r.shut && r.morning, 'mesaide kapatılır, ertesi sabah kendi düzeninde açılır', r); t.ok(r.late, 'tezgâhtayken kapanış saati geçse de açık', r);
    });

    await t.step('dükkânı döşe: katalogdan eşya konur, kaldırılınca depoya döner, tezgâhın ve kapının yolu kapatılamaz', async () => {
      const r = await p.evaluate(() => { TH.inside(B); G.bizDecoStart(Z); const E = G.homeEdit, P = G.bizPlan(Z, B); E.sel = 'g'; Z.store.g = 1; let at = null; for (let y = 1; y <= B.h - 2 && !at; y++) for (let x = 1; x <= B.w - 2 && !at; x++) { E.cx = x; E.cy = y; if (!G.heCheck(E).why) at = [x, y]; } const m0 = G.player.money; G.homeEditPlace(); const put = G.heCell(P, at[0], at[1]), left = Z.store.g || 0; G.homeEditRemove(); const back = Z.store.g || 0;
        E.cx = Math.floor(B.door.x / TS) - B.x; E.cy = B.h - 2; const door = G.heCheck(E).why; const n = [...'C@'].map(ch => P.m.join('').includes(ch)); G.homeEditEnd(true); return { put, left, back, paid: m0 - G.player.money, door: !!door, n, off: !G.homeEdit }; });
      t.eq([r.put, r.left, r.back], ['g', 0, 1], 'saksı kondu, kaldırıldı'); t.near(r.paid, 0, 0.001, 'depodaki için para gitmez'); t.ok(r.door, 'kapı önü kapatılamaz'); t.ok(r.n[0] && r.off, 'tezgâh yerinde');
    });

    await t.step('dükkâna binanın menüsünden ulaşılır: Defter, Tezgâha Geç, Döşe', async () => {
      const L = await p.evaluate(() => { UI.openBuilding(B); const L = TH.menuLabels(); UI.closeAll(); return L; }); for (const q of [/Defter/, /Tezgâha Geç/, /Döşe/, /Kasayı Al/]) t.ok(L.some(x => q.test(x)), String(q), L);
      t.eq(errs, [], 'sayfa hatası yok');
    });

    await t.step('telefonda: karta dokunmak defteri açar, sekmeler ve düğmeler parmak boyunda, tezgâhta ürüne dokunulur', async () => {
      const q = await t.page({ touch: true, viewport: { width: 844, height: 390 } }); const er = []; q.on('pageerror', e => er.push(e.message));
      await q.touchscreen.tap(590, 195); await q.waitForTimeout(200); await t.newGame({ page: q }); await setup(q); await q.waitForTimeout(900);
      await q.touchscreen.tap(420, 20); await q.waitForTimeout(500);
      const c = await q.evaluate(() => { const r = document.querySelector('#hud-biz').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, r.width, r.height, r.right <= innerWidth + 1, r.bottom < 330]; }); t.ok(c[2] > 80 && c[4] && c[5], 'kart ekranda', c);
      await q.touchscreen.tap(c[0], c[1]); await q.waitForTimeout(500);
      const r = await q.evaluate(() => { const el = document.querySelector('.firmbook'); if (!el) return null; const m = el.getBoundingClientRect(), tabs = [...el.querySelectorAll('.p-tabs .tab')].map(n => n.getBoundingClientRect()), bt = [...el.querySelectorAll('.fb-btn')].map(n => n.getBoundingClientRect().height); return { full: m.width >= 840 && m.height >= 385, tabs: tabs.length, tabH: Math.min(...tabs.map(b => b.height)), btn: Math.min(...bt), over: document.querySelector('.fb-main').scrollWidth - document.querySelector('.fb-main').clientWidth }; });
      t.ok(r, 'defter açıldı'); t.ok(r.full && r.tabs === 7 && r.tabH >= 30 && r.btn >= 34 && r.over <= 1, 'telefon düzeni', r);
      await q.evaluate(() => { UI.closeAll(); for (const k in Z.sh) Z.sh[k] = 20; NOON(); TH.inside(B); Z.cap = 9; }); await q.waitForTimeout(400); await q.evaluate(() => G.counterStart(Z, B)); await q.waitForFunction(() => G.counter && G.counter.cur, null, { timeout: 40000 });
      const b = await q.evaluate(() => { const w = G.counter.cur.want[0], k = G.counterShelf(Z).findIndex(x => x.id === w.p.id), n = document.querySelector(`#counter [data-k="${k}"]`).getBoundingClientRect(), c = document.querySelector('#counter').getBoundingClientRect(); return [n.x + n.width / 2, n.y + n.height / 2, n.height, c.bottom <= innerHeight + 1 && c.x >= 0 && c.right <= innerWidth + 1]; }); t.ok(b[3] && b[2] >= 40, 'tezgâh paneli ekranda', b);
      await q.touchscreen.tap(b[0], b[1]); await q.waitForTimeout(400); t.ok(await q.evaluate(() => !G.counter || G.counter.n > 0 || G.counter.cur.want.some(w => w.ok > 0)), 'dokunulan ürün verilir'); t.eq(er, [], 'telefonda sayfa hatası yok');
    });
  },
};
