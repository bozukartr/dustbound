'use strict';

/* Frontier's End — ana menünün canlı sahnesi: alacakaranlıkta kasabaya bakan kamp.
   Referans kadrajı 1088 × 612. Tek zaman kaynağı menü döngüsü: her periyodik hareket 24 saniyede tam tur
   sayısı kadar döner, kıvılcımlar ömürlerinin iki ucunda söner, tren ve otomobil döngünün başında da sonunda
   da kadrajın dışındadır. Kasaba oyuncunun son hayatına göre kurulur (setLife): dükkânı varsa ana caddede
   kendi tabelası asılıdır, işletme sayısı arttıkça boş arsalar dolar. */
class MenuCamp {
  static PERIOD = 24;
  static BASE = 358;    // kasabanın zemini
  static RAIL = 402;    // rayın üstü
  static TOWN = 27;     // kasabanın kadrajdaki yeri (menü plakasının sağında kalsın)

  constructor(canvas) {
    this.canvas = canvas;
    this.c = canvas.getContext('2d');
    this.time = 0;
    this.back = document.createElement('canvas');
    this.life = { biz: 0, name: '' };
    this.lamps = [];     // titreyen pencereler: [x, y, w, h, tohum]
    this.stacks = [];    // bacalar: [x, y]
    let seed = 1890;
    const rand = () => (seed = Math.imul(1664525,seed)+1013904223 >>> 0) / 4294967296;
    this.noise = Array.from({length:4096},rand);
    // tabelalar süslü yazıyla: yazı tipi sonradan gelirse uzak plan bir kez daha çizilir
    if (document.fonts && document.fonts.load && !document.fonts.check('10px Rye')) document.fonts.load('10px Rye').then(()=>{ this.scale=0; },()=>{});
  }

  /* Son hayatın özeti (G.saveInfo) ya da null */
  setLife(info) {
    const biz=info && info.biz || 0, name=biz ? String(info.name || '').trim().split(/\s+/).pop().toLocaleUpperCase('en').slice(0,12) : '';
    if (biz===this.life.biz && name===this.life.name) return;
    this.life={biz,name};
    this.scale=0;
  }

