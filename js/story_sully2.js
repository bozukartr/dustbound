'use strict';
/* ==========================================================
   FRONTIER'S END — Sully'nin Senedi, İkinci Kısım: "Ovanın Fiyatı" (Bölüm 11–16)
   Kızıl Jack yakalandı, tapu sahibine döndü. Ama Jack tapuyu kendisi için çalmamıştı: bir arazi şirketinin vekili,
   ovadan geçecek şube hattının güzergâhını önceden öğrenmiş; hattın geçeceği çiftliklerin senetlerini bankadan topluyor.
   Sully'nin senedi de, oyuncunun ailesinin haczedilen toprağı da bunların arasında. Takip, kulak misafirliği, gece
   baskını, mezat ve hesaplaşmadan sonra mahkeme hileyle alınan senetleri iptal eder; aile toprağına döner.
   Bütün adlar ve kurumlar uydurmadır. Bölümler senaryo sistemiyle (js/scenario.js) akar: haritadaki işarette başlar,
   yolculukta at üstünde konuşulur, zor anlarda kontrol noktası tutulur, başarısızlıkta oradan yeniden denenir.
   ========================================================== */
const S2 = {
  DEBT: 45,                 // Sully'nin borcu (mezatta ödenebilir)
  NEAR: 120,                // varış yakınlığı (px)
  TAIL: { SP: 68, SEE: 230, LOST: 950, WARN: 820 },   // Danner'ı takip: hızı, görüşü, kaybetme uzaklığı, uyarı
  HEAR: 150,                // kulak misafiri: konuşanlara en çok uzaklık
  SPOT: [70, 125],          // fark edilme: dibinde her zaman, bu uzaklıkta ayaktaysan (çömelmezsen)
  WAVES: [2, 3, 3], WGAP: 6, DEF: 650,                // Ateş Gecesi: dalgalar, aralık, çiftlikten en çok uzaklık
  ARSON: 9, THORNE: 30,     // teslim ödülleri
};
const THORNE_LOOK = { sex: 'm', skin: '#e8c4a8', hair: '#2a2420', hairStyle: 1, beard: 2, beardLen: 0.3, hat: 'bowler', hatCol: '#2a2a2e', coat: '#5c5e66', shirt: '#ece6da', pants: '#46484e', eyes: '#4a4a5a', coatLen: 0.85 };
const DANNER_LOOK = { sex: 'm', skin: '#c8946a', hair: '#4a3020', hairStyle: 2, beard: 3, beardLen: 0.6, hat: 'flat', hatCol: '#4a3a2a', coat: '#6a5a3a', shirt: '#9a8a6a', pants: '#3a3428', eyes: '#3a5a3a', coatLen: 0.5 };
const PELL_LOOK = { sex: 'm', skin: '#ecc8b0', hair: '#9a9088', hairStyle: 1, beard: 0, beardLen: 0, hat: 'top', hatCol: '#1a1a1e', coat: '#2a2a32', shirt: '#f0ece4', pants: '#2a2a30', eyes: '#5a6a7a', coatLen: 0.8 };
const THORNE_HORSE = { col: '#d8d0c0', mane: '#8a8070', blanket: '#3a3a4a' };

