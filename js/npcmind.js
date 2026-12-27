'use strict';
/* ==========================================================
   FRONTIER'S END — NPC aklı (G nesnesine eklenir)
   Gezinme:  kasabada A* rotası (gövde genişliğiyle sadeleştirilmiş),
             takılınca yeniden rota, en yakın boş yere çıkıp devam,
             yine olmazsa hedefi bırakma; yürürken kalabalıkta
             birbirinden, oyuncudan, atlardan ve arabalardan kaçınma,
             karşılaşınca sağdan geçme, önü kapalıysa sırada bekleme.
   Algı:     dörtnala gelen atlıdan kaçıp söylenme, silah doğrultana
             ellerini kaldırma, ceset başında toplanma, yağmurda
             acele etme, yanından geçene dönüp bakma.
   Sohbet:   sakinler kendi aralarında birkaç satırlık sohbetler eder
             (yakındaysan baloncuklar görünür); konu mesleğe, saate,
             havaya ve kasabada olup bitenlere göre seçilir.
   Sataşma:  sakinler oyuncuya takılır: kir, sarhoşluk, yara, para,
             at, maske, ün, saat... Kısa süre içinde karşılık
             verilebilir; şakadan anlayan güler, huysuzu bozulur.
   ========================================================== */

/* ---------------- sakinlerin mizacı ---------------- */
const MOODS = {
  jolly:  { n: 'Şakacı', tease: 0.8, chat: 1.2, laugh: 0.8 },
  grumpy: { n: 'Huysuz', tease: 0.55, chat: 0.7, laugh: 0.15 },
  shy:    { n: 'Utangaç', tease: 0.1, chat: 0.6, laugh: 0.5 },
  gossip: { n: 'Dedikoducu', tease: 0.5, chat: 1.6, laugh: 0.5 },
  pious:  { n: 'Dindar', tease: 0.25, chat: 0.9, laugh: 0.35 },
  plain:  { n: 'Sakin', tease: 0.35, chat: 1, laugh: 0.45 },
};

/* ---------------- sakinlerin kendi aralarındaki sohbetleri ----------------
   Her sohbet sırayla konuşulan satırlardır (A, B, A, B...). {ad}: oyuncunun adı,
   {x}: kasabadan bir sakinin adı, {k}: kasabanın adı. */
// Oyuncunun kısa sorusu ve kasabalının cevabı birlikte seçilir.
const SMALL_TALK = {
  any: [
    ["Ne düşünüyorsun öyle?", "Evde ocağı söndürdüm mü, onu."],
    ["Buralardan hiç ayrıldın mı?", "Bir kere. Daha yoldayken evi özledim."],
    ["Bu aralar neyle uğraşıyorsun?", "Bir masa yapıyorum. Dört ayağı da başka boyda."],
    ["Bir mektup bekliyordun sanki?", "Geldi. İçinden bir tutam saç çıktı. Yeğenimin ilk saçı."],
    ["Bir günlüğüne işin olmasa ne yapardın?", "Sabaha kadar balık tutardım. Sonra da öğlene kadar uyurdum."],
  ],
  kid: [
    ["Ne saklıyorsun orada?", "Bir düğme. Belki altındır."],
    ["En hızlı kim koşuyor burada?", "Ben. Yokuş aşağı olursa."],
    ["Büyüyünce ne olacaksın?", "Treni süreceğim. Sen binersen para almam."],
  ],
  friend: [
    ["Nasıl gidiyor, dostum?", "İyi de ortalıkta pek görünmüyorsun. Bir akşam uğra."],
    ["Beni görünce niye güldün?", "Geçen anlattığın hikâye geldi aklıma."],
  ],
  busy: [
    ["İki dakika vaktin var mı?", "Keşke. Bugün kendi işime bile yetişemiyorum."],
    ["Yardım lazım mı?", "Sağ ol. Şu an tek lazım olan biraz vakit."],
  ],
  rain: [
    ["Sence diner mi?", "Şu bulutlar geçsin de öyle sor."],
    ["Islanmadın mı?", "Çizmelerimi çıkarırsam içinden balık çıkar."],
  ],
  night: [
    ["Gece hep böyle sessiz mi?", "Birazdan köpekler başlar. Biri havladı mı hepsi uyanır."],
    ["Sen de mi uyuyamadın?", "Bir türlü. Sabah olunca da gözümü açamıyorum."],
  ],
  grumpy: [
    ["Sıkıntı mı var?", "Vardı. Şimdi iki oldu."],
  ],
  shy: [
    ["Bir şey mi diyecektin?", "Yok, şey… Şapkan güzelmiş."],
  ],
  gossip: [
    ["Kasabada ne haber?", "Bana anlatılanı söylersem bir daha kimse bana bir şey anlatmaz."],
  ],
  jolly: [
    ["Neye gülüyorsun?", "Bir saattir şapkamı arıyorum. Başımdaymış."],
  ],
  pious: [
    ["Bugünün nasıl geçti?", "Şükür, sofraya bir tabak daha koyacak kadar kazandım."],
  ],
  keeper: [
    ["Satışlar nasıl?", "Sabahtan beri üç kişi fiyat sordu. Üçü de aynı adamdı."],
  ],
  employee: [
    ["Burada çalışmak nasıl?", "İlk hafta her şeyi ben sordum. Şimdi herkes bana soruyor."],
  ],
  miner: [
    ["İşe alıştın mı?", "Karanlığa alıştım. Çıkınca güneş gözümü alıyor."],
  ],
  elder: [
    ["En çok neyi özlüyorsun?", "Eskiden pazarları müzik olurdu. Evden bile duyardık."],
  ],
};

