'use strict';
module.exports = {
  name: 'Kıyı, yüzme, sığ geçit ve derin su çarpışması',
  async run(t) {
    const p = await t.newGame({ viewport: { width: 800, height: 560 } });
    await t.step('Kıyıda kademeli derinlik, köprü ve katı engeller', async () => {
      const result = await p.evaluate(() => {
        const W = G.world, P = G.player, [px, py] = TH.openSpot(undefined, undefined, 120);
        const x = Math.floor(px / TS) * TS, y = Math.floor(py / TS) * TS + 8;
        TH.goto(x - 12, y);
        TH.swimOrigin = { x, y };
        const tx = x >> 4, ty = y >> 4;
        for (let j = -10; j <= 10; j++) for (let i = -5; i <= 12; i++) {
          const idx = (ty+j)*WW+tx+i;
          W.flags[idx] = W.obj[idx] = 0;
          W.tile[idx] = i === -3 || i === 0 ? T.WATER : i > 0 ? T.DEEP : T.GRASS;
        }
        W.tile[(ty+7)*WW+tx+2] = T.BRIDGE;
        W.refreshArea(tx-5, ty-10, tx+12, ty+10);
        const depth = [-40,-1,0,8,16,32,48,64,80].map(dx => +W.waterDepth(x+dx,y).toFixed(2));
        const bridge = W.waterDepth(x+40,y+112);
        const landOnly = W.blocked(x+32,y,3), free = !W.blocked(x+32,y,3,true);
        W.dyn.push({ x0:x+28, x1:x+36, y0:y-4, y1:y+4 });
        const obstacle = W.blocked(x+32,y,3,true);
        W.dyn.pop();
        const team = [P, new Horse(x-12,y,'morgan'), new NPC(x-12,y,'civilian'), new Animal(x-12,y,'deer')];
        const crossed = team.map(e => { for (let i=0;i<26;i++) e.move(4,0); return e.x > x+80 && e.slow() < 0.5; });
        const w = new Wagon(null,0,1,false,{x:x-12,y});
        for (let i=0;i<12;i++) w.move(3,0);
        const ford = w.x > x && w.x <= x+10;
        return { depth, bridge, landOnly, free, obstacle, crossed, ford };
      });
      t.eq(result.depth, [0.23,0,0,0.23,0.75,1.5,7.85,19.65,26], 'Su seviyesi');
      t.ok(!result.bridge && result.landOnly && result.free && result.obstacle && result.ford && result.crossed.every(Boolean), 'Geçiş', result);
    });
    await t.step('Sığda adım halkası, açık renk ve yürüyüş hızı korunur', async () => {
      const result = await p.evaluate(() => {
        const { x, y } = TH.swimOrigin, W = G.world;
        const e = new NPC(x + 24, y, 'civilian');
        FX.mover(e, 'foot', 0.05, 0);
        e.x += 1;
        FX.mover(e, 'foot', 0.05, 0);
        const ring = FX.ripples.at(-1);
        const tones = [-3, 0, 1, 3, 5].map(i => W.waterTone((x >> 4) + i, y >> 4));
        return { step: ring.angle === undefined && ring.r1 < 4, speed: e.slow(), tones };
      });
      const [stream, edge, ankle, chest, sea] = result.tones;
      t.ok(result.step && result.speed > 0.94 && stream === edge && edge < ankle &&
        ankle < 0.2 && ankle < chest && chest < sea, 'Sığ su davranışı', result);
    });
    await t.step('Derin suda attan inme, kıyıya dönüş, dört ayrı tekerlek', async () => {
      const result = await p.evaluate(() => {
        const { x, y } = TH.swimOrigin, P = G.player;
        const h = new Horse(x + 90, y, 'morgan');
        h.ang = 0;
        P.mount(h, true);
        P.dismount(false, true);
        const apart = !P.riding && !h.rider && !P.mountAnim && Math.abs(P.y - h.y) > 9;
        for (let i = 0; i < 26; i++) P.move(-4, 0);
        const dry = P.x < x && P.slow() === 1;
        const w = new Wagon(null, 0, 1, false, { x, y });
        w.bx = x - 8; w.by = y; w.bang = 0;
        const wheels = Swimming.wheels(w).map(q => q.depth > 0);
        w.bang = Math.PI / 2;
        const across = Swimming.wheels(w).map(q => q.depth > 0);
        return { apart, dry, wheels, across };
      });
      t.ok(result.apart && result.dry, 'Atla çakışmadan karaya çıkış', result);
      t.eq(result.wheels, [false, false, true, true], 'Ön aks suda');
      t.eq(result.across, [true, false, true, false], 'Sol taraf suda');
    });
    await t.step('İzler bakışa değil harekete uyar ve durunca söner', async () => {
      const result = await p.evaluate(() => {
        const { x, y } = TH.swimOrigin;
        const e = new NPC(x + 72, y, 'civilian');
        e.ang = Math.PI;
        FX.mover(e, 'foot', 0.05, 0);
        e.x += 1;
        FX.mover(e, 'foot', 0.05, 0);
        const forward = FX.ripples.at(-1).angle === 0;
        FX.mover(e, 'foot', 0.05, 0);
        const resting = FX.ripples.at(-1).angle === undefined;
        return { forward, resting };
      });
      t.ok(result.forward && result.resting, 'İz ve bekleme halkası', result);
    });
    await t.step('Kulaç, su üstünde bekleme ve hayvan hareketi', async () => {
      const ok = await p.evaluate(() => {
        const h = D3.POSE.swim(0,0,1), idle = D3.POSE.swim(0,0,0);
        const a = D3.animalPose({ id: 4 }, 0, 1), b = D3.animalPose({ id: 4 }, 0.3, 1);
        return h[1][2] < idle[1][2] && h[4][0] !== D3.POSE.swim(0.45,0,1)[4][0] &&
          D3.HPOSE.swim(0,0)[5][2] !== D3.HPOSE.swim(0.3,0)[5][2] && a[3][2] !== b[3][2];
      });
      t.ok(ok, 'Pozlar değişmeli');
    });
  },
};
