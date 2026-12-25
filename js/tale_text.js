'use strict';
/* ==========================================================
   FRONTIER'S END — "Geriye Kalan İsim": hikâyenin sözleri
   Motor: js/tale.js. Sahneler: js/story_film.js, js/tale_film.js.
     TALE_SAY     Silas'ın cümleleri (gün içinde, uzaktan duyulan ses). Ölen çocuğuna senin gününü anlatır.
     TALE_NOTES   İsimler defteri: oyuncunun ağzından kısa notlar. Yalnızca bildiklerini yazar.
     TALE_TALK    konuşmalar. Bir konuşma düğüm listesidir:
                    ['G', söz, { ... }]        G konuşur (TALE_WHO); film: { cam, gap, act, dir }
                    ['-', saniye]              sessizlik
                    { ask: [{ t, go, k, if }] } seçenekler (oyuncunun sözleri seslendirilmez)
                    işlev                      o anda çalışır (sonuçlar)
   Sözler hem oyun içindeki konuşmada hem sinematikte aynı yerden okunur.
   Kadın karakterde değişen sözler tMF(erkek, kadın) ile ayrılır. İngilizcede cinsiyete göre değişen sözcükler çeviride
   {he|she} biçiminde yazılır ve tSex ile seçilir.
   ========================================================== */
const taleFem = () => !!(G.player && G.player.look && G.player.look.sex === 'f');
const tMF = (m, f) => (taleFem() ? f : m);
const tSex = (s) => String(s).replace(/\{([^{}|]*)\|([^{}|]*)\}/g, (q, m, f) => (taleFem() ? f : m));
/* doğum adı: ekranda cinsiyete göre yazılır, ikisi aynı okunur */
const taleBorn = () => (taleFem() ? 'Frances' : 'Francis');

/* konuşanlar: kısa anahtar → ad (tanınmadan önceki ad: js/tale.js taleName) */
const TALE_WHO = {
  S: () => 'Silas', G: () => 'Edwin Garrick', M: () => Tr('Dr. Marsh'), R: () => Tr('Şerif Reddick'), O: () => Tr('Peder Oakes'), Y: () => 'Mateo Reyes', E: () => 'Edith Crewe',
  K: () => Tr('Kâtip'), C: () => Tr('Müşteri'), N: () => Tr('Komşu Kadın'), P: () => G.player.name, X: () => Tr('Yabancı'),
};

