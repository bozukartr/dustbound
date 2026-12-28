/* tools/menu-art.js bunu sayfada çalıştırır: ham dünya görüntüsünden ana menünün resmi. Karakterin yeri js/menu-scene.js ile aynıdır */
window.MenuPaint = (R, W, H) => {
/* dünyanın resmi: suluboya, mürekkep kontur, tarama, uzağa doğru açılan hava */
const world = (R, o = {}) => { const {w,h,C,N,Z}=R, s=o.s||w/1500, T=InkArt.tile(),Q=InkArt.tile(1), haze=o.haze||[246,196,146], fog=o.fog||2600, INKC=[42,26,18];
  const c=document.createElement('canvas');c.width=w;c.height=h;const G=c.getContext('2d'),D=G.createImageData(w,h),d=D.data,g=new InkPen(w,h,1,0,0);g.pw=1.45*s;g.k=s;const S=g.S.createImageData(w,h),b=S.data,sm=(a,b,v)=>{v=clamp((v-a)/(b-a),0,1);return v*v*(3-2*v);},air=(z)=>1-Math.exp(-Math.pow(z/fog,1.6));
  const leaf=(M)=>M===1||M===60, ground=(M)=>M===4;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const j=(y*w+x)*4,m=C[j+3];if(!m)continue;const M=m-1,z=Z[j>>2],lit=N[j+3]/255,n0=Q[(y&255)*256+(x&255)],n1=T[(y&255)*256+(x&255)],jag=(n1-.5)*.12+(n0-.5)*.08,l=C[j]*.3+C[j+1]*.59+C[j+2]*.11,a=air(z)*(o.air||.62);
    const g1=1-sm(.34,.46,lit+jag),g2=1-sm(.08,.18,lit+jag),hi=sm(.62,.75,lit+jag*.6),k=(1+.10*hi)*(1-.20*g1)*(1-.20*g2)*(.98+((n1-.5)*.20+(n0-.5)*.14)*(1.15-l/300));
    let r=l+(C[j]-l)*1.12,q=l+(C[j+1]-l)*1.0,u=l+(C[j+2]-l)*1.05; if(leaf(M)&&C[j+1]>C[j]){r=r*1.02+16;q=q*.98+8;u=u*.86+6;} 
    // akşam ışığı: aydınlık yerler sıcak, gölgeler mavi mor
    r=(r*1.0+18)*k*(1.10-.16*g1);q=(q*1.0+15)*k*(1.02-.07*g1);u=(u*1.0+13)*k*(.88+.22*g1);
    d[j]=clamp(r+(haze[0]-r)*a,0,255);d[j+1]=clamp(q+(haze[1]-q)*a,0,255);d[j+2]=clamp(u+(haze[2]-u)*a,0,255);d[j+3]=255; b[j+3]=255*clamp((1-lit)*(leaf(M)?.34:.62)*(1-a*1.25),0,.8); }
  G.putImageData(D,0,0);g.S.putImageData(S,0,0);InkArt.hatch(g,{});G.globalAlpha=.8;G.drawImage(g.H.canvas,0,0);G.globalAlpha=1;
  // kontur: ters derinliğin ikinci farkı düz yüzeylerde sıfırdır; yalnız kenarlar kalır
  const E=new Uint8Array(w*h),I=new Float32Array(w*h);for(let i=0;i<I.length;i++)I[i]=1/Z[i];
  for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const i=y*w+x,z=Math.min(Z[i],Z[i-1],Z[i+1],Z[i-w],Z[i+w]);if(z>9e5)continue;const e=Math.max(Math.abs(I[i-1]-2*I[i]+I[i+1]),Math.abs(I[i-w]-2*I[i]+I[i+w]))*z*z,m=C[i*4+3],M=m-1,near=z===Z[i]||Z[i]<z*1.01;let k=0;
    const thr=leaf(M)?z*.022+5:z*.010+2; if(e>thr&&near)k=e>thr*4?3:2; else if(!leaf(M)&&!ground(M)&&z<(o.det||1500)){const a=i*4;for(const j of[i+1,i+w]){const b=j*4;if(C[b+3]&&!leaf(C[b+3]-1)&&!ground(C[b+3]-1)){const n=(N[a]-127.5)*(N[b]-127.5)+(N[a+1]-127.5)*(N[b+1]-127.5)+(N[a+2]-127.5)*(N[b+2]-127.5),q=Math.abs(C[a]-C[b])+Math.abs(C[a+1]-C[b+1])+Math.abs(C[a+2]-C[b+2]);if(n<127.5*127.5*.6)k=2;else if(q>120)k=1;}}} if(k)E[i]=k;}
  const L=InkModel.lines(E,w,h,s); let nl=0; for(const p0 of L){const n=p0.p.length;if(n<4*s)continue;const m0=p0.p[n>>1],i=((m0[1]|0)*w+(m0[0]|0)),z=Math.min(Z[i],Z[i+1],Z[i+w]),lf=leaf(C[i*4+3]-1),a=air(z)*(o.air||.62);if(lf&&n<9*s)continue;nl++;
    const W=(p0.k===3?1.5:p0.k===2?1.0:.55)*(lf?.8:1)*clamp(1.35-z/3600,.42,1.35),t=a*1.0,col='rgb('+INKC.map((v,q)=>Math.round(v+(haze[q]*.62-v)*t)).join(',')+')';
    g.ribbon(InkModel.smooth(p0.p,Math.max(2,Math.round((lf?1.4:2)*s))),W*g.pw,{jit:.25,flat:p0.k>1,whole:true,col});}
  G.drawImage(g.I.canvas,0,0); return c; };
