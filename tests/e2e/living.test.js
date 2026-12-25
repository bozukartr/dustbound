'use strict';

module.exports = {
  name: 'Kasaba sohbeti, hızlı etkileşim ve göletler',
  async run(t) {
    const p = await t.newGame();
    await t.step('Gece selamı, konuşmacı ve dinleyici için tekrar önleme', async () => {
      const result = await p.evaluate(() => {
        const res = G.residents(TH.town('harlow')), a = { res: res[0] }, b = { res: res[1] };
        const lines = Array.from({ length: 8 }, () => G.freshLine({ res: a.res }, GREETS.again));
        const pair = TALKS.any.slice(0, 4);
        const scripts = Array.from({ length: 4 }, (_, i) =>
          G.freshLine(i % 2 ? a : b, pair, 'talk', i % 2 ? b : a));
        return {
          night: [0, 4.9, 5, 11, 17, 21].map(hour => G.timeOfDay.call({ hour })),
          greetings: new Set(lines).size, talks: new Set(scripts).size,
          mood: ['jolly', 'grumpy', 'shy', 'pious', 'gossip', 'plain'].every(k => GREETS[k].length >= 2),
        };
      });
      t.eq(result.night, ['night', 'night', 'morning', 'day', 'evening', 'night'], 'vakitler');
      t.ok(result.greetings === 8 && result.talks === 4 && result.mood, 'farklı karşılıklar', result);
    });
    await t.step('Sohbet Et soruya uygun yanıt verir, uzaklaşınca konuşma kesilir', async () => {
      const result = await p.evaluate(async () => {
        const res = G.residents(TH.town('harlow')).find(r => r.occ === 'kid');
        const replies = [];
        const npc = { res, role: 'town', x: G.player.x, y: G.player.y, say: line => replies.push(line) };
        const chat = G.npcActions(npc).find(a => a.n === 'Sohbet Et');
        chat.fn();
        await new Promise(resolve => setTimeout(resolve, 1750));
        chat.fn();
        npc.x += 200;
        await new Promise(resolve => setTimeout(resolve, 1750));
        return replies.length === 1 && [...SMALL_TALK.kid, ...G.kinTalk(res)].some(pair => pair[1] === replies[0]);
      });
      t.ok(result, 'çocuğun yanıtı ve mesafe kontrolü');
    });
    await t.step('Özel tuşlar korunur, yeni tuşlar çakışmaz', async () => {
      const result = await p.evaluate(() => {
        const original = Input.binds;
        try {
          Input.setBinds({ kb: { map: ['KeyX'], whistle: ['KeyN'] }, pad: { camp: 13 } });
          const { kb, pad } = Input.binds;
          return [kb.map[0], kb.whistle[0], new Set([kb.map[0], kb.whistle[0], kb.context[0], kb.radar[0]]).size, pad.context, pad.camp];
        } finally { Input.binds = original; }
      });
      t.eq(result, ['KeyX', 'KeyN', 4, 13, null], 'eski atamalar');
    });
    await t.step('B ilk karede tek kamp isteği gönderir', async () => {
      await p.evaluate(() => { window.camps = 0; window.oldCamp = G.setupCamp; G.setupCamp = () => window.camps++; });
      try {
        await p.keyboard.down('KeyB');
        await p.waitForFunction(() => window.camps > 0);
        await t.sleep(800);
        t.eq(await p.evaluate(() => window.camps), 1, 'tuşu bırakmadan tek istek');
      } finally {
        await p.keyboard.up('KeyB');
        await p.evaluate(() => { G.setupCamp = window.oldCamp; });
      }
    });
    await t.step('Korunan alanların dışında sazlık, sığ kıyı ve derin merkez', async () => {
      const r = await p.evaluate(() => {
        const w = G.world;
        let banks = 0, deep = 0, reeds = 0, blocked = 0;
        for (const { x, y } of w.ponds) {
          if (w.tile[y*WW+x] === T.DEEP && w.waterDepth((x+.5)*TS, (y+.5)*TS) > 2) deep++;
          let i = y*WW + x;
          while (w.tile[i] <= T.WATER) {
            if (w.flags[i]) blocked++;
            if (w.obj[i] === O.REED) reeds++;
            i++;
          }
          if (w.tile[i-1] === T.WATER && w.waterDepth(((i%WW)-.5)*TS, (y+.5)*TS) <= 2) banks++;
        }
        return { count: w.ponds.length, banks, deep, reeds, blocked };
      });
      // haritada elle çizilmiş, çevresi iskeleli tek gölet (1326, 1263) sığdır
      t.ok(r.count > 50 && r.banks === r.count && r.deep >= r.count - 1 && r.reeds > 0 && !r.blocked, 'erişilebilir doğal göletler', r);
    });
  },
};
