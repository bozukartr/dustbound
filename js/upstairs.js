'use strict';
/* ==========================================================
   FRONTIER'S END — üst katlar
   Dışarıdan iki ya da üç katlı görünen her binanın içinde de üst kat vardır (js/bldlook.js: baştan yüksek yapılan saloon,
   banka, kumarhane, ilçe binası; seviyesi dörde çıkan dükkân; üçe çıkan ev). Otel, malikane ve kulübün elle çizilmiş
   planları vardır (js/world.js UPPER); öbürlerininki burada binanın boyundan ve türünden kurulur (b._up).
   - Merdiven zemin katın arka köşelerinden birine girer: eşyası daha az değerli olan köşe seçilir. Şeritteki ufak eşya
     kalkar; kasa, hücre, piyano, oyun masası, tezgâhtarın yeri gibi şeyler yerinde kalır. İki köşe de doluysa üst kat açılmaz.
   - Üst katta arkada bir ya da iki oda, derin binada önde de bir ya da iki oda vardır; eşyaları binanın işine göredir.
   - Merdiven, kat değişimi, kamera ve çizim otelinkiyle aynıdır (js/hotel.js, STAIR).
   - Oyuncunun kendi döşediği dükkân ve kasaba evinde eşyasına dokunulmaz: merdiven yalnız boş ve kapıdan varılan köşeye
     konur, yanı planda saklanır (plan.up). Köşe doluysa eşyayı çekince merdiven gelir. Merdivenin yerine eşya konmaz.
   - Bina oyun sürerken yükselirse iç düzeni oyuncu görmezken değişir (upTick).
   Kayıt: plan.up dışında yazılmaz; binanın seviyesinden her yüklemede aynı sonuç çıkar (upReady).
   ========================================================== */
