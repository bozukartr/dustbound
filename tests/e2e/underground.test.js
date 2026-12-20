'use strict';
module.exports={
  name:'Yeraltı · geçitler, kazma, gizli kapak ve kayıt',
  async run(t){
    const page=await t.page();
    await t.newGame({page});
    const result=await page.evaluate(async()=>{
      const fade=UI.fade,info=UI.info;
      UI.fade=fn=>fn();
      UI.info=()=>{};
      function ok(v,msg){if(!v) throw Error(msg)}
      function go(x,y) {
        const p=G.player;
        ok(!G.world.blocked(x,y,4),'blocked '+x+','+y);
        p.x=x;p.y=y;
        G.insideB=G.world.buildingAtPx(x,y);
      }
      function approach(b,x,y,key) {
        for(const [dx,dy] of [[-1,0],[1,0],[0,1],[0,-1]]) {
          const X=(b.x+x+dx)*16+8,Y=(b.y+y+dy)*16+8;
          if(G.world.blocked(X,Y,4)||G.world.buildingAtPx(X,Y)!==b) continue;
          go(X,Y); G.player.ang=Math.atan2(-dy,-dx);
          const hit=G.findInteraction();
          if(hit && hit.key===key) return hit.actions[0];
        }
        throw Error('Erişilemeyen etkileşim '+key);
      }
      function act(b,ch) {
        const s=b.depth.spots.find(v=>v.ch===ch);
        return approach(b,s.x,s.y,s.key);
      }
      let count=0, floors=0;
      async function visit(b,reload) {
        const d=b.depth;
        ok(d && G.upB===b && !G.world.blocked(G.player.x,G.player.y,5),'load '+b.id);
        floors++;
        // Flood-fill from the actual arrival tile using engine collision checks.
        const start=[(G.player.x>>4)-b.x,(G.player.y>>4)-b.y],q=[start],seen=new Set([start.join()]);
        for(const [x,y] of q) for(const [dx,dy] of [[0,-1],[0,1],[1,0],[-1,0]]) {
          const next=[x+dx,y+dy];
          if(seen.has(next.join())||G.world.blocked((b.x+x+dx)*16+8,(b.y+y+dy)*16+8,5)) continue;
          ok(d.rows[y+dy]?.[x+dx]==='.','wall leak');
          seen.add(next.join()); q.push(next);
        }
        for(const s of d.spots) {
          ok(q.some(([x,y])=>Math.abs(s.x-x)+Math.abs(s.y-y)===1),'unreachable '+s.key);
          if(!s.find) continue;
          const action=act(b,s.ch);
          if(s.find[4]) {
            delete G.player.inv.pickaxe;
            action.fn();ok(!s.empty,'ore without pickaxe');
            G.player.addItem('pickaxe',1,true);
            ok(G.toolTargets().has('pickaxe'),'tool wheel');
          }
          const id=s.find[2];
          if(s.ch==='A' && b.secret?.k===0) {
            G.player.inv[id]=G.player.cap(id)-1;
            action.fn();
            ok(!s.empty && G.depths[s.key].left===s.find[3]-1,'partial reward');
            delete G.player.inv[id];
            action.fn();
            ok(s.empty && G.player.inv[id]===s.find[3]-1,'remaining reward');
            count++;
            continue;
          }
          delete G.player.inv[id];
          action.fn();
          ok(s.empty && G.player.inv[id]===s.find[3],'loot '+s.key);
          action.fn();ok(G.player.inv[id]===s.find[3],'duplicate');
          count++;
        }
        if(reload){
          const x=G.player.x,y=G.player.y;
          G.saveGame(true);
          ok(await G.loadGame(G.slot,'auto'),'load');
          b=G.world.buildings[b.id];
          ok(G.upB===b && b.depth.level===d.level && G.player.x===x && G.player.y===y,'restore');
          ok(b.depth.spots.every(s=>!s.find || s.empty),'loot reset');
        }
        return b;
      }
      try {
        const ids=G.world.buildings.filter(b=>b.secret || b.type==='mineentrance').map(b=>b.id);
        for(const id of ids) {
          let b=G.world.buildings[id];
          const patch=()=>{
            const surface=[];
            for(let j=b.y+b.h-18;j<b.y+b.h;j++) for(let i=b.x-10;i<b.x+15;i++){
              const k=j*WW+i,w=G.world;
              surface.push(w.tile[k],w.obj[k],w.bid[k],w.flags[k],w.solid[k]);
            }
            return surface.join();
          };
          const before=patch();
          const s=b.secret,coords=[b.x,b.y,b.w,b.h,b.facing].join();
          if(s) {
            const key=(x,y)=>'furniture:'+((b.x+x)*16+8)+','+((b.y+y)*16+8);
            approach(b,s.x,s.y,key(s.x,s.y)).fn();
            ok(G.world.obj[s.a]===O.TRAPDOOR && G.world.solid[s.z]===1,'slide');
            approach(b,s.x,s.y,key(s.x,s.y)).fn();
          } else {
            go(b.door.x,b.door.y+2);
            delete G.player.inv.lantern;
            G.findInteraction().actions[0].fn();
            ok(!G.upB,'lantern gate');
            G.player.addItem('lantern',1,true);
            G.findInteraction().actions[0].fn();
          }
          b=await visit(b,!!s && s.k===0);
          if(!s){
            act(b,'D').fn();
            b=await visit(b,!b.cave);
            act(b,'L').fn();
            ok(b.depth.level===0,'return');
          }
          act(b,'L').fn();
          ok(!G.upB && !b.depth && [b.x,b.y,b.w,b.h,b.facing].join()===coords,'restore surface');
          ok(!G.world.blocked(G.player.x,G.player.y,4),'exit');
          if(s){
            const key='furniture:'+((b.x+s.u)*16+8)+','+((b.y+s.v)*16+8);
            approach(b,s.u,s.v,key).fn();
            ok(G.world.obj[s.a]===s.obj && G.world.obj[s.z]===0,'conceal');
          }
          ok(patch()===before,'surface tiles '+id);
        }
        return {count,floors};
      } finally {UI.fade=fade;UI.info=info;}
    });
    t.ok(result.count===22 && result.floors===7,'7 kat ve 22 buluntu');
  }
};
