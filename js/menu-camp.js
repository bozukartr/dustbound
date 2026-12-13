'use strict';

/* Frontier's End — gece kampı. Referans kadrajı 1088 × 612.
   Tek zaman kaynağı menü döngüsü. Her periyodik hareket 24 saniyede
   tam tur sayısı kadar döner, kıvılcımlar ömürlerinin iki ucunda söner. */
class MenuCamp {
  static PERIOD = 24;

  constructor(canvas) {
    this.canvas = canvas;
    this.c = canvas.getContext('2d');
    this.time = 0;
    this.back = document.createElement('canvas');
    let seed = 1890;
    const rand = () => (seed = Math.imul(1664525,seed)+1013904223 >>> 0) / 4294967296;
    this.noise = Array.from({length:4096},rand);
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

  // Ekran boyutu değişmedikçe uzak ova, nehir ve yıldızlar yeniden çizilmez.
  landscape() {
    const screen=this.c, b=this.back;
    const s=this.scale, left=this.left, top=this.top;
    b.width=this.canvas.width; b.height=this.canvas.height;
    const c=this.c=b.getContext('2d');
    c.setTransform(s,0,0,s,-left*s,-top*s);
    const p=this.poly.bind(this), n=this.noise;
    let j=0;
    const r=()=>n[j++ & 4095];
    c.fillStyle=this.grad(0,-70,0,336,'#030610','#080f20','#162442','#63404a');
    c.fillRect(left,top,b.width/s+1,b.height/s+1);
    this.halo('#404b7f',606,218,338,185,.32);
    this.halo('#e7b37a',151,83,79,77,.19);
    this.oval('#ffdf9e',151,83,10,10);
    this.oval('#0e1321',147,80,10,10);
    for (let i=0;i<2100;i++) {
      const y=top+r()*(296-top), x=i<1000?left+r()*b.width/s:266+y*1.19+(r()+r()+r()-1.5)*125;
      c.globalAlpha=r()*(i<1000 ? .82 : .31);
      c.fillStyle=i%4?'#ccdffd':'#ffe8b1';
      const a=.2+r()**5*1.26;
      c.fillRect(x,y,a,a);
    }
    c.globalAlpha=1;
    for (let i=0;i<4;i++) {
      const y=269+i*23;
      const ridge=[left-1,390];
      for (let x=left-1;x<1500;x+=8+r()*19)
        ridge.push(x,y+Math.sin(x*.021+i*2)*9+r()*7+Math.sin(x*.006+i*6)*13);
      p(['#2c2a45','#222039','#191a30','#101325'][i],...ridge,1500,395);
    }
    for (const [x,y,w,h] of [[50,318,104,104],[232,312,39,56],[454,310,29,52],[535,328,59,66],[647,302,63,71],[846,314,48,46],[955,323,80,84]]) {
      c.save(); c.translate(x,y); c.scale(w/60,h/70);
      p('#201b30',-43,9,-31,-2,-10,-8,1,-31,4,-67,37,-70,41,-63,52,-62,56,-24,67,-11,94,6);
      p('#75403a',-26,-3,-7,-11,2,-32,4,-66,10,-67,9,-29);
      p('#482834',13,-31,17,-69,25,-69,24,-42);
      p('#151427',28,-66,40,-65,43,-47,45,-20,27,-9);
      c.restore();
    }
    p('#171628',left,299,325,338,516,312,610,308,725,326,1320,293,1500,460,left,460);
    p(this.grad(0,339,0,394,'#362740','#455271','#171c33'),110,347,477,335,348,354,541,377,325,409,167,411,336,374);
    this.halo('#fc872e',306,331,143,21,.27);
    for(let i=0;i<98;i++) {
      const x=224+r()*190,y=331-Math.abs(312-x)*.067+r()*5;
      c.fillStyle='#191525'; c.fillRect(x,y-4,4+r()*6,6);
      c.fillStyle=i%3?'#ffba65':'#e48146'; c.globalAlpha=.25+r()*.7;
      c.fillRect(x,y,1+r()*3,1+r()*1.4);
      c.globalAlpha=1;
    }
    p('#090e1d',left,315,145,353,292,369,184,378,305,391,486,370,598,375,783,345,1320,345,1500,526,left,568);
    for(let i=0;i<220;i++){
      const x=r()*1130,y=406+32*Math.sin(x*.004+1.1)+r()*18,h=5+r()**4*46;
      p('#080c16',x-4,y,x,y-h,x+6,y);
    }
    p(this.grad(0,396,0,603,'#191425','#40221e','#110f19','#070810'),left,442,300,445,561,430,707,413,954,391,1500,383,1500,1700,left,1700);
    p('#48211f',315,466,574,438,688,450,835,437,1064,453,653,490);
    p('#25141b',106,487,475,470,671,495,1152,464,1165,528,533,551);
    this.halo('#bb521c',786,486,360,87,.82);
    this.halo('#ff9331',786,486,215,45,.88);
    for(let i=0;i<700;i++) {
      const x=230+r()*916,y=424+r()*160;
      c.fillStyle=i%3?'#10091844':'#fba25538'; c.fillRect(x,y,1+r()**4*12,.5+r());
    }
    this.c=screen;
  }

  sky(t) {
    const c=this.c, n=this.noise;
    for(let i=0;i<62;i++){
      const x=n[4*i]*1088,y=n[4*i+1]*246;
      const a=.56+.44*Math.sin(t*(3+i%7)+i*11);
      c.fillStyle='rgba(222,236,255,'+a+')'; c.fillRect(x,y,1.45,1.45);
      if(i%8===0) this.halo('#99baff',x,y,5,5,a*.45);
    }
    for(let i=0;i<48;i++) {
      const x=254+n[3*i]*103, y=345+n[3*i+1]*16;
      c.fillStyle='rgba(255,171,77,'+(.36+.3*Math.sin(t*13+i))+')';
      c.fillRect(x+Math.sin(t*6+i)*3,y,1+n[i]*9,.9);
    }
    for(const [x,y,w] of [[782,179,274],[280,210,171],[29,132,260]]) {
      c.save(); c.translate(x+Math.cos(t)*23,y); c.scale(w/200,1);
      this.poly('#7888ab18',0,6,49,2,67,-4,91,-4,104,-11,157,-14,132,-7,200,-6,154,1,103,1,85,5);
      c.restore();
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
    this.sky(t);
    c.save();
    c.translate(1.6*Math.sin(t),1.2*Math.cos(t));
    this.horse(t);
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
