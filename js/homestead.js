'use strict';
/* ==========================================================
   FRONTIER'S END — kendi yapın (G nesnesine eklenir)
   - Arazi Kazıkları'nı kasabalardan, yollardan, sudan ve yerlerden
     uzak, düz ve boş bir araziye çakarsın. Yer uygunsa üç konaklama
     yapısından birini seçersin: baraka, kütük kulübe, çiftlik evi.
   - Tapulu (tapu dairesi / ilçe binasından Arazi Tapusu) ya da kaçak.
     Kaçak yapı ihbar edilirse 3 gün içinde tapuya bağlanmazsa mühürlenir.
   - İnşaat günler sürer ve şantiye her gün ilerler; yanında çalışırsan
     hızlanır. Görünüm ve iç tasarım seçilen kademeden gelir (ekonomik,
     normal, gelişmiş, lüks); kademe fiyatı değiştirir.
   - Ahır, kuyu ve bostan yalnızca biten bir yapının yanına eklenir.
   Arazi yerel karo düzeni (HOME_FW x HOME_FH): yapı üst ortada, ahır
   solda, kuyu sağ üstte, bostan sağ altta, kapıdan aşağı patika.
   ========================================================== */

/* Evi düzenleme: seçim sırası (katalog: eşyalar, sonra halılar), iki karoluk eşyalar (ikinci karonun yönü ve harfi),
   kapıdan ulaşılması gerekenler (yatak, sandık, ocak, küvet), bir evdeki en çok halı; nesne → plan harfi */
