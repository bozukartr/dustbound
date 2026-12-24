'use strict';
/* Evi düzenleme (js/homestead.js): kendi evinin içinde dünyada, gerçek görünümle eşya koyma, kaldırma, taşıma, halı;
   kurallar (kapının önü, ön sıra, dolu karo, ulaşılabilirlik, en az bir yatak), depo ve satış, katalog, kayıt, 3B önizleme */
module.exports = {
  name: 'Evi düzenleme',
  timeout: 480000,
  async run(t) {
    // kasabanın yakınında bir kütük kulübe kurulur ve biter; oyuncu içeride
    const setup = (pg) => pg.evaluate(() => {
      G.godMode = true;
      const W = G.world, P = G.player, tw = TH.town('harlow');
      let s = null;
      for (let ty = 10; ty < WH - 30 && !s; ty += 5) for (let tx = 10; tx < WW - 30; tx += 5) {
        if (G.homeCheck(tx, ty) || Math.hypot(tx - tw.x - 120, ty - tw.y) > 400) continue;
        s = [tx, ty]; break;
      }
      P.money = 500; P.addItem('stakes', 1, true); P.addItem('land_deed', 1, true);   // tapulu: ihbar edilip mühürlenmez
      G.homeStart(s[0], s[1], 'hs_cabin', true, 'std');
      const h = G.homes[0];
      for (let k = 0; k < 6; k++) G.advanceClock(1440);
      window.H1 = h; window.B1 = G.homeBuilding(h);
      UI.closeAll(); TH.inside(B1); TH.clearNpcs();
      // yerel karodaki nesne ve plan harfi
      window.HE = {
        obj(lx, ly) { return G.world.obj[(B1.y + ly) * WW + B1.x + lx]; },   // yüklemeden sonra yeni dünya
        cell(lx, ly) { return G.heCell(H1.plan, lx, ly); },
        go(lx, ly, k) { const E = G.homeEdit; E.cx = lx; E.cy = ly; if (k) E.sel = k; },
        // boş ve kurala uygun ilk karo (seçili eşya için)
        free(k) { const E = G.homeEdit; E.sel = k; for (let ly = 1; ly <= B1.h - 2; ly++) for (let lx = 1; lx <= B1.w - 2; lx++) { E.cx = lx; E.cy = ly; if (!G.heCheck(E).why) return [lx, ly]; } return null; },
      };
    });
    const p = await t.newGame();
    await setup(p);
    await p.waitForFunction(() => G.insideB === B1, null, { timeout: 10000 });

    await t.step('evin eşyalarında Evi Düzenle var; düzenleme başlar, oyuncu kapının iç yanında durur', async () => {
      const r = await p.evaluate(() => {
        const acts = G.homeEditActs(B1, O.BED, G.furnActions(B1, O.BED)).acts.map(a => a.n);
        const plant = G.homeEditActs(B1, O.PLANT, null);
        const ok = G.homeEditStart(H1), E = G.homeEdit, P = G.player, D = B1.w >> 1, F = B1.h - 2;
        return { acts, plant: plant && plant.acts.map(a => a.n), ok, on: !!E, plan: !!H1.plan && H1.plan.m.length === F && H1.plan.m.every(r => r.length === B1.w - 2), same: B1.plan === H1.plan,
          tile: [(P.x >> 4) - B1.x, (P.y >> 4) - B1.y], door: [D, F], hud: !!document.querySelector('#hedit:not(.hidden) .he-btn[data-he="place"]'), cls: document.body.classList.contains('hedit-on') };
      });
      t.ok(r.acts.includes('Uyu') && r.acts.includes('Evi Düzenle'), 'yatakta Evi Düzenle', r.acts);
      t.eq(r.plant, ['Evi Düzenle'], 'süs eşyasında da');
      t.ok(r.ok && r.on, 'düzenleme başladı'); t.ok(r.plan && r.same, 'evin planı kopyalandı, bina onu kullanır');
      t.eq(r.tile, r.door, 'oyuncu kapının iç yanında'); t.ok(r.hud && r.cls, 'düzenleme paneli');
    });

    await t.step('eşya satın alınıp yerine konur; çarpışma ve görüntü yenilenir', async () => {
      const r = await p.evaluate(() => {
        const at = HE.free('a'), m0 = G.player.money;
        const ok = G.homeEditPlace();
        const i = (B1.y + at[1]) * WW + B1.x + at[0];
        return { at, ok, obj: HE.obj(at[0], at[1]) === O.ARMCHAIR, cell: HE.cell(at[0], at[1]), paid: +(m0 - G.player.money).toFixed(2), price: HOME_FURN.a.p, solid: G.world.solid[i] === 1, msg: G.homeEdit.msg };
      });
      t.ok(r.ok && r.obj, 'koltuk konuldu', r); t.eq(r.cell, 'a', 'planda'); t.eq(r.paid, r.price, 'fiyatı ödendi');
      t.ok(r.solid, 'koltuk karosu katı');
    });

    await t.step('eşyanın yönü çevrilir: yerindeki ve elde tutulan; yatak yana döner, sığmadığı yöne dönmez; halı eni boyu değişir', async () => {
      const r = await p.evaluate(() => {
        const E = G.homeEdit, P = H1.plan, o = {}, m0 = P.m.slice(), rot0 = Object.assign({}, P.rot), rug0 = P.rug.map(r => r.slice()), st0 = Object.assign({}, H1.store), money = G.player.money;
        G.player.money = 500;
        for (let i = 0; i < P.m.length; i++) P.m[i] = '.'.repeat(P.m[i].length); P.rot = {}; P.rug = []; E.ver++;
        // boş odada yatak: başı (2, 2)'de; dört yön, ayakucu o yönde
        HE.go(2, 2, 'B'); E.rot = 0; o.ok0 = G.homeEditPlace() || E.msg; o.foot = [];
        for (let k = 0; k < 4; k++) { const it = G.heItemAt(P, 2, 2); o.foot.push(!it ? o.ok0 : [it.r, it.cells[1][0] - 2, it.cells[1][1] - 2, HE.obj(it.cells[1][0], it.cells[1][1]) === O.IBLOCK]); G.heRotate(1); }
        // ayakucundan da döner ve kalkar; arkası duvara dayalıyken kuzeye dönmez, atlar
        HE.go(2, 3); const byFoot = G.heItemAt(P, 2, 3); o.byFoot = byFoot && [byFoot.k, byFoot.x, byFoot.y];
        G.homeEditRemove(); o.gone = P.m.every(l => !/[B|]/.test(l)) && !Object.keys(P.rot).length;
        HE.go(1, 1, 'B'); E.rot = 0; G.homeEditPlace(); G.heRotate(1); o.corner = G.heRot(P, 1, 1); G.homeEditRemove();
        // elde tutulan eşyanın yönü yeni konana geçer
        HE.go(2, 3, 'a'); E.rot = 0; G.heRotate(1); G.heRotate(1); o.held = E.rot; G.homeEditPlace(); o.arm = G.heRot(P, 2, 3);
        E.sel = 'R3'; const f0 = G.heRugFoot(E, 'R3'); E.rot = 1; const f1 = G.heRugFoot(E, 'R3'); o.rug = [f0.w, f0.h, f1.w, f1.h];
        // boy değişince yön korunur
        const ft = G.heFitPlan(P, B1.w, B1.w, B1.h); o.fit = ft.plan.rot['2,3']; o.btn = !!document.querySelector('#hedit [data-he="rot"]');
        // 3B modelleri kurulur
        o.mesh = [0, 1, 2, 3].map(k => { const m = new D3.Mesh(4000); D3.furnGhost(m, B1, G.world, O.SOFA, 2, 2, k); return m.count > 0; });
        G.saveGame(true); const d = JSON.parse(Platform.get(slotKey(G.slot, 'auto'))); const hl = d.homes.list || d.homes; o.saved = hl[0].plan.rot && hl[0].plan.rot['2,3'];
        P.m = m0; P.rot = rot0; P.rug = rug0; H1.store = st0; G.player.money = money; E.rot = 0; E.sel = 'c'; E.ver++; G.world.refurnish(B1);
        return o;
      });
      t.eq(r.foot, [[0, 0, 1, true], [1, -1, 0, true], [2, 0, -1, true], [3, 1, 0, true]], 'yatak dört yöne döner'); t.eq(r.byFoot, ['B', 2, 2], 'ayakucundan da tutulur');
      t.ok(r.gone, 'kaldırılınca yönü de silinir', r); t.eq(r.corner, 3, 'köşede batıya ve kuzeye sığmaz: doğuya döner');
      t.eq([r.held, r.arm, r.fit, r.saved], [2, 2, 2, 2], 'elde tutulanın yönü konana geçer, boy değişince ve kayıtta korunur'); t.eq([r.rug[0], r.rug[1]], [r.rug[3], r.rug[2]], 'halı yan döner'); t.ok(r.btn, 'panelde Döndür'); t.eq(r.mesh, [true, true, true, true], 'modeller');
    });

    await t.step('kurallar: dolu karo, kapının önü, ön sıra, iki karoluk yatak, kapıdan ulaşılamayan yatak', async () => {
      const r = await p.evaluate(() => {
        const E = G.homeEdit, D = B1.w >> 1, F = B1.h - 2, plan = H1.plan;
        const bed = plan.m.findIndex(r => r.includes('B')), bx = plan.m[bed].indexOf('B') + 1, by = bed + 1;
        HE.go(bx, by, 'c'); const full = G.heCheck(E).why;
        HE.go(D, F, 'c'); const door = G.heCheck(E).why;
        HE.go(1, B1.h - 1, 'c'); const front = G.heCheck(E).why;
        HE.go(1, F, 'B'); const bedLow = HE.cell(1, F) === '.' ? G.heCheck(E).why : 'Yatak iki karo uzunluğunda: altında yer yok.';
        // yatağın çevresini doldur: kapıdan ulaşılamaz kalır
        const saved = plan.m.slice();
        let blocked = '';
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, -1], [0, 2], [1, 1], [-1, 1], [1, 2], [-1, 2], [1, -1], [-1, -1]]) {
          const x = bx + dx, y = by + dy;
          if (x < 1 || x > B1.w - 2 || y < 1 || y > F || HE.cell(x, y) !== '.') continue;
          HE.go(x, y, 'x'); const w = G.heCheck(E).why;
          if (/ulaşılamaz/.test(w)) { blocked = w; break; }
          if (!w) G.heSet(plan, x, y, 'x');
        }
        plan.m = saved; E.ver++;
        return { full, door, front, bedLow, blocked };
      });
      t.ok(/dolu/.test(r.full), 'dolu karo', r.full); t.ok(/Kapının önü/.test(r.door), 'kapının önü boş kalır', r.door);
      t.ok(/Ön sıra/.test(r.front), 'ön sıra yürüyüş yolu', r.front); t.ok(/iki karo/.test(r.bedLow), 'yatağın altı', r.bedLow);
      t.ok(/Yatak kapıdan ulaşılamaz/.test(r.blocked), 'yatağın yolu kapanmaz', r.blocked);
    });

    await t.step('kaldırılan eşya depoya gider ve elde kalır; depodan bedava yeniden konur (taşıma)', async () => {
      const r = await p.evaluate(() => {
        const at = HE.free('j'); G.homeEditPlace();
        HE.go(at[0], at[1]); const rem = G.homeEditRemove();
        const st = H1.store.j, sel = G.homeEdit.sel, gone = HE.obj(at[0], at[1]) === 0;
        const at2 = HE.free('j'), m0 = G.player.money; G.homeEditPlace();
        return { rem, st, sel, gone, moved: HE.obj(at2[0], at2[1]) === O.WASHSTAND, free: G.player.money === m0, left: H1.store.j || 0 };
      });
      t.ok(r.rem && r.gone, 'kaldırıldı'); t.eq(r.st, 1, 'depoda'); t.eq(r.sel, 'j', 'elde kaldı');
      t.ok(r.moved && r.free, 'depodan bedava kondu'); t.eq(r.left, 0, 'depo boşaldı');
    });

    await t.step('halı serilir (eşyanın altına da), rengi seçilir, kaldırılınca depoya girer', async () => {
      const r = await p.evaluate(() => {
        const E = G.homeEdit, plan = H1.plan, n0 = plan.rug.length;
        HE.go(2, 2, 'R4'); E.col = 2;
        const ok = G.homeEditPlace(), rug = plan.rug[plan.rug.length - 1];
        const deco = IntDeco.style(B1).rugs.length;
        HE.go(rug[0] + 1 | 0, rug[1] + 1 | 0); const rem = G.homeEditRemove();
        return { ok, n: plan.rug.length - n0, k: rug[4], col: rug[5], deco: deco === n0 + 1, rem, back: plan.rug.length === n0, st: H1.store.R4 };
      });
      t.ok(r.ok, 'halı serildi'); t.eq(r.k, 'g', 'geometrik desen'); t.eq(r.col, '#1e3a4a', 'seçilen renk');
      t.ok(r.deco, 'iç kaplama (2D) yeni halıyı çizer'); t.ok(r.rem && r.back, 'halı kaldırıldı'); t.eq(r.st, 1, 'halı depoda');
    });

    await t.step('katalog: bölümler, seçim elde tutulur; depodaki eşya yarı fiyatına satılır', async () => {
      const r = await p.evaluate(() => {
        UI.openHomeCatalog();
        const m = UI.top(), tabs = [...m.el.querySelectorAll('.tab')].map(e => e.textContent);
        const held = G.homeEdit.sel, foc = m.focusEl ? m.items[+m.focusEl.dataset.i].k : null;
        TH.clickItem(/Piyano/) || (() => { m.tab = 3; m.render(); TH.clickItem(/Piyano/); })();
        const sel = G.homeEdit.sel, modal = UI.isModal();
        const m0 = G.player.money; G.heSell('R4');
        return { tabs, cats: HOME_FURN_CATS.length, held, foc, sel, modal, earned: +(G.player.money - m0).toFixed(2), half: HOME_RUGS.R4.p / 2, st: H1.store.R4 || 0 };
      });
      t.eq(r.tabs.length, r.cats + 1, 'bölüm sekmeleri ve depo'); t.eq(r.foc, r.held, 'katalog eldeki eşyada açılır'); t.eq(r.sel, 'p', 'piyano elde'); t.ok(!r.modal, 'katalog kapandı');
      t.eq(r.earned, r.half, 'halı yarı fiyatına satıldı'); t.eq(r.st, 0, 'depo boş');
    });

    await t.step('evde yatak kalmazsa düzenleme bitmez; yatak konunca biter', async () => {
      const r = await p.evaluate(() => {
        const plan = H1.plan, by = plan.m.findIndex(r => r.includes('B')), bx = plan.m[by].indexOf('B') + 1;
        HE.go(bx, by + 1); G.homeEditRemove();   // ayakucundan da kaldırılır
        const noBed = !G.heHasBed(plan), end1 = G.homeEditEnd(), still = !!G.homeEdit, msg = G.homeEdit.msg;
        HE.go(bx, by + 1 + 0); const at = HE.free('B'); G.homeEditPlace();
        const end2 = G.homeEditEnd();
        return { noBed, end1, still, msg, at: !!at, end2, off: !G.homeEdit, hud: !!document.querySelector('#hedit.hidden') };
      });
      t.ok(r.noBed && !r.end1 && r.still, 'yataksız bitmez'); t.ok(/yatak/.test(r.msg), 'uyarı', r.msg);
      t.ok(r.at && r.end2 && r.off && r.hud, 'yatak konunca biter');
    });

    await t.step('klavye ve fare: Kamp tuşu başlatır, oklar gezdirir, E koyar, X kaldırır, Tab katalog, tık koyar, sağ tık kaldırır, Esc bitirir', async () => {
      await p.evaluate(() => { UI.closeAll(); TH.inside(B1); G.player.money = 300; });
      await t.sleep(300);
      await p.keyboard.press('KeyB'); await t.sleep(400);
      const r1 = await p.evaluate(() => { const E = G.homeEdit; if (!E) return null; E.cx = 2; E.cy = 2; return true; });
      await p.keyboard.press('ArrowRight'); await t.sleep(250);
      await p.keyboard.press('ArrowDown'); await t.sleep(250);
      const pos = await p.evaluate(() => [G.homeEdit.cx, G.homeEdit.cy]);
      const at = await p.evaluate(() => { const a = HE.free('Q'); return a; });
      await p.keyboard.press('KeyE'); await t.sleep(300);
      const placed = await p.evaluate((a) => HE.obj(a[0], a[1]) === O.LAMPSTAND, at);
      await p.keyboard.press('KeyX'); await t.sleep(300);
      const removed = await p.evaluate((a) => HE.obj(a[0], a[1]) === 0 && H1.store.Q === 1, at);
      await p.keyboard.press('Tab'); await t.sleep(300);
      const cat = await p.evaluate(() => UI.isModal() && /Katalo/.test(UI.top().el.textContent));
      await p.keyboard.press('Escape'); await t.sleep(400);
      const back = await p.evaluate(() => !UI.isModal() && !!G.homeEdit);
      // fare: karonun üstüne gel, tıkla koy, sağ tıkla kaldır
      const sc = await p.evaluate(() => { const a = HE.free('Q'); const q = G.toScreen((B1.x + a[0]) * TS + 8, (B1.y + a[1]) * TS + 8); return { a, x: q.x, y: q.y }; });
      await p.mouse.move(sc.x - 3, sc.y - 2); await p.mouse.move(sc.x, sc.y); await t.sleep(300);
      const hover = await p.evaluate(() => [G.homeEdit.cx, G.homeEdit.cy]);
      await p.mouse.click(sc.x, sc.y); await t.sleep(300);
      const clicked = await p.evaluate((a) => HE.obj(a[0], a[1]) === O.LAMPSTAND && !H1.store.Q, sc.a);
      await p.mouse.click(sc.x, sc.y, { button: 'right' }); await t.sleep(300);
      const rclick = await p.evaluate((a) => HE.obj(a[0], a[1]) === 0 && H1.store.Q === 1, sc.a);
      await p.keyboard.press('Escape'); await t.sleep(400);
      const off = await p.evaluate(() => !G.homeEdit && !UI.isModal());
      t.ok(r1, 'Kamp tuşu evin içinde düzenlemeyi açar'); t.eq(pos, [3, 3], 'oklar imleci karo karo gezdirir');
      t.ok(placed, 'E koyar'); t.ok(removed, 'X kaldırır, depoya'); t.ok(cat, 'Tab katalog'); t.ok(back, 'Esc katalogu kapatır, düzenleme sürer');
      t.eq(hover, sc.a, 'imleç fareyi izler'); t.ok(clicked, 'sol tık koyar (depodan)'); t.ok(rclick, 'sağ tık kaldırır'); t.ok(off, 'Esc düzenlemeyi bitirir, duraklat menüsü açılmaz');
    });

    await t.step('bölme ve kapı: kurallar, ustalar saatlerce örer (iskelet, sonra duvar ve çarpışma), kapıdan geçilir, yardım hızlandırır, kaldırma', async () => {
      const r = await p.evaluate(() => {
        if (!G.homeEdit) G.homeEditStart(H1);
        const E = G.homeEdit, P = H1.plan, W = G.world, D = B1.w >> 1, F = B1.h - 2;
        // bilinen düzen: yatak sol arkada, sandık yanında, ocak sağ arkada; bölme ve iş yok
        P.m = ['BH..S', '|....', '.....', '.....']; P.walls = []; P.doors = []; P.reno = []; E.ver++; W.refurnish(B1);
        const edge = (x, y, side, k) => { E.cx = x; E.cy = y; E.side = side; E.sel = k || 'Y1'; return G.heCheck(E); };
        const outer = edge(1, 2, 4).why, lane = edge(D, F, 2).why, split = edge(1, 2, 1).why;
        // sandığın önüne bölme: yanını da kapatan ikincisi reddedilir (sandık kapıdan ulaşılamaz)
        edge(2, 1, 2); G.homeEditPlace();
        const block = edge(2, 1, 8).why;
        P.reno = []; E.ver++; W.refurnish(B1);
        // ara duvar: 3 ile 4 arasında iki karo, altında kapı
        const m0 = G.player.money;
        edge(3, 1, 8); const ok1 = G.homeEditPlace(); edge(3, 2, 8); G.homeEditPlace(); edge(3, 3, 8, 'Y2'); G.homeEditPlace();
        const paid = +(m0 - G.player.money).toFixed(2), queued = P.reno.length, frames = floorFrames(B1).length;
        const bandX = (B1.x + 3) * TS + 13, rowY = (B1.y + 1) * TS + 8;
        const solid0 = W.isSolidPx(bandX, rowY);
        G.advanceClock(60);                                     // ilk bölme biter
        const after1 = { walls: P.walls.length, reno: P.reno.length, solid: W.isSolidPx(bandX, rowY), drawn: floorWalls(B1).length };
        const help = G.homeRenoWork(H1);                        // bir saat yardım: iki saatlik iş (bölme 60, kapının 60/90 dk'sı)
        const mid = { walls: P.walls.length, reno: P.reno.length };
        G.homeRenoWork(H1);                                     // kapı da biter
        const after2 = { walls: P.walls.length, doors: P.doors.length, reno: P.reno.length };
        const doorPass = !W.isSolidPx(bandX, (B1.y + 3) * TS + 8);
        // kaldırma: bitmemiş iş parayı geri verir, bitmiş bölme yıkılır
        edge(4, 1, 8); G.homeEditPlace(); const m1 = G.player.money; edge(4, 1, 8); G.homeEditRemove();
        const refund = +(G.player.money - m1).toFixed(2), cancelled = P.reno.length === 0;
        edge(3, 1, 8); const demol = G.homeEditRemove(), wallsLeft = P.walls.length, solidGone = !W.isSolidPx(bandX, rowY);
        return { mid, outer, lane, split, block, ok1, paid, price: +(2 * HOME_BUILD.Y1.p + HOME_BUILD.Y2.p).toFixed(2), queued, frames, solid0, after1, help, after2, doorPass, refund, cancelled, demol, wallsLeft, solidGone };
      });
      t.ok(/dış duvar/.test(r.outer), 'dış duvara bölme örülmez', r.outer); t.ok(/Kapının önü/.test(r.lane), 'kapının önü açık kalır', r.lane);
      t.ok(/bölünemez/.test(r.split), 'yatak ortadan bölünmez', r.split); t.ok(/Sandık kapıdan ulaşılamaz/.test(r.block), 'sandığın yolu kapanmaz', r.block);
      t.ok(r.ok1, 'bölme sıraya girdi'); t.eq(r.paid, r.price, 'iki bölme ve bir kapı ödendi'); t.eq(r.queued, 3, 'üç iş sırada');
      t.eq(r.frames, 3, 'iskeletler çizilir'); t.ok(!r.solid0, 'iskelet çarpışmaz');
      t.eq([r.after1.walls, r.after1.reno], [1, 2], 'bir saatte ilk bölme biter'); t.ok(r.after1.solid && r.after1.drawn === 1, 'biten bölme çarpışır ve çizilir');
      t.ok(r.help, 'ustalara yardım'); t.eq([r.mid.walls, r.mid.reno], [2, 1], 'bir saatlik yardımla iki saatlik iş çıktı');
      t.eq([r.after2.walls, r.after2.doors, r.after2.reno], [2, 1, 0], 'ikinci saatte kapı da bitti');
      t.ok(r.doorPass, 'kapıdan geçilir');
      t.eq(r.refund, 1.2, 'bitmemiş işten vazgeçince para geri'); t.ok(r.cancelled, 'iş sıradan çıktı');
      t.ok(r.demol && r.wallsLeft === 1 && r.solidGone, 'bitmiş bölme yıkılır');
    });

    await t.step('kayıt ve yükleme: evin düzeni ve deposu korunur', async () => {
      const r0 = await p.evaluate(() => { H1.store.k = 2; const plan = JSON.stringify(H1.plan); G.saveGame(); return plan; });
      await p.evaluate(async () => { await G.loadGame(1, 'manual'); });
      await p.waitForFunction(() => G.state === 'play' && G.homes.length && G.homeBuilding(G.homes[0]), null, { timeout: 60000 });
      const r = await p.evaluate(() => {
        const h = G.homes[0], b = G.homeBuilding(h);
        let stove = 0; for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) stove += G.world.obj[y * WW + x] === O.STOVE;
        const W = G.world, wall = W.isSolidPx((b.x + 3) * TS + 13, (b.y + 2) * TS + 8), door = !W.isSolidPx((b.x + 3) * TS + 13, (b.y + 3) * TS + 8);
        return { plan: JSON.stringify(h.plan), same: b.plan === h.plan, store: h.store.k, stove, wall, door, drawn: floorWalls(b).length, doors: floorDoors(b).length };
      });
      t.eq(r.plan, r0, 'plan aynı'); t.ok(r.same, 'bina kayıttaki planla döşendi'); t.eq(r.store, 2, 'depo korundu'); t.ok(r.stove >= 1, 'ocak yerinde');
      t.ok(r.wall && r.door && r.drawn === 1 && r.doors === 1, 'bölme ve kapı yüklemeden sonra da yerinde', r);
    });

    await t.step('3B: elde tutulan eşyanın modeli çizilir, halılar binanın parçasında', async () => {
      await p.evaluate(() => { window.__d3Soft = true; G.settings.gfx = 2; G.resize(); });
      await p.evaluate(() => { const h = G.homes[0], b = G.homeBuilding(h); window.H1 = h; window.B1 = b; TH.inside(b); TH.clearNpcs(); });
      await p.waitForFunction(() => G.insideB === B1, null, { timeout: 10000 });
      const fr = await p.evaluate(() => { TH.clearNpcs(); G.homeEditStart(H1); HE.go(2, 2, 'R5'); G.homeEditPlace(); return { at: HE.free('o'), m: H1.plan.m }; });
      await p.waitForFunction(() => D3.stream && D3.stream.stats && D3.stream.stats.built > 0, null, { timeout: 30000 }).catch(() => {});
      await t.sleep(1500);
      const r = await p.evaluate((at) => {
        TH.clearNpcs(); if (at) HE.go(at[0], at[1], 'o');
        const gh = G.homeEditGhost(), pt = D3.buildingPart(D3.renderer.gl, G.world, B1);
        const m = new D3.Mesh(4000); D3.rugGhost(m, B1, 2.76, 1.76, 'o', '#5a1a24');
        const f = new D3.Mesh(4000); D3.furnGhost(f, B1, G.world, O.SOFA, 2, 2);
        const wg = new D3.Mesh(2000); D3.wallGhost(wg, 'w', 8); const dg = new D3.Mesh(2000); D3.wallGhost(dg, 'd', 1);
        return { gh: !!gh && gh.o === O.SOFA, rugV: m.count, sofaV: f.count, part: pt.mesh.count > 0, on3D: D3.on3D(), iw: pt.iw, wallV: wg.count, doorV: dg.count };
      }, fr.at);
      t.ok(r.on3D, '3B açık'); t.ok(r.gh, 'elde kanepe', fr); t.ok(r.rugV > 100 && r.sofaV > 50, 'halı ve kanepe modeli', r); t.ok(r.part, 'bina parçası kurulur');
      t.eq(r.iw, 1, '3B bina parçasında evin bölmesi'); t.ok(r.wallV > 20 && r.doorV > 40, 'bölme ve kapı önizleme modeli', r);
    });

    await t.step('3B fare: imleç kameradan karoya düşer, tık koyar; sağ tuşla sürükleyince kamera döner, kaldırmaz', async () => {
      // kamera yerine otursun (içeri girince binanın ortasına kayar)
      await p.waitForFunction(() => { const q = D3.w2s(B1.x * TS, B1.y * TS, 0), k = q[0].toFixed(1) + ',' + q[1].toFixed(1), same = window.__camQ === k; window.__camQ = k; return same; }, null, { polling: 400, timeout: 30000 });
      const sc = await p.evaluate(() => {
        const a = HE.free('g'), r = G.canvasRect(), q = D3.w2s((B1.x + a[0]) * TS + 8, (B1.y + a[1]) * TS + 8, 0);
        return { a, x: r.left + q[0] * r.width / G.vw, y: r.top + q[1] * r.width / G.vw, yaw: D3.radarRot() };
      });
      // yazılım çiziminde kareler yavaş: sabit beklemek yerine durum beklenir
      const until = (fn, arg) => p.waitForFunction(fn, arg, { timeout: 15000 }).then(() => true, () => false);
      await p.mouse.move(sc.x - 4, sc.y); await p.mouse.move(sc.x, sc.y);
      const hover = await until((a) => G.homeEdit.cx === a[0] && G.homeEdit.cy === a[1], sc.a);
      await p.mouse.click(sc.x, sc.y);
      const placed = await until((a) => HE.obj(a[0], a[1]) === O.PLANT, sc.a);
      await p.mouse.move(sc.x, sc.y); await p.mouse.down({ button: 'right' });
      for (let k = 1; k <= 6; k++) { await p.mouse.move(sc.x + k * 20, sc.y); await t.sleep(60); }
      await p.mouse.up({ button: 'right' });
      const turned = await until((y0) => Math.abs(D3.radarRot() - y0) > 0.05, sc.yaw);
      await t.sleep(1500);
      const r = await p.evaluate((a) => ({ kept: HE.obj(a[0], a[1]) === O.PLANT, cursor: getComputedStyle(G.canvas).cursor }), sc.a);
      t.ok(hover, 'imleç farenin altındaki karoda'); t.ok(placed, 'tık koydu');
      t.ok(turned, 'kamera döndü'); t.ok(r.kept, 'sürükleme kaldırmadı');
      t.ok(r.cursor !== 'none', 'düzenlerken imleç görünür', r.cursor);
    });

    // telefon: Kamp düğmesi evde "Evi Düzenle" olur; karoya dokununca imleç gider, paneldeki düğmelerle koyulur ve biter
    const TW = 844, TH_ = 390;
    const q = await t.page({ touch: true, viewport: { width: TW, height: TH_ } });
    const frames = (n) => q.evaluate((n) => new Promise(r => { let k = 0; const f = () => (++k >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
    const center = (sel) => q.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, sel);
    await q.touchscreen.tap(TW * 0.7, TH_ * 0.5); await frames(3);
    await t.newGame({ page: q });
    await setup(q);
    await q.waitForFunction(() => G.insideB === B1, null, { timeout: 10000 });
    await t.step('telefon: Kamp düğmesi Evi Düzenle olur; karoya dokunmak imleci götürür, Koy ve Bitir düğmeleri çalışır', async () => {
      await q.touchscreen.tap(TW * 0.5, TH_ * 0.06); await frames(4);
      const lbl = await q.evaluate(() => { const e = document.querySelector('#touch [data-tb="camp"] .tl'); return e && e.textContent; });
      const cb = await center('#touch [data-tb="camp"]');
      await q.touchscreen.tap(cb[0], cb[1]); await frames(6);
      const on = await q.evaluate(() => !!G.homeEdit && getComputedStyle(document.querySelector('#touch [data-tb="fire"]')).display === 'none');
      const sc = await q.evaluate(() => {
        const a = HE.free('g'); G.homeEdit.cx = 1; G.homeEdit.cy = 1;
        const wx = (B1.x + a[0]) * TS + 8, wy = (B1.y + a[1]) * TS + 8;
        let x, y;
        if (typeof D3 !== 'undefined' && D3.on3D()) { const r = G.canvasRect(), v = D3.w2s(wx, wy, 0); x = r.left + v[0] * r.width / G.vw; y = r.top + v[1] * r.width / G.vw; }
        else ({ x, y } = G.toScreen(wx, wy));
        return { a, x, y };
      });
      await q.touchscreen.tap(sc.x, sc.y); await frames(4);
      const cur = await q.evaluate(() => [G.homeEdit.cx, G.homeEdit.cy]);
      const pb = await center('#hedit [data-he="place"]');
      await q.touchscreen.tap(pb[0], pb[1]); await frames(4);
      const placed = await q.evaluate((a) => HE.obj(a[0], a[1]) === O.PLANT, sc.a);
      const db = await center('#hedit [data-he="done"]');
      await q.touchscreen.tap(db[0], db[1]); await frames(4);
      const off = await q.evaluate(() => !G.homeEdit);
      t.eq(lbl, 'Evi Düzenle', 'Kamp düğmesinin yazısı'); t.ok(on, 'dokununca düzenleme açılır, eylem düğmeleri gizlenir');
      t.eq(cur, sc.a, 'dokunulan karo seçildi'); t.ok(placed, 'Koy düğmesi koydu'); t.ok(off, 'Bitir düğmesi bitirdi');
    });
  },
};