const TALKS = {
  jolly: [
    ["Sana bir fıkra anlatayım mı?", "Şu katırlı olanıysa hayır.", "Peki. İki at varmış…"],
  ],
  grumpy: [
    ["O tıkırtıyı keser misin?", "Ayağımı mı diyorsun?", "İkisini birden."],
  ],
  gossip: [
    ["{x} bir bavulla çıktı evden.", "Eee?", "Boş bavulla geri döndü.", "Belki bavulu ödünç almıştır."],
  ],
  farmhand: [
    ["Çit yine açılmış.", "Hangisi kaçtı?", "Hiçbiri. Bu kez içeri girmişler."],
    ["Ellerin niye mor?", "Dut topladım.", "Bana kaldı mı?", "Gömleğimde biraz var."],
  ],
  employee: [
    ["Yarın benim yerime bakar mısın?", "Sabah mı, akşam mı?", "Sabah. Öğlene dönerim."],
    ["İş nasıl gidiyor?", "Patron bakarken iyi.", "Bakmazken?", "Daha iyi."],
  ],
  keeper: [
    ["Veresiye defterinde adım var mı?", "Hangi sayfayı açayım?", "O kadar mı oldu?"],
    ["Dükkâna küçük para lazım.", "Bende bozukluk var. Sayalım mı?"],
  ],
  midday: [
    ["Öğlen paydosu ne zaman?", "Sen yemeğini yemedin mi?", "O kahvaltıydı."],
    ["Biraz gölgede oturalım mı?", "Olur. Şurada esiyor biraz."],
  ],
  any: [
    ["Benden aldığın merdiven duruyor mu?", "Dün kapına bıraktım.", "O bizim eski ev."],
    ["Mektubu yolladın mı?", "Üç kere yazdım.", "Ee?", "Üçü de cebimde."],
    ["Bizim ufaklık ilk parasını kazandı.", "Ne aldı kendine?", "Anasına tarak almış."],
    ["Geçen gün seni arabada gördüm sandım.", "El sallayan sen miydin?", "Gördün de niye dönüp bakmadın?", "Dizgin elimden kaymıştı."],
    ["O köpek senin mi artık?", "Hayır. Niye?", "İkiniz de aynı kapının önünde bekliyorsunuz."],
    ["Şu ezginin devamını biliyor musun?", "Bir daha çalsana.", "Islıkla olmuyor. Dur, baştan alayım."],
    ["Sana bir tabak ayırdık.", "Yok, evde yerim.", "Geçen sefer de öyle dedin. Gel hadi."],
    ["Geçen hafta burada bir ayna sattım.", "Pişman mı oldun?", "İçine bir fotoğraf sıkıştırmıştım."],
    ['Bu sabah horoz bile geç kalktı.', 'Horoz değil o, ihtiyar {x}\'in eşeği.', 'Hangisi olursa, ikisi de benden çok çalışıyor.'],
    ['Kahve on sente çıkmış, duydun mu?', 'Duydum. Tüccar bizi soyuyor.', 'Yakında suyu da parayla satarlar.', 'Kuyu bizim, bırak satsınlar!'],
    ['Gece çakallar yine uludu.', 'Tavukları içeri aldım ama biri eksik.', 'Çakal mı, {x} mi, belli değil.'],
    ['{x} yine borç istedi benden.', 'Verdin mi?', 'Verdim. Geri gelmeyecek, biliyorum.', 'İyi kalpli olmak pahalı iş.'],
    ['Posta arabası yine gecikti.', 'Yolda haydut var diyorlar.', 'Ya da sürücü yine saloonda uyuyakaldı.'],
    ['Madende yeni damar bulmuşlar.', 'Bize bir faydası dokunur mu?', 'Fiyatlar artar, o kadar.'],
    ['Karım yine turta yaptı.', 'Elmalı mı?', 'Tuzlu. Şekeri bitmiş, tuzla idare etmiş.', 'Allah sabır versin.'],
    ['Berber dün kulağımı az kalsın kesiyordu.', 'Ona güvenme, gözü görmüyor.', 'Şimdi mi söylüyorsun?'],
    ['Dün gece bir yıldız kaydı.', 'Dilek tuttun mu?', 'Yağmur diledim.', 'Keşke biraz da para dileseydin.'],
    ['Tren düdüğünü duyunca hâlâ irkiliyorum.', 'Ben de. İnsan alışmıyor.', 'Çocuklar bayılıyor ama.'],
  ],
  // kasabanın gelişimi (js/develop.js): son bir yılda büyüdüyse ya da gerilediyse
  grow: [
    ['Şu {k} büyüyor, fark ettin mi?', 'Yeni yüzler geliyor her hafta.', 'Eskiden herkesi tanırdım. Şimdi selam vermeye korkuyorum.'],
    ['Şu yeni dükkânı gördün mü?', 'Gördüm. {k} eskisi gibi değil artık.', 'Kiralar da artar şimdi, bak görürsün.'],
    ['Gazete {k} için iyi şeyler yazıyor.', 'Okudum. Ben de dükkânı büyütmeyi düşünüyorum.', 'Acele etme, önce bir bakalım.'],
  ],
  decline: [
    ['Komşular da toplanıp gitti.', 'Bizim sokakta üç ev boş kaldı.', 'Bu gidişle kasabada kimse kalmayacak.'],
    ['Bir dükkân daha kepenk indirmiş.', 'İş yok ki, ne yapsınlar?', 'Ben de gitmeyi düşünüyorum.'],
    ['{k} eskiden ne canlıydı...', 'Eskiden, eskiden. Şimdi rüzgârdan başka ses yok.', 'Gidecek bir yerim olsa ben de giderdim.'],
  ],
  morning: [
    ["Ekmek daha sıcak. Kopar bir parça.", "Eline sağlık. Kaçta kalktın sen?", "Daha yatmadım ki."],
    ["Yüzüne ne oldu?", "Karanlıkta tıraş oldum.", "Yarın güneşi bekle."],
    ['Günaydın! Erkencisin.', 'Uyku tutmadı. Sen?', 'Karım horluyor, ben de kaçtım.'],
    ['Kahve içtin mi?', 'Daha değil. Konuşmaya da hazır değilim.', 'Anlaşıldı, sonra görüşürüz.'],
  ],
  evening: [
    ["Eve kadar beraber yürüyelim mi?", "Benim yolum uzun.", "Olsun. Acelem yok."],
    ["Bu akşam da mı çalışacaksın?", "Bir saat daha. Lambayı sen bırak."],
    ['İş bitti, saloona mı?', 'Bir tek atarız, eve erken dönerim.', 'Hep böyle dersin.', 'Bu sefer ciddiyim!'],
    ['Güneş batarken buralar ne güzel oluyor.', 'Toz bile altın gibi parlıyor.', 'Şair olmuşsun maşallah.'],
  ],
  night: [
    ["Sesi sen de duydun mu?", "Duydum. Şu gevşek kepenk.", "Sabaha ilk iş onu sökeceğim."],
    ["Uykun mu kaçtı?", "Ev çok sessiz geliyor artık.", "Biraz yürüyelim o zaman."],
    ['Bu saatte sokakta ne işin var?', 'Senin ne işin var?', 'Uykum kaçtı.', 'Benimki de. Hadi evlerimize.'],
  ],
  rain: [
    ["Çamaşırları topladın mı?", "Ben sen topladın sandım.", "Bir daha yıkandılar işte."],
    ["Dam hâlâ akıyor mu?", "Hayır. Şimdi öteki oda akıyor."],
    ['Bu yağmur hiç durmayacak.', 'Tarlalara iyi gelir.', 'Benim çatıma iyi gelmiyor ama.'],
    ['Sırılsıklam oldum!', 'Saloonda bir viski ısıtır.', 'Sen her şeye viski dersin.'],
  ],
  hot: [
    ['Kavruluyoruz!', 'Kuyu da azaldı bu sıcakta.', 'Gölgede yumurta pişer.', 'Yumurta nerede ki pişsin?'],
  ],
  cold: [
    ['Ayaz kemiklerime işliyor.', 'Odun stoğunu doldur, kış uzun.', 'Doldurdum ama yarısını komşu aldı.'],
  ],
  sunday: [
    ['Pederin vaazı bugün uzun sürdü.', 'Ben ikinci yarısında uyudum.', 'Horlaman duyuldu, haberin olsun.'],
  ],
  // meslek çiftleri ya da tek meslek
  laborer: [
    ["Avucunu aç bakayım.", "Kıymık girmiş.", "Ver, ışığa tutayım."],
    ["Bu işi iki kişi bitiremeyiz.", "Birini daha çağırayım mı?", "Yok, sen de bırak. Sabah bakarız."],
    ['Bu sandıklar kurşun gibi.', 'İçinde ne var ki?', 'Sorma. Ben sadece taşırım.', 'Sırtın da sorar ama.'],
    ['Patron yine maaşı geciktirdi.', 'Söylesene bir şey.', 'Söyledim, sandık sayısını artırdı.'],
  ],
  elder: [
    ["Burada eskiden ne vardı?", "Bir armut ağacı. Şu boyda.", "O kadar küçük mü?", "Ben o kadardım."],
    ['Benim gençliğimde bu sokakta tek bir çadır vardı.', 'Biliyorum, yüz kere anlattın.', 'Yüz birinci kez anlatırım o zaman!'],
    ['Dizlerim yağmuru bir gün önceden bilir.', 'Bugün ne diyor?', 'Bugün sadece ağrıyor.'],
  ],
  kid: [
    ["Taşımı gördün mü?", "Yerde bin tane var.", "Benimki dümdüz. Suda beş kere sekiyor."],
    ["O çizdiğin ben miyim?", "Hayır, at.", "Peki ben neredeyim?", "Daha şapkanı çiziyorum."],
    ['Ebe sensin!', 'Değilim, dokunmadın!', 'Dokundum!', 'Annemin yanında söyle bakalım!'],
    ['Büyüyünce şerif olacağım.', 'Ben de haydut olacağım, beni yakalarsın.', 'Olmaz, sen benim yardımcım olacaksın.'],
    ['Şu yabancının atını gördün mü?', 'Gördüm! Benim de öyle bir atım olacak.', 'Önce eşekten başla.'],
  ],
  miner: [
    ["Botları kapıda çıkar dedim.", "Çıkardım ya.", "O zaman evin içindeki kömür kimin?"],
    ['Galeride su bastı yine.', 'Kürekle mi boşalttınız?', 'Şapkayla. Şapkamı da kaybettim.'],
  ],
  drifter: [
    ["Buradan sonra nereye?", "Dün sorsan bilirdim.", "Bugün ne değişti?", "Burayı sevdim."],
    ['Bir kadeh ısmarlar mısın?', 'Paran yok mu?', 'Param olsa sana sorar mıydım?'],
  ],
  // oyuncu hakkında (kasabadaki ününe göre)
  good: [
    ['{ad} denen yabancıyı gördün mü?', 'Gördüm. Geçen gün yaşlı bir kadına yardım etmiş.', 'Böylesi az kaldı buralarda.'],
    ['{ad} kasabaya uğur getirdi.', 'Keşke hep burada kalsa.', 'Kalırsa bir kızımı veririm.', 'Hangisini? Hepsi evli!'],
  ],
  bad: [
    ['Şu gelen... {ad} değil mi?', 'Göz göze gelme, yürü git.', 'Şerife haber versek mi?', 'Şerif de ondan korkuyor.'],
    ['{ad} yine kasabada.', 'Kilitleri kontrol ettin mi?', 'İki kere.'],
  ],
  // kasabada olup bitenler (G.townNews)
  gunfire: [
    ['Silah seslerini duydun mu?', 'Duymaz mıyım, masanın altına girdim.', 'Ben de. Kedi de benimle geldi.'],
    ['Az önceki patırtı neydi öyle?', 'Biri birini vurmuş galiba.', 'Bu kasaba eskiden sakindi.'],
  ],
  death: [
    ['Sokakta ölü biri var, gördün mü?', 'Bakamadım bile. Zavallı.', 'Kimse de kaldırmıyor.'],
    ['{x} diyorlar, vurulmuş.', 'Hayır, yanlış duymuşsun... değil mi?', 'Keşke yanlış duysaydım.'],
  ],
  gallop: [
    ['Az kalsın biri beni atla ezecekti!', 'Kim?', 'Bilmem, tozdan göremedim.'],
  ],
};

/* ---------------- oyuncuya sataşmalar ---------------- */
const TEASE = {
  dirty: ['Pöh! Bu koku da ne? Hamam şurada dostum.', 'Rüzgâr senden yana esiyor, haberin olsun!', 'Domuz ahırından mı çıktın?'],
  drunk: ['Dümdüz yürü bakalım, hadi!', 'Yol bir tane, sen üç tane görüyorsun galiba.', 'Saloonu boşaltmışsın maşallah!'],
  hurt: ['Vay, seni kim bu hale getirdi?', 'Doktora git, kan kaybediyorsun!', 'Kurt mu yedi, kurşun mu?'],
  rich: ['Keseyi iyi doldurmuşsun, bir içki ısmarlasana!', 'Paranın sesi buradan duyuluyor.', 'Zengin olunca bizi unutma!'],
  poor: ['Cebinde akrep mi var? Hiç harcamıyorsun.', 'Beş parasız mısın yine?'],
  gallop: ['Yavaş be! Burası kasaba!', 'Atını yavaşlat, çocuklar var!', 'Toz yuttum, sağ ol!'],
  horse: ['Güzel at! Satar mısın?', 'Atın senden daha bakımlı.', 'O at seni taşıyor mu, sen mi onu?'],
  masked: ['Maskeli... Hayırdır inşallah.', 'Bandanan kaymış, yüzünü gördüm!'],
  wanted: ['Sen o afişteki değil misin?', 'Şerif seni arıyor, bilmiyor musun?'],
  famous: ['Şerif bile senden bahsediyor, aferin.', 'Bizim kahramanımız geldi!', 'İmza verir misin? Şaka şaka!'],
  feared: ['Yolundan çekiliyorum, tamam.', 'Bir şey demedim ben, yürü git.'],
  night: ['Bu saatte sokakta ne arıyorsun?', 'Gece kuşu musun sen?'],
  rain: ['Şemsiye alsana, sırılsıklamsın!', 'Yağmurda ıslanmayı seviyorsun galiba.'],
  hot: ['Şapkan olmasa kafan pişerdi!', 'Bu sıcakta palto mu giyilir?'],
  cold: ['Titriyorsun, bir şeyler giy!', 'Burnun kıpkırmızı olmuş!'],
  armed: ['Silahını kılıfında tut, burası kasaba.', 'Nişan alma bana, huylanıyorum!'],
  carry: ['Aman Tanrım! Omzundaki ne öyle?!', 'Onu nereye götürüyorsun?!'],
  again: ['Yine mi sen? Bugün kaçıncı kez görüyorum.', 'Sen bu sokakta mı yaşıyorsun?'],
  friend: ['Selam {ad}! Nerelerdesin?', '{ad}! Dün seni saloonda gördüm, iyi dans ediyordun!', 'Hey {ad}, bir gün bana da nişan atmayı öğret!'],
  kid: ['Kovboy! Nişan göster!', 'Atına binebilir miyim?', 'Kaç haydut yakaladın?', 'Şapkan çok havalı!'],
  elder: ['Genç, şapkanı düzelt, yakışıklı görün.', 'Bizim zamanımızda böyle gezilmezdi.', 'Otur biraz, sana eski günleri anlatayım.'],
  drifter: ['Bir kadeh ısmarla, sana bir sır vereyim.', 'Hey dostum, bozukluğun var mı?'],
  generic: ['Selam yabancı! {k} nasıl buldun?', 'Buralarda yenisin galiba.', 'İyi günler! Havaya bak, ne güzel.'],
  poker: ['Geçen poker masasında seni gördüm, yüzün kireç gibiydi!', 'Kartlarda şansın yaver gidiyor mu?'],
  snubbed: ['Selamımı almayan sen değil miydin?', 'Bugün selam verecek misin, yoksa yine mi yok?', 'Hıh, selam vermeyi öğrendin mi bari?'],
};
/* Karşılık: oyuncunun cevabı ve sakinin tepkisi */
const RETORT = {
  me: ['Sen de pek parlamıyorsun dostum!', 'Laf çok, iş yok!', 'Ağzına bir şeker at, tatlansın.', 'Seninle sonra hesaplaşırız, ha ha!', 'Beni kıskanıyorsun, belli.'],
  laugh: ['Ha ha! İyi cevaptı!', 'Hah! Sen iyisin, sevdim seni.', 'Tamam, bu turu sen kazandın!', 'Ha! Diline sağlık.'],
  sour: ['Hıh. Şakadan anlamıyorsun.', 'Kendini komik mi sanıyorsun?', 'Seninle konuşan da kabahat.'],
};
/* Olaylara anlık tepkiler */
const REACT = {
  gallopDodge: ['Hey! Dikkat et!', 'Az kalsın eziyordun!', 'Deli misin sen?!'],
  handsUp: ['Tamam! Tamam! Ateş etme!', 'Hey! İndir şunu!', 'Param yok, yemin ederim!'],
  fire: ['Yangın var!', 'Kova bulun, çabuk!', 'Rüzgâr büyütmese bari.', 'İçeride kimse kalmasın!', 'Geri durun, çatı inecek!'],
  corpse: ['Aman Tanrım!', 'Biri şerifi çağırsın!', 'Bakamıyorum...', 'Kim yaptı bunu?'],
  rainHurry: ['Of, yine yağmur!', 'Şapkam ıslanacak!'],
  bump: ['Önüne bak!', 'Pardon!', 'Dikkat!', 'Yavaş!'],
  // gezinmenin sesli düşünmesi (NpcNav.navThink): yolu kesen, çıkmaz yer, vazgeçme, attan inme
  navHorse: ['Şu at da tam yolun ortasında.', 'Kimin atı bu? Yolu kapatmış.', 'Çekil bakalım, koca hayvan.'],
  navWagon: ['Araba yolu kesmiş, dolanayım.', 'Bu arabayı buraya kim bıraktı?'],
  navPlayer: ['Müsaade eder misin?', 'Bir izin ver de geçeyim.', 'Yolumu kesiyorsun, dostum.'],
  navNpc: ['Pardon, geçebilir miyim?', 'Biraz yol açar mısın?'],
  navStuck: ['Buradan geçilmiyor.', 'Öbür taraftan dolanayım.', 'Hmm, burası çıkmaz.'],
  navGiveUp: ['Neyse, sonra bakarım.', 'Boş ver, başka zaman.'],
  navLocked: ['Kilitli.', 'Kapı kapalı, olmadı.', 'Kimse yok galiba.'],
  navAlight: ['Atla buradan geçilmez, yürüyeceğim.', 'Atı burada bırakıyorum!'],
  laughAlone: ['Ha ha ha!', 'Hah!', 'Hıh hıh.'],
};