/* ---------------- Silas'ın cümleleri ---------------- */
const TALE_SAY = {
  sabah: () => tMF(Tr('Bugün yola çıktı. Arkasına bakmadı. İyi.'), Tr('Bugün yola çıktı. İki kişi dönüp baktı. O arkasına bakmadı. İyi.')),
  gece: () => Tr('Ateşi rüzgârın altına kurdu. Öğrenecek.'),
  yemek: () => Tr('Fasulyeyi soğuk yedi. Sen de ısıtmamı beklemezdin.'),
  kazanc: () => Tr('İlk parasını saydı. Sonra bir daha saydı.'),
  av: () => Tr('Geyiği tek atışta vurdu. Sonra yanında biraz bekledi.'),
  balik: () => Tr('Bütün gün balığa oturdu, hiçbir şey tutamadı. Hangimize çekmiş, bilmem.'),
  at: () => Tr('Bir at aldı. Sen olsan karayı isterdin.'),
  karaAt: () => Tr('Karayı seçti. Senin seçeceğini.'),
  kan: () => Tr('Bugün birini vurdu. Gece uyumadı. Uyusaydı korkardım.'),
  suc: () => Tr('Yüzünü sakladı. Ben de sakladım zamanında. Sebebi başkaydı.'),
  hapis: () => Tr('Bir gece içeride yattı. Dört duvar insana iyi gelir derler. Yalan.'),
  dayak: () => Tr('Dayak yedi. Şapkasını yerden aldı, silkeledi, taktı. Tamam.'),
  kumar: () => Tr('Kâğıtta kaybetti. İyi ki erkenden kaybetti.'),
  sarki: () => Tr('Şarkı söyledi. Sesi kötü. Devam etsin.'),
  yardim: () => Tr('Durup yardım etti. Kimse bakmıyordu. Ben bakıyordum.'),
  gecti: () => Tr('Yanından geçip gitti. Ben de geçip gitmiştim birinin yanından.'),
  kredi: () => tMF(Tr('Garrick’in parasıyla iş kurdu. Güldüm. Epeydir gülmemiştim.'), Tr('Senede kocasının adını sormuşlar. Kendi adını yazdı. Güldüm. Epeydir gülmemiştim.')),
  dukkan: () => tMF(Tr('Bir dükkân açtı. Babası da dükkâncıydı.'), Tr('Bir dükkân açtı. “Sahibi kim?” demişler. “Karşınızda” demiş. Babası da dükkâncıydı.')),
  satis: () => Tr('Tezgâhın arkasında iyi duruyor. Ellerini nereye koyacağını biliyor.'),
  calisan: () => Tr('Yanına adam aldı. Ücretini cuma günü verdi. Cuma önemlidir.'),
  ev: () => Tr('Kapısını kendi astı. Biraz eğri. Sen nasıl olsa pencereden çıkardın.'),
  evlilik: () => tMF(Tr('Evlendi bugün. Uzaktan baktım. Annen olsa ağlardı.'), Tr('Evlendi bugün. Koluna girip yürütecek kimsesi yoktu. Uzaktan ben de yürüdüm.')),
  cocuk: () => Tr('Kaç gecedir ışığı yanıyor. Bilirim o ışığı.'),
  tren: () => Tr('Trene bindi. Bu hat başka yerden geçecekti.'),
  oto: () => Tr('Atsız bir araba aldı. Kısrak görse küserdi.'),
  kisrak: () => Tr('Kısrak öldü bugün. Seni de taşımıştı, onu da.'),
  gomme: () => Tr('Birini gömdü. Toprağı eliyle düzeltti. Bunu ona kimse öğretmedi.'),
  kar: () => Tr('Kar yağdı. Sen kar görmedin hiç.'),
  deniz: () => Tr('Denizi gördü. Sana söz vermiştim, hatırlarsın.'),
  doktor: () => Tr('Bugün az kalsın gidiyordu. Doktorun adını duyunca oturdum.'),
  yaz: () => Tr('Bu gece gökyüzüne bakmıyorum.'),
  isik: () => Tr('Işığımı gördü galiba. Söndürdüm.'),
  don: () => Tr('Dön.'),
  buldu: () => Tr('Buldu.'),
  zengin: () => tMF(Tr('Zengin oldu. Zenginlik insanı değiştirmez derler. Bakacağız.'), Tr('Zengin oldu. Şimdi hepsi şapka çıkarıyor. Geçen yıl yol vermiyorlardı.')),
  iflas: () => Tr('Her şeyini kaybetti. Sabah erkenden kalktı yine.'),
  yuzyil: () => Tr('Yeni yüzyılmış. Eskisiyle hesabım bitmedi daha.'),
  otuz: () => tMF(Tr('Otuz oldu. Benim aklımda pasta hâlâ dört mumlu.'), Tr('Otuz oldu. Sana aldığım kurdele hâlâ cebimde.')),
  kustu: () => Tr('Epeydir anlatmadım. Kızmıştım. Geçti.'),
  bilmeden: () => Tr('Bilmeden yaptı. Ben bilerek bekledim.'),
  bir: () => Tr('Bir kişi daha.'),
  yapma: () => Tr('Yapma.'),
};
/* finalden sonra: artık seninle konuştuğunu ikiniz de bilirsiniz */
const TALE_AFTER = {
  gece: () => Tr('Sana da anlatıyorum artık. İkinize birden konuşmak zormuş.'),
  dukkan: () => Tr('Dükkânına uğradım. Terazi biraz senden yana tartıyor. Düzelt onu.'),
  kar: () => Tr('Kar yağıyor. Küçüğe de anlattım. İnanmadı.'),
  dayak: () => Tr('Yüzünü gözünü gördüm. Soğuk su koy. Bir de sebebini düşün.'),
  yaz: () => Tr('Bu gece Hollow Rock’a ineceğim. Gelirsen iki kupa getir.'),
  para: () => Tr('Thomas da böyleydi. Kitabı satar, parasını iki kere sayardı.'),
};
/* Tek Hayat'ta finalden önce ölürsen (cenaze sinematiği): ilk günün sözüne döner, ölen çocuğuna seni emanet eder */
const TALE_GRAVE = {
  yola: () => Tr('Bugün yine yola çıktı. Bu sefer sana geliyor.'),
  el: () => Tr('Elini tut. Yolu bilmez.'),
};
/* Silas ölünce: senin sesin. Artık sen ona anlatırsın */
const TALE_ME = {
  kar: () => Tr('Kar yağdı Silas. Ona da söyle.'),
  dukkan: () => Tr('Şeker kavanozunu alçağa koydum. Boyları yetsin.'),
  cocuk: () => Tr('Bu gece ışığı ben yaktım.'),
  yaz: () => Tr('Çakılı koydum. Bu kez doğru yere.'),
  yardim: () => Tr('Kimse bakmıyordu. Sen bakıyordun, biliyorum.'),
  elliiki: () => Tr('Senin yaşına geldim. Ateşi hâlâ rüzgârın altına kuruyorum.'),
};