STORY_SULLY.push(
  /* 11 — Bankadan Gelen Mektup: Sully'nin senedi bir arazi şirketine satılmış. Bankaya, şerife; Jack tütün karşılığı konuşur */
  {
    t: () => Tr('Bankadan Gelen Mektup'),
    sum: () => Tr('Sully\'nin senedi Ovalar Arazi Şirketi\'ne satılmıştı. Bankacı Pell on iki çiftliğin senedini sattığını itiraf etti; Jack tapuyu Edgar Thorne için çaldığını söyledi.'),
    sub: () => Tr('İkinci Kısım · Ovanın Fiyatı'),
    startAt(S) { const R = S.ranch; return { x: R.x, y: R.y, r: 110, from: 8, to: 19, ok: (S2_) => this.day > (S2_.flags.p1Day || 0), wait: () => Tr('Sully seni yarın sabah bekliyor.'), n: () => Tr('Sully\'nin çiftliği') }; },
    awaitOn(S) { this.s2Setup(S); const R = S.ranch; this.sullyGo(R.x + 6, R.y - 4); },
    talk: () => [
      ['S', Tr('Geldin mi? İyi. Şuna bir bak.')],
      ['S', Tr('Bankadan: "Çiftliğinizin ipotek senedi Ovalar Arazi Şirketi\'ne devredilmiştir. Kalan borç otuz gün içinde ödenecektir."')],
      ['P', Tr('Otuz gün mü? Borcun vadesi yıllar sonraydı.')],
      ['S', Tr('Öyleydi. Senedimi satmışlar, {ad}. Adını bile duymadığım bir şirkete.')],
      ['S', Tr('Kasabaya inelim. Pell\'e yüzüne bakarak sormak istiyorum.')],
    ],
    talkDelay: 0.8,
    steps: [
      { t() { return Tr`Sully ile ${this.s2BankTown()} bankasına sür`; }, at() { return this.sDoor(this.s2Bank(), 4); }, wp: true, follow: true,
        chk() { const p = this.sDoor(this.s2Bank(), 4), P = this.player; return !p || dist(P.x, P.y, p.x, p.y) < S2.NEAR; },
        on() { const p = this.sDoor(this.s2Bank(), 26); if (p) this.sullyGo(p.x - 18, p.y, true); },
        hint: () => Tr`Atına bin ve Sully'nin yanında kasabaya sür. Yanındayken kontrolleri bırakırsan atın onunla gider, konuşma da sürer.`,
        ride: () => [
          ['S', Tr('Bu yolu en son tapuyla birlikte sürmüştüm. Jack de şu kayalıkların ardından çıkmıştı.')],
          ['S', Tr('Horace Pell. O bankanın başına geçeli on yıl oldu. Babanın kapısına kilidi vurduran da oydu.')],
          ['P', Tr('Hatırlıyorum. Kapıda şapkasını bile çıkarmamıştı.')],
          ['S', Tr('Kötü adam değildir aslında. Korkak adamdır. Korkak adam, kötü adamdan çok zarar verir.')],
          ['S', Tr('Bu ovaya bugüne dek kimse beş kuruş vermedi. Kuraklık, çekirge, kış... Şimdi bir şirket kâğıt topluyor. Neden?')],
          ['P', Tr('Toprakta bizim bilmediğimiz bir şey var demek.')],
          ['S', Tr('Ya da yakında olacak bir şey.')],
        ] },
      { t: () => Tr('Bankaya gir'), ev: 'enter', ok: (b) => b && b.type === 'bank', at() { return this.sDoor(this.s2Bank(), 4); },
        skip() { return !this.s2Bank(); },
        on() { const p = this.sDoor(this.s2Bank(), 22); if (p) this.sullyGo(p.x - 14, p.y); },
        after: () => [
          ['M', Tr('Bay Sully... Ve sen. Ne kadar büyümüşsün.')],
          ['S', Tr('Senedimi kime sattın, Horace?')],
          ['M', Tr('Yasal bir devir, Dunham. Ovalar Arazi Şirketi. Vekilleri Bay Edgar Thorne iyi fiyat verdi.')],
          ['P', Tr('Başka kimin senedini aldılar?')],
          ['M', Tr('...Harlow\'un kuzeyindeki on iki çiftliğin. Hacizli olanların hepsini. Sizinkini de, evlat. Babanınkini.')],
          ['S', Tr('Ve sen sormadın, neden diye.')],
          ['M', Tr('Banka soru sormaz, Dunham. Banka hesap tutar.')],
          ['S', Tr('Hadi, {ad}. Burada nefes alınmıyor. Harlow\'a, şerife dönelim; Jack hâlâ hücrede.')],
        ] },
      { t: () => Tr('Sully ile Harlow\'a, şerif ofisine sür'), ev: 'enter', ok: (b) => b && b.type === 'sheriff', at() { return this.sDoor(this.sBld('sheriff'), 4); }, wp: true, follow: true,
        on() { const p = this.sDoor(this.sBld('sheriff'), 22); if (p) this.sullyGo(p.x - 14, p.y, true); },
        hint: () => Tr`Sully'nin yanında Harlow'a sür ve şerif ofisine gir.`,
        ride: () => [
          ['S', Tr('On iki çiftlik... Pell bunu söylerken yüzüme bakamadı.')],
          ['P', Tr('Babamın toprağı da aralarında.')],
          ['S', Tr('Biliyorum. Bu artık yalnız benim kavgam değil, {ad}.')],
          ['S', Tr('Jack bir şey biliyor. O tapuyu kimin için çaldığını biliyor.')],
          ['P', Tr('Konuşur mu?')],
          ['S', Tr('Kızıl Jack mi? Karşılığında bir şey alırsa her şeyi konuşur.')],
        ],
        after: () => [
          ['W', Tr('Sully. Yine mi tapu? Yok... Yüzünde başka bir şey var.')],
          ['S', Tr('Jack\'le konuşmamız lazım.')],
          ['W', Tr('Seninle konuşmaz. Ama gençi sordu. Bir de tütün istiyor; bütün gün parmaklıkları kemiriyor.')],
        ] },
      { t: () => Tr('Jack için çiğneme tütünü al'), ev: 'buy', ok: (d) => !!d && d.id === 'tobacco', at() { return this.sDoor(this.sBld('general'), 4); },
        skip() { return this.player.has('tobacco'); },
        hint: () => Tr`Genel mağazada <b>Alışveriş</b>'i aç ve <b>${ITEMS.tobacco.n}</b> al.` },
      { t: () => Tr('Tütünü hücredeki Jack\'e götür'), at() { return this.sDoor(this.sBld('sheriff'), -14); },
        chk() { const b = this.insideB; return !!(b && b.type === 'sheriff'); },
        done() { if (this.player.has('tobacco')) this.player.removeItem('tobacco', 1); },
        hint: () => Tr`Şerif ofisine gir; Jack arkadaki hücrede.`,
        after: () => [
          ['R', Tr('Bak sen, çiftçi. Unutmamışsın.')],
          ['P', Tr('Konuş, Jack. Tapuyu kimin için çaldın?')],
          ['R', Tr('Gri takım elbiseli biri. Thorne. Elinde hep kâğıt, cebinde hep para. Elli dolar verdi, "Sully\'nin tapusunu getir" dedi.')],
          ['R', Tr('Tapu kaybolunca ne olur, bilir misin? Mahkeme yıllarca uğraşır. O arada yaşlı adam borcunu yenileyemez, banka haczeder...')],
          ['S', Tr('...ve senet satılır. Kimsenin istemediği bir çiftlik, ucuza.')],
          ['R', Tr('Kimsenin istemediği mi? Hah. Kuzey sırtında ölçümcüler var. Üç gündür direk dikip ip geriyorlar. Başlarında Danner diye biri.')],
          ['P', Tr('Ölçümcüler mi?')],
          ['R', Tr('Ben bir şey demedim. Tütün için sağ ol, çiftçi.')],
          ['S', Tr('Ölçümcüler... Demiryolu, {ad}. Birileri bu ovadan demiryolu geçeceğini biliyor.')],
          ['S', Tr('Yarın sabah kuzey sırtına çıkalım. Dürbünü unutma.')],
        ] },
    ],
  },

  /* 12 — Kuzey Sırtındaki Ölçümcüler: gözetle, Danner'ı fark edilmeden takip et, Thorne'la konuşmasına kulak misafiri ol,
     çadırdan güzergâh haritasını çal, peşine düşen atlılardan kurtul, haritayı Sully'ye götür */
  {
    t: () => Tr('Kuzey Sırtındaki Ölçümcüler'),
    sum: () => Tr('Ustabaşı Danner\'ı izleyip Thorne\'la konuşmasını dinledin: şube hattı ovadan geçecekti. Güzergâh haritasını çalıp kaçtın.'),
    startAt(S) { const R = S.ranch; return { x: R.x, y: R.y, r: 110, from: 5, to: 12, n: () => Tr('Sully\'nin çiftliği') }; },
    awaitOn(S) { this.s2Setup(S); const R = S.ranch; this.sullyGo(R.x + 6, R.y - 4); },
    cp: true,
    goals: [{ t: () => Tr('Danner\'ı hiç şüphelendirmeden takip et'), ok: (S) => !S.flags.dSus }, { t: () => Tr('Haritayı kimseye görünmeden al'), ok: (S) => !S.flags.loud12 }],
    talk: () => [['S', Tr('Dürbünün yanında mı? Güzel. Kuzey sırtından kampı rahat görürüz. Atına bin.')]],
    // sahne: kamp ve buluşma yeri (kontrol noktasında o adıma göre yeniden kurulur)
    scene(S) { this.s2Setup(S); this.s2Camp(S, 'work'); if (S.st <= 3) this.s2Meet(S); },
    start() { const P = this.player; if (!P.has('binoculars')) P.addItem('binoculars', 1, true); },
    steps: [
      { t: () => Tr('Sully ile kuzey sırtına sür'), at() { return this.story.p2.ridge; }, wp: true, follow: true,
        chk() { const q = this.story.p2.ridge, P = this.player; return dist(P.x, P.y, q.x, q.y) < S2.NEAR; },
        on(S) { const q = S.p2.ridge; this.sullyGo(q.x + 14, q.y + 6, true); },
        ride: () => [
          ['S', Tr('Dün gece uyuyamadım. Rüyamda Martha\'nın mezarının üstünden ray geçiyordu.')],
          ['P', Tr('Belki sadece yol ölçüyorlardır. Ya da sulama kanalı.')],
          ['S', Tr('Yol için kimse on iki çiftliğin senedini toplamaz, evlat.')],
          ['S', Tr('Gerçekten demiryoluysa bu ova bir gecede altın değerine çıkar.')],
          ['P', Tr('Ve o altın kimin cebine girer?')],
          ['S', Tr('Senetleri elinde tutanın.')],
        ] },
      { t: () => Tr('Ölçümcülerin kampını dürbünle gözetle'), how: 'binoc', at() { return this.story.p2.survey; },
        chk() { return this.s2Seen(this.story.p2.survey); },
        hint: () => Tr`${Input.glyph('satchel')} <b>Çanta</b> → <b>Alet & Giysi</b> → <b>Dürbün</b>; kampa doğru bak.`,
        after: () => [
          ['P', Tr('Üç ölçümcü, iki tüfekli adam. Bir de başlarında bağırıp duran biri; Danner olmalı.')],
          ['S', Tr('Bak, atına biniyor. Bir yere gidiyor. Peşine takıl, {ad}; ama arayı aç. Ben burada beklerim.')],
        ] },
      { t: () => Tr('Danner\'ı fark edilmeden takip et'), how: 'unseen', cp: true,
        at() { return this.scnFind('danner') || this.story.p2.shack; },
        on(S) { const e = this.scnFind('danner'), M = S.p2.shack; if (e) { e.mounted = e.mounted || { col: '#6a4a2a', mane: '#2a1a10', blanket: '#4a3a2a' }; e.aw = 0; e.awSaid = false; e.scnAt = false; e.scnSpotted = false; e.scnAI = { k: 'tail', x: M.x + 20, y: M.y + 8, sp: S2.TAIL.SP, see: S2.TAIL.SEE, lost: S2.TAIL.LOST }; } },
        tick(S) { const e = this.scnFind('danner'); if (e && e.aw > 0.5) S.flags.dSus = 1; },
        chk() { const e = this.scnFind('danner'), P = this.player; return !!(e && e.scnAt && dist(P.x, P.y, e.x, e.y) < 650); },
        fail: [
          ScnF.when(function () { const e = this.scnFind('danner'); return !!(e && e.scnSpotted); }, () => Tr('Danner seni fark etti.')),
          ScnF.leash(function () { return this.scnFind('danner'); }, S2.TAIL.WARN, () => Tr('Danner\'ın izini kaybettin.'), (n) => Tr`Danner'ı kaybediyorsun! ${n}`),
        ],
        hint: () => Tr`Arayı aç: Danner arada omzunun üstünden bakar; o sırada gördüğü yerdeysen şüphelenir (başının üstündeki işaret dolar). Çok geride kalırsan izini kaybedersin. Tepeler, ağaçlar ve gece seni saklar.` },
      { t: () => Tr('Thorne ile Danner\'ın konuşmasına kulak misafiri ol'), how: 'crouch', cp: true,
        at() { return this.scnFind('thorne') || this.story.p2.shack; },
        chk() { return !!this.story.flags.heard; },
        fail: [ScnF.when(function () { return this.s2Spotted(); }, () => Tr('Thorne ile Danner seni gördü.'))],
        hint: () => Tr`Atından in, ${Input.glyph('crouch')} ile çömel ve konuşanlara sokul. Yeterince yakındayken konuşmayı duyarsın; çok yaklaşırsan ya da ayakta kalırsan görürler.`,
        beat: function* (M, S) {
          const near = () => this.s2Hear();
          yield M.say([
            ['T', Tr('Güzergâh kesinleşti mi, Danner?')],
            ['D', Tr('Kesinleşti. Şube hattı Harlow\'un kuzeyinden geçip ovayı ikiye bölüyor. Sully\'nin çiftliği, {soyad} çiftliği, dere boyundaki bütün otlaklar.')],
            ['T', Tr('Demiryolu şirketi araziyi bahardan önce satın almaz. O zamana dek senetlerin hepsi bizde olmalı.')],
            ['D', Tr('Yaşlı adam inat ediyor. Tapusunu geri aldı.')],
            ['T', Tr('Tapu umurumda değil. Senedini bankadan aldım, vadeyi otuz güne çektim. Ödeyemezse mezata çıkar.')],
            ['D', Tr('Ya öderse? Yanındaki genç Jack\'in ödülünü aldı.')],
            ['T', Tr('Ödeyecek bir çiftliği kalmazsa ödeyemez. Bir gece ahırı yanar, adam korkar, satar. Herkes satar.')],
            ['D', Tr('Ya harita?')],
            ['T', Tr('Senin çadırında kalsın. Kimseye gösterme. O kâğıt, bu ovanın bütün fiyatı.')],
          ], 0, near);
          S.flags.heard = 1;
        },
        after: () => [['P', Tr('Harita Danner\'ın çadırında. Onu alırsam her şeyi kanıtlarım.')]] },
      { t: () => Tr('Danner\'ın çadırından güzergâh haritasını al'), how: 'unseen', cp: true, mapStep: true,
        at() { return this.scnFind('dtent') || this.story.p2.survey; },
        on(S) {
          const t = this.scnFind('thorne'), d = this.scnFind('danner'), C = S.p2.survey;
          if (t) t.scnAI = { k: 'ride', x: S.p2.out.x, y: S.p2.out.y, sp: 95 };
          if (t && !t.mounted) t.mounted = Object.assign({}, THORNE_HORSE);
          if (d) d.scnAI = { k: 'ride', x: C.x + 30, y: C.y + 12, sp: 80 };
        },
        tick(S) {
          const d = this.scnFind('danner');
          // Danner kampa döndü: nöbetçilere katılır
          if (d && d.scnAI && d.scnAt && d.scnAI.k === 'ride') { d.scnAI = null; d.mounted = null; d.hostile = true; d.scnFoe = true; d.weapon = 'cattleman'; d.home = { x: S.p2.survey.x, y: S.p2.survey.y, r: 90 }; }
          if (this.ents.some(e => e.scnFoe && e.aggro && !e.dead)) S.flags.loud12 = 1;
        },
        chk() { return !!this.story.flags.map; },
        hint: () => Tr`Kampa sessizce yaklaş (${Input.glyph('crouch')} çömel). Danner'ın çadırının yanında ${Input.glyph('work')} basılı tut: <b>Haritayı Al</b>. Nöbetçiler seni görürse ateş açar.` },
      { t: () => Tr('Peşine düşen atlılardan kurtul'), how: 'escape', cp: true,
        on(S) { this.s2Pursuers(S); },
        at() { return this.story.ranch; },
        chk() { const P = this.player; return !this.ents.some(e => e.scnId === 'pur' && !e.dead && !e.remove && !e.bound && e.state !== 'tied' && e.state !== 'downed' && dist2(e.x, e.y, P.x, P.y) < 1000 * 1000); },
        hint: () => Tr`Atına bin ve uzaklaş (${Input.glyph('sprint')} basılı: dörtnala) ya da dur ve çatış. Peşindekilerin hepsinden 1000 adım uzaklaşınca kurtulursun.`,
        after: () => [['P', Tr('Kurtuldum. Şimdi Sully\'ye...')]] },
      { t: () => Tr('Haritayı Sully\'ye götür'), ev: 'talk', at() { return this.sullyEnt() || this.story.ranch; }, wp: true,
        on(S) { const R = S.ranch; this.sullyGo(R.x + 6, R.y - 4); },
        say: () => [
          ['S', Tr('Göster bakalım... Şu çizgi. Dereden geçip benim ahırın tam ortasından...')],
          ['S', Tr('Kenarda da notlar var: "Sully — otuz gün. {soyad} — alındı. Miller — alındı." Hepsi burada.')],
          ['P', Tr('Thorne bir gece ahırını yakmaktan söz etti, Sully.')],
          ['S', Tr('Yaksın bakalım. Bu sefer kapıda bekleyen biri olacak.')],
          ['S', Tr('Yarın akşam gel. Ahıra beraber nöbet tutarız.')],
        ],
        done(S) { S.flags.p12Day = this.day; } },
    ],
  },

  /* 13 — Ateş Gecesi: akşam yemeği, nöbet; atlılar dalga dalga gelir (Sully verandadan destek atışı yapar), biri ahırı
     tutuşturup kaçar: kovala, kementle düşür, üstünü ara (Thorne'un notu) */
  {
    t: () => Tr('Ateş Gecesi'),
    sum: () => Tr('Çiftliğe gelen atlıları püskürttün, ahırı tutuşturan kundakçıyı yakaladın; cebinden Thorne\'un notu çıktı.'),
    startAt(S) { const R = S.ranch; return { x: R.x, y: R.y, r: 110, from: 19, to: 23, n: () => Tr('Sully\'nin çiftliği (akşam)') }; },
    awaitOn(S) { const R = S.ranch; this.sullyGo(R.x + 6, R.y - 4); },
    cp: true,
    goals: [{ t: () => Tr('Kundakçıyı canlı yakala'), ok: (S) => !!S.flags.arsonAlive }, { t: () => Tr('İsabet oranın en az %50 olsun'), ok: (S, M) => M.shots > 0 && M.hits / M.shots >= 0.5 }],
    talk: () => [
      ['S', Tr('Fasulye ve kahve. Martha\'nın tarifi: fasulyeyi yakmadan pişir.')],
      ['S', Tr('Kahveni içtiysen nöbete. Ben verandada olurum; sen ahırın oralarda dolaş.')],
      ['P', Tr('Gelirlerse kaç kişi gelirler sence?')],
      ['S', Tr('Ahır yakacak kadar. Yani çok değil, ama yeterince.')],
    ],
    scene(S) { if (S.st >= 2 && S.st <= 3 && S.flags.fire && !S.flags.arsonDown) this.s2FireFx(); },
    start(S) { const R = S.ranch, P = this.player; S.wave = 0; S.waveT = 0; S.flags.atk = 0; if (!this.hasGun()) { P.giveWeapon('cattleman'); } P.ammo.pistol = Math.max(P.ammo.pistol || 0, 24); this.sullyGo(R.x + 6, R.y - 4); },
    reset(S) { S.wave = 0; S.waveT = 0; S.supAt = null; S.supOn = 0; S.supPt = null; },
    end(S) { this.storyRaidEnd(S); S.supAt = null; S.supPt = null; S.flags.p13Day = this.day; },
    steps: [
      { t: () => Tr('Ahırın çevresinde nöbet tut'), at() { return this.s2Barn(); },
        chk() { return !!this.story.flags.atk; },
        hint: () => Tr`Ahırın çevresinde dolaş. Dürbünle ufku tarayabilirsin; atlılar ovadan gelecek.`,
        beat: function* (M, S) {
          yield () => { const b = this.s2Barn(), P = this.player; return dist(P.x, P.y, b.x, b.y) < 240; };
          yield window.__storyFast ? 0.2 : 7;
          yield M.say([['S', Tr('Atlılar! Ovadan geliyorlar! Siper al, {ad}!')]]);
          S.flags.atk = 1;
        } },
      { t() { const S = this.story; return Tr`Çiftliği savun · dalga ${Math.max(1, Math.min(S.wave || 1, S2.WAVES.length))}/${S2.WAVES.length}`; }, how: 'shoot', cp: true,
        on(S) {
          const R = S.ranch;
          S.supAt = { x: R.cx, y: R.cy, pid: -1 }; S.supPt = { x: R.x + 10, y: R.y - 2 };
          S.wave = 0; S.waveT = window.__storyFast ? 0.1 : 1.5;
        },
        tick(S, dt) { this.s2WaveTick(S, dt); },
        at() { const R = this.story.ranch, P = this.player; let best = null, bd = 1e9; for (const e of this.ents) if ((e.scnFoe || e.scnId === 'arson') && !e.dead && !e.remove && !e.bound && e.state !== 'tied') { const d = dist2(e.x, e.y, P.x, P.y); if (d < bd) { bd = d; best = e; } } return best || { x: R.cx, y: R.cy }; },
        chk() { const S = this.story; return S.wave >= S2.WAVES.length && !this.s2WaveAlive(S) && !!S.flags.fire; },
        fail: [ScnF.leash(function (S) { return { x: S.ranch.cx, y: S.ranch.cy }; }, S2.DEF, () => Tr('Çiftliği savunmasız bıraktın.'), (n) => Tr`Çiftliğe dön! ${n}`)],
        hint: () => Tr`Atlılar farklı yönlerden gelir. ${Input.glyph('aim')} ile nişan al, ${Input.glyph('fire')} ile ateş et; ${Input.glyph('deadeye')} <b>Odak</b> zamanı yavaşlatır. Sully verandadan destek atışı yapar. Çiftlikten uzaklaşma.`,
        after: () => [['S', Tr('Ahır! Ahır yanıyor! Ben ateşe bakarım, sen o herifi yakala!')]] },
      { t: () => Tr('Kundakçıyı yakala'), how: 'lasso', cp: true,
        skip(S) { return !!S.flags.arsonDown; },
        // kontrol noktasından dönüşte kundakçı ahırın yanından yeniden kaçar
        on(S) { if (!this.scnFind('arson')) this.s2Arsonist(S, true); },
        at() { return this.scnFind('arson'); },
        chk() { const e = this.scnFind('arson'); return !!e && (e.dead || e.state === 'tied' || e.state === 'downed'); },
        fail: [ScnF.when(function () { const e = this.scnFind('arson'); return !!(e && e.scnLost && !e.dead && !e.bound); }, () => Tr('Kundakçı kaçtı.'))],
        hint: () => Tr`Atına bin ve peşine düş. ${Input.glyph('wheel')} <b>Kement</b>'i seç, yaklaşınca ${Input.glyph('fire')} ile at: attan düşer. Sonra yanına gidip ${Input.glyph('work')} basılı tutarak bağla.` },
      { t: () => Tr('Kundakçının üstünü ara'), at() { return this.scnFind('arson'); },
        chk() { const e = this.scnFind('arson'), P = this.player; return !e || dist(P.x, P.y, e.x, e.y) < 30; },
        done(S) { const e = this.scnFind('arson'); S.flags.arsonAlive = e && !e.dead ? 1 : 0; S.flags.note = 1; if (e && !e.dead) { e.scnDeliver = S2.ARSON; } },
        after(S) {
          return S.flags.arsonAlive ? [
            ['P', Tr('Kim gönderdi seni?')],
            ['X', Tr('Ben sadece parayı aldım! Danner verdi... Thorne\'un parası! Cebimde, notu cebimde!')],
            ['P', Tr('"Ahır yanınca Sully mezata razı olur. E.T." Thorne\'un baş harfleri.')],
          ] : [['P', Tr('Cebinde bir not var: "Ahır yanınca Sully mezata razı olur. E.T." Thorne\'un baş harfleri.')]];
        } },
      { t: () => Tr('Çiftliğe dön'), at() { return this.story.ranch; }, wp: true,
        on() { for (const e of this.ents) if (e.scnFire) e.remove = true; },
        chk() { const R = this.story.ranch, P = this.player; return dist(P.x, P.y, R.x, R.y) < 140; },
        hint: () => Tr`Kundakçıyı bağlıysa ${Input.glyph('interact')} ile omzuna alıp şerife teslim edebilirsin; ödülü var.`,
        after: () => [
          ['S', Tr('Ahır ayakta. Çatısı biraz daha yamuk, o kadar.')],
          ['P', Tr('Kundakçının üstünden bu çıktı.')],
          ['S', Tr('E.T.... Edgar Thorne. Bu kâğıtla haritayı mezat günü herkesin önüne koyacağız.')],
          ['S', Tr('Mezat yarın, Harlow\'da, şerif ofisinin önünde. Thorne orada olacak; Pell de.')],
        ] },
    ],
  },

  /* 14 — Mezat Günü: Sully'nin çiftliği mezatta; planı herkesin önünde ortaya dök ya da borcu öde. Sonra Thorne'un
     adamları hapishaneyi basar, Jack'i kaçırır: baskını durdur */
  {
    t: () => Tr('Mezat Günü'),
    sum: () => Tr('Sully\'nin çiftliğinin mezatını durdurdun; ardından Thorne\'un adamları hapishaneyi basıp Jack\'i kaçırdı.'),
    startAt(S) { const q = this.s2Square(); return q ? { x: q.x, y: q.y, r: 110, from: 10, to: 16, ok: (S2_) => this.day > (S2_.flags.p13Day || 0), wait: () => Tr('Mezat yarın.'), n: () => Tr('Harlow, şerif ofisinin önü (mezat)') } : null; },
    awaitOn(S) { const q = this.s2Square(); if (q) this.sullyGo(q.x - 24, q.y + 10); },
    cp: true,
    goals: [{ t: () => Tr('Hapishane baskınında hiç vurulmadan'), ok: (S) => !S.flags.hit14 }],
    scene(S) { if (S.st <= 2) this.s2Auction(S); },
    start(S) { const q = this.s2Square(); if (q) this.sullyGo(q.x - 24, q.y + 10); },
    reset(S) { S.flags.bid = 0; delete S.choice; },
    end(S) { this.storyRaidEnd(S); S.supAt = null; S.supPt = null; },
    steps: [
      { t: () => Tr('Mezat alanına git'), at() { return this.s2Square(); },
        chk() { const q = this.s2Square(), P = this.player; return !q || dist(P.x, P.y, q.x, q.y) < 90; } },
      { t: () => Tr('Mezatı dinle'), at() { return this.s2Square(); },
        chk() { return !!this.story.flags.bid; },
        beat: function* (M, S) {
          yield M.say([
            ['A', Tr('Toplanın, toplanın! Harlow\'un kuzeyindeki Sully Çiftliği, Ovalar Arazi Şirketi\'nin alacağına karşılık mezata çıkıyor!')],
            ['A', Tr('Ev, ahır, kuyu ve yüz altmış dönüm otlak. Açılış: kırk dolar!')],
            ['T', Tr('Kırk dolar.')],
            ['A', Tr('Kırk dolar, Ovalar Arazi Şirketi\'nden! Başka teklif?')],
            ['S', Tr('Bu çiftlik otuz bir yıllık alın teri, Thorne. Kırk dolar ederse sen de beş sent edersin.')],
            ['T', Tr('Duygularınıza saygım var, Bay Sully. Ama mezat duygu dinlemez.')],
          ]);
          S.flags.bid = 1;
        } },
      { t: () => Tr('Ne yapacaksın?'),
        choice() {
          const o = [{ k: 'expose', n: Tr('Haritayı ve notu herkese göster'), d: Tr('Thorne\'un planını bütün kasabanın önünde ortaya dök.') }];
          if (this.player.money >= S2.DEBT) o.push({ k: 'pay', n: Tr`Sully'nin borcunu öde (${fmtMoney(S2.DEBT)})`, d: Tr('Mezatı parayla durdur; kanıtları sessizce şerife ver.') });
          return o;
        },
        done(S) { if (S.choice === 'pay') { this.player.money -= S2.DEBT; Audio_.ui('cash'); } },
        after(S) {
          return S.choice === 'pay' ? [
            ['P', Tr('Mezata gerek yok. Sully\'nin borcu burada. Say, Pell.')],
            ['M', Tr('Bu... Bu, borcu kapatır. Mezat iptal.')],
            ['T', Tr('Gençliğin cömertliği. Dokunaklı. Ama bir çiftlik ödenmiş borçla değil, sahibinin nefesiyle ayakta durur, evlat.')],
            ['S', Tr('Tehdit mi bu, Thorne?')],
            ['T', Tr('Tavsiye, Bay Sully.')],
            ['W', Tr('Haritayla notu bana ver, evlat. Yargıca ben götüreceğim.')],
          ] : [
            ['P', Tr('Durun! Bu mezat bir oyun. Şu haritaya bakın: şube hattının güzergâhı. Bu şirket demiryolunun geçeceği her çiftliği topluyor!')],
            ['A', Tr('Ne diyor bu?')],
            ['P', Tr('Bu not da dün gece Sully\'nin ahırını yakan adamın cebinden çıktı: "Ahır yanınca Sully mezata razı olur. E.T."')],
            ['M', Tr('Edgar... Bu doğru mu? Bana bir yol için arazi topladığınızı söylemiştiniz!')],
            ['T', Tr('Bir kâğıt parçası. Herkes bir kâğıt yazabilir.')],
            ['W', Tr('Yazabilir. Ama o kâğıdı yargıca ben götüreceğim. Mezat iptal, Pell. Yargıç gelene dek hiçbir senet el değiştirmiyor.')],
            ['T', Tr('Pişman olacaksınız. Hepiniz.')],
          ];
        } },
      { t: () => Tr('Hapishane baskınını durdur'), how: 'shoot', cp: true,
        on(S) { this.s2JailRaid(S); S.flags.hp14 = this.player.hp; },
        tick(S) { if (this.player.hp < (S.flags.hp14 || 0) - 0.5) S.flags.hit14 = 1; S.flags.hp14 = Math.max(this.player.hp, 0); },
        at() { const P = this.player; let best = null, bd = 1e9; for (const e of this.ents) if (e.scnId === 'raid' && !e.dead && !e.remove && !e.bound && e.state !== 'tied' && e.state !== 'downed') { const d = dist2(e.x, e.y, P.x, P.y); if (d < bd) { bd = d; best = e; } } return best || this.sDoor(this.sBld('sheriff'), 4); },
        chk() { const P = this.player, p = this.sDoor(this.sBld('sheriff'), 4); return !this.ents.some(e => e.scnId === 'raid' && !e.dead && !e.remove && !e.bound && e.state !== 'tied' && e.state !== 'downed' && e.state !== 'surrender') && (!p || dist(P.x, P.y, p.x, p.y) < 200); },
        hint: () => Tr`Silah sesleri şerif ofisinden geliyor! Siper al ve Thorne'un adamlarını etkisiz hâle getir. Sully arkandan destek atışı yapar.`,
        after: () => [
          ['W', Tr('Jack\'i aldılar... Thorne\'un adamları. Kuzeye, ölçümcülerin kampına götürdüler. Jack mahkemede Thorne\'a karşı tanıklık edecekti.')],
          ['S', Tr('Onu susturacaklar.')],
          ['W', Tr('Bacağım... Ata binemem. Sen git, {ad}. Sully, sen de. Şu andan itibaren ikiniz de kanun adına hareket ediyorsunuz.')],
        ] },
    ],
  },

  /* 15 — Hesaplaşma: Sully ile kampa sür, kampı temizle (Jack ölmesin), Jack'in iplerini kes, kaçan Thorne'u kementle
     yakala, şerife teslim et */
  {
    t: () => Tr('Hesaplaşma'),
    sum: () => Tr('Ölçümcülerin kampını basıp Jack\'i kurtardın; kaçan Thorne\'u kementle yakalayıp şerife teslim ettin.'),
    cp: true,
    goals: [{ t: () => Tr('Jack\'e hiç zarar gelmesin'), ok: (S) => !S.flags.jackHurt }, { t: () => Tr('Thorne\'u yaralamadan yakala'), ok: (S) => !S.flags.thorneHurt }],
    scene(S) { this.s2Setup(S); this.s2Camp(S, 'fort'); },
    start(S) { const q = S.p2.ridge; this.sullyGo(q.x + 14, q.y + 6, true); },
    reset(S) { S.flags.jackFree = 0; S.flags.jackHurt = 0; S.flags.thorneHurt = 0; },
    end(S) { this.storyRaidEnd(S); S.supAt = null; S.supPt = null; S.flags.p15Day = this.day; },
    fail: [ScnF.when(function () { const j = this.scnFind('jack2'); return !!(j && j.dead); }, () => Tr('Jack öldü. Mahkemede tanıklık edecek kimse kalmadı.'))],
    steps: [
      { t: () => Tr('Sully ile ölçümcülerin kampına sür'), at() { return this.story.p2.ridge; }, wp: true, follow: true,
        chk() { const S = this.story, q = S.p2.ridge, C = S.p2.survey, P = this.player; return dist(P.x, P.y, q.x, q.y) < S2.NEAR || dist(P.x, P.y, C.x, C.y) < 380; },
        ride: () => [
          ['S', Tr('Şerif "kanun adına" dedi. Ömrümde ilk kez kanun benim tarafımda.')],
          ['P', Tr('Jack\'i kurtarmaya kanun adına gidiyoruz. Garip bir gün.')],
          ['S', Tr('Jack bir hırsız. Ama mahkemede doğruyu söyleyecek tek hırsız. Ölürse Thorne\'un kâğıtları temiz kalır.')],
          ['S', Tr('Ben sırttan bakarım, tüfeğimle seni korurum. Sen içeri gir, Jack\'i al.')],
          ['P', Tr('Ya Thorne?')],
          ['S', Tr('Onun gibiler hep bir at hazır tutar. Kaçarsa peşini bırakma.')],
        ] },
      { t: () => Tr('Kampı temizle; Jack\'i koru'), how: 'shoot', cp: true,
        // Sully kampı gören, menzilindeki bir yerden destek atışı yapar (sırttan kampa doğru ~260 px)
        on(S) { const C = S.p2.survey, q = S.p2.ridge; S.supAt = { x: C.x, y: C.y, pid: -1 }; const s = this.findSpawnPos(C.x + (q.x - C.x) * 0.6, C.y + (q.y - C.y) * 0.6, 0, 60); S.supPt = s ? { x: Math.round(s[0]), y: Math.round(s[1]) } : { x: q.x, y: q.y }; },
        tick(S) { const j = this.scnFind('jack2'); if (j && j.hp < j.maxHp - 0.5) S.flags.jackHurt = 1; },
        at() { const C = this.story.p2.survey, P = this.player; let best = null, bd = 1e9; for (const e of this.ents) if (e.scnFoe && !e.dead && !e.remove && !e.bound && e.state !== 'tied' && e.state !== 'downed') { const d = dist2(e.x, e.y, P.x, P.y); if (d < bd) { bd = d; best = e; } } return best || C; },
        chk() { const C = this.story.p2.survey; return !this.ents.some(e => e.scnFoe && !e.dead && !e.remove && !e.bound && e.state !== 'tied' && e.state !== 'downed' && e.state !== 'surrender' && dist2(e.x, e.y, C.x, C.y) < 700 * 700); },
        hint: () => Tr`Kamptakileri etkisiz hâle getir. Jack çadırların arkasında bağlı: ona isabet ettirme. Sully sırttan destek atışı yapar.` },
      { t: () => Tr('Jack\'in iplerini kes'), at() { return this.scnFind('jack2'); },
        chk() { return !!this.story.flags.jackFree; },
        hint: () => Tr`Jack'in yanında ${Input.glyph('work')} basılı tut: <b>İpleri Kes</b>.`,
        after: () => [
          ['R', Tr('Geç kaldın, çiftçi! Thorne arka çadırdaydı... Bak! Atına biniyor! İstasyona kaçıyor!')],
          ['S', Tr('Peşinden, {ad}! Jack bende!')],
        ] },
      { t: () => Tr('Kaçan Thorne\'u yakala'), how: 'lasso', cp: true,
        on(S) {
          const t = this.scnFind('thorne');
          if (!t) return;
          t.hp = t.maxHp = 100; t.mounted = Object.assign({}, THORNE_HORSE);
          t.scnAt = false; t.scnLost = false; t.scnAI = { k: 'flee', x: S.p2.out.x, y: S.p2.out.y, sp: 104, lose: 1500, force: true };
          t.say(Tr('Hepiniz pişman olacaksınız!'), 2.5);
        },
        tick(S) { const t = this.scnFind('thorne'); if (t && t.hp < t.maxHp * 0.9) S.flags.thorneHurt = 1; },
        at() { return this.scnFind('thorne') || this.story.p2.out; },
        chk() { const t = this.scnFind('thorne'); return !!(t && !t.dead && (t.state === 'tied' || t.state === 'downed')); },
        fail: [
          ScnF.when(function () { const t = this.scnFind('thorne'); return !!(t && t.scnLost && !t.bound && t.state !== 'tied'); }, () => Tr('Thorne kaçtı.')),
          ScnF.when(function () { const t = this.scnFind('thorne'); return !!(t && t.dead); }, () => Tr('Thorne öldü. Mahkemeye hesap verecek kimse kalmadı.')),
        ],
        hint: () => Tr`Atına bin ve peşine düş. ${Input.glyph('wheel')} <b>Kement</b>'i seç, yaklaşınca ${Input.glyph('fire')} ile at: attan düşer. Sonra ${Input.glyph('work')} basılı tutarak bağla. Thorne'u canlı istiyoruz.` },
      { t: () => Tr('Thorne\'u şerife teslim et'), ev: 'deliver', ok: (e) => !!e && e.scnId === 'thorne', how: 'deliver', wp: true, follow: true,
        at() { const t = this.scnFind('thorne'), P = this.player; if (t && t !== P.carry && !(this.horse && this.horse.load && this.horse.load.includes(t))) return t; return this.sDoor(this.sBld('sheriff'), 4); },
        on(S) {
          this.storyRaidEnd(S); S.supAt = null; S.supPt = null;
          // kontrol noktasından dönüşte Thorne bağlı, yanında
          let t = this.scnFind('thorne');
          if (!t) { const P = this.player; t = this.scnNpcAt(P.x + 24, P.y + 6, 'town', { id: 'thorne', name: 'Edgar Thorne', look: THORNE_LOOK, opts: { hostile: true, hp: 100, weapon: null } }); t.scnSay = 'T'; t.scnSpare = true; t.state = 'tied'; t.bound = false; }
          t.scnAI = null; t.scnDeliver = S2.THORNE; t.tieT = Math.max(t.tieT || 0, 9999);
          const j = this.scnFind('jack2'); if (j) j.remove = true;
          const p = this.sDoor(this.sBld('sheriff'), 22); if (p) this.sullyGo(p.x - 14, p.y, true);
        },
        hint: () => Tr`Thorne'un yanında ${Input.glyph('interact')} ile <b>Omzuna Al</b>, atının yanında <b>Atına Yükle</b>. Şerif ofisinde şerifin masasına ${Input.glyph('interact')} → <b>Teslim Et</b>.`,
        ride: () => [
          ['T', Tr('Bu bir hata. Avukatlarım sizi...')],
          ['S', Tr('Avukatların bu ovaya trenle gelir, Thorne. O tren de artık senin trenin değil.')],
          ['T', Tr('Bir kâğıt parçası için bunca zahmet. Ne kazanacaksınız?')],
          ['P', Tr('Toprağımızı.')],
        ],
        rideDelay: 3,
        after: () => [
          ['W', Tr('Edgar Thorne. Arazi dolandırıcılığı, kundaklama, hapishane baskını... Yargıç seni çok sevecek.')],
          ['W', Tr('Jack de bir süre daha misafirimiz. Tanıklığı bitince... bakarız.')],
          ['S', Tr('Yargıç gelecek hafta karar verirmiş. O güne dek dinlen, {ad}. Hak ettin.')],
        ] },
    ],
  },

  /* 16 — Eve Dönüş: mahkeme hileyle alınan senetleri iptal eder; Pell ailenin senedini verir. Sully ile aile çiftliğine
     sür, kapıdaki banka zincirini kır, ailenin gelişini bekle */
  {
    t: () => Tr('Eve Dönüş'),
    sum: () => Tr('Mahkeme hileli senetleri iptal etti; kapıdaki banka zincirini kırdın ve ailen toprağına döndü.'),
    startAt(S) { const R = S.ranch; return { x: R.x, y: R.y, r: 110, from: 9, to: 18, ok: (S2_) => this.day > (S2_.flags.p15Day || 0) + 1, wait: () => Tr('Yargıcın kararı henüz çıkmadı.'), n: () => Tr('Sully\'nin çiftliği') }; },
    awaitOn(S) { const R = S.ranch; this.sullyGo(R.x + 6, R.y - 4); },
    // Pell yargıcın kararını ve senedi çiftliğe getirir
    scene(S) { if (S.st <= 0) { const R = S.ranch, m = this.scnNpcAt(R.x + 26, R.y + 14, 'town', { id: 'pell', name: 'Horace Pell', look: PELL_LOOK, ai: { k: 'stand' }, opts: { weapon: null } }); m.scnSay = 'M'; } },
    talk: () => [
      ['M', Tr('Yargıcın kararı geldi. Ovalar Arazi Şirketi\'nin hileyle aldığı bütün senetler geçersiz. Hepsi eski sahiplerine dönüyor.')],
      ['M', Tr('Bu da sizin. {soyad} çiftliğinin senedi. Borç, şirketin ödediği bedelle kapanmış sayılıyor.')],
      ['M', Tr('Özür dilerim, evlat. Babana da söyle. Korkak bir adamım; ama hesap tutmayı bilirim.')],
      ['S', Tr('Duydun mu, {ad}? Hadi. Bir kapı seni bekliyor.')],
    ],
    talkDelay: 0.6,
    start(S) { this.s2Setup(S); S.flags.homeDeed = 1; },
    end(S) { S.flags.homeDone = 1; this.storyApplyWorld(); this.earn(20, Tr('Mahkeme kararı: şirketin el koyduğu kira')); this.addHonor(10); },
    steps: [
      { t: () => Tr('Sully ile ailenin çiftliğine sür'), at() { return this.story.p2.home; }, wp: true, follow: true,
        chk() { const H = this.story.p2.home, P = this.player; return dist(P.x, P.y, H.x, H.y) < 140; },
        on(S) { const H = S.p2.home; this.sullyGo(H.x - 26, H.y + 8, true); const m = this.scnFind('pell'); if (m) { m.mounted = Object.assign({}, THORNE_HORSE, { col: '#6a5a4a' }); m.scnAI = { k: 'ride', x: this.sTown().cx, y: this.sTown().cy, sp: 70 }; } },
        ride: () => [
          ['S', Tr('Dün babana mektup yolladım. "Toprağınız sizi bekliyor" yazdım. Üç kelime; o da konuşmayı sevmez.')],
          ['P', Tr('Gelirler mi sence?')],
          ['S', Tr('Toprağını kaybeden adam kendini de kaybeder, evlat. Bulduğunu duyunca gelir.')],
          ['S', Tr('Ya demiryolu? O da gelecek. Bu sefer toprağını kendi fiyatına satarsın ya da hiç satmazsın. Seçim senin.')],
          ['P', Tr('Satmam. Belki bir parçasını... istasyonun yanında bir dükkân için.')],
          ['S', Tr('Hah! Sen babana değil, annene çekmişsin. O da hesap bilirdi.')],
        ] },
      { t: () => Tr('Kapıdaki banka zincirini kır'), at() { return this.scnFind('chain') || this.story.p2.home; },
        on(S) { const H = S.p2.home; if (!this.scnFind('chain')) this.scnProp(H.dx, H.dy, 'chain', { id: 'chain', label: Tr('Banka Zinciri'), act: 'chain' }); },
        chk() { return !!this.story.flags.chain; },
        hint: () => Tr`Kapıdaki zincirin yanında ${Input.glyph('work')} basılı tut: <b>Zinciri Kır</b>.` },
      { t: () => Tr('Ailenin gelişini bekle'), at() { return this.story.p2.home; },
        chk() { return !!this.story.flags.family; },
        beat: function* (M, S) {
          let ready = false;
          const go = () => { this.sSkipTo(7); this.s2Family(S); ready = true; };
          if (window.__storyFast) go(); else UI.fade(go, Tr('Ertesi sabah'));
          yield () => ready;
          yield () => { const f = this.scnFind('father'); return !f || f.scnAt || dist(f.x, f.y, this.player.x, this.player.y) < 70; };
          yield M.say([
            ['F', Tr('{ad}...')],
            ['O', Tr('Bak şuna. Kapının zinciri kırılmış.')],
            ['P', Tr('Ben kırdım, anne. Hoş geldiniz.')],
            ['F', Tr('Sully yazdı: "Toprağınız sizi bekliyor." Üç kelime... Yolda yüz kere okudum.')],
            ['F', Tr('Bu toprağı kaybettiğimde yüzüne bakamadım. Şimdi... şimdi bakabiliyorum.')],
            ['S', Tr('Kahve yaptım. Gerçek kahve, Martha\'nın cezvesinde. Hadi, soğumadan.')],
          ]);
          S.flags.family = 1;
        },
        cine: () => ({ sc: 'q_finale', cap: { k: Tr('Son'), n: Tr('Sully\'nin Senedi'), s: '' }, lines: [
          ['S', Tr('Otuz bir yıl önce bu ovaya bir arabayla geldim. Bakıyorum da... ova hâlâ burada.'), { l: 'horizon', m: 'wistful' }],
          ['P', Tr('Ova hep buradaydı, Sully. Gidip gelen bizdik.'), { m: 'warm' }],
          ['S', Tr('Bilge laflar. Yaşlanıyorsun, {ad}.'), { g: 'small', m: 'wry' }],
          ['S', Tr('Artık benim kapıma gelmene gerek yok. Kendi kapın var.'), { g: 'open', m: 'tender' }],
          ['P', Tr('Yine de gelirim. Kahve için.'), { g: 'small', m: 'warm' }],
          ['S', Tr('Kahve için. Hah.'), { g: 'small', m: 'amused' }],
        ], after() { const H = this.story.p2.home; this.sullyGo(H.x - 26, H.y + 8); } }) },
    ],
  },
);

