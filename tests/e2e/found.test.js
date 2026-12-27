'use strict';
/* Sıfırdan kasaba kurma (js/found.js) */
module.exports = {
  name: 'Kasaba kurma',
  async run(t) {
    const p = await t.newGame({});
    await p.evaluate(() => {
      G.godMode = true; UI.closeAll(); window.Q = (x) => JSON.parse(JSON.stringify(x));
      window.sakin = () => { UI.feed = () => {}; for (const k of ['fndEvents']) G['_' + k] = G[k]; G.fndEvents = () => {}; };   // rastgele olaylar ayrı adımda
      window.gun = (n) => { for (let k = 0; k < n; k++) G.advanceClock(1440); UI.closeAll(); };
      window.ozet = () => Q([G.fnd.p.length, G.fndT.buildings.map(b => [b.id, b.dkey, b.type, b.x, b.y, !!b.fw, !!b.shut]), G.fndT.gates, G.world.roads.length, G.residents(G.fndT).map(r => r.id + r.name + (r.home && r.home.id)).sort(), G.fnd.site.map(s => [s.ty, s.w])]);
    });

    await t.step('berat tapu dairesinden alınır; kötü yerde neden söylenir', async () => {
      const r = await p.evaluate(() => {
        const o = {}, P = G.player; P.money = 100; o.az = G.fndCharter(); P.money = 6000; o.satir = UI.fndLandRow().length; o.al = G.fndCharter(); o.para = P.money; o.sonra = UI.fndLandRow().length;
        const H = G.world.towns.find(q => q.id === 'harlow'), c = (x, y) => G.fndCheck(x, y).why; o.yakin = c((H.cx >> 4) + 90, H.cy >> 4); o.kiyi = c(20, 20); let ray = ''; for (const L of G.world.rails) for (const q of L.pts || L) { const w = c(q[0] >> 4, q[1] >> 4); if (/Demiryolu/.test(w)) { ray = w; break; } } o.ray = ray;
        const K = G.gangCamps()[0]; o.haydut = c(K.tx + 34, K.ty); let su = ''; for (let y = 100; y < WH - 100 && !su; y += 60) for (let x = 100; x < WW - 100; x += 60) { const w = c(x, y); if (/sulak/.test(w)) { su = w; break; } } o.su = su; return o;
      });
      t.eq([r.az, r.satir, r.al, r.para, r.sonra], [false, 1, true, 5800, 0], 'berat'); t.ok(/Harlow çok yakın/.test(r.yakin), 'kasaba yakını ' + r.yakin); t.ok(/kıyı/.test(r.kiyi), 'harita kıyısı'); t.ok(/Demiryolu/.test(r.ray), 'ray'); t.ok(/haydut|zaten|kaya/.test(r.haydut), 'haydut kampı ' + r.haydut); t.ok(r.su, 'sulak zemin');
    });

    await t.step('kamptan kurulur: cadde, yola bağlantı, kuyu, pano, kurucular; kurucu başkandır', async () => {
      const r = await p.evaluate(() => {
        const o = {}, P = G.player, W = G.world, n0 = W.towns.length, y0 = W.roads.length; sakin(); P.x = 1430 * TS; P.y = 1000 * TS; G.camp = new Camp(P.x, P.y); G.addEnt(G.camp); o.kamp = G.fndCampActs(G.camp).map(a => a.n);
        UI.openFndPlan(); const m = UI.top(); o.plan = m.items.filter(i => i.label).map(i => i.label); const go = m.items.find(i => i.focusKey === 'go'); o.bas = !go.disabled; UI.closeAll();
        const c = G.fndBest(P.x, P.y, 0), m0 = P.money; o.kur = G.fndStart(c, 'Hopewell'); const T = G.fndT, F = G.fnd; G.mayRec(T).n = 9999; o.kasaba = [W.towns.length - n0, W.roads.length - y0, T.n, T.sz, G.fndPop() >= 4, T.buildings.length, F.ob.filter(q => q[1] === O.WELL).length, F.ob.filter(q => q[1] === O.BOARD).length]; o.odendi = m0 > P.money; o.yol = NAV ? 1 : 0;
        const end = W.roads[W.roads.length - 1].pts; const L = end[end.length - 1]; o.bagli = W.roads.slice(0, -1).some(R => R.pts.some(q => dist2(q[0], q[1], L[0], L[1]) < 40 * 40)); o.town = W.townAt(T.cx, T.cy) === T; o.gez = G.visited.has('fnd1'); o.bas2 = G.mayMe(T); o.tier = G.devTierName(T); o.haber = G.devStory(G.dev.log[G.dev.log.length - 1]).s; o.sakin = G.residents(T).every(q => q.home && q.name && q.a0 !== undefined); return o;
      });
      t.eq(r.kamp, ['Kasaba Kur'], 'kamp eylemi'); t.eq(r.plan, ['Adı', 'Adını Kendim Yazayım', 'Cadde Yönü', 'Temeli At'], 'plan ekranı'); t.ok(r.bas, 'temel atılabilir'); t.ok(r.kur, 'kuruldu'); t.eq(r.kasaba, [1, 1, 'Hopewell', 's', true, 1, 1, 1], 'kasaba'); t.ok(r.odendi, 'masraf'); t.ok(r.bagli, 'yol var olan yola bağlandı'); t.ok(r.town && r.gez, 'haritada'); t.ok(r.bas2, 'kurucu başkan'); t.eq(r.tier, 'Köy', 'basamak'); t.ok(/Hopewell/.test(r.haber), 'haber'); t.ok(r.sakin, 'sakinler');
    });

    await t.step('yapı elle gösterilir, kalfa yer bulur, şantiyede çalışılır; bitince açılır, esnaf gelir', async () => {
      const r = await p.evaluate(async () => {
        const o = {}, P = G.player, T = G.fndT, F = G.fnd; P.x = T.spawn.x; P.y = T.spawn.y; G.curTown = T.id; G.fndPlace('general'); const q = G.fndPl; let ok = 0; for (const s of T.streetPts) { for (const a of [-Math.PI / 2, Math.PI / 2]) { P.x = s.x; P.y = s.y; P.ang = a; q.t = 0; q.x = null; G.fndGhost(); if (q.sp) { ok = 1; break; } } if (ok) break; }
        o.hayalet = [!!ok, !!G.homePreview, G.homePreview && !G.homePreview.bad]; const A = []; G.fndScan((x, y, n, a) => A.push([n, a.map(z => z.n)])); o.dugme = A[0]; const x0 = q.sp ? q.sp.x : 0, y0 = q.sp ? q.sp.y : 0; G.fndPlaceOk(); o.santiye = [F.site.length, F.site[1] && [F.site[1].ty, F.site[1].x === x0, F.site[1].y === y0], G.homePreview]; const s = F.site[1], W = G.world; o.malzeme = W.obj[(s.y + 2) * WW + s.x + 1] === O.CRATE;
        o.ustune = !G.devSpot(T, 'house', null, { x: s.x + 1, y: s.y + 1 }); o.uzak = !G.devSpot(T, 'house', null, { x: T.x - 20, y: T.y - 20, r: 3 }); P.energy = 100; const h0 = G.clock; G.dailyTalk = {}; G.fndToil(s); G.fndToil(s); G.fndToil(s); o.calis = [s.w, Math.round((G.clock - h0) / 60)]; o.kalfa = !!G.fndBuild('house'); G.fndBuild('saloon'); o.az = [G.fndBuild('bank'), G.fndWhy('bank')];
        gun(2); const b = T.buildings.find(q => q.type === 'general'); o.iskele = b ? [!!b.fw || G.isOpen(b) !== undefined, b.shut === undefined || b.shut] : null; gun(5); const g = T.buildings.find(q => q.type === 'general'); o.bitti = [!g.fw, !g.shut, !g.wip, F.site.length < 3]; gun(4); o.esnaf = F.p.filter(p => p.w).map(p => G.bByKey(p.w).type).sort(); o.kira = G.fndIncome() > 0; o.odenen = F.paid[g.dkey] > 0; return o;
      });
      t.eq(r.hayalet, [true, true, true], 'hayalet yapı'); t.eq(r.dugme, ['Genel Mağaza', ['Buraya Kur', 'Vazgeç']], 'düğmeler'); t.eq(r.santiye[1], ['general', true, true], 'gösterilen yerde'); t.eq(r.santiye[2], null, 'önizleme kalktı'); t.ok(r.malzeme, 'şantiye malzemesi'); t.ok(r.ustune && r.uzak, 'şantiyenin üstüne ve kasabanın dışına yapı olmaz'); t.eq(r.calis, [1, 4], 'günde iki kez çalışma'); t.ok(r.kalfa, 'kalfa'); t.eq(r.az[0], null, 'banka için nüfus az'); t.ok(/En az 24/.test(r.az[1]), r.az[1]); t.eq(r.bitti, [true, true, true, true], 'bitti'); t.ok(r.esnaf.includes('general'), 'esnaf geldi ' + r.esnaf); t.ok(r.kira && r.odenen, 'kira');
    });

    await t.step('ihtiyaç karşılanınca halk çoğalır, basamak yükselir; eksik olanı kasabalı söyler', async () => {
      const r = await p.evaluate(() => {
        const o = {}, T = G.fndT, F = G.fnd; G.player.money = 20000; o.ses0 = G.fndVoices().map(v => v[2]); const n0 = G.fndPop(); for (const ty of ['house', 'house', 'house', 'doctor', 'stable']) G.fndBuild(ty); gun(10); o.imar = ['well', 'street', 'lamp'].map(k => [k, G.fndImarWhy(k) || G.fndImar(k)]); for (const ty of ['house', 'house', 'house', 'sheriff', 'church', 'butcher']) G.fndBuild(ty); G.fndImar('street'); gun(12);
        o.nufus = [n0, G.fndPop()]; o.tier = G.devOf(T).tier; o.aile = new Set(F.p.map(p => p.f)).size > 6; o.iht = G.fndNeeds().map(q => q[0]); o.sok = F.st.length; o.kuyu = F.ob.filter(q => q[1] === O.WELL).length; o.devpop = G.devPop(T) === G.fndPop(T); o.cadir = F.ob.some(q => q[1] === O.TENT); o.mek = G.mail.in.some(e => e.k === 'f_gov');
        const R = G.mayRec(T); o.moral = R.a > 45; const ev = T.buildings.filter(b => b.type === 'house'); const doluluk = ev.map(b => F.p.filter(p => p.h === b.dkey).length); o.dolu = Math.max(...doluluk) <= 7; UI.openFnd(); o.menu = UI.top().items.filter(i => i.label).map(i => i.label); UI.openFndBuild(); o.yapi = UI.top().items.filter(i => i.label).length; UI.closeAll();
        // susuz, yiyeceksiz: moral düşer, giden olur
        const ob = F.ob, H = G.fndHas; F.ob = []; F.wat = null; G.fndHas = () => false; G.fndBeds = () => 1; gun(20); o.kotu = [Math.round(R.a), G.fndPop()]; F.ob = ob; delete G.fndBeds; Object.assign(G, { fndHas: H, fndBeds: Object.getOwnPropertyDescriptor(FoundSystems, 'fndBeds').value }); return o;
      });
      t.ok(r.nufus[1] >= 20 && r.nufus[1] > r.nufus[0], 'nüfus arttı ' + r.nufus); t.ok(r.tier >= 1, 'basamak ' + r.tier); t.ok(r.aile, 'aileler'); t.eq(r.imar.map(q => q[1]), [true, true, true], 'altyapı'); t.eq(r.sok, 2, 'yan sokak'); t.eq(r.kuyu, 2, 'kuyu'); t.ok(r.devpop, 'nüfus kaydı'); t.ok(!r.cadir, 'çadırlar kalktı'); t.ok(r.mek, 'bölge idaresinin mektubu'); t.ok(r.moral, 'moral'); t.ok(r.dolu, 'evler taşmaz'); t.ok(r.menu.includes('Yapı Kur') && r.menu.includes('Belediye'), 'defter ' + r.menu.join()); t.ok(r.yapi > 15, 'yapı listesi'); t.ok(r.kotu[0] < 40 && r.kotu[1] < r.nufus[1], 'bakımsız kasaba boşalır ' + r.kotu);
    });

    await t.step('mektupla gelen esnaf, dükkânı devralma, çeteden yerleşen, ad değiştirme', async () => {
      const r = await p.evaluate(() => {
        const o = {}, T = G.fndT, F = G.fnd, P = G.player; G.fndImar('street'); const e = G.mailPut('f_ask', { t: 'fnd1', ty: 'barber', n: 'Ida Quinn', s: 'f', q: 1 }, { delay: -1 }), A = LETTERS.f_ask.acts(e.c); o.yazi = LETTERS.f_ask.x(e.c)[0]; const m0 = P.money; o.can = A[0].can(); A[0].go(); o.bedava = P.money === m0; o.site = F.site.some(s => s.ty === 'barber'); gun(8); const b = T.buildings.find(b => b.type === 'barber'), k = b && F.p.find(p => p.w === b.dkey); o.gelen = [k && k.n, G.residents(T).some(r => r.name === 'Ida Quinn' && r.work === b && r.sex === 'f')];
        const g = T.buildings.find(b => b.type === 'general'), pr = G.fndTakeP(g), m1 = P.money, n0 = G.biz.length; o.al = G.fndTake(g); o.dev = [G.biz.length - n0, Math.round(m1 - P.money) === pr, F.p.some(p => p.w === g.dkey), !!G.bizOf(g)];
        G.gang.mem = null; G.gangOwn('Toz'); G.gang.own.crew.push(G.gangMate({ name: 'Buck Garrett' })); G.fndBuild('house'); gun(4); o.yer = G.fndFree() >= 1; if (!o.yer) F.p.splice(-3); o.cete = G.fndCrewIn(G.gang.own.crew[0]); o.cete2 = [G.gang.own.crew.length, G.residents(T).some(r => r.name === 'Buck Garrett')];
        G.fndRename('Two Wells'); o.ad = [T.n, F.n, G.bizTown('fnd1').n]; o.gov = LETTERS.f_gov.acts({ v: 120 }).length; return o;
      });
      t.ok(/Berber/.test(r.yazi), 'mektup'); t.eq([r.can, r.bedava, r.site], [true, true, true], 'kendi parasıyla'); t.eq(r.gelen, ['Ida Quinn', true], 'mektubu yazan geldi'); t.ok(r.al, 'devralındı'); t.eq(r.dev, [1, true, false, true], 'devralma'); t.ok(r.cete, 'çeteden yerleşti'); t.eq(r.cete2, [0, true], 'kasabalı oldu'); t.eq(r.ad, ['Two Wells', 'Two Wells', 'Two Wells'], 'ad');
    });

    await t.step('baskın: kasabadayken haydutlar gelir, uzaktayken kasa soyulur; seçim başlar', async () => {
      const r = await p.evaluate(() => {
        const o = {}, T = G.fndT, F = G.fnd, P = G.player, R = G.mayRec(T); G.gang.own = null; P.x = T.spawn.x; P.y = T.spawn.y; G.curTown = T.id; G.insideB = null; const n0 = G.ents.filter(e => e.role === 'bandit').length; G.fndRaid(true, R); const L = G.ents.filter(e => e.role === 'bandit' && e.hostile); o.gelen = L.length - n0; o.kasabada = L.slice(-1).every(e => G.world.townAt(e.x, e.y, 12) === T); for (const e of L) e.remove = true;
        P.x = 1597 * TS; P.y = 1229 * TS; G.curTown = 'harlow'; const M = Math.random; R.c = 200; R.l = 0; Math.random = () => 0.999; G.fndRaid(false, R); o.soygun = R.c < 200; Math.random = () => 0.001; const c1 = R.c; G.fndRaid(true, R); o.puskurt = R.c === c1; Math.random = M; G.fndEvents = G._fndEvents; for (let k = 0; k < 40; k++) G.fndEvents(60, 20);
        while (G.fndPop() < FND.ELECT + 2) G.fndFamily({ k: 'fam' }); G.fndRefresh(); R.n = G.day + 1; R.el = null; G.may.day = G.day - 1; G.mayDaily(); o.secim = [!!R.el, R.el && R.el.L.some(c => c.me), R.el && R.el.L.length]; R.el = null; R.n = G.day + 30; return o;
      });
      t.ok(r.gelen >= 2, 'baskıncılar ' + r.gelen); t.ok(r.kasabada, 'kapıdan girer'); t.ok(r.soygun, 'kasa soyuldu'); t.ok(r.puskurt, 'püskürtüldü'); t.eq(r.secim, [true, true, 2], 'seçim ve rakip');
    });

    await t.step('kayıt: binalar, sokaklar, halk, şantiyeler aynı gelir; başka haritada korunur ya da masraf döner', async () => {
      const r = await p.evaluate(async () => {
        const o = {}, W0 = G.world; G.fndBuild('house'); G.fndBuild('smith'); gun(1); const uy = [], w0 = console.warn; console.warn = (...a) => uy.push(a.join(' ')); const a = ozet(), st = Q(G.fnd.st), para = G.fnd.sp; G.saveGame(true); await G.loadGame(G.slot, 'auto'); UI.closeAll(); const b = ozet(); o.ayni = JSON.stringify(a) === JSON.stringify(b); if (!o.ayni) o.fark = a.map((v, i) => JSON.stringify(v) === JSON.stringify(b[i]) ? '' : JSON.stringify(v).slice(0, 200) + ' | ' + JSON.stringify(b[i]).slice(0, 200)); o.yeni = G.world !== W0; o.uy = uy.slice();
        o.sokak = G.fnd.st.length === st.length; const s = st[0][6], i = Math.floor(s[1]) * WW + Math.floor(s[0]); o.karo = [T.ROAD, T.GRAVEL, T.COBBLE].includes(G.world.tile[i]); sakin();
        // başka bir harita: yer uygun, kasaba kalır
        const d = JSON.parse(JSON.stringify({ fnd: G.saveFnd(), dev: G.saveDev() })); const F2 = d.fnd; F2.map = 'baska'; const W = G.world; W.towns.splice(W.towns.indexOf(G.fndT), 1); W.roads.pop(); const chk = G.fndCheck; G.fndCheck = () => ({ why: '' }); G.loadFnd(F2, d); o.kaldi = [!!G.fndT, G.fnd.map === W._mapId]; W.towns.splice(W.towns.indexOf(G.fndT), 1); W.roads.pop();
        F2.map = 'baska'; G.fndCheck = () => ({ why: 'x' }); const b0 = G.bank; G.loadFnd(F2, d); o.iade = [G.fndT, Math.round(G.bank - b0) === Math.round(para) || G.bank > b0, G.fnd.ch, d.dev.ops.some(q => q[1] === 'fnd1')]; G.fndCheck = chk; console.warn = w0; return o;
      });
      t.ok(r.ayni, 'aynı kasaba ' + (r.fark || '')); t.ok(r.yeni, 'dünya yeniden kuruldu'); t.eq(r.uy.filter(s => /farklı|uyuşmuyor|kurulamadı/.test(s)), [], 'uyarı yok'); t.ok(r.sokak && r.karo, 'sokaklar'); t.eq(r.kaldi, [true, true], 'harita değişse de kalır'); t.eq(r.iade, [null, true, 1, false], 'olmazsa masraf döner');
    });
  },
};
