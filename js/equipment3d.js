'use strict';
/* Avuç merkezli modeller. +X ileri, +Y yukarı, +Z sağ. Görünüş değişmedikçe
   aynı GPU ağı kullanılır. Yayın kirişi iki uçtan çekiş eline kadar uzar. */
(() => {
  const { Mesh, MAT, M4, C, reach, loft } = D3;
  const steel = C('#a9afb2'), iron = C('#434348'), edge = C('#dedcd2'), wood = C('#a46538'),
    hide = C('#63391e'), brass = C('#d6a454'), rope = C('#c89f66'), black = C('#292629');

  function buildEquipment(id, lit = false, arrow = false) {
    const m = new Mesh(1500);
    const tube = (a,b,r,col,end=r,seg=8) => m.tube(a,b,r,end,col,{seg,caps:false});
    const rail = (points,r,col) => {
      for (let i=1;i<points.length;i++) tube(points[i-1],points[i],r,col,r,6);
    };
    const disc = (x,y,z,r,h,col) => m.ell(x,y,z,r,h,r,col,{nu:16,nv:5});
    const band = (x,r,col) => tube([x-.17,0,0],[x+.17,0,0],r,col);
    switch (id) {
      case 'pickaxe':
      case 'shovel': {
        const pick = id === 'pickaxe', end = pick ? 8.1 : 9.4;
        tube([-2,0,0],[end,0,0],.39,wood,.33);
        band(-1.88,.43,hide); band(end-1,.41,hide); band(end-.6,.42,brass);
        if (pick) {
          m.box(7.9,0,0,.73,.74,.51,iron);
          loft(m,[[4.98,-3.93,.045,.04],[6.36,-2.82,.35,.27],[7.72,-.86,.57,.42],[7.91,0,.6,.48]],steel,8);
          tube([7.89,.04,0],[7.52,2,0],.55,iron,.41);
          m.box(7.44,2.46,0,.34,.61,.7,steel);
          m.box(7.44,3.1,0,.18,.12,.79,edge);
        } else {
          tube([8.5,0,0],[10.6,-.21,0],.45,iron,.4);
          loft(m,[[9.5,0,.14,1.6],[10.1,0,.29,1.83],[12.4,.18,.34,1.78],[13.5,.45,.09,.08]],steel);
          m.box(10.8,.28,0,1.14,.14,.17,iron);
          for (const z of [-1,1]) tube([-1.86,0,0],[-3.3,0,z],.21,iron);
          tube([-3.3,0,-1.13],[-3.3,0,1.13],.29,wood);
        }
        break;
      }
      case 'gold_pan': {
        // Kenar avuçta, eleğin içi açık.
        const x=2.94;
        tube([x,-1.25,0],[x,0,0],2.02,iron,3.16,22);
        disc(x,-1.19,0,2.1,.12,steel);
        tube([x,-.15,0],[x,.09,0],3.2,brass,3.2,24);
        tube([x,-1.16,0],[x,.06,0],1.96,steel,3.08,22);
        for (let i=0;i<3;i++) m.box(x+.74*i,-.99,0,.08,.1,1.08,iron);
        break;
      }
      case 'lantern': {
        // Avuç içindeki yatay tutamak dönme noktası. Tel askı, pirinç
        // menteşeler, koruma kafesi, yağ haznesi ve bacayı birlikte taşı.
        tube([-.76,0,0],[.76,0,0],.23,hide);
        for (const s of [-1,1]) {
          rail([[.68*s,0,0],[1.38*s,-.36,0],[1.65*s,-1.24,0],[1.65*s,-2.66,0]],.115,steel);
          tube([1.37*s,-2.66,0],[1.84*s,-2.66,0],.26,brass);
          rail([[1.1*s,-2.38,0],[1.56*s,-2.7,0],[1.62*s,-4.53,0],[1.13*s,-5.19,0]],.175,iron);
        }
        disc(0,-5.42,0,1.67,.58,iron);
        disc(0,-5.68,0,1.69,.19,brass);
        disc(0,-4.99,0,1.34,.22,brass);
        if (lit) m.set({mat:MAT.EMIT});
        m.ell(0,LAMP_GLASS[1],0,1.26,1.53,1.26,lit ? C('#ffe39b') : C('#889192'),{nu:12,nv:8});
        m.set({mat:MAT.SOLID});
        tube([0,-2.62,0],[0,-2.02,0],1.54,iron,.84,12);
        disc(0,-2.6,0,1.56,.14,brass);
        tube([0,-2.1,0],[0,-1.61,0],.79,iron,.64,10);
        disc(0,-1.59,0,.83,.18,brass);
        for (const s of [-1,1]) for (const d of [-1,1]) {
          rail([[-1.25*d,-4.95,0],[-.91*d,-4.38,.96*s],[0,-3.8,1.34*s],
            [.91*d,-3.22,.96*s],[1.25*d,-2.62,0]],.075,iron);
        }
        break;
      }
      case 'horse_brush':
        m.box(.6,-.78,0,1.7,.4,.93,wood);
        for (let i=0;i<6;i++) m.box(-.82+i*.55,-1.5,0,.23,.47,.86,i%2 ? rope : hide);
        rail([[-.7,-.55,0],[-.6,.72,0],[1.26,.72,0],[1.46,-.55,0]],.21,hide);
        break;
      case 'lockpick':
        tube([-1.2,0,0],[1.46,0,0],.31,hide);
        band(1.4,.36,brass); rail([[1.4,0,0],[4.12,0,0],[4.49,.54,0]],.15,edge);
        tube([-.52,0,0],[3.47,-.95,0],.13,steel);
        break;
      case 'bedroll':
        for (const z of [-1.65,1.65]) {
          tube([0,0,0],[0,-.87,z],.2,hide);
          tube([0,-2.33,z-.26],[0,-2.33,z+.26],1.79,hide,1.79,14);
          m.box(1.74,-2.32,z,.14,.34,.31,brass);
        }
        tube([0,-2.33,-3.4],[0,-2.33,3.4],1.68,C('#9c5841'),1.68,14);
        for (const s of [-1,1]) {
          m.ell(0,-2.33,s*3.38,1.69,1.69,.13,rope,{nu:12,nv:8});
          m.ell(0,-2.33,s*3.49,1.06,1.06,.13,hide,{nu:12,nv:8});
          m.ell(0,-2.33,s*3.56,.67,.67,.12,wood,{nu:10,nv:6});
        }
        break;
      case 'stakes':
        for (const [y,z] of [[0,-.57],[0,.57],[.96,0]]) {
          m.box(.8,y,z,4.38,.49,.49,wood);
          tube([5.14,y,z],[6.7,y,z],.65,rope,.03,4);
          m.box(-3.26,y,z,.24,.54,.54,C('#bc4230'));
        }
        for (const x of [-2,3]) tube([x,.3,0],[x+.51,.3,0],1.49,hide);
        break;
      case 'harmonica':
        m.box(.35,0,-.92,.74,.49,2,brass);
        for(const y of [-.5,.5]) m.box(.35,y,-.92,.79,.16,2.06,edge);
        for(let i=0;i<9;i++) m.box(1.1,0,.87-.44*i,.04,.21,.13,black);
        break;
      case 'binoculars':
        m.box(.6,0,-1.01,.56,.4,1.16,brass);
        for (const z of [0,-2.04]) {
          tube([-1.6,0,z],[1.84,0,z],.59,black,1.01,12);
          tube([1.6,0,z],[1.97,0,z],1.08,brass,1.08,12);
          m.ell(1.97,0,z,.14,.91,.91,C('#609192'),{nu:10,nv:7});
          tube([-1.75,0,z],[-1.23,0,z],.68,iron);
        }
        break;
      case 'canteen':
        m.ell(0,-1.96,0,1.64,1.78,.84,steel);
        for (const s of [-1,1]) m.ell(0,-1.96,.22*s,1.48,1.54,.69,hide);
        tube([0,-.54,0],[0,.64,0],.43,brass);
        m.box(0,.68,0,.52,.24,.46,wood);
        break;
      case 'knife':
        tube([-1.32,0,0],[1.27,0,0],.38,hide); band(-1.29,.42,brass);
        m.box(1.31,0,0,.15,.94,.31,brass);
        loft(m,[[1.45,0,.59,.17],[4.64,0,.57,.13],[6.36,.47,.021,.02]],steel,6);
        tube([1.43,-.52,0],[4.64,-.52,0],.11,edge);
        tube([4.64,-.52,0],[6.36,.47,0],.11,edge,.01);
        break;
      case 'dynamite':
        tube([0,-1.99,0],[0,2.12,0],.69,C('#c83320'),.69,12);
        for (const y of [-1.53,1.56]) tube([0,y,0],[0,y+.36,0],.73,black);
        disc(0,2.12,0,.7,.14,rope); disc(0,-2,0,.7,.09,hide);
        rail([[0,2.13,0],[.23,2.81,0],[1.1,3.17,0]],.13,black);
        if (lit) m.ell(1.11,3.2,0,.32,.35,.32,C('#ffb33a'),{nu:7,nv:5});
        break;
      case 'molotov': {   // bezi yanan şişe (js/firetools.js)
        const glass=C('#3f6b3c'), dark=C('#2c4d2b');
        tube([0,-2.35,0],[0,.75,0],.86,glass,.86,12); disc(0,-2.35,0,.86,.12,dark); tube([0,-2.2,0],[0,-.35,0],.89,C('#b98a34'),.89,12); tube([0,-1.7,0],[0,-.55,0],.915,C('#e8dcba'),.915,12);
        tube([0,.75,0],[0,1.6,0],.86,glass,.36,12); tube([0,1.6,0],[0,2.6,0],.36,glass,.34,10); tube([0,2.35,0],[0,2.62,0],.46,dark,.46,10);
        rail([[0,2.5,0],[.12,3.05,.05],[.36,3.5,-.05]],.26,C('#efe6d0')); tube([.36,3.5,-.05],[.55,3.8,0],.26,lit?C('#4a3a30'):C('#e6dcc4'),.12);
        break;
      }
      case 'torch':
        tube([0,-3.2,0],[0,6.2,0],.42,C('#7a4c2a'),.36,8); for (const y of [-2.7,-1.9,-1.1]) tube([0,y,0],[0,y+.3,0],.47,hide);
        tube([0,5.6,0],[0,8.6,0],.86,C(lit?'#33261e':'#d8c9a2'),1.02,10); disc(0,8.6,0,1.02,.34,C(lit?'#221913':'#cdbd94')); for (const y of [6.1,7.1,8.0]) tube([0,y,0],[0,y+.22,0],1.0,C(lit?'#1f1712':'#a8946a'),1.03,10);
        break;
      case 'lighter': {
        m.box(0,.2,0,.62,1.0,.34,steel); m.box(-.08,1.42,0,.34,.3,.26,iron); if (lit) m.box(-.98,1.5,0,.28,.62,.34,steel); else m.box(0,1.55,0,.62,.36,.35,steel); m.box(.02,.2,.35,.3,.26,.03,brass);
        break;
      }
      case 'matches':
        if (lit) { tube([0,-.9,0],[0,1.5,0],.1,C('#e9d9b2'),.1,6); m.ell(0,1.55,0,.17,.24,.17,C('#3a1712'),{nu:7,nv:5}); }
        else { m.box(0,0,0,.95,.36,.6,C('#b03a28')); m.box(0,0,.61,.95,.3,.02,C('#3a2418')); m.box(0,.37,0,.6,.02,.34,C('#efe6d0')); }
        break;
      case 'lasso':
        for (const z of [-.29,.29]) {
          const loop=[];
          for (let i=0;i<=20;i++) {
            const a=i*Math.PI/10;
            loop.push([2.78*Math.sin(a),3.02*(Math.cos(a)-1),z]);
          }
          rail(loop,.24,rope);
        }
        rail([[1,-.16,0],[2.72,-3.78,0],[1.76,-7.05,0]],.2,rope);
        m.box(.66,-.27,0,.58,.46,.6,hide);
        break;
      case 'bow':
        tube([0,-1.68,0],[0,1.68,0],.44,hide);
        for (const s of [-1,1]) {
          rail([[0,s*1.52,0],[.17,s*3.67,0],[-.56,s*6.6,0],[-2.24,s*8.64,0],[-2.04,s*9.15,0]],.29,wood);
          tube([0,s*1.43,0],[0,s*1.91,0],.43,brass);
          m.set({bone:s<0?1:2});
          tube([0,0,0],[1,0,0],.075,edge,.075,5);
          m.set({bone:0});
        }
        if (arrow) {
          m.set({bone:3});
          tube([0,0,0],[9.4,0,0],.13,rope);
          tube([8.85,0,0],[10.02,0,0],.39,steel,.01);
          m.box(.75,0,0,.73,.31,.07,edge);
        }
        break;
      case 'hammer':   // demirci çekici (js/factory3d.js)
        tube([-1.6,0,0],[6.2,0,0],.36,wood,.3); band(-1.5,.4,hide); m.box(6.1,0,0,.95,1.9,.95,iron); m.box(6.1,2,0,1.05,.2,1.05,steel); m.box(6.1,-2,0,1.05,.2,1.05,steel); break;
      case 'oilcan':   // ince ağızlı yağdanlık
        tube([0,-2.4,0],[0,.2,0],1.7,brass,.55,14); tube([0,.2,0],[3.6,2.2,0],.24,brass,.12); rail([[-1.2,-1.8,0],[-2.3,-1,0],[-1.6,.1,0],[-.4,.2,0]],.18,brass); break;
      default: throw new Error('Eksik elde taşıma modeli: '+id);
    }
    return m;
  }

  // Sabit tutuşlar bir kez çözülür. Yürüyüşün adım ve gövde salınımı korunur.
  const grips = {
    side: [[2.71,11.15,6.37]],
    torch: [[5.6,13.4,7.6]], strikeR: [[4.6,12.9,3.4]], flick: [[4.9,13.8,4.4]],
    away: [[3.61,11.86,7.08]],
    lampR: [[5.42,16.55,7.55]],
    lampL: [null,[5.42,16.55,-7.55]],
    rifle: [[1.8,10.88,6.77]],
    pan: [[3.88,12.25,6.15]],
    bow: [null,[3.34,12.43,-6.87]],
    drawn: [[2.32,17.6,.53],[7.13,17.24,-1.2]],
    glance: [[4.15,19.83,1.01],[4.15,19.83,-1.16]],
    rod: [[3.68,12.75,5.78]],
    mine: [[4.75,10.4,1.43],[3.46,9.86,-.66]],
    lift: [[3.88,16.43,1.84],[3.03,15.27,-.37]],
    sift: [[4.41,11.56,2.83],[4.53,11.42,-2.89]],
  };
  const solved = {};
  function grip(pose, name, amount) {
    let target = solved[name];
    if (!target) {
      const [r,l] = grips[name];
      target = solved[name] = {};
      if (r) reach(target,1,r);
      if (l) reach(target,-1,l);
    }
    for (let i=4;i<=7;i++) {
      const to=target[i];
      if (!to) continue;
      const a=pose[i] || [0,0,0];
      pose[i]=[a[0]+(to[0]-a[0])*amount,a[1]+(to[1]-a[1])*amount,a[2]+(to[2]-a[2])*amount];
    }
  }

  const LAMP_GLASS = [0,-3.8,0];

  // Fener açma kısayolu kuşanılan silahı değiştirmez. İki el de doluyken
  // kemere as, tek elle kullanılan eşyanın yanında sol eli kullan.
  function lanternGrip(pose, held, busy, moving, crouch) {
    if (busy || (held && WEAPONS[held]?.kind !== 'pistol' && held !== 'knife' && held !== 'dynamite' && held !== 'molotov')) return 'belt';
    const left = !!held;
    grip(pose, left ? 'lampL' : 'lampR', .98 - Math.min(moving,1)*.10);
    pose[left ? 4 : 6][2] += crouch * .44;
    return left ? 'left' : 'right';
  }

  // İki eksenli sönümlü sarkaç. İtkiyi kamera hareketinden değil, dünya
  // uzayında tutamağın hız değişiminden al. Sabit hızda açı sıfıra döner.
  function lanternFrame(motion, mount, at, ang, scale, t, timeScale) {
    let q = motion.lamp;
    const dt = q ? (t - q.t) * timeScale : 0;
    const dx = q ? at[0]-q.x : 0, dz = q ? at[2]-q.z : 0;
    if (!q || q.mount !== mount || t < q.t || t-q.t > .2 || dx*dx+dz*dz > 24*24) {
      q = motion.lamp = {mount, t, x:at[0], z:at[2], vx:0, vz:0, ax:0, az:0, wx:0, wz:0};
    } else if (dt > 0) {
      // Çizimdeki küçük konum sıçramalarını süz. Ani duruş ve dönüşte
      // açısal hızı koru, düşük kare hızında küçük zaman adımlarıyla çöz.
      const follow = 1-Math.exp(-dt*21);
      const dvx = (dx/dt-q.vx)*follow, dvz = (dz/dt-q.vz)*follow;
      q.vx += dvx; q.vz += dvz;
      q.x = at[0]; q.z = at[2]; q.t = t;
      const belt = mount === 'belt', limit = belt ? .18 : .55;
      const impulse = (belt ? .024 : .072)/scale;
      const steps = Math.ceil(dt*120), h = dt/steps;
      for (let i=0; i<steps; i++) {
        q.wx -= (64*q.ax + 4.6*q.wx)*h + dvx*impulse/steps;
        q.wz -= (64*q.az + 4.6*q.wz)*h + dvz*impulse/steps;
        q.ax += q.wx*h; q.az += q.wz*h;
        const tilt = Math.hypot(q.ax,q.az);
        if (tilt > limit) {
          const nx = q.ax/tilt, nz = q.az/tilt;
          const outward = Math.max(0, q.wx*nx+q.wz*nz);
          q.ax = nx*limit; q.az = nz*limit;
          q.wx -= nx*outward; q.wz -= nz*outward;
        }
      }
    }
    const swing = M4.mul(M4.rotZ(q.ax),M4.rotX(-q.az));
    const rot = M4.mul(swing,M4.rotY(-ang + (mount === 'left' ? .42 : -.42)));
    return M4.mul(M4.translate(...at), scale === 1 ? rot : M4.mul(rot,M4.scale(scale,scale,scale)));
  }

  function equipmentPose(pose, id, st, player, work, moving, t) {
    const gun = WEAPONS[id]?.kind;
    const gait = Math.sin(t*2.6)*.022;
    let pitch = .08, yaw = -.65, roll = 0;
    if (gun === 'long' || gun === 'pistol') {
      grip(pose, gun === 'long' ? 'rifle' : 'side', .94-.14*moving);
      return;
    }
    if (id === 'bow') {
      const ready = st.aim || player.draw_ > 0;
      grip(pose, ready?'drawn':'bow',1);
      // Çekişte sağ dirsek geriye gelir. Yay sol elde kalır.
      if (ready) pose[7][2] += (player.draw_-.5)*.42;
      return {yaw:ready?0:.22, pitch:0, roll:ready?-.08:.39, ready};
    }
    if (id === 'binoculars' && G.binoc) {
      grip(pose,'glance',1);
      return {yaw:0,pitch:0,roll:0};
    }
    if (work && id === 'gold_pan') {
      grip(pose,'sift',1);
      return {yaw:Math.PI/2, pitch:.12*Math.sin(t*9),roll:.2*Math.cos(t*9)};
    }
    if (work && (id === 'pickaxe' || id === 'shovel')) {
      const u=(1-Math.cos(UI.workT*Math.PI*(id==='pickaxe'?3.7:2.6)))*.5;
      grip(pose,'mine',1); grip(pose,'lift',u);
      return {yaw:-.14, pitch:id==='pickaxe'?-.67+1.82*u:-.68+.59*u,roll:0};
    }
    if ((st.aim || st.swing) && (id==='knife' || id==='dynamite' || id==='molotov' || id==='torch')) {
      if (id==='torch') { const s=st.swing||0; return {yaw:0,pitch:st.swing?.55*s-1.45*(1-s):-.35,roll:0}; }   // omuz arkasından öne iner
      return {yaw:0,pitch:id==='knife'?.54-(st.swing||0)*.84:-.46,roll:0};
    }
    if ((id==='torch' || id==='molotov') && player.lightA) { grip(pose,'strikeR',1); return {yaw:.95,pitch:id==='torch'?-.5:-.3,roll:0}; }   // öbür eldeki alevle yakılır
    if ((id==='lighter' || id==='matches') && !work && player.flick>0) { grip(pose,'flick',1); return {yaw:-.3,pitch:.05,roll:0}; }
    let name = 'side';
    switch (id) {
      case 'fishing_rod': name='rod'; pitch=.93; yaw=-.53; break;
      case 'pickaxe': case 'axe': pitch=-.35; yaw=-.76; roll=.48; break;
      case 'shovel': pitch=-.24; yaw=-.7; roll=-.46; break;
      case 'gold_pan': name='pan'; pitch=-.07; yaw=-.82; roll=-.28; break;
      case 'bedroll': name='away'; yaw=1.32; break;
      case 'stakes': name='away'; pitch=.34; break;
      case 'lasso': name='away'; pitch=0; yaw=-.6; break;
      case 'knife': pitch=.25; yaw=-.76; break;
      case 'torch': name='torch'; pitch=-.5; yaw=-.45; roll=.12; break;
      case 'lockpick': case 'dynamite': case 'molotov': case 'lighter': case 'matches': case 'canteen': case 'horse_brush': name='away'; break;
      case 'harmonica': name='away'; yaw=2.75; break;
      case 'binoculars': name='away'; yaw=-1.51; break;
    }
    grip(pose,name,.94-.14*moving);
    return {yaw,pitch:pitch+gait,roll};
  }

  // Birim +X eksenini iki nokta arasına yerleştir. Kirişin uçları yaydan,
  // ortası çekişte sağ avuçtan, bırakılınca yayın doğal açıklığından gelir.
  function bowBones(bones, base, right, ready, arrow) {
    const nock = ready ? right : M4.xform(base,[-2.04,0,0]);
    function span(i, a, b, stretch) {
      const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2];
      const rot=M4.mul(M4.rotY(-Math.atan2(z,x)), M4.rotZ(Math.atan2(y,Math.hypot(x,z))));
      const frame=M4.mul(M4.translate(...a),rot);
      bones.set(stretch?M4.mul(frame,M4.scale(Math.hypot(x,y,z),1,1)):frame,16*i);
    }
    for (const s of [-1,1]) span(s<0?1:2,nock,M4.xform(base,[-2.04,s*9.15,0]),true);
    if (arrow) span(3,nock,M4.xform(base,[0,.53,.2]),false);
  }
  Object.assign(D3,{buildEquipment,equipmentPose,bowBones,LAMP_GLASS,lanternGrip,lanternFrame});
})();
