'use strict';

module.exports = {
  name:'Konuşmadan da çalışan oyun şakaları',
  async run(t) {
    const page=await t.newGame({init:() => { window.__testSeed=13; }});
    await t.step('Tanıksız tavuk sırası durur, yürür ve tehlikede dağılır',async () => {
      const result=await page.evaluate(() => {
        const [x,y]=TH.openSpot(), p=G.player;
        TH.goto(x,y);
        G.insideB=null;
        G.ents=[p];
        const birds=[40,62,80].map(d => G.addEnt(new Animal(x-d,y,'chicken')));
        const story=G.addEnt(new Animal(x+25,y,'chicken'));
        story.storyHen=true;
        for (let i=0;i<10;i++) { p.crouch=!p.crouch; G.bystanderRemark('squat'); }
        const joined=birds.every((e,i)=>e.parade?.lead===(i ? birds[i-1] : p)) && !story.parade;
        const walk=steps=>{ for (let i=0;i<steps;i++) { G.t+=1/60; for (const e of birds) e.update(1/60); } };
        walk(110);
        const followed=birds[0].x>x-28 && birds[2].x>x-75;
        p.crouch=true; walk(125);
        const paused=birds.every(e=>e.spd<1);
        p.crouch=false; p.x+=25; walk(60);
        const resumed=birds[0].spd>4;
        birds[0].railT=2; walk(1);
        return {joined,followed,paused,resumed,ended:birds.every(e=>!e.parade)};
      });
      t.ok(Object.values(result).every(Boolean),'Tavuk sırası',result);
    });
    await t.step('At, ıslıkları sayar ve hareket edince bırakır',async () => {
      const result=await page.evaluate(() => {
        const p=G.player, h=new Horse(p.x,p.y,'mustang',{owner:'player'});
        const g=Object.create(G), step=Audio_.step, whistle=Audio_.whistle, feed=UI.feed;
        const hits=[];
        try {
          UI.feed=Audio_.whistle=()=>{};
          Audio_.step=()=>hits.push(1);
          Object.assign(g,{t:0,horse:h,player:{x:p.x,y:p.y,riding:h},ents:[],qEvent(){},oddities:new Map(),_whistleT:-100});
          for (const count of [2,3]) {
            if (count===3) g.player.riding=null;
            g.t+=20;
            for(let i=0;i<count;i++) { g.whistle(); g.t+=3.2; }
            for(let i=0;i<180;i++) Juice.idle(h,1/60,false);
            if (hits.length!==count) return {count,got:hits.length};
            hits.length=0;
          }
          Antics.answer(h,3);
          Juice.idle(h,.1,true);
          return {stopped:h._idle.act===null && !hits.length};
        } finally { Audio_.step=step; Audio_.whistle=whistle; UI.feed=feed; }
      });
      t.ok(result.stopped,'Toynak sayısı',result);
    });
    await t.step('Gece fener açılınca halka, kapanınca keşfedilmemiş ize yönelen ok',async () => {
      const ok=await page.evaluate(() => {
        G.clock=22*60; G.t+=25;
        const p=G.player;
        p.lantern=false; G.ents=[p];
        for(let i=0;i<8;i++) { p.lantern=!p.lantern; G.bystanderRemark('lantern'); }
        const s=G.antics.swarm;
        if (!s?.target || G.discovered.has(s.target.id)) return false;
        for(let i=0;i<120;i++) Antics.update(G,1/60);
        const tip=s.bugs[9], pointer=Math.atan2(tip.y-p.y,tip.x-p.x);
        const aligned=Math.abs(angDiff(pointer,Math.atan2(s.target.y-p.y,s.target.x-p.x)))<.08;
        const ctx=document.createElement('canvas').getContext('2d');
        Antics.drawSwarm(ctx,s,(x,y,z)=>[x-p.x+60,y-p.y-z+60]);
        p.lantern=true;
        for(let i=0;i<120;i++) Antics.update(G,1/60);
        const ring=s.bugs.every(f=>dist(f.x,f.y,p.x,p.y)<18);
        Antics.update(G,13);
        return aligned && ring && !G.antics.swarm && p.lantern && !G.discovered.has(s.target.id);
      });
      t.ok(ok,'Işıklı ok');
    });
    await t.step('Taşan mataranın suyu altı adımda biter',async () => {
      const result=await page.evaluate(() => {
        const p=G.player;
        G.t+=24; p.inv.canteen=1; p.canteen=CANTEEN_MAX;
        G.fillCanteen(); G.fillCanteen();
        if (!G.antics.boots) return false;
        for(let i=0;i<5;i++) { p.x+=8; Antics.update(G,.15); }
        if (G.antics.boots.steps!==1) return false;
        p.x+=8; Antics.update(G,.15);
        return !G.antics.boots && p.canteen===CANTEEN_MAX;
      });
      t.ok(result,'Matara kapasitesi veya damlama süresi');
    });
    await t.step('Kıyıda balık elde tutulur, geç kalınca kaçar, çanta sınırını aşmaz',async () => {
      const result=await page.evaluate(() => {
        const p=G.player,W=G.world, [x,y]=TH.openSpot();
        const tx=x>>4,ty=y>>4;
        TH.goto(tx*16-7,ty*16+8);
        p.ang=Math.PI;
        for (let i=-3;i<2;i++) {
          const tile=ty*WW+tx+i;
          W.tile[tile]=i<0 ? T.GRASS : T.WATER;
          W.obj[tile]=W.flags[tile]=0;
        }
        W.refreshArea(tx-3,ty,tx+1,ty);
        G.t+=24; p.clean=100;
        const wash=G.findInteraction()?.actions.find(a=>a.kneel==='mouth' && a.hold===1.5);
        if (!wash) return {water:false};
        wash.fn(); wash.fn();
        const first=G.antics.fish;
        if (!first) return {jump:false};
        Antics.update(G,1);
        const canvas=document.createElement('canvas'); canvas.width=canvas.height=120;
        const ctx=canvas.getContext('2d');
        Antics.drawFish(ctx,first,(x,y,z)=>[x-p.x+60,y-p.y-z+60]);
        const drawn=ctx.getImageData(0,0,120,120).data.some(v=>v>0);
        const stale=G.findInteraction();
        Antics.update(G,3.4);
        const old=p.count('fish_perch');
        if (stale.key!==first) return {action:false};
        stale.actions[0].fn();
        const escaped=!G.antics.fish && p.count('fish_perch')===old;
        G.t+=190; wash.fn(); wash.fn(); Antics.update(G,1);
        const catchIt=G.findInteraction()?.actions[0].fn;
        p.inv.fish_perch=p.cap('fish_perch');
        catchIt();
        const full=!!G.antics.fish;
        p.inv.fish_perch=old;
        catchIt(); catchIt();
        const once=p.count('fish_perch')===old+1 && !G.antics.fish;
        G.t+=190; wash.fn(); wash.fn();
        return {drawn,escaped,full,once,limited:!G.antics.fish};
      });
      t.ok(Object.values(result).every(Boolean),'Levrek etkileşimi',result);
    });
    await t.step('Kayıt açılınca geçici etkiler silinir, günlük sınır korunur',async () => {
      const ok=await page.evaluate(async () => {
        const caught=G.hints.beachCatch;
        Antics.spill(G);
        G.saveGame(true,'manual');
        if (!await G.loadGame(G.slot,'manual')) return false;
        return G.day===caught && G.hints.beachCatch===caught && !G.antics.boots && !G.antics.fish && !G.antics.swarm;
      });
      t.ok(ok,'Kayıt sonrası levrek sınırı veya geçici etkiler');
    });
  },
};