/* ---------------- İsimler defteri ---------------- */
/* anahtar → [kimin ya da neyin adı, not]; aynı adın notları alt alta yazılır */
const TALE_NOTES = {
  kul: () => [Tr('Adını bilmediğim biri'), Tr('Kampımın altmış adım ötesinde ikinci bir ateş yanmış. Kahve hâlâ ılıktı. Yanıma gelmemiş.')],
  mektup: () => [Tr('Adını bilmediğim biri'), Tr('Bir mektup geldi. Tek cümle: “Hollow Rock’a gitme.” Oraya gideceğimi kim söyledi?')],
  tepe: () => [Tr('Adını bilmediğim biri'), Tr('Karşı tepede geceleri bir ateş yanıyor. Yanına varınca sönüyor.')],
  yabanci: () => [Tr('Adını bilmediğim biri'), Tr('Yaşlı bir adam bana kahve verdi. Kısrağın yaşını sordu. Söyledim, “Değil” dedi. Sabah gitmişti; kupası ateşin yanında duruyordu.')],
  hesap: () => [Tr('Adını bilmediğim biri'), Tr('Hesabımı biri ödemiş. Adını bırakmamış.')],
  tahta: () => [Tr('Adını bilmediğim biri'), Tr('Yaş günümde tahta bir at geldi. Bir bacağı kırılmış, sonra yapıştırılmış. Çok eski.')],
  garrick: () => ['Edwin Garrick', tMF(Tr('Bankacı. Adımı duyunca kalemi durdu. Faizi yarıya indirdi, sebebini söylemedi.'), Tr('Bankacı. Önce eşimin adını sordu, sonra benimkini okudu. Kalemi durdu. “Sizin imzanız yeter” dedi.'))],
  harita: () => ['Edwin Garrick', Tr('Odasındaki haritada bir kasabanın adı bıçakla kazınmış. Son dört harfi okunuyor: ROCK.')],
  marsh: () => [Tr('Dr. Adelaide Marsh'), Tr('On sekiz saat başımda beklemiş. Para almadı. “Ben borç yazmam” dedi.')],
  marshIki: () => [Tr('Dr. Adelaide Marsh'), Tr('Saint Clement’in doktoru. Muayeneye para almıyor.')],
  humma: () => [Tr('Dr. Adelaide Marsh'), Tr('Çocukken humma geçirmişim. Kim baktı bana? Elinde kinin varmış.')],
  reddick: () => ['Amos Reddick', Tr('Şerif. Adımı okudu, kâğıdı katlayıp cebine koydu. Deftere geçirmedi.')],
  tufek: () => ['Amos Reddick', Tr('Duvarındaki tüfek tozlu. “Bir kere indi” dedi. “Bir kere de inmedi.”')],
  oakes: () => [Tr('Peder Anselm Oakes'), tSex(Tr`Bana ${taleBorn()} dedi. ${taleBorn()} kim?`)],
  reyes: () => ['Mateo Reyes', Tr('Nakliyecim. Sesi gerçekten güzel. “Sabaha oradayım” demiyor. Bir kere demiş.')],
  sarkisi: () => ['Mateo Reyes', Tr('Güneye sapan bir ayrımda şarkıyı kesti. Uzun yoldan dolaştık. Ayrım geride kalınca kaldığı yerden söyledi.')],
  harlow: () => [Tr('Harlow'), Tr('Kilisede bir levha: 1876 yazında burada kimse ölmemiş. Yaşlılar sebebini bilmiyor.')],
  edith: () => ['Edith Crewe', Tr('Trenden inince yanıma geldi. Kız kardeşi Martha’yı arıyor. Hollow Rock’tan yazarmış.')],
  edith2: () => ['Edith Crewe', Tr('Martha’nın mektubunu ona verdim. Bir gün erken yola çıksalarmış.')],
  tabela: () => [Tr('Soyadım'), Tr('Bir müşteri tabelama baktı. Aynı soyadı Hollow Rock’ta bir dükkânda görmüş. Sahibinin bir çocuğu varmış.')],
  ilan: () => ['Edith Crewe', Tr('Gazetede bir ilan: Hollow Rock’ta oturan Martha ile kızı Ellie’yi arıyor. Her yaz çıkıyormuş.')],
  yer: () => ['Hollow Rock', Tr('Herkes öyle bir yer yok diyor. Mektup oraya gitme diyor. İkisi birden doğru olamaz.')],
  kutular: () => ['Hollow Rock', Tr('Yıkık dükkânda tozsuz tek yer bir raf. Üstünde kinin kutuları var, her birinde bir yıl yazıyor. İlki 1877.')],
  tas: () => ['Hollow Rock', Tr('Kasabanın arkasında küçük bir mezar var. Taşında benim adım yazıyor.')],
  dokun: () => ['Hollow Rock', Tr('Bu benim adım. Ben değilim.')],
  kaz: () => ['Hollow Rock', Tr('Küçük bir tabut. İçinde bir şeker kavanozu etiketi: Hollow Rock Mağazası. Bunu yapmamalıydım.')],
  tutanak: () => [Tr('Kapanış Tutanağı'), Tr('Beş imza: Garrick, Marsh, Reddick, Oakes, Reyes. “Sağ kalan kalmamıştır.” 2 Temmuz 1876.')],
  sayfa: () => [Tr('Kütük sayfası'), tSex(Tr`O sabah yaşayan 31 kişi. Alt alta iki satır: benim adım, 4 yaşında; ${taleBorn()} Whitlock, 4 yaşında.`)],
  kinin: () => ['Mateo Reyes', Tr('Her yaz Hollow Rock’taki rafa bir kutu kinin bırakıyor. On dört yıl gecikmiş bir sözü tutuyor.')],
  imzaG: () => ['Edwin Garrick', Tr('Tutanaktaki ilk imza onun. Otuz birini de ezbere biliyor.')],
  imzaM: () => [Tr('Dr. Adelaide Marsh'), Tr('İmzaladı. O günden beri kimseyi geri çevirmemiş. Irmak geçidini hiç geçememiş.')],
  imzaR: () => ['Amos Reddick', Tr('Thomas Whitlock’u o vurmuş. Elinde şapkası varmış. On iki gece sonra bir atlıyı vurmamış.')],
  imzaO: () => [Tr('Peder Anselm Oakes'), Tr('Doğru listeyi de yazmış. Tanrı şaşırmasın diye.')],
  silas: () => ['Silas', Tr('Hollow Rock’un dükkâncısı. O gece beni önüne oturtup kasabadan çıkaran adam. Yıllardır karşı tepede oturuyormuş.')],
  ben: () => [tSex(Tr`${taleBorn()} Whitlock`), Tr('Benim. 1876’da listede ölü yazılmışım. Tek kutu kinini bana vermiş.')],
  cocuk: () => [Tr('Taştaki çocuk'), Tr('Şekerlerin yarısını kendi yermiş. Dört gün sabahı beklemiş.')],
  silasOldu: () => ['Silas', Tr('Kupasını yıkayıp ters çevirmiş. Ateşi ben yaktım.')],
  paket: () => ['Silas', Tr('Postadan bir kupa ve bir mektup geldi. Sesi tanıyordum. Yüzünü hiç görmedim.')],
};

