'use strict';
module.exports = {
  name: 'Mobil · yönlü kilit, hedef değişimi, uzun basış ve saha notları',
  async run(t) {
    const page = await t.page({touch:true,viewport:{width:844,height:390}});
    await t.newGame({page});
    await page.evaluate(() => {
      const check = (ok,msg) => { if (!ok) throw Error(msg); };
      UI.closeAll();
      const P = G.player, original = {ents:G.ents,los:G.los,floorHid:G.floorHid};
      const input = {x:1,y:0,m:1}, still = {x:0,y:0,m:0};
      Input.device = 'touch';
      Touch.live = Touch.on = true;
      P.equipWeapon('cattleman');
      G.settings.aimAssist = 0;
      const npc = (x,y,extra) => ({kind:'npc',role:'bandit',x:P.x+x,y:P.y+y,...extra});
      const a = npc(35,20), b = npc(55,0), c = npc(70,5), behind = npc(-12,0);
      const north = npc(0,-39);
      const events = [c,b,a,behind,north,npc(12,0,{role:'town'}),npc(18,0,{bound:true}),
        npc(16,1,{state:'surrender'}),npc(13,1,{kind:'animal',def:{owned:true}}),
        npc(15,0,{blocked:true}),npc(11,0,{dead:true}),npc(22,0,{hidden:true}),npc(500,0)];
      const frame = (mv=input) => {
        P.aiming = !!Touch.act.aim;
        P.updateAim(1/60,mv);
      };
      const tap = (mv) => { Touch.press('aim'); Touch.release('aim'); frame(mv); };
      const ok3d = D3.state.ok, gfx = G.settings.gfx, cam = D3.state.cam, ok = cam.ok, yaw = D3.state.yaw;
      try {
        G.ents = events;
        G.los = (x,y,tx,ty) => !events.some(e=>e.blocked && e.x===tx && e.y===ty);
        G.floorHid = e => e.hidden;
        G.settings.gfx = 1;
        P.ang = Math.PI;
        Touch.press('aim'); Touch.release('aim'); tap();
        check(P.lockTarget === b,'İki kare arasında hızlı çift dokunuş');
        Touch.clearAim();
        tap();
        check(P.lockTarget === a && P.shotAng() === P.angTo(a),'Hareket yönündeki en yakın geçerli hedef');
        a.y += 3;
        frame(still);
        check(P.aimAng === P.angTo(a),'Hareketli hedefi izle');
        tap(still); check(P.lockTarget === b,'İkinci hedef');
        tap(still); check(P.lockTarget === c,'Üçüncü hedef');
        tap(still); check(P.lockTarget === a,'Başlangıca dön');
        a.dead = true; frame(); check(P.lockTarget === b,'Düşen hedefin yerine sıradaki');
        b.blocked = true; frame(); check(P.lockTarget === c,'Görüş hattı kesildi');
        tap(); check(P.lockTarget === c,'Tek hedefte kilit korunmalı');
        Touch.press('aim'); Touch.aimT -= 400; Touch.checkAimHold();
        check(!Touch.aimOn && !P.lockTarget && !Touch.act.aim,'Parmak kalkmadan kilit bırakılmalı');
        Touch.release('aim'); check(!Touch.cycle,'Uzun basış kısa dokunuşa dönüşmemeli');
        G.settings.gfx = 2; D3.state.ok = true; cam.ok = true; D3.state.yaw = Math.PI/2;
        tap(); check(P.lockTarget === north,'3B kameraya göre yürüme yönü');
        Touch.reset(); check(!P.lockTarget && !Touch.aimOn,'Menüye geçiş');
        P.ang = Math.PI;
        tap(still); check(P.lockTarget === behind,'Dururken bakış yönü');
        Touch.clearAim();
        G.ents = [behind]; tap(); check(!P.lockTarget,'Arkaya otomatik dönme');
        Touch.reset();
        MobileNotes.items.length = 0; MobileNotes.until = 0;
        UI.feed('A','warn'); UI.feed('B'); UI.feed('B');
        check(MobileNotes.preview.kind === 'warn' && MobileNotes.items[0].count===2,'Uyarı önceliği ve tekrarlar');
        for (let i=0; i<45; i++) UI.help('H'+i);
        UI.toast('Z','Bonus');
        check(MobileNotes.items.length === 40 && MobileNotes.items[0].html.includes('Bonus'),'Geçmiş sınırı');
        MobileNotes.update(performance.now()+5000);
        check(!MobileNotes.preview && MobileNotes.unread===40,'Özet kapanınca geçmişi tut');
      } finally {
        Touch.reset(); Object.assign(G,original); G.settings.gfx=gfx; D3.state.ok=ok3d; cam.ok=ok; D3.state.yaw=yaw;
      }
    });
  }
};
