'use strict';
// The only playable base map is the editor export. The constructor allocates
// empty grids. Terrain, towns and all routes come from the file, never generate().
const FixedWorld = (() => {
  const actions = { read:'Oku', open:'Aç', search:'Araştır', inspect:'İncele',
    track:'İz sür', dig:'Kaz', collect:'Topla', event:'İncele', decor:'' };
  const has = (o,k) => Object.prototype.hasOwnProperty.call(o,k);
  const valid = ok => { if (!ok) throw Error('Geçersiz dünya verisi'); };
  const int = (n,a,b) => Number.isInteger(n) && n>=a && n<=b;
  const fields = ['buildings','towns','pois','roads','rails','lines','lights','chests','signs','lots','riverPaths','ponds'];
  async function inflate(src, limit, target) {
    valid(typeof src === 'string' && src.length <= 32*1024*1024);
    let bytes;
    if (Uint8Array.fromBase64) bytes = Uint8Array.fromBase64(src);
    else { const s = atob(src), n = s.length; bytes = new Uint8Array(n); for (let i = 0; i < n; i++) bytes[i] = s.charCodeAt(i); }
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
    const decoder = new TextDecoder('utf-8',{fatal:true});
    let off=0, text='';
    try {
      for (;;) {
        const {value,done}=await stream.read();
        if (done) break;
        valid(off+value.length<=limit);
        if (target) target.set(value,off);
        else text+=decoder.decode(value,{stream:true});
        off+=value.length;
      }
    } finally { await stream.cancel().catch(()=>{}); }
    if (target) valid(off===limit);
    else return JSON.parse(text+decoder.decode());
  }
  // Restore shared references (town.buildings, lots, rail lines) in two passes.
  function graph(table) {
    valid(Array.isArray(table) && table.length<2000000);
    const nodes=table.map(([kind,v])=>{
      valid(Array.isArray(v));
      switch(kind) {
        case 'a': return [];
        case 'o': return {};
        case 'm': return new Map();
        case 'u': return Uint8Array.from(v);
        default: throw Error('Bilinmeyen kayıt türü');
      }
    });
    function read(v) {
      if (v===null || typeof v!=='object') return v;
      valid(Array.isArray(v) && v.length===1 && int(v[0],0,nodes.length-1));
      return nodes[v[0]];
    }
    table.forEach(([kind,list],i)=>{
      const node=nodes[i];
      if (kind==='a') for (const v of list) node.push(read(v));
      if (kind==='m') for (const [k,v] of list) node.set(read(k),read(v));
      if (kind==='o') for (const [k,v] of list) {
        valid(typeof k==='string' && !['__proto__','prototype','constructor'].includes(k));
        node[k]=read(v);
      }
    });
    return nodes[0];
  }
  function indexSites(w,sites) {
    valid(Array.isArray(sites) && sites.length<=5000);
    const ids=new Map(), cells=new Map(), sectors=new Map();
    for (const s of sites) {
      valid(typeof s.id==='string' && /^d[a-z0-9]{4,40}$/.test(s.id) && !ids.has(s.id));
      valid(int(s.x,0,WW-1) && int(s.y,0,WH-1) && int(s.object,0,127));
      const i=s.y*WW+s.x, b=w.buildings[w.bid[i]];
      valid(!cells.has(i) && s.object===w.obj[i] && (s.building ?
        b?.enter && b.type===s.building.type && s.x===b.x+s.lx && s.y===b.y+s.ly : !b));
      valid([s.title,s.text,s.action,s.hint,s.key,s.requires].every(v=>typeof v==='string' && v.length<=4000));
      valid(has(actions,s.action) && ['any','day','night'].includes(s.when) && (!s.key || has(ITEMS,s.key)));
      valid(int(s.reach,1,100) && int(s.days,0,3650) && Number.isFinite(s.cash) && s.cash>=0 && s.cash<=100000);
      valid(Array.isArray(s.loot) && s.loot.length<=40);
      for (const l of s.loot) valid(has(ITEMS,l.item) && int(l.min,1,999) && int(l.max,l.min,999) && int(l.chance,0,100));
      ids.set(s.id,s); cells.set(i,s);
      if (s.action==='decor') continue;
      for (let by=(s.y-s.reach)>>5;by<=((s.y+s.reach)>>5);by++)
        for (let bx=(s.x-s.reach)>>5;bx<=((s.x+s.reach)>>5);bx++) {
          const key=by*1024+bx;
          if(!sectors.has(key)) sectors.set(key,[]);
          sectors.get(key).push(s);
        }
    }
    const checked=new Set();
    for (let s of sites) {
      const path=new Set();
      while (s.requires && !checked.has(s.id)) {
        valid(!path.has(s.id)); path.add(s.id);
        s=ids.get(s.requires); valid(s && s.action!=='decor');
      }
      for (const id of path) checked.add(id);
    }
    w._authored={cells,sectors};
  }
  // Content tag, independent of formatting. A save from another map is moved to this one (js/savekeep.js SaveMove).
  function tag(p) {
    const text=JSON.stringify([p.layers,p.discoveries,p.wideRivers,p.seed,...(p.spans?.length?[p.spans]:[])]);
    let a=2166136261,b=5381;
    for(let i=0;i<text.length;i++){ const c=text.charCodeAt(i);a=Math.imul(a^c,16777619);b=Math.imul(b,33)^c; }
    return 'world4-'+(a>>>0).toString(36)+'-'+(b>>>0).toString(36);
  }
  /* Arka planda hazırlık (menü): iş 8 ms'lik dilimlere bölünür, menü takılmaz. Oyuna girilince (bg = false) kalanı ara vermeden biter */
  let bg=false;
  const pause = () => new Promise(r=>setTimeout(r,12));
  async function slices(steps) { let t=performance.now(); for (const s of steps) { void s; if (bg && performance.now()-t>8) { await pause(); t=performance.now(); } } if (bg) await pause(); }
  async function decode(p, progress=()=>{}) {
    valid(p?.format==='frontiers-end-world' && p.version===4 && p.width===WW && p.height===WH &&
      p.tilePixels===TS && typeof p.wideRivers==='boolean' && (p.seed|0)===p.seed && p.layers);
    const id=tag(p);
    // Internal decoration and NPC variation use the same fixed value as the editor.
    const w=new World(p.seed,p.wideRivers);
    w._mapId=id;
    const grids=['tile','obj','flags','bid','heat','elev','bcell'];
    for (const [i,k] of grids.entries()) {
      progress(Tr('Harita yükleniyor…'),.06+.08*i);
      const buf=new Uint8Array(w[k].buffer);
      await inflate(p.layers[k],buf.byteLength,buf); if (bg) await pause();
    }
    const data=graph(await inflate(p.layers.records,96*1024*1024));
    for(const k of fields) {
      valid(k==='chests'? data[k] instanceof Map : Array.isArray(data[k]));
      w[k]=data[k];
    }
    valid(w.towns.length===TOWNS.length && w.buildings.length<32768);
    for (const t of TOWNS) {
      const town=w.towns.find(q=>q.id===t.id);
      valid(town && Array.isArray(town.buildings) && town.spawn && w.inb(town.spawn.x>>4,town.spawn.y>>4));
    }
    w.buildings.forEach((b,i)=>{
      valid(b.id===i && has(BUILDINGS,b.type) && int(b.w,1,WW) && int(b.h,1,WH)
        && int(b.x,0,WW-b.w) && int(b.y,0,WH-b.h));
      b.def=BUILDINGS[b.type];
    });
    { const T_=w.tile, B_=w.bid, N=WW*WH; let mt=0, b0=0, b1=-1;
      for (let i=0;i<N;i++) { const t=T_[i], b=B_[i]; if (t>mt) mt=t; if (b<b0) b0=b; if (b>b1) b1=b; }
      valid(mt<TINFO.length && b0>=-1 && b1<w.buildings.length); }
    w._ports=w.buildings.filter(b=>b.type==='docks' && b.harborPier);
    for(const b of w._ports)valid(int(b.harborPier.x,0,WW*TS-1)&&int(b.harborPier.y,0,WH*TS-1));
    mountSpans(w,p.spans);
    await slices(RoadBed.steps(w,p.discoveries));   // rayla aynı çizgideki yollar rayın yanına alınır (js/roadbed.js)
    await slices(Bridges.steps(w));   // suyu geçen yollar ve raylar (js/bridges.js)
    indexSites(w,p.discoveries);
    DT.mount(w);   // salonların duvarına dart tahtası (js/darts.js)
    Jail.mount(w);   // şerif ofislerinin hücresi (js/jail.js)
    w._bt=SaveMove.table(w);   // kayda yazılır: harita değişirse eski bina numaraları buradan çevrilir
    w.rng=new RNG(w.seed*7+13);
    progress(Tr('Harita çiziliyor...'),.82);
    await slices(w.costSteps()); await slices(w.solidSteps());
    for (const t of w.towns) {
      const {x,y}=t.spawn;
      if (w.blocked(x,y,5)) {
        // A painted tree may have occupied a starting point. Stay in the same town.
        let free=false;
        for (let r=1;r<=48 && !free;r++) for(let dy=-r;dy<=r && !free;dy++) for(let dx=-r;dx<=r;dx++) {
          if(Math.max(Math.abs(dx),Math.abs(dy))!==r) continue;
          const X=(x>>4)+dx,Y=(y>>4)+dy;
          if(!w.inb(X,Y)||w.bid[Y*WW+X]>=0||w.blocked(X*TS+8,Y*TS+8,5)) continue;
          t.spawn={x:X*TS+8,y:Y*TS+8}; free=true; break;
        }
        valid(free);
      }
    }
    await slices(w.mapSteps(true));   // taslak; asıl resim oyun sürerken gelir (World.mapFill)
    return w;
  }
  /* Harita dosyası (5,9 MB) menüde arka planda indirilir: oyuna girerken ağ beklenmez. Dosya bir kez kullanılır; sonraki
     girişlerde tarayıcının önbelleğinden gelir, sunucuya yalnız değişip değişmediği sorulur */
  let warmed=null;
  const get = async (o) => { const res=await fetch('js/world.json',Object.assign({cache:'no-cache'},o)); if(!res.ok) throw Error(String(res.status)); return res.arrayBuffer(); };
  function warm() {
    if (warmed || window.native?.readWorld || navigator.connection?.saveData) return;
    const p=warmed=get({priority:'low'}); p.catch(()=>{ if (warmed===p) warmed=null; });
  }
  /* Dünya menüde, arka planda bütünüyle hazırlanır; ilk oyuna girişte yükleme ekranı görünmeden kullanılır. Bir kez: oyundan menüye
     dönüldüğünde eski dünya bellekte durur, ikincisi kurulmaz */
  let ahead=null;
  function prep() {
    if (ahead || G.world || G.state!=='menu') return;
    bg=true; const p=ahead=open(()=>{}); p.done=false; p.then(()=>{ p.done=true; },()=>{ if (ahead===p) ahead=null; }).then(()=>{ bg=false; });
  }
  async function open(progress) {
    let p;
    try {
      if (window.native?.readWorld) p=JSON.parse(await window.native.readWorld());
      else {
        const w=warmed; warmed=null;
        const buf=(w && await w.catch(()=>null)) || await get(), text=new TextDecoder().decode(buf); if (bg) await pause();
        p=JSON.parse(text); if (bg) await pause();
      }
      return await decode(p,progress);
    } catch(e) { e.old=p?.format==='frontiers-end-world' && p.version<4; throw e; }
  }
  async function load() {
    const a=ahead; ahead=null; bg=false;
    UI.showLoading(true,!!(a && a.done)); UI.loading(Tr('Harita yükleniyor…'),.01);   // hazırsa yükleme ekranı görünmez, perde kararır
    if (a) try { const w=await a; await pause(); return w; } catch(e) { /* baştan denenir */ }
    try { return await open((label,n)=>UI.loading(label,n)); }
    catch(e) {
      console.warn('world.json',e);
      UI.showLoading(false);
      const msg=e.old ? 'Eski projeyi Dünya Editörü 4 ile aç ve world.json olarak kaydet.'
        : 'js/world.json açılamadı. Dünya Editörü 4 ile kaydettiğin haritayı kontrol et.';
      throw Object.assign(Error(msg),{mapError:true});
    }
  }
  function available(g,s) {
    const w=g.world, P=g.player, state=g.mapProgress;
    if (!P || P.riding || P.carry || !state || (s.requires && !state[s.requires]?.found)) return false;
    const room=w.buildingAtPx(P.x,P.y);
    if(s.building ? room!==w.buildings[w.bid[s.y*WW+s.x]] || room.floor : !!room) return false;
    if (s.when!=='any' && (s.when==='night')!==!!g.isNight) return false;
    const prev=state[s.id];
    if(prev?.found && !prev.pending?.length && (!s.days || g.day<prev.day+s.days))return false;
    return dist2(P.x,P.y,s.x*TS+8,s.y*TS+8)<=(s.reach*TS)**2;
  }
  function visit(g,s) {
    if (!available(g,s)) return;
    const p=g.player;
    if (s.key && !p.has(s.key)) return UI.feed(Tr('Gerekli eşya')+' · '+escapeHtml(ITEMS[s.key].n),'warn');
    let rec=g.mapProgress[s.id];
    if(!rec?.pending?.length) {
      const pending=[];
      for(const l of s.loot) if(Math.random()*100<l.chance)
        pending.push({item:l.item,n:l.min+Math.floor(Math.random()*(l.max-l.min+1))});
      rec=g.mapProgress[s.id]={day:g.day,found:true,pending};
      if(s.cash) p.money=Math.round((p.money+s.cash)*100)/100;
    }
    const got=[];
    for(const l of rec.pending) {
      const n=p.addItem(l.item,l.n);
      if(n)got.push(escapeHtml(ITEMS[l.item].n)+' × '+n);
      l.n-=n;
    }
    rec.pending=rec.pending.filter(l=>l.n>0);
    UI._scanT=0;
    UI.info(escapeHtml(s.title),'<p>'+escapeHtml(s.text||s.hint||s.title).replace(/\n/g,'<br>')+'</p>'+
      (got.length?'<p>'+got.join(' · ')+'</p>':'')+
      (rec.pending.length?'<p>'+Tr('Çantanda yer açıp kalan eşyaları alabilirsin.')+'</p>':''));
  }
  function nearby(g,scan,add) {
    const P=g.player,idx=g.world._authored;
    if(!idx)return;
    const points=idx.sectors.get(((P.y>>4)>>5)*1024+((P.x>>4)>>5));
    if(!points)return;
    for(const s of points) {
      const x=s.x*TS+8,y=s.y*TS+8;
      if(!available(g,s)||scan && dist2(P.x,P.y,x,y)>scan*scan)continue;
      add(x,y,escapeHtml(s.hint||s.title),[{n:Tr(actions[s.action]), e:1,
        check:()=>available(g,s),fn:()=>visit(g,s)}],8,'editor:'+s.id);
    }
  }
  return {load,decode,nearby,warm,prep,get ready() { return !!(ahead && ahead.done); }};
})();