/* ================== gezinme ================== */
/* ---------------- Kasaba dışında yol bulma ----------------
   Kasaba ızgarasının dışında (ova, kanyon, orman, kamp çevresi) karo ölçeğinde A*. Karoların yürünebilirliği 32×32
   karoluk parçalar hâlinde bir kez hesaplanıp saklanır; dünya değişince (bina, arsa, ev, petrol kuyusu, göçebe çadırı)
   World.pathVer artar ve saklananlar atılır. Arama penceresi başlangıç ile hedefin çevresiyle sınırlıdır. Hedef
   pencereden uzaksa ya da ulaşılamıyorsa (nehrin öbür yakası, uçurumun tepesi, kapalı bina) hedefe en yakın noktaya
   giden rota döner (route.partial). Kare başına süre bütçesi kasabadaki yol bulmayla ortaktır (TownPath.busy). */
const WildPath = {
  CH: 32,                 // parça kenarı (karo)
  R: [4.6, 7.5],          // gövde yarıçapı: 0 yaya, 1 atlı (at geniş döner, dar geçitten geçmez)
  MAX: 96, PAD: 14,       // arama penceresi en çok MAX×MAX karo; başlangıç ve hedefin çevresinde PAD karo pay
  CAP: 9000,              // arama adımı sınırı
  chunks: [new Map(), new Map()], cache: new Map(), ver: -1, w: null,
  cls(r) { return r > 5.5 ? 1 : 0; },
  fresh() {
    const W = G.world;
    if (this.w !== W || this.ver !== W.pathVer) { this.w = W; this.ver = W.pathVer; this.chunks[0].clear(); this.chunks[1].clear(); this.cache.clear(); }
  },
  /* karo (tx, ty) c sınıfı gövdeyle yürünebilir mi: 1 evet, 0 hayır */
  passAt(tx, ty, c) {
    if (tx < 0 || ty < 0 || tx >= WW || ty >= WH) return 0;
    const M = this.chunks[c], key = (ty >> 5) * 4096 + (tx >> 5);
    let ch = M.get(key);
    if (!ch) { ch = this.fill(tx >> 5, ty >> 5, c); M.set(key, ch); if (M.size > 900) M.delete(M.keys().next().value); }
    return ch[(ty & 31) * 32 + (tx & 31)];
  },
  fill(cx, cy, c) {
    const W = G.world, r = this.R[c], out = new Uint8Array(1024);
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
      const tx = cx * 32 + x, ty = cy * 32 + y;
      if (tx >= WW || ty >= WH) continue;
      const px = tx * TS + 8, py = ty * TS + 8;
      out[y * 32 + x] = !W.blocked(px, py, r) && !W.indoorPx(px, py) && !W.isWaterPx(px, py) ? 1 : 0;
    }
    return out;
  },
  /* px koordinatlarında nokta listesi (son nokta hedef ya da ona en yakın yer) ya da null. */
  find(ax, ay, bx, by, r = 4.2, avoid = null) {
    const t0 = performance.now(), res = this.route(ax, ay, bx, by, r, avoid);
    if (TownPath.spentF !== G.fno) { TownPath.spentF = G.fno; TownPath.spent = 0; }
    TownPath.spent += performance.now() - t0;
    return res;
  },
  /* avoid: kaçınılacak noktalar ([{x, y, r}], TownPath.masked gibi): varken önbellek kullanılmaz */
  route(ax, ay, bx, by, r, avoid) {
    this.fresh();
    const c = this.cls(r), rr = this.R[c];
    if (TownPath.walkable([ax, ay], [bx, by], rr, avoid)) return [[bx, by]];   // düz yol açık: arama yok
    const sx = ax >> 4, sy = ay >> 4;
    let ex = bx >> 4, ey = by >> 4, far = false;
    const span = Math.max(Math.abs(ex - sx), Math.abs(ey - sy)), lim = this.MAX - 2 * this.PAD;
    if (span > lim) { const k = lim / span; ex = sx + Math.round((ex - sx) * k); ey = sy + Math.round((ey - sy) * k); far = true; }
    const key = c + ':' + sx + ',' + sy + '>' + ex + ',' + ey, hit = avoid ? null : this.cache.get(key);
    let raw, partial;
    if (hit && G.t - hit.t < 3) { raw = hit.raw; partial = hit.partial; }
    else {
      const x0 = Math.max(0, Math.min(sx, ex) - this.PAD), y0 = Math.max(0, Math.min(sy, ey) - this.PAD);
      const x1 = Math.min(WW - 1, Math.max(sx, ex) + this.PAD), y1 = Math.min(WH - 1, Math.max(sy, ey) + this.PAD);
      const w = x1 - x0 + 1, h = y1 - y0 + 1, g = this.grid(w, h);
      g.x0 = x0; g.y0 = y0; g.w = w; g.h = h;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) g.pass[y * w + x] = this.passAt(x0 + x, y0 + y, c);
      if (avoid) TownPath.maskInto(g.pass, x0, y0, w, h, avoid, rr);
      const s = TownPath.near(g, sx - x0, sy - y0), e = TownPath.near(g, ex - x0, ey - y0) || TownPath.near(g, ex - x0, ey - y0);
      if (!s) { raw = null; partial = false; }
      else {
        const res = this.astar(g, s, e || [clamp(ex - x0, 0, w - 1), clamp(ey - y0, 0, h - 1)], !e);
        raw = res ? res.pts : null; partial = !!(res && res.partial);
      }
      if (!avoid) { this.cache.set(key, { t: G.t, raw, partial }); if (this.cache.size > 300) this.cache.delete(this.cache.keys().next().value); }
    }
    if (!raw || !raw.length) return null;
    partial = partial || far;
    const out = TownPath.simplify([[ax, ay], ...raw, ...(partial ? [] : [[bx, by]])], rr, avoid);
    out.partial = partial;
    return out;
  },
  /* Arama dizileri bir kez en büyük pencere boyunda ayrılır (her aramada yeniden ayrılmaz) */
  grid(w, h) {
    const N = this.MAX * this.MAX;
    if (!this._g) this._g = { pass: new Uint8Array(N), gs: new Float32Array(N), came: new Int32Array(N), seen: new Uint32Array(N), shut: new Uint32Array(N), id: 0, hn: new Int32Array(4096), hk: new Float64Array(4096) };
    return this._g;
  },
  /* A* (sekiz yön, köşeden kesmez). Hedefe varılamazsa (noGoal ya da yol yok) hedefe en yakın keşfedilen karoya giden
     yol döner (partial). Pencere boyutları g.w × g.h; diziler MAX×MAX ayrılmıştır. */
  astar(g, s, e, noGoal) {
    const W = g.w, H = g.h, si = s[1] * W + s[0], ei = noGoal ? -1 : e[1] * W + e[0], pass = g.pass;
    if (++g.id > 4e9) { g.id = 1; g.seen.fill(0); g.shut.fill(0); }
    const id = g.id, gs = g.gs, came = g.came, seen = g.seen, shut = g.shut;
    let hn = g.hn, hk = g.hk, hl = 0;
    const push = (n, k) => {
      if (hl === hn.length) { const a = new Int32Array(hl * 2), b = new Float64Array(hl * 2); a.set(hn); b.set(hk); hn = g.hn = a; hk = g.hk = b; }
      let i = hl++;
      while (i > 0) { const p = (i - 1) >> 1; if (hk[p] <= k) break; hn[i] = hn[p]; hk[i] = hk[p]; i = p; }
      hn[i] = n; hk[i] = k;
    };
    const pop = () => {
      const top = hn[0];
      if (--hl > 0) {
        const n = hn[hl], k = hk[hl]; let i = 0;
        for (;;) { let c = 2 * i + 1; if (c >= hl) break; if (c + 1 < hl && hk[c + 1] < hk[c]) c++; if (hk[c] >= k) break; hn[i] = hn[c]; hk[i] = hk[c]; i = c; }
        hn[i] = n; hk[i] = k;
      }
      return top;
    };
    const hf = (i) => { const dx = Math.abs(i % W - e[0]), dy = Math.abs(((i / W) | 0) - e[1]); return Math.max(dx, dy) + 0.41 * Math.min(dx, dy); };
    seen[si] = id; gs[si] = 0; came[si] = -1; push(si, hf(si));
    let found = false, iter = 0, best = si, bestH = hf(si);
    while (hl && iter++ < this.CAP) {
      const cur = pop();
      if (cur === ei) { found = true; break; }
      if (shut[cur] === id) continue; shut[cur] = id;
      const hc = hf(cur); if (hc < bestH) { bestH = hc; best = cur; }
      const cx = cur % W, cy = (cur / W) | 0, gc = gs[cur];
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = cx + dx, ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const ni = ny * W + nx;
        if (!pass[ni] || shut[ni] === id) continue;
        if (dx && dy && (!pass[cy * W + nx] || !pass[ny * W + cx])) continue;   // köşeden kesme
        // kaya ve ağaç dibinden geçmek biraz pahalı: rota açık zeminden gider
        const wall = (nx > 0 && !pass[ni - 1]) || (nx < W - 1 && !pass[ni + 1]) || (ny > 0 && !pass[ni - W]) || (ny < H - 1 && !pass[ni + W]);
        const ng = gc + (dx && dy ? 1.41 : 1) + (wall ? 0.3 : 0);
        if (seen[ni] !== id || ng < gs[ni]) { seen[ni] = id; gs[ni] = ng; came[ni] = cur; push(ni, ng + hf(ni)); }
      }
    }
    const end = found ? ei : best;
    if (end === si) return found ? { pts: [], partial: false } : null;
    const pts = [];
    for (let i = end; i !== -1; i = came[i]) pts.push([(g.x0 + i % W) * TS + 8, (g.y0 + ((i / W) | 0)) * TS + 8]);
    pts.reverse();
    return { pts, partial: !found };
  },
};

