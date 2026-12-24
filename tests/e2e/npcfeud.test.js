'use strict';
/* NPC'ler arası çatışma (js/npcfeud.js), yüksek zemin (js/highground.js) ve gözcülük (js/binoculars.js):
   kurt geyiği avlar ve başında yer; silahsız yolcu kurttan kaçar, silahlı yolcu ateş eder; haydut yolcuyu soyar (yaklaşır,
   parayı alır, çekilir); kanun adamı soyguna müdahale eder; oyuncunun kurtardığı teşekkür edip ödül verir; tepedeki
   atıcının isabeti ve menzili artar, pusu tepeyi seçer; tepede dürbün daha uzağa bakar, çevre açılır, canlılar
   işaretlenir. Oyun kare kare G.update ile ileri sarılır. */
module.exports = {
  name: 'NPC çatışmaları, yüksek zemin ve gözcülük',
  timeout: 240000,
  async run(t) {
    const p = await t.newGame();
    await p.evaluate(() => {
      UI.closeAll(); UI.el.help.classList.add('hidden'); G.eventT = 1e9; G.travelT = 1e9; G.hunterTick = () => {};
      G.godMode = true;
      G.clock = Math.floor(G.clock / 1440) * 1440 + 13 * 60;
      Object.assign(G.weather, { type: 'clear', i: 0, fogI: 0, cloud: 0, t: 1e6 });
      /* açık, susuz, kasabasız bir alanın ortası; NPC'ler ve hayvanlar temizlenir */
      window.HOME0 = [G.player.x, G.player.y];
      window.ARENA = (half = 150) => {
        TH.clearNpcs();
        const P = G.player;
        let o = null;
        for (const [dx, dy] of [[900, 0], [0, 900], [-900, 0], [0, -900], [1800, 600]]) { o = TH.openSpot(HOME0[0] + dx, HOME0[1] + dy, half); if (o) break; }
        TH.goto(o[0], o[1]); P.hp = P.maxHp; G.law.level = 0; G.law.spawnT = 1e9;
        if (G.horse) { G.horse.x = o[0] - 1200; G.horse.y = o[1]; }
        return o;
      };
      window.RUN = (sec, stop) => {
        const n = Math.round(sec * 30);
        for (let f = 1; f <= n; f++) { G.fno++; G.update(1 / 30); G.player.hp = G.player.maxHp; if (stop && stop()) return f / 30; }
        return -1;
      };
      window.NPCX = (x, y, role, o = {}) => { const n = new NPC(x, y, role, o); n.say = () => {}; G.addEnt(n); return n; };
    });

    await t.step('kurt geyiği avlar: geyik kaçar, kurt yetişip ısırır, düşen avının başında yer', async () => {
      const r = await p.evaluate(() => {
        const s = ARENA(), P = G.player;
        const deer = new Animal(s[0] + 60, s[1], 'deer'); G.addEnt(deer);
        // geyik biraz yavaş: kaçış yolu dünyaya göre değişir; kurt (yakında 0,85 hızla) av süresi dolmadan yetişsin
        deer.def = Object.assign({}, deer.def, { spd: 84 });
        const w = new Animal(s[0] - 40, s[1], 'wolf'); G.addEnt(w);
        TH.goto(s[0] - 300, s[1]);
        G.feudHunt(w, deer);
        const st0 = { w: w.state, d: deer.state, th: deer.threat === w };
        // oyuncu kurdun 280 px gerisinden izler (kurt ona dönmesin, sahne uzakta kalıp silinmesin)
        const tt = RUN(45, () => { P.x = w.x - 280; P.y = w.y; return deer.dead && w.state === 'eat'; });
        return { st0, t: tt, w: w.state, dead: deer.dead };
      });
      t.ok(r.st0.w === 'hunt' && r.st0.d === 'flee' && r.st0.th, 'kurt avlanıyor, geyik ondan kaçıyor', r.st0);
      t.ok(r.dead && r.w === 'eat', 'geyik düştü, kurt başında yiyor', r);
    });

    await t.step('silahsız yolcu kurttan kaçar ve ısırılır; silahlı yolcu kurda ateş eder', async () => {
      const r = await p.evaluate(() => {
        const s = ARENA(), P = G.player;
        TH.goto(s[0] - 320, s[1]);
        const v = NPCX(s[0] + 40, s[1], 'traveler', { money: 3 }); v.weapon = null;
        // yolcu ağır kaçar: kovalamaca açık alanın (±150 px) içinde biter (kurt suya girmez; ötedeki bir dere onu yolcudan ayırmasın)
        v.slow = () => 0.55;
        const w = new Animal(s[0] - 30, s[1], 'wolf'); G.addEnt(w);
        G.feudHunt(w, v);
        const fled = { st: v.state, th: v.threat === w };
        const bit = RUN(20, () => v.hp < v.maxHp);
        // silahlı yolcu
        const s2 = ARENA(), a = NPCX(s2[0] + 40, s2[1], 'traveler', { weapon: 'repeater' });
        TH.goto(s2[0] - 320, s2[1]);
        const w2 = new Animal(s2[0] - 90, s2[1], 'wolf'); G.addEnt(w2);
        G.feudHunt(w2, a);
        const def = { role: a.feud && a.feud.role, tgt: a.feud && a.feud.tgt === w2 };
        const hit = RUN(20, () => w2.hp < w2.maxHp || w2.dead);
        return { fled, bit, def, hit, whp: w2.hp };
      });
      t.ok(r.fled.st === 'flee' && r.fled.th, 'silahsız yolcu kurttan kaçıyor', r.fled);
      t.ok(r.bit > 0, 'kurt yetişip ısırdı', r);
      t.ok(r.def.role === 'def' && r.def.tgt, 'silahlı yolcu kurda karşı savunmada', r.def);
      t.ok(r.hit > 0, 'silahlı yolcu kurdu vurdu', r);
    });

    await t.step('haydut yoldaki yolcuyu soyar: yaklaşır, para el değiştirir, haydut çekilir, yolcu kaçar', async () => {
      const r = await p.evaluate(() => {
        const s = ARENA(), P = G.player;
        TH.goto(s[0] - 700, s[1]);
        const v = NPCX(s[0] + 70, s[1], 'traveler', { money: 5 }); v.weapon = null;
        const b = NPCX(s[0] - 50, s[1] + 10, 'bandit', { hostile: true, weapon: 'cattleman', money: 1, home: { x: s[0] - 220, y: s[1], r: 30 } }); b.aggro = false;
        const m0 = v.money, bm0 = b.money;
        G.robStart(b, v);
        const seen = new Set(), vseen = new Set();
        const tt = RUN(40, () => { if (b.feud) seen.add(b.feud.st); if (v.feud) vseen.add(v.feud.st); return !b.feud && !v.feud; });
        return { t: tt, seen: [...seen], vseen: [...vseen], vm: v.money, m0, bm: b.money, bm0, vstate: v.state, alive: !v.dead && !b.dead };
      });
      t.ok(r.t > 0 && r.alive, 'soygun bitti, ikisi de sağ', r);
      t.ok(['approach', 'demand', 'leave'].every(s => r.seen.includes(s)), 'haydut yaklaştı, istedi, çekildi', r.seen);
      t.ok(r.vseen.includes('held') && r.vseen.includes('robbed'), 'yolcu durdu, soyuldu', r.vseen);
      t.ok(r.vm < r.m0 && r.bm > r.bm0, 'para yolcudan haydutta', r);
      t.eq(r.vstate, 'flee', 'yolcu kaçıyor');
    });

    await t.step('kanun adamı soyguna müdahale eder: haydut ona döner, çatışma', async () => {
      const r = await p.evaluate(() => {
        const s = ARENA(), P = G.player;
        TH.goto(s[0] - 700, s[1]);
        const v = NPCX(s[0] + 70, s[1], 'traveler', { money: 5 }); v.weapon = null;
        const b = NPCX(s[0] - 50, s[1] + 10, 'bandit', { hostile: true, weapon: 'cattleman', home: { x: s[0] - 220, y: s[1], r: 30 } }); b.aggro = false;
        const l = NPCX(s[0] - 40, s[1] + 160, 'law', { weapon: 'repeater' });
        G.robStart(b, v);
        // aradaki çalı görüşü yarı olasılıkla keser (losTrace): kanun adamı soygunu birkaç bakışta görür
        for (let k = 0; k < 30 && !l.feud; k++) G.feudTick();
        const st = { def: l.feud && l.feud.role, tgt: l.feud && l.feud.tgt === b, foe: b.foe === l, aggro: !!b.aggro };
        const tt = RUN(30, () => b.hp < b.maxHp || b.dead || l.hp < l.maxHp);
        return { st, t: tt, bhp: b.hp, lhp: l.hp };
      });
      t.ok(r.st.def === 'def' && r.st.tgt && r.st.foe && r.st.aggro, 'kanun adamı müdahale etti, haydut ona döndü', r.st);
      t.ok(r.t > 0, 'çatıştılar (biri vuruldu)', r);
    });

    await t.step('oyuncu soyguncuyu ya da yolcuya saldıran kurdu vurursa kurtulan teşekkür eder, ödül verir', async () => {
      const r = await p.evaluate(async () => {
        const s = ARENA(), P = G.player;
        const v = NPCX(s[0] + 70, s[1], 'traveler', { money: 5 }); v.weapon = null;
        const b = NPCX(s[0] - 50, s[1] + 10, 'bandit', { hostile: true, weapon: 'cattleman' }); b.aggro = false;
        G.robStart(b, v);
        const m0 = P.money, h0 = G.honor;
        b.hurt(999, 'player', 'gun');
        await new Promise(r => setTimeout(r, 1000));
        const rob = { money: P.money - m0, honor: G.honor - h0, vfeud: !!v.feud };
        const v2 = NPCX(s[0] + 70, s[1] + 60, 'traveler', { money: 3 }); v2.weapon = null;
        const w = new Animal(s[0], s[1] + 60, 'wolf'); G.addEnt(w);
        G.feudHunt(w, v2);
        const m1 = P.money;
        w.hurt(999, 'player', 'gun');
        await new Promise(r => setTimeout(r, 1000));
        return { rob, wolf: P.money - m1 };
      });
      t.ok(r.rob.money > 0 && r.rob.honor > 0 && !r.rob.vfeud, 'soyguncuyu vurunca kurban teşekkür etti, ödül ve onur', r.rob);
      t.ok(r.wolf > 0, 'kurdu vurunca kurtulan yolcu teşekkür etti', r);
    });

    await t.step('yüksek zemin: tepedeki atıcının isabeti ve menzili artar, aşağıdakinin azalır; pusu tepeyi seçer', async () => {
      const r = await p.evaluate(() => {
        const W = G.world, P = G.player;
        // yükselti farkı belirgin bir yamaç: tepe ve 200 px aşağısı
        let top = null, bot = null;
        const R = new RNG(77);
        for (let k = 0; k < 4000 && !top; k++) {
          const x = R.range(3000, WW * TS - 3000), y = R.range(3000, WH * TS - 3000);
          if (W.townAt(x, y, 20) || W.isWaterPx(x, y) || W.blocked(x, y, 4)) continue;
          const e0 = G.elevAt(x, y);
          for (let j = 0; j < 8; j++) {
            const a = j / 8 * TAU, x2 = x + Math.cos(a) * 200, y2 = y + Math.sin(a) * 200;
            if (W.isWaterPx(x2, y2) || W.blocked(x2, y2, 4) || W.indoorPx(x2, y2)) continue;
            if (e0 - G.elevAt(x2, y2) > 32) { top = { x, y }; bot = { x: x2, y: y2 }; break; }
          }
        }
        if (!top) return { none: true };
        const kUp = G.hgK(top, bot), kDn = G.hgK(bot, top);
        TH.goto(top.x, top.y); P.aimDist = 200; P.ang = P.aimAng = Math.atan2(bot.y - top.y, bot.x - top.x);
        const aim = G.hgAim(P, 200);
        const b = NPCX(top.x, top.y, 'bandit', { hostile: true, weapon: 'cattleman' });
        const sp0 = G.npcSpread(b, P, 200, false);
        const spUp = G.hgSpread(b, { x: bot.x, y: bot.y }), spDn = G.hgSpread({ x: bot.x, y: bot.y }, b);
        // pusu yeri: yakındaki rastgele yerlerin ortalamasından yüksek
        let avg = 0, n = 0; for (let k = 0; k < 20; k++) { const q = G.findSpawnPos(bot.x, bot.y, 10, 110); if (q) { avg += G.elevAt(q[0], q[1]); n++; } }
        const hs = G.highSpot(bot.x, bot.y, 10, 110, 12);
        return { kUp, kDn, aim, mulUp: G.hgSpreadMul(kUp), mulDn: G.hgSpreadMul(kDn), rUp: G.hgRangeK(kUp), rDn: G.hgRangeK(kDn), sp0, spUp, spDn, hs: hs && G.elevAt(hs[0], hs[1]), avg: avg / Math.max(1, n) };
      });
      if (r.none) { t.ok(true, 'dünyada belirgin yamaç bulunamadı'); return; }
      t.ok(r.kUp > 0.9 && r.kDn < -0.9, 'tepe aşağıya göre yüksekte', r);
      t.ok(r.aim > 0.5, 'tepeden aşağı nişan üstünlüklü', r);
      t.ok(r.mulUp < 0.7 && r.mulDn > 1.25, 'dağılım yukarıdan dar, aşağıdan geniş', r);
      t.ok(r.rUp > 1.2 && r.rDn < 0.92, 'menzil yukarıdan uzun, aşağıdan kısa', r);
      t.ok(r.spUp < 0 && r.spDn > 0, 'NPC atışı yukarıdan isabetli, aşağıdan dağınık', r);
      t.ok(r.hs >= r.avg, 'pusu yeri çevreden yüksek', r);
    });

    await t.step('gözcülük: gözetleme tepesinde dürbün daha uzağa bakar, çevre açılır, canlılar işaretlenir', async () => {
      const r = await p.evaluate(() => {
        const W = G.world, P = G.player;
        const L = W.pois.find(q => q.kind === 'landmark' && q.type === 'lookout');
        if (!L) return { none: true };
        TH.clearNpcs();
        let tx = L.x, ty = L.y + 30;
        if (W.blocked(tx, ty, 4)) { const o = TH.openSpot(L.x, L.y, 20); tx = o[0]; ty = o[1]; }
        TH.goto(tx, ty);
        const k = G.binocK();
        const fog0 = G.reveal.reduce((a, v) => a + v, 0);
        TH.feeds.length = 0;
        G.toggleBinoc();
        const fog1 = G.reveal.reduce((a, v) => a + v, 0);
        const R = G.binocR();
        // görüşte bir haydut ve bir kurt: dürbünle bakınca işaretlenir
        const b = NPCX(P.x + 120, P.y + 30, 'bandit', { hostile: true }); b.aggro = false; b.idleUpdate = function () { this.mv = 0; };
        const w = new Animal(P.x - 120, P.y + 20, 'wolf'); w.update = () => {}; G.addEnt(w);
        G.binoc.x = 0; G.binoc.y = 0; RUN(0.3); G.binoc.x = 0; G.binoc.y = 0; G.binocScan(); G.binoc.ft = 0; G.binocScan();
        const spotted = { b: b.spotT > G.t, w: w.spotT > G.t, kb: G.spotKind(b), kw: G.spotKind(w) };
        G.binocOff();
        return { k, R, grew: fog1 - fog0, spotted, feeds: TH.feeds.join(' | '), still: b.spotT > G.t };
      });
      if (r.none) { t.ok(true, 'gözetleme tepesi yok'); return; }
      t.eq(r.k, 1, 'gözetleme tepesinde yükseklik payı tam');
      t.ok(r.R > 420 * 2, 'dürbün iki kattan uzağa bakar', r);
      t.ok(r.grew > 0 && /Haritanın büyük bir kısmı açıldı/.test(r.feeds), 'çevre bir anda açıldı', r);
      t.ok(r.spotted.b && r.spotted.w && r.spotted.kb.ic === 'skull' && r.spotted.kb.bad && r.spotted.kw.ic === 'paw', 'haydut ve kurt işaretlendi', r.spotted);
      t.ok(/İşaretlendi: .*1 haydut.*1 yırtıcı/.test(r.feeds), 'işaretlenenler sayıldı', r.feeds);
      t.ok(r.still, 'dürbün inince de işaretli kalır');
    });
  },
};