/* gökyüzü, uzak tepeler ve öndeki sırt: hepsi kalem ve suluboya */
const rng = (s)=>()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};
const noise = (c,al)=>{const T=InkArt.tile(),Q=InkArt.tile(1),w=c.width,h=c.height,g=c.getContext('2d'),d=g.getImageData(0,0,w,h),a=d.data;for(let y=0;y<h;y++)for(let x=0;x<w;x++){const j=(y*w+x)*4;if(!a[j+3])continue;const k=1+((T[(y&255)*256+(x&255)]-.5)*.6+(Q[((y>>1)&255)*256+((x>>1)&255)]-.5)*.6)*al;a[j]*=k;a[j+1]*=k;a[j+2]*=k;}g.putImageData(d,0,0);};
const sky = (w, h, hor, o = {}) => {const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d'),k=w/1600,r=rng(o.seed||7);
  const gr=g.createLinearGradient(0,0,0,hor);for(const[a,q]of o.sky||[[0,'#3d6c82'],[.30,'#6f9698'],[.55,'#c9b48c'],[.76,'#efae72'],[1,'#f7cf96']])gr.addColorStop(a,q);g.fillStyle=gr;g.fillRect(0,0,w,h);
  const sx=(o.sun||.36)*w,sy=hor-26*k,rg=g.createRadialGradient(sx,sy,8*k,sx,sy,620*k);rg.addColorStop(0,'rgba(255,238,190,.95)');rg.addColorStop(.10,'rgba(255,222,160,.62)');rg.addColorStop(.4,'rgba(255,190,120,.25)');rg.addColorStop(1,'rgba(255,170,110,0)');g.fillStyle=rg;g.fillRect(0,0,w,hor+60*k);g.fillStyle='#fff3cf';g.beginPath();g.arc(sx,sy,30*k,0,7);g.fill();
  noise(c,.16);
  const base=c, c1=document.createElement('canvas');c1.width=w;c1.height=h;const g1=c1.getContext('2d'),c2=document.createElement('canvas');c2.width=w;c2.height=h;const g2=c2.getContext('2d');
  let pen=new InkPen(w,h,1,0,0);pen.pw=1.45*k;pen.k=k;
  // akşam bulutları: yatay uzayan yumuşak kümeler; üç ton boya, üst kenarında ince kalem
  { const cc=document.createElement('canvas');cc.width=w;cc.height=h;const G=cc.getContext('2d'),D=G.createImageData(w,h),a=D.data,E=new Uint8Array(w*h),T=InkArt.tile(),V=new Float32Array(w*h),
      hs=(x,y,q)=>{let n=Math.imul(x,374761393)+Math.imul(y,668265263)+Math.imul(q,1274126177);n=Math.imul(n^(n>>>13),1274126177);return((n^(n>>>16))>>>0)/4294967296;},vn=(x,y,q)=>{const X=Math.floor(x),Y=Math.floor(y),u=x-X,v=y-Y,U=u*u*(3-2*u),W=v*v*(3-2*v);return(hs(X,Y,q)*(1-U)+hs(X+1,Y,q)*U)*(1-W)+(hs(X,Y+1,q)*(1-U)+hs(X+1,Y+1,q)*U)*W;},fb=(x,y,q)=>vn(x,y,q)*.5+vn(x*2.1,y*2.1,q+1)*.27+vn(x*4.3,y*4.3,q+2)*.15+vn(x*8.7,y*8.7,q+3)*.08;
    const B=o.clouds||[[.70,.34,.30,.17,1],[.97,.20,.20,.12,1],[.40,.66,.20,.055,.85],[.88,.70,.20,.05,.85],[.05,.50,.15,.085,.9],[.50,.15,.16,.06,.8],[.20,.80,.16,.03,.7]];
    const den=(x,y)=>{let m=0,sh=0;for(const[cx,cy,rx,ry,al]of B){const u=(x/w-cx)/rx,v=(y/hor-cy)/ry;if(u*u>1||v>.42||v<-1.3)continue;const e=1-u*u,dy=v>0?v/.42:-v/(1.3*Math.pow(e,.7)+.01),q=e>0?(1-dy*dy)*Math.pow(e,.35)*al:0;if(q>m){m=q;sh=v;}}return[m,sh];};
    for(let y=0;y<hor;y++)for(let x=0;x<w;x++){const[m,v]=den(x,y);if(m<=0)continue;const n=fb(x/(150*k),y/(40*k),3),d=m*.95+n*1.05-1.02;if(d<=0)continue;V[y*w+x]=d;
      const up=Math.max(0,m*.95+fb((x-10*k)/(150*k),(y-9*k)/(40*k),3)*1.05-1.02),l=(d-up)*5.2+.52-v*.62+(T[(y&255)*256+(x&255)]-.5)*.22,t=l>.78?3:l>.46?2:l>.16?1:0,c0=[[168,122,136],[214,156,142],[244,204,164],[255,236,200]][t],j=(y*w+x)*4,q=y/hor;a[j]=c0[0];a[j+1]=c0[1]-q*8;a[j+2]=c0[2]-q*26;a[j+3]=255*clamp(d*7,0,.94);if(d>.02&&d<.075&&v<.05)E[y*w+x]=2;}
    G.putImageData(D,0,0);g1.drawImage(cc,0,0);for(const l of InkModel.lines(E,w,h,k)){if(l.p.length<34*k)continue;pen.ribbon(InkModel.smooth(l.p,Math.round(4*k)),1.25*k,{al:.42,jit:.35,col:'#5a3630'});} }
  g1.drawImage(pen.I.canvas,0,0); pen=new InkPen(w,h,1,0,0);pen.pw=1.45*k;pen.k=k;
  // kuşlar
  for(const[x,y,z]of[[.455,.50,1],[.478,.47,.8],[.50,.515,.7]]){const X=x*w,Y=y*hor,q=15*k*z;pen.ribbon([[X-q,Y-q*.45],[X-q*.45,Y-q*.62],[X,Y],[X+q*.45,Y-q*.66],[X+q,Y-q*.4]],2*k*z,{jit:.1,al:.8});}
  // uzak tepeler: düz başlı masalar
  const mesa=(x0,x1,top,col,sh,ink,al)=>{const base=hor+40*k,L=[];let x=x0;const sl=(x1-x0)*.16;const P=[[x0,base],[x0+sl*.55,top+(base-top)*.52],[x0+sl*.75,top+(base-top)*.10],[x0+sl,top]];let y=top;const n=6;for(let i=1;i<=n;i++){P.push([x0+sl+(x1-x0-2*sl)*i/n,top+(r()-.5)*5*k]);}P.push([x1-sl*.72,top+(base-top)*.14],[x1-sl*.5,top+(base-top)*.55],[x1,base]);
    g2.beginPath();P.forEach((p,i)=>i?g2.lineTo(p[0],p[1]):g2.moveTo(p[0],p[1]));g2.closePath();g2.fillStyle=col;g2.fill();g2.save();g2.clip();g2.fillStyle=sh;g2.globalAlpha=.75;const sX=x0+(x1-x0)*.52;g2.beginPath();g2.moveTo(sX,top-5);for(let i=0;i<=6;i++)g2.lineTo(sX+(i%2?1:-1)*(x1-x0)*.035+i*(x1-x0)*.012,top+(base-top)*i/6);g2.lineTo(x1+5,base);g2.lineTo(x1+5,top-5);g2.closePath();g2.fill();g2.globalAlpha=.4;for(let i=0;i<9;i++){const X=x0+sl+r()*(x1-x0-2*sl),W=(4+r()*11)*k;g2.fillRect(X,top+2*k,W,(base-top)*(.3+r()*.25));}for(let q=0;q<4;q++){const y=top+(base-top)*(.16+q*.17);g2.globalAlpha=.28;g2.fillRect(x0,y,x1-x0,(1.5+r()*3)*k);}g2.globalAlpha=1;const hz=g2.createLinearGradient(0,top,0,base);hz.addColorStop(.35,'rgba(248,200,146,0)');hz.addColorStop(1,'rgba(248,200,146,.75)');g2.fillStyle=hz;g2.fillRect(x0,top,x1-x0,base-top);g2.restore();
    pen.ribbon(P.slice(1,-1),1.7*k,{al,jit:.6,flat:true,col:ink});for(let i=0;i<(x1-x0)/(9*k);i++){const X=x0+sl*.8+r()*(x1-x0-1.6*sl),l=(base-top)*(.12+r()*.34),y=top+(base-top)*(.05+r()*.12);pen.ribbon([[X,y],[X+(r()-.5)*3*k,y+l*.5],[X+(r()-.5)*4*k,y+l]],1*k,{al:al*.6,jit:.4,col:ink});}};
  for(const q of o.mesas||[[.02,.20,.875,'#d3a28e','#b48a88','#7a5a58',.4],[-.08,.085,.79,'#c98f78','#9c7074','#5e3a36',.55],[.47,.70,.885,'#d3a28e','#b48a88','#7a5a58',.4],[.575,.625,.80,'#c98f78','#9c7074','#5e3a36',.55],[.80,1.10,.80,'#c98f78','#9c7074','#5e3a36',.55]])mesa(q[0]*w,q[1]*w,q[2]*hor,q[3],q[4],q[5],q[6]);
  g2.drawImage(pen.I.canvas,0,0);return { base, clouds: c1, far: c2 };};