const HE_ORDER = [...'BHdEiksxbnSUjTc1oaFpqQgGhul'.split('').filter(k => HOME_FURN[k]), ...Object.keys(HOME_RUGS), ...Object.keys(HOME_BUILD)];
const HE_SIDES = [1, 8, 2, 4];   // yapı araçlarında imlecin kenarı: kuzey, doğu, güney, batı
const HE_TWO = { B: [0, 1, '|'], l: [1, 0, '='] };
/* (x, y) yönünü üstten bakınca saat yönünde r çeyrek tur döndür */
const heTurn = (x, y, r) => r === 1 ? [-y, x] : r === 2 ? [-x, -y] : r === 3 ? [y, -x] : [x, y];
const HE_NEED = ['B', 'H', 'S', 'U'];
const HE_RUGS = 10;
const HE_OK = {}; for (const k in HOME_FURN) HE_OK[INT_KEY[k]] = k;
const HX_ROWS = ['w', 'h', 'fin', 'fa', 'fc', 'ro', 'rc', 'tr', 'po'];   // evin dışını tasarlama: panelin satırları
const HX_NEW_ROWS = ['type', ...HX_ROWS];   // yeni yapı: en üstte türü
const HomeSystems = {
  homeOf(b) { return b && b.home !== undefined ? this.homes.find(h => h.id === b.home) : null; },
  homeBuilding(h) { return this.world.buildings.find(b => b.home === h.id) || null; },
  /* Yapının karoları. Kasabadaki ev (js/townhome.js): alınan ev kendi yerinde (h.bk), arsaya kurulan arsanın ön kenarında */
  homeRect(h) {
    const x = this.homeExtOf(h), B = h.box;
    if (h.bk !== undefined && B) return { x: B.x, y: B.y, w: B.w, h: B.h };
    if (B) return { x: B.x + ((B.w - x.w) >> 1), y: B.y + B.h - x.h, w: x.w, h: x.h };
    return { x: h.tx + ((HOME_FW - x.w) >> 1), y: h.ty + 1, w: x.w, h: x.h };
  },
  /* Arazisi: kasabada arsanın ya da evin yeri, kırda HOME_FW x HOME_FH */
  homeArea(h) { return h.box || { x: h.tx, y: h.ty, w: HOME_FW, h: HOME_FH }; },
  homeAtIdx(i) { const x = i % WW, y = (i / WW) | 0; return this.homes.find(h => { const A = this.homeArea(h); return x >= A.x && x < A.x + A.w && y >= A.y && y < A.y + A.h; }) || null; },
  homeName(h) { return BUILDINGS[h.type].n; },
  /* Sıradaki iş: önce yapı, sonra sırayla ekler */
  homeJob(h) { return !h.done ? h : h.addons.find(a => !a.done) || null; },
  homePct(j) { return Math.min(100, Math.round(j.work / j.need * 100)); },

  /* ---------------- yer seçimi ---------------- */
  /* Oyuncu arazinin alt ortasında, kapıdan inen patikanın üstünde durur */
  homeSpotAt(px, py) { return [(px >> 4) - (HOME_FW >> 1), (py >> 4) - (HOME_FH - 2)]; },
  /* Uygun değilse nedeni, uygunsa '' */
  homeCheck(tx, ty) {
    const W = this.world, FW = HOME_FW, FH = HOME_FH;
    if (tx < 6 || ty < 6 || tx + FW > WW - 6 || ty + FH > WH - 6) return Tr('Dünyanın kenarına bu kadar yakın yapı kurulamaz.');
    const cx = (tx + FW / 2) * TS, cy = (ty + FH / 2) * TS;
    for (const [x, y] of [[tx, ty], [tx + FW, ty], [tx, ty + FH], [tx + FW, ty + FH]]) if (W.townAt(x * TS, y * TS, 30)) return Tr('Kasabaya çok yakın. Kasabada yapı için arsa satın almalısın.');
    if (this.homes.some(h => Math.abs(h.tx - tx) < FW + 24 && Math.abs(h.ty - ty) < FH + 24)) return Tr('Başka bir yapına çok yakın.');
    for (const p of W.pois) if (dist2(p.x, p.y, cx, cy) < 360 * 360) return Tr`Burası ${p.n || Tr('bir yer')} için ayrılmış; biraz daha uzaklaş.`;
    for (const nc of this.nomads || []) if (nc.x !== undefined && dist2(nc.x, nc.y, cx, cy) < 400 * 400) return Tr('Göçebelerin kamp yerine çok yakın.');
    let trees = 0;
    for (let y = ty - 3; y < ty + FH + 3; y++) for (let x = tx - 3; x < tx + FW + 3; x++) {
      const i = y * WW + x, t = W.tile[i], f = W.flags[i];
      if (f & 8) return Tr('Yakında başka bir yapı var.');
      if (f & 2) return Tr('Demiryoluna çok yakın.');
      if (t === T.ROAD || t === T.BRIDGE || t === T.TOWN || t === T.PLANK || isStoneT(t)) return Tr('Yolun üstüne ya da hemen kenarına yapı kurulamaz.');
      if (x < tx || x >= tx + FW || y < ty || y >= ty + FH) continue;
      if (isWaterT(t) || t === T.SWAMP || t === T.MUD || t === T.HOTWATER) return Tr('Zemin su ya da bataklık. Kuru bir yer bul.');
      if (t === T.ROCK || t === T.CLIFF || t === T.SNOWCLIFF || t === T.MESA || t === T.REDROCK) return Tr('Zemin kayalık ve engebeli.');
      if (t === T.DESERT || t === T.SAND) return Tr('Kumun üstüne temel atılmaz.');
      if (t === T.FARM) return Tr('Burası birinin tarlası.');
      if (W.obj[i] && SOLID_O[W.obj[i]]) trees++;
    }
    if (trees > FW * FH * 0.3) return Tr('Burası çok sık ağaçlık ya da kayalık. Daha açık bir yer bul.');
    return '';
  },
  /* Arazi Kazıkları kullanılınca */
  useStakes() {
    const P = this.player;
    if (P.riding) { UI.feed(Tr('Kazıkları çakmak için attan in.'), 'warn'); return; }
    if (this.insideB) { UI.feed(Tr('Kazıkları dışarıda, boş bir araziye çak.'), 'warn'); return; }
    const [tx, ty] = this.homeSpotAt(P.x, P.y);
    const why = this.homeCheck(tx, ty);
    if (why) { UI.feed(`📍 ${why}`, 'warn'); this.homePreview = { tx, ty, bad: true, t: 2.5 }; return; }
    UI.openHomePlan(tx, ty);
  },

  /* ---------------- inşaat ---------------- */
  /* Yapının fiyatı metrekareyle (heQuote): hazır türün kademedeki tasarımı ya da oyuncunun kendi tasarımı (x: h.ext gibi,
     fin: iç döşeme kademesi). Başlangıç eşyaları da fiyata girer */
  homeDesign(type, tier = 'std') { return Object.assign(homeExtDefault(type, tier), { fin: tier }); },
  homeBuildQuote(type, x) { return this.heQuote(null, x, this.heFurnCost(this.heStartPlan(type, x))); },
  homePrice(type, tier = 'std', x) { return this.homeBuildQuote(type, x || this.homeDesign(type, tier)).total; },
  /* İnşaat günü alandan: her 9 m² bir gün (en az 3); tuğla ve taş bir gün daha */
  homeDays(x) { return Math.max(3, Math.round(x.w * x.h / 9)) + (x.fa === 'brick' || x.fa === 'stone' ? 1 : 0); },
  homeStart(tx, ty, type, legal, tier = 'std', design, lot) {
    const P = this.player, x = design ? Object.assign({}, design) : this.homeDesign(type, tier);
    tier = x.fin || tier;
    if (!lot && this.homeCheck(tx, ty)) return false;
    if (legal && !lot && !P.has('land_deed')) { UI.feed(Tr('Arazi tapun yok.'), 'warn'); return false; }
    if (!BUILD_TIERS[tier] || this.heFitWhy(x, null, lot)) return false;
    const days = this.homeDays(x), plan = this.heStartPlan(type, x), price = this.heQuote(null, x, this.heFurnCost(plan)).total;
    if (!this.spend(price)) return false;
    if (!lot) { if (legal) P.removeItem('land_deed', 1); P.removeItem('stakes', 1); }
    delete x.fin;
    const h = { id: (this.homeSeq = (this.homeSeq || 0) + 1), tx, ty, type, tier, design: rndi(0, 2), legal, work: 0, need: days, since: this.day, done: false, addons: [], notice: 0, sealed: false, ext: x, cost: price };
    if (lot) { h.lot = lot.id; h.box = this.lotBox(lot); }   // kasabada, satın alınan arsada (js/townhome.js)
    if (plan !== TIER_PLANS[type][tier]) h.plan = { m: plan.m.slice(), rug: (plan.rug || []).map(r => r.slice()) };   // hazır boyda değilse kendi planı
    this.homes.push(h);
    this.homeApply(h, true);
    this.homePoi(h);
    Audio_.ui('cash');
    UI.toast(Tr('İnşaat Başladı'), Tr`${this.homeName(h)} ${days} gün içinde bitecek. Yanında çalışırsan daha çabuk biter.`, 'ok');
    if (!legal) this.hintOnce('illegal_home', Tr('Tapusuz bir yapı kuruyorsun. İhbar edilirse <b>3 gün içinde</b> tapuya bağlamazsan yapın <b>mühürlenir</b>. Tapu işine tapu dairesi ve ilçe binası, ikisi de olmayan kasabada şerif, banka ya da mağaza bakar; yapının kapısındaki menü en yakınını haritada gösterir.'), 10);
    return true;
  },
  homeAddon(h, k) {
    const A = HOME_ADDONS[k];
    if (!h.done || h.sealed || h.box || h.addons.some(a => a.k === k)) return false;
    if (!this.spend(A.p)) return false;
    h.addons.push({ k, work: 0, need: A.days, done: false });
    this.homeApply(h);
    Audio_.ui('cash');
    UI.feed(Tr`🔨 ${A.n} yapımı başladı (${A.days} gün).`);
    return true;
  },
  /* Şantiyede iki saat çalış: günde en çok iki kez */
  homeWork(h) {
    const P = this.player, job = this.homeJob(h);
    if (!job) { UI.feed(Tr('Yapılacak bir iş kalmadı.')); return; }
    if (h.sealed) { UI.feed(Tr('Yapın mühürlü. İnşaat durdu.'), 'warn'); return; }
    const k = 'hw' + h.id;
    if ((this.dailyTalk[k] || 0) >= 2) { UI.feed(Tr('Bugün şantiyede yeterince çalıştın.'), 'warn'); return; }
    if (P.energy < 15) { UI.feed(Tr('Çalışamayacak kadar yorgunsun.'), 'warn'); return; }
    this.dailyTalk[k] = (this.dailyTalk[k] || 0) + 1;
    job.work += 0.5;
    P.energy = Math.max(0, P.energy - 12); P.hunger = Math.max(0, P.hunger - 6); P.thirst = Math.max(0, P.thirst - 8);
    this.skillXp('strength', 6);
    Audio_.play('hammer') || Audio_.thud(0.25);
    this.homeProgress(h);
    this.advanceClock(120);
    UI.feed(Tr`🔨 Şantiyede iki saat çalıştın. İlerleme: %${this.homePct(job)}`);
  },
  /* Biten işleri kapat, dünyayı güncelle */
  homeProgress(h) {
    let changed = false;
    if (!h.done && h.work >= h.need) {
      h.done = true; changed = true;
      UI.toast(Tr('Yapın Hazır'), Tr`${this.homeName(h)} tamamlandı. Yatağında uyuyup oyunu kaydedebilirsin.`, 'ok');
      this.stat('homesBuilt', 1);
    }
    for (const a of h.addons) if (!a.done && a.work >= a.need) { a.done = true; changed = true; UI.toast(Tr('Ek Tamamlandı'), Tr`${HOME_ADDONS[a.k].n} hazır.`, 'ok'); }
    this.homeApply(h, changed);
  },
  /* Her yeni gün: işçiler bir günlük iş çıkarır, kaçak yapılar ihbar edilebilir */
  homeDaily() {
    for (const h of this.homes) {
      if (!h.sealed) { const job = this.homeJob(h); if (job) job.work += 1; }
      if (!h.legal && !h.sealed) {
        if (h.notice && this.day >= h.notice) {
          h.sealed = true;
          UI.toast(Tr('Yapın Mühürlendi'), Tr`Tapusuz ${this.homeName(h)} ilçe tarafından mühürlendi. Tapuya bağlarsan mühür kalkar.`, 'wanted');
        } else if (!h.notice) {
          const r = this.homeRect(h), cx = (r.x + r.w / 2) * TS, cy = (r.y + r.h / 2) * TS;
          let d = 1e9;
          for (const t of this.world.towns) d = Math.min(d, dist(cx, cy, (t.x + t.w / 2) * TS, (t.y + t.h / 2) * TS));
          const p = d < 2400 ? 0.07 : d < 4000 ? 0.035 : 0.012;
          if (chance(p)) {
            h.notice = this.day + 3;
            UI.toast(Tr('Kaçak Yapı İhbarı'), Tr`Biri tapusuz ${this.homeName(h)} yapını ilçeye bildirdi. 3 gün içinde tapuya bağlamazsan mühürlenecek. En yakın yer: ${(this.deedNear(cx, cy) || { n: '' }).n}.`, 'wanted');
          }
        }
      }
      this.homeProgress(h);
    }
  },
  /* Tapu dairesinde / ilçe binasında: kaçak yapıyı tapuya bağla (ihbarlı ya da mühürlüyse ceza da ödenir) */
  homeLegalPrice(h) { return DEED_PRICE + (h.notice || h.sealed ? HOME_FINE : 0); },
  homeLegalize(h) {
    if (h.legal || !this.spend(this.homeLegalPrice(h))) return false;
    h.legal = true; h.notice = 0; h.sealed = false;
    Audio_.ui('cash');
    UI.toast(Tr('Tapu Alındı'), Tr`${this.homeName(h)} artık yasal olarak senin.`, 'ok');
    return true;
  },
  /* Tapu işi görülen bina mı: tapu dairesi, ilçe binası; ikisi de olmayan kasabada şerif ofisi (şerif de yoksa banka, yoksa mağaza) */
  deedAt(b) {
    if (!b || b.shut) return false;
    if (b.type === 'land' || b.type === 'county') return true;
    const k = ['sheriff', 'bank', 'general'].indexOf(b.type);
    if (k < 0 || !b.town) return false;
    const up = ['land', 'county', 'sheriff', 'bank', 'general'].slice(0, 2 + k);
    return !this.world.buildings.some(q => q.town === b.town && !q.shut && (up.includes(q.type) || q.type === b.type && q.id < b.id));
  },
  /* Bu noktaya en yakın tapu yeri ve kasabasının adı */
  deedNear(x = this.player.x, y = this.player.y) {
    let b = null, d = 1e18;
    for (const q of this.world.buildings) if (q.town && dist2(x, y, q.door.x, q.door.y) < d && this.deedAt(q)) { const e = dist2(x, y, q.door.x, q.door.y); if (e < d) { d = e; b = q; } }
    const t = b && this.world.towns.find(q => q.id === b.town);
    return b ? { b, n: b.name, town: t ? t.n : '' } : null;
  },
  /* En yakın tapu yerini haritada hedef yap */
  deedWay() {
    const N = this.deedNear();
    if (!N) return false;
    this.setWaypoint(N.b.door.x, N.b.door.y, N.n);
    UI.feed(Tr`📜 En yakın tapu yeri: ${N.n}. Haritada işaretlendi.`);
    return true;
  },
  buyDeed() {
    if (!this.player.has('land_deed') || this.player.count('land_deed') < this.player.cap('land_deed')) {
      if (!this.spend(DEED_PRICE)) return false;
      this.player.addItem('land_deed', 1, true);
      UI.feed(Tr('📜 Arazi tapusu aldın. Kazıkları çaktığın yere yasal yapı kurabilirsin.'));
      return true;
    }
    UI.feed(Tr('Daha fazla tapu taşıyamazsın.'), 'warn'); return false;
  },
  /* Bitmiş ahırı olan ve yemliği bu noktaya yakın yapı */
  homeStableNear(x, y) {
    return this.homes.find(h => !h.sealed && h.addons.some(a => a.k === 'stable' && a.done) && dist(x, y, (h.tx + 2) * TS + 8, (h.ty + 4) * TS + 8) < 110) || null;
  },
  /* Yemlikte: atını besle ve dinlendir (günde bir) */
  homeRestHorse(h) {
    const hr = this.horse, P = this.player;
    if (!hr || hr.dead || dist(hr.x, hr.y, P.x, P.y) > 90) { UI.feed(Tr('Atın yanında değil.'), 'warn'); return; }
    const k = 'hr' + h.id;
    if (this.dailyTalk[k]) { UI.feed(Tr`${hr.name} bugün zaten dinlendi.`); return; }
    this.dailyTalk[k] = 1;
    hr.hp = hr.maxHp; hr.sta = hr.maxSta; hr.addBond(2);
    this.advanceClock(20);
    UI.feed(Tr`🐴 ${hr.name} yemliğin başında karnını doyurdu ve dinlendi.`);
  },

  /* ---------------- dünyaya uygula ---------------- */
  homeApply(h, remap) {
    if (h.bk !== undefined) { this.houseApply(h); return; }   // kasabada alınan ev (js/townhome.js)
    const W = this.world, r = this.homeRect(h), AR = this.homeArea(h), FW = AR.w, FH = AR.h, inA = (x, y) => !h.box || (x >= AR.x && x < AR.x + FW && y >= AR.y && y < AR.y + FH);
    const idx = (lx, ly) => (h.ty + ly) * WW + h.tx + lx;
    const put = (x, y, o) => { const i = y * WW + x; if (!(W.flags[i] & 8) && inA(x, y)) W.obj[i] = o; };
    // arazi temizlenir; yapının çevresi ve kapıdan inen patika toprak
    for (let ly = 0; ly < FH; ly++) for (let lx = 0; lx < FW; lx++) { const i = idx(lx, ly); if (W.flags[i] & 8) continue; W.obj[i] = 0; W.flags[i] |= 1; }
    const doorX = r.x + (r.w >> 1);
    for (let y = r.y - 1; y <= r.y + r.h + 1; y++) for (let x = r.x - 1; x <= r.x + r.w; x++) { const i = y * WW + x; if (!(W.flags[i] & 8) && W.tile[i] !== T.FARM && inA(x, y)) W.tile[i] = T.TOWN; }
    for (let y = r.y + r.h + 1; y < h.ty + FH; y++) W.tile[y * WW + doorX] = T.TOWN;
    let b = this.homeBuilding(h), built = false;
    if (!h.done) {
      // şantiye: döşeme, malzeme; iskelet ve duvarlar ilerledikçe yükselir
      const stage = clamp(Math.floor(h.work / h.need * 3), 0, 2);
      for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) W.tile[y * WW + x] = T.PLANK;
      put(r.x + r.w, r.y + 1, O.CRATE); put(r.x + r.w, r.y + 2, O.CRATE); put(r.x + r.w, r.y + 3, O.BARREL);
      if (stage >= 1) for (const [x, y] of [[r.x, r.y], [r.x + r.w - 1, r.y], [r.x, r.y + r.h - 1], [r.x + r.w - 1, r.y + r.h - 1]]) put(x, y, O.RUINWALL);
      if (stage >= 2) {
        for (let x = r.x; x < r.x + r.w; x++) put(x, r.y, O.RUINWALL);
        for (let y = r.y; y < r.y + r.h; y += 2) { put(r.x, y, O.RUINWALL); put(r.x + r.w - 1, y, O.RUINWALL); }
      }
    } else if (!b) {
      const x = this.homeExtOf(h), ex = { home: h.id, design: h.design, ext: x, w: x.w, h: x.h };
      if (h.tier) ex.tier = h.tier;
      if (h.plan) ex.plan = h.plan;   // oyuncunun kendi döşediği iç düzen (evi düzenleme)
      b = W.addBuilding(h.type, r.x, r.y, null, this.homeName(h), ex);
      h.bid = b.id;   // yüklemede aynı numarayla dikilsin
      built = true;
    }
    // tabela: kapının solunda; kasabada evin yanındaki boş karoda (yoksa kapı menüsü evin içinden açılır)
    if (h.box) {
      const y = r.y + r.h - 1, c = [[r.x - 1, y], [r.x + r.w, y], [r.x - 1, y + 1], [r.x + r.w, y + 1], [doorX - 2, y + 1], [doorX + 2, y + 1], [doorX - 2, y + 2], [doorX + 2, y + 2]].find(([x, yy]) => { const i = yy * WW + x; return !(W.flags[i] & 8) && (!W.obj[i] || devVeg(W.obj[i]) || W.obj[i] === O.SIGN) && W.tile[i] !== T.ROAD && !isStoneT(W.tile[i]); });
      h.sign = c ? c[1] * WW + c[0] : -1;
      if (h.sign >= 0) { W.obj[h.sign] = O.SIGN; W.solid[h.sign] = W.baseSolid(h.sign); }
      const lot = W.lots.find(l => l.id === h.lot); if (lot) lot.built = b || null;
    } else {
      h.sign = (r.y + r.h) * WW + r.x - 1;
      W.obj[h.sign] = O.SIGN;
    }
    // ekler: bitmişse yapıları, sürüyorsa malzeme sandığı
    for (const a of h.addons) {
      if (a.k === 'stable') {
        if (!a.done) { W.obj[idx(1, 4)] = O.CRATE; continue; }
        W.obj[idx(0, 2)] = O.STALL; W.obj[idx(0, 3)] = O.HAY; W.obj[idx(0, 4)] = O.HAY; W.obj[idx(0, 5)] = O.STALL; W.obj[idx(2, 4)] = O.TROUGH; W.obj[idx(2, 2)] = O.HITCH;
      } else if (a.k === 'well') {
        W.obj[idx(FW - 3, 3)] = a.done ? O.WELL : O.CRATE;
      } else if (a.k === 'garden') {
        if (!a.done) { W.obj[idx(FW - 4, 8)] = O.CRATE; continue; }
        for (let ly = 8; ly <= 9; ly++) for (let lx = FW - 5; lx <= FW - 2; lx++) { const i = idx(lx, ly); W.tile[i] = T.FARM; W.obj[i] = O.CROP; }
      }
    }
    // çarpışma, bina iç çarpışması, chunk ve harita
    for (let y = h.ty - 2; y < h.ty + FH + 2; y++) for (let x = h.tx - 2; x < h.tx + FW + 2; x++) {
      const i = y * WW + x;
      W.solid[i] = W.baseSolid(i);
    }
    if (b && b.enter) W.buildingSolid(b);
    W.pathVer++;
    W.refreshChunks();
    if (built || remap) W.buildMapImage(true);
  },
  homePoi(h) {
    const W = this.world, id = 'home_' + h.id;
    if (W.pois.some(p => p.id === id)) return;
    const r = this.homeRect(h);
    W.addPOI({ id, n: this.homeName(h), type: 'home', tx: r.x + (r.w >> 1), ty: r.y + r.h + 1, kind: 'home', home: h.id });
    this.discovered.add(id);
  },
  /* ---------------- evin dışı ve boyutu: tasarım, metrekare fiyatı ---------------- */
  /* Evin kayıtlı dış tasarımı (js/sprites.js homeExtDefault); eski kayıtta türünden ve kademesinden */
  homeExtOf(h) { if (!h.ext) h.ext = homeExtDefault(h.type, h.tier || 'std'); return h.ext; },
  /* Tasarımın ölçüleri: taban, cephe (çevre × duvar yüksekliği), çatı (saçakla, eğimli) m²'si ve ön cephenin metresi */
  heAreas(x) { const w = x.w, d = x.h; return { floor: w * d, facade: Math.round(2 * (w + d) * HOME_WALL_M), roof: Math.round((w + 0.5) * (d + 0.5) * 1.12), front: w }; },
  /* İki boyun ortak tabanı (ev arsada ortalanır, arka duvarı yerinde kalır): eklenen ve sökülen alan bunun dışı */
  heOverlap(a, b) {
    const xa = (HOME_FW - a.w) >> 1, xb = (HOME_FW - b.w) >> 1;
    return Math.max(0, Math.min(xa + a.w, xb + b.w) - Math.max(xa, xb)) * Math.min(a.h, b.h);
  },
  /* İş dökümü: a tasarımından b'ye (a yoksa sıfırdan yapı; furn: başlangıç eşyaları { n, c }). Kalemler { n, q: miktar,
     u: birim (m² ya da m), p: birim fiyat, c: tutar, hrs: ustaların saati }. Aynı malzemede yalnız renk değişirse boya
     (boyalı tahta, ham tahta, kerpiç, teneke); tuğla, taş ve kütükte renk yeni malzemedir */
  heQuote(a, b, furn) {
    const L = [], A = this.heAreas(b), F = HOME_FACADES[b.fa], R = HOME_ROOFS[b.ro], Fi = HOME_FINISH[b.fin] || HOME_FINISH.std, Po = HOME_PORCHES[b.po];
    const add = (n, q, p, hrs, u = 'm²') => { if (q > 0) L.push({ n, q, u, p, c: Math.round(q * p * 100) / 100, hrs: q * hrs }); };
    if (!a) {
      add(Tr('Taban ve iskelet'), A.floor, HOME_FRAME.p, HOME_FRAME.hrs);
      add(Tr`İç döşeme: ${BUILD_TIERS[b.fin || 'std'].n}`, A.floor, Fi.p, Fi.hrs);
      add(Tr`Cephe: ${F.n}`, A.facade, F.p, F.hrs);
      add(Tr`Çatı: ${R.n}`, A.roof, R.p, R.hrs);
      if (b.po) add(Po.n, A.front, Po.p, Po.hrs, 'm');
      if (furn && furn.c) L.push({ n: Tr`Eşyalar (${furn.n} parça)`, q: 0, u: '', p: 0, c: furn.c, hrs: 0 });
    } else {
      const A0 = this.heAreas(a), ov = this.heOverlap(a, b), sized = a.w !== b.w || a.h !== b.h;
      add(Tr('Ek alan'), A.floor - ov, HOME_FRAME.p + Fi.p, HOME_FRAME.hrs + Fi.hrs);
      add(Tr('Sökülen alan'), A0.floor - ov, HOME_SHRINK.p, HOME_SHRINK.hrs);
      if (a.fin !== b.fin) add(Tr`İç döşeme: ${BUILD_TIERS[b.fin].n}`, ov, Fi.p, Fi.hrs);
      const paintF = b.fa === 'paint' || b.fa === 'plank' || b.fa === 'adobe';
      if (a.fa !== b.fa || (a.fc !== b.fc && !paintF)) add(Tr`Cephe: ${F.n}`, A.facade, F.p, F.hrs);
      else {
        if (sized) add(Tr('Ek cephe'), A.facade - A0.facade, F.p, F.hrs);
        if (a.fc !== b.fc) add(Tr('Cephe boyası'), A.facade, HOME_PAINT.p, HOME_PAINT.hrs);
      }
      if (a.ro !== b.ro || (a.rc !== b.rc && b.ro !== 'tin')) add(Tr`Çatı: ${R.n}`, A.roof, R.p, R.hrs);
      else {
        if (sized) add(Tr('Ek çatı'), A.roof - A0.roof, R.p, R.hrs);
        if (a.rc !== b.rc) add(Tr('Çatı boyası'), A.roof, HOME_PAINT.p, HOME_PAINT.hrs);
      }
      if (a.tr !== b.tr) add(Tr('Pervaz boyası'), A.facade, HOME_TRIM.p, HOME_TRIM.hrs);
      if (a.po !== b.po) add(b.po ? Po.n : Tr('Verandayı sökmek'), A.front, Po.p, Po.hrs, 'm');
      else if (sized && b.po) add(Tr`Ek ${Po.n.toLocaleLowerCase(I18N.lang === 'en' ? 'en' : 'tr')}`, A.front - A0.front, Po.p, Po.hrs, 'm');
    }
    let c = 0, hrs = 0;
    for (const l of L) { c += l.c; hrs += l.hrs; }
    return { L, total: Math.round(c * 100) / 100, hrs };
  },
  /* Ustaların süresi: "yaklaşık N saat" ya da "yaklaşık N gün" */
  heDur(hrs) { return hrs < 22 ? Tr`yaklaşık ${Math.max(1, Math.round(hrs))} saat` : Tr`yaklaşık ${Math.round(hrs / 12) / 2} gün`; },
  /* Plandaki eşyaların (iki karoluk eşya bir kez) ve halıların katalog fiyatı */
  heFurnCost(plan) {
    let n = 0, c = 0;
    for (const r of (plan && plan.m) || []) for (const k of r) if (HOME_FURN[k]) { n++; c += HOME_FURN[k].p; }
    for (const r of (plan && plan.rug) || []) { n++; c += HOME_RUGS[this.heRugId(r)].p; }
    return { n, c: Math.round(c * 100) / 100 };
  },
  /* Yeni yapının ilk planı: kademenin planı, hazır boydan başkaysa yeni boya uydurulmuş */
  heStartPlan(type, x) {
    const d = BUILDINGS[type], src = TIER_PLANS[type][x.fin || 'std'];
    return x.w === d.w && x.h === d.h ? src : this.heFitPlan(src, d.w, x.w, x.h).plan;
  },
  /* Boy arsaya sığıyor mu: '' ya da nedeni (h: ekleri olan ev) */
  heFitWhy(x, h, lot) {
    const S = HOME_SIZE, B = (h && h.box) || lot;
    if (B && (x.w > B.w || x.h > B.h)) return Tr`Arsa en çok ${B.w} × ${B.h} m eve izin verir.`;
    if (x.w < S.w0 || x.w > S.w1 || x.h < S.h0 || x.h > S.h1) return Tr`Ev ${S.w0}–${S.w1} m eninde, ${S.h0}–${S.h1} m derinliğinde olabilir.`;
    const right = ((HOME_FW - x.w) >> 1) + x.w - 1;   // evin arsadaki en sağ sütunu
    if (h && h.addons.some(a => a.k === 'garden') && right >= HOME_FW - 5 && x.h >= 7) return Tr('Bostan yer kaplıyor: bu genişlikte ev en çok 6 m derin olabilir.');
    return '';
  },
  /* Planı yeni boya uydur: kapı sütununun solundaki eşya sol duvara, sağındaki sağ duvara yaslı kalır (yeni alan ortada,
     kapının yanında açılır), sıralar arka duvara yaslı; kapının önündeki ve kapı sütunundaki eşya kapıyla kayar. Bölme,
     kapı ve ustaların işi de öyle. Sığmayan ya da kapı yoluna düşen eşya ve halı lost'a (depoya), bölme ve kapı atılır,
     yarım iş drop'a (parası geri verilir) */
  heFitPlan(src, w0, w1, h1) {
    const D0 = w0 >> 1, D1 = w1 >> 1, dw = w1 - w0, F1 = h1 - 2, lost = [], drop = [];
    const dx = (x) => x < D0 ? 0 : x > D0 ? dw : D1 - D0;
    const rows = Array.from({ length: F1 }, () => Array(Math.max(0, w1 - 2)).fill('.'));
    const free = (x, y) => x >= 1 && x <= w1 - 2 && y >= 1 && y <= F1 && !(x === D1 && y >= F1 - 1) && rows[y - 1][x - 1] === '.';
    const M = src.m || [], rot = {};
    for (let y = 1; y <= M.length; y++) for (let x = 1; x <= M[y - 1].length; x++) {
      const k = M[y - 1][x - 1];
      if (k === '.' || k === '|' || k === '=' || k === '@') continue;
      const r = this.heRot(src, x, y), cells = this.heCells(k, x + dx(x), y, r);
      if (cells.every(([cx, cy]) => free(cx, cy))) { for (const [cx, cy, c] of cells) rows[cy - 1][cx - 1] = c; if (r) rot[(x + dx(x)) + ',' + y] = r; }
      else if (HOME_FURN[k]) lost.push(k);
    }
    const rug = [];
    for (const r of src.rug || []) {
      const c = r[0] + r[2] / 2, q = r.slice();
      q[0] = r[0] + (c < D0 - 0.25 ? 0 : c > D0 + 1.25 ? dw : D1 - D0);
      if (q[2] > w1 - 2 || q[1] + q[3] > h1 + 0.01) { lost.push(this.heRugId(r)); continue; }
      q[0] = clamp(q[0], 1, w1 - 1 - q[2]);
      rug.push(q);
    }
    // kenarlar: doğu kenarı (v 8) solundaki sütunla, kuzey kenarı (v 1) kendi sütunuyla kayar; dış kenar ve kapının önü olmaz
    const fb = { w: w1, h: h1 }, moveE = (x, y, v) => {
      const e = { x: x + (v === 8 ? (x + 1 < D0 ? 0 : x > D0 ? dw : D1 - D0) : dx(x)), y, v };
      return this.heEdgeOk(fb, e) && !(e.v === 1 && e.x === D1 && e.y >= F1) ? e : null;
    };
    const walls = [], doors = [], reno = [];
    for (const [L, out] of [[src.walls, walls], [src.doors, doors]]) for (const [x, y, v] of L || []) { const e = moveE(x, y, v); if (e) out.push([e.x, e.y, e.v]); }
    for (const r of src.reno || []) {
      if (r.t !== 'w' && r.t !== 'd') { reno.push(r); continue; }   // dış iş (cephe, boy) yerinde kalır
      const e = moveE(r.x, r.y, r.v);
      if (e) reno.push(Object.assign({}, r, { x: e.x, y: e.y })); else drop.push(r);
    }
    return { plan: { m: rows.map(r => r.join('')), rot, rug, walls, doors, reno }, lost, drop };
  },

  /* Ustalar evin boyunu değiştirdi: plan yeni boya uyar (heFitPlan; sığmayan eşya depoya, yarım bölmenin parası geri),
     bina yerinde büyür ya da küçülür, arsa (patika, tabela, ekler) yenilenir, içeridekiler boş karoya çekilir */
  homeResize(h, w, d) {
    const b = this.homeBuilding(h), W = this.world;
    if (!b || (b.w === w && b.h === d)) return;
    const P = this.homePlan(h, b), r = this.heFitPlan(P, b.w, w, d), st = h.store || (h.store = {});
    for (const k of r.lost) st[k] = (st[k] || 0) + 1;
    for (const j of r.drop) this.player.money += this.hePrice(j.t === 'd' ? 'Y2' : 'Y1');
    Object.assign(P, r.plan);
    // bölmeler yeni boyda yatağa, sandığa, ocağa ya da küvete giden yolu kesiyorsa sökülür (yarım işin parası geri)
    if (this.heBlocked(P, { w, h: d })) {
      for (const j of P.reno) if (j.t === 'w' || j.t === 'd') this.player.money += this.hePrice(j.t === 'd' ? 'Y2' : 'Y1');
      P.walls = []; P.doors = []; P.reno = P.reno.filter(j => j.t !== 'w' && j.t !== 'd');
      UI.feed(Tr('🔨 Bölmeler yeni boya uymadı; ustalar söktü.'), 'warn');
    }
    if (r.lost.length) UI.feed(Tr`📦 Yeni düzene sığmayan ${r.lost.length} eşya evin deposuna kondu.`);
    const x = this.homeExtOf(h);
    x.w = w; x.h = d;
    const rr = this.homeRect(h);
    W.resizeBuilding(b, rr.x, rr.y, w, d);
    W.refurnish(b);
    W.buildingDirty(b);
    this.homeApply(h, true);
    this.homeUnstick(b);
    const poi = W.pois.find(q => q.id === 'home_' + h.id);   // haritadaki işaret kapının önünde kalır
    if (poi) { poi.tx = rr.x + (rr.w >> 1); poi.ty = rr.y + rr.h + 1; poi.x = poi.tx * TS + 8; poi.y = poi.ty * TS + 8; }
  },
  /* Ustalar evin dışındaki işi bitirdi (r: { t: 'x', ext, fin }): boy, cephe, çatı, pervaz, veranda ve iç döşeme */
  homeExtFinish(h, r) {
    const x = this.homeExtOf(h), n = r.ext, b = this.homeBuilding(h);
    if (n.w !== x.w || n.h !== x.h) this.homeResize(h, n.w, n.h);
    const refac = n.fa !== x.fa || n.fc !== x.fc;   // yeni kaplama ya da boya: yıpranmışlık gider
    for (const k of ['fa', 'fc', 'ro', 'rc', 'tr', 'po']) x[k] = n[k];
    if (refac) delete x.worn;
    const fin = r.fin && r.fin !== h.tier;
    if (r.fin) h.tier = r.fin;
    h.cost = Math.round(((h.cost || this.homePrice(h.type, h.tier)) + (r.cost || 0)) * 100) / 100;
    if (!b) return;
    b.ext = x; b.tier = h.tier;
    if (fin) this.world.refurnish(b);   // iç döşeme (kademe): döşeme, duvar kaplaması
    this.world.buildingDirty(b);
  },

  /* Tabela: durum ve işler */
  homeSignActs(h) {
    const acts = [{ n: h.done ? Tr('Yapına Bak') : Tr('İnşaata Bak'), fn: () => UI.openHome(h) }];
    if (this.homeJob(h) && !h.sealed) acts.push({ n: Tr('Şantiyede Çalış (2 saat)'), hold: 1, fn: () => this.homeWork(h) });
    if (h.plan && h.plan.reno && h.plan.reno.length && !h.sealed) acts.push({ n: Tr('Ustalara Yardım Et (1 saat)'), hold: 1, fn: () => this.homeRenoWork(h) });
    if (h.done && !h.sealed && h.bk === undefined) acts.push({ n: Tr('Evin Dışını Tasarla'), fn: () => this.homeExtStart(h) });
    return acts;
  },
  homeSignLabel(h) {
    const job = this.homeJob(h);
    return h.sealed ? Tr`${this.homeName(h)} · Mühürlü` : !h.done ? Tr`${this.homeName(h)} İnşaatı · %${this.homePct(h)}` : job ? Tr`${HOME_ADDONS[job.k].n} yapılıyor · %${this.homePct(job)}`
      : h.plan && h.plan.reno && h.plan.reno.length ? Tr`${this.homeName(h)} · ustalar çalışıyor` : this.homeName(h);
  },
  /* Yapının içindeki eşyalar (undefined: normal davranış) */
  homeFurn(b, o) {
    const h = this.homeOf(b), P = this.player, U = UI;
    const ok = h && h.done && !h.sealed;
    const sealed = label => ({ label, acts: [{ n: Tr('Mühürlü'), fn: () => UI.feed(Tr('Yapın mühürlü. Önce tapuya bağlamalısın.'), 'warn') }, { n: Tr('Tapu Nereden Alınır?'), fn: () => this.deedWay() }] });
    switch (o) {
      case O.BED: return ok ? { label: Tr('Yatağın'), acts: [{ n: Tr('Uyu'), fn: () => U.openSleep('home') }, { n: Tr('Oyunu Kaydet'), fn: () => this.saveGame() }] } : sealed(Tr('Yatak'));
      case O.STOVE: return ok ? { label: Tr('Ocak'), acts: [{ n: Tr('Yemek Pişir'), fn: () => U.openCook() }] } : undefined;
      case O.HOMECHEST: return ok ? { label: Tr('Sandık'), acts: [{ n: Tr('Sandığı Aç'), fn: () => U.openStash() }] } : sealed(Tr('Sandık'));
      case O.TUB: return ok ? { label: Tr('Küvet'), acts: [{ n: Tr('Sıcak Banyo'), fn: () => { P.clean = 100; P.warmBuff = Math.max(P.warmBuff, 60); UI.feed(Tr('🛁 Kendi küvetinde yıkandın.')); this.advanceClock(30); } }] } : null;
    }
    return undefined;
  },


  /* ---------------- evi düzenleme ----------------
     Biten, mühürsüz evin içinde: Kamp tuşu ya da bir eşyanın seçeneklerinde "Evi Düzenle". Oyuncu kapının iç yanında durur
     (o karo hep boş kalır); imleç odanın karolarında gezinir (yön tuşları, sol çubuk, fare, dokunuş; 3B'de kameraya göre).
     Seçili eşya imlecin karosunda gerçek görünümüyle süzülür (2D eşya resmi, 3B modeli); çerçevesi yeşilse konabilir.
     Koy: depoda varsa bedava, yoksa katalog fiyatı (anında yerinde). Kaldır: eşya evin deposuna gider ve elde kalır
     (taşımak için başka yere koy). Halılar eşyaların altına serilir, üst üste binebilir, rengi seçilir. Kurallar: kapı
     sütununun son iki sırası ve ön sıra (yürüyüş yolu) boş; yatak, sandık, ocak ve küvete kapıdan yürünerek ulaşılır;
     birinin durduğu karoya eşya konmaz; evde en az bir yatak kalır. Evin planı h.plan (ilk düzenlemede evin o anki
     planının kopyası) kayıtla saklanır; bina onu b.plan olarak kullanır (js/world.js furnish, refurnish). */
  homeEditable() {
    const b = this.insideB, P = this.player;
    if (!b || b.home === undefined || !P || P.riding || this.state !== 'play') return null;
    const h = this.homeOf(b);
    return h && h.done && !h.sealed ? h : null;
  },
  homeEditHint(b) {
    const h = this.homeOf(b);
    if (!h || !h.done || h.sealed) return;
    this.hintOnce('home_edit', Tr`Evini dilediğin gibi döşeyebilirsin: ${Input.glyph('camp')} ya da bir eşyanın seçeneklerinde <b>Evi Düzenle</b>. Eşya alır, taşır, kaldırır, halı serersin.`, 9);
  },
  /* Kendi evindeki eşyanın seçeneklerine "Evi Düzenle" eklenir (js/systems.js) */
  homeEditActs(b, o, fa) {
    const h = this.homeEditable();
    if (!h || this.homeBuilding(h) !== b) return fa;
    const k = HE_OK[o], act = { n: Tr('Evi Düzenle'), fn: () => this.homeEditStart(h) };
    return { label: (fa && fa.label) || (k ? this.heName(k) : Tr('Eşya')), acts: [...((fa && fa.acts) || []), act] };
  },
  /* Evin düzenlenebilir planı: yoksa binanın o anki planından kopyalanır (satırlar iç alanın tam boyuna getirilir) */
  homePlan(h, b) {
    if (!h.plan) {
      const p = planOfB(b) || { m: [] };
      h.plan = { m: p.m.slice(), rug: (p.rug || []).map(r => r.slice()) };
    }
    const P = h.plan, w = b.w - 2, F = b.h - 2;
    if (!P.rug) P.rug = [];
    if (!P.walls) P.walls = [];   // bölmeler [x, y, kenar]
    if (!P.doors) P.doors = [];   // kasalı kapılar [x, y, kenar]
    if (!P.reno) P.reno = [];     // ustaların sıradaki işleri { t, x, y, v, need, done }
    P.m = Array.from({ length: F }, (_, r) => ((P.m[r] || '') + '.'.repeat(w)).slice(0, w).replace(/@/g, '.'));
    b.plan = P;
    return P;
  },
  /* Döşeme kipi evde ve oyuncunun dükkânında aynıdır (E.biz: işletme, js/bizfurn.js); dükkânda eşya BIZ_EQ'den gelir */
  heDef(k) { const E = this.homeEdit, Z = E && E.biz && BIZ_EQ[k]; return Z || HOME_FURN[k] || HOME_RUGS[k] || HOME_BUILD[k] || (typeof BIZ_EQ !== 'undefined' && BIZ_EQ[k]) || null; },
  heName(k) { const d = this.heDef(k); return d ? d.n : Tr('Eşya'); },
  hePrice(k) { const d = this.heDef(k); return d ? d.p : 0; },
  heOrder() { const E = this.homeEdit; return E && E.biz ? this.bizDecoList(E.biz) : HE_ORDER; },
  heCell(P, lx, ly) { const r = P.m[ly - 1]; return (r && r[lx - 1]) || '.'; },
  heSet(P, lx, ly, ch) { const r = P.m[ly - 1]; if (r && lx >= 1 && lx <= r.length) P.m[ly - 1] = r.slice(0, lx - 1) + ch + r.slice(lx); },
  heHasBed(P) { return P.m.some(r => r.includes('B')); },
  /* Eşyanın karoları: [x, y, harf]; yatak ayakucu altta ('|'), bilardo sağda ('=') */
  /* r: yön, çeyrek tur (0 öne bakar, 1 batıya, 2 kuzeye, 3 doğuya; üstten bakınca saat yönünde) */
  heCells(k, lx, ly, r = 0) { const t = HE_TWO[k]; if (!t) return [[lx, ly, k]]; const [dx, dy] = heTurn(t[0], t[1], r); return [[lx, ly, k], [lx + dx, ly + dy, t[2]]]; },
  /* Plandaki eşyanın yönü (P.rot: 'x,y' → çeyrek tur; öne bakan yazılmaz) */
  heRot(P, lx, ly) { return (P.rot && P.rot[lx + ',' + ly]) || 0; },
  heRotSet(P, lx, ly, r) { const k = lx + ',' + ly; if (r) (P.rot || (P.rot = {}))[k] = r; else if (P.rot) delete P.rot[k]; },
  /* İmlecin karosundaki eşya: { k, cells } ya da null */
  heItemAt(P, lx, ly) {
    let c = this.heCell(P, lx, ly);
    if (c === '|' || c === '=') {   // iki karoluk eşyanın öbür yarısı: başı, yönüyle bu karoya uzanan komşudur
      const K = c === '|' ? 'B' : 'l', t = HE_TWO[K]; let f = null;
      for (let r = 0; r < 4 && !f; r++) { const [dx, dy] = heTurn(t[0], t[1], r); if (this.heCell(P, lx - dx, ly - dy) === K && this.heRot(P, lx - dx, ly - dy) === r) f = [lx - dx, ly - dy]; }
      if (!f) return null;
      [lx, ly] = f; c = K;
    }
    if (c === '.' || c === '@') return null;
    const r = this.heRot(P, lx, ly);
    return { k: c, x: lx, y: ly, r, cells: this.heCells(c, lx, ly, r) };
  },
  /* Karonun ortasını örten en üstteki halı (sırası) ya da -1 */
  heRugAt(P, lx, ly) {
    const u = lx + 0.5, v = ly + 0.5;
    for (let i = P.rug.length - 1; i >= 0; i--) { const r = P.rug[i]; if (u > r[0] && u < r[0] + r[2] && v > r[1] && v < r[1] + r[3]) return i; }
    return -1;
  },
  /* Plandaki bir halıya en yakın katalog halısı (kaldırılınca depoya o girer) */
  heRugId(r) {
    let best = 'R3', bd = 1e9;
    for (const id in HOME_RUGS) { const R = HOME_RUGS[id], d = (R.k === r[4] ? 0 : 6) + Math.abs(R.w * R.h - r[2] * r[3]); if (d < bd) { bd = d; best = id; } }
    return best;
  },
  /* Seçili halının yeri: imleç halının ortasına yakın, halı odanın içine kaydırılır (ön sıraya da serilir) */
  heRugFoot(E, k) {
    const R0 = HOME_RUGS[k], R = E.rot & 1 ? { w: R0.h, h: R0.w } : R0, b = E.b, ok = R.w <= b.w - 2 && R.h <= b.h - 1;
    const x = clamp(E.cx - ((R.w - 1) >> 1), 1, Math.max(1, b.w - 1 - R.w)), y = clamp(E.cy - ((R.h - 1) >> 1), 1, Math.max(1, b.h - R.h));
    return { x, y, w: R.w, h: R.h, ok };
  },
  /* Kapıdan yürünerek ulaşılan karolar (yerel x, y): boş plan karoları ve ön sıra; bölmeler (bitmiş ve yapımı süren
     duvarlar, extra: denenen duvar) geçilmez, kapılar geçilir */
  /* (x, y) → (x + dx, y + dy) komşu karosuna geçerken arada bölme var mı (bitmiş ve yapımı süren duvarlar; extra:
     denenen duvar; kapılar geçilir) */
  heCut(P, extra) {
    const wall = new Set();
    for (const [x, y, v] of P.walls || []) wall.add(x + ',' + y + ',' + v);
    for (const r of P.reno || []) if (r.t === 'w') wall.add(r.x + ',' + r.y + ',' + r.v);
    if (extra) wall.add(extra.x + ',' + extra.y + ',' + extra.v);
    return (x, y, dx, dy) => dx === 1 ? wall.has(x + ',' + y + ',8') : dx === -1 ? wall.has((x - 1) + ',' + y + ',8') : dy === 1 ? wall.has(x + ',' + (y + 1) + ',1') : wall.has(x + ',' + y + ',1');
  },
  heReach(P, b, extra, cut = this.heCut(P, extra)) {
    const W = b.w, H = b.h, F = H - 2, seen = new Uint8Array(W * H), q = [(H - 1) * W + (W >> 1)];
    const free = (x, y) => x >= 1 && x <= W - 2 && ((y >= 1 && y <= F && (this.heCell(P, x, y) === '.' || this.heCell(P, x, y) === '@')) || y === H - 1);
    seen[q[0]] = 1;
    while (q.length) {
      const i = q.pop(), x = i % W, y = (i / W) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy, j = ny * W + nx;
        if (free(nx, ny) && !seen[j] && !cut(x, y, dx, dy)) { seen[j] = 1; q.push(j); }
      }
    }
    return seen;
  },
  /* Yatak, sandık, ocak ve küvetten kapıdan ulaşılamayanın adı ya da '' (extra: denenen duvar) */
  heBlocked(P, b, extra) {
    const cut = this.heCut(P, extra), seen = this.heReach(P, b, extra, cut), W = b.w;
    if (P.shop) return this.bizBlocked(P, b, seen);   // dükkân: çalışanın yeri ve arka ofisin kapısı (js/bizfurn.js)
    // komşu karo ulaşılır ve araya bölme girmiyor (çaprazda iki köşe yolundan biri açık)
    const near = (x, y, dx, dy) => {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= b.h || !seen[ny * W + nx]) return false;
      if (!dx || !dy) return !cut(x, y, dx, dy);
      return (!cut(x, y, dx, 0) && !cut(x + dx, y, 0, dy)) || (!cut(x, y, 0, dy) && !cut(x, y + dy, dx, 0));
    };
    for (let ly = 1; ly <= b.h - 2; ly++) for (let lx = 1; lx <= W - 2; lx++) {
      const c = this.heCell(P, lx, ly);
      if (!HE_NEED.includes(c)) continue;
      let ok = false;
      for (const [x, y] of this.heCells(c, lx, ly, this.heRot(P, lx, ly))) for (let dy = -1; dy <= 1 && !ok; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && near(x, y, dx, dy)) { ok = true; break; }
      if (!ok) return this.heName(c);
    }
    return '';
  },
  /* Yapı araçları: imlecin karosu ve kenarı (E.side) → kenarın saklandığı biçim { x, y, v }: v 8 karonun doğusu
     (x ile x+1 arası), v 1 karonun kuzeyi (y-1 ile y arası) */
  heEdge(E) {
    const x = E.cx, y = E.cy;
    switch (E.side) {
      case 1: return { x, y, v: 1 };
      case 2: return { x, y: y + 1, v: 1 };
      case 4: return { x: x - 1, y, v: 8 };
      default: return { x, y, v: 8 };
    }
  },
  /* Kenar odanın içinde mi (dış duvarlar ve kapının önü hariç her iç kenar) */
  heEdgeOk(b, e) {
    return e.v === 8 ? e.x >= 1 && e.x + 1 <= b.w - 2 && e.y >= 1 && e.y <= b.h - 1 : e.y >= 2 && e.y <= b.h - 1 && e.x >= 1 && e.x <= b.w - 2;
  },
  /* Kenardaki bölme: { k: 'w' | 'd' | 'r' (yapımı süren), i (sırası), list } ya da null */
  heEdgeAt(P, e) {
    const same = (a) => a[0] === e.x && a[1] === e.y && a[2] === e.v;
    let i = (P.walls || []).findIndex(same);
    if (i >= 0) return { k: 'w', i, list: P.walls };
    i = (P.doors || []).findIndex(same);
    if (i >= 0) return { k: 'd', i, list: P.doors };
    i = (P.reno || []).findIndex(r => r.x === e.x && r.y === e.y && r.v === e.v);
    return i >= 0 ? { k: 'r', i, list: P.reno } : null;
  },
  /* İmlecin karosunda geçerli bir kenar seç (yapı aracına geçince ya da imleç kayınca); pref önce denenir */
  heFixSide(E, pref) {
    for (const v of [pref, E.side, ...HE_SIDES]) { if (!v) continue; const s0 = E.side; E.side = v; if (this.heEdgeOk(E.b, this.heEdge(E))) return; E.side = s0; }
  },
  /* Seçili eşya imlecin yerine konabilir mi: '' ya da nedeni. occ: imlecin karosunda eşya var (önizleme gizlenir) */
  heCheck(E) {
    const k = E.sel, b = E.b, P = E.h.plan, D = b.w >> 1, F = b.h - 2;
    if (HOME_BUILD[k]) {
      const e = this.heEdge(E), foot = { edge: e, x: E.cx, y: E.cy, w: 1, h: 1 };
      if (!this.heEdgeOk(b, e)) return { why: Tr('Bu kenar dış duvar: bölme yalnızca odanın içine örülür.'), foot, out: true };
      if (this.heEdgeAt(P, e)) return { why: Tr('Bu kenarda zaten bir bölme var. Önce onu kaldır.'), foot, occ: true };
      if (e.v === 1 && e.x === D && e.y >= F) return { why: Tr('Kapının önü açık kalmalı.'), foot };
      // iki karoluk eşya bölünmez
      const a = e.v === 8 ? this.heItemAt(P, e.x, e.y) : this.heItemAt(P, e.x, e.y - 1), c = e.v === 8 ? this.heItemAt(P, e.x + 1, e.y) : this.heItemAt(P, e.x, e.y);
      if (a && c && a.x === c.x && a.y === c.y) return { why: Tr`${this.heName(a.k)} ortadan bölünemez.`, foot };
      if (k === 'Y1') { const blk = this.heBlocked(P, b, e); if (blk) return { why: Tr`Buraya örülürse ${blk} kapıdan ulaşılamaz kalır.`, foot }; }
      return { why: '', foot };
    }
    if (HOME_RUGS[k]) {
      const f = this.heRugFoot(E, k);
      if (!f.ok) return { why: Tr('Bu halı bu odaya sığmaz.'), foot: f };
      if (P.rug.length >= HE_RUGS) return { why: Tr`En çok ${HE_RUGS} halı serilebilir.`, foot: f };
      return { why: '', foot: f };
    }
    const cells = this.heCells(k, E.cx, E.cy, E.rot), xs = cells.map(c => c[0]), ys = cells.map(c => c[1]);
    const foot = { rot: E.rot || 0, x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs) + 1, h: Math.max(...ys) - Math.min(...ys) + 1 };
    if (this.heItemAt(P, E.cx, E.cy)) return { why: Tr('Burası dolu. Önce oradaki eşyayı kaldır.'), foot, occ: true };
    for (const [x, y] of cells) {
      if (x < 1 || x > b.w - 2 || y < 1) return { why: Tr`${this.heName(k)} buraya sığmaz.`, foot, out: true };
      if (y > F) return { why: y === E.cy ? Tr('Ön sıra yürüyüş yolu: buraya eşya konmaz.') : Tr`${this.heName(k)} iki karo uzunluğunda: önünde yer yok.`, foot, out: y === E.cy };
      if (x === D && y >= F - 1) return { why: Tr('Kapının önü boş kalmalı.'), foot };
      if (this.heCell(P, x, y) === '@' || (P.at && Math.floor(P.at[0]) === x && Math.floor(P.at[1]) === y)) return { why: Tr('Burası tezgâhtaki kişinin yeri: boş kalmalı.'), foot };
      if (this.heCell(P, x, y) !== '.') return { why: Tr`${this.heName(k)} iki karo kaplar: yanı dolu.`, foot };
      const tx = b.x + x, ty = b.y + y;
      for (const e of this.ents) if (!e.remove && !e.hide && e !== this.player && (e.kind === 'npc' || e.kind === 'animal') && (e.x >> 4) === tx && (e.y >> 4) === ty) return { why: Tr('Orada biri duruyor.'), foot };
    }
    // konunca yatak, sandık, ocak ve küvete kapıdan yürünerek ulaşılmalı
    const old = P.m.slice(), r0 = this.heRot(P, E.cx, E.cy);
    for (const [x, y, ch] of cells) this.heSet(P, x, y, ch);
    this.heRotSet(P, E.cx, E.cy, E.rot);
    const blk = this.heBlocked(P, b);
    P.m = old; this.heRotSet(P, E.cx, E.cy, r0);
    if (blk) return { why: Tr`Buraya konursa ${blk} kapıdan ulaşılamaz kalır.`, foot };
    return { why: '', foot };
  },
  /* Bu karenin denetimi (imleç, seçim ya da plan değişince yeniden) */
  heState() {
    const E = this.homeEdit, key = E.sel + '|' + E.cx + ',' + E.cy + '|' + E.ver + '|' + E.col + '|' + E.side + '|' + (E.rot || 0);
    if (E.chkKey !== key) { E.chkKey = key; E.chk = this.heCheck(E); }
    return E.chk;
  },
  homeEditStart(h) {
    const b = this.homeBuilding(h), P = this.player;
    if (!b || this.insideB !== b) { UI.feed(Tr('Evi düzenlemek için içeride olmalısın.'), 'warn'); return false; }
    if (P.carry) { UI.feed(Tr('Elindekini bırakmadan evi düzenleyemezsin.'), 'warn'); return false; }
    if (this.homeEdit) return false;
    if (UI.isModal()) UI.closeAll();
    if (this.binoc) this.binocOff();
    this.cancelWheel();
    this.homePlan(h, b);
    h.store = h.store || {};
    // oyuncu kapının iç yanında, odaya dönük durur: bu karo hep boş kalır (kapı sütununun son iki sırası)
    const D = b.w >> 1, F = b.h - 2;
    P.x = (b.x + D) * TS + 8; P.y = (b.y + F) * TS + 10; P.ang = -Math.PI / 2; P.mv = 0; P.spd = 0; P.aiming = false; P.deadeye = false;
    if (P.lastPos) { P.lastPos.x = P.x; P.lastPos.y = P.y; }
    UI.curInteract = null;
    this.homeEdit = { h, b, cx: D, cy: Math.max(1, F - 2), sel: 'c', col: 0, rot: 0, side: 8, t: 0, hp: P.hp, rep: 0, rDown: false, rdrag: 0, ver: 0, msg: '', bad: false, msgT: 0 };
    const first = HE_ORDER.find(k => (h.store[k] || 0) > 0);
    if (first) this.homeEdit.sel = first;
    this.homeEditEl(true);
    Audio_.ui('pick');
    this.hintOnce('home_edit_keys', Input.device === 'touch'
      ? Tr('Odanın bir karosuna dokun: imleç oraya gider. Alttaki düğmelerle eşyayı koy, kaldır ya da katalogdan başka eşya seç. 3B\'de sağa sürüklersen kamera döner.')
      : Input.device === 'pad' ? Tr('Sol çubukla karoyu seç; alttaki düğmeler koyar, kaldırır ve kataloğu açar. 3B\'de sağ çubuk kamerayı döndürür.')
      : Tr('Fareyle karoyu seç: sol tık koyar, sağ tık kaldırır; 3B\'de sağ tuşla sürükleyince kamera döner. Yön tuşlarıyla da gezinebilirsin.'), 10);
    return true;
  },
  homeEditEnd(forced) {
    const E = this.homeEdit;
    if (!E) return true;
    if (E.ext) return this.homeExtEnd(forced);
    if (!forced && !E.biz && !this.heHasBed(E.h.plan)) { this.heMsg(Tr('Evde en az bir yatak olmalı: yatağı bir yere koy.'), true); Audio_.ui('error'); return false; }
    this.homeEdit = null;
    this.homeEditEl(false);
    if (E.biz) this.bizTouch(E.biz);
    if (!forced) { Audio_.ui('back'); UI.feed(E.biz ? Tr`🏪 ${this.bizName(E.biz)} yeni düzenine kavuştu.` : Tr('🏠 Evinin yeni düzeni hazır.')); }
    return true;
  },
  heMsg(t, bad) { const E = this.homeEdit; if (E) { E.msg = t; E.bad = !!bad; E.msgT = 3.5; } },
  /* Ustaların kalan işi: "yaklaşık N saat" */
  heRenoLeft(h) {
    let m = 0;
    for (const r of (h.plan && h.plan.reno) || []) m += r.need - r.done;
    return Tr`yaklaşık ${Math.max(0.5, Math.ceil(m / 30) / 2)} saat`;
  },
  /* Geçen oyun dakikaları (js/systems.js advanceClock): ustalar evin bölmelerini sırayla örer */
  homeRenoTick(mins) {
    for (const h of this.homes || []) {
      const R = h.plan && h.plan.reno;
      if (R && R.length && h.done && !h.sealed) this.homeRenoCredit(h, mins);
    }
  },
  homeRenoCredit(h, mins) {
    const P = h.plan;   // boy değişince planın dizileri yenilenir (homeResize): sıra her adımda P.reno'dan okunur
    let fin = 0, ext = false;
    while (mins > 0 && P.reno.length) {
      const r = P.reno[0], need = r.need - r.done;
      if (mins < need) { r.done += mins; break; }
      mins -= need; P.reno.shift(); fin++;
      if (r.t === 'x') { ext = true; this.homeExtFinish(h, r); }   // dış iş: boy, cephe, çatı...
      else (r.t === 'd' ? P.doors : P.walls).push([r.x, r.y, r.v]);
    }
    if (!fin) return;
    const b = this.homeBuilding(h);
    if (b) { this.world.refurnish(b); this.homeUnstick(b); }
    if (this.homeEdit && this.homeEdit.h === h) this.homeEdit.ver++;
    if (ext) UI.toast(Tr('Ev Yenilendi'), Tr`Ustalar ${this.homeName(h)} için tasarladığın işi bitirdi.`, 'ok');
    else if (!P.reno.length) UI.feed(Tr`🔨 Ustalar ${this.homeName(h)} içindeki işi bitirdi.`);
    if (b && this.insideB === b) Audio_.play('hammer', { vol: 0.8 }) || Audio_.thud(0.15);
  },
  /* Yeni örülen bölmenin bandında kalan oyuncu ve evdekiler en yakın boş karoya çekilir */
  homeUnstick(b) {
    const W = this.world;
    for (const e of [this.player, ...this.ents.filter(e => e.kind === 'npc' && !e.dead && W.buildingAtPx(e.x, e.y) === b)]) {
      if (!e || !W.blocked(e.x, e.y, 3)) continue;
      let best = null, bd = 1e9;
      for (let ly = 1; ly < b.h; ly++) for (let lx = 1; lx < b.w - 1; lx++) {
        const x = (b.x + lx) * TS + 8, y = (b.y + ly) * TS + 8;
        if (W.blocked(x, y, 4)) continue;
        const d = dist2(x, y, e.x, e.y);
        if (d < bd) { bd = d; best = [x, y]; }
      }
      if (best) { e.x = best[0]; e.y = best[1]; }
    }
  },
  /* Ustalarla bir saat çalış: o saatte iş iki kat ilerler */
  homeRenoWork(h) {
    const P = this.player, R = h.plan && h.plan.reno;
    if (!R || !R.length) { UI.feed(Tr('Ustaların bekleyen işi yok.')); return false; }
    if (h.sealed) { UI.feed(Tr('Yapın mühürlü. İnşaat durdu.'), 'warn'); return false; }
    if (P.energy < 10) { UI.feed(Tr('Çalışamayacak kadar yorgunsun.'), 'warn'); return false; }
    P.energy = Math.max(0, P.energy - 8); P.hunger = Math.max(0, P.hunger - 3); P.thirst = Math.max(0, P.thirst - 4);
    this.skillXp('strength', 3);
    Audio_.play('hammer') || Audio_.thud(0.25);
    this.homeRenoCredit(h, 60);   // senin bir saatin
    this.advanceClock(60);        // ustalar da o saati çalışır
    UI.feed(R.length ? Tr`🔨 Ustalarla bir saat çalıştın. Kalan iş: ${this.heRenoLeft(h)}.` : Tr('🔨 Ustalarla bir saat çalıştın.'));
    return true;
  },
  /* Seçili eşyayı imlecin yerine koy */
  homeEditPlace() {
    const E = this.homeEdit, h = E.h, P = h.plan, k = E.sel, st = this.heState();
    if (st.why) { this.heMsg(st.why, true); Audio_.ui('error'); return false; }
    if (HOME_BUILD[k]) {
      // yapı işi: parası peşin, ustalar sırayla örer (iskeleti hemen görünür)
      const B = HOME_BUILD[k], e = st.foot.edge;
      if (!this.spend(B.p)) { this.heMsg(Tr`Yeterli paran yok: ${B.n} ${fmtMoney(B.p)}.`, true); return false; }
      P.reno.push({ t: k === 'Y2' ? 'd' : 'w', x: e.x, y: e.y, v: e.v, need: Math.round(B.hrs * 60), done: 0 });
      E.ver++;
      this.world.refurnish(E.b);
      Audio_.ui('cash');
      this.heMsg(Tr`${B.n}: ustalar işe koyuldu. Sıradaki işlerle birlikte ${this.heRenoLeft(h)}.`);
      return true;
    }
    const free = (h.store[k] || 0) > 0, price = this.hePrice(k);
    if (!free && !this.spend(price)) { this.heMsg(Tr`Yeterli paran yok: ${this.heName(k)} ${fmtMoney(price)}.`, true); return false; }
    if (free) { h.store[k]--; if (!h.store[k]) delete h.store[k]; }
    if (HOME_RUGS[k]) { const f = st.foot; P.rug.push([f.x + 0.12, f.y + 0.12, f.w - 0.24, f.h - 0.24, HOME_RUGS[k].k, RUG_COLS[E.col]]); }
    else { for (const [x, y, ch] of this.heCells(k, E.cx, E.cy, E.rot)) this.heSet(P, x, y, ch); this.heRotSet(P, E.cx, E.cy, E.rot); }
    if (E.biz) this.bizPlaced(E.biz, k, free);
    E.ver++;
    this.world.refurnish(E.b);
    Audio_.thud(0.18);
    if (!free) Audio_.ui('cash');
    this.heMsg(free ? Tr`${this.heName(k)} yerine kondu.` : Tr`${this.heName(k)} alındı ve yerine kondu: ${fmtMoney(price)}.`);
    return true;
  },
  /* İmlecin karosundaki eşyayı (yoksa en üstteki halıyı) kaldır: depoya gider ve elde kalır */
  homeEditRemove() {
    const E = this.homeEdit, h = E.h, P = h.plan;
    if (HOME_BUILD[E.sel]) {
      // yapı aracında: kenardaki bölme kalkar (bitmemişse para geri, bitmişse yıkılır)
      const e = this.heEdge(E), at = this.heEdgeOk(E.b, e) && this.heEdgeAt(P, e);
      if (!at) { this.heMsg(Tr('Bu kenarda kaldırılacak bir bölme yok.'), true); Audio_.ui('error'); return false; }
      const r = at.list.splice(at.i, 1)[0];
      if (at.k === 'r') { const k2 = r.t === 'd' ? 'Y2' : 'Y1'; this.player.money += this.hePrice(k2); this.heMsg(Tr`Vazgeçildi: ${this.heName(k2)} parası geri verildi.`); }
      else this.heMsg(at.k === 'd' ? Tr('Kapı söküldü.') : Tr('Bölme yıkıldı.'));
      E.ver++;
      this.world.refurnish(E.b);
      Audio_.thud(0.2);
      return true;
    }
    const it = this.heItemAt(P, E.cx, E.cy);
    let k = null;
    if (it && E.biz && !BIZ_EQ[it.k]) { this.heMsg(Tr('Bu dükkânın demirbaşı: yerinden oynatılamaz.'), true); Audio_.ui('error'); return false; }
    if (it) { for (const [x, y] of it.cells) this.heSet(P, x, y, '.'); this.heRotSet(P, it.x, it.y, 0); k = it.k; E.rot = it.r; }
    else {
      const ri = this.heRugAt(P, E.cx, E.cy);
      if (ri < 0) { this.heMsg(Tr('Burada kaldırılacak bir şey yok.'), true); Audio_.ui('error'); return false; }
      const r = P.rug.splice(ri, 1)[0], ci = RUG_COLS.indexOf(r[5]);
      k = this.heRugId(r);
      if (ci >= 0) E.col = ci;
    }
    h.store[k] = (h.store[k] || 0) + 1;
    E.sel = k; E.ver++;
    if (E.biz) this.bizTouch(E.biz);
    this.world.refurnish(E.b);
    Audio_.thud(0.12);
    this.heMsg(Tr`${this.heName(k)} depoya kaldırıldı; başka yere koyabilirsin.`);
    return true;
  },
  /* Depodaki eşyayı yarı fiyatına sat */
  heSell(k) {
    const E = this.homeEdit, h = E && E.h;
    if (!h) return false;
    const n = h.store[k] || 0;
    if (!n) { UI.feed(Tr('Depoda bundan yok.'), 'warn'); return false; }
    if (k === 'B' && !E.biz && !this.heHasBed(h.plan) && n <= 1) { UI.feed(Tr('Evde başka yatak yok: önce bir yatak koy.'), 'warn'); Audio_.ui('error'); return false; }
    h.store[k] = n - 1;
    if (!h.store[k]) delete h.store[k];
    this.earn(Math.round(this.hePrice(k) * 50) / 100, Tr`${this.heName(k)} satıldı`);
    E.ver++;
    return true;
  },
  heCycle(d) {
    const E = this.homeEdit, ORD = this.heOrder(), i = ORD.indexOf(E.sel);
    E.sel = ORD[(i + d + ORD.length) % ORD.length];
    if (HOME_BUILD[E.sel]) this.heFixSide(E);
    E.msg = ''; Audio_.ui('move');
  },
  /* Döndür: imlecin üstündeki eşya yerinde döner (iki karoluk eşya sığan ilk yöne); boş yerde elde tutulan eşya ya da halı.
     Bölme ve kapıda kenar değişir */
  heRotate(d = 1) {
    const E = this.homeEdit, P = E.h.plan;
    if (HOME_BUILD[E.sel]) { this.heColor(d); return true; }
    const it = this.heItemAt(P, E.cx, E.cy);
    if (!it) { E.rot = ((E.rot || 0) + d + 4) % 4; E.msg = ''; Audio_.ui('move'); return true; }
    if (E.biz && !BIZ_EQ[it.k]) { this.heMsg(Tr('Bu dükkânın demirbaşı: yerinden oynatılamaz.'), true); Audio_.ui('error'); return false; }
    const s = { cx: E.cx, cy: E.cy, sel: E.sel, rot: E.rot };
    for (const [x, y] of it.cells) this.heSet(P, x, y, '.');
    this.heRotSet(P, it.x, it.y, 0);
    let ok = -1;
    Object.assign(E, { cx: it.x, cy: it.y, sel: it.k });
    for (let n = 1; n < 4 && ok < 0; n++) { E.rot = (it.r + d * n + 8) % 4; if (!this.heCheck(E).why) ok = E.rot; }
    Object.assign(E, s);
    const r = ok < 0 ? it.r : ok;
    for (const [x, y, ch] of this.heCells(it.k, it.x, it.y, r)) this.heSet(P, x, y, ch);
    this.heRotSet(P, it.x, it.y, r);
    E.ver++;
    if (ok < 0) { this.heMsg(Tr`${this.heName(it.k)} burada dönemiyor: çevresinde yer yok.`, true); Audio_.ui('error'); return false; }
    E.rot = r;
    this.world.refurnish(E.b);
    Audio_.thud(0.1); this.heMsg(Tr`${this.heName(it.k)} döndürüldü.`);
    return true;
  },
  heColor(d = 1) {
    const E = this.homeEdit;
    if (HOME_BUILD[E.sel]) {   // yapı aracında: imlecin kenarı döner (kuzey, doğu, güney, batı; dış duvarlar atlanır)
      for (let k = 1; k <= 4; k++) { const v = HE_SIDES[(HE_SIDES.indexOf(E.side) + d * k + 8) % 4], s0 = E.side; E.side = v; if (this.heEdgeOk(E.b, this.heEdge(E))) break; E.side = s0; }
      E.msg = ''; Audio_.ui('move'); return;
    }
    if (!HOME_RUGS[E.sel]) return;
    E.col = (E.col + d + RUG_COLS.length) % RUG_COLS.length; Audio_.ui('move');
  },
  /* Ekran noktası (CSS pikseli) → imleç karosu; 2D'de tuval yakınlaşması, 3B'de kamera hesaba katılır */
  homeEditPoint(sx, sy) {
    const E = this.homeEdit;
    if (!E || E.ext) return false;
    const r = this.canvasRect(), k = this.vw / r.width, mx = (sx - r.left) * k, my = (sy - r.top) * k;
    let wx, wy;
    if (typeof D3 !== 'undefined' && D3.on3D && D3.on3D()) [wx, wy] = D3.s2w(mx, my, 0);
    else { wx = mx + this.cam.ox; wy = my + this.cam.oy; }
    const b = E.b, lx = Math.floor(wx / TS) - b.x, ly = Math.floor(wy / TS) - b.y;
    if (lx < 1 || lx > b.w - 2 || ly < 1 || ly > b.h - 1) return false;
    if (lx !== E.cx || ly !== E.cy) { E.cx = lx; E.cy = ly; E.msg = ''; }
    if (HOME_BUILD[E.sel]) {
      // yapı aracı: karonun noktaya en yakın (geçerli) kenarı
      const fx = wx / TS - b.x - lx, fy = wy / TS - b.y - ly, d = { 1: fy, 2: 1 - fy, 4: fx, 8: 1 - fx };
      const order = HE_SIDES.slice().sort((p, q) => d[p] - d[q]);
      if (order[0] !== E.side) E.msg = '';
      this.heFixSide(E, order.find(v => { const s0 = E.side; E.side = v; const ok = this.heEdgeOk(b, this.heEdge(E)); E.side = s0; return ok; }));
    }
    return true;
  },
  /* Düzenleme arayüzünden gelen eylemler (düğmeler ve tuşlar) */
  homeEditAct(a, el) {
    const E = this.homeEdit;
    if (!E || UI.isModal()) return;
    if (E.ext) { this.homeExtAct(a, el); return; }
    switch (a) {
      case 'place': this.homeEditPlace(); break;
      case 'remove': this.homeEditRemove(); break;
      case 'cat': UI.openHomeCatalog(); break;
      case 'prev': this.heCycle(-1); break;
      case 'next': this.heCycle(1); break;
      case 'color': this.heColor(1); break;
      case 'rot': this.heRotate(1); break;
      case 'help': this.homeRenoWork(E.h); break;
      case 'done': this.homeEditEnd(); break;
    }
  },
  /* Her karede (oyuncu güncellemesinin yerine) */
  homeEditUpdate(dt) {
    const E = this.homeEdit, P = this.player, I = Input;
    if (!E) return;
    if (E.ext) { this.homeExtUpdate(dt); return; }
    // zorla bitir: hasar, ölüm, binadan çıkış, yapı mühürlendi
    if (P.hp < E.hp - 0.5 || P.hp <= 0 || this.state !== 'play' || this.insideB !== E.b || (E.biz ? !this.biz.includes(E.biz) : !E.h.done || E.h.sealed)) { this.homeEditEnd(true); return; }
    E.hp = P.hp; E.t += dt;
    P.mv = 0; P.spd = 0;
    if (E.msgT > 0 && (E.msgT -= dt) <= 0) E.msg = '';
    const pad = I.device === 'pad';
    if (E.t > 0.2) {
      if (I.pressed('back') || I.keyTap('Escape')) { I.consume('back'); I.consume('pause'); this.homeEditEnd(); return; }
      if (I.keyTap('Tab') || I.padTap(PS.TRI)) { UI.openHomeCatalog(); return; }
      if (I.keyTap('KeyE', 'Enter', 'Space', 'NumpadEnter') || I.padTap(PS.X)) this.homeEditPlace();
      else if (I.keyTap('KeyX', 'Delete') || I.padTap(PS.SQ)) this.homeEditRemove();
      if (I.keyTap('KeyQ') || I.padTap(PS.L1) || I.mouse.wheel < 0) this.heCycle(-1);
      if (I.keyTap('KeyT') || I.padTap(PS.R1) || I.mouse.wheel > 0) this.heCycle(1);
      if (I.keyTap('KeyR') || I.padTap(PS.R3)) this.heRotate(1);
      if (I.keyTap('KeyC') || I.padTap(PS.R2)) { if (HOME_RUGS[E.sel] || HOME_BUILD[E.sel]) this.heColor(1); else this.heRotate(1); }
      if ((I.keyTap('KeyH') || I.padTap(PS.L2)) && (E.h.plan.reno || []).length) this.homeRenoWork(E.h);
    }
    // imleç: yön tuşları ve sol çubuk (basılı tutunca yinelenir; 3B'de kameraya göre)
    const mv = I.moveVec();
    if (mv.m > 0.5) {
      if (E.rep <= 0) {
        let vx = mv.x, vy = mv.y;
        const yaw = typeof D3 !== 'undefined' && D3.radarRot ? D3.radarRot() : 0;   // 3B: yukarı tuşu kameranın baktığı yön
        if (yaw) { const c = Math.cos(-yaw), s = Math.sin(-yaw); [vx, vy] = [vx * c - vy * s, vx * s + vy * c]; }
        const dx = Math.abs(vx) >= Math.abs(vy) ? Math.sign(vx) : 0, dy = dx ? 0 : Math.sign(vy);
        E.cx = clamp(E.cx + dx, 1, E.b.w - 2); E.cy = clamp(E.cy + dy, 1, E.b.h - 1);
        if (HOME_BUILD[E.sel]) this.heFixSide(E);
        E.rep = E.held ? 0.11 : 0.32; E.held = true; E.msg = '';
        Audio_.ui('move');
      }
      E.rep -= dt;
    } else { E.rep = 0; E.held = false; }
    if (!pad) this.homeEditMouse();
    // 3B'de kolun sağ çubuğu kamerayı döndürür (tam itince saniyede ~3 radyan)
    else if (typeof D3 !== 'undefined' && D3.on3D && D3.on3D() && Math.abs(I.axes[2]) > 0.2) D3.lookBy(I.axes[2] * 900 * dt, 0);
    this.homeEditHud();
  },
  /* Fare: imleç fareyi izler (arayüzün üstünde değilken); sol tık koyar, sağ tık kaldırır (3B'de sağ tuşla sürükleyince
     kamera döner, bırakınca kaldırmaz) */
  homeEditMouse() {
    const E = this.homeEdit, I = Input, M = I.mouse;
    if (I.device === 'touch' || E.ext) return;
    const el = document.getElementById('hedit'), r = el && el.getBoundingClientRect(), over = !!r && M.x >= r.left && M.x <= r.right && M.y >= r.top && M.y <= r.bottom;
    if (M.moved && !over && !(E.rDown && E.rdrag >= 8)) this.homeEditPoint(M.x, M.y);   // kamerayı döndürürken imleç kaymasın
    if (I.justMouse[0] && !over && E.t > 0.2 && this.homeEditPoint(M.x, M.y)) this.homeEditPlace();
    if (I.justMouse[2] && !over) { E.rDown = true; E.rdrag = 0; }
    if (E.rDown && !M.b[2]) { E.rDown = false; if (E.rdrag < 8 && this.homeEditPoint(M.x, M.y)) this.homeEditRemove(); }
  },
  /* 3B: elde tutulan eşyanın modeli için bilgi (js/view3d.js) ya da null */
  homeEditGhost() {
    const E = this.homeEdit;
    if (!E || E.ext) return null;
    const st = this.heState(), b = E.b, k = E.sel, lift = 2.2 + Math.sin(this.t * 4) * 1.2;
    if (st.occ || st.out) return null;
    if (HOME_BUILD[k]) {
      const e = st.foot.edge, t = k === 'Y2' ? 'd' : 'w';
      return { key: 'y' + t + e.v, b, wall: { t, v: e.v }, x: (b.x + e.x) * TS, z: (b.y + e.y) * TS, lift: 0.6 + Math.sin(this.t * 4) * 0.6 };
    }
    if (HOME_RUGS[k]) {
      const f = st.foot, R = HOME_RUGS[k];
      if (!f.ok) return null;
      return { key: 'r' + k + E.col + (E.rot & 1) + (richB(b) ? 'L' : ''), b, rug: { w: f.w - 0.24, h: f.h - 0.24, k: R.k, col: RUG_COLS[E.col] }, x: (b.x + f.x + 0.12) * TS, z: (b.y + f.y + 0.12) * TS, lift: 0.8 + lift * 0.3 };
    }
    const W = this.world, at = (x, y) => W.obj[(b.y + y) * WW + b.x + x];
    const r = E.rot || 0;
    return { key: k + r + '@' + E.cx + ',' + E.cy + ':' + at(E.cx - 1, E.cy) + ',' + at(E.cx + 1, E.cy) + ',' + at(E.cx, E.cy - 1) + ',' + at(E.cx, E.cy + 1), b, o: INT_KEY[k], rot: r, lx: E.cx, ly: E.cy, x: (b.x + E.cx) * TS + 8, z: (b.y + E.cy) * TS + 8, lift };
  },
  /* İmlecin karoları (2D'de elde tutulan eşyanın soluk resmi de): ctx dünya koordinatında; 3B'de izdüşüren bağlam */
  homeEditDraw(X, d3) {
    const E = this.homeEdit;
    if (!E) return;
    if (E.ext) { this.homeExtDraw(X, d3); return; }
    const st = this.heState(), b = E.b, k = E.sel, f = st.foot, W = this.world, t = this.t;
    const rp = (x, y, w, h, col, dash) => {   // dünya pikseli dikdörtgeni
      const ax = x + 0.5, ay = y + 0.5, bx = x + w - 0.5, by = y + h - 0.5;
      X.strokeStyle = col; X.lineWidth = 1; X.setLineDash(dash ? [3, 2] : []);
      X.beginPath(); X.moveTo(ax, ay); X.lineTo(bx, ay); X.lineTo(bx, by); X.lineTo(ax, by); X.closePath(); X.stroke();
    };
    if (HOME_BUILD[k]) {
      // yapı aracı: imlecin kenarındaki bant (bölmenin duracağı yer); 2D'de soluk duvar ya da kapı
      const e = f.edge, ok = this.heEdgeOk(b, e), at = ok && this.heEdgeAt(E.h.plan, e);
      const x = (b.x + e.x) * TS, y = (b.y + e.y) * TS, band = e.v === 1 ? [x, y, 16, 6] : [x + 11, y, 5, 16];
      if (!d3 && ok && !at) {
        X.globalAlpha = 0.85;
        if (k === 'Y2') Spr.homeDoor(X, x, y, e.v); else { X.fillStyle = '#3a2818'; X.fillRect(band[0], band[1], band[2], band[3]); X.fillStyle = 'rgba(255,220,170,0.2)'; X.fillRect(band[0], band[1], band[2], 1); }
        X.globalAlpha = 1;
      }
      const pulse = 0.75 + Math.sin(t * 6) * 0.2;
      rp(band[0] - 1, band[1] - 1, band[2] + 2, band[3] + 2, at ? 'rgba(240,196,96,0.95)' : st.why ? `rgba(232,92,72,${pulse})` : `rgba(150,230,120,${pulse})`, !at);
      rp((b.x + E.cx) * TS, (b.y + E.cy) * TS, TS, TS, 'rgba(240,230,200,0.35)', true);   // imlecin karosu (soluk)
      X.setLineDash([]);
      return;
    }
    if (!d3 && !st.occ && !st.out) {
      const lift = 2 + Math.sin(t * 4) * 1;
      if (HOME_RUGS[k]) {
        if (f.ok) { const cv = this.heRugCanvas(k, RUG_COLS[E.col], richB(b)), x = (b.x + f.x + 0.12) * TS, y = (b.y + f.y + 0.12) * TS; X.globalAlpha = 0.92; X.drawImage(cv.c, x - cv.px, y - cv.py - 1); X.globalAlpha = 1; }
      } else {
        const o = INT_KEY[k], tx = b.x + E.cx, ty = b.y + E.cy, cx = tx * TS + 8, cy = ty * TS + 8;
        Spr.shadow(X, cx, cy + 5, 6, 2.2, 0.3);
        X.globalAlpha = 0.88;
        try { Spr.furn(X, o, cx, cy - lift, W, ty * WW + tx, b, hash2(tx, ty, 17)); } catch (e) {}
        X.globalAlpha = 1;
      }
    }
    // kaldırılabilecek eşya: amber çerçeve
    const it = this.heItemAt(E.h.plan, E.cx, E.cy);
    const rect = (x0, y0, w, h, col, dash) => {
      const ax = (b.x + x0) * TS + 0.5, ay = (b.y + y0) * TS + 0.5, bx = ax + w * TS - 1, by = ay + h * TS - 1;
      X.strokeStyle = col; X.lineWidth = 1; X.setLineDash(dash ? [3, 2] : []);
      X.beginPath(); X.moveTo(ax, ay); X.lineTo(bx, ay); X.lineTo(bx, by); X.lineTo(ax, by); X.closePath(); X.stroke();
    };
    if (it) { const xs = it.cells.map(c => c[0]), ys = it.cells.map(c => c[1]); rect(Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs) + 1, Math.max(...ys) - Math.min(...ys) + 1, 'rgba(240,196,96,0.95)', false); }
    const pulse = 0.75 + Math.sin(t * 6) * 0.2;
    rect(f.x, f.y, f.w, f.h, st.why ? `rgba(232,92,72,${pulse})` : `rgba(150,230,120,${pulse})`, true);
    X.setLineDash([]);
    // önünün baktığı yer: karonun önünde küçük ok (elde tutulanın, eşyanın üstündeyken onun)
    if (!HOME_RUGS[k] && (it || !st.occ)) {
      const r = it ? it.r : E.rot || 0, hx = it ? it.x : E.cx, hy = it ? it.y : E.cy, c0 = it ? it.cells : this.heCells(k, hx, hy, r), far = c0.length > 1 && HE_TWO[it ? it.k : k][1] ? c0[1] : c0[0];
      const [dx, dy] = heTurn(0, 1, r), ax = (b.x + far[0]) * TS + 8 + dx * 9.5, ay = (b.y + far[1]) * TS + 8 + dy * 9.5;
      X.fillStyle = it ? 'rgba(240,196,96,0.95)' : st.why ? `rgba(232,92,72,${pulse})` : `rgba(150,230,120,${pulse})`;
      X.beginPath(); X.moveTo(ax + dx * 4, ay + dy * 4); X.lineTo(ax - dy * 3.4, ay + dx * 3.4); X.lineTo(ax + dy * 3.4, ay - dx * 3.4); X.closePath(); X.fill();
    }
  },
  /* 2D önizleme ve katalog için halının resmi (IntDeco.rugAt ile aynı desen); kısa kenarlarda saçak payı */
  heRugCanvas(k, col, rich) {
    const key = k + col + (rich ? 'L' : ''), C = this._heRug || (this._heRug = new Map());
    let r = C.get(key);
    if (r) return r;
    const R = HOME_RUGS[k], w = Math.round((R.w - 0.24) * TS), h = Math.round((R.h - 0.24) * TS), long = w >= h, px = long ? 2 : 0, py = long ? 0 : 2;
    const c = makeCanvas(w + px * 2, h + py * 2), g = c.getContext('2d'), img = g.createImageData(c.width, c.height), d = img.data;
    const rr = { x: 0, y: 0, w, h, k: R.k, c: IntDeco.rgb(col), a: IntDeco.rgb(rich ? '#c8a050' : '#d8c8a0') };
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
      const v = IntDeco.rugAt(null, rr, x - px + 0.5, y - py + 0.5);
      if (!v) continue;
      const i = (y * c.width + x) * 4;
      d[i] = v[0] * 255; d[i + 1] = v[1] * 255; d[i + 2] = v[2] * 255; d[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    r = { c, px, py };
    C.set(key, r);
    return r;
  },
  /* Katalog ve arayüz için eşyanın küçük resmi (2D eşya resmi, saydam kenarları kırpılmış) */
  heThumb(k) {
    const C = this._heTh || (this._heTh = new Map()), E = this.homeEdit, col = HOME_RUGS[k] ? RUG_COLS[E ? E.col : 0] : '', key = k + col;
    let u = C.get(key);
    if (u) return u;
    const cv = makeCanvas(64, 64), g = cv.getContext('2d');
    g.imageSmoothingEnabled = false;
    try {
      if (HOME_RUGS[k]) { const r = this.heRugCanvas(k, col, false), s = Math.min(60 / r.c.width, 60 / r.c.height); g.drawImage(r.c, (64 - r.c.width * s) / 2, (64 - r.c.height * s) / 2, r.c.width * s, r.c.height * s); }
      else if (HOME_BUILD[k]) {   // önden görünüş: tahta bölme ya da kasası ve aralık kanadıyla kapı
        g.scale(3, 3);
        const R = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
        R('#6e5236', 0, 18, 21, 2);                                   // döşeme
        if (k === 'Y2') {
          R('#14100c', 6, 4, 9, 14); R('rgba(255,220,170,0.12)', 11, 4, 4, 14);   // ardındaki oda
          R('#2a1a10', 4, 2, 2, 16); R('#2a1a10', 15, 2, 2, 16); R('#2a1a10', 4, 1, 13, 3);   // kasa
          R('#8a6a44', 4, 17, 13, 1);                                 // eşik
          R('#7a5032', 6, 4, 5, 13); R('#5e3c24', 7, 6, 3, 4); R('#5e3c24', 7, 11, 3, 4);   // kanat ve aynaları
          R('#9a6a42', 10, 4, 1, 13); R('#e0b860', 9, 10, 1, 1);      // kanadın kenarı, tokmak
        } else {
          R('rgba(0,0,0,0.3)', 2, 18, 17, 1);
          R('#7a5a3c', 2, 4, 17, 14);
          for (const y of [7, 10, 13]) R('#5e4430', 2, y, 17, 1);     // tahta araları
          R('#8f6c4a', 2, 4, 17, 1); R('#3a2818', 1, 2, 19, 2); R('#3a2818', 2, 17, 17, 1);   // üst kuşak, süpürgelik
        }
      }
      else {
        const fw = { obj: new Uint8Array(WW * 4), searched: null }, fb = { type: 'hs_cabin', tier: 'std', x: 0, y: 0, w: 7, h: 6, def: BUILDINGS.hs_cabin };
        g.scale(2, 2);
        Spr.furn(g, INT_KEY[k], k === 'l' ? 8 : 16, k === 'B' ? 10 : 18, fw, WW + 3, fb, 0.3);
      }
    } catch (e) {}
    // saydam kenarları kırp
    const d = g.getImageData(0, 0, 64, 64).data;
    let x0 = 64, y0 = 64, x1 = -1, y1 = -1;
    for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) if (d[(y * 64 + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) { x0 = y0 = 0; x1 = y1 = 63; }
    const o = makeCanvas(x1 - x0 + 1, y1 - y0 + 1);
    o.getContext('2d').drawImage(cv, -x0, -y0);
    u = o.toDataURL();
    C.set(key, u);
    return u;
  },
  /* Katalogda seçili eşyanın yan bilgisi */
  heSide(k) {
    const E = this.homeEdit, n = E ? E.h.store[k] || 0 : 0, F_ = this.heDef(k), R = HOME_RUGS[k], p = this.hePrice(k);
    const Bd = HOME_BUILD[k], d = R ? Tr`${R.w}×${R.h} karo. Rengini düzenlerken seçersin.` : F_ && !Bd ? F_.d || '' : Bd ? `${Bd.d} ${Tr`Yapımı ${Bd.hrs} saat sürer; yanında çalışırsan hızlanır.`}` : '';
    return `<div class="ps-big"><img class="hf-big" src="${this.heThumb(k)}" alt=""></div><div class="ps-t">${this.heName(k)}</div>${d ? `<div class="ps-d">${d}</div>` : ''}${E && E.biz && BIZ_EQ[k] ? `<div class="ps-e">${UI.fbEqFx(BIZ_EQ[k]).join('<br>')}</div>` : ''}`
      + `<div class="ps-e">${Tr`Fiyat: ${fmtMoney(p)}`}${n ? `<br>${Tr`Depoda: ${n} · satarsan ${fmtMoney(p / 2)}`}` : ''}</div>`;
  },
  /* Ekrandaki düzenleme paneli (alt ortada): seçili eşya, fiyatı ya da depodaki sayısı, durum ve düğmeler */
  homeEditEl(on, away) {
    let el = document.getElementById('hedit');
    if (on && el && el._on) { if (el._away !== !!away) { el._away = !!away; el.classList.toggle('hidden', !!away); } return; }   // her karede: yalnız pencere açılıp kapanınca
    document.body.classList.toggle('hedit-on', !!on);
    if (!on) { if (el) { el.classList.add('hidden'); el._on = false; } this._heSig = ''; return; }
    const ext = !!(this.homeEdit && this.homeEdit.ext);
    if (!el) {
      el = document.createElement('div'); el.id = 'hedit';
      el.addEventListener('click', (e) => { const a = e.target.closest && e.target.closest('[data-he]'); if (a) { Audio_.unlock(); this.homeEditAct(a.dataset.he, a); } });
      // panelin üstündeki tıklama oyuna (koy/kaldır) gitmesin
      for (const ev of ['mousedown', 'mouseup', 'pointerdown', 'contextmenu', 'wheel']) el.addEventListener(ev, (e) => e.stopPropagation());
      document.body.appendChild(el);
    }
    el.classList.remove('hidden');
    el.classList.toggle('ext', ext);   // evin dışı: sağda dikey panel (ev ekranın ortasında görünsün)
    el._on = true; el._away = false;
    this._heSig = '';
    this.homeEditHud();
  },
  homeEditHud() {
    const E = this.homeEdit, el = document.getElementById('hedit');
    if (!E || !el) return;
    if (E.ext) { this.homeExtHud(el); return; }
    const I = Input, k = E.sel, n = E.h.store[k] || 0, st = this.heState(), P = this.player, rug = !!HOME_RUGS[k], build = !!HOME_BUILD[k];
    const it = build ? null : this.heItemAt(E.h.plan, E.cx, E.cy);
    const ed = build && this.heEdgeOk(E.b, st.foot.edge) ? this.heEdgeAt(E.h.plan, st.foot.edge) : null;
    const edMsg = ed && (ed.k === 'r' ? Tr`Ustalar burada çalışıyor (%${Math.round(ed.list[ed.i].done / ed.list[ed.i].need * 100)}). Kaldırırsan vazgeçilir, para geri gelir.`
      : ed.k === 'd' ? Tr('Burada kapı var. Kaldırırsan sökülür.') : Tr('Burada bölme var. Kaldırırsan yıkılır.'));
    const msg = E.msg || edMsg || st.why || (it ? Tr`Burada: ${this.heName(it.k)}. Kaldırırsan depoya gider.` : build ? (k === 'Y2' ? Tr('Kapı buraya konabilir.') : Tr('Bölme buraya örülebilir.')) : rug ? Tr('Halı buraya serilebilir.') : Tr('Buraya konabilir.'));
    const bad = E.msg ? E.bad : !ed && !!st.why;
    const R = E.h.plan.reno || [], left = R.length ? this.heRenoLeft(E.h) : '', pct = R.length ? Math.round(R[0].done / R[0].need * 100) : 0;
    const sig = [k, n, E.col, Math.round(P.money * 100), msg, bad, I.device, typeof I18N !== 'undefined' ? I18N.lang : '', R.length, left, pct].join('|');
    if (sig === this._heSig) return;
    this._heSig = sig;
    const g = (kb, pad) => I.device === 'pad' ? I.padGlyph(pad) : I.device === 'touch' ? '' : I.kbGlyph(kb);
    const btn = (a, gl, label, cls = '') => `<button type="button" class="he-btn ${cls}" data-he="${a}">${gl}<span>${label}</span></button>`;
    const cost = build ? `${fmtMoney(this.hePrice(k))} · ${Tr`${HOME_BUILD[k].hrs} saat`}` : n ? Tr`Depoda: ${n}` : fmtMoney(this.hePrice(k));
    const reno = R.length ? `<div class="he-reno"><span>${Tr`🔨 Ustalar çalışıyor: ${R.length} iş, ${left}`}</span><i style="width:${pct}%"></i>${btn('help', g('KeyH', PS.L2), Tr('Yardım Et (1 saat)'))}</div>` : '';
    const sw = rug ? `<span class="he-sw" style="background:${RUG_COLS[E.col]}"></span>` : '';
    el.innerHTML = `<div class="he-top"><img class="he-ic" src="${this.heThumb(k)}" alt=""><div class="he-t"><b>${this.heName(k)}${sw}</b><span>${cost}</span></div><div class="he-w"><span>${Tr('Cüzdan')}</span><b>${fmtMoney(P.money)}</b></div></div>
      <div class="he-msg${bad ? ' bad' : ''}">${msg}</div>${reno}
      <div class="he-row">${btn('prev', g('KeyQ', PS.L1), '◀', 'sq')}${btn('next', g('KeyT', PS.R1), '▶', 'sq')}${btn('place', g('KeyE', PS.X), build ? Tr('Ör') : Tr('Koy'), 'go')}${build ? '' : btn('rot', g('KeyR', PS.R3), Tr('Döndür'))}${btn('remove', g('KeyX', PS.SQ), Tr('Kaldır'))}${btn('cat', g('Tab', PS.TRI), Tr('Katalog'))}${rug ? btn('color', g('KeyC', PS.R2), Tr('Renk')) : build ? btn('color', g('KeyC', PS.R2), Tr('Kenar')) : ''}${btn('done', g('Escape', PS.O), Tr('Bitir'), 'end')}</div>`;
  },

  /* ---------------- evin dışını tasarlama (dünyada, evin önünde) ----------------
     Satırlar: boy, iç döşeme, cephe ve rengi, çatı ve rengi, pervaz, veranda. Değişiklik evde hemen görünür (önizleme),
     yeni boy arsada iple ve kazıklarla çizilir; döküm metrekareyle. Yaptır: para ödenir, ustalar saatler ya da günler
     içinde bitirir (beklerken ev eski hâlinde). Bekleyen dış işi yeni tasarım değiştirir (eskisinin parası geri). */
  homeExtNear() {
    const P = this.player;
    if (!P || P.riding || P.carry || this.insideB || this.state !== 'play') return null;
    const tx = P.x >> 4, ty = P.y >> 4;
    return (this.homes || []).find(h => { if (!h.done || h.sealed || h.bk !== undefined) return false; const A = this.homeArea(h); return tx >= A.x && tx < A.x + A.w && ty >= A.y - 1 && ty <= A.y + A.h + (h.box ? 2 : 0); }) || null;   // alınan kasaba evinin dışı kasabanındır
  },
  homeExtStart(h) {
    const b = this.homeBuilding(h), P = this.player, W = this.world;
    if (!b || !h.done || h.sealed || h.bk !== undefined) return false;
    if (this.insideB || P.riding) { UI.feed(Tr('Evin dışını tasarlamak için önünde, yaya durmalısın.'), 'warn'); return false; }
    if (P.carry) { UI.feed(Tr('Elindekini bırakmadan evi tasarlayamazsın.'), 'warn'); return false; }
    if (this.homeEdit) return false;
    if (UI.isModal()) UI.closeAll();
    if (this.binoc) this.binocOff();
    this.cancelWheel();
    const P_ = this.homePlan(h, b), base = Object.assign({}, this.homeExtOf(h), { fin: h.tier || 'std' });
    const job = (P_.reno || []).find(r => r.t === 'x');
    const draft = job ? Object.assign({}, base, job.ext, { fin: job.fin || base.fin }) : Object.assign({}, base);
    // oyuncu evin önündeki patikada, eve dönük durur: ev ekranın ortasında görünür
    const py = Math.min(b.y + b.h + 3, h.box ? 1e9 : h.ty + HOME_FH) * TS + 8, px = b.door.x;
    if (!W.blocked(px, py, 4)) { P.x = px; P.y = py; if (P.lastPos) { P.lastPos.x = px; P.lastPos.y = py; } }
    P.ang = -Math.PI / 2; P.mv = 0; P.spd = 0; P.aiming = false; P.deadeye = false;
    UI.curInteract = null;
    this.homeEdit = { ext: true, h, b, base, draft, row: 3, t: 0, hp: P.hp, rep: 0, held: false, ver: 0, msg: '', bad: false, msgT: 0, rDown: false, rdrag: 0 };
    this.heExtPreview();
    this.homeEditEl(true);
    Audio_.ui('pick');
    this.hintOnce('home_ext_keys', Input.device === 'touch' ? Tr('Satıra dokunup ◀ ▶ ile değiştir. Değişiklik evde hemen görünür; fiyat metrekareyle hesaplanır. Yaptır deyince ustalar işe başlar.')
      : Input.device === 'pad' ? Tr('Sol çubukla satır seç ve değeri değiştir. Değişiklik evde hemen görünür; fiyat metrekareyle hesaplanır. Onay tuşu ustalara yaptırır.')
      : Tr('Yukarı ve aşağı tuşlarıyla satır seç, sağ ve sol tuşlarla değiştir. Değişiklik evde hemen görünür; fiyat metrekareyle hesaplanır. E ustalara yaptırır, Esc vazgeçer.'), 10);
    return true;
  },
  /* Kazıkları çaktığın arsada kendi tasarımınla yeni yapı: aynı panel, en üstte yapının türü (adı ve ilk eşyaları);
     binanın yerine panelde önizleme resmi, arsada iple yeni taban */
  homeExtNew(tx, ty, legal, type = 'hs_house', lot) {
    const P = this.player;
    if (this.homeEdit || (lot ? !this.lotOwned(lot) || !this.lotFree(lot) : this.homeCheck(tx, ty))) return false;
    if (UI.isModal()) UI.closeAll();
    if (this.binoc) this.binocOff();
    this.cancelWheel();
    this.homePreview = lot ? null : { tx, ty, bad: false };
    P.mv = 0; P.spd = 0; P.aiming = false;
    UI.curInteract = null;
    this.homeEdit = { ext: true, lot: { tx, ty, legal, lot }, type, h: null, b: null, base: null, draft: lot ? this.lotDesign(lot, type, 'std') : this.homeDesign(type, 'std'), row: 0, t: 0, hp: P.hp, rep: 0, held: false, ver: 0, msg: '', bad: false, msgT: 0, rDown: false, rdrag: 0 };
    this.heExtPreview();
    this.homeEditEl(true);
    Audio_.ui('pick');
    return true;
  },
  heExtRows(E) { return E.lot ? HX_NEW_ROWS : HX_ROWS; },
  homeExtEnd(forced) {
    const E = this.homeEdit;
    if (!E || !E.ext) return true;
    this.homeEdit = null;
    this.homeEditEl(false);
    if (E.b) { E.b.ext = this.homeExtOf(E.h); this.world.buildingDirty(E.b); }   // önizleme biter: ev şimdiki hâliyle
    if (E.lot) this.homePreview = null;
    if (!forced) Audio_.ui('back');
    return true;
  },
  /* Önizleme: binanın görünüşü taslaktan (boyu değişmez; yeni boy arsada çizilir) */
  heExtPreview() {
    const E = this.homeEdit;
    if (E.lot) { E.img = Spr.tierPreview(E.type, E.draft.fin, E.draft); return; }   // yeni yapı: paneldeki resim
    const b = E.b, x = E.draft, cur = this.homeExtOf(E.h), v = Object.assign({}, x, { w: b.w, h: b.h });
    delete v.fin;
    if (cur.worn && x.fa === cur.fa && x.fc === cur.fc) v.worn = 1; else delete v.worn;
    b.ext = v;
    this.world.buildingDirty(b);
  },
  /* Seçili satırın değeri: d -1 ya da 1 */
  heExtStep(d) {
    const E = this.homeEdit, x = E.draft, k = this.heExtRows(E)[E.row];
    const cyc = (arr, v) => { let i = arr.indexOf(v); if (i < 0) i = d > 0 ? -1 : 0; return arr[(i + d + arr.length) % arr.length]; };
    if (k === 'type') { E.type = cyc(Object.keys(HOME_TYPES), E.type); E.draft = E.lot && E.lot.lot ? this.lotDesign(E.lot.lot, E.type, x.fin) : this.homeDesign(E.type, x.fin); }   // türün kendi tasarımı
    else if (k === 'w' || k === 'h') {
      const S = HOME_SIZE, lo = k === 'w' ? S.w0 : S.h0, hi = k === 'w' ? S.w1 : S.h1, v = x[k] + d;
      if (v < lo || v > hi) { this.heMsg(v < lo ? Tr`En az ${lo} m.` : Tr`En çok ${hi} m.`, true); Audio_.ui('error'); return; }
      const why = this.heFitWhy(Object.assign({}, x, { [k]: v }), E.h, E.lot && E.lot.lot);
      if (why) { this.heMsg(why, true); Audio_.ui('error'); return; }
      x[k] = v;
    } else if (k === 'fin') x.fin = cyc(TIER_KEYS, x.fin);
    else if (k === 'fa') { x.fa = cyc(Object.keys(HOME_FACADES), x.fa); const C = HOME_FACADES[x.fa].cols; if (!C.includes(x.fc)) x.fc = C[0]; }
    else if (k === 'fc') x.fc = cyc(HOME_FACADES[x.fa].cols, x.fc);
    else if (k === 'ro') { x.ro = cyc(Object.keys(HOME_ROOFS), x.ro); const C = HOME_ROOFS[x.ro].cols; if (!C.includes(x.rc)) x.rc = C[0]; }
    else if (k === 'rc') x.rc = cyc(HOME_ROOFS[x.ro].cols, x.rc);
    else if (k === 'tr') x.tr = cyc(HOME_TRIMS, x.tr);
    else if (k === 'po') x.po = (x.po + d + 3) % 3;
    E.msg = ''; E.ver++;
    Audio_.ui('move');
    if (E.lot || (k !== 'w' && k !== 'h' && k !== 'fin')) this.heExtPreview();
  },
  heExtRow(d) { const E = this.homeEdit, n = this.heExtRows(E).length; E.row = (E.row + d + n) % n; E.msg = ''; Audio_.ui('move'); },
  /* Taslağı evin şimdiki hâline (yeni yapıda türün kendi tasarımına) döndür */
  heExtReset() {
    const E = this.homeEdit;
    E.draft = E.lot ? (E.lot.lot ? this.lotDesign(E.lot.lot, E.type, 'std') : this.homeDesign(E.type, 'std')) : Object.assign({}, E.base); E.msg = ''; E.ver++;
    Audio_.ui('back');
    this.heExtPreview();
  },
  /* Yaptır: döküm ödenir, ustaların sırasına dış iş girer (bekleyen dış işin yerine; onun parası geri) */
  homeExtCommit() {
    const E = this.homeEdit, P = this.player;
    if (E.lot) {   // yeni yapı: inşaat başlar (tapu, kazık ve para homeStart'ta)
      const L = E.lot, x = E.draft, price = this.homePrice(E.type, x.fin, x);
      if (L.legal && !L.lot && !P.has('land_deed')) { this.heMsg(Tr('Arazi tapun yok.'), true); Audio_.ui('error'); return false; }
      if (P.money < price) { this.heMsg(Tr`Yeterli paran yok: ${fmtMoney(price)} gerekir.`, true); Audio_.ui('error'); return false; }
      const why = L.lot ? this.heFitWhy(x, null, L.lot) : this.homeCheck(L.tx, L.ty);
      if (why) { this.heMsg(why, true); Audio_.ui('error'); return false; }
      this.homeExtEnd(true);
      if (!this.homeStart(L.tx, L.ty, E.type, L.legal, x.fin, x, L.lot)) { this.homeEdit = E; this.homeEditEl(true); this.homePreview = L.lot ? null : { tx: L.tx, ty: L.ty, bad: false }; return false; }
      return true;
    }
    const h = E.h, R = h.plan.reno, q = this.heQuote(E.base, E.draft);
    const oi = R.findIndex(r => r.t === 'x'), back = oi >= 0 ? R[oi].cost || 0 : 0;
    if (!q.L.length) {
      if (oi < 0) { this.heMsg(Tr('Tasarımda bir değişiklik yok.'), true); Audio_.ui('error'); return false; }
      P.money += back; R.splice(oi, 1);
      UI.feed(Tr`🔨 Bekleyen dış iş iptal edildi; ${fmtMoney(back)} geri geldi.`);
      Audio_.ui('back'); this.homeExtEnd();
      return true;
    }
    if (P.money + back < q.total) { this.heMsg(Tr`Yeterli paran yok: ${fmtMoney(q.total)} gerekir.`, true); Audio_.ui('error'); return false; }
    if (oi >= 0) { P.money += back; R.splice(oi, 1); }
    if (!this.spend(q.total)) return false;
    const x = E.draft;
    R.push({ t: 'x', ext: { w: x.w, h: x.h, fa: x.fa, fc: x.fc, ro: x.ro, rc: x.rc, tr: x.tr, po: x.po }, fin: x.fin, need: Math.max(30, Math.round(q.hrs * 60)), done: 0, cost: q.total });
    Audio_.ui('cash');
    UI.feed(Tr`🔨 Ustalar işe başladı: ${this.heDur(q.hrs)}. Bitince evin yeni hâline kavuşur.`);
    this.homeExtEnd();
    return true;
  },
  homeExtAct(a, el) {
    const E = this.homeEdit;
    switch (a) {
      case 'row': E.row = +el.dataset.r; E.msg = ''; Audio_.ui('move'); break;
      case 'step': E.row = +el.dataset.r; this.heExtStep(+el.dataset.d); break;
      case 'go': this.homeExtCommit(); break;
      case 'reset': this.heExtReset(); break;
      case 'help': this.homeRenoWork(E.h); break;
      case 'done': this.homeExtEnd(); break;
    }
  },
  homeExtUpdate(dt) {
    const E = this.homeEdit, P = this.player, I = Input;
    if (P.hp < E.hp - 0.5 || P.hp <= 0 || this.state !== 'play' || (E.h && (!E.h.done || E.h.sealed)) || this.insideB || P.riding) { this.homeExtEnd(true); return; }
    E.hp = P.hp; E.t += dt;
    P.mv = 0; P.spd = 0;
    if (E.msgT > 0 && (E.msgT -= dt) <= 0) E.msg = '';
    if (E.t > 0.2) {
      if (I.pressed('back') || I.keyTap('Escape')) { I.consume('back'); I.consume('pause'); this.homeExtEnd(); return; }
      if (I.keyTap('KeyE', 'Enter', 'NumpadEnter') || I.padTap(PS.X)) { if (this.homeExtCommit()) return; }
      if (I.keyTap('KeyX') || I.padTap(PS.SQ)) this.heExtReset();
      if (I.keyTap('KeyQ') || I.padTap(PS.L1)) this.heExtStep(-1);
      if (I.keyTap('KeyR') || I.padTap(PS.R1)) this.heExtStep(1);
      if ((I.keyTap('KeyH') || I.padTap(PS.L2)) && E.h && (E.h.plan.reno || []).length) this.homeRenoWork(E.h);
      if (I.mouse.wheel && !this.heOverPanel()) this.heExtStep(I.mouse.wheel > 0 ? 1 : -1);
    }
    // yön tuşları ve sol çubuk: yukarı-aşağı satır, sol-sağ değer (basılı tutunca yinelenir)
    const mv = I.moveVec();
    if (mv.m > 0.5) {
      if (E.rep <= 0) {
        if (Math.abs(mv.x) > Math.abs(mv.y)) this.heExtStep(Math.sign(mv.x)); else this.heExtRow(Math.sign(mv.y));
        E.rep = E.held ? 0.14 : 0.32; E.held = true;
      }
      E.rep -= dt;
    } else { E.rep = 0; E.held = false; }
    if (I.device === 'pad' && typeof D3 !== 'undefined' && D3.on3D && D3.on3D() && Math.abs(I.axes[2]) > 0.2) D3.lookBy(I.axes[2] * 900 * dt, 0);
    this.homeEditHud();
  },
  heOverPanel() {
    const el = document.getElementById('hedit'), r = el && el.getBoundingClientRect(), M = Input.mouse;
    return !!r && M.x >= r.left && M.x <= r.right && M.y >= r.top && M.y <= r.bottom;
  },
  /* Yeni boy: arsada iple çevrilmiş taban, köşelerde kazık, kenarlarda ölçü (boy satırında ya da boy değişince) */
  homeExtDraw(X) {
    const E = this.homeEdit, L = E.h || E.lot, x = E.draft, b = E.b, k = this.heExtRows(E)[E.row], changed = !b || x.w !== b.w || x.h !== b.h;
    if (!changed && k !== 'w' && k !== 'h') return;
    const B = E.h ? E.h.box : L.lot, x0 = (B ? B.x + ((B.w - x.w) >> 1) : L.tx + ((HOME_FW - x.w) >> 1)) * TS + 0.5, y0 = (B ? B.y + B.h - x.h : L.ty + 1) * TS + 0.5, x1 = x0 + x.w * TS - 1, y1 = y0 + x.h * TS - 1;
    const pulse = 0.72 + Math.sin(this.t * 5) * 0.22;
    X.save();
    X.lineWidth = 1; X.setLineDash([4, 3]);
    X.strokeStyle = changed ? `rgba(244,214,130,${pulse})` : 'rgba(240,230,200,0.6)';
    X.beginPath(); X.moveTo(x0, y0); X.lineTo(x1, y0); X.lineTo(x1, y1); X.lineTo(x0, y1); X.closePath(); X.stroke();
    X.setLineDash([]);
    X.fillStyle = '#c89a58';
    for (const [px, py] of [[x0, y0], [x1, y0], [x0, y1], [x1, y1]]) X.fillRect(px - 1.5, py - 1.5, 3, 3);
    X.font = 'bold 8px serif'; X.textAlign = 'center'; X.textBaseline = 'middle';
    const lab = (t, px, py) => { X.fillStyle = 'rgba(0,0,0,0.6)'; X.fillText(t, px + 0.6, py + 0.6); X.fillStyle = '#f4e2b0'; X.fillText(t, px, py); };
    lab(`${x.w} m`, (x0 + x1) / 2, y1 + 9); lab(`${x.h} m`, x0 - 12, (y0 + y1) / 2);   // derinlik solda (panel sağda)
    X.restore();
  },
  /* Sağdaki panel: satırlar, metrekare dökümü, toplam ve süre, ustaların işi, düğmeler */
  homeExtHud(el) {
    const E = this.homeEdit, I = Input, P = this.player, x = E.draft, A = this.heAreas(x), lot = E.lot, ROWS = this.heExtRows(E);
    const q = lot ? this.homeBuildQuote(E.type, x) : this.heQuote(E.base, x);
    const R = lot ? [] : E.h.plan.reno || [], job = R.find(r => r.t === 'x'), left = R.length ? this.heRenoLeft(E.h) : '', pct = R.length ? Math.round(R[0].done / R[0].need * 100) : 0;
    const sig = [E.ver, E.row, E.type, Math.round(P.money * 100), E.msg, E.bad, I.device, typeof I18N !== 'undefined' ? I18N.lang : '', R.length, left, pct].join('|');
    if (sig === this._heSig) return;
    this._heSig = sig;
    const g = (kb, pad) => I.device === 'pad' ? I.padGlyph(pad) : I.device === 'touch' ? '' : I.kbGlyph(kb);
    const btn = (a, gl, label, cls = '', extra = '') => `<button type="button" class="he-btn ${cls}" data-he="${a}"${extra}>${gl}<span>${label}</span></button>`;
    const sw = (c) => `<span class="he-sw" style="background:${c}"></span>`;
    const val = {
      type: lot ? BUILDINGS[E.type].n : '', w: Tr`${x.w} m`, h: Tr`${x.h} m`, fin: BUILD_TIERS[x.fin].n, fa: HOME_FACADES[x.fa].n, fc: sw(x.fc), ro: HOME_ROOFS[x.ro].n, rc: sw(x.rc), tr: sw(x.tr), po: HOME_PORCHES[x.po].n,
    };
    const NAMES = { type: Tr('@ev|Tür'), w: Tr('Genişlik'), h: Tr('Derinlik'), fin: Tr('İç Döşeme'), fa: Tr('Cephe'), fc: Tr('Cephe Rengi'), ro: Tr('Çatı'), rc: Tr('Çatı Rengi'), tr: Tr('Pervaz'), po: Tr('Veranda') };
    const rows = ROWS.map((k, i) => `<div class="hx-row${i === E.row ? ' on' : ''}" data-he="row" data-r="${i}"><span class="hx-l">${NAMES[k]}</span>`
      + `${btn('step', '', '◀', 'sq', ` data-r="${i}" data-d="-1"`)}<span class="hx-v">${val[k]}</span>${btn('step', '', '▶', 'sq', ` data-r="${i}" data-d="1"`)}</div>`).join('');
    const ql = q.L.map(l => `<div class="hx-q"><span>${l.n}</span><i>${l.q ? `${l.q} ${l.u} × ${fmtMoney(l.p)}` : ''}</i><b>${fmtMoney(l.c)}</b></div>`).join('');
    const dur = lot ? Tr`inşaat ${this.homeDays(x)} gün` : Tr`ustalar ${this.heDur(q.hrs)}`;
    const quote = q.L.length ? `${ql}<div class="hx-q tot"><span>${Tr('Toplam')}</span><i>${dur}</i><b>${fmtMoney(q.total)}</b></div>`
      : `<div class="hx-q none">${job ? Tr('Bekleyen dış iş var. Yaptır dersen iptal edilir, parası geri gelir.') : Tr('Bir satırı değiştir: fiyat burada metrekareyle hesaplanır.')}</div>`;
    const msg = E.msg || (job && q.L.length ? Tr('Yeni tasarım bekleyen dış işin yerine geçer; onun parası geri verilir.') : '');
    const reno = R.length ? `<div class="he-reno"><span>${Tr`🔨 Ustalar çalışıyor: ${R.length} iş, ${left}`}</span><i style="width:${pct}%"></i>${btn('help', g('KeyH', PS.L2), Tr('Yardım Et (1 saat)'))}</div>` : '';
    const title = lot ? Tr('Yeni Yapı') : Tr('Evin Dışı'), sub = lot ? `${lot.legal ? Tr('Tapulu') : Tr('Kaçak')} · ${Tr`${A.floor} m² taban`}` : `${this.homeName(E.h)} · ${Tr`${A.floor} m² taban`}`;
    const img = lot && E.img ? `<div class="hx-img"><img src="${E.img.ext}" alt=""></div>` : '';
    el.innerHTML = `<div class="he-top"><div class="he-t"><b>${title}</b><span>${sub}</span></div><div class="he-w"><span>${Tr('Cüzdan')}</span><b>${fmtMoney(P.money)}</b></div></div>
      ${img}<div class="hx-rows">${rows}</div><div class="hx-quote">${quote}</div>
      <div class="he-msg${E.bad && E.msg ? ' bad' : ''}">${msg}</div>${reno}
      <div class="he-row">${btn('go', g('KeyE', PS.X), lot ? Tr('İnşaata Başla') : job && !q.L.length ? Tr('İptal Et') : Tr('Yaptır'), 'go')}${btn('reset', g('KeyX', PS.SQ), Tr('Sıfırla'))}${btn('done', g('Escape', PS.O), Tr('Vazgeç'), 'end')}</div>`;
  },

  /* ---------------- kayıt ---------------- */
  saveHomes() { return { list: this.homes, seq: this.homeSeq || 0 }; },
  loadHomes(d) {
    this.homes = (d && d.list) || []; this.homeSeq = (d && d.seq) || this.homes.reduce((a, h) => Math.max(a, h.id), 0);
    // biten yapı kayıttaki numarasıyla sırasında dikilir (bkz. bqAdd); numarası kaydedilmemişse en sonda
    for (const h of this.homes) { if (h.bk !== undefined) this.bqAdd(Infinity, () => this.homeApply(h)); else if (h.done) this.bqAdd(h.bid !== undefined ? h.bid : 1e9 + h.id, () => this.homeApply(h)); else this.homeApply(h); this.homePoi(h); }
    if (this.homes.some(h => h.done)) this.world.buildMapImage(true);
  },
};

/* ---------------- arayüz ---------------- */
Object.assign(UI, {
  homeSide(k, legal) {
    const T_ = HOME_TYPES[k], x = G.homeDesign(k, 'std');
    return `<div class="ps-big">${Icons.glyph(k === 'hs_house' ? 'house' : 'hut', '#efe6d2', 'ic big')}</div><div class="ps-t">${BUILDINGS[k].n}</div><div class="ps-d">${T_.d}</div>
      <div class="ps-e">${Tr`${x.w} × ${x.h} m · ${x.w * x.h} m² taban`}<br>${Tr`İnşaat: ${G.homeDays(x)} gün`}<br>${legal ? Tr('Tapulu: yapın yasal olarak senin.') : Tr('Kaçak: ihbar edilirse 3 gün içinde tapuya bağlamazsan mühürlenir.')}</div>
      <div class="ps-p">${Tr('Dört tasarım: Ekonomik, Normal, Gelişmiş, Lüks. Fiyat metrekareyle.')}</div>`;
  },
  /* Kazıklar çakıldı: ne kurulacak? */
  openHomePlan(tx, ty) {
    const P = G.player;
    G.homePreview = { tx, ty, bad: false };
    const m = this.menu({
      title: Tr('Yapı Kur'), cls: 'small buildpick', side: (it) => it.side || '',
      sub: () => Tr`Cüzdan: ${fmtMoney(P.money)} · Arazi tapusu: ${P.count('land_deed')}`,
      onClose: () => { G.homePreview = null; },
      build: () => {
        const it = [], deed = P.has('land_deed');
        if (!deed) it.push({ icon: '📜', label: Tr('Tapu Nereden Alınır?'), right: fmtMoney(DEED_PRICE), close: true, fn: () => { this.closeAll(); G.deedWay(); },
          side: (() => { const N = G.deedNear(); return `<div class="ps-t">${Tr('Arazi Tapusu')}</div><div class="ps-d">${Tr('Tapu işlerine tapu dairesi ve ilçe binası bakar; ikisi de olmayan kasabada şerif, banka ya da mağaza. İçeride Tapu İşleri satırını seç.')}</div>${N ? `<div class="ps-e">${Tr`En yakın: ${N.n}`}</div>` : ''}`; })() });
        for (const legal of [true, false]) {
          it.push({ header: legal ? Tr('Tapulu (yasal)') : Tr('Kaçak (tapusuz)') });
          for (const k of Object.keys(HOME_TYPES)) {
            const lo = G.homePrice(k, 'eco'), hi = G.homePrice(k, 'lux'), poor = P.money < lo, glyph = k === 'hs_house' ? 'house' : 'hut';
            it.push({ icon: Icons.glyph(glyph, '#efe6d2'), label: BUILDINGS[k].n + (legal ? '' : Tr(' (kaçak)')), right: fmtRange(lo, hi), side: this.homeSide(k, legal),
              disabled: poor || (legal && !deed), why: legal && !deed ? Tr('Önce tapu dairesinden ya da ilçe binasından arazi tapusu almalısın.') : Tr('Yeterli paran yok.'),
              // ikinci adım: tasarım (kademe) seçimi
              fn: () => this.openTierPick({ type: k, glyph, title: BUILDINGS[k].n + (legal ? '' : Tr(' (kaçak)')), sub: () => Tr`Arazi tapusu: ${P.count('land_deed')} · İnşaat: ${G.homeDays(G.homeDesign(k, 'std'))} gün`,
                note: legal ? Tr('Tapulu: yapın yasal olarak senin.') : Tr('Kaçak: ihbar edilirse 3 gün içinde tapuya bağlamazsan mühürlenir.'),
                price: (tr) => G.homePrice(k, tr), pick: (tr) => { if (G.homeStart(tx, ty, k, legal, tr)) this.closeAll(); } }) });
          }
          // kendi tasarımın: boy, iç döşeme, cephe, çatı, pervaz, veranda (arsada, metrekareyle)
          const lo = Math.min(...Object.keys(HOME_TYPES).map(k => G.homePrice(k, 'eco', Object.assign(G.homeDesign(k, 'eco'), { w: HOME_SIZE.w0, h: HOME_SIZE.h0 }))));
          it.push({ icon: Icons.glyph('house', '#f0cc60'), label: Tr('Kendi Tasarımın') + (legal ? '' : Tr(' (kaçak)')), right: Tr`${fmtMoney(lo)}'den`,
            side: `<div class="ps-big">${Icons.glyph('house', '#f0cc60', 'ic big')}</div><div class="ps-t">${Tr('Kendi Tasarımın')}</div><div class="ps-d">${Tr`Evin boyunu (${HOME_SIZE.w0}–${HOME_SIZE.w1} × ${HOME_SIZE.h0}–${HOME_SIZE.h1} m), iç döşemesini, cephesini, çatısını, pervazını ve verandasını kendin seç. Fiyat metrekareyle; inşaat alana göre sürer.`}</div>
              <div class="ps-e">${legal ? Tr('Tapulu: yapın yasal olarak senin.') : Tr('Kaçak: ihbar edilirse 3 gün içinde tapuya bağlamazsan mühürlenir.')}</div>`,
            disabled: legal && !deed, why: Tr('Önce tapu dairesinden ya da ilçe binasından arazi tapusu almalısın.'), fn: () => { this.closeAll(); G.homeExtNew(tx, ty, legal); } });
        }
        return it;
      },
    });
    return m;
  },
  /* Tabeladan: yapının durumu, çalışma ve ekler */
  openHome(h) {
    const P = G.player;
    this.menu({
      title: G.homeName(h), cls: 'small', side: (it) => it.side || '',
      sub: () => Tr`Cüzdan: ${fmtMoney(P.money)} · ${G.timeStr()}`,
      build: () => {
        const it = [], job = G.homeJob(h);
        const st = h.legal ? Tr('Tapulu') : h.sealed ? `<span class="bad">${Tr('Kaçak · mühürlü')}</span>` : h.notice ? `<span class="bad">${Tr`Kaçak · ihbar edildi, ${Math.max(0, h.notice - G.day)} gün içinde tapuya bağla`}</span>` : Tr('Kaçak (tapusuz)');
        const adds = h.addons.map(a => `${HOME_ADDONS[a.k].n}${a.done ? '' : ` (%${G.homePct(a)})`}`).join(', ') || Tr('yok');
        it.push({ html: `<div class="biz-card"><div><b>${Tr`Durum:`}</b> ${st}</div><div><b>${Tr`İnşaat:`}</b> ${h.done ? Tr('tamamlandı') : `%${G.homePct(h)} · ${Tr`${Math.max(0, Math.ceil(h.need - h.work))} gün kaldı`}`}</div><div><b>${Tr`Ekler:`}</b> ${adds}</div>${h.tier ? `<div><b>${Tr`Tasarım:`}</b> ${BUILD_TIERS[h.tier].n}</div>` : ''}</div>` });
        if (job && !h.sealed) it.push({ icon: '🔨', label: Tr('Şantiyede Çalış (2 saat)'), right: `%${G.homePct(job)}`, fn: () => { G.homeWork(h); } });
        if (!h.legal) it.push({ icon: '📜', label: Tr('Tapuya Bağla: En Yakın Yeri Haritada Göster'), right: fmtMoney(G.homeLegalPrice(h)), close: true, fn: () => { this.closeAll(); G.deedWay(); },
          side: (() => { const N = G.deedNear(); return `<div class="ps-t">${Tr('Tapuya Bağla')}</div><div class="ps-d">${Tr('Tapu işlerine tapu dairesi ve ilçe binası bakar; ikisi de olmayan kasabada şerif, banka ya da mağaza. İçeride Tapu İşleri satırını seç.')}</div>${N ? `<div class="ps-e">${Tr`En yakın: ${N.n}`}</div>` : ''}`; })() });
        if (h.done && !h.sealed) it.push({ icon: '🛋️', label: Tr('Evi Düzenle'), right: '', disabled: true, why: Tr`Evin içinde ${Input.glyph('camp')} tuşuna bas ya da bir eşyanın seçeneklerinden Evi Düzenle'yi seç.` });
        if (h.done && !h.sealed && h.bk === undefined) it.push({ icon: '🏠', label: Tr('Evin Dışını Tasarla'), right: Tr('m² ile'), close: true, fn: () => { this.closeAll(); G.homeExtStart(h); },
          side: `<div class="ps-t">${Tr('Evin Dışını Tasarla')}</div><div class="ps-d">${Tr`Boyunu, iç döşemesini, cephesini, çatısını, pervazını ve verandasını seç. Fiyat metrekareyle; ustalar saatler ya da günler içinde bitirir. Evin önünde ${Input.glyph('camp')} tuşu da açar.`}</div>` });
        const R = (h.plan && h.plan.reno) || [];
        if (R.length && !h.sealed) it.push({ icon: '🔨', label: Tr('Ustalara Yardım Et (1 saat)'), right: G.heRenoLeft(h), fn: () => { G.homeRenoWork(h); } });
        if (h.done && !h.sealed && !h.box) {   // kasabada ek yapılara yer yok
          it.push({ header: Tr('Ekler') });
          for (const k of Object.keys(HOME_ADDONS)) {
            if (h.addons.some(a => a.k === k)) continue;
            const A = HOME_ADDONS[k];
            it.push({ icon: '🔨', label: Tr`${A.n} Kur`, right: fmtMoney(A.p), disabled: P.money < A.p, why: Tr('Yeterli paran yok.'),
              side: `<div class="ps-t">${A.n}</div><div class="ps-d">${A.d}</div><div class="ps-e">${Tr`İnşaat: ${A.days} gün`}</div>`, fn: () => { G.homeAddon(h, k); } });
          }
        }
        return it;
      },
    });
  },
  /* Evi düzenlerken eşya kataloğu: bölümler sekmelerde (sonuncusu depo); seçilen eşya elde tutulur, depodaki eşya yarı
     fiyatına satılır (ikinci eylem) */
  openHomeCatalog() {
    const E = G.homeEdit;
    if (!E || this.isModal()) return;
    const h = E.h, cats = E.biz ? BIZ_EQ_CATS : HOME_FURN_CATS, tabs = [...cats.map(c => c.n), Tr('Depo')], ORD = G.heOrder();
    const catOf = (k) => E.biz ? (HOME_RUGS[k] ? 'rug' : BIZ_EQ[k] ? BIZ_EQ[k].c : '') : HOME_BUILD[k] ? 'build' : HOME_RUGS[k] ? 'rug' : HOME_FURN[k] ? HOME_FURN[k].c : '';
    const ci = cats.findIndex(c => c.id === catOf(E.sel));
    Audio_.ui('pick');
    const m = this.menu({
      title: Tr('Eşya Kataloğu'), cls: 'hcat', tabs, tab: ci >= 0 ? ci : 0, wallet: true,
      sub: () => { let n = 0; for (const k in h.store) n += h.store[k]; return Tr`${E.biz ? G.bizName(E.biz) : G.homeName(h)} · depoda ${n} eşya`; },
      side: (it) => it.side || '',
      altLabel: Tr('Depodakini Sat'),
      onAlt: (it) => { if (it && it.k) G.heSell(it.k); },
      onClose: () => { if (G.homeEdit) G.homeEdit.t = 0.05; },   // pencereyi kapatan tıklama ya da tuş eşyayı hemen koymasın
      empty: Tr('Depon boş. Kaldırdığın eşyalar buraya gelir.'),
      build: (m) => {
        const keys = m.tab < cats.length ? ORD.filter(k => catOf(k) === cats[m.tab].id) : ORD.filter(k => (h.store[k] || 0) > 0);
        return keys.map(k => {
          const n = h.store[k] || 0;
          return { k, icon: `<img class="hf-ic" src="${G.heThumb(k)}" alt="">`, label: G.heName(k) + (k === E.sel ? ` <span class="hf-sel">${Tr('elinde')}</span>` : ''),
            right: n ? Tr`depoda ×${n}` : HOME_BUILD[k] ? `${fmtMoney(G.hePrice(k))} · ${Tr`${HOME_BUILD[k].hrs} saat`}` : fmtMoney(G.hePrice(k)),
            side: G.heSide(k), close: true, fn: () => { E.sel = k; E.msg = ''; if (HOME_BUILD[k]) G.heFixSide(E); } };
        });
      },
    });
    // açılınca (ve sekme değişince) imleç eldeki eşyada; o sekmede yoksa ilk satırda
    const first = m.focusFirst;
    m.focusFirst = () => { const n = m.navs().find(n => m.items[+n.dataset.i]?.k === E.sel); if (n) m.setFocus(n, true); else first(); };
    m.focusFirst();
    return m;
  },
});
