'use strict';
/* Kamp: kurulan kamp tektir (uzaktayken yenisi kurulmaz, yeri söylenir; yanındayken kur tuşu kamp menüsünü açar), haritada
   işaretli kalır ve kayıtla korunur. Uzakta iki günden uzun unutulan kampa haydutlar yerleşir: haritada haydut kampı olur,
   yaklaşınca haydutlar belirir. Temizlenen haydut kampı (oyuncunun eski kampı da dünyanın kampları da) ateşinin başında
   toplanır (çadırlar, ateş ve ışığı kalkar; erzak ve para; bir daha haydut gelmez) ya da kampın yoksa sahiplenilir; toplanan
   kamp haritadan kalkar ve kayıttan sonra da yoktur. */
module.exports = {
  name: 'Kamp: tek kamp, unutulan kamp, haydut kampını toplamak',
  timeout: 180000,
  async run(t) {
    const p = await t.newGame();
    await p.evaluate(() => {
      UI.closeAll(); UI.el.help.classList.add('hidden'); G.eventT = 1e9; G.travelT = 1e9; G.hunterTick = () => {};
      G.godMode = true;
      const P = G.player;
      if (!P.has('bedroll')) P.addItem('bedroll', 1, true);
      if (G.camp) G.packCamp();   // saklı kamp (kanun kaçağı geçmişi) testi karıştırmasın
      G.camp = null;
      window.CALM = () => { for (const e of G.ents) if ((e.kind === 'npc' && e.hostile) || (e.kind === 'animal' && e.state === 'attack')) e.remove = true; G.ents = G.ents.filter(e => !e.remove); G.law.level = 0; };
      // kamp yeri: kamp kurulabilir (kasabadan, demiryolundan uzak, açık) ve ele geçirilince ateşin, iki çadırın ve sandığın
      // konacağı karolar boş (nesne, yol, su, bina yok; js/systems.js addDynCamp). Başlangıç hep Harlow (Tam Sürüm kilidi):
      // ilk açık yer tarla ya da çit kenarı olabilir
      const W0 = G.world, cell = (cx, cy, obj) => { if (!W0.inb(cx, cy)) return false; const i = cy * WW + cx, tt = W0.tile[i], ti = TINFO[tt]; return !(W0.flags[i] & 8) && !ti.solid && !ti.water && tt !== T.BRIDGE && (!obj || (!W0.obj[i] && tt !== T.ROAD)); };
      const campOk = (x, y) => { const cy0 = y + 14, tx = Math.floor(x / TS), ty = Math.floor(cy0 / TS); return !W0.townAt(x, y, 30) && !W0.railNear(x, cy0, CAMP_OWN.rail) && !W0.blocked(x, cy0, 6) && cell(tx, ty, false) && [[3, -2], [-3, -2], [2, 3]].every(([dx, dy]) => cell(tx + dx, ty + dy, true)); };
      let A0 = null;
      for (let r = 60; r < 1400 && !A0; r += 50) for (let k = 0; k < 18 && !A0; k++) { const s = TH.openSpot(P.x + Math.cos(k / 18 * TAU) * r, P.y + Math.sin(k / 18 * TAU) * r, 20); if (s && campOk(s[0], s[1])) A0 = s; }
      window.A = A0 || TH.openSpot(P.x, P.y, 60);
      window.B = TH.openSpot(A[0] + 900, A[1], 60);
      // haydut kampları dışında kalan (hikâyenin kampı değil) bir dünya kampı
      window.WCAMP = G.world.pois.find(q => q.kind === 'camp' && !q.dyn && !(G.story && G.story.camp && G.story.camp.pid === q.pid));
    });

    await t.step('kamp kurulur; uzaktayken ikinci kamp kurulmaz ve yeri söylenir; yanındayken kur tuşu kamp menüsünü açar', async () => {
      const r = await p.evaluate(() => {
        TH.goto(A[0], A[1]); CALM(); G.setupCamp(); UI.closeAll();
        const C = G.camp, at = C && [C.x, C.y], n0 = G.ents.filter(e => e.kind === 'camp').length;
        TH.goto(B[0], B[1]); CALM(); TH.feeds.length = 0; G.setupCamp(); UI.closeAll();
        const same = G.camp === C && G.camp.x === at[0], feed = TH.feeds.join(' | ');
        TH.goto(C.x + 30, C.y + 20); G.setupCamp();
        const menu = UI.top() && UI.top().el.textContent; UI.closeAll();
        const acts = (TH.goto(C.x + 6, C.y + 4), TH.actions());
        return { made: !!C, n0, same, feed, menu, acts, n1: G.ents.filter(e => e.kind === 'camp').length, story: G.storyWantsCamp() };
      });
      t.ok(r.made && r.n0 === 1, 'kamp kuruldu', r);
      t.ok(r.same && r.n1 === 1, 'ikinci kamp kurulmadı', r);
      t.ok(/Kampın kurulu: .*(doğuda|batıda|kuzeyde|güneyde).*önce onu topla/.test(r.feed), 'kampın yeri ve yönü söylendi', r.feed);
      t.ok(/Kampı Topla/.test(r.menu || ''), 'yanında kamp menüsü açıldı', r.menu);
      t.ok(r.acts.includes('Kamp Menüsü') && r.acts.includes('Kampı Topla'), 'kampta menü ve toplama eylemi', r.acts);
      t.ok(!r.story, 'hikâye kamp istemiyor');
    });

    await t.step('kamp haritada işaretli ve kayıtla korunur; toplanınca yenisi kurulabilir', async () => {
      const r = await p.evaluate(async () => {
        const C = G.camp, at = [C.x, C.y];
        G.saveGame(true); await G.loadGame(G.slot, 'auto'); UI.closeAll();
        const K = G.camp, back = !!K && Math.abs(K.x - at[0]) < 1 && Math.abs(K.y - at[1]) < 1 && G.ents.includes(K);
        // radar ve harita kampı çizer (UI kampın yerini G.camp'tan okur)
        const saved = G.saveCamps().own;
        TH.goto(K.x + 6, K.y + 4); const ok = TH.act(/^Kampı Topla$/);
        const gone = !G.camp && !G.ents.some(e => e.kind === 'camp');
        TH.goto(B[0], B[1]); CALM(); G.setupCamp(); UI.closeAll();
        const fresh = !!G.camp && Math.abs(G.camp.x - B[0]) < 2;
        G.packCamp();
        return { back, saved: !!saved, ok, gone, fresh };
      });
      t.ok(r.back && r.saved, 'kamp kayıttan aynı yerde geri geldi', r);
      t.ok(r.ok && r.gone, 'kamp toplandı', r);
      t.ok(r.fresh, 'toplandıktan sonra yenisi kuruldu', r);
    });

    await t.step('uzakta unutulan kampa haydutlar yerleşir: haritada haydut kampı, yaklaşınca haydutlar', async () => {
      const r = await p.evaluate(() => {
        const W = G.world;
        TH.goto(A[0], A[1]); CALM(); G.setupCamp(); UI.closeAll();
        const C = G.camp;
        // yakındayken görülür: unutulmaz
        C.seen = G.clock - 5000; G.ownCampTick(); const seenNear = C.seen === G.clock;
        // uzakta, iki günden uzun görülmedi; saat başı olasılık (Math.random sabit)
        TH.goto(A[0] + 2600, A[1]);
        C.seen = G.clock - 3000; C.chkH = -1;
        const rnd0 = Math.random; Math.random = () => 0;
        try { G.ownCampTick(); } finally { Math.random = rnd0; }
        const q = W.pois.find(x => x.dyn && !x.gone);
        const i = q && q.ty * WW + q.tx;
        const out = {
          seenNear, lost: !G.camp && !G.ents.some(e => e.kind === 'camp' && !e.remove), poi: !!q, kind: q && q.kind, known: q && G.discovered.has(q.id),
          fire: q && W.obj[i] === O.CAMPFIRE, tents: q && [[3, -2], [-3, -2]].filter(([dx, dy]) => W.obj[(q.ty + dy) * WW + q.tx + dx] === O.TENT).length,
          light: q && W.lights.some(L => L.type === 'fire' && Math.abs(L.x - q.x) < 2 && Math.abs(L.y - q.y) < 2),
          near: q && Math.hypot(q.x - C.x, q.y - C.y),
        };
        // yaklaşınca haydutlar belirir
        TH.goto(q.x + 300, q.y); G.spawnTick();
        out.bandits = G.ents.filter(e => e.camp === q.pid && e.role === 'bandit' && !e.dead).length;
        // temizlenmeden toplanmaz
        TH.goto(q.x, q.y + 12); out.early = TH.actions();
        window.Q = q;
        return out;
      });
      t.ok(r.seenNear, 'yanındaki kamp unutulmaz');
      t.ok(r.lost && r.poi && r.kind === 'camp' && r.known, 'kamp haydutların oldu, haritada', r);
      t.ok(r.fire && r.tents === 2 && r.light, 'eski kampın yerinde ateş, iki çadır ve ateşin ışığı', r);
      t.ok(r.near < 12, 'kampın kurulduğu yerde', r);
      t.ok(r.bandits >= 3, 'yaklaşınca haydutlar belirdi', r);
      t.ok(!r.early.includes('Kampı Topla'), 'haydutlar yaşarken toplanmaz', r.early);
    });

    await t.step('temizlenen eski kamp toplanır: çadırlar, ateş ve ışığı kalkar; erzak ve para; bir daha haydut gelmez', async () => {
      const r = await p.evaluate(async () => {
        const W = G.world, P = G.player, q = Q;
        TH.goto(q.x + 300, q.y);
        for (const e of G.ents) if (e.camp === q.pid) { e.dead = true; e.hp = 0; e.state = 'dead'; }
        TH.feeds.length = 0; G.spawnTick();
        const cleared = G.campCleared[q.pid] !== undefined, hint = TH.feeds.join(' | ');
        for (const e of G.ents) if (e.kind === 'npc' && e.dead) e.remove = true;
        G.ents = G.ents.filter(e => !e.remove);
        TH.goto(q.x, q.y + 12);
        const acts = TH.actions(), m0 = P.money, j0 = P.count ? P.count('jerky') : (P.inv.jerky || 0);
        const ok = TH.act(/^Kampı Topla$/);
        const i = q.ty * WW + q.tx;
        const res = {
          cleared, hint, acts, ok, gone: q.gone, money: P.money - m0, jerky: (P.count ? P.count('jerky') : (P.inv.jerky || 0)) - j0,
          fire: W.obj[i] === O.CAMPFIRE, tents: [[3, -2], [-3, -2]].filter(([dx, dy]) => W.obj[(q.ty + dy) * WW + q.tx + dx] === O.TENT).length,
          light: W.lights.some(L => L.type === 'fire' && Math.abs(L.x - q.x) < 2 && Math.abs(L.y - q.y) < 2),
        };
        // bir daha haydut gelmez (üç gün sonra da)
        TH.goto(A[0] + 3000, A[1]); G.spawnTick(); G.clock += 1440 * 4; TH.goto(q.x + 300, q.y); G.spawnTick();
        res.respawn = G.ents.filter(e => e.camp === q.pid && !e.dead).length;
        // kayıttan sonra da yok
        G.saveGame(true); await G.loadGame(G.slot, 'auto'); UI.closeAll();
        const q2 = G.world.pois.find(x => x.id === q.id);
        res.after = { has: !!q2, gone: q2 && q2.gone, fire: G.world.obj[i] === O.CAMPFIRE };
        return res;
      });
      t.ok(r.cleared, 'kamp temizlendi'); t.ok(/kampı toplayabilirsin/.test(r.hint), 'toplanabileceği söylendi', r.hint);
      t.ok(r.acts.includes('Kampı Topla') && r.acts.includes('Kampı Sahiplen'), 'ateşin başında topla ve sahiplen', r.acts);
      t.ok(r.ok && r.gone, 'kamp toplandı', r);
      t.ok(r.money > 0 && r.jerky > 0, 'para ve erzak', r);
      t.ok(!r.fire && r.tents === 0 && !r.light, 'ateş, çadırlar ve ışık kalktı', r);
      t.eq(r.respawn, 0, 'bir daha haydut gelmez');
      t.ok(r.after.has && r.after.gone && !r.after.fire, 'kayıttan sonra da toplanmış', r.after);
    });

    await t.step('dünyanın haydut kampı temizlenince sahiplenilir: kamp senin olur, çadırları kalkar; kayıttan sonra da', async () => {
      const r = await p.evaluate(async () => {
        const W = G.world, q = WCAMP;
        if (!q) return { none: true };
        TH.goto(q.x + 300, q.y + 40); G.spawnTick();
        const n = G.ents.filter(e => e.camp === q.pid && !e.dead).length;
        for (const e of G.ents) if (e.camp === q.pid) { e.dead = true; e.hp = 0; e.state = 'dead'; }
        G.spawnTick();
        for (const e of G.ents) if (e.kind === 'npc' && e.dead) e.remove = true;
        G.ents = G.ents.filter(e => !e.remove);
        const tents0 = () => { let k = 0; for (let ty = q.ty - 6; ty <= q.ty + 6; ty++) for (let tx = q.tx - 6; tx <= q.tx + 6; tx++) if (W.obj[ty * WW + tx] === O.TENT) k++; return k; };
        const t0 = tents0();
        TH.goto(q.x, q.y + 12);
        const acts = TH.actions(), ok = TH.act(/^Kampı Sahiplen$/);
        const C = G.camp, mine = !!C && Math.hypot(C.x - q.x, C.y - q.y) < 2, t1 = tents0();
        G.saveGame(true); await G.loadGame(G.slot, 'auto'); UI.closeAll();
        const q2 = G.world.pois.find(x => x.id === q.id), K = G.camp;
        let t2 = 0; for (let ty = q.ty - 6; ty <= q.ty + 6; ty++) for (let tx = q.tx - 6; tx <= q.tx + 6; tx++) if (G.world.obj[ty * WW + tx] === O.TENT) t2++;
        // haritada ve radarda kalkar (gone), kampın kendisi senin işaretinle
        return { n, t0, acts, ok, mine, t1, gone: q2 && q2.gone, t2, camp: !!K && Math.hypot(K.x - q.x, K.y - q.y) < 2 };
      });
      if (r.none) return;
      t.ok(r.n >= 3 && r.t0 >= 3, 'kampta haydutlar ve çadırlar vardı', r);
      t.ok(r.acts.includes('Kampı Sahiplen'), 'sahiplenme eylemi', r.acts);
      t.ok(r.ok && r.mine, 'kamp artık senin', r);
      t.eq(r.t1, 0, 'haydutların çadırları kalktı');
      t.ok(r.gone && r.t2 === 0 && r.camp, 'kayıttan sonra da: dünya kampı yok, kampın orada', r);
    });
  },
};
