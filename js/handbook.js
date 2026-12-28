'use strict';
/* ==========================================================
   FRONTIER'S END — Rehber el kitabı (Günlük → Rehber)
   Oyunun ince işleyişini konu konu anlatır. Sayılar oyunun
   kurallarıyla aynıdır; ilaç ve Odak listeleri eşya verisinden,
   av ve balık tabloları hayvan, eşya ve dükkân verisinden
   okunur. Bir mekanikle ilk kez karşılaşınca ilgili konu "yeni"
   diye işaretlenir (G.guideFlag), Rehber açılınca okunmuş sayılır.
   ========================================================== */
const Handbook = {
  /* ipucu anahtarı → el kitabı konusu (G.hintOnce ilk kez gösterince konuyu işaretler) */
  HINT_TOPIC: { hunger: 'needs', thirst: 'needs', sleep: 'needs', water: 'needs', cold: 'temp', hot: 'temp', poison: 'poison', sick: 'poison', faint: 'death',
    deadeye: 'deadeye', ride: 'horse', rideKb: 'horse', hunt: 'hunt', lassoAnimal: 'hunt', fish: 'fish', law: 'law', witness: 'law', hunters: 'law', masked: 'law', surrender: 'law', office: 'law', death: 'death', aging: 'aging', hotel: 'needs', mansion: 'estate', club: 'estate', coach: 'estate', bank: 'tycoon', oil: 'tycoon', influence: 'influence', guards: 'influence', madecoat: 'craft' },

  unread() { const H = G.hints || {}; return this.topics().some(T => H['new:' + T.id]); },

  topics() {
    const g = k => Input.glyph(k), mi = px => fmtDist(px);
    const hour = Math.round(60 / MIN_PER_SEC), dayMin = Math.round(24 * 60 / MIN_PER_SEC / 60);
    const skill = G.skill ? G.skill('survival') : 0;
    const dec = v => { const s = String(Math.round(v * 10) / 10); return I18N.lang === 'tr' ? s.replace('.', ',') : s; };   // 2,6 / 2.6
    const coldT = dec(3 - (G.hasPerk('cold') ? 6 : 0) - skill * 0.4), hotT = dec(33 + (G.hasPerk('desert') ? 6 : 0) + skill * 0.4);
    const li = a => `<ul>${a.filter(Boolean).map(x => `<li>${x}</li>`).join('')}</ul>`;
    const rawN = Object.values(ITEMS).filter(it => it.raw).map(it => Math.round(it.raw * 100));
    const meds = Object.values(ITEMS).filter(it => it.c === 'med' && it.e).sort((a, b) => a.p - b.p);
    const focus = Object.values(ITEMS).filter(it => it.e && it.e.deadeye > 0).sort((a, b) => b.e.deadeye - a.e.deadeye);
    // hayatta kalma sayıları (SURV): aşamalara varış saatleri (en şiddetli ve en hafif maruziyette), zehir
    const S = SURV, gmax = S.GAIN[0] + S.GAIN[1], gmin = S.GAIN[0];
    const poisonH = S.POISON_MIN / 60, poisonSec = Math.round(S.POISON_MIN / MIN_PER_SEC), poisonSum = Math.round(S.POISON_HP * poisonH / 2);
    return [
      // oyunun tamamlanma yüzdesi ve tamamlanan hikâye bölümlerinin özetleri (js/scenario.js)
      { id: 'progress', ic: 'star', t: Tr('İlerleme'), b: () => G.progressHtml() + G.unlocksHtml() },
      { id: 'time', ic: 'hourglass', t: Tr('Zaman'), b: () => li([
        Tr`Oyunda bir saat gerçekte yaklaşık <b>${hour} saniye</b>, bir gün yaklaşık <b>${dayMin} dakika</b> sürer.`,
        Tr`Bu hayatta bir yıl <b>${G.dpy} oyun günü</b> sürer (yaşlanma hızı yeni hayatta seçilir).`,
        Tr('Uyurken zaman hızla akar; açlık ve susuzluk uyurken yarı hızla azalır, uyku dolar.'),
        Tr`Yatakta ve çadırda uyku tam dolar. Ateşin başında en çok <b>${CAMPING.REST.fire[1]}</b>, çıplak yerde en çok <b>${CAMPING.REST.ground[1]}</b>.`,
        Tr`Kırda ${Input.glyph('camp')}: Uyku Tulumun varsa çadır, kibritin ya da çakmağın varsa ateş, hiçbiri yoksa yere kıvrılırsın.`,
      ]) },
      { id: 'health', ic: 'heart', t: Tr('Sağlık ve İyileşme'), b: () => li([
        Tr('Canın kendiliğinden dolar: açlık ve susuzluk 20\'nin, uyku 10\'un üstündeyken; hasta ya da zehirli değilken, sıcaktan ya da soğuktan bitkin değilken.'),
        Tr('Hızı oyun saatinde <b>7 can</b>; açlık ve susuzluk 60\'ın üstündeyse <b>13</b>, uyurken 8 fazlası.'),
        Tr('Canın %20\'nin altına inince yürüyüşün %15 yavaşlar.'),
        Tr`Doktor <b>${fmtMoney(SVC.heal * (G.hasPerk('saint') ? 0.5 : 1))}</b> karşılığında canını, hastalığını ve zehrini tamamen iyileştirir (30 oyun dakikası).`,
        Tr('Her ölüm kalıcı bir iz bırakır: en yüksek can 3 azalır (en çok 30).'),
      ]) },
      { id: 'needs', ic: 'meat', t: Tr('Açlık, Susuzluk ve Uyku'), b: () => li([
        Tr('Oyun saatinde açlık <b>2,8</b>, susuzluk <b>4</b>, uyku <b>3,4</b> azalır. Koşarken açlık ve susuzluk 1,5 kat hızlı azalır; sıcakta susuzluk 2,5 kata kadar hızlanır; çok sarhoşken uyku 1,5 kat hızlı azalır.'),
        Tr('Hayatta Kalma yeteneğinin her seviyesi açlık ve susuzluğu %4 yavaşlatır.'),
        Tr`Sıfıra inerlerse can gider: açlıkta saatte <b>${S.HUNGER_HP}</b>, susuzlukta <b>${S.THIRST_HP}</b>, uykusuzlukta <b>${S.TIRED_HP}</b>.`,
        Tr('Uyurken ya da beklerken tehlike seni kaldırır: sıcaktan ya da soğuktan bitkin düşmek, susuzluğun ya da açlığın 5\'e inmesi, canının belirgin düşmesi. Uykuda ölmezsin.'),
        Tr('Uyku 20\'nin altındayken koşu dayanıklılığı 1,5 kat hızlı tükenir; 15\'in altında dayanıklılık yavaş dolar; 10\'un altında en yüksek dayanıklılık %40 düşer.'),
        Tr`Matara ${CANTEEN_MAX} yudum alır, her yudum susuzluğu 32 doldurur (${g('quick')} ile hızlıca iç). Kuyu, çeşme ve nehir başında dolar.`,
        Tr('Nehir ya da gölden içmek susuzluğu 40 doldurur ama %6 (bataklıkta %20) hastalık riski taşır; kuyu ve çeşme temizdir.'),
        Tr`Otelde oda resepsiyondan kiralanır (<b>${fmtMoney(SVC.room)}</b>, bir gün geçerli; otel senin işletmense ücretsiz). Odan üst kattadır: merdivenden çık, odandaki yatakta uyu. Öbür odalar kilitlidir.`,
      ]) },
      { id: 'temp', ic: 'snow', t: Tr('Sıcak ve Soğuk'), b: () => li([
        Tr('Sağ üstteki rozet <b>hissedilen sıcaklıktır</b>: bölge, mevsim, gece (çölde daha çok soğur), yağmur ve kar, giydiğin palto ve ateşe yakınlık belirler. Bina içinde 21 °C\'ye yaklaşır.'),
        Tr('Sıcak yemek ve içecek bir süre +8 °C ısıtır; sarsaparilla sıcakta −7 °C serinletir; geniş kenarlı şapka sıcakta −2 °C; yağmurluk olmadan yağmur −3 °C.'),
        Tr`Ateş ve sıcak yemek seni en çok <b>${S.WARM_CAP} °C</b>'ye dek ısıtır: ateş başında sıcaktan bunalmazsın.`,
        Tr('Hissedilen sıcaklık yavaş değişir: ateşe yaklaşınca ya da uzaklaşınca yaklaşık 20 oyun dakikasında oturur.'),
        Tr`Senin için şu an: <b>${coldT} °C</b> altında üşürsün, <b>${hotT} °C</b> üstünde sıcak basar (1. aşama). Hayatta Kalma yeteneğinin her seviyesi eşikleri 0,4 °C genişletir.`,
        Tr('Sıcak ve soğuk hemen can götürmez: maruz kaldıkça vücudunda bir yük birikir ve üç aşamada ağırlaşır.'),
        Tr('<b>1. Sıcak basıyor / Üşüyorsun:</b> sıcakta susuzluk, soğukta açlık hızlanır; dayanıklılık %40\'a kadar yavaş dolar. Can gitmez.'),
        Tr`<b>2. Sıcaktan bitkinsin / Titriyorsun:</b> %${Math.round((1 - S.STAGE2_SPD) * 100)} yavaş yürürsün, elin titrer (nişan dağılımı ${dec(S.STAGE2_AIM)} kat), can kendiliğinden dolmaz.`,
        Tr`<b>3. Sıcak çarpması / Donma:</b> maruz kalmayı sürdürdükçe can gider: sıcakta saatte ${S.HEAT_DMG[0]}-${S.HEAT_DMG[0] + S.HEAT_DMG[1]}, soğukta ${S.COLD_DMG[0]}-${S.COLD_DMG[0] + S.COLD_DMG[1]}.`,
        Tr`En kızgın sıcakta ya da ayazda 2. aşama yaklaşık <b>${dec(S.LOAD2 / gmax)} saatte</b>, 3. aşama <b>${dec(S.LOAD3 / gmax)} saatte</b> gelir; hafif sıcakta ya da soğukta ${dec(S.LOAD2 / gmin)} ve ${dec(S.LOAD3 / gmin)} saatte.`,
        Tr('Bina içinde yük hızla azalır. Su içmek, suya girmek ve sarsaparilla sıcağın; ateş, sıcak yemek ve içecek soğuğun yükünü hızla azaltır. Sağ üstteki kart 2. aşamada çıkar; çubuğu dolunca 3. aşama başlar.'),
      ]) },
      { id: 'poison', ic: 'skull', t: Tr('Zehir ve Hastalık'), b: () => li([
        Tr`Yılan sokması seni <b>${dec(poisonH)} oyun saati</b> (yaklaşık ${poisonSec} saniye) zehirler: zehir başta güçlüdür (saatte ${S.POISON_HP} can), azaldıkça zayıflar; tek sokma toplam ~${poisonSum} can götürür.`,
        Tr`Zehir tek başına canını <b>%${Math.round(S.POISON_FLOOR * 100)}</b>'in altına indirmez ama zehirliyken can kendiliğinden dolmaz. Asıl tehlike zehirliyken yeni bir sokma ya da yara almaktır; zehirliyken her yeni sokma zehri ${dec(S.POISON_MORE / 60)} saat uzatır (en çok ${dec(S.POISON_MAX / 60)} saat).`,
        Tr`<b>Panzehir</b> ve <b>Yılan Yağı</b> zehri anında söker, doktor da tedavi eder. ${g('quick')} zehirliyken önce panzehiri kullanır.`,
        Tr('Laudanum 3 saat boyunca aldığın her hasarı (zehir dahil) %40 azaltır. At sırtındayken yılan seni zehirleyemez.'),
        Tr`Hastalık kaynakları: çiğ et ve balık (%${Math.min(...rawN)}-${Math.max(...rawN)} ihtimal), nehir ve göl suyu, 62 yaşından sonra her doğum gününde artan bir ihtimal.`,
        Tr('Hastalık birkaç oyun saati sürer (kirli su 6, çiğ et 8, yaşlılık 30 saat); bu sürede saatte 2,5 can gider ve can kendiliğinden dolmaz.'),
        Tr('Kinin hastalığı iyileştirir ve bir gün yeni hastalığa karşı korur; Bitki Toniği ve Yılan Yağı da iyileştirir.'),
        Tr('Zehirliyken ya da can götüren başka bir durumdayken sağ üstte çıkan kart, ne kadar süreceğini, bu gidişle ölüme kalan süreyi ve ne yapman gerektiğini gösterir.'),
      ]) },
      { id: 'meds', ic: 'cross', t: Tr('İlaçlar'), b: () => `<p>${Tr('Doktor ve eczanede, bir kısmı seyyar satıcı, kervan ve münzevide satılır. Süreli etkiler HUD\'da simgeyle görünür.')}</p>
        <table class="hb-tab">${meds.map(it => `<tr><td>${Icons.item(it.id, 'ic inl')} ${it.n}</td><td>${fmtMoney(it.p)}</td><td>${UI.itemEffects(it).join(', ')}</td></tr>`).join('')}</table>` },
      { id: 'deadeye', ic: 'deadeye', t: Tr('Odak'), b: () => li([
        Tr`Silahla nişan alırken ${g('deadeye')} ile açılır; Odak çubuğu 12'nin üstünde olmalı. Zaman %35 hızına yavaşlar.`,
        Tr('Açıkken saniyede 18 tükenir; biterse ya da nişanı bırakırsan kapanır. Kapalıyken saniyede 0,6 + (çekirdek ÷ 60) dolar.'),
        Tr('Çubuğun içindeki çekirdek oyun saatinde 1,2 azalır; aşağıdakiler çubuğu doldurur, çekirdeğe yarısı kadar eklenir:'),
        focus.map(it => `${Icons.item(it.id, 'ic inl')} ${it.n} +${it.e.deadeye}`).join(' · '),
      ]) },
      { id: 'horse', ic: 'horse', t: Tr('At'), b: () => li([
        Tr('Bağ seviyeleri: 1 (başlangıç), 2 (50 puan), 3 (150), 4 (300).'),
        Tr('Bağ kazanma: kendi atınla her mil yaklaşık 1 puan, okşamak 3, fırçalamak (At Fırçası) 5, saman vermek 6.'),
        Tr('Bağı 2\'nin altındaki at, üstünde değilken yakında silah patlarsa %30 ihtimalle kaçar.'),
        Tr('Saman +40 can ve tam dayanıklılık, At Toniği tam dayanıklılık ve +15 can verir; At Diriltici yere yığılan atını %50 canla kaldırır.'),
        Tr`Dörtnal, atın dayanıklılığını saniyede ${dec(HORSE_STA.RUN)} tüketir: ortalama bir at yarım dakika dörtnala gider. Yolda %${Math.round((1 - HORSE_STA.ROAD) * 100)}, bağ seviyesi başına %${Math.round(HORSE_STA.BOND * 100)} daha az yorulur. Tırısta saniyede ${HORSE_STA.TROT}, adımda ${HORSE_STA.WALK}, dururken ${HORSE_STA.REST} dolar.`,
        Tr`Dayanıklılığı biten at durmaz: %${Math.round(HORSE_STA.BLOWN * 100)} dolana dek tırısta soluklanır, sonra yeniden dörtnala kalkar.`,
        Tr('Atının canı biterse yere yığılır; üstündeysen düşer ve 12 can kaybedersin.'),
        Tr`Islıkla (${g('whistle')}) çağırırsın; at çok uzaktaysa yakınına gelir. Islık 3 saniyede bir çalınır.`,
        Tr`Klavyede at ve araba dizginle sürülür: ${g('moveUp')} ileri (gaz), ${g('moveLeft')} ${g('moveRight')} sola ve sağa döner (dururken yerinde, dörtnalda daha geniş), ${g('moveDown')} frendir; durunca basılı tutarsan geri gidersin. Kolda sol analog atı gösterdiği yöne çevirir.`,
      ]) },
      { id: 'hunt', ic: 'paw', t: Tr('Av'), b: () => {
        const BIO = { GRASS: Tr('Çayır'), DRY: Tr('Kurak ova'), FOREST: Tr('Orman'), DESERT: Tr('Çöl'), SNOW: Tr('Karlı dağ'), ROCK: Tr('Kayalık'), REDROCK: Tr('Kızıl kayalık'), SWAMP: Tr('Bataklık') };
        const wild = Object.values(ANIMALS).filter(d => !d.owned), names = a => a.map(d => d.n).join(', ');
        const pelt = d => ITEMS[d.pelt[0]].p * d.pelt[1] * (G.hasPerk('hunt25') ? 1.15 : 1);   // kasabadaki kasabın verdiği
        const rows = wild.slice().sort((a, b) => ({ flee: 0, skittish: 1, hostile: 2 })[a.beh] - ({ flee: 0, skittish: 1, hostile: 2 })[b.beh] || a.hp - b.hp).map(d => {
          const where = Object.keys(d.b).sort((x, y) => d.b[y] - d.b[x]).map(k => BIO[k] || k).join(', ');
          const herd = [d.grp[1] > 1 ? Tr`${d.grp[0]}–${d.grp[1]} arası sürü` : Tr('Yalnız'), d.night > 1 ? Tr`gece ${dec(d.night)} kat sık` : ''].filter(Boolean).join(' · ');
          const beh = d.beh === 'hostile' ? Tr`<b>Saldırgan</b>: ${mi(d.aggro)} içinde saldırır, ${d.dmg} hasar` + (d.venom ? Tr(', zehirler') : '')
            : d.beh === 'skittish' ? Tr`<b>Fırsatçı</b>: gece ya da canın azken ${mi(d.aggro)} içinde saldırır (${d.dmg} hasar), yoksa kaçar`
            : Tr`<b>Ürkek</b>: seni ${mi(d.sense)} uzaktan fark edip kaçar`;
          const loot = [`${ITEMS[d.pelt[0]].n}${d.pelt[1] > 1 ? ' ×' + d.pelt[1] : ''}`, d.meat && `${ITEMS[d.meat[0]].n} ×${d.meat[1]}`, d.extra && Tr`${ITEMS[d.extra[0]].n} (erkekte)`].filter(Boolean).join(', ');
          return `<tr><td>${Icons.item(d.pelt[0], 'ic inl')} <b>${d.n}</b><small>${herd}</small></td><td>${fmtMoney(pelt(d))}</td><td>${where}</td><td>${beh}</td><td>${loot}</td></tr>`;
        }).join('');
        const buyers = Object.values(SHOPS).filter(S => S.buy && S.buy.animal).sort((a, b) => b.buy.animal - a.buy.animal).map(S => `${S.n} %${Math.round(S.buy.animal * 100)}`).join(', ');
        const arrowShops = Object.values(SHOPS).filter(S => (S.ammo || []).includes('arrow')).map(S => S.n).join(', ');
        const R = id => RECIPES.find(r => r.id === id), A = id => ACHIEVEMENTS.find(a => a.id === id);
        const cabin = LANDMARKS.find(l => l.type === 'trapper'), camp = NOMADS.find(n => n.shop === 'nomad_trappers'), bios = l => l.bio.map(k => BIO[k] || k).join(', ');
        const ach = ['hunt1', 'hunt25', 'hunt100', 'bear'].map(A).filter(Boolean).map(a => `<b>${a.n}</b> (${a.d.replace(/\.$/, '')}): ${a.perk}`);
        return li([
          Tr`Vahşi hayvan kasabalarda görülmez. Kasaba dışında çevrende hep 14 kadar hayvan dolaşır; yenileri ${mi(420)}–${mi(640)} ötede, oranın arazisine göre doğar (tablo). Gece kurt ve çakal daha sık görülür; ayı ve puma her yerde seyrektir.`,
          Tr`Ürkek hayvan seni tablodaki uzaklıktan fark eder. Çömelirsen bu uzaklık yarıya iner, gece %20 kısalır; koşarken %30, at sırtında %20 uzar. Avcılık yeteneğinin her seviyesi %3, <b>${A('hunt100').n}</b> başarımı %30 kısaltır.`,
          Tr('Rüzgâr kokunu taşır: rüzgâr senden hayvana doğru esiyorsa ürkek hayvan seni rüzgârın gücüne göre 2,5 katına kadar uzaktan sezer. Rüzgârı karşına alarak yaklaş; yaprakların, tozun ve bulutların gidişi rüzgârın yönünü gösterir.'),
          Tr`Silah sesi ${mi(620)} içindeki ürkek hayvanları kaçırır, ${mi(200)} içindeki saldırganları üstüne çeker. Av yayının sesi yalnızca ${mi(50)} duyulur; tam gerilmiş ok ${WEAPONS.bow.dmg} hasar verir. Ok satan dükkânlar: ${arrowShops}; ${R('arrows').need.feather} tüyden ${R('arrows').outAmmo.arrow} ok da yapabilirsin.`,
          Tr`Yaralanan ürkek hayvan kaçar, saldırgan olan üstüne gelir. Hayvanlar derin suya girmez; sığ suya yalnızca timsah ve sana saldıran hayvan girer. Çıngıraklı yılanın sokması seni ${dec(poisonH)} oyun saati zehirler (at sırtındayken zehirlemez). Vahşi hayvanla yakın dövüşe girme: uzaktan vur ya da atla uzaklaş.`,
        ]) + `<table class="hb-tab hb-wild"><tr><th>${Tr('Hayvan')}</th><th>${Tr('Post')}</th><th>${Tr('Nerede')}</th><th>${Tr('Davranış')}</th><th>${Tr('Verdikleri')}</th></tr>${rows}</table>` + li([
          Tr`Tablodaki post fiyatı kasabalardaki Kasap & Tuzakçı dükkânının verdiğidir. Hayvan ürünü alanlar ve verdikleri: ${buyers}. Nerede bulunurlar: Tuzakçı — ${cabin.n} (${bios(cabin)}); Kürkçüler — gezgin ${camp.n} (${bios(camp)}).`,
          Tr`Leşin yanında ${g('work')} basılı tutup <b>Derisini Yüz</b>: postu, eti ve erkek geyikten boynuzu alırsın. Küçük post çantaya girer; büyük post (${names(wild.filter(d => ITEMS[d.pelt[0]].big))}) omzuna alınır (elin doluysa ya da at sırtındaysan yere bırakılır), atının yanında eyere yükleyebilirsin. Eyer ${G.horseCap()} birim taşır: büyük leş 2, küçük leş ve post 1. Yük taşırken koşamaz, silah kullanamazsın.`,
          Tr`Leşi yüzmeden bütün olarak omzuna alıp satabilirsin: post ve etin toplamından %10 fazlasına gider. ${names(wild.filter(d => G.heavyCarcass({ def: d })))} omza alınamayacak kadar iridir: derisini yüz ya da yanına bir araba çekip doğrudan <b>Arabaya Yükle</b> (iki yer kaplar).`,
          Tr`Leşi ${mi(500)} uzakta 3 dakikadan fazla bırakırsan ya da ${mi(1200)} uzaklaşırsan kaybolur; yere bıraktığın post ${mi(1600)} uzaklaşınca kaybolur.`,
          Tr`Çiğ eti kampta ya da evindeki ocakta pişir (<b>Pişir ve Üret</b>); çiğ yersen hastalanabilirsin. ${R('antidote').need.snake_skin} yılan derisi ve ${R('antidote').need.sage} adaçayından panzehir yapılır.`,
          Tr`<b>Kement</b> hayvanı yakalar; kementteki hayvan çırpınıp bir süre sonra kurtulur (ayı bir iki saniyede, yabani at 7–10 saniyede). ${names(wild.filter(d => G.canTieAnimal({ def: d })))} yanına gidip ${g('work')} basılı tutarak bağlanır. Bağlı hayvan 2,5–3,7 dakika sonra kurtulur (Avcılık her seviyede 10 saniye uzatır) ve suda boğulur; <b>Kes</b> ile öldürür ya da serbest bırakırsın.`,
          Tr`<b>Yabani at</b> evcilleştirilir: yaya ve çömelerek yaklaşırsan seni ancak ${mi(16)} kala fark eder. Yanındayken ${g('work')} basılı tutup <b>Sakinleştir ve Evcilleştir</b>: %65 ihtimal, Binicilik yeteneğinin her seviyesi %4, kementteyse %25 ekler. Başarırsan yeni atın olur, eskisi ahıra gider.`,
          Tr('Avcılık yeteneği avladıkça (iri av daha çok), deri yüzdükçe ve hayvan bağladıkça gelişir; 5. seviyeden sonra deri yüzerken %30 ihtimalle bir post fazla çıkar.'),
          Tr('Temiz vuruş: tek kurşunla ya da tek okla, ilk isabette düşen hayvanın büyük postu kusursuz çıkar ve daha pahalıya satılır.'),
          Tr`Av başarımları: ${ach.join('; ')}.`,
          Tr('Dürbünle uzaktaki hayvanların adını görürsün; saldırganların adı kırmızı yazılır.'),
          Tr`İnek ve tavuk çiftlik hayvanıdır: vurmak onurunu 1, öldürmek 3 düşürür (tavukta 1); biri görürse suç olur (ödül ${fmtMoney(3)}, tavukta ${fmtMoney(0.5)}).`,
        ]);
      } },
      { id: 'fish', ic: 'fish', t: Tr('Balık Avı'), b: () => {
        const WAT = { cold: Tr('Kuzeyin ve dağların soğuk suları'), mild: Tr('Ilıman sular'), warm: Tr('Güneyin sıcak suları ve bataklık') };
        const fish = Object.keys(ITEMS).filter(id => /^fish_/.test(id)).sort((a, b) => ITEMS[a].p - ITEMS[b].p);
        const where = id => { const ks = ['cold', 'mild', 'warm'].filter(k => FISH_POOLS[k].includes(id)); return ks.length === 3 ? Tr('Her yerde') : ks.map(k => WAT[k]).join(', '); };
        const rows = fish.map(id => `<tr><td>${Icons.item(id, 'ic inl')} ${ITEMS[id].n}</td><td>${fmtMoney(ITEMS[id].p)}</td><td>${where(id)}</td><td>${Tr`Açlık +${ITEMS[id].e.hunger}`}</td></tr>`).join('');
        const rodShops = Object.values(SHOPS).filter(S => (S.sell || []).includes('fishing_rod')).map(S => S.n).join(', ');
        const buyers = Object.values(SHOPS).filter(S => S.buy && S.buy.food).sort((a, b) => b.buy.food - a.buy.food).slice(0, 3).map(S => `${S.n} %${Math.round(S.buy.food * 100)}`).join(', ');
        const fisher = ACHIEVEMENTS.find(a => a.id === 'fisher');
        return li([
          Tr`<b>Olta</b> (${fmtMoney(ITEMS.fishing_rod.p)}) satan dükkânlar: ${rodShops}. Nehir ya da göl kenarında ${g('context')} → <b>Balık Tut</b>.`,
          Tr`Oltayı atmak için ${g('confirm')} basılı tut ve bırak; beklerken zaman hızlı akar. Balık vurunca ${dec(1.1)} saniye içinde ${g('confirm')} tuşuna bas; erken çekersen balık kaçar.`,
          Tr`Makarayı sarmak için ${g('confirm')} basılı tut: balık yaklaşır ama misina gerilir, gerginlik dolarsa misina kopar. Bırakınca gerginlik düşer ama balık uzaklaşır; çok uzaklaşırsa kaçar. Değerli balık daha sert çeker.`,
          Tr`<b>${ITEMS.bait.n}</b> (${fmtMoney(ITEMS.bait.p)}) balığın vurmasını hızlandırır: bekleme %40 kısalır, her tutuşta %50 ihtimalle bir yem biter. <b>${fisher.n}</b> başarımı (${fisher.d.replace(/\.$/, '')}) beklemeyi bir %40 daha kısaltır.`,
          Tr('Hangi balığın vuracağı suyun iklimine göre değişir (tablo). Her balık Hayatta Kalma yeteneğini geliştirir. Çiğ balık hasta edebilir; kampta ya da ocakta pişir.'),
          Tr`Balığı en iyi alanlar (tablodaki değerin yüzdesiyle): ${buyers}.`,
        ]) + `<table class="hb-tab"><tr><th>${Tr('Balık')}</th><th>${Tr('Değer')}</th><th>${Tr('Nerede')}</th><th>${Tr('Doyurur')}</th></tr>${rows}</table>`;
      } },
      { id: 'legends', ic: 'trophy', t: Tr('Efsaneler'), b: () => {
        // bilinmeyenin yeri ve vakti gizli; söylentisi duyulunca açılır (js/legends.js)
        const R = id => G.lgR ? G.lgR(id) : {}, A = id => ACHIEVEMENTS.find(a => a.id === id);
        const st = (id, fish) => { const r = R(id); return r.k ? (fish ? Tr`Tutuldu (${fmtKg(r.kg || 0)})` : Tr('Avlandı')) : r.f ? (fish ? Tr('Suyu bulundu') : Tr('İni bulundu')) : r.r ? Tr('Söylenti') : Tr('Bilinmiyor'); };
        const known = id => { const r = R(id); return r.r || r.f || r.k; };
        const where = id => (known(id) ? G.legendRegion(id) : '?'), when = id => (known(id) ? G.legendWhen(G.legendDef(id).when) : '?');
        const beasts = Object.entries(LEGENDS).map(([id, L]) => `<tr><td>${Icons.item(L.pelt, 'ic inl')} <b>${L.n}</b><small>${ANIMALS[L.base].n}</small></td><td>${where(id)}</td><td>${when(id)}</td><td>${L.d}</td><td>${[ITEMS[L.pelt].n, L.trophy && ITEMS[L.trophy].n].filter(Boolean).join(', ')}</td><td>${st(id)}</td></tr>`).join('');
        const fish = Object.entries(LEGEND_FISH).map(([id, F]) => `<tr><td>${Icons.item(F.item, 'ic inl')} <b>${F.n}</b></td><td>${where(id)}</td><td>${when(id)}</td><td>${dec(F.kg[0])}–${dec(F.kg[1])} kg</td><td>${fmtMoney(ITEMS[F.item].p)}</td><td>${st(id, true)}</td></tr>`).join('');
        const ach = ['legend1', 'legend6', 'legendfish'].map(A).filter(Boolean).map(a => `<b>${a.n}</b> (${a.d.replace(/\.$/, '')}): ${a.perk}`);
        return li([
          Tr`Dünyada birkaç nadir yer var: altı efsanevi hayvanın ini ve dört efsanevi balığın suyu. Her biri yalnızca belli bir saatte ya da havada görünür ve bir hayatta bir kez avlanır ya da tutulur.`,
          Tr`<b>Söylenti</b>: barmen ve münzevi arada bir efsane anlatır, gazetenin av köşesinde de çıkabilir. Tuzakçı kulübesinde <b>Av Efsanelerini Sor</b>, liman deposunda <b>Balıkçı Efsanelerini Dinle</b> (${fmtMoney(SVC.tales)}) bir efsaneyi kesin anlatır. Söylenti haritada bir arama çemberi açar (hayvanda ${mi(LEGEND_R.beast[0])}, balıkta ${mi(LEGEND_R.fish[0])} yarıçap).`,
          Tr`<b>İzler</b>: inin çevresinde üç iz var (tüy tutamı, pençe izi, yarım leş, sürünme izi). Yanında ${g('work')} basılı tutup <b>İzi İncele</b>: her iz çemberi daraltır (${mi(LEGEND_R.beast[1])}, ${mi(LEGEND_R.beast[2])}), üçüncüsünde in haritaya işlenir. Söylentisini duymadığın bir efsanenin izini bulursan söylenti sayılır.`,
          Tr`Efsane yalnızca vakti gelince ininin yakınında, sürüsüyle ya da tek başına belirir; vakti değilken ine varırsan ne zaman geldiği söylenir. Sen uzaklaşınca ya da vakti geçince kaybolur. Kemente dayanmaz, bağlanamaz; her birinin bir huyu vardır (tablo).`,
          Tr`Avlayınca derisini yüz: eşsiz post (büyükleri omza alınır, yere bıraksan da kaybolmaz), iki kat et ve bazılarından ganimet. Terzi her efsanevi posttan eşsiz bir giysi diker (<b>Terzi ve Zanaat</b>); postu satarsan iyi para eder.`,
        ]) + `<table class="hb-tab hb-legend"><tr><th>${Tr('Efsane')}</th><th>${Tr('Nerede')}</th><th>${Tr('Ne zaman')}</th><th>${Tr('Huyu')}</th><th>${Tr('Verdikleri')}</th><th>${Tr('Durum')}</th></tr>${beasts}</table>` + li([
          Tr`<b>Efsanevi balık</b> yalnızca kendi suyunda (${mi(160)} içinde) ve vaktinde vurur: o anda olta vurursa %40 ihtimalle (yemle %55) odur. Vakti gelince suda kıpırtı ve sıçrayan balık görürsün.`,
          Tr`Sıradan balıktan on kat sert çeker ve arada kaçmaya atılır: <b>Kaçmaya çalışıyor!</b> yazınca makarayı bırak, gerginlik düşünce yeniden sar. Misina koparsa ya da balık kaçarsa o gün bir daha vurmaz.`,
        ]) + `<table class="hb-tab hb-legend"><tr><th>${Tr('Balık')}</th><th>${Tr('Nerede')}</th><th>${Tr('Ne zaman')}</th><th>${Tr('Ağırlık')}</th><th>${Tr('Değer')}</th><th>${Tr('Durum')}</th></tr>${fish}</table>` + li([Tr`Efsane başarımları: ${ach.join('; ')}.`]);
      } },
      { id: 'craft', ic: 'scissors', t: Tr('Terzi ve Zanaat'), b: () => {
        const pct = v => Math.round(Math.abs(1 - v) * 100);
        const fx = c => [c.warm ? `${c.warm > 0 ? '+' : ''}${c.warm}°C` : '', c.rain ? Tr('yağmur geçirmez') : '', c.scent ? Tr`hayvanlar seni %${pct(c.scent)} geç fark eder` : '',
          c.guard ? Tr`hayvan saldırısı %${pct(c.guard)} az yaralar` : '', c.aggro ? Tr`saldırgan hayvanlar %${pct(c.aggro)} daha yakından saldırır` : '',
          c.sta ? Tr`koşarken dayanıklılık %${pct(c.sta)} yavaş tükenir` : '', c.de ? Tr`Odak %${pct(c.de)} yavaş tükenir` : '', c.venom ? Tr('yılan sokması zehirlemez') : ''].filter(Boolean).join(', ');
        const need = n => Object.entries(n).map(([id, k]) => `${ITEMS[id].n}${k > 1 ? ' ×' + k : ''}`).join(', ');
        const hrs = h => Tr`${G.orderHours({ h })} sa`;
        const coats = TAILOR.map(R => `<tr><td>${Icons.item(R.id, 'ic inl')} ${ITEMS[R.id].n}</td><td>${need(R.need)}</td><td>${fmtMoney(R.fee)}</td><td>${hrs(R.h)}</td><td>${fx(ITEMS[R.id].coat)}</td></tr>`).join('');
        const tiers = (L, f) => L.slice(1).map(S => `<tr><td>${S.n}</td><td>${need(S.need)}</td><td>${fmtMoney(S.fee)}</td><td>${hrs(S.h)}</td><td>${f(S)}</td></tr>`).join('');
        const A = ACHIEVEMENTS.find(a => a.id === 'tailor');
        return li([
          Tr`Postlar satmanın ötesinde işe yarar: kasabalardaki terzide <b>Postundan Diktir</b> dersen terzi kendi postundan, dükkânda bulunmayan giysiler diker ve heybeni büyütür. Ahırdaki saraç da eyerini büyütür.`,
          Tr('Postlar çantandan, omzundan ya da kapıdaki atının eyerinden alınır; ücret peşin. Sipariş birkaç saatte hazır olur, hazır olunca haber gelir; aynı kasabanın terzisinden (eyerde ahırından) teslim alırsın.'),
          Tr`Dikilen giysiyi ${g('satchel')} Çanta → <b>Alet & Giysi</b> sekmesinden giyersin. Efsanevi giysiler için o efsanenin postu gerekir (<b>Efsaneler</b>).`,
        ]) + `<table class="hb-tab hb-craft"><tr><th>${Tr('Giysi')}</th><th>${Tr('Gerekenler')}</th><th>${Tr('Ücret')}</th><th>${Tr('Süre')}</th><th>${Tr('Etkisi')}</th></tr>${coats}</table>`
          + `<table class="hb-tab hb-craft"><tr><th>${Tr('Heybe')}</th><th>${Tr('Gerekenler')}</th><th>${Tr('Ücret')}</th><th>${Tr('Süre')}</th><th>${Tr('Etkisi')}</th></tr>${tiers(SATCHEL, S => Tr`taşıma sınırı ×${dec(S.mul)}`)}</table>`
          + `<table class="hb-tab hb-craft"><tr><th>${Tr('Eyer')}</th><th>${Tr('Gerekenler')}</th><th>${Tr('Ücret')}</th><th>${Tr('Süre')}</th><th>${Tr('Etkisi')}</th></tr>${tiers(SADDLE, S => Tr`${S.cap} birim yük`)}</table>`
          + li([
            Tr`Heybe yığılan eşyaların (yiyecek, ilaç, bitki, av ürünü, değerli ve koleksiyon eşyası) taşıma sınırını büyütür; alet, belge, giysi ve patlayıcı aynı kalır. Basamaklar sırayla diktirilir. Şimdiki heyben: <b>${SATCHEL[G.gear ? G.gear.bag : 0].n}</b>; eyerin: <b>${SADDLE[G.gear ? G.gear.saddle : 0].n}</b> (${G.horseCap()} birim; büyük leş 2, küçük leş ve post 1).`,
            A ? Tr`<b>${A.n}</b> başarımı (${A.d.replace(/\.$/, '')}): ${A.perk}.` : '',
          ]);
      } },
      { id: 'law', ic: 'star', t: Tr('Kanun ve Ödül Avcıları'), b: () => li([
        Tr`Suçunu gören tanık, ${mi(800)} içindeki en yakın kanun adamına ya da şerif ofisine koşar. Ulaşırsa ya da süre dolarsa (kanun yakınsa 40, değilse 70 saniye) aranmaya başlarsın.`,
        Tr`Tanığa silah doğrultup ${g('interact')} ile tehdit edebilir ya da rüşvet verebilirsin; tanık kalmazsa suç kayda geçmez. Maskeliyken işlediğin suç maskeli bir yabancıya yazılır.`,
        Tr('Suçu yalnız bir kanun adamı gördüyse peşine o düşer. Haber yayılınca atlılar en yakın şeriften yola çıkar; kasabada hemen, ıssızda geç gelirler.'),
        Tr('Radardaki kırmızı alan seni en son gördükleri yerin çevresidir ve her yıldızda büyür. Alanın dışına çıkıp 12 saniye görünmezsen aranman biter; başındaki ödül kalır.'),
        Tr('Ödülünü şerif ofisinde ödeyebilir ya da kanun adamına teslim olabilirsin (para cezası ya da birkaç gün hapis).'),
        Tr`Aranırken şerif ofisine girersen kanun ${TRUCE_SEC} saniye ateş etmez: kanun adamının yanında ya da şerifin masasında teslim olup cezanı ödeyebilir ya da hapis yatabilirsin. Ofisten çıkınca süre durur; ateş eder, silah doğrultur ya da suç işlersen ateşkes bozulur.`,
        Tr`Başındaki ödül ${fmtMoney(HUNTER_MIN)} ve üstündeyse birkaç saat sonra kasaba dışında ödül avcıları peşine düşebilir; ödül arttıkça daha sık ve daha kalabalık gelirler (2-4 kişi). Parayla anlaşabilir (ödülün %60'ı), teslim olabilir ya da çatışabilirsin; onları öldürmek suç değildir.`,
      ]) },
      { id: 'death', ic: 'grave', t: Tr('Ölüm ve Doktor'), b: () => li([
        Tr`Sıcak, soğuk, susuzluk, açlık, uykusuzluk ya da hastalık canını bitirmek üzereyken (can %${Math.round(S.FAINT_HP * 100)}) ölmeden önce <b>bayılırsın</b>: ${S.FAINT_H[0]}-${S.FAINT_H[1]} saat sonra olduğun yerde en az %${Math.round(S.FAINT_WAKE * 100)} canla kendine gelirsin. Yoldan geçen biri de seni en yakın doktora götürebilir (kasabaya yakınsan daha olası; doktor ${fmtMoney(SVC.heal * 1.5 * (G.hasPerk('saint') ? 0.5 : 1))} alır). Aranırken kimse yardım etmez.`,
        Tr`Kendine geldikten sonraki ${S.FAINT_CD / 60} oyun saatinde can yine biterse bu kez bayılmadan ölürsün. Kurşun, hayvan saldırısı, düşme ve zehir seni bayıltmaz.`,
        Tr('Ölünce bir doktor seni kurtarır: cebindeki paranın dörtte biri gider (bankadaki para güvende), kalıcı iz kalır (en yüksek can −3), aranıyorsan aranman biter ama ödül kalır.'),
        Tr('18 saat sonra %60 canla uyanırsın; açlık ve susuzluk en az 50, uyku en az 60 olur; zehir ve hastalık geçer.'),
        Tr('Ölüm ekranı ölüm sebebini, seni öldüreni, son iki dakikada aldığın hasarı ve bir öğüt gösterir.'),
        Tr('<b>Tek Hayat</b> zorluğunda ölüm kalıcıdır: kayıt silinir.'),
      ]) },
      { id: 'money', ic: 'coin', t: Tr('Para Kazanma ve Banka'), b: () => `<p>${Tr`Avlan ve postları kasapta sat. Bitki topla. Madende, kerestecide, limanda ya da çiftliklerde <b>çalış</b>. Nehirde altın ele. Ödül ilanlarını takip et. Ya da… kanunun yanlış tarafında yaşa.`}</p>` + li([
        Tr('Bankadaki para ölünce kaybolmaz ve her doğum gününde %2 faiz kazanır. Mülklerin günlük geliri bankaya yatar.'),
        Tr`Bankadan <b>bireysel kredi</b> çekebilirsin: sınırın itibarına ve malına bağlıdır, taksiti her gün hesabından kesilir. ${BANKING.miss} taksit üst üste aksarsa borç başına ödül olur. <b>Vadeli hesap</b> daha çok faiz verir, vadesinden önce bozulursa faizsiz döner.`,
      ]) },
      { id: 'biz', ic: 'store', t: Tr('İşletmeler'), b: () => li([
        Tr`Dükkân sahiplerinin bir kısmı dükkânını satar: tezgâhta ya da ilçe binasında satın al; boş arsalara yenisini kurabilirsin. Dükkân sen yokken de çalışır. Her şeyi <b>İşletme Defteri</b>'nden (${Input.glyph('firm')}) yönetirsin; para kasada birikir, uğrayıp al ya da bankaya bağla.`,
        Tr('Müşteri; fiyata, puana, tanınırlığa, ürün çeşidine, temizliğe, görünüme, rakiplere ve havaya bakar. Defterde kaçan müşterinin nedeni yazar: mal yoktu, pahalıydı ya da çok bekledi.'),
        Tr('Her ürün depodaki gerçek maldan yapılır. Malı toptancı, nakliyecilerin ya da sen getirirsin; kendin taşımak en ucuzudur. Usta boş kaldıkça toptan mal da üretir; kendi değirmenin fırınına un verir.'),
        Tr('Tezgâhtar kuyruğu kısaltır, usta üretimi ve kaliteyi artırır, hamal temizler, bekçi hırsızı caydırır. Emsalinin altında ücret alan mutsuz olur ve gider; işini yapan ustalaşır.'),
        Tr('Donanım gerçekten işe yarar ve yıpranır: yazar kasa hızlandırır, buz dolabı bozulmayı azaltır, vitrin müşteri çeker. <b>Dükkânı Döşe</b> ile her şeyi kendin yerleştirirsin.'),
        Tr('Dükkânında <b>Tezgâha Geç</b> dersen siparişleri kendin verirsin: hızlı ve doğru olursan bahşiş ve puan kazanırsın.'),
      ]) },
      { id: 'firm', ic: 'crate', t: Tr('Şirket ve Sözleşmeler'), b: () => li([
        Tr`Ciro, sözleşme ve yüksek puan şirketini büyütür: her dükkâna ek çalışan, ek nakliyeci, aynı anda ${FIRM_LV[FIRM_LV.length - 1].con} sözleşmeye kadar, toptan malda %${Math.round(FIRM_LV[FIRM_LV.length - 1].disc * 100)} indirime kadar.`,
        Tr('Ordu, demiryolu, oteller ve kilise piyasanın üstünde fiyatla mal ister. Sandıkları binanın kapısına götür ya da nakliyecine ver; süresini kaçırırsan cayma bedeli ödersin.'),
        Tr('Mal fiyatları kasabadan kasabaya ve günden güne değişir. Piyasa sayfasında ucuz ve pahalı kasabaları görür, malı alıp satarak da kazanırsın.'),
        Tr('Dolu kasa soyguncu çeker. Haber gelince yetişirsen haydutları dağıtıp kasanı kurtarırsın; bekçi, çelik kasa ve sigorta zararı azaltır.'),
        Tr('Şirket kredisi günlük taksitle ödenir; art arda beş taksit ödenmezse banka bir dükkânına el koyar. Yıl dönümünde işletme vergisi kesilir.'),
      ]) },
      { id: 'tycoon', ic: 'derrick', t: Tr('Tekel, Banka ve Petrol'), b: () => li([
        Tr`Her sektörde payın, bütün kasabalardaki o türden işletmelerin değerinden seninkilerin oranıdır. Payın %25'i geçince <b>güçlü</b>, %50'yi geçince <b>hakim</b>, %75'i geçince <b>tekel</b> olursun: o sektördeki işletmelerin %${Math.round((SECTOR_LV[1].inc - 1) * 100)} / %${Math.round((SECTOR_LV[2].inc - 1) * 100)} / %${Math.round((SECTOR_LV[3].inc - 1) * 100)} daha çok kazanır, toptan mal ucuzlar.`,
        Tr`Satmak istemeyen bir işletmeye teklif yapabilirsin: bedeli piyasa fiyatının ${dec(SECTOR_LV[0].offer)} katından başlar, hakimiyetin arttıkça ${dec(SECTOR_LV[3].offer)} katına iner. Hakim olduğun pazarda zorlanan rakipler ucuza satılığa çıkar.`,
        Tr`Tekelciler sevilmez: ilk tekelde itibarın düşer; ${TEKEL_YEAR} yılından sonra ticaret odası zaman zaman ceza keser.`,
        Tr`<b>Banka</b>: gelişmiş bir kasabanın büyük arsasına kurulur ya da kasabanın bankası teklifle alınır (itibar ${BANK.honor} ve üstü). Mevduat faizini, kredi politikasını ve bekçiyi sen seçersin. Kasada yeterli para yokken bir panik çıkarsa ${BANK.runDays} gün içinde sermaye eklemezsen banka batar.`,
        Tr`<b>Petrol</b>: ${OIL.year} yılından sonra kara sızıntılı arazileri satın alıp sondaj kulesi kur (${fmtMoney(OIL.well)}, ${OIL.wellDays} gün; kuyu kuru çıkabilir ya da fışkırabilir). Petrol her gün satılır; fiyatı otomobiller yaygınlaştıkça artar. İstasyonlu bir kasabaya kuracağın rafineri petrolünü ${dec(OIL.refMul)} katı fiyata sattırır.`,
      ]) },
      { id: 'dark', ic: 'fire', t: Tr('Karanlık Rekabet'), b: () => li([
        Tr('Rakibin petrol kulesi, deposu ve rafinerisi yanar: kibrit, meşale, molotof, dinamit ya da depoya sıkılan kurşun. Depo patlar, yakınındakileri de tutuşturur; uzaklaş.'),
        Tr('Yanan tesis onarılana dek üretmez: petrolün pahalanır, pazar payın büyür. Üst üste darbe yiyen şirket sahasını ucuza satar, sonunda batar. Yanan dükkânın sahibi de ucuza satar.'),
        Tr`Bedeli var: işçi ve bekçi görürse haber verir ya da ateş eder, şüphe birikince dedektif gelir, şirket senin tesisini yakar. Sahana ${fmtMoney(SAB.GUARD)} yevmiyeyle bekçi tut.`,
        Tr('Elini kirletmek istemezsen kaçakçıya para ver. Adamın yakalanırsa adını söyler.'),
      ]) },
      { id: 'mail', ic: 'mail', t: Tr('Posta, Telgraf ve Toplantılar'), b: () => li([
        Tr('Mektupların postanede bekler (postane yoksa bakkalda); evinde uyanınca kapının altından atılmıştır. Telgrafı kasabada çırak koşturup getirir. Hepsi Günlük → Posta sekmesinde durur, oradan da cevaplanır.'),
        Tr`İtibarın ya da şirketin büyüdükçe rakip patronlar seni duyar: önce yazışırsınız (nüfuz ${MAG_TIERS[1].inf} ya da ${FIRM_LV[1].n}), sonra görüşürsünüz (${MAG_TIERS[2].inf} ya da ${FIRM_LV[2].n}), sonunda Baronlar Masası'na çağrılırsın (${MAG_TIERS[3].inf} ya da ${FIRM_LV[3].n}).`,
        Tr('Toplantıda konuyu sen açarsın: ateşkes, fiyat anlaşması, satın alma, ortak iş, ucuz mal. Övgü, hesap, içtenlik ya da baskıdan hangisinin işleyeceği karşındakinin huyuna bağlıdır. Huyunu ilk görüşmede öğrenirsin.'),
        Tr('Baronlar Masası iki konuyu oylar. Oy vermeden önce birine kulis yapabilirsin. Geçen karar herkes için geçerlidir.'),
        Tr`Patronlar kendi kasabalarında öğlen ve akşam bir masada oturur. Biri öldürülürse avukatı ${SUC.EST} gün boyunca şirketini satar; alırsan bütün sahaları ya da dükkânları senin olur. Almazsan başına varisi geçer. Şirketi çabuk alan, şüpheyi de alır: dedektif gelir, masaya çağrılmazsın.`,
        Tr('Hediye yolla: herkesin sevdiği başka bir şey var. Kiminle aranın iyi olduğu, kapını kimin yakacağını da belirler.'),
      ]) },
      { id: 'found', ic: 'house', t: Tr('Kasaba Kurmak'), b: () => li([
        Tr`Tapu dairesinden kuruluş beratı al (${fmtMoney(FND.CHARTER)}). Beğendiğin boş arazide kampını kur, kamptan Kasaba Kur'u seç. Başka kasabaya, haydut kampına, raya yakın ya da sulak yerde olmaz.`,
        Tr('Meydandaki panoda Kasaba Defteri durur. Yapının yerini yürüyerek gösterirsin ya da kalfa bulur. Yan sokaklar yeni yer açar. Şantiyede çalışırsan iş çabuk biter.'),
        Tr`Aile evsiz gelmez: bir ev ${FND.BEDS} kişi. Su, yiyecek, iş, güvenlik eksikse halk huysuzlanır, sonunda gider. Neyin eksik olduğunu kendileri söyler.`,
        Tr('Esnaf kirasını kasaya öder, sen de başkan maaşı alırsın. İstersen dükkânı devralıp kendin işletirsin. Masraf önce kasadan çıkar.'),
        Tr`Halk ${FND.ELECT} kişiyi geçince seçim yapılır. Seçimi kaybedersen kasaya karışamazsın, yapı kurmaya devam edersin.`,
      ]) },
      { id: 'gang', ic: 'skull', t: Tr('Çeteler'), b: () => li([
        Tr`Haritadaki her haydut kampı bir çetedir. Saloonda haber yollarsan ${GANG.INV} gün boyunca kampına girebilirsin; silahını çekme.`,
        Tr('Reis önce bir iş ister. Bitirince üye olursun; iş yaptıkça sözün geçer, yanına adam verirler, sonunda reisliği isteyebilirsin: silahsız, yumrukla.'),
        Tr`Kendi çeteni kurulu kampında kurarsın (${fmtMoney(GANG.FOUND)}). Adam saloonlardan, bağladığın haydutlardan ve mektupla gelir. En çok ${GANG.WITH} kişi yanında gezer, ötekiler kampta yaşar ya da işe yollanır.`,
        Tr('Kasadan yemek yenir, pay bölünür. Aç kalan ya da payını beğenmeyen gider, kimi şerife gider. Adınız çok duyulursa kampı basarlar.'),
        Tr('Üyesi olduğun çeteyi şerife ihbar edebilirsin. Kaçanlar bunu unutmaz.'),
      ]) },
      { id: 'influence', ic: 'cash', t: Tr('Nüfuz, Rüşvet ve Korumalar'), b: () => li([
        Tr`<b>Nüfuz</b> (0–100) servetinden (en çok 60), onurundan (−25…+25) ve varlıklarından (pazar hakimiyeti, banka, malikane, kulüp) gelir; işletmelerinin, bankanın ve malikanenin olduğu kasabada daha yüksektir. Basamaklar: ${INF_LV.map(L => `${L.n} (${L.min})`).join(', ')}.`,
        Tr`Başındaki ödülün dosyası, en ağır suçuna göre rüşvetle kapanır: hafif suç için ${INF_LV[1].n}, orta suç için ${INF_LV[2].n}, soygun için ${INF_LV[3].n}, cinayet için ${INF_LV[4].n} olmalısın. <b>Kanun adamı öldürmenin pazarlığı olmaz.</b> Tutuklamaya gelen kanun adamına, şerifin masasında ya da tutuklanınca teklif edersin; bedel resmî cezadan ucuzdur ve nüfuzun arttıkça düşer, ama onurun düşer ve kasabada söylenti birikir.`,
        Tr`Bazı kasabaların şerifi rüşvet almaz: ona teklif yapmak ayrı bir suçtur (barmen kimin rüşvet aldığını fısıldayabilir). Söylenti büyürse skandal çıkar: gazeteye düşersin, onurun ve ${BRIBE.taintYrs} yıl boyunca nüfuzun düşer, kasabaya dürüst bir şerif atanır. ${BRIBE.reformYear} yılında kurulan Islah Komisyonu'ndan sonra rüşvet pahalanır ve skandalda ceza kesilir.`,
        Tr`${INF_LV[PAYROLL.lv].n} olunca şerifin masasında <b>Şerifi Maaşa Bağla</b> seçeneği açılır: peşin ${PAYROLL.sign} günlük maaş, sonra her gün maaş. O kasabada hafif suçlara göz yumulur, orta suçların ödülü yarıya iner, eski ödülünle tanınmazsın, rüşvet yarı fiyatına ve neredeyse kesin kabul edilir. Maaş iki gün ödenmezse ya da kesersen küsen şerif konuşur; yeni gelen şerif rüşvet almıyorsa anlaşma biter.`,
        Tr`${INF_LV[2].n} olunca saloon, cantina ve kumarhanelerden <b>koruma</b> tutabilirsin (${INF_LV[2].n}: ${GUARD_MAX[2]}, ${INF_LV[3].n}: ${GUARD_MAX[3]}, ${INF_LV[4].n}: ${GUARD_MAX[4]}): peşin bedel ve günlük ücret; iki gün ödenmezse giderler. ${GUARD_TRAITS.sharp.n} uzaktan vurur, ${GUARD_TRAITS.brute.n} dayanıklıdır ve tanıkları korkutur, ${GUARD_TRAITS.loyal.n} asla kaçmaz, ${GUARD_TRAITS.cheap.n} olan canı yanınca kaçar.`,
        Tr`Korumalar peşinden gelir, binaya girince kapıda bekler; haydutlara, sana saldıran ödül avcılarına ve vahşi hayvanlara ateş eder, arada masum biri varsa ateş etmez. Kanuna kendiliğinden asla ateş etmezler: kanuna direnirsen yalnızca ${GUARD_TRAITS.loyal.n} olan yanında savaşır ve vurduğu kanun adamı senin suçun sayılır. Kanuna koşan tanığı susturmaya çalışırlar. Korumanın yanında ${g('context')} ile bir yeri tutmasını isteyebilir ya da işine son verebilirsin.`,
      ]) },
      { id: 'estate', ic: 'house', t: Tr('Malikane, Kulüp ve Özel Fayton'), b: () => li([
        Tr`Saint Clement Malikanesi ${fmtMoney(MANSION_PRICE)}: kapısından ya da tapu dairesinden satın alınır, ev gibi kullanılır (yatakta uyku ve kayıt, sandık, ocak, küvet).`,
        Tr`Hizmetçiler üst kattaki çalışma masasından tutulur; günlük ücret aşçı ${fmtMoney(SERVANTS.cook.wage)}, seyis ${fmtMoney(SERVANTS.groom.wage)}, uşak ${fmtMoney(SERVANTS.butler.wage)}. Ücretler önce bankadan ödenir; iki gün ücretini alamayan işi bırakır.`,
        Tr('Aşçı sabah 5 ile 11 arası günde bir kahvaltı hazırlar. Seyis bahçe kapısına getirdiğin atı tımarlar, besler ve dinlendirir. Uşak post, değerli eşya ve koleksiyonu sandığa kaldırır, faytonu kapıya getirtir.'),
        Tr`Kulüp üyeliği ${fmtMoney(CLUB_FEE)}; aranırken, maskeliyken ya da kirliyken içeri alınmazsın. Üst katta poker girişi ${fmtMoney(CLUB_ANTES[0] / 100)}-${fmtMoney(CLUB_ANTES[CLUB_ANTES.length - 1] / 100)}, bilardo bahsi ${fmtMoney(BILLIARD_BETS[0])}-${fmtMoney(BILLIARD_BETS[BILLIARD_BETS.length - 1])} (kazanan iki katını alır).`,
        Tr`Özel fayton ahırdan ${fmtMoney(CARRIAGE_PRICE)}, arabacının günlüğü ${fmtMoney(CARRIAGE_WAGE)}. Bin ve gideceğin yeri seç: yolu izle ya da ${g('confirm')} tuşunu basılı tutarak atla (zaman yine geçer). ${g('interact')} ile inersin. Biri saldırırsa ya da kanun görünürse arabacı durur.`,
      ]) },
      { id: 'aging', ic: 'hourglass', t: Tr('Yaşlanma'), b: () => li([
        Tr('Hayata 18 yaşında başlarsın; yaş sınırı yoktur, oyun ancak ölünce biter. Hedefin itibar sahibi ve zengin biri olmak.'),
        Tr('32 yaşından sonra en yüksek dayanıklılık her yıl %1,1 azalır (en çok %50); 50\'den sonra en yüksek can her yıl %1,2 azalır (en çok %35).'),
        Tr('42\'den sonra saçın ağarır, 60\'tan sonra yürüyüşün yılda %1,2 yavaşlar (en çok %25), 62\'den sonra her doğum gününde hastalanma ihtimali artar.'),
      ]) },
      { id: 'ach', ic: 'trophy', t: Tr('Başarımlar'), b: () => `<p>${Tr`Başarımlar sana kalıcı kazanımlar (perk) sağlar. Günlüğün Başarımlar sekmesine bak.`}</p>` },
      { id: 'controls', ic: 'pad', t: Tr('Kontroller'), b: () => UI.controlsTable() },
    ];
  },

  /* Rehber sekmesi: başta içindekiler (yeni konular işaretli), sonra konular. Açılınca "yeni"ler okunmuş sayılır. */
  html() {
    const H = G.hints || (G.hints = {}), T = this.topics(), isNew = t => !!H['new:' + t.id];
    const toc = T.map(t => `<a class="hb-toc-i${isNew(t) ? ' new' : ''}" data-hb="${t.id}">${Icons.glyph(t.ic, '#c9a45c')}${t.t}${isNew(t) ? `<em>${Tr('YENİ')}</em>` : ''}</a>`).join('');
    const body = T.map(t => `<section class="hb-sec" id="hb-${t.id}"><h3>${Icons.glyph(t.ic, '#c9a45c')}${t.t}${isNew(t) ? `<em class="hb-new">${Tr('YENİ')}</em>` : ''}</h3>${t.b()}</section>`).join('');
    for (const t of T) delete H['new:' + t.id];
    return `<div class="guide"><p><button class="st-btn" data-hbw>${Icons.glyph('book', 'currentColor')} ${Tr`Hoş Geldin Rehberini Aç`}</button></p>
      <div class="hb-toc">${toc}</div>${body}</div>`;
  },
  /* içindekilerden konuya kaydır; hoş geldin rehberi düğmesi (sayfanın güvenlik kuralı satır içi onclick'i çalıştırmaz) */
  bind(el) {
    $$('[data-hb]', el).forEach(a => (a.onclick = () => { const s = $('#hb-' + a.dataset.hb, el), sc = s && s.closest('.scroll'); if (s && sc) sc.scrollTop = s.offsetTop - sc.offsetTop - 6; }));
    $$('[data-hbw]', el).forEach(b => (b.onclick = () => UI.openWelcome()));
  },
};