/* İkinci kısmın hikâye tanımına eklenenleri: konuşanlar, sahne etkileşimleri, son */
Object.assign(STORIES.sully.speakers, {
  M: () => 'Horace Pell', T: () => 'Edgar Thorne', D: () => 'Cole Danner', A: () => Tr('Mezatçı'), O: () => Tr('Annen'), X: () => Tr('Kundakçı'), Y: () => Tr('Şerif Yardımcısı'),
});
Object.assign(STORIES.sully, {
  intro: () => Tr`Banka ailenin toprağına el koydu; sen ovada kaldın. Babanın eski komşusu, yaşlı çiftçi Dunham Sully'nin de tapusu çalınmış; Sully'ye yardım et. Sonra bu ovanın neden birden değerlendiğini öğren.`,
  outro: () => Tr`Hikâye tamamlandı. Ailen toprağına döndü; Sully'nin kapısı da seninki de açık.`,
  finish(S) { const R = S.ranch; this.sullyGo(R.x + 6, R.y - 4); },
  epilogue: () => Tr`Hikâye bitti; ailen toprağına döndü, ova yine ovadır. Demiryolu bir gün gelecek ama bu sefer fiyatını sen belirleyeceksin. <b>Hedefin hâlâ itibar sahibi ve zengin biri olmak.</b> Sully'nin kapısı da, ailenin kapısı da sana hep açık.`,
});
(function () {
  const D = STORIES.sully, apply0 = D.apply, prop0 = D.propActions, npc0 = D.npcActions;
  D.apply = function (S) {
    apply0.call(this, S);
    // aile çiftliği haritada adıyla (hikâyenin sonunda)
    const H = S.p2 && S.p2.home, hp = H && S.flags && S.flags.homeDone && this.world.pois.find(p => p.pid === H.pid);
    if (hp) { hp.n = this.sFmt(Tr('{soyad} Çiftliği')); this.discovered.add(hp.id); }
  };
  D.propActions = function (e, S) { return e.scnAct ? this.s2PropActs(e, S) : prop0.call(this, e, S); };
  D.npcActions = function (e, S) { return e.storyNpc === 's2jack' ? this.s2NpcActs(e, S) : npc0.call(this, e, S); };
})();

