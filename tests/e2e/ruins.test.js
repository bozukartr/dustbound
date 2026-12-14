'use strict';
/* Harabeler, gizli mahzen ve arka ofis (js/ruins.js): Hollow Rock ve yıkık kalenin yapılarına girilir; eşyalar tek tek
   aranır, açık kalır, elle konmuş ganimet ve mektuplar çıkar; molozun altından mahzen kapağı çıkar, mahzene merdivenle
   inilir, kilitli kasa maymuncukla açılır, merdivenden çıkılır; aranan eşyalar ve mahzen kayıtta kalır; işletmenin arka
   ofisi binanın arkasına bitişik ayrı bir yapıdır: salonun arka duvarındaki kapısı kilitlidir, maymuncukla açılır, içindeki
   eşya aranır, bir hafta sonra yine doludur; 3B'de ofis kendi parçasıdır ve yalnızca içindeyken kesitte alçalır. */
module.exports = {
  name: 'Harabeler, mahzen ve arka ofis',
  timeout: 240000,
  async run(t) {
    const p = await t.newGame();
    await p.evaluate(() => {
      UI.closeAll(); G.godMode = true;
      G.clock = Math.floor(G.clock / 1440) * 1440 + 13 * 60;
      window.RB = (rk) => G.world.buildings.find(b => b.type === 'ruin' && b.rk === rk);
      // yapının yerel karosuna (lx, ly) bakan, yanındaki boş karoda dur
      window.STAND = (b, lx, ly) => {
        const W = G.world, cx = (b.x + lx) * TS + 8, cy = (b.y + ly) * TS + 8;
        for (const [dx, dy] of [[0, 16], [16, 0], [-16, 0], [0, -16], [16, 16], [-16, 16]]) {
          const x = cx + dx, y = cy + dy;
          if (W.buildingAtPx(x, y) === b && !W.blocked(x, y, 4)) { TH.goto(x, y); G.player.ang = Math.atan2(cy - y, cx - x); G.update(0.016); return [x, y]; }
        }
        return null;
      };
      window.IT = () => { UI._scanT = 0; const it = G.findInteraction(); return it ? { label: it.label, acts: it.actions.map(a => a.n), hold: it.actions.map(a => a.hold || 0) } : null; };
      window.DO = (re) => { const it = G.findInteraction(); const a = it && it.actions.find(x => re.test(x.n)); if (!a) return false; a.fn(); return true; };
    });

    await t.step('harabelere girilir: beş yapı elle döşenmiş, kapıları açık, kapıda arama yok', async () => {
      const r = await p.evaluate(() => {
        const W = G.world, R = W.buildings.filter(b => b.type === 'ruin');
        const out = R.map(b => {
          const P = RUIN_PLANS[b.rk];
          let match = 0, total = 0;
          P.m.forEach((line, r) => { for (let c = 0; c < line.length; c++) { const v = INT_KEY[line[c]]; if (!v) continue; total++; if (W.obj[(b.y + r + 1) * WW + b.x + c + 1] === v) match++; } });
          return { rk: b.rk, enter: b.enter, w: b.w, h: b.h, ok: b.w === P.w && b.h === P.h, match, total, door: G.doorOpen(b) };
        });
        const sal = R.find(b => b.rk === 'saloon');
        TH.goto(sal.door.x, sal.door.y + 4); G.update(0.016);
        const atDoor = TH.actions();
        TH.inside(sal); G.update(0.016);
        return { out, atDoor, inside: G.insideB === sal, n: R.length };
      });
      t.eq(r.n, 5, 'beş harabe');
      for (const b of r.out) {
        t.ok(b.enter && b.ok && b.door, 'harabeye girilir, boyu planınki, kapısı açık', b);
        t.ok(b.match >= b.total - 2, 'eşyalar plandaki yerlerinde (kapı önü boş kalabilir)', b);
      }
      t.ok(!r.atDoor.some(a => /Harabeyi Ara/.test(a)), 'kapının önünde "Harabeyi Ara" yok', r.atDoor);
      t.ok(r.inside, 'oyuncu saloonun içinde');
    });

    await t.step('eşyalar tek tek aranır: dolap açık kalır, defter sayfası okunur, ikinci kez aranmaz', async () => {
      const r = await p.evaluate(() => {
        const b = RB('saloon'), P = G.player;
        STAND(b, 5, 1);
        const before = IT(), m0 = P.money;
        TH.feeds.length = 0;
        DO(/Dolabı Aç/);
        const key = (b.y + 1) * WW + b.x + 5;
        const info = UI.top() && UI.top().el.textContent;
        UI.closeAll();
        return { before, open: G.searchedAt(b, key), money: +(P.money - m0).toFixed(2), info, after: IT(), notes: Object.keys(G.ruinNotes), feeds: TH.feeds.slice() };
      });
      t.eq(r.before && r.before.label, 'Dolap', 'dolabın adı', r.before);
      t.ok(r.before.acts.includes('Dolabı Aç') && r.before.hold[0] > 0.5, 'Q basılı tutulan arama işi', r.before);
      t.ok(r.open, 'dolap açık kaldı');
      t.ok(r.money > 0, 'dolaptan para çıktı', r);
      t.ok(/Abner Cole/.test(r.info || '') && r.notes.includes('hr_saloon'), 'defter sayfası açıldı ve kaydedildi', r);
      t.ok(!r.after || r.after.label !== 'Dolap', 'aranmış dolap yeniden aranmaz', r.after);
      // bar: bitişik bar karoları tek eşya
      const bar = await p.evaluate(() => {
        const b = RB('saloon');
        STAND(b, 2, 2);
        const it = IT();
        DO(/Barın Arkasını Ara/);
        return { it, all: [1, 2, 3, 4].map(x => G.searchedAt(b, (b.y + 2) * WW + b.x + x)) };
      });
      t.ok(bar.it && /Bar/.test(bar.it.label), 'bar aranır', bar.it);
      t.eq(bar.all, [false, true, true, false], 'barın bütün karoları birlikte açık, yanındakiler değil');
    });

    await t.step('molozun altından mahzen kapağı çıkar; mahzene inilir, iskeletin cebinde not, kasa maymuncukla açılır', async () => {
      const r = await p.evaluate(() => {
        const b = RB('saloon'), W = G.world, P = RUIN_PLANS.saloon, i = (b.y + P.hatch[1]) * WW + b.x + P.hatch[0];
        STAND(b, P.hatch[0], P.hatch[1]);
        const rub = IT();
        DO(/Molozu Kaldır/);
        UI.closeAll();
        const trap = W.obj[i] === O.TRAPDOOR;
        STAND(b, P.hatch[0], P.hatch[1]);
        const down = IT();
        DO(/Mahzene İn/);
        return { rub, trap, down };
      });
      t.ok(r.rub && r.rub.acts.includes('Molozu Kaldır'), 'moloz kaldırılır', r.rub);
      t.ok(r.trap, 'molozun altından kapak çıktı');
      t.ok(r.down && r.down.acts.includes('Mahzene İn'), 'kapaktan inilir', r.down);
      await p.waitForFunction(() => G.upB && G.upB.floor === -1 && !UI.isModal(), null, { timeout: 5000 });
      const c = await p.evaluate(() => {
        const b = RB('saloon'), W = G.world, P = RUIN_PLANS.saloon, L = (P.hatch[1] + b.y) * WW + b.x + P.hatch[0];
        const out = { floor: b.floor, ladder: W.obj[L] === O.LADDER, inside: W.buildingAtPx(G.player.x, G.player.y) === b, doorWall: W.solid[b.doorI] };
        STAND(b, 3, 3);
        out.bones = IT();
        TH.feeds.length = 0;
        DO(/Ceplerini Ara/);
        out.note = UI.top() && UI.top().el.textContent;
        UI.closeAll();
        out.watch = G.player.has('pocket_watch');
        // kasa: maymuncuk yoksa yoklanır; varsa kilit oyunu açılır
        STAND(b, 6, 3);
        out.safe0 = IT();
        G.player.addItem('lockpick', 3, true);
        out.safe1 = IT();
        const m0 = G.player.money;
        DO(/Maymuncukla Aç/);
        const m = UI.top();
        out.lp = !!(m && m.lock);
        for (let k = 0; k < 8 && m && m.lock && !m.lock.done; k++) { m.lock.pos = m.lock.zone; m.tryPin(); }
        out.gain = +(G.player.money - m0).toFixed(2);
        out.necklace = G.player.has('necklace');
        // ground floor barrel at (1,1) was not searched by the cellar barrel
        STAND(b, 1, 1);
        DO(/Fıçıya Bak/);
        out.cellarKey = W.searched.has(-((b.y + 1) * WW + b.x + 1 + 1));
        out.groundKey = W.searched.has((b.y + 1) * WW + b.x + 1);
        return out;
      });
      t.eq([c.floor, c.ladder, c.inside], [-1, true, true], 'mahzendesin, merdiven kapağın altında');
      t.ok(c.doorWall !== 3 && c.doorWall !== 0, 'mahzende kapı yok (kapının yeri duvar)', c.doorWall);
      t.ok(c.bones && c.bones.label === 'İskelet', 'iskelet aranır', c.bones);
      t.ok(/Kilerdeki Son Satırlar/.test(c.note || '') && c.watch, 'iskeletin cebinde saat ve son not', c);
      t.ok(c.safe0 && c.safe0.acts.includes('Kilidi Yokla'), 'maymuncuk yokken kilit yoklanır', c.safe0);
      t.ok(c.safe1 && c.safe1.acts.includes('Maymuncukla Aç'), 'maymuncukla açılır', c.safe1);
      t.ok(c.lp && c.gain >= 30 && c.necklace, 'kasadan para ve kolye', c);
      t.ok(c.cellarKey && !c.groundKey, 'mahzendeki fıçı zemin kattakinden ayrı sayılır', c);
      await p.evaluate(() => { UI.closeAll(); const b = RB('saloon'); STAND(b, ...RUIN_PLANS.saloon.hatch); DO(/Yukarı Çık/); });
      await p.waitForFunction(() => !G.upB && !UI.isModal(), null, { timeout: 5000 });
      const u = await p.evaluate(() => {
        const b = RB('saloon'), W = G.world, P = RUIN_PLANS.saloon;
        return { floor: b.floor, trap: W.obj[(b.y + P.hatch[1]) * WW + b.x + P.hatch[0]] === O.TRAPDOOR, inside: W.buildingAtPx(G.player.x, G.player.y) === b, door: W.solid[b.doorI] };
      });
      t.eq([u.floor, u.trap, u.inside, u.door], [0, true, true, 3], 'merdivenden çıkıldı: zemin kat, kapak açık, kapı yerinde');
    });

    await t.step('kayıt: aranan eşyalar, açılan kapak ve mahzen kayıtta kalır', async () => {
      const r = await p.evaluate(async () => {
        const b0 = RB('saloon'), P = RUIN_PLANS.saloon;
        G.setFloor(b0, -1); STAND(b0, 3, 2);
        G.saveGame(true, 'manual');
        await G.loadGame(G.slot, 'manual');
        const b = RB('saloon'), W = G.world, hi = (b.y + P.hatch[1]) * WW + b.x + P.hatch[0];
        const out = { floor: b.floor, up: G.upB === b, notes: Object.keys(G.ruinNotes).sort() };
        G.setFloor(b, 0);
        out.trap = W.obj[hi] === O.TRAPDOOR;
        out.cab = G.searchedAt(b, (b.y + 1) * WW + b.x + 5);
        return out;
      });
      t.eq([r.floor, r.up], [-1, true], 'mahzende kaydedilen oyun mahzende açılır');
      t.ok(r.trap && r.cab, 'kapak ve açılmış dolap kayıttan döndü', r);
      t.eq(r.notes, ['hr_abner', 'hr_saloon'], 'okunan notlar');
    });

    await t.step('üç çizici harabeyi, açık eşyaları ve mahzeni hatasız çizer; mahzen karanlık, dışı kapalı', async () => {
      const frames = (n) => p.evaluate((n) => new Promise(r => { let k = 0; const f = () => (++k >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
      const lum = () => p.evaluate(() => {
        const c = G.canvas, d = G.ctx.getImageData(0, 0, c.width, c.height).data, P = G.player, ds = c.width / G.vw;
        // oyuncunun çevresi (ortası) ve uzak köşe (yapının dışı)
        const at = (x, y) => { let s = 0, n = 0; for (let yy = y - 6; yy < y + 6; yy++) for (let xx = x - 6; xx < x + 6; xx++) { const k = (yy * c.width + xx) * 4; s += d[k] + d[k + 1] + d[k + 2]; n++; } return s / n / 3; };
        return { mid: at(c.width >> 1, c.height >> 1), corner: at(Math.round(c.width * 0.08), Math.round(c.height * 0.15)) };
      });
      const out = {};
      for (const [k, gfx] of [['cl', 1], ['hy', 0], ['3d', 2]]) {
        await p.evaluate((gfx) => {
          window.__d3Soft = true; window.__hySoft = true;
          UI.closeAll(); G.clock = Math.floor(G.clock / 1440) * 1440 + 13 * 60;
          G.settings.gfx = gfx; G.settings.gfxAuto = false; G.applySettings();
          const b = RB('saloon');
          if (G.upB) G.setFloor(G.upB, 0);
          TH.inside(b); G.player.lantern = false;
        }, gfx);
        await frames(gfx === 2 ? 6 : 4); await t.sleep(gfx === 2 ? 1200 : 300); await frames(3);
        const up = await lum();
        await p.evaluate(() => { const b = RB('saloon'), H = RUIN_PLANS.saloon.hatch; G.setFloor(b, -1); G.cellarPlace(b, (b.y + H[1]) * WW + b.x + H[0]); });
        await frames(gfx === 2 ? 6 : 4); await t.sleep(gfx === 2 ? 1200 : 300); await frames(3);
        const down = await lum();
        out[k] = { up, down };
        await p.evaluate(() => { const b = RB('saloon'); G.setFloor(b, 0); });
      }
      await p.evaluate(() => { G.settings.gfx = 1; G.applySettings(); });
      for (const k of ['cl', 'hy', '3d']) {
        const o = out[k];
        t.ok(o.down.corner < 12, k + ': mahzende yapının dışı kapalı', o);
        t.ok(o.down.mid < o.up.mid - 8, k + ': fenersiz mahzen yukarıdan karanlık', o);
      }
    });

    await t.step('arka ofis ayrı yapı: salonun arka duvarındaki kilitli kapı maymuncukla açılır, içindeki masa aranır, haftaya yine dolu', async () => {
      const r = await p.evaluate(() => {
        const W = G.world, b = W.buildings.find(x => x.off && x.type === 'bank' && x.town), P = G.player;
        window.OB = b;
        const a = b.off, di = b.y * WW + a.dx;
        let own = 0, n = 0;
        for (let ty = a.y; ty < a.y + a.h; ty++) for (let tx = a.x; tx < a.x + a.w; tx++) { n++; if (W.bid[ty * WW + tx] === b.id && (W.flags[ty * WW + tx] & 16)) own++; }
        // kapı sütununda salondan ofisin ön sırasına yürünebilir mi (oyuncunun gövdesiyle)
        window.OPASS = () => { for (let y = (b.y + 1) * TS + 8; y >= (b.y - 1) * TS + 8; y -= 2) if (W.blocked(a.dx * TS + 8, y, P.r || 4)) return false; return true; };
        const out = { type: b.type, behind: a.y + a.h === b.y && a.x >= b.x && a.x + a.w <= b.x + b.w, own, n, door: W.obj[di] === O.RDOOR, wall: W.solid[di], pass0: OPASS() };
        G.clock = Math.floor(G.clock / 1440) * 1440 + 23 * 60;   // gece: banka kapalı, ön kapı maymuncukla açılmış
        b.picked = G.day;
        TH.goto(a.dx * TS + 8, (b.y + 1) * TS + 8); G.player.ang = -Math.PI / 2; G.update(0.016);
        out.it = IT();
        out.hall = G.insideB === b && !G.inOfficeP(b);
        G.player.addItem('lockpick', 2, true);
        DO(/Maymuncukla Aç/);
        const m = UI.top();
        for (let k = 0; k < 8 && m && m.lock && !m.lock.done; k++) { m.lock.pos = m.lock.zone; m.tryPin(); }
        out.open = b.offOpen; out.wall2 = W.solid[di]; out.pass1 = OPASS();
        return out;
      });
      t.ok(r.behind && r.own === r.n, 'ofis ana binanın arkasında ayrı yapı, karoları binanın iç mekânı', r);
      t.ok(r.door && r.wall === 1 && !r.pass0, 'kapı salonun arka duvarında, kilitliyken geçilmez', r);
      t.ok(r.hall && r.it && /Kilitli/.test(r.it.label) && r.it.acts.includes('Maymuncukla Aç'), 'salondan kilitli kapı maymuncukla açılır', r.it);
      t.ok(r.open && r.wall2 === 0 && r.pass1, 'kapı açıldı, ofise yürünür', r);
      const s = await p.evaluate(() => {
        const b = OB, W = G.world, P = G.player, a = b.off;
        UI.closeAll();
        let desk = -1;
        for (let ty = a.y + 1; ty < a.y + a.h && desk < 0; ty++) for (let tx = a.x; tx < a.x + a.w; tx++) if (W.obj[ty * WW + tx] === O.DESK) { desk = ty * WW + tx; break; }
        STAND(b, desk % WW - b.x, Math.floor(desk / WW) - b.y);
        const it = IT(), m0 = P.money;
        DO(/Çekmeceleri Ara/);
        const out = { it, open: G.searchedAt(b, desk), gain: +(P.money - m0).toFixed(2), inOff: G.inOfficeP(b), inside: G.insideB === b };
        G.advanceClock(8 * 1440);
        out.later = G.searchedAt(b, desk);
        out.stay = !!b.offOpen;   // içerideyken kapı arkandan kilitlenmez
        TH.goto(b.door.x, b.door.y - 12); G.officeSync(b);
        out.locked = !b.offOpen && !OPASS();
        return out;
      });
      t.ok(s.inOff && s.inside && s.it && s.it.label === 'Yazı Masası', 'ofisin içinde masa (oyuncu hâlâ binanın içinde)', s);
      t.ok(s.open, 'çekmeceler açık kaldı', s);
      t.ok(!s.later, 'bir hafta sonra ofis yine dolu', s);
      t.ok(s.stay && s.locked, 'içerideyken kapı açık kalır, çıkınca kilitlenir', s);
    });

    await t.step('3B: ofis kendi parçası; salondayken çatısı yerinde, ofisteyken kesitte ve iç mekân ışığında', async () => {
      const frames = (n) => p.evaluate((n) => new Promise(r => { let k = 0; const f = () => (++k >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
      const state = () => p.evaluate(() => {
        const sc = D3.state.scene, pt = sc && sc.bparts.get(OB.id), v = D3.state.view;
        return pt ? { inside: G.insideB === OB, cut: pt.cut, ann: !!pt.ann, acut: !!(pt.ann && pt.ann.cut), rect: v && v.indoor ? v.indoor.length : 0 } : null;
      });
      await p.evaluate(() => {
        window.__d3Soft = true;
        UI.closeAll(); G.clock = Math.floor(G.clock / 1440) * 1440 + 13 * 60;
        G.settings.gfx = 2; G.settings.gfxAuto = false; G.applySettings();
        const b = OB, a = b.off; b.offPicked = G.day; G.officeSync(b);
        TH.goto(a.dx * TS + 8, (b.y + 2) * TS + 8);
      });
      await frames(8); await t.sleep(1500); await frames(4);
      const hall = await state();
      await p.evaluate(() => { const b = OB, a = b.off; TH.goto(a.dx * TS + 8, (b.y - 1) * TS + 8); });
      await frames(6); await t.sleep(600); await frames(3);
      const off = await state();
      await p.evaluate(() => { G.settings.gfx = 1; G.applySettings(); });
      t.ok(hall && hall.ann && hall.inside && hall.cut && !hall.acut && hall.rect === 5, 'salonda: bina kesitte, ofis örtülü', hall);
      t.ok(off && off.inside && off.cut && off.acut && off.rect === 9, 'ofiste: ofis kesitte, içi iç mekân', off);
    });

    await t.step('eski kayıt: ofisin içinde yüklenen oyuncu kilitli kalmaz; sonradan dikilen yapı ofisin yerine düşerse ofis kalkar', async () => {
      const q = await p.evaluate(async () => {
        const b = OB, a = b.off;
        b.offPicked = G.day; G.officeSync(b);
        TH.goto(a.dx * TS + 8, (a.y + a.h - 1) * TS + 8); G.update(0.016);
        G.saveGame(true, 'manual');
        await G.loadGame(G.slot, 'manual');   // ofisin o gün açıldığı kayda geçmez: yüklenince kilit yenilenir
        const nb = G.world.buildings[b.id], na = nb.off, P = G.player;
        return { inOff: G.inOfficeP(nb), open: !!nb.offOpen, pass: !G.world.blocked(na.dx * TS + 8, nb.y * TS + 8, P.r || 4) };
      });
      t.ok(q.inOff && q.open && q.pass, 'ofiste yüklenince kapı açık, çıkılabilir', q);
      const r = await p.evaluate(() => {
        const W = G.world, b = W.buildings.find(x => x.off && x !== OB), a = b.off, town = W.towns.find(q => q.id === b.town);
        W.addBuilding('house', a.x, a.y - 3, town);
        let left = 0;
        for (let ty = a.y; ty < a.y + a.h; ty++) for (let tx = a.x; tx < a.x + a.w; tx++) if (W.bid[ty * WW + tx] === b.id) left++;
        return { off: b.off, left, door: W.obj[b.y * WW + a.dx], wall: W.solid[b.y * WW + a.dx], light: W.lights.some(L => L.ann && L.b === b.id) };
      });
      t.ok(!r.off && r.left === 0 && r.door === 0 && r.wall === 1 && !r.light, 'ofis kaldırıldı', r);
    });
  },
};
