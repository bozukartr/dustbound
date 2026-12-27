'use strict';
/* A single owned rowboat. Keep it outside the transient entity pool so distance
   culling and town respawns cannot duplicate it. Coordinates are world pixels. */
const Harbor = {
  price: 18,
  water(w, x, y) {
    if (x < 0 || y < 0 || x >= WW * TS || y >= WH * TS) return false;
    const t = w.tileAtPx(x, y);
    return t === T.WATER || t === T.DEEP;
  },
  fits(w, x, y, a) {
    // Three overlapping sections cover the hull, including bow and stern.
    const dx = Math.cos(a), dy = Math.sin(a);
    for (const k of [-11, 0, 11]) {
      const u = x + k * dx, v = y + k * dy;
      if (!this.water(w,u,v) || w.blocked(u,v,6,true)) return false;
      for (const i of [-6,6]) for (const j of [-6,6]) {
        if (!this.water(w,u+i,v+j)) return false;
      }
    }
    return true;
  },
  launchSite(b) {
    // Trace inwards from the open ocean, never from a lake beside the town.
    const w = G.world, gulf = b.town === 'bayounoir', a = gulf ? Math.PI / 2 : 0;
    if(b.harborPier){
      const {x,y}=b.harborPier;
      if(this.fits(w,x,y,0))return {x,y,ang:0};
    }
    let best = null, score = Infinity;
    for (let n = 0; n <= 96; n++) {
      const lane = (gulf ? b.x : b.y) + (n % 2 ? -1 : 1) * Math.ceil(n / 2);
      if (lane < 3 || lane >= (gulf ? WW : WH) - 3) continue;
      let k = (gulf ? WH : WW) - 1;
      for (; k > 1; k--) {
        const tile = gulf ? w.t(lane,k) : w.t(k,lane);
        if (tile !== T.WATER && tile !== T.DEEP) break;
      }
      for (let q = k + 2; q <= k + 7; q++) {
        const x = (gulf ? lane : q) * TS + TS/2, y = (gulf ? q : lane) * TS + TS/2;
        const d = dist2(x,y,b.door.x,b.door.y);
        if (d >= score || !this.fits(w,x,y,a)) continue;
        best = { x, y, ang:a }; score = d; break;
      }
    }
    return best;
  },
  offer(b) {
    const owned = !!G.skiff;
    return { icon:'⚓', label:owned ? Tr('Kayığı Suya İndir') : Tr('Kürekli Kayık Al'), right:owned ? '' : fmtMoney(this.price),
      fn: () => UI.confirm(Tr('Liman'), owned ? Tr('Kayığın bu limana getirilip denize indirilsin mi?') :
        Tr`${fmtMoney(this.price)} karşılığında kayık alıp denize açılacak mısın? Olta ayrı satılır.`, () => this.launch(b)) };
  },
  launch(b) {
    const p = G.player;
    if (b.type !== 'docks' || G.skiff?.aboard || p.riding || p.carry || p.rope || G.law.level) {
      UI.feed(Tr('Yükünü bırak ve kanun peşinde değilken yaya olarak gel.'),'warn'); return;
    }
    const pos = this.launchSite(b);
    if (!pos) { UI.feed(Tr('Bu limanda kayık için uygun su yok.'),'warn'); return; }
    if (!G.skiff && !G.spend(this.price)) return;
    UI.closeAll();
    G.skiff = { ...pos, port:b.id, aboard:true };
    this.movePlayer(pos, pos.ang);
    UI.feed(Tr`Hareket tuşlarıyla kürek çek. ${Input.glyph('interact')} ile balık tut, kıyıya çık veya limana dön.`);
  },
  /* step: yakındaki kayığa ya da kıyıya adım atarak geçer (js/juice.js stepFrom); kamera süzülür */
  movePlayer(pos, ang, step) {
    const p = G.player, x0 = p.x, y0 = p.y, a0 = p.ang, cam = [G.cam.x, G.cam.y];
    Object.assign(p,{ x:pos.x, y:pos.y, ang, vx:0, vy:0, mv:0, crouch:false, sprinting:false, aiming:false, kneel:null });
    G.insideB = G.exitB = G.closing = null;
    G.cam.x = p.x; G.cam.y = p.y; G.cam.qx = undefined;
    if (step) { [G.cam.x, G.cam.y] = cam; Juice.stepFrom(p, x0, y0, a0, 'boat'); Audio_.play('step_wood', { x: p.x, y: p.y }) || Audio_.step(0.2, true); }
    UI.curInteract = null; UI._scanT = 0;
  },
  load(s) {
    if (!s || !G.world.buildings.some(b => b.type === 'docks')) return null;
    const port = G.world.buildings[s.port]?.type === 'docks' ? s.port : G.world.buildings.find(b => b.type === 'docks').id;
    if (![s.x,s.y,s.ang].every(Number.isFinite) || !this.fits(G.world,s.x,s.y,s.ang)) {
      if (s.aboard) this.movePlayer(G.world.buildings[port].door,Math.PI/2);
      return {port,aboard:false};
    }
    const p = G.player, aboard = !!s.aboard && !p.riding && dist2(p.x,p.y,s.x,s.y) < 4;
    return {port, x:s.x, y:s.y, ang:s.ang, aboard};
  },
  row(p, dt, mv) {
    const boat = G.skiff, w = G.world;
    p.ang = boat.ang; p.vx = p.vy = p.mv = 0; p.sprinting = false;
    boat.rv = false;
    if (!mv.m && !boat.speed) return;
    const a = boat.ang, speed = boat.speed || 0;
    const aim = mv.m > .05 ? Math.atan2(mv.y,mv.x) : a;
    const next = turnTo(a,aim,dt * 3.6);
    if (next !== a && this.fits(w,p.x,p.y,next)) boat.ang = next;
    const goal = (Input.down('sprint') ? 100 : 70) * mv.m * Math.max(0,Math.cos(aim - boat.ang));
    boat.speed = lerp(speed, goal, 1 - Math.exp(-dt * (goal ? 2.6 : 5)));
    if (boat.speed < .3) boat.speed = 0;
    const dx = Math.cos(boat.ang), dy = Math.sin(boat.ang);
    // A blocked turn near a beach can always be backed out of.
    const reverse = mv.m > .05 && Math.cos(aim - boat.ang) < -.65 && boat.ang === a;
    const v = reverse ? -26 * mv.m : boat.speed; boat.rv = reverse;
    const x = p.x + dx*v*dt, y = p.y + dy*v*dt;
    if (this.fits(w,x,y,boat.ang)) { p.x = boat.x = x; p.y = boat.y = y; }
    else { boat.speed = 0; p.ang = boat.ang; return; }
    p.ang = boat.ang;
    const ph = boat.stroke || 0;
    boat.stroke = ph + dt * v * .068;   // dakikada 45–65 çekiş; geri giderken ters
    if (Math.floor(ph/TAU) !== Math.floor(boat.stroke/TAU)) {
      Audio_.play('step_water',{vol:.32});
      for (const s of [-1,1]) G.parts.add('splash',p.x-dy*s*16+dx*3,p.y+dx*s*16+dy*3,0,0,.45,3);
    }
  },
  landing(b) {
    const w = G.world;
    for (let r = 14; r <= 36; r += 3) for (let i=0; i<24; i++) {
      const a = b.ang + i * TAU/24, x = b.x + Math.cos(a)*r, y = b.y + Math.sin(a)*r;
      if (x < TS || y < TS || x >= (WW-1)*TS || y >= (WH-1)*TS || w.isWaterPx(x,y) ||
          w.blocked(x,y,5) || w.buildingAtPx(x,y)) continue;
      let clear = true;
      for (let d=6; d<r; d+=5) {
        if (w.blocked(b.x+Math.cos(a)*d,b.y+Math.sin(a)*d,4,true)) { clear = false; break; }
      }
      if (clear) return {x,y,ang:a};
    }
    return null;
  },
  interaction(b) {
    const p = G.player, shore = this.landing(b), port = G.world.buildings[b.port];
    const actions = [];
    if (p.has('fishing_rod')) actions.push({ n:Tr('Balık Tut'), toolId: 'fishing_rod', fn:()=>{ b.speed = 0; UI.startFishing(); } });
    if (shore) actions.push({ n:Tr('Kıyıya Çık'), fn:()=>{
      b.aboard = false; b.speed = 0; this.movePlayer(shore,shore.ang,true);
    } });
    actions.push({ n:Tr('Limana Dön'), fn:()=> {
      if (G.law.level) { UI.feed(Tr('Kanun peşindeyken limana dönemezsin.'),'warn'); return; }
      UI.confirm(Tr('Limana Dön'),Tr`${port.name} önüne dönüp kayığı bağlayacak mısın?`,()=>{
        G.skiff = {port:b.port,aboard:false};
        this.movePlayer(port.door,Math.PI/2);
      });
    } });
    return { x:p.x,y:p.y,label:Tr('Kürekli Kayık'),actions,menu:true };
  },
  draw(ctx,b) {
    if (!Number.isFinite(b?.x)) return;
    ctx.save(); ctx.translate(b.x,b.y); ctx.rotate(b.ang);
    ctx.fillStyle = '#673a22'; ctx.strokeStyle = '#e5ba76'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(-16,-6); ctx.quadraticCurveTo(7,-10,18,0);
    ctx.quadraticCurveTo(7,10,-16,6); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#b77e46';
    for (const x of [-11,-2,7]) ctx.fillRect(x,-5,4,10);
    for (const s of [-1,1]) {
      ctx.save(); ctx.rotate(s*(b.aboard ? .45*Math.sin(b.stroke||0) : 1.35));
      ctx.fillRect(0,s*3,1,s*13); ctx.fillRect(-.6,s*13,2.2,s*5); ctx.restore();
    }
    ctx.restore();
  },
};