const INT_PASS = [[3.8, true], [2.5, true], [2.5, false]];   // bina içi yol: gövde payı ve kenar denetimi (sırayla denenir)
const AVOID = { steer: 0, slow: 1, wait: false, who: null };   // avoidSteer'in sonucu (her çağrıda aynı nesne); who: önünü kesen
const NpcNav = {
  /* e'yi (x, y) hedefine yürüt. 'arrived' | 'moving' | 'fail' döner. */
  navStep(e, x, y, dt, sp, opt) {
    let N = e.nav;
    if (!N || Math.abs(N.tx - x) > 18 || Math.abs(N.ty - y) > 18) N = e.nav = { tx: x, ty: y, route: null, ri: 0, fails: 0, stuckT: 0, block: null };
    const W = this.world, mt = !!e.mounted;
    if (!N.route) {
      // bu karede yol bulmaya bütçe kadar zaman harcandıysa rota sonraki kareye kalır (en çok 8 kare bekler)
      if (TownPath.busy() && (N.wait = (N.wait || 0) + 1) <= 8) return 'moving';
      N.wait = 0;
      const t = W.townAt(e.x, e.y, 10) || W.townAt(x, y, 10);
      // opt.enter (binaya kaçan oyuncuyu kovalayan, dükkâna giren sakin): hedef başka bir binanın içindeyse rota önce kapının
      // önüne gider, kapıdan girer, içeride eşyaların arasından (interiorRoute: tezgâhın, masaların çevresinden) hedefe.
      // Aynı binanın içindeyse yalnızca iç rota; binanın içinden dışarı çıkarken önce içeriden kapıya, kapıdan dışarı
      const B = W.buildingAtPx(e.x, e.y), TBx = W.buildingAtPx(x, y), TB = opt && opt.enter ? TBx : null, into = !!(TB && TB.door && TB !== B);
      if (B && TBx === B) { N.route = this.interiorRoute(B, e.x, e.y, x, y); N.ri = 0; N.partial = false; }
      else {
        const out = !!(B && B.door), sx = out ? B.door.x : e.x, sy = out ? B.door.y + 8 : e.y;
        const gx = into ? TB.door.x : x, gy = into ? TB.door.y + 8 : y;
        // kasabada kasaba ızgarası; dışarıda (ya da ızgara yol bulamazsa) kaya, ağaç ve uçurumların etrafından karo yolu.
        // Atlının rotası atın gövdesiyle (dar aralıktan geçmez). Takılınca öğrenilen engeller (N.block: sıkıştığı yer,
        // yolu kesen duran at, araba ya da kişi) rotada aşılmaz; onlarla yol çıkmazsa engelsiz denenir
        const rr = mt ? WildPath.R[1] : 4.2, AV = this.propAvoid(this.blockLive(N), sx, sy, gx, gy);
        let R = t ? TownPath.find(t, sx, sy, gx, gy, rr, AV) : null;
        if (!R && t && AV) R = TownPath.find(t, sx, sy, gx, gy, rr);
        if (!R) R = WildPath.find(sx, sy, gx, gy, rr, AV);
        if (!R && AV) R = WildPath.find(sx, sy, gx, gy, rr);
        N.partial = !!(R && R.partial);
        N.route = this.bendRoute(e, R || [[gx, gy]]); N.ri = 0;
        // kapısı kapalı (kilitli, kapanmış) yapının içindeki hedef: kapıya kadar gider, kapıyı yoklar; orada vazgeçer ('fail',
        // çağıran başka plan seçer). Kapıya dayanıp içeri girmeye çalışmaz
        if (into && !this.doorOpen(TB)) N.locked = true;
        else if (into) N.route.push([TB.door.x, TB.door.y - 10], ...this.interiorRoute(TB, TB.door.x, TB.door.y - 10, x, y));
        if (out) N.route.unshift(...this.interiorRoute(B, e.x, e.y, B.door.x, B.door.y - 10), [B.door.x, B.door.y + 8]);
      }
      this.navSuf(N);
    }
    const wp = N.route[N.ri], last = N.ri >= N.route.length - 1;
    const d2 = dist2(e.x, e.y, wp[0], wp[1]), d = Math.sqrt(d2);
    // köşeyi yuvarla: ara noktaya yaklaşınca, bir sonrakine düz yol varsa erkenden ona dön
    const nx = N.route[N.ri + 1];
    const cr = mt ? 7 : e.r + 0.5;   // gövde payı: atlı geniş
    // atlı geniş döner (at yerinde dönemez): ara noktaya daha uzaktan varmış sayılır, dönüşe erken girer; yoksa noktanın
    // çevresinde dönüp durur
    const early = !last && d < (mt ? 28 : 15) && nx && (N.peek === N.ri || (N.peek = N.ri, N.peekOk = TownPath.walkable([e.x, e.y], nx, cr))) && N.peekOk;
    const nr = last ? (opt && opt.near ? opt.near : 5) : 8, ar = mt ? Math.max(nr, last ? 12 : 16) : nr;
    if (d2 < ar * ar || early) {
      N.ri++; N.best = Infinity; N.noProg = 0;
      if (N.ri >= N.route.length) return this.navDone(e, N);
      return 'moving';
    }
    // kalabalıktan kaçarken rotadan saptıysa ve önündeki ara noktaya düz yol kalmadıysa yeniden rota
    if ((N.losT = (N.losT || 0) - dt) <= 0) {
      N.losT = 0.6;
      // bina içinde (ve kapıda) kasaba ızgarası geçmez: yalnızca engellere bakılır
      const inW = W.indoorPx(e.x, e.y) || W.indoorPx(wp[0], wp[1]);
      if (N.route.length > 1 && !(inW ? this.segFree([e.x, e.y], wp, cr) : TownPath.walkable([e.x, e.y], wp, cr))) { N.route = null; N.best = Infinity; return 'moving'; }
    }
    // ilerleme takibi: duvar boyunca kayıyor, dönüp duruyor ya da itişiyorsa takılmış say
    if (d < (N.best === undefined ? Infinity : N.best) - 1.5) { N.best = d; N.noProg = 0; } else N.noProg = (N.noProg || 0) + dt;
    // ilerleme bekçisi (bütün yol için): hedefe kalan rota uzunluğu 5 sn kısalmadıysa (ara noktanın çevresinde dönüyor,
    // aynı rotayı yeniden çizip aynı yere dönüyor) takılmış say. Önü kesik bekleyen sayılmaz
    const rem = d + (N.suf && N.suf[N.ri] !== undefined ? N.suf[N.ri] : 0);
    if (rem < (N.remBest === undefined ? Infinity : N.remBest) - 4) { N.remBest = rem; N.remT = 0; }
    else if (!(N.waitT > 0)) N.remT = (N.remT || 0) + dt;
    // takılma işareti yerel tutulur: e.stuck'ı walk() yürüyebildiği karede sıfırlar (duvar boyunca kayan, ileri geri
    // giden takılmış sayılmazdı)
    let stuckNow = false;
    if (N.remT > 5) { N.remT = 0; N.remBest = rem; stuckNow = true; }
    if (last && d < 16 && N.noProg > 0.8) return this.navDone(e, N);
    if (N.noProg > 1.6) { N.noProg = 0; N.best = Infinity; stuckNow = true; }
    // doğal yürüyüş: herkes kendi şeridinden (rota çizgisinin biraz yanından) yürür, yönü hafifçe salınır
    const gt = this.gait(e);
    // şerit hedefi her ara nokta için bir kez hesaplanır; oraya düz yol yoksa rota noktası kullanılır
    if (N.lti !== N.ri || N.ltr !== N.route) {
      N.lti = N.ri; N.ltr = N.route; N.lt = null;
      if (!last && gt.lane) {
        const pv = N.route[N.ri - 1] || [e.x, e.y], sa = Math.atan2(wp[1] - pv[1], wp[0] - pv[0]);
        const lx = wp[0] - Math.sin(sa) * gt.lane, ly = wp[1] + Math.cos(sa) * gt.lane;
        if (!this.world.blocked(lx, ly, cr + 1) && !this.world.indoorPx(lx, ly) && TownPath.walkable([e.x, e.y], [lx, ly], cr)) N.lt = [lx, ly];
      }
    }
    const tx = N.lt ? N.lt[0] : wp[0], ty = N.lt ? N.lt[1] : wp[1];
    let a = Math.atan2(ty - e.y, tx - e.x);
    if (d > 10 && !(opt && opt.straight)) {
      // hafif salınım: duvar dibinde yapılmaz
      const wa = gt.wa * (e.walkStyle === 'drunk' ? 3.2 : 1), wob = Math.sin(this.t * gt.wf + gt.seed) * wa + Math.sin(this.t * gt.wf * 2.7 + gt.seed * 3) * wa * 0.35;
      if (!this.world.blocked(e.x + Math.cos(a + wob * 2) * 9, e.y + Math.sin(a + wob * 2) * 9, e.r)) a += wob;
    }
    const av = this.avoidSteer(e, a, opt && opt.ignore), avWho = av.who, thru = e.passT > this.t && avWho !== this.player,   // passT: kendi dükkânının kapısı (js/bizcore.js bizLive)
      avSteer = thru ? 0 : av.steer, avSlow = thru ? 1 : av.slow, avWait = !thru && av.wait;   // ortak nesne: hemen kopyala
    // uzun bekleyen (dar kapıda karşısındaki çekilmiyor) yana kaymaz, yavaşça düz ilerler: yana kayış pervaza sürtüp
    // takılmaya, yeniden rotaya ve yeniden beklemeye döner (sıkışan gövdeler kısa süre birbirinin içinden geçer: ghostT)
    if (!(avWait && (N.waitT || 0) >= 1.6)) a += avSteer;
    // dönüş hızı sınırlı: köşeler kavisle alınır; ters yöne dönerken olduğu yerde yavaşlar (atlıda atın burnu ölçüdür)
    const turn = Math.abs(angDiff(mt && e.hAng !== undefined ? e.hAng : e.ang, a));
    e.ang = turnTo(e.ang, a, dt * (Math.abs(avSteer) > 0.3 ? 8 : 4.6));
    if (avWait) {
      e.mv = 0; N.waitT = (N.waitT || 0) + dt;
      // önünü kesen kıpırdamıyorsa (bağlı at, park etmiş araba, yerinde duran kişi) beklemek boşuna: etrafından yeni rota.
      // Bina içinde değil (iç rota engeli bilmez, dar yerde dolanacak yer yok). Engel zaten hatırlanıyorsa (yeni rota da
      // ondan geçiyor: dar geçit, kapı önü) yeniden rota boşuna: biraz bekleyip yanından sıyrılarak geçer (oyuncu değilse
      // gövdeler kısa süre birbirinin içinden geçer; oyuncuyu iterek geçer)
      const stat = N.waitT > 0.7 && avWho && this.isStatic(avWho);
      if (stat && !W.indoorPx(e.x, e.y) && !(N.block && N.block.some(b => Math.abs(b.x - avWho.x) < 6 && Math.abs(b.y - avWho.y) < 6))) {
        this.blockOf(N, avWho);
        N.route = null; N.waitT = 0; N.best = Infinity;
        this.navThink(e, avWho.kind === 'horse' ? 'horse' : avWho.kind === 'wagon' ? 'wagon' : avWho === this.player ? 'player' : 'npc');
        return 'moving';
      }
      if (N.waitT < 1.6) return 'moving';
      if (stat && avWho !== this.player) { e.ghostT = Math.max(e.ghostT || 0, this.t + 1.2); if (N.waitT > 4) e.ghostB = Math.max(e.ghostB || 0, this.t + 1.2); }
    }
    else N.waitT = 0;
    // kişisel hız, zamanla hafif değişen tempo, kalkışta hızlanma, varışta yavaşlama
    N.acc = Math.min(1, (N.acc || 0.25) + dt * 2.2);
    let k = gt.k * (1 + 0.09 * Math.sin(this.t * 0.37 + gt.seed)) * N.acc * (turn > 1.5 ? 0.35 : turn > 0.8 ? 0.7 : 1);
    if (last && d < 22) k *= 0.45 + 0.55 * d / 22;
    if (mt && turn > 0.5 && d < 48) k *= 0.45;   // atlı yakındaki noktaya keskin dönüyor: yavaşlar, geniş daire çizmez
    const ox = e.x, oy = e.y;
    e.walk(dt, sp * avSlow * k);
    // duvara sürtünerek yavaş kayma da takılmadır (ilerliyor görünse bile)
    const want = sp * avSlow * k * e.slow() * dt;
    if (Math.hypot(e.x - ox, e.y - oy) < want * 0.45) N.slowT = (N.slowT || 0) + dt; else N.slowT = Math.max(0, (N.slowT || 0) - dt * 0.5);
    if (N.slowT > 0.7) { N.slowT = 0; stuckNow = true; }
    // takılma: takıldığı yeri ve çevresindeki duran engelleri hatırlayıp yeniden rota (aynı rotayı yeniden denemez),
    // sonra en yakın boş yer, sonra vazgeç
    if (stuckNow || e.stuck > 0.55) {
      e.stuck = 0; N.fails++;
      if (last && d2 < 20 * 20) return this.navDone(e, N);
      const ha = mt && e.hAng !== undefined ? e.hAng : e.ang;
      this.addBlock(N, e.x + Math.cos(ha) * (cr + 4), e.y + Math.sin(ha) * (cr + 4), 5);
      this.staticBlocks(e, N);
      if (N.fails === 1) this.navThink(e, 'stuck');
      // atlı kasabada iki kez takıldıysa (at dar arada dönemez, duvar dibine sıkıştı) çağıran karar versin: kanun adamı ve
      // haydut atından iner (navGo, fleeStep), öbürü başka yol ya da başka hedef dener
      if (mt && N.fails >= 2 && W.townAt(e.x, e.y, 10)) { e.nav = null; return 'fail'; }
      if (N.fails <= 2) N.route = null;
      else if (N.fails <= 3) { const f = this.freeNear(e.x, e.y, cr + 1); if (f) { N.route = [f, ...N.route.slice(N.ri)]; N.ri = 0; this.navSuf(N); } else N.route = null; }
      else { e.nav = null; return 'fail'; }
    }
    return 'moving';
  },
  /* rotanın sonu: varıldı; kilitli kapıya kadar gidilmişse vazgeçilir */
  navDone(e, N) {
    e.nav = null; e.mv = 0;
    if (!N.locked) return 'arrived';
    this.navThink(e, 'locked');
    e.navWhy = 'locked';
    return 'fail';
  },
  /* kalan yol: her ara noktadan sona kadarki rota uzunluğu (navStep'in ilerleme bekçisi için) */
  navSuf(N) {
    const RT = N.route, suf = N.suf = new Float32Array(RT.length);
    for (let i = RT.length - 2; i >= 0; i--) suf[i] = suf[i + 1] + Math.hypot(RT[i + 1][0] - RT[i][0], RT[i + 1][1] - RT[i][1]);
  },
  /* ---- takılma hafızası: NPC'nin bu hedefe giderken öğrendiği engeller (15 sn geçerli, en çok 12) ---- */
  addBlock(N, x, y, r) {
    const B = N.block || (N.block = []);
    for (const b of B) if (Math.abs(b.x - x) < 6 && Math.abs(b.y - y) < 6) { b.t = this.t; b.r = Math.max(b.r, r); return; }
    B.push({ x, y, r, t: this.t });
    if (B.length > 12) B.shift();
  },
  blockLive(N) {
    const B = N.block;
    if (!B || !B.length) return null;
    for (let i = B.length - 1; i >= 0; i--) if (this.t - B[i].t > 15) B.splice(i, 1);
    return B.length ? B : null;
  },
  /* Kıpırdamayan engel mi: binicisiz ve duran at, duran araba, rotası olmayan ve yürümeyen kişi, duran oyuncu */
  isStatic(o) {
    if (!o) return false;
    if (o === this.player) return !o.riding && !(o.mv > 0.15);
    if (o.kind === 'horse') return !o.rider && !((o.spd || 0) > 3);
    if (o.kind === 'wagon') return !((o.spd || 0) > 3);
    if (o.kind === 'npc') return !o.dead && !o.nav && !(o.mv > 0.05);
    return false;
  },
  /* Takılan NPC'nin çevresindeki (36 px; arabada atlarıyla gövdesinin herhangi bir yeri) duran atlar, arabalar ve kişiler:
     yeni rota onların etrafından */
  staticBlocks(e, N) {
    for (const o of this.ents) {
      if (o === e || o.remove || (o.kind !== 'horse' && o.kind !== 'wagon' && o.kind !== 'npc')) continue;
      const m = o.kind === 'wagon' ? 72 : 36;
      if (Math.abs(o.x - e.x) > m || Math.abs(o.y - e.y) > m || !this.isStatic(o)) continue;
      if (o.kind === 'wagon' && o.penAt(e.x, e.y, 36 - e.r) <= 0) continue;
      this.blockOf(N, o);
    }
  },
  /* duran engeli takılma hafızasına ekler: araba atlarıyla ve gövdesiyle (üç çemberi ve atlarla gövde arasındaki ok), at, kişi */
  blockOf(N, o) {
    if (o.kind === 'wagon' && o.circles) {
      const C = o.circles();
      for (let k = 0; k < 3; k++) this.addBlock(N, C[k][0], C[k][1], C[k][2] + 1);
      this.addBlock(N, (C[0][0] + C[1][0]) / 2, (C[0][1] + C[1][1]) / 2, 5);
    } else if (o.kind === 'horse' || o.mounted) {   // at burnundan sağrısına: iki çember
      const a = o.mounted && o.hAng !== undefined ? o.hAng : o.ang, c = Math.cos(a), s = Math.sin(a);
      this.addBlock(N, o.x - c * 3, o.y - s * 3, 7); this.addBlock(N, o.x + c * 9, o.y + s * 9, 7);
    } else this.addBlock(N, o.x, o.y, 5);
  },
  /* Gezinirken sesli düşünme (REACT.nav*): yolu kesen at, araba ya da kişi, çıkmaz yer, vazgeçme, attan inme. Seyrek
     (kişi başına 25 sn, herkes için 5 sn), yalnız oyuncunun yakınında ve ekranda; çatışmadaki ya da kaçan söylenmez */
  navThink(e, kind) {
    const P = this.player, L = REACT['nav' + kind[0].toUpperCase() + kind.slice(1)];
    if (!P || !L || e.talk || e.dead || e.state === 'flee' || (e.hostile && kind !== 'alight')) return false;
    if (this.t < (e.thinkT || 0) || this.t < (this._thinkT || 0)) return false;
    if (dist2(e.x, e.y, P.x, P.y) > 240 * 240 || !this.onScreen(e.x, e.y, -10)) return false;
    if (!chance(kind === 'player' || kind === 'alight' ? 0.85 : 0.5)) return false;
    e.thinkT = this.t + 25; this._thinkT = this.t + 5;
    Bubbles.add(e, sayPick(L), 2.4);
    return true;
  },
  /* Yol bularak git ama yol bulunamayınca duvara dayanma: navStep 'fail' dönünce (çıkmaz, kapalı yer, sıkışma) hedefe
     düz yürümez. Atlı kanun adamı ya da haydut kasabada atından inip yaya sürer; öbürleri hedefe düz yol açıksa yürür,
     değilse engelin kenarından kısa süre dolanır, o da olmazsa durup hedefe bakar ve 2-3 sn sonra yeniden yol arar.
     Dönüş navStep gibi; vazgeçilen denemenin sonunda bir kez 'fail' (çağıran planını değiştirebilir). */
  navGo(e, x, y, dt, sp, opt) {
    let F = e.navFb;
    if (F && (Math.abs(F.x - x) > 24 || Math.abs(F.y - y) > 24)) F = e.navFb = null;   // hedef değişti
    if (!F) {
      const r = this.navStep(e, x, y, dt, sp, opt);
      if (r !== 'fail') return r;
      if (e.navWhy === 'locked') { e.navWhy = null; return 'fail'; }   // kapı kilitli: dolanmanın anlamı yok
      if (e.mounted && (e.hostile || e.isLaw) && this.world.townAt(e.x, e.y, 10)) {
        this.navThink(e, 'alight'); e.alight(); e.nav = null;
        return 'moving';
      }
      F = e.navFb = { x, y, t: 0, side: 0 };
    }
    return this.navFallback(e, F, dt, sp);
  },
  navFallback(e, F, dt, sp) {
    const W = this.world, cr = e.mounted ? 7 : e.r + 0.5, a = Math.atan2(F.y - e.y, F.x - e.x);
    F.t += dt;
    if (F.t < 2.5) {
      // hedefe düz yol açık (engel yolu kesmiyor): yürü
      if (this.segFree([e.x, e.y], [F.x, F.y], cr) && !W.isWaterPx(F.x, F.y)) { e.ang = turnTo(e.ang, a, dt * 6); e.walk(dt, sp * 0.85); return 'moving'; }
      // engelin kenarından dolan: hedef yönünden başlayıp bir yana doğru ilk açık yön (taraf bir kez seçilir: açık olan)
      if (!F.side) {
        const free = (b) => !W.blocked(e.x + Math.cos(b) * 14, e.y + Math.sin(b) * 14, cr);
        F.side = free(a + 1) && !free(a - 1) ? 1 : free(a - 1) && !free(a + 1) ? -1 : (e.id & 1 ? 1 : -1);
      }
      for (let k = 1; k <= 8; k++) {
        const b = a + F.side * k * 0.35, px = e.x + Math.cos(b) * 12, py = e.y + Math.sin(b) * 12;
        if (!W.blocked(px, py, cr) && !W.isWaterPx(px, py) && !W.indoorPx(px, py)) { e.ang = turnTo(e.ang, b, dt * 6); e.walk(dt, sp * 0.7); return 'moving'; }
      }
    }
    // dur, hedefe bak; biraz sonra yeniden yol aranır
    e.mv = 0; e.ang = turnTo(e.ang, a, dt * 4);
    if (F.t > 4) { e.navFb = null; e.nav = null; this.navThink(e, 'giveUp'); return 'fail'; }
    return 'moving';
  },
  /* Bina içinde karo yolu (genişlik öncelikli arama): iç döşeme karoları; duvarlar, tezgâh, raf ve masalar engel. Başlangıç
     karosundan hedefe ara noktalar (karo ortaları), son nokta hedefin kendisi; yol yoksa doğrudan hedef */
  interiorRoute(b, x0, y0, x1, y1) {
    const W = this.world, X0 = b.x, Y0 = b.y, bw = b.w, bh = b.h;
    const sx = x0 >> 4, sy = y0 >> 4, gx = x1 >> 4, gy = y1 >> 4;
    const inR = (tx, ty) => tx >= X0 && ty >= Y0 && tx < X0 + bw && ty < Y0 + bh;
    if (!inR(sx, sy) || !inR(gx, gy)) return [[x1, y1]];
    const id = (tx, ty) => (ty - Y0) * bw + (tx - X0), prev = new Int32Array(bw * bh);
    // önce gövde payıyla: karonun ortası ve iki karonun arasındaki kenar (bölme duvar, koltuk, tezgâh ucu) gövdeye açık
    // olmalı; yol çıkmazsa (dar köşede duruyor) daha ince payla ama kenar yine denetlenerek (bölme duvarın içinden
    // geçmesin), o da olmazsa eski gevşek ölçüyle (yalnız karo ortaları)
    const g = id(gx, gy);
    for (const [r, edge] of INT_PASS) {
      // hedef karonun kendisi dolu olabilir (oturak, tezgâh): ortası denetlenmez, ama ona geçilen kenar yine denetlenir
      const free = (tx, ty, ox, oy, goal) => {
        const cx = tx * TS + 8, cy = ty * TS + 8;
        if (!goal && (W.buildingAtPx(cx, cy) !== b || W.blocked(cx, cy, r))) return false;
        return !edge || !W.blocked(cx - ox * 8, cy - oy * 8, r);
      };
      prev.fill(-2);
      const q = [id(sx, sy)];
      prev[q[0]] = -1;
      for (let h = 0; h < q.length && prev[g] === -2; h++) {
        const k = q[h], tx = X0 + k % bw, ty = Y0 + ((k / bw) | 0);
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = tx + dx, ny = ty + dy;
          if (!inR(nx, ny)) continue;
          const j = id(nx, ny);
          if (prev[j] !== -2 || !free(nx, ny, dx, dy, j === g)) continue;
          prev[j] = k; q.push(j);
        }
      }
      if (prev[g] !== -2) return this.interiorPath(prev, g, q[0], X0, Y0, bw, x1, y1);
    }
    return [[x1, y1]];
  },
  interiorPath(prev, g, s, X0, Y0, bw, x1, y1) {
    const path = [];
    for (let k = prev[g]; k !== -1 && k !== s; k = prev[k]) path.push([(X0 + k % bw) * TS + 8, (Y0 + ((k / bw) | 0)) * TS + 8]);
    path.reverse(); path.push([x1, y1]);
    return path;
  },
  /* İki nokta arası gövdeyle (r) engelsiz mi (bina içi ve kapı dahil; TownPath.walkable bina içini geçmez) */
  segFree(a, b, r) {
    const W = this.world, d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(d / 3);
    for (let i = 1; i <= n; i++) if (W.blocked(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n, r)) return false;
    return true;
  },
  /* Uzun düz rota parçalarını hafifçe büker: insanlar cetvelle çizilmiş gibi yürümez */
  bendRoute(e, R) {
    const out = [];
    let prev = [e.x, e.y];
    for (const p of R) {
      const len = Math.hypot(p[0] - prev[0], p[1] - prev[1]);
      if (len > 60 && out.length < 14) {
        const a = Math.atan2(p[1] - prev[1], p[0] - prev[0]), off = (Math.random() * 2 - 1) * Math.min(16, len * 0.13), cr = e.mounted ? 7.3 : e.r + 0.8;
        const m = [(prev[0] + p[0]) / 2 - Math.sin(a) * off, (prev[1] + p[1]) / 2 + Math.cos(a) * off];
        if (TownPath.walkable(prev, m, cr) && TownPath.walkable(m, p, cr)) out.push(m);
      }
      out.push(p); prev = p;
    }
    return out;
  },
  /* Kişiye özgü yürüyüş: hız, şerit, salınım (kimlikten sabit) */
  gait(e) {
    if (e.gt) return e.gt;
    const h = (k) => hash2(e.id * 7 + k, k * 13 + 5, 311);
    const occ = e.res ? e.res.occ : e.role;
    const gt = { k: 0.86 + h(1) * 0.28, lane: (h(2) - 0.5) * 9, wf: 0.45 + h(3) * 0.5, wa: 0.09 + h(4) * 0.1, seed: h(5) * 100, style: null };
    if (occ === 'elder') { gt.style = h(6) < 0.7 ? 'cane' : null; gt.k *= 0.9; }
    else if (occ === 'kid' || occ === 'newsboy' || e.child) { gt.style = 'kid'; gt.wa *= 1.6; }
    e.gt = gt;
    return gt;
  },
  /* Yakındaki boş ve düz çizgiyle varılabilen nokta */
  freeNear(x, y, r = 5) {
    const W = this.world;
    for (let d = 8; d <= 40; d += 8) for (let k = 0; k < 12; k++) {
      const a = k / 12 * TAU + d * 0.1, px = x + Math.cos(a) * d, py = y + Math.sin(a) * d;
      if (!W.blocked(px, py, r) && !W.indoorPx(px, py) && !W.isWaterPx(px, py) && TownPath.walkable([x, y], [px, py], r - 1.5)) return [px, py];
    }
    return null;
  },
  /* Kalabalıkta kaçınma: önündeki kişiye göre yön sapması, yavaşlama ya da bekleme. Yürüyen her NPC her karede bütün
     varlıklar için çalıştırır: kapanış ve sonuç nesnesi yaratılmaz, sınama satır içindedir (ondalık sayılar başka bir
     fonksiyona geçerken kutulanıp çöp olur). Sonuç hep aynı nesneye (AVOID) yazılır; çağıran değerleri hemen okur. */
  avoidSteer(e, a, ignore) {
    // yön ve engeller 50 ms içinde değişmez: sonuç o süre saklanır (her yürüyen her karede herkese bakıyordu: kalabalıkta kare sayısının karesi)
    const M = e._av || (e._av = { t: -1, a: 0, ig: null, steer: 0, slow: 1, wait: false, who: null });
    if (this.t >= M.t && this.t - M.t < 0.05 && M.ig === ignore && Math.abs(a - M.a) < 0.3 && !(M.who && M.who.remove)) { AVOID.steer = M.steer; AVOID.slow = M.slow; AVOID.wait = M.wait; AVOID.who = M.who; return AVOID; }
    const fx = Math.cos(a), fy = Math.sin(a), P = this.player, E = this.ents, ex = e.x, ey = e.y, er = e.r + 2.5;
    let steer = 0, slow = 1, wait = false, who = null, wf = 1e9;
    for (let i = -1; i < E.length; i++) {
      let o, rr, n = 1, px = 0, py = 0;   // n: çember sayısı (arabada iki: atlar ve gövde); px, py: bakılan nokta (atta gövdesinin en yakın yeri)
      if (i < 0) {
        // oyuncu: yayayken (yok sayılmıyorsa) ya da atlıyken
        if (!P) continue;
        if (P.riding) rr = 8; else if (P === ignore) continue; else rr = P.r || 4;
        o = P; px = P.x; py = P.y;
      } else {
        o = E[i];
        if (o === e || o === ignore || o.remove || o.hide) continue;
        const k = o.kind;
        px = o.x; py = o.y;
        if (k === 'npc') { if (o.dead) rr = 5; else if (o.state !== 'sit') rr = o.r; else continue; }
        else if (k === 'horse') { rr = 5.5; if (Math.abs(px - ex) < 42 && Math.abs(py - ey) < 42) { const c = Math.cos(o.ang), s = Math.sin(o.ang), u = clamp((ex - px) * c + (ey - py) * s, TRAF.H[0], TRAF.H[1]); px += c * u; py += s * u; } }
        else if (k === 'wagon') { rr = 9; n = 2; }
        else continue;
      }
      for (let q = 0; q < n; q++) {
        const dx = (q ? o.bx : px) - ex, dy = (q ? o.by : py) - ey;
        if (q) rr = 10;
        if (dx > 28 || dx < -28 || dy > 28 || dy < -28) continue;
        const fwd = dx * fx + dy * fy;
        if (fwd < 0) continue;
        const lat = -dx * fy + dy * fx, R = rr + er;
        if (Math.abs(lat) > R || fwd > 26) continue;
        // karşı karşıya yürüyen iki yayadan yalnızca biri yol verir: kimliği küçük olan öbürünü saymaz, düz geçer (öbürü
        // onu bekler, beklerken de). İkisi birden yol verirse dar kapıda yana kayamayıp sırayla bekler, kilitlenirler
        if (o !== P && o.kind === 'npc' && o.id > e.id && o.nav && Math.cos(o.ang - a) < -0.5) continue;
        // karşıdan gelen ya da duran: sağdan geç (ortadaysa sağ, yandaysa uzak taraf)
        steer += (Math.abs(lat) < 1.2 ? 1 : -Math.sign(lat)) * (1 - fwd / 26) * 0.9;
        if (fwd < R + 2) { if (slow > 0.35) slow = 0.35; if (fwd < R && Math.abs(lat) < R * 0.6) { wait = true; if (fwd < wf) { wf = fwd; who = o; } } }
      }
    }
    // bekleyen biri sonsuza dek beklemesin: iki kişi karşı karşıya kalırsa sağa kayar
    AVOID.steer = clamp(steer, -1.3, 1.3); AVOID.slow = slow; AVOID.wait = wait; AVOID.who = who;
    M.t = this.t; M.a = a; M.ig = ignore; M.steer = AVOID.steer; M.slow = slow; M.wait = wait; M.who = who;
    return AVOID;
  },
  /* Kasabada ulaşılabilir rastgele bir nokta (A* ızgarasından) */
  reachSpot(cx, cy, r, from) {
    const W = this.world, t = W.townAt(cx, cy, 10);
    for (let k = 0; k < 14; k++) {
      const x = cx + rnd(-r, r), y = cy + rnd(-r * 0.7, r * 0.7);
      if (W.blocked(x, y, 6) || W.indoorPx(x, y) || W.isWaterPx(x, y)) continue;
      if (t) { const g = TownPath.grid(t), gx = (x >> 4) - g.x0, gy = (y >> 4) - g.y0; if (gx < 0 || gy < 0 || gx >= g.w || gy >= g.h || !g.pass[gy * g.w + gx]) continue; }
      else if (from && !this.los(from.x, from.y, x, y)) continue;
      return { x, y };
    }
    return null;
  },
  /* Kaçış: kasabada tehlikeden uzak, ulaşılabilir bir noktaya koş; dışarıda uzaklaş */
  fleeStep(e, fx, fy, dt, sp) {
    const W = this.world, t = W.townAt(e.x, e.y, 10), B = W.buildingAtPx(e.x, e.y);
    // kapısı kapalı yapının içinde (üyelere açık kulüp, kilitlenmiş dükkân): dışarı kaçamaz, kapıya yığılmaz; içeride
    // tehditten en uzak köşeye gidip orada siner
    if (B && B.door && !this.doorOpen(B)) {
      const F = e.fleePt;
      if (!F || !F.inB || (F.t -= dt) <= 0) {
        let best = null, bd = -1;
        for (let k = 0; k < 14; k++) {
          const x = (B.x + 1 + Math.random() * (B.w - 2)) * TS, y = (B.y + 1 + Math.random() * (B.h - 2)) * TS;
          if (W.buildingAtPx(x, y) !== B || W.blocked(x, y, 5)) continue;
          const d = dist2(x, y, fx, fy);
          if (d > bd) { bd = d; best = { x, y }; }
        }
        e.fleePt = best ? { x: best.x, y: best.y, t: 8, inB: true } : null;
      }
      const G2 = e.fleePt;
      if (!G2 || dist2(e.x, e.y, G2.x, G2.y) < 12 * 12 || this.navStep(e, G2.x, G2.y, dt, sp * 0.6) !== 'moving') { e.mv = 0; e.ang = turnTo(e.ang, Math.atan2(fy - e.y, fx - e.x), dt * 4); }
      return;
    }
    if (t) {
      if (!e.fleePt || dist2(e.x, e.y, e.fleePt.x, e.fleePt.y) < 16 * 16 || (e.fleePt.t -= dt) <= 0) {
        const away = Math.atan2(e.y - fy, e.x - fx);
        let best = null;
        for (let k = 0; k < 10; k++) {
          const a = away + rnd(-0.9, 0.9), d = rnd(110, 200), x = e.x + Math.cos(a) * d, y = e.y + Math.sin(a) * d;
          const s = this.reachSpot(x, y, 12);
          if (s) { best = s; break; }
        }
        e.fleePt = best ? { x: best.x, y: best.y, t: 6 } : null;
      }
      if (e.fleePt) {
        if (this.navStep(e, e.fleePt.x, e.fleePt.y, dt, sp) === 'fail') {
          e.fleePt = null;
          // atla sıkıştı: kanun adamı ya da haydut atı bırakıp yaya kaçar
          if (e.mounted && (e.hostile || e.isLaw)) e.alight();
        }
        return;
      }
    }
    let a = Math.atan2(e.y - fy, e.x - fx);
    if (e.stuck > 0.5 && !(e.detourT > 0)) { e.detour = (chance(0.5) ? 1 : -1) * rnd(1.1, 1.8); e.detourT = rnd(0.6, 1.1); e.stuck = 0; }
    if (e.detourT > 0) { e.detourT -= dt; a += e.detour; }
    e.ang = turnTo(e.ang, a, dt * 4);
    e.walk(dt, sp);
  },
};