  poly(fill,x,y,...points) {
    const c=this.c;
    c.fillStyle=fill;
    c.beginPath(); c.moveTo(x,y);
    for (let i=0;i<points.length;i+=2) c.lineTo(points[i],points[i+1]);
    c.closePath(); c.fill();
  }
  line(color,w,x,y,...points) {
    const c=this.c;
    c.strokeStyle=color; c.lineWidth=w;
    c.beginPath(); c.moveTo(x,y);
    for (let i=0;i<points.length;i+=2) c.lineTo(points[i],points[i+1]);
    c.stroke();
  }
  oval(color,x,y,w,h) {
    const c=this.c;
    c.fillStyle=color; c.beginPath(); c.ellipse(x,y,w,h,0,0,Math.PI*2); c.fill();
  }
  halo(color,x,y,w,h,a) {
    const c=this.c;
    c.save(); c.translate(x,y); c.scale(w,h); c.globalAlpha*=a;
    const g=c.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0,color); g.addColorStop(1,color+'00');
    c.fillStyle=g; c.fillRect(-1,-1,2,2); c.restore();
  }
  grad(x,y,u,v,...colors) {
    const g=this.c.createLinearGradient(x,y,u,v);
    colors.forEach((col,i)=>g.addColorStop(i/(colors.length-1),col));
    return g;
  }
  pivot(x,y,angle) {
    const c=this.c;
    c.save(); c.translate(x,y); c.rotate(angle); c.translate(-x,-y);
  }

  /* ---------------- Kasaba ---------------- */
  /* Bir yapı: sahte cephe (parapet), tabela, üst pencereler, veranda, vitrinler. Pencere ışıkları titreme için saklanır. */
  house(x,w,h,o) {
    const c=this.c, p=this.poly.bind(this), l=this.line.bind(this), B=MenuCamp.BASE, y=B-h, tone=o.tone || ['#3a2a3c','#5a3a38'];
    const lit=(X,Y,W,H,on)=>{
      p('#120d18',X-.8,Y-.8,X+W+.8,Y-.8,X+W+.8,Y+H+.8,X-.8,Y+H+.8);
      if(!on){ p('#2b2a44',X,Y,X+W,Y,X+W,Y+H,X,Y+H); return; }
      p(this.grad(0,Y,0,Y+H,'#ffd98a','#ff9f45'),X,Y,X+W,Y,X+W,Y+H,X,Y+H);
      l('#3a2018',.7,X+W/2,Y,X+W/2,Y+H); l('#3a2018',.7,X,Y+H*.48,X+W,Y+H*.48);
      this.lamps.push([X,Y,W,H,this.lamps.length]);
    };
    if(o.chimney){ const q=x+w*o.chimney; p('#1c1422',q-3,y-9,q+3,y-9,q+3,y+4,q-3,y+4); p('#7a4238',q-3,y-9,q-1.4,y-9,q-1.4,y+4,q-3,y+4); this.stacks.push([q,y-10]); }
    const wall=this.grad(0,y,0,B,tone[0],tone[1]);
    if(o.roof==='gable') {
      p('#1f1727',x-3,y+2,x+w/2,y-w*.36,x+w+3,y+2);
      l('#8a4e44',1.1,x-3,y+2,x+w/2,y-w*.36,x+w+3,y+2);
      p(wall,x,y+1,x+w,y+1,x+w,B,x,B);
      p(wall,x+2,y+2,x+w/2,y-w*.3,x+w-2,y+2);
    } else {
      p(wall,x,y,x+w,y,x+w,B,x,B);
      const e=w*.2, u=o.roof==='step' ? 7 : 0;
      if(u) p(tone[0],x+e,y+1,x+e,y-u,x+w-e,y-u,x+w-e,y+1);
      if(o.roof==='arch') { c.fillStyle=tone[0]; c.beginPath(); c.ellipse(x+w/2,y+1,w*.3,9,0,Math.PI,0); c.fill(); l('#b56a4e',1,x+w*.2,y+1); c.strokeStyle='#a8614a'; c.lineWidth=1; c.beginPath(); c.ellipse(x+w/2,y+1,w*.3,9,0,Math.PI,0); c.stroke(); }
      p('#150f1b',x-2,y-1,x+w+2,y-1,x+w+2,y+1.8,x-2,y+1.8);
      l('#a8614a',.9,x-2,y-1.2,x+w+2,y-1.2);
      if(u) l('#a8614a',.9,x+e,y-1,x+e,y-u,x+w-e,y-u,x+w-e,y-1);
    }
    // kaplama tahtaları
    c.globalAlpha=.16; for(let q=y+5;q<B-2;q+=3) l('#0b0810',.6,x,q,x+w,q); c.globalAlpha=1;
    p('#00000033',x+w-3,y,x+w,y,x+w,B,x+w-3,B);
    let q=y+4;
    if(o.sign) {
      const sh=o.big ? 12 : 9.5;
      p('#120c14',x+2.5,q-1,x+w-2.5,q-1,x+w-2.5,q+sh+1,x+2.5,q+sh+1);
      p(o.big ? this.grad(0,q,0,q+sh,'#8e2a1b','#5f160d') : '#3d2417',x+3.5,q,x+w-3.5,q,x+w-3.5,q+sh,x+3.5,q+sh);
      l(o.big ? '#f0c878' : '#b98a4c',.7,x+3.5,q,x+w-3.5,q,x+w-3.5,q+sh,x+3.5,q+sh,x+3.5,q);
      c.fillStyle=o.big ? '#ffe9b8' : '#f0cf92'; c.textAlign='center'; c.textBaseline='middle';
      c.font=(o.big ? 8 : 6.6)+"px Rye, 'IM Fell English SC', serif";
      c.fillText(o.sign,x+w/2,q+sh/2+.4,w-10);
      q+=sh+4;
    }
    const porch=o.porch ? B-22 : B;
    for(let row=0,wy=q;row<(o.rows===undefined ? 1 : o.rows) && wy+10<porch-2;row++,wy+=15)
      for(let i=0,n=o.cols || 3;i<n;i++) lit(x+w*(i+.5)/n-2.6,wy,5.2,9,((i*7+row*3+(o.seed||0))%5)>1);
    if(o.barn) {
      p('#120d16',x+w*.24,B,x+w*.24,B-25,x+w*.76,B-25,x+w*.76,B);
      p(this.grad(0,B-24,0,B,'#e08a3c','#a34a1e'),x+w*.3,B,x+w*.3,B-22,x+w*.7,B-22,x+w*.7,B);
      l('#2a1712',1.4,x+w*.3,B-22,x+w*.7,B); l('#2a1712',1.4,x+w*.7,B-22,x+w*.3,B);
      this.lamps.push([x+w*.3,B-22,w*.4,22,this.lamps.length]);
    } else {
      const g=w*.3;
      lit(x+4,B-15,g-3,10,o.dark ? 0 : 1); lit(x+w-g-1,B-15,g-3,10,o.dark ? 0 : 1);
      lit(x+w/2-3.6,B-16,7.2,15,1);
    }
    if(o.porch) {
      p('#0f0b14',x-4,B-18,x,B-24,x+w,B-24,x+w+4,B-18,x+w+4,B-16.4,x-4,B-16.4);
      l('#9c5a42',1,x-4,B-18,x,B-24,x+w,B-24,x+w+4,B-18);
      for(let i=0,n=Math.round(w/15);i<=n;i++){ const X=x-2+(w+4)*i/n; l('#140e16',1.7,X,B-17,X,B+1); l('#7d4634',.5,X-.8,B-17,X-.8,B+1); }
      l('#6a3b2c',.8,x-3,B-6,x+w*.3,B-6); l('#6a3b2c',.8,x+w*.7,B-6,x+w+3,B-6);
    }
    p('#2a1b20',x-5,B-.5,x+w+5,B-.5,x+w+5,B+2.4,x-5,B+2.4);
    l('#9a5a3a',.7,x-5,B-.6,x+w+5,B-.6);
    this.halo('#ff9a3c',x+w/2,B+5,w*.62,9,.42);
  }
  town() {
    const p=this.poly.bind(this), l=this.line.bind(this), c=this.c, B=MenuCamp.BASE, L=this.life;
    this.lamps.length=0; this.stacks.length=0;
    c.save(); c.translate(MenuCamp.TOWN,0);
    this.halo('#ff9a4a',470,B-14,330,62,.34);
    // arka sıra: rüzgâr gülünün kulesi, su kulesi, uzak çatılar
    for(const [x,w,h] of [[222,30,22],[356,34,58],[474,30,46],[602,26,34],[716,30,24],[752,24,18]]) { p('#1b1526',x,B,x,B-h,x+w/2,B-h-9,x+w,B-h,x+w,B); l('#6d4048',.7,x,B-h,x+w/2,B-h-9,x+w,B-h); }
    l('#241a2a',2.2,424,B,430,B-84,436,B); l('#5d3a40',.8,424,B,430,B-84,436,B); for(let i=1;i<6;i++) l('#3a2834',.8,424.8+i,B-i*14,435.2-i,B-i*14);
    for(const X of [614,622,630,638]) l('#1a1320',1.8,X,B,X+(626-X)*.25,B-46);
    l('#4a2f36',.8,614,B-10,638,B-30); l('#4a2f36',.8,638,B-10,614,B-30);
    p(this.grad(612,0,640,0,'#7c4638','#3b2530','#1f1724'),612,B-46,612,B-68,640,B-68,640,B-46);
    p('#1a1220',609,B-68,626,B-79,643,B-68); l('#a8614a',.9,609,B-68,626,B-79); l('#17101a',.9,612,B-52,640,B-52); l('#17101a',.9,612,B-62,640,B-62);
    // ana cadde
    const T=(a,b)=>[a,b];
    this.house(240,52,40,{ roof:'gable', barn:1, rows:1, cols:1, tone:T('#4a2430','#6b3328'), seed:2 });
    this.house(300,40,46,{ roof:'step', porch:1, sign:'SHERIFF', cols:2, tone:T('#31293f','#54403f') });
    this.house(346,46,70,{ roof:'flat', porch:1, sign:'HOTEL', rows:2, cols:3, tone:T('#38294a','#5a3b46'), chimney:.8, seed:1 });
    this.house(398,36,48,{ roof:'arch', sign:'BANK', cols:2, tone:T('#3c3a50','#6a5a56') });
    this.house(440,48,58,{ roof:'step', porch:1, sign:'SALOON', cols:3, tone:T('#4c2a34','#7c4430'), chimney:.16 });
    // oyuncunun köşesi: işletmesi yoksa satılık boş dükkân, varsa kendi tabelası
    if(L.biz) this.house(495,64,68,{ roof:'step', porch:1, big:1, sign:L.name ? L.name+' & CO.' : 'TRADING CO.', cols:4, tone:T('#33404a','#6e5444'), chimney:.84, seed:3 });
    else this.house(500,52,46,{ roof:'flat', porch:1, sign:'FOR SALE', cols:3, dark:1, tone:T('#33283a','#4d3936') });
    this.house(566,44,50,{ roof:'arch', porch:1, sign:'GENERAL', cols:3, tone:T('#2f3a44','#5c4a42') });
    // kilise
    p(this.grad(0,B-40,0,B,'#5d5468','#8a6a62'),648,B,648,B-28,665,B-42,682,B-28,682,B); l('#c9907a',1,646,B-27,665,B-43,684,B-27);
    p(this.grad(0,B-74,0,B,'#5d5468','#93705f'),659,B,659,B-62,671,B-62,671,B); p('#241a2c',657,B-62,665,B-92,673,B-62); l('#b9806a',.9,657,B-62,665,B-92,673,B-62);
    l('#e0b48a',1.1,665,B-101,665,B-91); l('#e0b48a',1.1,662,B-98,668,B-98);
    p('#ffcf7c',662.6,B-50,662.6,B-55,665,B-58,667.4,B-55,667.4,B-50); this.lamps.push([662.6,B-57,4.8,7,3]);
    p('#ffb45c',661.5,B,661.5,B-12,665,B-15,668.5,B-12,668.5,B);
    // işletme çoğaldıkça caddenin ucu dolar
    if(L.biz>1) this.house(700,40,38,{ roof:'step', porch:1, sign:'WAREHOUSE', cols:2, tone:T('#3a2f3c','#6a4a3c'), seed:1 });
    if(L.biz>3) this.house(750,42,48,{ roof:'flat', porch:1, sign:'EMPORIUM', cols:3, tone:T('#46304a','#704a4a'), seed:2 });
    // cadde fenerleri, fıçılar, çitler
    for(const X of [236,343,436,491,562,614,690]) { l('#0e0a12',1.5,X,B+3,X,B-17); this.oval('#ffe3a0',X,B-18.5,1.7,2.3); this.halo('#ffb14e',X,B-18,13,13,.7); }
    for(const [X,n] of [[296,2],[395,1],[489,2],[612,2],[560,1]]) for(let i=0;i<n;i++){ p('#4a2a1e',X+i*5,B+2,X+i*5,B-5,X+4+i*5,B-5,X+4+i*5,B+2); l('#8f5232',.6,X+i*5,B-3,X+4+i*5,B-3); }
    c.restore();
  }

  // Ekran boyutu değişmedikçe uzak plan (gök, dağlar, kasaba, nehir, ray) yeniden çizilmez.
  landscape() {
    const screen=this.c, b=this.back;
    const s=this.scale, left=this.left, top=this.top, B=MenuCamp.BASE, R=MenuCamp.RAIL;
    b.width=this.canvas.width; b.height=this.canvas.height;
    const c=this.c=b.getContext('2d');
    c.setTransform(s,0,0,s,-left*s,-top*s);
    const p=this.poly.bind(this), l=this.line.bind(this), n=this.noise;
    let j=0;
    const r=()=>n[j++ & 4095];
    // alacakaranlık: tepede gece, ufukta batan günün son kızılı
    const sky=c.createLinearGradient(0,-40,0,342);
    for(const [k,col] of [[0,'#050817'],[.3,'#0d1734'],[.55,'#26305a'],[.74,'#5a4168'],[.87,'#a8584f'],[.95,'#dd8248'],[1,'#f0a55c']]) sky.addColorStop(k,col);
    c.fillStyle=sky;
    c.fillRect(left,top,b.width/s+1,b.height/s+1);
    this.halo('#ff9c55',560,330,430,120,.5);
    this.halo('#e9c8a0',806,96,86,84,.2);
    // hilal: iki yayın arası
    c.fillStyle='#ffe9b8'; c.beginPath(); c.arc(806,96,11,-1.46,2.483); c.arc(801.2,93.3,10.2,1.964,-.94,true); c.closePath(); c.fill();
    for (let i=0;i<1700;i++) {
      const y=top+r()*(262-top), x=i<800?left+r()*b.width/s:236+y*1.19+(r()+r()+r()-1.5)*125;
      c.globalAlpha=r()*(i<800 ? .85 : .34)*Math.min(1,Math.max(0,(268-y)/130));
      c.fillStyle=i%4?'#ccdffd':'#ffe8b1';
      const a=.2+r()**5*1.26;
      c.fillRect(x,y,a,a);
    }
    c.globalAlpha=1;
    // ufuk bulutları: altları kızıl
    for(const [x,y,w,a] of [[330,246,250,.5],[620,262,300,.55],[860,238,260,.4],[90,266,230,.4]]) {
      c.save(); c.translate(x,y); c.scale(w/200,1); c.globalAlpha=a;
      p('#3b3158',0,3,40,-1,70,-6,112,-7,150,-3,200,1,150,4,90,5); p('#f08a52',20,3,70,.6,120,.4,176,2,120,4.6,70,5);
      c.restore();
    }
    for (let i=0;i<3;i++) {
      const y=288+i*17;
      const ridge=[left-1,390];
      for (let x=left-1;x<1500;x+=8+r()*19)
        ridge.push(x,y+Math.sin(x*.021+i*2)*8+r()*6+Math.sin(x*.006+i*6)*12);
      p(['#6d4662','#4d3557','#34284a'][i],...ridge,1500,395);
    }
    for (const [x,y,w,h] of [[50,318,104,104],[226,318,39,56],[300,322,52,74],[454,316,29,52],[730,318,66,84],[846,318,48,46],[955,326,80,84]]) {
      c.save(); c.translate(x,y); c.scale(w/60,h/70);
      p('#4a2f4d',-43,9,-31,-2,-10,-8,1,-31,4,-67,37,-70,41,-63,52,-62,56,-24,67,-11,94,6);
      p('#b0604e',56,-24,52,-62,45,-62,47,-26,54,-10,67,-11);
      p('#7a4250',13,-31,17,-69,30,-69,29,-34);
      p('#332442',1,-31,4,-67,12,-68,9,-29,-7,-9);
      c.restore();
    }
    p('#241d36',left,322,240,332,470,330,700,330,980,322,1320,314,1500,460,left,460);
    this.town();
    // cadde ve kıyı
    p(this.grad(0,B+2,0,376,'#5a3630','#2a1d2c'),left,B+2,1500,B+2,1500,384,left,384);
    this.halo('#ff9d46',470,B+5,300,10,.55);
    c.globalAlpha=.5; for(let i=0;i<60;i++) { const x=230+r()*520; l('#1a1118',.7,x,B+5+r()*7,x+6+r()*22,B+5+r()*7); } c.globalAlpha=1;
    // nehir: gökyüzünü ve kasabanın ışıklarını yansıtır
    p(this.grad(0,371,0,396,'#b2654e','#584367','#1d2140'),left,373,180,371,420,374,600,371,700,374,760,380,700,390,560,396,300,394,left,397);
    for(const [x,,w] of this.lamps) { c.globalAlpha=.1; this.halo('#ffb75e',x+MenuCamp.TOWN+w/2,382,w*.7+1,10,1); }
    c.globalAlpha=.34; for(let i=0;i<120;i++) { const x=left+r()*(760-left),y=373+r()*20; l(i%3 ? '#1d1a35' : '#f0a868',.6,x,y,x+4+r()*22,y); } c.globalAlpha=1;
    // demiryolu seti, traversler, telgraf direkleri
    p('#14101d',left,398,240,R-1,800,R-1,1500,R-4,1500,500,left,500);
    p('#2c1d26',left,R-1,1500,R-1,1500,R+4,left,R+4);
    for(let x=left-(left%7);x<1100;x+=7) p('#1b1219',x,R,x+4,R,x+4.4,R+2.6,x-.4,R+2.6);
    l('#c98358',.8,left,R-.4,1500,R-.4);
    for(let x=112;x<1000;x+=118) {
      l('#120c16',2.2,x,R+2,x,R-54); l('#120c16',1.6,x-8,R-49,x+8,R-49); l('#a05c48',.5,x-1.2,R,x-1.2,R-54);
      for(const [d,e] of [[-7,-51],[7,-51]]) { c.strokeStyle='#1a1220'; c.lineWidth=.55; c.beginPath(); c.moveTo(x+d,R+e); c.quadraticCurveTo(x+d+59,R+e+9,x+d+118,R+e); c.stroke(); }
    }
    for(let i=0;i<220;i++){
      const x=left+r()*1130,y=424+16*Math.sin(x*.004+1.1)+r()*18,h=Math.min(5+r()**4*40,y-R-5);
      p('#0b0a15',x-4,y,x,y-h,x+6,y);
    }
    p(this.grad(0,396,0,603,'#1b1424','#40221e','#110f19','#070810'),left,440,300,443,561,430,707,416,954,404,1500,404,1500,1700,left,1700);
    p('#48211f',315,466,574,438,688,450,835,437,1064,453,653,490);
    p('#25141b',106,487,475,470,671,495,1152,464,1165,528,533,551);
    this.halo('#bb521c',816,490,360,87,.82);
    this.halo('#ff9331',816,490,215,45,.88);
    for(let i=0;i<700;i++) {
      const x=230+r()*916,y=432+r()*152;
      c.fillStyle=i%3?'#10091844':'#fba25538'; c.fillRect(x,y,1+r()**4*12,.5+r());
    }
    this.c=screen;
  }

  sky(t) {
    const c=this.c, n=this.noise;
    for(let i=0;i<56;i++){
      const x=n[4*i]*1088,y=n[4*i+1]*200;
      const a=(.56+.44*Math.sin(t*(3+i%7)+i*11))*Math.min(1,(230-y)/110);
      c.fillStyle='rgba(222,236,255,'+a+')'; c.fillRect(x,y,1.45,1.45);
      if(i%8===0) this.halo('#99baff',x,y,5,5,a*.45);
    }
    // kayan yıldız: döngüde bir kez
    const u=(t/(Math.PI*2)-.62)/.028;
    if(u>0&&u<1) { const x=560+u*150,y=70+u*46; c.globalAlpha=Math.sin(u*Math.PI); this.line('#fff2d8',1.1,x-34,y-10.4,x,y); this.halo('#fff2d8',x,y,5,5,.8); c.globalAlpha=1; }
    for(const [x,y,w] of [[782,179,274],[280,190,171],[29,132,260]]) {
      c.save(); c.translate(x+Math.cos(t)*23,y); c.scale(w/200,1);
      this.poly('#7888ab18',0,6,49,2,67,-4,91,-4,104,-11,157,-14,132,-7,200,-6,154,1,103,1,85,5);
      c.restore();
    }
  }

  /* Kasabanın hareketi: titreyen pencereler, baca dumanı, dönen rüzgâr gülü, kaldırımda yürüyenler, nehir pırıltısı */
  street(t) {
    const c=this.c, n=this.noise, l=this.line.bind(this), B=MenuCamp.BASE;
    c.save(); c.translate(MenuCamp.TOWN,0);
    for(const [x,y,w,h,k] of this.lamps) {
      const f=.5+.5*Math.sin(t*(17+k%11)+k*3.1);
      c.globalAlpha=.16*f; c.fillStyle='#fff3c8'; c.fillRect(x,y,w,h);
      if(k%3===0) { c.globalAlpha=1; this.halo('#ff9d3f',x+w/2,y+h/2,w*1.5+3,h+3,.1+.08*f); }
    }
    c.globalAlpha=1;
    this.stacks.forEach(([x,y],k)=>{
      for(let i=0;i<7;i++) { const u=(t*7/(Math.PI*2)+i/7+n[k])%1; this.halo('#8d7a92',x+u*u*26+2*Math.sin(u*7+k),y-u*34,2+u*9,2+u*8,.34*Math.sin(Math.PI*Math.min(1,u*1.1))*(1-u*.4)); }
    });
    // rüzgâr gülü
    c.save(); c.translate(430,B-85); this.oval('#120c18',0,0,1.6,1.6); c.rotate(t*9);
    for(let i=0;i<10;i++) { c.rotate(Math.PI/5); this.poly(i%2 ? '#6b4450' : '#8d5a56',-.7,-2,-2.3,-13,2.3,-13,.7,-2); }
    c.restore(); l('#3a2834',1.2,430,B-85,444,B-86); this.poly('#7c4a48',442,B-90,450,B-92,450,B-80,442,B-83);
    // yürüyenler
    for(let i=0;i<7;i++) {
      const a=[262,330,372,452,520,540,600][i], b=[70,44,60,64,84,52,56][i], k=1+i%2, ph=n[i+20]*6.28;
      const x=a+b*.5*Math.sin(t*k+ph), dir=Math.cos(t*k+ph)>0?1:-1, st=Math.sin(x*1.15)*2.2, y=B+4+(i%3)*1.6, col=['#0f0a14','#1a101a','#22131a'][i%3];
      l(col,1.5,x-st,y,x,y-5.4,x+st,y);
      this.poly(col,x-1.9,y-5,x-1.6,y-10.4,x+1.6,y-10.4,x+1.9,y-5); this.oval(col,x+.2*dir,y-12,1.5,1.7);
      if(i%3!==1) this.poly(col,x-3,y-12.8,x+3,y-12.8,x+1.6,y-13.6,x+1.4,y-15.2,x-1.4,y-15.2,x-1.6,y-13.6);
      else this.poly(col,x-2.8,y,x-1.3,y-6,x+1.3,y-6,x+2.8,y);
    }
    c.restore();
    for(let i=0;i<54;i++) {
      const x=210+n[3*i]*500, y=375+n[3*i+1]*17;
      c.fillStyle='rgba(255,190,110,'+(.24+.22*Math.sin(t*(9+i%5)+i))+')';
      c.fillRect(x+Math.sin(t*6+i)*3,y,1+n[i]*9,.8);
    }
  }
  /* Caddeden geçen otomobil: soldan girer, kampın ardında kaybolur */
  auto(sec) {
    const c=this.c, p=this.poly.bind(this), l=this.line.bind(this), from=this.left-70;
    const x=from+(1180-from)*(sec-1)/22, y=MenuCamp.BASE+13+.35*Math.sin(sec*19);
    if(sec<1||sec>23) return;
    c.save(); c.translate(x,y);
    c.save(); c.globalAlpha=.34; p(this.grad(15,0,92,0,'#ffe6a4','#ffc46a00'),14,-6.4,92,-13,92,6,14,-3.6); c.restore();
    p('#120d14',-13,-3,-12.4,-7,-3,-7.4,-2,-4.6,4,-4.8,5,-7.6,13,-6.8,14,-3);
    p('#6d1f16',-12.6,-3.6,-12,-7,-3.4,-7.2,-2.4,-4.4,4.4,-4.4,5.4,-7,12.6,-6.4,13.2,-3.6);
    p('#17101a',-12.6,-14.6,3.4,-15.2,4.6,-13.8,-12.8,-13); l('#17101a',.8,-12,-7,-12,-14); l('#17101a',.8,3.8,-6,3.4,-14.6); l('#c9764c',.6,-12.6,-14.8,3.4,-15.4);
    p('#0f0a14',-8.6,-7,-8,-11,-5,-11,-4.6,-7); this.oval('#0f0a14',-6.4,-12,1.4,1.5);
    for(const X of [-8.6,9]) { this.oval('#0d0910',X,-1.4,3.7,3.7); this.oval('#7d4a34',X,-1.4,2.2,2.2); this.oval('#0d0910',X,-1.4,1.5,1.5); }
    this.oval('#fff3cc',14,-5.4,1.2,1.4); this.halo('#ffd98c',14,-5.4,9,9,.8);
    c.restore();
  }
  /* Akşam treni: sağdan girer, setin üstünden geçip karanlığa gider */
  train(sec,t) {
    const c=this.c, p=this.poly.bind(this), l=this.line.bind(this), R=MenuCamp.RAIL, at=q=>1150-88*(q-1.2);
    const X=at(sec);
    if(X>this.left-320 && X<1100) {
      c.save(); c.translate(X,R);
      // far huzmesi
      c.save(); c.globalAlpha=.42; p(this.grad(2,0,-190,0,'#ffedb8','#ffb45a00'),3,-19,-190,-34,-190,4,3,-15); c.restore();
      // mahmuz, kazan, baca, buhar kubbesi, kabin
      p('#0f0b14',-6,0,4,-7,8,-7,8,0); l('#8e5140',.6,-6,0,4,-7);
      p(this.grad(0,-22,0,-7,'#5b4452','#241a26','#120d16'),5,-7,5,-20,34,-20,34,-7);
      l('#d08a5e',.8,5,-20,34,-20); for(const q of [12,20,27]) l('#a8683c',.9,q,-20,q,-7);
      p('#17111b',10,-20,9,-28,6.6,-32,17.4,-32,15,-28,14,-20); l('#c47a50',.8,6.6,-32,17.4,-32);
      this.oval('#a8683c',22,-20.6,3,2.8); this.oval('#17111b',29,-20.4,2,2.2);
      p('#231824',33,-4,33,-24,50,-24,50,-4); p('#120c14',31,-24,52,-24,51,-26.4,32,-26.4); l('#c47a50',.8,31,-26.4,52,-26.4);
      p('#ffb04e',37,-13,37,-21,46,-21,46,-13); this.halo('#ff8a30',42,-14,17,15,.55+.12*Math.sin(t*61));
      this.oval('#fff6d8',4.6,-17,2.1,2.5); this.halo('#ffe6a0',4,-17,15,15,.95);
      p('#1a121c',52,-3,52,-15,72,-15,72,-3); p('#0c0810',53,-15,58,-18,66,-18.4,71,-15); 
      const wh=(x,r)=>{ this.oval('#0a0710',x,-r,r,r); c.strokeStyle='#8a5440'; c.lineWidth=.7; c.beginPath(); c.arc(x,-r,r*.78,0,7); c.stroke(); const a=-sec*20/r*2; l('#8a5440',.6,x-Math.cos(a)*r*.7,-r-Math.sin(a)*r*.7,x+Math.cos(a)*r*.7,-r+Math.sin(a)*r*.7); };
      wh(12,3.2); wh(23,5); wh(35,5); wh(56,3); wh(67,3);
      { const a=-sec*8, ox=Math.cos(a)*3, oy=Math.sin(a)*3; l('#d9a070',1.1,12+ox*.4,-5+oy,23+ox,-5+oy,35+ox,-5+oy); }
      // vagonlar
      for(let i=0;i<4;i++) {
        const o=76+i*58, last=i===3, col=last ? ['#7c2a1e','#46160f'] : [['#33463f','#1b2724'],['#4d2a2a','#2a1618'],['#33463f','#1b2724']][i];
        p('#0c0810',o-4,-4,o+56,-4,o+56,-5.6,o-4,-5.6);
        p(this.grad(0,-21,0,-4,col[0],col[1]),o,-4,o,-20,o+53,-20,o+53,-4);
        p('#150f18',o-2,-20,o+1,-23.4,o+52,-23.4,o+55,-20); p('#1f1620',o+7,-23.4,o+9,-25.6,o+44,-25.6,o+46,-23.4); l('#b8704e',.7,o-1,-23.4,o+54,-23.4);
        l('#c99a5a',.5,o,-9,o+53,-9);
        for(let k=0;k<(last ? 3 : 7);k++) { const q=o+4+k*(last ? 16 : 6.7), w=last ? 7 : 4.3; p((i*5+k*3)%7===4 ? '#4a3a48' : '#ffca73',q,-11,q,-18,q+w,-18,q+w,-11); }
        this.halo('#ffa84a',o+26,-13,34,13,.26);
        for(const q of [8,16,38,46]) { this.oval('#0a0710',o+q,-2.6,2.6,2.6); this.oval('#5a3a34',o+q,-2.6,1,1); }
        if(last) this.halo('#ff3a20',o+55,-14,7,7,.9);
      }
      c.restore();
    }
    // bacadan çıkan duman geride kalır
    for(let k=Math.floor(sec/.16);k>=0;k--) {
      const e=k*.16, u=(sec-e)/4.2;
      if(u>1) break;
      const x=at(e)+12, m=this.noise[k&255];
      if(x>1130||x<this.left-260) continue;
      this.halo(u<.12 ? '#ffc58a' : '#a08a98',x+u*34+m*6,R-34-u*46-m*9*u,4+u*22,3.6+u*17,.62*(1-u)**1.3);
    }
  }

  horse(t) {
    const p=this.poly.bind(this), l=this.line.bind(this), c=this.c;
    const lift=((1-Math.cos(t))*.5)**12;
    this.oval('#0d0a15',754,420,114,9);
    // Kuyruk, uzaktaki bacaklar, sağrı ve göğüs.
    const sw=12*Math.sin(3*t)+17*Math.sin(8*t)*lift;
    p('#0a0913',810,296,833,300,846,333,845+sw,371,853+sw,387,830+sw*.8,371,829,346);
    for(const [x,k] of [[754,1],[812,-1],[727,-1],[788,1]]) {
      const a=x+6*k, b=x-4*k;
      p('#160f19',x-14,319,x+13,327,a+4,374,b+4,406,b+5,420,b-11,420,b-7,404,a-5,373,x-11,353);
      l('#512825',2,x-12,334,a-5,373,b-7,402);
      p('#0d0a13',b-7,411,b+5,411,b+7,420,b-13,420);
    }
    c.save(); c.translate(0,1.1*Math.sin(t*6));
    p(this.grad(716,291,797,362,'#593032','#281621','#100d18'),696,314,714,280,730,274,785,285,807,279,828,292,835,316,818,343,790,349,759,354,715,347);
    p('#341c22',788,316,803,286,824,294,831,313,809,341,792,338);
    p('#a25636',699,309,714,280,730,274,727,281,718,285);
    p('#563034',788,286,804,277,825,289,808,283);
    // Eyer, battaniye, kayış ve üzengi.
    p('#673327',726,281,797,284,792,327,741,325);
    p('#251622',731,281,794,283,789,321,743,319);
    p('#100c16',731,268,742,266,750,280,774,281,789,274,796,290,790,305,741,299);
    l('#75422c',3,732,270,741,270,746,282,773,284);
    l('#110d14',6,765,293,760,346);
    l('#9d5634',2,760,337,754,348,766,349,762,337);
    p('#311922',784,290,811,295,810,319,785,315);
    l('#6e3a2e',2,786,292,798,302,810,296);
    c.restore();
    // Boyun ve baş farklı eksenlerde döner, burun otlarken yere yakın kalır.
    this.pivot(721,308,.39*lift+.031*Math.sin(4*t));
    p(this.grad(673,300,711,351,'#703b2b','#422121','#1b111c'),731,277,708,284,683,306,654,361,673,378,709,342,733,339);
    p('#311a21',726,276,706,286,676,312,655,350,675,325,665,348,704,295);
    l('#905039',2,657,352,680,311,708,286,722,280);
    this.pivot(666,363,.34*lift+.048*Math.cos(13*t));
    p('#241520',650,352,639,339,646,363,650,374,644,401,638,408,647,418,661,417,679,385,687,365,672,354,666,341,663,355);
    p('#60332a',651,364,661,363,669,381,657,407,642,405);
    p('#c18b66',649,369,654,371,653,382,645,404,641,405);
    p('#906046',640,403,658,406,659,417,643,416,638,410);
    this.oval('#120d13',646,410,3,2);
    this.oval('#090710',660,376,3,2.4);
    this.oval('#efad62',661,375,1,1);
    l('#180e16',4,648,395,667,401);
    l('#160e14',3,653,354,676,374,666,401);
    c.restore(); c.restore();
  }
  tent(t,light) {
    const p=this.poly.bind(this), l=this.line.bind(this);
    const edge=1001+2.8*Math.sin(5*t);
    p('#22151c',edge,428,1048,155,1122,124,1290,449);
    p(this.grad(1027,160,1130,400,'#b3622c','#7c351c','#321820'),1050,151,1155,111,1330,409,1101,422);
    p('#c36c31',1050,151,1148,115,1105,143,1081,176);
    p('#48221b',1051,154,1107,394,1095,417);
    l('#622c1b',9,edge-12,423,1053,141);
    l('#ff983b',2,edge-16,423,1049,147);
    l('#33191c',10,1043,124,1108,424);
    l('#ae572d',3,1039,124,1104,424);
    l('#632917',10,1007,160,1056,155);
    l('#db8042',2,1007,155,1056,151);
    for(let i=0;i<5;i++) l('#b7804c',2,1038,149+i*3,1058,145+i*3);
    for(const [x,y,w,h] of [[948,398,85,75],[1016,419,89,66],[997,473,66,63],[1062,461,67,95]]) {
      p('#381e1c',x,y,x+w,y,x+w,y+h,x,y+h);
      p('#6a301c',x,y,x+w*.29,y+1,x+w*.29,y+h,x,y+h-2);
      p('#aa5725',x,y,x+14,y-7,x+w+6,y-7,x+w,y);
      for(let i=1;i<4;i++)l('#211018',1,x+w*.3,y+h*i/4,x+w,y+h*i/4);
      l('#180e16',6,x+w*.45,y,x+w*.45,y+h);
      l('#e08235',2,x,y,x,y+h);
    }
    this.halo('#ee6f24',1040,431,98,144,.18*light);
  }

  cowboy(t,light) {
    const c=this.c,p=this.poly.bind(this),l=this.line.bind(this);
    const sip=(.5-.5*Math.cos(t-.45))**18, breath=Math.sin(t*6);
    const coat=this.grad(892,345,1016,330,'#b44c1a','#5b3021','#26191e','#110f18');
    this.halo('#090713',957,489,114,12,.97);
    // Uzak bacak ve çizme.
    p('#28191b',980,388,893,371,884,392,898,459,925,465,921,418,972,429);
    l('#c05520',4,891,382,887,394,899,453);
    p('#150d15',894,435,927,432,928,482,864,482,865,466,893,457);
    p('#79301a',864,468,891,456,901,456,879,465,866,475);
    l('#ce6427',2,863,480,914,480);

    this.pivot(981,396,.019*breath-.048*sip);
    p(coat,891,367,907,318,937,300,969,293,1005,313,1028,382,1015,404,959,407,930,354,920,380);
    p('#82351a',891,361,907,319,921,310,908,339,906,362);
    l('#f89947',3,892,361,907,319,928,302);
    p('#20151b',978,302,998,309,1023,374,1003,369,1005,387,981,371);
    p('#8d2016',907,315,955,290,976,300,928,345);
    p('#dc4020',907,316,937,322,928,345);
    p('#55121a',952,298,982,285,997,296,969,304);
    this.pivot(929,306,.035*Math.sin(3*t)+.12*sip);
    // Profil, sakal, saç, şapkanın altındaki sıcak ışık.
    p('#bd622c',895,284,944,260,962,293,936,314,914,327,904,321,904,310,896,309,900,299);
    p('#ffb44f',896,284,910,291,911,309,919,319,914,326,904,321,904,310,896,309,900,299);
    p('#43221c',913,316,925,310,926,296,933,301,935,315,914,330,904,323,904,317);
    p('#160e16',912,275,957,256,967,284,958,302,944,302,939,293,925,302,917,285);
    p('#cc6535',927,292,934,286,938,294,932,302,927,300);
    l('#311614',2,905,301,911,299);
    l('#e18a43',1.3,906,302,910,301);
    p('#391b18',858,291,931,263,970,243,981,253,968,268,887,306,864,305);
    p('#150e16',858,291,880,286,969,244,980,252,952,269,888,297,862,301);
    p('#db5922',858,291,864,297,889,296,897,291,889,307,864,305);
    p(this.grad(880,264,952,246,'#8d3316','#381613','#130f17'),879,259,922,236,936,234,952,262,888,289);
    p('#b95320',879,259,887,257,895,281,888,286);
    l('#ae5026',2,879,260,924,236,935,235);
    l('#120e12',6,887,282,947,257);
    l('#ed822b',2,890,287,920,274);
    c.restore(); c.restore();

    // Yakın bacak, pantolon kırışıkları, topuk.
    p(this.grad(933,374,989,401,'#a24b23','#412420','#16131a'),1018,395,978,369,948,365,938,382,925,457,970,454,983,411,1014,411);
    p('#4a251b',939,385,952,397,940,443,927,447);
    p('#281619',973,418,961,438,970,433,966,451,941,451,954,412);
    l('#d27836',3,939,383,927,443);
    p('#160f16',924,442,972,445,972,486,914,487,914,471,930,464);
    p('#70301c',929,453,943,452,940,470,914,475,914,471,930,464);
    l('#632b1b',4,924,444,965,446);
    l('#d17130',2,914,486,962,486);

    // El kupayı taşır, dirsek iki sabit uzunluktaki kol parçasından çözülür.
    const x=888+18*sip+breath, y=376-52*sip+breath*1.5;
    const sx=972+breath,sy=321+breath*1.6, wx=x+24,wy=y+2;
    const dx=wx-sx,dy=wy-sy,d=Math.hypot(dx,dy);
    const q=(d*d+48*48-53*53)/(2*d), k=Math.sqrt(Math.max(0,48*48-q*q));
    const ex=sx+(q*dx+k*dy)/d,ey=sy+(q*dy-k*dx)/d;
    l('#21141a',32,sx,sy,ex,ey);
    l('#764124',21,sx-5,sy-2,ex-5,ey);
    l('#d67432',3,sx-14,sy,ex-14,ey);
    l('#783419',17,x-8,y+7,891,369,908,352);
    l('#bc6d3b',19,ex,ey,wx,wy);
    l('#ff9e4d',4,ex,ey+6,wx,wy+7);
    l('#73402a',24,ex,ey,ex+dx*.24,ey+(wy-ey)*.31);
    l('#b06a37',5,ex-12,ey+7,ex+7,ey+8);
    this.pivot(x,y,.48*sip);
    l('#ffcb80',3,x-10,y-10,x-17,y-9,x-17,y+7,x-9,y+11);
    p(this.grad(x-13,y,x+12,y,'#ffd586','#815546','#36222a','#171424'),x-12,y-16,x+13,y-16,x+11,y+15,x-10,y+15);
    this.oval('#1c131b',x,y-16,12,2.7);
    l('#ffe4ae',1.8,x-13,y-16,x+11,y-16);
    p('#c0612e',x+7,y-8,x+22,y-8,x+27,y+6,x+7,y+9,x+3,y+3);
    for(let i=0;i<3;i++)l('#783721',1,x+6,y+i*4-3,x+15,y+i*4-4);
    c.restore();
    for(let i=0;i<8;i++) {
      const u=(t*10/(2*Math.PI)+i/8)%1;
      this.halo('#ffe1b0',x-4+6*Math.sin(i+u*6),y-19-u*36,4+7*u,8,.115*Math.sin(u*Math.PI)*(1-sip));
    }
    this.halo('#ff7a25',898,384,121,124,.15*light);
  }
  fire(t,light) {
    const c=this.c,p=this.poly.bind(this),l=this.line.bind(this);
    this.halo('#140713',788,500,130,23,.95);
    this.halo('#ff6311',789,478,181,105,.5*light);
    l('#1e1014',5,703,492,756,355,846,351,873,479);
    l('#ffb059',2,715,460,756,354,850,350);
    l('#371518',4,811,352,812,379);
    const swing=3*Math.sin(t*9);
    this.pivot(812,352,swing*.016);
    p(this.grad(798,380,837,380,'#81361b','#31181a','#160e17','#31161a'),801,373,830,371,836,406,829,413,805,413,798,408);
    l('#ff9c3a',2,802,373,799,406,806,412,831,412);
    l('#0c0b13',4,798,373,834,371);
    l('#eda044',1.5,800,371,829,370);
    c.restore();
    c.save(); c.globalCompositeOperation='lighter';
    this.halo('#fa5812',784,455,116,113,.39*light);
    this.halo('#ff8a11',784,472,84,62,.65*light);
    c.restore();
    for(let i=0;i<18;i++) {
      const u=(t*(9+i%5)/(Math.PI*2)+this.noise[i])%1;
      const x=776+this.noise[25+i]*44-20-u*24+Math.sin(9*u+i)*10;
      const y=451-(77+this.noise[i+50]*105)*u;
      const a=Math.sin(Math.PI*u)**2;
      c.globalAlpha=a*.095;
      this.halo('#b9a499',x,y,12+u*16,16+u*21,.8);
    }
    c.globalAlpha=1;
    for(let layer=0;layer<3;layer++) {
      for(let i=0;i<8;i++) {
        const f=t*(20+i*2+layer*3)+i*8;
        const x=730+i*15+layer*2+3*Math.sin(f), y=486+layer*3;
        const h=(.79+.18*Math.sin(f)+.12*Math.cos(2*f))*(112-layer*18)*(1-.58*Math.abs(i-3.5)/3.5);
        const w=15-layer*1.7, drift=10*Math.cos(f)+4*Math.sin(t*7);
        p(['#ff650d','#ffb715','#ffea67'][layer],x-w,y,x-w*.8,y-h*.35,x+drift,y-h*.75,
          x+drift-4*Math.sin(f),y-h,x+w*.7,y-h*.52,x+w,y-4);
      }
    }
    c.save(); c.globalCompositeOperation='lighter';
    this.halo('#ffb20e',787,456,82,78,.48*light);
    this.halo('#ff9115',781,421,154,155,.13*light);
    c.restore();
    for(let i=0;i<33;i++) {
      const u=(t*(12+i%12)/(Math.PI*2)+this.noise[i+151])%1;
      const x=738+this.noise[125+i]*99-u*32+9*Math.sin(8*u+i);
      const y=470-(63+this.noise[i+89]*133)*u;
      const a=Math.sin(Math.PI*u);
      c.globalAlpha=a;
      c.fillStyle=i%3?'#ff9e24':'#ffda75'; c.fillRect(x,y,1.7*a+.5,3.8*a);
      if(i%3===0)this.halo('#ff7414',x,y,8,8,.33);
    }
    c.globalAlpha=1;
    for(const [x,y,a,w] of [[780,470,.62,78],[719,501,-.47,77],[788,502,-.24,44],[760,481,.47,43]]) {
      this.pivot(x,y,a);
      p('#2a1111',x,y-9,x+w,y-9,x+w,y+10,x,y+11);
      p('#8b3213',x,y-9,x+w,y-10,x+w,y-4,x,y-1);
      l('#f97c1c',2,x+2,y-9,x+w-5,y-9);
      this.oval('#160c11',x,y,7,11);
      c.restore();
    }
    this.halo('#ff7d0b',786,463,94,54,.22*light);
  }

  grass(t,x,y,h,shade) {
    const n=this.noise, wind=.12*Math.sin(5*t+x*.02)+.05*Math.sin(11*t+x*.05);
    for(let i=0;i<12;i++){
      const a=(i/11-.5)*2.18+wind, len=h*(.44+.6*n[(x+i)&4095]);
      const b=x+h*(i/11-.5)*.44, u=b+Math.sin(a)*len, v=y-Math.cos(a)*len;
      this.poly(i%4?shade:'#351d1b',b-h*.08,y,b+(u-b)*.38-h*.04,(y+v)*.5,u,v,b+h*.06,y);
    }
  }

  draw(seconds) {
    const c=this.c, s=this.scale, p=this.poly.bind(this);
    const t=(seconds%MenuCamp.PERIOD)/MenuCamp.PERIOD*Math.PI*2;
    const light=1+.11*Math.sin(t*47)+.08*Math.cos(t*65)+.05*Math.sin(t*92);
    c.setTransform(1,0,0,1,0,0); c.drawImage(this.back,0,0);
    c.setTransform(s,0,0,s,-this.left*s,-this.top*s);
    const sec=seconds%MenuCamp.PERIOD;
    this.sky(t);
    this.street(t);
    this.auto(sec);
    this.train(sec,t);
    c.save();
    c.translate(30+1.6*Math.sin(t),4+1.2*Math.cos(t));
    c.save(); c.translate(640,420); c.scale(.86,.86); c.translate(-640,-420);
    this.horse(t);
    c.restore();
    p('#22151a',588,436,688,415,749,412,842,408,913,398,1011,429,757,426);
    this.halo('#ff7921',786,482,298,62,.32*light);
    this.grass(t,572,454,49,'#151018');
    this.grass(t,665,465,31,'#361b16');
    this.grass(t,483,474,27,'#190f13');
    this.grass(t,196,465,74,'#0b0a13');
    this.tent(t,light);
    this.cowboy(t,light);
    this.fire(t,light);
    c.save(); c.globalCompositeOperation='lighter';
    this.halo('#ff6720',811,454,265,207,.19*light*light);
    c.restore();
    for(let i=0;i<55;i++){
      const x=382+this.noise[i+800]*585, y=488+(this.noise[i+990]-.4)*96;
      if(x>630 && y<506)continue;
      const w=1+this.noise[i+310]**3*13;
      p('#190e13',x-w,y,x-w*.6,y-w*.6,x+w*.4,y-w*.7,x+w,y);
      p(x<785?'#85401c':'#47201a',x-w*.6,y-w*.6,x+w*.4,y-w*.7,x+w*.25,y-w*.35);
    }
    c.restore();
    c.save(); c.translate(4*Math.sin(t),1.8*Math.cos(t));
    p('#0a0911',-500,454,196,478,255,522,339,502,403,516,449,577,613,593,739,605,902,561,996,545,1100,507,1500,500,1500,1800,-500,1800);
    p('#1d1116',260,521,329,496,405,510,436,556,337,530);
    p('#27151a',834,583,914,540,958,548,945,571,888,565);
    this.grass(t,541,596,79,'#090910');
    this.grass(t,606,601,40,'#090910');
    this.grass(t,733,609,32,'#090910');
    c.restore();
  }

  resize(width,height,dpr) {
    const k=Math.min(dpr,1920/width,1200/height);
    const w=Math.max(1,Math.round(width*k)), h=Math.max(1,Math.round(height*k));
    if(this.scale && this.canvas.width===w && this.canvas.height===h) return;
    this.canvas.width=w; this.canvas.height=h;
    // Geniş ekranda ovayı sola aç, dar ekranda kampı sağ kenardan içeri al.
    this.scale=Math.min(h/578,w/Math.max(548,Math.min(1088,w/h*612)));
    const span=w/this.scale;
    this.left=1088-span;
    this.top=306-h/this.scale*.5;
    this.landscape();
  }

  update(dt) {
    this.resize(Math.max(1,innerWidth),Math.max(1,innerHeight),window.devicePixelRatio || 1);
    this.time=(this.time+Math.min(dt,.1))%MenuCamp.PERIOD;
    this.draw(this.time);
  }
}
