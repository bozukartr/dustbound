'use strict';
/* Ashcombe yadigârları (js/heirlooms.js): on eşsiz parça haritanın on ayrı yerinde, her biri başka bir yolla bulunur
   (posta arabası enkazının ve karaya oturan geminin sandığı, Hollow Rock'ta bir evin çekmecesi, deniz feneri, kalenin
   mahzenindeki kilitli maaş sandığı, bir arka ofisin kasası, devrilmiş yük arabasının sürücüsünün hediyesi, münzevinin
   takası, maden galerisi, darağacı); bulunan parça bir daha çıkmaz; satılmaz, atılmaz. Saint Clement'teki özel kulüpte
   Cornelius Ashcombe okuma odasında oturur; yadigâr taşıyan üye olmayanı da içeri alırlar; parçaları teslim alır, onuncu
   gelince 20.000 $ öder. Liste günlükte; durum kayıtta kalır; eski kayıtta önceden aranan çekmece yeniden aranabilir. */
module.exports = {
  name: 'Ashcombe yadigârları',
  timeout: 240000,
  async run(t) {
    const p = await t.newGame();
    const wait = (ms) => p.evaluate((ms) => new Promise(r => setTimeout(r, ms)), ms);
    await p.evaluate(() => {
      UI.closeAll(); G.godMode = true;
      G.clock = Math.floor(G.clock / 1440) * 1440 + 13 * 60;
      window.HAS = (id) => G.player.has(id);
      window.ALL = () => HEIRLOOMS.map(h => h.id).filter(id => G.heirFound(id));
      window.IT = () => { UI._scanT = 0; const it = G.findInteraction(); return it ? { label: it.label, acts: it.actions.map(a => a.n) } : null; };
    });

    await t.step('on yadigâr: eşya tablosunda, simgeli, satılmaz, atılmaz; on ayrı kaynak', async () => {
      const r = await p.evaluate(() => {
        const ids = HEIRLOOMS.map(h => h.id), srcs = new Set(HEIRLOOMS.map(h => h.src));
        const bad = ids.filter(id => !ITEMS[id] || ITEMS[id].c !== 'heirloom' || ITEMS[id].max !== 1 || !ITEM_ICON[id]);
        const sell = ids.filter(id => Object.keys(SHOPS).some(s => G.sellPrice(id, s) > 0));
        G.player.addItem('hl_watch', 1, true);
        const m = UI.openSatchel(); m.tab = 3; m.render();
        const k = m.items.findIndex(it => it.id === 'hl_watch'), inBag = k >= 0;
        // "Bir Tane At" (alt tuşu): seçili eşya yadigârsa atılmaz
        const el = m.el.querySelector(`[data-i="${k}"]`); if (el) m.focusEl = el;
        if (m.onAlt) m.onAlt(m); UI.closeAll();
        const kept = HAS('hl_watch');
        G.player.removeItem('hl_watch', 1);
        return { n: ids.length, srcs: srcs.size, bad, sell, inBag, kept };
      });
      t.eq([r.n, r.srcs], [10, 10], 'on parça, on ayrı kaynak');
      t.eq(r.bad, [], 'her biri yadigâr türünde, tek, simgeli');
      t.eq(r.sell, [], 'hiçbir dükkân almaz');
      t.ok(r.inBag && r.kept, 'heybede Av & Değerli bölmesinde; atılmaz', r);
    });

    await t.step('sandıklar, çekmece, fener, mahzen, ofis kasası, maden, darağacı: her biri yerinde ve yalnızca bir kez', async () => {
      const r = await p.evaluate(async () => {
        const W = G.world, P = G.player, out = {};
        // posta arabası enkazı ve karaya oturan gemi: sandık
        for (const [loot, id] of [['wreck', 'hl_watch'], ['ship', 'hl_spyglass']]) {
          const e = [...W.chests.entries()].find(([, c]) => c.loot === loot);
          G.openChest(e[0], e[1]);
          const once = HAS(id);
          G.openChest(e[0], e[1]);
          out[loot] = once && P.count(id) === 1;
        }
        // Hollow Rock: evin çekmecesi (harabe)
        const house = W.buildings.find(b => b.type === 'ruin' && b.rk === 'house'), di = (house.y + 1) * WW + house.x + 4;
        out.drawerObj = W.obj[di] === O.DRESSER;
        G.searchDone(house, di, O.DRESSER, G.searchSpec(O.DRESSER));
        out.ruin = HAS('hl_ring');
        // deniz feneri: tepesinde fenercinin dolabı
        const lh = W.buildings.find(b => b.type === 'lighthouse');
        G.climbLighthouse(lh); G.climbLighthouse(lh);
        out.light = HAS('hl_compass') && P.count('hl_compass') === 1;
        // kalenin kışlasının mahzeni: kilitli maaş sandığı
        const bar = W.buildings.find(b => b.type === 'ruin' && b.rk === 'barracks');
        G.setFloor(bar, -1);
        const ci = (bar.y + 3) * WW + bar.x + 6;
        out.chestObj = W.obj[ci] === O.HOMECHEST;
        G.searchDone(bar, ci, O.HOMECHEST, G.searchSpec(O.HOMECHEST));
        G.setFloor(bar, 0);
        out.cellar = HAS('hl_derringer');
        // arka ofis: tapu kasada
        const ob = G.heirOfficeB(), a = ob.off;
        let si = -1;
        for (let y = a.y + 1; y < a.y + a.h && si < 0; y++) for (let x = a.x; x < a.x + a.w; x++) if (W.obj[y * WW + x] === O.SAFE) { si = y * WW + x; break; }
        out.officeType = ob.type; out.safe = si >= 0;
        G.searchDone(ob, si, O.SAFE, G.searchSpec(O.SAFE));
        out.office = HAS('hl_deed');
        // maden: içinde yürünür (js/underground.js); broş, yadigâr işaretli teneke kutudan çıkar
        P.addItem('lantern', 1, true); P.addItem('pickaxe', 1, true); G.law.level = 0;
        const mine = W.buildings.find(b => b.type === 'mineentrance' && !b.cave), wait = async (f, ms = 6000) => { for (let q = 0; q < ms / 50 && !f(); q++) await new Promise(res => setTimeout(res, 50)); return f(); };
        P.riding = null; P.carry = null; P.x = mine.door.x; P.y = mine.door.y; G.exploreMine(mine);
        for (let lv = 0; lv < 2 && !HAS('hl_brooch'); lv++) {
          if (!await wait(() => G.upB === mine && mine.depth && mine.depth.level === lv)) break;
          const go = (s) => { P.x = (mine.x + s.x + 0.5) * TS; P.y = (mine.y + s.y + 0.5) * TS; const h = Underground.targets(G, mine, 60).find(q => q.key === s.key); if (h) h.actions[0].fn(); UI.closeAll(); };
          const hs = mine.depth.spots.find(s => s.find && s.find[5]); if (hs) { go(hs); break; }
          const dn = mine.depth.spots.find(s => s.ch === 'D'); if (dn) go(dn);
        }
        out.mineAt = [!!G.upB, mine.depth && mine.depth.level];
        out.mine = HAS('hl_brooch');
        // darağacı: direğin dibindeki oyuk (etkileşim, sonra arama)
        const hp = W.pois.find(q => q.id === 'hanging');
        out.gallowsObj = W.obj[hp.ty * WW + hp.tx] === O.GALLOWS;
        TH.goto(hp.tx * TS + 8, hp.ty * TS + 8 + 16); G.player.ang = -Math.PI / 2; G.update(0.016);
        out.gallowsIt = IT();
        G.heirGallows();
        out.gallows = HAS('hl_cufflinks');
        TH.goto(hp.tx * TS + 8, hp.ty * TS + 8 + 16); G.update(0.016);
        out.gallowsAfter = IT();
        UI.closeAll();
        return out;
      });
      t.ok(r.wreck && r.ship, 'posta arabası enkazının ve geminin sandığı (ikinci açılışta yine yok)', r);
      t.ok(r.drawerObj && r.ruin, 'Hollow Rock evinin çekmecesi', r);
      t.ok(r.light, 'deniz feneri (bir kez)', r);
      t.ok(r.chestObj && r.cellar, 'kalenin mahzenindeki maaş sandığı', r);
      t.ok(r.safe && r.office, 'arka ofisin kasası (' + r.officeType + ')', r);
      t.ok(r.mine, 'maden galerisi', r);
      t.ok(r.gallowsObj && r.gallowsIt && r.gallowsIt.acts.includes('Direğin Dibini Ara') && r.gallows, 'darağacının direği', r);
      t.ok(!r.gallowsAfter || !r.gallowsAfter.acts.includes('Direğin Dibini Ara'), 'bulunduktan sonra direkte arama yok', r.gallowsAfter);
    });

    await t.step('yük arabasının sürücüsü madalyonu ilk yardımda verir, ikincisinde vermez; münzevi üç ginsenge takas eder', async () => {
      const r = await p.evaluate(() => {
        const P = G.player, out = {};
        const help = () => {
          const d = new NPC(P.x + 20, P.y, 'clerk', {}); G.addEnt(d);
          const w = { remove: false }, ev = { type: 'wreck', drv: d, w, loaded: 2, robbed: false, town: null };
          G.wrDone(ev); w.remove = true; d.remove = true;
        };
        const f0 = ALL().length;
        help(); out.first = HAS('hl_locket') && ALL().length === f0 + 1;
        help(); out.second = P.count('hl_locket') === 1 && ALL().length === f0 + 1;
        // münzevi: ginsengsiz ister, üç ginsengle verir
        const hb = G.heirHermitB();
        TH.goto(hb.door.x, hb.door.y + 4); G.update(0.016);
        out.door = IT();
        P.removeItem('ginseng', 99);
        G.heirHermit(); UI.closeAll();
        out.noGin = !HAS('hl_musicbox');
        P.addItem('ginseng', 3, true);
        G.heirHermit(); UI.closeAll();
        out.hermit = HAS('hl_musicbox') && P.count('ginseng') === 0;
        out.all = ALL().length;
        return out;
      });
      t.ok(r.first && r.second, 'madalyon yalnızca ilk yardımda', r);
      t.ok(r.door && r.door.acts.includes('Müzik Kutusunu Sor'), 'münzevinin kapısında soru', r.door);
      t.ok(r.noGin && r.hermit, 'münzevi ginseng karşılığı verir', r);
      t.eq(r.all, 10, 'on parçanın hepsi bulundu');
    });

    await t.step('kulüp: Ashcombe okuma odasında oturur; yadigâr taşıyan üye olmayan içeri alınır; liste günlükte', async () => {
      const r = await p.evaluate(() => {
        const W = G.world, P = G.player, club = W.buildings.find(b => b.type === 'club');
        G.club = null;
        const guest = G.doorOpen(club);
        TH.goto(club.door.x, club.door.y + 30); G._heirT = 0; G.heirSync();
        const e = G.ents.find(x => x.heirNpc && !x.remove);
        const out = { guest, npc: !!e };
        if (!e) return out;
        out.inClub = W.buildingAtPx(e.x, e.y) === club; out.sit = e.state === 'sit';
        out.acts = G.npcActions(e).map(a => a.n);
        // tanış: liste günlüğe düşer
        G.npcActions(e).find(a => /ile Konuş/.test(a.n)).fn(); UI.closeAll();
        const j = UI.journalTab('dunya').join('');
        out.journal = /Ashcombe Yadigârları/.test(j) && (j.match(/jr-note/g) || []).length >= 10;
        window.HN = e;
        return out;
      });
      t.ok(r.guest, 'yanında yadigâr olan üye olmayana kapı açık', r);
      t.ok(r.npc && r.inClub && r.sit, 'Ashcombe kulübün içinde oturuyor', r);
      t.ok(r.acts && r.acts.some(a => /ile Konuş/.test(a)) && r.acts.some(a => /Yadigârları Teslim Et \(10\)/.test(a)), 'konuşma ve teslim', r.acts);
      t.ok(r.journal, 'günlükte on parçanın listesi', r);
    });

    await t.step('teslim: on parça vitrine, 20.000 $ ödeme bir kez; kayıtta kalır, Ashcombe çoğalmaz', async () => {
      const r = await p.evaluate(async () => {
        const P = G.player, m0 = P.money, W = G.world;
        G.npcActions(HN).find(a => /Teslim Et/.test(a.n)).fn();
        const out = { paid: +(P.money - m0).toFixed(2), left: HEIRLOOMS.filter(h => HAS(h.id)).length, st: !!G.heir.paid, given: Object.keys(G.heir.given).length };
        out.after = G.npcActions(HN).map(a => a.n);
        out.club = G.doorOpen(W.buildings.find(b => b.type === 'club'));   // teslimden sonra misafir değil
        G.saveGame(true, 'manual');
        await G.loadGame(G.slot, 'manual');
        const club = G.world.buildings.find(b => b.type === 'club');
        TH.goto(club.door.x, club.door.y + 30);
        for (let k = 0; k < 3; k++) { G._heirT = 0; G.heirSync(); }
        out.load = { paid: !!G.heir.paid, given: Object.keys(G.heir.given).length, found: Object.keys(G.heir.found).length, npcs: G.ents.filter(x => x.heirNpc && !x.remove).length };
        return out;
      });
      t.eq(r.paid, 20000, '20.000 $ ödendi');
      t.ok(r.left === 0 && r.st && r.given === 10, 'on parça teslim edildi', r);
      t.ok(!r.after.some(a => /Teslim/.test(a)), 'tekrar teslim yok', r.after);
      t.ok(!r.club, 'teslimden sonra üye olmayana kapı kapalı', r);
      t.eq(r.load, { paid: true, given: 10, found: 10, npcs: 1 }, 'kayıttan döner, tek Ashcombe');
    });

    await t.step('eski kayıt: önceden aranmış çekmece ve mahzen sandığı yeniden aranabilir; ilerleme yüzdesinde yadigârlar', async () => {
      const r = await p.evaluate(() => {
        const W = G.world, house = W.buildings.find(b => b.type === 'ruin' && b.rk === 'house'), bar = W.buildings.find(b => b.type === 'ruin' && b.rk === 'barracks');
        const di = (house.y + 1) * WW + house.x + 4, ci = (bar.y + 3) * WW + bar.x + 6;
        W.searched.set(di, 1e9); W.searched.set(-(ci + 1), 1e9);
        G.loadHeir(undefined);
        const part = G.progressHtml().match(/Ashcombe yadigârları<\/span><em>(\d+)\/(\d+)/);
        return { drawer: W.searched.has(di), chest: W.searched.has(-(ci + 1)), fresh: Object.keys(G.heir.found).length, part: part ? [+part[1], +part[2]] : null };
      });
      t.ok(!r.drawer && !r.chest && r.fresh === 0, 'eski kayıtta yadigârlı eşyalar yeniden aranabilir', r);
      t.eq(r.part, [0, 10], 'ilerlemede yadigâr kalemi');
    });
  },
};