Object.assign(Story, {
  /* ikinci kısmın yerleri: aile çiftliği, ölçümcülerin kampı, gözetleme sırtı, buluşma yeri, kaçış yönü */
  s2Setup(S) {
    if (S.p2) return S.p2;
    const T = this.sTown(), W = this.world, R = S.ranch, MX = WW * TS - 220, MY = WH * TS - 220;
    const spot = (x, y, r1) => {
      if (x < 220 || y < 220 || x > MX || y > MY) return null;
      const s = this.findSpawnPos(x, y, 0, r1);
      return s && !W.townAt(s[0], s[1], 60) ? { x: Math.round(s[0]), y: Math.round(s[1]) } : null;
    };
    const ring = (cx, cy, a, r, das, r1) => { for (const da of das) { const s = spot(cx + Math.cos(a + da) * r, cy + Math.sin(a + da) * r, r1); if (s) return s; } return null; };
    // ailenin çiftliği: kasabaya en yakın ikinci çiftlik
    let best = null, bd = 1e9;
    for (const p of W.pois) if (p.kind === 'farm' && p.pid !== R.pid) { const d = dist(p.x, p.y, T.spawn.x, T.spawn.y); if (d < bd) { bd = d; best = p; } }
    let H;
    if (best) { const b = W.buildings[best.building]; H = { pid: best.pid, x: b.door.x + 8, y: b.door.y + 18, cx: best.x, cy: best.y, dx: b.door.x + 8, dy: b.door.y + 4 }; }
    else { const s = this.sSpot(2 * T.cx - R.cx, 2 * T.cy - R.cy, 0, 300); H = { pid: -1, x: s[0], y: s[1], cx: s[0], cy: s[1], dx: s[0], dy: s[1] - 14 }; }
    // ölçümcüler: çiftliğin ötesinde, kasabadan uzak açık bir yer
    const a = Math.atan2(R.cy - T.cy, R.cx - T.cx);
    const survey = ring(R.cx, R.cy, a, 1100, [0.7, -0.7, 1.1, -1.1, 0.3, -0.3, 1.6, -1.6, 2.2, -2.2], 160) || this.s2Pt(this.sSpot(R.cx + 900, R.cy, 0, 300));
    // gözetleme sırtı: kampı gören, çiftlik yanında ~430 px
    const b = Math.atan2(R.cy - survey.y, R.cx - survey.x);
    const ridge = ring(survey.x, survey.y, b, 430, [0, 0.35, -0.35, 0.7, -0.7], 70) || this.s2Pt(this.sSpot(survey.x + Math.cos(b) * 430, survey.y + Math.sin(b) * 430, 0, 120));
    // Thorne ile Danner'ın buluştuğu yer: kamptan ~950 px, kasabanın ters yanında
    const c = Math.atan2(survey.y - T.cy, survey.x - T.cx);
    const shack = ring(survey.x, survey.y, c, 950, [0.9, -0.9, 0.4, -0.4, 1.4, -1.4, 2, -2], 120) || this.s2Pt(this.sSpot(survey.x + Math.cos(c) * 700, survey.y + Math.sin(c) * 700, 0, 300));
    // kaçış: kamptan ~2300 px (yetişemezsen kurtulur)
    const out = ring(survey.x, survey.y, c, 2300, [0, 0.5, -0.5, 1, -1, 1.6, -1.6], 200) || ring(survey.x, survey.y, c, 1600, [0, 1, -1, 2, -2, 3], 300) || { x: survey.x, y: survey.y };
    return (S.p2 = { home: H, survey, ridge, shack, out });
  },
  s2Pt(s) { return { x: Math.round(s[0]), y: Math.round(s[1]) }; },
  s2Barn() { const C = this.choreSpots(this.story); return C && C.drop ? C.drop : { x: this.story.ranch.cx + 40, y: this.story.ranch.cy }; },
  /* mezat alanı: Harlow'da şerif ofisinin önü */
  s2Square() { const b = this.sBld('sheriff') || this.sBld('general'); return b ? { x: b.door.x + 8, y: b.door.y + 70 } : null; },
  /* Pell'in bankası: hikâyenin kasabasına en yakın banka (Harlow'da banka yok) */
  s2Bank() {
    const T = this.sTown();
    if (this._s2Bank && this._s2Bank.t === T.id) return this._s2Bank.b;
    let best = null, bd = Infinity;
    for (const b of this.world.buildings) if (b.type === 'bank') { const d = dist(b.door.x, b.door.y, T.cx, T.cy); if (d < bd) { bd = d; best = b; } }
    this._s2Bank = { t: T.id, b: best };
    return best;
  },
  s2BankTown() { const b = this.s2Bank(), t = b && this.world.towns.find(x => x.id === b.town); return t ? t.n : this.sTown().n; },
  /* dürbünle o noktaya bakılıyor mu */
  s2Seen(q) { const C = this.cam; return !!this.binoc && !!q && q.x > C.ox && q.x < C.ox + this.vw && q.y > C.oy && q.y < C.oy + this.vh; },

  /* ölçümcülerin kampı. work: çalışan ölçümcüler, iki nöbetçi, Danner. fort: Danner'la beş silahlı adam, bağlı Jack, Thorne */
  s2Camp(S, mode) {
    const C = S.p2.survey;
    this.scnProp(C.x - 28, C.y - 14, 'tent', { col: '#c8bca0' });
    this.scnProp(C.x + 26, C.y - 20, 'tent', { col: '#b0a080', id: 'dtent', label: Tr('Danner\'ın Çadırı'), act: mode === 'work' ? 'map' : '' });
    this.scnProp(C.x + 2, C.y + 8, 'fire');
    const foe = (x, y, o = {}) => { const e = this.scnNpcAt(x, y, 'bandit', Object.assign({ opts: { hostile: true, home: { x: C.x, y: C.y, r: 110 }, weapon: o.weapon || pick(['repeater', 'cattleman']) } }, o)); e.scnFoe = true; e.alertUntil = 0; return e; };
    const st = Math.max(0, S.st);
    if (mode === 'work') {
      // adımlar: 0–2 Danner kampta (2'de yola çıkar), 3 buluşma yerinde, 4+ kampta nöbette
      for (let k = 0; k < 3; k++) this.scnNpcAt(C.x - 70 + k * 52, C.y + 46 + (k % 2) * 18, 'town', { ai: { k: 'stand', ang: rnd(0, TAU), talk: true }, opts: { weapon: null } });
      foe(C.x - 60, C.y - 46); foe(C.x + 64, C.y - 40);
      if (st >= 4) { const d = foe(C.x + 34, C.y + 12, { id: 'danner', name: 'Cole Danner', look: DANNER_LOOK, weapon: 'cattleman' }); d.scnSay = 'D'; return; }
      const M = S.p2.shack, at = st === 3 ? { x: M.x + 20, y: M.y + 8 } : { x: C.x + 34, y: C.y + 12 };
      const d = this.scnNpcAt(at.x, at.y, 'bandit', { id: 'danner', name: 'Cole Danner', look: DANNER_LOOK, ai: { k: 'stand', talk: true }, opts: { hostile: false, weapon: 'cattleman' } });
      d.scnSay = 'D';
      if (st === 3) d.scnAt = true;
      return;
    }
    // adımlar: 0–1 kampta çatışma, 2 Jack bağlı, 3 Thorne kaçar, 4 teslim (Thorne'u o adım getirir)
    if (st <= 1) {
      const d = foe(C.x + 34, C.y + 12, { id: 'danner', name: 'Cole Danner', look: DANNER_LOOK, weapon: 'cattleman' });
      d.scnSay = 'D';
      foe(C.x - 64, C.y - 40); foe(C.x + 70, C.y - 44); foe(C.x - 30, C.y + 56); foe(C.x + 60, C.y + 50, { weapon: 'shotgun' });
    }
    if (st <= 3) {
      // Jack: çadırların arkasında, bağlı oturuyor (iplerini kesince kalkar)
      const free = st >= 3 || !!S.flags.jackFree;
      const j = this.scnNpcAt(C.x - 8, C.y - 44, 'bandit', { id: 'jack2', name: Tr('Kızıl Jack'), look: JACK_LOOK, ai: { k: 'stand', sit: !free }, opts: { hostile: false, hp: 150, weapon: null } });
      j.scnSay = 'R';
      if (!free) { j.storyNpc = 's2jack'; j.state = 'sit'; }
      // Thorne: arka çadırın yanında; kaçış adımına dek kurşun işlemez
      const t = this.scnNpcAt(C.x + 40, C.y - 46, 'town', { id: 'thorne', name: 'Edgar Thorne', look: THORNE_LOOK, ai: { k: 'stand', ang: Math.PI / 2, force: true }, opts: { hostile: true, hp: 9999, weapon: null } });
      t.scnSay = 'T'; t.scnSpare = true;
    }
  },
  /* Bölüm 12: Thorne buluşma yerinde Danner'ı bekler */
  s2Meet(S) {
    const M = S.p2.shack;
    this.scnProp(M.x - 14, M.y + 10, 'fire');
    const t = this.scnNpcAt(M.x - 6, M.y - 8, 'town', { id: 'thorne', name: 'Edgar Thorne', look: THORNE_LOOK, ai: { k: 'stand', talk: true }, opts: { hostile: false, hp: 9999, weapon: null } });
    t.scnSay = 'T'; t.scnSpare = true;
  },
  /* kulak misafiri: konuşanlara yakın mısın */
  s2Hear() {
    const t = this.scnFind('thorne'), d = this.scnFind('danner'), P = this.player;
    if (!t || !d || !d.scnAt) return false;
    const mx = (t.x + d.x) / 2, my = (t.y + d.y) / 2;
    return dist(P.x, P.y, mx, my) < S2.HEAR;
  },
  /* görüldün mü: dibindeysen, ayaktaysan ya da atlıysan */
  s2Spotted() {
    const P = this.player;
    for (const e of [this.scnFind('thorne'), this.scnFind('danner')]) {
      if (!e || e.dead) continue;
      const d = dist(P.x, P.y, e.x, e.y);
      if (d < S2.SPOT[0]) return true;
      if (d < S2.SPOT[1] && (!P.crouch || P.riding) && this.los(e.x, e.y, P.x, P.y)) return true;
      if (P.riding && d < 200) return true;
    }
    return false;
  },
  /* Bölüm 12: haritayı çalınca peşine düşen üç atlı */
  s2Pursuers(S) {
    const P = this.player, C = S.p2.survey, a0 = Math.atan2(P.y - C.y, P.x - C.x) + Math.PI;
    for (let k = 0; k < 3; k++) {
      const s = this.findSpawnPos(P.x + Math.cos(a0 + (k - 1) * 0.5) * 340, P.y + Math.sin(a0 + (k - 1) * 0.5) * 340, 0, 90) || this.sSpot(C.x, C.y, 30, 120);
      const b = new NPC(s[0], s[1], 'bandit', { hostile: true, mounted: true, home: { x: C.x, y: C.y, r: 160 }, money: rnd(2, 6) });
      b.scnId = 'pur'; b.scnFoe = true; b.keep = true;
      this.scnSpawn(b);
      this.senseAlert(b, { x: P.x, y: P.y }, 'see');
    }
    UI.feed(Tr('Fark edildin! Atlılar peşinde.'), 'warn');
  },

  /* ---------------- Bölüm 13: dalgalar, kundakçı, yangın ---------------- */
  s2WaveAlive(S) {
    const R = S.ranch;
    return this.ents.some(e => e.scnFoe && e.wave13 !== undefined && !e.dead && !e.remove && !e.bound && e.state !== 'tied' && e.state !== 'downed' && e.state !== 'surrender' && dist2(e.x, e.y, R.cx, R.cy) < 950 * 950);
  },
  s2WaveTick(S, dt) {
    if (S.wave < S2.WAVES.length && !this.s2WaveAlive(S) && (S.waveT -= dt) <= 0) { this.s2Wave(S, S.wave); S.wave++; S.waveT = window.__storyFast ? 0.1 : S2.WGAP; }
    // kundakçı ahıra vardı: ateşe verir, kaçar
    const e = this.scnFind('arson');
    if (e && !S.flags.fire && e.scnAt && e.scnAI && e.scnAI.k === 'ride') { this.s2Fire(S); e.scnAt = false; e.scnAI = this.s2ArsonOut(S); }
    // kundakçı ahıra varmadan düştüyse yangın çıkmaz (kovalamaca atlanır)
    if (e && !S.flags.fire && (e.dead || e.bound || e.state === 'tied' || e.state === 'downed' || e.state === 'lassoed')) { S.flags.fire = 1; S.flags.arsonDown = 1; }
  },
  s2Wave(S, k) {
    const R = S.ranch, P = this.player, n = S2.WAVES[k], base = rnd(0, TAU) + k * 2.1;
    for (let i = 0; i < n; i++) {
      const a = base + (i - (n - 1) / 2) * 0.35, s = this.findSpawnPos(R.cx + Math.cos(a) * 520, R.cy + Math.sin(a) * 520, 0, 100);
      if (!s) continue;
      const b = new NPC(s[0], s[1], 'bandit', { hostile: true, mounted: true, home: { x: R.cx, y: R.cy, r: 150 }, money: rnd(2, 8) });
      b.scnFoe = true; b.wave13 = k; b.keep = true;
      this.scnSpawn(b);
      this.senseAlert(b, { x: P.x, y: P.y }, 'see');
    }
    if (k === S2.WAVES.length - 1) { this.s2Arsonist(S, false, base + Math.PI * 0.8); UI.feed(Tr('Bir atlı ahıra doğru gidiyor!'), 'warn'); }
    this.qSay([['S', k === 0 ? Tr('İşte geliyorlar!') : k === 1 ? Tr('Bir grup daha! Öbür taraftan!') : Tr('Sonuncular! Biri ahıra gidiyor, dikkat et!')]]);
  },
  /* kundakçı: son dalgayla gelir, savaşmaz, doğruca ahıra sürer (flee: ahırı yakmış, kaçıyor) */
  s2Arsonist(S, flee, a) {
    const R = S.ranch, B = this.s2Barn();
    let s;
    if (flee) s = this.findSpawnPos(B.x + 30, B.y + 30, 0, 60) || [B.x + 30, B.y + 30];
    else { a = a === undefined ? rnd(0, TAU) : a; s = this.findSpawnPos(R.cx + Math.cos(a) * 560, R.cy + Math.sin(a) * 560, 0, 120) || this.sSpot(R.cx + 500, R.cy, 0, 200); }
    const e = this.scnNpcAt(s[0], s[1], 'bandit', { exact: true, id: 'arson', mounted: { col: '#4a3a2a', mane: '#1a1410', blanket: '#6a2a1a' }, ai: { k: 'ride', x: B.x, y: B.y + 14, sp: 118, force: true }, opts: { hostile: true, weapon: null, hp: 70 } });
    e.scnSpare = true; e.scnSay = 'X';
    if (flee) e.scnAI = this.s2ArsonOut(S);
    return e;
  },
  s2ArsonOut(S) {
    const R = S.ranch, T = this.sTown(), a = Math.atan2(R.cy - T.cy, R.cx - T.cx);
    const s = this.findSpawnPos(R.cx + Math.cos(a + 0.6) * 2200, R.cy + Math.sin(a + 0.6) * 2200, 0, 300) || this.sSpot(R.cx + 1600, R.cy, 0, 400);
    return { k: 'flee', x: s[0], y: s[1], sp: 100, lose: 1400, force: true };
  },
  s2Fire(S) {
    S.flags.fire = 1;
    this.s2FireFx();
    Audio_.tone(110, 0.9, 'sawtooth', 0.04);
    UI.feed(Tr('Ahır yanıyor!'), 'warn');
  },
  s2FireFx() {
    if (this.ents.some(e => e.scnFire && !e.remove)) return;
    const B = this.s2Barn();
    for (const [dx, dy] of [[-12, -6], [8, -10], [0, 6], [18, 2]]) { const f = this.scnProp(B.x + dx, B.y + dy, 'fire'); f.scnFire = true; }
  },

  /* ---------------- Bölüm 14: mezat ve hapishane baskını ---------------- */
  s2Auction(S) {
    const q = this.s2Square();
    if (!q) return;
    const up = -Math.PI / 2;
    const a = this.scnNpcAt(q.x, q.y - 34, 'town', { id: 'auct', exact: false, ai: { k: 'stand', ang: Math.PI / 2, talk: true }, opts: { weapon: null } });
    a.scnSay = 'A';
    const m = this.scnNpcAt(q.x + 22, q.y - 32, 'town', { id: 'pell', name: 'Horace Pell', look: PELL_LOOK, ai: { k: 'stand', ang: Math.PI / 2 }, opts: { weapon: null } });
    m.scnSay = 'M';
    const t = this.scnNpcAt(q.x + 18, q.y + 8, 'town', { id: 'thorne', name: 'Edgar Thorne', look: THORNE_LOOK, ai: { k: 'stand', ang: up }, opts: { hostile: false, hp: 9999, weapon: null } });
    t.scnSay = 'T'; t.scnSpare = true;
    for (let k = 0; k < 6; k++) { const c = this.scnNpcAt(q.x - 50 + k * 20, q.y + 20 + (k % 2) * 14, 'town', { ai: { k: 'stand', ang: up }, opts: { weapon: null } }); c.scnCrowd = true; }
  },
  s2JailRaid(S) {
    const P = this.player, p = this.sDoor(this.sBld('sheriff'), 30), q = this.s2Square();
    // kalabalık dağılır, Thorne gider
    for (const e of this.ents) if (e.scnCrowd || e.scnId === 'auct') e.remove = true;
    const t = this.scnFind('thorne');
    if (t) { t.mounted = Object.assign({}, THORNE_HORSE); t.scnAI = { k: 'ride', x: S.p2 ? S.p2.survey.x : t.x + 2000, y: S.p2 ? S.p2.survey.y : t.y, sp: 110, force: true }; }
    if (!p) return;
    for (let k = 0; k < 3; k++) {
      const s = this.findSpawnPos(p.x + (k - 1) * 40, p.y + 26 + (k % 2) * 16, 0, 40) || [p.x, p.y + 30];
      const b = new NPC(s[0], s[1], 'bandit', { hostile: true, home: { x: p.x, y: p.y, r: 120 }, money: rnd(2, 6) });
      b.scnId = 'raid'; b.scnFoe = true; b.keep = true;
      this.scnSpawn(b);
      this.senseAlert(b, { x: P.x, y: P.y }, 'see');
    }
    S.supAt = { x: p.x, y: p.y, pid: -1 }; S.supPt = q ? { x: q.x - 30, y: q.y + 20 } : null;
    Audio_.shot('cattleman', 0.9, p.x, p.y);
    this.qSay([['Y', Tr('Şerif! Hapishane! Jack\'i kaçırıyorlar!')]]);
  },

  /* ---------------- Bölüm 16: aile ---------------- */
  s2Family(S) {
    const H = S.p2.home, T = this.sTown(), a = Math.atan2(T.cy - H.cy, T.cx - H.cx), P = this.player;
    const s = this.findSpawnPos(H.x + Math.cos(a) * 240, H.y + Math.sin(a) * 240, 0, 80) || this.sSpot(H.x + 200, H.y, 0, 100);
    this.scnProp(s[0] + 14, s[1] + 4, 'wagon');
    const fl = { sex: 'm', skin: P.look.skin, hair: '#8a8078', beard: 3, beardLen: 0.6, hat: 'straw', hatCol: '#c8b070', coat: '#6a5a40', shirt: '#c8bca0', pants: '#4a4030' };
    const ml = { sex: 'f', skin: P.look.skin, hair: P.look.hair || '#5a3a22', hat: 'bonnet', hatCol: '#d8ccb0', coat: '#7a4a3a', shirt: '#e0d4bc', pants: '#5a4a3a' };
    const f = this.scnNpcAt(s[0], s[1], 'town', { id: 'father', exact: true, name: Tr('Baban'), look: fl, ai: { k: 'ride', x: H.x + 10, y: H.y + 10, sp: 34 }, opts: { weapon: null } });
    f.scnSay = 'F';
    const m = this.scnNpcAt(s[0] - 12, s[1] + 8, 'town', { id: 'mother', name: Tr('Annen'), look: ml, ai: { k: 'ride', x: H.x - 6, y: H.y + 16, sp: 32 }, opts: { weapon: null } });
    m.scnSay = 'O';
  },

  /* sahne etkileşimleri: Danner'ın çadırı (harita), banka zinciri */
  s2PropActs(e, S) {
    const st = this.qStep();
    if (!st || S.wait) return [];
    if (e.scnAct === 'map' && st.mapStep && !S.flags.map) return [{ n: Tr('Haritayı Al'), hold: 1.5, fn: () => { if (S.flags.map) return; S.flags.map = 1; Audio_.ui('pick'); UI.feed(Tr('Güzergâh haritası artık sende.')); } }];
    if (e.scnAct === 'chain' && !S.flags.chain) return [{ n: Tr('Zinciri Kır'), hold: 1.6, fn: () => { if (S.flags.chain) return; S.flags.chain = 1; e.remove = true; Audio_.tone(220, 0.25, 'square', 0.05); Audio_.tone(165, 0.4, 'square', 0.04, null, 0.12); UI.feed(Tr('Zincir kırıldı. Kapı açık.')); } }];
    return [];
  },
  /* Jack (Bölüm 15): iplerini kes */
  s2NpcActs(e, S) {
    if (S.flags.jackFree) return [];
    return [{ n: Tr('İpleri Kes'), hold: 1.2, fn: () => { if (S.flags.jackFree) return; S.flags.jackFree = 1; e.state = 'idle'; e.scnAI = { k: 'stand', ang: e.ang }; e.storyNpc = null; Audio_.ui('pick'); } }];
  },
});
