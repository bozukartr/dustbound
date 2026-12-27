'use strict';
/* ==========================================================
   FRONTIER'S END — toplantı konuşmaları (js/parley.js kullanır)
   {siz|sen}: resmî konuşan patronlarda ilki, senli benli olanlarda
   ikincisi (parU). Huy: proud, cold, sly resmî; warm, hot, old değil.
   PAR_ARG konu × yaklaşım: ov övgü, hes hesap, dost içtenlik, sert
   baskı. PAR_TALK sohbet: [söz, [soru, cevap], [soru, cevap]].
   ========================================================== */
const PAR_HI = {
  first: () => ({
    proud: [Tr('Hoş geldiniz. Sizi başka türlü hayal etmiştim, nasıl olduğunu sormayın. Buyurun, oturun.'), Tr('Demek siz böyle birisiniz. Memnun oldum. Kahve söyledim, umarım içersiniz.')],
    cold: [Tr('Geldiğiniz için teşekkür ederim. Oturun lütfen. Saat yedide trenim var, o yüzden önce işi konuşalım.'), Tr('Merhaba. Mektuplarınızdaki yazınız küçük, sizi de öyle sakin biri sanmıştım.')],
    warm: [Tr('Hah, geldin! Gel otur şöyle. Yol nasıldı? Bir şey yedin mi?'), Tr('Yüz yüze görüşmek başka oluyor. Otur, otur, kalkma hiç. Ben de yeni geldim.')],
    sly: [Tr('Buyurun. Köşeyi seçtim, kusura bakmayın, sırtım açıkta kalınca konuşamıyorum.'), Tr('Sizi kapıdan girerken tanıdım. Herkes etrafa bakar, siz önce pencereye baktınız.')],
    hot: [Tr('Sensin demek. Otur. Bira mı, viski mi? Çay deme, burada çay kötü.'), Tr('Vaktinde geldin, aferin. Bekletilmeye gelemem. Otur da konuşalım.')],
    old: [Tr('Hoş geldin evlat. Kalkmayayım, dizim tutuldu. Şu sandalyeyi çek yanıma, sağ kulağım daha iyi duyuyor.'), Tr('Otur bakalım. Seni düşündüğümden genç gördüm. Ya da ben çok yaşlandım.')],
  }),
  again: () => ({
    proud: [Tr('Yine bir aradayız. Bu masayı seviyorum, garson da artık ikimizi tanıyor.'), Tr('Hoş geldiniz. Geçen seferki konuşmamızı karıma anlattım, sizi yemeğe çağırmamı istiyor.')],
    cold: [Tr('Merhaba. Geçen seferden kalan bir konu yoktu, baktım. Yenilerine geçebiliriz.'), Tr('Oturun lütfen. Siz gelmeden iki fincan içtim, üçüncüyü birlikte içeriz.')],
    warm: [Tr('Gel gel, nasılsın? Zayıflamışsın. Yoldan mı, dertten mi?'), Tr('Seni görünce sevindim valla. Geçen seferden beri neler oldu, anlat.')],
    sly: [Tr('Sizi yine görmek güzel. Bu sefer kapıya daha yakın oturdum, fark ettiniz mi?'), Tr('Geçen konuşmamızdan sonra epey düşündüm. Oturun, anlatayım.')],
    hot: [Tr('Geldin mi? Otur. Bugün sabah altıda kalktım, karnım aç, onu da söyleyeyim.'), Tr('Selam. Geçen sefer çok konuştuk az iş yaptık. Bu sefer tersini yapalım.')],
    old: [Tr('Gel evlat. Geçen sefer oturduğun sandalye sallanıyordu, bu sefer sağlamını ayırttım.'), Tr('Yine geldin, sağ ol. Bu yaşta insanın takvimi boş oluyor, iyi oldu.')],
  }),
  sour: () => [Tr('{Geldiniz|Geldin} demek. Açık söyleyeyim, bu masaya oturmak kolay gelmedi bana. Yine de {dinliyorum sizi|dinliyorum seni}.'), Tr('Son zamanlarda olanlardan sonra gelmeyi düşünmedim değil. Geldim işte. Konuşalım.')],
  me1: () => [Tr('"Ben de memnun oldum. Yol uzundu ama değdi."'), Tr('"Beni kabul ettiğiniz için sağ olun."'), Tr('"Adınızı çok duydum. Tanışmak kısmetmiş."')],
  me2: () => [Tr('"İyiyim, yorgunum biraz. Sizi görmek iyi geldi."'), Tr('"Bildiğiniz gibi. İş, yol, yine iş."'), Tr('"Her şey yolunda. Asıl sizde ne var ne yok?"')],
  late: () => [Tr('Biraz geç {kaldınız|kaldın}. Önemli değil, ben de garsonla sohbet ettim, üç çocuğu varmış.')],
  wet: () => [Tr('Islanmış{sınız|sın}. Şapka{nızı|nı} ocağın yanına koysunlar, kurusun.')],
};
/* mektuplarda anlattığı derdi (js/mail_tales.js MAG_ARCS) */
const PAR_ARC = () => ({
  thorne: Tr('İşe geçmeden, Edmund konusunda yazdıklarınız için teşekkür etmek isterim. Kimseye söylemediğim bir şeydi.'), voss: Tr('Bay Pell\'in meselesini hatırlıyorsunuz. Yazdığınızı birkaç kere okudum. Bir rakipten böyle bir cevap beklemiyordum.'),
  tull: Tr('Nell sana selam söyledi, unutmadan söyleyeyim. Walt da. Evde adın çok geçiyor bu ara.'), vane: Tr('O konu hakkında burada konuşmayalım. Yalnızca bilin ki yazdıklarınızı yaktım, ama önce ezberledim.'),
  renshaw: Tr('Pete seni soruyor. "Gelirse bana haber ver, ayağa kalkacağım" dedi. Kalkıyor da artık, inatçı herif.'), finch: Tr('Hester bugün iyiydi. Buraya gelirken bana şapkamı uzattı, "geç kalma" dedi. Sana yazdıklarımdan sonra bunu anlatmak istedim.'),
  quill: Tr('Tom ile Will\'i dışarıda bıraktım, atına bakıyorlar. Merak etme, yalnız bakıyorlar. Ben öyle umuyorum.'), devereux: Tr('Adèle buraya geleceğimi biliyor, size selamı var. Kahvede ısrar etmemi söyledi.'),
  latch: Tr('Clementine konusunda yazdığınız gibi yaptım. Doğru muydu, henüz bilmiyorum. Yazmanız işime yaradı.'), hammond: Tr('Bu tarafıma otur, öbür kulak iyi değil. Biliyorsun zaten. Rahat rahat söyleyebiliyorum artık, senin sayende.'),
  holt: Tr('Amos\'u sana yazdım yazalı daha sık düşünüyorum. Kötü anlamda değil. Elli yıl konuşmayınca birikiyormuş.'), ames: Tr('Madame Loring sizin için bir masa ayırttı, haberiniz olsun. Kimin için ayırttığını bana sormadı bile.'),
  sloane: Tr('Harold Beck\'i dün gördüm. Sizden ona söz ettim, adınızı vermeden. "Akıllı biriymiş" dedi.'),
});
/* yakın zamanda yakılan tesisi */
const PAR_HURT = () => [Tr('Önce şunu konuşalım. Geçenlerde yerimde yangın çıktı. İnsanlar bana bir isim söylüyor. {Sizin adınızı|Senin adını}.'), Tr('Yangından beri iyi uyuyamıyorum. Yüzüme bakıp söyler {misiniz|misin}, {sizin|senin} işin{iz|} miydi?')];
const PAR_HURT_A = () => ({
  no: [Tr('"Benim haberim yoktu. Duyunca ben de üzüldüm."'), Tr('Bunu {söylemenizi|söylemeni} umuyordum. İnanıp inanmadığımı ben de bilmiyorum. Geçelim.')],
  yes: [Tr('"Benim işimdi. Arkasında duruyorum, ama bitsin istiyorum."'), Tr('Doğruyu {söylediniz|söyledin}. Çok kızgınım. Ama doğruyu {söylediniz|söyledin}, bunu da yazdım bir kenara.')],
  pay: [Tr`"Zararın bir kısmını karşılamak isterim." (${fmtMoney(80)})`, Tr('Paranın kendisi değil de, elini cebine {atmanız|atman} önemli. Peki. Bu konu kapandı benim için.')],
});
/* sohbet: her patronun birkaç konusu; oyuncu sorar, anlatır */
const PAR_TALK = {
  thorne: () => [[Tr('Bu saat babamın. Benden önce üç kere rehine verildi, dördüncüsünü ben engelledim.'), [Tr('"Babanız ne iş yapardı?"'), Tr('Gaz lambası satardı, kapı kapı. Ben de arkasından gaz taşırdım. Yani hep aynı işteyim aslında, yalnız kapılar büyüdü.')], [Tr('"Siz hiç rehine verdiniz mi?"'), Tr('Bir kere dükkânın önüne kadar gittim. İçeri girmedim. O akşam aç yattım, ertesi hafta ilk işimi aldım.')]],
    [Tr('Geçen gün aynada kendimi babam sandım. Bir an selam verecektim.'), [Tr('"Benziyor musunuz?"'), Tr('Annem benzemediğimi söylerdi. Son yıllarında "aynısın" demeye başladı. Hangisi iltifattı, soramadım.')], [Tr('"Yaş hepimize geliyor."'), Tr('Geliyor da, merdivende geliyor en çok. Ofisi alt kata taşıttım, sebebini kimseye söylemedim.')]]],
  voss: () => [[Tr('Şu yan masadaki bey hesabı üçüncü kere topluyor. Yanlış yerde arıyor, çorbayı iki kere yazmışlar.'), [Tr('"Söyleyelim mi ona?"'), Tr('Kâğıda yazıp garsonla yolladım, siz gelmeden. Henüz okumadı. İnsanlar yardımı en son okuyor.')], [Tr('"Hep böyle bakar mısınız etrafa?"'), Tr('Çocukluktan beri. Kilisede ilahi sayardım, trende direk. Beni sakinleştiriyor. Kız kardeşim dayanamazdı.')]],
    [Tr('İki gündür uyumadım. Bir kuyuda basınç yükseldi, telgraf başında bekledik.'), [Tr('"Şimdi durum nasıl?"'), Tr('Düştü. Vanayı kapatan işçi yirmi yaşında. Kendisine teşekkür mektubu yazdım, imzamı üç kere denedim, elim titriyordu.')], [Tr('"Bugün erteleyebilirdik."'), Tr('Söz vermiştim. Hem evde oturunca da uyuyamıyorum. Burada en azından kahve var.')]]],
  tull: () => [[Tr('Şu turtayı görüyor musun? Bizimki daha iyi yapar ama ona söyleme burada yediğimi.'), [Tr('"Karınla nasıl tanıştınız?"'), Tr('Yağmurda arabam çamura saplandı, onun babasının çiftliğinin önünde. Üç gün yağdı. Üçüncü gün araba çıktı, ben kaldım.')], [Tr('"Bir dilim de ben alayım."'), Tr('Al tabii! Garson, bir tane daha. Yemek yiyen adamla iş konuşulur, yemeyenden korkarım ben.')]],
    [Tr('Bizim ortanca kız dün bana "Baba, zengin miyiz" diye sordu. Ne diyeceğimi bilemedim.'), [Tr('"Ne dedin?"'), Tr('"Bu ay evet" dedim. Güldü. Ama gece yatınca düşündüm, çocuk bunu neden sordu diye. Okulda biri bir şey demiş herhalde.')], [Tr('"Ben de küçükken sorardım."'), Tr('Ne derlerdi sana? Bizde annem "yatağın var mı, var, o zaman zenginsin" derdi. Dördümüz bir yatakta yatardık.')]]],
  vane: () => [[Tr('Bu kasabaya ilk geldiğimde cebimde bir dolar, elimde bir valiz vardı. Valiz boştu, ağır gibi taşıdım.'), [Tr('"Neden?"'), Tr('Otelci peşin para istemesin diye. İstemedi de. Bir hafta kaldım, sekizinci gün ödeyebildim. Valiz hâlâ dolabımda.')], [Tr('"Nereden gelmiştiniz?"'), Tr('Doğudan. İnsanlar bu cevapla yetiniyor genelde. Siz de yetinirseniz memnun olurum.')]],
    [Tr('Garsona iyi bahşiş verin. Bu odada ne konuşulduğunu en iyi o bilir.'), [Tr('"Siz veriyor musunuz?"'), Tr('Yıllardır. Kızının düğününe de gittim. Bunu hesap için yaptım sanırdım, düğünde iyi vakit geçirdiğimi fark ettim.')], [Tr('"Bizi de mi dinliyor?"'), Tr('Dinlemiyor. Ama az sonra su getirecek, bardaklar dolu olduğu hâlde. O zaman biraz havadan konuşalım.')]]],
  renshaw: () => [[Tr('Şu elimdeki yanığı görüyor musun? İlk kuyumdan. O gün petrol çıktı, ben de bağırırken fenere yaslanmışım.'), [Tr('"Acımadı mı?"'), Tr('Akşama kadar fark etmedim. Sonra iki gün ağladım, acıdan da değil, yorgunluktan. Dört yıldır kuru kuyu kazıyorduk.')], [Tr('"Kimle açtın o kuyuyu?"'), Tr('Babamla. Petrolü gördü, bir hafta sonra öldü. İyi ki gördü. Ondan beri her yeni kuyuda ilk avucu toprağa döküyorum.')]],
    [Tr('Buraya gelirken bir herif bana "Patronunuz nerede hanımefendi" dedi. Çizmemdeki çamura baka baka hem de.'), [Tr('"Ne dedin?"'), Tr('"Aynada" dedim. Anlamadı. Anlamayanlara bir daha anlatmıyorum artık, vaktime yazık.')], [Tr('"Bana da benzer şeyler diyorlar."'), Tr('Derler. Yeni geleni de, benim gibisini de sevmezler. Yüzlerine güleceksin, işini yapacaksın. Ben gülmeyi beceremedim, işimi yaptım.')]]],
  finch: () => [[Tr('Burası eskiden ahırdı, biliyor musun? Tam oturduğun yerde bir katır dururdu. Sivri dilli bir adamınkiydi.'), [Tr('"Kasaba nasıldı o zaman?"'), Tr('Üç bina, bir direk. Direğe bayrak çekerdik, rüzgâr götürürdü, gider bulurduk. Akşamları herkes aynı ateşin başında otururdu.')], [Tr('"Özlüyor musun o günleri?"'), Tr('Dizlerimi özlüyorum. Gerisi de zordu, insan unutuyor. İki kış aç kaldık. Ama kimse kapısını kilitlemezdi, onu özlüyorum.')]],
    [Tr('Gözlüğümü evde unutmuşum. Menüyü okur musun bana, yüksek sesle ama, herkes duysun, umurumda değil.'), [Tr('(Menüyü oku.)'), Tr('Yahni mi var? Tamam, yahni. Bak ne güzel okudun. Torunum da okur, ama "dede" der, fiyatları söylemez.')], [Tr('"Yahni iyiymiş diyorlar."'), Tr('Yahni her yerde iyidir evlat, içine ne koyduklarını sormazsan. Peki, iki yahni. Biri senin, itiraz istemem.')]]],
  quill: () => [[Tr('Buranın ekmeğini tattın mı? Dur, tatma. Maya az, tuz çok. Kim pişiriyor bunu, bir konuşayım.'), [Tr('"İyi ekmeğin sırrı ne?"'), Tr('Acele etmemek. Hamuru yoğurup bırakacaksın, gidip başka işine bakacaksın. Kocam sabırsızdı, sürekli kapağı açardı.')], [Tr('"Aşçı duymasın."'), Tr('Duysun! Kötü niyetim yok. Yarın sabah ona biraz maya yollarım. İnsan bilmediğini bilmiyor, söyleyen olmayınca.')]],
    [Tr('Dün bir çocuk camdan ekmeklere bakıyordu. İçeri çağırdım, girmedi, "param yok" dedi.'), [Tr('"Ne yaptın?"'), Tr('Kapıya sandalye koydum, üstüne bir somun. İçeri girdim, arkamı döndüm. Döndüğümde somun yoktu. Sandalye hâlâ kapıda duruyor.')], [Tr('"Buralarda çok var öyle çocuk."'), Tr('Var. Hepsine yetişemem, biliyorum. Ama sabah fırın yanınca insan hesap yapmıyor, bir tepsi fazla sürüyor.')]]],
  devereux: () => [[Tr('Bu şarap için özür dilerim, benden aldıkları şarap değil. Aldıklarını da sulandırıyorlar sanırım.'), [Tr('"Nasıl anlıyorsunuz?"'), Tr('Bardağı eğince rengi kenarda soluyor, bakın. Babam bana yedi yaşında öğretmişti. Bir çocuğa öğretilecek şey değil, ama öğretecek başka bir şey bilmezdi.')], [Tr('"Bana göre fena değil."'), Tr('O zaman sizi kıskanıyorum. Yirmi yıldır bir bardağı içip "güzelmiş" diyemedim. Hep içinde ne olduğunu düşünüyorum.')]],
    [Tr('Piyanoyu duyuyor musunuz? Üçüncü notada takılıyor. O tuş kırık, bana satmak istemişlerdi o piyanoyu.'), [Tr('"Siz çalar mısınız?"'), Tr('Üç parça. İkisi cenaze parçası. Annem evde ders verirdi, ben de kapıda dinlerdim, herkesin yanlışını öğrendim.')], [Tr('"Ben fark etmemiştim."'), Tr('Kimse etmez. Ben de etmeyi bırakmak istiyorum. Neyse, bugün çalana iyi bahşiş verelim, elinden geleni yapıyor.')]]],
  latch: () => [[Tr('Kolunuzun dikişi atmış. Çıkarırken yırtılacak. Kızmayın, meslek hastalığı.'), [Tr('"Dikebilir misiniz?"'), Tr('Çantamda iğne var, uzatın kolunuzu. Kıpırdamayın. Kızlarım da hep kıpırdar. Tamam. İki yıl götürür.')], [Tr('"Yoldan oldu, fark etmedim."'), Tr('Yolda olan herkes öyle der. Kocam da derdi. Bir kere dikilmemiş bir ceketle gitti, geri gelmedi. Dikseydim gelir miydi, bilmiyorum.')]],
    [Tr('Dört kızım var, dördünün de sesi benden yüksek. Akşam yemeğinde ben yalnız başımı sallıyorum.'), [Tr('"Kime çekmişler?"'), Tr('Babalarına, tabii. Ama geçen gün Ruth bir müşteriye "fiyat bu" dedi, sesini hiç yükseltmeden. O benim dedim içimden.')], [Tr('"Kalabalık ev iyidir."'), Tr('İyidir. Biri gidince anlıyorsunuz. Masada bir tabak eksik koyuyorum hâlâ, sonra bir tane daha getiriyorum.')]]],
  hammond: () => [[Tr('Şu bıçağa bak, benim dövdüğüm. Sapını değiştirmişler, ayıp etmişler. Ceviz sap takmıştım ben buna.'), [Tr('"Kendi işini nasıl tanıyorsun?"'), Tr('Sırtına bak, küçük bir çizik var, hepsinde olur. İlk ustam kusur bırak derdi, kusursuzunu kimse yaptığına inanmaz.')], [Tr('"Kaç bıçak yaptın bugüne kadar?"'), Tr('Saymadım. Bin olmuştur. Bir tanesiyle adam öldürmüşler, gazetede okudum, bir hafta ocağı yakmadım. Sonra çırak geldi, "usta, saban demiri var" dedi.')]],
    [Tr('Benim çırak evleniyor. Bana "nasıl oluyor bu iş usta" diye sordu. Ben de "ne bileyim" dedim.'), [Tr('"Kaç yıldır evlisin?"'), Tr('Yirmi altı. Karım her sabah "bugün geç kalma" der, ben her akşam geç kalırım. O yine de her sabah der. Budur herhalde.')], [Tr('"İyi bir öğüt vermişsin."'), Tr('Dalga geçme! Çocuğa ocak başında ne diyeceksin. Düğün için ona bir kapı tokmağı dövüyorum, at başlı. Onu verince anlar.')]]],
  holt: () => [[Tr('Bu masa kestane. Bizim fabrikadan değil, ama iyi kurutmuşlar. Elini koy, soğuk değil, bak.'), [Tr('"Ağaçtan nasıl anlıyorsun bu kadar?"'), Tr('Babam gözümü bağlar, elime tahta verirdi. Bilemezsem yemek yoktu. Zalim bir oyundu, ama hiç unutmadım.')], [Tr('"Sıcak gibi, evet."'), Tr('Değil mi? Demirin huyu öyle değildir, Hammond\'a söyleme. Ben ölünce çamdan bir sandık yeter, onu da yazdırdım.')]],
    [Tr('Torunum bana "ormanda en eski ağaç hangisi" diye sordu. Götürdüm, gösterdim. "Bu mu" dedi, beğenmedi.'), [Tr('"Küçük müymüş?"'), Tr('Bodur, eğri bir ardıç. Dört yüz yaşında var. Büyükler devrilir, o kayanın dibinde durur. Bunu anlatamadım, elma istedi.')], [Tr('"Çocuklar büyüğünü sever."'), Tr('Ben de severdim. Sonra büyüklerini kestik işte. Neyse, kahveni iç, soğuyor.')]]],
  ames: () => [[Tr('Garsonun ayakkabısı sıkıyor. Bakın, dönerken topuğuna basmıyor. Benim otelimde olsa eve yollardım.'), [Tr('"Kovar mıydınız?"'), Tr('Ne münasebet. Yeni ayakkabı alsın diye yollardım. Ben on yıl garsonluk yaptım, akşam ayaklarımı kovaya koyardım.')], [Tr('"Her şeyi görüyorsunuz."'), Tr('Bu bir lanet. Tatile gidemem. Geçen yaz göl kenarında bir otelde kaldım, üçüncü gün mutfaktaydım.')]],
    [Tr('Dün bir gelinle damat geldi, paraları en küçük odaya yetiyordu. En büyüğünü verdim, "yanlışlık oldu" dedim.'), [Tr('"Neden öyle dediniz?"'), Tr('İyilik deyince insan ezilir. Yanlışlık deyince şansı dönmüş gibi olur. Sabah inerken ikisi de çok dik yürüyordu.')], [Tr('"Bunu yazsak müşteri akın eder."'), Tr('Sakın. Herkes yanlışlık bekler. Bunu size söyledim, çünkü bugün iyi bir günümdeyim ve kahve güzel.')]]],
  sloane: () => [[Tr('Bu peçeteyi katlama biçimimi mazur görün. Kareye katlamazsam konuşmaya veremiyorum kendimi.'), [Tr('"Bankada da böyle misiniz?"'), Tr('Kâtipler masamdaki kalemi bir parmak kaydırıp bahse giriyorlarmış, ne zaman fark ederim diye. Rekor dört saniye.')], [Tr('"Bende de var öyle huylar."'), Tr('Öyle mi? Söylemeniz iyi oldu. İnsan bunları kusur sanıyor. Babam kemerle düzeltmeye çalışmıştı.')]],
    [Tr('Bugün bir müşteri bana teşekkür etti. Kredisini reddetmiştim, geçen yıl. "Batardım" dedi.'), [Tr('"Bunu önceden görmüş müydünüz?"'), Tr('Görmüştüm. Yine de o gece rahat uyuyamamıştım. Haklı çıkmak insanı ısıtmıyor, onu öğrendim bu işte.')], [Tr('"Size kızgın olanlar da vardır."'), Tr('Çoğunluk. Sokakta karşıya geçerler. Bir berberim var, o hiç sormaz, yalnız havadan konuşur. On yıldır ona giderim.')]]],
};
/* konu açılınca patronun ilk sözü */
const PAR_TOP = {
  truce: () => ({
    proud: [Tr('Bu kavgayı ben başlatmadım, ama itiraf edeyim, sürmesinden de hoşnut değilim. Şartınız nedir?')], cold: [Tr('Son yangının dökümü yanımda. Makine, varil, iki haftalık iş gücü. Dinliyorum, ama sayıyla konuşalım.')], warm: [Tr('Bunu sen açtın ya, içim rahatladı. Geçen gece vardiyaya çıkarken çocuklardan biri karısıyla vedalaştı, sanki savaşa gidiyor.')],
    sly: [Tr('Ateşkes güzel kelime. İki tarafın da silahını masanın üstüne koymasını gerektirir. Siz önce koyar mısınız?')], hot: [Tr('Ben barışa varım da, geçen sefer de varım dedim, bir hafta sürmedi. Bu sefer farklı olacağını nereden bileyim?')], old: [Tr('Otuz yıl önce de iki şirket böyle yaktı birbirini. İkisinin de adını hatırlayan yok şimdi. Ne diyorsun, anlat.')],
  }),
  pact: () => ({
    proud: [Tr('Fiyat konuşmak bana hep biraz çarşı işi gelmiştir. Ama müşterinin bizi birbirimize kırdırmasından da hoşlanmıyorum.')], cold: [Tr('Üç aydır ikimiz de maliyetin hemen üstündeyiz. Böyle giderse kışa kimin sermayesi yeterse o kalır. Ne öneriyorsunuz?')], warm: [Tr('Dün bir müşteri bana senin fiyatını söyledi, "sen de in" dedi. İndim. Sonra oturup neden indiğimi düşündüm.')],
    sly: [Tr('Bunu burada konuşabiliriz, yan masa sağır. Gerçekten sağır, denedim. Aklınızdaki rakam nedir?')], hot: [Tr('Senin indirimin yüzünden çocuklara prim veremedim. Kızgınım, saklamıyorum. Ama konuşmaya da geldim.')], old: [Tr('Eskiden kimin ne kadara sattığını herkes bilirdi, bir lafımız vardı, onun altına inmezdik. Şimdi kâğıt istiyorlar.')],
  }),
  buy: () => ({
    proud: [Tr('Orayı satmayı düşünmemiştim. Düşünmem için iyi bir sebep vermeniz gerekir.')], cold: [Tr('Orası bu yıl başa baş gitti. Satabilirim. Fiyatı duygular değil, defter belirler.')], warm: [Tr('Orada on bir kişi çalışıyor, hepsinin adını bilirim. Satarsam önce onları sorarım sana.')],
    sly: [Tr('Neden orası? Başka yerler de var. Bir şey mi duydunuz, yoksa gerçekten beğendiniz mi?')], hot: [Tr('Orayı ben kurdum, tahtasını sırtımda taşıdım. Şimdi sen gelip "sat" diyorsun. Söyle bakalım, neden sana satayım?')], old: [Tr('Yorulduğum doğru. Bir gün birine kalacak. Ama o birinin orayı bir ay sonra yıkmayacağını bilmem lazım.')],
  }),
  supply: () => ({
    proud: [Tr('Depomda yer kalmadı, doğru. Ama malımı tanımadığım rafta görmek istemem. Sizi tanıyor muyum, onu düşünüyorum.')], cold: [Tr('Fazla malın depoda durması bana günde üç dolara mal oluyor. Sizin rafınız boş. İlgimi çekti.')], warm: [Tr('Var, fazla mal var. Çuvalların üstünde kedi yatıyor. Sana lazımsa konuşalım.')],
    sly: [Tr('Kim söyledi size? Neyse. Bir sipariş iptal oldu, mal elimde kaldı. Bunu bilen dört kişiyiz şimdi.')], hot: [Tr('Depo ağzına kadar dolu, kapı kapanmıyor. Al götür, ama arabayı sen yollarsın.')], old: [Tr('Geçen yıl çok almışım, bu yıl az satılıyor. Duran mal insanın canını sıkar. Ne kadar lazım sana?')],
  }),
  jv: () => ({
    proud: [Tr('Ortaklık ciddi bir kelime. Babam iki kere ortak oldu, ikisinde de dostunu kaybetti. Ne düşünüyorsunuz?')], cold: [Tr('Elimde üç proje var. İkisi iyi, biri çok iyi ama riskli. Ne kadar koyabileceğinizi bilmem gerekir.')], warm: [Tr('Birlikte bir şey yapsak ne güzel olur. Aklımda bir iş var, karım "delirdin" diyor, sen dinle bir de.')],
    sly: [Tr('Tam da bir ortağa ihtiyacım vardı. Adını her yere yazdırmayan bir ortağa. Ne kadarla girersiniz?')], hot: [Tr('Hah! Bunu bekliyordum. Bir işim var, param yarısına yetiyor. Girersen yarın başlarım.')], old: [Tr('Benim zamanım az, paran varsa senin aceleye ihtiyacın yok. Güzel denk geldik. Bir iş var aklımda.')],
  }),
};
const PAR_ARG = {
  truce: () => ({
    ov: [Tr('"Bu işi bitirirse {siz bitirirsiniz|sen bitirirsin}. Ötekiler {size|sana} bakıyor."'), Tr('"{Sizinle|Seninle} yan yana durmayı tercih ederim. Karşımda güçlü birini istemem."')],
    hes: [Tr('"Geçen ayın masrafını topladım. İkimizinki bir kule ediyor."'), Tr('"İki hafta deneyelim. Sonra defterlere bakarız, iyi değilse bozarız."')],
    dost: [Tr('"Geceleri uyuyamıyorum artık. {Siz uyuyor musunuz|Sen uyuyor musun}?"'), Tr('"Kuyularda çalışanların evinde bekleyeni var. Onlar için istiyorum."')],
    sert: [Tr('"Sürerse ben dayanırım. {Siz dayanır mısınız|Sen dayanır mısın}, onu {düşünün|düşün}."'), Tr('"Bu masadan böyle kalkarsak bu gece yine bir yer yanar."')],
  }),
  pact: () => ({
    ov: [Tr('"{Sizin malınız|Senin malın} daha iyi, bunu herkes biliyor. Ucuza gitmesin."'), Tr('"{Siz fiyatı koyarsanız|Sen fiyatı koyarsan} çarşı uyar. Bende o ağırlık yok."')],
    hes: [Tr('"Yüzde sekiz yukarı, ikimiz de. Müşteri iki sent fark eder, biz ayda yüz dolar."'), Tr('"Listeyi yazdım. Altı kalem, hepsi maliyetin üstünde."')],
    dost: [Tr('"Birbirimizi batırmak için mi uğraşıyoruz? Ben bunu istemiyorum."'), Tr('"Çalışanlara hakkını verebilmek istiyorum. Bu fiyatla veremiyorum."')],
    sert: [Tr('"Ben bir yıl daha zararına satarım. {Siz|Sen}?"'), Tr('"Anlaşmazsak yarın yüzde on daha indiriyorum."')],
  }),
  buy: () => ({
    ov: [Tr('"{Sizin elinizden|Senin elinden} çıkmış bir yer. Onun için istiyorum."'), Tr('"Orayı yaşatırım. Kapısında {sizin adınız|senin adın} da kalabilir."')],
    hes: [Tr('"Uzakta kalıyor, yolu gelirini yiyor. Bana yakın."'), Tr('"Peşin veririm. Bugün satarsa{nız|n} yarın para bankada."')],
    dost: [Tr('"Çalışanların hepsi kalır. Söz veriyorum."'), Tr('"Açık söyleyeyim, uzun zamandır orayı istiyorum. Cesaret edip soramamıştım."')],
    sert: [Tr('"Yanına bir tane ben açarsam bu fiyatı da bulamaz{sınız|sın}."'), Tr('"Bugün teklif ediyorum. Haftaya etmem."')],
  }),
  supply: () => ({
    ov: [Tr('"{Sizin deponuzdan|Senin depondan} çıkan mala kimse bakmaz bile, alır."'), Tr('"Rafımda {sizin damganız|senin damgan} dursa bana da itibar olur."')],
    hes: [Tr('"Depoda durduğu her gün masraf. Bende bir haftada satılır."'), Tr('"Toplu alırım, taşımasını da ben yaparım."')],
    dost: [Tr('"Doğrusu elim dar bu ara. Bana iyilik etmiş olur{sunuz|sun}."'), Tr('"Bugün bana, yarın {size|sana}. Unutmam."')],
    sert: [Tr('"Bozulunca kimse almaz. Şimdi ver{in|}, ziyan olmasın."'), Tr('"Başkası da satıyor. Ona giderim."')],
  }),
  jv: () => ({
    ov: [Tr('"{Sizin girdiğiniz|Senin girdiğin} işe ben gözüm kapalı girerim."'), Tr('"Bu işi {sizden|senden} öğrenmek istiyorum."')],
    hes: [Tr('"Payı baştan yazalım. Kâr da zarar da yarı yarıya."'), Tr('"Önce masrafları göreyim, sonra parayı konuşuruz."')],
    dost: [Tr('"Tek başıma büyüyemiyorum. Birlikte deneyelim."'), Tr('"Kaybedersek de birlikte kaybederiz. Buna varım."')],
    sert: [Tr('"Ortağım olmaz{sanız|san} rakibim olur{sunuz|sun}. Birini seç{in|}."'), Tr('"Ya bugün başlarız ya da ben başkasıyla başlarım."')],
  }),
};
/* sonuç: kabul, şartlı, ret */
const PAR_RES = {
  truce: ({ m }) => ({
    yes: [Tr('Peki. Bu akşam adamlarıma haber veririm, iki hafta kimse kimsenin kuyusuna yaklaşmaz. {Sizinkiler|Seninkiler} de yaklaşmasın.'), Tr('Tamam. Doğrusu bunu duymaya ihtiyacım vardı. İki hafta. Sonra yine oturur konuşuruz.')],
    half: [Tr`Olur, ama bir şartla. Son yangında çatısı giden depoyu biri onaracak. ${m} {verin|ver}, ateşkes bugün başlasın.`],
    no: [Tr('Bunu bana geçen ay {söyleseydiniz|söyleseydin} başkaydı. Şimdi adamlarımın yüzüne bakamam.'), Tr('Sözle ateş sönmüyor. Bana daha fazlası lazım.')],
  }),
  pact: ({ m }) => ({
    yes: [Tr('Anlaştık. Listeyi yarın asarım, {siz de asın|sen de as}. Kimse kimseden bir sent aşağı inmesin.'), Tr('Kabul. Bu akşam ilk defa defterin başına korkmadan oturacağım.')],
    half: [Tr`Elimde ucuza bastığım bir yığın mal var, onu bu listeyle satamam. Farkı {karşılarsanız|karşılarsan} anlaşırız: ${m}.`],
    no: [Tr('Fiyatımı müşterimin yüzüne bakarak koyarım, başkasının listesine bakarak değil.'), Tr('Bunu biri duyarsa ikimiz de mahkemelik oluruz. Bugün o havada değilim.')],
  }),
  buy: ({ m }) => ({
    yes: [Tr('Tamam, satarım. {Sizden|Senden} fazla para istemeyeceğim, orayı iyi birine bırakmak daha önemli.'), Tr('İkna oldum. Fiyatta da makul olacağım, pazarlıkla bozmayalım.')],
    half: [Tr('Satarım ama yok pahasına değil. Oranın bende bir hatırı var.'), Tr('Düşündüm. Olur, ama değerini isterim.')],
    no: [Tr('Şimdi olmaz. Orayı satarsam akşam eve gidince ne diyeceğimi bilemem.'), Tr('Hayır. Bir daha {sorun|sor}, belki başka bir gün başka bir cevabım olur.')],
    price: [Tr`${m} diyorum. Bunun altına inemem, ustabaşıma söz verdim.`, Tr`${m}. Rakamı gelirken yolda düşündüm, daha düşük söyleyecektim, vazgeçtim.`],
  }),
  supply: ({ m }) => ({
    yes: [Tr('Al{ın|}. Maliyetine veriyorum. Yarın sabah arabalar yola çıkar.'), Tr('Olur. On gün boyunca benim fiyatımdan alır{sınız|sın}. Kâtibe söylerim.')],
    half: [Tr`Vereyim, ama taşımasını ve çuvalları {siz karşılayın|sen karşıla}. ${m} tutuyor.`],
    no: [Tr('Ucuza verirsem öteki müşterilerim de ister. Olmaz.'), Tr('Şimdilik beklesin. Kışa fiyatı çıkar belki.')],
  }),
  jv: ({ j }) => ({
    yes: [Tr`O zaman anlatayım. ${j} Ne kadar {koyarsınız|koyarsın}?`, Tr`Güzel. İş şu: ${j} Payını söyle{yin|}, bu hafta başlatayım.`],
    half: [Tr`Tam emin değilim ama deneyelim. ${j} Küçük {başlayın|başla} isterse{niz|n}.`],
    no: [Tr('Şu sıra yeni bir işe girecek hâlim yok. Belki seneye.'), Tr('Ortaklık için birbirimizi daha iyi tanımamız lazım. Kusura bakma{yın|}.')],
  }),
};
const PAR_JV = () => [Tr('Nehre ikinci bir yük vapuru koyacağım, kullanılmış ama kazanı yeni.'), Tr('Göllerden vagonla buz getirteceğim, oteller yazın kapışır.'), Tr('Su basmış eski bir gümüş ocağını boşaltıp yeniden açacağım.'), Tr('Orduya battaniye dokutacağım, altı haftada iki bin tane.'), Tr('Konserve fabrikası kuruyorum, şeftaliyle domates.'), Tr('İki kasaba arasına telefon hattı çektireceğim.')];
const PAR_HAND = () => ({ proud: [Tr('Kâtibim yarın yazılı kopyasını yollar. Memnun oldum.'), Tr('Doğru bir karar verdik. Elinizi sıkayım.')], cold: [Tr('Yazıya geçiriyorum. Şurayı da siz imzalayın lütfen.'), Tr('Teşekkür ederim. Beklediğimden kısa sürdü.')], warm: [Tr('Ver elini. Bak, oturup konuşunca ne kolaymış.'), Tr('Oldu bu iş. İçim ferahladı valla.')], sly: [Tr('Güzel. Bunu şimdilik kimseye söylemeyelim, siz de söylemeyin.'), Tr('Sizinle konuşmak rahat. Buna alışık değilim.')], hot: [Tr('Tamamdır! Garson, iki kadeh! Yok, üç, bir de kendine koysun.'), Tr('Sözünü tut, ben de tutarım. Hadi bakalım.')], old: [Tr('Hayırlı olsun evlat. Kâğıda gerek yok, ama sen istersen yazarız.'), Tr('Bunu akşam eve gidince anlatacağım. Güzel oldu.')] });
/* patronun sana sorusu: [söz, [cevap, yakınlık, karşılık], …] */
const PAR_ASK = () => [
  [Tr('Bir şey soracağım. Bu işlere neden {girdiniz|girdin}? Para için diyenlere inanmıyorum artık.'), [Tr('"Kimseye muhtaç olmamak için."'), 3, Tr('Bunu anlıyorum. Ben de öyle başladım. Sonra bana muhtaç olanlar çoğaldı.')], [Tr('"Para için, gerçekten."'), 1, Tr('En azından doğru {söylüyorsunuz|söylüyorsun}. Çoğu kişi önce bir hikâye anlatıyor.')], [Tr('"Bir gün geri dönüp göstermek için."'), 3, Tr('Kime göstereceğini{zi|} sormuyorum. Hepimizin bir kişisi var.')]],
  [Tr('Akşamları ne {yapıyorsunuz|yapıyorsun}? Ben eve gidince ne yapacağımı bilemiyorum, işten başka bir şey öğrenmemişim.'), [Tr('"Ateş yakıp oturuyorum."'), 3, Tr('Ne güzel. Ben ocağın başına otursam yine yarının işini düşünüyorum. Aynı şey değil galiba.')], [Tr('"Kart oynuyorum, kaybediyorum."'), 2, Tr('Bir gün birlikte kaybedelim. Benim de elim kötüdür.')], [Tr('"Çalışıyorum ben de."'), 1, Tr('Demek iki kişiyiz. Kimseye söylemeyelim, övünç sanıyorlar.')]],
  [Tr('Yolda neler gördü{nüz|n} bu ara? Ben aylardır bu kasabadan çıkmadım.'), [Tr('"Bir sürü yabani at, sabah sisinde."'), 3, Tr('Durup baktı{nız|n} mı? Güzel. Ben olsam bakmadan geçerdim, sonra da akşam aklıma gelirdi.')], [Tr('"Yanmış çiftlikler, boş evler."'), 2, Tr('Evet, onu ben de duyuyorum. Bir şey yapmalı diyoruz, sonra sabah oluyor, iş başlıyor.')], [Tr('"Toz, daha çok toz."'), 1, Tr('Güldürdü{nüz|n} beni. İyi oldu, uzun bir gündü.')]],
  [Tr('Birine güvenip yanıldığı{nız|n} oldu mu hiç?'), [Tr('"Oldu. Hâlâ aklımda."'), 3, Tr('Benim de. İnsan parayı unutuyor, yüzünü unutmuyor.')], [Tr('"Olmadı, çünkü kimseye güvenmem."'), -1, Tr('Bunu bana {söylediniz|söyledin}, demek biraz güven{iyorsunuz|iyorsun}. Neyse.')], [Tr('"Yanıldım ama yine güvenirim."'), 4, Tr('Öyle söyleyen az. Çoğu yalan söyler, {sizinki|seninki} yalana benzemiyor.')]],
  [Tr('Doğduğu{nuz|n} yere en son ne zaman {gittiniz|gittin}?'), [Tr('"Uzun zaman oldu. Kimse kalmadı."'), 3, Tr('Bizimki de öyle. Ev duruyormuş, içinde başkaları oturuyor. Uzaktan bakıp döndüm.')], [Tr('"Gitmiyorum. İyi hatıram yok."'), 2, Tr('Sormasaydım keşke. Bir kahve daha içelim.')], [Tr('"Yakında gideceğim."'), 1, Tr('{Gidin|Git}. Ben hep yakında dedim.')]],
  [Tr('Benim için ne diyorlar dışarıda? Kırılmam, {söyleyin|söyle}.'), [Tr('"Sert ama sözünde durur diyorlar."'), 4, Tr('Buna razıyım. Mezar taşıma bile yazılır.')], [Tr('"Pek sevilmiyor{sunuz|sun}, doğrusu."'), 1, Tr('Biliyorum. Yine de birinin yüzüme söylemesi garip bir şekilde iyi geldi.')], [Tr('"Ben kulak asmam öyle şeylere."'), 2, Tr('Kibarca bir cevap. Demek iyi bir şey demiyorlar.')]],
];
/* gözdağı */
const PAR_THREAT = () => ({
  me: [Tr('"Son bir şey. Yolumdan çekil{in|}. Bunu iyilikle söylüyorum."'), Tr('"Kapını{zın|n} önünden geçerken hep aynı pencerede ışık oluyor. Bilmeni{zi|} istedim."')],
  ok: { proud: Tr('Ailemi bu işe karıştırmayın. Tamam. Bir şey istiyorsanız alın, ama bir daha bu masaya oturmam.'), cold: Tr('Anlıyorum. Riski hesapladım, değmez. Bir yeri boşaltıyorum. Bunu da defterime yazıyorum.'), warm: Tr('Sen böyle biri miydin? Ellerim titriyor bak. Al ne istiyorsan, bırak beni gideyim.'), sly: Tr('Bunu sizden beklemiyordum, iyi saklamışsınız. Peki. Geri çekiliyorum. Şimdilik.'), hot: Tr('Benimle... Tamam. Tamam be. Adamlarımın çoluğu çocuğu var, onun için diyorum tamam.'), old: Tr('Bu yaşta korkmam sanıyordum. Korktum. Al senin olsun, kalkıyorum ben.') },
  no: { proud: Tr('Beni tehdit eden ilk kişi siz değilsiniz. Öncekilerin adını hatırlamıyorum. İyi günler.'), cold: Tr('Bu konuşma bitti. Şerife ne söyleyeceğimi yolda düşünürüm.'), warm: Tr('Yazık. Seni soframa oturtacaktım. Kalkıyorum ben.'), sly: Tr('Garson her şeyi duydu, bunu da hesaba katın. İyi akşamlar.'), hot: Tr('Bir daha söyle! Söyle de herkes duysun! Kalk, kalk git karşımdan.'), old: Tr('Ben iki savaş gördüm evlat. Sen daha neyle tehdit ettiğini bilmiyorsun. Haydi, kalk.') },
});
const PAR_GONE = () => ({ proud: Tr('Sanırım bugün bir yere varamayacağız. Hesabı ben ödedim, siz kahvenizi bitirin.'), cold: Tr('Aynı yerde dönüyoruz. Trenimi kaçırmayayım. Başka zaman.'), warm: Tr('Bugün olmayacak galiba. Kalkayım ben, evde de bekliyorlar. Kızgın değilim ha.'), sly: Tr('Yan masaya biri oturdu, burada bitirelim. Haber yollarım.'), hot: Tr('Yeter, başım ağrıdı. Kötü bir şey söylemeden kalkıyorum.'), old: Tr('Yoruldum evlat, affet. Bunlar bir günde konuşulacak şeyler değil.') });
const PAR_BYE = () => ({
  good: { proud: [Tr('Verimli bir akşamdı. Kapıya kadar eşlik edeyim.'), Tr('Karıma selamınızı söylerim. Yolunuz açık olsun.')], cold: [Tr('Teşekkür ederim. Notları temize çekip yollarım.'), Tr('Trenime yetişiyorum. İyi çalıştık.')], warm: [Tr('Gel sarılayım. Dikkatli git, köprü kaygan.'), Tr('Bir dahaki sefere bize gel, burada kahve pahalı.')], sly: [Tr('Önce siz çıkın, ben biraz daha oturacağım. Görüşmek üzere.'), Tr('İyi bir konuşmaydı. Nadir oluyor.')], hot: [Tr('Hadi eyvallah. Bir ihtiyacın olursa yaz, ama kısa yaz.'), Tr('İyi oldu bu. Atımı bağladığım yeri hatırlasam giderim.')], old: [Tr('Kolunu ver evlat, kalkayım. Sağ ol. Yine görüşelim, ama çok bekletme.'), Tr('Hava kararmadan git. Beni merak etme, torun alacak.')] },
  none: { proud: [Tr('Bugün konuşmakla yetindik. O da bir şeydir.')], cold: [Tr('Bir sonuç çıkmadı ama birbirimizi tanıdık. İyi günler.')], warm: [Tr('İş konuşmadık sayılır, sohbet ettik. Bana yeter.')], sly: [Tr('Bir şey istemeden gelen azdır. Bunu aklımda tutacağım.')], hot: [Tr('E, bunun için mi geldik? Neyse, bira güzeldi.')], old: [Tr('Laflamak da lazım arada. Sağ ol geldiğin için.')] },
});

