'use strict';
/* ==========================================================
   FRONTIER'S END — söz hazinesi ve konuşma (G nesnesine eklenir)
   DLG_MORE: selam, sohbet, takılma ve tepki havuzlarına eklenenler ("a|b|c" sırayla konuşulan satırlar).
   CTX: duruma göre sözler (kasaba, mevsim, at, giysi, oyuncunun yaptıkları). KEEP: esnafın dükkânına göre sözleri.
   LIFE: kasabalıların hayat hikâyesi parçaları (q oyuncunun sorusu; a cevap|sonraki soru|sonraki cevap).
   ASKS: kasabalının sorusu ve oyuncunun seçebileceği cevaplar [söz, karşılık, yakınlık].
   SOLO: kasabalının sorulmadan söylediği gündelik sözler; nod oyuncunun kısa karşılığı, close konuşmayı bitiren, later bugünlük yeter.
   Metinleri çoğaltmak yeter; seçim (freshLine, sayPick) en uzun süredir duyulmayanı bulur.
   ========================================================== */
const DLG_MORE = {
  "GREETS.morning": ["Sabahın sesi güzel. Birazdan çekiçler başlar.", "Günaydın. Ayakkabımı ters giymişim, yeni fark ettim.", "Kalktın mı, yoksa hiç yatmadın mı?",
    "Günaydın. Horozu ben susturdum bugün.", "Çiy var çimenlerde. Paçana bak.", "Fırının dumanı çıkmış. Gün başladı demektir.", "Günaydın. Daha kimse kavga etmedi.",
    "Kahveden önce konuşmam ama selam vereyim.", "Sabah oldu bile.", "İyi sabahlar.", "Uyandın demek."],
  "GREETS.day": ["Gölgem ayağımın dibinde. Öğlen olmuş.", "Selam. Bir yere mi yetişiyorsun?", "İyi günler. Kapıyı kapatmayı unutmadın, değil mi?", "Vay, tozun hâlâ üstünde. Uzaktan mı?",
    "Merhaba. Bugün üç kişiye selam verdim, dördüncü sensin.", "Ne taraftan geldin? O yol düzelmiş mi?", "Selam. Bir şey soracaktım ama unuttum.",
    "İyi günler. İşim bitse ben de dolaşırdım.", "Ne haber?", "Kolay gelsin.", "İyi misin?", "Merhaba, geç otur."],
  "GREETS.evening": ["Lambalar yandı. Gün de bizi idare etti.", "İyi akşamlar. Ayaklarım bugünü sevmedi.", "Çorba kokusu alıyor musun? Bizden değil maalesef.",
    "Gökyüzüne bak. Bedava, bir de bedava.", "Bugün de kimse beni soymadı. İyi gündü.", "Akşam serinliği. Bunun için bütün gün bekledim.", "İyi akşamlar. Eve mi, saloona mı?",
    "Paydos mu?", "Akşam oldu.", "İyi istirahatler."],
  "GREETS.night": ["Ay bu gece iyi iş çıkarıyor.", "Ayak sesini duydum, elimi cebime attım. Kusura bakma.", "Baykuşla ikimiz kalmıştık. Hoş geldin.",
    "Lambanın gazı bitti. Yolu ezbere yürüyorum.", "Bu saatte ya aşıksındır ya borçlu.", "Yıldızları sayıyordum. Seni görünce şaşırdım.", "Geç kaldın.", "Kendine dikkat et."],
  "GREETS.rain": ["Çatının altına gel. Konuşmak için ıslanmaya gerek yok.", "Bir kova koydum, iki kova lazımmış.", "Yağmur kokusunu severim. Islak çorabı sevmem.",
    "Bu sokak birazdan dereye döner.", "Atlar da sevmiyor bunu. Kulaklarına bak."],
  "GREETS.snow": ["Sakalım buz tuttu. Sakalım yoktu ki.", "Ellerini cebinden çıkarma, selamını aldım say.", "Nefesimi görüyorum. Hâlâ yaşıyorum demek.",
    "Kapıyı açan kapatsın, tek isteğim bu.", "Kar güzel şey. İçeriden bakınca."],
  "GREETS.hot": ["Köpek bile kuyruğunu sallamıyor bu sıcakta.", "Kapı kolu el yakıyor, dikkat et.", "Şapkanı çıkarma. Selamı gözünle ver.", "Bugün en iyi fikir, hiçbir şey yapmamak.",
    "Sabah ıslattığım gömlek kurudu bile."],
  "GREETS.known": ["{ad}! Tam seni diyordum. Kötü değil, merak etme.", "Bak sen, {ad}. Yolun yine buraya düştü.", "{ad}, geçen gün söylediğini düşündüm. Haklısın.",
    "{ad}, zayıflamışsın. Yoksa ceketin mi büyüdü?", "Ha, {ad}. Atını yoldan tanıdım.", "{ad}! Gel, şu çocuklara o hikâyeyi bir daha anlat.",
    "Sen misin {ad}? Gözlüğüm evde kaldı.", "Selam {ad}.", "Nasılsın {ad}?", "{ad}, iyi misin?"],
  "GREETS.again": ["Bugün seninle fazla görüştük. Yarına bir şey bırakalım.", "Bir tur daha mı attın?", "Selamımı da eskittin bugün.", "Yine ben. Yani yine sen.", "Sokak kısa, biliyorum.",
    "Daha söyleyecek yeni bir şey olmadı.", "Ayaküstü üçüncü sohbet. Bir sandalye mi getirsem?", "Yine sen.", "Selam, selam.", "Evet?"],
  "GREETS.law": ["Bugün rapor yazmadım. Yarın da yazmak istemem.", "Selam. Ellerini görebiliyorum, güzel.", "Bir şey görürsen bana söyle, komşuna değil.",
    "Hücrenin yatağı sert. Bilgin olsun.", "Rozeti takınca herkes nazik oluyor.", "Yolun karşısındaki kavga bitti. Kaçırdın.", "Şapkan düzgün, atın sakin. Sorun yok."],
  "GREETS.clerk": ["Buyurun. Aradığınız raftaysa bulunur, değilse gelir.", "Dokunun, bakın. Koklamak da serbest.", "Az önce sayım yaptım. Bir şey eksik ama ne?",
    "Hoş geldiniz. Kapının zilini yeni taktım, nasıl?", "Ne lazımsa söyleyin. Merdiveni ben çıkarım.", "Bozuk paranız varsa makbule geçer."],
  "GREETS.nomad": ["Rüzgâr seni getirdiyse otur.", "Bizim kapımız yok, o yüzden çalmana gerek kalmadı.", "Atın iyi bakılmış. Sahibini de öyle sayarız.",
    "Yarın burada olmayabiliriz. Bugün buradayız.", "Çaydanlık taşımadan önce geldin, iyi oldu."],
  "GREETS.traveler": ["Geldiğim yolda köprü sağlam. Sorarsan diye.", "Üç gündür konuştuğum ilk insansın.", "Senin tarafta hava nasıl?", "Çizmem su alıyor ama keyfim yerinde.",
    "Haritaya göre burada bir göl vardı.", "Bir toz bulutu gördüm, haydut sandım. Senmişsin."],
  "GREETS.farmer": ["Yağmur geç kaldı. Ben de tohumla konuşuyorum.", "Korkuluk düştü. Kargalar kaldırdı.", "Domuz kaçarsa bana seslen.", "Bu toprağı babam sürdü. Ben de sövdüm.",
    "Elini ver. Bak, buna nasır denir."],
  "GREETS.kid": ["Benim bir kurbağam var. Adı Vali.", "Şu dişim sallanıyor. Dokunmak ister misin?", "Atının adı ne? Benimkinin adı Süpürge.",
    "Yüze kadar sayabiliyorum. Yetmiş dokuzu atlıyorum.", "Sen gerçekten uzaklardan mı geldin? Kaç uyku uzaktan?", "Büyükler hep şapkasını düzeltiyor. Sen de yaptın.",
    "Kedimiz altı tane doğurdu. Birini saklıyorum."],
  "GREETS.plain": ["Selam. Buralar aynı, bildiğin gibi.", "Fena değilim. Şikâyet etsem kim dinleyecek?", "Merhaba. Çivi almaya çıktım, unuttum, dönüyorum.", "İyilik. Evde de, işte de."],
  "GREETS.pious": ["Pazar günü seni göremedik. Kapı açık, bilesin.", "Allah kolaylık versin. Bana da, sana da.", "Dün senin için bir mum yaktım. Sebebini sorma.",
    "Sabır iyi bir attır. Yavaş ama varır."],
  "GREETS.gossip": ["Sen duymamışsındır. Ya da duydun da saklıyorsun.", "Yaklaş. Duvarların kulağı var, ben de onlardan duydum.", "Bir şey söyleyeceğim ama önce sen söyle.",
    "Dün gece şu evin lambası üçe kadar yandı."],
  "GREETS.shy": ["Merhaba. Provasını yapmıştım, daha uzundu.", "Ben... iyi günler. Evet.", "Kalabalık olunca eve dönüyorum. Sen kalabalık değilsin."],
  "GREETS.grumpy": ["Güneş bile sabırsız bugün.", "Yol geniş. Öbür yanından da geçilir.", "Bir şey satıyorsan almıyorum.", "Dizim ağrıyor. Belim ağrıyor. Şimdi de başım."],
  "GREETS.jolly": ["Gel, gel! Bugün eşek beni tekmelemedi!", "Şapkamı ters giydim, üç kişi yeni şapka sandı.", "Bir türkü takıldı dilime. Şimdi sana da bulaşacak.",
    "Ah, güler yüzlü biri. Ya da güneş gözüne geldi."],
  "GREETS.reply.morning": ["Günaydın. Nasıl uyudun?", "Sabahın hayrı üstünde olsun.", "Günaydın. Kahve kokusu buradan mı geliyor?"],
  "GREETS.reply.day": ["Selam. Kolay gelsin.", "Merhaba. İşler yolunda mı?", "İyi günler. Ne var ne yok?", "Selam. Yormayayım, geçiyordum."],
  "GREETS.reply.evening": ["İyi akşamlar. Paydos mu?", "Akşam serinledi, iyi geldi."],
  "GREETS.reply.night": ["Ayakta kalan tek ben değilmişim.", "Sessiz bir gece."],
  "HELLO.morning": ["Günaydın! Erkenden mi?", "Günün ilk selamı senin!", "Kahve içmeden selam veriyorum, kıymetini bil!"],
  "HELLO.day": ["Hey, yolcu!", "Kolay gelsin!", "İyi gördüm seni!", "Gölgeye gel, gölgeye!"],
  "HELLO.evening": ["Selam! Gün bitti nihayet!", "İyi akşamlar! Karanlığa kalma!"],
  "HELLO.night": ["Kim o? Ha, sensin.", "Sessiz ol, bebek yeni uyudu."],
  "HELLO.friend": ["{ad}! Sana bir kahve borcum var, unutmadım!", "Bizim {ad} geçiyor! Dur bir dakika!", "Selam {ad}! Evdekiler seni soruyor!"],
  "HELLO.kid": ["Bak! Tek ayakta durabiliyorum!", "Yarışalım mı? Şu direğe kadar!"],
  "SNUB.jolly": ["Kulağına pamuk mu tıkadın?", "Selamımı geri alıyorum o zaman!"],
  "SNUB.grumpy": ["İyi. Ben de bir daha uğraşmam.", "Bunun için ağzımı açtım."],
  "SNUB.shy": ["Sesim mi çıkmadı acaba...", "Yüksek söylemeliydim."],
  "SNUB.gossip": ["Bir derdi var bunun. Öğrenirim.", "Cevap yok. İşte bu bir haber."],
  "SNUB.pious": ["Olsun, ben verdim, sevabı bende."],
  "SNUB.plain": ["Dalgın herhâlde.", "Rüzgâra selam vermiş oldum."],
  "SNUB.kid": ["Ben de sana kurbağamı göstermem!"],
  THANKS: ["Bir selam, bir gün idare eder beni.", "Eksik olma!", "Ağzına sağlık.", "Gördün mü, o kadar zor değilmiş.", "Keyfim yerine geldi, sağ ol."],
  "RES_LINES.friend": ["Gel {ad}, iki lafın belini kıralım.", "Sofrada senin yerin hazır, {ad}.", "{ad}! Bugün iyi bir gün olacağını biliyordum.",
    "Senden bahsederken gülümsüyorum, haberin olsun.", "Bir ihtiyacın olursa kapımı çalma, içeri gir.", "Selam {ad}.", "{ad}, nasılsın?", "İyi gördüm seni."],
  "RES_LINES.hate": ["Yüzünü görmek bile yetiyor.", "Bu sokak ikimize dar. Sen git.", "Ne yaptığını unutmadım. Unutmayacağım da.", "Gölgen üstüme düşmesin."],
  "OCC_GREET.laborer": ["Bugün kırk sandık. Saydım, saymaz olaydım.", "Elim boşken yakala beni, nadir olur.", "Bana ağır de, hafif de, hepsi aynı ücret.", "Sağ omzum sol omzumdan alçak artık."],
  "OCC_GREET.sweeper": ["On iki lamba var. Biri hep inat eder.", "Süpürüyorum, rüzgâr geri getiriyor. Anlaştık gibi.", "Fitili kısık tutarsan camı isletmez."],
  "OCC_GREET.newsboy": ["İlk sayfayı ben okudum. Okumasan da olur.", "Dün on iki sattım! Rekor!", "Resimli sayfası da var, bayım, bayan!"],
  "OCC_GREET.homemaker": ["İpe çamaşır astım, bulut geldi. Hep öyle.", "Hamuru bıraktım, kabarmadan döneyim.", "Üç düğme, bir makara ip. Unutma, unutma...",
    "Bizim evde kaşıklar kayboluyor. Çatallar duruyor."],
  "OCC_GREET.drifter": ["İşe başlayacaktım. Bugün pazartesi değilmiş.", "Geçici duruyorum burada. Dört yıldır.", "Şu bankın sahibiyim. Tapusu yok ama."],
  "OCC_GREET.elder": ["Bu sokağın ilk ağacını ben diktim. Kesen de çok oldu.", "Kaç yaşındayım? Dişlerim kadar değil neyse ki.", "Acele et diyen olmadı mı daha? İyi, yürü yavaş yavaş.",
    "Yüzünü birine benzettim. Kırk yıl önce ölmüştü."],
  "OCC_GREET.miner": ["Güneş hep bu kadar parlak mıydı?", "Bugün kanarya şakıdı. İyi gün demek.", "Tırnağımın altındaki kömür değil, gümüş. İnşallah.", "Merdiven inerken kısa, çıkarken uzun."],
  "OCC_GREET.farmhand": ["Buzağı doğdu gece. Adını daha koymadık.", "Öküz benden iyi bilir yolu.", "Saman burnuma kaçtı. Hapşu... yok, geçti."],
  "OCC_GREET.dockhand": ["Bugün iki gemi, bir fırtına.", "Halat elimi yaktı. Tuzlu su da üstüne.", "Kaptan dedi ki yarın. Kaptan hep yarın der.", "Balık kokuyorsam sebebi balık."],
  "OCC_GREET.lumberman": ["Ağaç nereye düşeceğini söyler. Dinlersen.", "On parmağım var. Bizim işte bu övünülecek şey.", "Talaş çorbaya bile giriyor.",
    "Testerenin dişini bileyeceğim. Kendiminkini de."],
  "OCC_GREET.employee": ["Patron içeride. Gülümsüyorum o yüzden.", "Rafları dizdim. Kimse fark etmedi.", "Paydosa iki saat var. Saymıyorum."],
  "OCC_GREET.keeper": ["Dün gece hesap yaptım. Yine yaptım. Yine aynı.", "Vitrini değiştirdim, bak bakalım.", "Bugün ilk müşteri şans getirir derler. Sen misin?"],
  NEWS_SHOUT: ["Yazıyor, yazıyor! Eşek kiliseye girdi!", "Son baskı! Köprünün parası bulundu!", "Beş sente bütün dünya! Hava durumu bedava!", "Ekstra! Kimse ölmedi! Nadir baskı!",
    "Okuyun! Kayıp tavuk hâlâ kayıp!", "Doğudan haber var! Kadınlar bisiklete biniyor!"],
  "TEASE.dirty": ["Sen gelince sinekler benden vazgeçti, sağ ol!", "Sabun diye bir şey çıkmış, duydun mu?", "Atın senden uzak duruyor, dikkat ettim."],
  "TEASE.drunk": ["Ayakkabını düğmelemişsin, ceketini bağlamışsın!", "Direğe selam verdin az önce."],
  "TEASE.hurt": ["Öbürünün hâli nasıl bari?", "Üstündeki senin kanın mı? Umarım değildir."],
  "TEASE.rich": ["Cebin yürürken şarkı söylüyor!", "Biraz yavaş yürü, bozukluk düşerse ben toplarım."],
  "TEASE.poor": ["Cebini ters çevirmişsin, hayırdır?", "Boş kese hafif olur derler. Koşsana!"],
  "TEASE.gallop": ["Yangın mı var? Yoksa sen mi çıkaracaksın?", "Camlarım titredi!"],
  "TEASE.horse": ["O at bana göz kırptı. Yemin ederim.", "Atın gülüyor. Sana mı, bana mı?", "Şu nallara bak, benim çizmelerden parlak."],
  "TEASE.masked": ["Nezle mi oldun, soygun mu var?", "Maskeli balo cumartesiydi."],
  "TEASE.wanted": ["Afişte burnun daha küçük çıkmış.", "Fiyatın artmış, tebrikler!"],
  "TEASE.famous": ["Çocuklar seni oynuyor sokakta. Sen olan ağlıyor.", "Adını duyunca daha uzun biri sanmıştım."],
  "TEASE.feared": ["Ben hiçbir şey görmedim. Zaten kör doğdum.", "Buyur, sokak senin. Kaldırım da."],
  "TEASE.night": ["Yarasalar bile yattı."],
  "TEASE.rain": ["Şapkanda gölet olmuş, balık at istersen!"],
  "TEASE.hot": ["Seni eritip mum yapsalar iki gün yanarsın!"],
  "TEASE.cold": ["Dişlerinden bir ezgi çıkıyor, tanıdım onu!"],
  "TEASE.armed": ["Onu bana doğrultma. Ben borcumu ödedim!"],
  "TEASE.again": ["Seni kiraya mı verdiler bu sokağa?"],
  "TEASE.friend": ["{ad}! Borcunu istemiyorum, sadece selam!", "Bak kim gelmiş! {ad}, düğüne mi gidiyorsun böyle?", "{ad}, bana bir at öner. Beni düşürmesin yeter!"],
  "TEASE.kid": ["Tabancan kaç kilo?", "Hiç ayıyla güreştin mi?", "Kement atmayı öğretsene! Köpeği yakalayacağım!"],
  "TEASE.elder": ["Benim zamanımda çizmeler ses çıkarmazdı.", "Dik yürü! Kambur kalırsın bak, bana benze."],
  "TEASE.generic": ["Yüzün tanıdık. Ya da herkes birbirine benziyor.", "Bugün {k} senden sorulur!", "Yürüyüşün değişmiş. Yeni çizme mi?"],
  "RETORT.me": ["Aynaya bakmayalı ne kadar oldu?", "Seni dinlerken atım bile esnedi.", "Yazayım bunu, belki bir gün komik olur.", "Peki, bir sıfır öndesin."],
  "RETORT.laugh": ["Of, bu acıttı! Ha ha!", "Bunu karıma anlatacağım, ben söylemiş gibi!"],
  "RETORT.sour": ["Annen sana susmayı öğretmedi mi?", "Komik değildi. Biraz komikti. Hayır, değildi."],
  "REACT.gallopDodge": ["Yola bak, yola!", "Kalbim ağzıma geldi!", "Tekerlek değil at bu, dur desen durur!"],
  "REACT.handsUp": ["Çocuklarım var! Yani... olacak!", "Ellerim havada, bak, ikisi de!"],
  "REACT.corpse": ["Tanıyor muydun onu?", "Şapkanızı çıkarın bari.", "Üstüne bir şey örtün."],
  "REACT.bump": ["Ayağım!", "Affedersin, dalmışım.", "Hoop!"],
  "REACT.rainHurry": ["Çamaşırlar! Çamaşırlar dışarıda!", "Damla burnuma düştü, başlıyor!"],
  "REACT.navStuck": ["Bu yol geçen hafta vardı."],
  "REACT.navLocked": ["Tık tık? Hmm."],
  "REACT.navGiveUp": ["Zaten gitmek istemiyordum."],
  "REACT.navHorse": ["Affedersiniz hanımefendi. Ah, atmış."],
  "REACT.navPlayer": ["Dans mı edeceğiz, geçecek miyim?"],
  PASS: ["{y}, borcun vardı ya, unuttum say.|Hangisini, {z}?", "Köpeğin nasıl, {y}?|Benden iyi yiyor, {z}.", "{y}! Çivin kaldı mı?|Sana bir avuç ayırdım.",
    "Bugün pazar mı, {y}?|Salı, {z}. Salı.", "Geç kaldın, {y}.|Sen de, {z}.", "Yine mi yağacak, {y}?|Dizime sor, {z}."],
  PASSENGER: ["Yanımdaki bütün yol horladı.", "{k}... Resimde daha büyüktü.", "Bacaklarım nerede? Ha, buradalar.", "Bavulum? Bavulum nerede? Elimdeymiş."],
  DRUNK: ["Bu sokağı kim büktü?", "Bir şarkı söyleyeceğim... unuttum. Hık!", "Ayaklarım kavga ediyor.", "Ay iki tane. Hık! Bu gece iki tane."],
  "TEAMSTER.arrive": ["Bir teker sağlam, üçü inatçı! Geldik!", "Yumurtalar sağlam. Çoğu."],
  "TEAMSTER.carry": ["Sırtım bana küs.", "Üstünde kırılır yazıyor. Benim için de geçerli."],
  "TEAMSTER.rest": ["Şu nal gevşemiş. Bir bakayım.", "Atlar içsin, sonra ben."],
  "TEAMSTER.horse": ["Sana elma getirdim. Ona söyleme.", "Kulaklarını dikme öyle, bir şey yok."],
  "TEAMSTER.leave": ["Güneş batmadan köprüyü geçeriz!", "Tutunun sandıklar!"],
  "TEAMSTER.hello": ["Selam! Yolun ortası çukur, sağdan git!", "Merhaba! Bir haftadır atlarla konuşuyorum!"],
  "TEAMSTER.helloStage": ["Selam! İçeride biri hasta, yaklaşma!", "Merhaba! Mektubun varsa durakta!"],
  "LINES.greetLow": ["Cüzdanımı evde bıraktım, haberin olsun.", "Seni görünce kapıyı kilitledim.", "Konuşacak kimse mi kalmadı?", "Annem senin gibilere karşı uyarmıştı."],
  "LINES.greetHigh": ["Elini sıkabilir miyim? Çocuklara anlatacağım.", "Senin gibi on kişi olsa kapıyı kilitlemezdik.", "Kahven benden. İtiraz istemem.",
    "Kasaba seni konuşuyor. İlk defa iyi bir şey konuşuyorlar."],
  "LINES.antag": ["Bir daha söyle de duyayım!", "Kollarımı sıvayacağım şimdi!", "Dişlerini seviyor musun?", "Ceketimi tut şunun! Hayır, sen tut!"],
  "LINES.flee": ["Bacaklar, şimdi sıra sizde!", "Ben yokum! Hiç olmadım!", "Biri bir şey yapsın!", "Annecim!"],
  "LINES.robbed": ["Saati bırak bari! Babamındı!", "Al! Çorabımda da var!", "Bütün param o kadar, gülme!", "Tamam... Elin titremesin yeter!"],
  "LINES.dirty": ["Rüzgâr dönünce konuşalım mı?", "Atla mı yatıyorsun, atın altında mı?", "Hamam şurada. Gösteriyorum, parmağımı izle."],
  "LINES.drunk": ["Şişeyi değil, duvarı tut.", "Bana değil, öbür bana anlat.", "Otur bir yere. Oturduğunu sanma, otur."],
  "LINES.law": ["Kıpırdama!", "Etrafın sarıldı!", "At onu yere, hemen!", "Kaçma, yorgunuz!"],
  "LINES.arrest": ["Yavaşça. Önce sağ el, sonra sol.", "Bugün iyi başlamıştı, bozma şunu.", "Kelepçe soğuk, idare edeceksin."],
  "LINES.witness": ["Yüzünü gördüm! Unutmam ben yüz!", "Sokağın ortasında! Güpegündüz!", "Durdurun şunu!"],
  "LINES.witnessHold": ["Bak, duruyorum! Taş gibiyim!", "Kimseye demem! Zaten kimse beni dinlemez!"],
  "LINES.silenced": ["Unuttum bile. Neyi unuttum?", "Dilimi yuttum, tamam mı?"],
  "LINES.bribed": ["Gözlerim zaten bozuk.", "Neydi adın? Hayır, söyleme."],
  "LINES.maskLaw": ["Yüzünü göster, sonra konuşalım.", "Bez aşağı, eller yukarı. Sırayla."],
  "LINES.maskTown": ["Kimsin sen? Dur, bilmek istemiyorum.", "Çocuklar içeri! Hemen!", "O bezin altında ne saklıyorsun?"],
  "LINES.bandit": ["Atı bana, gerisi size!", "Çevresini sarın!", "Bugün para günü çocuklar!", "Şapkayı delmeyin, bana olur o!", "Kimse kahraman olmasın!"],
  "LINES.rumor": ["Demiryolu işçileri tünelde eski bir oda bulmuş. Kapısını geri örmüşler.", "Ormanda beyaz bir geyik dolaşıyormuş. Vuranın atı topallarmış.",
    "Bir kumarbaz bütün parasını bir harabenin döşemesine saklamış. Sonra harabeyi unutmuş.", "Kaleden bir araba dolusu tüfek kaybolmuş. Resmen kaybolmadı tabii.",
    "Kulüpte bir koleksiyoncu varmış. Eski şeylere akıl almaz para veriyormuş.", "Hapishaneden kaçan biri paraları gömmüş, yerini de dişine kazıtmış.",
    "Göl kenarında gece lambasız bir kayık görülüyormuş.", "Eski mezarlıkta adı yazmayan bir taş var. Her yıl biri çiçek bırakıyor.",
    "Göçebeler sizin aradığınızı siz söylemeden bilir derler.", "Dağda bir adam yaşıyor, otuz yıldır konuşmamış. Mektup yazıyormuş ama."],
  "HUNTER_LINES.demand": ["Merhaba {ad}. {b} dolaşıyorsun ortalıkta, farkında mısın? İn atından.", "{ad}, uzun yol geldik. {b} için. Yormayalım birbirimizi."],
  "HUNTER_LINES.last": ["Üçe kadar sayacağım. İkideyim.", "Atım acıktı, çabuk karar ver."],
  "HUNTER_LINES.fight": ["Afişe zaten resmin yeter!", "Parayı bölüşürüz, dağılın!"],
  "HUNTER_LINES.paid": ["Bak sen, meğer yanlış kişiymiş."],
  "GUARD_LINES.follow": ["Gözüm açık.", "Yürü, ben varım.", "Nereye olursa."],
  "GUARD_LINES.wait": ["Kök salarım burada.", "Dönmezsen aramaya çıkarım."],
  "GUARD_LINES.fight": ["Sağdakini ben alırım!", "Başını indir!", "Bu iş ekstra tutar, patron!"],
  "SMALL_TALK.any": ["Bugün ne yedin?|Dünün çorbası. Bugün daha iyiydi.", "Hiç denizi gördün mü?|Bir kere. Çok büyüktü, bir daha gitmedim.",
    "Cebindeki ne?|Bir anahtar. Neyi açtığını on yıldır arıyorum.", "En son ne zaman güldün?|Dün. Komşu merdivenden düştü. İyi, iyi, kalktı.",
    "Burada en iyi yemek nerede?|Bizim evde. Davet değil bu.", "Seni en çok ne kızdırır?|Kapıyı açık bırakan. Bir de kapıyı çarpan.",
    "Uyumadan önce ne düşünürsün?|Sabah unutacağım şeyleri.", "Atın var mı?|Vardı. Şimdi onun sahibi var, ben yürüyorum.",
    "Bu şapka sana mı ait?|Kazandım. Sahibi hâlâ isyan ediyor.", "Paran olsa ne alırdın?|Yan evi. Sonra yıkardım, manzara açılsın.",
    "Kiminle konuşuyordun az önce?|Kendimle. Haklı çıktım.", "Bana bir öğüt ver.|Sol çizmeni önce giy. Neden bilmem, babam öyle derdi.",
    "Mektup yazar mısın?|Yazarım. Göndermem. İçim rahat eder.", "Bir sır söyle.|Turta yarışmasını kazanan turtayı ben fırından almıştım.",
    "Yarın ne yapacaksın?|Bugün yapmadığımı. Liste uzun.", "En sevdiğin ses hangisi?|Tencere kapağının tıkırtısı.",
    "Bir hayvan olsan ne olurdun?|Katır. Kimse zorla iş yaptıramaz.", "Neden böyle yavaş yürüyorsun?|Hızlı yürüyünce iş veriyorlar.",
    "Sana kim öğretti bunu?|Dedem. Yanlış öğretmiş ama güzel öğretmiş.", "Şu izin hikâyesi ne?|Kahramanca olanı mı istersin, doğru olanı mı? Tavuk gagaladı.",
    "Buranın nesini seviyorsun?|Herkes adımı bilir. Nesini sevmiyorum? Herkes adımı bilir.", "Gazete okuyor musun?|Tersten başlarım. Kötü haber sona kalır.",
    "Kaç kardeşsiniz?|Beş. Anneme sorarsan bir tane yeterdi.", "Hiç kayboldun mu?|Kaybolmadım. Bir hafta başka yerdeydim.", "Bir şey mi arıyorsun?|Gözlüğümü. Bulsam arardım.",
    "Komşularınla aran nasıl?|İyi. Çit yüksek.", "Hangi mevsimi seversin?|Bir sonrakini.", "Yaşın kaç?|Otuzdan sonra saymadım. Mumlar pahalı.",
    "Nasıl gidiyor?|İyi, sağ ol. Sende ne var ne yok?", "Yoruldun mu bugün?|Biraz. Akşama az kaldı.", "Evdekiler nasıl?|İyiler, selamları var.",
    "İşler yolunda mı?|Yolunda. Biraz yavaş ama yolunda.", "Bir şey lazım mı kasabadan?|Yok, sağ ol. Düşünmen yeter.", "Hava nasıl olacak dersin?|Böyle gider birkaç gün."],
  "SMALL_TALK.kid": ["Okulda ne öğrendin bugün?|Pencereden dışarı bakmayı.", "Neden çamur içindesin?|Yer ıslaktı, ben de düştüm. Üç kere.", "Cebin niye kıpırdıyor?|O Vali. Kurbağam.",
    "Bana bir masal anlat.|Bir varmış bir yokmuş, bir at varmış. Bitti.", "En korktuğun şey ne?|Teyzemin öpmesi.", "Şekerin var mı?|Vardı. Sorman geç oldu.",
    "Kaç yaşındasın?|Yarın altı buçuk!"],
  "SMALL_TALK.friend": ["Bir isteğin var mı?|Var. Kendine dikkat et. Bu kadar.", "Beni ilk gördüğünde ne düşündün?|Bu ya beş gün kalır ya beş yıl, dedim.",
    "Sana güvenebilir miyim?|Paranla değil. Sırrınla evet.", "Akşama ne yapıyoruz?|Sen anlatıyorsun, ben inanmıyorum. Her zamanki gibi.",
    "Bir gün gidersem?|Bir tabak fazla koymaya devam ederim. Alışkanlık.", "Bugün moralim bozuk.|Gel otur. Konuşma. Ben de konuşmam.",
    "İyi misin?|İyiyim. Sen gelince daha iyi oldum.", "Akşam uğrayayım mı?|Uğra tabii. Yemek var."],
  "SMALL_TALK.busy": ["Seni oyalamayayım.|Oyala, oyala. Dönünce iki iş var.", "Bugün hep koşuyorsun.|Dün yürüdüm, yetişmedi."],
  "SMALL_TALK.rain": ["Neden gülüyorsun yağmurda?|Kuyuyu kazarken susuzluktan ağlamıştım.", "Şapkan küçük kalmış.|Islanınca çekti. Kafam aynı."],
  "SMALL_TALK.night": ["Karanlıktan korkar mısın?|Karanlıktan değil, içindeki sandalyeden. Dizimi çarptım.", "Şu ışık ne?|Fırıncı. Dünya uyurken ekmek yapar."],
  "SMALL_TALK.grumpy": ["Seni ne mutlu eder?|Bu soruların bitmesi.", "Hep böyle mi bakarsın?|Hayır. Bu iyi günüm.", "Hiç gülmez misin?|Güldüm. Bin sekiz yüz seksen birde.",
    "Yardım edeyim mi?|Yardım edenler yüzünden iki kere yapıyorum."],
  "SMALL_TALK.shy": ["Hep kenarda duruyorsun.|Kenar... rahat. Kimse çarpmıyor.", "Şarkı söylediğini duydum.|Sen... duydun mu? Bir daha söylemem.",
    "Dansa gelir misin?|Gelirim. Duvarın yanında dururum ama."],
  "SMALL_TALK.gossip": ["Bana bir şey anlat.|Kimden başlayayım? Alfabetik mi, ayıbına göre mi?", "Benim için ne diyorlar?|İyi mi olsun, doğru mu?",
    "Bunu kimden duydun?|Duymadım. Pencereden gördüm. Tesadüfen. Bir saat."],
  "SMALL_TALK.jolly": ["Bana bir fıkra anlat.|Bir adam bir atı satmış. At geri gelmiş, adamı şikâyet etmiş.", "Keyfin hep yerinde.|Bir kere kaybettim, evin altından çıktı.",
    "Şu ezgi neydi?|Kendim uydurdum. Sonunda hep öksürük var."],
  "SMALL_TALK.pious": ["Hep dua mı edersin?|Eğilmişken yerden düğme de topluyorum.", "Günahın var mı?|Komşunun turtası. Pencereye koymasaydı.",
    "Korkunca ne yaparsın?|Üçe kadar sayar, birine güvenirim."],
  "SMALL_TALK.plain": ["İşler nasıl?|Dünkü gibi. Yarın da öyle olsa razıyım.", "Sıkılmıyor musun burada?|Sıkılmak için vakit lazım.", "En büyük derdin ne?|Şu tahta. Her basışta gıcırdıyor."],
  "SMALL_TALK.keeper": ["Dükkânı kim kurdu?|Babam. Tabelayı ben astım, o yüzden yamuk.", "En çok ne satıyorsun?|Bakmak bedava. En çok ondan gidiyor.",
    "Hırsız geldi mi hiç?|Bir kere. Acıyıp ekmek bıraktı.", "En tuhaf müşterin kimdi?|Tek çizme isteyen. İki ayağı vardı."],
  "SMALL_TALK.employee": ["Patronun nasıl biri?|Arkanda mı? Değilse eh işte.", "Kendi dükkânını açar mısın?|Adını bile buldum. Bir para, bir de dükkân eksik."],
  "SMALL_TALK.laborer": ["Bu sandıkta ne var?|Bilmem. Sallayınca küfrediyor.", "Belin ağrımıyor mu?|Ağrıyor. Ona da ücret ödemiyorlar."],
  "SMALL_TALK.sweeper": ["Bir günde kaç lamba yakıyorsun?|On iki. Rüzgâr da söndürüyor, ödeşiyoruz.", "Yerde en tuhaf ne buldun?|Bir takma diş. Sahibi gülümseyerek geldi. Eksikti."],
  "SMALL_TALK.homemaker": ["Bugün ne pişiyor?|Fasulye. Dün de fasulyeydi, adını değiştirdim.", "Evde kaç kişisiniz?|Yemekte altı, bulaşıkta bir."],
  "SMALL_TALK.drifter": ["Neden bir işe girmiyorsun?|Girdim. Çıkışı daha güzeldi.", "Nerede yatıyorsun?|Gökyüzünün ucuz tarafında.",
    "En güzel gün hangisiydi?|Birinin yanlışlıkla iki yemek verdiği gün."],
  "SMALL_TALK.miner": ["Aşağısı nasıl?|Karanlık, ıslak, alçak. Yemek molası güzel.", "Zengin oldun mu?|Başkasını ettim.", "Korkmuyor musun?|Korkan uzun yaşar. Ben çok korkarım."],
  "SMALL_TALK.elder": ["Eskiden nasıldı buralar?|Daha az tabela, daha çok geyik.", "Gençken ne iş yapardın?|Koşardım. Neden bilmem.", "Bana bir şey öğret.|Dinle. Tamam, öğrendin."],
  "SMALL_TALK.farmhand": ["Tarlada bugün ne vardı?|Taş. Her yıl taş çıkıyor. Sanki ekiyoruz.", "Hayvanlarla aran nasıl?|İnek dinler. İnsan başını sallar."],
  "SMALL_TALK.dockhand": ["Gemiler nereye gidiyor?|Bir yere. Hep daha iyi bir yere.", "Yüzme bilir misin?|Bilirim diye işe aldılar. Bilmiyorum."],
  "SMALL_TALK.lumberman": ["Kaç ağaç kestin?|Hepsinden özür diledim, sayısını bilmem.", "Ormanda ne duyarsın?|Hiçbir şey duymazsan koş."],
  "TALKS.jolly": ["Gözüme bir şey kaçtı.|Ne kaçtı?|Senin yüzün.|Of, git işine!", "Bahse var mısın?|Neye?|Hayır diyemeyeceğine.|Hayır.|Beş sent!"],
  "TALKS.grumpy": ["Gülümsedin mi sen?|Gaz.|Ha, tamam.", "Güzel gün.|Daha bitmedi."],
  "TALKS.gossip": ["Kimseye söyleme ama...|Söylemem.|Sen de mi söylemezsin? O zaman niye anlatayım?", "{x} yeni perde almış.|Kırmızı mı?|Kırmızı.|Biliyordum!",
    "Dün gece kiminle yürüyordun?|Gölgemle.|Gölgenin şapkası vardı."],
  "TALKS.shy": ["Bir şey söyleyecektin.|Yok. Yani... var.|Söyle.|Sonra."],
  "TALKS.pious": ["İlahiyi yanlış söyledin.|Tanrı anladı.|Peder anlamadı."],
  "TALKS.plain": ["Çivi kaldı mı?|İki tane.|Biri bana, biri sana.|Neye yeter ki?|Bir tabloya."],
  "TALKS.farmhand": ["İnek bana bakıyor.|Sağma vakti.|Bana öyle bakmıyordu eskiden.", "Sabanı kim kırdı?|Taş.|Taşı kim ekti?"],
  "TALKS.employee": ["Bugün kim açtı?|Ben.|Kim kapatacak?|Yine ben.|Aradaki kimdi?"],
  "TALKS.keeper": ["Terazin doğru mu tartıyor?|Doğru.|Benim lehime mi, senin lehine mi?|Bakış açısına bağlı.",
    "Bu kumaş solar mı?|Solmaz.|Geçen de öyle dedin.|O kumaş solmuyordu, gömlek eskidi."],
  "TALKS.midday": ["Ekmeğini böl.|Yarısı mı?|Büyük yarısı.", "Bu gölge benim.|Üstünde adın mı yazıyor?|Az önce oturduğum yer hâlâ sıcak."],
  "TALKS.any": ["Kapını tamir ettin mi?|Ettim. Şimdi açılmıyor.|Önceden?|Kapanmıyordu.", "Bu ne kokusu?|Yeni sabun.|Ne kokuyor bu?|Eski sabun.",
    "Dişin nasıl?|Çektirdim.|Acıdı mı?|Doktoru mu, beni mi?", "Seninki yürümeye başladı mı?|Koşuyor.|Ne güzel.|Hep kapıya doğru.",
    "Rüyamda seni gördüm.|Ne yapıyordum?|Borcunu ödüyordun.|Rüya işte.", "Kedin yine bizim çatıda.|O kedi benim değil.|Senin kapında yiyor.|Misafir.",
    "{x} at almış.|Hangi parayla?|Benimkiyle galiba.", "Yeni kitap geldi mi?|Geldi. Sonunu okudum.|Nasıl bitiyor?|Kapakla.", "Kırk yıldır aynı şapka.|Kırk yıldır aynı kafa.",
    "Sandalyeyi kim oynattı?|Kimse.|Ben otururken burada değildi.|Sen oturmadan önce de.", "Bana güveniyor musun?|Ne kadar lazım?|Üç dolar.|Hayır.",
    "Şu bulut neye benziyor?|Bulut.|Sende hiç hayal yok.|Büyük bir bulut.", "Mum mu yaktın gündüz?|Kokusu için.|Ne kokusu?|Mum.",
    "Annen nasıl?|İyi. Seni soruyor.|Ne diyor?|Tabağımı geri getirsin diyor.", "Saat kaç?|Güneşe göre üç.|Saate göre?|Saat güneşe bakıyor zaten.",
    "Balık tuttun mu?|Şu kadar.|Kaç tane?|Şu kadar bir tane.|Göster.|Kaçtı.", "Bu sokağa bir ağaç lazım.|Sulayan olursa.|Yağmur sular.|O zaman yağmur diksin.",
    "Kavga mı ettiniz?|Hayır, konuştuk.|Tabak uçtu.|Yüksek sesle konuştuk.", "Yeni köpeğin ısırır mı?|Tanıyınca ısırmaz.|Ne zaman tanır?|Isırınca.",
    "Bunu sen mi diktin?|Belli mi?|Bir kolu uzun.|O taraf rüzgâr alıyor."],
  "TALKS.morning": ["Horoz seninki mi?|Benim.|Satar mısın?|Ne yapacaksın?|Çorba.", "Gözlerin şişmiş.|Bebek üç dişini birden çıkarıyor.|Allah yardımcın olsun.|Bana değil, komşulara söyle."],
  "TALKS.evening": ["Dükkânı kilitledin mi?|Kilitledim.|Anahtar nerede?|...İçeride.", "Bugün ne kazandın?|Bir dost.|Para olarak?|Hiç."],
  "TALKS.night": ["Fenerin titriyor.|Elim titriyor.|Soğuktan mı?|Senden. Arkamdan gelme öyle.", "Kim var orada?|Ben.|Ben kim?|Bilmiyorsam başımız dertte."],
  "TALKS.rain": ["Çatıyı onaracaktın.|Yağmur yağarken olmaz.|Yağmazken?|O zaman akmıyor.", "Bu şemsiye kimin?|{x} unutmuş.|Verecek misin?|Yağmur dinince."],
  "TALKS.hot": ["Terin damlıyor.|Erimekteyim.|Benden geriye şapka kalır.", "Kuyuya gidiyor musun?|Gidiyorum.|Bana da bir kova.|İçine mi, üstüne mi?"],
  "TALKS.cold": ["Kaç kat giydin?|Dört.|Ben beş.|Kolunu indirebiliyor musun?|Hayır.", "Soba yanıyor mu?|Yanıyor.|O zaman bu titreme niye?|Sobanın yeri belli, benim yerim değil."],
  "TALKS.sunday": ["Bugün vaaz neydi?|Günah.|Ne dedi?|Karşıymış.", "Bağış kutusuna düğme atmışlar.|Kim?|Gömleğin açık, {x} mi bilmem."],
  "TALKS.laborer": ["Kaldır diyince kaldır.|Dedin mi?|Şimdi diyorum.|Şimdi ayağım altında.", "Bu sandık dün buradaydı.|Evet.|Önceki gün de.|Evet.|Taşımayacak mıyız?|Taşıdık. Geri istediler."],
  "TALKS.elder": ["Eskiden kışlar kıştı.|Yazlar?|Onlar da kıştı.", "Kulağım ağır işitiyor.|Hangi kulağın?|Çarşamba.", "Bizden kim kaldı?|Sen, ben, {x}.|{x} öldü.|Demin selam verdi."],
  "TALKS.kid": ["Ben görünmezim.|Seni görüyorum.|Hayır, tahmin ediyorsun.", "Solucanı yersen sana bilyemi veririm.|Kaç bilye?|Üç.|Ver solucanı.",
    "Benim babam seninkinden güçlü.|Benimki seninkinden uzun.|Benimki uyurken horluyor!|...Tamam, sen kazandın.",
    "Ay bizi takip ediyor.|Hayır, beni ediyor.|Ayrılalım, görürüz."],
  "TALKS.miner": ["Kazmamı gördün mü?|Hangisi?|Sapı kırık olan.|Hepsinin sapı kırık.", "Bugün ne çıktı?|Su.|Başka?|Biz."],
  "TALKS.drifter": ["Akşam yemeği?|Sende ne var?|İştah.|Bende de kaşık.", "Bu kapı açık mı?|Artık açık.|Ben bir şey görmedim."],
  "TALKS.dockhand": ["Halatı bağladın mı?|Bağladım.|Gemiye mi?|...Bir bakayım.", "Denizde ne yersiniz?|Balık.|Karada?|Balık hariç her şey."],
  "TALKS.lumberman": ["Düşüyor diye bağırdın mı?|Bağırdım.|Ne zaman?|Düştükten sonra.", "Baltayı ödünç ver.|Son ödünç alan kimdi?|Bendim.|O zaman sende."],
  "TALKS.good": ["{ad} bana selam verdi.|Bana da.|Benimki daha uzundu.", "{ad} burada kalır mı dersin?|Atının nalına bak.|Ne olmuş?|Yeni çakılmış. Gidiyor.|Ya da dönmüş."],
  "TALKS.bad": ["Pencereyi kapat.|Niye?|{ad} geçiyor.|Perdeyi de.", "{ad} sana ne dedi?|Günaydın.|Başka?|Yetmedi mi?"],
  "TALKS.gunfire": ["Duydun mu onu?|Neyi?|Üç el ateş.|Ben iki saydım.|Birini sen yemişsin o zaman."],
  "TALKS.death": ["Tabutçu bugün gülümsüyordu.|Ayıp.|Aldırma, her gün ağlasa kim dayanır."],
  "TALKS.gallop": ["Tozu yuttun mu?|Yuttum.|Ne tadı var?|Acele."],
  "TALKS.grow": ["Bugün üç yabancı gördüm.|Ben beş tane gördüm.|Biri sensin zaten, daha dün geldin."],
  "TALKS.decline": ["Dükkânın önünde ot bitmiş.|İyi, keçi getiririm.|Müşteri niyetine?"],
  "CHAT.any": ["Bıçağın keskin mi?|Sor parmağıma.", "Yeni kiracı nasıl?|Sessiz. Fazla sessiz.", "Un kaça olmuş?|Sormadım, korktum.", "Kar yağar mı bu yıl?|Sincaba sor, o topluyor.",
    "Çayın var mı?|Var. Su yok.", "Bu taraf mı kısa, o taraf mı?|İkisi de bizim eve çıkmıyor.", "Kuyunun ipi kopmuş.|Kova?|Onunla gitti.",
    "Gömleğin ters.|Bir hafta daha giyerim o zaman.", "Dün neredeydin?|Buradaydım. Sen neredeydin?", "Kime bakıyorsun?|Kimseye. Güzel bakıyorum ama."],
  "CHAT.rain": ["Atı içeri aldın mı?|Aldım. Hanım dışarıda kaldı.", "Nehir taşar mı?|Taşarsa balık ayağına gelir."],
  "CHAT.hot": ["Çeşme sıcak akıyor.|Kahve at içine.", "Tavuklar gölgede.|Akıllılar demek."],
  "CHAT.cold": ["Bıyığın donmuş.|Kırılmasın, gülme.", "Kovadaki su taş olmuş.|Taşıması kolay."],
};
const CTX = {
  yeni: ["Yenisin. Bankın soluna otur, sağı kırık.", "Daha ayakkabının tozu bizim tozumuz değil.", "Yeni yüz! Kahveni saloonda iç, yemeğini otelde ye. Tersi olmaz."],
  eski: ["Sen de buranın direği oldun artık.", "Bir yıl oldu mu? Bana hep buradaymışsın gibi geliyor.", "Eskiden sana yabancı derdik. Şimdi yabancılar sana soruyor."],
  ev: ["Penceren açık kalmış, kedi girmiştir.", "Evin bacası güzel tütüyor. Odun kimden?", "Komşu olduk, artık tuz isterim senden."],
  dukkan: ["Senin dükkânda kuyruk vardı. Ben de girdim, ne satıldığını bilmeden.", "Tezgâhtarın iyi. Bozuğu iki kere sayıyor.",
    "Senin dükkânın tabelası buradan okunuyor. Gözüme rağmen.", "Fiyatların düştü mü, yoksa ben mi zenginleştim?"],
  yardim: ["Yolda birini kurtarmışsın. Yolda! Kim durur ki artık?", "Yaralıya bandaj sarmışsın. Doktor biraz alındı.", "Senin için iyi diyorlar. Ben de itiraz etmedim."],
  yangin: ["Yangında kovayı en hızlı sen taşımışsın. Bizimki delikmiş.", "Duman kokusu gitti ceketinden. Güzel iş çıkardın o gün."],
  avci: ["O ayıyı gerçekten tek başına mı vurdun? Ayı ne dedi?", "Postlarını gördüm. Kapıma bir tane assam kimse gelmez."],
  balik: ["Balıkların boyu her anlatışta uzuyor, biliyorsun.", "Nehre selam söyle, iki kere uğradım, bir şey vermedi."],
  kumar: ["Masadan kalkarken gülüyordun. Öbürleri gülmüyordu.", "Seninle kart oynamam. Ailem var."],
  yaris: ["Yarışta sana oynayacaktım, param yoktu. Yine sevindim.", "O at uçuyordu. Sen de tutunuyordun."],
  odul: ["Şerif senin getirdiğin adamı hâlâ anlatıyor.", "Bir haydut eksildi, kapımın sürgüsünü yağladım."],
  tren: ["Trene çok biniyorsun. Biletçi adını ezberlemiş."],
  hazine: ["Kazma ile dolaşıyormuşsun dağda. Ya bahçıvansın ya da şanslı."],
  zengin: ["Bu kumaş buradan değil. Dokunabilir miyim?", "Kasabanın yarısını almışsın diyorlar. Benim yarım duruyor mu?"],
  evli: ["Evdekine selam söyle. Turtayı beğendiyse tarifi vermem.", "Evlilik yaramış. Düğmelerin tam."],
  cocuk: ["Ufaklık sana benziyor. Bağırırken."],
  korku: ["Yolu sana bırakıyorum. Sakin sakin. Bak, gidiyorum.", "Adını evde söylemiyoruz. Çocuk ağlıyor.", "Senden korkmuyorum. Uzaktan."],
  at: ["{cins} mı bu? Dişlerine baktın mı?", "{at} yorulmuş. Gözünden belli.", "Şu dona bak! {don}, değil mi? Babamın da vardı.", "{at} beni tanıdı. Ya da cebimdeki elmayı."],
  giysi: ["{ceket} yakışmış. Kumaşı kimden?", "Benim de bir {ceket} vardı. Güveler daha çok sevdi.", "Terzi {ceket} diye övünüyordu, demek bu o."],
  sapka: ["{sapka} mı o? Rüzgârda tut, peşinden koşan çok oldu.", "Şapkan senden önce giriyor sokağa."],
  bahar: ["Çatının altına kırlangıç yuva yapmış. Kapıyı arkadan kullanıyoruz.", "Bahar geldi, çizmem kurudu. İkisi aynı gün.", "Tohum aldım. Ne tohumu olduğunu çıkınca göreceğiz.",
    "Her yer çiçek. Hapşu! Çok güzel."],
  yaz: ["Dereye giriyor çocuklar. Ben de girecektim, gören olur.", "Yazın günler uzun. İş de onu bildi.", "Karpuzu kuyuya sarkıttım. Akşama gel."],
  guz: ["Yapraklar dökülüyor. Süpürgem beni görünce saklanıyor.", "Kış için odun diziyorum. Üç sıra oldu, dördüncüsü yıkıldı.", "Elmalar bitti, turtalar başladı."],
  kis: ["Kapının önünü sabah açtım, öğlen yine kapandı.", "Kışın herkes komşusunu sever. Sobası varsa.", "Kar yağınca kasaba susuyor. En çok onu severim."],
  yuzyil: ["Telefon diyorlar. Boston'daki kız kardeşim buradan duyulacakmış. Zaten duyuluyordu.", "Atsız araba gördüm. At utandı, ben utandım.",
    "Yeni yüzyıl dediler, sabah kalktım, aynı kova."],
  harlow: ["Demiryolu Harlow'a para getirdi. Bir de düdük.", "Bizim ovada rüzgâr durmaz. Şapkanı bağla.", "Sığır günü gelme, sokakta yürüyemezsin.",
    "Harlow'da kaybolmak zor. Dört köşe, bir çan."],
  stclement: ["Rıhtımda dilenci bile Fransızca biliyor.", "Saint Clement'te iki tür insan var: gemisi gelen, gemisini bekleyen.", "Şu büyük evlerin perdeleri hiç açılmaz.",
    "Burada kahvenin yanında haber de satarlar."],
  dustcreek: ["Dust Creek'te dere yok. Toz var. Adın yarısı doğru.", "Akrep çizmeyi sever. Giymeden silkele.", "Burada gölge kiraya verilir.", "Kanun ayda bir uğrar, o da su içmeye."],
  silverridge: ["Silver Ridge'de gümüş dağın içinde, para saloonda.", "Burada merdivensiz ev yok. Dizlerini koru.", "Patlama sesi duyarsan korkma. İki duyarsan kork.",
    "Hava ince burada. Kavga kısa sürüyor."],
  cedarfalls: ["Cedar Falls'ta her şey tahtadan. Kahve hariç. Bazen o da.", "Bıçkıhane susunca hepimiz uyanıyoruz.", "Ormana girersen ıslık çal. Kurt müzik sevmez.",
    "Burada komşunu görmezsin, dumanını görürsün."],
  cypressbend: ["Timsaha adını sorma, elini sorar.", "Sivrisinekler geldi. Biz de yemeğiz artık.", "Cypress Bend'de tabut taşlı gömülür, yoksa yüzer.",
    "Sis çökünce sesine doğru yürü. Işığa değil."],
};
const KEEP = {
  saloon: ["Bardak temiz. Sorarsan diye söylüyorum.", "Viski, bira, dert. Üçünü de dinlerim.", "Piyanist bugün ayık. Fırsat bu.",
    "Dün gece iki sandalye kırıldı. İkisi de aynı kafada."],
  doctor: ["Dilini çıkar. Yok, selam veriyorum sandın.", "Sağlıklı görünüyorsun. Bu benim işime yaramaz.", "Kaşınıyorsa kaşıma. Acıyorsa bastırma. Bitti, bedava."],
  armsworks: ["Gürültüye alışırsın. Alışınca da sessizlik uyutmaz.", "Kömür biterse biz de biteriz. Bu kadar basit.", "Elini kayıştan uzak tut. Kayış özür dilemez.", "Haftada bir namlu geri gelir. Onu da hep aynı adam getirir."],
  gunsmith: ["Namluyu bana değil, duvara. Sağ ol.", "Silahını en son ne zaman temizledin? Hayır, sevmek sayılmaz.", "Sessiz müşteri severim. Kurşun yeterince konuşuyor."],
  butcher: ["Taze. Bu sabah bana bakıyordu.", "Bıçaklarım keskin, fiyatlarım kör.", "Köpekler dükkânımı sever. Müşteri diye yazıyorum."],
  stable: ["Atına bakayım. Sana değil, ona soracağım nasılsın diye.", "Şu boksta biri var, kapıyı açma. Isırıyor. Adı Melek.", "Saman taze, su soğuk. Keşke ben de at olsam."],
  hotel: ["Üç numara rahat, dört numara horluyor.", "Yatak bitsiz. Yazılı garanti veremem.", "Kahvaltı yedide. Yedi buçukta kalmaz."],
  general: ["Un, çivi, tuz, dedikodu. Sonuncusu bedava.", "Bir şey arıyorsan üst raf. Her şey üst rafta. Nedense.", "Kavanozdaki şekerler için yaş sınırı yok."],
  church: ["İçeride sıra boş. Dışarıda dert çok.", "Çanı sen mi çaldın dün gece? Biri çaldı."],
  barber: ["Otur. Kıpırdama. Yutkunma da.", "Saçın kendi kararını vermiş. Bir de ben konuşayım.", "Kulaklar dahil fiyat aynı."],
  tailor: ["Kolunu kaldır. Öbürünü. Ah, düzgün dikmişim.", "Bir düğmen ağlıyor. Getir, dikeyim.", "Yeni kumaşlar geldi. Ekose bu yıl konuşuluyor."],
  bank: ["Paranız güvende. Kapı kalın, ben inceyim.", "Gülümsüyorum çünkü faiz işliyor."],
  bakery: ["Sıcak! Parmağını yakarsın dedim. Yaktın.", "Sabah üçte kalkıyorum. Saat bana kızıyor."],
  smith: ["Kıvılcıma bakma, gözünü alır. Güzel ama.", "Kapı menteşesi mi, kılıç mı? Kılıç yapmıyorum."],
  post: ["Mektubun yok. Üzülme, benim de yok.", "Tel tıkırdıyor. Ya haber ya fare."],
  gas: ["Kontağı kapat, sigaranı da. İkisi birden olmaz.", "Eskiden saman satardım. At daha az masraflıydı, doğruya doğru.", "Yağına da bakayım mı? Bakmayı biliyorum, değiştirmeyi öğreniyorum."],
  laundry: ["Kırmızıyla beyazı karıştırma dedim. Bak, pembe şerif oldu.", "Cebini boşalt. Geçen hafta bir kurbağa yıkadım."],
};
const LIFE = {
  yurt: { q: ["Nerelisin sen?", "Aslen nereden geldin?", "Doğduğun yer nasıldı?"],
    a: ["Missouri. Nehir evin içinden geçerdi, bazı yıllar.|Nehri özlüyor musun?|Sesini. Kilerdeki balıkları değil.",
      "Bir gemide doğmuşum. Hangi ülkenin suyu, kimse bilmiyor.|Hiç öğrendin mi hangi sular olduğunu?|Annem mavi derdi. Yetti bana.",
      "Ohio. Tabak gibi düz bir yer. Tepe görünce ağladım.|Şu tepelere çıktın mı?|Çıktım. Öbür yanında bir tepe daha var!",
      "İrlanda. Yağmuru burada anlatıyorum, inanmıyorlar.|Dönmek ister misin?|Rüyamda dönüyorum. Bileti ucuz.",
      "Bir haritada olmayan köy. Haritacı gelmiş, beğenmemiş.|Köyünden haber var mı?|Haritaya girmiş. Yanlış yere yazmışlar.",
      "Texas. Oradan kısa boylu tek kişi benim.|Boyun hâlâ dert mi?|Hayır. Kurşunlar üstümden geçiyor.",
      "Bu sokakta. Şu evde. Şu pencerenin arkasında.|Hiç başka yerde uyumadın mı?|Bir kere uyudum. Horoz yabancıydı, kalkamadım.",
      "Almanya'dan geldik. Babam üç kelime bilirdi, üçü de ekmek.|Babanın kelimeleri çoğaldı mı?|Beş oldu. İkisi de peynir.",
      "Boston. Oradan niye ayrıldım? Çünkü oradaydı.|Boston'dan mektup geliyor mu?|Geliyor. Hepsi dön diyor. Hepsinde hesap pusulası var.",
      "Kansas. Hortum evimizi aldı, tavukları bıraktı.|Evi bulabildiniz mi?|Kapısını buldum. Hâlâ kilitliydi.",
      "Yetimhanede büyüdüm. Kırk kardeş, tek pencere.|Oradan kimseyi görüyor musun?|Birini. Bankacı olmuş. Bana kredi vermedi.",
      "Meksika sınırında. Sınır bir gece yer değiştirmiş, biz uyurken.|Hangi yanda uyandınız?|Annem kahvaltıya bakıp karar verdi."] },
  is: { q: ["Bundan önce ne yapardın?", "Hep bu işi mi yaptın?", "İlk işin neydi?"],
    a: ["Sirkte atlara su verirdim. Bir gece aslanın kovasını karıştırdım.|Aslan ne oldu?|İçti. Teşekkür etmedi.",
      "Telgraf çekerdim. Kötü haberi yavaş yazardım, belki değişir diye.|Hiç değişti mi?|Bir kere. Adam ölmemiş, uyuyormuş.",
      "Sığır sürdüm. Üç bin sığır, bir türkü. Hepsi ezberledi.|O türküyü hâlâ söyler misin?|Söylersem inekler toplanıyor.",
      "Tabut yapardım. Kimse şikâyete gelmedi.|Neden bıraktın?|Ölçü alırken bana bakmaya başladılar.",
      "Sınıfta öğretmendim. Şimdi çocuklar beni görünce hâlâ dik oturuyor.|Seni hatırlayan var mı?|Biri. Hâlâ sekiz kere yediyi bilmiyor.",
      "Nehir gemisinde aşçıydım. Fare bile kilo aldı.|En iyi yemeğin neydi?|Yangın gecesi. Her şey tam pişmişti.",
      "Savaşta trampetçiydim. On üç yaşındaydım. Hâlâ gök gürleyince elim oynuyor.|Trampet duruyor mu?|Duruyor. Kedi içinde uyuyor. İyi oldu.",
      "Fotoğrafçının yanında çalıştım. Herkese gülümseme derdim.|Kendi fotoğrafın var mı?|Var. Arkada, bulanık olan benim.",
      "Demiryoluna ray döşedim. Altı yüz kilometre. Trene hiç binmedim.|Binmek istemez misin?|İsterim. Ama her çiviyi tanıyorum, uyuyamam.",
      "Kumar masasında kâğıt dağıtırdım. On parmağımla ayrıldım, az şey değil.|Hâlâ oynar mısın?|Oynamam. Bakarım. Bakmak bedava.",
      "Bir zenginin kapısını açardım. Kapı benden iyi giyinirdi.|O evi özlüyor musun?|Kapının kolunu. Pirinçti.",
      "İlaç satardım, at arabasından. Şişelerde ne vardı, sorma.|Bir şikâyet eden oldu mu?|Saçı çıkan bir kel. Kaşlarında çıkmıştı."] },
  merak: { q: ["Boş vaktinde ne yaparsın?", "İşten sonra neyle uğraşırsın?", "Bir merakın var mı?"],
    a: ["Düğme biriktiriyorum. Üç yüz on iki tane. Hepsinin bir sahibi vardı.|Koleksiyon büyüdü mü?|Üç yüz on üç. Seninkine göz dikmiştim, bak eksik mi?",
      "Keman çalıyorum. Komşu taşındı.|Yeni komşu nasıl?|Sağır. Çok iyi insan.",
      "Tahtadan kuş oyuyorum. Bir de ördek yaptım, o da kuş oldu.|Kuşlardan birini görebilir miyim?|Sattım. Müşteri at sandı, bozmadım.",
      "Yıldızlara ad veriyorum. Gökbilimciler bilmiyor henüz.|Yeni bir yıldız buldun mu?|Buldum. Yürüyordu. Fenermiş.",
      "Reçel yapıyorum. Bir kavanozu sekiz yıldır açılmıyor.|O kavanoz açıldı mı?|Kapağını değil, camını açtık.",
      "Satranç oynuyorum, kendimle. İki ay küs kaldık.|Kim kazanıyor?|Öteki. Hile yapıyor.",
      "Günlük tutuyorum. Her gün aynı şey yazıyor: hava güzel.|Dün ne yazdın?|Hava güzel. Yağmur vardı ama bozmak istemedim.",
      "Balığa giderim. Balıklar da gelir. Kimse kimseyi rahatsız etmez.|Hiç tuttun mu?|Bir çizme. Tekini arıyorum.",
      "Kabak yetiştiriyorum. Geçen yılki kapıdan çıkmadı.|Bu yılki nasıl?|Kapıyı büyüttüm.",
      "Dans ederim. Mutfakta. Işık yokken.|Hâlâ dans ediyor musun?|Dün masaya çarptım. Masa iyi, sağ ol.",
      "Saat tamir ederim. Hepsi çalışıyor. Hepsi başka saatte.|Birini denk getirebildin mi?|İkisini. Biri durdu ama.",
      "Mektup okurum. Başkalarının değil! Kendi eski mektuplarımı.|Son okuduğun ne diyordu?|Yakında görüşürüz diyordu. On bir yıl olmuş."] },
  dert: { q: ["Yüzün düşünceli. Ne var?", "Uykunu ne kaçırıyor?", "Bir derdin var gibi."],
    a: ["Çatıdaki kiriş çatladı. Her gece dinliyorum.|Kiriş ne oldu?|Altına bir direk koydum. Şimdi direği dinliyorum.",
      "Kardeşim batıya gitti. Son mektubu iki yıl önceydi.|Kardeşinden haber var mı?|Bir kart geldi. Üstünde palmiye var. Yaşıyor demek.",
      "Bankaya borcum var. Bankacı bana hâl hatır soruyor, en çok ondan korkuyorum.|Borç nasıl?|Yarısı bitti. Bankacı daha az gülümsüyor.",
      "Gözlerim zayıflıyor. Geçen gün bir çuvala günaydın dedim.|Gözlerin nasıl?|Gözlük aldım. Aynaya baktım, geri verecektim.",
      "Kuyunun suyu azalıyor. Kimseye söylemedim.|Kuyu nasıl?|İki metre daha kazdım. Su da benden korkmuş, geldi.",
      "Oğlan silah istiyor. On iki yaşında. Ne diyeceğimi bilmiyorum.|Oğlana ne dedin?|Önce şu odunları bitir dedim. Hâlâ bitirmedi, şükür.",
      "Biri geceleri kümesin yanında dolaşıyor. İzleri küçük.|Kümesteki kimmiş?|Komşunun kızı. Tavuklara masal okuyormuş.",
      "Elim titremeye başladı. İnce iş yapamıyorum.|Elin nasıl?|Doktor bir ot verdi. Tadı kötü, el durdu.",
      "Bir söz vermiştim, tutamadım. O kişi de artık yok.|O sözü düşünüyor musun hâlâ?|Mezarına gittim, anlattım. Hafifledim biraz.",
      "Atım yaşlandı. Satamam da, vuramam da.|Yaşlı at ne yapıyor?|Bahçede. Komşunun çocuklarına kızıyor. Keyfi yerinde."] },
  dilek: { q: ["Bir dileğin olsa ne dilerdin?", "Paran olsa ilk ne yapardın?", "On yıl sonra neredesin?"],
    a: ["Bir piyano. Çalmayı bilmiyorum, dursun yeter.|Piyano ne oldu?|Tuşlarından birini buldum. Başlangıç.",
      "Trene binip son durağa kadar gitmek.|Bindin mi trene?|Bir durak gittim. Yürüyerek döndüm. Güzeldi.",
      "Annemin adına bir taş diktirmek. Tahtası çürüdü.|Taş hazır mı?|Harfleri kendim kazıyorum. M'deyim.",
      "Beş dönüm toprak. Bir köpek. Bir de sessizlik.|Toprağı alabildin mi?|Köpeği aldım. Sessizlik gitti.",
      "Bir kitabın içinde adımın geçmesi.|Adın bir kitapta geçti mi?|Veresiye defterinde. Sayılır mı?",
      "Kızımın okuma yazma bilmesi. Ben bilmiyorum.|Kızın okuyor mu?|Bana okuyor. Yanlış okuyunca anlıyormuş gibi yapıyorum.",
      "Karı görmediğim bir yer. Ayaklarım rica ediyor.|Sıcak bir yer buldun mu?|Fırıncının yanı. Kira istemiyor.",
      "Birinin kapımı çalıp seni özledim demesi.|Kapını çalan oldu mu?|Oldu. Yanlış kapıymış. Yine de çay içtik.",
      "Bir gün uyanıp hiçbir yerimin ağrımaması.|Ağrıların nasıl?|Dün bir saat geçti. O kadar korktum ki geri geldi.",
      "Fotoğraf çektirmek. Bütün aile, aynı karede.|Fotoğraf çektirdiniz mi?|Çektirdik. Köpek net çıktı."] },
  ilk: { q: ["{k} kasabasına nasıl geldin?", "Neden burada kaldın?", "İlk günün nasıldı burada?"],
    a: ["Atım burada durdu. Ben de tartışmadım.", "Posta arabası beni unuttu. İkinci gün sevdim.", "Bir geceliğine gelmiştim. Otelci faturayı hâlâ saklıyor.",
      "İlk gün biri bana ekmek verdi, parasını istemedi. Bitti iş.", "Yanlış trene bindim. Doğru yerde indim.", "Yağmurdan kaçıyordum. Bir sundurma buldum, altında bir iş vardı.",
      "Birini arıyordum. Bulamadım. Aramayı bıraktığım yer burası.", "{k} o zaman altı evdi. Yedincisi benimki.", "Altın var dediler. Çamur vardı. Çamurla ev yaptım.",
      "Bir düğüne geldim. Gelin kaçtı, ben kaldım."] },
  yurek: { q: ["Sevdiğin biri var mı?", "Hiç âşık oldun mu?"],
    a: ["Var. Kendisi bilmiyor. Köpeği biliyor.|Söyledin mi ona?|Köpeğine söyledim. Kuyruk salladı.",
      "Bir kere. Treni beklemedi.|Hâlâ düşünüyor musun?|Düdük çalınca. Günde iki kere.",
      "On yedi yaşındaydım. Bana bir mendil verdi. Hapşırdım, geri istedi.|Mendil sende mi?|Yok. Ama hapşırınca aklıma geliyor.",
      "Var. Her sabah aynı saatte geçiyor. Ben de her sabah aynı saatte süpürüyorum.|Konuştunuz mu?|Yeriniz tertemiz, dedi. İki gündür uyumuyorum.",
      "Evlendim. Otuz yıl. İki kere kavga ettik, biri hâlâ sürüyor.|Kavga bitti mi?|Neyin kavgası olduğunu unuttuk. Berabere.",
      "Bir şarkıcıydı. Sesine vuruldum, sonra tanıştık. Sesi yeterdi.|Şarkı dinler misin hâlâ?|Uzaktan.",
      "Aşk mı? Bir kere deniz tuttu, benzer bir şeydi.|Bir daha olmadı mı?|Karaya çıktım, geçti.",
      "Mektuplaştık. Altı yıl. El yazısı güzeldi. Sonra yazı değişti.|O yazıyı kim yazmış?|Kardeşi. O da güzel yazıyordu."] },
  sir: { q: ["Bana güveniyor musun?", "Kimseye anlatmadığın bir şey var mı?"],
    a: ["Gerçek adım bu değil. Mezar taşından aldım. Sahibi itiraz etmedi.|Gerçek adını söyler misin?|Unuttum. Bu daha güzel.",
      "Kilisenin çanındaki çatlak benim. On yaşındaydım. Bir de çekiç vardı.|Peder biliyor mu?|Biliyormuş. Kırk yıldır söylememi bekliyormuş.",
      "Döşemenin altında bir kese var. Kaçmak için biriktirdim. Artık kaçmak istemiyorum.|Keseyi ne yaptın?|Yarısıyla perde aldım. Demek kalıyorum.",
      "Savaşta kaçtım. Madalyamı da bir ölüden aldım.|Madalya ne oldu?|Ailesine yolladım. Teşekkür yazmışlar. Okuyamadım.",
      "Okuma bilmiyorum. Gazeteyi ters tuttuğumda gülmüştün, şaka sandın.|Öğrenmek ister misin?|Öğreniyorum. K'yi seviyorum. Tekme atan adama benziyor.",
      "Şu yangını ben çıkardım. Lambayı devirdim. Rüzgâr dedim herkese.|Hâlâ içini yakıyor mu?|Her kış gizlice odun bırakıyorum kapılarına.",
      "Bir gece birini gördüm, gömüyordu. Bana baktı. Ben de selam verdim.|O kişiyi bir daha gördün mü?|Her gün. Selamlaşıyoruz.",
      "Kazandığım bütün yarışlarda atım kısraktı, erkek yazdırdım. Kimse bakmadı.|Kimse anladı mı?|Tay doğunca."] },
};
const ASKS = [
  { q: "Bir turta yaptım. Doğruyu söyle, kötü mü?", o: [["@soru|Çok güzel", "Yalan söylerken kulağın oynuyor. Ama sağ ol.", 2], ["@soru|Kötü", "Hah! Nihayet dürüst biri. Tarifi değiştireceğim.", 3], ["@soru|Bir dilim daha", "Al, hepsini al. Ne olur al.", 3]] },
  { q: "Kızım bir demiryolcuyla evlenmek istiyor. Ne dersin?", o: [["@soru|Bırak evlensin", "Sen de onun tarafındasın. Peki. Peki.", 2], ["@soru|Beklesin", "Ben de öyle dedim. Bavulunu topladı.", 1], ["@soru|Bana sorma", "Akıllısın. Ben de keşke sormasaydım.", 1]] },
  { q: "İki komşu aynı ağaca benim diyor. Ağaç kimin?", o: [["@soru|Dikenin", "Diken öldü. İkisi de onun kardeşi.", 1], ["@soru|Sulayanın", "Kimse sulamıyor. Ama güzel laf.", 2], ["@soru|Kesin gitsin", "Öyle dersen seni de keserler.", 0]] },
  { q: "Yerde bir kese buldum. İçinde sekiz dolar. Ne yapayım?", o: [["@soru|Sahibini ara", "Bulursam sana da haber veririm. İyi ki sordum.", 3], ["@soru|Sakla", "Uyuyamazsam seni suçlarım.", 0], ["@soru|Bölüşelim", "Hah! Bunu duymamış olayım.", -1]] },
  { q: "Atıma bir ad lazım. Öner bakalım.", o: [["@soru|Yıldız", "Herkesinki Yıldız. Ama yakışır.", 1], ["@soru|Patates", "Patates! Bak kulağını dikti. Oldu bu.", 3], ["@soru|Senin adın", "Bağırınca ikimiz de bakarız. Olmaz.", 1]] },
  { q: "Sence yarın yağar mı? Çamaşır asacağım.", o: [["@soru|Yağmaz", "Yağarsa gelip sen toplarsın.", 1], ["@soru|Yağar", "Bulut yok ama yüzün çok emin. Asmıyorum.", 1], ["@soru|Bugün as", "Bugün pazartesi değil. Olmaz.", 0]] },
  { q: "Oğluma kovboyluğu mu öğreteyim, okumayı mı?", o: [["@soru|Okumayı", "Kitap at gibi kaçmaz, haklısın.", 2], ["@soru|Kovboyluğu", "Annesine sen söylersin o zaman.", 1], ["@soru|İkisini", "At üstünde okusun. Düşer ama öğrenir.", 3]] },
  { q: "Bir borcum var, vermesem de unuttu sanırım. Vereyim mi?", o: [["@soru|Ver", "Vereceğim. Bir daha sana bir şey sormam.", 3], ["@soru|Bekle", "Beklerim. İkimiz de yaşlanırız.", 0], ["@soru|Hatırlat", "Hatırlatayım da utansın. Güzel fikir.", 2]] },
  { q: "Doğru söyle. Bu şapka bana yakıştı mı?", o: [["@soru|Yakıştı", "Biliyordum. Aynaya güvenme.", 2], ["@soru|Büyük gelmiş", "Kafam büyür. Annem öyle demişti.", 1], ["@soru|Atına yakışır", "Atım gülüyor, bak. Bu iyi fikirdi.", 2]] },
  { q: "Şerif adaylığımı koysam oy verir misin?", o: [["@soru|Veririm", "Bir oldu! Bir oy!", 3], ["@soru|Vermem", "Ben de vermezdim. İyi ki sordum.", 1], ["@soru|Silahın var mı", "Ödünç alırım.", 1]] },
  { q: "Gece bir ses duydum. Bodrumdan. Bakayım mı?", o: [["@soru|Bak", "Baktım say. Kedi olsun, ne olur kedi olsun.", 1], ["@soru|Bakma", "Bakmıyorum. Üstüne dolap çektim.", 1], ["@soru|Ben bakarım", "Sen iyi birisin. Şimdiden özür dilerim.", 3]] },
  { q: "Hayatta en önemli şey ne sence?", o: [["@soru|Aile", "Bizimkileri tanısan bir daha düşünürdün.", 2], ["@soru|Para", "Sende varsa bana da anlat.", 0], ["@soru|İyi bir at", "İşte bu! Gel, elini sıkayım.", 3]] },
  { q: "Komşum türkü söylüyor. Her gece. Aynı türkü. Ne yapayım?", o: [["@soru|Sen de söyle", "Sesim daha kötü. Mükemmel.", 3], ["@soru|Şerife git", "Şerif de dinlemeye geliyor.", 1], ["@soru|Taşın", "O taşınsın. Türküsüyle.", 1]] },
  { q: "Sana bir sır versem saklar mısın?", o: [["@soru|Saklarım", "Kasabanın çeşmesine borcum var. Oh, rahatladım.", 3], ["@soru|Saklamam", "Dürüstlüğün hoşuma gitti. Söylemiyorum.", 2], ["@soru|Kaça", "Hah! Sırrı değil, seni sevdim.", 1]] },
  { q: "Bir tabak artmış. Aç mısın?", o: [["@soru|Açım", "Otur. Kaşık orada. Konuşma, ye.", 3], ["@soru|Tokum", "Gözün tok, kemerin değil. Yine de sorarım.", 1], ["@soru|Paketle", "Mendilime sarayım. Mendili isterim ama.", 2]] },
  { q: "Kavgalı olduğum adam hastaymış. Gideyim mi?", o: [["@soru|Git", "Gideceğim. Küs gidip barışık dönerim belki.", 3], ["@soru|Gitme", "O bana gelmezdi. Ama ben o değilim, değil mi?", 1], ["@soru|Çorba yolla", "Çorba! Konuşmadan barışmak. Zekice.", 3]] },
];
const HOME_LINES = {
  spouse: ["Çayını koydum, soğudu, yine koydum.", "Bugün bahçede iki elma vardı. Biri senin.", "Çizmelerini kapıda çıkar. Seni de severim, yeri de.",
    "Yine zayıflamışsın. Otur, ye, sonra anlat.", "Dün gece rüzgâr kapıyı çaldı, sen sandım.", "Komşu seni sordu. Yaşıyor dedim, sevindik.",
    "Sana bir şey diktim. Bir kolu uzun, idare et."],
  child: ["Dişim çıktı! Yuttum galiba!", "Kedi benimle konuştu ama ne dediğini anlamadım.", "Sen yokken evin reisi bendim. Çok yoruldum.",
    "Bana dağdan bir taş getir! Büyük! Hayır, kocaman!", "Atına şarkı söyledim. Kulağını oynattı!", "Bugün hiç yaramazlık yapmadım. Bir tane yaptım."],
  antag: ["Annen seni böyle mi yolladı sokağa?", "Yüzüne bakınca saatim durdu.", "Kenara çekil, gölgen çirkin.", "Senden akıllı katır gördüm.",
    "Bu suratla mı doğdun, kaybettiğin bir bahis mi var?", "Ne dikiliyorsun, direk eksik miydi?", "Konuşma, nefesin boyayı soyuyor."],
};
const SOLO = {
  any: ["Bu hafta çatıyı yapacağım. Söz verdim artık.", "Ekmek bugün erken bitti.", "Kardeşim gelecek cumaya. Oda hazırlıyorum.", "Dün iyi uyudum. Uzun zamandır ilk defa.",
    "Şu köşedeki evi boyamışlar, güzel olmuş.", "Bugün işler sakin. Şikâyetim yok.", "Bahçeye domates diktim, bakalım.", "Kahve pahalandı. Yine de içiyorum.",
    "Posta geldi mi diye bakacaktım.", "Omzum tutuldu bu sabah. Geçer.", "Yan komşu taşınıyor. Üzüldüm.", "Akşama misafir var, alışverişe çıktım.",
    "Şu kapıyı yağlamam lazım. Hep erteliyorum.", "Atı nallattım, rahatladı hayvan.", "Geçen hafta zor geçti. Bu hafta daha iyi.", "Yeğenler büyüyor. Pantolon yetişmiyor.",
    "Biraz para koydum kenara. Kış için.", "Bizim köpek yavruladı. Dört tane.", "Otelde iyi çorba var bugün, denersin.", "Bir haftadır kasabadan çıkmadım. İyi geldi.",
    "Eski bir arkadaşla karşılaştım sabah. Güzeldi.", "Çizmeyi tamire verdim. Bunlar yedek.", "Ablamdan mektup geldi, iyiymiş.", "Erken paydos ederim belki bugün.",
    "Şu işi bitireyim, eve gideceğim.", "Bıçakları biletecektim, unuttum yine."],
  morning: ["Daha yeni çıktım evden.", "Sabahları seviyorum. Kimse acele etmiyor.", "Kahvaltı etmeden çıktım, acıktım şimdi.", "Bugün yapacak çok iş var."],
  evening: ["Yoruldum bugün. Ama iyi yorgunluk.", "Eve gidip ayaklarımı uzatacağım.", "Güneş batınca hava hemen serinliyor.", "Bugün de bitti."],
  night: ["Biraz hava alayım dedim.", "Uyku tutmadı. Birazdan dönerim.", "Gece güzel. Ses yok."],
  rain: ["Çamaşırlar içeride neyse ki.", "Dinsin de gideceğim.", "Toprak istiyordu bunu."],
  hot: ["Bugün çok sıcak. Gölgeden gidiyorum hep.", "Akşamı bekliyorum. Serinler belki."],
  cold: ["Odunları taşıdım sabah. Sobayı yaktım.", "Ellerim dondu. İçeri gireceğim birazdan."],
  nod: ["Öyle mi?", "Anladım.", "Hadi ya.", "Bak sen.", "Eh, öyle.", "Doğru diyorsun."],
  close: ["Neyse, tutmayayım seni.", "Hadi, ben işime döneyim.", "Görüşürüz sonra.", "Konuşuruz yine.", "Hadi kolay gelsin.", "Eve geç kalıyorum. Görüşürüz.",
    "Sağ ol, iyi geldi iki laf etmek."],
  later: ["Sonra konuşuruz.", "Yarın uğra, olur mu?", "Şimdi işim var.", "Bugünlük bu kadar.", "Başka zaman."],
};