/* öndeki sırt: ot, taş, toprak. top(x): 0-1 → 0-1 yükseklik */
const ridge = (w,h,top,o={})=>{const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d'),k=w/1600,r=rng(o.seed||21),Y=(x)=>top(x/w)*h+Math.sin(x/(47*k))*3*k+Math.sin(x/(19*k)+2)*1.6*k,path=()=>{g.beginPath();g.moveTo(0,h);for(let x=0;x<=w;x+=6*k)g.lineTo(x,Y(x));g.lineTo(w,h);g.closePath();};
  const gr=g.createLinearGradient(0,h*.72,0,h);gr.addColorStop(0,'#b98f4c');gr.addColorStop(.45,'#8f6d3c');gr.addColorStop(1,'#5d4630');path();g.fillStyle=gr;g.fill();g.save();path();g.clip();
  // fırça izleri
  for(let i=0;i<260;i++){const x=r()*w,y=Y(x)+Math.pow(r(),1.4)*(h-Y(x)),l=(40+r()*150)*k;g.globalAlpha=.10+r()*.14;g.fillStyle=r()<.5?'#d9b063':r()<.5?'#6f6a3a':'#5a3d28';g.beginPath();g.ellipse(x,y,l,(2+r()*7)*k,-.04+r()*.05,0,7);g.fill();}g.restore();noise(c,.3);
  const pen=new InkPen(w,h,1,0,0);pen.pw=1.45*k;pen.k=k;const P=[];for(let x=-8;x<=w+8;x+=7*k)P.push([x,Y(x)]);pen.ribbon(P,2.9*k,{jit:.5,flat:true});
  for(let i=0;i<120;i++){const x=r()*w,y=Y(x)+(8+Math.pow(r(),1.2)*(h-Y(x))),l=(14+r()*46)*k;pen.ribbon([[x,y],[x+l*.5,y+(r()-.4)*3*k],[x+l,y+(r()-.5)*4*k]],1.1*k,{al:.5,jit:.4});}
  g.drawImage(pen.I.canvas,0,0);
  // ot öbekleri: önce boya, sonra kalem
  const pg=new InkPen(w,h,1,0,0);pg.pw=1.45*k;pg.k=k;const GR=['#8a8a3e','#b59a4a','#6d7434','#a7863c','#c9a653'];
  const put=[];for(let i=0;i<(o.tufts||95);i++){const x=r()*w,q=Math.pow(r(),1.7);put.push([x,Y(x)+q*(h-Y(x))*1.02+3*k,(.7+q*1.1+r()*.35)*k]);}put.sort((a,b)=>a[1]-b[1]);
  for(const[x,y,s]of put){const n=6+Math.round(r()*7);for(let i=0;i<n;i++){const a=(i/(n-1)-.5)*1.25+(r()-.5)*.5,l=(9+r()*r()*30)*s,bx=x+(i-n/2)*2.2*s,tx=bx+Math.sin(a)*l+4*s,ty=y-Math.cos(a)*l,mx=bx+Math.sin(a)*l*.35,my=y-l*.6,q=(1.6+r()*1.5)*s;g.beginPath();g.moveTo(bx-q,y);g.quadraticCurveTo(mx-q*.6,my,tx,ty);g.quadraticCurveTo(mx+q*.8,my,bx+q,y);g.closePath();g.globalAlpha=1;g.fillStyle=GR[(r()*GR.length)|0];g.fill();g.lineWidth=.95*k*Math.min(1.5,s/k);g.strokeStyle='rgba(42,26,18,.78)';g.stroke();}}
  return c;};
  /* sırtın biçimi: solda alçak (düğmelerin ayağı), sağda karakterin bastığı yer */
  const top = (u) => { const q = clamp((u - .30) / .36, 0, 1), z = q * q * (3 - 2 * q); return .935 + .02 * Math.sin(u * 9) * (1 - z) - .105 * z - .02 * clamp((u - .72) / .2, 0, 1); };
  const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; return [c, g]; };
  const t = performance.now(), wh = W * R.h / R.w, wy = H - wh, S = sky(W, H, wy + wh * .425), [ova, go] = mk(); go.drawImage(S.far, 0, 0); go.drawImage(world(R), 0, wy, W, wh);
  const sirt = ridge(W, H, top), [all, ga] = mk(); for (const c of [S.base, S.clouds, ova, sirt]) ga.drawImage(c, 0, 0); const u = (c, q) => c.toDataURL('image/webp', q);
  return { info: { ham: [R.w, R.h], ms: Math.round(performance.now() - t) }, layers: { gok: u(S.base, .84), bulut: u(S.clouds, .84), ova: u(ova, .86), sirt: u(sirt, .86) }, all: all.toDataURL('image/jpeg', .92) };
};
