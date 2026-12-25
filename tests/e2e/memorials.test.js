'use strict';

module.exports = {
  name: 'Mezarlıklar, yakınlar ve sıra dışı etkileşimler',
  async run(t) {
    const page = await t.newGame({init:() => { window.__testSeed=13; }});
    await t.step('Dört ayrı mezarlık ve geçilebilir girişler', async () => {
      const result = await page.evaluate(() => {
        const W = G.world;
        return G.cemeteries.map(p => !W.blocked(p.x,p.y+11*TS,4) && !W.blocked(p.x,p.y+13*TS,4) &&
          W.memorialPlots.get((p.ty+9)*WW+p.tx-2)?.register && !W.townAt(p.x,p.y,40));
      });
      t.ok(result.length === 4 && result.every(Boolean),'Giriş yolu kapalı',result);
    });
    await t.step('Kapı, ıslık, matara ve çevredeki tanıkların tepkileri', async () => {
      const result = await page.evaluate(() => {
        const g = Object.create(G), lines = [], feed = UI.feed, whistle = Audio_.whistle, tone = Audio_.tone;
        const s = G.cemeteries[0], h = {id:21};
        const person = new NPC(s.x,s.y+16,'town');
        person.say = line => lines.push(line);
        Object.assign(g,{t:0, oddities:new Map(), ents:[person], horse:h, hotelRoomAt:()=>0, hotelOccupied:()=>true,
          qEvent(){}, player:{x:s.x,y:s.y,riding:h,has:()=>true,canteen:5}});
        try {
          Audio_.tone = Audio_.whistle = () => {};
          UI.feed = line => lines.push(line);
          for (let i=0; i<5; i++) { g.whistle(); g.t += 4; }
          const horse = lines.length === 1;
          for (let i=0; i<3; i++) g.fillCanteen();
          g.t += 15;
          for (let i=0; i<5; i++) g.furnActions({type:'hotel',id:4},O.RDOOR,0).acts[0].fn();
          const door = g.oddities.get('door').shown === g.t;
          g.t += 15;
          const before = lines.length;
          for (let i=0; i<20; i++) g.bystanderRemark('lantern');
          const witness = lines.length === before+1;
          g.t += 20;
          g.ents.push({x:s.x,y:s.y,mourning:{}});
          for (let i=0; i<15; i++) g.bystanderRemark('squat');
          return {horse,door,witness,quiet:lines.length===before+1,fill:g.player.canteen===CANTEEN_MAX && g.oddities.get('canteen').shown===20};
        } finally { UI.feed=feed; Audio_.whistle=whistle; Audio_.tone=tone; }
      });
      t.ok(Object.values(result).every(Boolean),'Tekrar sınırı veya yas sırasında sessizlik bozuldu',result);
    });
    await t.step('Selamlar, adaş at, yıkanma ve tanığın yorumu', async () => {
      const ok = await page.evaluate(() => {
        const g=Object.create(G), s=G.cemeteries[0], e=new NPC(s.x,s.y+16,'town');
        const feed=UI.feed, sub=UI.subtitle, timer=window.setTimeout, heard=[];
        Object.assign(g,{t:200,ents:[e],oddities:new Map(),player:{x:s.x,y:s.y,name:'Dusty',clean:100,greeted:new Set([e.id])},
          advanceClock(){}, qEvent(){}, ambientTemp:()=>20, helloAck:()=>null, residentGreet:()=>null});
        try {
          UI.feed=e.say=line=>heard.push(line);
          UI.subtitle=()=>{};
          window.setTimeout=fn=>{ fn(); return 0; };
          const seen=key=>g.oddities.get(key)?.shown===g.t;
          for(let i=0;i<4;i++) g.greet(e);
          if (!seen('greet')) return false;
          g.t+=16; g.player.crouch=true; g.greet(e); g.greet(e);
          if (!seen('crouch')) return false;
          g.t+=16; g.player.crouch=false; g.player.riding={kind:'horse',name:'Dusty'}; g.greet(e);
          if (!seen('names')) return false;
          g.t+=16; g.player.riding=null; g.wash(); g.wash();
          if (!seen('wash') || g.player.clean!==100) return false;
          g.t+=16; for(let i=0;i<10;i++) g.bystanderRemark('squat');
          return seen('squat') && heard.length>=10;
        } finally { window.setTimeout=timer; UI.feed=feed; UI.subtitle=sub; }
      });
      t.ok(ok,'Eylem ile tepki uyuşmuyor');
    });
    await t.step('Ölüm bir kez kaydolur, ertesi gün taş ve çiçek etkileşimi gelir', async () => {
      const result = await page.evaluate(() => {
        const site=G.cemeteries[0], n=new NPC(site.x,site.y,'town',{name:'Martha Ellis'});
        n.hurt(500,'animal','drown');
        G.recordDeath(n,false);
        const r=G.memorials[0], W=G.world;
        const before=W.obj[r.tile]!==O.HEADSTONE;
        G.advanceClock(1440);
        Object.assign(G.player,{ x:r.tile%WW*TS+8,y:Math.floor(r.tile/WW)*TS+24,riding:null });
        const hit=G.findInteraction();
        if (hit?.actions[1]) hit.actions[1].fn();
        const plot=W.memorialPlots.get(r.tile);
        return { before,once:G.memorials.length===1, correct:r.site===site.id && !r.byPlayer,
          stone:W.obj[r.tile]===O.HEADSTONE && hit?.label===n.name,
          flowers:plot.flowers && G.memorialActions(plot,r.tile).length===1,
          due:[G.dpy,G.dpy*2].includes(r.next-r.day) };
      });
      t.ok(Object.values(result).every(Boolean),'Defin ve çiçekler',result);
    });
    await t.step('Ziyaret sırasında yükle, diz çök, çiçek bırak ve kapıdan dön', async () => {
      const ok = await page.evaluate(async () => {
        let r=G.memorials[0];
        G.advanceClock((r.next-G.day)*1440+120);
        G.memorialTick(); G.memorialTick();
        let e=G.ents.find(n=>n.mourning);
        if (!e || e.name!==r.kin.name) return false;
        for (let i=0;i<1500 && e.mourning.phase!=='pray';i++) e.update(1/30);
        if (e.mourning.phase!=='pray' || e.remove || Math.abs(e.x-G.player.x)>15) return false;
        const name=e.name;
        G.saveGame(true,'manual');
        if (!await G.loadGame(G.slot,'manual')) return false;
        G.memorialTick();
        r=G.memorials[0];
        const visitors=G.ents.filter(n=>n.mourning);
        if (visitors.length!==1 || visitors[0].name!==name || visitors[0].mourning.phase!=='pray') return false;
        e=visitors[0];
        for (let i=0;i<2000 && !e.remove;i++) e.update(1/30);
        G.memorialTick();
        return e.remove && !G.ents.some(n=>n.mourning && !n.remove) && r.last===G.day &&
          [G.dpy,G.dpy*2].includes(r.next-r.last) && G.world.memorialPlots.get(r.tile).flowers;
      });
      t.ok(ok,'Ziyaret yarım kaldı veya yinelendi');
    });
    await t.step('Uzakta geçen yıllar ve kasabalıların kimliği', async () => {
      const ok=await page.evaluate(() => {
        const r=G.memorials[0], day=r.next;
        G.advanceClock((day-G.day+1)*1440);
        const town=G.world.towns[0], res=G.residents(town).find(a=>!a.dead);
        const n={name:res.name,res,dead:true};
        G.recordDeath(n,true);
        const entry=G.memorials.find(m=>m.id===res.id);   // arada eceliyle ölenlerin de taşı var
        return r.last===day && r.next>G.day && entry.byPlayer && entry.id===res.id &&
          G.mem(res).dead===G.day && entry.kin.id!==res.id && G.memorialList([entry]).includes(escapeHtml(res.name));
      });
      t.ok(ok,'Ölüm veya uzaktaki ziyaret kayboldu');
    });
  },
};
