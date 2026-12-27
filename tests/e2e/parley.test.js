'use strict';
/* Toplantılar (js/parley.js): baş başa pazarlık, Baronlar Masası, anlaşmaların etkisi */
module.exports = {
  name: 'Toplantılar ve Baronlar Masası',
  timeout: 120000,
  async run(t) {
    const p = await t.newGame();
    await p.evaluate(() => {
      UI.closeAll(); G.godMode = true; window.__taleFast = 1; window.kur = (k, who) => { UI.closeAll(); G.player.money = 6000; G.bank = 0; G.law.level = 0; G.meet = null; for (const id of who) G.magS(id).met = 1; if (!G.meetSet({ k, who })) return null; const b = G.meetB(), T = G.meetTable(b); G.meet.at = G.clock + 5; G.player.x = T.cx - 30; G.player.y = T.cy + 20; G.insideB = b; G.meetSpawn(G.meet, b); return G.meet; };
      // sec(etiketler): hangi seçenek; boşsa rastgele
      window.oyna = (sec) => { let c = 0; while (G.tk && c++ < 900) { if (G.tk.ask) { const L = G.tk.ask, a = sec ? sec(L) : L[Math.floor(Math.random() * L.length)]; (a || L[L.length - 1]).fn(); } UI.closeAll(); G.taleTalkTick(0.4); } return c; }; window.sabit = (v, f) => { const r = Math.random; Math.random = () => v; try { return f(); } finally { Math.random = r; } };
    });

    await t.step('yüz toplantı rastgele cevaplarla iki dilde takılmadan biter', async () => {
      const r = await p.evaluate(() => {
        const o = { hata: [], n: 0, soz: new Set() }, S = UI.subtitle, L0 = I18N.lang; UI.subtitle = function (w, s) { o.soz.add(s); if (/undefined|NaN|\[object|\{\d|\{[^}]*\|/.test(w + s)) o.hata.push(w + s); return S.apply(this, arguments); };
        try { G.firm.xp = 5000; G.tycoon.oil.f[0].own = 'p'; [1, 2, 3, 4].forEach((i, k) => { G.tycoon.oil.f[i].own = k + 1; }); G.secDirty(); let q = 0; for (const id in MAGNATES) for (const rr of [-40, 10, 70]) { I18N.setLang(q++ % 2 ? 'en' : 'tr'); if (!G.magOn(id)) continue; G.magS(id).r = rr; if (!kur('one', [id]) || !G.meetSit()) { o.hata.push('kurulamadı ' + id); continue; } if (oyna() > 890 || G.meet || G.player.sitAt) o.hata.push('bitmedi ' + id); o.n++; } for (let i = 0; i < 40; i++) { I18N.setLang(i % 2 ? 'en' : 'tr'); const W = G.tableGuests(); if (!kur('table', W) || !G.meetSit()) { o.hata.push('masa'); continue; } if (oyna() > 890 || G.meet) o.hata.push('masa bitmedi'); o.n++; } } catch (e) { o.hata.push(e.stack.slice(0, 300)); }
        UI.subtitle = S; I18N.setLang(L0); o.hata = [...new Set(o.hata)].slice(0, 5); o.soz = o.soz.size; return o;
      });
      t.eq(r.hata, [], 'hatasız'); t.ok(r.n > 65 && r.soz > 420, 'toplantı sayısı ve söz çeşidi', r);
    });

    await t.step('pazarlık huya bağlı: doğru yaklaşım ve iyi ilişki işe yarar, yanlışı sabrı tüketir', async () => {
      const r = await p.evaluate(() => {
        const oran = (id, w, rr) => { G.magS(id).r = rr; let n = 0; for (let i = 0; i < 400; i++) if (G.parScore({ id, mood: clamp(46 + rr * 0.45, 6, 94) }, w, 4) >= 60) n++; return n / 400; }, o = {}; G.firm.xp = 0; G.honor = 0;
        o.gurur = [oran('thorne', 'ov', 20), oran('thorne', 'sert', 20)]; o.hesap = [oran('voss', 'hes', 20), oran('voss', 'ov', 20)]; o.dost = [oran('tull', 'dost', 60), oran('tull', 'dost', -40)]; return o;
      });
      t.ok(r.gurur[0] > r.gurur[1] + 0.3 && r.hesap[0] > r.hesap[1] + 0.3 && r.dost[0] > r.dost[1] + 0.3, 'huy ve ilişki', r);
    });

    await t.step('masaya oturma: seçenek çıkar, oturunca Kalk kutusu yok; konuşarak ucuza saha alınır', async () => {
      const r = await p.evaluate(() => {
        const o = {}; G.tycoon.oil.f[1].own = 2; G.tycoon.oil.f[1].w = [{ s: 'ok' }]; Object.defineProperty(G, 'year', { configurable: true, get: () => 1905 }); G.secDirty(); G.magS('tull').r = 80; const M = kur('one', ['tull']); const L = []; G.meetScan((x, y, l, a) => L.push([l, a[0].n])); o.sec = L[0]; o.oturan = M.L[0].state; const pr0 = G.oilOfferPrice(1); G.meetSit(); o.kalk = UI.curInteract; const s = G.findInteract ? G.findInteract() : null; o.kutu = s && s.label; const m0 = G.player.money;
        sabit(0.5, () => oyna((A) => A.find(a => a.o.k === 'buy' && !G._al) ? (G._al = 1, A.find(a => a.o.k === 'buy')) : A.find(a => a.o.k === 'dost') || A.find(a => a.o.k === 'ok') || A.find(a => a.o.k === 'bye') || A[0])); o.saha = G.tycoon.oil.f[1].own; o.odenen = m0 - G.player.money; o.tam = pr0; o.kac = G.magS('tull').no; return o;
      });
      t.eq(r.sec, ['Ambrose Tull', 'Masaya Otur'], 'masa'); t.eq([r.oturan, r.saha, r.kac >= 1], ['sit', 'p', true], 'oturdu ve aldı'); t.ok(r.odenen > 0 && r.odenen < r.tam * 0.9, 'ucuza', r); t.ok(r.kutu !== 'Oturuyorsun', 'kalk kutusu yok', r);
    });

    await t.step('anlaşmalar ekonomiye işler: fiyat anlaşması, ucuz mal, sakin pazar; ateşkes misillemeyi durdurur, bozan güvenini yitirir', async () => {
      const r = await p.evaluate(() => {
        const o = {}, D = G.dealD(); Object.assign(D, { truce: {}, pact: {}, calm: 0, supply: 0, gov: 0 }); const g = Object.keys(GOODS)[0]; const a = [G.secIncMul('saloon'), G.secGoodsMul(g), G.oilSell(), G.dealCalm('saloon'), G.influence()]; G.dealPact('icki'); G.dealPact('petrol'); G.dealSupply(); D.gov = G.day + 5; const b = [G.secIncMul('saloon'), G.secGoodsMul(g), G.oilSell(), G.dealCalm('saloon'), G.influence()]; o.oran = [b[0] / a[0], b[1] / a[1], b[2] / a[2]].map(v => Math.round(v * 100) / 100); o.sakin = [a[3], b[3]]; o.nufuz = b[4] >= a[4];
        G.tycoon.oil.f[2].own = 3; G.tycoon.oil.f[2].w = [{ s: 'ok' }]; const id = G.magOil(3); G.magS(id).r = 10; G.dealTruce(id); G.sabD().rev = [{ d: G.day, c: 3, sure: 1 }]; G.tycoon.oil.f[0].own = 'p'; G.tycoon.oil.f[0].w = [{ s: 'ok' }]; const n = G.sabPlants().filter(q => q.own === 'p').length; G.sabRevenge(); o.korundu = G.sabPlants().filter(q => q.own === 'p').length === n; G.magHurt(id, true); o.bozdu = [G.truceOn(id), G.magR(id)]; return o;
      });
      t.eq(r.oran, [1.08, 0.92, 1.1], 'çarpanlar'); t.eq(r.sakin, [false, true], 'fiyat savaşı yok'); t.ok(r.nufuz && r.korundu && !r.bozdu[0] && r.bozdu[1] < -40, 'ateşkes', r);
    });

    await t.step('silahı dolu bir kasabalıyla konuşma kutusu çıkar (patron işareti şarjörle karışmaz); masadaki patronun ayrı kutusu yok', async () => {
      const r = await p.evaluate(() => {
        G.meet = null; G.insideB = null; UI.closeAll(); const T = G.world.towns.find(q => q.id === 'harlow'), P = G.player; P.x = T.spawn.x; P.y = T.spawn.y; const yap = (o) => { const e = Object.assign(new NPC(P.x + 9, P.y + 4, 'town', { state: 'static' }), o); G.addEnt(e); const L = [], f = G.findInteraction(); const ad = f && f.actions.map(a => a.n).join('|'); e.remove = true; G.ents = G.ents.filter(q => q !== e); return ad || ''; };
        return [yap({ mag: 6 }), yap({ mag: 6, patron: 'voss' })];
      });
      t.ok(r[0].length > 2 && r[0] !== r[1], 'konuşma', r);
    });

    await t.step('randevu: zamanı gelince patron masada bekler, gidilmezse küser ve yazar; iptal edilebilir', async () => {
      const r = await p.evaluate(() => {
        const o = {}; G.meet = null; G.mail.in = []; G.magS('ames').r = 20; G.magS('ames').met = 1; G.meetSet({ k: 'one', who: ['ames'] }); o.gelecek = G.meet.at > G.clock; o.ikinci = G.meetSet({ k: 'one', who: ['ames'] }); const b = G.meetB(); G.player.x = b.door.x; G.player.y = b.door.y + 20; G.clock = G.meet.at - 20; G.meetTick(); o.bekler = !!G.meet.L && G.meet.L.length; G.player.x += 9000; G.clock = G.meet.at + 200; G.meetTick(); o.kacti = [G.meet, G.mail.in.some(e => e.k === 'm_wait'), G.magR('ames') < 20]; G.meetSet({ k: 'one', who: ['ames'] }); G.meetDrop(); o.iptal = G.meet; return o;
      });
      t.eq([r.gelecek, r.ikinci, r.bekler], [true, false, 1], 'randevu'); t.eq(r.kacti, [null, true, true], 'kaçırılan'); t.eq(r.iptal, null, 'iptal');
    });

    await t.step('Baronlar Masası: çoğunluk önergeyi geçirir, oyuna göre yakınlık değişir, parası ödenir; ölen patronun yeri dağılır', async () => {
      const r = await p.evaluate(() => {
        const o = {}, who = ['holt', 'ames', 'devereux']; for (const id of who) G.magS(id).r = 0; const M = kur('table', who); G.meetSit(); M.S.L = ['okul', 'ates']; M.S.i = 1; M.S.V = [true, false, false]; const m0 = G.player.money + G.bank; G.tabVote(M, 'okul', 1); o.berabere = [G.player.money + G.bank - m0, G.magR('holt') > 0, G.magR('ames') < 0]; M.S.V = [true, true, false]; const h = G.honor; G.tabVote(M, 'okul', 1); o.gecti = [G.honor > h, G.player.money + G.bank - m0]; M.S.V = [true, true, true]; G.tabVote(M, 'ates', 0); o.ates = who.every(id => G.truceOn(id)); G.taleTalkEnd(false); o.bitti = [G.meet, !!G.player.sitAt];
        o.onerge = Object.keys(MOTIONS).every(k => { const D = MOTIONS[k]; return MOT_SAY[k]({ m: 1 }).x[0] && MOT_SAY[k]({ m: 1 }).y.length > 2 && D.ap({ who }) && (!D.no || D.no()); }); const L = G.magList().length, ra = G.magR('ames'); G.magDied({ patron: 'holt', x: 0, y: 0 }); o.olum = [G.magOn('holt'), G.magList().length === L - 1, G.magR('ames') < ra - 5]; return o;
      });
      t.eq(r.berabere, [0, true, true], 'geçmeyen önergenin parası döner'); t.eq(r.gecti, [true, -60], 'geçen önerge'); t.ok(r.ates && r.onerge && r.bitti[0] === null && !r.bitti[1], 'masa', r); t.eq(r.olum, [false, true, true], 'ölen patron');
    });
  },
};