const UpFloor = {
  SKIP: new Set(['hotel', 'mansion', 'club', 'market', 'lighthouse', 'mineentrance', 'hermit', 'ruin', 'barracks', 'forthq', 'armory', 'sutler', 'guardhut', 'cellblock', 'warden', 'property', 'armsworks', 'fabhq', 'fabmess', 'fabstore']),
  /* Köşede kalması gereken eşya: varsa merdiven o köşeye konmaz */
  KEEP: new Set([O.SAFE, O.CELL, O.CELLDOOR, O.BCHAIR, O.TUB, O.BILLIARD, O.ROULETTE, O.CARDTABLE, O.PIANO, O.ORGAN, O.FORGE, O.OVEN, O.DARTBOARD, O.TICKET, O.TELEGRAPH, O.IBLOCK, O.BED, O.TRAPDOOR, O.LADDER]),
  MOVE: new Set([O.SAFE, O.PIANO, O.WASHSTAND, O.GCLOCK, O.DISPLAY]),   // köşedeyse yandaki boş yere çekilir
  BIG: { [O.COUNTER]: 5, [O.DESK]: 7, [O.BAR]: 3, [O.STOVE]: 3, [O.FIREPLACE]: 4, [O.VAT]: 3, [O.WORKBENCH]: 3, [O.TABLE]: 2 },

  /* Bina dışarıdan kaç katlı görünüyor (js/bldlook.js of ile aynı kural) */
  storeys(b) { if (!b || !b.def || b.ext || b.depth || b.def.ruin) return 1; const lv = bLv(b); return lv >= 5 ? 3 : (b.type === 'house' ? lv >= 3 : lv >= 4) || b.def.tall ? 2 : 1; },
  can(b) { return !!(b && b.enter && b.town && !b.cmp && !b.secret && !(b.facing && (b.plan || b.staff || b.w !== b.h)) && !this.SKIP.has(b.type) && b.w >= 6 && b.h >= 6 && b.w <= 16 && b.h <= 12 && this.storeys(b) >= 2); },
  /* Yerel karonun dünyadaki yeri (kapısı güneye bakmayan evde döndürülmüş: Facade, js/world.js) */
  ix(b, x, y) { return b.facing ? Facade.index(b, x, y) : (b.y + y) * WW + b.x + x; },
  /* Yerel karo merdivenin yerinde mi: şerit ile önündeki karo (1-4. sıralar) */
  strip(b, x, y) { return !!b._up && x === b._up.stairs[0] && y >= 1 && y <= 4; },
  /* Oyuncunun planında (c, 4) karosuna kapıdan varılıyor mu (merdiven c sütununa konursa) */
  reach(W, b, c) {
    const w = b.w, h = b.h, seen = new Uint8Array(w * h), q = [(h - 1) * w + (w >> 1)]; seen[q[0]] = 1;
    while (q.length) { const i = q.pop(), x = i % w, y = (i / w) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Y = y + dy, j = Y * w + X; if (X < 1 || X > w - 2 || Y < 1 || Y > h - 1 || seen[j] || (X === c && Y <= 3) || SOLID_O[W.obj[(b.y + Y) * WW + b.x + X]]) continue; seen[j] = 1; q.push(j); } }
    return !!seen[4 * w + c];
  },

  /* Merdivenin köşesinden çekilen eşya (kasa, piyano, lavabo, saat) için arka duvar dibinde en yakın yer (yerel sütun): boş ya da değersiz bir
     eşyanın yeri, önü açık; yoksa 0 */
  spot(W, b, c) {
    const at = (x, y) => W.obj[this.ix(b, x, y)], sx = b.staff && b.staff.y < (b.y + 3) * TS ? (b.staff.x >> 4) - b.x : -9;
    for (let d = 1; d < b.w - 2; d++) { const x = c === 1 ? c + d : c - d, o = at(x, 1); if (x < 1 || x > b.w - 2) break; if (x === sx || (b.off && x === b.off.dx - b.x) || at(x, 2) || (o && (this.KEEP.has(o) || this.MOVE.has(o) || this.BIG[o] || o === O.IBLOCK || o >= O.TILL))) continue; return x; }
    return 0;
  },

  /* Merdivenin gireceği köşe: 'L', 'R' ya da null (eşyanın değerine göre). W.obj zemin katı gösterirken çağrılır */
  side(W, b) {
    const at = (lx, ly) => W.obj[this.ix(b, lx, ly)], own = !!b.plan, sx = b.staff ? (b.staff.x - b.x * TS) / TS : -9, sy = b.staff ? (b.staff.y - b.y * TS) / TS : -9; let best = null, bs = 1e9;
    if (own && b.plan.up) return b.plan.up;
    for (const s of ['L', 'R']) {
      const c = s === 'L' ? 1 : b.w - 2, n = s === 'L' ? 2 : b.w - 3; let v = s === 'L' ? 0 : 0.1;
      if (b.staff && sy < 4) { const d = Math.abs(sx - c - 0.5); if (d < 0.8) continue; if (d < 1.05) v += 3; }   // tezgâhtarın yeri
      if (b.off && Math.abs(b.off.dx - b.x - c) <= 1) continue;                              // arka ofisin kapısı
      for (let ly = 1; ly <= 4 && v < 1e6; ly++) { const o = at(c, ly); if (!o) continue; v += own ? 1e6 : b.type === 'house' && (o === O.BED || (o === O.IBLOCK && at(c, ly - 1) === O.BED)) ? 4 : this.MOVE.has(o) && this.spot(W, b, c) ? 2 : this.KEEP.has(o) ? 1e6 : this.BIG[o] || (o >= O.TILL ? 6 : o === O.IBLOCK ? 8 : 1); }
      if (own && v < 1e6 && !this.reach(W, b, c)) v = 1e6;
      for (let ly = 1; ly <= 3; ly++) if (at(n, ly) === O.TABLE || at(n, ly) === O.CARDTABLE) v += 1;   // sandalyesi merdivene taşar
      if (v < bs) { bs = v; best = s; }
    }
    return bs < 1e6 ? best : null;
  },

  /* ---------------- üst katın planı ---------------- */
  /* Odalar. a: duvar dibine dış köşeden içeri doğru, c: boş köşeye, t: ön odanın ortasına masa; harfler js/world.js INT_KEY
     (yatağın altına | eklenir), rug: halının rengi */
  R: {
    bed: { a: 'Bjd', c: 'g', rug: '#5a2a24' }, guest: { a: 'BjE', c: 'a', rug: '#2a3a4a' }, bunk: { a: 'BBd', c: 'h' }, child: { a: 'BEc', c: 'g', rug: '#3a4a2a' }, sick: { a: 'BjB', c: 'g' },
    store: { a: 'sxb', c: 'n' }, study: { a: 'D=k', c: 'g', rug: '#2a3a4a' }, file: { a: 'kik', c: 'x' }, arms: { a: 'rri', c: 'x' },
    sit: { a: 'kSE', c: 'a', t: 'T', rug: '#4a2418' }, meet: { a: 'kq', c: 'g', t: 'T', rug: '#1e3a2e' }, cards: { a: 'iq', c: 'Q', t: 'P', rug: '#2a3a2a' },
  },
  THEME: {
    saloon: ['guest', 'guest', 'cards', 'guest'], cantina: ['guest', 'bed', 'sit', 'store'], gambling: ['study', 'guest', 'cards', 'cards'], bank: ['study', 'file', 'meet', 'file'], county: ['file', 'study', 'meet', 'file'], post: ['bed', 'file', 'sit', 'file'], land: ['file', 'study', 'sit', 'file'],
    doctor: ['sick', 'study', 'sick', 'bed'], sheriff: ['bunk', 'arms', 'sit', 'arms'], gunsmith: ['bed', 'arms', 'sit', 'store'], house: ['bed', 'child', 'sit', 'guest'], brewery: ['store', 'bed', 'sit', 'store'],
  },
  /* b için plan (UPPER'dakilerle aynı biçim). left: merdiven solda */
  plan(b, left) {
    const w = b.w, h = b.h, U = { w, h, gen: 1, stairs: [left ? 1 : w - 2], props: [], rooms: [], wall: [], wins: [] }, x0 = left ? 2 : 0, x1 = left ? w - 1 : w - 3, L = this.THEME[b.type] || ['bed', 'store', 'sit', 'store'];
    const wall = (x, y, v) => U.wall.push([x, y, v]);
    // T odasının duvar eşyası: row sırasına, from ucundan karşı uca (kapının önü skip boş)
    const fill = (T, a, row, right, skip) => {
      const it = [], lo = Math.max(1, a[0]), hi = Math.min(w - 2, a[1]), n = hi - lo + 1 - (skip >= lo && skip <= hi ? 1 : 0), d = right ? -1 : 1; let x = right ? hi : lo, k = 0;
      for (const ch of T.a) {
        if (ch === '=') continue; if (x === skip) x += d; if (x < lo || x > hi) break;
        if (ch === 'D') { const q = right ? x - 1 : x; if (q < lo || q + 1 > hi || q === skip || q + 1 === skip) continue; it.push([q, row, 'D'], [q + 1, row, '=']); x += 2 * d; k += 2; continue; }
        it.push([x, row, ch]); if (ch === 'B') it.push([x, row + 1, '|']); k++; x += n - T.a.length >= 1 && k === 1 ? 2 * d : d;
      }
      return it;
    };
    const corner = (T, a, items, y, skip, right) => { for (const x of right ? [Math.min(w - 2, a[1]), Math.max(1, a[0])] : [Math.max(1, a[0]), Math.min(w - 2, a[1])]) if (x !== skip && !items.some(q => q[0] === x && q[1] >= y - 1 && 'B|'.includes(q[2]))) { items.push([x, y, T.c]); return; } };
    // arka odalar: 1-3. sıralar; koridora bakan duvarda kapı
    const inner = Math.min(x1, w - 2) - Math.max(x0, 1) + 1, nb = inner >= 7 ? 2 : 1, mid = x0 + Math.floor((x1 - x0 + 1) / 2);
    const back = nb === 2 ? [[x0, mid - 1], [mid, x1]] : [[x0, x1]];
    back.forEach((a, k) => {
      const T = this.R[L[k]], dr = nb === 2 ? (k ? a[0] + 1 : a[1] - 1) : left ? Math.min(a[0] + 1, w - 2) : Math.max(a[1] - 1, 1);
      const rt = nb === 2 ? k === 1 : left, items = fill(T, a, 1, rt, -1); corner(T, a, items, 3, dr, rt);
      U.rooms.push({ door: [dr, 3], side: 2, area: [a[0], 1, a[1], 3], items, rug: T.rug ? [Math.max(1, a[0]) + 0.4, 2.1, Math.min(w - 2, a[1]) - Math.max(1, a[0]) + 0.2, 1.2, 'r', T.rug] : undefined });
      for (let x = a[0]; x <= a[1]; x++) if (x !== dr) wall(x, 3, 2);
      for (let y = 1; y <= 3; y++) { if (k) { wall(a[0], y, 4); wall(a[0] - 1, y, 8); } if (!k && left) wall(a[0], y, 4); if (k === nb - 1 && !left) wall(a[1], y, 8); }
    });
    const F = h - 1;
    if (h >= 8) {
      // önde odalar: 5. sıradan ön duvara
      const nf = w >= 10 ? 2 : 1, m2 = w >> 1, front = nf === 2 ? [[0, m2 - 1], [m2, w - 1]] : [[0, w - 1]];
      front.forEach((a, k) => {
        const T = this.R[L[2 + k]], dr = nf === 2 ? (k ? a[0] + 1 : a[1] - 1) : m2, rt = k === 1, items = fill(T, a, 6, rt, dr);
        corner(T, a, items, F, dr, rt); if (T.t) { const x = k ? dr + 2 : nf === 2 ? dr - 2 : m2 - 2; if (x > Math.max(1, a[0]) && x < Math.min(w - 2, a[1])) items.push([x, F, T.t]); }
        U.rooms.push({ door: [dr, 5], side: 1, area: [a[0], 5, a[1], F], items, rug: T.rug ? [Math.max(1, a[0]) + 0.3, 6.1, Math.min(w - 2, a[1]) - Math.max(1, a[0]) + 0.4, 1.1, 'g', T.rug] : undefined });
        for (let x = a[0]; x <= a[1]; x++) if (x !== dr) wall(x, 5, 1);
        if (k) for (let y = 5; y <= F; y++) { wall(a[0], y, 4); wall(a[0] - 1, y, 8); }
        const n = Math.max(1, Math.floor((a[1] - a[0] + 1) / 5)); for (let q = 0; q < n; q++) U.wins.push((a[0] + (q + 0.5) * (a[1] - a[0] + 1) / n) * TS);
      });
    } else {
      // sığ binada merdivenin başı ferah bir sofadır: önde pencereler, oturma köşesi
      const f = left ? w - 2 : 1, d = left ? -1 : 1; U.props.push([f, F, 'g'], [f + d, F, 'a']); if (w >= 9) U.props.push([f + 3 * d, F, 'T']);
      const n = Math.max(1, Math.floor(w / 4)); for (let q = 0; q < n; q++) U.wins.push((q + 0.5) * w / n * TS);
    }
    return U;
  },

  /* ---------------- zemin kat ---------------- */
  /* Merdiven şeridini zemin katın eşyasına işle: şerit ve önündeki karo boşalır, kapıdan merdivene yol açık kalır */
  ground(W, b) {
    const U = b._up; if (!U || b.floor) return; const c = U.stairs[0], at = (x, y) => this.ix(b, x, y), put = (x, y, o) => { W.obj[at(x, y)] = o; };
    for (let ly = 1; ly <= 4; ly++) {
      const o = W.obj[at(c, ly)]; if (!o || o === O.STAIRS) continue;
      if (this.MOVE.has(o) && !b.plan) { const x = this.spot(W, b, c); if (x) { put(x, 1, o); if (o === O.PIANO && b.piano) b.piano = { x: (b.x + x) * TS + 8, y: (b.y + 2) * TS + 8 }; } }
      if (HEARTH_O[o]) for (let k = W.lights.length - 1; k >= 0; k--) { const L = W.lights[k]; if (L.type !== 'hearth' || L.b !== b.id) continue; const [u, v] = Facade.inv(b, L.x, L.y); if (u >> 4 === c && v >> 4 === ly) { W.lights.splice(k, 1); W._lN = -1; } }
      if (o === O.BED && W.obj[at(c, ly + 1)] === O.IBLOCK) put(c, ly + 1, 0);   // evde yatak üst kata taşınır
      if (o === O.DESK && W.obj[at(c + 1, ly)] === O.IBLOCK) put(c + 1, ly, 0);
      put(c, ly, 0);
    }
    for (let ly = 1; ly <= 3; ly++) put(c, ly, O.STAIRS);
    // merdivene taşan sandalyeler
    if (b.seats) b.seats = b.seats.filter(s => { const [u, v] = Facade.inv(b, s.x, s.y); return !((c === 1 ? u : b.w * TS - u) < STAIR.U1 + 3 && v < 4 * TS + 10); });
    // merdivenin önünden ve tezgâhtan kapıya yol; döndürülmüş evde yerel kopyada açılır
    const [q, t] = b.facing ? Facade.local(W, b) : [W, b], s = t.staff;
    t.staff = { x: (t.x + c) * TS + 8, y: (t.y + 4) * TS + 8 }; q.staffPassage(t); t.staff = s; if (s) q.staffPassage(t);
    if (b.facing) for (let y = 1; y < b.h; y++) for (let x = 0; x < b.w; x++) put(x, y, q.obj[(b.y + y) * WW + b.x + x]);
  },
  /* Binanın dış görünüşü üst katı gerektiriyorsa kur. Değiştiyse true */
  sync(W, b) {
    if (b._up || b._upNo === (b.plan || 1) || b.floor || !this.can(b)) return false;
    const s = this.side(W, b); if (!s) { b._upNo = b.plan || 1; return false; }
    b._up = this.plan(b, s === 'L'); if (b.plan) b.plan.up = s; b.fl0 = b.fl1 = null; b.mask0 = null; this.ground(W, b);
    W.buildingSolid(b); W.pathVer++; if (typeof IntDeco !== 'undefined' && IntDeco.forget) IntDeco.forget(b); W.buildingDirty(b);
    return true;
  },
  /* Yüklemede ve yeni oyunda bütün binalar */
  syncAll(W) { let n = 0; for (const b of W.buildings) if (this.sync(W, b)) n++; return n; },
  /* Evin içindeki eşyadan ya da dükkânın düzeninden kopyalanan plana merdivenin yanını yaz, şeridini boşalt */
  intoPlan(b, P) {
    if (!b._up) return; const c = b._up.stairs[0]; P.up = c === 1 ? 'L' : 'R';
    for (let y = 0; y < Math.min(4, P.m.length); y++) { const r = P.m[y]; if (r && r[c - 1] !== '@') P.m[y] = r.slice(0, c - 1) + '.' + r.slice(c); }
  },
};

