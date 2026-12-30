'use strict';
/* =====================================================================
   3B ÇİZİM — oyun dünyasından durağan sahne parçaları
   Binalar (duvarlar oyunun çarpışma düzenine oturur: arka duvar ilk karo sırası, yan duvarlar 5 px, ön duvar
   4 px, kapı karosu açık; iç mekân eşyaları world.obj'tan), dış nesneler (16×16 karoluk bloklar), demiryolu ve
   zemin penceresi ayrı ayrı kurulur: js/view3d.js bunları kameranın çevresinde akıtır (yakındakini kurar,
   uzaklaşanı atar). Koordinatlar dünya pikseli (X = px, Z = py, Y yukarı); bina parçası yalnızca kendi
   binasını, nesne bloğu yalnızca kendi karolarını, ray parçası orta noktası kendi alanında kalan ray
   dilimlerini içerir: parçalar birbirine binmez, aralarında boşluk kalmaz.
   ===================================================================== */
(() => {
  const { M4, C, shade, mixc, INK, MAT, F, SIDE, RNG, Mesh, GPUMesh, MeshRange, P3, FURN } = D3;

  /* iç mekân tarzı (js/sprites.js içindeki STD tablosunun kopyası): [zemin, duvar] */
  const STD = {
    general: [['plank', '#7a5a3a'], ['paper', '#7e6044']], saloon: [['plank', '#5e4028'], ['paper', '#6a2a24']], sheriff: [['plank', '#6e5a40'], ['plankv', '#8a7a60']],
    doctor: [['plank', '#a08a6a'], ['plaster', '#d8d0c0']], gunsmith: [['plank', '#6a4a30'], ['plankv', '#5e4e3e']], butcher: [['plank', '#8a6a4a'], ['plaster', '#bfae94']],
    stable: [['straw', '#8a7250'], ['plankv', '#7a5a38']], barn: [['straw', '#8a7250'], ['plankv', '#7a2e22']], bank: [['checker', '#8a7a64'], ['paper', '#2e4234']],
    station: [['plank', '#6a5a44'], ['paper', '#6a5e4a']], church: [['plank', '#9a7a52'], ['plaster', '#e8e0d0']], land: [['plank', '#7a5a3a'], ['paper', '#8a7a5a']], school: [['plank', '#8a6844'], ['plaster', '#d8d4bc']],
    barber: [['hex', '#dcd6c8'], ['paper', '#b8a890']], tailor: [['plank', '#7a5a3a'], ['paper', '#7a6078']], fence: [['plank', '#4e3a28'], ['plankv', '#4a3a2a']],
    mine: [['plank', '#6a5a48'], ['plankv', '#5a5048']], lumber: [['plank', '#8a6a44'], ['plankv', '#7a5a34']], docks: [['plank', '#6a6258'], ['plankv', '#5a5a54']],
    ranch: [['plank', '#7a5a3a'], ['log', '#7a5434']], house: [['plank', '#7a5a3a'], ['paper', '#8a7058']], property: [['plank', '#7a5a3a'], ['log', '#7a5434']],
    cabin: [['plank', '#5a4430'], ['log', '#5a3a1e']], hs_shack: [['plank', '#6a5038'], ['plankv', '#6a4a2e']], hs_cabin: [['plank', '#6e5236'], ['log', '#6a4424']],
    hs_house: [['plank', '#7a5a3a'], ['paper', '#9a8262']], bakery: [['brick', '#9a5a3a'], ['plaster', '#d8c8a8']], smith: [['stone', '#5a5550'], ['brick', '#6a3a2a']],
    pharmacy: [['hex', '#e8e4da'], ['paper', '#3a5a4a']], laundry: [['plank', '#7a6c5c'], ['plaster', '#c8c8c0']], gambling: [['plank', '#4a3020'], ['paper', '#5a1a1a']],
    brewery: [['brick', '#7a4a30'], ['brick', '#7a4a30']], mill: [['plank', '#9a8060'], ['plankv', '#8a7050']], county: [['plank', '#6e5232'], ['paper', '#8a8468']],
    post: [['plank', '#7a5a3a'], ['paper', '#5a6a70']], warehouse: [['plank', '#7a6a50'], ['plankv', '#6a5a48']], cantina: [['hex', '#9e5a3c'], ['plaster', '#d8b888']],
    armsworks: [['wide', '#5e4d3a'], ['brick', '#7d5b4c']], fabhq: [['wide', '#6e5232'], ['paper', '#4e5a52']], fabmess: [['wide', '#74603f'], ['plaster', '#b5a88c']], fabstore: [['plank', '#665540'], ['brick', '#75564a']], barracks: [['plank', '#6a5a42'], ['plankv', '#7a6a4e']], forthq: [['wide', '#6e5232'], ['paper', '#4a5a6e']], armory: [['stone', '#5a5650'], ['brick', '#5e5a54']], sutler: [['plank', '#6e5a3e'], ['plankv', '#7e6a4a']],
    guardhut: [['plank', '#665540'], ['plankv', '#74644a']], cellblock: [['stone', '#55524c'], ['brick', '#66625c']], warden: [['plank', '#5e4a34'], ['plaster', '#8c8878']],
    hotel: [['plank', '#7a5434'], ['paper', '#6a4a3a']], ruin: [['plank', '#5a4834'], ['plankv', '#5e4e3e']],
  };
  const lum = (h) => { const c = C(h); return c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11; };
  const FLOORMAT = { marble: MAT.CHECK, plank: MAT.FLOOR, straw: MAT.STRAW, checker: MAT.CHECK, hex: MAT.CHECK, brick: MAT.STONE, stone: MAT.STONE, parquet: MAT.FLOOR, ttile: MAT.CHECK, wide: MAT.FLOOR };
  const WALLMAT = { tile: MAT.PLASTER, paper: MAT.PAPER, plaster: MAT.PLASTER, plankv: MAT.PLANKV, log: MAT.LOG, brick: MAT.BRICK, stripe: MAT.PAPER, damask: MAT.PAPER, panel: MAT.PLANKV };
  // yalancı cepheli dükkânlar (geri kalanlar beşik çatılı)
  const GABLE = new Set(['house', 'church', 'school', 'stable', 'barn', 'cabin', 'ranch', 'hs_shack', 'hs_cabin', 'hs_house', 'property', 'ruin', 'hermit', 'mill', 'lumber', 'warehouse', 'docks', 'mine', 'barracks', 'guardhut', 'sutler', 'cellblock', 'fabmess']);
  const GABLE_Z = new Set(['church', 'school', 'stable', 'barn', 'mill']);   // alınlığı sokağa bakan
  const LOGW = new Set(['cabin', 'hs_cabin', 'ranch']);
  // oyuncunun tasarladığı evin cephe ve çatı malzemeleri (js/homestead.js b.ext; HOME_FACADES, HOME_ROOFS)
  const EXT_MAT = { plank: MAT.PLANKV, paint: MAT.PLANKH, log: MAT.LOG, adobe: MAT.PLASTER, brick: MAT.BRICK, stone: MAT.STONE };
  const ROOF_MAT = { shingle: MAT.SHINGLE, tin: MAT.TIN, tile: MAT.CLAYTILE, slate: MAT.SHINGLE };
  const BACKWALL_O = new Set([O.SHELF, O.BOOKCASE, O.CABINET, O.WARDROBE, O.DRESSER, O.GCLOCK, O.FIREPLACE, O.OVEN, O.ORGAN, O.RACK, O.WASHSTAND, O.SAFE,
    O.ICEBOX, O.DRACK, O.BOTTLES, O.HUMID, O.HOOKS, O.DARTBOARD]);
  const HEARTHS = new Set([O.FIREPLACE, O.STOVE, O.FORGE, O.OVEN]);

  /* tabela yazısı: 2D ve Melez'deki yazının (SIGN_TEXT) aynısı, 5x7'lik piksel harflerle (satır başına 5 bit; en soldaki
     sütun 16). Yazı tipine bağlı değildir: her bilgisayarda aynı görünür. Harfin her pikseli bir dünya birimi: Tam
     çözünürlükte 2x2, Yarım'da tek ekran pikseli, hiçbirinde satır ya da sütun düşmez; dikeyde kameranın 38° eğiminin
     kısaltması karşılanır (1/cos 38°). Yazı satır satır birleşik şeritlere ayrılır: [x0, x1, y] (harf pikseli) */
  const FONT5 = {
    A: [14, 17, 17, 31, 17, 17, 17], B: [30, 17, 17, 30, 17, 17, 30], C: [14, 17, 16, 16, 16, 17, 14], D: [30, 17, 17, 17, 17, 17, 30],
    E: [31, 16, 16, 30, 16, 16, 31], F: [31, 16, 16, 30, 16, 16, 16], G: [14, 17, 16, 23, 17, 17, 15], H: [17, 17, 17, 31, 17, 17, 17],
    I: [14, 4, 4, 4, 4, 4, 14], J: [7, 2, 2, 2, 2, 18, 12], K: [17, 18, 20, 24, 20, 18, 17], L: [16, 16, 16, 16, 16, 16, 31],
    M: [17, 27, 21, 21, 17, 17, 17], N: [17, 17, 25, 21, 19, 17, 17], O: [14, 17, 17, 17, 17, 17, 14], P: [30, 17, 17, 30, 16, 16, 16],
    Q: [14, 17, 17, 17, 21, 18, 13], R: [30, 17, 17, 30, 20, 18, 17], S: [15, 16, 16, 14, 1, 1, 30], T: [31, 4, 4, 4, 4, 4, 4],
    U: [17, 17, 17, 17, 17, 17, 14], V: [17, 17, 17, 17, 17, 10, 4], W: [17, 17, 17, 21, 21, 21, 10], X: [17, 17, 10, 4, 10, 17, 17],
    Y: [17, 17, 17, 10, 4, 4, 4], Z: [31, 1, 2, 4, 8, 16, 31], '&': [12, 18, 20, 8, 21, 18, 13],
    0: [14, 17, 19, 21, 25, 17, 14], 1: [4, 12, 4, 4, 4, 4, 14], 2: [14, 17, 1, 2, 4, 8, 31], 3: [31, 2, 4, 2, 1, 17, 14],
    4: [2, 6, 10, 18, 31, 2, 2], 5: [31, 16, 30, 1, 1, 17, 14], 6: [6, 8, 16, 30, 17, 17, 14], 7: [31, 1, 2, 4, 8, 8, 8],
    8: [14, 17, 17, 14, 17, 17, 14], 9: [14, 17, 17, 15, 1, 2, 12], '.': [0, 0, 0, 0, 0, 12, 12], '-': [0, 0, 0, 31, 0, 0, 0],
    "'": [12, 4, 8, 0, 0, 0, 0],
    Ç: [14, 17, 16, 16, 17, 14, 4], Ğ: [10, 4, 15, 16, 19, 17, 15], İ: [4, 0, 14, 4, 4, 4, 14], Ö: [10, 0, 14, 17, 17, 17, 14], Ş: [15, 16, 14, 1, 17, 14, 4], Ü: [10, 0, 17, 17, 17, 17, 14],
  };
  const SIGN_RUNS = new Map();
  function signRuns(txt) {
    let R = SIGN_RUNS.get(txt);
    if (R) return R;
    const runs = [];
    let x = 0, x1 = 0;
    for (const ch of String(txt).toUpperCase()) {
      const g = FONT5[ch];
      if (!g) { x += 4; continue; }   // boşluk (ve tabloda olmayan işaret): sözcük arası 5 piksel
      for (let y = 0; y < 7; y++) {
        let st = -1;
        for (let c = 0; c <= 5; c++) {
          const on = c < 5 && ((g[y] >> (4 - c)) & 1);
          if (on && st < 0) st = c;
          else if (!on && st >= 0) { runs.push([x + st, x + c, y]); x1 = Math.max(x1, x + c); st = -1; }
        }
      }
      x += 6;
    }
    R = { runs, x0: 0, x1, y0: 0, y1: runs.length ? 7 : 0 };
    SIGN_RUNS.set(txt, R);
    return R;
  }
  /* yazıyı iç levhanın ön yüzüne (z) ortalayarak işle (pw, ph: iç levhanın yarım ölçüleri). Levhaya sığmazsa küçülür
     (tabelalar yazıya göre genişlediğinden olmaz) */
  const SIGN_KY = 1 / Math.cos(38 * Math.PI / 180);
  function signText(m, txt, cx, cy, z, pw, ph, col) {
    const R = signRuns(txt), tw = R.x1 - R.x0, th = R.y1 - R.y0;
    if (!R.runs.length || tw <= 0 || th <= 0) return false;
    const f = Math.min(1, (pw * 2 - 2) / tw, ph * 2 * 0.98 / (th * SIGN_KY)), kx = f, ky = SIGN_KY * f;
    const left = cx - tw * kx / 2, top = cy + th * ky / 2, n = [0, 0, 1];
    for (const [a, e, y] of R.runs) {
      const xa = left + (a - R.x0) * kx, xb = left + (e - R.x0) * kx, ya = top - (y - R.y0) * ky, yb = ya - ky;
      m.quad([xa, yb, z], [xb, yb, z], [xb, ya, z], [xa, ya, z], col, n);
    }
    return true;
  }

  /* ---------------- bina ---------------- */
  const wallH = (b) => b.def.tall ? 52 : b.type === 'house' || b.type.startsWith('hs_') ? 34 : b.type === 'church' ? 44 : 38;
  // The exterior and the active level use the same streamed building slot.
  function portal(b,m,X,Z,rng) {
    const x=X+b.w*8, z=Z+b.h*16;
    m.set({mat:MAT.STONE,flags:0});
    m.box(x,12,z-17,28,12,12,C('#413a34'));
    for(const side of [-1,1]) for(let j=0;j<4;j++)
      P3.rock(m,x+side*(24+rng()*6),j*5,z-7-rng()*10,12+rng()*4,rng,'#56514a');
    for(let j=-2;j<=2;j++) P3.rock(m,x+j*10,25+7*Math.cos(j),z-14,13,rng,'#4d4841');
    m.set({mat:MAT.SOLID});
    m.box(x,12,z-3.6,13,12,1.6,C('#0c0a09'));
    if(b.cave) {
      for(const side of [-1,1]) P3.rock(m,x+side*13,20,z-3,7,rng,'#585651');
    } else {
      m.set({mat:MAT.PLANKV});
      for(const side of [-1,1]) m.box(x+side*13,13,z-1,2,13,2,C('#70482a'));
      m.set({mat:MAT.PLANKH});
      m.box(x,26,z-1,17,2,2,C('#7c5432'));
      for(let j=0;j<5;j++) m.box(x,0.4,z+5*j,9,0.45,1.2,C('#563d28'));
      m.set({mat:MAT.SOLID});
      for(const side of [-1,1]) m.box(x+side*5,1.2,z+10,0.45,0.5,12,C('#524a40'));
    }
    return {m,Hw:38,extra:{}};
  }
  function underground(b,m,X,Z,rng) {
    const d=b.depth, rows=d.rows, mine=d.kind==='mine', cellar=d.kind==='cellar';
    const stone=C(cellar?'#60574e':mine?'#574837':'#434851'), wood=C('#785230');
    m.set({mat:MAT.STONE,flags:0});
    m.box(X+b.w*8,0,Z+b.h*8,b.w*8,0.4,b.h*8,shade(stone,-0.15));
    const free=(x,y)=>rows[y]?.[x] && rows[y][x]!=='#' ? 1 : 0;
    // The walls and props between the camera and the gallery step aside just
    // like a building cutaway, whichever way the camera turns: the stones sink
    // and the timber disappears, so the player never walks beneath the rubble.
    const facing=(dx,dz)=>dx||dz ? (Math.atan2(dz,dx)/(2*Math.PI)+1)%1 : SIDE.any;
    const prop=(x,z,dx,dz)=>{
      m.push(M4.mul(M4.translate(x+8.8*dx,0,z+8.8*dz),M4.rotY(Math.atan2(dx,dz))));
      m.set({mat:MAT.PLANKV,flags:F.HIDECUT,param:facing(-dx,-dz)});
      m.box(0,8.6,0,1.3,8.6,1.3,wood);
      m.set({mat:MAT.PLANKH});
      m.box(0,18.2,-0.2,7.4,1.2,1.7,shade(wood,0.06));
      for(const s of [-1,1]) {
        m.push(M4.mul(M4.translate(3*s,14.4,0),M4.rotZ(s*-0.72)));
        m.box(0,0,0,0.7,3.9,0.8,shade(wood,-0.1));
        m.pop();
      }
      m.pop();
      m.set({flags:0,param:0});
    };
    for(let j=0;j<b.h;j++) for(let i=0;i<b.w;i++){
      const x=X+16*i+8,z=Z+16*j+8;
      if(rows[j][i]==='#') {
        const edge=free(i-1,j)||free(i+1,j)||free(i,j-1)||free(i,j+1);
        const h=cellar?8:edge?4+rng()*4:9;
        const W=free(i-1,j),E=free(i+1,j),N=free(i,j-1),S=free(i,j+1);
        m.set({mat:MAT.STONE,flags:edge?F.CUT:0,param:edge?facing(W-E,N-S):0});
        m.box(x,h/2,z,8,h/2,8,shade(stone,-0.32),{top:C('#211e1d')});
        if(edge && !cellar) P3.rock(m,x,h-2,z,6+2*rng(),rng,mine?'#534537':'#41464c');
        m.set({flags:0,param:0});
        if(edge && mine && (i+j)%3===0) for(const [on,dx,dz] of [[N,0,-1],[S,0,1],[W,-1,0],[E,1,0]]) if(on) prop(x,z,dx,dz);
      } else if(mine && rows[j][i]==='.' && free(i-1,j) && free(i+1,j) && !free(i,j-1)){
        m.set({mat:MAT.PLANKH});
        for(let k=-1;k<=1;k++) m.box(x+5.4*k,0.7,z,1,0.35,6,wood);
        m.set({mat:MAT.SOLID});
        for(const s of [-1,1]) m.box(x,1.3,z+s*4,8,0.45,0.48,C('#716354'));
      } else if(!cellar && rng()<0.22) {
        for(let k=0;k<3;k++) P3.rock(m,x+rng()*9-5,0.3,z+rng()*8-4,0.5+rng(),rng);
      }
    }
    for(const s of d.spots){
      const x=X+s.x*16+8,z=Z+s.y*16+8;
      m.set({mat:MAT.SOLID,flags:0});
      if(s.ch==='L') FURN.ladder(m,x,z+9,21,0);
      else if(s.ch==='D') FURN.trapdoor(m,x,z);
      else if(s.find[4]) {
        if(s.empty) P3.rock(m,x,0,z,4,rng);
        else P3.ore(m,x,0.4,z,rng,s.find[2]==='gold_nugget');
      } else if(cellar && s.ch==='A' && b.secret.k===0) {
        FURN.table(m,x,z,6,false,rng);
        m.set({mat:MAT.SOLID,flags:0});
        m.box(x,10,z,4,1,4,C('#39332c'));
        for(const v of [-3,3]) m.box(x+v,15,z,0.5,5,0.7,wood);
        m.box(x,20,z,4,0.8,1,wood);
        m.box(x,16,z,0.55,4,0.55,C('#88827d'));
        m.box(x,13,z,3,0.7,3,wood);
      } else if(cellar && b.secret.k===1 && s.ch==='A') FURN.bookcase(m,x,z-6,rng);
      else if(cellar && b.secret.k===2 && s.ch==='A') FURN.shelf(m,x,z-6,rng);
      else if(cellar && s.ch==='B') FURN.dresser(m,x,z-6,s.empty,true);
      else if(s.empty) {
        m.box(x,1,z,5,0.6,5,wood);
        for(const v of [-1,1]) m.box(x+v*5,3,z,0.6,2.5,5,wood);
        for(const v of [-1,1]) m.box(x,3,z+v*5,5,2.5,0.6,wood);
      } else {
        P3.crate(m,x,0.4,z,5,'#88613b');
        m.set({mat:MAT.SOLID,flags:0});
        m.box(x,10.6,z,2.7,0.15,1.8,C('#efe0af'));
      }
    }
    return {m,Hw:30,extra:{}};
  }
  function building(b, W, OX, OZ) {
    const m = new Mesh(24000);
    const d = b.def, type = b.type, rng = RNG(b.x * 977 + b.y * 131 + 7);
    const X0 = b.x * 16 - OX, Z0 = b.y * 16 - OZ, Wd = b.w * 16, Hd = b.h * 16, X1 = X0 + Wd, Z1 = Z0 + Hd;
    if(b.depth) return underground(b,m,X0,Z0,rng);
    if(type==='mineentrance') return portal(b,m,X0,Z0,rng);
    const gable = GABLE.has(type), gz = GABLE_Z.has(type);
    const HX = b.ext, LK = typeof BLook !== 'undefined' ? BLook.of(b) : null;   // oyuncunun tasarladığı ev: cephe ve çatı malzemesi, renkleri, pervaz, veranda; öbür binalarda seviyenin görünüşü (js/bldlook.js)
    const Hw = (LK && LK.Hw) || wallH(b);
    const wallC = C(HX ? HX.fc : LK ? LK.wall : d.wall || '#8a6a48'), roofC = C(HX ? HX.rc : LK ? LK.roof : d.roof || '#4a3424'), trim = HX ? C(HX.tr) : LK && LK.trim ? C(LK.trim) : mixc(wallC, C('#e8dcc0'), 0.55);
    const extMat = HX ? EXT_MAT[HX.fa] || MAT.PLANKH : LK && LK.mat ? LK.mat : d.brick ? MAT.BRICK : d.stone ? MAT.STONE : LOGW.has(type) ? MAT.LOG : type === 'stable' || type === 'barn' ? MAT.PLANKV : type === 'church' || type === 'doctor' ? MAT.PLASTER : MAT.PLANKH;
    const roofMat = HX ? ROOF_MAT[HX.ro] || MAT.SHINGLE : MAT.SHINGLE;
    const S = (LK && b.enter && b.floor !== -1 && BLook.inside(b, LK.lv)) || STD[type] || [['plank', '#7a5a3a'], ['paper', '#8a7058']];
    const enter = b.enter, cel = enter && b.floor === -1;   // harabenin mahzeni (js/ruins.js): taş döşeme ve duvar, kapı ve pencere yok
    const spa = cel && type === 'hotel';   // otelin bodrumu: banyolar (js/world.js HOTEL_DOWN); taş döşeme, badanalı duvar
    const flMat = cel ? MAT.STONE : FLOORMAT[S[0][0]] || MAT.FLOOR, flC = b.burnt ? C('#352c26') : cel ? C(spa ? '#7a746a' : '#4e4842') : C(S[0][0] === 'checker' && S[0][2] && lum(S[0][2]) > lum(S[0][1]) ? S[0][2] : S[0][1]);
    const inMat = spa ? MAT.PLASTER : cel ? MAT.STONE : WALLMAT[S[1][0]] || MAT.PAPER, inC = b.burnt ? C('#3a312b') : cel ? C(spa ? '#a39a88' : '#625a52') : C(S[1][1]);
    const capC = shade(wallC, -0.55);
    // temel ve iç döşeme
    m.set({ mat: MAT.STONE, flags: 0, param: 0, wind: 0, bone: 0 });
    // otelin lobisinde bodruma inen merdivenin boşluğu: döşeme ve temel orada açılır (zemini js/view3d.js stairPit deler)
    const PIT = enter && !b.floor && typeof downPlan === 'function' && downPlan(b) ? [X1 - STAIR.U1, X1 - STAIR.FL, Z0 + STAIR.LAND, Z0 + STAIR.V1] : null;
    const slabAt = (x0, x1, z0, z1, y, hy, col) => {
      const put = (a, c, e, f) => { if (c - a > 0.05 && f - e > 0.05) m.box((a + c) / 2, y, (e + f) / 2, (c - a) / 2, hy, (f - e) / 2, col); };
      if (!PIT) { put(x0, x1, z0, z1); return; }
      put(x0, PIT[0], z0, z1); put(PIT[1], x1, z0, z1); put(PIT[0], PIT[1], z0, PIT[2]); put(PIT[0], PIT[1], PIT[3], z1);
    };
    slabAt(X0 - 0.6, X1 + 0.6, Z0 - 0.6, Z1 + 0.6, -0.4, 0.6, C('#6a645c'));
    if (enter) { m.set({ mat: flMat }); slabAt(X0 + 5, X1 - 5, Z0 + 15, Z1 - 4, 0.2, 0.2, flC); }
    // duvar parçası: [u0,u1] boyunca, dış ve iç kat ayrı malzeme
    const wallBox = (x0, x1, z0, z1, y0, y1, mat, col, flags, param, top) => {
      if (x1 - x0 < 0.05 || z1 - z0 < 0.05 || y1 - y0 < 0.05) return;
      m.set({ mat, flags, param });
      m.box((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2, col, { top: top || capC });
    };
    // arka duvar: ilk karo sırası (çarpışmada dolu); içi oda tarafında. Arka ofisi olan yapıda duvarın ofise bakan kesimi
    // (kapısıyla) ofisin kendi parçasındadır (annex)
    const A = enter && b.off && b.floor !== -1 ? b.off : null, ax0 = A ? A.x * 16 - OX + 5 : 0, ax1 = A ? (A.x + A.w) * 16 - OX - 5 : 0;
    for (const [u0, u1] of A ? [[X0, ax0], [ax1, X1]] : [[X0, X1]]) {
      wallBox(u0, u1, Z0 + 0.5, Z0 + 12, 0, Hw, extMat, wallC, F.CUT, SIDE.n);
      wallBox(Math.max(u0, X0 + 5), Math.min(u1, X1 - 5), Z0 + 12, Z0 + 15.5, 0, Hw, enter ? inMat : extMat, enter ? inC : wallC, F.CUT, SIDE.n);
    }
    // yan duvarlar (5 px)
    wallBox(X0, X0 + 3, Z0, Z1, 0, Hw, extMat, wallC, F.CUT, SIDE.w);
    wallBox(X0 + 3, X0 + 5, Z0 + 12, Z1 - 4, 0, Hw, enter ? inMat : extMat, enter ? inC : wallC, F.CUT, SIDE.w);
    wallBox(X1 - 3, X1, Z0, Z1, 0, Hw, extMat, wallC, F.CUT, SIDE.e);
    wallBox(X1 - 5, X1 - 3, Z0 + 12, Z1 - 4, 0, Hw, enter ? inMat : extMat, enter ? inC : wallC, F.CUT, SIDE.e);
    // ön duvar: kapı ve pencere açıklıkları; kesitte alçalır
    const fab = type === 'armsworks', barnD = type === 'stable' || type === 'barn' || type === 'fabstore' || fab, dx = b.door.x - OX, DW = fab ? 10 : barnD ? 9 : 7, DH = barnD ? 30 : 27;
    const nWin = Math.max(1, Math.floor(b.w / 3)), wins = [];
    for (let k = 0; k < nWin; k++) { const cx = X0 + (k + 0.5) * Wd / nWin; if (Math.abs(cx - dx) >= 10) wins.push(cx); }
    // iki katlı yapı (otel, malikane, kulüp): oyuncu üst kattayken üst kat STAIR.H yüksekliğinde çizilir; kapı zemin katta kalır
    const UPP = enter && typeof upPlan === 'function' ? upPlan(b) : null, up = !!UPP && b.floor === 1, FH = up ? STAIR.H : 0;
    const ops = cel ? [] : [{ u0: dx - DW, u1: dx + DW, y0: 0, y1: DH, door: true }];
    const WY0 = fab ? 9 : 11, WY1 = 25, WW2 = fab ? 6.8 : 5;
    const shopW = LK && LK.stone && !LK.house;   // tuğla dükkânda geniş vitrin
    if (!cel) for (const cx of wins) { const w = shopW ? Math.min(8, Math.abs(cx - dx) - DW - 2.4) : WW2; ops.push({ u0: cx - w, u1: cx + w, y0: shopW ? 7 : WY0, y1: WY1 }); }
    if (!cel) for (let s = 1; s < (LK ? LK.st : d.tall ? 2 : 1); s++) for (let k = 0; k < nWin; k++) { const cx = X0 + (k + 0.5) * Wd / nWin; if (!LK || LK.lv < 3 ? wins.includes(cx) : true) ops.push({ u0: cx - WW2, u1: cx + WW2, y0: 14 + 19 * s, y1: 26 + 19 * s }); }
    const cuts = [X0, X1];
    for (const o of ops) cuts.push(o.u0, o.u1);
    cuts.sort((a, c) => a - c);
    for (let i = 1; i < cuts.length; i++) {
      const u0 = cuts[i - 1], u1 = cuts[i];
      if (u1 - u0 < 0.05) continue;
      const um = (u0 + u1) / 2, hit = ops.filter(o => o.u0 <= um && o.u1 >= um).sort((a, c) => a.y0 - c.y0);
      const spans = [];
      let y = 0;
      for (const o of hit) { if (o.y0 > y) spans.push([y, o.y0]); y = Math.max(y, o.y1); }
      if (y < Hw) spans.push([y, Hw]);
      for (const [ya, yb] of spans) {
        wallBox(u0, u1, Z1 - 2, Z1, ya, yb, extMat, wallC, F.CUT, SIDE.s);
        wallBox(Math.max(u0, X0 + 5), Math.min(u1, X1 - 5), Z1 - 4, Z1 - 2, ya, yb, enter ? inMat : extMat, enter ? inC : wallC, F.CUT, SIDE.s);
      }
    }
    // pencereler: cam, çerçeve, pervaz (kesitte gizlenir)
    for (const o of ops) {
      if (o.door) continue;
      const cx = (o.u0 + o.u1) / 2, hw = (o.u1 - o.u0) / 2, fy = (o.y0 + o.y1) / 2, fh = (o.y1 - o.y0) / 2;
      m.set({ mat: MAT.GLASS, flags: F.HIDECUT | F.NOSHADOW, param: SIDE.s });
      m.box(cx, fy, Z1 - 2, hw, fh, 0.2, C('#3a4a54'));
      m.set({ mat: MAT.SOLID, flags: F.HIDECUT, param: SIDE.s });
      m.box(cx, o.y1 + 0.5, Z1 + 0.3, hw + 1.0, 0.6, 0.35, trim);
      m.box(cx, o.y0 - 0.4, Z1 + 0.3, hw + 1.0, 0.5, 0.35, trim);
      m.box(cx - hw - 0.5, fy, Z1 + 0.3, 0.5, fh + 0.5, 0.35, trim);
      m.box(cx + hw + 0.5, fy, Z1 + 0.3, 0.5, fh + 0.5, 0.35, trim);
      m.box(cx, o.y0 - 0.8, Z1 + 0.9, hw + 1.4, 0.4, 1.0, trim);
      m.box(cx, fy, Z1 - 1.6, 0.28, fh, 0.15, trim); m.box(cx, fy, Z1 - 1.6, hw, 0.28, 0.15, trim);
    }
    // kapı: kasa; kanat ayrı çizilir (js/view3d.js): yapı açıkken içe açık, kapalıyken (kapanış saati, kilit, tahta perde,
    // içine girilmeyen yapı) kasada kapalı, açılıp kapanırken döner. Saloonun yarım kanatları da ayrı: içinden geçen itince sallanır
    let swing = null, leaf = null;
    if (!cel) {
      m.set({ mat: MAT.SOLID, flags: F.HIDECUT, param: SIDE.s });
      m.box(dx, DH + 0.7, Z1 + 0.3, DW + 1.2, 0.7, 0.4, trim);
      m.box(dx - DW - 0.6, DH / 2, Z1 + 0.3, 0.6, DH / 2, 0.4, trim); m.box(dx + DW + 0.6, DH / 2, Z1 + 0.3, 0.6, DH / 2, 0.4, trim);
      if (type === 'saloon' || type === 'cantina' || type === 'gambling') swing = [b.door.x, Z1 - 1 + OZ, DW];
      else leaf = { x: b.door.x, z: Z1 + OZ, w: DW, h: DH, barn: barnD };
    }
    // veranda: döşeme, direkler, saçak (oyuncu altındayken delinir)
    const porch = !d.ruin && !fab && type !== 'station' && type !== 'barn' && type !== 'hermit' && type !== 'fabstore' && (!HX || HX.po > 0), deep = !!HX && HX.po === 2;
    const pTop = Math.min(Hw - 1, type === 'stable' ? DH + 5 : 34), pPH = pTop - (deep ? 3 : 2), pAD = deep ? 7.5 : 6.5;   // saçağın üst kenarı, ucu, derinliği
    m.set({ mat: MAT.FLOOR, flags: 0, param: 0 });
    m.box(X0 + Wd / 2, 0.45, Z1 + 8, Wd / 2, 0.45, 8, C(b.modern ? '#a89c88' : '#86663f'));
    if (porch && (!LK || LK.awn === 'roof')) {
      // dar saçak: kapı ve pencerelerin üstünde kalır (yukarıdan bakışta cepheyi örtmez); uçlarda ince direk
      const top = pTop, PH = pPH, AD = pAD;
      const posts = deep ? Math.max(3, Math.round(b.w / 3) + 1) : b.w >= 10 ? 3 : 2, postC = deep || (LK && LK.lv >= 2) ? trim : C('#4a3422');
      for (let i = 0; i < posts; i++) {
        const x = X0 + 1.5 + i * (Wd - 3) / (posts - 1);
        m.set({ mat: MAT.SOLID, flags: F.HIDECUT, param: SIDE.s });
        m.box(x, PH / 2, Z1 + AD - 0.8, deep ? 0.85 : 0.7, PH / 2, deep ? 0.85 : 0.7, postC);
      }
      if (deep) {
        // veranda: direkler arasında korkuluk (üst ve alt kuşak, parmaklıklar); kapının önü açık
        const rz = Z1 + AD - 0.8, g0 = dx - DW - 2.2, g1 = dx + DW + 2.2;
        m.set({ mat: MAT.SOLID, flags: F.HIDECUT, param: SIDE.s });
        for (const [u0, u1] of [[X0 + 1.5, g0], [g1, X1 - 1.5]]) {
          if (u1 - u0 < 2) continue;
          m.box((u0 + u1) / 2, 7.6, rz, (u1 - u0) / 2, 0.45, 0.5, trim);
          m.box((u0 + u1) / 2, 1.9, rz, (u1 - u0) / 2, 0.3, 0.35, trim);
          for (let x = u0 + 1.6; x < u1 - 0.6; x += 2.6) m.box(x, 4.7, rz, 0.28, 2.5, 0.28, trim);
        }
      }
      m.set({ mat: roofMat, flags: F.HIDECUT | F.HOLE | F.TWOSIDED, param: SIDE.s });
      const ac = shade(roofC, -0.05);
      m.quad([X0 - 1, PH, Z1 + AD], [X1 + 1, PH, Z1 + AD], [X1 + 1, top, Z1], [X0 - 1, top, Z1], ac);
      m.set({ mat: MAT.SOLID }); m.box(X0 + Wd / 2, PH - 0.4, Z1 + AD, Wd / 2 + 1, 0.6, 0.35, shade(ac, -0.3));
    }
    // tasarlanmış ahşap cephe: köşe pervazları ve saçak altında kuşak (pervaz renginde; kesitte gizlenir)
    if (HX && (HX.fa === 'paint' || HX.fa === 'plank')) {
      m.set({ mat: MAT.SOLID, flags: F.HIDECUT, param: SIDE.s });
      for (const [x, z] of [[X0 + 0.6, Z1 - 0.6], [X1 - 0.6, Z1 - 0.6], [X0 + 0.6, Z0 + 0.6], [X1 - 0.6, Z0 + 0.6]]) m.box(x, Hw / 2, z, 1.0, Hw / 2, 1.0, trim);
      m.box(X0 + Wd / 2, Hw - 1.2, Z1 + 0.25, Wd / 2, 1.1, 0.35, trim);
    }
    // çatı (kesitte gizlenir, gölge düşürür) ve alınlıklar
    const ov = 3;
    if (gable && (b.fire || b.soot) && !b.burnt) {
      // yanan bina: kaplama delindikçe altından mertekler, aşıklar ve gergi kirişleri çıkar (js/burning.js)
      const L = gz ? Hd : Wd, half = (gz ? Wd : Hd) / 2, rise = (gz ? 0.6 : 0.5) * half, a0 = gz ? Z0 : X0, mid = (gz ? X0 : Z0) + half, n = Math.max(3, Math.round(L / 11)), at = (u, y, v) => gz ? [v, y, u] : [u, y, v], rc = C('#4a3524');
      m.set({ mat: MAT.SOLID, flags: F.ROOF | F.NOSHADOW, param: 0 });
      for (let i = 0; i <= n; i++) { const u = a0 + 1.5 + i * (L - 3) / n; for (const s of [-1, 1]) m.tube(at(u, Hw - 1.6, mid + s * half), at(u, Hw + rise - 1.6, mid), 0.75, 0.75, rc, { seg: 4 }); if (i % 2) m.tube(at(u, Hw - 1.2, mid - half), at(u, Hw - 1.2, mid + half), 0.8, 0.8, rc, { seg: 4 }); }
      for (const s of [-1, 1]) for (const f of [0.35, 0.7]) m.tube(at(a0 + 1, Hw - 1.4 + rise * f, mid + s * half * (1 - f)), at(a0 + L - 1, Hw - 1.4 + rise * f, mid + s * half * (1 - f)), 0.5, 0.5, rc, { seg: 4 });
    }
    m.set({ mat: roofMat, flags: F.ROOF | F.TWOSIDED, param: 0 });
    const stack = fab ? Fab3D.shell(m, b, { X0, X1, Z0, Z1, Hw, wallC, roofC, dx }) : null;   // testere dişli çatı ve baca (js/factory3d.js)
    if (fab) { /* çatısı kuruldu */ } else if (!gable) {
      // yalancı cepheli dükkân: kuzeye hafif eğik düz çatı
      m.quad([X0 - 1, Hw + 1, Z1], [X1 + 1, Hw + 1, Z1], [X1 + 1, Hw - 3, Z0 - ov], [X0 - 1, Hw - 3, Z0 - ov], roofC);
    } else if (b.burnt || (!gz && d.ruin)) {
      // harabe ve yanık ev: çatının kaplaması yer yer çökmüş (karo boyu şeritler; kimi eksik, kimi yarım), boşluklarda mertekler
      const L = gz ? Hd : Wd, half = (gz ? Wd : Hd) / 2, rise = gz ? 0.6 * half : 0.5 * half, e = ov * 0.5, n = gz ? b.h : b.w, a0 = gz ? Z0 : X0, mid = (gz ? X0 : Z0) + half, bad = 0.3;
      const at = (u, y, v) => gz ? [v, y, u] : [u, y, v], Q = (p, q, r, t) => gz ? m.quad(t, r, q, p, roofC) : m.quad(p, q, r, t, roofC);
      for (const sd of [1, -1]) {
        const ze = mid + sd * (half + ov);
        for (let k = 0; k < n; k++) {
          const xa = k === 0 ? a0 - ov : a0 + k * 16, xb = k === n - 1 ? a0 + L + ov : a0 + (k + 1) * 16, q = hash2(b.x + k, b.y + sd, 23);
          const t = b.burnt ? 0.16 + q * 0.5 : q < bad ? 0 : q < bad + 0.25 ? 0.35 + (q - bad + 0.3) * 0.6 : 1, P = (x, f) => at(x, Hw - e + (rise + e) * f, ze + (mid - ze) * f);
          if (t > 0) { m.set({ mat: MAT.SHINGLE, flags: F.ROOF | F.TWOSIDED }); if (sd > 0) Q(P(xa, 0), P(xb, 0), P(xb, t), P(xa, t)); else Q(P(xb, 0), P(xa, 0), P(xa, t), P(xb, t)); }
          if (t < 1) { m.set({ mat: MAT.SOLID, flags: F.ROOF }); const xm = (xa + xb) / 2; if (b.burnt) for (const j of [0.25, 0.75]) { const r = hash2(b.x * 3 + k, b.y + sd, 29 + j * 8), f = r < 0.3 ? 1 : t + (0.85 - t) * r, u = xa + (xb - xa) * j; m.tube(P(u, 0.02), P(u, f), 0.75, r < 0.3 ? 0.75 : 0.4, C('#3a2a1c'), { seg: 4 }); } else m.tube(P(xm, t), P(xm, 1), 0.7, 0.7, C('#3a2a1c'), { seg: 4 }); }
        }
      }
      m.set({ mat: MAT.SOLID, flags: F.ROOF }); if (b.burnt) { const c1 = a0 + L * 0.38, c2 = a0 + L * 0.74; m.tube(at(a0, Hw + rise - 1, mid), at(c1, Hw + rise - 3, mid), 0.95, 0.8, C('#3a2a1c'), { seg: 4 }); m.tube(at(c1 + 1, Hw + rise - 4, mid), at(c2 - 6, Hw * 0.3, mid + 5), 0.9, 0.7, C('#3a2a1c'), { seg: 4 }); m.tube(at(a0 + L, Hw + rise - 1, mid), at(c2, Hw + rise - 1.6, mid), 0.95, 0.5, C('#3a2a1c'), { seg: 4 }); }
      else if (gz) m.box(mid, Hw + rise + 0.3, Z0 + Hd / 2, 0.9, 0.6, Hd / 2 + ov, shade(roofC, -0.25)); else m.box(X0 + Wd / 2, Hw + rise + 0.3, mid, Wd / 2 + ov, 0.6, 0.9, shade(roofC, -0.25));
      m.set({ mat: extMat, flags: F.ROOF, param: gz ? SIDE.s : 0 });
      m.tri(at(a0 + L, Hw, mid - half), at(a0 + L, Hw, mid + half), at(a0 + L, Hw + rise - 0.5, mid), gz ? [0, 0, 1] : [1, 0, 0], null, null, wallC);
      if (gz) m.set({ param: SIDE.n });
      m.tri(at(a0, Hw, mid - half), at(a0, Hw, mid + half), at(a0, Hw + rise - 0.5, mid), gz ? [0, 0, -1] : [-1, 0, 0], null, null, wallC);
    } else if (!gz) {
      const rise = 0.5 * Hd / 2, ym = Z0 + Hd / 2, e = ov * 0.5;
      m.quad([X0 - ov, Hw - e, Z1 + ov], [X1 + ov, Hw - e, Z1 + ov], [X1 + ov, Hw + rise, ym], [X0 - ov, Hw + rise, ym], roofC);
      m.quad([X1 + ov, Hw - e, Z0 - ov], [X0 - ov, Hw - e, Z0 - ov], [X0 - ov, Hw + rise, ym], [X1 + ov, Hw + rise, ym], roofC);
      m.set({ mat: MAT.SOLID }); m.box(X0 + Wd / 2, Hw + rise + 0.3, ym, Wd / 2 + ov, 0.6, 0.9, shade(roofC, -0.25));
      m.set({ mat: extMat, flags: F.ROOF });
      m.tri([X0, Hw, Z0], [X0, Hw, Z1], [X0, Hw + rise - 0.5, ym], [-1, 0, 0], null, null, wallC);
      m.tri([X1, Hw, Z0], [X1, Hw, Z1], [X1, Hw + rise - 0.5, ym], [1, 0, 0], null, null, wallC);
    } else {
      const rise = (type === 'church' ? 0.95 : 0.6) * Wd / 2, xm = X0 + Wd / 2, e = ov * 0.5;
      m.quad([X0 - ov, Hw - e, Z0 - ov], [X0 - ov, Hw - e, Z1 + ov], [xm, Hw + rise, Z1 + ov], [xm, Hw + rise, Z0 - ov], roofC);
      m.quad([X1 + ov, Hw - e, Z1 + ov], [X1 + ov, Hw - e, Z0 - ov], [xm, Hw + rise, Z0 - ov], [xm, Hw + rise, Z1 + ov], roofC);
      m.set({ mat: MAT.SOLID }); m.box(xm, Hw + rise + 0.3, Z0 + Hd / 2, 0.9, 0.6, Hd / 2 + ov, shade(roofC, -0.25));
      m.set({ mat: extMat, flags: F.ROOF, param: SIDE.s });
      m.tri([X0, Hw, Z1], [X1, Hw, Z1], [xm, Hw + rise - 0.5, Z1], [0, 0, 1], null, null, wallC);
      m.set({ param: SIDE.n });
      m.tri([X0, Hw, Z0], [X1, Hw, Z0], [xm, Hw + rise - 0.5, Z0], [0, 0, -1], null, null, wallC);
      if (type === 'stable' || type === 'barn') {   // samanlık kapağı
        m.set({ mat: MAT.PLANKV, flags: F.ROOF, param: SIDE.s }); m.box(xm, Hw + rise * 0.4, Z1 + 0.6, 5, 5.5, 0.4, C('#3a2416'));
      }
      if (type === 'school') {
        // çan kulübesi: mahyanın ön ucunda dört direk, sivri külah, içinde pirinç çan
        const tz = Z1 - 12, ty = Hw + rise - 1, wh = C('#ece4d0');
        m.set({ mat: MAT.PLANKH, flags: F.ROOF, param: SIDE.s }); m.box(xm, ty + 1.6, tz, 6.4, 3.4, 6.4, wallC, { top: capC });
        m.set({ mat: MAT.SOLID, flags: F.ROOF }); m.box(xm, ty + 5.2, tz, 7, 0.5, 7, wh); for (const a of [-5.4, 5.4]) for (const q of [-5.4, 5.4]) m.box(xm + a, ty + 9.6, tz + q, 0.75, 4.2, 0.75, wh);
        m.box(xm, ty + 13.9, tz, 6.6, 0.5, 6.6, wh); m.box(xm, ty + 12.9, tz, 5, 0.4, 0.4, C('#4a3624')); m.cyl(xm, ty + 8.4, tz, 2.7, 3.2, C('#b8862e'), { seg: 12, r2: 1.2 }); m.cyl(xm, ty + 11.5, tz, 1.2, 1.2, C('#c89a3e'), { seg: 10, r2: 0.4 });
        m.set({ mat: MAT.SHINGLE, flags: F.ROOF | F.TWOSIDED }); m.cyl(xm, ty + 14.3, tz, 9.6, 9, roofC, { seg: 4, r2: 0.2, a0: Math.PI / 4, a1: Math.PI / 4 + Math.PI * 2, top: false });
      }
      if (type === 'church') {
        // çan kulesi: ön alınlığın üstünde, sivri külah ve haç
        const tz = Z1 - 10, ty = Hw + rise * 0.55;
        m.set({ mat: MAT.PLASTER, flags: F.ROOF, param: SIDE.s }); m.box(xm, ty + 10, tz, 7, 11, 7, wallC, { top: capC });
        m.set({ mat: MAT.SOLID }); m.box(xm, ty + 14, tz + 7.05, 3, 4, 0.1, C('#1a1410'));
        m.set({ mat: MAT.SHINGLE, flags: F.ROOF | F.TWOSIDED }); m.cyl(xm, ty + 21, tz, 8.5, 22, roofC, { seg: 4, r2: 0.2, a0: Math.PI / 4, a1: Math.PI / 4 + Math.PI * 2, top: false });
        m.set({ mat: MAT.SOLID, flags: F.ROOF }); m.box(xm, ty + 46, tz, 0.5, 4, 0.5, C('#e0d8c0')); m.box(xm, ty + 47, tz, 2.4, 0.5, 0.5, C('#e0d8c0'));
      }
    }
    // yalancı cephe ve tabela
    if (!gable) {
      const FF = 13, yt = Hw + FF;   // tabela (12 birim) sığsın: yüksek yapıda da aynı
      m.set({ mat: extMat, flags: F.HIDECUT, param: SIDE.s });
      m.box(X0 + Wd / 2, (Hw + yt) / 2, Z1 - 1.2, Wd / 2 + 1.5, FF / 2 + 0.6, 1.2, wallC, { top: capC });
      m.set({ mat: MAT.SOLID });
      m.box(X0 + Wd / 2, yt + 0.8, Z1 - 0.8, Wd / 2 + 2.6, 0.9, 2.2, shade(wallC, -0.32));
      m.box(X0 + Wd / 2, Hw + 0.4, Z1 + 0.6, Wd / 2 + 1.5, 0.5, 0.8, shade(wallC, -0.25));
    }
    let signTxt = '', signBox = null;
    if (d.sign && type !== 'church' && type !== 'house') {
      // tabela ve yazısı (2D ve Melez'deki gibi: modern binada koyu levhada altın yazı, öbürlerinde levha renginde koyu yazı).
      // Yeri eğik kameradan görünür olmalı: yalancı cephede saçağın üstünde; alınlığı sokağa bakan yapıda alınlıkta, saçağın
      // üstünde; çatısı sokağa eğik yapıda duvarın üst kısmı saçakların arasında kaldığından veranda saçağının ucunda durur.
      // Levha uzun yazıya göre genişler (cepheden, alınlıkta alınlığın o yükseklikteki genişliğinden taşmadan)
      const rich = b.modern || (LK && LK.stone), sc = rich ? C('#1e2a24') : C(d.sign), sx = X0 + Wd / 2, sh = 6;
      const txt = typeof SIGN_TEXT === 'undefined' ? '' : signOf(b);
      const R = txt ? signRuns(txt) : null, need = R && R.runs.length ? (R.x1 - R.x0) / 2 + 4 : 0;
      let sy, sz = Z1, sw, cap = Wd / 2 - 2;
      if (!gable) { sw = fab ? 66 : Wd * 0.32; sy = Hw + 6.5; }
      else if (gz) { sw = Math.min(Wd * 0.34, 32); sy = Hw + sh + 1.2; cap = Wd / 2 - (2 * sh + 1.2) / 0.6 - 2; }
      else if (porch) { sw = Math.min(Wd * 0.34, 32); sy = pPH + sh + 0.3; sz = Z1 + pAD - 1.4; }
      else { sw = Math.min(Wd * 0.34, 32); sy = Hw - 7; }
      sw = Math.min(Math.max(sw, need), Math.max(sw, cap));
      m.set({ mat: MAT.SOLID, flags: F.HIDECUT, param: SIDE.s });
      m.box(sx, sy, sz + 0.5, sw, sh, 0.45, rich ? C('#c8a850') : mixc(sc, C('#3a2a1a'), 0.15));
      m.box(sx, sy, sz + 0.75, sw - 1, sh - 1, 0.35, sc);
      if (txt && signText(m, txt, sx, sy, sz + 1.16, sw - 1, sh - 1, rich ? C('#ead490') : C('#1a120c'))) { signTxt = txt; signBox = [sy, sz - Z1, sw]; }
    }
    if (type === 'fabstore') Fab3D.dock(m, b, { X0, X1, Z1, dx });   // rampa ve sundurması (js/factory3d.js)
    if (LK && !cel) BLook.extras(m, b, LK, { X0, X1, Z0, Z1, Hw, dx, DW, DH, gable, gz, trim, wallC, roofC, porch, wins: ops.filter(o => !o.door).map(o => ({ cx: (o.u0 + o.u1) / 2, hw: (o.u1 - o.u0) / 2, y0: o.y0, y1: o.y1 })) });
    // baca: ocaklı yapıda arka duvarda (duman bu tepeden çıkar)
    const extra = {};
    if (signTxt) { extra.sign = signTxt; extra.signBox = signBox; }   // tabelaya işlenen yazı; levhanın yüksekliği, cepheden uzaklığı, yarım genişliği
    if (swing) extra.swing = swing;
    if (leaf) extra.leaf = leaf;
    if (stack) extra.chimney = [stack[0] + OX, stack[1] + OZ, stack[2]];
    let hearthX = null;
    if (!fab) for (let ly = 1; ly < b.h - 1 && hearthX === null; ly++) for (let lx = 1; lx < b.w - 1; lx++) { if (HEARTHS.has(W.obj[(b.y + ly) * WW + b.x + lx])) { hearthX = X0 + lx * 16 + 8; break; } }
    if (hearthX !== null) {
      const top = Hw + (gable && !gz ? 0.5 * Hd / 2 : gz ? 10 : 4) + 9;
      m.set({ mat: MAT.STONE, flags: F.ROOF, param: 0 });
      m.box(hearthX, top / 2, Z0 + 6, 3.4, top / 2, 3.4, C('#6a5a4c'));
      m.set({ mat: MAT.SOLID }); m.box(hearthX, top + 0.4, Z0 + 6, 4, 0.6, 4, C('#4a3e34'));
      extra.chimney = [hearthX + OX, Z0 + 6 + OZ, top + 1.2];
    }
    // şerif, mahkeme, istasyon ve banka: çatıda bayrak direği (dalgalanan bayrak rüzgâra döner, js/view3d.js)
    if (type === 'sheriff' || type === 'county' || type === 'station' || type === 'bank') {
      let px = X0 + 10, pz, base;
      if (!gable) { pz = Z1 - 1.2; base = Hw + 13 + 1.7; }   // yalancı cephenin tepesi
      else if (!gz) { pz = Z0 + Hd / 2; base = Hw + 0.5 * Hd / 2; }
      else { px = X0 + Wd / 2; pz = Z1 - 4; base = Hw + 0.6 * Wd / 2 - 2; }
      const H = 19;
      m.set({ mat: MAT.SOLID, flags: F.ROOF, param: 0, wind: 0 });
      m.tube([px, base - 1, pz], [px, base + H, pz], 0.5, 0.38, C('#3a2a1a'), { seg: 6 });
      m.cyl(px, base + H, pz, 0.75, 0.9, BRASSC, { seg: 6, r2: 0.2 });
      extra.flag = [px + OX, pz + OZ, base + H - 1.0, type === 'sheriff' || type === 'county' ? 'law' : 'blue'];
    }
    // çamaşırhane ve bazı evler: yan duvardan direğe gerilmiş ip, rüzgârda sallanan çamaşırlar
    if (type === 'laundry' || (type === 'house' && hash2(b.x, b.y, 61) < 0.35)) {
      const lx0 = X1 + 0.6, lx1 = X1 + 28, lz = Z1 - 10, lh = 12.5, sagAt = (x) => lh + 0.4 - Math.sin((x - lx0) / (lx1 - lx0) * Math.PI) * 1.6;
      m.set({ mat: MAT.SOLID, flags: 0, param: 0, wind: 0 });
      m.tube([lx1, -0.5, lz], [lx1, lh + 1.6, lz], 0.55, 0.45, C('#4a3624'), { seg: 6 });
      let prev = [lx0, sagAt(lx0), lz];
      for (let k = 1; k <= 8; k++) { const x = lx0 + (lx1 - lx0) * k / 8, q = [x, sagAt(x), lz]; m.tube(prev, q, 0.2, 0.2, C('#6a5a44'), { seg: 3, caps: false }); prev = q; }
      const cols = ['#e8e4d8', '#b8c8d8', '#c8a878', '#e8d8d0', '#8a9aaa'];
      for (let k = 0; k < 4; k++) {
        const cx = lx0 + 5.4 + k * 5.6, top = sagAt(cx) - 0.2;
        cloth(m, cx - 1.9, cx + 1.9, top, top - (4.6 + (k % 2) * 1.6), lz, C(cols[(k + b.x) % cols.length]));
      }
      extra.laundry = [lx0 + OX, lx1 + OX, lz + OZ];
    }
    if (enter) {
      if (up) { m.push(M4.translate(0, FH, 0)); interior(m, b, W, OX, OZ, Hw, rng); m.pop(); }
      else {
        // oyuncunun kendi evi: planın halıları (kademe planı ya da kendi döşediği plan, js/homestead.js)
        const pl = b.home !== undefined && !cel && typeof planOfB === 'function' ? planOfB(b) : null;
        if (pl && pl.rug) for (const r of pl.rug) rug3D(m, X0 + r[0] * 16, Z0 + r[1] * 16, r[2] * 16, r[3] * 16, r[4], r[5], richB(b));
        interior(m, b, W, OX, OZ, Hw, rng);
      }
    }
    // merdiven (js/world.js STAIR) iki katta da aynı; üst kattayken döşeme kolun boşluğu dışında her yeri örter
    if (UPP) {
      for (const left of [true, false]) {
        const SA = stairAt(b, left);
        if (!SA) continue;
        const pit = SA.lo === -1 && !b.floor;   // lobiden bodruma: aynı merdiven, bir kat aşağıda
        if (pit) m.push(M4.translate(0, -STAIR.H, 0));
        stairCore(m, left, X0, X1, Z0, flC);
        if (pit) {   // boşluğun lobi ve koridor yanındaki duvarları
          const xa = X1 - STAIR.U1, xb = X1 - STAIR.FL, za = Z0 + STAIR.LAND, zb = Z0 + STAIR.V1, wc = C('#7d7466');
          m.set({ mat: MAT.STONE, flags: 0, param: 0 });
          m.box(xa - 0.4, STAIR.H / 2 - 0.3, (za + zb) / 2, 0.4, STAIR.H / 2, (zb - za) / 2, wc); m.box((xa + xb) / 2, STAIR.H / 2 - 0.3, zb + 0.4, (xb - xa) / 2 + 0.8, STAIR.H / 2, 0.4, wc);
          m.pop();
        }
      }
      if (up) {
        const L = UPP.stairs.includes(1), R = UPP.stairs.includes(b.w - 2), S = STAIR, zi0 = Z0 + 15.5, zi1 = Z1 - 4;
        m.set({ mat: flMat, flags: 0, param: 0 });
        const slab = (x0, x1, z0, z1) => { if (x1 - x0 > 0.1 && z1 - z0 > 0.1) m.box((x0 + x1) / 2, FH - 0.6, (z0 + z1) / 2, (x1 - x0) / 2, 0.6, (z1 - z0) / 2, flC, { side: shade(flC, -0.35) }); };
        const xa = L ? X0 + S.U1 : X0 + 5, xb = R ? X1 - S.U1 : X1 - 5;
        slab(xa, xb, zi0, zi1);
        if (L) slab(X0 + 5, X0 + S.U1, Z0 + S.V1, zi1);
        if (R) slab(X1 - S.U1, X1 - 5, Z0 + S.V1, zi1);
        extra.upper = 1;
      }
    }
    // iki katlı yapılar: o katın iç bölme duvarları (üst katta oda duvarları, kulübün zemin katında okuma odası; karo
    // kenarındaki bantlar). Kesitte kamera hangi yönde olursa olsun alçalır. Üst katta kilitli odaların (otel) içi
    // görünmez: üstleri alçalan duvarların hizasında karanlık bir tavanla örtülür
    if (enter && typeof floorWalls === 'function') {
      let n = 0;
      for (const [lx, ly, v] of floorWalls(b)) {
        const x = X0 + lx * 16, z = Z0 + ly * 16;
        const r = v === 1 ? [x, x + 16, z, z + 5] : v === 2 ? [x, x + 16, z + 12, z + 16] : v === 4 ? [x, x + 5, z, z + 16] : [x + 11, x + 16, z, z + 16];
        wallBox(r[0], r[1], r[2], r[3], FH, Hw, inMat, inC, F.CUT, SIDE.any);
        n++;
      }
      extra.iw = n;
      // oyuncunun evi (js/homestead.js): kasalı kapılar ve yapımı süren bölmelerin iskeleti (kesitte duvarlarla alçalır)
      for (const [lx, ly, v] of typeof floorDoors === 'function' ? floorDoors(b) : []) homeDoor3D(m, X0 + lx * 16, Z0 + ly * 16, v);
      for (const r of typeof floorFrames === 'function' ? floorFrames(b) : []) homeFrame3D(m, X0 + r.x * 16, Z0 + r.y * 16, r.v, Hw);
      if ((up || spa) && typeof hotelShut === 'function') {
        m.set({ mat: MAT.PLANKH, flags: F.NOSHADOW, param: 0 });
        for (const [x, y, w, h] of hotelShut(b)) { m.box(X0 + x + w / 2, FH + 6.5, Z0 + y + h / 2, w / 2, 0.45, h / 2, C('#1c130d')); extra.shut = (extra.shut || 0) + 1; }
        m.set({ flags: 0 });
      }
    }
    const am = A ? annex(b, W, OX, OZ, Hw, { extMat, wallC, capC, roofC, trim, inMat, inC }) : null;
    return { m, Hw, extra, am };
  }
  /* ---------------- arka ofis (js/world.js b.off) ----------------
     Ana binanın arkasına bitişik, ondan alçak ek yapı: kendi temeli ve döşemesi, arka ve yan duvarları (dış cephesi ana
     binanınki, içi türüne göre kaplama), yan duvarlarda küçük pencere, kuzeye eğik tek yöne bakan çatısı ana binanın arka
     duvarına dayanır. Ana binanın arka duvarının ofise bakan kesimi de buradadır: ofis tarafında ofisin, salon tarafında
     salonun kaplaması; kapı boşluğu, pervazı ve kanadı (kapı açıkken kanat ofise açık, kilitliyken boşlukta kapalı).
     Ayrı parça (view3d): oyuncu ofisteyken kesitte alçalır ve çatısı gizlenir; salondayken ofis örtülü kalır */
  const ANNEX_H = 28;
  function annex(b, W, OX, OZ, Hw, E) {
    const a = b.off, m = new Mesh(12000), AB = annexB(b), D = ANNEX_DECO[b.type] || ANNEX_DECO.saloon, rng = RNG(a.x * 613 + a.y * 89 + 3);
    const X0 = a.x * 16 - OX, X1 = X0 + a.w * 16, Z0 = a.y * 16 - OZ, ZB = b.y * 16 - OZ, Ha = ANNEX_H;
    const flMat = FLOORMAT[D[0][0]] || MAT.FLOOR, flC = C(D[0][1]), inMat = WALLMAT[D[1][0]] || MAT.PAPER, inC = C(D[1][1]);
    const wallBox = (x0, x1, z0, z1, y0, y1, mat, col, flags, param) => {
      if (x1 - x0 < 0.05 || z1 - z0 < 0.05 || y1 - y0 < 0.05) return;
      m.set({ mat, flags, param });
      m.box((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2, col, { top: E.capC });
    };
    // temel ve döşeme (döşeme ana binanın arka duvarının ince kesiminin dibine dek)
    m.set({ mat: MAT.STONE, flags: 0, param: 0, wind: 0, bone: 0 });
    m.box((X0 + X1) / 2, -0.4, (Z0 + ZB) / 2, (X1 - X0) / 2 + 0.6, 0.6, (ZB - Z0) / 2 + 0.6, C('#6a645c'));
    m.set({ mat: flMat }); m.box((X0 + X1) / 2, 0.2, (Z0 + 15 + ZB + 6) / 2, (X1 - X0) / 2 - 5, 0.2, (ZB + 6 - Z0 - 15) / 2, flC);
    // arka ve yan duvarlar
    wallBox(X0, X1, Z0 + 0.5, Z0 + 12, 0, Ha, E.extMat, E.wallC, F.CUT, SIDE.n);
    wallBox(X0 + 5, X1 - 5, Z0 + 12, Z0 + 15.5, 0, Ha, inMat, inC, F.CUT, SIDE.n);
    wallBox(X0, X0 + 3, Z0, ZB + 0.5, 0, Ha, E.extMat, E.wallC, F.CUT, SIDE.w);
    wallBox(X0 + 3, X0 + 5, Z0 + 12, ZB + 0.5, 0, Ha, inMat, inC, F.CUT, SIDE.w);
    wallBox(X1 - 3, X1, Z0, ZB + 0.5, 0, Ha, E.extMat, E.wallC, F.CUT, SIDE.e);
    wallBox(X1 - 5, X1 - 3, Z0 + 12, ZB + 0.5, 0, Ha, inMat, inC, F.CUT, SIDE.e);
    // yan pencereler: dışta cam ve pervaz (kesitte gizlenir)
    const wz = (Z0 + 15 + ZB) / 2;
    for (const [x, sd] of [[X0, -1], [X1, 1]]) {
      m.set({ mat: MAT.GLASS, flags: F.HIDECUT | F.NOSHADOW, param: sd < 0 ? SIDE.w : SIDE.e });
      m.box(x + sd * 0.1, 17, wz, 0.25, 5.5, 4.5, C('#3a4a54'));
      m.set({ mat: MAT.SOLID, flags: F.HIDECUT });
      m.box(x + sd * 0.35, 23.2, wz, 0.35, 0.6, 5.4, E.trim); m.box(x + sd * 0.35, 10.8, wz, 0.35, 0.5, 5.4, E.trim);
      m.box(x + sd * 0.35, 17, wz - 5, 0.35, 6, 0.5, E.trim); m.box(x + sd * 0.35, 17, wz + 5, 0.35, 6, 0.5, E.trim);
      m.box(x + sd * 0.9, 10.3, wz, 1, 0.4, 5.8, E.trim);
    }
    // ana binanın arka duvarının ofise bakan kesimi: kapı boşluğunun iki yanı ve üstü (kesitte kamera hangi yönde olursa
    // olsun alçalır: ofisin içi görünsün)
    const u0 = X0 + 5, u1 = X1 - 5, dcx = a.dx * 16 + 8 - OX, DW = 7, DH = 26;
    const seg = (x0, x1, y0) => {
      wallBox(x0, x1, ZB + 6, ZB + 8, y0, Hw, inMat, inC, F.CUT, SIDE.any);
      wallBox(x0, x1, ZB + 8, ZB + 12, y0, Hw, E.extMat, E.wallC, F.CUT, SIDE.any);
      wallBox(x0, x1, ZB + 12, ZB + 15.5, y0, Hw, E.inMat, E.inC, F.CUT, SIDE.any);
    };
    seg(u0, dcx - DW, 0); seg(dcx + DW, u1, 0); seg(dcx - DW, dcx + DW, DH);
    // kapı: iki yüzde pervaz, eşik; kanat koyu cilalı, pirinç tokmak ve "özel" levhası
    const open = !!b.offOpen, wood = C('#3a2416'), leaf = C('#6a4428');
    m.set({ mat: MAT.SOLID, flags: F.HIDECUT, param: SIDE.any });
    for (const z of [ZB + 15.8, ZB + 5.7]) {
      m.box(dcx, DH + 0.8, z, DW + 1.4, 0.8, 0.4, E.trim);
      m.box(dcx - DW - 0.7, DH / 2, z, 0.7, DH / 2, 0.4, E.trim); m.box(dcx + DW + 0.7, DH / 2, z, 0.7, DH / 2, 0.4, E.trim);
    }
    m.set({ mat: MAT.PLANKH, flags: 0, param: 0 }); m.box(dcx, 0.35, ZB + 10.75, DW, 0.35, 4.75, shade(flC, -0.2));
    m.set({ mat: MAT.PLANKV, flags: F.CUT, param: SIDE.any });
    if (open) m.box(dcx - DW + 0.7, DH / 2, ZB + 6 - DW + 0.5, 0.6, DH / 2, DW - 0.5, leaf);   // ofise doğru açık
    else {
      m.box(dcx, DH / 2, ZB + 13.6, DW, DH / 2, 0.7, leaf);
      m.set({ mat: MAT.SOLID });
      for (const y of [7, 19]) m.box(dcx, y, ZB + 14.35, DW - 2, 4.2, 0.1, shade(leaf, -0.25));   // kapı aynaları
      m.box(dcx + DW - 1.8, 12.5, ZB + 14.6, 0.6, 0.6, 0.45, BRASSC);
      m.box(dcx, 22.2, ZB + 14.5, 3, 1.1, 0.12, C('#d8c8a0'));
    }
    // çatı: ana binanın arka duvarına dayanır, kuzeye eğik; altında yan duvarların tepesiyle çatı arası dolu
    const top = Ha + 3.5, low = Ha + 0.6, ov = 3, rz = (z) => low + (top - low) * (z - (Z0 - ov)) / (ZB + 0.5 - (Z0 - ov));
    m.set({ mat: MAT.SHINGLE, flags: F.ROOF | F.TWOSIDED, param: 0 });
    m.quad([X0 - 1.5, top, ZB + 0.5], [X1 + 1.5, top, ZB + 0.5], [X1 + 1.5, low, Z0 - ov], [X0 - 1.5, low, Z0 - ov], shade(E.roofC, -0.06));
    m.set({ mat: MAT.SOLID, flags: F.ROOF }); m.box((X0 + X1) / 2, low - 0.3, Z0 - ov, (X1 - X0) / 2 + 1.5, 0.6, 0.35, shade(E.roofC, -0.3));
    m.set({ mat: E.extMat, flags: F.ROOF });
    m.tri([X0, Ha, Z0], [X0, Ha, ZB + 0.5], [X0, rz(ZB + 0.5), ZB + 0.5], [-1, 0, 0], null, null, E.wallC);
    m.tri([X1, Ha, Z0], [X1, Ha, ZB + 0.5], [X1, rz(ZB + 0.5), ZB + 0.5], [1, 0, 0], null, null, E.wallC);
    m.set({ flags: 0 });
    // eşyalar ve süsler (çizim kaydı: bir sıra uzun, son sırası ana binanın arka duvarı)
    interior(m, AB, W, OX, OZ, Ha, rng);
    return { m, Ha };
  }
  /* asılı kumaş (çamaşır): ipten (üst kenar) aşağı sallanır; rüzgâr payı aşağıda büyür (F.CLOTH, gölgelendiricide dalga) */
  function cloth(m, x0, x1, y0, y1, z, col) {
    m.set({ mat: MAT.CLOTH, flags: F.CLOTH | F.TWOSIDED, param: 0, windH: 0 });
    const NX = 2, NY = 3, P = (i, j) => [x0 + (x1 - x0) * i / NX, y0 + (y1 - y0) * j / NY, z], n = [0, 0, 1];
    const v = (i, j) => { m.st.wind = j / NY; m.vw(P(i, j), n, col); };
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      v(i, j); v(i + 1, j); v(i + 1, j + 1);
      v(i, j); v(i + 1, j + 1); v(i, j + 1);
    }
    m.set({ wind: 0, flags: 0, mat: MAT.SOLID });
  }

  /* ---------------- iki katlı yapının merdiveni ----------------
     js/world.js STAIR düzeni (u: yan duvardan içeri, v: arka kenardan güneye; yerel piksel). Lobi korkuluğu tarafında
     kuzeye yükselen kol (sekiz basamak), arka duvarın dibinde üst kat hizasında sahanlık, yan duvar boyunca sahanlıktan
     koridora uzanan balkon (altı ahşap kaplı dolap, küçük kapısıyla); balkonun iç kenarında, kolun lobi kenarında ve
     üst katta kolun koridora bakan ucunda korkuluk; kolun dibinde ve tepesinde pirinç başlıklı dikme. İki katta aynı. */
  function stairCore(m, left, X0, X1, Z0, flC) {
    const S = STAIR, H = S.H, X = (u) => left ? X0 + u : X1 - u, Z = (v) => Z0 + v;
    const boxU = (u0, u1, y0, y1, v0, v1, col, o) => { const a = X(u0), c = X(u1); m.box((a + c) / 2, (y0 + y1) / 2, (Z(v0) + Z(v1)) / 2, Math.abs(c - a) / 2, (y1 - y0) / 2, (Z(v1) - Z(v0)) / 2, col, o); };
    const tread = C('#8a6440'), riser = C('#5a3a22'), panel = C('#6a4a2c'), dark = C('#3a2416'), bal = C('#5a3a22');
    m.set({ mat: MAT.PLANKH, flags: 0, param: 0, bone: 0 });
    // balkon ve altındaki dolap (korkuluğun altına kadar), sahanlık
    boxU(S.U0, S.FL, 0, H, S.LAND, S.V1, panel, { top: flC });
    boxU(S.U0, S.U1, 0, H, S.V0, S.LAND, panel, { top: flC });
    m.set({ mat: MAT.SOLID });
    boxU(S.U0 + 3, S.DIV - 2, 0.4, 13, S.V1 - 0.2, S.V1 + 0.3, dark);   // dolabın kapısı
    boxU(S.DIV - 3.2, S.DIV - 2.6, 6.5, 7.5, S.V1 + 0.2, S.V1 + 0.6, BRASSC);
    // kol: sekiz basamak, her biri dibine kadar dolu
    m.set({ mat: MAT.PLANKH });
    const N = 8, D = (S.V1 - S.LAND) / N;
    for (let k = 0; k < N; k++) {
      const v1 = S.V1 - k * D, v0 = v1 - D, top = (k + 1) * H / N;
      boxU(S.FL, S.U1, 0, top, v0, v1, k % 2 ? tread : shade(tread, 0.06), { side: riser, s: riser });
      boxU(S.FL, S.U1, top - 0.35, top, v1 - 0.6, v1 + 0.15, shade(tread, 0.12));   // basamak burnu
    }
    // korkuluklar: tırabzan ve parmaklıklar
    m.set({ mat: MAT.SOLID });
    const rail = (u, v0, y0, v1, y1, n) => {
      const L = Math.hypot(v1 - v0, y1 - y0);
      for (let i = 0; i <= n; i++) { const t = i / n, v = v0 + (v1 - v0) * t, y = y0 + (y1 - y0) * t; boxU(u - 0.3, u + 0.3, y - 8.4, y, v - 0.3, v + 0.3, bal); }
      const steps = Math.max(1, Math.ceil(L / 3));
      for (let i = 0; i < steps; i++) { const t0 = i / steps, t1 = (i + 1) / steps; boxU(u - 0.6, u + 0.6, y0 + (y1 - y0) * t0 - 0.5, y0 + (y1 - y0) * t1 + 0.5, v0 + (v1 - v0) * t0, v0 + (v1 - v0) * t1, dark); }
    };
    const top = (v) => H * Math.min(1, Math.max(0, (S.V1 - v) / (S.V1 - S.LAND)));
    // kolun lobi kenarı (basamak burunlarına basan parmaklıklar), sahanlığın lobi kenarı
    rail(S.U1 - 0.8, S.V1 - 1, top(S.V1 - 1) + 9, S.LAND, H + 9, 8);
    rail(S.U1 - 0.8, S.LAND, H + 9, S.V0 + 0.8, H + 9, 4);
    // balkonun iç kenarı (kolun boşluğuna bakan), üst katta kolun koridora bakan ucu
    rail(S.DIV + 1, S.LAND + 1, H + 9, S.V1 - 0.5, H + 9, 7);
    rail((S.FL + S.U1) / 2, S.V1 - 1.5, H + 9, S.V1 - 1.5, H + 9, 1);
    boxU(S.FL, S.U1 - 0.8, H + 8.6, H + 9.4, S.V1 - 2.1, S.V1 - 0.9, dark);
    // dikmeler: kolun dibi ve tepesi
    boxU(S.U1 - 2, S.U1 + 0.4, 0, 12, S.V1 - 2.2, S.V1 + 0.2, C('#2a1a10'));
    boxU(S.U1 - 2.2, S.U1 + 0.6, 12, 12.7, S.V1 - 2.4, S.V1 + 0.4, BRASSC);
    boxU(S.U1 - 2, S.U1 + 0.4, H, H + 11, S.LAND - 1.2, S.LAND + 1.2, C('#2a1a10'));
    boxU(S.U1 - 2.2, S.U1 + 0.6, H + 11, H + 11.7, S.LAND - 1.4, S.LAND + 1.4, BRASSC);
  }

  /* ---------------- iç mekân ---------------- */
  /* Tek eşya: x, z karonun ortası; wz arka duvara dayanan eşyanın z'si. at(lx, ly): binanın yerel karosundaki nesne
     (komşuya göre: yan yana kanepe, tezgâh ve sıra birleşir, masanın boş yanlarında sandalye olur). Evi düzenlerken elde
     tutulan eşyanın modeli de buradan kurulur (furnGhost) */
  const BLANKET = ['#8a2a2a', '#2a4a6a', '#6a5a2a', '#4a6a3a'];
  function furnItem(m, b, o, lx, ly, x, z, wz, at, Hw, rng, ruin, opened) {
    const L = at(lx - 1, ly) === o, R = at(lx + 1, ly) === o;
    if (o >= O.FBOILER) { Fab3D.furn(m, o, x, z, lx, ly, at); return; }   // fabrikanın makineleri (js/factory3d.js)
    if (o >= O.TILL) { BizArt.model(m, o, x, z, wz, rng); return; }   // işletme donanımı (js/bizfurn.js)
    switch (o) {
      case O.COUNTER: FURN.counter(m, x, z, b.type === 'bank' ? 'bank' : 'counter', L, R); break;
      case O.BAR: FURN.counter(m, x, z, 'bar', L, R); break;
      case O.TICKET: FURN.counter(m, x, z, 'ticket', L, R); break;
      case O.TABLE: case O.CARDTABLE: {
        FURN.table(m, x, z, 6.5, o === O.CARDTABLE, rng);
        const room = (xx) => xx >= 1 && xx <= b.w - 2 && !at(xx, ly) && !(xx === b.w >> 1 && ly >= b.h - 3);
        if (room(lx - 1)) FURN.chair(m, x - 11, z, 0);
        if (room(lx + 1)) FURN.chair(m, x + 11, z, Math.PI);
        break;
      }
      case O.CHAIR: FURN.chair(m, x, z, at(lx, ly - 1) === O.DESK || at(lx - 1, ly - 1) === O.DESK ? -Math.PI / 2 : Math.PI / 2); break;
      case O.STOOL: FURN.stool(m, x, z); break;
      case O.PIANO: FURN.piano(m, x, z); break;
      case O.BED: FURN.bed(m, x, z + 8, 28, ruin ? '#5a5048' : BLANKET[Math.floor(rng() * BLANKET.length)]); if (opened(lx, ly)) FURN.strewn(m, x + 9, z + 10, rng); break;
      case O.STOVE: FURN.stove(m, x, z, Hw - 1, ruin, ruin && opened(lx, ly)); break;
      case O.DESK: FURN.desk(m, x - 7, x + 22, z, rng, opened(lx, ly), ruin); break;
      case O.CELL: case O.CELLDOOR: {   // hücre: köşesi köşe, ucu duvara dayalı
        const bar = (q) => q === O.CELL || q === O.CELLDOOR, l = lx === 1 ? 19 : bar(at(lx - 1, ly)) ? 8 : 0, r = lx === b.w - 2 ? 19 : bar(at(lx + 1, ly)) ? 8 : 0, n = ly === 1 ? 19 : bar(at(lx, ly - 1)) ? 8 : 0, s = bar(at(lx, ly + 1)) ? 8 : 0;
        const side = l === 19 || r === 19 ? bar(at(lx - 1, ly)) || bar(at(lx + 1, ly)) : l || r;
        FURN.cell(m, x, z, side ? l : 0, side ? r : 0, n, s, o === O.CELLDOOR); break;
      }
      case O.PEW: FURN.pew(m, x, z, L, R); break;
      case O.ALTAR: FURN.altar(m, x - 6, z); break;
      case O.LECTERN: FURN.lectern(m, x, z); break;
      case O.ORGAN: FURN.organ(m, x, wz); break;
      case O.SAFE: FURN.safe(m, x, wz, opened(lx, ly)); break;
      case O.TUB: FURN.tub(m, x, z); break;
      case O.BCHAIR: FURN.bchair(m, x, z); break;
      case O.RACK: FURN.rack(m, x, wz); break;
      case O.WORKBENCH: FURN.workbench(m, x, z, b.type === 'butcher'); break;
      case O.STALL: FURN.stall(m, x, z); break;
      case O.SHELF: FURN.shelf(m, x, wz, rng); if (opened(lx, ly)) FURN.strewn(m, x, z + 6, rng); break;
      case O.BOOKCASE: FURN.bookcase(m, x, wz, rng); if (opened(lx, ly)) FURN.strewn(m, x, z + 6, rng); break;
      case O.CABINET: FURN.cabinet(m, x, wz, 18, '#5a3a22', opened(lx, ly)); break;
      case O.WARDROBE: FURN.wardrobe(m, x, wz, opened(lx, ly)); break;
      case O.DRESSER: FURN.dresser(m, x, wz, opened(lx, ly), ruin); break;
      case O.GCLOCK: FURN.clock(m, x, wz); break;
      case O.FIREPLACE: FURN.fireplace(m, x, wz); break;
      case O.OVEN: FURN.oven(m, x, wz); break;
      case O.WASHSTAND: FURN.washstand(m, x, wz); break;
      case O.FORGE: FURN.forge(m, x, z); break;
      case O.ANVIL: FURN.anvil(m, x, z); break;
      case O.PLANT: case O.PALM: FURN.plant(m, x, z, rng); break;
      case O.SACKS: FURN.sacks(m, x, z, rng); if (opened(lx, ly)) { m.set({ mat: MAT.SOLID }); m.cyl(x + 3, 0, z + 6, 3, 0.5, C('#c8a860'), { seg: 9 }); } break;
      case O.COATRACK: FURN.coatrack(m, x, z); break;
      case O.SOFA: FURN.sofa(m, x, z, L, R); break;
      case O.ARMCHAIR: FURN.armchair(m, x, z); break;
      case O.MANNEQUIN: FURN.mannequin(m, x, z, rng); break;
      case O.DISPLAY: FURN.display(m, x, z); break;
      case O.SCALE: FURN.scale(m, x, z); break;
      case O.TELEGRAPH: FURN.telegraph(m, x, z); break;
      case O.SADDLE: FURN.saddle(m, x, z); break;
      case O.STAIRS: case O.STAIRSD: break;   // merdiven şeridin bütünüyle bir kez kurulur (stairCore)
      case O.RDOOR: {
        const UP = typeof planNow === 'function' ? planNow(b) : null, k = UP ? UP.rooms.findIndex(R => R.door[0] === lx && R.door[1] === ly) : -1;
        if (k >= 0) FURN.roomDoor(m, x, z, roomOpen(b, k), UP.rooms[k].side === 2, b.type === 'hotel');
        break;
      }
      case O.VAT: FURN.vat(m, x, z); break;
      case O.BUST: FURN.bust(m, x, z); break;
      case O.IBLOCK: break;
      case O.HOMECHEST: FURN.footlocker(m, x, z, opened(lx, ly)); break;
      // harabe ve mahzen: moloz yığını, açık mahzen kapağı, yukarı merdiven, sandık, fıçı, iskelet
      case O.RUBBLE: FURN.rubble(m, x, z, rng); break;
      case O.TRAPDOOR: FURN.trapdoor(m, x, z); break;
      case O.LADDER: FURN.ladder(m, x, z, Hw); break;
      case O.CRATE: {
        P3.crate(m, x, 0, z, 5, ruin ? '#7a5a36' : '#9a6e40');
        if (opened(lx, ly)) { m.set({ mat: MAT.SOLID }); m.box(x, 10.06, z, 4.4, 0.05, 4.4, C('#120c08')); m.set({ mat: MAT.PLANKH }); m.push(M4.mul(M4.translate(x + 7, 4.5, z + 1), M4.rotZ(1.25))); m.box(0, 0, 0, 5, 0.5, 5, C('#7a5a36')); m.pop(); }
        break;
      }
      case O.BARREL: {
        P3.barrel(m, x, 0, z, 4.2, 11);
        if (opened(lx, ly)) { m.set({ mat: MAT.SOLID }); m.cyl(x, 11.05, z, 3.6, 0.06, C('#140c08'), { seg: 10 }); m.cyl(x + 6, 0, z + 4, 4, 0.4, C('#6a4428'), { seg: 10 }); }
        break;
      }
      case O.BONES: P3.bones(m, x, 0, z); break;
      case O.BILLIARD: {   // iki karoluk masa: tornalı ayaklar, ahşap çerçeve, çuha, cepler, toplar ve istaka
        const cx = x + 8, W = 14.4, D = 7.4, Y = 11; m.set({ mat: MAT.PLANKH });
        for (const s of [-1, 1]) for (const t of [-1, 1]) { m.cyl(cx + s * (W - 2.2), 0, z + t * (D - 1.8), 1.1, 8, C('#4a2816'), { seg: 8, r2: 1.6 }); m.cyl(cx + s * (W - 2.2), 0, z + t * (D - 1.8), 1.6, 1, C('#33190c'), { seg: 8 }); }
        m.box(cx, 9, z, W - 0.8, 1.6, D - 0.8, C('#4a2816')); for (const t of [-1, 1]) { m.box(cx, Y, z + t * (D - 0.6), W, 0.8, 0.9, C('#6b3c20')); m.box(cx + t * (W - 0.6), Y, z, 0.9, 0.8, D, C('#6b3c20')); }
        m.set({ mat: MAT.CLOTH }); m.box(cx, Y - 0.3, z, W - 1.3, 0.55, D - 1.3, C('#2f6d4c')); for (const t of [-1, 1]) { m.box(cx, Y + 0.35, z + t * (D - 1.8), W - 2.4, 0.3, 0.45, C('#24573c')); m.box(cx + t * (W - 1.8), Y + 0.35, z, 0.45, 0.3, D - 2.4, C('#24573c')); }
        m.set({ mat: MAT.SOLID }); for (const s of [-1, 0, 1]) for (const t of [-1, 1]) m.cyl(cx + s * (W - 1.5), Y + 0.3, z + t * (D - 1.5), 1.15, 0.6, C('#120a06'), { seg: 10 });
        const cols = ['#e3b02c', '#2c4f9c', '#c2331f', '#5b2f7a', '#dc6d22', '#23744a', '#1d1815', '#f2ead6']; let k = 0;
        for (let i = 0; i < 4; i++) for (let j = 0; j <= i; j++) if (k < 7) m.ell(cx + 4.4 + i * 1.05, Y + 0.85, z + (j - i / 2) * 1.2, 0.6, 0.6, 0.6, C(cols[k++]), { nu: 7, nv: 5 });
        m.ell(cx - 6, Y + 0.85, z + 0.6, 0.6, 0.6, 0.6, C(cols[7]), { nu: 7, nv: 5 }); m.tube([cx - 9, Y + 1.2, z + 3.4], [cx + 5, Y + 1.1, z + 4.4], 0.34, 0.16, C('#c99a58'), { seg: 6, caps: true });
        break;
      }
      case O.ROULETTE: FURN.generic(m, x + 8, z, '#3a1a12', 9); break;
      case O.LAMPSTAND: m.set({ mat: MAT.SOLID }); m.cyl(x, 0, z, 0.5, 14, C('#3a3a3a'), { seg: 5 }); m.set({ mat: MAT.EMIT }); m.cyl(x, 14, z, 2, 3, C('#ffd890'), { seg: 6, r2: 1 }); break;
      default: FURN.generic(m, x, z);
    }
  }
  /* Halı (js/sprites.js IntDeco.rugAt'ın 3B hâli): döşemenin üstünde ince kumaş katmanları, kısa kenarlarda saçak.
     x0, z0 sol üst köşe; w, d boy (birim); k desen: o işlemeli (koyu kenar, açık bordür, iç alan, köşe süsleri, ortada
     madalyon), r yolluk (boyunca iki şerit, ortada baklavalar), g geometrik (bordür, sırayla baklavalar), p desenli (iç içe
     çerçeve). rich: lüks evde yaldızlı bordür */
  function rug3D(m, x0, z0, w, d, k, col, rich) {
    const c = C(col), ac = C(k === 'c' ? '#c8a040' : rich ? '#c8a050' : '#d8c8a0'), long = w >= d, L = long ? w : d, S = long ? d : w;
    // u: uzun kenar boyunca, v: kısa kenar boyunca (birim, halının köşesinden); i: katman (üstteki önde)
    const lay = (i, u0, v0, u1, v1, cc) => {
      if (u1 - u0 < 0.05 || v1 - v0 < 0.05) return;
      const xa = long ? u0 : v0, xb = long ? u1 : v1, za = long ? v0 : u0, zb = long ? v1 : u1, top = 0.62 + i * 0.05;
      m.box(x0 + (xa + xb) / 2, (0.4 + top) / 2, z0 + (za + zb) / 2, (xb - xa) / 2, (top - 0.4) / 2, (zb - za) / 2, cc);
    };
    const dia = (i, cu, cv, ru, rv, cc) => {   // baklava: köşegenleri ru (uzun kenar boyunca) ve rv
      const x = x0 + (long ? cu : cv), z = z0 + (long ? cv : cu), sx = long ? ru : rv, sz = long ? rv : ru;
      m.push(M4.mul(M4.translate(x, 0.5 + i * 0.025, z), M4.mul(M4.scale(sx, 1, sz), M4.rotY(Math.PI / 4))));
      m.box(0, 0, 0, 0.7071, 0.12 + i * 0.025, 0.7071, cc);
      m.pop();
    };
    m.set({ mat: MAT.CLOTH, flags: 0, param: 0, wind: 0, bone: 0 });
    // saçak: kısa kenarlarda iki birim dışarı taşan açık iplikler
    if (k !== 'c') for (let v = 1; v < S - 1; v += 2) { lay(0, -1.8, v, 0, v + 1, shade(ac, -0.1)); lay(0, L, v, L + 1.8, v + 1, shade(ac, -0.1)); }
    switch (k) {
      case 'r': {
        lay(0, 0, 0, L, S, shade(c, -0.35)); lay(1, 0.8, 0.8, L - 0.8, S - 0.8, c);
        for (const f of [0.62, -0.78]) { const v = S / 2 + f * S / 2; lay(2, 0.8, Math.min(v, v + 0.16 * S / 2), L - 0.8, Math.max(v, v + 0.16 * S / 2), shade(ac, -0.15)); }
        for (let u = 4; u < L - 2; u += 8) dia(3, u, S / 2, 1.6, Math.min(1.8, S * 0.15), shade(ac, -0.05));
        break;
      }
      case 'g': {
        lay(0, 0, 0, L, S, shade(c, -0.4)); lay(1, 0.8, 0.8, L - 0.8, S - 0.8, shade(ac, -0.35)); lay(2, 2.2, 2.2, L - 2.2, S - 2.2, c);
        for (let u = 0, band = 0; u < L - 2.2; u += 6, band++) {
          if (band % 2) lay(3, Math.max(u, 2.2), 2.2, Math.min(u + 6, L - 2.2), S - 2.2, shade(c, 0.06));
          else if (u + 3 > 2.2 && u + 3 < L - 2.2) dia(4, u + 3, S / 2, 2.2, Math.min(3.6, S / 2 - 2.4), ac);
        }
        break;
      }
      case 'p': {
        lay(0, 0, 0, L, S, shade(c, -0.25)); lay(1, 1, 1, L - 1, S - 1, c);
        lay(2, 2.2, 2.2, L - 2.2, S - 2.2, shade(c, 0.45)); lay(3, 3.2, 3.2, L - 3.2, S - 3.2, c);
        lay(4, 5, 5, L - 5, S - 5, shade(c, 0.12));
        break;
      }
      default: {   // o: işlemeli
        lay(0, 0, 0, L, S, shade(c, -0.45)); lay(1, 0.8, 0.8, L - 0.8, S - 0.8, shade(ac, -0.12));
        lay(2, 1.4, 1.4, L - 1.4, S - 1.4, shade(c, -0.2)); lay(3, 2.8, 2.8, L - 2.8, S - 2.8, shade(ac, -0.12));
        lay(4, 3.4, 3.4, L - 3.4, S - 3.4, shade(c, -0.3)); lay(5, 4, 4, L - 4, S - 4, c);
        for (const [u, v] of [[4.6, 4.6], [L - 4.6, 4.6], [4.6, S - 4.6], [L - 4.6, S - 4.6]]) if (L > 12 && S > 12) dia(6, u, v, 1.6, 1.6, shade(ac, -0.25));
        dia(6, L / 2, S / 2, L * 0.24, S * 0.32, shade(c, 0.18));
        dia(7, L / 2, S / 2, L * 0.24 * 0.55, S * 0.32 * 0.55, shade(ac, -0.2));
        dia(8, L / 2, S / 2, L * 0.24 * 0.35, S * 0.32 * 0.35, shade(ac, 0.05));
      }
    }
  }
  /* Evin bölmesindeki kasalı kapı: x, z karonun sol üst köşesi; v 1 (kuzey kenarı, bant z..z+5) ya da 8 (doğu kenarı,
     bant x+11..x+16). Eşik, iki dikme ve odaya açılmış kanat; hepsi kesitte duvarlarla birlikte alçalır */
  function homeDoor3D(m, x, z, v, H = 27) {
    const dc = C('#7a5032'), post = C('#2a1a10');
    m.set({ mat: MAT.PLANKH, flags: 0, param: 0, bone: 0, wind: 0 });
    if (v === 1) m.box(x + 8, 0.55, z + 2.5, 7, 0.25, 2.5, C('#8a6a44')); else m.box(x + 13.5, 0.55, z + 8, 2.5, 0.25, 7, C('#8a6a44'));
    m.set({ mat: MAT.SOLID, flags: F.CUT, param: SIDE.any });
    if (v === 1) {
      m.box(x + 1, H / 2, z + 2.5, 1, H / 2, 2.5, post); m.box(x + 15, H / 2, z + 2.5, 1, H / 2, 2.5, post);
      m.set({ mat: MAT.PLANKV }); m.box(x + 2.6, H / 2, z + 10.25, 0.6, H / 2, 5.25, dc);
    } else {
      m.box(x + 13.5, H / 2, z + 1, 2.5, H / 2, 1, post); m.box(x + 13.5, H / 2, z + 15, 2.5, H / 2, 1, post);
      m.set({ mat: MAT.PLANKV }); m.box(x + 5.75, H / 2, z + 2.6, 5.25, H / 2, 0.6, dc);
    }
    m.set({ flags: 0, param: 0 });
  }
  /* Yapımı süren bölme: ham kereste eşik ve dikmeler (kesitte alçalır), üst kuşak (kesitte gizli) */
  function homeFrame3D(m, x, z, v, Hw) {
    const raw = C('#b8925a'), dk = C('#8a6a3e');
    m.set({ mat: MAT.PLANKH, flags: F.CUT, param: SIDE.any, bone: 0, wind: 0 });
    if (v === 1) {
      m.box(x + 8, 0.9, z + 2.5, 8, 0.6, 1.6, raw);
      for (const k of [1, 8, 15]) m.box(x + k, Hw / 2, z + 2.5, 0.8, Hw / 2, 1.2, dk);
      m.set({ flags: F.HIDECUT }); m.box(x + 8, Hw - 1, z + 2.5, 8, 0.7, 1.4, raw);
    } else {
      m.box(x + 13.5, 0.9, z + 8, 1.6, 0.6, 8, raw);
      for (const k of [1, 8, 15]) m.box(x + 13.5, Hw / 2, z + k, 1.2, Hw / 2, 0.8, dk);
      m.set({ flags: F.HIDECUT }); m.box(x + 13.5, Hw - 1, z + 8, 1.4, 0.7, 8, raw);
    }
    m.set({ flags: 0, param: 0 });
  }
  /* Evi düzenlerken elde tutulan bölme ya da kapı (karonun sol üst köşesi kökende): alçak duvar parçası ya da kapı */
  function wallGhost(m, t, v) {
    if (t === 'd') { homeDoor3D(m, 0, 0, v, 10); return; }   // kesitteki alçak duvarlarla aynı boyda
    m.set({ mat: MAT.PLASTER, flags: 0, param: 0, bone: 0, wind: 0 });
    const c = C('#8a7058');
    if (v === 1) m.box(8, 4, 2.5, 8, 4, 2.5, c, { top: shade(c, 0.25) }); else m.box(13.5, 4, 8, 2.5, 4, 8, c, { top: shade(c, 0.25) });
  }
  /* Evi düzenlerken elde tutulan eşya (js/homestead.js, js/view3d.js): binanın lx, ly karosuna konacak eşyanın modeli,
     karonun ortası kökende; komşulara göre (masanın boş yanında sandalye, yan yana kanepe) gerçek yerindeki gibi */
  /* Oyuncunun çevirdiği eşya (evin ya da dükkânın planı: rot 'x,y' → çeyrek tur): model karonun ortasında döner. Komşuya
     bakan eşya (yan yana kanepe, masanın sandalyeleri) kendi yönüne göre komşularını görür; başka yöne bakan eş komşu sayılmaz */
  const rotOf = (b, lx, ly) => (b.plan && b.plan.rot && b.plan.rot[lx + ',' + ly]) || 0;
  function furnTurned(m, b, o, lx, ly, r, x, z, wz, at, Hw, rng, ruin, opened, turned) {
    const see = (X, Y) => {
      const [dx, dy] = heTurn(X - lx, Y - ly, r), qx = lx + dx, qy = ly + dy, v = at(qx, qy);
      if (r && !v && (qx < 1 || qy < 1 || qx > b.w - 2 || qy > b.h - 2)) return -1;
      return v === o && (dx || dy) && rotOf(b, qx, qy) !== r ? -1 : v;
    };
    if (!r) { furnItem(m, b, o, lx, ly, x, z, wz, turned ? see : at, Hw, rng, ruin, opened); return; }
    m.push(M4.mul(M4.translate(x, 0, z), M4.rotY(-r * Math.PI / 2)));
    furnItem(m, b, o, lx, ly, 0, 0, -6, see, Hw, rng, ruin, opened);
    m.pop();
  }
  function furnGhost(m, b, W, o, lx, ly, r = 0) {
    const at = (x, y) => (x === lx && y === ly ? o : (x < 0 || y < 0 || x >= b.w || y >= b.h) ? -1 : W.obj[(b.y + y) * WW + b.x + x]);
    const back = ly === 1 && BACKWALL_O.has(o);
    furnTurned(m, b, o, lx, ly, r, 0, 0, back ? 7.5 - ly * 16 : -6, at, wallH(b), RNG(o * 977 + 13), false, () => false, true);
  }
  /* Elde tutulan halı: sol üst köşesi kökende */
  function rugGhost(m, b, w, d, k, col) { rug3D(m, 0, 0, w * 16, d * 16, k, col, richB(b)); }
  function interior(m, b, W, OX, OZ, Hw, rng) {
    const X0 = b.x * 16 - OX, Z0 = b.y * 16 - OZ, wallZ = Z0 + 15.5, UPs = typeof upPlan === 'function' ? upPlan(b) : null;
    const at = (lx, ly) => (lx < 0 || ly < 0 || lx >= b.w || ly >= b.h) ? -1 : W.obj[(b.y + ly) * WW + b.x + lx];
    // harabe ve mahzeni (js/ruins.js): aranmış eşya açık çizilir (çekmece dışarıda, kapak açık); soba soğuk, lamba sönük
    const ruin = b.type === 'ruin' || !!b.burnt, cel = b.floor === -1;   // yanan ev de (js/townfire.js) soğuk soba ve enkazla çizilir
    const opened = (lx, ly) => !!W.searched && W.searched.has(typeof searchKey === 'function' ? searchKey(b, (b.y + ly) * WW + b.x + lx) : (b.y + ly) * WW + b.x + lx);
    const turned = !!(b.plan && b.plan.rot && Object.keys(b.plan.rot).length);
    const busyX = [];
    let barX0 = 1e9, barX1 = -1e9, barRow = 99;
    const F1 = b.floor === 1 ? b.h : b.h - 1;   // üst katta ön duvarın dibinde de eşya durur (alt katta orası yürüyüş yolu)
    for (let ly = 1; ly < F1; ly++) for (let lx = 1; lx < b.w - 1; lx++) {
      const o = at(lx, ly);
      if (!o) continue;
      const x = X0 + lx * 16 + 8, z = Z0 + ly * 16 + (ly === b.h - 1 ? 4 : 8), back = ly === 1 && BACKWALL_O.has(o), wz = back ? wallZ : z - 6;
      if (back && !(turned && rotOf(b, lx, ly))) busyX.push(x);
      if (o === O.BAR) { barX0 = Math.min(barX0, x); barX1 = Math.max(barX1, x); barRow = Math.min(barRow, ly); }
      if (turned) furnTurned(m, b, o, lx, ly, rotOf(b, lx, ly), x, z, wz, at, Hw, rng, ruin, opened, true);
      else furnItem(m, b, o, lx, ly, x, z, wz, at, Hw, rng, ruin, opened);
    }
    // bar arkası: barın üstündeki arka duvarda raflar ve şişeler
    if (barRow <= 3) for (let x = barX0; x <= barX1; x += 16) FURN.backbar(m, x, wallZ, rng, ruin);
    if (ruin) { ruinDecor(m, b, at, X0, Z0, Hw, rng, cel); return; }   // harabede tablo yok: toz, kum, enkaz, örümcek ağı
    if (cel) return;   // otelin bodrumu: çıplak duvar
    if (b.type === 'armsworks') { Fab3D.posts(m, X0, Z0); return; }   // tavan milinin direkleri (js/factory3d.js)
    if (b.type === 'school') {   // kara tahta: tebeşir satırları, altında tebeşirlik; yanında harita
      const x = X0 + b.w * 8, ch = C('#d8dccc'); m.set({ mat: MAT.SOLID, flags: 0, param: 0 }); m.box(x, 22, wallZ + 0.3, 17, 7.6, 0.3, C('#6a4a2c')); m.box(x, 22, wallZ + 0.55, 16, 6.7, 0.2, C('#25322c')); m.box(x, 14, wallZ + 1.2, 16, 0.4, 1, C('#6a4a2c'));
      for (let k = 0; k < 9; k++) { const w = 1.6 + rng() * 2.6; m.box(x - 12 + (k % 3) * 10.5 + rng() * 2, 26 - Math.floor(k / 3) * 3.6, wallZ + 0.78, w, 0.28, 0.05, ch); }
      m.box(x + 30, 21, wallZ + 0.35, 7, 6, 0.3, C('#cdb98a')); m.box(x + 28, 22, wallZ + 0.6, 3, 2.6, 0.12, C('#7f9a62')); m.box(x + 33, 19.6, wallZ + 0.6, 2.2, 2.2, 0.12, C('#a3794a')); return;
    }
    // arka duvar süsleri: çerçeveler ve aplik (boş yerlerde)
    const frames = Math.max(1, Math.floor(b.w / 4));
    for (let k = 0; k < frames; k++) {
      const x = X0 + (k + 0.5 + (rng() - 0.5) * 0.3) * b.w * 16 / frames;
      if (x < X0 + 14 || x > X0 + b.w * 16 - 14 || busyX.some(q => Math.abs(q - x) < 14) || (barRow <= 3 && x > barX0 - 10 && x < barX1 + 10)) continue;
      if (UPs && ((stairAt(b, true) && x < X0 + 40) || (stairAt(b, false) && x > X0 + b.w * 16 - 40))) continue;   // merdivenin sahanlığı
      const fc = C(['#6a5a3a', '#5a6a4a', '#4a5a6a', '#7a4a3a'][Math.floor(rng() * 4)]), w = 3.5 + rng() * 2, h = 3 + rng() * 1.6, y = 19 + rng() * 4;
      m.set({ mat: MAT.SOLID, flags: 0, param: 0 });
      m.box(x, y, wallZ + 0.3, w, h, 0.3, C('#3a2416'));
      m.box(x, y, wallZ + 0.55, w - 0.8, h - 0.8, 0.2, fc);
    }
  }

  /* harabenin ve mahzeninin dağınıklığı: duvar diplerinde rüzgârın getirdiği kum, boş karolarda kırık tahta ve sıva
     parçaları, döşemede çürüyüp çökmüş tahtaların karanlık delikleri, arka duvarda düşmüş tahtaların aralığı, köşelerde
     örümcek ağı. Mahzende kum yerine nem birikintisi ve taş kırıntısı. Kapının önü ve eşyaların karoları boş kalır */
  function ruinDecor(m, b, at, X0, Z0, Hw, rng, cel) {
    const D = b.w >> 1, free = [];
    for (let ly = 1; ly < b.h - 1; ly++) for (let lx = 1; lx < b.w - 1; lx++) if (!at(lx, ly) && !(lx === D && ly >= b.h - 3)) free.push([lx, ly]);
    const tile = () => free.length ? free.splice(Math.floor(rng() * free.length), 1)[0] : null;
    const zi0 = Z0 + 15.5, zi1 = Z0 + b.h * 16 - 4, xi0 = X0 + 5, xi1 = X0 + b.w * 16 - 5;
    m.set({ mat: cel ? MAT.STONE : MAT.SOLID, flags: 0, param: 0, bone: 0, wind: 0 });
    // duvar dipleri: kum (harabe) ya da taş kırıntısı (mahzen); dalgalı, yer yer yüksek
    const drift = C(cel ? '#5a544c' : '#b8a074'), drift2 = C(cel ? '#4a4440' : '#a48c62');
    for (let x = xi0 + 2; x < xi1 - 2; x += 4) { const h = 0.4 + rng() * (cel ? 0.4 : 1.4); m.box(x, h / 2, zi0 + 1.6, 2.2, h / 2, 1.6 + rng() * 1.4, rng() < 0.5 ? drift : drift2); }
    for (let z = zi0 + 4; z < zi1 - 2; z += 4) for (const sd of [0, 1]) { const h = 0.3 + rng() * (cel ? 0.3 : 1.1); m.box(sd ? xi1 - 1.6 : xi0 + 1.6, h / 2, z, 1.6 + rng(), h / 2, 2.2, rng() < 0.5 ? drift : drift2); }
    // döşemede çökmüş tahta delikleri (harabe) ya da su birikintisi (mahzen)
    for (let k = 0; k < (cel ? 1 : 2); k++) {
      const t = tile(); if (!t) break;
      const x = X0 + t[0] * 16 + 8 + (rng() - 0.5) * 4, z = Z0 + t[1] * 16 + 8 + (rng() - 0.5) * 4;
      if (cel) m.box(x, 0.45, z, 4.5, 0.03, 3.2, C('#2a3036'));
      else { m.box(x, 0.43, z, 3.4, 0.04, 2.2, C('#0a0705')); m.set({ mat: MAT.PLANKH }); m.box(x - 3.6, 0.9, z + 1, 1.8, 0.35, 0.9, C('#5a4028')); m.set({ mat: MAT.SOLID }); }
    }
    // kırık tahtalar, sıva ve taş parçaları
    for (let k = 0; k < 4; k++) {
      const t = tile(); if (!t) break;
      const x = X0 + t[0] * 16 + 8, z = Z0 + t[1] * 16 + 8;
      m.set({ mat: MAT.PLANKH });
      m.push(M4.mul(M4.translate(x + (rng() - 0.5) * 6, 0.55, z + (rng() - 0.5) * 6), M4.rotY(rng() * 3)));
      m.box(0, 0, 0, 3 + rng() * 3, 0.35, 0.9, C(['#5a4028', '#4a3420', '#6a4c30'][k % 3]));
      m.pop();
      m.set({ mat: MAT.STONE });
      for (let q = 0; q < 2; q++) m.box(x + (rng() - 0.5) * 10, 0.45, z + (rng() - 0.5) * 10, 0.5 + rng() * 0.7, 0.4, 0.5 + rng() * 0.6, C(cel ? '#6e665c' : '#9a8e7a'));
    }
    // devrik sandalye (harabe)
    if (!cel) { const t = tile(); if (t) { const x = X0 + t[0] * 16 + 8, z = Z0 + t[1] * 16 + 8; m.push(M4.mul(M4.translate(x, 2.6, z), M4.mul(M4.rotY(rng() * 3), M4.rotZ(Math.PI / 2)))); FURN.chair(m, 0, 0, 0); m.pop(); } }
    // arka duvarda düşmüş tahtaların karanlık aralıkları (harabe)
    m.set({ mat: MAT.SOLID });
    if (!cel) for (let k = 0; k < 3; k++) { const x = xi0 + 8 + rng() * (xi1 - xi0 - 16), w = 1 + rng() * 1.6, y = 12 + rng() * (Hw - 20); m.box(x, y, zi0 + 0.12, w, 3 + rng() * 5, 0.06, C('#140e0a')); }
    // örümcek ağı: arka köşelerde, tavan hizasında ince açık teller
    const web = C('#c8c4bc');
    for (const sd of [0, 1]) {
      const cx = sd ? xi1 : xi0, cy = Hw - 2, cz = zi0, dir = sd ? -1 : 1;
      for (let k = 0; k < 5; k++) { const a = k / 4 * Math.PI / 2, L = 5 + rng() * 2; m.tube([cx, cy, cz], [cx + dir * Math.cos(a) * L, cy - Math.sin(a) * L, cz + 0.3], 0.1, 0.1, web, { seg: 3, caps: false }); }
      for (const r of [2.2, 4.2]) { let prev = null; for (let k = 0; k <= 4; k++) { const a = k / 4 * Math.PI / 2, q = [cx + dir * Math.cos(a) * r, cy - Math.sin(a) * r, cz + 0.3]; if (prev) m.tube(prev, q, 0.08, 0.08, web, { seg: 3, caps: false }); prev = q; } }
    }
  }

  /* ---------------- dış nesneler ---------------- */
  const OAKP = [C('#314d22'), C('#3f6129'), C('#557a35')], BIRCHP = [C('#4a6a2a'), C('#5e8436'), C('#7a9e48')], APPLEP = [C('#2e4a22'), C('#3e6028'), C('#527a32')];
  /* elektrik direğinin traversi tellere diktir (direğe dokunan tellerin yönü çift açıyla ortalanır; teli yoksa doğu-batı).
     Teller değişince (kasaba elektriklenince) yeniden hesaplanır */
  const PD = new WeakMap();
  function poleDir(W, tx, ty) {
    const WS = W.wires;
    let sig = '';
    if (WS) for (const id in WS) sig += id + ':' + WS[id].length + ',';
    let c0 = PD.get(W);
    if (!c0 || c0.sig !== sig || c0.WS !== WS) {
      const acc = new Map();
      if (WS) for (const id in WS) for (const [ax, ay, bx, by] of WS[id]) {
        const a = Math.atan2(by - ay, bx - ax), c2 = Math.cos(2 * a), s2 = Math.sin(2 * a);
        for (const [px, py] of [[ax, ay], [bx, by]]) { const k = Math.floor(py / 16) * WW + Math.floor(px / 16), v = acc.get(k) || [0, 0]; v[0] += c2; v[1] += s2; acc.set(k, v); }
      }
      PD.set(W, c0 = { sig, WS, acc });
    }
    const v = c0.acc.get(ty * WW + tx);
    if (!v || Math.hypot(v[0], v[1]) < 1e-6) return [1, 0];
    const a = Math.atan2(v[1], v[0]) / 2 + Math.PI / 2;
    return [Math.cos(a), Math.sin(a)];
  }
  function objects(W, tx0, ty0, tx1, ty1, OX, OZ, out, info) { const g = objectTiles(W, tx0, ty0, tx1, ty1, OX, OZ, out, info); while (!g.next().done); }
  /* Karo karo kurulur ve her karonun başında durulabilir (akışta büyük blok birkaç kareye yayılır: js/view3d.js).
     Sıra ve rastgele sayı akışı tek seferde kurmakla aynıdır, çıktı da aynı. */
  function* objectTiles(W, tx0, ty0, tx1, ty1, OX, OZ, out, info) {
    const rng = RNG(tx0 * 31 + ty0 * 17 + 3);
    const isF = (x, y, o) => x >= 0 && y >= 0 && x < WW && y < WH && W.obj[y * WW + x] === o;
    const day = typeof G !== 'undefined' ? G.day : 0, snowy = (tx, ty) => W.season === 3 && W.snowyTile(tx, ty);
    for (let ty = ty0; ty < ty1; ty++) for (let tx = tx0; tx < tx1; tx++) {
      yield;
      if (tx < 0 || ty < 0 || tx >= WW || ty >= WH) continue;
      const i = ty * WW + tx, o = W.obj[i];
      // Yamaçlardaki kırık kaya çıkıntıları zeminin içine gömülür. Yürüyüş hattı açık kalır.
      const tile = W.tile[i];
      if (!o && (isCliffT(tile) || tile === T.ROCK || tile === T.REDROCK) && hash2(tx, ty, 780) < 0.13) {
        const stone = RNG(i ^ 345), sx = tx * TS + 3 + stone() * 10, sz = ty * TS + 3 + stone() * 10;
        const sy = W.groundZ?.(sx, sz) || 0, red = tile === T.MESA || tile === T.REDROCK;
        const r = 2.4 + stone() * 4.8;
        out.set({ mat: MAT.STONE, wind: 0, flags: 0, bone: 0 });
        out.ell(sx - OX, sy - 0.7, sz - OZ, r, r * 0.63, r * 0.75,
          C(red ? '#9b593d' : tile === T.SNOWCLIFF ? '#79818a' : '#72675b'), { nu: 7, nv: 4, amp: 0.32, fr: 1.9, seed: stone() * 50 });
      }
      const span=W._deck?.get(i);
      if(span){
        const {s,j,v}=span,x=tx*16-OX,z=ty*16-OZ,h=s.z;
        const dark=C('#503928'),oak=C('#996941'),iron=C('#39332a');
        out.set({mat:MAT.PLANKH,flags:0,wind:0,bone:0,param:0});
        for(let p=0;p<4;p++)out.box(x+2+p*4,h-0.75,z+8,1.95,.75,8,(p+j)%3?oak:C('#af8050'));
        out.box(x+8,h-2.7,z+8,8,1.35,1.5,dark);
        if(v){
          const edge=z+(v<0?1:15);
          out.box(x+8,h-2,edge,8,2,1,dark);
          out.box(x,h+4,edge,.8,5,.8,oak);
          out.box(x+8,h+8,edge,8,.6,.65,oak);
          out.box(x+8,h+4,edge,8,.32,.32,iron);
          if(j%4===0){
            const top=h-3;
            out.box(x,top/2,edge,1.6,top/2,1.6,dark);
            out.box(x,top-2,edge,2,1.1,2,iron);
            if(j+4<=s.n)for(let k=0;k<2;k++)out.tube([x,k?4:top,edge],[x+64,k?top:4,edge],1,1,oak,{seg:4});
          }
        }
        continue;
      }
      // köprü: suya bakan kenarlarında korkuluk (demiryolu köprüsünde yok: vagon köprünün kenarından taşar)
      if (W._brg) Bridges.draw(out, W, i, OX, OZ);
      if (W.tile[i] === T.BRIDGE && !(W.flags[i] & 2) && !(W._brg && W._brg.M.has(i))) for (const [nx, ny, a, b] of [[0, -1, [0, 0], [16, 0]], [0, 1, [0, 16], [16, 16]], [-1, 0, [0, 0], [0, 16]], [1, 0, [16, 0], [16, 16]]]) {
        const q = tx + nx >= 0 && ty + ny >= 0 && tx + nx < WW && ty + ny < WH ? W.tile[(ty + ny) * WW + tx + nx] : T.WATER;
        if (isWaterT(q)) P3.bridgeRail(out, [tx * 16 + a[0] - OX + (nx ? -nx * 0.8 : 0), ty * 16 + a[1] - OZ + (ny ? -ny * 0.8 : 0)], [tx * 16 + b[0] - OX + (nx ? -nx * 0.8 : 0), ty * 16 + b[1] - OZ + (ny ? -ny * 0.8 : 0)]);
      }
      if (!o || (W.flags[i] & 8) || W.fireTiles && W.fireTiles.has(i)) continue;   // yanan ağaç kendi modeliyle çizilir (js/blazeview.js)
      const x = tx * 16 + 8 - OX, z = ty * 16 + 8 - OZ, y = W.groundZ?.(x + OX, z + OZ + (TRUNK_O[o] ? 3 : 0)) || 0;
      const m = out;
      switch (o) {
        // yaprak döken ağaçlar mevsime uyar (2D'deki gibi): sonbaharda yaprak renkleri, kışın soğuk yerde çıplak dallar
        case O.OAK: case O.APPLE: case O.BIRCH: {
          const age = hash2(tx, ty, W.seed ^ 82);
          const poplar = o === O.BIRCH && hash2(tx, ty, 434) < 0.32;
          const form = o === O.APPLE ? 'apple' : o === O.OAK ? 'oak' : poplar ? 'poplar' : 'birch';
          const sc = o === O.APPLE ? 0.88 + 0.38 * age : (poplar ? 1.75 : 1.17) + 1.04 * age;
          const tree = RNG(i ^ W.seed);
          if (W.bareTree(tx, ty)) { P3.bare(m, x, y, z + 3, sc, tree, snowy(tx, ty)); break; }
          let pal = o === O.OAK ? OAKP : o === O.APPLE ? APPLEP : BIRCHP;
          if (W.season === 2 && typeof AUTUMN_PAL !== 'undefined') pal = AUTUMN_PAL[Math.floor(hash2(tx, ty, 77) * AUTUMN_PAL.length)].map(c => C(c));
          P3.oak(m, x, y, z + 3, sc, tree, pal, form);
          if (info) info.leafy.push([tx * 16 + 8, ty * 16 - 4, hash2(tx, ty, 78)]);
          break;
        }
        case O.PINE: case O.SNOWPINE: case O.CYPRESS: case O.SEQUOIA: {
          const age = hash2(tx, ty, W.seed ^ 83);
          const form = o === O.SEQUOIA ? 'sequoia' : o === O.CYPRESS ? 'cypress' :
            o === O.SNOWPINE || hash2(tx, ty, 435) < 0.3 ? 'fir' : 'pine';
          const sc = o === O.SEQUOIA ? 2.55 + age * 0.95 : o === O.CYPRESS ? 1.18 + age * 0.72 : 1.13 + age * 1.2;
          P3.pine(m, x, y, z + 3, sc, RNG(i ^ W.seed), o === O.SNOWPINE || snowy(tx, ty), form);
          break;
        }
        case O.DEAD: P3.dead(m, x, y, z + 3, 1.1 + hash2(tx, ty, 175) * 0.6, typeof G !== 'undefined' && G.burnt && G.burnt.has(i)); break;
        // çalı, ot öbeği, çiçek ve ekin mevsime uyar (2D'deki renkler): sonbaharda sararır, kışın solar; çiçekler kışın ve
        // sonbaharda, ot öbekleri karda görünmez
        case O.BUSH: {
          const hh = hash2(tx, ty, 77);
          const cs = W.season === 2 ? (hh > 0.5 ? ['#7a4a1e', '#9a6026', '#b87a30'] : ['#6a5a26', '#8a7230', '#a88a3a']) : W.season === 3 ? ['#4a4a36', '#5a5a42', '#6a6a50'] : null;
          P3.bush(m, x, y, z, 1.0, rng, cs ? cs.map(c => C(c)) : null);
          break;
        }
        case O.DRYBUSH: P3.bush(m, x, y, z, 0.8, rng, [C('#6a6a3a'), C('#7a7442'), C('#8a8250')]); break;
        case O.TUFT: {
          if (snowy(tx, ty)) break;
          const cs = W.season === 2 ? ['#8a6a2a', '#9a7a34', '#7a6a2e'] : W.season === 3 ? ['#6a6048', '#7a6e52', '#5e5640'] : ['#4a6a2a', '#5e8436', '#6a8a3a'];
          P3.tuft(m, x, y, z, rng, cs.map(c => C(c)), 3.4);
          break;
        }
        case O.REED: P3.tuft(m, x, y, z, rng, [C('#4a6a2a'), C('#5e8436'), C('#6a8a3a')], 7); break;
        case O.FLOWERS: if (!snowy(tx, ty) && W.season !== 2 && W.season !== 3) P3.tuft(m, x, y, z, rng, [C('#c8a040'), C('#b84a6a'), C('#e8e0d0'), C('#5e8436')], 3); break;
        case O.ROCK: P3.rock(m, x, y, z, 4, rng); break;
        case O.BOULDER: P3.rock(m, x, y, z, 8, rng); break;
        case O.CACTUS: case O.SAGUARO: { m.set({ mat: MAT.FOLIAGE, flags: 0, wind: 0, bone: 0 }); const h = o === O.SAGUARO ? 30 : 12; m.cyl(x, y, z, 2.4, h, C('#4a6a3a'), { seg: 8, dome: 1.5 }); if (o === O.SAGUARO) { m.tube([x, y + 14, z], [x + 6, y + 16, z], 1.6, 1.6, C('#4a6a3a'), { seg: 6 }); m.tube([x + 6, y + 16, z], [x + 6, y + 24, z], 1.6, 1.6, C('#4a6a3a'), { seg: 6 }); } break; }
        case O.FENCEH: P3.fence(m, x, y, z, 'h', !isF(tx - 1, ty, o), !isF(tx + 1, ty, o)); break;
        case O.FENCEV: P3.fence(m, x, y, z, 'v', !isF(tx, ty - 1, o), !isF(tx, ty + 1, o)); break;
        case O.PALIS: case O.SWALL: P3.wall(m, x, y, z, o === O.SWALL, isF(tx - 1, ty, o), isF(tx + 1, ty, o), isF(tx, ty - 1, o), isF(tx, ty + 1, o), rng); break;
        case O.WTOWER: P3.watchtower(m, x, y, z, isF(tx - 2, ty, O.SWALL) || isF(tx + 2, ty, O.SWALL)); break;
        case O.FLAGPOLE: P3.flagpole(m, x, y, z + 1); break;
        case O.CANNON: P3.cannon(m, x, y, z); break;
        case O.CRATE: P3.crate(m, x, y, z, 5); break;
        case O.BARREL: P3.barrel(m, x, y, z, 4.2, 11); break;
        case O.LAMP: P3.lamp(m, x, y, z, false); break;
        case O.ELAMP: P3.lamp(m, x, y, z, true); break;
        case O.WELL: P3.well(m, x, y, z); break;
        case O.TROUGH: P3.trough(m, x, y, z); break;
        case O.PUMP: P3.pump(m, x, y, z); break;
        case O.GASPUMP: { const st = (i) => { const q = W.tile[i]; return q === T.ROAD || isStoneT(q) && q !== T.PAVE; }, i = ty * WW + tx; P3.gasPump(m, x, y, z, st(i + 1) || st(i + 2) || st(i - 1) || st(i - 2) ? (st(i + 1) || st(i + 2) ? Math.PI / 2 : -Math.PI / 2) : 0); break; }
        case O.HAY: P3.haybale(m, x, y, z, 0); break;
        // Kırdaki eski eşyalar bina kabuğu olmadan da görünür.
        case O.PIANO: FURN.piano(m,x,z); break;
        case O.SACKS: FURN.sacks(m,x,z,rng); break;
        case O.DESK: FURN.desk(m,x-7,x+22,z,rng); break;
        case O.CHAIR: FURN.chair(m,x,z,Math.PI); break;
        case O.STOOL: FURN.stool(m,x,z); break;
        case O.DISPLAY: FURN.display(m,x,z); break;
        case O.FIELDNOTE: {
          m.set({ mat:MAT.PLANKH, flags:0, wind:0, bone:0 });
          const site = W.pois.find(p => p.type === 'trail' && p.tx === tx && p.ty === ty);
          if (site?.group === 1) {
            // Eski sirk alanının iki direği arasında sarkan bez flamalar.
            const line = u => [x+128*(u-.5), 40-9*Math.sin(Math.PI*u), z-32];
            for (const u of [0,1]) m.tube([line(u)[0],0,z-32],line(u),1.2,.8,C('#5a3923'),{seg:6});
            for (let j=0; j<15; j++) {
              const a = line(j/15), b = line((j+1)/15), c = line((j+.5)/15);
              m.tube(a,b,.23,.23,C('#53371d'),{seg:4});
              m.set({mat:MAT.CLOTH,flags:F.TWOSIDED});
              const n = [0,0,1];
              m.tri(a,b,[c[0]+.5,c[1]-8,c[2]+1.6],n,n,n,C(['#aa3924','#ffe4a6','#28666d'][j%3]));
              m.set({mat:MAT.PLANKH,flags:0});
            }
          }
          m.box(x,7,z,1,7,1,C('#603c26'));
          for (let j = 0; j < 3; j++) m.box(x,9+j*3.2,z+1.2,6.7,1.54,.65,C(j===1?'#935938':'#774225'));
          m.set({ mat:MAT.SOLID });
          m.box(x,12,z+2,3.2,4,.12,C('#f2dcaa'));
          for (let j=0; j<4; j++) m.box(x-.3,13-j,z+2.17,j===3?1.1:2,.12,.05,C('#755235'));
          m.box(x,15,z+2.24,.49,.49,.22,C('#a43119'));
          break;
        }
        case O.SIGN: case O.LOTSIGN: P3.sign(m, x, y, z, o === O.LOTSIGN ? '#c8b070' : '#9a7a52'); break;
        case O.POLE: case O.UPOLE: P3.pole(m, x, y, z, o === O.UPOLE ? poleDir(W, tx, ty) : null); break;
        case O.HITCH: P3.hitch(m, x, y, z); break;
        case O.BENCH: P3.bench(m, x, y, z); break;
        case O.BOARD: P3.board(m, x, y, z); break;
        case O.CROP: P3.crop(m, x, y, z, rng, W.season, snowy(tx, ty)); break;
        case O.WAGON: P3.wagon(m, x + 6, y, z, 0.2); break;
        case O.CAMPFIRE: {
          if (info) info.fires.push([tx * 16 + 8, ty * 16 + 8]);
          m.set({ mat: MAT.STONE, flags: 0, wind: 0, bone: 0 });
          for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; m.ell(x + Math.cos(a) * 5, y + 0.6, z + Math.sin(a) * 5, 1.5, 1.1, 1.3, C('#7a746c'), { nu: 6, nv: 4 }); }
          m.set({ mat: MAT.FIRE, flags: F.NOSHADOW }); m.cyl(x, y + 1, z, 2.6, 5.5, C('#f0a030'), { seg: 7, r2: 0.3 }); m.set({ flags: 0 });
          break;
        }
        case O.HEADSTONE: {
          const plot = W.memorialPlots?.get(i), book = plot?.register;
          const stone = C(book ? '#8b8276' : '#acaaa0');
          m.set({ mat:MAT.SOLID, flags:0, wind:0, bone:0 });
          m.ell(x,y+.3,z+2,5.5,.9,6,C('#725a42'),{ nu:10, nv:4 });
          m.box(x,y+1,z-2,6,1,2.8,C('#757065'));
          m.box(x,y+6,z-2,5,5,1.4,stone);
          m.ell(x,y+11,z-2,5,3,1.4,stone,{ nu:12, nv:6 });
          m.box(x,y+7,z-.55,4.1,2.6,.13,C(book ? '#654b31' : '#878679'));
          const year = plot?.records[0]?.year;
          if (book || year) signText(m,book ? 'RIP' : String(year),x,y+7,z-.36,4,2,C('#f3e6c7'));
          if (plot?.flowers) for (let k=0; k<5; k++) {
            m.ell(x+k-2,y+1.3,z+4,1,.5,2,C('#54643d'),{ nu:6,nv:4 });
            m.ell(x+k-2,y+2,z+3+(k%2),.9,.85,.9,C(k%2 ? '#e9c153' : '#fff4da'),{ nu:6,nv:4 });
          }
          break;
        }
        case O.GRAVE: case O.CROSS: m.set({ mat: MAT.SOLID, flags: 0 }); m.box(x, y + 6, z, 0.7, 6, 0.6, C('#6a5a48')); m.box(x, y + 9, z, 3, 0.6, 0.6, C('#6a5a48')); break;
        case O.TENT: m.set({ mat: MAT.CLOTH, flags: F.TWOSIDED }); m.cyl(x, y, z, 9, 14, C('#d8ccb0'), { seg: 4, r2: 0.2, a0: Math.PI / 4, a1: Math.PI / 4 + Math.PI * 2 }); m.set({ flags: 0 }); break;
        case O.RUINWALL: m.set({ mat: MAT.STONE, flags: 0 }); m.box(x, y + 5, z, 8, 5 + rng() * 3, 2.5, C('#8a7a64')); break;
        case O.CHEST: m.set({ mat: MAT.PLANKH, flags: 0 }); m.box(x, y + 3, z, 5, 3, 3.5, C('#6a4428')); m.set({ mat: MAT.SOLID }); m.box(x, y + 3, z + 3.55, 1, 1, 0.1, BRASSC); break;
        case O.WINDMILL: {
          m.set({ mat: MAT.SOLID, flags: 0 }); m.tube([x, y, z], [x, y + 46, z], 2.5, 1.2, C('#6a5a48'), { seg: 6 });
          for (const side of [-1,1]) {
            m.tube([x+side*8,y,z],[x,y+39,z],1.1,.65,C('#795439'),{seg:5});
            m.tube([x+side*7,y+4,z],[x-side*4,y+19,z],.55,.55,C('#654228'),{seg:4});
          }
          m.set({flags:F.TWOSIDED});
          for (let k=0; k<10; k++) {
            const a = k * Math.PI / 5, n = [0,0,1];
            const blade = (r,angle) => [x+r*Math.cos(a+angle),y+46+r*Math.sin(a+angle),z+2.5];
            m.tube([x,y+46,z+2.5],blade(16,0),.6,.3,C('#604c3a'),{seg:4});
            m.quad(blade(6,0),blade(16,0),blade(16,.35),blade(6,.27),C(k%2?'#b89c74':'#e6d4ad'),n);
          }
          m.set({flags:0});
          break;
        }
        // maden ve petrol
        case O.ORE: P3.ore(m, x, y, z, rng, hash2(tx, ty, 77) > 0.7); break;
        case O.SEEP: P3.seep(m, x, y, z, hash2(tx, ty, 77)); break;
        case O.DERRICK: P3.derrick(m, x, y, z, hash2(tx, ty, 77)); break;
        case O.OILTANK: P3.oilTank(m, x, y, z + 1.5, 8.5, 15); break;
        case O.REFINERY: P3.refinery(m, x, y, z, hash2(tx, ty, 77)); break;
        case O.WELLWRECK: P3.wellWreck(m, x, y, z, hash2(tx, ty, 77)); break;
        case O.TANKWRECK: P3.tankWreck(m, x, y, z + 1.5, 8.5, hash2(tx, ty, 78)); break;
        case O.REFWRECK: P3.refWreck(m, x, y, z, hash2(tx, ty, 77)); break;
        // yaban yerleri
        case O.BONES: P3.bones(m, x, y, z); break;
        case O.BIGBONES: P3.bigBones(m, x, y, z); break;
        case O.ARCH: P3.arch(m, x, y, z, rng); break;
        case O.GALLOWS: P3.gallows(m, x, y, z); break;
        case O.SHIP: P3.ship(m, x, y, z); break;
        // zengin şehrin park ve meydan süsleri
        case O.HEDGE: P3.hedge(m, x, y, z, rng, { n: isF(tx, ty - 1, o), s: isF(tx, ty + 1, o), w: isF(tx - 1, ty, o), e: isF(tx + 1, ty, o) }, snowy(tx, ty)); break;
        case O.FLOWERBED: P3.flowerbed(m, x, y, z, hash2(tx, ty, 77), W.season, snowy(tx, ty)); break;
        case O.FOUNTAIN: P3.fountain(m, x, y, z, snowy(tx, ty)); break;
        case O.STATUE: P3.statue(m, x, y, z, snowy(tx, ty)); break;
        // kazı yeri (parıltısı her karede, toplanınca söner) ve kaplıca (buharı her karede)
        case O.ARTIFACT: if (info) info.arts.push([tx * 16 + 8, ty * 16 + 8, i]); break;
        case O.STEAM: if (info) info.steam.push([tx * 16, ty * 16]); break;
        default:
          // toplanabilir ot: toplanınca yeniden yeşerene dek, kışın karlı yerde görünmez (blok o gün yeniden kurulur)
          if (isHerbO(o)) {
            const hv = W.harvested.get(i);
            if ((hv !== undefined && hv > day) || snowy(tx, ty)) { if (info && hv !== undefined) info.regrow = true; break; }
            P3.herb(m, x, y, z, o, rng);
            if (info) info.herbs.push([tx * 16 + 8, ty * 16 + 8, i]);
          }
      }
    }
  }
  const BRASSC = C('#c8a040');

  /* ---------------- zemin dokusu ---------------- */
  /* Yol alanı: toprak yol ve sokak karolarının yumuşatılmış payı (0-1). Karolar basamaklıdır; gölgelendirici yolun kıyısını bu
     alanın eş değer eğrisinden çizer (js/gl3d.js roadAt), köşeler yuvarlanır, çapraz yol düz bir bant olur. Binalar, köprüler
     ve taş döşeli sokaklar da sayılır: duvar dibinde ve köprü başında yol daralmaz */
  const ROADK = (() => { const k = []; let s = 0; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const w = Math.exp(-(i * i + j * j) / (2 * 0.85 * 0.85)); k.push([i, j, w]); s += w; } return k.map(([i, j, w]) => [i, j, w / s]); })();
  const ROADT = new Uint8Array(64); for (const t of [T.ROAD, T.TOWN, T.GRAVEL, T.COBBLE, T.PAVE, T.ASPHALT, T.BRIDGE, T.PLANK]) ROADT[t] = 1;
  const STONET = new Uint8Array(64); for (const t of [T.GRAVEL, T.COBBLE, T.PAVE, T.ASPHALT]) STONET[t] = 1;
  function roadField(W, gx, gy) {
    if (gx < 2 || gy < 2 || gx >= WW - 2 || gy >= WH - 2) return 0;
    const TL = W.tile, F = W.flags; let s = 0, any = 0;
    for (let n = 0; n < 25; n++) { const k = ROADK[n], i = (gy + k[1]) * WW + gx + k[0]; if (ROADT[TL[i]] || F[i] & 8) { s += k[2]; any |= ROADT[TL[i]]; } }
    return any ? s : 0;
  }
  // zemin dokusunun [y0, y1) satırları (pencere satır satır, birkaç kareye yayılarak da kurulabilir)
  function tileRows(W, bytes, tx0, ty0, w, y0, y1) {
    for (let y = y0; y < y1; y++) for (let x = 0; x < w; x++) {
      const gx = tx0 + x, gy = ty0 + y, o = (y * w + x) * 4;
      const ib = gx >= 0 && gy >= 0 && gx < WW && gy < WH; let t = ib ? W.tile[gy * WW + gx] : T.GRASS;
      if (t === T.BRIDGE && W._brg && W._brg.M.has(gy * WW + gx)) t = T.WATER;   // köprünün altından su akar (js/bridges.js)
      // kışın kar miktarı (oyunun snowyTile kuralı: karonun kendi payıyla 0.25 üstü karlı); suda kar yok
      const sn = ib && W.season === 3 && !isWaterT(t) ? Math.max(0, Math.min(1, W.snowAmt(gy * WW + gx, (hash2(gx, gy, 71) - 0.5) * 0.8))) : 0;
      // gölgelendirici sınırdan uzak karoyu tek okumayla geçsin: +32 komşusu başka türden, +64 yakınında döşenmiş zemin
      let fl = 0;
      if (gx > 0 && gy > 0 && gx < WW - 1 && gy < WH - 1) for (let j = -1; j <= 1; j++) for (let i = -1, n = (gy + j) * WW + gx - 1; i <= 1; i++, n++) { const u = W.tile[n]; if (u !== t) { fl |= 32; if (STONET[u]) fl |= 64; } }
      if (fl && STONET[t]) fl |= 64;
      bytes[o] = t + fl; bytes[o + 1] = Math.round(sn * 255); bytes[o + 2] = isWaterT(t) ? Math.round(255 * W.waterTone(gx, gy)) : 0; bytes[o + 3] = ib ? Math.round(255 * roadField(W, gx, gy)) : 0;
    }
  }
  // karo türlerinin taban rengi: oyunun doğal tonu (TONE_NAT), yoksa TINFO rengi
  function palette() {
    const tb = new Float32Array(25 * 3);
    const names = Object.keys(T);
    for (const k of names) {
      const i = T[k];
      if (i >= 25) continue;
      const hex = (typeof TONE_NAT !== 'undefined' && TONE_NAT[k]) || (TINFO[i] && TINFO[i].c) || '#68874a';
      tb.set(C(hex), i * 3);
    }
    const h = (s) => C(s).map(v => v * 255);
    const mx = (a, b, t) => a.map((v, i) => (v + (b[i] - v) * t) / 255);
    const G = h('#68874a'), GD = [36, 54, 31], GL = [184, 196, 106];
    const grass = [mx(G, GD, 0.55), mx(G, GD, 0.32), mx(G, GD, 0.1), mx(G, GL, 0.12), mx(G, GL, 0.28), mx(G, GL, 0.45)];
    const Wt = h('#436e78'), DEEP = h('#2e4a5a'), S0 = [134, 201, 182];
    const water = [mx(Wt, S0, 0.78), mx(Wt, S0, 0.52), mx(Wt, S0, 0.26), mx(Wt, Wt, 0), mx(Wt, DEEP, 0.5), mx(DEEP, DEEP, 0)];
    return { tb, grass: new Float32Array(grass.flat()), water: new Float32Array(water.flat()) };
  }

  /* ---------------- demiryolu ----------------
     Oyunun ray çizgisi (world.rails, dünya pikseli): her TS_RAIL pikselde bir travers (çizgiye dik, yarı boyu RAIL_TIE),
     iki yanda RAIL_GAUGE uzakta çelik ray (çizginin ortalama normaline göre kaydırılmış noktalar arasında); ölçüler
     trenle büyür (TRAIN_K, js/data.js). Traversler yarı gömülü.
     Travers ve ray dilimi, orta noktası [x0, x1) × [z0, z1) içindeyse bu parçaya girer (komşu parçalarla çakışmaz). */
  const TS_RAIL = 4 * TRAIN_K, UP = [0, 1, 0];
  /* 512 pikselik karelere göre ray parçaları: bir karenin ağı bütün hatları baştan sona dolaşmadan kurulur. Dönen: kare → [[hat,
     parçaların sırası, her noktaya dek uzunluk], ...] */
  const RCELL = 512;
  function railIndex(W) {
    const R = W.rails || [], C = W._railIx; if (C && C.R === R && C.n === R.length) return C.m; const m = new Map();
    for (const r of R) {
      const acc = new Float64Array(r.length); for (let i = 1; i < r.length; i++) { const l = Math.hypot(r[i][0] - r[i - 1][0], r[i][1] - r[i - 1][1]); acc[i] = acc[i - 1] + (l < 1e-3 ? 0 : l); }
      for (let i = 1; i < r.length; i++) for (const p of [r[i - 1], r[i]]) for (const dx of [-32, 32]) for (const dz of [-32, 32]) {
        const k = Math.floor((p[1] + dz) / RCELL) * 4096 + Math.floor((p[0] + dx) / RCELL); let L = m.get(k); if (!L) m.set(k, L = []); let q = L[L.length - 1]; if (!q || q[0] !== r) L.push(q = [r, [], acc]); if (q[1][q[1].length - 1] !== i) q[1].push(i);
      }
    }
    W._railIx = { R, n: R.length, m }; return m;
  }
  function railMesh(m, r, seg, acc, x0, z0, x1, z1, OX, OZ, W = null) {
    const tie = C('#4a3522'), tieTop = C('#5a4430'), steel = C('#6e6e72'), steelTop = C('#b4b4b8');
    const own = (x, z) => x >= x0 && x < x1 && z >= z0 && z < z1;
    const near = (p) => p[0] > x0 - 32 && p[0] < x1 + 32 && p[1] > z0 - 32 && p[1] < z1 + 32;
    const rz = (x, z) => W && W._brg ? Math.max(0, Bridges.height(W, x, z)) : 0;   // ray köprüde ve rampasında yükselir
    const obox = (cx, cy, cz, ang, hl, hh, hw, col, top, pit = 0) => {
      m.push(M4.mul(M4.translate(cx, cy, cz), pit ? M4.mul(M4.rotY(-ang), M4.rotZ(pit)) : M4.rotY(-ang)));
      m.box(0, 0, 0, hl, hh, hw, col, { top, skip: ['bottom'] });
      m.pop();
    };
    // yatak: çizgi boyunca kırma taş şerit; ortası hafif yüksek, kıyısı gölgelendiricide dağılır (renk: 0 kenar, 1 orta)
    m.set({ mat: MAT.BALLAST, flags: F.NOSHADOW, param: 0, wind: 0, bone: 0 });
    const BW = RAIL_TIE + 7, side = (i, s) => {
      const p = r[i], a = r[Math.max(0, i - 1)], b = r[Math.min(r.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [p[0] - OX - (b[1] - a[1]) / l * BW * s, s ? 0.08 : 0.34, p[1] - OZ + (b[0] - a[0]) / l * BW * s];
    }, MIDC = [1, 0, 0], EDGC = [0, 0, 0];
    for (const i of seg) {
      const A = r[i - 1], B = r[i];
      if (!own((A[0] + B[0]) / 2, (A[1] + B[1]) / 2) || rz(A[0], A[1]) > 0.3 || rz(B[0], B[1]) > 0.3) continue;
      const a = side(i - 1, 0), b = side(i, 0);
      for (const s of [-1, 1]) { const c = side(i - 1, s), d = side(i, s); m.tri(a, b, d, UP, UP, UP, MIDC, MIDC, EDGC); m.tri(a, d, c, UP, UP, UP, MIDC, EDGC, EDGC); }
    }
    m.set({ mat: MAT.PLANKH, flags: 0, param: 0, wind: 0, bone: 0 });
    for (const i of seg) {
      const A = r[i - 1], B = r[i];
      const L = Math.hypot(B[0] - A[0], B[1] - A[1]);
      if (L < 1e-3) continue;
      if (!near(A) && !near(B)) continue;
      const ux = (B[0] - A[0]) / L, uz = (B[1] - A[1]) / L, na = Math.atan2(ux, -uz);
      for (let s0 = (TS_RAIL - (acc[i - 1] % TS_RAIL)) % TS_RAIL; s0 <= L; s0 += TS_RAIL) {
        const px = A[0] + ux * s0, pz = A[1] + uz * s0;
        if (own(px, pz)) obox(px - OX, 0.35 + rz(px, pz), pz - OZ, na, RAIL_TIE + 0.2, 0.7, 0.85 * TRAIN_K, tie, tieTop);
      }
    }
    m.set({ mat: MAT.SOLID });
    const offAt = (i, off) => {
      const [ax, ay] = r[i], [bx, by] = r[Math.min(i + 1, r.length - 1)], [cx, cy] = r[Math.max(i - 1, 0)];
      const L = Math.hypot(bx - cx, by - cy) || 1;
      return [ax - (by - cy) / L * off, ay + (bx - cx) / L * off];
    };
    for (const off of [-RAIL_GAUGE, RAIL_GAUGE]) {
      for (const i of seg) {
        if (!near(r[i]) && !near(r[i - 1])) continue;
        const p = offAt(i, off), q = offAt(i - 1, off);
        if (!own((p[0] + q[0]) / 2, (p[1] + q[1]) / 2)) continue;
        const dx = p[0] - q[0], dz = p[1] - q[1], sl = Math.hypot(dx, dz);
        if (sl > 0.01) { const h0 = rz(q[0], q[1]), h1 = rz(p[0], p[1]); obox((p[0] + q[0]) / 2 - OX, 1.35 + (h0 + h1) / 2, (p[1] + q[1]) / 2 - OZ, Math.atan2(dz, dx), sl / 2 + 0.15, 0.55, 0.5, steel, steelTop, h0 || h1 ? Math.atan2(h1 - h0, sl) : 0); }
      }
    }
  }

  /* ---------------- sahne parçaları (js/view3d.js akıtır) ---------------- */
  // binanın pencere ışıkları (gece yanan pencereler): dünya başına bir kez kümelenir
  const WINL = new WeakMap();
  function winLights(W, id) {
    let m = WINL.get(W);
    if (!m || m.n !== W.lights.length) {
      m = new Map(); m.n = W.lights.length;
      for (const L of W.lights) if (L.type === 'window') { let a = m.get(L.b); if (!a) m.set(L.b, a = []); a.push(L); }
      WINL.set(W, m);
    }
    return m.get(id) || [];
  }
  // bina: kendi parçası (kesit, delik ve gece penceresi bina başına); baca, bayrak, çamaşır ve saloon kanadı bilgisiyle
  function buildingPart(gl, W, b) {
    let pair=b.facing?Facade.local(W,b):[W,b];
    const {m,Hw,extra,am}=building(pair[1],pair[0],0,0);
    if(b.facing){
      const f=m.f32,r=b.facing,turn=(x,z)=>Facade.point(b,x-b.x*16,z-b.y*16);
      for(let i=0;i<m.count*8;i+=8){
        [f[i],f[i+2]]=turn(f[i],f[i+2]);
        [f[i+3],f[i+5]]=Facade.vector(r,f[i+3],f[i+5]);
        const q=i*4;   // duvarın baktığı yön de döner: içerideyken kameranın önündeki duvar alçalır (SIDE, js/gl3d.js)
        if((m.u8[q+30]&3)&&m.u8[q+31]<252)m.u8[q+31]=Math.round(((m.u8[q+31]/255-r*.25+1.002)%1)*255)%252;
      }
      const box=m.bb,[a,c]=turn(box[0],box[2]),[d,e]=turn(box[3],box[5]);
      m.bb=[Math.min(a,d),box[1],Math.min(c,e),Math.max(a,d),box[4],Math.max(c,e)];
      if(extra.leaf)[extra.leaf.x,extra.leaf.z]=turn(extra.leaf.x,extra.leaf.z);
      if(extra.chimney)[extra.chimney[0],extra.chimney[1]]=turn(...extra.chimney);
      delete extra.laundry;
    }

    // Two scuffs in world space stay aligned when the cabin is rotated.
    if(b.secret && !b.depth) {
      const s=b.secret,x=(b.x+s.x)*16+8,z=(b.y+(s.y+s.v)/2)*16+8;
      m.set({mat:MAT.SOLID,flags:0});
      for(const sign of [-1,1]) {
        m.box(x+sign*4,0.55,z,0.45,0.05,9,C('#3d281c'));
        m.box(x+sign*4.7,0.55,z,0.22,0.05,8,C('#bf9156'));
      }
    }
    const part = Object.assign({ mesh: new GPUMesh(gl, m, gl.TRIANGLES, true), b, Hw, cut: false, cutH: 6, winLit: false, wins: winLights(W, b.id) }, extra);
    // arka ofis: kendi kesiti olan ayrı parça (oyuncu ofisteyken alçalır)
    if (am) part.ann = { mesh: new GPUMesh(gl, am.m, gl.TRIANGLES, true), b, Hw: am.Ha, cut: false, cutH: 6, winLit: false, holeAll: false, annex: true };
    return part;
  }
  // dış nesneler: [tx0, tx1) × [ty0, ty1) karoları; kamp ateşleri ve yaprak döken ağaçlar (efektler için) ayrıca
  function objectsPart(gl, W, tx0, ty0, tx1, ty1) {
    const job = objectsBegin(gl, W, tx0, ty0, tx1, ty1);
    job.step(Infinity);
    return job.finish();
  }
  /* Bölünebilir kurulum: step(until) süre dolana dek karo karo kurar (en az bir karo), bitince true; finish() objectsPart'ın
     sonucunu verir. Sık ormanlı bir blok tek seferde 20 ms'yi aşabiliyordu (atla giderken kare takılması).
     Blok çeyrek çeyrek (8×8 karo) kurulur; her çeyreğin kendi kutusu vardır (subs): ekranın dışında kalan çeyrek çizilmez. */
  function objectsBegin(gl, W, tx0, ty0, tx1, ty1) {
    const m = Mesh.scene(8192), info = { fires: [], leafy: [], herbs: [], arts: [], steam: [], regrow: false };
    const quads = [], subs = [], box = m.bb;
    for (let y = ty0; y < ty1; y += 8) for (let x = tx0; x < tx1; x += 8) quads.push([x, y, Math.min(tx1, x + 8), Math.min(ty1, y + 8)]);
    let it = null, first = 0;
    const next = () => { const q = quads.shift(); first = m.count; m.bb = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; it = objectTiles(W, q[0], q[1], q[2], q[3], 0, 0, m, info); };
    const close = () => {
      if (m.count > first) subs.push([first, m.count - first, m.bb]);
      for (let k = 0; k < 3; k++) { box[k] = Math.min(box[k], m.bb[k]); box[k + 3] = Math.max(box[k + 3], m.bb[k + 3]); }
      it = null;
    };
    next();
    return {
      step(until) {
        while (it) {
          if (it.next().done) { close(); if (quads.length) next(); }
          if (performance.now() > until) break;
        }
        return !it;
      },
      finish() {
        m.bb = box;
        const mesh = m.count ? new GPUMesh(gl, m, gl.TRIANGLES, true) : null; m.done();
        return Object.assign(info, { mesh, subs: mesh ? subs.map(([a, n, bb]) => new MeshRange(mesh, a, n, bb)) : [] });
      },
    };
  }
  // demiryolu: orta noktası [x0, x1) × [z0, z1) (piksel) içinde kalan traversler ve ray dilimleri
  function railsPart(gl, W, x0, z0, x1, z1) {
    const m = new Mesh(4096);
    for (const [r, seg, acc] of railIndex(W).get(Math.floor(z0 / RCELL) * 4096 + Math.floor(x0 / RCELL)) || []) railMesh(m, r, seg, acc, x0, z0, x1, z1, 0, 0, W);   // kare: 512 piksel (js/view3d.js CH)
    return m.count ? new GPUMesh(gl, m, gl.TRIANGLES, true) : null;
  }
  /* Aynı parça adım adım (js/view3d.js buildJob0): her adım çizginin en çok sekiz kısa parçası */
  function railsBegin(gl, W, x0, z0, x1, z1) {
    const m = new Mesh(4096), L = railIndex(W).get(Math.floor(z0 / RCELL) * 4096 + Math.floor(x0 / RCELL)) || []; let i = 0, k = 0;
    return {
      step(until) { while (i < L.length) { const [r, seg, acc] = L[i]; railMesh(m, r, seg.slice(k, k + 8), acc, x0, z0, x1, z1, 0, 0, W); if ((k += 8) >= seg.length) { i++; k = 0; } if (performance.now() > until) break; } return i >= L.length; },
      finish() { return m.count ? new GPUMesh(gl, m, gl.TRIANGLES, true) : null; },
    };
  }
  // zemin penceresi: yükseklik ağı; rengi gölgelendiricide karo dokusundan (karo türü), pencere kamerayla kayar
  function terrainPart(gl, W, tx0, ty0, tw, th) {
    const job = terrainBegin(gl, W, tx0, ty0, tw, th);
    job.step(Infinity);
    return job.finish();
  }
  // Doku ve geometri aynı pencereye aittir. İki komşu satırdan normal
  // hesaplamak için pencerenin dışından da birer örnek al.
  // zemin üçgenlerinin sırası pencerenin yalnız boyuna bağlıdır: bir kez kurulur. Üçgenler 32 sütunluk şeritler hâlindedir:
  // çizici yalnız görünen şeritlerin görünen satırlarını gönderir (gl3d.js)
  let GRID = null;
  function terrainGrid(tw, th, strip) {
    if (GRID && GRID.tw === tw && GRID.th === th) return GRID.a;
    const a = new Uint32Array(tw * th * 6), stride = tw + 1;
    for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) {
      const q = Math.floor(x / strip), i = y * stride + x; let k = ((q * th + y) * strip + x - q * strip) * 6;
      a[k++] = i; a[k++] = i + stride + 1; a[k++] = i + 1; a[k++] = i; a[k++] = i + stride; a[k++] = i + stride + 1;
    }
    GRID = { tw, th, a }; return a;
  }
  function terrainBegin(gl, W, tx0, ty0, tw, th, reuse = null) {
    // Mevsim ve nesne değişiminde aynı köşe ağını ikinci kez kurma.
    if (reuse) {
      const bytes = new Uint8Array(tw * th * 4);
      let y = 0;
      return {
        step(until) {
          while (y < th) { tileRows(W, bytes, tx0, ty0, tw, y, y + 1); y++; if (performance.now() > until) break; }
          return y === th;
        },
        finish() { return { ...reuse, tex: D3.renderer.tileTexture(bytes, tw, th) }; },
      };
    }
    const version = W._groundVersion;
    const bytes = new Uint8Array(tw * th * 4), stride = tw + 1, pitch = stride + 2;
    const strip = tw % 32 ? tw : 32, gm = Mesh.scene(stride * (th + 1)), grid = terrainGrid(tw, th, strip);
    const rows = new Float32Array(3 * pitch), col = [0.4, 0.5, 0.3];
    gm.set({ mat: MAT.TERRAIN, flags: 0, param: 0 });
    let y = -2, hb = null, hx = 0;
    return {
      rect: [tx0, ty0, tw, th],
      step(until) {
        do {
          if (y > th) break;
          const by = (ty0 + y + 1) >> 6;   // satırın girdiği tepe blokları teker teker hesaplanır: hepsi bir kareye binmez
          if (by !== hb && W.terrainCorner) { for (let x1 = (tx0 + tw + 1) >> 6, x0 = (tx0 - 1) >> 6; x0 + hx <= x1;) { W.terrainCorner(((x0 + hx) << 6) + 1, ty0 + y + 1); hx++; if (performance.now() > until) return false; } hb = by; hx = 0; }
          const prev = ((y + 3) % 3) * pitch, cur = ((y + 4) % 3) * pitch, next = ((y + 5) % 3) * pitch;
          for (let x = -1; x <= stride; x++) rows[next + x + 1] = W.surfaceCorner?.(tx0 + x, ty0 + y + 1) || 0;
          if (y >= 0) {
            if (y < th) tileRows(W, bytes, tx0, ty0, tw, y, y + 1);
            for (let x = 0; x <= tw; x++) {
              const i = cur + x + 1;
              gm.vw([(tx0 + x) * TS, rows[i], (ty0 + y) * TS],
                [(rows[i - 1] - rows[i + 1]) / (2 * TS), 1, (rows[prev + x + 1] - rows[next + x + 1]) / (2 * TS)], col);
            }
          }
          y++;
        } while (performance.now() <= until);
        return y > th;
      },
      finish() {
        const tex = D3.renderer.tileTexture(bytes, tw, th), mesh = new GPUMesh(gl, gm, gl.TRIANGLES, false, grid); gm.done();
        return { mesh, ground: true, strip, version, heights: W._heights, tex, rect: [tx0, ty0, tw, th] };
      },
    };
  }

  Object.assign(D3, { STD, furnGhost, rugGhost, wallGhost, buildingPart, objectsPart, objectsBegin, railsPart, railsBegin, terrainPart, terrainBegin, palette, poleDir, signRuns, signText });
})();