/* ---------------- havuzlara ekle ---------------- */
{
  const ROOTS = { GREETS, LINES, HELLO, SNUB, THANKS, RES_LINES, OCC_GREET, NEWS_SHOUT, TEASE, RETORT, REACT, PASS, PASSENGER, DRUNK, TEAMSTER, HUNTER_LINES, GUARD_LINES, SMALL_TALK, TALKS, CHAT };
  for (const path in DLG_MORE) {
    const K = path.split('.'), last = K.pop(); let o = ROOTS, p = null; for (const k of K) o = o[k] || (o[k] = {});
    p = o[last] || (o[last] = []); for (const l of DLG_MORE[path]) p.push(l.includes('|') ? l.split('|') : l);
  }
  for (const k in LIFE) LIFE[k].a = LIFE[k].a.map(l => l.split('|'));
}

/* ---------------- tekrar etmeyen seçim ----------------
   Her sözün kısa bir kimliği vardır. Konuşan son 24 sözünü, dünya kanal başına son 72 sözü hatırlar (kayıtta da). */
const SAID = { OWN: 24, WORLD: 72, KEEP: ['greet', 'chat', 'talk', 'hello', 'ctx', 'ask', 'solo', 'life', 'askDay'] };
/* konuşmanın ölçüsü: bir kişiyle bir günde kaç laf (mizaca göre), kaç günde bir soru sorulur */
const TALK = { MAX: { grumpy: 2, shy: 2, plain: 3, pious: 3, jolly: 4, gossip: 4 }, ASK_GAP: 2, ASK_P: 0.12, ASK_OP: 12, ASK_SAME: 12, SELF: { merak: 1, dert: 1, is: 1, sir: 1 } };
const lineIds = new Map();
const lineId = (l) => {
  const k = Array.isArray(l) ? l.join('|') : typeof l === 'object' ? l.q : String(l); let h = lineIds.get(k);
  if (h === undefined) { h = 2166136261; for (let i = 0; i < k.length; i++) h = Math.imul(h ^ k.charCodeAt(i), 16777619); h = h >>> 0; if (lineIds.size > 6000) lineIds.clear(); lineIds.set(k, h); }
  return h;
};
/* konuşanı belli olmayan yerlerde: en uzun süredir duyulmayan söz (js'in her yerinde say(sayPick([...]))) */
const saidLately = [];
const sayPick = (L) => {
  let best = Infinity, C = L; if (L.length > 1) { C = []; for (const l of L) { const s = saidLately.lastIndexOf(l); if (s < best) { best = s; C = []; } if (s === best) C.push(l); } }
  const r = pick(C); saidLately.push(r); if (saidLately.length > 120) saidLately.shift(); return r;
};

