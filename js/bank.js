'use strict';
/* ==========================================================
   FRONTIER'S END — banka: hesap cüzdanı, bireysel kredi, vadeli hesap
   Para G.bank'tadır; burada yalnız onun etrafındaki kâğıt işi vardır (G.acct, kayıtta acct):
     led    hesap cüzdanı: son hareketler. Başka yerden giren çıkan para (mülk, işletme) cüzdana tek satır olarak işlenir
     loan   bireysel kredi: taksiti her gün hesaptan kesilir. Dört taksit üst üste aksarsa borç şerife geçer: başa ödül olur
     cds    vadeli hesaplar: süresi dolunca faiziyle hesaba döner, erken bozulursa faizsiz
     ok     zamanında kapanan kredi: sınır büyür. bad: bu güne kadar banka kredi vermez
   Şirket kredisi ayrıdır (js/bizfirm.js), İşletme Defteri'nden çekilir.
   ========================================================== */
const BANKING = {
  rate: 0.02,                                                   // vadesiz hesabın yıllık faizi (doğum gününde)
  loans: [[25, 6, 0.06], [75, 10, 0.09], [200, 14, 0.12], [500, 18, 0.15], [1200, 24, 0.18]],   // [tutar, gün, toplam faiz]
  terms: [[6, 0.03], [12, 0.07], [24, 0.16]],                   // [gün, faiz]
  cdMax: 3, cdTop: 2500, miss: 4, late: 0.05, early: 0.02, keep: 24,
};
const BankSystems = {
  acctInit() { return { led: [], loan: null, cds: [], ok: 0, bad: 0, b: 0 }; },
  loadAcct(d) {
    const A = this.acct = this.acctInit(), n = (v, f = 0) => (isFinite(v) ? +v : f); A.b = this.bank || 0; if (!d || typeof d !== 'object') return;
    A.led = (Array.isArray(d.led) ? d.led : []).filter(q => Array.isArray(q) && isFinite(q[2]) && isFinite(q[3])).slice(-BANKING.keep); A.ok = n(d.ok); A.bad = n(d.bad); A.b = n(d.b, A.b);
    A.cds = (Array.isArray(d.cds) ? d.cds : []).filter(q => q && q.v > 0 && isFinite(q.end) && isFinite(q.r)).slice(0, BANKING.cdMax);
    if (d.loan && d.loan.left > 0 && d.loan.pay > 0) A.loan = Object.assign({}, d.loan, { miss: n(d.loan.miss) });
  },
  /* cüzdana işle. Önce, son satırdan beri başka yerden oynayan para tek satırda toplanır */
  bankLog(k, v) {
    const A = this.acct, put = (k, v, b) => { A.led.push([this.bday, k, bizR2(v), bizR2(b)]); if (A.led.length > BANKING.keep) A.led.shift(); }, was = v === undefined ? this.bank : this.bank - v, d = was - A.b;
    if (Math.abs(d) >= 0.01) put(d > 0 ? 'in' : 'out', d, was); if (v !== undefined && Math.abs(v) >= 0.005) put(k, v, this.bank); A.b = this.bank;
  },
  bankMove(k, v) { this.bankLog(); this.bank = Math.max(0, bizR2(this.bank + v)); this.bankLog(k, v); },

  /* ---------------- bireysel kredi ---------------- */
  /* neye göre: itibar, varlık, kapanan krediler. 0: vermez */
  bankNo() { const A = this.acct; return this.law.bounty > 0.5 || this.law.level > 0 ? Tr('Aranan birine kredi verilmez.') : this.bday < A.bad ? Tr`Eski borcun unutulmadı. ${A.bad - this.bday} gün sonra gel.` : this.honor < -30 ? Tr('Müdür sana güvenmiyor. Önce adını düzelt.') : ''; },
  bankLimit() { return this.bankNo() ? 0 : Math.max(25, Math.round((40 + this.honor * 3 + this.netWorth() * 0.35) * (1 + Math.min(5, this.acct.ok) * 0.25) / 5) * 5); },
  /* müşterinin notu, 1-5 */
  bankGrade() { return this.bankNo() ? 1 : clamp(2 + Math.floor((this.honor + 12) / 30) + Math.min(2, this.acct.ok) - (this.acct.loan && this.acct.loan.miss ? 1 : 0), 1, 5); },
  loanPlan([v, n, r]) { const tot = bizR2(v * (1 + r)); return { v, n, tot, pay: bizR2(tot / n) }; },
  plTake(q) {
    const A = this.acct; if (A.loan || this.bankNo() || q[0] > this.bankLimit()) return false; const L = this.loanPlan(q);
    A.loan = { v: L.v, left: L.tot, pay: L.pay, n: L.n, miss: 0, d: this.bday }; this.bankMove('loan', L.v); Audio_.ui('cash'); UI.feed(Tr`🏦 ${fmtMoney(L.v)} hesabına yattı. ${L.n} gün boyunca günde ${fmtMoney(L.pay)} kesilecek.`); return true;
  },
  plClose() { const L = this.acct.loan; return L ? bizR2(L.left * (1 - BANKING.early)) : 0; },
  /* taksit ya da borcun tamamı: önce hesaptan, yetmezse cepten */
  plPay(all) {
    const A = this.acct, L = A.loan, v = all ? this.plClose() : L && Math.min(L.pay, L.left); if (!L) return false;
    if (this.bank >= v) this.bankMove('pay', -v); else if (!this.spend(v)) return false; else Audio_.ui('cash');
    L.left = all ? 0 : bizR2(L.left - v); L.miss = 0; if (L.left < 0.01) this.plDone(); return true;
  },
  plDone() { this.acct.loan = null; this.acct.ok++; this.addHonor(1); UI.feed(Tr('🏦 Kredin kapandı. Bankada adın iyi anılıyor.')); },

  /* ---------------- vadeli hesap ---------------- */
  cdOpen(v, [n, r]) { const A = this.acct; v = bizR2(Math.min(v, this.bank, BANKING.cdTop)); if (v < 1 || A.cds.length >= BANKING.cdMax) return false; this.bankMove('cd', -v); A.cds.push({ v, r, n, end: this.bday + n }); Audio_.ui('cash'); return true; },
  cdBreak(q) { const A = this.acct, i = A.cds.indexOf(q); if (i < 0) return; A.cds.splice(i, 1); this.bankMove('cdx', q.v); Audio_.ui('cash'); },

  /* gün dönümü */
  acctDaily() {
    const A = this.acct; this.bankLog();
    for (const q of A.cds.filter(q => this.bday >= q.end)) { A.cds.splice(A.cds.indexOf(q), 1); const v = bizR2(q.v * (1 + q.r)); this.bankMove('cdy', v); UI.feed(Tr`🏦 Vadeli hesabın doldu: ${fmtMoney(v)} hesabında.`); }
    const L = A.loan; if (!L || L.d === this.bday) return; const v = Math.min(L.pay, L.left);
    if (this.bank >= v) { this.bankMove('pay', -v); L.left = bizR2(L.left - v); L.miss = 0; if (L.left < 0.01) this.plDone(); return; }
    L.miss++; L.left = bizR2(L.left + L.pay * BANKING.late);
    if (L.miss < BANKING.miss) { UI.feed(Tr`🏦 Kredi taksiti ödenemedi (${L.miss}/${BANKING.miss}). Hesabına para yatır.`, 'warn'); return; }
    // borç şerife geçer
    A.loan = null; A.bad = this.bday + 24; A.ok = 0; this.law.bounty = bizR2(this.law.bounty + L.left); this.addHonor(-8); UI.toast(Tr('Borcun Şerifte'), Tr`Banka ${fmtMoney(L.left)} alacağını şerife bıraktı. Bu para artık başındaki ödül.`, 'bounty'); Audio_.ui('error');
  },
};

