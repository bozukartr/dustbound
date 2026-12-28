'use strict';
/* Kırda gecelemek (js/camping.js): çantadakine göre dört hâl, ateşin yanması ve sönmesi, dinlenme farkları, kayıt */
module.exports = {
  name: 'Kırda gecelemek: çadır, ateş, yerde uyku',
  async run(t) {
    const p = await t.newGame();
    await p.evaluate(() => {
      UI.closeAll(); G.eventT = 1e9; G.travelT = 1e9; G.hunterTick = () => {}; G.godMode = true;
      const P = G.player, W = G.world; let A0 = null;
      for (let r = 200; r < 2400 && !A0; r += 60) for (let k = 0; k < 18 && !A0; k++) { const s = TH.openSpot(P.x + Math.cos(k / 18 * TAU) * r, P.y + Math.sin(k / 18 * TAU) * r, 24); if (s && !W.townAt(s[0], s[1], 60) && !W.railNear(s[0], s[1] + 14, CAMP_OWN.rail + 20) && !W.blocked(s[0], s[1] + 14, 6) && !W.isWaterPx(s[0], s[1] + 14)) A0 = s; }
      window.A = A0;
      // bir hâli kur: inv çantadaki alet; rain yağmurun şiddeti
      window.TRY = (inv, rain = 0) => {
        UI.closeAll(); if (G.camp) { G.camp.remove = true; G.ents = G.ents.filter(e => e !== G.camp); } G.camp = null; G.ents = G.ents.filter(e => !((e.kind === 'npc' && e.hostile) || e.kind === 'animal')); G.law.level = 0;
        for (const k of ['bedroll', 'matches', 'lighter']) delete P.inv[k]; P.struck = 0; for (const k in inv) P.addItem(k, inv[k], true);
        G.weather = Object.assign({}, G.weather, { type: rain ? 'rain' : 'clear', i: rain }); G.envCache = null; if (FX.wind) { FX.wind.x = 0.1; FX.wind.y = 0; }
        TH.goto(A[0], A[1]); if (P.riding) P.riding = null; TH.feeds.length = 0; G.setupCamp(); const m = UI.top(), C = G.camp;
        const o = { camp: !!C, tent: C && C.tent, lit: C && C.lit, title: m ? m.el.querySelector('h2, .p-title, .ph-t')?.textContent || m.el.textContent.slice(0, 24) : '', text: m ? m.el.textContent : '', left: G.matchesLeft(), feeds: TH.feeds.slice() };
        return o;
      };
    });

    await t.step('tulum ve kibrit: çadır kurulur, ateş kendiliğinden yanar; yalnız kibrit: çadırsız ateş; yalnız tulum: ateşsiz çadır; ikisi de yok: yalnız uyku penceresi', async () => {
      const r = await p.evaluate(() => ({ both: TRY({ bedroll: 1, matches: 1 }), lighter: TRY({ bedroll: 1, lighter: 1 }), fire: TRY({ matches: 1 }), bed: TRY({ bedroll: 1 }), none: TRY({}) }));
      t.eq([r.both.tent, r.both.lit, r.both.left], [true, true, 9], 'tulum + kibrit: bir çöp gitti'); t.eq([r.lighter.tent, r.lighter.lit], [true, true], 'tulum + çakmak');
      t.eq([r.fire.camp, r.fire.tent, r.fire.lit, r.fire.left], [true, false, true, 9], 'yalnız kibrit'); t.eq([r.bed.tent, r.bed.lit], [true, false], 'yalnız tulum'); t.ok(/yakarsın/.test(r.bed.feeds.join()), 'ateş için ne gerektiği söylendi', r.bed.feeds);
      t.ok(!r.none.camp && /Yere Kıvrıl/.test(r.none.text) && /en çok 50/.test(r.none.text) && /Sabaha Kadar/.test(r.none.text), 'yalnız uyku penceresi', r.none.text);
      t.ok(/Ateşi Söndür/.test(r.fire.text) && !/Kampı Topla/.test(r.fire.text) && /Kampı Topla/.test(r.both.text), 'kamp ekranı hâle göre', r.fire.text.slice(0, 160));
    });

    await t.step('görünüş: çadırsız kampın modelinde bez yok, sönük olanda alev yok; haritada ateş simgesi', async () => {
      const r = await p.evaluate(() => {
        const n = (tent, lit) => { const m = new D3.Mesh(3000); D3.P3.campsite(m, tent, lit); return m.count; };
        return [n(true, true), n(false, true), n(true, false), n(false, false)];
      });
      t.ok(r[0] > r[1] && r[0] > r[2] && r[1] > r[3] && r[0] - r[1] === r[2] - r[3], 'parçalar ayrı ayrı', r);
    });

    await t.step('sönük kamp ısıtmaz, aydınlatmaz, pişirmez; kibrit bulununca yakılır; tulum bulununca çadır eklenir', async () => {
      const r = await p.evaluate(() => {
        const P = G.player, near = () => { TH.goto(G.camp.x + 8, G.camp.y + 6); G.checkFire(); return G.nearFire; }, out = {};
        TRY({ bedroll: 1 }); out.cold = near(); out.no = UI.cookNo(RECIPES[0]); out.acts0 = TH.actions(); const til = [...UI.top().el.querySelectorAll('.ig-tile')].find(e => /Ateşi Yak/.test(e.textContent)); out.dis = !!til && til.classList.contains('dis');
        UI.closeAll(); P.addItem('matches', 1, true); out.acts1 = TH.actions(); G.campLight(); out.warm = near(); out.left = G.matchesLeft(); UI.openCamp(); out.no2 = UI.cookNo(Object.assign({}, RECIPES[0], { need: {} })); UI.closeAll();
        TRY({ matches: 1 }); UI.closeAll(); P.addItem('bedroll', 1, true); UI.openCamp(); out.tile = /Çadırı Kur/.test(UI.top().el.textContent); G.campTent(); out.tent = G.camp.tent; UI.closeAll(); return out;
      });
      t.eq([r.cold, r.no, r.dis, r.acts0.includes('Ateşi Yak')], [false, 'Ateş yanmıyor.', true, false], 'sönükken'); t.ok(r.acts1.includes('Ateşi Yak') && r.warm && r.left === 9 && r.no2 !== 'Ateş yanmıyor.', 'yakılınca', r); t.eq([r.tile, r.tent], [true, true], 'çadır sonradan');
    });

    await t.step('dinlenme: çadırda tam, ateş başında 75, yerde 50; dinçken uyku eksilmez; soğukta yerde uyanırsın', async () => {
      const r = await p.evaluate(() => {
        const P = G.player, fade = UI.fade, sv = G.saveGame, wx = G.weatherUpdate; UI.fade = (f) => f(); G.saveGame = () => {}; G.weatherUpdate = () => {}; const S = Object.getOwnPropertyDescriptor(G, 'season'), out = {};
        const go = (inv, where, e, sea = 1) => { TRY(inv); UI.closeAll(); Object.defineProperty(G, 'season', { get: () => sea, configurable: true }); G.clock = Math.floor(G.clock / 1440) * 1440 + 1320; G._feltOk = false; G.coldLoad = G.heatLoad = 0; G.coldness = 0; P.coat = null; P.energy = e; P.hunger = P.thirst = 100; P.hp = P.maxHp; G.envCache = null; G.checkFire(); const c = G.clock; G.sleep(8, where); return [Math.round(P.energy), Math.round((G.clock - c) / 60)]; };
        out.camp = go({ bedroll: 1, matches: 1 }, 'camp', 5); out.fire = go({ matches: 1 }, 'fire', 5); out.ground = go({}, 'ground', 5); out.fresh = go({}, 'ground', 80); out.cold = go({}, 'ground', 5, 3); out.warm = go({ matches: 1 }, 'fire', 5, 3);
        Object.defineProperty(G, 'season', S); UI.fade = fade; G.saveGame = sv; G.weatherUpdate = wx; UI.closeAll(); return out;
      });
      t.eq([r.camp[0], r.fire[0], r.ground[0], r.fresh[0]], [100, 75, 50, 80], 'uyku'); t.ok(r.cold[1] < 4 && r.warm[1] === 8, 'kışın ateşsiz bölünür, ateş başında bölünmez', r);
    });

    await t.step('yağmur: açıkta kibrit tutmaz, çadır korur; sağanak açıktaki ateşi söndürür', async () => {
      const r = await p.evaluate(() => {
        const wet = TRY({ matches: 1 }, 1), sh = TRY({ bedroll: 1, matches: 1 }, 1), out = { wet: [wet.camp, wet.left], sh: [sh.tent, sh.lit, sh.left] };
        TRY({ lighter: 1 }); UI.closeAll(); const C = G.camp; G.weather = Object.assign({}, G.weather, { type: 'storm', i: 1 }); G.ownCampTick(); const a = C.lit; G.clock += 60; G.ownCampTick(); out.douse = [a, C.lit]; return out;
      });
      t.eq(r, { wet: [false, 10], sh: [true, true, 8], douse: [true, false] }, 'yağmurda');
    });

    await t.step('çadırsız ateş geride kalınca kendiliğinden geçer, yeni kampı engellemez; çadırlı kamp yerinde kalır; hepsi kayıtta', async () => {
      const r = await p.evaluate(async () => {
        const P = G.player, out = {}; TRY({ matches: 2 }); UI.closeAll(); const C = G.camp; TH.goto(A[0] + 2200, A[1]); C.seen = G.clock - 800; const mr = Math.random; Math.random = () => 0; try { G.ownCampTick(); } finally { Math.random = mr; }
        out.gone = !G.camp && !G.world.pois.some(q => q.dyn && !q.gone);
        TRY({ matches: 1 }); UI.closeAll(); const B = G.camp; const s = TH.openSpot(A[0] + 700, A[1], 60); TH.goto(s[0], s[1]); G.ents = G.ents.filter(e => !((e.kind === 'npc' && e.hostile) || e.kind === 'animal')); G.setupCamp(); UI.closeAll(); out.moved = !!G.camp && G.camp !== B && B.remove === true;
        const d = JSON.parse(JSON.stringify(G.saveCamps())); G.loadCamps(d); out.back = [G.camp.tent, G.camp.lit]; delete d.own.tent; delete d.own.lit; G.loadCamps(d); out.old = [G.camp.tent, G.camp.lit]; return out;
      });
      t.eq(r, { gone: true, moved: true, back: [false, true], old: [true, true] }, 'kamp nerede');
    });

    await t.step('yerde yatılmayan yerler: kasaba, bina içi, aranırken; çadırlı kampın uzaktayken yorgunsan kıvrılırsın', async () => {
      const r = await p.evaluate(() => {
        const P = G.player, tr = (fn) => { UI.closeAll(); TH.feeds.length = 0; fn(); G.setupCamp(); const o = [!!UI.top(), TH.feeds.join(' ')]; UI.closeAll(); return o; }, T0 = TH.town('harlow'); TRY({}); const out = {};
        out.town = tr(() => { G.law.level = 0; TH.goto(T0.spawn.x, T0.spawn.y); }); out.law = tr(() => { TH.goto(A[0], A[1]); G.law.level = 1; }); G.law.level = 0;
        TRY({ bedroll: 1, matches: 1 }); const s = TH.openSpot(A[0] + 700, A[1], 60); const far = (e) => tr(() => { TH.goto(s[0], s[1]); P.energy = e; G.ents = G.ents.filter(q => !((q.kind === 'npc' && q.hostile) || q.kind === 'animal')); }); out.farTired = far(20); out.farFresh = far(90); return out;
      });
      t.ok(!r.town[0] && /Otelde/.test(r.town[1]), 'kasabada', r.town); t.ok(!r.law[0] && r.law[1], 'aranırken', r.law); t.ok(r.farTired[0] && /Önce onu topla/.test(r.farTired[1]) && !r.farFresh[0], 'kampın uzakta', r);
    });
  },
};
