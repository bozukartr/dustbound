'use strict';
/* Çeteler (js/gang.js): haber, deneme işi, üyelik, reislik, ihbar; kendi çeten, adamlar, işler, pay, sadakat, baskın */
module.exports = {
  name: 'Çeteler',
  timeout: 120000,
  async run(t) {
    const p = await t.newGame();
    await p.evaluate(() => {
      UI.closeAll(); G.godMode = true; window.__taleFast = 1; G.player.money = 5000; G.honor = 0;
      window.oyna = (sec) => { let c = 0; while (G.tk && c++ < 200) { if (G.tk.ask) { const L = G.tk.ask; (sec(L) || L[L.length - 1]).fn(); } UI.closeAll(); G.taleTalkTick(0.5); } return c; };
      window.K = (k) => (L) => L.find(a => a.o.k === k);
      // çetenin kampına git, kampı kur
      window.kamp = (i) => { const q = G.gangPoi(i), P = G.player; for (const e of G.ents) if (e.camp === q.pid) e.remove = true; G.ents = G.ents.filter(e => !e.remove); q.spawned = true; P.x = q.x; P.y = q.y + 60; G.insideB = null; const L = []; for (let k = 0; k < 4; k++) { const s = G.findSpawnPos(q.x, q.y, 20, 70) || [q.x + 20, q.y + 20]; const b = new NPC(s[0], s[1], 'bandit', { hostile: true, home: { x: q.x, y: q.y, r: 60 } }); b.poi = q.pid; b.camp = q.pid; G.addEnt(b); L.push(b); } G.gangSpawnCamp(q, L); return L; };
    });

    await t.step('her kampın bir çetesi ve reisi var; haber yollamadan düşman, haberden sonra kampta konuşulur', async () => {
      const r = await p.evaluate(() => {
        const o = {}; o.say = [G.gangCamps().length, GANGS.length, CAMPS.length]; o.ad = GANGS.map((g, i) => G.gangN(i)).filter(n => /Kampı$/.test(n)).length; let L = kamp(1); o.once = [L[0].hostile, L[0].role, L[0].name]; const b = G.world.buildings.find(q => q.type === 'saloon' && q.town); o.menu = UI.gangSaloon(b).length; o.yakin = G.gangNear(b).length; const m = G.player.money; G.gangAsk(1); o.sonra = [L[0].hostile, L[0].role, m - G.player.money]; o.act = G.npcActions(L[0]).map(a => a.n); o.uye = G.npcActions(L[1]).map(a => a.n); return o;
      });
      t.eq(r.say, [9, 9, 9], 'dokuz çete'); t.eq(r.ad, 0, 'adlar'); t.eq([r.once, r.sonra, r.act, r.uye], [[true, 'bandit', "Sean O'Malley"], [false, 'gang', 2], ['Konuş'], ['Konuş']], 'tavır'); t.ok(r.menu === 1 && r.yakin === 4, 'saloon', r);
    });

    await t.step('deneme işi: suç işin sayılır, reise dönünce para ve üyelik; iş aldıkça rütbe', async () => {
      const r = await p.evaluate(() => {
        const o = {}, L = kamp(1), S = G.gang; G.gangTalkLead(L[0]); oyna(K('join')); o.aday = [S.mem.g, S.mem.test, S.mem.job.k, G.gangRank()]; const J = S.mem.job; G.gangCrime('assault', 0, 0); o.bos = J.n; G.gangCrime('cartheft', 0, 0); o.bitti = J.done; const m = G.player.money; G.gangTalkLead(L[0]); oyna(K('pay')); o.uye = [S.mem.test, G.gangRank(), G.player.money - m === J.pay, S.mem.job]; G.gangTalkLead(L[0]); let c = 0; oyna((A) => A.find(a => a.o.k === 'work') || A.find(a => a.o.k === 'j0') || A.find(a => a.o.k === 'bye')); o.yeni = !!S.mem.job && !!G.gangJobText(S.mem.job); S.mem.rep = 54; S.mem.job.done = 1; G.gangTalkLead(L[0]); oyna(K('pay')); o.sag = G.gangRank(); return o;
      });
      t.eq([r.aday, r.bos, r.bitti, r.uye, r.yeni, r.sag], [[1, 1, 'cart', 0], 0, 1, [0, 1, true, null], true, 2], 'üyelik');
    });

    await t.step('bütün iş türleri: metin, hedef, haraç ve gizli paket kapıda ve tezgâhta yapılır', async () => {
      const r = await p.evaluate(() => {
        const o = { bad: [] }, S = G.gang, P = G.player, L0 = I18N.lang; for (const lang of ['tr', 'en']) { I18N.setLang(lang); for (const k in GANG_JOB) { const J = G.gangJob(k, G.gangPoi(0)); if (!J || /undefined|NaN/.test(G.gangJobText(J)) || !GANG_JOBN()[k]) o.bad.push(k); else G.gangJobGo(J); } } I18N.setLang(L0);
        const J = S.mem.job = G.gangJob('parcel', G.gangPoi(1)), b = G.bByKey(J.b[0]); P.x = b.door.x; P.y = b.door.y + 10; G.insideB = null; G.law.level = 0; const A = []; G.gangScan((x, y, l, a) => A.push(...a)); o.paket = A.map(a => a.n); const h = G.hour; G.clock += ((22 - h + 24) % 24) * 60; A[0].fn(); o.birak = J.done; const T = S.mem.job = G.gangJob('tax', G.gangPoi(1)); const R = Math.random; Math.random = () => 0.1; let n = 0; const m = P.money; for (const k of T.b) { const q = G.bByKey(k); P.x = q.door.x; P.y = q.door.y + 10; const B = []; G.gangScan((x, y, l, a) => B.push(...a)); const a = B.find(a => a.n === 'Haracı İste'); if (a) { n++; a.fn(); } } Math.random = R; o.harac = [n, T.done, P.money > m]; G.law.level = 0; return o;
      });
      t.eq([r.bad, r.paket, r.birak, r.harac], [[], ['Paketi Bırak'], 1, [2, 1, true]], 'işler');
    });

    await t.step('süren iş HUD\'da: alınınca parlar, solar, ilerleyince yeniden parlar; bitince ve bırakılınca; duraklat kartında da yazar', async () => {
      const r = await p.evaluate(async () => {
        const o = {}, S = G.gang, el = document.querySelector('#hud-job'), T = () => { UI.hudUpdate(); return [el.classList.contains('hidden'), el.classList.contains('lit'), el.textContent]; }, sol = () => { el._t = 0; return T(); };
        UI.closeAll(); G.state = 'play'; UI.hudX = 0; const m0 = S.mem, w0 = S.own; S.mem = null; S.own = null; o.bos = T()[0]; G.player.x = G.gangPoi(1).x - 9000;
        S.mem = { g: 1, rep: 20, test: 0, job: null, d: G.day }; const J = S.mem.job = G.gangJob('tax', G.gangPoi(1)); J.u = G.day + 3; o.al = T(); o.sol = sol(); UI.hudX = 5; o.radar = T()[1]; UI.hudX = 0;
        const ad = J.b.map(k => G.bByKey(k).name.replace(G.world.towns.find(q => q.id === J.t).n + ' ', '')); o.iki = ad.every(n => o.al[2].includes(n)); J.dn = [0]; G.gangStep(J); o.bir = T(); o.kalan = o.bir[2].includes(ad[1]) && !o.bir[2].includes(ad[0]);
        J.u = G.day; o.son = sol()[2]; J.u = G.day - 1; o.gec = sol()[2]; o.kart = /Süren iş/.test(UI.pauseDossier()) && /Haraç/.test(UI.pauseDossier()); J.dn = [0, 1]; G.setWaypoint(null); G.gangStep(J); o.bitti = T(); const q = G.gangPoi(1); o.yol = [G.waypoint.x === q.x, G.waypoint.y === q.y];
        el.click(); sol(); el.click(); o.dokun = T()[1]; const Y = JSON.parse(JSON.stringify(G.saveGang())); o.kayit = Y.mem.job.done; S.mem.job = null; o.yok = T()[0]; S.mem = m0; S.own = w0; return o;
      });
      t.eq([r.bos, r.al.slice(0, 2), r.sol.slice(0, 2), r.radar, r.iki, r.bir.slice(0, 2), r.kalan], [true, [false, true], [false, false], true, true, [false, true], true], 'parlar ve solar');
      t.ok(/Haraç/.test(r.al[2]) && /3 gün/.test(r.al[2]) && /1\/2/.test(r.bir[2]) && /son gün/.test(r.son) && /gecikti/.test(r.gec), 'yazılar', r); t.ok(/İş Tamam/.test(r.bitti[2]) && /Reise dön/.test(r.bitti[2]) && r.bitti[1], 'bitti', r.bitti); t.eq([r.kart, r.yol, r.dokun, r.kayit, r.yok], [true, [true, true], true, 1, true], 'kart, yol, dokunma, kayıt');
    });

    await t.step('ödünç adam işe gelir; dost çeteye el kalkınca atılırsın ve düşman olurlar', async () => {
      const r = await p.evaluate(() => {
        const o = {}, S = G.gang, L = kamp(1); S.mem.rep = 60; S.mem.job = G.gangJob('mug', G.gangPoi(1)); G.gangTalkLead(L[0]); oyna(K('mate')); o.adam = G.guards.filter(g => g.tmp).length; o.T = G.guardT(G.guards.find(g => g.tmp)).loyal; o.maas = (() => { const m = G.player.money, b = G.bank; G.guardDaily(); return G.player.money === m && G.bank === b; })(); L[1].hurt(5, 'player', 'gun'); o.atildi = [S.mem, L[0].hostile, L[2].role, G.gangRel(1) <= -60, G.guards.filter(g => g.tmp).length]; G.law.level = 0; return o;
      });
      t.eq([r.adam, r.T, r.maas, r.atildi], [1, 1, true, [null, true, 'bandit', true, 0]], 'adam ve ihanet');
    });

    await t.step('reislik: yumruk kavgası; yenilirsen beklersin, kazanınca çete ve kampı senin olur; ihbar kampı dağıtır', async () => {
      const r = await p.evaluate(async () => {
        const o = {}, S = G.gang, bekle = (n) => new Promise(q => setTimeout(q, n)); let L = kamp(4); S.mem = { g: 4, rep: 120, test: 0, job: null, d: G.day }; G.gangFace(4); G.gangTalkLead(L[0]); oyna(K('lead')); o.kavga = [L[0].state, L[0].gduel, L[0].hostile]; G.brawlWin(L[0]); await bekle(30); o.yenildi = [S.mem.no > G.day, !!S.own]; S.mem.no = 0; L[0].state = 'idle'; G.gangDuel(L[0]); G.brawlYield(L[0]); await bekle(30); o.reis = [S.mem, S.own.n === G.gangN(4), S.own.g, S.own.crew.length, S.own.crew[0].name]; const H = G.gangHQ(); o.yer = Math.round(dist(H.x, H.y, G.gangPoi(4).x, G.gangPoi(4).y)); G.player.x = H.x; G.player.y = H.y + 10; const A = []; G.gangScan((x, y, l, a) => A.push(...a.map(q => q.n))); o.yonet = A; G.gangEnd(); o.son = S.own;
        S.mem = { g: 6, rep: 70, test: 0, job: null, d: 1 }; const m = G.player.money; o.sikayet = UI.gangSheriff().length; G.gangInform(); o.ihbar = [S.mem, G.gangRel(6), G.player.money > m, G.campCleared[G.gangPoi(6).pid] !== undefined]; return o;
      });
      t.eq([r.kavga, r.yenildi], [['fightFist', 1, false], [true, false]], 'kavga'); t.eq([r.reis, r.yer, r.yonet, r.son], [[null, true, 4, 4, 'Orrin Stagg'], 0, ['Çeteyi Yönet'], null], 'reis'); t.eq([r.sikayet, r.ihbar], [1, [null, -100, true, true]], 'ihbar');
    });

    await t.step('kendi çeten: kampta kurulur, saloondan, bağlı hayduttan ve mektupla adam gelir; kampta yaşarlar', async () => {
      const r = await p.evaluate(() => {
        const o = {}, S = G.gang, P = G.player, W = G.world; S.mem = null; S.own = null; if (G.camp) G.packCamp(); o.kampsiz = G.gangWhy(); const y = W.pois.find(q => q.kind === 'landmark' && !W.townAt(q.x, q.y, 500)); const s = G.findSpawnPos(y.x + 120, y.y + 120, 0, 200); P.x = s[0]; P.y = s[1]; G.camp = new Camp(P.x, P.y + 14); G.camp.seen = G.clock; G.addEnt(G.camp); o.kur = [G.gangWhy(), G.gangFound('Toz Süvarileri'), S.own.n]; const b = W.buildings.find(q => q.type === 'saloon' && q.town), C = G.gangCands(b); o.aday = C.length > 0 && JSON.stringify(C) === JSON.stringify(G.gangCands(b)); G.gangHire(C[0]); const e = new NPC(P.x + 20, P.y, 'bandit', { hostile: true }); G.addEnt(e); e.state = 'tied'; const R = Math.random; Math.random = () => 0.05; const a = G.gangBoundActs(e)[0]; o.bagli = [a.n, e.bound]; a.fn(); o.cozuldu = e.bound; Math.random = R; const m = G.mailPut('s_join', { q: 1, n: 'Bob Hale', sd: 5 }, { delay: -1 }); m.st = 1; G.mailAct(m, G.mailView(m).acts[0]); o.crew = S.own.crew.length; S.own.crew.push(G.gangMate()); o.dolu = [G.gangHire({ name: 'x', p: 1, tr: 'cheap', sk: 1, sex: 'm', seed: 3 }), S.own.crew.length]; G.gangTick(); G.gangTick(); const N = G.ents.filter(q => q.gc === 'own' && !q.remove); o.kampta = N.length; o.act = N.length ? G.npcActions(N[0]).map(q => q.n) : null; N[0] && G.gangNpc(N[0], 0.1, 100); return o;
      });
      t.ok(/kamp/.test(r.kampsiz), 'kampsız'); t.eq([r.bagli, r.cozuldu], [['Çeteme Katıl', true], false], 'bağlı haydut'); t.eq([r.kur, r.aday, r.crew, r.dolu, r.kampta, r.act], [['', true, 'Toz Süvarileri'], true, 3, [false, 4], 4, ['Konuş', 'Yanıma Gel', 'Çeteyi Yönet']], 'kuruluş');
    });

    await t.step('adamlar yanına gelir, işe yollanır; kendi işin payı bölünür; paylaşım sadakati değiştirir', async () => {
      const r = await p.evaluate(() => {
        const o = {}, O = G.gang.own, R = Math.random; O.crew[0].loy = 50; G.gangTake(O.crew[0]); o.yanda = [G.guards.length, O.crew[0].st, G.guards[0].crew === O.crew[0].id]; o.sans = G.gangChance([O.crew[1].id, O.crew[2].id], 'mug') > G.gangChance([O.crew[1].id], 'free'); G.gangSend([O.crew[1].id, O.crew[2].id], 'mug'); o.isde = O.crew.filter(m => m.st === 'job').length; const m0 = G.player.money, k0 = O.purse; O.out[0].d = G.day; O.out[0].p = 1; G.gangDaily(); o.dondu = [O.out.length, O.crew.filter(m => m.st === 'job').length, G.player.money > m0, O.purse > k0]; O.job = G.gangJob('horse', G.gangHQ()); G.gangCrime('horsetheft', 0, 0); G.gangCrime('horsetheft', 0, 0); const m1 = G.player.money; G.gangOwnPaid(); o.pay = [O.job, G.player.money > m1]; const loy = (pol) => { O.pol = pol; for (const m of O.crew) m.loy = 50; for (let i = 0; i < 6; i++) { O.purse = 50; O.heat = 0; Math.random = () => 0.99; G.gangDaily(); Math.random = R; } return O.crew[0].loy; }; o.sadakat = loy('they') > loy('eq') && loy('eq') > loy('me'); G.gangBack(O.crew[0]); o.geri = [G.guards.length, O.crew[0].st]; return o;
      });
      t.eq([r.yanda, r.sans, r.isde, r.dondu, r.pay, r.sadakat, r.geri], [[1, 'with', true], true, 2, [0, 0, true, true], [null, true], true, [0, 'camp']], 'yönetim');
    });

    await t.step('aç kalan ve pay alamayan kaçar, ihbar eder; adı duyulunca baskın, rakip saldırısı; kefalet, geliştirme', async () => {
      const r = await p.evaluate(() => {
        const o = {}, O = G.gang.own, R = Math.random, P = G.player; O.purse = 0; O.pol = 'me'; const a = O.crew[0].loy = 50; Math.random = () => 0.99; G.gangDaily(); o.ac = O.crew[0].loy < a; O.crew[0].loy = 5; const n = O.crew.length; Math.random = () => 0.01; O.purse = 60; O.heat = 0; G.gangDaily(); Math.random = R; o.kacti = [O.crew.length < n, O.heat > 20]; while (O.crew.length < 4) O.crew.push(G.gangMate()); for (const m of O.crew) { m.st = 'camp'; m.loy = 60; } O.heat = 80; O.purse = 100; const x = P.x; P.x += 20000; Math.random = () => 0.1; G.gangRaid(); o.baskin = [O.heat, O.crew.some(m => m.st === 'jail'), O.purse < 100]; const J = O.crew.find(m => m.st === 'jail'); G.gangBail(J); o.kefalet = J.st; for (const m of O.crew) { m.st = 'camp'; m.sk = 1; } O.crew.length = 1; Math.random = () => 0.9; G.gangRival(2); Math.random = R; o.rakip = O.crew[0].st; P.x = x; O.purse = 500; const mx = G.gangMax(); G.gangUpgrade('cadir'); G.gangUpgrade('gozcu'); o.gelis = [G.gangMax() - mx, O.up.gozcu, G.gangUpgrade('gozcu'), O.purse < 500]; return o;
      });
      t.eq([r.ac, r.kacti, r.baskin, r.kefalet, r.rakip, r.gelis], [true, [true, true], [40, true, true], 'camp', 'hurt', [2, 1, false, true]], 'dert');
    });

    await t.step('ekranlar iki dilde açılır; kayıt, eski kayıt ve bozuk kayıt', async () => {
      const r = await p.evaluate(() => {
        const o = { bad: [] }, O = G.gang.own, L0 = I18N.lang, b = G.world.buildings.find(q => q.type === 'saloon' && q.town); for (const m of O.crew) G.gangBack(m); O.crew.push(G.gangMate()); G.gangTake(O.crew[1]); O.job = G.gangJob('mug', G.gangHQ()); for (const l of ['tr', 'en']) { I18N.setLang(l); for (const f of [() => UI.openGang(), () => UI.openGangJob(), () => UI.openGangSend(), () => UI.openGangUp(), () => UI.openGangHire(b), () => UI.openGangAsk(b)]) { f(); const x = document.querySelector('.panel.post'); if (!x || /undefined|NaN/.test(x.textContent)) o.bad.push(l + f); UI.closeAll(); } for (const i in GANG_SAY) for (const q of Object.values(GANG_SAY[i]())) if (!q) o.bad.push(i); } I18N.setLang(L0); UI.openJournal('ben'); o.gunluk = document.body.textContent.includes(O.n); UI.closeAll();
        const d = JSON.parse(JSON.stringify(G.saveGang())), g = JSON.parse(JSON.stringify(G.saveGuards())); G.gangInit(); G.loadGuards([]); o.bos = [G.gang.own, G.gang.mem]; G.loadGuards(g); G.loadGang(d); o.geri = [G.gang.own.n, G.gang.own.crew.length, G.guards.length, G.gang.own.job.k]; G.loadGuards(g); G.loadGang(null); o.eski = [G.gang.own, G.gang.mem]; G.loadGang({ own: { n: 'x', crew: [null, { name: 'a' }] }, mem: { g: 99 } }); o.bozuk = [G.gang.own.crew.length, G.gang.mem]; G.gangDaily(); G.gangTick(); return o;
      });
      t.eq([r.bad, r.gunluk], [[], true], 'ekranlar'); t.eq([r.bos, r.geri, r.eski, r.bozuk], [[null, null], ['Toz Süvarileri', 2, 1, 'mug'], [null, null], [0, null]], 'kayıt');
    });
  },
};
