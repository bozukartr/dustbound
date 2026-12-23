'use strict';
module.exports = {
  name: 'Mobil · sürükleyerek nişan, kilit, hedef değişimi ve saha notları',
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
        const no = events.filter(e => ![a,b,c,behind,north].includes(e));
        tap(); check([a,b].includes(P.lockTarget),'Yürüme yönündeki uygun hedef');
        check(P.shotAng() === P.angTo(P.lockTarget),'Atış kilitli hedefe');
        const first = P.lockTarget; first.y += 3; frame(still);
        check(P.lockTarget === first && P.aimAng === P.angTo(first),'Hareketli hedefi izle');
        // yana savurma: ekrandaki sıraya göre komşu hedef, uçta başa döner
        P.lockTarget = b; Touch.swipe = 1; frame(still); check(P.lockTarget === c,'Sağdaki hedef');
        Touch.swipe = 1; frame(still); check(P.lockTarget === behind,'Uçtan başa dön');
        Touch.swipe = -1; frame(still); check(P.lockTarget === c,'Soldan sona dön');
        c.dead = true; frame(); check(P.lockTarget && P.lockTarget !== c && !no.includes(P.lockTarget),'Düşen hedefin yerine sıradaki');
        c.dead = false; P.lockTarget = b; b.blocked = true; frame(); check(P.lockTarget === b,'Bir an siper arkasında kalan hedefte kilit düşmez');
        for (let i=0; i<32; i++) frame(); check(P.lockTarget && P.lockTarget !== b && !no.includes(P.lockTarget),'Görüş hattı yarım saniye kesik: sıradaki düşman, kasabalı değil');
        b.blocked = false;
        Touch.press('aim'); check(!Touch.aimOn && !P.lockTarget && !Touch.act.aim,'Yeniden dokunmak bırakır');
        // Ateş düğmesini sürüklemek: parmağın yönündeki hedefe yapışır, 3B'de yön kameraya göre
        const drag = (dx,dy) => { Touch.fireMove(400+dx,200+dy); const F = Touch.fire, m = F.d < 14*Touch.tk ? 0 : 1; Touch.ax[2] = F.d ? dx/F.d*m : 0; Touch.ax[3] = F.d ? dy/F.d*m : 0; Input.axes[2] = Touch.ax[2]; Input.axes[3] = Touch.ax[3]; frame(still); };
        Touch.fireDown(1,400,200,null); drag(0,-50);
        check(Touch.fire.drag && P.lockTarget === north,'Yukarı sürükleme kuzeydeki hedefe');
        drag(-50,0); check(P.lockTarget === behind,'Sola çevirince soldaki hedefe');
        drag(-20,46); check(!P.lockTarget && Math.abs(angDiff(P.aimAng,Math.atan2(46,-20))) < .01,'Hedef yoksa serbest yön');
        Touch.tap.fire = false; Touch.fireUp(false); check(Touch.tap.fire === true && Touch.aiming(),'Bırakınca ateş, nişan kısa süre kalır');
        Touch.clearAim(); Touch.tap.fire = false;
        Touch.fireDown(1,400,200,null); Touch.fire.shot = false; drag(0,-50); drag(2,1); Touch.fireUp(false);
        check(!Touch.tap.fire && !Touch.aiming(),'Ortada bırakmak vazgeçirir');
        Touch.clearAim(); G.settings.gfx = 2; D3.state.ok = true; cam.ok = true; D3.state.yaw = Math.PI/2;
        Touch.fireDown(1,400,200,null); drag(0,-50); check(P.lockTarget === behind,'3B kameraya göre sürükleme yönü');
        Touch.reset(); Input.axes[2] = Input.axes[3] = 0; check(!P.lockTarget && !Touch.aiming(),'Menüye geçiş');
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
