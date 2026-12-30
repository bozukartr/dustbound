'use strict';
// A project export is a full playable map, including authored interaction rules.
module.exports = {
  name: 'Tek dünya · dosyadan başlat, kaydet, yükle ve başka haritanın kaydını taşı',
  async run(t) {
    const page=await t.page();
    await page.evaluate(() => {
      World.prototype.generate=()=>{ throw Error('Oyun dünya üretmemeli'); };
    });
    await t.newGame({page});
    const result=await page.evaluate(async()=>{
      const w=G.world, id=w._mapId, start=w.towns.map(q=>[q.id,q.cx,q.cy]);
      G.mapProgress.dtest={day:G.day,found:true,pending:[]};
      G.saveGame(true);
      const slot=G.slot;
      const ok=await G.loadGame(slot,'auto');
      const restored=G.world;
      const p=await (await fetch('js/world.json')).json();
      // kaydın haritası başka görünürse kayıt yine açılır, dünya dosyadaki haritadır
      const d=JSON.parse(Platform.get(slotKey(slot,'auto'))); d.mapId='world4-baska'; Platform.set(slotKey(slot,'auto'),JSON.stringify(d));
      const moved=await G.loadGame(slot,'auto') && G.world._mapId===id && G.loadNote.moved && !G.loadNote.bad.length && p.format==='frontiers-end-world';
      return {ok,id,restored:restored._mapId,found:G.mapProgress.dtest?.found,moved,
        same:JSON.stringify(start)===JSON.stringify(restored.towns.map(q=>[q.id,q.cx,q.cy])),
        fresh:restored!==w,refs:restored.towns.every(t=>t.buildings.every(b=>restored.buildings[b.id]===b))};
    });
    t.ok(result.id && result.ok && result.restored===result.id && result.found,'Harita ve keşif durumu geri yüklenmeli');
    t.ok(result.same && result.fresh && result.refs,'Sabit şehirler ve bina ilişkileri korunmalı');
    t.ok(result.moved,'Diğer dünyanın kaydı bu haritaya taşınmalı');
    // haritadaki her sokak lambası ışık verir (dosyada ışığı olmayanlara yüklenirken eklenir)
    t.eq(await page.evaluate(()=>{ const w=G.world, lit=new Set(w.lights.filter(l=>l.type==='lamp').flatMap(l=>{ const i=(l.y>>4)*WW+(l.x>>4); return [i,i+WW]; })); let n=0; for(let i=w.obj.indexOf(O.LAMP);i>=0;i=w.obj.indexOf(O.LAMP,i+1)) if(!lit.has(i)) n++; return n; }),0,'sönük sokak lambası olmamalı');
    // harita dosyası ayrı iş parçacığında açılır (js/world-unpack.js); açılamazsa sayfada: ikisi aynı dünyayı kurar
    const two=await page.evaluate(async()=>{
      const sum=(a)=>{ let x=2166136261; const u=new Uint8Array(a.buffer); for(let i=0;i<u.length;i++) x=Math.imul(x^u[i],16777619); return x>>>0; };
      const sig=(w)=>[w._mapId,...['tile','obj','flags','bid','heat','elev','bcell','solid','cost'].map(k=>sum(w[k])),w.buildings.length,sum(new TextEncoder().encode(JSON.stringify([w.roads.map(r=>r.pts),w.rails,w.bridges.map(b=>b.p),w.towns.map(q=>q.spawn)])))].join(' ');
      const W=window.Worker; let n=0; window.Worker=class extends W { constructor(...a) { super(...a); n++; } };
      const a=sig(await FixedWorld.load()); window.Worker=undefined; const b=sig(await FixedWorld.load()); window.Worker=W; return {a,b,n};
    });
    t.eq(two.n,1,'iş parçacığı kullanılmalı'); t.eq(two.a,two.b,'iki yol aynı dünyayı kurmalı');
  }
};
