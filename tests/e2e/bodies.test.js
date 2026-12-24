'use strict';
/* Gövde çarpışmaları ve isabet kutuları (js/bodies.js, js/world.js blocked, js/entities.js move, js/systems.js fireRay,
   js/game.js mermi/ok/kement), 3B varsayılan çizim ve yumuşatma ayarı. Oyun kare kare G.update ile ileri sarılır;
   oyuncunun yürüyüşü gerçek tuşlarla. */
module.exports = {
  name: 'Gövde çarpışmaları, isabet kutuları, 3B varsayılan ve yumuşatma',
  timeout: 300000,
  async run(t) {
    const p = await t.newGame();
    const boot = await p.evaluate(() => ({ gfx: G.settings.gfx, auto: G.settings.gfxAuto, smooth: G.settings.smooth, ok: D3.state.ok, soft: D3.state.soft,
      toast: [...document.querySelectorAll('.toast')].map(e => e._key).join(' | '), saved: JSON.parse(Platform.get(SET_KEY) || '{}').gfx }));
    await p.evaluate(() => {
      UI.closeAll(); UI.el.help.classList.add('hidden'); G.eventT = 1e9; G.travelT = 1e9; G.hunterTick = () => {};
      G.godMode = true; G.law.spawnT = 1e9;
      G.clock = Math.floor(G.clock / 1440) * 1440 + 13 * 60;
      Object.assign(G.weather, { type: 'clear', i: 0, fogI: 0, cloud: 0, t: 1e6 });
      window.HOME0 = [G.player.x, G.player.y];
      window.ARENA = (half = 120) => {
        TH.clearNpcs();
        for (const e of G.ents) if (e.kind === 'wagon' || (e.kind === 'horse' && e !== G.horse)) e.remove = true;
        G.ents = G.ents.filter(e => !e.remove);
        const P = G.player;
        let o = null;
        for (const [dx, dy] of [[900, 0], [0, 900], [-900, 0], [0, -900], [1800, 600]]) { o = TH.openSpot(HOME0[0] + dx, HOME0[1] + dy, half); if (o) break; }
        TH.goto(o[0], o[1]); P.hp = P.maxHp; P.ang = 0; G.law.level = 0;
        if (G.horse) { G.horse.x = o[0] - 1500; G.horse.y = o[1]; }
        return o;
      };
      window.RUN = (sec, fn) => { const n = Math.round(sec * 30); for (let f = 0; f < n; f++) { G.fno++; G.update(1 / 30); G.player.hp = G.player.maxHp; if (fn && fn(f)) return (f + 1) / 30; } return -1; };
      window.NPCX = (x, y, o = {}) => { const n = new NPC(x, y, o.role || 'traveler', o); n.say = () => {}; n.state = 'idle'; n.t = 999; G.addEnt(n); return n; };
    });

    await t.step('3B varsayılan: yazılım çiziminde sessizce Melez\'e (o da yoksa Klasik\'e) döner; yumuşatma Hafif', async () => {
      // tarayıcı ekran kartı yerine yazılımla çiziyor: varsayılan 3B açılamaz, bildirim çıkmaz
      t.ok(boot.gfx === 0 && boot.saved === 0 && boot.auto === true && !boot.ok && boot.soft, 'varsayılan 3B yazılımda Melez\'e döndü ve kaydedildi', boot);
      t.ok(!/3B çizim kapatıldı/.test(boot.toast), 'oyuncu seçmediği için bildirim yok', boot);
      t.eq(boot.smooth, 1, 'yumuşatma varsayılanı Hafif');
      const r = await p.evaluate(() => {
        // Klasik ve Melez oyundan kaldırıldı: ikisini seçmiş olan da 3B'de açılır, ayarda satır yok. Kod durur: GFX.OLD ile seçim geri gelir
        const keep = Platform.get(SET_KEY), out = {};
        Platform.set(SET_KEY, JSON.stringify({ gfx: 0 })); G.loadSettings(); out.mel = [G.settings.gfx, G.settings.gfxAuto, G.settings.gfxV];
        Platform.set(SET_KEY, JSON.stringify({ gfx: 1 })); G.loadSettings(); out.kla = [G.settings.gfx, G.settings.gfxAuto];
        Platform.set(SET_KEY, JSON.stringify({ gfx: 1, gfxV: 1, gfxAuto: false })); GFX.OLD = true; G.loadSettings(); out.old = [G.settings.gfx, G.settings.gfxAuto]; UI.openSettings(3); out.oldOpts = [...document.querySelectorAll('.st-row[data-k="gfx"] .st-seg span')].map(s => s.textContent); UI.closeAll(); GFX.OLD = false;
        Platform.set(SET_KEY, keep); G.loadSettings();
        UI.openSettings(3);
        out.opts = [...document.querySelectorAll('.st-row[data-k="smooth"] .st-seg span')].map(s => s.textContent);
        out.gfxOpts = [...document.querySelectorAll('.st-row[data-k="gfx"] .st-seg span')].map(s => s.textContent);
        UI.closeAll();
        return out;
      });
      t.eq(r.mel, [2, true, 1], 'eski Melez ayarı 3B\'ye geçti');
      t.eq(r.kla, [2, true], 'Klasik seçmiş olan da 3B\'de oynar');
      t.eq([r.old, r.oldOpts], [[1, false], ['Melez', 'Klasik', '3B']], 'eski çizimler açılırsa (GFX.OLD) seçim ve satır geri gelir');
      t.eq(r.opts, ['Kapalı', 'Hafif', 'Güçlü'], 'Grafik sekmesinde Yumuşatma: Kapalı, Hafif, Güçlü');
      t.eq(r.gfxOpts, [], 'çizim yöntemi seçilmez');
    });

    await t.step('3B çizim üç yumuşatma kademesinde hatasız; yumuşatmada kenar geçişi çizilir', async () => {
      const r = await p.evaluate(async () => {
        ARENA();
        window.__d3Soft = true; G.settings.gfx = 2; G.applySettings();
        const frames = (n) => new Promise(res => { let k = 0; const f = () => (++k >= n ? res() : requestAnimationFrame(f)); requestAnimationFrame(f); });
        await frames(6);
        const out = {};
        for (const sm of [0, 1, 2]) { G.settings.smooth = sm; await frames(3); out[sm] = { ok: D3.state.ok, aa: D3.renderer.stats.aa, frames: D3.state.frames }; }
        G.settings.smooth = 1; G.settings.gfx = 0; G.applySettings();
        return out;
      });
      t.ok(r[0].ok && r[1].ok && r[2].ok, '3B çizim açık kaldı', r);
      t.ok(r[0].aa === 0 && r[1].aa === 1 && r[2].aa === 1, 'yumuşatmada kenar yumuşatma geçişi çizilir, kapalıyken çizilmez', r);
    });

    await t.step('3B tabelalarda 2D ve Melez\'deki yazı: saloon, genel mağaza, ahır, posta; uzun yazıda levha genişler', async () => {
      const r = await p.evaluate(async () => {
        const frames = (n) => new Promise(res => { let k = 0; const f = () => (++k >= n ? res() : requestAnimationFrame(f)); requestAnimationFrame(f); });
        window.__d3Soft = true; G.settings.gfx = 2; G.applySettings();
        const out = {};
        for (const ty of ['saloon', 'general', 'stable', 'post']) {
          const tw = TH.town('harlow'), b = G.world.buildings.find(q => q.town === tw.id && q.type === ty) || G.world.buildings.find(q => q.type === ty);
          if (!b) continue;
          TH.goto(b.door.x, b.door.y + 40);
          let part = null;
          for (let k = 0; k < 40 && !part; k++) { await frames(2); part = D3.state.scene && D3.state.scene.bparts.get(b.id); }
          const R = D3.signRuns(SIGN_TEXT[ty]), sb = part && part.signBox;
          out[ty] = { sign: part && part.sign, runs: R.runs.length, h: R.y1 - R.y0, tw: R.x1 - R.x0, pw: sb ? (sb[2] - 1) * 2 : 0 };
        }
        G.settings.gfx = 0; G.applySettings();
        return out;
      });
      for (const ty of ['saloon', 'general', 'stable', 'post']) {
        t.ok(r[ty] && r[ty].sign === { saloon: 'SALOON', general: 'GENERAL', stable: 'STABLE', post: 'POST & TELEGRAPH' }[ty], `${ty}: tabelaya yazı işlendi`, r);
        t.ok(r[ty].runs > 15 && r[ty].h === 7, `${ty}: yazı pikselleri var (5x7 harf)`, r[ty]);
        t.ok(r[ty].pw >= r[ty].tw + 2, `${ty}: yazı küçülmeden levhaya sığar`, r[ty]);
      }
    });

    await t.step('oyuncu yayanın içinden geçemez, onu iter; üst üste doğan yayalar ayrılır', async () => {
      const r0 = await p.evaluate(() => { const o = ARENA(), P = G.player; window.N1 = NPCX(P.x + 14, P.y); return { x0: N1.x }; });
      await p.keyboard.down('KeyD'); await t.sleep(1500); await p.keyboard.up('KeyD');
      const r = await p.evaluate(() => {
        const P = G.player, n = N1;
        const d = Math.hypot(n.x - P.x, n.y - P.y);
        const a = NPCX(P.x + 60, P.y + 40), b = NPCX(P.x + 60, P.y + 40);
        RUN(1);
        return { d: +d.toFixed(2), ab: +Math.hypot(a.x - b.x, a.y - b.y).toFixed(2) };
      });
      t.ok(r.d > 5.5, 'oyuncu yayanın içine girmedi', r);
      const pushed = await p.evaluate((x0) => N1.x - x0, r0.x0);
      t.ok(pushed > 3, 'yaya itildi', { pushed });
      t.ok(r.ab >= 6.8, 'iki yaya ayrıldı', r);
    });

    await t.step('at ağırdır: yayayla örtüşünce yaya çok, at az itilir; at uzun gövdeli', async () => {
      const r = await p.evaluate(() => {
        const o = ARENA(), P = G.player;
        const h = new Horse(o[0] + 40, o[1] + 30, 'morgan'); h.owner = 'npc'; h.ang = 0; h.update = () => {}; G.addEnt(h);   // at kendi yürümesin
        const n = NPCX(h.x + 9, h.y + 2);   // atın başının yanında
        const h0 = [h.x, h.y], n0 = [n.x, n.y];
        RUN(0.6);
        return { hm: +Math.hypot(h.x - h0[0], h.y - h0[1]).toFixed(2), nm: +Math.hypot(n.x - n0[0], n.y - n0[1]).toFixed(2), d: +Math.hypot(n.x - h.x, n.y - h.y).toFixed(2) };
      });
      t.ok(r.nm > r.hm * 2 && r.nm > 2, 'yaya attan çok daha fazla itildi', r);
    });

    await t.step('araba oyuncu ve yaya için katı; arabanın arkasında uzun süre çıkamayan yaya sonunda kurtulur', async () => {
      await p.evaluate(() => {
        const o = ARENA(150), P = G.player;
        const w = new Wagon(null, 0, 1, false, { x: o[0] + 40, y: o[1], ang: Math.PI / 2 }); w.driver = null; G.addEnt(w); window.W1 = w;
        RUN(0.2);
        TH.goto(w.bx - 30, w.by);
      });
      await p.keyboard.down('KeyD'); await t.sleep(1500); await p.keyboard.up('KeyD');
      const r = await p.evaluate(() => {
        const P = G.player, w = W1, pen = w.penAt(P.x, P.y, P.r);
        // yaya arabanın öbür yanındaki hedefe yürür: önce durur, takılınca kısa süre içinden geçer
        const n = NPCX(w.bx - 30, w.by + 1);
        const tx = w.bx + 40, ty = w.by;
        let blocked = 1e9, ghost = -1, was = false;
        const T = RUN(9, (f) => {
          const a = Math.atan2(ty - n.y, tx - n.x); n.ang = a; n.walk(1 / 30, 46, a); n.state = 'idle'; n.t = 999;
          const inside = w.penAt(n.x, n.y, n.r) > 0.5;
          if (inside && !was && !(n.ghostB > G.t)) blocked = Math.min(blocked, f);   // geçiş izni yokken arabaya girdi
          was = inside;
          if (n.ghostB > G.t && ghost < 0) ghost = f;
          return n.x > tx - 6;
        });
        return { pen: +pen.toFixed(2), through: T, ghost, blocked: blocked < 1e9, nx: Math.round(n.x - w.bx) };
      });
      t.ok(r.pen <= 0.5, 'oyuncu arabanın içine girmedi', r);
      t.ok(!r.blocked, 'yaya (geçiş izni yokken) arabanın içine girmedi', r);
      t.ok(r.ghost > 60 && r.through > 0, 'sıkışan yaya önce bekledi, uzun sürünce kurtuldu (kalıcı takılma yok)', r);
    });

    await t.step('ince duvar: gövde bandın içine girmez, tek karede uzun hareket duvarı atlamaz', async () => {
      const r = await p.evaluate(() => {
        const W = G.world;
        let band = null;
        for (let i = WW; i < W.solid.length - WW && !band; i++) if (W.solid[i] === 24 && W.solid[i + 1] === 0) band = [i % WW, (i / WW) | 0];
        if (!band) return { band: null };
        const bx = band[0] * 16 + 11, by = band[1] * 16 + 8;   // sağ bant: 11..16
        const n = new NPC(bx - 7, by, 'traveler', {}); n.say = () => {}; G.addEnt(n);
        const out = { band, center: W.blocked(bx + 2.5, by, 3.6) };
        const x0 = n.x; n.move(26, 0); out.passed = n.x > bx + 5; out.moved = +(n.x - x0).toFixed(1);
        n.remove = true;
        return out;
      });
      t.ok(r.band, 'sağ bantlı duvar bulundu', r);
      t.ok(r.center, 'gövdenin ortası bantta: engel (köşeler bandın iki yanında kalsa da)', r);
      t.ok(!r.passed && r.moved < 5, 'tek karede 26 px: duvarın içinden geçmedi', r);
    });

    await t.step('mermi: arabanın gövdesi ve atları mermiyi tutar (sürücüye değmez); NPC mermisini araba ve tren tutar', async () => {
      const r = await p.evaluate(() => {
        const o = ARENA(150), P = G.player;
        const w = new Wagon(null, 0, 1, false, { x: o[0] + 60, y: o[1] - 40, ang: 0 }); w.parkT = 1e9; G.addEnt(w); window.W2 = w;
        RUN(0.2);
        // gövdeye (kasanın ortasına) dik ateş
        const sx = w.bx, sy = w.by + 60;
        const hit = G.fireRay(sx, sy, -Math.PI / 2, 300, 30, P, {});
        const res = { hit: hit === w, driver: !!w.driver, panic: w.panicT > 0 };
        // NPC, arabanın arkasındaki oyuncuya ateş eder: araba siper olur
        TH.goto(w.bx, w.by - 30);
        const n = NPCX(w.bx, w.by + 40, { role: 'bandit', hostile: true });
        const hp0 = P.hp;
        RUN(0.05);
        const h2 = G.fireRay(n.x, n.y - 2, Math.atan2(P.y - (n.y - 2), P.x - n.x), 300, 30, n, { npc: true });
        res.npcHit = h2 === P; res.hp = P.hp === hp0;
        return res;
      });
      t.ok(r.hit && r.driver && r.panic, 'gövdeye gelen mermi arabada kaldı, sürücü yerinde, atları kamçıladı', r);
      t.ok(!r.npcHit && r.hp, 'NPC mermisi arabaya çarptı, oyuncuya ulaşmadı', r);
    });

    await t.step('isabet kutusu: atlının atının başı, geyiğin sağrısı vurulur; hızlı ok ince hedefi atlamaz', async () => {
      const r = await p.evaluate(() => {
        const o = ARENA(150), P = G.player, out = {};
        const m = NPCX(o[0] + 80, o[1], { role: 'bandit', hostile: true, mounted: true }); m.ang = 0; m.hAng = 0;
        // atın başı (gövdenin 8 px önü) yukarıdan aşağı ateş
        out.head = G.fireRay(m.x + 8, m.y - 50, Math.PI / 2, 120, 1, P, {}) === m;
        const d = new Animal(o[0] - 80, o[1] + 40, 'deer'); d.ang = 0; d.state = 'idle'; d.t = 99; G.addEnt(d);
        out.rump = G.fireRay(d.x - 5, d.y - 50, Math.PI / 2, 120, 1, P, {}) === d;
        out.miss = G.fireRay(d.x + 30, d.y - 50, Math.PI / 2, 120, 1, P, {}) === null;
        // ok: karede ~23 px giden ok, enlemesine duran (yerinden kıpırdamayan) geyiği atlamaz
        const d2 = new Animal(o[0] + 60, o[1] + 60, 'deer'); d2.ang = 0; d2.update = () => {}; G.addEnt(d2);
        const hp0 = d2.hp;
        G.projs.push({ type: 'arrow', x: d2.x + 3, y: d2.y - 60, vx: 0, vy: 700, life: 1, dmg: 5, owner: P, ang: Math.PI / 2 });
        RUN(0.3);
        out.arrow = d2.hp < hp0;
        return out;
      });
      t.ok(r.head, 'atlının atının başına gelen mermi atlıyı vurdu', r);
      t.ok(r.rump && r.miss, 'geyiğin sağrısı vuruldu, yanı boşa gitti', r);
      t.ok(r.arrow, 'hızlı ok ince geyiğe isabet etti', r);
    });
  },
};
