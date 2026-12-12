'use strict';

module.exports = {
  name: 'Eğilme, kavrama ve yerden toplama',
  async run(t) {
    const page = await t.newGame({ init: () => { window.__testSeed = 13; } });
    await t.step('Eşya kavramadan önce alınmaz, hareket edince yerde kalır', async () => {
      const result = await page.evaluate(() => {
        const p = G.player, ui = Object.create(UI);
        TH.goto(...TH.openSpot());
        G.insideB = null; G.ents = [p]; p.mv = 0; p.aiming = false; p.inv.beans = 0;
        const item = { x:p.x+6, y:p.y, item:'beans' };
        G.lostItems = [item];
        const it = G.findInteraction(), a = it.actions.find(a => a.kneel === 'pick');
        if (!a) return { label:it.label };
        ui.startReach(it,a); ui.workUpdate(.2);
        const waiting = p.kneelPose()?.st.ground?.down>0 && !p.count('beans') && G.lostItems.includes(item);
        p.mv = 1; ui.workUpdate(.3);
        const cancelled = !ui.autoSearch && !p.count('beans') && G.lostItems.includes(item);
        p.mv = 0; p.inv.beans = p.cap('beans');
        ui.startReach(it,a); ui.workUpdate(.45);
        const full = G.lostItems.includes(item);
        p.inv.beans = 0;
        ui.startReach(it,a); ui.workUpdate(.2);
        const other = { ...item, x:p.x+10 };
        G.lostItems.unshift(other); ui.workUpdate(.23);
        const once = p.count('beans')===1 && G.lostItems.length===1 && G.lostItems[0]===other && p.kneel.returning;
        ui.startReach(it,a); ui.workUpdate(.5);
        const stale = !ui.autoSearch && p.count('beans')===1 && G.lostItems[0]===other;
        G.lostItems = [];
        return { waiting, cancelled, full, once, stale };
      });
      t.ok(result.waiting && result.cancelled && result.full && result.once && result.stale, 'Kavrama ve hedef denetimi',result);
    });
    await t.step('Hasat doğru hedefte gerçekleşir, çanta doluyken bitki korunur', async () => {
      const result = await page.evaluate(() => {
        const W=G.world, p=G.player, ui=Object.create(UI);
        const i=(p.y>>4)*WW+(p.x>>4);
        W.obj[i]=O.MINT; W.harvested.delete(i); W.season=1;
        p.inv.mint=p.cap('mint');
        const it=G.findInteraction(), a=it.actions.find(a=>a.kneel==='pluck');
        if (!a) return false;
        ui.startReach(it,a); ui.workUpdate(.61);
        if (W.harvested.has(i)) return false;
        p.inv.mint=0;
        ui.startReach(it,a); ui.workUpdate(.31);
        const canvas=document.createElement('canvas'); canvas.width=canvas.height=128;
        const ctx=canvas.getContext('2d'); ctx.translate(64-p.x,64-p.y);
        const kn=p.kneelPose();
        HY.drawHuman(ctx,p.x,p.y,kn.ang,p.lookNow(),kn.st);
        W.obj[i]=0; ui.workUpdate(.31);
        if (p.count('mint') || W.harvested.has(i)) return false;
        W.obj[i]=O.MINT; ui.startReach(it,a); ui.workUpdate(.61);
        return p.count('mint')>0 && W.harvested.get(i)>G.day;
      });
      t.ok(result,'Eksilen bitki çantaya girmeli');
    });
    await t.step('Sağ el hedefe değer, destek ayağı yerde kalır', async () => {
      const result = await page.evaluate(() => {
        const { LIVE_SK, POSE, M4, skelPose, contactHands } = D3;
        const B=new Float32Array(LIVE_SK.n*16), root=M4.ident();
        const point=(i,local=LIVE_SK.piv[i])=>M4.xform(B.subarray(i*16,i*16+16),local);
        let error=0, floating=0;
        for (const kind of ['pick','pluck','inspect','fruit','crop','place','pan','chest','loot','lift']) {
          for (const d of [0,6,14,22,...(kind==='pick' ? [26] : [])]) {
            for (let i=0;i<=48;i++) {
              const f=GroundMotion.sample(kind,d,Math.min(.5,i/48),.5,Math.max(0,i/24-1));
              const p=POSE.ground(POSE.stand(.2,.3),f);
              POSE.plant(p,{phase:0,seat:0,crouch:0,mv:0,turn:0,pivot:0},0,1,f);
              skelPose(LIVE_SK,p,root,B);
              contactHands(p,B,root,f.grip,null,f);
              skelPose(LIVE_SK,p,root,B);
              floating=Math.max(floating,Math.abs(Math.min(point(12)[1],point(13)[1])-1.05));
              if (i!==24) continue;
              const handError=(h,target)=>Math.hypot(...h.map((x,j)=>x-target[j]));
              error=Math.max(error,handError(point(7,[.6,9.25,4.55]),f.right));
              if (f.both) error=Math.max(error,handError(point(5,[.6,9.25,-4.55]),f.left));
            }
          }
        }
        return {error,floating};
      });
      t.ok(result.error<.4 && result.floating<.08,'El ve ayak teması korunmalı',result);
    });
    await t.step('NPC arama sonunda elini geri çeker, yük kalkmadan kavranır',async () => {
      const result=await page.evaluate(() => {
        const f={v:{x:12,y:0},searchT:ActorMotion.lootDuration*.6}, npc={x:0,y:0,feud:f};
        const search=GroundMotion.search(npc).ground;
        f.searchT=ActorMotion.lootDuration;
        const end=GroundMotion.search(npc).ground;
        const p={x:0,y:0};
        Juice.lift(p,{x:12,y:0});
        p.lift.t=.35*p.lift.dur;
        const lift=Juice.liftSt(p).ground;
        return search.both && search.grip===1 && end.grip===0 && end.down===0 &&
          lift.both && lift.grip===1 && Juice.liftH(p)<.001;
      });
      t.ok(result,'Arama ve yük kaldırma evreleri');
    });
  },
};
