'use strict';
/* Oyunun kuralları: oyun saati, can yenilenmesi ve kaybı, zehir, oyuncunun yeteneğine göre üşüme ve sıcak eşiği, balık
   havuzları, yüzme; bir mekanikle ilk kez karşılaşınca çıkan kısa ipuçları (bir kez). */
module.exports = {
  name: 'Oyunun kuralları ve ilk ipuçları',
  timeout: 240000,
  async run(t) {
    const p = await t.newGame();
    await p.evaluate(() => {
      UI.closeAll(); G.godMode = false;
      const s = TH.openSpot(); TH.goto(s[0], s[1]); TH.clearNpcs();
      window.spot = s;
      if (G.horse) { G.horse.x = s[0] + 400; G.horse.y = s[1]; }
      // oyunun kendi ipucu zamanlayıcısı (gece, kamp, su kenarı…) testteki ipuçlarının üstüne yazmasın; gerektiğinde elle çağrılır
      window.hintTick0 = G.hintTick; G.hintTick = () => {};
      window.reset = () => {
        const P = G.player; UI.closeAll(); G.state = 'play'; TH.goto(spot[0], spot[1]);
        P.poison = 0; P.sick = 0; P.faintCd = 0; P.hunger = P.thirst = P.energy = 80; P.hp = P.maxHp; G.coldness = G.hotness = 0; G.heatLoad = G.coldLoad = 0;
        UI.el.help.classList.add('hidden');
      };
      window.helpText = () => (UI.el.help.classList.contains('hidden') ? '' : UI.el.help.innerText.replace(/\s+/g, ' '));
    });

    await t.step('sayılar: oyun saati, can yenilenmesi ve kaybı, zehir', async () => {
      const r = await p.evaluate(() => {
        reset(); const P = G.player, out = {};
        // bir oyun saati kaç gerçek saniye: oyunu 6 sn oynat, saati ölç
        const c0 = G.clock; for (let f = 0; f < 180; f++) G.update(1 / 30);
        out.secPerHour = 60 / ((G.clock - c0) / 6);
        // can kaybı ve yenilenmesi (oyun saatinde)
        reset(); P.hunger = 0; out.hunger = G.survRates(false).parts.hunger;
        reset(); P.thirst = 0; out.thirst = G.survRates(false).parts.thirst;
        reset(); P.energy = 0; out.tired = G.survRates(false).parts.tired;
        reset(); P.hunger = P.thirst = 50; out.reg = G.survRates(false).reg;
        reset(); out.regFull = G.survRates(false).reg; out.regSleep = G.survRates(true).reg; out.married = G.hasPerk('married');
        // zehir oyun saatiyle: başta saatte 16 can, kalan süreyle zayıflar; bir sokma (6 oyun saati) ~48 can (yenilenme kapalı)
        reset(); P.hunger = 15; P.poison = SURV.POISON_MIN; P.hp = 100;
        for (let f = 0; f < 30; f++) G.update(1 / 30);
        out.poisonPerSec = 100 - P.hp; out.poisonLeft = P.poison;
        reset(); P.poison = SURV.POISON_MIN; P.hp = 100;
        for (let k = 0; k < 36; k++) G.survivalUpdate(10, false);
        out.poisonSum = 100 - P.hp; out.poisonEnd = P.poison; out.mps = MIN_PER_SEC;
        reset();
        return out;
      });
      t.near(r.secPerHour, 27, 0.5, 'oyun saati ≈ 27 gerçek saniye');
      t.eq([r.hunger, r.thirst, r.tired], [2, 4, 3], 'açlık, susuzluk, uykusuzluk can kaybı');
      t.ok(!r.married, 'evli değil (yenilenme çarpanı yok)');
      t.eq([r.reg, r.regFull, r.regSleep - r.regFull], [7, 13, 8], 'can yenilenmesi');
      t.near(r.poisonPerSec, 16 * r.mps / 60, 0.03, 'tam güçteki zehir oyun saatinde 16 can');
      t.near(r.poisonLeft, 360 - r.mps, 0.05, 'zehir oyun saatiyle azalır');
      t.near(r.poisonSum, 48, 0.5, 'bir sokma toplam ~48 can'); t.eq(r.poisonEnd, 0, '6 oyun saatinde geçer');
    });

    await t.step('balık havuzları iklime göre; küçük post çantaya, büyük post omza; ilk av ipucu', async () => {
      const r = await p.evaluate(() => {
        reset(); const out = {};
        out.salmonOnlyCold = FISH_POOLS.cold.includes('fish_salmon') && !FISH_POOLS.mild.includes('fish_salmon') && !FISH_POOLS.warm.includes('fish_salmon');
        out.pools = [fishPool('FOREST', 0.1) === FISH_POOLS.cold, fishPool('SWAMP', 0.5) === FISH_POOLS.warm, fishPool('DESERT', 0.9) === FISH_POOLS.warm, fishPool('GRASS', 0.5) === FISH_POOLS.mild];
        const fp = fishPool; let asked = null; window.fishPool = (b, h) => (asked = [b, h], fp(b, h));
        const P = G.player; P.addItem('fishing_rod', 1); UI.startFishing(); UI.closeAll(); window.fishPool = fp;
        out.fishAsked = !!asked;
        const kill = type => { const a = new Animal(P.x + 10, P.y, type); G.addEnt(a); a.hurt(9999, 'player', 'knife'); return a; };
        G.hints = {}; reset(); P.carry = null; const pelt0 = P.count('rabbit_pelt');
        const rab = kill('rabbit'); out.hint = helpText(); G.skin(rab);
        out.smallToBag = P.count('rabbit_pelt') > pelt0 && !P.carry;
        const deer = kill('deer'); G.skin(deer);
        out.bigToShoulder = !!(P.carry && P.carry.kind === 'pelt' && P.carry.id === 'deer_hide');
        P.carry = null; reset();
        return out;
      });
      t.eq(r.pools, [true, true, true, true], 'iklime göre havuz: soğuk, bataklık, sıcak, ılıman'); t.ok(r.salmonOnlyCold, 'somon yalnızca soğuk sularda');
      t.ok(r.fishAsked, 'balık tutma aynı havuzu kullanır');
      t.ok(r.smallToBag && r.bigToShoulder, 'yüzme: küçük post çantaya, büyük post omza', r);
      t.ok(/İlk avın!/.test(r.hint), 'ilk av ipucu', r.hint);
    });

    await t.step('üşüme ve sıcak çarpma eşiği oyuncunun yeteneğine ve kazanımına göre', async () => {
      const r = await p.evaluate(() => {
        reset(); const P = G.player, out = {};
        const amb0 = G.ambientTemp, coat0 = P.coat, hat0 = P.look.hat;
        const feel = v => {   // hissedilen = ortam: palto, şapka, ateş, yağmur, sıcak içecek ve serinletici yok
          G.ambientTemp = () => v; P.coat = null; P.look.hat = 'none'; P.warmBuff = 0; P.coolT = 0; G.fireHeat = 0; if (G.envCache) G.envCache.rain = 0;
          G.survivalUpdate(31, false); return [G.coldness, G.hotness];
        };
        const probe = (c, h) => [feel(c - 0.3)[0] > 0, feel(c + 0.3)[0] === 0, feel(h + 0.3)[1] > 0, feel(h - 0.3)[1] === 0];
        const sk0 = G.skills.survival.lv; G.skills.survival.lv = 1; out.base = probe(2.6, 33.4);
        G.skills.survival.lv = 4; G.achieved.cold = 1; out.tough = probe(-4.6, 34.6);
        G.skills.survival.lv = sk0; delete G.achieved.cold; G.ambientTemp = amb0; P.coat = coat0; P.look.hat = hat0; G._feltOk = false;
        reset();
        return out;
      });
      t.eq(r.base, [true, true, true, true], 'Hayatta Kalma 1: 2,6 °C altında üşür, 33,4 °C üstünde sıcak basar');
      t.eq(r.tough, [true, true, true, true], 'Hayatta Kalma 4 ve soğuk kazanımı: -4,6 ve 34,6 °C');
    });

    await t.step('ilk karşılaşma ipuçları bir kez çıkar: soğuk, yılan sokması, hastalık, ölüm ve doktor, yaşlanma', async () => {
      const r = await p.evaluate(() => {
        const P = G.player, out = {};
        reset(); G.hints = {}; G.coldness = 0.3; hintTick0.call(G); out.cold = helpText(); out.again = G.hintOnce('cold', 'x');
        const bite = () => {
          const s = new Animal(P.x + 8, P.y, 'snake'); s.state = 'attack'; s.t = 25; G.addEnt(s);
          for (let f = 0; f < 120 && !(P.poison > 0); f++) G.update(1 / 30);
          s.remove = true; G.update(1 / 30);
          return { poison: Math.round(P.poison), help: helpText() };
        };
        reset(); G.hints = {}; out.bite1 = bite(); reset(); out.bite2 = bite();
        reset(); G.hints = {}; G.sicken(6, 'Midene bir şey dokundu.', 6); out.sick = helpText();
        reset(); G.hints = {}; G.respawn(); out.death = helpText(); reset(); G.respawn(); out.death2 = helpText();
        reset(); G.hints = {}; G.onBirthday(25); out.young = !G.hints.aging; G.onBirthday(33); out.aging = helpText();
        reset();
        return out;
      });
      t.ok(/Üşüyorsun\./.test(r.cold) && !/Rehber/.test(r.cold), 'ilk soğuk ipucu; el kitabına yollamaz', r.cold); t.eq(r.again, false, 'ipucu bir kez');
      t.near(r.bite1.poison, 360, 1, 'yılan soktu: 6 oyun saati zehir');
      t.ok(/Yılan soktu!/.test(r.bite1.help) && /Yılan soktu!/.test(r.bite2.help), 'her sokmada uyarı çıkar', r);
      t.ok(/Midene bir şey dokundu\./.test(r.sick), 'hastalık uyarısı', r.sick);
      t.ok(/doktoru seni ölümün kıyısından döndürdü/.test(r.death) && /doktoru seni ölümün kıyısından döndürdü/.test(r.death2), 'ölümde doktor mesajı her seferinde', r.death2);
      t.ok(r.young && /Yaşın ilerliyor/.test(r.aging), '33 yaşında yaşlanma ipucu, öncesinde yok', r.aging);
    });

    await t.step('Odak ilk kez açılınca ipucu (gerçek tuşlar: sağ tık nişan, Alt)', async () => {
      await p.evaluate(() => { reset(); G.hints = {}; const P = G.player; P.giveWeapon('cattleman', true); P.weapon = 'cattleman'; P.de = 80; P.deadeye = false; });
      await p.mouse.move(820, 360); await p.mouse.down({ button: 'right' });
      try {
        await p.waitForFunction(() => G.player.aiming, null, { timeout: 4000 });
        await p.keyboard.press('AltLeft');
        await p.waitForFunction(() => G.player.deadeye, null, { timeout: 4000 });
      } finally { await p.mouse.up({ button: 'right' }); }
      const r = await p.evaluate(() => ({ help: helpText(), once: G.hints.deadeye }));
      t.ok(/Odak zamanı yavaşlatır/.test(r.help), 'ipucu', r.help); t.eq(r.once, 1, 'bir kez');
      await p.evaluate(() => { G.player.deadeye = false; reset(); });
    });
  },
};