/* ================== algı, sohbet ve sataşma ================== */
// Geçici sohbet hafızası kayıt dosyasına veya dünyaya yazılmaz.
const conversationHistory = new WeakMap();
const NpcMind = {
  freshLine(speaker, pool, channel = 'greet', listener = null) {
    const history = key => {
      if (!conversationHistory.has(key)) conversationHistory.set(key, Object.create(null));
      const channels = conversationHistory.get(key);
      return channels[channel] || (channels[channel] = []);
    };
    const own = history(speaker.res || speaker);
    const other = listener && history(listener.res || listener);
    const S = this.said || (this.said = {}), recent = S[channel] || (S[channel] = []);   // dünyanın hafızası kayıtta da kalır (js/dialog.js)
    // Önce konuşmacıların yakın zamanda kullanmadığı, sonra çevrede duyulmamış sözler.
    let best = Infinity, choices = [];
    for (const line of pool) {
      const id = lineId(line), age = Math.max(own.lastIndexOf(id), other ? other.lastIndexOf(id) : -1);
      const score = (age + 1) * 100 + recent.lastIndexOf(id) + 1;
      if (score < best) { best = score; choices = []; }
      if (score === best) choices.push(line);
    }
    const result = pick(choices), id = lineId(result);
    for (const log of [own, other, recent]) if (log) {
      log.push(id);
      if (log.length > (log === recent ? SAID.WORLD : SAID.OWN)) log.shift();
    }
    return result;
  },
  /* bu kişi bu sözü yakında söyledi mi? */
  heardBy(e, line, channel) { const h = conversationHistory.get(e.res || e), L = h && h[channel]; return !!L && L.includes(lineId(line)); },
  moodOf(r) {
    if (r.mood) return r.mood;
    const h = hash2(r.id.length * 7 + r.id.charCodeAt(r.id.length - 1), r.name.length * 13 + r.name.charCodeAt(0), 919);
    r.mood = r.occ === 'kid' ? (h < 0.6 ? 'jolly' : 'shy') : r.occ === 'elder' ? (h < 0.4 ? 'grumpy' : h < 0.75 ? 'gossip' : 'pious')
      : h < 0.22 ? 'jolly' : h < 0.38 ? 'grumpy' : h < 0.5 ? 'shy' : h < 0.66 ? 'gossip' : h < 0.74 ? 'pious' : 'plain';
    return r.mood;
  },
  fmtTalk(l, t) {
    const P = this.player, res = t && t._res;
    let x = '';
    if (res && res.length) { const c = res[(hash2(this.day, l.length, 3) * res.length) | 0]; x = c.name.split(' ')[0]; }
    return l.replace(/\{ad\}/g, P.name.split(' ')[0]).replace(/\{x\}/g, x || pick(NAMES.m)).replace(/\{k\}/g, t ? t.n : '');
  },
  /* Kasabada yakın zamanda olan olaylar: sohbet konusu olur */
  townNote(x, y, kind) {
    const t = this.world.townAt(x, y, 40);
    if (!t) return;
    if (RUM_NOTE[kind]) { this.rumAdd(RUM_NOTE[kind], { t, x, y }); return; }   // yayılan haberler (js/gossip.js)
    const N = this.townNews || (this.townNews = {});
    N[t.id] = N[t.id] || {};
    N[t.id][kind] = this.clock;
  },
  recentNews(t) {
    const N = this.townNews && this.townNews[t.id];
    if (!N) return null;
    const fresh = Object.keys(N).filter(k => this.clock - N[k] < 60 * 30);
    return fresh.length ? pick(fresh) : null;
  },
  smallTalkPool(e) {
    const r = e.res;
    if (r.occ === 'kid') { const own = chance(0.4) ? this.kinTalk(r) : []; return own.length ? own : SMALL_TALK.kid; }
    const day = this.personalDay(r);
    if (day.scared || (day.hurry && this.hour < 11)) return SMALL_TALK.busy;
    const heard = this.rumAsk(r); if (heard && chance(0.7)) return [heard];
    const pool = [...(SMALL_TALK[this.moodOf(r)] || []), ...(SMALL_TALK[r.occ] || [])];
    const own = this.kinTalk(r).filter(q => !this.heardBy(e, q, 'chat')); if (own.length && chance(0.5)) return own;   // ailesinden söz eder (js/families.js)
    if (this.opOf(r) >= 30) pool.push(...SMALL_TALK.friend);
    if (this.envCache?.rain > .3) pool.push(...SMALL_TALK.rain);
    if (this.timeOfDay() === 'night') pool.push(...SMALL_TALK.night);
    // Sıradan sorular da araya girsin, aynı kişi hep işinden söz etmesin.
    const any = SMALL_TALK.any.filter(q => !this.heardBy(e, q, 'chat')); return any.length > 3 && chance(0.4) ? any : pool.length ? pool.concat(any.slice(0, 3)) : SMALL_TALK.any;
  },
  smallTalk(e) {
    const p = this.player;
    if (p.masked || this.opOf(e.res) < -25) return e.say(Tr('Bu konuyu başkasına sor.'), 3);
    if (!e.favAsk && this.favCan(e) && chance(0.35) && this.favAsk(e)) return;   // söz arasında rica eder (js/favors.js)
    const r = e.res, t = r.t, kid = r.occ === 'kid', m = this.mem(r), F = (l) => this.fmtTalk(l, t), S = []; if (m.tkD !== this.day) { m.tkD = this.day; m.tkN = 0; }
    e.pauseT = Math.max(e.pauseT || 0, 4); e.ang = Math.atan2(p.y - e.y, p.x - e.x);
    if (m.tkN >= this.chatMax(r)) return e.say(this.freshLine(e, SOLO.later, 'later'), 2);   // bugünlük konuştular (js/dialog.js)
    if (this.askOk(e) && chance(TALK.ASK_P) && this.askStart(e)) { m.tkN++; return; }        // arada bir o sorar, sen seçersin
    m.tkN++; const life = !kid && e.role === 'town' && chance(0.3) && this.lifeTalk(e), own = life ? life.self && chance(0.75) : !kid && (m.tkQ || chance(0.7));   // üst üste iki soru cevap olmaz
    m.tkQ = own ? 0 : 1; if (own) { S.push([0, 0, F(life ? life[1] : this.soloLine(e))]); if (chance(0.35)) S.push([2300, 1, F(this.freshLine(p, SOLO.nod, 'nod'))]); }
    else { const [q, a] = life || this.freshLine(e, this.smallTalkPool(e), 'chat'); S.push([0, 1, F(q)], [1550, 0, F(a)]); }
    if (!kid && m.tkN >= this.chatMax(r)) S.push([3400, 0, F(this.freshLine(e, SOLO.close, 'close'))]);
    this.chatRun(e, S);
  },
  talkPool(a, b, t) {
    const h = this.hour, env = this.envCache || {}, pools = [TALKS.any, TALKS.any, CHAT.any];
    const news = this.recentNews(t);
    if (news && TALKS[news] && chance(0.7)) return TALKS[news];
    const dev = this.devTalk(t);
    if (dev && chance(0.3)) return dev;
    if ((env.rain || 0) > 0.2) pools.push(TALKS.rain, TALKS.rain);
    else if (this.hotness > 0.3) pools.push(TALKS.hot);
    else if (this.coldness > 0.3) pools.push(TALKS.cold);
    if (h >= 5 && h < 10) pools.push(TALKS.morning);
    else if (h >= 11 && h < 15 && !(env.rain > .2)) pools.push(TALKS.midday);
    else if (h >= 17 && h < 21) pools.push(TALKS.evening);
    else if (h >= 21 || h < 5) pools.push(TALKS.night);
    if (this.day % 7 === 0 && h >= 11 && h < 15) pools.push(TALKS.sunday);
    for (const r of [a.res, b.res]) if (r && TALKS[r.occ]) pools.push(TALKS[r.occ], TALKS[r.occ]);
    if (this.honor > 30 && chance(0.35)) pools.push(TALKS.good, TALKS.good);
    if (this.honor < -30 && chance(0.35)) pools.push(TALKS.bad, TALKS.bad);
    const mood = a.res && TALKS[this.moodOf(a.res)];
    if (mood) pools.push(mood);
    // Küçük meslek ve mizaç havuzlarında bile bir sonraki sohbet farklı olabilsin.
    const chosen = pick(pools);
    return chosen.length < 4 ? chosen.concat([pick(TALKS.any)]) : chosen;
  },
  /* İki (ya da üç) sakin arasında sohbet başlat */
  startTalk(a, b, t, lines) {
    const ppl = [a, b];
    // üçüncü kişi: yeni bir sohbetten çıkmış olan (bekleme süresinde) katılmaz
    const c = this.ents.find(o => o !== a && o !== b && o.res && !o.nc && !o.wl && !o.jail && !o.dead && !o.hostile && !o.talk && !(o.talkCd > this.clock) && o.state !== 'flee' && dist2(o.x, o.y, a.x, a.y) < 34 * 34 && chance(0.4));
    if (c) ppl.push(c);
    const news = lines ? null : this.rumTalk(ppl, t);   // biri bildiğini ötekine anlatır (js/gossip.js)
    const script = (lines || news || this.freshLine(a, this.talkPool(a, b, t), 'talk', b)).map(l => this.fmtTalk(l, t));
    const T = { ppl, script, i: 0, t: 0.3, t0: this.clock };
    for (const p of ppl) { p.talk = T; p.talkT = 0; p.pauseT = 0; }
    (this.talks || (this.talks = [])).push(T);
    return T;
  },
  talkTick(dt) {
    const L = this.talks;
    if (!L || !L.length) return;
    for (let i = L.length - 1; i >= 0; i--) {
      const T = L[i];
      const alive = T.ppl.filter(p => !p.dead && !p.remove && p.talk === T && !p.hostile && p.state !== 'flee' && p.state !== 'report' && !p.bound);
      if (alive.length < 2 || T.i > T.script.length) { for (const p of T.ppl) if (p.talk === T) { p.talk = null; p.talkCd = this.clock + rnd(25, 60); } L.splice(i, 1); continue; }
      // yüz yüze dur
      const cx = alive.reduce((s, p) => s + p.x, 0) / alive.length, cy = alive.reduce((s, p) => s + p.y, 0) / alive.length;
      for (const p of alive) { p.mv = 0; const tgt = alive.find(q => q !== p) ; p.ang = turnTo(p.ang, Math.atan2((alive.length > 2 ? cy : tgt.y) - p.y, (alive.length > 2 ? cx : tgt.x) - p.x), dt * 5); }
      T.t -= dt;
      if (T.t > 0) continue;
      if (T.i >= T.script.length) {
        // son: bazen gülerler
        const m = alive[0].res ? MOODS[this.moodOf(alive[0].res)] : MOODS.plain;
        if (chance(m.laugh * 0.5)) { const who = pick(alive); Bubbles.add(who, sayPick(REACT.laughAlone), 1.6); this.setAnim(who, 'laugh'); }
        T.i++; T.t = 1.2; continue;
      }
      const sp = alive[T.i % alive.length], line = T.script[T.i];
      Bubbles.add(sp, line, clamp(1.6 + line.length * 0.045, 2, 4.2));
      T.t = clamp(1.4 + line.length * 0.04, 1.8, 3.8);
      // konuşan el kol oynatır; dinleyen bazen kollarını kavuşturur ya da sigarasını tüttürür
      if (!sp.anim || sp.anim.k !== 'smoke') { if (chance(0.7)) this.setAnim(sp, /\?$/.test(line) && chance(0.4) ? 'shrug' : 'gesture', T.t); else sp.anim = null; }
      for (const o of alive) if (o !== sp && !o.anim && chance(0.15)) this.setAnim(o, chance(0.5) ? 'cross' : 'hips', T.t * 2);
      T.i++;
    }
  },
  /* Sakinin saniyelik aklı: sohbet başlatma, oyuncuya sataşma, olaylara tepki */
  mindTick(e, t) {
    const P = this.player, r = e.res;
    if (!r || e.hostile || e.dead || e.bound || e.state === 'flee' || e.state === 'report' || e.state === 'cower') return;
    const d2 = dist2(e.x, e.y, P.x, P.y);
    if (d2 > 360 * 360) return;
    const M = MOODS[this.moodOf(r)];
    // ceset: yakındaki sakin durur, bakar, söylenir
    if (!e.talk && !(e.shockT > this.clock)) {
      const body = this.ents.find(o => o.kind === 'npc' && o.dead && !o.remove && dist2(o.x, o.y, e.x, e.y) < 70 * 70 && (o.deadT || 0) < 600);
      if (body && this.los(e.x, e.y, body.x, body.y)) {
        this.setAnim(e, 'gasp'); e.shockT = this.clock + 90; e.pauseT = rnd(3, 6); e.ang = Math.atan2(body.y - e.y, body.x - e.x);
        Bubbles.add(e, sayPick(REACT.corpse), 2.4);
        this.townNote(body.x, body.y, 'death');
        return;
      }
    }
    // yangın yakınında kimse selam verip hâl hatır sormaz: durur bakar, seslenir
    if (this.fireNear(e.x, e.y)) {
      if (e.talk) e.talk = null; const b = this._fireS.b;
      if (!(e.fireCd > this.clock) && e.state !== 'sit' && !(e.plan && e.plan.act === 'fire') && this.los(e.x, e.y, b.door.x, b.door.y)) { e.fireCd = this.clock + rnd(14, 34); e.pauseT = rnd(3, 6); e.ang = Math.atan2(b.door.y - e.y, b.door.x - e.x); this.setAnim(e, chance(0.5) ? 'point' : 'gasp'); if (chance(0.6)) Bubbles.add(e, sayPick(REACT.fire), 2.2); }
      return;
    }
    if (e.talk || e.state === 'sit' && !chance(0.3)) return;
    // yağmur başlayınca söylenip adımlarını sıklaştırır
    if ((this.envCache || {}).rain > 0.3 && e.state !== 'sit' && !(e.rainCd > this.day) && chance(0.04)) { e.rainCd = this.day; Bubbles.add(e, sayPick(REACT.rainHurry), 1.8); }
    // oyuncuya sataşma
    // selam: önce o selam verir; karşılık bekler
    if (this.helloTick(e, r, M, d2)) return;
    // yolda karşılaşan sakinler birbirini selamlar; sarhoş serseri söylenir
    this.passTick(e);
    if (e.walkStyle === 'drunk' && chance(0.08)) Bubbles.add(e, sayPick(DRUNK), 1.8);
    if (d2 < 60 * 60) {
      const m = this.mem(r);
      if (m.seenDay !== this.day) { m.seenDay = this.day; m.seenN = 0; }
      if (this.clock - (m.seenAt || -1e9) > 20) m.seenN = (m.seenN || 0) + 1;
      m.seenAt = this.clock;
      if (this.teaseCheck(e, r, M, d2)) return;
    }
    // sohbet: yürüyüşte, otururken, oyunda
    if (!e.plan || !['stroll', 'sit', 'play', 'sweep', 'news', 'haul', 'errand'].includes(e.plan.act)) return;
    const a = this.personalDay(r);
    if (a.hurry && this.hour < 11) return;
    if (e.talkCd > this.clock || !chance((a.talk ? .095 : .04) * M.chat)) return;
    const o = this.ents.find(o => o !== e && o.res && !o.nc && !o.wl && !o.jail && !o.dead && !o.hostile && !o.talk && !(o.talkCd > this.clock) && o.state !== 'flee' && o.plan && !['home', 'in', 'away', 'church', 'school'].includes(o.plan.act) && dist2(o.x, o.y, e.x, e.y) < 38 * 38);
    if (!o) return;
    // çocuklar kendi aralarında, büyükler kendi aralarında (çoğunlukla)
    if (!!e.child !== !!o.child && chance(0.8)) return;
    const lines = e.child && o.child ? this.freshLine(e, TALKS.kid, 'talk', o) : null;
    this.startTalk(e, o, t, lines);
  },
  teaseCheck(e, r, M, d2) {
    const P = this.player;
    if (e.teaseCd > this.clock || (this.teaseT || 0) > this.clock) return false;
    if (!this.los(e.x, e.y, P.x, P.y)) return false;
    const op = this.opOf(r);
    if (op <= -40) return false;   // nefret eden zaten kaçar
    if (!chance(0.2 * M.tease)) return false;
    const env = this.envCache || {}, h = this.hour, pool = [];
    const add = (k, w = 1) => { for (let i = 0; i < w; i++) pool.push(k); };
    const rider = P.riding;
    if (P.carry && (P.carry.kind === 'npc')) add('carry', 6);
    else if (rider && rider.spd > 110) add('gallop', 5);
    if (P.masked) add('masked', 4);
    if (this.law && this.law.bounty > 0 && !P.masked) add('wanted', 3);
    if (P.clean < 25) add('dirty', 3);
    if (P.drunk > 40) add('drunk', 3);
    if (P.hp < P.maxHp * 0.4) add('hurt', 3);
    if (P.isArmed && (P.aiming || P.rsAim)) add('armed', 4);
    if (P.money > 150) add('rich', 1); else if (P.money < 0.5) add('poor', 1);
    if (rider && rider.kind === 'horse' && rider.spd < 60) add('horse', 1);
    if (this.honor > 50) add('famous', 2); else if (this.honor < -50) add('feared', 2);
    if (h >= 22 || h < 5) add('night', 2);
    if ((env.rain || 0) > 0.3) add('rain', 2);
    else if (this.hotness > 0.4) add('hot', 1);
    else if (this.coldness > 0.4) add('cold', 1);
    const m = this.mem(r);
    if (m.seenDay === this.day && m.seenN >= 3) add('again', 2);
    if (op >= 30) add('friend', 3);
    if (m.snubDay !== undefined && this.day - m.snubDay <= 2) add('snubbed', 4);
    if (this.stats && this.stats.pokerWins) add('poker', 1);
    if (r.occ === 'kid') add('kid', 4);
    else if (r.occ === 'elder') add('elder', 2);
    else if (r.occ === 'drifter') add('drifter', 2);
    add('generic', 1);
    const k = pick(pool), t = r.t;
    const line = this.fmtTalk(sayPick(TEASE[k]), t);
    e.teaseCd = this.clock + rnd(180, 360); this.teaseT = this.clock + rnd(0.4, 0.8) * 60;
    e.pauseT = Math.max(e.pauseT || 0, 2.2); e.ang = Math.atan2(P.y - e.y, P.x - e.x);
    Bubbles.add(e, line, 3.4);
    this.setAnim(e, k === 'kid' ? 'wave' : k === 'dirty' ? 'fan' : chance(0.5) ? 'point' : 'hips');
    e.teased = { rt: this.t, k };
    if (k === 'gallop') { e.state = 'flee'; e.t = 1.2; }
    return true;
  },
  /* Oyuncu sataşana karşılık verir */
  retort(e) {
    const P = this.player, r = e.res;
    e.teased = null;
    Bubbles.add(P, sayPick(RETORT.me), 2.6);
    const M = r ? MOODS[this.moodOf(r)] : MOODS.plain;
    const good = chance(0.35 + M.laugh * 0.6);
    setTimeout(() => {
      if (e.dead || e.remove) return;
      Bubbles.add(e, sayPick(good ? RETORT.laugh : RETORT.sour), 2.4);
      this.setAnim(e, good ? 'laugh' : 'cross');
      if (r) this.resOpinion(e, good ? 4 : -3);
    }, 1400);
  },
  /* Her kare: dörtnala geçen atlıdan kaç, silah doğrultana el kaldır, yanından geçene bak */
  perceive(e, dt) {
    const P = this.player;
    if (e.dead || e.bound || e.hostile || e.role === 'law' || e.role === 'hunter' || e.role === 'bandit' || e.role === 'target') return false;
    if (e.dodgeT > 0) {
      // atlıdan ya da arabadan kaçış sıçraması: o yan duvar (ya da araba, vagon) ise öbür yana, ikisi de kapalıysa olduğu yerde kalır
      const W = this.world, free = (a) => { const x = e.x + Math.cos(a) * 7, y = e.y + Math.sin(a) * 7; return !W.blocked(x, y, e.r) && !this.solidAt(x, y, e.r, e); };
      if (!free(e.dodgeA)) { if (free(e.dodgeA + Math.PI)) e.dodgeA += Math.PI; else { e.dodgeT = 0; return false; } }
      e.dodgeT -= dt; e.ang = e.dodgeA; e.walk(dt, 90); return true;
    }
    const dx = P.x - e.x, dy = P.y - e.y, d2 = dx * dx + dy * dy;
    if (d2 > 140 * 140) { e.lookAt = null; return false; }
    // silah doğrultulan sivil ellerini kaldırır, sonra kaçar
    if (P.isArmed && (P.aiming || P.rsAim) && d2 < 110 * 110 && e.state !== 'robbed' && e.state !== 'robbing' && e.state !== 'sit') {
      const toMe = Math.atan2(-dy, -dx);
      if (Math.abs(angDiff(P.aimAng, toMe)) < 0.3 && this.los(P.x, P.y, e.x, e.y)) {
        if (!(e.handsT > 0)) { Bubbles.add(e, sayPick(REACT.handsUp), 2); if (e.res) this.resOpinion(e, -2, 'aimed'); }
        e.handsT = 1.2; e.talk = null; e.state = 'cower'; e.cowerT = 2.5; e.mv = 0;
        return true;
      }
    }
    if (e.handsT > 0) e.handsT -= dt;
    // dörtnala gelen atlı: yana sıçra
    const R = P.riding;
    if (R && R.spd > 100 && d2 < 50 * 50 && !(e.dodgeT > 0)) {
      const va = R.ang, rel = Math.atan2(-dy, -dx);
      if (Math.abs(angDiff(va, rel)) < 0.9) {
        const side = Math.sign(-Math.sin(va) * (-dx) + Math.cos(va) * (-dy)) || 1;
        e.dodgeT = 0.5; e.dodgeA = va + side * Math.PI / 2; e.talk = null; Reflex.leap(e, e.dodgeA, P);
        if (chance(0.7)) Bubbles.add(e, sayPick(REACT.gallopDodge), 2);
        if (e.res) this.resOpinion(e, -1);
        this.townNote(e.x, e.y, 'gallop');
      }
    }
    // oyuncu yürürken üstüne gelip çarparsa söylenir
    if (d2 < 9 * 9 && !P.riding && (P.mv || 0) > 0.3 && !(e.bumpCd > this.t) && e.state !== 'sit') {
      e.bumpCd = this.t + 12;
      Bubbles.add(e, sayPick(REACT.bump), 1.6);
      if (e.talk) e.talk = null;
    }
    // yakından geçen oyuncuya dönüp bakar (başını çevirir)
    if (d2 < 45 * 45 && e.state !== 'sit' && !e.talk) e.lookAt = Math.atan2(dy, dx); else e.lookAt = null;
    return false;
  },
};
