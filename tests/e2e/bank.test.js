'use strict';
/* Banka (js/bank.js): hesap cüzdanı, bireysel kredi ve taksitleri, borcun şerife geçmesi, vadeli hesap, kayıt */
module.exports = {
  name: 'Banka: hesap cüzdanı, kredi, vadeli hesap', timeout: 150000,
  async run(t) {
    const p = await t.newGame({ gfx: 0 });
    await p.evaluate(() => { UI.closeAll(); G.godMode = true; G.player.money = 150; G.bank = 0; G.honor = 30; G.acct = G.acctInit(); const b = G.world.buildings.find(q => q.type === 'bank' && !q.shut); TH.inside(b); G.insideB = b; window.DAY = (n = 1) => { for (let i = 0; i < n; i++) { G.clock += 1440; G.acctDaily(); } }; });
    await t.step('hesap cüzdanı: yatırılan, çekilen ve başka yerden gelen para satır satır; bakiye tutar', async () => {
      const r = await p.evaluate(() => { UI.openBank(); TH.clickItem(/^\$50[.,]00 Yatır/); TH.clickItem(/^\$10[.,]00 Çek/); G.bank += 7.5; UI.closeAll(); UI.openBank(); const L = G.acct.led.map(q => [q[1], q[2], q[3]]), rows = [...UI.top().el.querySelectorAll('.pb tr')].slice(1).map(n => n.innerText.replace(/\s+/g, ' ')); UI.closeAll(); return { L, rows, bank: G.bank, money: G.player.money }; });
      t.eq(r.L, [['dep', 50, 50], ['wd', -10, 40], ['in', 7.5, 47.5]], 'hareketler'); t.eq([r.bank, r.money], [47.5, 110], 'para'); t.ok(r.rows.length === 3 && /Gelirler/.test(r.rows[0]) && /47[.,]50/.test(r.rows[0]) && /Yatırıldı/.test(r.rows[2]), 'yeniden eskiye', r.rows);
      const z = await p.evaluate(() => { for (let i = 0; i < 60; i++) G.bankMove(i % 2 ? 'wd' : 'dep', i % 2 ? -1 : 1); const n = G.acct.led.length; G.bankMove('wd', -G.bank); G.player.money = 150; return [n, BANKING.keep, G.bank]; }); t.eq(z, [24, 24, 0], 'cüzdan uzamaz');
    });
    await t.step('kredi: sınır itibar ve varlıkla büyür; aranana ve adı kötü olana verilmez', async () => {
      const r = await p.evaluate(() => { const o = {}, f = (h, m) => { G.honor = h; G.player.money = m; return G.bankLimit(); }; o.a = f(0, 10); o.b = f(40, 10); o.c = f(40, 2000); G.honor = -50; o.bad = [G.bankLimit(), !!G.bankNo()]; G.honor = 30; G.law.bounty = 12; o.want = [G.bankLimit(), !!G.bankNo()]; G.law.bounty = 0; G.player.money = 150; G.honor = 30; o.big = G.plTake(BANKING.loans[4]); UI.openBank(); UI.top().opts.onTab(1); o.dis = [...UI.top().el.querySelectorAll('.p-item')].map(n => n.classList.contains('dis')); UI.closeAll(); return o; });
      t.ok(r.a >= 25 && r.b > r.a && r.c > r.b, 'sınır', r); t.eq([r.bad, r.want], [[0, true], [0, true]], 'verilmez'); t.eq(r.big, false, 'sınırın üstü çekilemez'); t.eq(r.dis, [false, false, true, true, true], 'soluk satırlar');
    });
    await t.step('taksit her gün hesaptan kesilir; bitince sınır büyür, erken kapatmak ucuzdur', async () => {
      const r = await p.evaluate(() => { const o = {}; UI.openBank(); UI.top().opts.onTab(1); TH.clickItem(/^\$25[.,]00/); o.first = [G.bank, G.acct.loan.left, G.acct.loan.pay, G.acct.loan.n]; o.row = !!TH.items && 0 || [...UI.top().el.querySelectorAll('.p-item')].map(n => n.innerText.replace(/\s+/g, ' ')).length; UI.closeAll(); G.bank = 100; G.bankLog(); DAY(); o.d1 = [bizR2(G.bank), G.acct.loan.left]; DAY(6); o.end = [G.acct.loan, G.acct.ok]; o.lim = G.bankLimit(); G.acct.ok = 0; o.lim0 = G.bankLimit(); G.plTake(BANKING.loans[0]); o.cl = [G.plClose(), G.acct.loan.left]; const b = G.bank; G.plPay(true); o.closed = [G.acct.loan, bizR2(b - G.bank)]; return o; });
      t.eq(r.first, [25, 26.5, 4.42, 6], 'kredi hesapta'); t.eq(r.d1, [95.58, 22.08], 'ilk taksit'); t.eq(r.end, [null, 1], 'altı günde biter'); t.ok(r.lim > r.lim0, 'sınır büyür', r); t.ok(r.cl[0] < r.cl[1] && r.closed[0] === null && r.closed[1] === r.cl[0], 'erken kapatma', r);
    });
    await t.step('dört taksit üst üste aksarsa borç şerife geçer: başa ödül, bir süre kredi yok', async () => {
      const r = await p.evaluate(() => { G.bank = 0; G.bankLog(); G.acct.bad = 0; G.plTake(BANKING.loans[1]); G.bankMove('wd', -G.bank); const h = G.honor, o = {}; DAY(3); o.mid = [G.acct.loan.miss, G.law.bounty, G.acct.loan.left > 81.75]; G.bank = 9; G.bankLog(); DAY(); o.ok = G.acct.loan.miss; G.bank = 0; G.bankLog(); DAY(4); o.end = [G.acct.loan, G.law.bounty > 70, G.honor < h - 5, !!G.bankNo()]; G.law.bounty = 0; o.no = [G.bankLimit(), /gün sonra/.test(G.bankNo())]; DAY(25); o.back = G.bankLimit() > 0; return o; });
      t.eq(r.mid, [3, 0, true], 'gecikme ve faizi'); t.eq(r.ok, 0, 'ödenen taksit sayacı sıfırlar'); t.eq(r.end, [null, true, true, true], 'borç şerifte'); t.eq([r.no, r.back], [[0, true], true], 'sonra yeniden verilir');
    });
    await t.step('vadeli hesap: süresi dolunca faiziyle döner, erken bozulursa faizsiz; en çok üç hesap', async () => {
      const r = await p.evaluate(() => { const o = {}; G.acct.cds = []; G.bank = 400; G.bankLog(); UI.openBank(); UI.top().opts.onTab(-1); TH.clickItem(/^6 gün/); TH.clickItem(/^\$100[.,]00/); o.open = [G.bank, G.acct.cds.length, UI.top().el.innerText.includes('6 gün kaldı')]; UI.closeAll(); G.cdOpen(50, BANKING.terms[2]); G.cdOpen(50, BANKING.terms[1]); o.max = G.cdOpen(10, BANKING.terms[0]); o.nw = G.netWorth() >= G.player.money + 400; DAY(6); o.done = [bizR2(G.bank), G.acct.cds.length]; G.cdBreak(G.acct.cds[0]); o.brk = [bizR2(G.bank), G.acct.cds.length]; return o; });
      t.eq(r.open, [300, 1, true], 'yatırıldı'); t.eq(r.max, false, 'dördüncü açılmaz'); t.ok(r.nw, 'varlıktan sayılır'); t.eq([r.done, r.brk], [[303, 2], [353, 1]], 'vade ve bozma');
    });
    await t.step('kayıt: kredi, vade ve cüzdan geri gelir; bankası olmayan eski kayıt ve bozuk bölüm oyunu düşürmez', async () => {
      const r = await p.evaluate(() => { const o = {}; G.plTake(BANKING.loans[0]); const w = JSON.stringify(G.acct); G.saveGame(true); const raw = JSON.parse(Platform.get(slotKey(G.slot, 'auto'))); o.same = JSON.stringify(raw.acct) === w; G.loadAcct(raw.acct); o.back = JSON.stringify(G.acct) === w; G.bank = 12; G.loadAcct(undefined); o.old = [G.acct.led.length, G.acct.loan, G.acct.b]; G.loadAcct({ led: 'x', cds: [{ v: -3 }, null], loan: { left: 'a' }, ok: null }); o.bad = [G.acct.led.length, G.acct.cds.length, G.acct.loan, G.acct.ok]; UI.openBank(); o.ui = UI.top().el.classList.contains('bank'); UI.closeAll(); return o; });
      t.eq(r, { same: true, back: true, old: [0, null, 12], bad: [0, 0, null, 0], ui: true }, 'kayıt');
    });
  },
};
