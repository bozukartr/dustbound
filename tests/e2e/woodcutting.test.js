'use strict';
module.exports = {
  name: 'Balta, devrilen ağaç, odun, satış ve kamp',
  async run(t) {
    const p = await t.newGame({ viewport: { width: 870, height: 540 } });
    await t.step('Doğal ağaç yaya ve baltayla kesilebilir, yürümek ve tuşu bırakmak işi keser', async () => {
      const r = await p.evaluate(() => {
        UI.closeAll(); G.godMode = true; G.eventT = G.travelT = 1e6;
        const W = G.world, P = G.player;
        P.removeItem('axe');
        window.tree = null;
        for (let ty = 80; ty < WH-80 && !tree; ty++) for (let tx = 80; tx < WW-80; tx++) {
          const i = ty*WW+tx, x = tx*16+8, y = ty*16+8;
          if (W.obj[i] !== O.OAK || !Woodcutting.cuttable(W,i) || W.blocked(x-14,y,4) || W.isWaterPx(x-14,y)) continue;
          // Yüzünü çevirince 18 px arkadaki ikinci bir ağaç da hedef olmasın.
          if (W.obj[i-2] || W.obj[i-1] || W.obj[i-1+WW] || W.obj[i+WW] || W.obj[i-1-WW]) continue;
          TH.goto(x-14,y); P.ang=0;
          if (!G.findInteraction()) { window.tree = {i,x,y,o:W.obj[i]}; break; }
        }
        const {i} = tree, noTool = !G.findInteraction();
        P.addItem('axe',1,true); P.sta=100;
        const target = G.findInteraction(), a = target.actions[0];
        P.riding = {}; const mounted = !a.check(); P.riding = null;
        const flags = W.flags[i]; W.flags[i] |= 4;
        const town = !a.check(); W.flags[i] = flags;
        const protectedTrees = [O.APPLE,O.SEQUOIA].every(o => { W.obj[i]=o; return !Woodcutting.cuttable(W,i); });
        W.obj[i] = tree.o;
        window.work = (it,dt,first=false,down=true) => {
          const p=Input.pressed, d=Input.down;
          try {
            Input.pressed = k => k === 'work' && first;
            Input.down = k => k === 'work' && down;
            return UI.workUpdate(dt,it);
          } finally { Input.pressed=p; Input.down=d; }
        };
        work(target,.6,true); work(target,.01,false,false);
        const cancel = !UI.workTarget && W.obj[i] === tree.o && !InteractionGuide.known(a);
        work(target,.6,true); P.x -= 4; work(target,.1); P.x += 4;
        const walk = !UI.workTarget && W.obj[i] === tree.o;
        P.sta=0; work(target,.5,true); const tired=!UI.workTarget; P.sta=100;
        a.fn();
        return { noTool, mounted, town, protectedTrees, cancel, walk, tired, guarded: W.obj[i]===tree.o,
          shops: ['general','smith'].every(k => SHOPS[k].sell.includes('axe')), work: !!a.chop };
      });
      t.ok(Object.values(r).every(Boolean), 'alet, kasaba ve kesme koşulları', r);
    });
    await t.step('Ormanda yürürken kesme istemi yok. Durup ağaca dönünce tek istem çıkar, Q hemen çalışır', async () => {
      const r = await p.evaluate(() => {
        const P = G.player;
        const tick = (dt) => {
          UI._scanT = 0;
          UI.interactUpdate(dt);
          return !!UI.hintTarget || !!UI.touchHint?.w || UI.el.prompts.textContent.includes(Tr('Ağacı Kes'));
        };
        const passive = (G.findInteraction(IMARK.SCAN) || []).filter(c => c.actions.some(a => a.chop)).length;
        P.mv = .9; P.ang = 0;
        const quiet = !tick(.5) && !!UI.curInteract?.actions[0]?.chop;
        P.mv = 0; P.ang = Math.PI;
        const away = !tick(.5);
        P.ang = 0;
        const pause = !tick(.15);
        tick(.2);
        const once = UI.touchHint?.w === Tr('Ağacı Kes') && UI.hintTarget?.key === tree.i &&
          UI.el.prompts.textContent.includes(Tr('Ağacı Kes')) && !InteractMarks.focus();
        P.mv = .9;
        const gone = !tick(.02);
        P.mv = 0; tick(.02);
        const it = UI.curInteract;
        const instant = !UI.hintTarget && work(it,.04,true) > 0 && UI.hintTarget === it;
        work(it,.01,false,false);
        return { quiet, away, pause, once, gone, instant, noTreeIcons: passive === 0 };
      });
      t.ok(Object.values(r).every(Boolean), 'tarama, yön, geçiş ve kesme gecikmesi', r);
    });
    await t.step('3B savuruş ve düşüş, çarpışma, kısmi toplama ve yeniden yükleme', async () => {
      await p.evaluate(() => {
        window.__d3Soft = true; G.settings.gfx=2; G.settings.gfxAuto=false; G.settings.hyRes=1; G.applySettings();
      });
      await p.waitForFunction(() => D3.on3D() && D3.stream.terr, null, { timeout:60000 });
      const r = await p.evaluate(async () => {
        const {i,x,y} = tree, P=G.player, W=G.world, v=W.pathVer;
        TH.goto(x-14,y); P.ang=0; P.sta=100;
        const target=G.findInteraction(), a=target.actions[0];
        work(target,.31,true); G.render(.016);
        const axe=!!D3.state.meshes.get('woodaxe');
        for (let k=0;k<80 && UI.workTarget;k++) work(target,.05);
        const n=G.woodlots.get(i)?.logs;
        G.t += .45; G.render(.016);
        const falling = !!D3.state.falling?.mesh && !Woodcutting.pickup(i,x,y);
        const cleared = !W.obj[i] && W.solid[i]===W.baseSolid(i) && W.pathVer>v && !W.blocked(x,y,3);
        G.t += .55; Woodcutting.update(); G.render(.016);
        const landed = !D3.state.falling && !!D3.state.meshes.get('stump|3') && D3.on3D();
        const pick=G.findInteraction().actions[0];
        const separate = InteractionGuide.known(a) && !InteractionGuide.known(pick);
        P.addItem('firewood', P.cap('firewood'), true);
        InteractionGuide.run(pick);
        const full = !InteractionGuide.known(pick) && G.woodlots.get(i).logs === n;
        P.removeItem('firewood', 1);
        InteractionGuide.run(pick); pick.fn(); a.fn();
        const partial = G.woodlots.get(i).logs === n-1 && P.count('firewood')===P.cap('firewood');
        P.removeItem('firewood', P.count('firewood'));
        G.settings.gfx=0; G.applySettings(); G.saveGame();
        await G.loadGame(1,'manual');
        const saved = G.woodlots.get(i)?.logs === n-1 && !G.world.obj[i] && G.player.has('axe');
        pick.fn();
        const fresh=G.findInteraction().actions[0];
        const remembered = InteractionGuide.known(a) && fresh.n !== pick.n && InteractionGuide.known(fresh);
        fresh.fn(); fresh.fn();
        return {axe, falling, landed, cleared, saved, partial, separate, full, remembered, yieldOk:n===a.chop.hits && n>=4 && n<=5,
          picked:G.player.count('firewood')===n-1 && G.woodlots.get(i).logs===0};
      });
      t.ok(Object.values(r).every(Boolean),'3B kesim, düşüş, yükleme ve yalnızca bir kez toplama',r);
    });
    await t.step('Kampı harlama, fabrikada tek satış ve uzaktayken yeniden büyüme', async () => {
      const r = await p.evaluate(() => {
        const {i,x,y,o}=tree, P=G.player, W=G.world;
        G.camp=new Camp(x+60,y);
        const count=P.count('firewood'), lit=Woodcutting.stoke() && !Woodcutting.stoke();
        const camp=G.saveCamps(); G.loadCamps(camp);
        const fuel=G.camp.stokedUntil===G.clock+180 && P.count('firewood')===count-1;
        const money=P.money, mill=W.buildings.find(b=>b.type==='lumber');
        const sales=UI.svcItems(mill,'work');
        sales[1].fn(); Woodcutting.sell();
        const sold=!P.has('firewood') && Math.abs(P.money-money-(count-1)*Woodcutting.price)<.00001;
        Woodcutting.regrow(G.day+20); const safe=!W.obj[i];
        TH.goto(x+900,y); Woodcutting.regrow(G.day+19); const delay=!W.obj[i];
        Woodcutting.regrow(G.day+20);
        return {lit, fuel, sold, safe, delay, restored: W.obj[i]===o && W.solid[i]===5 && !G.woodlots.has(i)};
      });
      t.ok(Object.values(r).every(Boolean),'odun tüketimi ve ağaç yenilenmesi',r);
    });
    await t.step('Öğrenilen kesme istemi sessiz kalır, Q işi hâlâ başlatır ve ilerlemeyi gösterir', async () => {
      const r = await p.evaluate(() => {
        const P = G.player;
        TH.goto(tree.x-14,tree.y); P.ang=0; P.mv=0; P.sta=100;
        UI._scanT = 0; UI.interactUpdate(.4);
        const quiet = !!UI.curInteract?.actions[0].chop && !UI.hintTarget && !UI.el.prompts.textContent.includes(Tr('Ağacı Kes'));
        const press = Input.pressed, down = Input.down;
        try {
          UI.curInteract = null; UI._scanT = .1;   // iki tarama arasında ağaca ulaşır
          Input.pressed = Input.down = k => k === 'work';
          UI.interactUpdate(.05);
          return {quiet, progress: !!UI.workTarget && !!UI.hintTarget && !!UI.el.prompts.querySelector('.holding')};
        } finally { Input.pressed = press; Input.down = down; }
      });
      t.ok(r.quiet && r.progress, 'ağaç büyüdükten sonra ipucu ve ilerleme', r);
    });
  },
};
