'use strict';
module.exports = {
  name: 'Kementle çekme, günlük hareketler ve dükkân kapanışı',
  async run(t) {
    const p = await t.newGame();
    const until = f => p.waitForFunction(f, null, { timeout: 10000 });
    await p.evaluate(() => {
      UI.closeAll(); G.godMode = true; G.eventT = G.travelT = 1e9;
      TH.goto(...TH.openSpot()); TH.clearNpcs();
    });
    await t.step('uzaktaki geyik hemen bağlanamaz, yanımıza çekilir ve Q ile bağlanır', async () => {
      const before = await p.evaluate(() => {
        const P = G.player;
        P.giveWeapon('lasso', true); P.weapon = 'lasso';
        window.deer = new Animal(P.x+60, P.y, 'deer'); G.addEnt(deer);
        G.lassoAnimal(deer); G.hogtieAnimal(deer);
        return deer.state;
      });
      t.eq(before, 'lassoed', 'mesafe denetimi');
      await until(() => UI.curInteract?.key === deer && dist(deer.x,deer.y,G.player.x,G.player.y) < 22);
      await p.keyboard.down('KeyQ');
      try { await until(() => deer.state === 'tied'); }
      finally { await p.keyboard.up('KeyQ'); }
      t.ok(await p.evaluate(() => !G.player.rope && dist(deer.x,deer.y,G.player.x,G.player.y) <= 30), 'ip serbest');
    });
    await t.step('iki lokma, tek yudum, NPC sigarası ve dengeli 3B pozlar', async () => {
      const r = await p.evaluate(() => {
        const q = (k,u) => Juice.actQ({ k, t:u, dur:1 });
        const valid = ['smoke','eat','drink','cup','canteen','subdue'].every(k =>
          [0,.1,.25,.5,.8,1].every(u => {
            const pose = D3.POSE.stand(0);
            D3.armPose(pose, { act:{ k,t:u,dur:1,q:q(k,u) } });
            return [2,3,4,5,6,7].every(j => pose[j].every(Number.isFinite));
          }));
        const npc = Juice.activity({ anim:'smoke', animT:1, animDur:7 });
        return { valid, bites:[.23,.49,.7].map(u => q('eat',u)), sip:q('canteen',.5), puff:npc.q };
      });
      t.ok(r.valid && r.bites.join() === '1,0,1' && r.sip === 1 && r.puff === 1, 'hareket eğrileri',r);
    });
    await t.step('sıcak yemek, avuçla içme, yıkanma ve ayakta bayılma', async () => {
      const r = await p.evaluate(() => {
        const P = G.player;
        const saloon = G.world.buildings.find(b => b.type === 'saloon');
        P.money = 10;
        UI.svcItems(saloon,'meal')[0].fn();
        const meal = P.act?.k;
        G.drinkWater(true);
        const low = GroundMotion.water(false,.39,2,0), high = GroundMotion.water(false,1.25,2,0);
        const rinse = GroundMotion.water(true,1.18,2,0);
        const scoop = P.kneelPose()?.st.ground.kind;
        const e = new NPC(P.x+12,P.y,'bandit',{}); G.addEnt(e);
        G.takedownKO(e);
        const first = Juice.diePose(e).stage;
        e.collapse.t = .6;
        const later = Juice.diePose(e).stage;
        e.remove = true;
        return { meal, scoop, lift:high.right[1]-low.right[1], rub:rinse.left[1] !== rinse.right[1],
          ko:e.ko && !e.dead && P.act?.k === 'subdue', first, later };
      });
      t.ok(r.meal === 'eat' && r.scoop === 'scoop' && r.lift>5 && r.rub, 'tüketim ve yıkanma', r);
      t.ok(r.ko && r.first === 'stagger' && r.later === 'sit', 'düşüş aşamaları',r);
    });
    await t.step('kapanışta içeride E ile çıkılır, dışarıda kapı tekrar kilitlenir', async () => {
      await p.evaluate(() => {
        G.clock = Math.floor(G.clock/1440)*1440 + 23*60;
        window.store = G.world.buildings.find(b => b.type === 'general' && b.town === 'harlow');
        TH.inside(store); G.insideB = store;
      });
      await until(() => G.closing?.b === store);
      t.eq(await p.evaluate(() => G.findInteraction().actions[0].n), 'Dışarı Çık', 'içerideki istem');
      await p.keyboard.press('KeyE');
      await until(() => !UI.state && !G.insideB && !G.closing && !G.doorOpen(store));
      t.ok(await p.evaluate(() => !G.world.blocked(G.player.x,G.player.y,4)), 'çıkış güvenli');
    });
    await t.step('gece dükkânlarında gerçek plandaki tezgâh, masa veya koltukta kasa bulunur', async () => {
      const r = await p.evaluate(() => {
        const W = G.world, errors = [], kinds = new Set();
        for (const b of W.buildings) {
          if (!G.tradingHouse(b) || b.type === 'bank' || G.bizOf(b)) continue;
          kinds.add(b.type);
          const prev = b.picked; b.picked = G.day;
          let found = false;
          for (let y=1; y<b.h; y++) for (let x=0; x<b.w; x++) {
            const i = (b.y+y)*WW+b.x+x;
            if (W.bid[i] === b.id && W.obj[i] && G.furnActions(b,W.obj[i],i)?.acts.some(a => a.n === 'Kasayı Boşalt')) found = true;
          }
          b.picked = prev;
          if (!found) errors.push(b.type);
        }
        return { kinds:[...kinds], errors };
      });
      t.ok(r.kinds.includes('butcher') && r.kinds.includes('doctor') && !r.errors.length, 'kasası bulunamayan dükkânlar',r);
    });
    await t.step('bekleyen müşteri dışarı çıkarılır, kırılan kapıdan giren müşteri sayılmaz', async () => {
      await p.evaluate(() => { TH.inside(store); G.insideB = store; });
      await until(() => G.closing?.b === store);
      await p.evaluate(() => { G.closing.left = .01; });
      await until(() => !UI.state && !G.insideB && !G.closing && !G.doorOpen(store));
      await p.keyboard.press('KeyX');
      await until(() => TH.menuLabels().length > 0);
      const labels = await p.evaluate(() => TH.menuLabels());
      t.ok(labels.includes('Kapıyı Kır'), 'X ile görünen seçenek', labels);
      await p.evaluate(() => TH.clickItem(/Kapıyı Kır/));
      await until(() => store.forced === G.day && !G.doorBash);
      const r = await p.evaluate(() => {
        TH.inside(store); G.insideB = store; G.closingTick(store, 10);
        const forced = store.forced === G.day;
        G.clock = (G.day+1)*1440 + 1;
        G.closingTick(store, 10);
        const cash = G.furnActions(store,O.COUNTER,0)?.acts[0].n;
        const eject = !!G.closing;
        TH.goto(store.door.x,store.door.y+22); G.insideB = null; G.closingTick(null,.1);
        return { forced, eject, cash, ended:G.closingForGuest(store) };
      });
      t.ok(r.forced && !r.eject && r.ended && r.cash === 'Kasayı Boşalt', 'gece kasaya erişim',r);
    });
  },
};
