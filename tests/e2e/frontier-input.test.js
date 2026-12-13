'use strict';
module.exports = {
  name: 'Atlı trafik, görünür alan ve Tab seçimi',
  async run(t) {
    const p = await t.newGame();
    const until = fn => p.waitForFunction(fn, null, { timeout: 8000 });
    await p.evaluate(() => {
      UI.closeAll(); G.eventT = G.travelT = 1e6; G.godMode = true;
      G.player.weapons.add('knife'); G.player.weapon = 'knife';
      G.player.inv.bread = 3; G.player.hunger = 30;
      G.player.wheelPick = { '1:0': 'bread' };
    });
    await t.step('Tab kısa basışta yumruk ve son silah arasında geçiş yapar', async () => {
      await p.keyboard.press('Tab');
      await until(() => G.player.weapon === 'fists' && !G.wheelOpen);
      await p.keyboard.press('Tab');
      await until(() => G.player.weapon === 'knife' && !G.wheelOpen);
    });
    const hold = async fn => {
      await p.keyboard.down('Tab');
      try { await until(() => G.wheelOpen); await fn(); }
      finally { await p.keyboard.up('Tab'); }
      await until(() => !G.wheelOpen);
    };
    const point = async i => p.evaluate(i => {
      const a = i * TAU / UI.wheelSlots(UI.wheelPage).length, r = 166 * UI.wheelScale;
      Input.mouse.x = innerWidth / 2 + Math.sin(a) * r;
      Input.mouse.y = innerHeight / 2 - Math.cos(a) * r;
    }, i);
    await t.step('bırakıldığı anda son dilim seçilir, eşya bir defa kullanılır', async () => {
      await hold(() => point(0));
      t.eq(await p.evaluate(() => G.player.weapon), 'fists', 'yumruk');
      await hold(() => point(1));
      t.eq(await p.evaluate(() => G.player.weapon), 'knife', 'bıçak');
      await hold(async () => {
        await p.keyboard.press('KeyE'); await until(() => UI.wheelPage === 1);
        await point(0);
      });
      await until(() => G.player.count('bread') === 2);
      t.eq(await p.evaluate(() => G.player.weapon), 'knife', 'eşya silahı değiştirmedi');
    });
    await t.step('atlılar ana yoldan gelir, ekranda olay veya hayvan oluşturulmaz', async () => {
      const result = await p.evaluate(() => {
        const towns = G.world.towns.filter(b => !b.net);
        const out = towns.every(b => b.ridePath?.length > 2);
        const saved = G.onScreenResident, pos = G.findSpawnPos, before = G.ents.length;
        try {
          G.onScreenResident = () => true;
          G.findSpawnPos = () => [G.player.x, G.player.y];
          G.spawnAnimals(); G.spawnEvent();
          return [out, G.ents.length === before, G.evWreck({type:'wreck'})];
        } finally { G.onScreenResident = saved; G.findSpawnPos = pos; }
      });
      t.eq(result, [true, true, false], 'görünür alan koruması');
    });
  },
};
