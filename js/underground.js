'use strict';
// Each entrance shares its surface coordinates with a temporary, enclosed floor.
// Only progress and the active floor number go in the save, never the working grids.
const Underground = (() => {
  // Local furniture positions in the three mountain shelters. The last pair is
  // the unobstructed end of the scrape marks. Never displace an editor discovery.
  const cabins = [
    [684,622,3,3,3,2,O.SACKS,O.CABINET,()=>Tr('Dar dolap'),()=>Tr('Karaçam · Kaçak matbaa')],
    [1264,449,1,2,1,3,O.SACKS,O.DRESSER,()=>Tr('Şifonyer'),()=>Tr('Çifte Yankı · Posta mahzeni')],
    [846,2080,4,1,4,2,O.CHAIR,O.BOOKCASE,()=>Tr('Kitaplık'),()=>Tr('Kızıl Boğaz · Erzak odası')]
  ];
  const at = (b,x,y) => (b.y+y)*WW+b.x+x;
  const point = (b,x,y) => [(b.x+x)*TS+8,(b.y+y)*TS+8];
  function init(g) {
    const w=g.world;
    for (const b of w.buildings) {
      if(b.type!=='hs_shack' || b.home!==undefined) continue;
      const k=cabins.findIndex(c=>c[0]===b.x && c[1]===b.y);
      if(k<0) continue;
      const [,,x,y,u,v,old,obj,label,name]=cabins[k], a=at(b,x,y), z=at(b,u,v);
      if(w.obj[a]!==old || w.obj[z] || w.bid[z]!==b.id || w._authored?.cells.has(a) || w._authored?.cells.has(z)) continue;
      b.secret={k,x,y,u,v,a,z,obj,get label(){return label();},get name(){return name();}};
      arrange(g,b,!!g.depths['slide'+b.id]);
    }
  }
  function arrange(g,b,moved) {
    const w=g.world,s=b.secret;
    w.obj[s.a]=moved?O.TRAPDOOR:s.obj;
    w.obj[s.z]=moved?s.obj:0;
    w.buildingSolid(b);
    w.buildingDirty(b);
  }
  function slide(g,b,moved) {
    const w=g.world,p=g.player,s=b.secret,key='slide'+b.id;
    if(b.floor || w.buildingAtPx(p.x,p.y)!==b || !!g.depths[key]!==moved) return;
    const [x,y]=moved?point(b,s.u,s.v):point(b,s.x,s.y);
    if(dist2(x,y,p.x,p.y)>26**2) return;
    const [tx,ty]=moved?point(b,s.x,s.y):point(b,s.u,s.v);
    const blocks=e=>Math.abs(e.x-tx)<14 && Math.abs(e.y-ty)<14;
    if(blocks(p)||g.ents.some(e=>!e.remove && !e.hide && blocks(e))) return UI.feed(Tr('Biraz yana çekil. Mobilyanın önü kapalı.'),'warn');
    g.depths[key]=!moved;
    arrange(g,b,!moved);
    Audio_.play('door_open',{rate:0.55,vol:0.6});
    UI._scanT=0;
    UI.feed(moved?Tr('Kapak yeniden gizlendi.'):Tr('Tahtaların arasından soğuk hava geliyor. Yerde bir kapak var.'));
  }
  // Corridors are two or more tiles wide. The wall mask drives geometry, sight
  // and movement alike. L goes back, D descends; all other letters are finds.
  // Find format: label, note, item, count, requires a pickaxe, grants the mine heirloom.
  const levels = {
    mine: [
      ['Kırık Makara · Nakliye galerisi',[
        '#########################',
        '##....######.....###...##',
        '##.A..######..B..###.D.##',
        '##....######.....###...##',
        '###..########..######..##',
        '###..########..######..##',
        '###....................##',
        '###....................##',
        '#########..######..######',
        '#########..######..######',
        '##.........####.....#####',
        '##.........####...C.#####',
        '##..E.###..####.....#####',
        '##....###..##############',
        '#########......##########',
        '#########......##########',
        '##########..L..##########',
        '#########################'
      ],{
        A:['Ustabaşının çantası','Eksik yevmiyeleri sayınca on iki kişi çıktı. Çıkış levhasında on bir çentik var.','pocket_watch',1],
        B:['Gümüş damarı','Sondaj deliğinin çevresinde hâlâ işlenmemiş gümüş var.','silver_ore',3,1],
        C:['Yağlı tulum','Cebindeki fişte “Alt katta pompayı durdurma. Elias hâlâ orada.” yazıyor.','jerky',2],
        E:['Demir damarı','Paslı rayların altındaki koyu damar yüzeye kadar çıkmış.','iron_ore',3,1]
      }],
      ['Kırık Makara · Pompa kuyusu',[
        '#########################',
        '##....#########.......###',
        '##..A.#########..B....###',
        '##....#########.......###',
        '##..#############..######',
        '##.................######',
        '##.................######',
        '#####..##############..##',
        '#####..########........##',
        '#####..########....C...##',
        '###.....#######..########',
        '###..E..#######..########',
        '###.....#######..########',
        '#####............########',
        '#####............########',
        '##########....###########',
        '##########..L.###########',
        '#########################'
      ],{
        A:['Bakır isimlik','“Elias Bell, vardiya 12.” İsimliğin ardına kazınmış iki kelime var. “Havalandırmadan çıktım.”','old_coin',3],
        B:['Mühürlü teneke','Kutunun kapağında işçilerin parmak izleri var. İçinde iş kazası tutanakları ve tek bir yüzük kalmış.','gold_ring',1,0,true],
        C:['Altınlı kuvars','Çatlak boyunca uzanan sarı zerreleri ayıkladın.','gold_nugget',2,1],
        E:['Kömür sandığı','Dibinde kalan son çuvalın üzerine “Kışlık, eve götürülecek” yazılmış.','silver_ore',2]
      }]
    ],
    cave: [
      ['Ayı İni · Sarkan taşlar',[
        '#########################',
        '######....#######....####',
        '#####..D...#####..A...###',
        '######.....####.......###',
        '#######..####.....#######',
        '##....#..###....#########',
        '#..B............#########',
        '##.....##.....####....###',
        '##########...........C.##',
        '###########......##...###',
        '######....##...##########',
        '####...........##########',
        '###..E..###....##########',
        '####...####...###########',
        '##########.....##########',
        '##########.....##########',
        '###########.L.###########',
        '#########################'
      ],{
        A:['Sönmüş kamp','Küllerin altında bir çocuk çizimi var. Üçgenler dağ, içi boş bir daire ise kuzeybatıdaki delik.','beans',2],
        B:['Yırtık heybe','Deri içeriden kesilmiş. Heybenin küçük yolcusu kendi yolunu bulmuş olmalı.','jerky',2],
        C:['Kristal damarı','Açık renkli kristallerin altından gümüş çıktı.','silver_ore',2,1],
        E:['Kemik yığını','Bir ayı dişine ince bir zincir geçirilmiş. Zincirin ucunda durmuş bir saat var.','pocket_watch',1]
      }],
      ['Ayı İni · Yankı boşluğu',[
        '#########################',
        '##.....########....######',
        '#...A...######...B...####',
        '#.......#####.........###',
        '##....#######..####...###',
        '###....#####...####...###',
        '####.....###..#####..####',
        '#####........#####....###',
        '#######......####..C...##',
        '####..##..............###',
        '###....#...##.....#######',
        '###.E......###...########',
        '###.......###....########',
        '#####..#####...##########',
        '###########....##########',
        '##########.....##########',
        '##########..L..##########',
        '#########################'
      ],{
        A:['Kil mühür','Bir avuç içi izi, yanında çok daha küçük bir iz. İkisi de aynı tarihte basılmış.','old_coin',4],
        B:['Kuvars cebi','Kuru derenin son kıvrımında ağır altın parçaları kalmış.','gold_nugget',1,1],
        C:['Beze sarılı resim','Üç dağın altına iki kişi çizilmiş. Arkasında “Babam beni burada buldu” yazıyor.','gold_ring',1],
        E:['Terk edilmiş kamp','Kuru otların arasında kullanılmamış bir şişe var.','snake_oil',1]
      }]
    ]
  };
  const basements=[
    [['#########','#A..#..B#','#...#...#','#.......#','#.##..#.#','#...L...#','#########'],{
      A:['Harf kasası','Kurşun harfler arasında şerifin adının tek parça dökümü var. Birileri onu sık sık basıyormuş.','silver_ore',2],
      B:['Son prova','Aranıyor ilanının arkasına gerçek ihbarcının adı basılmış. Mürekkep henüz dağılmamış.','old_coin',3]}],
    [['#########','#..A#..B#','#.#.#...#','#.#...#.#','#...#...#','#L..#...#','#########'],{
      A:['Teslim defteri','Altı mektuba aynı gün “alıcı taşındı” damgası vurulmuş. Altısı da burada.','pocket_watch',1],
      B:['Dikişli zarf','Zarfın içinde bir alyans var. “Postacı seni bulana kadar her kış aynısından yaptıracağım.”','gold_ring',1]}],
    [['#########','#A......#','#..###..#','#....#..#','#.#..#..#','#B#....L#','#########'],{
      A:['Duvar çentiği','Yirmi yedi gün boyunca her sabah bir çizik. Son satırda “Köprü açıldı” yazıyor.','jerky',3],
      B:['Sahte dip','Konserve etiketlerinde aynı el yazısı var. Bir kutu diğerlerinden çok daha ağır.','gold_nugget',1]}]
  ];
  function plan(b,level) {
    if(b.secret) return level===0 ? [b.secret.name,...basements[b.secret.k]] : null;
    return b.type==='mineentrance' ? levels[b.cave?'cave':'mine'][level] : null;
  }
  const fields=['tile','flags','bid','solid','obj'];
  // The 3D surface scene stays as it was while the player is below (view3d.js
  // draws only the active floor), so only the building part is rebuilt there.
  function quietly(w,fn) {
    w._quiet=true;
    try { fn(); } finally { w._quiet=false; }
  }
  function refresh(w,b) {
    quietly(w,()=>{
      w.buildingDirty(b);
      for(let y=b.y>>3;y<=(b.y+b.h-1)>>3;y++) for(let x=b.x>>3;x<=(b.x+b.w-1)>>3;x++)
        w.invalidateChunkAt(x*128,y*128,true);
    });
    UI._scanT=0;
  }
  function close(g,b) {
    const w=g.world,d=b.depth;
    if(!d) return false;
    for(const [i,values] of d.tiles) fields.forEach((key,j)=>w[key][i]=values[j]);
    refresh(w,b);
    Object.assign(b,d.surface);
    delete b.depth;
    w._below=w._surf=null;
    g.upB=null;
    g.insideB=null;
    refresh(w,b);
    return true;
  }
  function open(g,b,level,origin) {
    const data=plan(b,level);
    if(!data || g.upB) return false;
    const [name,rows,finds]=data,w=g.world;
    const width=rows[0].length,height=rows.length;
    const x0=clamp(b.x+Math.floor((b.w-width)/2),1,WW-width-1);
    const y0=clamp(b.y+b.h-height,1,WH-height-1);
    const tiles=[],surface={};
    for(const k of ['x','y','w','h','enter','facing','floor','doorI']) surface[k]=b[k];
    const d={level,rows,name,tiles,surface,origin,spots:[],kind:b.secret?'cellar':b.cave?'cave':'mine'};
    Object.assign(b,{x:x0,y:y0,w:width,h:height,enter:true,facing:0,floor:-1,doorI:-1,depth:d});
    for(let y=0;y<height;y++) for(let x=0;x<width;x++) {
      const i=at(b,x,y),ch=rows[y][x];
      tiles.push([i,fields.map(key=>w[key][i])]);
      w.bid[i]=b.id; w.tile[i]=T.COBBLE; w.flags[i]=25;
      w.obj[i]=0; w.solid[i]=ch==='.'?0:1;
      if(ch==='#') w.obj[i]=O.RUBBLE;
      else if(ch!=='.') {
        const key='below'+b.id+'_'+level+ch, find=finds[ch];
        const spot={x,y,ch,i,key,find,empty:!!g.depths[key]?.done};
        d.spots.push(spot);
        if(ch==='L') d.hatch=[x,y];
        w.obj[i]=ch==='L'?O.LADDER:ch==='D'?O.TRAPDOOR:find[4]?O.ORE:O.CRATE;
      }
    }
    w._below=b;
    w._surf=new Map(tiles);
    g.upB=g.insideB=b;
    g.exitB=null;
    if(typeof Bubbles!=='undefined') Bubbles.clear();
    refresh(w,b);
    return true;
  }
  function place(g,x,y,ang) {
    const p=g.player;
    Object.assign(p,{x,y,ang,vx:0,vy:0,mv:0});
    g.cam.x=x; g.cam.y=y;
    g.insideB=g.world.buildingAtPx(x,y);
  }
  function land(g,b,ch) {
    const s=b.depth.spots.find(t=>t.ch===ch);
    for(const [dx,dy] of [[0,-1],[0,1],[1,0],[-1,0]]) {
      if(b.depth.rows[s.y+dy][s.x+dx]!=='.') continue;
      place(g,...point(b,s.x+dx,s.y+dy),Math.atan2(-dy,-dx));
      return;
    }
  }
  function enter(g,b) {
    const p=g.player;
    if(!b || g.upB || p.riding || p.carry || p.rope || g.skiff?.aboard) return;
    if(b.secret) {
      if(!g.depths['slide'+b.id] || g.world.buildingAtPx(p.x,p.y)!==b ||
         dist2(p.x,p.y,...point(b,b.secret.x,b.secret.y))>26**2) return;
    } else {
      if(b.type!=='mineentrance' || dist2(p.x,p.y,b.door.x,b.door.y)>26**2) return;
      if(!p.has('lantern')) return UI.feed(Tr('Girmek için bir fener edin.'),'warn');
    }
    if(g.law.level>0) return UI.feed(Tr('Önce kanundan kurtulmalısın.'),'warn');
    UI.fade(()=>{
      if(g.player!==p || g.upB || !open(g,b,0,[p.x,p.y,p.ang])) return;
      b.depth.litBefore=!!p.lantern;
      if(p.has('lantern')) p.lantern=true;
      land(g,b,'L');
      g.qEvent(b.secret?'cellar':'explore',b);
      UI.help(Tr(b.depth.name)+' · '+Tr('Geri dönmek için merdivene yaklaş.'),5);
    },Tr('Aşağı iniyorsun…'),true);
  }
  function traverse(g,b,spot) {
    const d=b.depth, target=d.level+(spot.ch==='D'?1:-1);
    UI.fade(()=>{
      if(g.upB!==b || b.depth!==d) return;
      close(g,b);
      if(target<0 || !open(g,b,target,d.origin)) {
        place(g,...d.origin);
        g.player.lantern=!!d.litBefore && g.player.has('lantern');
        return;
      }
      b.depth.litBefore=d.litBefore;
      land(g,b,target>d.level?'L':'D');
      UI.feed(Tr(b.depth.name));
    },target<0?Tr('Yukarı çıkıyorsun…'):Tr(plan(b,target)[0]),true);
  }
  function collect(g,b,s) {
    const [label,note,item,n,ore,heir]=s.find, p=g.player;
    if(s.empty) return;
    if(ore && !p.has('pickaxe')) return UI.feed(Tr('Bu damar için kazma gerekli.'),'warn');
    const record=g.depths[s.key] ||= {left:n};
    const got=p.addItem(item,record.left,true);
    record.left-=got;
    if(got && item==='gold_nugget') g.stat('nuggets',got);
    if(record.left===0) {
      s.empty=record.done=true;
      if(ore) g.skillXp('strength',3);
      if(heir) g.heirSource('mine',Tr('Paslı teneke kutunun dibinde yakut bir broş parlıyor.'));
      quietly(g.world,()=>g.world.buildingDirty(b));
    }
    UI._scanT=0;
    UI.info(Tr(label),'<p>'+Tr(note)+'</p>'+(got?'<p>'+ITEMS[item].n+' × '+got+'</p>':'')+
      (record.left?'<p>'+Tr('Yer açıp kalanları alabilirsin.')+'</p>':''));
  }
  function targets(g,b,scan,toolsOnly) {
    const p=g.player,d=b.depth,hits=[];
    for(const s of d.spots) {
      if(s.empty) continue;
      const [x,y]=point(b,s.x,s.y), r=dist(p.x,p.y,x,y);
      if(r>(scan||25)) continue;
      const valid=()=>g.upB===b && b.depth===d && !s.empty && dist2(p.x,p.y,x,y)<=25**2;
      const down=s.ch==='D', ore=s.find?.[4];
      const action=s.find?
        {n:ore?Tr('Cevheri kaz'):Tr('Araştır'),hold:ore?1.7:0.85,kneel:ore?'work':'chest',toolId:ore?'pickaxe':undefined}:
        {n:down?Tr('Alt geçide in'):d.level?Tr('Üst geçide çık'):Tr('Yüzeye çık')};
      if(toolsOnly && !action.toolId) continue;
      action.check=valid;
      action.fail=()=>UI.feed(Tr('Biraz daha yaklaş.'),'warn');
      action.fn=()=>{ if(valid()) s.find?collect(g,b,s):traverse(g,b,s); };
      hits.push({x,y,key:s.key,d:r,label:Tr(s.find?s.find[0]:down?'Derin geçit':'Merdiven'),actions:[action]});
    }
    hits.sort((a,b)=>a.d-b.d);
    return scan||toolsOnly?hits:hits[0]||null;
  }
  function surface(g,b,scan,add) {
    if(!b?.secret || b.floor) return;
    const s=b.secret,p=g.player,moved=!!g.depths['slide'+b.id];
    const [x,y]=moved?point(b,s.u,s.v):point(b,s.x,s.y);
    if(dist2(p.x,p.y,x,y)<=(scan||25)**2) add(x,y,Tr(s.label)+' · '+Tr('Yerde sürtünme izleri'),
      [{n:moved?Tr('Yerine çek'):Tr('Yana kaydır'),hold:1.1,kneel:'work',fn:()=>slide(g,b,moved)}],5);
    if(!moved) return;
    const [hx,hy]=point(b,s.x,s.y);
    if(dist2(p.x,p.y,hx,hy)<=(scan||25)**2) add(hx,hy,Tr('Gizli kapak'),[{n:Tr('Bodruma in'),fn:()=>enter(g,b)}],7);
  }
  function restore(g,save) {
    const b=g.world.buildings[save.upB],d=save.below,p=g.player;
    if(!b || !d || save.upF!==-1 || ![0,1].includes(d.level) || !Array.isArray(d.origin) ||
       d.origin.length!==3 || !d.origin.every(Number.isFinite) || !plan(b,d.level)) return;
    if(!open(g,b,d.level,d.origin)) return;
    if(g.world.buildingAtPx(p.x,p.y)!==b || g.world.blocked(p.x,p.y,4)) land(g,b,'L');
    b.depth.litBefore=!!d.litBefore;
    p.lantern=!!d.lit && p.has('lantern');
    return true;
  }
  return {init,enter,targets,surface,restore,close};
})();
