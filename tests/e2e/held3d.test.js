'use strict';
module.exports = {
  name: '3B çark seçimi ve elde taşınan ekipman',
  timeout: 240000,
  async run(t) {
    const p = await t.newGame({viewport:{width:960,height:540},init:()=>{window.__testSeed=77;}});
    await p.evaluate(() => {
      UI.closeAll(); TH.clearNpcs(); G.godMode=true; G.eventT=G.travelT=1e6;
      const P=G.player;
      for (const id of TOOL_SLOTS.flat().concat('dynamite', 'torch', 'molotov')) P.addItem(id,1,true);
      for (const w of Object.keys(WEAPONS)) P.weapons.add(w);
      P.equipWeapon('cattleman'); P.clip.cattleman=6; P.ammo.arrow=6;
      window.__d3Soft=true; G.settings.gfx=2; G.settings.gfxAuto=false; G.settings.hyRes=1; G.applySettings();
    });
    const until = fn => p.waitForFunction(fn,null,{timeout:60000});
    await until(()=>D3.on3D() && D3.stream.terr);
    // Yalnızca önbelleği kontrol etmek yetmez. Çiziciye gönderilen bu karenin modellerini oku.
    await p.evaluate(()=>{
      const R=D3.renderer, render=R.render;
      R.render=function(sc,view,actors,...rest) {
        const names=new Map();
        for (const [k,v] of D3.state.meshes)
          if (/^(gear\||firearm\||woodaxe$|angler$)/.test(k)) names.set(v,k);
        window.heldFrame=actors.filter(a=>names.has(a.mesh)).map(a=>({name:names.get(a.mesh),bones:a.bones}));
        return render.call(this,sc,view,actors,...rest);
      };
      window.renderHeld=()=>{
        // silah kılıftan çekilir, eldeki yerine konur (js/gunplay.js swap): araya zaman girince hareket bitmiş sayılır
        G.t+=.6; G.render(.05);
        if (!D3.on3D()) throw Error(D3.state.err);
        // yakındaki muhafızın sırtındaki tüfek oyuncunun elinde sayılmaz
        const P=G.player, s=D3.state.scene; heldFrame=heldFrame.filter(a=>Math.hypot(a.bones[12]+s.OX-P.x,a.bones[14]+s.OZ-P.y)<16);
        return heldFrame.map(a=>a.name);
      };
    });
    await t.step('Tab ile seçilen balta yürürken elde kalır. Kısa Tab son silaha döner', async ()=>{
      await p.keyboard.down('Tab');
      try {
        await until(()=>G.wheelHold);
        await p.keyboard.press('KeyQ'); await until(()=>UI.wheelPage===2);
        await until(()=>{
          if (UI.wheelHover && UI.wheelSelP[2]===0) return true;
          G.canvas.dispatchEvent(new MouseEvent('mousemove',{bubbles:true,clientX:480,clientY:120,
            movementX:480-Input.mouse.x,movementY:120-Input.mouse.y}));
        });
      } finally { await p.keyboard.up('Tab'); }
      await until(()=>G.player.heldTool==='axe' && !G.wheelOpen);
      await p.keyboard.down('KeyD');
      try {
        await until(()=>G.player.mv>.1);
        const r=await p.evaluate(()=> {
          const P=G.player, initial=P.clip.cattleman;
          P.queueShot();
          return {ids:renderHeld(),safe:!P.pendingShot && !P.isArmed && P.clip.cattleman===initial};
        });
        t.ok(r.safe,'alet tutulurken silah tetiği kapalı',r);
        t.eq(r.ids,['woodaxe'],'harekette tek balta');
      } finally { await p.keyboard.up('KeyD'); }
      // kısa basış: yavaş karede 120 ms'yi aşıp basılı tutma sayılmasın diye iki olay aynı anda verilir
      await p.evaluate(()=>{ for (const k of ['keydown','keyup']) window.dispatchEvent(new KeyboardEvent(k,{code:'Tab',key:'Tab',bubbles:true})); }); await until(()=>!G.player.heldTool && !G.wheelOpen);
      t.eq(await p.evaluate(()=>renderHeld()),['firearm|cattleman'],'nişansız silah');
    });
    await t.step('Tüm çark modelleri tek tek çizilir. Yumrukta eller boştur', async ()=>{
      const r=await p.evaluate(()=>{
        const P=G.player, errors=[];
        P.aiming=P.rsAim=P.lantern=false;
        P.kneel=P.act=UI.workTarget=null;
        const handError=()=>{
          const b=heldFrame[0].bones, h=P._hand3D, s=D3.state.scene;
          return Math.hypot(b[12]+s.OX-h.x,b[14]+s.OZ-h.y,b[13]-h.z-G.floorZ(h.x,h.y));
        };
        const check=(id,name)=>{
          P.ang+=.38;
          const ids=renderHeld();
          if (ids.length!==1 || ids[0]!==name || !heldFrame[0].bones.slice(0,16).every(Number.isFinite) ||
              (id!=='bow' && !(handError()<.01))) errors.push({id,ids});
        };
        for (const id of TOOL_SLOTS.flat()) {
          P.equipTool(id);
          check(id,id==='axe'?'woodaxe':id==='fishing_rod'?'angler':'gear|'+id);
        }
        for (const id of Object.keys(WEAPONS)) {
          if (id==='fists') continue;
          G.wheelOpen=true; UI.openWheel();
          const slot=WHEEL_SLOTS.findIndex(s=>s.w.includes(id));
          UI.wheelSelP[0]=slot; P.wheelPick['0:'+slot]=id;
          G.wheelOpen=false; UI.closeWheel(true,true);
          check(id,(['long','pistol'].includes(P.W.kind)?'firearm|':'gear|')+id);
        }
        P.equipWeapon('bow'); P.aiming=true; P.draw_=.85;
        const arrow=renderHeld(), string=heldFrame[0].bones.slice(0,64).every(Number.isFinite);
        P.aiming=false; P.equipWeapon('fists');
        return {errors,arrow,string,empty:renderHeld()};
      });
      t.eq(r.errors,[],'her nesne ayrı ve doğru konumda');
      t.ok(r.string && r.arrow[0]==='gear|bow|arrow','yayın kirişi ve oku',r);
      t.eq(r.empty,[],'yumruk seçimi');
    });
    await t.step('Çarkı kapatınca ve kayıt yüklenince seçili alet korunur',async()=>{
      const r=await p.evaluate(async()=>{
        const P=G.player;
        P.equipWeapon('rifle'); P.equipTool('pickaxe');
        G.wheelOpen=true; UI.openWheel(); G.cancelWheel();
        const cancel=renderHeld()[0]==='gear|pickaxe';
        G.saveGame(); await G.loadGame(G.slot,'manual');
        return {cancel, tool:G.player.heldTool, weapon:G.player.weapon, frame:renderHeld()};
      });
      t.eq(r,{cancel:true,tool:'pickaxe',weapon:'rifle',frame:['gear|pickaxe']},'silah ve alet ayrı hatırlanır');
    });
    await t.step('Aynı silaha geri dönme, eldeki aleti kullanma, son parçayı bırakma ve grafik geçişi',async()=>{
      const r=await p.evaluate(()=>{
        const P=G.player;
        UI.closeAll(); P.equipWeapon('cattleman'); P.equipTool('lantern'); P.lantern=false;
        const old=Input.pressed;
        try {
          Input.pressed=k=>k==='fire'; G.handleGlobalInput(.01); P.updateCombat(.01);
        } finally { Input.pressed=old; }
        const lit=P.lantern && P.clip.cattleman===6 && renderHeld()[0]==='gear|lantern|lit' && !!D3.state.lamp;
        G.wheelOpen=true; UI.openWheel(); P.wheelPick['0:2']='cattleman';
        G.wheelOpen=false; UI.closeWheel(true,true);
        const same=!P.heldTool && renderHeld()[0]==='firearm|cattleman';
        P.equipTool('axe'); P.removeItem('axe',P.count('axe'));
        const gone=!P.heldTool && renderHeld()[0]==='firearm|cattleman';
        P.equipTool('gold_pan'); G.settings.gfx=0; G.applySettings();
        return {lit,same,gone,classic:!P.heldTool && P.isArmed};
      });
      t.ok(Object.values(r).every(Boolean),'kullanım ve kuşanma',r);
    });
  }
};