/* ---------------- ekran ---------------- */
Object.assign(UI, {
  bankK(k) { return { dep: Tr('Yatırıldı'), wd: Tr('Çekildi'), int: Tr('Yıllık faiz'), loan: Tr('Kredi'), pay: Tr('Kredi taksiti'), cd: Tr('Vadeliye geçti'), cdx: Tr('Vadeli bozuldu'), cdy: Tr('Vadeli ve faizi'), in: Tr('Gelirler'), out: Tr('Giderler') }[k] || ''; },
  /* sağ sayfa: hesap cüzdanı. Satırlar yeniden eskiye */
  bankBook() {
    const P = G.player, L = G.acct.led.slice().reverse(), s = (v) => (v < 0 ? '−' : '+') + fmtMoney(Math.abs(v)), no = 1000 + [...P.name].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 8999, 7);
    return `<div class="pb"><div class="ps-t">${Tr('Hesap Cüzdanı')}</div><div class="ev-f"><div><i>${Tr('Sahibi')}</i><span lang="en">${escapeHtml(P.name)}</span></div><div><i>${Tr('Hesap No')}</i>${no}</div><div><i>${Tr('Yıllık Faiz')}</i>%${Math.round(BANKING.rate * 100)}</div></div>
      <table><tr><th>${Tr('Gün')}</th><th>${Tr('İşlem')}</th><th>${Tr('Tutar')}</th><th>${Tr('Bakiye')}</th></tr>${L.map(([d, k, v, b]) => `<tr><td>${d === G.bday ? Tr('bugün') : d === G.bday - 1 ? Tr('dün') : Tr`${G.bday - d} gün önce`}</td><td>${this.bankK(k)}</td><td class="${v < 0 ? 'no' : 'ok'}">${s(v)}</td><td>${fmtMoney(b)}</td></tr>`).join('')}</table>${L.length ? '' : `<div class="ps-e">${Tr('Henüz işlem yok.')}</div>`}<div class="ps-p">${Tr('Bankadaki para ölünce kaybolmaz.')}</div></div>`;
  },
  openBank() {
    const P = G.player, A = G.acct, no = Tr('Yeterli paran yok.'), F = (l, v, c) => [l, v, c], doc = (name, facts, desc, note) => Evrak.doc({ art: 'bina-bank', name, facts, desc, note }), days = (n) => Tr`${n} gün`;
    G.bankLog(); const step = (v) => (v > 0 ? P.money : G.bank);
    const move = (v) => { if (v > 0) { P.money = bizR2(P.money - v); G.qEvent('deposit', v); } else P.money = bizR2(P.money - v); G.bankMove(v > 0 ? 'dep' : 'wd', v); };
    const TAB = [
      /* hesap: satırlar çift çift dizilir (yatır, çek), liste iki sütunlu ızgaradır */
      () => {
        const it = [{ header: Tr('Para Yatır') }, { header: Tr('Para Çek') }];
        for (const v of [1, 10, 50, 0]) for (const s of [1, -1]) { const q = v || step(s), lack = step(s) < (v || 0.01); it.push({ label: v ? (s > 0 ? Tr`${fmtMoney(v)} Yatır` : Tr`${fmtMoney(v)} Çek`) : s > 0 ? Tr('Tümünü Yatır') : Tr('Tümünü Çek'), qe: s > 0 ? ['deposit', q] : undefined, disabled: lack, why: s > 0 ? no : Tr('Hesabında bu kadar para yok.'), side: () => this.bankBook(), okLabel: s > 0 ? Tr('Yatır') : Tr('Çek'), fn: () => move(s * q) }); }
        return it;
      },
      () => {
        const L = A.loan, it = [], lim = G.bankLimit(), why = G.bankNo(), g = G.bankGrade();
        it.push({ html: `<div class="bk-n"><span>${Tr('Kredi notun')}</span><b>${'★'.repeat(g)}<i>${'★'.repeat(5 - g)}</i></b><span>${Tr('Sınırın')}</span><b>${fmtMoney(lim)}</b></div>` });
        if (L) {
          const left = Math.ceil(L.left / L.pay - 0.01), S = doc(Tr('Kredi Senedi'), [F(Tr('Alınan'), fmtMoney(L.v)), F(Tr('Kalan Borç'), fmtMoney(L.left)), F(Tr('Günlük Taksit'), fmtMoney(L.pay)), F(Tr('Kalan'), Tr`${left} taksit`), L.miss ? F(Tr('Aksayan'), `${L.miss} / ${BANKING.miss}`, 'no') : null], Tr('Taksit her gün hesabından kesilir.'), Tr`${BANKING.miss} taksit üst üste aksarsa borç şerife geçer.`), can = (v) => G.bank >= v || P.money >= v;
          it.push({ header: Tr('Borcun') }, { label: Tr('Bir Taksit Öde'), right: fmtMoney(Math.min(L.pay, L.left)), disabled: !can(Math.min(L.pay, L.left)), why: no, side: () => S, okLabel: Tr('Öde'), fn: () => G.plPay() }, { label: Tr('Borcu Kapat'), right: fmtMoney(G.plClose()), disabled: !can(G.plClose()), why: no, side: () => S, okLabel: Tr('Kapat'), fn: () => G.plPay(true) });
        } else {
          it.push({ header: Tr('Bireysel Kredi') });
          for (const q of BANKING.loans) { const R = G.loanPlan(q), low = why || (q[0] > lim ? Tr`Sınırın ${fmtMoney(lim)}. İtibarın ve malın arttıkça büyür.` : ''); it.push({ label: fmtMoney(q[0]), right: days(q[1]), disabled: !!low, why: low, okLabel: Tr('Krediyi Al'), side: () => doc(Tr('Kredi Senedi'), [F(Tr('Alınan'), fmtMoney(R.v)), F(Tr('Süre'), days(R.n)), F(Tr('Günlük Taksit'), fmtMoney(R.pay)), F(Tr('Toplam Ödeme'), fmtMoney(R.tot))], low || Tr('Para hemen hesabına yatar, taksit her gün hesabından kesilir.'), Tr`${BANKING.miss} taksit üst üste aksarsa borç şerife geçer.`), fn: () => G.plTake(q) }); }
        }
        if (G.biz.length) it.push({ header: Tr('Şirketin') }, { label: Tr('Şirket Kredisi'), right: G.firm.loan ? fmtMoney(G.firm.loan.left) : Tr`en çok ${fmtMoney(G.loanMax())}`, okLabel: Tr('Deftere Geç'), side: () => doc(Tr('Şirket Kredisi'), [G.firm.loan ? F(Tr('Kalan Borç'), fmtMoney(G.firm.loan.left)) : F(Tr('En Çok'), fmtMoney(G.loanMax())), F(Tr('Süre'), days(FIRM_FIN.days))], Tr('İşletmelerin karşılığında verilir. İşletme Defteri’nin Finans sayfasından çekilir.')), fn: () => this.openFirm(null, 3) });
        return it;
      },
      () => {
        const it = []; if (A.cds.length) it.push({ header: Tr('Vadeli Hesapların') });
        for (const q of A.cds) it.push({ label: fmtMoney(q.v), right: Tr`${q.end - G.bday} gün kaldı`, okLabel: Tr('Hesabı Boz'), side: () => doc(Tr('Vadeli Hesap'), [F(Tr('Yatan'), fmtMoney(q.v)), F(Tr('Faiz'), `%${Math.round(q.r * 100)}`), F(Tr('Vade Sonu'), Tr`${q.end - G.bday} gün sonra`), F(Tr('Alacağın'), fmtMoney(q.v * (1 + q.r)))], Tr('Vadesinden önce bozarsan faiz almazsın.')), fn: () => this.confirm(Tr('Hesabı Boz'), Tr`${fmtMoney(q.v)} faizsiz geri alınsın mı?`, () => { G.cdBreak(q); const u = this.top(); if (u && u.render) u.render(); }) });
        it.push({ header: Tr('Yeni Vadeli Hesap') });
        for (const T of BANKING.terms) it.push({ label: Tr`${T[0]} gün vadeli`, right: `%${Math.round(T[1] * 100)}`, disabled: A.cds.length >= BANKING.cdMax || G.bank < 1, why: G.bank < 1 ? Tr('Hesabında bu kadar para yok.') : Tr`En çok ${BANKING.cdMax} vadeli hesabın olabilir.`, okLabel: Tr('Hesap Aç'), side: () => doc(Tr('Vadeli Hesap'), [F(Tr('Süre'), days(T[0])), F(Tr('Faiz'), `%${Math.round(T[1] * 100)}`), F(Tr('100 Dolar'), fmtMoney(100 * (1 + T[1])))], Tr('Para süresi dolana dek bankada kalır, sonra faiziyle hesabına döner.'), Tr('Vadesinden önce bozarsan faiz almazsın.')), fn: () => this.bankCd(T) });
        return it;
      },
    ];
    const M = this.menu({ title: Tr('Banka'), wallet: true, cls: 'shop bank', tabs: [Tr('Hesap'), Tr('Kredi'), Tr('Vadeli')], purse: () => [[Tr('Hesap'), fmtMoney(G.bank)]], side: (it) => (it.side ? it.side() : ''), okLabel: (it) => (it && it.okLabel) || Tr('Seç'), build: (m) => { m.el.classList.toggle('bk0', !(m.tab || 0)); return TAB[m.tab || 0](); } });
    return M;
  },
  /* vadeye yatırılacak para */
  bankCd(T) {
    const top = Math.min(G.bank, BANKING.cdTop), L = [10, 50, 100, 500].filter(v => v < top); L.push(Math.floor(top * 100) / 100);
    this.menu({ title: Tr('Ne Kadar?'), sub: Tr`${T[0]} gün, %${Math.round(T[1] * 100)} faiz`, cls: 'small soru', items: L.map(v => ({ label: fmtMoney(v), right: `→ ${fmtMoney(v * (1 + T[1]))}`, fn: () => { this.pop(); G.cdOpen(v, T); const u = this.top(); if (u && u.render) u.render(); } })) });
  },
});