const DialogSystems = {
  /* ---------------- duruma göre sözler ---------------- */
  /* şu an söylenebilecek konular: [anahtar, ...] */
  ctxKeys(e) {
    const P = this.player, S = this.stats || {}, r = e.res, t = (r && r.t) || this.world.townAt(P.x, P.y, 20), K = [], add = (k, on) => { if (on && CTX[k]) K.push(k); }, own = t && this.world.buildings.some(b => b.town === t.id && this.bizOf(b));
    add(['bahar', 'yaz', 'guz', 'kis'][this.season], 1); if (t) add(t.id === 'bayounoir' ? 'cypressbend' : t.id, 1); add('yeni', this.day < 3); add('eski', this.day > 40); add('yuzyil', this.year >= 1899);
    if (this.honor <= -45) { add('korku', 1); return K; }
    const h = P.riding && P.riding.kind === 'horse' && !P.riding.dead ? P.riding : this.horse && !this.horse.dead && dist2(this.horse.x, this.horse.y, P.x, P.y) < 160 * 160 ? this.horse : null; add('at', h && HORSE_BREEDS[h.breed]);
    add('giysi', P.coat && ITEMS[P.coat]); add('sapka', P.hat && ITEMS[P.hat]); add('zengin', P.money > 400); add('dukkan', own); add('ev', t && (this.homes || []).some(h => h.done && this.world.townAt(h.tx * TS, h.ty * TS, 4) === t)); add('evli', this.family && this.family.spouse); add('cocuk', this.family && (this.family.children || []).length);
    add('yardim', S.helped >= 2); add('yangin', S.firesOut > 0); add('avci', S.bears > 0); add('balik', S.fish >= 6); add('kumar', S.pokerWins >= 2); add('yaris', S.raceWins > 0); add('odul', S.captures > 0 || S.bounties > 0); add('tren', S.trainRides >= 3); add('hazine', S.treasures > 0);
    return K;
  },
  ctxLine(e) {
    const K = this.ctxKeys(e); if (!K.length) return null;
    const line = this.freshLine(e, K.flatMap(k => CTX[k]), 'ctx'); return this.fmtCtx(line, e);
  },
  fmtCtx(l, e) {
    if (!l.includes('{')) return l;
    const P = this.player, h = P.riding && P.riding.kind === 'horse' ? P.riding : this.horse, t = (e && e.res && e.res.t) || this.world.townAt(P.x, P.y, 20), low = (s) => String(s || '').toLocaleLowerCase(I18N.lang === 'tr' ? 'tr' : 'en');
    return this.fmtTalk(l.replace('{cins}', h && HORSE_BREEDS[h.breed] ? HORSE_BREEDS[h.breed].n : '').replace('{don}', h && h.look ? donN(h.look) : '').replace('{at}', h ? h.name : '').replace('{ceket}', P.coat && ITEMS[P.coat] ? low(ITEMS[P.coat].n) : '').replace('{sapka}', P.hat && ITEMS[P.hat] ? ITEMS[P.hat].n : '').replace('{kasaba}', t ? t.n : ''), t);
  },

  /* ---------------- hayat hikâyesi ----------------
     Her kasabalının memleketi, eski işi, merakı, derdi, dileği, gönlü ve sırrı vardır; kişinin kimliğinden türer. Sohbet
     ettikçe ve yakınlaştıkça sırayla anlatır, günler sonra devamı gelir. Hafızada: m.lf = { n, d, at: {tür: gün}, f: {tür: 1}, a: {tür: hangi parça} } */
  lifeOf(r) {
    if (r._life) return r._life;
    const s = lineId(String(r.id)) % 100003, sh = (A, q) => A.map((k, i) => [hash2(s, i, q), k]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
    const F = (this.mem(r).lf || {}).a || {}, L = [...sh(['yurt', 'is', 'ilk'], 11), ...sh(['merak', 'dert', 'dilek', 'yurek'], 23), 'sir'].map((k, i) => ({ k, a: F[k] ?? (hash2(s, i, 57) * LIFE[k].a.length) | 0 }));
    Object.defineProperty(r, '_life', { value: L, configurable: true, enumerable: false }); return L;
  },
  LIFE_OP: [-10, 0, 3, 7, 12, 18, 24, 36],
  /* sıradaki parça: [soru, cevap] ya da null; self: sorulmadan da anlatılır. Aynı hikâyeyi iki kişi anlatmaz */
  lifeTalk(e) {
    const r = e.res; if (!r || r.temp || OCCS[r.occ]?.kid || r.occ === 'baby') return null;
    const m = this.mem(r), f = m.lf || { n: 0, d: -1, at: {}, f: {}, a: {} }, L = this.lifeOf(r); if (f.d === this.day) return null;
    const next = L[f.n], old = L.slice(0, f.n).find(q => !f.f[q.k] && LIFE[q.k].a[q.a].length > 2 && this.day - (f.at[q.k] ?? 0) >= 2); let out = null;
    if (old && (!next || chance(0.6))) { const A = LIFE[old.k].a[old.a]; out = [A[1], A[2]]; f.f[old.k] = 1; }
    else if (next && this.opOf(r) >= this.LIFE_OP[f.n]) {
      const A = LIFE[next.k].a, W = (this.said || (this.said = {})).life || (this.said.life = []); for (let i = 0; i < A.length && W.includes(lineId(A[next.a])); i++) next.a = (next.a + 1) % A.length;   // kasabada duyulmamış olanı
      W.push(lineId(A[next.a])); if (W.length > SAID.WORLD) W.shift(); (f.a || (f.a = {}))[next.k] = next.a;
      out = [this.freshLine(e, LIFE[next.k].q, 'lifeq'), A[next.a][0]]; out.self = !!TALK.SELF[next.k]; f.at[next.k] = this.day; f.n++;
    }
    if (out) { f.d = this.day; m.lf = f; m.op = clamp((m.op || 0) + 1, -100, 100); }
    return out;
  },

  /* ---------------- sohbetin akışı ----------------
     Çoğu zaman kasabalı kendiliğinden gündelik bir şey söyler, oyuncu bazen kısaca karşılık verir; arada soru cevap olur.
     Bir günde birkaç laftan sonra konuşma kendiliğinden biter. */
  chatMax(r) { return (TALK.MAX[this.moodOf(r)] || 3) + (this.opOf(r) >= 30 ? 1 : 0); },
  soloLine(e) {
    const env = this.envCache || {}, tod = this.timeOfDay(); if (chance(0.22)) { const c = this.ctxLine(e); if (c) return c; }
    const L = [...SOLO.any, ...(SOLO[tod] || []), ...((env.rain || 0) > 0.3 ? SOLO.rain.concat(SOLO.rain) : this.hotness > 0.3 ? SOLO.hot : this.coldness > 0.3 ? SOLO.cold : [])]; return this.freshLine(e, L, 'solo');
  },
  /* sırayla söylenen satırlar: [bekleme, kim (0 kasabalı, 1 oyuncu), söz]; oyuncu uzaklaşırsa ya da kişi kaçarsa kesilir */
  chatRun(e, S) {
    const p = this.player; clearTimeout(e.chatTimer);
    const next = (i) => { if (i >= S.length) return; const [w, me, l] = S[i], go = () => { if (i && !(this.player === p && !e.dead && !e.remove && !e.hostile && !e.bound && e.state !== 'flee' && dist2(e.x, e.y, p.x, p.y) < 72 * 72)) return; if (me) UI.subtitle(p.name, l, 1.6, true); else e.say(l, clamp(1.8 + l.length * 0.035, 2.2, 4.2)); next(i + 1); }; if (w) e.chatTimer = setTimeout(go, w); else go(); }; next(0);
  },
  /* kısa sözler ağırlıklı olsun: her selam bir espri değil */
  brief(L) { const s = L.filter(l => l.length <= 28); return s.length >= 3 && chance(0.6) ? s : L; },

  /* ---------------- kasabalı sorar, oyuncu seçer ----------------
     Seyrek: iki günde en çok bir kez, tanıdık biri; aynı kişi uzun süre yeniden sormaz. Cevap verilmezse bir şey olmaz. */
  askOk(e) { const r = e.res, m = r && this.mem(r), D = (this.said && this.said.askDay || [])[0]; return !!r && !r.temp && !OCCS[r.occ]?.kid && this.opOf(r) >= TALK.ASK_OP && !(D !== undefined && this.day - D < TALK.ASK_GAP) && !(m.askD !== undefined && this.day - m.askD < TALK.ASK_SAME); },
  askStart(e) {
    const q = this.freshLine(e, ASKS, 'ask'); if (!q) return false;
    if (e.res) this.mem(e.res).askD = this.day; this.said.askDay = [this.day]; e.askQ = { q, until: this.t + 12 }; e.pauseT = Math.max(e.pauseT || 0, 10); e.ang = Math.atan2(this.player.y - e.y, this.player.x - e.x); e.say(q.q, 6); return true;
  },
  askActs(e) {
    const A = e.askQ; if (!A) return null; if (this.t > A.until || e.dead || e.hostile || e.state === 'flee') { e.askQ = null; return null; }
    const L = A.q.o.map(o => ({ n: Tr(o[0]), mt: 1, fn: () => { e.askQ = null; e.pauseT = 3; UI.subtitle(this.player.name, Tr(o[0]), 1.2, true); const p = this.player; setTimeout(() => { if (this.player === p && !e.dead && !e.remove && !e.hostile && e.state !== 'flee') e.say(o[1], 3.4); }, 850); if (e.res) { const m = this.mem(e.res); m.op = clamp((m.op || 0) + o[2], -100, 100); } this.skillXp('charisma', 2); } })); L.ask = 1; return L;
  },
};