/* ================= Baronlar Masası ================= */
const TABLE_IN = (ad) => [
  [[0, Tr('Herkes geldi mi? Kapıyı kapatalım. Yemekten önce iki konumuz var, uzatmayalım.')], [1, Tr('Geçen sefer de uzatmayalım demiştin, gece yarısı çıktık.')], [0, Tr`Çünkü sen konuştun. Hoş geldiniz ${ad}, şöyle oturun.`]],
  [[1, Tr('Yol berbattı, tekerlek iki kere çamura girdi.')], [2, Tr('Benim geldiğim yoldan gelseydin. Kaç kere söyledim.')], [0, Tr`Yolu sonra konuşursunuz. ${ad} da burada, başlayalım.`]],
  [[0, Tr`Oturun lütfen. Bugün aramızda ${ad} var. Bazılarınız tanıyor, bazılarınız hakkında konuşuyor.`], [2, Tr('Ben iyi şeyler duydum.')], [1, Tr('Ben her şeyi duydum. Hoş geldiniz yine de.')]],
  [[2, Tr('Yemekte ne var?')], [0, Tr('Kuzu. İki konudan sonra.')], [2, Tr('O zaman ben ikisine de evet diyorum.')], [0, Tr`Önce dinle. Hoş geldiniz ${ad}, başlıyoruz.`]],
];
const TABLE_OUT = (ad) => [
  [[0, Tr('Konular bitti. Kâğıtları toplayalım, garson kapıda bekliyor.')], [1, Tr('Bir dahaki sefere benim otelde yapalım, buranın sandalyesi belimi ağrıttı.')]],
  [[0, Tr`Bugünlük bu kadar. ${ad}, geldiğiniz için teşekkür ederim.`], [2, Tr('Kuzu soğumuştur.')]],
  [[0, Tr('Teşekkür ederim, medeni bir toplantı oldu.')], [1, Tr('Kimse bağırmadı, tuhaf.')], [0, Tr('Daha tatlı gelmedi.')]],
];
/* iki konu arasında laflama */
const TABLE_MID = () => [
  [[1, Tr('Sen geçen ay hastaymışsın, duydum. İyi misin şimdi?')], [2, Tr('İyiyim. Doktor masada oturmayı yasakladı, ben de buraya geldim.')]],
  [[2, Tr('Bu arada kızın evlenmiş, hayırlı olsun.')], [1, Tr('Yeğenim. Ama sağ ol, çiçekleri aldık.')]],
  [[1, Tr('Trenler yine gecikiyor. Üç vagon malım istasyonda çürüyor.')], [0, Tr('Hepimizin öyle. Onu da konuşuruz, sırası var.')]],
  [[2, Tr('Bir su alabilir miyim? Sıcak oldu burası.')], [0, Tr('Pencereyi açın. Yok, açmayın, dışarıdan duyulur.')]],
];
/* önergeyi sunan; lehte ve aleyhte sözler (üçer kişi ayrı ayrı alır) */
const MOT_SAY = {
  varil: () => ({ x: [Tr('Varilin fiyatı üç aydır düşüyor. Kuyuları bir hafta kısalım derim. Az petrol çıkarsa fiyat toparlanır.')], y: [Tr('Ben zaten iki kuyuyu kapattım, kârına çalışmıyordu. Hep beraber yaparsak bir anlamı olur.'), Tr('Depolar dolu, satacak yer yok. Bir hafta durmak kimseyi öldürmez.'), Tr('Ben varım, ama herkes gerçekten kıssın. Geçen sefer biri gece çalıştırdı.')], n: [Tr('O bir haftada işçinin yevmiyesini kim ödeyecek? Evde kışlık alacaklar daha.'), Tr('Biz kısarsak doğudakiler satar. Müşteriyi bir kere kaybedersen dönmez.'), Tr('Fakir evinde lamba yağı bu. Fiyatını biz yükseltmeyelim.')] }),
  ates: () => ({ x: [Tr('Yangınları konuşmamız lazım. Bu masadaki kimse, bu masadakinin malına dokunmasın. Yazılı istemiyorum, söz yeter.')], y: [Tr('Geçen ay iki adamım yandı, biri ağır. Annesiyle konuşmak bana düştü. Evet diyorum.'), Tr('Sigorta artık bizi istemiyor. Sırf bunun için bile evet.'), Tr('Geç bile kaldık. Tamam.')], n: [Tr('Söz veririz, sonra biri bozar, suç kimde diye kavga ederiz. Ben söz vermem.'), Tr('Bana ateş edenin karşısında elimi bağlamam, kusura bakmayın.'), Tr('Kimin yaktığını hepimiz biliyoruz. Önce o konuşsun.')] }),
  bolge: () => ({ x: [Tr('Haritayı getirdim. Kasabaları paylaşalım, kimse kimsenin kapısında indirim yapmasın. Bir süre rahat nefes alırız.')], y: [Tr('Aynı sokakta üç dükkân, üçü de zararda. Bu böyle gitmez. Evet.'), Tr('Bana kuzeyi bırakırsanız güneyde gözüm yok.'), Tr('Bir yıl deneyelim. Olmazsa haritayı yırtarız.')], n: [Tr('Müşteri nereden alacağına kendi karar versin. Ben kimseye sokak bırakmam.'), Tr('O haritada bana düşen yerde iki ev, bir köpek var. Hayır.'), Tr('Bunun adı kanunda geçiyor. Ben imza atmam.')] }),
  okul: ({ m }) => ({ x: [Tr`Gazetede okudunuz mu, kırk çocuk kilisenin ahırında ders görüyormuş. Adam başı ${m}, okula bir kanat ekleyelim.`], y: [Tr('Ben okula gidemedim, imzamı yirmi yaşında öğrendim. Evet.'), Tr('Yanımda çalışacak olanlar o çocuklar. Okusunlar.'), Tr('Evet. Kapısına adımız yazılmasa da olur. Yazılırsa da olur.')], n: [Tr('Okul ilçenin işi. Bir kere verirsek her yıl isterler.'), Tr('Bu ay veremem. Sebebini de burada anlatmak istemem.'), Tr('Önce kendi işçimin çocuğuna bakayım, sonra konuşuruz.')] }),
  vali: ({ m }) => ({ x: [Tr`Vali önümüzdeki ay buraya geliyor. Bir yemek verelim, adam başı ${m}. Birkaç kanun var, konuşulsa iyi olur.`], y: [Tr('Geçen sefer yanına ben oturdum, iyi dinliyor. Evet.'), Tr('Yol yapılacaksa bizim tarafa yapılsın. Bunu da ancak yemekte söylersin.'), Tr('Ben olurum, yeter ki konuşma yapmayayım.')], n: [Tr('Vali yer, içer, teşekkür eder, gider. Üç kere gördüm bunu.'), Tr('Ben bunun adını bilirim, siz yemek diyorsunuz. Hayır.'), Tr('O parayla işçiye kışlık alırım.')] }),
  toptan: () => ({ x: [Tr('Toptancı hepimize ayrı fiyat söylüyor, geçen gün karşılaştırdık. Beraber sipariş verelim, bir de o düşünsün.')], y: [Tr('Bana en yükseğini söylemiş. Evet diyorum, hem de seve seve.'), Tr('Dört vagon birden alırsak demiryolu da indirim yapar.'), Tr('Mantıklı. Defteri ben tutarım.')], n: [Tr('Benim toptancım yirmi yıllık arkadaşım. Yüzüne bakamam.'), Tr('Kimin malı önce gelecek diye kavga ederiz. Hayır.'), Tr('Ben ne aldığımı size göstermek istemiyorum, açık söyleyeyim.')] }),
  esnaf: () => ({ x: [Tr('Küçük dükkânlar çoğaldı. Bir ay zararına satalım, dayanamazlar, yerleri ucuza düşer. Hoş bir öneri değil, biliyorum.')], y: [Tr('Bize de böyle yapmışlardı, ayakta kaldık. Kalan kalsın.'), Tr('İş iş. Evet.'), Tr('İçime sinmiyor ama kabul. Biz yapmazsak doğudakiler yapacak.')], n: [Tr('Köşedeki bakkal ben beş parasızken bana veresiye verdi. Hayır, asla.'), Tr('O dükkânların arkasında evleri var. Orada yatıyorlar. Hayır.'), Tr('Buna evet dersem eve gidip nasıl yemek yerim?')] }),
  gazete: ({ m }) => ({ x: [Tr`Ova Gazetesi iki haftadır bizi soruşturuyor. Adam başı ${m} ilan verelim. Baskı yapmıyoruz, yalnızca ilan.`], y: [Tr('O gazeteci dün kapımdaydı, çocuklara soru sormuş. Evet.'), Tr('İlan ilandır, müşteri de gelir. Tamam.'), Tr('Ben zaten veriyorum. Siz de verin.')], n: [Tr('Bir şey saklamıyorsak neden para veriyoruz?'), Tr('Gazeteciyi satın aldık diye de haber olur. Hayır.'), Tr('Bırakın yazsınlar. Ertesi gün balık sarıyorlar zaten.')] }),
  senlik: ({ m }) => ({ x: [Tr`İnsanlar bizi sokakta görünce susuyor, fark ettiniz mi? Bir şenlik verelim. Bira, müzik, çocuklara yarış. Adam başı ${m}.`], y: [Tr('Ne güzel olur! Karım da gelir. Evet.'), Tr('En son ne zaman dans ettim, hatırlamıyorum. Varım.'), Tr('Fıçıları ben yollarım, bana maliyetine gelir.')], n: [Tr('Bir akşam bira içtiler diye bizi sevmezler.'), Tr('Sarhoş olurlar, kavga çıkar, faturası bize gelir.'), Tr('O parayı kuyuya versek daha hayırlı.')] }),
  dogu: ({ m }) => ({ x: [Tr`Doğudan büyük bir şirket geliyor, istasyon çevresindeki arsaları soruyorlar. Adam başı ${m} koyup onlardan önce alalım.`], y: [Tr('O şirketi tanıyorum, girdikleri yerde kimse kalmıyor. Evet, hem de hemen.'), Tr('İlk defa hepimizin derdi aynı. Varım.'), Tr('Arsa kötü yatırım değildir, en kötü ihtimalle elimizde kalır.')], n: [Tr('Gelsinler. Rekabetten korkan dükkân açmasın.'), Tr('Bana ortaklık teklif ettiler, bunu saklamayacağım. Hayır diyorum.'), Tr('Paramız biter, onlarınki bitmez. Başka bir yol bulalım.')] }),
};
/* sana söz verilir */
const TABLE_ASK = (ad, ay, no) => [Tr`${ay} evet, ${no} hayır. ${ad}, siz ne diyorsunuz?`, Tr`Şu ana kadar ${ay} kişi istiyor, ${no} kişi istemiyor. Sıra sizde ${ad}.`, Tr`Herkesi dinledik: ${ay} evet, ${no} hayır. ${ad}, son söz sizin.`];
const TABLE_RES = () => ({
  pass: [Tr('Kabul edilmiştir. Bunu yarın uygulamaya koyarız.'), Tr('Çoğunluk istedi, oldu. Geçelim.')], fail: [Tr('Yeterli oy çıkmadı. Bu konu kapanmıştır.'), Tr('Olmadı. Belki başka bir zaman.')],
  sour: [Tr('Bunu hatırlayacağım, haberiniz olsun.'), Tr('Peki. Çoğunluk öyle istiyorsa.'), Tr('Yanlış yapıyoruz ama tutanağa geçsin, ben söyledim.')], glad: [Tr('Doğru karar.'), Tr('Buna sevindim, gerçekten.'), Tr('Güzel. Artık yemek yiyebilir miyiz?')],
});
/* kulis: oyunu çevirmek için fısıldanan söz ve karşılığı */
const TABLE_LOB = {
  ov: () => [Tr('"{Siz ne derseniz|Sen ne dersen} ötekiler de ona dönecek."'), Tr('"{Sizin aklınıza|Senin aklına} güvenirim. Bir daha {düşünün|düşün}."')], hes: () => [Tr('"{Size|Sana} getirisini yazdım, {bakın|bak}."'), Tr('"Zararı küçük, kazancı uzun sürer."')],
  dost: () => [Tr('"Bunu benim için {yapın|yap}. Borcum olsun."'), Tr('"İçten içe {sizin de istediğinizi|senin de istediğini} biliyorum."')], sert: () => [Tr('"Karşı durursa{nız|n} bunu unutmam."'), Tr('"Yanlış tarafta kalma{yın|}."')],
  yes: () => [Tr('Peki, fikrimi değiştiriyorum. Yazın böyle.'), Tr('Haklı {olabilirsiniz|olabilirsin}. Oyumu değiştiriyorum.')], no: () => [Tr('Hayır, kararımı verdim ben.'), Tr('Kulağıma fısıldamayın, herkes görüyor.')],
};
/* {siz|sen} */
const parU = (s, id) => { const sen = ['warm', 'hot', 'old'].includes(MAGNATES[id].tr); return s.replace(/\{([^{}|]*)\|([^{}|]*)\}/g, (q, a, b) => (sen ? b : a)); };