/* ---------------- kâğıtlar ---------------- */
const TALE_PAPER = {
  mektup: () => [Tr('İmzasız Mektup'), Tr('Hollow Rock’a gitme.')],
  tutanak: () => [Tr('Kapanış Tutanağı'), Tr('2 Temmuz 1876<br><br>Hollow Rock yerleşiminde salgın sonucu sağ kalan kalmamıştır. Cenazelerin kaldırılması tehlikeli görüldüğünden hat bir süre daha tutulacak, yerleşim haritalardan çıkarılacaktır.<br><br>E. Garrick, banka müdürü<br>A. Marsh, hekim<br>A. Reddick, hat komutanı<br>A. Oakes, papaz<br>M. Reyes, arabacı (parmak izi)')],
  sayfa: () => [Tr('Kütük Sayfası'), tSex(Tr`2 Temmuz sabahı sağ olanlar. Otuz bir kişi.<br><br>Abner Cole, 51<br>Martha Dunn, 29<br>Ellie Dunn, 7<br>...<br>${escapeHtml(G.tale && G.tale.name0 || G.player.name)}, 4<br>${taleBorn()} Whitlock, 4<br>...<br><br>Tanrı şaşırmasın diye yazdım. — A. Oakes`)],
  son: () => [Tr('Kapalı Mektup'), Tr('Bana bir borcun yok. Bunu başa yazıyorum. Okumayı burada bırakırsan bari bunu bil.<br><br>Adın sana bir çocuktan kaldı. Onu tanımadan çok iyi taşıdın. Gördüm.<br><br>Merak edersen Hollow Rock’ta küçük bir taş var. Etmezsen de olur. Yaşadın ya, o bana yetti.<br><br>S.')],
  ilan: () => ['The Frontier Gazette', Tr('KAYIP. Hollow Rock’ta oturmuş Martha ile kızı Ellie’den haberi olan varsa, kız kardeşi Edith Crewe’a yazsın.')],
  haber: () => ['The Frontier Gazette', Tr('OTUZ BİR KİŞİ YAŞIYORDU. Gazetemizin eline geçen bir tutanak, 1876 yazında Hollow Rock’ta otuz bir kişinin sağken ölü yazıldığını gösteriyor. Kâğıdın altında beş imza var.')],
};

