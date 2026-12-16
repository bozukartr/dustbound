'use strict';
module.exports = {
  name: 'Liman, kayık ve olta',
  timeout: 300000,
  async run(t) {
    const p = await t.newGame({ init: () => { window.__testSeed = 77; } });
    await t.step('Üç limanda denize çıkış, ücret ve kıyıya geri dönüş', async () => {
      const r = await p.evaluate(() => {
        const P = G.player, W = G.world;
        G.godMode = true;
        const docks = W.buildings.filter(b => b.type === 'docks');
        const ports = docks.filter(b => {
          const s = Harbor.launchSite(b);
          return s && Harbor.fits(W,s.x,s.y,s.ang);
        }).map(b=>b.town);
        const port = docks.find(b => b.town === 'brinecove');
        TH.inside(port);
        P.money = 0; Harbor.launch(port);
        const denied = !G.skiff;
        P.money = Harbor.price + 1; Harbor.launch(port);
        const charge = P.money;
        const b = G.skiff;
        const shore = Harbor.landing(b);
        if (!shore) return { ports, denied, charge, beach:false };
        G.findInteraction().actions.find(a=>a.n === Tr('Kıyıya Çık')).fn();
        const beach = !b.aboard && !W.isWaterPx(P.x,P.y);
        G.findInteraction().actions.find(a=>a.n === Tr('Kayığa Bin')).fn();
        const x = P.x;
        for (let i=0; i<150; i++) Harbor.row(P,1/60,{x:1,y:0,m:1});
        return { ports, denied, charge, beach, boarded:b.aboard, moved:P.x > x + 70,
          bounds:!Harbor.fits(W,WW*TS-1,P.y,0), saved:Harbor.load(JSON.parse(JSON.stringify(b))).aboard,
          legacy:Harbor.load(undefined) === null };
      });
      t.ok(['stclement','bayounoir','brinecove'].every(k=>r.ports.includes(k)), 'her limanda geçerli su',r);
      t.ok(r.denied && r.charge === 1 && r.beach && r.boarded && r.moved && r.bounds && r.saved && r.legacy, 'satın alma ve seyir',r);
    });
    await t.step('Kayıktan atış, sarma, tekrar ve limana dönüş', async () => {
      const r = await p.evaluate(() => {
        const P = G.player, b = G.skiff, port = G.world.buildings[b.port];
        P.addItem('fishing_rod',1,true);
        G.findInteraction().actions.find(a=>a.n === Tr('Balık Tut')).fn();
        const f = G.fishing, m = UI.top(), st = f.st;
        const prev = {down:Input.down,pressed:Input.pressed,released:Input.released};
        m.born = UI.frame - 2;
        const step = key => {
          Input.down = k=>k==='confirm' && key==='hold';
          Input.released = k=>k==='confirm' && key==='release';
          Input.pressed = k=>k==='confirm' && key==='press';
          m.update(1/60);
        };
        try {
          for (let i=0;i<45;i++) step('hold');
          step('release');
          const cast = st.phase === 'wait' && st.range > 32;
          st.wait = .6;
          for (let i=0;i<40;i++) step('');
          step('press');
          for (let i=0;i<1200 && st.phase==='reel';i++) step(st.tension < .65 ? 'hold' : '');
          const landed = st.phase === 'end' && ['fish_cod','fish_mackerel'].includes(st.fish) && P.has(st.fish);
          step('press');
          const reset = st.phase==='cast' && !st.fish && st.dist===1 && st.tension===.3;
          UI.pop(m);
          G.findInteraction().actions.find(a=>a.n===Tr('Limana Dön')).fn();
          UI.top().el.querySelector('.nav').click();
          const returned = !G.skiff.aboard && P.x===port.door.x && !G.fishing;
          const money = P.money;
          Harbor.launch(port);
          return {cast,landed,reset,returned,once:G.skiff.aboard && money===P.money};
        } finally { Object.assign(Input,prev); }
      });
      t.ok(r.cast && r.landed && r.reset && r.returned && r.once,'olta ve kayık',r);
    });
  },
};
