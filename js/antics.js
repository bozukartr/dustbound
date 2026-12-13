'use strict';

// Küçük karşılıklar oyun saatiyle ilerler. Gösteri bitince hayvanlar kendi davranışlarına döner.
const Antics = {
  // Sürüdeki mevcut tavuklar oyuncuyu ve sırayla birbirlerini izler.
  flock(g) {
    const p = g.player;
    if (p.riding || g.insideB || g.world.isWaterPx(p.x,p.y)) return [];
    const range = e => dist2(e.x,e.y,p.x,p.y);
    return g.ents.filter(e => e.kind === 'animal' && e.type === 'chicken' && !e.dead && !e.bound &&
      !e.remove && !e.hide && !e.storyHen && !e.threat && !(e.railT > 0) && range(e) < 155**2 &&
      g.los(e.x,e.y,p.x,p.y)).sort((a,b) => range(a)-range(b)).slice(0,6);
  },
  march(g,birds) {
    let lead = g.player;
    for (const bird of birds) {
      bird.parade = { lead, until:g.t+14, hp:bird.hp };
      bird.state = 'idle';
      bird.t = 1;
      lead = bird;
    }
  },
  follow(g,bird,dt) {
    const p = g.player, q = bird.parade, lead = q.lead;
    if (g.t >= q.until || p.dead || p.riding || g.insideB || g.law.level || bird.railT > 0 ||
        bird.threat || bird.hp < q.hp || bird.state !== 'idle' || lead.dead || lead.bound || lead.remove ||
        (lead !== p && !lead.parade) || dist2(p.x,p.y,bird.x,bird.y)>195**2 ||
        g.world.isWaterPx(p.x,p.y)) {
      bird.parade = null;
      return null;
    }
    // Çömelince bütün sıra durur. Normal çarpışma, su ve hız denetimleri yürürlükte kalır.
    const d = dist(lead.x,lead.y,bird.x,bird.y), gap = lead === p ? 17 : 11;
    const a = Math.atan2(lead.y-bird.y,lead.x-bird.x);
    bird.ang = turnTo(bird.ang,a,dt*6);
    bird.t = 1;
    return p.crouch ? 0 : clamp((d-gap)*2.8,0,bird.def.spd)*Math.max(0,Math.cos(a-bird.ang));
  },

  // Binicinin ıslıklarının sayısını ön ayağıyla tekrarlar, sonra başını sallar.
  answer(h,count) {
    if (h.kind !== 'horse' || h.dead || Math.abs(h.spd)>3 || h.rearT>0 || h.state !== 'idle') return;
    h._idle = { t:0, next:6, act:'count', a:0, count };
    h.ambleT = 0;
    h.t = Math.max(h.t,3);
    h.graze = false;
  },
  countHooves(h,k,dt) {
    const beat = .46, u = k.a-.22, end = beat*k.count;
    h.graze = false;
    if (u>0 && Math.floor(u/beat)>Math.floor(Math.max(0,u-dt)/beat) && u-dt<end) {
      const x = h.x+7*Math.cos(h.ang), y = h.y+7*Math.sin(h.ang);
      if (G.world.isWaterPx(x,y)) FX.ripple(x,y,1,7,.5);
      else G.parts.burst('dust',x,y,4,12,.55,1.7,'185,153,107');
      Audio_.step(.1,true,x,y);
    }
    h.nod = u<end ? .55*this.paw(k) : 1.6*Math.sin(17*(u-end))*Math.max(0,1-(u-end)/.85);
    if (u>=end+.85) k.act = null;
  },
  paw(k) {
    const q = (k.a-.22)/.46;
    return q>0 && q<k.count ? Math.sin(Math.PI*q)**2 : 0;
  },

  // Fener yanarken çevresinde dönerler. Sönünce en yakın keşfedilmemiş iz için bir ok oluştururlar.
  signal(g) {
    const p = g.player;
    let target, best = Infinity;
    for (const site of g.world.pois) {
      if (site.type !== 'trail' || g.discovered.has(site.id) || site.gone) continue;
      const d = dist2(p.x,p.y,site.x,site.y);
      if (d<best) { target=site; best=d; }
    }
    const bugs = Array.from({length:22},(_,i) => {
      const a = i*2.4, r = 50+7*(i%6);
      return { x:p.x+r*Math.cos(a), y:p.y+r*Math.sin(a), ph:i };
    });
    g.antics.swarm = { bugs, target, age:0 };
  },
  swarm(g,s,dt) {
    s.age += dt;
    if (s.age>=16 || !g.isNight || g.insideB || g.player.dead || g.law.level) { g.antics.swarm=null; return; }
    const p=g.player, t=s.age, site=s.target;
    const arrow = !p.lantern && site && !g.discovered.has(site.id);
    const a = arrow ? Math.atan2(site.y-p.y,site.x-p.x) : 0, c=Math.cos(a), b=Math.sin(a);
    const smoothing=1-Math.exp(-dt*5);
    s.bugs.forEach((f,i) => {
      const phase = i*TAU/s.bugs.length+t*2.5;
      const u = i<10 ? 16+i*2.6 : 39-(i%6+1)*2, v = i<10 ? 0 : (i<16 ? -1:1)*(i%6+1)*1.7;
      const radius = 12+Math.sin(i+t*4)*4;
      const x = arrow ? u*c-v*b : radius*Math.cos(phase);
      const y = arrow ? u*b+v*c : radius*Math.sin(phase);
      f.x += (p.x+x+Math.sin(t*6+i)*.7-f.x)*smoothing;
      f.y += (p.y+y+Math.cos(t*5+i)*.7-f.y)*smoothing;
      f.glow = (.77+.23*Math.sin(5*t+i))*Math.min(1,t,16-t);
    });
  },
  drawSwarm(ctx,s,project) {
    ctx.save();
    ctx.globalCompositeOperation='lighter';
    for (const f of s.bugs) {
      const [x,y]=project(f.x,f.y,8);
      ctx.globalAlpha=f.glow || 0;
      ctx.fillStyle='rgba(206,255,86,.2)';
      ctx.beginPath(); ctx.arc(x,y,3,0,TAU); ctx.fill();
      ctx.fillStyle='#fffdb0'; ctx.fillRect(x-.8,y-.8,1.6,1.6);
    }
    ctx.restore();
  },

  // Matara taşınca ilk altı adımda çizmelerden su damlar.
  spill(g) {
    const p=g.player;
    g.antics.boots={x:p.x,y:p.y,steps:6,life:10};
    for (let i=0;i<24;i++) {
      const a=i*2.4, speed=6+i%9;
      const drop=g.parts.add('drop',p.x,p.y,Math.cos(a)*speed,Math.sin(a)*speed,1,1);
      if (drop) { drop.z=9; drop.vz=32+i%6*6; }
    }
  },
  drip(g,k,dt) {
    const p=g.player, d=dist(k.x,k.y,p.x,p.y);
    if ((k.life-=dt)<=0 || p.riding || p.dead || d>55) { g.antics.boots=null; return; }
    if (d<7) return;
    const side=k.steps%2 ? 2 : -2;
    const x=p.x-(p.y-k.y)*side/d, y=p.y+(p.x-k.x)*side/d;
    k.x=p.x; k.y=p.y;
    g.parts.add('splash',x,y,0,0,.5,2.6);
    // Sırayla iki çizme, su azaldıkça kısalan bir gıcırtı.
    const pitch = side>0 ? 570 : 420;
    Audio_.tone(pitch,.055+.01*k.steps,'sine',.018,null,0,pitch*1.75);
    if (--k.steps===0) g.antics.boots=null;
  },

  // Yıkanırken ürken levrek kuru bir kıyıya sıçrar. Bir günde en çok bir tane tutulabilir.
  beach(g,wx,wy) {
    const W=g.world, p=g.player;
    if (wx==null || wy==null || g.hints.beachCatch===g.day || !W.isWaterPx(wx,wy) ||
        W.isWaterPx(p.x,p.y) || dist2(wx,wy,p.x,p.y)>16**2) return;
    const a=Math.atan2(p.y-wy,p.x-wx);
    for (const turn of [0,.65,-.65,1.25,-1.25]) {
      const x=p.x+12*Math.cos(a+turn), y=p.y+12*Math.sin(a+turn);
      if (W.blocked(x,y,3) || W.indoorPx(x,y) || W.isWaterPx(x,y) || !g.los(p.x,p.y,x,y)) continue;
      g.antics.fish={wx,wy,x,y,t:0};
      FX.ripple(wx,wy,1,12,.8);
      g.parts.burst('splash',wx,wy,6,14,.6,3);
      break;
    }
  },
  catchable(g,f) {
    const p=g.player;
    return !!f && g.antics.fish===f && f.t>=.6 && f.t<3.6 && !p.dead && !p.riding && !p.carry &&
      dist2(p.x,p.y,f.x,f.y)<21**2 && g.los(p.x,p.y,f.x,f.y);
  },
  catchFish(g,f) {
    if (!this.catchable(g,f) || g.hints.beachCatch===g.day) return;
    if (g.player.addItem('fish_perch')) {
      g.hints.beachCatch=g.day;
      g.antics.fish=null;
    }
  },
  drawFish(ctx,f,project) {
    const t=f.t, flight=t<.6 || t>=3.6;
    const q=clamp(Math.min(t,4.2-t)/.6,0,1);
    const x=lerp(f.wx,f.x,q), y=lerp(f.wy,f.y,q);
    const height=flight ? 4*q*(1-q)*17 : Math.abs(Math.sin((t-.6)*TAU*2))*2;
    const [sx,sy]=project(x,y,0), [px,py]=project(x,y,height+1.5);
    const [nx,ny]=project(x+f.x-f.wx,y+f.y-f.wy,height+1.5);
    ctx.save();
    Spr.ell(ctx,sx,sy,4,1.6,'rgba(25,22,18,.3)');
    ctx.translate(px,py);
    const turn=ActorMotion.ease(clamp((t-1.85)/.5,0,1));
    ctx.rotate(Math.atan2(ny-py,nx-px)+turn*Math.PI+.35*Math.sin(t*22));
    ctx.save(); ctx.translate(-3,0); ctx.rotate(.55*Math.sin(t*29)); ctx.translate(3,0);
    ctx.fillStyle='#d28c48'; ctx.beginPath(); ctx.moveTo(-3,0); ctx.lineTo(-6,-2.5); ctx.lineTo(-6,2.5); ctx.fill(); ctx.restore();
    Spr.ell(ctx,0,0,4.5,2.3,'#374f48'); Spr.ell(ctx,0,.5,4,1.6,'#b7c7a3');
    ctx.fillStyle='#45645c';
    for (let i=-2;i<=0;i++) ctx.fillRect(i*1.4,-1.5,.7,2);
    Spr.circ(ctx,2.6,-.4,.7,'#171c18');
    ctx.restore();
  },
  update(g,dt) {
    const a=g.antics;
    if (g.state==='dead' || g.player.dead) {
      a.boots=a.swarm=a.fish=null;
      return;
    }
    if (a.boots) this.drip(g,a.boots,dt);
    if (a.swarm) this.swarm(g,a.swarm,dt);
    if (a.fish && (a.fish.t+=dt)>=4.2) {
      FX.ripple(a.fish.wx,a.fish.wy,1,13,.8);
      g.parts.burst('splash',a.fish.wx,a.fish.wy,5,12,.5,3);
      a.fish=null;
    }
  },
};
