'use strict';
// A project export is a full playable map, including authored interaction rules.
module.exports = {
  name: 'Tek dünya · dosyadan başlat, kaydet, yükle ve farklı haritayı reddet',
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
      let rejected=false;
      try { await FixedWorld.decode(p,()=>{},id+'!'); } catch (e) { rejected=e.message==='different-map'; }
      return {ok,id,restored:restored._mapId,found:G.mapProgress.dtest?.found,rejected,
        same:JSON.stringify(start)===JSON.stringify(restored.towns.map(q=>[q.id,q.cx,q.cy])),
        fresh:restored!==w,refs:restored.towns.every(t=>t.buildings.every(b=>restored.buildings[b.id]===b))};
    });
    t.ok(result.id && result.ok && result.restored===result.id && result.found,'Harita ve keşif durumu geri yüklenmeli');
    t.ok(result.same && result.fresh && result.refs,'Sabit şehirler ve bina ilişkileri korunmalı');
    t.ok(result.rejected,'Diğer dünya kaydı aynı haritada açılmamalı');
  }
};
