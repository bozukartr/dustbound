'use strict';
/* ==========================================================
   FRONTIER'S END — içine girilen harabeler, gizli mahzenler ve arka ofisler (G nesnesine eklenir)
   - Harabe (Hollow Rock hayalet kasabası, yıkık Sterling Kalesi; js/world.js RUIN_PLANS): yapının içine girilir;
     masa, çekmece, dolap, yatak, soba, raf, sandık, fıçı ve moloz yığınları tek tek aranır (Q basılı tutulur: karakter
     eşyaya uzanır, çömelir ya da molozu kaldırır). Aranan eşya açık kalır (çekmeceler dışarıda, kapaklar açık; dünyanın
     searched listesi, kayıtta saklanır). Ganimet yapının planında elle konmuştur; konmamış eşyadan türüne göre birkaç
     ufak şey çıkar ya da hiçbir şey çıkmaz. Mektuplar ve defter sayfaları kasabanın hikâyesini anlatır (RUIN_NOTES).
   - Mahzen: saloonun ve kışlanın bir moloz yığınının altında yer kapağı vardır. Moloz kaldırılınca kapak görünür;
     kapaktan merdivenle inilir. Mahzen aynı yapının yeraltı katıdır (World.setFloor -1): taş duvarlar, ışık yok
     (feneri yak; kapaktan sızan ışık merdivenin dibini aydınlatır), kilitli kasa ya da sandık (maymuncuk).
     Merdivenden çıkılır.
   - Arka ofis: saloon, banka, kumarhane, kantina ve ilçe binasının arka köşesinde ince duvarlı, kilitli oda (INT_PLANS
     off). Kapısı maymuncukla açılır ya da omuzla kırılır (görülürse suç); içeride masa çekmeceleri, dosya dolabı,
     kitaplık ve kasa aranır (hırsızlık: görülürse suç). Ofis bir hafta sonra yine doludur, çekmeceler kapanır.
   ========================================================== */

/* Harabelerdeki mektuplar ve defter sayfaları: [başlık, metin] (çevrilir) */
const RUIN_NOTES = {
  hr_saloon: () => [Tr("Abner Cole'un Defteri"), Tr('Pazartesi. Şehirden gelen doktor kasabayı karantinaya aldı: kimse giremez, kimse çıkamaz. Yük arabası da artık gelmiyor.<br><br>Salı. Kasadakileri ve kendi birikimimi kilere indirdim, demir kasaya kilitledim. Kapağın üstüne çatıdan düşen kirişi yığdım; yağmacı gelirse oraya bakmaz.<br><br>Çarşamba. Öksürük bende de başladı. Aşağısı serin, biraz orada uzanacağım.')],
  hr_abner: () => [Tr('Kilerdeki Son Satırlar'), Tr('Kiriş kaydı, kapağın üstüne oturdu. İtiyorum, kıpırdamıyor. Fenerin yağı bitmek üzere.<br><br>Bunu kim bulursa: kasadaki para helali hoş olsun. Yeter ki Hollow Rock\'u unutturmasın. — A. C.')],
  hr_store: () => [Tr('Kinin Siparişi'), Tr('Silas\'tan kasaba doktoruna: Kinin bitti. Son kutuyu Whitlock\'ların çocuğuna verdim. Yük arabası yolda kaldı diyorlar, arabacı da hastalanmış. Elimde sabun, mum ve dua kaldı. Bir sandık daha bulabilirsen kapının önüne bırak; parasını tezgâhın çekmecesinden al.')],
  hr_hotel: () => [Tr('Otel Misafir Defteri'), Tr('Oda 1: Bay Pruitt, tohum satıcısı. Erken ayrıldı.<br>Oda 3: Bay ve Bayan Whitlock. Ateşleri var, doktor çağrıldı.<br>Oda 2: Abner Cole\'un kuzeni; kalacak yeri yok, ücret alınmadı.<br>Oda 4: boş.<br><br>Sonraki sayfalar boş. Son satırın mürekkebi dağılmış.')],
  hr_house: () => [Tr('Yastığın Altındaki Mektup'), Tr('Sevgili kız kardeşim, humma bu kasabada her evi dolaştı. Harlan\'ı geçen salı kilisenin arkasına gömdük. Küçük Ellie öksürmeyi bıraktı, şükür. Yarın ilk arabayla doğuya, senin yanına geliyoruz. Sandıktaki armonikayı ona sen verirsin. — Martha')],
  hr_fort: () => [Tr('Kale Komutanlığına Emir'), Tr('Sterling Kalesi komutanlığına: Garnizon ay sonunda nehir boyundaki yeni karakola nakledilecektir. Barut deposu kapatılacak, maaş sandığı ilk konvoyla gönderilecektir. Kale boşaltıldıktan sonra kimse geride kalmayacaktır. — Bölge Komutanı')],
  hr_payroll: () => [Tr('Çavuşun Notu'), Tr('Konvoy gelmedi, yollar haydut dolu. Maaş sandığını barut deposunda bıraktım; kapağın üstünü molozla örttüm. Teğmen sorarsa gönderildi derim. Askerin hakkı askere. — Çvş. Hale')],
};