/* ---------------- konuşmalar ---------------- */
const TALE_TALK = {
  /* --- uzaktan bakan adam --- */
  yabanci: () => [
    ['X', Tr('Gel, otur. Kahve kötü ama sıcak.')],
    ['X', Tr('Nereden böyle?')],
    { ask: [{ t: Tr('Harlow tarafından.'), go: [['X', Tr('Harlow. Yeşil yerdir. Suyu boldur.')]] }, { t: Tr('Her yerden biraz.'), go: [['X', Tr('Güzel cevap. Kimse arkandan gelemez.')]] }, { t: Tr('Sana ne?'), go: [['X', Tr('Doğru. Bana ne.')]] }] },
    ...(G.horse && !G.horse.dead ? [['X', Tr('Kaç yaşında bu kısrak?')], { ask: [{ t: Tr('Bilmem. Benden eski.'), go: [['X', Tr('Değil.')], ['-', 1.6], ['X', Tr('Öyle durmuyor yani.')]] }] }] : []),
    ['X', Tr('Uyku tutuyor mu seni?')],
    { ask: [{ t: Tr('Tutar.'), go: [['X', Tr('İyi. Uykusu olanın hesabı temizdir.')]] }, { t: Tr('Bazen.'), go: [['X', Tr('Bazen de yeter.')]] }] },
    ['X', Tr('Sen uyu. Ateşe ben bakarım.')],
  ],

  /* --- tanışmalar --- */
  garrick1: () => [
    ['G', Tr('Oturun lütfen. Ayakta imza atanı sevmem, acelesi vardır.')],
    ['G', tMF(Tr('Adınız?'), Tr('Kefil olarak eşinizin...'))],
    ['-', 2.4],
    ['G', tMF(Tr('Güzel isim.'), Tr('Gerek yok. Sizin imzanız yeter.'))],
    ['G', Tr('Teminatınız yok, geçmişiniz yok. Normalde hayır derim. Faizi yarıya indiriyorum. Sebebini sormayın, ben de sormuyorum.')],
  ],
  marsh1: () => [
    ['M', Tr('On sekiz saat uyudun. Ben de on sekiz saat uyumadım. Berabereyiz.')],
    ...(taleFem() ? [['M', Tr('İlk yıllar hastalar omzumun üstünden bakardı, doktor arkamdan girecek sanırlardı. Sana da bakacaklar. Bırak baksınlar.')]] : []),
    ['M', Tr('Borcun yok. Ben borç yazmam.')],
  ],
  marsh2: () => [
    ['M', Tr('Göğsün eski bir hummayı hatırlıyor. Dört beş yaşındaymışsın. Kim baktı sana?')],
    { ask: [{ t: Tr('Bilmiyorum.'), go: [['M', Tr('Her kimse, elinde kinin varmış. O zamanlar kinin... kolay bulunmazdı.')]] }, { t: Tr('Beni büyütenler.'), go: [['M', Tr('Olabilir. Ama o yıl bu ovada kinin yoktu. Biliyorum, çünkü ben aradım.')]] }] },
  ],
  reddick1: () => [
    ['R', Tr('Silahını masaya koy. Yavaş. Acelemiz yok, ikimizin de.')],
    ['R', Tr('Adını yaz şuraya.')],
    ['-', 2.6],
    ...(taleFem() ? [['R', Tr('Görenler bir adam gördük diyor. Çıkar şapkanı da yanılmış olsunlar.')]] : []),
    ['R', Tr('Git hadi. Bu seferlik görmedim. Gözlerim zaten eskisi gibi değil.')],
  ],
  reddickOdul: () => [
    ['R', Tr('İyi iş. Paranı say, ben saymam.')],
    ['R', Tr('Adını yaz şuraya.')],
    ['-', 2.6],
    ['R', Tr('Hesabın bende temiz. Öyle kalsın.')],
  ],
  tufek: () => [
    { ask: [{ t: Tr('Bu tüfek hiç inmiyor mu?'), go: [['R', Tr('Bir kere indi.')], ['-', 1.8], ['R', Tr('Bir kere de inmedi.')]] }] },
  ],
  oakes1: () => [
    ['O', tMF(Tr('Hoş geldin Francis. Büyümüşsün.'), Tr('Hoş geldin Frances. Annen saçını iki yandan örerdi. Biri hep kısa kalırdı.'))],
    { ask: [{ t: Tr('Adım o değil.'), go: [['O', Tr('Değil mi? Bağışla. İsimler bende birbirine karışıyor artık. Eskiden tek tek yazardım.')]] },
      { t: tMF(Tr('Francis kim?'), Tr('Frances kim?')), go: [['O', Tr('Kim?')], ['-', 1.8], ['O', Tr('Şey... iyi bir çocuktu.')]] }] },
    ['N', Tr('Aldırma, hepimize bir isim takıyor.')],
  ],
  reyes1: () => [
    ['Y', Tr('Mateo Reyes. Arabam eski, katırlarım huysuz, sesim güzel. Üçünden ikisi doğru.')],
    ...(taleFem() ? [['Y', Tr('Yolda sana laf eden olursa bana söyle. Dilim uzundur, arabam da ağırdır.')]] : []),
    ['Y', Tr('Yükü söyle, yolu söyle. Ama “sabaha oradayım” demem. Onu demem.')],
    { ask: [{ t: Tr('Neden?'), go: [['Y', Tr('Bir kere dedim.')]] }, { t: Tr('Peki.'), go: [] }] },
  ],

  /* --- çatlaklar --- */
  edith: () => [
    ['E', Tr('Affedersiniz. Bu yanın istasyonlarını bilir misiniz?')],
    ['E', Tr('Kız kardeşim Hollow Rock’tan yazardı. Yetmiş altının yazında mektuplar kesildi. Kime sorsam öyle bir yer yok diyor.')],
    { ask: [{ t: Tr('Adını duydum.'), go: [['E', Tr('Duydunuz mu? Yıllardır bunu söyleyen ilk insansınız.')]] }, { t: Tr('Ben de duymadım.'), go: [['E', Tr('Olsun. Sormak da bir şey.')]] }] },
    ['E', Tr('Her yaz geliyorum. Her yaz bir istasyon ileri gidiyorum. Kocam deli olduğumu söylerdi, toprağı bol olsun.')],
    ['E', Tr('Martha’nın kızı vardı. Ellie. Armonika çalmayı ona ben öğretecektim.')],
  ],
  edith2: () => [
    ['E', Tr('Yarın ilk arabayla... Demek yola çıkacaklarmış.')],
    ['-', 1.6],
    ['E', Tr('Bir gün. Yalnızca bir gün erken yazsaydı.')],
    ...(G.player.has('harmonica') ? [['E', Tr('Siz tutun armonikayı. Çalın arada bir. Boş durmasın.')]] : []),
  ],
  tabela: () => [
    ['C', Tr('Bu soyadını bir tabelada daha görmüştüm. Yetmiş beşte, Hollow Rock’ta.')],
    ['C', Tr('Sahibi iyi adamdı. Küçüğünü tezgâha oturturdu, şekerleri o satardı. Yarısını kendi yerdi.')],
    ['C', Tr('Akraban mı?')],
    { ask: [{ t: Tr('Bilmiyorum.'), go: [['C', Tr('Bilmemek ayıp değil. Gerçi soracak kimse de kalmadı orada.')]] }, { t: Tr('@akraba|Değil.'), go: [['C', Tr('Eh. Dünya küçük, soyadı az.')]] }] },
  ],
  katip: () => [
    ['K', Tr('Hollow Rock mu? Kaydı var. Yıllardır isteyen olmadı.')],
    ['K', Tr('Al, masada oku. Dışarı çıkaramam.')],
    () => G.talePaper('tutanak'),
    ['K', Tr('Sondaki parmak izi. Adam okuma bilmiyormuş. Neye bastığını söylediler mi, orası yazmıyor.')],
  ],

  /* --- yüzleşmeler --- */
  garrick2: () => [
    ['G', Tr('Kapıyı kapatın. Hayır, açık kalsın. Yeterince kapalı durdu.')],
    ['G', Tr('On iki sandık. Harlow’da altı yüz can, Hollow Rock’ta otuz bir. Rakamı söyleyen bendim.')],
    { ask: [{ t: Tr('Otuz bir kişi yaşıyordu.'), go: [['G', Tr('Biliyorum. Otuz birini de ezbere bilirim. İsterseniz sayayım.')]] },
      { t: Tr('Haklıydın.'), go: [['G', Tr('Keşke haksız olsaydım. Haksız adam özür diler, kurtulur. Ben ne dileyeyim?')]] },
      { t: Tr('Sonra araziyi aldın.'), go: [['G', Tr('Aldım. Tapusunu da hiç satmadım. Bir gün biri gelip sorar diye bekledim. Geldiniz.')]] }] },
    ['G', Tr('Hesapta hata yok. Hata, kâğıda “kimse kalmadı” yazmaktı. Kolay olsun diye yazdık. Kolay olmadı.')],
    { ask: [
      { k: 'sus', t: Tr('(Bir şey demeden çık)'), go: [() => G.taleFate('garrick', 'sus')] },
      { k: 'bagis', t: Tr('Hesabını kapat Garrick. Ben kapattım.'), go: [['G', Tr('Tapu çekmecede. Yıllardır üstüne başka kâğıt koymadım. Alın, sizin.')], () => G.taleFate('garrick', 'bagis')] },
      { k: 'acikla', t: Tr('Bunu gazete yazacak.'), go: [['G', Tr('Yazsın. Banka bir gün dayanır. Ondan sonrasını saymadım.')], () => G.taleFate('garrick', 'acikla')] },
      { k: 'kullan', t: Tr('Susarım. Borçlarımı silersen.'), go: [['G', Tr('Demek bir bedeli varmış. Sevindim sanmayın.')], () => G.taleFate('garrick', 'kullan')] }] },
  ],
  marsh3: () => [
    ['M', Tr('Yirmi yedi yaşındaydım. Kasabayı ben kapattım. O doğruydu, bugün olsa yine kapatırım.')],
    ['M', Tr('Sonra çadırda bana döndüler. “Hangisi yaşar?” dediler. Sanki elimde terazi var.')],
    { ask: [{ t: Tr('Ne dedin?'), go: [['M', Tr('Harlow dedim. Harlow’u kurtarabilirdim. Hollow Rock’ı kurtaramazdım. Öyle sanıyordum.')]] },
      { t: Tr('Neden imzaladın?'), go: [['M', Tr('“İmzalamazsan bir daha hekimlik yapamazsın” dediler. Kadın hekime ikinci fırsat vermezler. İmzaladım. O günden beri kimseyi geri çevirmedim. Yetmedi.')]] },
      { t: Tr('Hiç gidip baktın mı?'), go: [['M', Tr('Her yaz yola çıkarım. Irmak geçidine kadar giderim. Geçidi hiç geçemedim.')]] }] },
    ['M', Tr('Dur. Sen... o yaz kaç yaşındaydın?')],
    { ask: [{ t: Tr('Dört.'), go: [['M', Tr('Listemde dört yaşında iki çocuk vardı.')], ['-', 3.0], ['M', Tr('Hangisisin?')]] }, { t: Tr('Bunu ben de soruyorum.'), go: [['M', Tr('Göğsünü ben dinledim. Orada kinin vardı. Tek kutu.')], ['-', 2.4]] }] },
    { ask: [
      { k: 'sus', t: Tr('(Bir şey demeden çık)'), go: [() => G.taleFate('marsh', 'sus')] },
      { k: 'bagis', t: Tr('Geçidi birlikte geçeriz.'), go: [['M', Tr('Şapkamı alayım. Hayır. Almayayım, vazgeçerim.')], () => G.taleFate('marsh', 'bagis')] },
      { k: 'acikla', t: Tr('Bunu herkes bilecek.'), go: [['M', Tr('Bilsinler. Yalnız pazartesi iki ameliyatım var. Onları birine söyle.')], () => G.taleFate('marsh', 'acikla')] },
      { k: 'kullan', t: Tr('Susarım. Bir daha para ödemem.'), go: [['M', Tr('Zaten ödemezdin. İsteseydin yeterdi.')], () => G.taleFate('marsh', 'kullan')] }] },
  ],
  reddick2: () => [
    ['R', Tr('Bekliyordum. Her kapı açılışında bekledim. İnsan yoruluyor.')],
    ['R', Tr('Emir açıktı: hattı geçen vurulur. Yirmi dokuz Haziran’da bir adam geçti. Elinde silah yoktu, şapka vardı. Bana doğru sallıyordu.')],
    ['R', Tr('Thomas Whitlock. Adını sonra öğrendim.')],
    { ask: [{ t: Tr('Neden vurdun?'), go: [['R', Tr('Korktum. Başka sebep arama. Ben çok aradım.')]] },
      { t: Tr('O benim babamdı.'), if: () => G.taleKnows(), go: [['R', Tr('Biliyorum. Kapıdan girdiğin gün bildim. Şapkanı onun gibi tutuyorsun.')]] },
      { t: Tr('(Sus)'), go: [['-', 2.2]] }] },
    ['R', Tr('On iki gece sonra kuru derede bir atlı gördüm. Önünde çocuk vardı. Nişan aldım. Sonra indirdim. Ömrümde yaptığım tek iyi iş, bir şeyi yapmamaktı.')],
    ['-', 2.8, { act: 'gun' }],
    ['R', Tr('Çekmecede bir kâğıt var, kendi elimle yazdım. Bunun hesabı senden sorulmayacak.')],
    { ask: [
      { k: 'sus', t: Tr('(Bir şey demeden çık)'), go: [() => G.taleFate('reddick', 'sus')] },
      { k: 'bagis', t: Tr('Hollow Rock’ta otuz mezar var. Bakacak kimse yok.'), go: [['-', 2.0], ['R', Tr('Kürek var mı orada? Bulurum.')], () => G.taleFate('reddick', 'bagis')] },
      { k: 'acikla', t: Tr('Bunu gazete yazacak.'), go: [['R', Tr('Yazmalarına gerek yok. Hücrenin yolunu bilirim.')], () => G.taleFate('reddick', 'acikla')] },
      { k: 'kullan', t: Tr('Susarım. Sen de beni görmezsin.'), go: [['R', Tr('Görmem. Zaten iyi gördüğüm söylenemez.')], () => G.taleFate('reddick', 'kullan')] },
      { k: 'ates', t: Tr('(Tabancayı al)'), go: [['-', 2.6, { act: 'shot' }], () => G.taleFate('reddick', 'ates')] }] },
  ],
  oakes2: () => [
    ['O', Tr('Peder, siz misiniz? Geç kaldınız. Ben hep burada bekledim.')],
    ['O', Tr('Otuz bir kişiyi bir gecede öldürdüm. Kalemle. Mürekkep bitti, su kattım.')],
    ['O', Tr('Yaşayan adamın yanına haç koydum. Abner’in yanına. Martha’nın yanına. Küçüğünün adını iki kere yazdım, elim titredi.')],
    ['O', Tr('Sonra doğru listeyi de yazdım. Tanrı şaşırmasın diye.')],
    ['-', 2.2, { act: 'page' }],
    ['O', Tr('Siz saklayın. Ben unutuyorum. Unutmak ödül mü ceza mı, ona da siz karar verin.')],
    () => G.taleProof('sayfa'),
    { ask: [
      { k: 'bagis', t: Tr('Bağışlandın, peder.'), go: [['-', 2.6], () => G.taleFate('oakes', 'bagis')] },
      { k: 'degil', t: Tr('Ben papaz değilim.'), go: [['O', Tr('Değil misiniz? O zaman söylemedim sayın.')], () => G.taleFate('oakes', 'degil')] },
      { k: 'sus', t: Tr('(Sessiz kal)'), go: [['O', Tr('Ben de susardım.')], () => G.taleFate('oakes', 'sus')] }] },
  ],
  reyes2: () => [
    ['Y', Tr('Ateş etme! Ben hırsız değilim. Hırsız alır. Ben getiriyorum.')],
    ...(G.taleHauler && G.taleHauler() ? [['Y', Tr('Patron? Demek burasını buldun.')]] : []),
    ['Y', Tr('İpin öbür yanından bağırdım ona. “Sabaha buradayım Silas!” dedim. Sözüm sözdü benim.')],
    ['Y', Tr('Sonra çadırda önüme kâğıt koydular. “Parmağını bas, Harlow’a gidiyorsun” dediler. İki yüz dolar verdiler. Şu araba o paradır. Her gün üstüne biniyorum.')],
    { ask: [{ t: Tr('Ne yazdığını biliyor muydun?'), go: [['Y', Tr('Okumam yok. Ama sordum. “Araba gecikti yazıyor” dediler.')]] },
      { t: Tr('Silas kim?'), go: [['Y', Tr('Bu dükkânın sahibi. Çocuğu şu tezgâhta otururdu. Bana şeker satardı, parasını almazdı.')]] }] },
    () => G.taleProof('reyes'),
    ['Y', Tr('O yaşıyor. Silas. Her yaz gecesi şu tepede ateşi yanar. Ben çıkamam yanına. Sen çık.')],
    { ask: [
      { k: 'tut', t: Tr('Yarın sabah yük var. Gecikme.'), go: [['Y', Tr('Sabaha oradayım. Bak, dedim yine.')], () => G.taleFate('reyes', 'tut')] },
      { k: 'kov', t: Tr('Kovuldun.'), if: () => !!(G.taleHauler && G.taleHauler()), go: [['Y', Tr('Hakkındır. Yükü yine de içeri çekeyim, ıslanmasın.')], () => G.taleFate('reyes', 'kov')] },
      { k: 'acikla', t: Tr('Parmak izini herkes görecek.'), go: [['Y', Tr('Görsünler. Bir daha bağırmam zaten.')], () => G.taleFate('reyes', 'acikla')] }] },
  ],

  /* --- ateşin başı --- */
  ates: () => [
    ['S', Tr('...sonra şapkasını yerden aldı, silkeledi, taktı. Görecektin.'), { act: 'back' }],
    ['-', 1.8, { act: 'twig' }],
    ['S', Tr('Otur. Kahve kötü ama sıcak.')],
    { ask: [{ t: Tr('Kiminle konuşuyorsun?'), go: [['S', Tr('Adını taşıdığın çocukla.')]] }, { t: Tr('Bu sesi tanıyorum.'), go: [['S', Tr('Tanırsın. Epeydir anlatıyorum.')]] }, { t: Tr('(Sessizce otur)'), go: [['S', Tr('İyi. Ben de önce otururdum.')]] }] },
    ['S', Tr('Sor. Yıllardır prova ettim. Yine de sen sor.')],
    { menu: 'sorular' },
    ['S', Tr('Ciğerlerim iyi değil. Bu kışı çıkarırım. Öbürünü bilmem.')],
    ['S', Tr('Taşa bakacak biri lazım. Bir de o isim. Senin artık. Ne yapacağına sen karar ver.')],
    { ask: [
      { k: 'tasi', t: Tr('Adımı taşıyacağım.'), go: [['S', Tr('Öyleyse ona anlatacak çok şeyim var daha.')], () => G.taleEnd('tasi')] },
      { k: 'ver', t: Tr('Adını ona geri veriyorum.'), go: [['S', tMF(Tr('Francis.'), Tr('Frances.'))], ['-', 1.6], ['S', Tr('Annen böyle seslenirdi.')], () => G.taleEnd('ver')] },
      { k: 'iki', t: Tr('Taşa ikimizi de yaz.'), go: [['S', Tr('Yer kalır mı?')], ['-', 2.0], ['S', Tr('Kalır. Küçük yazarım.')], () => G.taleEnd('iki')] }] },
  ],
  /* sorular: hepsi, birkaçı ya da hiçbiri sorulabilir; 'yeter' ile geçilir */
  sorular: () => [
    { k: 'kim', t: Tr('Mezarda kim var?'), go: [['S', Tr('Benim çocuğum. Adı senin adın. Ya da seninki onunki. Geceleri ikisi de doğru geliyor.')]] },
    { k: 'ben', t: Tr('Ben kimim?'), go: [['S', tMF(Tr('Francis Whitlock. Oda üçte kalıyordunuz. Baban kitap satardı, annen yüksek sesle okurdu. İki günlüğüne uğramıştınız.'), Tr('Frances Whitlock. Oda üçte kalıyordunuz. Kitabı ters tutar, okuyor gibi yapardın. Annen bozmazdı.'))]] },
    { k: 'ad', t: Tr('Adımı neden değiştirdin?'), go: [['S', Tr('Listede ölü yazıyordun. Ölü bir çocuğun ortalıkta gezmesi birilerini rahatsız ederdi. Benimkinin temiz bir kaydı vardı. Ona lazım değildi artık.')]] },
    { k: 'neden', t: Tr('Neden beni seçtin?'), go: [
      ['S', Tr('Benimki çoktan gitmişti.')], ['-', 2.4, { act: 'away' }],
      { ask: [{ t: G.taleHas('sayfa') ? Tr('Yalan. İkisi de yaşıyordu.') : Tr('Bana doğrusunu söyle.'), go: [
        ['S', Tr('O gece ikiniz de nefes alıyordunuz. Elimde tek kutu vardı. Sen sabahı çıkaramazdın. O çıkarırdı.')],
        ['S', Tr('Araba sabaha gelecekti. Söz vermişlerdi.')], ['-', 3.2, { act: 'fire' }],
        ['S', Tr('Sabah oldu.')], ['-', 4.2, { act: 'fire' }],
        ['S', Tr('Dört gün bekledi. Dördüncü gece Harlow tarafında gök aydınlandı. Havai fişek. Memleket yüz yaşına basmış. “Geldiler mi?” dedi.')], ['-', 1.8],
        ['S', Tr('“Geldiler” dedim.')], ['-', 3.0, { act: 'fire' }]] }] }] },
    { k: 'pisman', t: Tr('Pişman mısın?'), go: [['S', Tr('Her gün. Sonra seni görüyorum, pişmanlığımdan utanıyorum.')]] },
    { k: 'gelmedin', t: Tr('Neden bunca yıl gelmedin?'), go: [['S', Tr('Hep geldim. Yanına oturamadım. Otursam adını söylemem gerekirdi.')]] },
    { k: 'bes', t: Tr('O beşine ne yapayım?'), if: () => G.taleHas('tutanak'), go: [['S', Tr('Onların hesabı bende değil. Harlow’da o yaz kimse ölmedi. Biliyorum bunu. Bilmek bir işe yaramıyor.')]] },
    { k: 'cakil', t: Tr('Çakılı ben koydum.'), if: () => !!G.tale.pebble, go: [['S', Tr('Gördüm. Yanlış yere koymuşsun. Dokunmadım.')]] },
    { k: 'yeter', t: Tr('(Başka soru yok)'), end: 1, go: [] },
  ],
  dukkana: () => [['S', Tr('Yüksekliği iyi. Bir çocuk oturur buraya.')], { ask: [{ t: Tr('Kal. Yanımda çalış.'), go: [['S', Tr('Ücret istemem. Şekerlere ben bakarım.')], () => G.taleSilasWork(true)] }, { t: Tr('Kahve ister misin?'), go: [['S', Tr('İsterim. Sıcaksa kötü olabilir.')], () => G.taleSilasWork(false)] }] }],
};