const UpFloorSystems = {   // G'ye katılır (js/game.js)
  /* Yeni oyunda ve kayıt yüklenince: bütün binaların üst katı; üst katta kaydedildiyse o kat, merdivenin altında kalındıysa boş yer */
  upReady(d) {
    const W = this.world, P = this.player; UpFloor.syncAll(W); this._upI = 0; if (!P || !d) return;
    const ib = W.buildingAtPx(P.x, P.y); if (!ib) return;
    if (d && d.upB != null && d.upF !== -1 && !this.upB && ib._up && W.buildings[d.upB] === ib) this.setFloor(ib, 1);
    if (ib._up && W.blocked(P.x, P.y, 3)) this.homeUnstick(ib);
  },
  /* Oyun sürerken yükselen, kurulan ya da yeniden döşenen bina: karede bir binaya bakılır; oyuncu görürken değişmez */
  upTick() {
    const I = this.insideB;   // kendi dükkânında, köşeler dolu: neden merdiven olmadığı bir kez söylenir
    if (I && I._upNo && !I._up && I._upSay !== I._upNo && !this.homeEdit && (this.bizOf(I) || I.home !== undefined) && UpFloor.can(I)) { I._upSay = I._upNo; UI.feed(Tr('Üst kata merdiven için arka köşelerden birini ve önünü boşalt.')); }
    const L = this.world.buildings, b = L[this._upI = ((this._upI | 0) + 1) % (L.length || 1)];
    if (!b || b._up || b._upNo === (b.plan || 1) || b.floor || b === this.insideB || !UpFloor.can(b) || this.devSeenB(b)) return;
    if (UpFloor.sync(this.world, b)) this.homeUnstick(b);
  },
  /* Üst kattaki eşya: kendi dükkânında yatak kullanılır; başkasınınki aranabilir (hırsızlıktır, js/ruins.js). undefined: olağan eylem */
  upFurn(b, o, i) {
    if (!this.upSameRoom(b, i)) return null; const own = this.bizOf(b) || b.home !== undefined;
    if (o === O.BED) return own ? { label: Tr('Yatağın'), acts: [{ n: Tr('Uyu'), fn: () => UI.openSleep('home') }, { n: Tr('Oyunu Kaydet'), fn: () => this.saveGame() }, ...this.finActs()] } : null;
    if (o === O.CHAIR || o === O.SOFA || o === O.ARMCHAIR || o === O.PIANO || o === O.STOVE) return undefined;
    const S = own ? null : this.searchSpec(o); if (!S || o === O.TABLE || o === O.CARDTABLE || o === O.WASHSTAND) return null;
    const run = this.searchRun(b, i, o); if (this.searchedAt(b, run[0])) return null;
    return { label: S.l, acts: [{ n: S.v, hold: S.h, kneel: S.k, fn: () => this.searchDone(b, run[0], o, S, run) }] };
  },
};
