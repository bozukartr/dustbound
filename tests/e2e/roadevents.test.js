'use strict';
/* Yol olayları (js/roadevents.js): kaçırılan yolcu, kamp ateşindeki yabancı, devrilmiş yük arabası ve olay sıklığı.
   Olaylar G.forceEvent ile çıkarılır; oyun kare kare G.update ile ileri sarılır. Sohbet satırları, ödül ve sürücünün
   arabaya binişi gerçek zamanlı (setTimeout) olduğundan o adımlarda kısa beklemeler var. */
module.exports = {
  name: 'Yol olayları: kaçırılan yolcu, kamp ateşindeki yabancı, devrilmiş araba',
  timeout: 300000,
  async run(t) {
    const p = await t.newGame();
    const ev0 = await p.evaluate(() => {
      const e0 = G.eventT;
      UI.closeAll(); UI.el.help.classList.add('hidden'); G.eventT = 1e9; G.travelT = 1e9; G.hunterTick = () => {};
      G.godMode = true; G.law.spawnT = 1e9;
      Object.assign(G.weather, { type: 'clear', i: 0, fogI: 0, cloud: 0, t: 1e6 });
      ROADEV.CAMP.LINE = 0.25;   // sohbet satırları hızlı geçsin
      window.HOME0 = [G.player.x, G.player.y];
      window.HOUR = (h) => { G.clock = Math.floor(G.clock / 1440) * 1440 + h * 60; };
      /* yolun üstünde, kasabaların dışında noktalar (başlangıca yakından uzağa) */
      window.SPOTS = (pred) => {
        const W = G.world, c = [];
        for (const r of W.roads) {
          if (r.spur || r.pts.length < 12) continue;
          for (let i = 4; i < r.pts.length - 4; i += 2) {
            const [x, y] = r.pts[i];
            if (W.townAt(x, y, 22) || W.isWaterPx(x, y) || W.blocked(x, y, 6) || (pred && !pred(x, y))) continue;
            c.push([x, y, r, i]);
          }
        }
        return c.sort((a, b) => dist2(a[0], a[1], HOME0[0], HOME0[1]) - dist2(b[0], b[1], HOME0[0], HOME0[1]));
      };
      /* oyuncuyu oraya koy: yol boyunca bakar; omuzdaki yük, oturuş ve çevredeki kişiler temizlenir */
      window.PLACE = (s) => {
        const P = G.player;
        P.carry = null; P.lift = null; P.sitAt = null;
        // önceki olayların kalıntıları (araba, kamp, sandık, düşen silah, sahipsiz at) etkileşimi şaşırtmasın
        for (const ev of G.events) if (!ev.gone) { if (ev.type === 'kidnap') G.kidEnd(ev); else if (ev.type === 'campfire') G.cfEnd(ev); else if (ev.type === 'wreck') G.wrEnd(ev); }
        for (const e of G.ents) if (e.event || e.kind === 'gun' || (e.kind === 'wagon' && e !== G.myWagon) || (e.kind === 'horse' && e !== G.horse)) e.remove = true;
        G.ents = G.ents.filter(e => !e.remove); G.events = [];
        TH.clearNpcs(); TH.goto(s[0], s[1]);
        const q = s[2].pts[s[3] + 1]; P.ang = Math.atan2(q[1] - s[1], q[0] - s[0]);
        P.hp = P.maxHp; G.law.level = 0;
        if (G.horse) { G.horse.x = s[0] - 2400; G.horse.y = s[1]; }
      };
      window.SPOT = (pred) => { const s = SPOTS(pred)[0]; PLACE(s); return s; };
      window.NEARTOWN = (x, y) => { const t = G.nearestTown(x, y); return Math.hypot(t.cx - x, t.cy - y) < ROADEV.WRECK.NEAR + Math.max(t.w, t.h) * TS / 2 - 150; };
      window.RUN = (sec, stop) => {
        const n = Math.round(sec * 30);
        for (let f = 1; f <= n; f++) { G.fno++; G.update(1 / 30); G.player.hp = G.player.maxHp; if (stop && stop()) return f / 30; }
        return -1;
      };
      window.FORCE = (type) => { G.forceEvent = type; const n0 = G.events.length; G.spawnEvent(); return G.events.length > n0 ? G.events[G.events.length - 1] : null; };
      /* olay her yerde çıkamayabilir (yol kısa, yakında başka araba, kamp için açık yer yok): sıradaki noktalarda dene */
      window.FORCEAT = (type, pred) => { const c = SPOTS(pred); for (let k = 0; k < c.length && k < 90; k += 3) { PLACE(c[k]); const ev = FORCE(type); if (ev) return ev; } return null; };
      window.ACTS = () => TH.actions();
      return e0;
    });
    const wait = (ms) => p.evaluate((ms) => new Promise(r => setTimeout(r, ms)), ms);

    await t.step('sıklık: ilk olay 70 sn içinde, sonra 60–120 sn arayla', async () => {
      const r = await p.evaluate(() => {
        const ev1 = FORCEAT('kidnap');   // burada kaçırma çıkabilir
        if (ev1) G.kidEnd(ev1);
        G.eventT = 1; G.forceEvent = 'kidnap';
        G.spawnTick();
        const ev = G.events.find(e => e.type === 'kidnap' && !e.gone);
        if (ev) G.kidEnd(ev);
        const t1 = G.eventT; G.eventT = 1e9;
        return { t1, made: !!ev };
      });
      t.ok(ev0 > 0 && ev0 <= 70, 'yeni oyunda ilk olay en geç 70 sn sonra', ev0);
      t.ok(r.made && r.t1 >= 60 && r.t1 <= 120, 'olaydan sonra sayaç 60–120 sn', r);
    });

    await t.step('kaçırılan yolcu: kasada bağlı yolcu, atlı haydutlar; uzaktan izlenince yoluna gider', async () => {
      const r = await p.evaluate(() => {
        HOUR(13);
        window.F0 = TH.feeds.length;
        const ev = window.KEV = FORCEAT('kidnap');
        if (!ev) return { made: false };
        const w = ev.w, P = G.player, x0 = w.x, y0 = w.y, px = P.x, py = P.y;
        const init = { bandit: !!(w.driver && w.driver.bandit), tied: ev.cap.state === 'tied', inCart: w.load.includes(ev.cap), inWorld: G.ents.includes(ev.cap),
          esc: ev.esc.length, escOk: ev.esc.every(b => b.hostile && b.mounted && !b.aggro && b.evAI), d: Math.round(Math.hypot(w.x - px, w.y - py)) };
        RUN(4, () => { P.x = px; P.y = py; });
        const near = ev.esc.map(b => Math.round(Math.hypot(b.x - w.bx, b.y - w.by)));
        return { made: true, init, moved: Math.round(Math.hypot(w.x - x0, w.y - y0)), near, st: ev.st };
      });
      t.ok(r.made, 'kaçırma olayı çıktı', r);
      t.ok(r.init.bandit && r.init.tied && r.init.inCart && !r.init.inWorld, 'haydut sürücü; yolcu kasada bağlı (dünyada ayrı varlık değil)', r.init);
      t.ok(r.init.esc >= 1 && r.init.esc <= 2 && r.init.escOk, '1–2 atlı haydut eşlik ediyor (henüz saldırmıyor)', r.init);
      t.ok(r.init.d >= 300 && r.init.d <= 780, 'araba oyuncunun 300–780 px önünde (ROADEV.KID.ROAD)', r.init);
      t.ok(r.moved > 60 && r.st === 'go', 'araba yolunda gidiyor', r);
      t.ok(r.near.every(d => d < 70), 'atlılar arabanın yanında', r.near);
    });

    await t.step('kaçırılan yolcu: imdat, yaklaşınca saldırı; sürücü inince yolcu çözülür, ödül ve şeref', async () => {
      const r = await p.evaluate(() => {
        const ev = KEV, w = ev.w, P = G.player;
        // çağrı mesafesinde (alarmdan uzakta): yolcu bağırır (araba doğar doğmaz bağırmış da olabilir)
        const acik = (r) => { for (let k = 0; k < 16; k++) { const a = Math.PI + (k & 1 ? 1 : -1) * ((k + 1) >> 1) * Math.PI / 8; P.x = w.bx + Math.cos(a) * r; P.y = w.by + Math.sin(a) * r; if (G.los(w.bx, w.by, P.x, P.y)) return; } };   // ses araya bina girince duyulmaz: görüş açık yönden
        const called = RUN(2, () => { acik(250); return ev.called; });
        const feed = TH.feeds.slice(F0).some(f => /kaçırıyor/.test(f)), st1 = ev.st;
        const alarm = RUN(2, () => { P.x = w.bx - 120; P.y = w.by; return ev.st === 'fight'; });
        const fight = { escFree: ev.esc.every(b => !b.evAI), panic: w.panicT > 0 };
        // sürücü indirilir (vurulup düşmüş gibi), atlılar etkisiz
        const drv = w.throwDriver(P);
        for (const b of [drv, ...ev.esc]) if (b && !b.dead) b.hurt(999, P);
        const stop = RUN(8, () => w.spd < 12);
        // cesetler ve sahipsiz kalan atlar kasanın dibinde kalmasın (en yakın etkileşim onlar olurdu)
        for (const b of [drv, ...ev.esc]) if (b) { b.x = w.bx + 300; b.y = w.by; }
        for (const h of G.ents) if (h.kind === 'horse' && h !== G.horse && dist2(h.x, h.y, w.bx, w.by) < 80 * 80) { h.x = w.bx - 300; h.y = w.by; }
        TH.goto(w.bx + Math.cos(w.bang + Math.PI / 2) * 15, w.by + Math.sin(w.bang + Math.PI / 2) * 15);
        const acts = ACTS();
        window.M0 = P.money; window.H0 = G.honor;
        TH.act(/İplerini Çöz/);
        return { called, feed, st1, alarm, fight, stop, acts, st: ev.st };
      });
      t.ok(r.called >= 0 && r.feed && r.st1 === 'go', 'yolcu imdat diye bağırdı, haber akışı (henüz saldırı yok)', r);
      t.ok(r.alarm >= 0 && r.fight.escFree && r.fight.panic, 'yaklaşınca atlılar saldırıya geçti, sürücü atları kamçıladı', r);
      t.ok(r.stop >= 0, 'sürücüsüz araba durdu', r);
      t.ok(r.acts[0] === 'Kaçırılan Yolcu' && r.acts.includes('İplerini Çöz'), 'kasanın yanında "İplerini Çöz"', r.acts);
      t.ok(r.st === 'freed', 'yolcu çözüldü', r);
      await wait(1000);
      const r2 = await p.evaluate(() => {
        const ev = KEV, c = ev.cap;
        for (const e of G.ents) if (e.kind === 'gun') e.remove = true;   // atlıların düşürdüğü silahlar
        return { inWorld: G.ents.includes(c), state: c.state, type: c.eventType, load: ev.w.load.length, owner: ev.w.owner, dm: +(G.player.money - M0).toFixed(2), dh: G.honor - H0, acts: (TH.goto(c.x + 8, c.y), ACTS()) };
      });
      t.ok(r2.inWorld && r2.state !== 'tied' && r2.type === 'freed' && r2.load === 0, 'yolcu kasadan indi, serbest', r2);
      t.ok(r2.dm >= 3 && r2.dm <= 8 && r2.dh >= 10, 'ödül (3–8 $) ve şeref (+10)', r2);
      t.ok(r2.owner === 'player', 'haydutların arabası artık oyuncunun (sürmek suç değil)', r2);
      t.ok(r2.acts.includes('Konuş'), 'kurtarılan yolcuyla konuşulur', r2.acts);
    });

    await t.step('kaçırılan yolcu: karışmazsan araba gözden kaybolur, olay toplanır', async () => {
      const r = await p.evaluate(() => {
        const ev = FORCEAT('kidnap');
        if (!ev) return { made: false };
        const w = ev.w, esc = ev.esc.slice(), P = G.player;
        P.x = w.x + 1700; P.y = w.y;
        RUN(1.5);
        return { made: true, gone: !!ev.gone, wrm: !!w.remove, esc: esc.every(b => b.remove || !G.ents.includes(b)), cap: G.ents.includes(ev.cap), listed: G.events.includes(ev) };
      });
      t.ok(r.made && r.gone && r.wrm && r.esc && !r.cap, 'araba, yolcu ve atlılar kaldırıldı', r);
      t.ok(!r.listed, 'olay listeden atıldı', r);
    });

    await t.step('kamp ateşindeki yabancı: gece yol kenarında kamp; çağırır, ateşin başına oturulur', async () => {
      const r = await p.evaluate(() => {
        HOUR(22);
        const ev = window.CEV = FORCEAT('campfire');
        if (!ev) return { made: false };
        const c = ev.camp, s = ev.s, P = G.player, W = G.world;
        const init = { camp: c.kind === 'camp' && G.ents.includes(c), sit: s.state === 'sit', type: s.eventType, tent: W.dyn.includes(ev.dyn), fire: G.evFires().some(f => f[0] === c.x && f[1] === c.y),
          d: Math.round(Math.hypot(c.x - P.x, c.y - P.y)), town: !!W.townAt(c.x, c.y, 8) };
        // ağaç ya da çalı dibinde değil
        let tree = false;
        for (let ty = (c.y - 30) >> 4; ty <= (c.y + 48) >> 4; ty++) for (let tx = (c.x - 30) >> 4; tx <= (c.x + 36) >> 4; tx++) { const o = W.obj[W.idx(tx, ty)]; if (o && (TRUNK_O[o] || o === O.BUSH)) tree = true; }
        TH.goto(c.x + 70, c.y + 60);
        const greet = RUN(2, () => { P.x = c.x + 70; P.y = c.y + 60; return ev.greeted; });
        TH.goto(c.x + 3, c.y + 22);
        const acts = ACTS();
        TH.act(/Ateşin Başına Otur/);
        return { made: true, init, tree, greet, acts, sat: !!(P.sitAt && P.sitAt.ev === ev), at: [Math.round(P.x - c.x), Math.round(P.y - c.y)], acts2: ACTS(), st: ev.st };
      });
      t.ok(r.made && r.init.camp && r.init.sit && r.init.type === 'campfire' && r.init.tent && r.init.fire, 'kamp, ateş, çadır ve oturan yabancı', r);
      t.ok(!r.init.town && r.init.d >= 200 && !r.tree, 'kasabanın dışında, ağaç dibinde değil', r);
      t.ok(r.greet >= 0, 'yabancı yaklaşanı ateşe çağırdı', r);
      t.ok(r.acts.includes('Ateşin Başına Otur'), '"Ateşin Başına Otur" eylemi', r.acts);
      t.ok(r.sat && r.at[0] === 3 && r.at[1] === 13 && r.st === 'talk', 'oyuncu ateşin önüne oturdu, sohbet başladı', r);
      t.ok(r.acts2.includes('Kalk') && !r.acts2.includes('Ateşin Başına Otur'), 'otururken "Kalk"', r.acts2);
    });

    await t.step('kamp ateşi: yarıda kalkılan sohbet yeniden oturunca baştan; kahve ve hikâye', async () => {
      await p.evaluate(() => { CEV.kind = 'coffee'; G.campStand(); });
      await wait(400);
      const r0 = await p.evaluate(() => ({ st: CEV.st, res: !!CEV.res, sit: !!G.player.sitAt }));
      t.ok(r0.st === 'wait' && !r0.res && !r0.sit, 'kalkınca sohbet kesildi, sonuç yok', r0);
      await p.evaluate(() => { const P = G.player, c = CEV.camp; TH.goto(c.x + 3, c.y + 22); P.energy = 40; window.CL0 = G.clock; window.H0 = G.honor; TH.act(/Ateşin Başına Otur/); });
      await wait(2200);
      const r = await p.evaluate(() => ({ res: !!CEV.res, st: CEV.st, en: G.player.energy, dc: G.clock - CL0, dh: G.honor - H0, warm: G.player.warmBuff || 0 }));
      t.ok(r.res && r.st === 'done', 'sohbet bitti', r);
      t.ok(r.en > 45 && r.dc >= 20 && r.warm > 0 && r.dh >= 1, 'kahve: yorgunluk azaldı (+10), ısındın, zaman geçti, şeref', r);
      await p.evaluate(() => G.cfEnd(CEV));
    });

    await t.step('kamp ateşi: takas (heybe menüsü, satın al) ve söylenti', async () => {
      await p.evaluate(() => { HOUR(22); const ev = window.CEV = FORCEAT('campfire'); ev.kind = 'trade'; G.player.money = 50; const c = ev.camp; TH.goto(c.x + 3, c.y + 22); TH.act(/Ateşin Başına Otur/); });
      await wait(2400);
      const r = await p.evaluate(() => {
        const o = CEV.offer, title = UI.top() ? UI.top().el.textContent : '';
        const m0 = G.player.money, ok = TH.clickItem(/Satın Al/);
        return { o, menu: /Heybesi/.test(title), ok, sold: o && o.sold, has: o && G.player.has(o.id), dm: +(m0 - G.player.money).toFixed(2), modal: UI.isModal() };
      });
      t.ok(r.o && r.menu, 'yabancı heybesini açtı', r);
      t.ok(r.ok && r.sold && r.has && r.dm === r.o.price && !r.modal, 'eşya satın alındı', r);
      await p.evaluate(() => G.cfEnd(CEV));
      await p.evaluate(() => { HOUR(22); const ev = window.CEV = FORCEAT('campfire'); ev.kind = 'rumor'; window.R0 = G.stats.rumors || 0; TH.feeds.length = 0; const c = ev.camp; TH.goto(c.x + 3, c.y + 22); TH.act(/Ateşin Başına Otur/); });
      await wait(1800);
      const r2 = await p.evaluate(() => ({ res: !!CEV.res, st: CEV.st, sat: !!G.player.sitAt, stack: UI.stack.map(m => m.el.className + ':' + m.el.textContent.slice(0, 40)), acts: ACTS(), n: (G.stats.rumors || 0) - R0, offer: !!CEV.offer, help: !UI.el.help.classList.contains('hidden'), feed: TH.feeds.some(f => /Söylenti/.test(f)) }));
      t.ok(r2.res && ((r2.n === 1 && (r2.help || r2.feed)) || r2.offer), 'söylenti haritaya işlendi (anlatacak söylenti yoksa takas)', r2);
      await p.evaluate(() => { UI.closeAll(); G.cfEnd(CEV); });
    });

    await t.step('kamp ateşi: tuzak — oyuncu kalkar, yabancı silah çeker, karanlıktan haydutlar çıkar', async () => {
      await p.evaluate(() => { HOUR(22); const ev = window.CEV = FORCEAT('campfire'); ev.kind = 'trap'; TH.feeds.length = 0; const c = ev.camp; TH.goto(c.x + 3, c.y + 22); TH.act(/Ateşin Başına Otur/); });
      await wait(1800);
      const r = await p.evaluate(() => {
        const ev = CEV, s = ev.s, mates = G.ents.filter(e => e.kind === 'npc' && e.event === ev && e !== s && !e.remove);
        return { st: ev.st, sit: !!G.player.sitAt, sHost: s.hostile, sRole: s.role, mates: mates.length, mHost: mates.every(m => m.hostile), feed: TH.feeds.some(f => /Tuzak/.test(f)), acts: (TH.goto(ev.camp.x + 3, ev.camp.y + 22), ACTS()) };
      });
      t.ok(r.st === 'trap' && !r.sit, 'tuzak: oyuncu ayağa kalktı', r);
      t.ok(r.sHost && r.sRole === 'bandit', 'yabancı düşman oldu', r);
      t.ok(r.mates >= 2 && r.mHost && r.feed, 'karanlıktan 2–3 silahlı adam çıktı', r);
      t.ok(!r.acts.includes('Ateşin Başına Otur'), 'tuzaktan sonra oturulmaz', r.acts);
      await p.evaluate(() => { for (const e of G.ents) if (e.event === CEV && e.kind === 'npc') e.remove = true; G.cfEnd(CEV); });
    });

    await t.step('devrilmiş araba: kasaba yakınında yan yatmış araba, saçılmış sandıklar, yaralı sürücü', async () => {
      const r = await p.evaluate(() => {
        HOUR(13);
        const ev = window.WEV = FORCEAT('wreck', NEARTOWN), near = G.wreckNear();
        if (!ev) return { near, made: false };
        const P = G.player, W = G.world, pr = ev.prop, d = ev.drv;
        const init = { prop: pr.type === 'wreck' && G.ents.includes(pr), solid: W.blocked(pr.x, pr.y, 2), crates: ev.crates.length, cOk: ev.crates.every(c => c.kind === 'crate' && c.wreck === ev), hurt: d.state === 'hurt', type: d.eventType };
        // önce sürücüye yardım
        TH.goto(d.x + 6, d.y + 2);
        const dActs = ACTS(); TH.act(/Yardım Et/);
        return { near, made: true, init, dActs, helped: !!ev.helped, dState: d.state };
      });
      t.ok(r.near && r.made, 'kasabanın çevresinde olay çıktı', r);
      t.ok(r.init.prop && r.init.solid && r.init.crates >= 2 && r.init.crates <= 4 && r.init.cOk, 'yan yatmış araba (geçilmez) ve 2–4 sandık', r.init);
      t.ok(r.init.hurt && r.init.type === 'wreck', 'yaralı sürücü yerde', r.init);
      t.ok(r.dActs.includes('Yardım Et') && r.helped && r.dState === 'static', 'sürücüye yardım edildi, ayağa kalktı', r);
    });

    await t.step('devrilmiş araba: doğrult, sandıkları kasaya koy; sürücü öder ve kasabaya gider', async () => {
      const r = await p.evaluate(() => {
        const ev = WEV, pr = ev.prop, W = G.world;
        TH.goto(pr.x - Math.cos(pr.ang) * 29, pr.y - Math.sin(pr.ang) * 29);   // gövdenin arka ucunda
        const acts = ACTS();
        TH.act(/Arabayı Doğrult/);
        const w = ev.w;
        if (!w) return { acts, righted: { st: ev.st } };
        const righted = { st: ev.st, w: !!w && G.ents.includes(w), prop: !!pr.remove, solid: W.blocked(pr.x, pr.y, 2), driver: !!(w && w.driver) };
        window.M0 = G.player.money; window.H0 = G.honor;
        const stowed = [];
        for (const cr of ev.crates.slice()) {
          TH.goto(cr.x + 10, cr.y); G.pickUp(cr); G.player.lift = null;
          TH.goto(w.bx + Math.cos(w.bang + Math.PI / 2) * 22, w.by + Math.sin(w.bang + Math.PI / 2) * 22);
          const a = ACTS(); stowed.push(a.includes('Sandığı Kasaya Koy'));
          TH.act(/Sandığı Kasaya Koy/);
        }
        return { acts, righted, stowed, crates: w.crates.length, done: ev.done, dm: +(G.player.money - M0).toFixed(2), dh: G.honor - H0, n: ev.loaded };
      });
      t.ok(r.acts.includes('Arabayı Doğrult') && r.righted.st === 'righted' && r.righted.w && r.righted.prop && !r.righted.driver, 'araba doğrultuldu (sürücüsüz bekliyor)', r);
      t.ok(r.stowed.every(Boolean) && r.crates === r.n && r.done, 'sandıklar kasaya kondu', r);
      t.ok(r.dm >= 0.5 && r.dh >= 6, 'sürücü ödedi, şeref arttı', r);
      await wait(3000);
      const r2 = await p.evaluate(() => {
        const ev = WEV, w = ev.w, x0 = w.x, y0 = w.y;
        const s = { driver: !!w.driver, path: !!w.path, drvGone: !ev.drv };
        G.player.x += 300;
        RUN(3);
        return Object.assign(s, { moved: Math.round(Math.hypot(w.x - x0, w.y - y0)) });
      });
      t.ok(r2.driver && r2.path && r2.drvGone, 'sürücü koltuğa geçti', r2);
      t.ok(r2.moved > 30, 'araba yola çıktı', r2);
      await p.evaluate(() => G.wrEnd(WEV));
    });

    await t.step('ölüye iyilik olmaz: kırık arabanın sahibi ya da devrilen arabanın sürücüsü öldüyse, bayıldıysa teşekkür, para, şeref yok', async () => {
      const r = await p.evaluate(() => {
        const out = {}, P = G.player, sub = UI.el.sub, oku = () => (sub.classList.contains('hidden') ? '' : sub.textContent), L = [], say0 = UI.subtitle; UI.subtitle = function (n, x, ...a) { L.push(n + ': ' + x); return say0.call(this, n, x, ...a); };
        const olc = (fn) => { L.length = 0; const m = P.money, h = G.honor, n = G.stats.helped | 0; fn(); return { para: +(P.money - m).toFixed(2), seref: G.honor - h, yardim: (G.stats.helped | 0) - n, soz: L.slice() }; };
        HOUR(13);
        for (const k of ['sag', 'olu', 'baygin', 'kacan']) {
          const ev = FORCEAT('wagon'), n = ev.who; TH.goto(ev.wagon.x, ev.wagon.y);   // dibinde: yandaki çiçek araya girmesin

          if (k === 'olu') { n.say('Yardım et...', 5); out.once = oku(); n.hurt(999, 'player', 'gun'); out.kesildi = oku(); n.say('Ben öldüm.'); out.olu2 = oku(); } else if (k === 'baygin') { n.down(40, true); } else if (k === 'kacan') { n.state = 'flee'; n.t = 9; }
          n.x = ev.wagon.x - 60; n.y = ev.wagon.y;   // araya girmesin: tuş arabayı göstersin
          const acts = ACTS(); out[k] = Object.assign(olc(() => TH.act(/Tekerleği Tamir Et/)), { sec: acts.includes('Tekerleği Tamir Et'), bitti: ev.done, ad: n.name, acts });
        }
        const ev = FORCEAT('wreck', NEARTOWN); G.wrRight(ev); ev.drv.hurt(999, 'player', 'gun'); ev.loaded = ev.crates.length; for (const c of ev.crates) c.remove = true; ev.crates = []; out.sandik = Object.assign(olc(() => G.wrDone(ev)), { bitti: ev.done });
        UI.subtitle = say0; G.wrEnd(ev); G.law.level = 0; return out;
      });
      t.ok(r.sag.sec && r.sag.bitti && r.sag.para > 0 && r.sag.seref >= 4 && r.sag.yardim === 1 && r.sag.soz.length === 1 && r.sag.soz[0].startsWith(r.sag.ad), 'sağken öder, kendi adıyla teşekkür eder', r.sag);
      for (const k of ['olu', 'baygin', 'kacan']) t.ok(r[k].sec && r[k].bitti && r[k].para === 0 && r[k].seref === 0 && r[k].yardim === 0 && !r[k].soz.length, k + ': karşılığı yok', r[k]);
      t.ok(/Yardım et/.test(r.once) && r.kesildi === '' && r.olu2 === '', 'ölünce sözü kesilir, ölü konuşmaz', [r.once, r.kesildi, r.olu2]);
      t.ok(r.sandik.bitti && r.sandik.para === 0 && r.sandik.seref === 0 && !r.sandik.soz.length, 'sürücü ölüyken sandık yüklemenin karşılığı yok', r.sandik);
    });

    await t.step('devrilmiş araba: sürücünün gözü önünde yağma suç sayılır', async () => {
      const r = await p.evaluate(() => {
        HOUR(13);
        const ev = FORCEAT('wreck', NEARTOWN);
        if (!ev) return { made: false };
        const cr = ev.crates[0], d = ev.drv, ox = cr.x - ev.x, oy = cr.y - ev.y, L = Math.hypot(ox, oy) || 1;
        for (let k = 0; k < 12; k++) { const a = Math.atan2(oy, ox) + (k & 1 ? 1 : -1) * ((k + 1) >> 1) * Math.PI / 6; d.x = cr.x + Math.cos(a) * 34; d.y = cr.y + Math.sin(a) * 34; if (G.los(d.x, d.y, cr.x, cr.y)) break; }   // sürücü sandığın hemen ötesinde, görüyor
        TH.goto(cr.x + ox / L * 8, cr.y + oy / L * 8);   // sandığın arabaya göre öbür yanında
        const acts = ACTS(), m0 = G.player.money, h0 = G.honor, l0 = G.law.level, n0 = ev.crates.length;
        TH.act(/Sandığı Aç/);
        return { made: true, acts, robbed: !!ev.robbed, gone: ev.crates.length === n0 - 1, dm: +(G.player.money - m0).toFixed(2), dh: G.honor - h0, law: G.law.level - l0 };
      });
      t.ok(r.made && r.acts.includes('Sandığı Aç'), 'sandık açılabilir', r.acts);
      t.ok(r.robbed && r.gone && r.dm > 0, 'sandık yağmalandı', r);
      t.ok(r.dh <= -4, 'sürücü gördü: şeref düştü', r);
    });

    await t.step('çizim: üç olay klasik, melez ve 3B görünümde hatasız', async () => {
      const r = await p.evaluate(async () => {
        const frames = (n) => new Promise(res => { let k = 0; const f = () => (++k >= n ? res() : requestAnimationFrame(f)); requestAnimationFrame(f); });
        const made = [];
        window.__d3Soft = true;
        for (const [type, h, pred] of [['kidnap', 13, null], ['campfire', 22, null], ['wreck', 13, NEARTOWN]]) {
          HOUR(h);
          const ev = FORCEAT(type, pred);
          made.push(!!ev);
          if (!ev) continue;
          if (type === 'kidnap') TH.goto(ev.w.bx - 60, ev.w.by); else if (type === 'campfire') { TH.goto(ev.camp.x + 3, ev.camp.y + 22); G.cfSit(ev); } else TH.goto(ev.x + 30, ev.y + 30);
          for (const gfx of [1, 0, 2]) { G.settings.gfx = gfx; G.applySettings(); await frames(4); }
          G.settings.gfx = 0; G.applySettings();
          if (type === 'campfire') G.campStand();
        }
        return { made };
      });
      t.ok(r.made.every(Boolean), 'üç olay çıktı ve üç çizim yönteminde çizildi', r);
    });
  },
};