/* Aranan eşya listesi: dünyanın searched haritası (karo → aranmış kalacağı son gün; harabede hep) */
const RUIN_FOREVER = 1e9;

const RuinSystems = {
  /* b yapısının (o anki katındaki) i karosundaki eşya şu an aranmış (açık) mı */
  searchedAt(b, i) { const S = this.world.searched, d = S && S.get(searchKey(b, i)); return d !== undefined && d >= this.day; },
  /* Oyuncu bir harabenin mahzenindeyse o yapı */
  cellarB() { const B = this.upB; return B && B.floor === -1 && !downPlan(B) ? B : null; },   // otelin bodrumu aydınlıktır (js/hotel.js)
  /* Aranabilir eşyanın adı, eylemi, süresi, duruşu ve türü (ganimet havuzu). Aranmayan eşya: null */
  searchSpec(o) {
    switch (o) {
      case O.DRESSER: return { l: Tr('Konsol'), v: Tr('Çekmeceleri Karıştır'), h: 1.5, k: 'crop', j: 'drawer' };
      case O.DESK: return { l: Tr('Yazı Masası'), v: Tr('Çekmeceleri Ara'), h: 1.5, k: 'crop', j: 'drawer' };
      case O.CABINET: return { l: Tr('Dolap'), v: Tr('Dolabı Aç'), h: 1.2, k: 'crop', j: 'drawer' };
      case O.WASHSTAND: return { l: Tr('Lavabo'), v: Tr('Dolabını Aç'), h: 1, k: 'crop', j: 'drawer' };
      case O.COUNTER: return { l: Tr('Tezgâh'), v: Tr('Tezgâhın Altını Ara'), h: 1.3, k: 'crop', j: 'drawer' };
      case O.BAR: return { l: Tr('Bar'), v: Tr('Barın Arkasını Ara'), h: 1.3, k: 'crop', j: 'bar' };
      case O.WARDROBE: return { l: Tr('Gardırop'), v: Tr('Gardırobu Aç'), h: 1.2, k: 'crop', j: 'cloth' };
      case O.BED: return { l: Tr('Yatak'), v: Tr('Şiltenin Altına Bak'), h: 1.3, k: 'loot', j: 'bed' };
      case O.SOFA: case O.ARMCHAIR: return { l: Tr('Kanepe'), v: Tr('Minderleri Yokla'), h: 1, k: 'loot', j: 'bed' };
      case O.STOVE: return { l: Tr('Soba'), v: Tr('Külleri Karıştır'), h: 1.3, k: 'loot', j: 'ash' };
      case O.FIREPLACE: return { l: Tr('Şömine'), v: Tr('Külleri Karıştır'), h: 1.3, k: 'loot', j: 'ash' };
      case O.SHELF: return { l: Tr('Raf'), v: Tr('Rafları Ara'), h: 1.1, k: 'fruit', j: 'shelf' };
      case O.BOOKCASE: return { l: Tr('Kitaplık'), v: Tr('Kitapları Karıştır'), h: 1.4, k: 'fruit', j: 'book' };
      case O.RACK: return { l: Tr('Silah Rafı'), v: Tr('Rafı Yokla'), h: 1, k: 'crop', j: 'rack' };
      case O.TABLE: case O.CARDTABLE: return { l: Tr('Masa'), v: Tr('Masayı Ara'), h: 1, k: 'crop', j: 'table' };
      case O.CRATE: return { l: Tr('Ahşap Kasa'), v: Tr('Kapağını Kanırt'), h: 1.6, k: 'chest', j: 'box' };
      case O.HOMECHEST: return { l: Tr('Sandık'), v: Tr('Sandığı Aç'), h: 1.2, k: 'chest', j: 'box' };
      case O.BARREL: return { l: Tr('Fıçı'), v: Tr('Fıçıya Bak'), h: 1, k: 'chest', j: 'barrel' };
      case O.SACKS: return { l: Tr('Çuvallar'), v: Tr('Çuvalları Yokla'), h: 1, k: 'loot', j: 'sack' };
      case O.RUBBLE: return { l: Tr('Moloz'), v: Tr('Molozu Kaldır'), h: 2.6, k: 'work', j: 'rubble' };
      case O.BONES: return { l: Tr('İskelet'), v: Tr('Ceplerini Ara'), h: 1.3, k: 'loot', j: 'bones' };
      case O.PIANO: return { l: Tr('Piyano'), v: Tr('Kapağını Kaldır'), h: 1.2, k: 'crop', j: 'piano' };
      case O.GCLOCK: return { l: Tr('Ayaklı Saat'), v: Tr('Sarkaç Kapağını Aç'), h: 1, k: 'crop', j: 'clock' };
      case O.SAFE: return { l: Tr('Kasa'), v: Tr('Kasayı Aç'), h: 0, k: null, j: 'safe' };
    }
    return null;
  },
  /* Bitişik aynı eşyalar (tezgâh, bar, kanepe) tek eşya sayılır: sıranın karoları; anahtar en soldaki */
  searchRun(b, i, o) {
    if (o !== O.COUNTER && o !== O.BAR && o !== O.SOFA && o !== O.PEW) return [i];
    const W = this.world;
    let a = i, z = i;
    while (a % WW > b.x && W.obj[a - 1] === o) a--;
    while (z % WW < b.x + b.w - 1 && W.obj[z + 1] === o) z++;
    const out = [];
    for (let k = a; k <= z; k++) out.push(k);
    return out;
  },
  /* Harabe planındaki elle konmuş ganimet (mahzendeyken mahzeninki); yoksa null */
  ruinLootAt(b, i) {
    const P = RUIN_PLANS[b.rk];
    if (!P) return null;
    const L = b.floor === -1 ? P.cellar && P.cellar.loot : P.loot, lx = (i % WW) - b.x, ly = Math.floor(i / WW) - b.y;
    return (L && L[lx + ',' + ly]) || null;
  },
  /* Planda ganimeti olmayan eşyadan çıkan ufak şeyler: türüne göre, karoya bağlı (yeniden yüklemekle değişmez) */
  junkLoot(j, i, k = 1) {
    const r = (s) => hash2(i % WW, Math.floor(i / WW), s + this.seed % 997);
    const POOL = {
      drawer: [['old_coin', 1], ['cig_card', 1], ['tobacco', 1], ['bandage', 1]], bar: [['whiskey', 1], ['beer', 1], ['cig_card', 1]],
      cloth: [['tobacco', 1], ['cig_card', 1]], bed: [['old_coin', 1], ['cig_card', 1]], ash: [['old_coin', 1]],
      shelf: [['beans', 1], ['peaches', 1], ['coffee', 1], ['whiskey', 1]], book: [['cig_card', 1]], rack: [['ammo_pistol', 6]],
      table: [['cig_card', 1], ['tobacco', 1]], box: [['beans', 1], ['bandage', 1], ['jerky', 1]], barrel: [['whiskey', 1]],
      sack: [['corn', 2], ['beans', 1]], rubble: [['old_coin', 1], ['arrowhead', 1]], bones: [['old_coin', 1]], piano: [['cig_card', 1]], clock: [['old_coin', 1]],
    }[j];
    const odds = { ash: 0.2, book: 0.3, rubble: 0.35, barrel: 0.35, piano: 0.3, clock: 0.4 }[j] || 0.5;
    const out = { it: [], $: 0 };
    if (POOL && r(11) < odds * k) out.it.push(POOL[Math.floor(r(13) * POOL.length)]);
    if ((j === 'drawer' || j === 'bed' || j === 'cloth') && r(17) < 0.35 * k) out.$ = Math.round((0.1 + r(19) * 0.9) * k * 100) / 100;
    if (j === 'drawer' && r(23) < 0.06 * k) out.it.push([pick(['pocket_watch', 'gold_ring']), 1]);
    return out;
  },
  /* Eşya bulunamayınca söylenen (türüne göre) */
  emptyLine(j) {
    switch (j) {
      case 'drawer': return pick([Tr('Çekmeceler boş; yalnızca toz ve kurumuş bir akrep.'), Tr('Çekmecelerde küflü kâğıtlardan başka bir şey yok.')]);
      case 'bar': return Tr('Barın arkasında kırık şişeler ve örümcek ağı.');
      case 'cloth': return Tr('Güvelerin yediği birkaç paçavra.');
      case 'bed': return Tr('Şiltenin altından bir fare kaçtı. Başka bir şey yok.');
      case 'ash': return Tr('Soğuk kül ve is. Bir şey yok.');
      case 'shelf': return Tr('Raflar boş; yalnızca toz izleri.');
      case 'book': return Tr('Sayfalar nemden birbirine yapışmış. Bir şey yok.');
      case 'rack': return Tr('Raf boş; silahları çoktan götürmüşler.');
      case 'table': return Tr('Masada kurumuş bir mürekkep lekesi. Başka bir şey yok.');
      case 'box': return Tr('Kasa boş.');
      case 'barrel': return Tr('Fıçının dibinde kurumuş tortu.');
      case 'sack': return Tr('Çuvalları fareler çoktan boşaltmış.');
      case 'rubble': return Tr('Molozu kenara çektin. Altından toz ve tahta kıymığı çıktı.');
      case 'bones': return Tr('Ceplerinden yalnızca toz döküldü.');
      case 'piano': return Tr('Tellerin arasında örümcek yuvası.');
      case 'clock': return Tr('Sarkacın arkası boş.');
    }
    return Tr('Bir şey bulamadın.');
  },
  /* Ganimeti ver: eşyalar (sığmayan eşyanın yerine yarı fiyatı), cephane, para; bulunanların adları */
  giveLoot(L, why) {
    const P = this.player, got = [];
    let cash = L.$ || 0;
    for (const [id, n] of L.it || []) {
      if (id.startsWith('ammo_')) {
        const a = id.slice(5), A = AMMO[a];
        if (!A) continue;
        const add = Math.max(0, Math.min(n, A.max - P.ammo[a]));
        if (add > 0) { P.ammo[a] += add; got.push(`+${add} ${A.n}`); } else cash += (A.p || 0.5) * n / Math.max(1, A.box || 1);
        continue;
      }
      const it = ITEMS[id];
      if (!it) continue;
      const add = P.addItem(id, n, true);
      if (add > 0) got.push(add > 1 ? `${it.n} x${add}` : it.n);
      if (add < n) cash += it.p * 0.5 * (n - add);
    }
    cash = Math.round(cash * 100) / 100;
    if (cash > 0) { this.earn(cash, why); got.push(fmtMoney(cash)); }
    if (got.length) Audio_.ui('pick');
    return got;
  },
  /* Bir mektubu ya da defter sayfasını oku (bulunca açılır, sonra çantadan değil buradan: ruinNotes kayıtta) */
  readRuinNote(id) {
    const N = RUIN_NOTES[id];
    if (!N) return;
    const [t, x] = N();
    this.ruinNotes[id] = 1;
    UI.info(t, `<p class="note">${x}</p>`);
  },

  /* ---------------- harabe ---------------- */
  /* Harabenin (ve mahzeninin) eşyaları: aranmamışsa arama işi; mahzen kapağı ve merdiveni; piyano ve saat çalınır/okunur */
  ruinFurn(b, o, i) {
    if (o === O.TRAPDOOR) return { label: Tr('Mahzen Kapağı'), acts: [{ n: Tr('Mahzene İn'), fn: () => this.cellarDown(b, i) }] };
    if (o === O.LADDER) return { label: Tr('Merdiven'), acts: [{ n: Tr('Yukarı Çık'), fn: () => this.cellarUp(b) }] };
    const S = this.searchSpec(o);
    if (!S) return null;
    const run = this.searchRun(b, i, o), key = run[0], done = this.searchedAt(b, key), acts = [];
    if (o === O.PIANO) acts.push({ n: Tr('Piyano Çal'), fn: () => this.ruinPiano() });
    if (o === O.GCLOCK) acts.push({ n: Tr('Saate Bak'), fn: () => UI.feed(Tr('🕰️ Akrep üçte, yelkovan dörtte durmuş; saatin kurgusu çoktan bitmiş.')) });
    if (o === O.SAFE) {
      if (done) return { label: S.l, acts: [{ n: Tr('Kasa Açık'), fn: () => UI.feed(Tr('Kasa açık ve boş.')) }] };
      const L = this.ruinLootAt(b, key) || { lock: 4 };
      return { label: S.l, acts: this.lockedActs(L.lock || 4, S.l, () => this.searchDone(b, key, o, S, run)) };
    }
    if (o === O.HOMECHEST && !done) {
      const L = this.ruinLootAt(b, key);
      if (L && L.lock) return { label: Tr('Kilitli Sandık'), acts: this.lockedActs(L.lock, Tr('Kilitli Sandık'), () => this.searchDone(b, key, o, S, run)) };
    }
    if (!done) acts.push({ n: S.v, hold: S.h, kneel: S.k, fn: () => this.searchDone(b, key, o, S, run) });
    return acts.length ? { label: S.l, acts } : null;
  },
  /* Kilitli kasa ya da sandık: maymuncukla açılır (pim sayısı zorluğu); maymuncuk yoksa kilidi yoklarsın */
  lockedActs(pins, name, onOpen) {
    const P = this.player;
    if (P.has('lockpick')) return [{ n: Tr('Maymuncukla Aç'), toolId: 'lockpick', fn: () => UI.openLockpick(null, { name, pins, onOpen }) }];
    return [{ n: Tr('Kilidi Yokla'), fn: () => UI.feed(Tr('Sağlam bir kilit. Maymuncuk olmadan açılmaz.'), 'warn') }];
  },
  ruinPiano() {
    this.qEvent('song');
    const sc = [262, 277, 311, 349, 370, 415, 466, 523];
    [0, 2, 4, 3, 5, 1, 2, 0].forEach((n, k) => setTimeout(() => Audio_.pluck(sc[n] * (0.97 + Math.random() * 0.06), 0.1), k * 260));
    UI.feed(Tr('🎵 Akordu çoktan kaçmış piyanodan yamuk bir türkü döküldü.'));
  },
  /* Arama bitti: eşya (ve bitişik sırası) açık kalır, ganimet verilir, mektup açılır; molozun altından kapak çıkabilir */
  searchDone(b, key, o, S, run) {
    const W = this.world, ruin = b.type === 'ruin', off = !ruin;
    if (this.searchedAt(b, key)) return;
    const until = ruin ? RUIN_FOREVER : this.day + 7;
    for (const k of run || [key]) W.searched.set(searchKey(b, k), until);
    if (o === O.RUBBLE) return this.rubbleDone(b, key, S);
    let L = ruin ? this.ruinLootAt(b, key) : this.officeLoot(b, o, key);
    if (!L) L = this.junkLoot(S.j, key);
    if (off) { this.officeTheft(b, key); this.qEvent('office', b); }
    const got = this.giveLoot(L, ruin ? Tr('Harabe') : Tr('Hırsızlık'));
    this.searchFx(o, key);
    const where = S.l;
    // Ashcombe yadigârı (js/heirlooms.js): harabede planda işaretli eşyada, ofiste tapunun kasasında
    const hl = ruin ? this.heirRuinLoot(b, o, L) : L.heir, hg = !!hl && this.heirGive(hl, Tr`${where}: bezle sarılmış, armalı bir şey...`);
    if (got.length) UI.feed(Tr`${where}: ${got.join(', ')}`);
    else if (!L.note && !hg) UI.feed(this.emptyLine(S.j));
    if (L.note) this.readRuinNote(L.note);
    this.skillXp('survival', 1);
    this.stat('searched', 1);
  },
  /* Moloz kaldırıldı: altında mahzen kapağı varsa kapak görünür, yoksa moloz kenara çekilir (karo boşalır) */
  rubbleDone(b, i, S) {
    const W = this.world, P = RUIN_PLANS[b.rk], lx = (i % WW) - b.x, ly = Math.floor(i / WW) - b.y;
    const hatch = P && P.hatch && P.hatch[0] === lx && P.hatch[1] === ly && b.floor !== -1;
    W.obj[i] = hatch ? O.TRAPDOOR : 0;
    W.buildingSolid(b);
    W.invalidateChunkAt((i % WW) * TS + 8, Math.floor(i / WW) * TS + 8, true);
    this.fx.shake = Math.max(this.fx.shake || 0, 2);
    if (!Audio_.play('hit_wood', { vol: 0.9, rate: 0.75 })) Audio_.thud(0.5);
    this.skillXp('strength', 2);
    if (hatch) {
      setTimeout(() => Audio_.play('discover'), 250);
      UI.help(Tr('Molozun altından demir halkalı bir <b>yer kapağı</b> çıktı. Aşağısı zifiri karanlık olmalı; inmeden önce fenerini yak.'), 7);
      return;
    }
    const L = this.junkLoot('rubble', i), got = this.giveLoot(L, Tr('Harabe'));
    UI.feed(got.length ? Tr`Molozun altından: ${got.join(', ')}` : this.emptyLine('rubble'));
  },
  /* aranan eşyanın sesi ve tozu; çizim güncellenir (açık çekmece, kapak) */
  searchFx(o, i) {
    const W = this.world, x = (i % WW) * TS + 8, y = Math.floor(i / WW) * TS + 8;
    W.invalidateChunkAt(x, y, true);
    if (o === O.CRATE || o === O.HOMECHEST) { Audio_.play('chest') || Audio_.thud(0.3); }
    else Audio_.play('door_open', { vol: 0.35, rate: o === O.WARDROBE || o === O.CABINET ? 0.9 : 1.6 });
    for (let k = 0; k < 6; k++) { const p = this.parts && this.parts.add('dust', x + rnd(-6, 6), y + rnd(-4, 4), rnd(-10, 10), rnd(-14, -4), rnd(0.6, 1.2), 1.5, '#b8a888'); if (p) { p.vz = rnd(8, 20); p.z = rnd(4, 12); } }
  },
  /* Kayıttan dönüşte ya da yeni dünyada kaldırılmış molozlar uygulanır (karo boşalır ya da kapak görünür) */
  applyRuinState() {
    const W = this.world;
    if (!W || !W.searched) return;
    for (const b of W.buildings) {
      if (b.type !== 'ruin' || !b.enter) continue;
      let ch = false;
      for (let ly = 1; ly < b.h - 1; ly++) for (let lx = 1; lx < b.w - 1; lx++) {
        const i = (b.y + ly) * WW + b.x + lx;
        if (W.obj[i] !== O.RUBBLE || !W.searched.has(i)) continue;
        const P = RUIN_PLANS[b.rk];
        W.obj[i] = P && P.hatch && P.hatch[0] === lx && P.hatch[1] === ly ? O.TRAPDOOR : 0;
        ch = true;
      }
      if (ch) { if (b.fl0) b.fl0 = null; W.buildingSolid(b); W.invalidateChunkAt((b.x + b.w / 2) * TS, (b.y + b.h / 2) * TS, true); }
    }
  },

  /* ---------------- mahzen ---------------- */
  /* Kapaktan merdivenle in: ekran kısa kararır, mahzende merdivenin yanında durursun */
  cellarDown(b, i) {
    const P = this.player;
    if (P.carry || P.riding) { UI.feed(Tr('Elin doluyken merdivenden inemezsin.'), 'warn'); return; }
    if (this.law.level > 0) { UI.feed(Tr('Kanun peşindeyken mahzene saklanamazsın: kapağın üstüne çıkıp seni bulurlar.'), 'warn'); return; }
    Audio_.play('door_open', { vol: 0.7, rate: 0.7 });
    UI.fade(() => {
      if (!this.setFloor(b, -1)) return;
      this.cellarPlace(b, i);
      this.qEvent('cellar', b);
      const lit = P.lantern && P.has('lantern');
      UI.feed(lit ? Tr('🏮 Fenerin ışığı rutubetli taş duvarlara vurdu.') : P.has('lantern') ? Tr`Burası zifiri karanlık. Fenerini yak (${Input.glyph('lantern')}).` : Tr('Burası zifiri karanlık; kapaktan sızan ışık yalnızca merdivenin dibini aydınlatıyor.'), lit ? '' : 'warn');
      this.hintOnce('cellar', Tr('Mahzendesin. Eşyaları yine tek tek arayabilirsin; çıkmak için merdivene dön.'), 7);
    }, Tr('Merdivenden iniyorsun...'), true);
  },
  /* Merdivenden çık: kapağın yanında durursun */
  cellarUp(b) {
    if (!b || b.floor !== -1) return;
    Audio_.play('door_open', { vol: 0.6, rate: 0.75 });
    UI.fade(() => {
      const C = RUIN_PLANS[b.rk], i = (b.y + C.hatch[1]) * WW + b.x + C.hatch[0];
      this.setFloor(b, 0);
      this.cellarPlace(b, i);
    }, Tr('Yukarı çıkıyorsun...'), true);
  },
  /* merdivenin (kapağın) yanındaki boş karoya yerleş, merdivene dönük */
  cellarPlace(b, i) {
    const P = this.player, W = this.world, cx = (i % WW) * TS + 8, cy = Math.floor(i / WW) * TS + 8;
    for (const [dx, dy] of [[16, 0], [-16, 0], [0, -16], [0, 16], [16, -16], [-16, -16]]) {
      const x = cx + dx, y = cy + dy;
      if (W.buildingAtPx(x, y) !== b || W.blocked(x, y, 4)) continue;
      P.x = x; P.y = y; P.vx = P.vy = 0; P.mv = 0; P.ang = Math.atan2(cy - y, cx - x);
      this.cam.x = P.x; this.cam.y = P.y;
      return;
    }
  },

  /* ---------------- arka ofis ---------------- */
  /* Ofisin adı: işletmeye göre */
  officeName(b) {
    switch (b.type) {
      case 'saloon': case 'cantina': return Tr('Patronun Odası');
      case 'bank': return Tr('Müdürün Odası');
      case 'gambling': return Tr('Sayım Odası');
      case 'county': return Tr('Hâkimin Odası');
    }
    return Tr('Arka Ofis');
  },
  /* Kapısı açık mı: kendi işletmen, o gün maymuncukla açtığın ya da kırdığın kapı */
  officeOpen(b) { return !!b.off && (!!this.bizOf(b) || b.offPicked === this.day || b.offForced === this.day); },
  /* Kilit durumu değiştiyse çarpışma ve çizim yenilenir (arka duvardaki kapı: kilitliyken duvar, kanadı kapalı) */
  officeSync(b) {
    if (!b || !b.off) return;
    // içerideyken kilit yenilenirse (gece yarısı) kapı arkandan kapanmaz: çıkana dek açık kalır
    const open = this.officeOpen(b) || (!!b.offOpen && this.insideB === b && this.inOfficeP(b));
    if (!!b.offOpen === open) return;
    b.offOpen = open;
    this.world.buildingSolid(b);
    this.world.invalidateChunkAt(b.off.dx * TS + 8, b.y * TS + 8, true);
  },
  officeSyncAll() { for (const b of this.world.buildings) if (b.off) this.officeSync(b); },
  /* Oyuncu ofisin içinde (ya da kapısının eşiğinde) mi */
  inOfficeP(b) {
    const P = this.player, tx = Math.floor(P.x / TS), ty = Math.floor(P.y / TS);
    return inAnnex(b, tx, ty) || (!!b.off && tx === b.off.dx && ty === b.y);
  },
  /* Ofis kapısı: kilitliyken yokla, maymuncuk, omuzla kır (görülürse suç) */
  officeDoorActs(b) {
    const P = this.player, acts = [{ n: Tr('Kapıyı Yokla'), fn: () => this.officeKnock(b) }];
    if (P.has('lockpick')) acts.push({ n: Tr('Maymuncukla Aç'), toolId: 'lockpick', fn: () => UI.openLockpick(null, { name: this.officeName(b), pins: b.type === 'bank' || b.type === 'gambling' ? 4 : 3, noise: [b.off.dx * TS + 8, b.y * TS + 8], onOpen: () => this.officeUnlock(b, 'pick') }) });
    acts.push({ n: Tr('Kapıyı Kır'), hold: 1.6, kneel: 'work', fn: () => this.officeUnlock(b, 'force') });
    return { label: this.officeName(b) + ' · ' + Tr('Kilitli'), acts };
  },
  officeKnock(b) {
    const s = b.staffNpc && !b.staffNpc.dead && !b.staffNpc.remove ? b.staffNpc : null;
    if (s && this.isOpen(b)) s.say(pick([Tr('Orası personele özel, bayım!'), Tr('O kapı sana göre değil. Bir şey mi lazım?')]), 3);
    else UI.feed(Tr('Kapı kilitli. Üstünde küçük bir levha: "Yalnızca personel".'), 'warn');
  },
  /* Kapı açıldı: maymuncukla sessiz (yalnızca görülürse suç), kırınca gürültülü */
  officeUnlock(b, how) {
    const x = b.off.dx * TS + 8, y = b.y * TS + 8;
    if (how === 'pick') { b.offPicked = this.day; this.stat('locksPicked', 1); UI.feed(Tr('🗝️ Kilit sessizce açıldı.')); }
    else {
      b.offForced = this.day;
      if (!Audio_.play('hit_wood', { vol: 1.2, rate: 0.8 })) Audio_.thud(0.8);
      this.fx.shake = 3.5;
      this.noise(x, y, 220, 'loud');
      UI.feed(Tr('Kapıyı omuzlayıp kırdın.'), 'warn');
    }
    this.officeSync(b);
    this.crime('trespass', x, y);
  },
  /* Ofisteki eşyalar: kapı, aranabilir eşyalar (yalnızca ofisin içinden), kendi işletmende arama yok */
  officeFurn(b, o, i) {
    const tx = i % WW, ty = Math.floor(i / WW);
    if (o === O.RDOOR && tx === b.off.dx && ty === b.y) return b.offOpen ? null : this.officeDoorActs(b);
    if (!inAnnex(b, tx, ty)) return undefined;
    if (!this.inOfficeP(b) || this.bizOf(b)) return null;
    const S = this.searchSpec(o);
    if (!S || o === O.TABLE) return null;
    const run = this.searchRun(b, i, o), key = run[0];
    if (this.searchedAt(b, key)) return o === O.SAFE ? { label: S.l, acts: [{ n: Tr('Kasa Açık'), fn: () => UI.feed(Tr('Kasa açık ve boş.')) }] } : null;
    if (o === O.SAFE) return { label: S.l, acts: this.lockedActs(b.type === 'bank' || b.type === 'gambling' ? 5 : 4, S.l, () => this.searchDone(b, key, o, S, run)) };
    return { label: S.l, acts: [{ n: S.v, hold: S.h, kneel: S.k, fn: () => this.searchDone(b, key, o, S, run) }] };
  },
  /* Ofiste bulunan: işletmeye göre para; kasada çok, çekmecelerde az; ara sıra değerli bir şey */
  officeLoot(b, o, i) {
    const k = { saloon: 1, cantina: 0.9, gambling: 1.3, bank: 1.5, county: 1.1 }[b.type] || 1;
    const r = (s) => hash2(i % WW, Math.floor(i / WW), s + this.day * 7);
    const L = { it: [], $: 0 };
    if (o === O.SAFE) {
      L.$ = Math.round((16 + r(3) * 18) * k * 100) / 100;
      if (r(5) < 0.35) L.it.push([pick(['gold_ring', 'necklace', 'pocket_watch']), 1]);
      if (r(7) < 0.12) L.it.push(['gold_nugget', 1]);
      if (!this.heirFound('hl_deed') && this.heirOfficeB() === b) L.heir = 'hl_deed';   // Ashcombe tapusu (js/heirlooms.js)
    } else if (o === O.DESK) {
      if (r(3) < 0.8) L.$ = Math.round((1 + r(4) * 3) * k * 100) / 100;
      if (r(5) < 0.4) L.it.push([pick(['cigar', 'tobacco', 'cig_card']), 1]);
      if (r(6) < 0.08) L.it.push(['pocket_watch', 1]);
    } else if (o === O.CABINET || o === O.BOOKCASE) {
      if (r(3) < 0.45) L.$ = Math.round((0.4 + r(4) * 1.6) * k * 100) / 100;
      if (r(5) < 0.3) L.it.push([pick(['whiskey', 'cognac', 'cigar', 'lockpick']), 1]);
    } else return this.junkLoot(this.searchSpec(o).j, i, 1);
    return L;
  },
  /* Ofisten çalmak: tanık görürse hırsızlık; onur kaybı */
  officeTheft(b, i) {
    this.crime('theft', (i % WW) * TS + 8, Math.floor(i / WW) * TS + 8);
  },
  /* Gün dönünce: süresi dolan aramalar kapanır (ofis yeniden doludur), kapı kilitleri yenilenir */
  ruinDayTick() {
    const W = this.world, S = W && W.searched;
    if (!S) return;
    for (const [k, d] of S) if (d < this.day) { const i = k < 0 ? -k - 1 : k; S.delete(k); W.invalidateChunkAt((i % WW) * TS + 8, Math.floor(i / WW) * TS + 8, true); }
    this.officeSyncAll();
  },
};
