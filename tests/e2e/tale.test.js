'use strict';
/* "Geriye Kalan İsim" (js/tale.js, js/tale_text.js): izler kendiliğinden çıkar, konuşurken oyuncu serbesttir, bilinenler
   İsimler defterine düşer; mezar taşı ve bir kanıttan sonra ateşin başına oturulur, final ve sonrası işler, kayıt korunur */
module.exports = {
  name: 'Hikâye',
  timeout: 300000,
  async run(t) {
    const p = await t.newGame({ story: true, init: () => { window.__taleFast = true; } });
    await p.evaluate(() => {
      G.player.look.sex = 'm';   // karakter rastgele gelir; sözler cinsiyete göre değiştiğinden sabitlenir (kadın hâli son adımda)
      G.law.level = 0; UI.closeAll(); G.render = () => {};   // yalnız kurallar sınanır: çizim kapalıyken kareler hızlı akar
      window.TT = {
        T: () => G.tale,
        at(h, d) { G.clock = (d === undefined ? G.day : d) * 1440 + h * 60; },
        calm() { TH.clearNpcs(); G.weather.type = 'clear'; },
        /* konuşma bitene dek yürüt; pick: sırayla seçilecek seçeneklerin düzenli ifadeleri */
        async talk(pick = [], ms = 20000) {
          const said = [], t0 = performance.now(), n0 = G.taleName; const o = UI.subtitle; UI.subtitle = function (n, x, ...a) { said.push([n, x]); return o.call(this, n, x, ...a); };
          while (G.tk && performance.now() - t0 < ms) {
            if (UI.isModal()) UI.closeAll();
            if (G.tk && G.tk.ask) { const L = G.tk.ask, r = pick[0], q = r && L.find(x => r.test(x.t)); if (r && q) pick.shift(); (q || L[L.length - 1]).fn(); }
            await new Promise(r => setTimeout(r, 15));
          }
          UI.subtitle = o; return said;
        },
        async until(f, ms = 15000) { const t0 = performance.now(); while (performance.now() - t0 < ms) { const v = f(); if (v) return v; await new Promise(r => setTimeout(r, 60)); } return null; },
        bld(town, ty) { const b = TH.town(town).buildings.find(q => q.type === ty); return b; },
        async enter(b) { TH.goto(b.door.x, b.door.y + 12); await TT.until(() => b.staffNpc && !b.staffNpc.dead && !b.staffNpc.remove && G.ents.includes(b.staffNpc), 25000); const s = b.staffNpc; G.player.x = b.staff.x; G.player.y = b.staff.y + 30; G.cam.x = G.player.x; G.cam.y = G.player.y; return s; },
      };
    });
    await t.step('hikâye açık başlar: oyuncu çiftlikte, görev paneli yok, defter boş', async () => {
      const r = await p.evaluate(() => ({ on: G.taleOn, P: [Math.round(G.player.x), Math.round(G.player.y)], h: G.horse && G.horse.breed === 'nag' && HORSE_NAMES.map(n => Tr(n)).includes(G.horse.name), tr: Object.keys(G.tale.tr).length, hq: document.querySelector('#hud-quest').classList.contains('hidden'), j: G.taleJournal() }));
      t.ok(r.on, 'hikâye açık'); t.ok(Math.hypot(r.P[0] - 22902, r.P[1] - 21722) < 30, 'çiftliğin çitinde', r.P); t.ok(r.h, 'yaşlı kısrak, katalogda verilen adla'); t.eq(r.tr, 0, 'iz yok'); t.ok(r.hq, 'görev paneli gizli'); t.ok(/Henüz boş/.test(r.j), 'defter boş');
    });
    await t.step('Silas ilk sabah konuşur: ad yazmaz, günde en çok bir cümle', async () => {
      const r = await p.evaluate(async () => {
        const said = [], o = UI.taleVoice; UI.taleVoice = function (n, x, d, c) { if (c !== 'th') said.push([n, x]); return o.call(this, n, x, d, c); };
        TT.calm(); TT.at(9); G.playtime = 400; G.stats.earned = 5; await TT.until(() => said.length, 12000); G._tale.voT = 0; await new Promise(r => setTimeout(r, 1600)); UI.taleVoice = o;
        return { said, q: G.tale.q.length, sub: UI.el.sub.querySelector('.tv') !== null };
      });
      t.eq(r.said, [['', 'Bugün yola çıktı. Arkasına bakmadı. İyi.']], 'tek cümle'); t.ok(r.q >= 1, 'öbürü ertesi güne kalır', r.q);
    });
    await t.step('bankada Garrick konuşur; uzaklaşınca susar, dönünce sürer; faiz yarıya iner', async () => {
      const r = await p.evaluate(async () => {
        TT.calm(); TT.at(11, 3); G.tale.trDay = -1; const b = TT.bld('stclement', 'bank'), s = await TT.enter(b); const name = s && s.name;
        window.__taleFast = false; const on = await TT.until(() => G.tk && G.tk.key === 'garrick1', 8000); await TT.until(() => G.tk && G.tk.line, 4000);
        const P = G.player, x = P.x, y = P.y; P.x = s.x; P.y = s.y + 260; const q0 = G.tk.q.length; await new Promise(r => setTimeout(r, 1500)); const paused = G.tk && G.tk.q.length === q0 && G.tk.lost > 0.3; P.x = x; P.y = y; window.__taleFast = true; await TT.talk();
        return { name, on: !!on, paused, tr: G.tale.tr.garrick, at: G.tale.at.garrick, tot: G.loanTotal(100), nt: G.tale.nt.map(n => n[0]) };
      });
      t.eq(r.name, 'Edwin Garrick', 'bankacı'); t.ok(r.on, 'kendisi söze girer'); t.ok(r.paused, 'uzaklaşınca susar'); t.eq(r.tr, 3, 'iz'); t.eq(r.at, 'stclement', 'şubesi'); t.ok(r.tot < 112, 'yarım faiz', r.tot); t.ok(r.nt.includes('garrick'), 'defterde', r.nt);
    });
    await t.step('aynı gün ikinci iz çıkmaz; ertesi gün papaz Francis diye çağırır', async () => {
      const r = await p.evaluate(async () => {
        TT.calm(); TT.at(10); const b = TT.bld('millbrook', 'church'), s = await TT.enter(b); await new Promise(r => setTimeout(r, 1500)); const same = !!G.tk; TT.at(10, G.day + 1);
        await TT.until(() => G.tk, 8000); const said = await TT.talk([/kim/]); return { n: s.name, same, said: said.map(q => q[1]), nt: G.tale.nt.map(n => n[0]) };
      });
      t.ok(!r.same, 'günde tek iz'); t.ok(/Oakes/.test(r.n), 'papaz', r.n); t.ok(/Hoş geldin Francis/.test(r.said[0]), 'yanlış isim', r.said); t.ok(r.said.includes('Kim?'), 'seçime göre yanıt', r.said); t.ok(r.nt.includes('oakes'), 'defterde');
    });
    await t.step('trenden inince yanına Edith gelir ve konuşur', async () => {
      const r = await p.evaluate(async () => {
        TT.calm(); TT.at(12, Math.max(4, G.day + 1)); const h = TH.town('harlow'); TH.goto(h.station.door.x, h.station.door.y + 14); const had = G.tale.tr.edith; if (G.tk) G.taleTalkEnd(false); G.qEvent('train', h);
        const e = G.ents.find(x => x.tale === 'edith'), key = G.tk && G.tk.key, near = e && Math.round(dist(e.x, e.y, G.player.x, G.player.y)); await TT.until(() => { if (G.tk && G.tk.ask) G.tk.ask[0].fn(); return G.tale.tr.edith !== undefined; }, 15000); return { had, key, near, hit: G.tale.tr.edith !== undefined, one: G.ents.filter(x => x.tale === 'edith' && !x.remove).length };
      });
      t.ok(r.had === undefined && r.key === 'edith' && r.near < 60 && r.one === 1, 'kadın peronda', r); t.ok(r.hit, 'konuşma biter, iz yazılır', r);
    });
    await t.step('ikinci ateş, mektup ve tepedeki ışık', async () => {
      const r = await p.evaluate(async () => {
        TT.calm(); const q = TH.openSpot(24000, 20500, 140); TH.goto(q[0], q[1]); TT.at(6.5, G.day + 1); G.qEvent('sleep', 'camp'); const A = G.tale.ash; if (!A) return { A }; TH.goto(A.x + 14, A.y);
        await TT.until(() => G.ents.some(e => e.kind === 'tale' && e.type === 'ash')); await new Promise(r => setTimeout(r, 400)); const acts = TH.actions(), it = G.findInteraction(), a = it && it.actions.find(x => /Kupa/.test(x.n)); if (a) a.fn();
        const kul = G.tale.tr.kul; const h = TH.town('harlow'); TT.at(12, G.day + 1); TH.goto(h.spawn.x, h.spawn.y); await TT.until(() => G.tale.tr.mektup !== undefined, 9000);
        // ev: karşı tepede ateş, yaklaşınca söner
        G.props.push(PROPERTIES[0].id); TT.at(22.5, G.day + 1); const L = G.taleHills()[0], H = L && G.taleHillAt(L[1], L[2], L[0]); if (!H) return { acts, kul, H: null }; TH.goto(H[0] + 420, H[1]); await TT.until(() => G.ents.some(e => e.type === 'fire' && e.kind === 'tale'), 6000);
        const lit = G.ents.some(e => e.type === 'fire' && e.kind === 'tale' && !e.remove); TH.goto(H[0] + 120, H[1]); await TT.until(() => G.tale.tr.tepe !== undefined, 6000); await TT.until(() => !G.ents.some(e => e.type === 'fire' && e.kind === 'tale' && !e.remove), 5000);
        return { A, acts, kul, mek: G.tale.tr.mektup, pap: G.tale.papers, lit, out: !G.ents.some(e => e.type === 'fire' && e.kind === 'tale' && !e.remove), tepe: G.tale.tr.tepe, dHome: Math.hypot(H[0] - L[1], H[1] - L[2]) };
      });
      t.ok(r.A, 'ikinci ateşin yeri'); t.ok(r.acts.some(a => /Kupa/.test(a)), 'kupaya bakılır', r.acts); t.ok(r.kul !== undefined, 'iz'); t.ok(r.mek !== undefined && r.pap.includes('mektup'), 'mektup', r); t.ok(r.lit, 'ateş yanar', r); t.ok(r.out && r.tepe !== undefined, 'yaklaşınca söner', r);
    });
    await t.step('Hollow Rock: "Dön.", taş oyuncunun adını taşır, taşın başında eylemler', async () => {
      const r = await p.evaluate(async () => {
        TT.calm(); const s = G.taleStone(); TT.at(14, G.day + 1); TH.goto(s[0], s[1] + 1500); await TT.until(() => G.tale.say.don !== undefined, 5000); TH.goto(s[0], s[1] + 19); await TT.until(() => G.tale.stone !== undefined, 8000); await new Promise(r => setTimeout(r, 900));
        const it = G.findInteraction(), acts = it ? it.actions.map(a => a.n) : []; const f = (n) => { const a = G.taleStoneActs({ tale: 1 }).find(x => x.n === n); if (a) a.fn(); }; f('Çakıl Koy'); f('Adına Dokun'); f('Çiçek Bırak');
        const W = G.world, i = Math.floor(s[1] / 16) * WW + Math.floor(s[0] / 16); return { don: G.tale.say.don, stone: G.tale.stone, label: it && it.label, acts, obj: W.obj[i] === O.HEADSTONE, name: W.memorialPlots.get(i).records[0].name, pn: G.player.name, nt: G.tale.nt.map(n => n[0]), after: G.taleStoneActs({ tale: 1 }).map(a => a.n) };
      });
      t.ok(r.don !== undefined, 'uyarı'); t.ok(r.stone !== undefined, 'taş bulundu'); t.ok(r.obj && r.name === r.pn, 'taşta kendi adı', r); t.ok(r.acts.includes('Adına Dokun'), 'eylemler', r); t.ok(r.nt.includes('tas') && r.nt.includes('dokun'), 'defterde', r.nt); t.ok(!r.after.includes('Çakıl Koy'), 'çakıl bir kez');
    });
    await t.step('kâtip tutanağı verir; Reddick bağışlanınca yıldızını bırakıp mezarlara bakar', async () => {
      const r = await p.evaluate(async () => {
        TT.calm(); TT.at(11, G.day + 1); const cb = G.world.buildings.find(b => b.type === 'county' && !b.shut && b.staff) || G.world.buildings.find(b => b.type === 'land' && b.staff); await TT.enter(cb); const a = G.taleBldgActs(cb).find(x => /Hollow Rock/.test(x.n)); if (!a) return { a: false, ty: cb.type }; a.fn(); await TT.talk(); UI.closeAll();
        const b = TT.bld('fortmercy', 'sheriff'), s = await TT.enter(b), acts = G.taleActs(s, []).map(x => x.n), y = G.taleActs(s, []).find(x => /Tutanağı/.test(x.n)); if (!y) return { a: true, pf: G.tale.pf.tutanak, n: s.name, tale: s.tale, acts, tk: G.tk && G.tk.key, fate: G.tale.fate }; y.fn(); const said = await TT.talk([/Neden vurdun/, /otuz mezar/]); TT.at(11, G.day + 1); await TT.until(() => b.staffNpc && b.staffNpc.name !== 'Amos Reddick', 9000); const n2 = b.staffNpc && b.staffNpc.name;
        const g = G.taleGhost(); TT.at(12); TH.goto(g.x + 100, g.y + 180); const m = await TT.until(() => G.ents.find(e => e.tale === 'reddick' && !e.remove), 8000);
        return { a: true, n: s.name, acts, said: said.map(q => q[1]), fate: G.tale.fate.reddick, pf: G.tale.pf.tutanak !== undefined, n2, at: !!m };
      });
      t.ok(r.a && r.pf, 'tutanak', r); t.eq(r.n, 'Amos Reddick', 'şerif'); t.ok(r.said.some(x => /Korktum/.test(x)) && r.said.some(x => /Kürek var mı/.test(x)), 'konuşma', r.said); t.eq(r.fate, 'bagis', 'sonuç'); t.ok(r.n2 !== 'Amos Reddick', 'yeni şerif', r.n2); t.ok(r.at, 'mezarların başında');
    });
    await t.step('kayıt hikâyeyi korur', async () => {
      const r = await p.evaluate(async () => { G.saveGame(false, 'manual'); const a = JSON.stringify(G.tale); await G.loadGame(G.slot, 'manual'); const s = G.taleStone(), i = Math.floor(s[1] / 16) * WW + Math.floor(s[0] / 16); return { same: JSON.stringify(G.tale) === a, a: a.length, obj: G.world.obj[i] === O.HEADSTONE, st: G.state }; });
      t.ok(r.same && r.a > 200, 'aynı', r); t.ok(r.obj, 'taş yerinde');
    });
    await t.step('ateşin başı: sorular, seçim ve isim', async () => {
      const r = await p.evaluate(async () => {
        await TT.until(() => G.state === 'play'); UI.closeAll(); TT.calm(); TT.at(22.5, G.day + 1); const s = G.taleStone(); const ready = G.taleReady(); const L = G.taleHills()[0], H = G.taleHillAt(L[1], L[2], L[0]); TH.goto(H[0] + 40, H[1] + 24); const e = await TT.until(() => G.ents.find(x => x.tale === 'silas' && !x.remove), 8000); await new Promise(r => setTimeout(r, 700));
        const lit = G.ents.some(x => x.kind === 'tale' && x.type === 'fire' && !x.remove), act = G.taleSilasActs(e)[0]; act.fn(); const said = await TT.talk([/Bu sesi/, /Mezarda/, /Neden beni/, /doğrusunu|Yalan/, /Çakılı/, /Başka soru/, /geri veriyorum/], 40000); await TT.until(() => G.tale.done, 4000); await TT.until(() => G.achieved.story, 4000);
        const i = Math.floor(s[1] / 16) * WW + Math.floor(s[0] / 16); return { ready, lit, act: act.n, said: said.map(q => q[1]), end: G.tale.end, name: G.player.name, old: G.tale.name0, silas: G.tale.silas, nt: G.tale.nt.map(n => n[0]), stone: G.world.memorialPlots.get(i).records[0].name, ach: !!G.achieved.story };
      });
      t.ok(r.ready && r.lit, 'ateş sönmez', r); t.ok(r.said.some(x => /Benimki çoktan gitmişti/.test(x)) && r.said.some(x => /“Geldiler” dedim/.test(x)) && r.said.some(x => /Dokunmadım/.test(x)), 'anlatılanlar', r.said); t.eq(r.end, 'ver', 'seçim'); t.ok(/^Fran[cç][ie]s Whitlock$/.test(r.name), 'yeni ad', r.name); t.ok(r.stone === r.old, 'taştaki ad eskisi', r); t.eq(r.silas, 'dost', 'Silas'); t.ok(r.nt.includes('ben'), 'defterde'); t.ok(r.ach, 'final başarımı');
    });
    await t.step('kışın Silas ölür; çocuğunun yanına gömülünce taşına söz seçilir', async () => {
      const r = await p.evaluate(async () => {
        TT.calm(); let d = G.tale.endDay + G.dpy; do TT.at(9, d++); while (G.season !== 3); await TT.until(() => G.tale.silas === 'öldü', 6000); const B = G.tale.body; if (!B) return { B }; TH.goto(B.x + 60, B.y + 40); const n = await TT.until(() => G.ents.find(x => x.tale === 'silas' && x.dead && !x.remove), 8000);
        const s = G.taleStone(); TH.goto(s[0] - 40, s[1] + 30); if (n) n.remove = true; G.qEvent('bury', { tale: 'silas', name: 'Silas' }); await TT.talk([/Sabah oldu/]); await TT.until(() => G.tale.grave2, 4000); return { B, n: !!n, g: G.tale.grave2, nt: G.tale.nt.map(q => q[0]) };
      });
      t.ok(r.B, 'yeri', r); t.ok(r.n, 'naaşı'); t.ok(r.g && r.g.x === 'Sabah oldu.', 'taşı', r); t.ok(r.nt.includes('silasOldu'), 'defterde');
    });
    await t.step('ilgilenmeyen oyuncuya 1906’da paket gelir; kadın karakterde sözler değişir', async () => {
      const r = await p.evaluate(async () => {
        G.taleNew(true); G.taleWorld(); TT.calm(); const h = TH.town('harlow'); TT.at(11, 16 * G.dpy + 2); TH.goto(h.spawn.x, h.spawn.y); await TT.until(() => G.tale.late, 6000); G.tale.tr.mektup = 1; G.tale.trDay = -1; await TT.until(() => G.tale.tr.paket !== undefined, 9000); await TT.talk([/aç/]); UI.closeAll();
        const sx = G.player.look.sex; G.player.look.sex = 'f'; const f = TALE_SAY.sabah(), o = TALE_TALK.oakes1()[0][1]; G.player.look.sex = 'm'; const m = TALE_SAY.sabah(); G.player.look.sex = sx; return { late: G.tale.late, pap: G.tale.papers, f, m, o };
      });
      t.ok(r.late && r.pap.includes('son'), 'paket', r); t.ok(r.f !== r.m && /Frances/.test(r.o), 'kadın karakter', r);
    });
    await t.step('yaşlı kısrak ölünce ve finalden sonra para kazanınca Silas konuşur', async () => {
      const r = await p.evaluate(async () => {
        G.taleNew(true); const T = G.tale, P = G.player, h = new Horse(P.x + 60, P.y, 'nag', { owner: 'player' }), o = {}; G.addEnt(h); T.q = []; h.hurt(9999, null); o.dead = h.dead; o.mare = T.q.map(q => q.k);
        T.q = []; T.end = 'tasi'; T.done = 1; T.say = {}; G.stats.earned = 5; await TT.until(() => T.say.para !== undefined, 6000); o.para = T.say.para !== undefined; o.old = T.say.kazanc !== undefined; return o;
      });
      t.ok(r.dead && r.mare.includes('kisrak'), 'kısrak', r); t.ok(r.para && !r.old, 'finalden sonraki kazanç cümlesi', r);
    });
  },
};
