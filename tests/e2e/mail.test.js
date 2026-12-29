'use strict';
/* Posta (js/mail.js, js/mail_text.js, js/mailui.js, js/magnates.js): gelen ve giden mektup, telgraf, katalog, patronlar */
module.exports = {
  name: 'Posta ve telgraf',
  timeout: 120000,
  async run(t) {
    const p = await t.newGame();
    await p.evaluate(() => { UI.closeAll(); G.godMode = true; window.yil = (y) => Object.defineProperty(G, 'year', { configurable: true, get: () => y }); window.basamak = (x) => { G.firm.xp = [0, 130, 500, 1500][x]; }; });

    await t.step('bütün mektuplar iki dilde eksiksiz; tür ve çeşit çok, süren hikâyelerin adımları birbirine bağlı', async () => {
      const r = await p.evaluate(() => {
        const o = { bad: [], tur: 0, metin: new Set(), kopuk: [] }, L0 = I18N.lang, mag = Object.keys(MAGNATES); G.player.money = 5000; const BAD = /undefined|NaN|\[object|\{\d|\{[^}]*\|/;
        for (const lang of ['tr', 'en']) { I18N.setLang(lang); for (const k in LETTERS) for (const id of 'ma'.includes(k[0]) && !k.startsWith('m_q_') ? mag : [k.startsWith('m_q_') ? k.split('_')[2] : 'thorne']) for (let q = 0; q < 8; q++) { const c = { m: id, o: 'voss', q, s: q + 1, n: k[0] === 'f' ? 'Bob' : q % 4 + 1, r: 1, t: 'harlow', a: 20, v: 30, ok: q % 2, L: ['thorne', 'voss', 'tull'], b: 'Otel', h: 'x', bid: 1, k: 'z', i: 'pie' }; if (k === 'm_buy' || k === 'm_sell') c.q = 'Han'; if (k === 'a_gossip') c.q = q % 4; if (/^(s_|f_staff|f_cust)/.test(k)) c.q = q % 2; try { const w = LETTERS[k].who(c), x = LETTERS[k].x(c), a = LETTERS[k].acts ? LETTERS[k].acts(c) : []; if (!w || !x.length || x.some(z => !z || BAD.test(z)) || a.some(z => !z.t || BAD.test(z.t))) o.bad.push(lang + k); for (const z of a) if (z.next && !LETTERS[z.next]) o.kopuk.push(k + '>' + z.next); if (lang === 'tr') for (const z of x) o.metin.add(z); if (lang === 'en' && x.some(z => /[ğışİ]/.test(z))) o.bad.push('çevrilmemiş ' + k); } catch (e) { o.bad.push(k + e.message); } }
          for (const g in FOLK_LIFE) for (const z of FOLK_LIFE[g]()) o.metin.add(z); for (const k of ['wed', 'fun', 'fire', 'fair', 'race', 'mayor', 'murder', 'lost', 'arson', 'horse', 'rob', 'mug', 'theft', 'kill', 'killu', 'robu', 'help', 'saved', 'rich', 'bounty', 'es', 'evlat', 'shop', 'shopbad', 'wanted']) { const X = mailFact({ k, v: 'Ada', s: 'Harlow', n: 'Han', w: k.length % 2 ? 'Bob' : '' }); if (!X.length || X.some(z => BAD.test(z))) o.bad.push('haber ' + k); } if (!mailFact({ k: 'up', g: Object.keys(GOODS)[0] }).length || !mailFact({ k: 'se', s: 3, i: 2 })[0]) o.bad.push('pazar, mevsim'); }
        I18N.setLang(L0); o.tur = Object.keys(LETTERS).length; o.metin = o.metin.size; o.bad = [...new Set(o.bad)].slice(0, 6); o.kopuk = [...new Set(o.kopuk)]; return o;
      });
      t.eq([r.bad, r.kopuk], [[], []], 'bozuk metin, kopuk hikâye'); t.ok(r.tur >= 170 && r.metin >= 470, 'çeşit', r);
    });

    await t.step('mektup düzeni: yer ve tarih, hitap, kapanış; kasabada gerçekten olan haber, aynı şey hemen yinelenmez; ölüden mektup gelmez', async () => {
      const r = await p.evaluate(() => {
        const o = {}, W = G.world, T = W.towns.find(q => q.id === 'harlow'); G.visited.add('harlow'); const R = G.residents(T).filter(q => !q.dead && q.occ !== 'baby' && !(OCCS[q.occ] || {}).kid).slice(0, 10); for (const q of R) G.mem(q).op = 45; G.rum = []; G.rumAdd('wed', { t: T, v: 'Ada ile Tom' }); G.mail.nwl = []; G.mail.bag = {}; let e = null; const gor = new Set(), tek = new Set(); let wed = 0;
        for (let i = 0; i < 16; i++) { const q = R[i % R.length]; e = G.mailPut('f_news', { r: q.id, n: q.name, t: T.id, o: 'homemaker' }, { delay: -1 }); gor.add(e.c.g + e.c.q); const v = G.mailView(e); tek.add(v.x.join(' ')); if (v.x.join(' ').includes('Ada ile Tom')) wed++; }
        const v = G.mailView(e); o.duzen = [/^Harlow, \d+ [A-ZŞOKENMAHT]/.test(v.date), v.hi.includes(G.player.name.split(' ')[0]), !!v.bye, v.who === e.c.n]; o.ayni = JSON.stringify(G.mailView(e)) === JSON.stringify(v); o.cesit = [gor.size, tek.size]; o.wed = wed; const b = G.mailView(G.mailPut('m_brag', { m: 'voss' }, {})); o.patron = [b.hi.startsWith('Sayın'), b.co === G.magCo('voss')]; R[0].dead = 1; o.olu = G.mailPut('f_news', { r: R[0].id, n: 'x', t: T.id }); R[0].dead = 0; G.magS('holt').dead = 1; o.olu2 = G.mailPut('m_brag', { m: 'holt' }); delete G.magS('holt').dead;
        const a = G.mailPut('m_q_quill_1', { m: 'quill' }, { delay: -1 }); G.mailAct(a, G.mailView(a).acts[1]); o.devam = G.mail.in.some(q => q.k === 'm_q_quill_2b'); o.cevap = /fırında iş/.test(G.mailView(a).ans); return o;
      });
      t.eq([r.duzen, r.ayni, r.patron], [[true, true, true, true], true, [true, true]], 'düzen'); t.ok(r.cesit[0] >= 11 && r.cesit[1] === 16 && r.wed === 1, 'haber', r); t.eq([r.olu, r.olu2, r.devam, r.cevap], [null, null, true, true], 'ölü, devam');
    });

    await t.step('küçükken patron yazmaz; itibar ya da şirket büyüyünce yazarlar, aynı tür arka arkaya gelmez', async () => {
      const r = await p.evaluate(() => {
        const gun = (n) => { const L = []; for (let i = 0; i < n; i++) { G.clock += 1440; const s = G.mail.seq; G.mailDaily(); for (const e of G.mail.in) if (e.i > s) { L.push([e.k, G.day]); e.st = 2; if (e.a === undefined) { const v = G.mailView(e); if (v.acts.length && !v.acts[0].go) { G.player.money = 500; G.mailAct(e, v.acts[0]); } } if (e.c.m && MAGNATES[e.c.m]) G.magS(e.c.m).met = 1; } } return L; }, o = {};
        basamak(0); G.honor = 0; G.player.money = 5; G.bank = 0; o.t0 = G.magTier(); const A = gun(50); o.patron0 = A.filter(q => q[0][0] === 'm').length; o.n0 = A.length; basamak(1); o.t1 = G.magTier(); const B = gun(60); o.patron1 = B.filter(q => q[0][0] === 'm').length; o.toplanti = B.filter(q => q[0] === 'm_inv' || q[0] === 'm_table').length; basamak(3); o.t3 = G.magTier(); const C = gun(90); G.meetClear(); o.davet = C.filter(q => q[0] === 'm_inv' || q[0] === 'm_table').length; o.tur = new Set(C.map(q => q[0])).size;
        o.sik = 0; const son = {}; for (const [k, d] of A.concat(B, C)) { if (LETTERS[k].w && k !== 's_chess' && son[k] !== undefined && d - son[k] < (LETTERS[k].cd || 8)) o.sik++; son[k] = d; } return o;
      });
      t.eq([r.t0, r.t1, r.t3, r.patron0, r.toplanti], [0, 1, 3, 0, 0], 'basamaklar'); t.ok(r.n0 > 10 && r.patron1 > 8 && r.davet > 2 && r.tur > 16, 'akış', r); t.eq(r.sik, 0, 'ara');
    });

    await t.step('cevabın bedeli ve sonucu: para yetmezse olmaz, yakınlık ve onur değişir, ardından yeni mektup gelir; satılan dükkânın farkı ödenir', async () => {
      const r = await p.evaluate(() => {
        const o = {}, P = G.player; G.mail.in = []; G.honor = 0; for (const id in MAGNATES) G.magS(id).r = 0; const ac = (k, c, i, m) => { const e = G.mailPut(k, c, { delay: -1 }); e.st = 1; P.money = m === undefined ? 500 : m; return [e, G.mailAct(e, G.mailView(e).acts[i])]; };
        o.yok = ac('m_angry', { m: 'tull' }, 1, 5)[1]; ac('m_angry', { m: 'tull' }, 1); o.r = G.magR('tull'); o.para = P.money; const h = G.honor; ac('s_wrong', { q: 0 }, 0); o.onur = G.honor > h; o.sonra = G.mail.in.some(e => e.k === 's_wrong2' && e.at > G.clock + 3000); const [e] = ac('m_brag', { m: 'voss' }, 0); o.tek = G.mailAct(e, { i: 1, fx: {} }); o.gorulmez = G.mailView(e).acts.length;
        ac('m_truce', { m: 'tull' }, 0); o.ates = G.truceOn('tull'); ac('m_pact', { m: 'quill' }, 0); o.anlasma = [G.pactOn('gida'), G.secIncMul('bakery') > 1]; const b = G.world.buildings.find(x => x.type === 'bakery' && x.town && !G.bizOf(x)); G.buyBiz(b, 0); G.bank = 0; const z = G.bizOf(b); ac('m_buy', { m: 'quill', bid: z.bid, a: 900, q: 'x' }, 0); o.satildi = [!G.bizOf(b), Math.round(G.bank + P.money - 500) >= 895]; return o;
      });
      t.eq([r.yok, r.tek, r.gorulmez], [false, false, 0], 'olmayan cevap'); t.ok(r.r > 20 && r.para === 380 && r.onur && r.sonra, 'sonuç', r); t.ok(r.ates && r.anlasma.every(Boolean) && r.satildi.every(Boolean), 'anlaşma ve satış', r);
    });

    await t.step('giden posta: patrona telgraf cevaplanır, sevdiği hediye çok yakınlaştırır, aynı şey hemen yeniden yazılmaz; tanıdığa para, gözdağı, dedikodu', async () => {
      const r = await p.evaluate(() => {
        const o = {}, P = G.player; basamak(2); G.mail.in = []; G.mail.out = []; G.mail.snt = {}; P.money = 100; G.meetClear(); for (const id in MAGNATES) { G.magS(id).r = 60; } const git = (k, id, d = {}) => { G.mailSend(k, { m: id }, true, d); G.clock += 200; G.mailTick(); return G.mail.in.filter(e => e.c.m === id).slice(-1)[0]; };
        o.ucret = (G.mailSend('chat', { m: 'quill' }, true), Math.round((100 - P.money) * 100)); o.tekrar = !!G.magMsgs('quill').find(q => q.k === 'chat').why; G.clock += 200; G.mailTick(); o.cevap = G.mail.in.some(e => e.k === 'a_hello' && e.c.m === 'quill');
        G.magS('holt').r = 0; git('gift', 'holt', { it: MAGNATES.holt.gift }); o.sevdi = G.magR('holt'); G.magS('ames').r = 0; git('gift', 'ames', { it: 'candy' }); o.degil = G.magR('ames'); const r0 = Math.random; Math.random = () => 0.01; const y = git('meet', 'devereux'); o.randevu = [y && y.k, !!G.meet, G.meet && G.meet.who[0]]; G.meetClear(); git('gossip', 'hammond'); o.dedi = Object.keys(G.mags.m).some(id => G.mags.m[id].gk); Math.random = () => 0.99; const n = git('threat', 'latch'); Math.random = r0; o.tehdit = [n.k, G.magR('latch')];
        const t = G.world.towns.find(q => G.visited.has(q.id) && !q.ghost) || G.world.towns[0]; G.visited.add(t.id); const q = G.residents(t).find(q => !q.dead && q.occ !== 'baby'); G.mem(q).op = 30; const F = G.mailFolk(5); o.tanidik = F.some(f => f.r === q); const c = { r: q.id, n: q.name, t: t.id }; G.mailSend('cash', c, false, { a: 10 }); G.clock += 3000; G.mailTick(); o.yakin = G.mem(q).op; o.tesekkur = G.mail.in.some(e => e.k === 'f_thanks'); return o;
      });
      t.eq(r.ucret, 35, 'telgraf ücreti'); t.ok(r.tekrar && r.cevap && r.sevdi >= 18 && r.degil < 10, 'cevap ve hediye', r); t.eq(r.randevu, ['a_meet', true, 'devereux'], 'görüşme'); t.ok(r.dedi && r.tehdit[0] === 'a_threat' && r.tehdit[1] < 45, 'dedikodu, tehdit', r); t.ok(r.tanidik && r.yakin > 50 && r.tesekkur, 'tanıdık', r);
    });

    await t.step('katalogdan ısmarlanan eşya paketle gelir; postane, bakkal ve ev; ekranlar açılır', async () => {
      const r = await p.evaluate(() => {
        const o = {}, P = G.player, W = G.world; G.mail.in = []; P.money = 50; const n = P.count('binoculars'); G.catOrder('binoculars'); o.para = P.money < 50; o.yolda = G.mailWaiting().length; G.clock += 5 * 1440; const e = G.mailWaiting()[0]; o.geldi = e && e.k; e.st = 1; G.mailAct(e, G.mailView(e).acts[0]); o.esya = P.count('binoculars') - n;
        const post = W.buildings.find(b => b.type === 'post'), gen = W.buildings.find(b => b.type === 'general' && !G.bizTown(b.town).buildings.some(q => q.type === 'post')), gen2 = G.bizTown(post.town).buildings.find(b => b.type === 'general'); o.yer = [G.mailAt(post), gen ? G.mailAt(gen) : true, gen2 ? G.mailAt(gen2) : false]; e.st = 2; G.mailPut('f_news', { n: 'Bob', q: 1 }, { delay: -5 }); o.satir = UI.postItems(post).length; G.mailHome(); o.ev = [G.mailWaiting().length, G.mailUnread().length];
        UI.openPost(post); const A = document.querySelector('.panel.post'); o.pencere = A.textContent.includes('Martha Quill') && A.textContent.includes('Hatch'); UI.closeAll(); UI.openMag('quill', true); o.kart = !!document.querySelector('.mg-card img'); UI.closeAll(); UI.openCatalog(); o.katalog = document.querySelectorAll('.panel.post .p-item').length; UI.closeAll(); UI.openJournal('posta'); o.gunluk = !!document.querySelector('[data-mail]') && document.querySelectorAll('.mg-list .mg-card').length > 3; UI.closeAll(); return o;
      });
      t.ok(r.para && r.yolda === 0 && r.geldi === 'p_order' && r.esya === 1, 'katalog', r); t.eq(r.yer, [true, true, false], 'postanın yeri'); t.eq([r.satir, r.ev], [2, [0, 1]], 'alma'); t.ok(r.pencere && r.kart && r.katalog > 12 && r.gunluk, 'ekranlar', r);
    });

    await t.step('kasabada telgrafı çırak koşturup getirir, kâğıt açılır', async () => {
      await p.evaluate(() => { UI.closeAll(); const W = G.world, t = W.towns.find(q => q.id === 'harlow'); G.mail.in = []; G.player.x = t.spawn.x; G.player.y = t.spawn.y; G.law.level = 0; G.player.dismount && G.player.riding && G.player.dismount(true); });
      await t.sleep(2500); await p.evaluate(() => { UI.closeAll(); G.mailPut('s_telwrong', {}, { delay: -1 }); });
      let ok = false, gor = false; for (let i = 0; i < 80 && !ok; i++) { await t.sleep(400); const q = await p.evaluate(() => [!!document.querySelector('.ml-paper.tel'), !!(G._post && G._post.e)]); ok = q[0]; gor = gor || q[1]; }
      t.ok(gor, 'çırak göründü'); t.ok(ok, 'telgraf açıldı', await p.evaluate(() => JSON.stringify([G.mail.in.map(e => [e.k, e.st, e.told]), G._post && Math.round(dist(G._post.e.x, G._post.e.y, G.player.x, G.player.y)), G.taleQuiet()]))); await p.evaluate(() => UI.closeAll());
    });

    await t.step('kayıtta kalır; postadan önceki kayıt boş kutuyla açılır, bozuk kayıt oyunu düşürmez', async () => {
      const r = await p.evaluate(() => {
        const o = {}; G.mail.in = []; G.mailPut('m_brag', { m: 'voss' }, { delay: 10 }); G.magS('voss').r = 33; G.dealTruce('thorne', 1); G.meetSet({ k: 'one', who: ['voss'] }); const d = JSON.parse(JSON.stringify(G.saveMail())); G.loadMail(null); o.bos = [G.mail.in.length, G.meet, G.magR('voss')]; G.loadMail(d); o.geri = [G.mail.in.length, G.meet && G.meet.who[0], G.magR('voss'), G.truceOn('thorne')]; G.loadMail({ mail: { in: [null, { k: 'yok', at: 1 }], out: 'x' }, mags: { m: { yok: {} }, d: { jv: 3 } }, meet: { who: 'a' } }); o.bozuk = [G.mail.in.length, Object.keys(G.mags.m).length, G.meet]; G.mailDaily(); G.mailTick(); return o;
      });
      t.eq(r.bos, [0, null, 0], 'eski kayıt'); t.eq(r.geri, [1, 'voss', 33, true], 'geri gelir'); t.eq(r.bozuk, [0, 0, null], 'bozuk kayıt');
    });
  },
};
