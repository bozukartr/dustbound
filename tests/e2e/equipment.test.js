'use strict';
module.exports = {
  name: 'Alet çarkı ve hedefe uygun kullanım',
  async run(t) {
    const p = await t.newGame({viewport:{width:1280,height:720}, init:()=>{window.__testSeed=77;}});
    const until = fn => p.waitForFunction(fn, null, { timeout:8000 });
    await p.evaluate(() => {
      G.godMode = true; G.eventT = G.travelT = 1e6; UI.closeAll();
      const P = G.player;
      P.weapons.add('knife'); P.weapon='knife';
      for (const [id,it] of Object.entries(ITEMS)) if (it.c === 'tool') P.addItem(id,id === 'bait' ? 5 : 1,true);
      window.selectTool = id => {
        G.wheelOpen = G.wheelHold = true; UI.openWheel();
        UI.wheelPage = 2;
        const i = TOOL_SLOTS.findIndex(s=>s.includes(id));
        UI.wheelSelP[2] = i; P.wheelPick['2:'+i] = id;
        UI.renderWheel();
        G.wheelOpen = G.wheelHold = false; UI.closeWheel(true,true);
      };
      window.finishTool = () => {
        for (let k=0; k<90 && UI.workTarget; k++) UI.interactUpdate(.05);
      };
      window.byObject = o => {
        const W = G.world;
        for (let i=80*WW; i<W.obj.length-80*WW; i++) {
          if (W.obj[i] !== o || (o === O.OAK && !Woodcutting.cuttable(W,i))) continue;
          const x = (i%WW)*TS+8, y = Math.floor(i/WW)*TS+8;
          if (W.blocked(x-14,y,4) || W.isWaterPx(x-14,y)) continue;
          TH.goto(x-14,y); P.ang=0; P.mv=0; P.sta=100;
          const target = G.toolTargets().get(o === O.OAK ? 'axe' : 'pickaxe')?.target;
          if (target?.key === i) return i;
        }
        throw new Error('Hedef bulunamadı '+o);
      };
    });
    await t.step('Tab ve Q ile aletler, sabit dilimler, yem sayısı ve iptal', async () => {
      await p.keyboard.down('Tab');
      try {
        await until(()=>G.wheelHold);
        await p.keyboard.press('KeyQ'); await until(()=>UI.wheelPage === 2);
        const r=await p.evaluate(()=>{
          const ids=TOOL_SLOTS.flatMap((s,i)=>UI.wheelEntries(2,i).map(e=>e.id));
          const missing=Object.keys(ITEMS).filter(id=>ITEMS[id].c==='tool' && id!=='bait' && !WEAPONS[id] && !ids.includes(id));
          const view=UI._wheelActive;
          window.toolRing=view.root;
          return {missing, count:view.slots.length, labels:[...view.slots].map(s=>s.textContent),
            bait:view.slots[3].textContent.includes('×'+G.player.count('bait'))};
        });
        t.eq(r.missing,[], 'bütün aktif aletler listelenir');
        t.ok(r.bait && r.count===11 && r.labels.slice(0,4).every((s,i)=>s.includes(['Balta','Kazma','Altın Eleği','Olta'][i])), 'dilim ve yem',r);
        await p.mouse.move(640+150,360-48);
        await until(()=>UI.wheelSelP[2]===2);
        await p.keyboard.press('Escape');
        await until(()=>!G.wheelOpen);
      } finally { await p.keyboard.up('Tab'); }
      await until(()=>!Input.down('wheel') && !Input.down('pause'));
      t.ok(await p.evaluate(()=>!UI.workTarget && !G.fishing && G.player.weapon==='knife'), 'vazgeçince işlem yok');
    });
    await t.step('3B fare kilidindeki ani sıçrama seçilen aleti değiştirmez', async () => {
      const r=await p.evaluate(()=>{
        Object.defineProperty(document, 'pointerLockElement', {configurable:true, get:()=>G.canvas});
        try {
          G.wheelOpen=G.wheelHold=true; UI.openWheel();
          UI.wheelPage=2; UI.renderWheel();
          const move=(movementX,movementY)=>{
            G.canvas.dispatchEvent(new MouseEvent('mousemove',{movementX,movementY,bubbles:true}));
            UI.updateWheel();
            return [Input.mouse.x,Input.mouse.y,UI.wheelSelP[2],UI.wheelHover];
          };
          return [move(0,-150), move(500,240)];
        } finally { G.cancelWheel(); delete document.pointerLockElement; D3.state.vc=null; }
      });
      t.eq(r[0],[640,210,0,true],'kilitli imleç baltayı seçer');
      t.eq(r[1],r[0],'sıçrama imleci ve seçimi değiştirmez');
    });
    await t.step('Kıyıda Tab bırakılınca olta açılır, elek yıkanmayı seçmez', async () => {
      await p.evaluate(()=>{ TH.goto(...TH.waterSpot()); });
      await p.keyboard.down('Tab');
      try {
        await until(()=>G.wheelHold);
        await p.keyboard.press('KeyQ'); await until(()=>UI.wheelPage===2);
        await p.mouse.move(640+150,360+48);
        await until(()=>UI.wheelSelP[2]===3);
        t.ok(await p.evaluate(()=>UI._wheelActive.slots[3].classList.contains('in-reach') &&
          UI._wheelActive.slots[2].classList.contains('in-reach')), 'su kenarında olta ve elek işaretli');
      } finally { await p.keyboard.up('Tab'); }
      await until(()=>!!G.fishing && !G.wheelOpen);
      const r=await p.evaluate(()=>{
        const cast=G.fishing.st.phase==='cast' && UI.top().el.textContent.includes(Tr('Yemli'));
        UI.pop(UI.top());
        const P=G.player, time=G.clock; P.clean=30;
        selectTool('gold_pan'); UI.interactUpdate(.1);
        const pan=UI.workTarget?.actions[0]?.kneel==='pan' && !!UI.el.prompts.querySelector('.holding');
        finishTool();
        return {cast,pan,elapsed:Math.round(G.clock-time),clean:P.clean,weapon:P.weapon,kept:P.has('fishing_rod') && P.has('gold_pan'),
          reuse:toolRing===UI._wheelActive.root};
      });
      t.ok(r.cast && r.pan && r.elapsed===40 && r.clean===30 && r.weapon==='knife' && r.kept && r.reuse,'olta ve tek eleme',r);
    });
    await t.step('Balta yürüyünce durur, yeniden seçilince ağacı devirir ve odun bırakır', async () => {
      const r=await p.evaluate(()=>{
        UI.closeAll(); const P=G.player, W=G.world, i=byObject(O.OAK);
        selectTool('axe'); UI.interactUpdate(.1);
        const swing=!!Woodcutting.swing();
        P.x-=4; finishTool();
        const cancelled=W.obj[i]===O.OAK && !UI.workTarget;
        P.x+=4; selectTool('axe'); finishTool();
        return {swing,cancelled,logs:G.woodlots.get(i)?.logs,cleared:!W.obj[i],kept:P.has('axe')};
      });
      t.ok(r.swing && r.cancelled && r.logs>=4 && r.cleared && r.kept,'balta',r);
    });
    await t.step('Kazma cevher verir, çıkarılmış kayayı tekrar kazmaz', async () => {
      const r=await p.evaluate(()=>{
        const P=G.player, W=G.world, i=byObject(O.ORE), time=G.clock;
        const count=()=>P.count('iron_ore')+P.count('silver_ore')+P.count('gold_nugget');
        const n=count();
        selectTool('pickaxe'); finishTool();
        const fresh=W.harvested.get(i)>G.day && P.has('pickaxe');
        return {fresh,got:count()-n,elapsed:Math.round(G.clock-time),used:G.toolTargets().get('pickaxe')?.target.key!==i};
      });
      t.ok(r.fresh && r.got>0 && r.elapsed===20 && r.used,'kazma',r);
    });
    await t.step('Çanta doluysa cevher tükenmez, eleme zamanı ve altın sayacı değişmez', async () => {
      const r=await p.evaluate(()=>{
        const P=G.player, W=G.world, time=G.clock, nuggets=G.stats.nuggets;
        const ids=['gold_nugget','iron_ore','silver_ore'], held=ids.map(id=>P.count(id));
        for (const id of ids) P.inv[id]=P.cap(id);
        const i=byObject(O.ORE);
        selectTool('pickaxe'); finishTool();
        TH.goto(...TH.waterSpot());
        selectTool('gold_pan'); finishTool();
        ids.forEach((id,i)=>{ if (held[i]) P.inv[id]=held[i]; else delete P.inv[id]; });
        return {rock:!W.harvested.has(i),clock:G.clock===time,stats:G.stats.nuggets===nuggets};
      });
      t.ok(r.rock && r.clock && r.stats,'çanta dolu',r);
    });
    await t.step('Kürek, at fırçası, fener ve matara ilgili işlemi yapar', async () => {
      const r=await p.evaluate(()=>{
        const P=G.player, h=G.horse;
        TH.goto(...TH.openSpot(undefined, undefined, 45)); G.treasure={x:P.x+5,y:P.y}; P.inv.treasure_map=1;
        selectTool('shovel'); finishTool();
        const dug=!G.treasure && !P.has('treasure_map') && P.has('shovel');
        h.dead=false; h.x=P.x+15; h.y=P.y; h.dirty=1;
        selectTool('horse_brush');
        const brush=h.dirty===0;
        P.lantern=false; selectTool('lantern');
        P.canteen=4; P.thirst=1; selectTool('canteen');
        return {dug,brush,lit:P.lantern,drink:P.canteen===3 && P.thirst>1};
      });
      t.ok(Object.values(r).every(Boolean),'hazine ve ekipman',r);
    });
    await t.step('Eksik alet ve yanlış hedef ödül vermez, süre veya alet harcamaz', async () => {
      await until(()=>!G.player.act);
      const r=await p.evaluate(()=>{
        const P=G.player, time=G.clock;
        selectTool('gold_pan'); finishTool();
        const dry=G.clock===time && P.has('gold_pan') && !UI.workTarget;
        const i=byObject(O.OAK);
        P.removeItem('axe'); selectTool('axe'); finishTool();
        return {dry,missing:!UI.wheelEntries(2,0).length && G.world.obj[i]===O.OAK && !UI.workTarget};
      });
      t.ok(r.dry && r.missing,'geçersiz işlemler',r);
    });
    await t.step('Maymuncuk kilidi, kazıklar planı, dürbün görüşü, tulum kampı açar ve mızıka odak kazandırır', async () => {
      const r=await p.evaluate(()=>{
        const P=G.player, b=G.world.buildings.find(b=>b.def.lock && b.enter && !G.doorOpen(b));
        TH.goto(b.door.x,b.door.y+10); TH.clearNpcs();
        selectTool('lockpick');
        const lock=!!UI.top()?.lock; UI.closeAll();
        let spot=false;
        for (let ty=10;ty<WH-30 && !spot;ty+=5) for (let tx=10;tx<WW-30;tx+=5) {
          if (G.homeCheck(tx,ty)) continue;
          const x=(tx+(HOME_FW>>1))*TS+8, y=(ty+HOME_FH-2)*TS+8;
          if (G.world.blocked(x,y+14,6) || G.world.railNear(x,y+14,CAMP_OWN.rail)) continue;
          TH.goto(x,y); spot=true; break;
        }
        G.insideB=null;
        selectTool('stakes');
        const plan=spot && UI.isModal() && G.homePreview && !G.homePreview.bad; UI.closeAll();
        selectTool('binoculars'); const scout=!!G.binoc; G.binocOff();
        P.deCore=30; selectTool('harmonica');
        G.camp=null; selectTool('bedroll');
        const camp=!!G.camp && UI.isModal(); UI.closeAll();
        return {lock,plan,scout,tune:P.deCore===38,camp};
      });
      t.ok(Object.values(r).every(Boolean),'diğer araçlar',r);
    });
    await t.step('Çantadan ve kayıktan olta kullanılabilir, kayıktan altın elenmez', async () => {
      const r=await p.evaluate(()=>{
        const P=G.player;
        TH.goto(...TH.waterSpot());
        const satchel=UI.openSatchel(); satchel.tab=4; satchel.render();
        satchel.items.find(e=>e.id==='fishing_rod').fn();
        const shore=!!G.fishing && !satchel.alive; UI.closeAll();
        const port=G.world.buildings.find(b=>b.type==='docks' && b.town==='brinecove');
        P.money=Harbor.price+1; Harbor.launch(port);
        const b=G.skiff; b.speed=5;
        selectTool('gold_pan');
        const noPan=!UI.workTarget;
        selectTool('fishing_rod');
        const boat=b.aboard && !b.speed && G.fishing?.st.phase==='cast'; UI.closeAll();
        return {shore,noPan,boat};
      });
      t.ok(r.shore && r.noPan && r.boat,'çanta ve kayık',r);
    });
  },
};
