'use strict';
/* ==========================================================
   FRONTIER'S END — oyun verileri: eşyalar, silahlar, hayvanlar,
   kasabalar, dükkanlar, başarımlar, geçmişler, isimler
   ========================================================== */

const START_YEAR = 1890;
const START_AGE = 18;

/* e: tüketim etkileri. raw: çiğse hastalık ihtimali. cook: pişince dönüşeceği eşya.
   gift: hediye değeri. max: yığın sınırı. */
const CANTEEN_MAX = 10;   // mataranın aldığı yudum
const ITEMS = {
  // ---- Yiyecek & İçecek
  beans:        { n: 'Konserve Fasulye', c: 'food', p: 0.2, i: '🥫', e: { hunger: 32, health: 4 }, d: 'Yolun sadık dostu. Ucuz ve doyurucu.' },
  bread:        { n: 'Ekmek', c: 'food', p: 0.1, i: '🍞', e: { hunger: 18 }, d: 'Fırından yeni çıkmış taze bir somun.' },
  bun:          { n: 'Tatlı Çörek', c: 'food', p: 0.06, i: '🥐', e: { hunger: 10, stamina: 4 }, d: 'Şekerli, yumuşak bir çörek.' },
  pie:          { n: 'Meyveli Turta', c: 'food', p: 0.35, i: '🥧', e: { hunger: 30, stamina: 10, health: 4 }, max: 8, gift: 6, d: 'Üstü kafesli, içi reçelli bir turta.' },
  sausage:      { n: 'Sosis', c: 'food', p: 0.18, i: '🌭', e: { hunger: 22, health: 6 }, max: 15, d: 'Baharatlı, dumanda pişmiş sosis.' },
  bacon:        { n: 'Pastırma', c: 'food', p: 0.25, i: '🥓', e: { hunger: 20, stamina: 12 }, max: 15, d: 'Tuzda bekletilmiş, dilimlenmiş pastırma.' },
  salted_fish:  { n: 'Tuzlu Balık', c: 'food', p: 0.22, i: '🐟', e: { hunger: 20, thirst: -6 }, max: 15, d: 'Fıçıda tuzlanmış balık. Haftalarca bozulmaz ama susatır.' },
  milk:         { n: 'Süt', c: 'food', p: 0.06, i: '🥛', e: { thirst: 20, hunger: 8, health: 4 }, max: 10, d: 'Sabah sağılmış bir şişe süt.' },
  lemonade:     { n: 'Limonata', c: 'food', p: 0.08, i: '🍋', e: { thirst: 28, stamina: 8 }, max: 10, d: 'Buz gibi, ekşi ve tatlı.' },
  candy:        { n: 'Akide Şekeri', c: 'food', p: 0.05, i: '🍬', e: { hunger: 3, stamina: 10 }, max: 20, gift: 4, d: 'Kavanozdan sayıyla satılan renkli şekerler.' },
  jerky:        { n: 'Kuru Et', c: 'food', p: 0.3, i: '🥓', e: { hunger: 15, stamina: 10 }, max: 15, d: 'Tuzlanmış ve kurutulmuş sığır eti.' },
  apple:        { n: 'Elma', c: 'food', p: 0.04, i: '🍎', e: { hunger: 8, thirst: 6 }, max: 20, d: 'Kıtır kıtır bir elma.' },
  berries:      { n: 'Yaban Mersini', c: 'food', p: 0.02, i: '🫐', e: { hunger: 5, thirst: 4 }, max: 30, d: 'Çalılardan toplanmış taze meyveler.' },
  peaches:      { n: 'Konserve Şeftali', c: 'food', p: 0.3, i: '🍑', e: { hunger: 20, thirst: 18 }, d: 'Şuruplu şeftali. Hem doyurur hem susuzluğu giderir.' },
  corn:         { n: 'Mısır', c: 'food', p: 0.06, i: '🌽', e: { hunger: 12 }, max: 15, d: 'Tarladan taze koçan.' },
  chocolate:    { n: 'Çikolata', c: 'food', p: 0.2, i: '🍫', e: { hunger: 8, stamina: 25 }, gift: 10, d: 'Doğu\'dan gelen lüks bir tatlı. Güzel bir hediye olur.' },
  raw_game:     { n: 'Çiğ Av Eti', c: 'food', p: 0.2, i: '🥩', e: { hunger: 12 }, raw: 0.35, cook: 'cooked_game', max: 15, d: 'Pişirilmeden yenirse hasta edebilir.' },
  cooked_game:  { n: 'Pişmiş Av Eti', c: 'food', p: 0.42, i: '🍖', e: { hunger: 36, health: 10 }, max: 15, d: 'Kamp ateşinde kızartılmış et.' },
  raw_big:      { n: 'Çiğ İri Et', c: 'food', p: 0.42, i: '🥩', e: { hunger: 18 }, raw: 0.4, cook: 'cooked_big', max: 10, d: 'Büyük av hayvanından kesilmiş et.' },
  cooked_big:   { n: 'Pişmiş Biftek', c: 'food', p: 0.7, i: '🍖', e: { hunger: 55, health: 20, stamina: 20 }, max: 10, d: 'Kalın, sulu bir biftek.' },
  raw_bird:     { n: 'Çiğ Kuş Eti', c: 'food', p: 0.17, i: '🍗', e: { hunger: 8 }, raw: 0.45, cook: 'cooked_bird', max: 15, d: 'Pişirmeden yeme.' },
  cooked_bird:  { n: 'Kızarmış Kuş', c: 'food', p: 0.3, i: '🍗', e: { hunger: 25, health: 6 }, max: 15, d: 'Nar gibi kızarmış kuş eti.' },
  raw_fish:     { n: 'Çiğ Balık', c: 'food', p: 0.2, i: '🐟', e: { hunger: 10 }, raw: 0.3, cook: 'cooked_fish', max: 15, d: 'Nehirden taze tutulmuş.' },
  cooked_fish:  { n: 'Pişmiş Balık', c: 'food', p: 0.42, i: '🐠', e: { hunger: 30, health: 12 }, max: 15, d: 'Közde pişmiş balık.' },
  stew:         { n: 'Güveç', c: 'food', p: 0.5, i: '🍲', e: { hunger: 60, thirst: 20, health: 25, warmth: 30 }, max: 5, d: 'Sıcacık, insanın içini ısıtan bir güveç.' },
  coffee:       { n: 'Kahve', c: 'food', p: 0.2, i: '☕', e: { thirst: 10, energy: 12, deadeye: 25, warmth: 15 }, d: 'Sabahların vazgeçilmezi. Odaklanmanı sağlar.' },
  beer:         { n: 'Bira', c: 'food', p: 0.1, i: '🍺', e: { thirst: 14, drunk: 14 }, d: 'Serin bir bira.' },
  // seçkin mallar (Saint Clement pazarı)
  oysters:      { n: 'İstiridye', c: 'food', p: 1.25, i: '🦪', e: { hunger: 26, health: 18, thirst: 6 }, max: 10, gift: 8, d: 'Sabah limana gelen taze istiridye. Şehirlilerin sofrası.' },
  cheese:       { n: 'Olgun Peynir', c: 'food', p: 0.9, i: '🧀', e: { hunger: 34, health: 8, stamina: 20 }, max: 10, d: 'Mahzende aylarca bekletilmiş, kalın kabuklu bir tekerlek peynir.' },
  pastry:       { n: 'Kremalı Pasta', c: 'food', p: 0.7, i: '🍰', e: { hunger: 20, stamina: 45 }, max: 10, gift: 14, d: 'Pastanenin vitrininden. Kasabada böylesi bulunmaz.' },
  fine_coffee:  { n: 'İthal Kahve', c: 'food', p: 0.9, i: '☕', e: { thirst: 12, energy: 28, deadeye: 60, warmth: 15 }, max: 10, d: 'Gemiyle gelen çekirdek kahve. Bir fincanı insanı uzun süre uyanık tutar.' },
  champagne:    { n: 'Şampanya', c: 'food', p: 3.25, i: '🍾', e: { thirst: 12, drunk: 16, deadeye: 30, energy: 8 }, max: 5, gift: 28, d: 'Kutlamaların içkisi. Sevdiğine ikram edersen unutmaz.' },
  soap_bar:     { n: 'Sabun', c: 'med', p: 0.08, i: '🧼', e: { clean: 45 }, max: 10, d: 'Zeytinyağlı kalıp sabun. Nerede olursan ol, bir matara suyla temizlenirsin.' },
  cigar:        { n: 'Puro', c: 'med', p: 1.25, i: '🚬', e: { deadeye: 70, stamina: -3 }, max: 10, gift: 12, d: 'Elde sarılmış kalın bir puro. Odağı uzun süre keskin tutar.' },
  cognac:       { n: 'Konyak', c: 'food', p: 2.5, i: '🥃', e: { thirst: 4, health: 14, drunk: 20, warmth: 26, deadeye: 25 }, max: 5, gift: 20, d: 'Kulübün mahzeninden yıllanmış konyak. İçini ısıtır, eli sabitler.' },
  perfume:      { n: 'Parfüm', c: 'valuable', p: 6.25, i: '🌸', max: 5, gift: 35, d: 'İnce kristal şişede çiçek kokusu. Kalpleri yumuşatır.' },
  whiskey:      { n: 'Viski', c: 'food', p: 0.5, i: '🥃', e: { thirst: 4, health: 10, drunk: 30, warmth: 20, deadeye: 10 }, d: 'Boğazı yakar, içini ısıtır.' },
  // ---- İlaç
  health_cure:  { n: 'Sağlık İksiri', c: 'med', p: 1, i: '🧪', e: { health: 60 }, d: 'Yaraları hızla sarar.' },
  stamina_tonic:{ n: 'Enerji Toniği', c: 'med', p: 0.7, i: '🍶', e: { stamina: 100, energy: 10 }, d: 'Yorgunluğu anında giderir.' },
  snake_oil:    { n: 'Yılan Yağı', c: 'med', p: 1, i: '🫙', e: { deadeye: 100, cure: 1, poison: 1 }, d: 'Şarlatanların meşhur iksiri. Şaşırtıcı biçimde işe yarıyor; yılan zehrini bile söker.' },
  antidote:     { n: 'Panzehir', c: 'med', p: 1.5, i: '💊', e: { poison: 1, health: 10 }, max: 5, d: 'Yılan zehrine karşı.' },
  bandage:      { n: 'Bandaj', c: 'med', p: 0.2, i: '🩹', e: { health: 25 }, d: 'Temiz bez sargı.' },
  herbal_tonic: { n: 'Bitki Toniği', c: 'med', p: 0.7, i: '🧉', e: { health: 35, cure: 1, energy: 5 }, d: 'Kendi yaptığın şifalı karışım.' },
  tobacco:      { n: 'Çiğneme Tütünü', c: 'med', p: 0.2, i: '🌿', e: { deadeye: 40 }, d: 'Dikkati keskinleştirir.' },
  quinine:      { n: 'Kinin', c: 'med', p: 1.2, i: '💊', e: { cure: 1, immune: 24 }, max: 5, d: 'Acı beyaz toz. Ateşi düşürür, bir gün boyunca hastalığa karşı korur.' },
  laudanum:     { n: 'Laudanum', c: 'med', p: 1.5, i: '🧴', e: { pain: 3, drunk: 15, energy: -15 }, max: 5, d: 'Afyonlu ağrı kesici. Acıyı uyuşturur ama başını döndürür.' },
  liniment:     { n: 'Kas Merhemi', c: 'med', p: 0.85, i: '🫙', e: { limber: 2 }, max: 5, d: 'Kâfurlu ve terebentinli merhem. Yorgun kaslar daha geç tükenir, çabuk toparlanır.' },
  smelling_salts:{ n: 'Koklatma Tuzu', c: 'med', p: 0.6, i: '🧂', e: { sober: 1, energy: 30 }, max: 5, d: 'Burnu yakan bir koku. Sarhoşluğu ve uykuyu anında dağıtır.' },
  sarsaparilla: { n: 'Sarsaparilla', c: 'med', p: 0.2, i: '🍾', e: { thirst: 30, cool: 3 }, d: 'Köklerden yapılan serinletici tonik. Sıcakta vücudu serin tutar.' },
  cigarette:    { n: 'Sigara', c: 'med', p: 0.1, i: '🚬', e: { deadeye: 30, stamina: -5 }, max: 20, d: 'Bir nefes huzur.' },
  // ---- Bitkiler
  ginseng:      { n: 'Ginseng', c: 'herb', p: 0.85, i: '🌱', e: { stamina: 15 }, max: 30, d: 'Güç veren kök.' },
  yarrow:       { n: 'Civanperçemi', c: 'herb', p: 0.1, i: '🌼', e: { health: 8 }, max: 30, d: 'Yara iyileştirici çiçek.' },
  sage:         { n: 'Adaçayı', c: 'herb', p: 0.08, i: '🌿', e: { deadeye: 10 }, max: 30, d: 'Çölün kokulu otu.' },
  mint:         { n: 'Nane', c: 'herb', p: 0.06, i: '🍃', e: { thirst: 5, stamina: 5 }, max: 30, d: 'Serinletici yapraklar.' },
  oregano:      { n: 'Kekik', c: 'herb', p: 0.08, i: '🌿', e: { health: 4 }, max: 30, d: 'Yemeklere lezzet katar.' },
  milkweed:     { n: 'İpekotu', c: 'herb', p: 0.06, i: '🌾', e: { energy: 4 }, max: 30, d: 'Tonik yapımında kullanılır.' },
  mushroom:     { n: 'Mantar', c: 'herb', p: 0.1, i: '🍄', e: { hunger: 6 }, max: 30, d: 'Yenilebilir orman mantarı.' },
  wildflower:   { n: 'Kır Çiçeği', c: 'herb', p: 0.04, i: '💐', gift: 6, max: 30, d: 'Birine hediye etmek için ideal.' },
  // ---- Hayvansal ürünler
  rabbit_pelt:  { n: 'Tavşan Postu', c: 'animal', p: 0.2, i: '🐇', max: 30 },
  deer_hide:    { n: 'Geyik Derisi', c: 'animal', p: 1.5, i: '🦌', max: 20, big: 1 },
  elk_hide:     { n: 'Kızıl Geyik Derisi', c: 'animal', p: 3, i: '🦌', max: 15, big: 1 },
  prong_hide:   { n: 'Antilop Derisi', c: 'animal', p: 1.5, i: '🦌', max: 20, big: 1 },
  wolf_pelt:    { n: 'Kurt Postu', c: 'animal', p: 4.25, i: '🐺', max: 20 },
  coyote_pelt:  { n: 'Çakal Postu', c: 'animal', p: 1.5, i: '🐕', max: 20 },
  fox_pelt:     { n: 'Tilki Postu', c: 'animal', p: 2.5, i: '🦊', max: 20 },
  bear_pelt:    { n: 'Ayı Postu', c: 'animal', p: 12, i: '🐻', max: 10, big: 1 },
  bison_hide:   { n: 'Bizon Derisi', c: 'animal', p: 8, i: '🦬', max: 10, big: 1 },
  cougar_pelt:  { n: 'Puma Postu', c: 'animal', p: 7, i: '🐆', max: 10, big: 1 },
  boar_hide:    { n: 'Yaban Domuzu Derisi', c: 'animal', p: 1.2, i: '🐗', max: 20, big: 1 },
  gator_skin:   { n: 'Timsah Derisi', c: 'animal', p: 5, i: '🐊', max: 10, big: 1 },
  snake_skin:   { n: 'Yılan Derisi', c: 'animal', p: 0.5, i: '🐍', max: 20 },
  horse_hide:   { n: 'At Derisi', c: 'animal', p: 1.5, i: '🐴', max: 10 },
  feather:      { n: 'Tüy', c: 'animal', p: 0.04, i: '🪶', max: 60 },
  antler:       { n: 'Geyik Boynuzu', c: 'animal', p: 0.85, i: '🦌', max: 20 },
  // ---- Efsanevi av (js/legends.js): her biri bir hayatta bir kez; büyük postlar omuzda taşınır
  lg_ghost_pelt: { n: 'Ak Hayalet Postu', c: 'animal', p: 45, i: '🐺', max: 1, legend: 'ghost', d: 'Kar beyazı, kusursuz bir kurt postu. Terzi bundan eşsiz bir pelerin diker.' },
  lg_scar_pelt:  { n: 'Yaralı Pençe Postu', c: 'animal', p: 90, i: '🐻', max: 1, big: 1, legend: 'scar', d: 'Dev bir boz ayının yara izli postu. Terzi bundan eşsiz bir kürk diker.' },
  lg_gold_pelt:  { n: 'Altın Gölge Postu', c: 'animal', p: 60, i: '🐆', max: 1, big: 1, legend: 'gold', d: 'Altın tüylü bir pumanın postu. Terzi bundan eşsiz bir ceket diker.' },
  lg_crown_hide: { n: 'Taç Boynuz Derisi', c: 'animal', p: 40, i: '🦌', max: 1, big: 1, legend: 'crown', d: 'Dev bir kızıl geyiğin derisi. Terzi bundan eşsiz bir ceket diker.' },
  lg_iron_hide:  { n: 'Demir Boynuz Derisi', c: 'animal', p: 70, i: '🦬', max: 1, big: 1, legend: 'iron', d: 'Kara bir bizon boğasının kalın derisi. Terzi bundan eşsiz bir manto diker.' },
  lg_tooth_skin: { n: 'Yaşlı Diş Derisi', c: 'animal', p: 65, i: '🐊', max: 1, big: 1, legend: 'tooth', d: 'Bataklığın en yaşlı timsahının derisi. Terzi bundan eşsiz bir yelek diker.' },
  lg_scar_claw:  { n: 'Yaralı Pençe\'nin Pençesi', c: 'collect', p: 25, i: '🐾', max: 1, legend: 'scar', d: 'Bir insan elinden büyük, kararmış bir pençe.' },
  lg_crown_antler:{ n: 'Taç Boynuz\'un Boynuzları', c: 'collect', p: 45, i: '🦌', max: 1, legend: 'crown', d: 'On dört çatallı dev bir boynuz çifti.' },
  lg_iron_horn:  { n: 'Demir Boynuz\'un Boynuzu', c: 'collect', p: 30, i: '🦬', max: 1, legend: 'iron', d: 'Kırık ucu demir gibi sertleşmiş kara bir boynuz.' },
  lg_tooth_fang: { n: 'Yaşlı Diş\'in Dişi', c: 'collect', p: 20, i: '🦷', max: 1, legend: 'tooth', d: 'Bir avuç uzunluğunda, sararmış bir timsah dişi.' },
  // ---- Balıklar
  fish_mackerel:{ n: 'Uskumru', c: 'food', p: 0.75, i: '🐟', e: { hunger: 14 }, raw: 0.3, cook: 'cooked_fish', max: 15, d: 'Açık suda sürüler halinde gezer.' },
  fish_cod:     { n: 'Morina', c: 'food', p: 1.15, i: '🐟', e: { hunger: 19 }, raw: 0.3, cook: 'cooked_fish', max: 10, d: 'Derin denizde uzun atışla yakalanır.' },
  fish_perch:   { n: 'Levrek', c: 'food', p: 0.2, i: '🐟', e: { hunger: 10 }, raw: 0.3, cook: 'cooked_fish', max: 15, d: 'Küçük ama lezzetli.' },
  fish_bass:    { n: 'Karabalık', c: 'food', p: 0.3, i: '🐟', e: { hunger: 12 }, raw: 0.3, cook: 'cooked_fish', max: 15, d: 'Güzel bir av.' },
  fish_trout:   { n: 'Alabalık', c: 'food', p: 0.42, i: '🐟', e: { hunger: 12 }, raw: 0.3, cook: 'cooked_fish', max: 15, d: 'Soğuk suların balığı.' },
  fish_catfish: { n: 'Yayın Balığı', c: 'food', p: 0.5, i: '🐡', e: { hunger: 16 }, raw: 0.3, cook: 'cooked_fish', max: 10, d: 'Bataklıkların bıyıklı devi.' },
  fish_salmon:  { n: 'Somon', c: 'food', p: 0.6, i: '🐟', e: { hunger: 18 }, raw: 0.3, cook: 'cooked_fish', max: 10, d: 'Kuzeyin değerli balığı.' },
  fish_pike:    { n: 'Turna Balığı', c: 'food', p: 0.6, i: '🐟', e: { hunger: 18 }, raw: 0.3, cook: 'cooked_fish', max: 10, d: 'Dişli ve inatçı.' },
  // efsanevi balıklar (js/legends.js): her biri tek bir suda, belirli saatte ya da havada vurur
  lg_fish_ghost:  { n: 'Gölün Hayaleti', c: 'food', p: 25, i: '🐟', e: { hunger: 40 }, raw: 0.3, cook: 'cooked_fish', max: 1, legend: 'lakeghost', d: 'Soluk pullu dev bir göl alabalığı. Kuzeyin balıkçıları ona yıllarca olta salladı.' },
  lg_fish_copper: { n: 'Bakır Pul', c: 'food', p: 30, i: '🐟', e: { hunger: 40 }, raw: 0.3, cook: 'cooked_fish', max: 1, legend: 'copper', d: 'Pulları bakır gibi parlayan dev bir somon.' },
  lg_fish_whisker:{ n: 'Yaşlı Bıyık', c: 'food', p: 35, i: '🐡', e: { hunger: 50 }, raw: 0.3, cook: 'cooked_fish', max: 1, legend: 'whisker', d: 'Bıyıkları kol boyu, bataklığın dev yayın balığı.' },
  lg_fish_jaw:    { n: 'Demir Çene', c: 'food', p: 28, i: '🐟', e: { hunger: 40 }, raw: 0.3, cook: 'cooked_fish', max: 1, legend: 'jaw', d: 'Çenesinde eski olta iğneleri taşıyan dev bir turna.' },
  // ---- Değerli
  gold_nugget:  { n: 'Altın Parçası', c: 'valuable', p: 10, i: '✨', max: 99, d: 'Nehir yatağından çıkan saf altın.' },
  silver_ore:   { n: 'Gümüş Cevheri', c: 'valuable', p: 1.5, i: '⚪', max: 50 },
  iron_ore:     { n: 'Demir Cevheri', c: 'valuable', p: 0.2, i: '🪨', max: 50 },
  gold_bar:     { n: 'Altın Külçe', c: 'valuable', p: 300, i: '🟨', max: 10, d: 'Bir servet.' },
  pocket_watch: { n: 'Cep Saati', c: 'valuable', p: 10.5, i: '⏱️', max: 20 },
  gold_ring:    { n: 'Altın Yüzük', c: 'valuable', p: 17, i: '💍', max: 20, gift: 25, d: 'Evlilik teklifi için de kullanılabilir.' },
  necklace:     { n: 'İnci Kolye', c: 'valuable', p: 20, i: '📿', max: 20, gift: 20 },
  meteorite:    { n: 'Göktaşı Parçası', c: 'valuable', p: 50, i: '☄️', max: 5, d: 'Gökten düşmüş bir taş. Koleksiyoncular bayılır.' },
  // ---- Koleksiyon
  arrowhead:    { n: 'Ok Ucu', c: 'collect', p: 1, i: '🔺', max: 50, d: 'Eski zamanlardan kalma yontulmuş taş.' },
  dino_bone:    { n: 'Dinozor Kemiği', c: 'collect', p: 5.75, i: '🦴', max: 30, d: 'Taşlaşmış kadim bir kemik.' },
  old_coin:     { n: 'Eski Sikke', c: 'collect', p: 2.1, i: '🪙', max: 50, d: 'İspanyol döneminden kalma bir sikke.' },
  cig_card:     { n: 'Sigara Kartı', c: 'collect', p: 0.2, i: '🃏', max: 50, d: 'Paketlerden çıkan koleksiyon kartı.' },
  // ---- Cepten çıkanlar (js/loot.js): ölünün, bağlının, soyulanın üstünden
  silver_ring:   { n: 'Gümüş Yüzük', c: 'valuable', p: 3.5, i: '💍', max: 20, gift: 10, iconRef: 'gold_ring', d: 'İçi aşınmış, taşı hâlâ yerinde.' },
  wedding_band:  { n: 'Nikâh Halkası', c: 'valuable', p: 7, i: '💍', max: 20, iconRef: 'gold_ring', d: 'İçine iki harf ve bir tarih kazınmış.' },
  earrings:      { n: 'Küpe', c: 'valuable', p: 5, i: '💧', max: 20, gift: 16, iconRef: 'necklace', d: 'Yeşil taşlı bir çift küpe.' },
  cameo:         { n: 'Kabartma Broş', c: 'valuable', p: 6, i: '📿', max: 20, gift: 18, iconRef: 'necklace', d: 'Deniz kabuğuna oyulmuş bir kadın yüzü.' },
  silver_locket: { n: 'Gümüş Madalyon', c: 'valuable', p: 4.5, i: '🤍', max: 20, gift: 12, iconRef: 'necklace', d: 'İçinde bir tutam saç var.' },
  tie_pin:       { n: 'Kravat İğnesi', c: 'valuable', p: 3, i: '📍', max: 20, d: 'Ucunda kırmızı bir taş.' },
  watch_chain:   { n: 'Saat Kösteği', c: 'valuable', p: 4, i: '⛓️', max: 20, iconRef: 'pocket_watch', d: 'Saati yok, zinciri ağır.' },
  silver_cross:  { n: 'Gümüş Haç', c: 'valuable', p: 2.2, i: '✝️', max: 20, d: 'Kenarları parmakla ovulmaktan yuvarlanmış.' },
  gold_tooth:    { n: 'Altın Diş', c: 'valuable', p: 2.5, i: '🦷', max: 20, d: 'Sahibinin artık işine yaramıyor.' },
  snuffbox:      { n: 'Enfiye Kutusu', c: 'valuable', p: 1.8, i: '📦', max: 20, d: 'Pirinç, kapağı mineli. Yarısı dolu.' },
  pocket_compass: { n: 'Cep Pusulası', c: 'valuable', p: 2.5, i: '🧭', max: 20, iconRef: 'pocket_watch', d: 'İbresi biraz titriyor ama kuzeyi buluyor.' },
  hip_flask:     { n: 'Cep Matarası', c: 'trinket', p: 1.5, i: '🥃', max: 20, d: 'Deri kaplı. İçi viski kokuyor, boş.' },
  belt_buckle:   { n: 'Kemer Tokası', c: 'trinket', p: 1.2, i: '🐂', max: 20, d: 'Üstünde öküz kafatası var.' },
  spurs:         { n: 'Mahmuz', c: 'trinket', p: 1.3, i: '⭐', max: 20, d: 'Tek kalmış. Yürürken şıngırdar.' },
  spectacles:    { n: 'Gözlük', c: 'trinket', p: 1.2, i: '👓', max: 20, d: 'Bir sapı telle bağlanmış.' },
  lawman_badge:  { n: 'Kanun Rozeti', c: 'trinket', p: 1.5, i: '⭐', max: 20, d: 'Teneke yıldız. Arkasındaki iğne eğri.' },
  straight_razor: { n: 'Ustura', c: 'trinket', p: 0.9, i: '🪒', max: 20, d: 'Sheffield çeliği, ağzı yeni bilenmiş.' },
  pocket_knife:  { n: 'Çakı', c: 'trinket', p: 0.5, i: '🔪', max: 20, d: 'Bıçağı kısa, sapı kırmızı kemik.' },
  hairpin:       { n: 'Saç Tokası', c: 'trinket', p: 0.6, i: '🌸', max: 20, gift: 6, d: 'Mine çiçekli, iki dişli.' },
  pipe:          { n: 'Pipo', c: 'trinket', p: 0.5, i: '🚬', max: 20, d: 'Ağızlığında diş izi var.' },
  lace_kerchief: { n: 'Dantel Mendil', c: 'trinket', p: 0.4, i: '🤍', max: 20, gift: 8, d: 'Köşesine bir E harfi işlenmiş.' },
  sewing_kit:    { n: 'Dikiş Takımı', c: 'trinket', p: 0.35, i: '🧵', max: 20, d: 'İki makara, üç düğme, bir iğne.' },
  prayer_book:   { n: 'Dua Kitabı', c: 'trinket', p: 0.4, i: '📖', max: 20, d: 'Kenarına doğum tarihleri yazılmış.' },
  tin_whistle:   { n: 'Düdük', c: 'trinket', p: 0.25, i: '📯', max: 20, d: 'Teneke düdük, ipi kopmuş.' },
  horn_comb:     { n: 'Boynuz Tarak', c: 'trinket', p: 0.25, i: '🪮', max: 20, d: 'Bir iki dişi eksik.' },
  pocket_book:   { n: 'Not Defteri', c: 'trinket', p: 0.15, i: '📓', max: 20, d: 'Borçlar, birkaç isim, silinmiş bir adres.' },
  brass_key:     { n: 'Pirinç Anahtar', c: 'trinket', p: 0.1, i: '🗝️', max: 20, d: 'Dokuz numara. Hangi kapının, bilinmez.' },
  card_deck:     { n: 'İskambil Destesi', c: 'collect', p: 0.3, i: '🂠', max: 20, iconRef: 'cig_card', d: 'Bir kartın köşesi kıvrık.' },
  dice_pair:     { n: 'Bir Çift Zar', c: 'collect', p: 0.25, i: '🎲', max: 20, d: 'Biri hep altı geliyor.' },
  old_photo:     { n: 'Eski Fotoğraf', c: 'collect', p: 0.2, i: '🖼️', max: 20, iconRef: 'cig_card', d: 'Çatık kaşlı bir adam, arkasında 1871 yazıyor.' },
  ticket_stub:   { n: 'Tren Bileti', c: 'collect', p: 0.05, i: '🎫', max: 20, iconRef: 'cig_card', d: 'Delinmiş, tek yön.' },
  hardtack:      { n: 'Peksimet', c: 'food', p: 0.05, i: '🍘', max: 20, e: { hunger: 12, thirst: -4 }, iconRef: 'bread', d: 'Taş gibi. Kahveye batırmak lazım.' },
  sardines:      { n: 'Sardalya', c: 'food', p: 0.18, i: '🐟', max: 15, e: { hunger: 20, health: 3 }, iconRef: 'beans', d: 'Yağda, anahtarla açılan teneke kutuda.' },
  boiled_egg:    { n: 'Haşlanmış Yumurta', c: 'food', p: 0.04, i: '🥚', max: 15, e: { hunger: 9 }, d: 'Kabuğu çatlak, sabahtan kalma.' },
  // Ashcombe yadigârları (js/heirlooms.js): on eşsiz parça; satılmaz, atılmaz. Saint Clement'teki özel kulüpte Cornelius
  // Ashcombe'a teslim edilir; on parçanın hepsi gelince 20.000 $ öder. p: 0, dükkânlar almaz
  hl_watch:     { n: 'Ashcombe Cep Saati', c: 'heirloom', p: 0, i: '⌚', max: 1, heir: 1, d: 'Kapağına Ashcombe arması kazınmış altın cep saati. Soyulan posta arabasının enkazında kalmış; hâlâ tıkır tıkır işliyor.' },
  hl_spyglass:  { n: 'Kaptanın Dürbünü', c: 'heirloom', p: 0, i: '🔭', max: 1, heir: 1, d: 'Pirinç gövdesine "C. Ashcombe" kazınmış bir dürbün. Karaya oturan geminin kaptanı onu limanda bir kaçakçıdan almış.' },
  hl_ring:      { n: 'Armalı Mühür Yüzüğü', c: 'heirloom', p: 0, i: '💍', max: 1, heir: 1, d: 'Ashcombe armalı altın mühür yüzüğü. Çetenin bir üyesi onu Hollow Rock\'ta sevdiği kadına vermiş; kasaba boşalınca çekmecede unutulmuş.' },
  hl_compass:   { n: 'Gümüş Pusula', c: 'heirloom', p: 0, i: '🧭', max: 1, heir: 1, d: 'Kapağı yıldız kakmalı gümüş pusula. Gull Point fenercisi onu bir denizciden almış; ibresi hâlâ kuzeyi gösteriyor.' },
  hl_derringer: { n: 'Sedef Kabzalı Derringer', c: 'heirloom', p: 0, i: '🔫', max: 1, heir: 1, d: 'Kabzası sedef, namlusu oymalı küçük bir cep tabancası. Sterling Kalesi\'nin çavuşu onu yakalanan bir haydudun çizmesinden çıkarmış.' },
  hl_deed:      { n: 'Ashcombe Tapusu', c: 'heirloom', p: 0, i: '📜', max: 1, heir: 1, d: 'Ailenin eski çiftliğinin kırmızı mumla mühürlü tapusu. Bir yargıç onu yıllarca delil diye kasasında tutmuş.' },
  hl_locket:    { n: 'Altın Madalyon', c: 'heirloom', p: 0, i: '📿', max: 1, heir: 1, d: 'İçinde soluk bir kadın portresi olan altın madalyon. Yolda kalan bir arabacı onu yıllar önce bulmuş, yardımına karşılık sana verdi.' },
  hl_musicbox:  { n: 'Ceviz Müzik Kutusu', c: 'heirloom', p: 0, i: '🎶', max: 1, heir: 1, d: 'Kapağı açılınca hüzünlü bir ninni çalan oymalı ceviz kutu. Kuzey ormanlarındaki münzevi onu yıllarca dinlemiş.' },
  hl_brooch:    { n: 'Yakut Broş', c: 'heirloom', p: 0, i: '💎', max: 1, heir: 1, d: 'Ortasında güvercin kanı bir yakut olan altın broş. Bir madenci onu terk edilmiş gümüş madeninin galerilerine saklamış.' },
  hl_cufflinks: { n: 'Armalı Kol Düğmeleri', c: 'heirloom', p: 0, i: '✨', max: 1, heir: 1, d: 'Ashcombe armalı bir çift altın kol düğmesi. Çetenin reisi asılmadan önce onları darağacının direğindeki bir oyuğa saklamış.' },
  // hikâye (js/tale.js): postadan çıkan oyuncak; satılmaz
  tale_horse:   { n: 'Tahta At', c: 'heirloom', p: 0, i: '🐴', max: 1, tale: 1, d: 'Elle oyulmuş küçük bir at. Bir bacağı kırılmış, sonra yapıştırılmış.' },
  // ---- Aletler
  bedroll:      { n: 'Uyku Tulumu', c: 'tool', p: 4.25, i: '🛏️', max: 1, d: 'Küçük çadırıyla. Kırda yatakta gibi dinlenirsin.' },
  fishing_rod:  { n: 'Olta', c: 'tool', p: 2.1, i: '🎣', max: 1, d: 'Su kenarında balık tutmanı sağlar.' },
  gold_pan:     { n: 'Altın Eleği', c: 'tool', p: 1.5, i: '🥘', max: 1, d: 'Nehir yataklarında altın aramak için.' },
  axe:          { n: 'Balta', c: 'tool', p: 2.25, i: '🪓', max: 1, d: 'Kasaba dışında, yaya olarak ağaç kesmek için.' },
  firewood:     { n: 'Yakacak Odun', c: 'valuable', p: 0.12, i: '🪵', max: 16, d: 'Kamp ateşini harla veya kereste fabrikasına sat.' },
  pickaxe:      { n: 'Kazma', c: 'tool', p: 2.5, i: '⛏️', max: 1, d: 'Cevher kayalarını kazmak için.' },
  shovel:       { n: 'Kürek', c: 'tool', p: 2.1, i: '⚒️', max: 1, d: 'Hazine kazmak için.' },
  canteen:      { n: 'Matara', c: 'tool', p: 1.2, i: '🫗', max: 1, d: 'On yudum su taşır. Kuyu ve nehirlerde doldur.' },
  matches:      { n: 'Kibrit', c: 'tool', p: 0.15, i: '🔥', max: 5, d: 'Kutuda on çöp. Kamp ateşini yakar. Islakta yanmaz.' },
  lighter:      { n: 'Çakmak', c: 'tool', p: 4.5, i: '🔥', max: 1, d: 'Kapaklı, benzinli. Kamp ateşini de yakar, bitmez.' },
  gascan:       { n: 'Benzin Bidonu', c: 'tool', p: 0.6, i: '⛽', max: 2, d: 'Yolda kalan otomobilin deposuna boşaltılır. Deponun yarısına yakınını doldurur.' },
  torch:        { n: 'Meşale', c: 'tool', p: 0.35, i: '🔥', max: 4, d: 'Yolunu aydınlatır, vurduğunu tutuşturur. Yakmak için ateş gerekir.' },
  lantern:      { n: 'Fener', c: 'tool', p: 2.1, i: '🏮', max: 1, d: 'Karanlıkta yolunu aydınlatır.' },
  hay:          { n: 'Saman', c: 'horse', p: 0.1, i: '🌾', max: 15, d: 'Atını besler, sağlığını ve dayanıklılığını yeniler.' },
  horse_brush:  { n: 'At Fırçası', c: 'tool', p: 0.7, i: '🧹', max: 1, d: 'Atını temizler, bağınızı güçlendirir.' },
  horse_reviver:{ n: 'At Diriltici', c: 'horse', p: 5.75, i: '💉', max: 5, d: 'Yaralı atını ayağa kaldırır.' },
  horseshoe:    { n: 'Nal Takımı', c: 'horse', p: 0.6, i: '🐴', max: 4, d: 'Dört nal ve çivileri. Yeni nallı at üç gün boyunca daha hızlı koşar.' },
  horse_tonic:  { n: 'At Toniği', c: 'horse', p: 1.5, i: '🍶', max: 10, d: 'Atının dayanıklılığını yeniler.' },
  stakes:       { n: 'Arazi Kazıkları', c: 'tool', p: 1, i: '📍', max: 3, d: 'Yapı kurmak istediğin boş araziye çak. Yer uygunsa ne inşa edeceğini seçersin.' },
  binoculars:   { n: 'Dürbün', c: 'tool', p: 5.75, i: '🔭', max: 1, d: 'Uzağı gösterir: hayvanları, insanları ve ufuktaki yerleri görürsün.' },
  lockpick:     { n: 'Maymuncuk', c: 'tool', p: 1, i: '🗝️', max: 10, d: 'Kilitli ya da kapalı kapıları kırmadan, sessizce açar. Beceriksiz ellerde kırılır.' },
  harmonica:    { n: 'Mızıka', c: 'tool', p: 1, i: '🎵', max: 1, d: 'Kamp ateşinin başında çalınır. Ruhu dinlendirir.' },
  bait:         { n: 'Solucan Yem', c: 'tool', p: 0.04, i: '🪱', max: 30, d: 'Balıklar daha çabuk vurur.' },
  // ---- Belgeler
  land_deed:    { n: 'Arazi Tapusu', c: 'doc', p: 50, i: '📜', max: 3, d: 'Tapu dairesinden alınmış boş bir arazi hakkı. Kazıkları çaktığın yere yasal yapı kurmanı sağlar.' },
  treasure_map: { n: 'Hazine Haritası', c: 'doc', p: 0, i: '🗺️', max: 5, d: 'Kürekle işaretli yeri kaz.' },
  region_map:   { n: 'Bölge Haritası', c: 'doc', p: 1, i: '📜', max: 1, d: 'Satın alındığı kasabanın çevresini haritanda açar.', autoUse: true },
  // ---- Giysiler
  coat_duster:   { n: 'Uzun Palto', c: 'clothing', p: 10, i: '🧥', max: 1, coat: { warm: 5, col: '#6b5a44', len: 1 }, d: 'Toz ve rüzgara karşı. (+5°C)' },
  coat_sheep:    { n: 'Kuzu Postu Ceket', c: 'clothing', p: 20, i: '🧥', max: 1, coat: { style: 'fur', warm: 11, col: '#8a6a4a', len: 0.6 }, d: 'Sıcak tutar. (+11°C)' },
  coat_fur:      { n: 'Kürk Manto', c: 'clothing', p: 50, i: '🧥', max: 1, coat: { style: 'fur', warm: 18, col: '#4a3a2c', len: 0.9 }, d: 'Kuzeyin dondurucu soğuğu için. (+18°C)' },
  coat_poncho:   { n: 'Panço', c: 'clothing', p: 5.75, i: '🧣', max: 1, coat: { style: 'poncho', warm: 3, col: '#9a4a2a', len: 0.5, rain: 1 }, d: 'Yağmurdan korur. (+3°C)' },
  coat_linen:    { n: 'Keten Gömlek', c: 'clothing', p: 3, i: '👕', max: 1, coat: { style: 'linen', warm: -5, col: '#d8cdb4', len: 0 }, d: 'Sıcak çölde serin tutar. (-5°C)' },
  // terzinin senin postundan diktikleri (TAILOR): dükkânda satılmaz. coat: scent hayvanların seni fark etme uzaklığı,
  // guard hayvan saldırısının hasarı, aggro saldırgan hayvanın üstüne gelme uzaklığı, sta koşarken dayanıklılık, de Odak tüketimi
  // çarpanı; venom: yılan sokması zehirlemez
  coat_buck:     { n: 'Geyik Derisi Ceket', c: 'clothing', p: 16, i: '🧥', max: 1, made: 1, coat: { warm: 7, col: '#a0703e', len: 0.6, rain: 1 }, d: 'Yağlanmış geyik derisi; yağmuru geçirmez. (+7°C)' },
  coat_wolf:     { n: 'Kurt Postu Palto', c: 'clothing', p: 28, i: '🧥', max: 1, made: 1, coat: { style: 'fur', warm: 15, col: '#7d7d7d', len: 0.9, scent: 0.85 }, d: 'Kurdun kokusu üstüne siner. (+15°C, hayvanlar seni %15 geç fark eder)' },
  coat_cougar:   { n: 'Puma Postu Yelek', c: 'clothing', p: 24, i: '🧥', max: 1, made: 1, coat: { style: 'vest', warm: 6, col: '#b8905c', len: 0.5, scent: 0.8 }, d: 'Hafif ve sessiz. (+6°C, hayvanlar seni %20 geç fark eder)' },
  coat_gator:    { n: 'Timsah Derisi Yelek', c: 'clothing', p: 30, i: '🧥', max: 1, made: 1, coat: { style: 'vest', warm: 1, col: '#4a5a36', len: 0.5, guard: 0.85 }, d: 'Pençeye ve dişe karşı kalın bir zırh. (+1°C, hayvan saldırısı %15 az yaralar)' },
  coat_bison:    { n: 'Bizon Postu Manto', c: 'clothing', p: 38, i: '🧥', max: 1, made: 1, coat: { style: 'fur', warm: 20, col: '#4a3322', len: 1, rain: 1 }, d: 'Ağır ve sıcak; yağmuru geçirmez. (+20°C)' },
  coat_bear:     { n: 'Ayı Postu Kürk', c: 'clothing', p: 45, i: '🧥', max: 1, made: 1, coat: { style: 'fur', warm: 22, col: '#4a3020', len: 1 }, d: 'Dükkândaki kürkten sıcak. (+22°C)' },
  coat_lg_ghost: { n: 'Ak Hayalet Pelerini', c: 'clothing', p: 150, i: '🧥', max: 1, made: 1, legend: 'ghost', coat: { style: 'fur', warm: 18, col: '#e6e6e0', len: 1, scent: 0.6 }, d: 'Kar beyazı bir kurt postundan pelerin. (+18°C, hayvanlar seni %40 geç fark eder)' },
  coat_lg_scar:  { n: 'Yaralı Pençe Kürkü', c: 'clothing', p: 200, i: '🧥', max: 1, made: 1, legend: 'scar', coat: { style: 'fur', warm: 28, col: '#3a2418', len: 1, guard: 0.7, aggro: 0.6 }, d: 'Yırtıcılar bu kokudan çekinir. (+28°C, hayvan saldırısı %30 az yaralar, saldırgan hayvanlar ancak çok yaklaşınca saldırır)' },
  coat_lg_gold:  { n: 'Altın Gölge Ceketi', c: 'clothing', p: 170, i: '🧥', max: 1, made: 1, legend: 'gold', coat: { warm: 9, col: '#d8a838', len: 0.6, scent: 0.8, de: 0.75 }, d: 'Avcının sabrını verir. (+9°C, hayvanlar seni %20 geç fark eder, Odak %25 yavaş tükenir)' },
  coat_lg_crown: { n: 'Taç Boynuz Ceketi', c: 'clothing', p: 150, i: '🧥', max: 1, made: 1, legend: 'crown', coat: { warm: 10, col: '#8a5a32', len: 0.7, rain: 1, sta: 0.75 }, d: 'Hafif ve dayanıklı; yağmuru geçirmez. (+10°C, koşarken dayanıklılık %25 yavaş tükenir)' },
  coat_lg_iron:  { n: 'Demir Boynuz Mantosu', c: 'clothing', p: 180, i: '🧥', max: 1, made: 1, legend: 'iron', coat: { style: 'fur', warm: 24, col: '#2e2016', len: 1, rain: 1, guard: 0.85 }, d: 'Fırtınaya ve boynuza karşı. (+24°C, yağmuru geçirmez, hayvan saldırısı %15 az yaralar)' },
  coat_lg_tooth: { n: 'Yaşlı Diş Yeleği', c: 'clothing', p: 170, i: '🧥', max: 1, made: 1, legend: 'tooth', coat: { style: 'vest', warm: 2, col: '#3e4a2c', len: 0.5, guard: 0.75, venom: 1 }, d: 'Hiçbir diş bu deriyi delemez. (+2°C, hayvan saldırısı %25 az yaralar, yılan sokması zehirlemez)' },
  hat_cowboy:    { n: 'Kovboy Şapkası', c: 'clothing', p: 10, i: '🤠', max: 1, hat: 'cowboy', d: 'Güneşten korur.' },
  hat_bowler:    { n: 'Melon Şapka', c: 'clothing', p: 5, i: '🎩', max: 1, hat: 'bowler' },
  hat_flat:      { n: 'Kasket', c: 'clothing', p: 1.5, i: '🧢', max: 1, hat: 'flat' },
  hat_wide:      { n: 'Geniş Kenarlı Şapka', c: 'clothing', p: 8, i: '👒', max: 1, hat: 'wide', d: 'Çölde hayat kurtarır.' },
  hat_boss:      { n: 'Ova Şapkası', c: 'clothing', p: 10, i: '🤠', max: 1, hat: 'boss', d: 'Düz kenarlı, yüksek tepeli keçe şapka.' },
  hat_straw:     { n: 'Hasır Şapka', c: 'clothing', p: 1, i: '👒', max: 1, hat: 'straw', d: 'Hafif ve serin; tarlada çalışanların şapkası.' },
  hat_top:       { n: 'Silindir Şapka', c: 'clothing', p: 12.5, i: '🎩', max: 1, hat: 'top' },
  hat_fur:       { n: 'Kürk Başlık', c: 'clothing', p: 5.75, i: '🧢', max: 1, hat: 'fur', d: 'Dağın ayazına karşı.' },
  hat_bonnet:    { n: 'Bone', c: 'clothing', p: 3, i: '👒', max: 1, hat: 'bonnet', d: 'Yüzü güneşten koruyan kumaş başlık.' },
  mask_bandana:  { n: 'Bandana', c: 'clothing', p: 0.3, i: '🎭', max: 1, mask: 'bandana', d: 'Yüzünün alt yarısını örter. Maskeliyken işlenen suçlar sana yazılmaz — ama maskeyi birileri görürken çıkarma.' },
  mask_sack:     { n: 'Çuval Maske', c: 'clothing', p: 0.1, i: '🎭', max: 1, mask: 'sack', d: 'Göz delikleri açılmış bir un çuvalı. Kimse yüzünü göremez; ama herkes sana bakar.' },
  // gömlek, pantolon, etek ve boyun (js/wardrobe.js wear: s, p, n; lk görünüşe kattığı), yeni kesimler ve bezler (mv: MASKV)
  coat_frock: { n: 'Redingot', c: 'clothing', p: 14, i: '🧥', max: 1, coat: { style: 'frock', warm: 6, col: '#26242c', len: 0.95, vestC: '#6a2f2a', vestP: 7 }, d: 'Kentli işi, altında yeleğiyle. (+6°C)' },
  coat_denim: { n: 'Kot Ceket', c: 'clothing', p: 3.5, i: '🧥', max: 1, coat: { style: 'denim', warm: 4, col: '#3f5a80', len: 0 }, d: 'Yakası kuzu yünü. (+4°C)' },
  coat_cavalry: { n: 'Süvari Ceketi', c: 'clothing', p: 9, i: '🧥', max: 1, coat: { style: 'cavalry', warm: 7, col: '#27375a', len: 0 }, d: 'Alaydan elden düşme. (+7°C)' },
  coat_fringe: { n: 'Saçaklı Deri Ceket', c: 'clothing', p: 18, i: '🧥', max: 1, coat: { style: 'fringe', warm: 6, col: '#a8763f', len: 0 }, d: 'Saçakları yağmuru koldan akıtır. (+6°C)' },
  coat_mack: { n: 'Ekose Yün Ceket', c: 'clothing', p: 8, i: '🧥', max: 1, coat: { warm: 10, col: '#8a2f28', len: 0.3, cp: 12 }, d: 'Oduncuların sevdiği kalın yün. (+10°C)' },
  coat_serape: { n: 'Serape', c: 'clothing', p: 7, i: '🧣', max: 1, coat: { style: 'poncho', warm: 4, col: '#9a3a2a', len: 0.5, cp: 4.62, rain: 1 }, d: 'Güneyin renkli dokuması; yağmurdan korur. (+4°C)' },
  coat_vest: { n: 'Çizgili Yelek', c: 'clothing', p: 3, i: '🦺', max: 1, coat: { style: 'vest', warm: 2, col: '#3a3440', len: 0, cp: 6 }, d: '(+2°C)' },
  coat_brocade: { n: 'Brokar Yelek', c: 'clothing', p: 6, i: '🦺', max: 1, coat: { style: 'vest', warm: 2, col: '#6a2230', len: 0, cp: 7 }, d: 'Kumar masasında göz alır. (+2°C)' },
  shirt_white: { n: 'Beyaz Gömlek', c: 'clothing', p: 1.25, i: '👔', max: 1, wear: 's', lk: { shirt: '#ece8de', sp: 0 } },
  shirt_plaid: { n: 'Ekose Gömlek', c: 'clothing', p: 1.5, i: '👕', max: 1, wear: 's', lk: { shirt: '#8a2f28', sp: 12 } },
  shirt_stripe: { n: 'Çizgili Gömlek', c: 'clothing', p: 1.4, i: '👕', max: 1, wear: 's', lk: { shirt: '#45597a', sp: 1 } },
  shirt_black: { n: 'Siyah Gömlek', c: 'clothing', p: 1.75, i: '👕', max: 1, wear: 's', lk: { shirt: '#232125', sp: 0 } },
  shirt_dot: { n: 'Benekli Gömlek', c: 'clothing', p: 1.6, i: '👕', max: 1, wear: 's', lk: { shirt: '#355a52', sp: 3 } },
  shirt_floral: { n: 'Basma Bluz', c: 'clothing', p: 1.5, i: '👚', max: 1, wear: 's', lk: { shirt: '#7a3f52', sp: 7 } },
  pants_jean: { n: 'Kot Pantolon', c: 'clothing', p: 1.25, i: '👖', max: 1, wear: 'p', lk: { pants: '#34496a', pp: 0 } },
  pants_pin: { n: 'İnce Çizgili Pantolon', c: 'clothing', p: 2.25, i: '👖', max: 1, wear: 'p', lk: { pants: '#2c2c34', pp: 6 } },
  pants_buck: { n: 'Güderi Pantolon', c: 'clothing', p: 4, i: '👖', max: 1, wear: 'p', lk: { pants: '#9a7448', pp: 0 } },
  pants_susp: { n: 'Askılı Pantolon', c: 'clothing', p: 1.75, i: '👖', max: 1, wear: 'p', lk: { pants: '#4a4034', pp: 0, susp: '#2a1f18' } },
  pants_chaps: { n: 'Deri Tozluk', c: 'clothing', p: 6.5, i: '👖', max: 1, wear: 'p', lk: { chaps: '#6a4426' }, d: 'Çalı ve diken geçirmez.' },
  pants_overall: { n: 'Askılı Tulum', c: 'clothing', p: 2, i: '👖', max: 1, wear: 'p', lk: { pants: '#3d5273', pp: 0, overall: 1 } },
  skirt_plain: { n: 'Uzun Etek', c: 'clothing', p: 1.75, i: '👗', max: 1, wear: 'p', lk: { pants: '#5a3a44', pp: 0, skirt: 1 } },
  skirt_check: { n: 'Farbalı Etek', c: 'clothing', p: 2, i: '👗', max: 1, wear: 'p', lk: { pants: '#3f5f5a', pp: 5, skirt: 3 } },
  tie_bow: { n: 'Papyon', c: 'clothing', p: 0.35, i: '🎀', max: 1, wear: 'n', lk: { tie: 2, tieC: '#2a2024' } },
  tie_string: { n: 'İp Kravat', c: 'clothing', p: 0.4, i: '👔', max: 1, wear: 'n', lk: { tie: 1, tieC: '#1d181a' } },
  neck_red: { n: 'Kırmızı Fular', c: 'clothing', p: 0.5, i: '🧣', max: 1, wear: 'n', lk: { tie: 3, tieC: '#a8281f', tieP: 3 } },
  neck_gold: { n: 'Hardal Fular', c: 'clothing', p: 0.5, i: '🧣', max: 1, wear: 'n', lk: { tie: 3, tieC: '#c39a3a', tieP: 0 } },
  hat_sombrero: { n: 'Sombrero', c: 'clothing', p: 6, i: '👒', max: 1, hat: 'sombrero', d: 'Kenarı bir gölge taşır.' },
  hat_gambler: { n: 'Kumarbaz Şapkası', c: 'clothing', p: 7, i: '🤠', max: 1, hat: 'gambler', d: 'Alçak, düz tepeli.' },
  hat_slouch: { n: 'Yumuşak Fötr', c: 'clothing', p: 4, i: '🤠', max: 1, hat: 'slouch' },
  hat_floral: { n: 'Çiçekli Şapka', c: 'clothing', p: 5, i: '👒', max: 1, hat: 'floral' },
  mask_black: { n: 'Siyah Mendil', c: 'clothing', p: 0.35, i: '🎭', max: 1, mask: 'bandana', mv: 1 },
  mask_blue: { n: 'Benekli Mavi Mendil', c: 'clothing', p: 0.35, i: '🎭', max: 1, mask: 'bandana', mv: 2 },
  mask_green: { n: 'Yeşil Ekose Mendil', c: 'clothing', p: 0.4, i: '🎭', max: 1, mask: 'bandana', mv: 3 },
  mask_stripe: { n: 'Çizgili Mendil', c: 'clothing', p: 0.35, i: '🎭', max: 1, mask: 'bandana', mv: 4 },
  mask_skull: { n: 'Kurukafalı Mendil', c: 'clothing', p: 0.75, i: '🎭', max: 1, mask: 'bandana', mv: 5, d: 'Karanlıkta iki kere baktırır.' },
  mask_silk: { n: 'İpek Fular', c: 'clothing', p: 2.5, i: '🎭', max: 1, mask: 'bandana', mv: 6, d: 'Soygunda bile şık.' },
  mask_sand: { n: 'Çöl Atkısı', c: 'clothing', p: 0.8, i: '🧣', max: 1, mask: 'bandana', mv: 7, warm: -2, d: 'Uzun, ince dokuma. Yüze çekilince serin tutar. (-2°C)' },
  mask_wool: { n: 'Yün Atkı', c: 'clothing', p: 1.2, i: '🧣', max: 1, mask: 'bandana', mv: 8, warm: 3, d: 'Yüze çekilince ısıtır. (+3°C)' },
  mask_hood: { n: 'Kara Kukuleta', c: 'clothing', p: 0.5, i: '🎭', max: 1, mask: 'sack', mv: 10 },
  mask_stitch: { n: 'Dikişli Çuval', c: 'clothing', p: 0.3, i: '🎭', max: 1, mask: 'sack', mv: 11, d: 'Ağzını biri özenle dikmiş.' },
  // ---- Patlayıcı
  molotov:       { n: 'Molotof Kokteyli', c: 'ammo', p: 1.1, i: '🍾', max: 5, d: 'Kırıldığı yeri ateşe verir. Fitili için kibrit ya da çakmak ister.' },
  dynamite:      { n: 'Dinamit', c: 'ammo', p: 0.5, i: '🧨', max: 5, d: 'Atılabilir. Dikkatli kullan.' },
};
Object.assign(ITEMS, {
  "fe_pilot_glass": {
    "n": "Kılavuzun dürbünü",
    "p": 22.0,
    "d": "Tuz, pirinç halkayı yeşile boyamış. Mercekte bir geminin adı kazılı.",
    "c": "valuable",
    "max": 3,
    "iconRef": "pocket_watch"
  },
  "fe_sea_token": {
    "n": "Fildişi yük fişi",
    "p": 7.0,
    "d": "Üç numaralı ambarın sayım puludur.",
    "c": "valuable",
    "max": 3,
    "iconRef": "gold_nugget"
  },
  "fe_brass_bell": {
    "n": "Sis çanı",
    "p": 16.0,
    "d": "Tokmağı yelken bezine sarılmış küçük bir çan.",
    "c": "valuable",
    "max": 3,
    "iconRef": "gold_ring"
  },
  "fe_reef_chart": {
    "n": "Sığlık krokisi",
    "p": 12.0,
    "d": "Sular çekildiğinde geçilebilen tek kanalı gösteriyor.",
    "c": "valuable",
    "max": 3,
    "iconRef": "treasure_map"
  },
  "fe_widow_pin": {
    "n": "Siyah kehribar iğne",
    "p": 18.0,
    "d": "Arkası bir kundak iğnesiyle onarılmış.",
    "c": "valuable",
    "max": 3,
    "iconRef": "silver_ore"
  },
  "fe_pearl_button": {
    "n": "Sedef düğme",
    "p": 6.0,
    "d": "Bir subay ceketinin kayıp düğmesi.",
    "c": "valuable",
    "max": 3,
    "iconRef": "pocket_watch"
  },
  "fe_ore_dial": {
    "n": "Cevher terazisi",
    "p": 24.0,
    "d": "Kefelerden birinin altına kurşun lehimlenmiş.",
    "c": "valuable",
    "max": 3,
    "iconRef": "gold_nugget"
  },
  "fe_copper_tag": {
    "n": "Bakır vardiya künyesi",
    "p": 5.0,
    "d": "Önü 17, arkası 71 numaralı.",
    "c": "valuable",
    "max": 3,
    "iconRef": "gold_ring"
  },
  "fe_opal": {
    "n": "Ateş opali",
    "p": 29.0,
    "d": "Kızıl parıltı taşı çevirdikçe maviye dönüyor.",
    "c": "valuable",
    "max": 3,
    "iconRef": "treasure_map"
  },
  "fe_lamp_hook": {
    "n": "Oyma lamba askısı",
    "p": 8.0,
    "d": "Kancanın üzerinde madenci duası var.",
    "c": "valuable",
    "max": 3,
    "iconRef": "silver_ore"
  },
  "fe_pine_knife": {
    "n": "Reçine bıçağı",
    "p": 11.0,
    "d": "Kör ağızlı, boynuz saplı ormancı hatırası.",
    "c": "valuable",
    "max": 3,
    "iconRef": "pocket_watch"
  },
  "fe_tin_flute": {
    "n": "Teneke kaval",
    "p": 6.0,
    "d": "Bir çiviyle delinmiş yedi ses deliği.",
    "c": "valuable",
    "max": 3,
    "iconRef": "gold_nugget"
  },
  "fe_survey_chain": {
    "n": "Ölçüm zinciri",
    "p": 19.0,
    "d": "Bir halkası eksik olduğu için araziyi kısa ölçüyor.",
    "c": "valuable",
    "max": 3,
    "iconRef": "gold_ring"
  },
  "fe_boundary_seal": {
    "n": "Sınır mührü",
    "p": 10.0,
    "d": "İki komşu çiftliğin ortak damgası.",
    "c": "valuable",
    "max": 3,
    "iconRef": "treasure_map"
  },
  "fe_ivory_rook": {
    "n": "Fildişi kale",
    "p": 16.0,
    "d": "Satranç taşının dibinde küçük bir tıpa var.",
    "c": "valuable",
    "max": 3,
    "iconRef": "silver_ore"
  },
  "fe_rail_key": {
    "n": "Makasçı anahtarı",
    "p": 7.0,
    "d": "Artık kullanılmayan bir makasa ait.",
    "c": "valuable",
    "max": 3,
    "iconRef": "pocket_watch"
  },
  "fe_silver_comb": {
    "n": "Gümüş tarak",
    "p": 14.0,
    "d": "Sapında bir çocuk adı ve iki tarih var.",
    "c": "valuable",
    "max": 3,
    "iconRef": "gold_nugget"
  },
  "fe_blue_ribbon": {
    "n": "Mavi kurdele",
    "p": 4.0,
    "d": "Yağmurla akmış bir yarış numarası taşıyor.",
    "c": "valuable",
    "max": 3,
    "iconRef": "gold_ring"
  },
  "fe_black_lens": {
    "n": "İsli mercek",
    "p": 9.0,
    "d": "Güneş tutulmasını izleyen bir fotoğrafçıdan kalma.",
    "c": "valuable",
    "max": 3,
    "iconRef": "treasure_map"
  },
  "fe_dry_plate": {
    "n": "Cam negatif",
    "p": 15.0,
    "d": "Işığa tutulduğunda ikiz tepeler beliriyor.",
    "c": "valuable",
    "max": 3,
    "iconRef": "silver_ore"
  },
  "fe_deputy_star": {
    "n": "Kesik köşeli yıldız",
    "p": 21.0,
    "d": "Rozetin bir ucu eğeyle kesilmiş.",
    "c": "valuable",
    "max": 3,
    "iconRef": "pocket_watch"
  },
  "fe_bail_receipt": {
    "n": "Kefalet makbuzu",
    "p": 6.0,
    "d": "Mürekkebi dağılmış, imza hâlâ okunuyor.",
    "c": "valuable",
    "max": 3,
    "iconRef": "gold_nugget"
  },
  "fe_bone_die": {
    "n": "Kemik zar",
    "p": 10.0,
    "d": "Altı yüzün ikisinde beş var.",
    "c": "valuable",
    "max": 3,
    "iconRef": "gold_ring"
  },
  "fe_red_chip": {
    "n": "Kırmızı oyun pulu",
    "p": 8.0,
    "d": "Kapanmış bir kumarhanenin son gecesinden.",
    "c": "valuable",
    "max": 3,
    "iconRef": "treasure_map"
  },
  "fe_bronze_spur": {
    "n": "Bronz mahmuz",
    "p": 13.0,
    "d": "Çark yerine eski bir gümüş para takılmış.",
    "c": "valuable",
    "max": 3,
    "iconRef": "silver_ore"
  },
  "fe_race_card": {
    "n": "Yarış kuponu",
    "p": 5.0,
    "d": "Sonradan düzeltilmiş bir bitiş sırası.",
    "c": "valuable",
    "max": 3,
    "iconRef": "pocket_watch"
  },
  "fe_med_case": {
    "n": "Doktorun alet kutusu",
    "p": 19.0,
    "d": "Kadife kaplı gözlerde aletlerin izleri duruyor.",
    "c": "valuable",
    "max": 3,
    "iconRef": "gold_nugget"
  },
  "fe_glass_eye": {
    "n": "Cam göz",
    "p": 12.0,
    "d": "Bir tiyatro aksesuarı. Arka yüzünde perde numarası yazıyor.",
    "c": "valuable",
    "max": 3,
    "iconRef": "gold_ring"
  },
  "fe_ivory_pick": {
    "n": "Kemik pena",
    "p": 9.0,
    "d": "Kenarında aşınmış bir kuş motifi var.",
    "c": "valuable",
    "max": 3,
    "iconRef": "treasure_map"
  },
  "fe_music_roll": {
    "n": "Delikli piyano rulosu",
    "p": 17.0,
    "d": "Son dört ölçü elle delinmiş.",
    "c": "valuable",
    "max": 3,
    "iconRef": "silver_ore"
  },
  "fe_river_coin": {
    "n": "Nehir vapuru jetonu",
    "p": 8.0,
    "d": "Üzerinde iki kıyının uzaklığı yazıyor.",
    "c": "valuable",
    "max": 3,
    "iconRef": "pocket_watch"
  },
  "fe_ferry_stamp": {
    "n": "Vapur damgası",
    "p": 11.0,
    "d": "Son seferin tarihi değiştirilememiş.",
    "c": "valuable",
    "max": 3,
    "iconRef": "gold_nugget"
  },
  "fe_doll": {
    "n": "Bez bebek",
    "p": 7.0,
    "d": "Elbisesi bir telgrafçının gömleğinden dikilmiş.",
    "c": "valuable",
    "max": 3,
    "iconRef": "gold_ring"
  },
  "fe_wire_reel": {
    "n": "Gümüş tel makarası",
    "p": 14.0,
    "d": "Çekirdeğine kısa bir haber sarılmış.",
    "c": "valuable",
    "max": 3,
    "iconRef": "treasure_map"
  },
  "fe_red_vial": {
    "n": "Kök boyası şişesi",
    "p": 8.0,
    "d": "Pamuktan çıkmayan koyu kırmızı bir boya.",
    "c": "valuable",
    "max": 3,
    "iconRef": "silver_ore"
  },
  "fe_loom_shuttle": {
    "n": "Ceviz mekik",
    "p": 12.0,
    "d": "Üç kuşak aynı tezgâhta kullanmış.",
    "c": "valuable",
    "max": 3,
    "iconRef": "pocket_watch"
  },
  "fe_bone_whistle": {
    "n": "Kartal düdüğü",
    "p": 11.0,
    "d": "Taş geçitte çift yankı yapıyor.",
    "c": "valuable",
    "max": 3,
    "iconRef": "gold_nugget"
  },
  "fe_falcon_hood": {
    "n": "Şahin başlığı",
    "p": 15.0,
    "d": "Yumuşak derinin kulak kısmı yamalı.",
    "c": "valuable",
    "max": 3,
    "iconRef": "gold_ring"
  },
  "fe_chime": {
    "n": "Rüzgâr çıngırağı",
    "p": 10.0,
    "d": "Dört metal dilinden biri tren rayından dövülmüş.",
    "c": "valuable",
    "max": 3,
    "iconRef": "treasure_map"
  },
  "fe_bell_mold": {
    "n": "Çan kalıbı",
    "p": 17.0,
    "d": "Kumtaşı kalıpta ters bir isim okunuyor.",
    "c": "valuable",
    "max": 3,
    "iconRef": "silver_ore"
  },
  "fe_corn_cake": {
    "n": "Közde mısır keki",
    "p": 1.1,
    "d": "Mumlu kâğıtta saklanmış doyurucu kek.",
    "c": "food",
    "max": 8,
    "iconRef": "corn",
    "e": {
      "hunger": 29,
      "energy": 6
    }
  },
  "fe_fig_loaf": {
    "n": "İncirli ekmek",
    "p": 1.4,
    "d": "Kuru meyveli yol azığı.",
    "c": "food",
    "max": 8,
    "iconRef": "bread",
    "e": {
      "hunger": 35
    }
  },
  "fe_sage_tea": {
    "n": "Adaçayı demliği",
    "p": 1.2,
    "d": "Sıcak içilen koyu bir dem.",
    "c": "food",
    "max": 8,
    "iconRef": "coffee",
    "e": {
      "thirst": 36,
      "energy": 8
    }
  },
  "fe_smoked_trout": {
    "n": "Tütsülenmiş alabalık",
    "p": 2.0,
    "d": "Kızılağaç dumanında kurutulmuş.",
    "c": "food",
    "max": 8,
    "iconRef": "jerky",
    "e": {
      "hunger": 44
    }
  },
  "fe_honey_nut": {
    "n": "Ballı ceviz",
    "p": 1.5,
    "d": "Yol boyunca enerji verir.",
    "c": "food",
    "max": 8,
    "iconRef": "beans",
    "e": {
      "hunger": 18,
      "energy": 22
    }
  },
  "fe_salt_biscuit": {
    "n": "Denizci peksimeti",
    "p": 0.7,
    "d": "Sert ve uzun ömürlü.",
    "c": "food",
    "max": 8,
    "iconRef": "bread",
    "e": {
      "hunger": 23
    }
  },
  "fe_mint_tonic": {
    "n": "Naneli şerbet",
    "p": 1.6,
    "d": "Serinletici bir mataralık içecek.",
    "c": "food",
    "max": 8,
    "iconRef": "coffee",
    "e": {
      "thirst": 43
    }
  },
  "fe_venison_pie": {
    "n": "Geyik etli turta",
    "p": 2.4,
    "d": "Baharatlı ve doyurucu.",
    "c": "food",
    "max": 8,
    "iconRef": "jerky",
    "e": {
      "hunger": 52
    }
  },
  "fe_pear_jar": {
    "n": "Armut kompostosu",
    "p": 1.8,
    "d": "Kavanozu balmumuyla kapatılmış.",
    "c": "food",
    "max": 8,
    "iconRef": "apple",
    "e": {
      "thirst": 21,
      "hunger": 21
    }
  },
  "fe_dark_roast": {
    "n": "Koyu kavrulmuş kahve",
    "p": 1.7,
    "d": "Uzun gece nöbetleri için hazırlanmış.",
    "c": "food",
    "max": 8,
    "iconRef": "coffee",
    "e": {
      "thirst": 14,
      "energy": 38
    }
  }
});
for (const k in ITEMS) { const it = ITEMS[k]; it.id = k; if (!it.max) it.max = 10; if (!it.d) it.d = ''; }

const ITEM_CATS = [
  { id: 'food', n: 'Yiyecek' }, { id: 'med', n: 'İlaç' }, { id: 'herb', n: 'Bitki' },
  { id: 'animal', n: 'Av Ürünü' }, { id: 'valuable', n: 'Değerli' }, { id: 'collect', n: 'Koleksiyon' }, { id: 'trinket', n: 'Kişisel Eşya' }, { id: 'heirloom', n: 'Yadigâr' },
  { id: 'tool', n: 'Alet' }, { id: 'horse', n: 'At' }, { id: 'doc', n: 'Belge' }, { id: 'clothing', n: 'Giysi' }, { id: 'ammo', n: 'Patlayıcı' },
];

/* Silahlar. slot: silah çarkındaki yeri. */
const AMMO = {
  pistol:  { n: 'Tabanca Mermisi', box: 12, p: 0.5, max: 96 },
  repeater:{ n: 'Karabina Mermisi', box: 12, p: 0.6, max: 96 },
  rifle:   { n: 'Tüfek Mermisi', box: 10, p: 0.9, max: 60 },
  shotgun: { n: 'Saçma Fişeği', box: 8, p: 0.7, max: 48 },
  arrow:   { n: 'Ok', box: 10, p: 0.6, max: 40 },
};
const WEAPONS = {
  fists:     { n: 'Yumruk', slot: 0, melee: true, dmg: 10, rate: 0.45, range: 14, i: '✊' },
  knife:     { n: 'Av Bıçağı', slot: 1, melee: true, dmg: 32, rate: 0.5, range: 16, i: '🔪', p: 3 },
  cattleman: { n: 'Drover Tabanca', slot: 2, ammo: 'pistol', dmg: 34, rate: 0.38, clip: 6, reload: 1.9, spread: 0.05, range: 260, i: '🔫', p: 28, kind: 'pistol' },
  schofield: { n: 'Schofield Tabanca', slot: 2, ammo: 'pistol', dmg: 42, rate: 0.3, clip: 6, reload: 1.5, spread: 0.04, range: 280, i: '🔫', p: 33, kind: 'pistol' },
  repeater:  { n: 'Karabina Tüfeği', slot: 3, ammo: 'repeater', dmg: 46, rate: 0.55, clip: 12, reload: 2.4, spread: 0.03, range: 340, i: '🔫', p: 37, kind: 'long' },
  winchester:{ n: 'Plainsman Tüfeği', slot: 3, ammo: 'repeater', dmg: 52, rate: 0.45, clip: 14, reload: 2.2, spread: 0.025, range: 360, i: '🔫', p: 50, kind: 'long' },
  rifle:     { n: 'Rolling Block Tüfek', slot: 4, ammo: 'rifle', dmg: 120, rate: 1.3, clip: 1, reload: 1.6, spread: 0.008, range: 560, i: '🎯', p: 60, kind: 'long', scope: true },
  shotgun:   { n: 'Çift Namlulu Av Tüfeği', slot: 5, ammo: 'shotgun', dmg: 22, pellets: 7, rate: 0.5, clip: 2, reload: 2.2, spread: 0.2, range: 150, i: '💥', p: 42, kind: 'long' },
  bow:       { n: 'Av Yayı', slot: 6, ammo: 'arrow', dmg: 75, rate: 0.9, clip: 1, reload: 0.5, spread: 0.02, range: 320, i: '🏹', p: 5, kind: 'bow', silent: true, projectile: true },
  dynamite:  { n: 'Dinamit', slot: 7, item: 'dynamite', dmg: 220, rate: 1.0, i: '🧨', throw: true },
  torch:     { n: 'Meşale', slot: 1, item: 'torch', melee: true, dmg: 14, rate: 0.6, range: 18, i: '🔥' },
  molotov:   { n: 'Molotof Kokteyli', slot: 7, item: 'molotov', dmg: 40, rate: 1.1, i: '🍾', throw: true },
  lasso:     { n: 'Kement', slot: 8, dmg: 0, rate: 0.9, range: 120, i: '➰', p: 1.5, lasso: true },
};
for (const w in WEAPONS) if (WEAPONS[w].item && ITEMS[WEAPONS[w].item]) ITEMS[WEAPONS[w].item].arm = 1;   // elde silah olan eşya: dinamit, molotof, meşale (çantada "Kuşan")
const WHEEL_SLOTS = [
  { n: 'Silahsız', w: ['fists'] },
  { n: 'Yakın Dövüş', w: ['knife', 'torch'] },
  { n: 'Tabanca', w: ['schofield', 'cattleman'] },
  { n: 'Karabina', w: ['winchester', 'repeater'] },
  { n: 'Uzun Tüfek', w: ['rifle'] },
  { n: 'Av Tüfeği', w: ['shotgun'] },
  { n: 'Yay', w: ['bow'] },
  { n: 'Atılabilir', w: ['dynamite', 'molotov'] },
  { n: 'Kement', w: ['lasso'] },
];
/* Eşya çarkı (ikinci sayfa): her yuva bir kategori; yuvadaki eşyalar arasında ←/→ ile geçilir.
   '@' ile başlayanlar sanal eşyalardır (matara, fener, mızıka). */
const DRINKS = ['coffee', 'beer', 'whiskey'];
const ITEM_SLOTS = [
  { n: 'Yiyecek', g: 'meat', f: (id, it) => it.c === 'food' && !DRINKS.includes(id) },
  { n: 'İçecek', g: 'drop', v: ['@canteen'], f: (id) => DRINKS.includes(id) },
  { n: 'İlaç & Tonik', g: 'heart', f: (id, it) => it.c === 'med' && id !== 'tobacco' && id !== 'cigarette' },
  { n: 'Tütün', g: 'steam', f: (id) => id === 'cigarette' || id === 'tobacco' },
  { n: 'Bitkiler', g: 'wheat', f: (id, it) => it.c === 'herb' && !!it.e },
  { n: 'At', g: 'horse', f: (id, it) => it.c === 'horse' },
  { n: 'Kit', g: 'lamp', v: ['@lantern', '@harmonica'], f: (id) => id === 'treasure_map' || id === 'region_map' || id === 'binoculars' || id === 'stakes' },
  { n: 'Giysi', g: 'mask', f: (id, it) => it.c === 'clothing' },
];

// Alet çarkı. Sıralama envanterden bağımsızdır. Yem, oltayla otomatik kullanılır.
const TOOL_SLOTS = [
  ['axe'], ['pickaxe'], ['gold_pan'], ['fishing_rod'], ['shovel'],
  ['lockpick'], ['horse_brush'], ['bedroll', 'stakes', 'harmonica'], ['binoculars'], ['lantern', 'canteen'], ['lighter', 'matches'],
];

/* Hayvanlar. b: biyom ağırlıkları. beh: flee | hostile | skittish | passive */
const ANIMALS = {
  rabbit:   { n: 'Tavşan', hp: 10, spd: 95, len: 4, wid: 3, col: '#8a7560', col2: '#d8cfc0', beh: 'flee', sense: 70, pelt: ['rabbit_pelt', 1], meat: ['raw_game', 1], xp: 4, b: { GRASS: 3, DRY: 3, FOREST: 2, DESERT: 1, SNOW: 1.5 }, grp: [1, 1], shape: 'small' },
  deer:     { n: 'Geyik', hp: 45, spd: 92, len: 12, wid: 5, col: '#9a7048', col2: '#e8dcc8', beh: 'flee', sense: 120, pelt: ['deer_hide', 1], meat: ['raw_game', 2], extra: ['antler', 0.5], xp: 12, b: { FOREST: 4, GRASS: 2 }, grp: [1, 3], antler: 1 },
  elk:      { n: 'Kızıl Geyik', hp: 100, spd: 88, len: 15, wid: 6, col: '#7a5236', col2: '#c8a878', beh: 'flee', sense: 130, pelt: ['elk_hide', 1], meat: ['raw_big', 2], extra: ['antler', 0.8], xp: 20, b: { FOREST: 1, ROCK: 2, SNOW: 1.5 }, grp: [1, 3], antler: 2 },
  pronghorn:{ n: 'Antilop', hp: 40, spd: 110, len: 11, wid: 4.5, col: '#c89a60', col2: '#f0e8d8', beh: 'flee', sense: 140, pelt: ['prong_hide', 1], meat: ['raw_game', 2], xp: 12, b: { DRY: 3, DESERT: 1 }, grp: [2, 4] },
  bison:    { n: 'Bizon', hp: 240, spd: 72, len: 20, wid: 9, col: '#4a3322', col2: '#2a1c12', beh: 'flee', sense: 90, pelt: ['bison_hide', 1], meat: ['raw_big', 4], xp: 30, b: { DRY: 2.5, GRASS: 1 }, grp: [3, 6], hump: 1 },
  wolf:     { n: 'Kurt', hp: 60, spd: 110, len: 11, wid: 4, col: '#7d7d7d', col2: '#bdbdbd', beh: 'hostile', dmg: 12, aggro: 140, sense: 180, pelt: ['wolf_pelt', 1], meat: ['raw_game', 1], xp: 18, b: { FOREST: 0.7, SNOW: 2, ROCK: 0.8 }, grp: [2, 3], night: 3 },
  coyote:   { n: 'Çakal', hp: 35, spd: 105, len: 9, wid: 3.5, col: '#a08260', col2: '#d8c8a8', beh: 'skittish', dmg: 7, aggro: 60, sense: 130, pelt: ['coyote_pelt', 1], meat: ['raw_game', 1], xp: 8, b: { DESERT: 2, DRY: 2, REDROCK: 1.5 }, grp: [1, 3], night: 1.8 },
  fox:      { n: 'Tilki', hp: 25, spd: 105, len: 8, wid: 3, col: '#c0602a', col2: '#f0e0d0', beh: 'flee', sense: 110, pelt: ['fox_pelt', 1], meat: ['raw_game', 1], xp: 8, b: { FOREST: 1.5, GRASS: 1, SNOW: 1 }, grp: [1, 1] },
  bear:     { n: 'Boz Ayı', hp: 320, spd: 98, len: 17, wid: 10, col: '#4a3020', col2: '#6a4a32', beh: 'hostile', dmg: 34, aggro: 110, sense: 150, pelt: ['bear_pelt', 1], meat: ['raw_big', 4], xp: 45, b: { FOREST: 0.8, SNOW: 0.8, ROCK: 0.4 }, grp: [1, 1], bear: 1 },
  cougar:   { n: 'Puma', hp: 120, spd: 125, len: 13, wid: 4.5, col: '#b8905c', col2: '#e0c8a0', beh: 'hostile', dmg: 24, aggro: 150, sense: 200, pelt: ['cougar_pelt', 1], meat: ['raw_game', 2], xp: 35, b: { ROCK: 1.6, REDROCK: 1, FOREST: 0.3 }, grp: [1, 1], tail: 1 },
  boar:     { n: 'Yaban Domuzu', hp: 75, spd: 90, len: 11, wid: 6, col: '#3e3028', col2: '#5e4a3e', beh: 'hostile', dmg: 14, aggro: 80, sense: 120, pelt: ['boar_hide', 1], meat: ['raw_game', 2], xp: 14, b: { SWAMP: 2, FOREST: 0.8 }, grp: [1, 2] },
  gator:    { n: 'Timsah', hp: 180, spd: 70, len: 22, wid: 5, col: '#4a5a36', col2: '#6a7a4a', beh: 'hostile', dmg: 30, aggro: 75, sense: 90, pelt: ['gator_skin', 1], meat: ['raw_big', 2], xp: 35, b: { SWAMP: 2.5 }, grp: [1, 1], shape: 'gator' },
  snake:    { n: 'Çıngıraklı Yılan', hp: 8, spd: 35, len: 12, wid: 2, col: '#8a7048', col2: '#4a3a24', beh: 'hostile', dmg: 6, venom: 1, aggro: 38, sense: 60, pelt: ['snake_skin', 1], xp: 6, b: { DESERT: 2, REDROCK: 2, DRY: 0.8, SWAMP: 0.8 }, grp: [1, 1], shape: 'snake' },
  turkey:   { n: 'Yaban Hindisi', hp: 14, spd: 70, len: 6, wid: 4, col: '#4a3a30', col2: '#a03020', beh: 'flee', sense: 90, pelt: ['feather', 4], meat: ['raw_bird', 1], xp: 5, b: { FOREST: 2, GRASS: 1.2 }, grp: [2, 4], shape: 'bird' },
  whorse:   { n: 'Yabani At', hp: 130, spd: 135, len: 18, wid: 6, col: '#8a5a34', col2: '#2a1c14', beh: 'flee', sense: 150, pelt: ['horse_hide', 1], meat: ['raw_big', 2], xp: 10, b: { DRY: 1.2, GRASS: 0.8 }, grp: [2, 4], shape: 'horse', tame: 1 },
  cow:      { n: 'İnek', hp: 120, spd: 40, len: 16, wid: 7, col: '#e8e0d8', col2: '#2a2420', beh: 'passive', sense: 40, pelt: ['deer_hide', 1], meat: ['raw_big', 3], xp: 2, b: {}, grp: [1, 1], owned: 1 },
  chicken:  { n: 'Tavuk', hp: 6, spd: 50, len: 4, wid: 3, col: '#e8e4dc', col2: '#c83020', beh: 'flee', sense: 50, pelt: ['feather', 2], meat: ['raw_bird', 1], xp: 1, b: {}, grp: [1, 1], shape: 'bird', owned: 1 },
};

/* Balık türleri suyun iklimine göre (balık tutma): soğuk sular (iklim < 0,3), sıcak sular ve bataklık
   (iklim > 0,7, bataklık ya da çamur), ılıman sular */
const FISH_POOLS = {
  cold: ['fish_trout', 'fish_salmon', 'fish_pike', 'fish_perch'],
  warm: ['fish_catfish', 'fish_bass', 'fish_perch'],
  mild: ['fish_perch', 'fish_bass', 'fish_trout', 'fish_pike', 'fish_catfish'],
};
function fishPool(biome, heat) { return FISH_POOLS[heat < 0.3 ? 'cold' : biome === 'SWAMP' || biome === 'MUD' || heat > 0.7 ? 'warm' : 'mild']; }

/* ---- Efsaneler (js/legends.js) ----
   Dünyada birkaç nadir yer: her efsanevi hayvanın bir ini, her efsanevi balığın bir suyu var. Yalnızca koşulu tutunca
   (saat ya da hava: LEGEND_WHEN) görünür ya da vurur; her hayatta bir kez avlanır/tutulur. Yerleri dünyadan hesaplanır
   (near: aramanın başladığı dünya oranı). Hayvanlar: base türünün üstüne def yazılır; pack: yanındaki sıradan hayvanlar,
   hitRun: vurup çekilir, rage: canı yarıya inince kudurur, wary: kaçarsa o gün dönmez, charge: vurulunca saldırır;
   clue: inin çevresindeki iz nesnesi. Balıklar: heat suyun iklim aralığı, str çekiş gücü, kg ağırlık aralığı. */
const LEGEND_WHEN = {
  night: { n: 'gece vakti', h: [20.5, 5] },
  day:   { n: 'gündüzleri', h: [7, 19] },
  dawn:  { n: 'şafakta', h: [4.5, 8.5] },
  dusk:  { n: 'akşam alacasında', h: [17.5, 21] },
  rain:  { n: 'yağmurda', wx: ['rain', 'storm'] },
  fog:   { n: 'sisli havada', wx: ['fog'] },
};
const LEGENDS = {
  ghost: { n: 'Ak Hayalet', base: 'wolf', near: [0.3, 0.07], bio: ['SNOW', 'ROCK', 'FOREST'], when: ['night'], pack: 3, hitRun: 1, clue: 'tuft',
    def: { hp: 260, dmg: 20, spd: 128, len: 13, wid: 5, col: '#e6e6e0', col2: '#ffffff', sense: 260, aggro: 230, xp: 120 }, pelt: 'lg_ghost_pelt',
    d: 'Kar beyazı dev bir kurt. Sürüsüyle geceleri avlanır; vurup çekilir, karanlıkta yeniden belirir.' },
  scar: { n: 'Yaralı Pençe', base: 'bear', near: [0.12, 0.3], bio: ['FOREST', 'ROCK', 'SNOW'], when: ['day'], rage: 1, clue: 'scrape',
    def: { hp: 950, dmg: 44, spd: 100, len: 23, wid: 13, col: '#3a2418', col2: '#7a6a5a', sense: 170, aggro: 180, xp: 160 }, pelt: 'lg_scar_pelt', trophy: 'lg_scar_claw',
    d: 'Yüzünde üç derin yara izi olan dev bir boz ayı. Gündüz dolaşır; canı yarıya inince kudurur.' },
  gold: { n: 'Altın Gölge', base: 'cougar', near: [0.46, 0.85], bio: ['REDROCK', 'ROCK', 'DRY', 'DESERT'], when: ['dawn', 'dusk'], hitRun: 1, clue: 'carcass',
    def: { hp: 300, dmg: 30, spd: 142, len: 15, wid: 5, col: '#d8a838', col2: '#f4e0a8', sense: 320, aggro: 190, xp: 140 }, pelt: 'lg_gold_pelt',
    d: 'Altın tüylü, gölge gibi sessiz bir puma. Şafakta ve akşam alacasında avlanır; yaralanınca kayalara çekilip yeniden saldırır.' },
  crown: { n: 'Taç Boynuz', base: 'elk', near: [0.62, 0.15], bio: ['FOREST', 'GRASS'], when: ['dawn', 'fog'], wary: 1, male: 1, clue: 'scrape',
    def: { hp: 320, spd: 112, len: 19, wid: 7, col: '#8a5a32', col2: '#e0c898', sense: 330, xp: 130, antler: 3 }, pelt: 'lg_crown_hide', trophy: 'lg_crown_antler',
    d: 'Boynuzları taç gibi dallanan dev bir kızıl geyik. Şafakta ya da siste görünür; çok ürkektir, kaçarsa o gün geri gelmez.' },
  iron: { n: 'Demir Boynuz', base: 'bison', near: [0.5, 0.48], bio: ['DRY', 'GRASS'], when: ['day'], pack: 4, charge: 1, male: 1, clue: 'hoof',
    def: { hp: 700, dmg: 40, spd: 82, len: 25, wid: 11, col: '#2e2016', col2: '#5a4430', sense: 130, xp: 150 }, pelt: 'lg_iron_hide', trophy: 'lg_iron_horn',
    d: 'Sürünün başındaki kara dev bir bizon boğası. Gündüz otlar; vurulunca kaçmaz, üstüne saldırır.' },
  tooth: { n: 'Yaşlı Diş', base: 'gator', near: [0.76, 0.86], coast: 1, when: ['night', 'rain'], clue: 'slide',
    def: { hp: 650, dmg: 46, spd: 74, len: 30, wid: 7, col: '#2e3a22', col2: '#8a8a5a', sense: 120, aggro: 110, xp: 150 }, pelt: 'lg_tooth_skin', trophy: 'lg_tooth_fang',
    d: 'Bataklığın en yaşlı timsahı; boyu bir arabayı geçer. Gece ya da yağmurda kıyıya çıkar.' },
};
const LEGEND_FISH = {
  lakeghost: { n: 'Gölün Hayaleti', item: 'lg_fish_ghost', near: [0.36, 0.12], heat: [0, 0.32], when: ['night'], str: 2.6, kg: [14, 19] },
  copper:    { n: 'Bakır Pul', item: 'lg_fish_copper', near: [0.74, 0.22], heat: [0, 0.45], when: ['dawn'], str: 2.8, kg: [16, 22] },
  whisker:   { n: 'Yaşlı Bıyık', item: 'lg_fish_whisker', near: [0.7, 0.8], heat: [0.6, 1], when: ['rain'], str: 3.2, kg: [38, 52] },
  jaw:       { n: 'Demir Çene', item: 'lg_fish_jaw', near: [0.56, 0.4], heat: [0.3, 0.7], when: ['dusk'], str: 3, kg: [17, 24] },
};

/* ---- Terzi siparişi (js/legends.js): kendi postundan giysi, heybe ve eyer ----
   need: istenen postlar (çantadan, omzundan ya da kapıdaki atının eyerinden alınır), fee: dikiş ücreti, h: hazır olma süresi
   (oyun saati). SATCHEL: heybe basamakları (mul: eşyaların taşıma sınırı çarpanı), SADDLE: eyer basamakları (cap: eyerin yükü) */
const TAILOR = [
  { id: 'coat_buck', need: { deer_hide: 2 }, fee: 3, h: 12 },
  { id: 'coat_wolf', need: { wolf_pelt: 3 }, fee: 5, h: 24 },
  { id: 'coat_cougar', need: { cougar_pelt: 1, deer_hide: 1 }, fee: 5, h: 24 },
  { id: 'coat_gator', need: { gator_skin: 1, snake_skin: 2 }, fee: 6, h: 24 },
  { id: 'coat_bison', need: { bison_hide: 1 }, fee: 6, h: 24 },
  { id: 'coat_bear', need: { bear_pelt: 1, fox_pelt: 1 }, fee: 7, h: 24 },
  { id: 'coat_lg_ghost', need: { lg_ghost_pelt: 1, wolf_pelt: 2 }, fee: 20, h: 48 },
  { id: 'coat_lg_scar', need: { lg_scar_pelt: 1, bear_pelt: 1 }, fee: 25, h: 48 },
  { id: 'coat_lg_gold', need: { lg_gold_pelt: 1, cougar_pelt: 1 }, fee: 20, h: 48 },
  { id: 'coat_lg_crown', need: { lg_crown_hide: 1, deer_hide: 2 }, fee: 20, h: 48 },
  { id: 'coat_lg_iron', need: { lg_iron_hide: 1, bison_hide: 1 }, fee: 25, h: 48 },
  { id: 'coat_lg_tooth', need: { lg_tooth_skin: 1, gator_skin: 1 }, fee: 22, h: 48 },
];
const SATCHEL = [
  { n: 'Heybe', mul: 1 },
  { n: 'Deri Heybe', mul: 1.5, need: { deer_hide: 2, prong_hide: 1 }, fee: 4, h: 12 },
  { n: 'Kürk Astarlı Heybe', mul: 2, need: { elk_hide: 1, wolf_pelt: 2, fox_pelt: 2 }, fee: 9, h: 24 },
  { n: 'Avcı Heybesi', mul: 3, need: { bison_hide: 1, bear_pelt: 1, cougar_pelt: 1 }, fee: 18, h: 36 },
];
const SADDLE = [
  { n: 'Eyer', cap: 4 },
  { n: 'Yük Eyeri', cap: 6, need: { deer_hide: 2, boar_hide: 1 }, fee: 6, h: 12 },
  { n: 'Avcı Eyeri', cap: 8, need: { bison_hide: 1, elk_hide: 1 }, fee: 14, h: 24 },
];

const HORSE_BREEDS = {   // dons: ırkın donları (js/horses.js DONS); feather paça tüyü, maneS yele, gw gövde kalınlığı, ear kulak
  nag:        { n: 'Yaşlı Kısrak', p: 0, spd: 0.86, sta: 85, hp: 90, cols: ['#6b4a2e', '#7a6a5a'], dons: ['doru', 'kestane', 'isli'] },
  mule:       { n: 'Katır', p: 45, spd: 0.82, sta: 190, hp: 130, cols: ['#5a4636', '#7a6248'], dons: ['doru', 'isli', 'kula'], maneS: 1, ear: 1.7, gw: 0.94 },
  morgan:     { n: 'Morgan', p: 70, spd: 0.95, sta: 100, hp: 110, cols: ['#5a3b24', '#2b1d14', '#8a6040'], dons: ['doru', 'yagiz', 'al', 'kestane'] },
  saddler:    { n: 'Kentucky Saddler', p: 95, spd: 0.98, sta: 104, hp: 106, cols: ['#8a4a28', '#3a2a1e', '#c4964f'], dons: ['al', 'kestane', 'izabel', 'kir'] },
  tennessee:  { n: 'Tennessee Walker', p: 120, spd: 1.0, sta: 110, hp: 115, cols: ['#8a5a34', '#c8a070', '#3a2a1e'], dons: ['yagiz', 'al', 'izabel', 'cilek', 'doru'] },
  criollo:    { n: 'Criollo', p: 140, spd: 1.0, sta: 150, hp: 122, cols: ['#b8905c', '#a98a66'], dons: ['kula', 'kula', 'demir', 'cilek', 'isli'], maneS: 1 },
  mustang:    { n: 'Mustang', p: 160, spd: 1.06, sta: 125, hp: 120, cols: ['#8a5a34', '#b07a48', '#2a1c14', '#d8c0a0'], dons: ['kula', 'doru', 'alaca', 'cilek', 'al', 'isli', 'demir'] },
  quarter:    { n: 'Quarter Atı', p: 180, spd: 1.1, sta: 105, hp: 118, cols: ['#8a4a28', '#b8905c'], dons: ['al', 'kula', 'izabel', 'doru', 'bakla'], gw: 1.06 },
  belgian:    { n: 'Belçika Kadanası', p: 190, spd: 0.88, sta: 180, hp: 205, cols: ['#a5673a', '#c4964f'], dons: ['al', 'cilek', 'izabel'], feather: 1, gw: 1.14 },
  paint:      { n: 'Paint', p: 210, spd: 1.05, sta: 122, hp: 122, cols: ['#6b3f24', '#1f1a17'], dons: ['alaca', 'alaca', 'akkarin'] },
  shire:      { n: 'Shire', p: 220, spd: 0.92, sta: 170, hp: 190, cols: ['#1e1612', '#6a4a30'], dons: ['yagiz', 'doru', 'kir'], feather: 1, gw: 1.16 },
  appaloosa:  { n: 'Appaloosa', p: 240, spd: 1.04, sta: 140, hp: 125, cols: ['#6b3f24', '#3a2a22'], dons: ['benekli', 'benekli', 'cilli'] },
  standardbred:{ n: 'Standardbred', p: 300, spd: 1.13, sta: 135, hp: 125, cols: ['#3a2418', '#1a1410', '#7a4a2a'], dons: ['doru', 'yagiz', 'kestane', 'bakla'] },
  thoroughbred:{ n: 'Safkan İngiliz', p: 520, spd: 1.2, sta: 120, hp: 105, cols: ['#6b3f24', '#8a4a28'], dons: ['doru', 'al', 'yagiz', 'kir', 'bakla'], gw: 0.94 },
  friesian:   { n: 'Friz Atı', p: 640, spd: 1.12, sta: 150, hp: 145, cols: ['#1d1815'], dons: ['yagiz'], feather: 1, maneS: 2, gw: 1.05 },
  andalusian: { n: 'Endülüs', p: 700, spd: 1.16, sta: 146, hp: 150, cols: ['#cfcac2', '#6f6b69'], dons: ['bakla', 'kir', 'krem', 'demir'], maneS: 2 },
  arabian:    { n: 'Arap Atı', p: 925, spd: 1.25, sta: 155, hp: 135, cols: ['#ece8e0', '#1a1612', '#9a9088'], dons: ['kir', 'yagiz', 'al', 'cilli', 'bakla'], gw: 0.93 },
};
const HORSE_NAMES = ['Boz', 'Rüzgar', 'Kömür', 'Duman', 'Yıldız', 'Tarçın', 'Kasırga', 'Pamuk', 'Şimşek', 'Bulut', 'Ceviz', 'Kara', 'Sultan', 'Fırtına', 'Toprak', 'Alaca', 'Barut', 'Çakıl', 'Köpük', 'Kıvılcım', 'Mercan', 'Pusat', 'Saman', 'Sis', 'Şahin', 'Tay', 'Yaban', 'Zeytin', 'Düldül', 'Kuzgun', 'Kum', 'Paslı', 'Paşa', 'Bıldırcın', 'Söğüt'];

/* ---- Kasabalar ---- */
const TOWNS = [
  { id: 'harlow',     n: 'Harlow',         px: 0.52, py: 0.40, sz: 'm', xb: ['bakery', 'smith', 'post', 'laundry'], desc: 'Ovanın kalbi. Sığırcılar ve demiryolu işçileriyle dolu.',
    b: ['general', 'saloon', 'sheriff', 'doctor', 'gunsmith', 'butcher', 'stable', 'hotel', 'church', 'land', 'barber', 'tailor', 'house', 'house', 'house'] },
  { id: 'stclement',  n: 'Saint Clement',  px: 0.86, py: 0.55, sz: 'l', rich: 1, rb: ['market'], xb: ['bakery', 'pharmacy', 'gambling', 'post', 'county', 'laundry', 'warehouse', 'brewery'], desc: 'Doğu kıyısının parıldayan şehri. Bankalar, tiyatrolar ve fırsatlar.',
    b: ['general', 'saloon', 'sheriff', 'doctor', 'gunsmith', 'butcher', 'stable', 'hotel', 'bank', 'church', 'land', 'barber', 'tailor', 'docks', 'saloon', 'house', 'house', 'house', 'house', 'house', 'house'] },
  { id: 'dustcreek',  n: 'Dust Creek',     px: 0.24, py: 0.80, sz: 's', xb: ['smith', 'cantina'], desc: 'Çölün ortasında kavrulmuş bir kasaba. Kanun burada zayıf.',
    b: ['general', 'saloon', 'sheriff', 'stable', 'butcher', 'fence', 'doctor', 'house', 'house'] },
  { id: 'silverridge',n: 'Silver Ridge',   px: 0.24, py: 0.24, sz: 's', xb: ['smith', 'pharmacy', 'laundry', 'post'], desc: 'Dağların arasında bir maden kasabası. Gümüş ve toz.',
    b: ['general', 'saloon', 'mine', 'doctor', 'hotel', 'sheriff', 'gunsmith', 'house', 'house'] },
  { id: 'cedarfalls', n: 'Cedar Falls',    px: 0.64, py: 0.15, sz: 's', xb: ['bakery', 'smith', 'post'], desc: 'Kuzey ormanlarında keresteci kasabası.',
    b: ['general', 'saloon', 'lumber', 'butcher', 'doctor', 'hotel', 'stable', 'sheriff', 'tailor', 'house'] },
  { id: 'bayounoir',  n: 'Cypress Bend',     px: 0.72, py: 0.84, sz: 's', xb: ['pharmacy', 'post'], desc: 'Sisli bataklığın kıyısında nemli ve gizemli bir yer.',
    b: ['general', 'saloon', 'butcher', 'fence', 'doctor', 'hotel', 'stable', 'docks', 'house'] },
  { id: 'fortmercy',  n: 'Fort Redstone',     px: 0.38, py: 0.56, sz: 's', xb: ['smith', 'post'], desc: 'Ordu karakolu ve etrafında büyüyen küçük yerleşim.',
    b: ['general', 'gunsmith', 'doctor', 'sheriff', 'stable', 'saloon', 'ranch', 'house'] },
  { id: 'coyote',     n: 'Coyote Springs', px: 0.53, py: 0.71, sz: 's', xb: ['bakery', 'laundry'], desc: 'Kaynak suyunun etrafında kurulmuş bir mola yeri.',
    b: ['general', 'saloon', 'stable', 'butcher', 'sheriff', 'hotel', 'land', 'house'] },
  // yalnızca büyük dünyada (1536 karo) kurulan kasabalar
  { id: 'carverjct',  n: 'Carver Junction', px: 0.70, py: 0.30, sz: 'm', desc: 'Demiryollarının kesiştiği kalabalık bir kavşak. Toptancılar ve yolcular burada buluşur.',
    b: ['warehouse', 'general', 'saloon', 'hotel', 'sheriff', 'post', 'county', 'bank', 'smith', 'bakery', 'stable', 'doctor', 'barber', 'house', 'house', 'house', 'house'] },
  { id: 'brinecove',  n: 'Brine Cove',     px: 0.885, py: 0.21, sz: 's', desc: 'Kayalık kıyıda bir balıkçı limanı. Tuz, katran ve martılar.',
    b: ['docks', 'general', 'saloon', 'butcher', 'post', 'warehouse', 'doctor', 'stable', 'house', 'house', 'house'] },
  { id: 'longhorn',   n: 'Longhorn',       px: 0.62, py: 0.585, sz: 'm', desc: 'Sığır sürülerinin toplandığı tozlu bir kasaba. Ağıllar, kasaplar ve bol para.',
    b: ['stable', 'butcher', 'saloon', 'general', 'sheriff', 'smith', 'hotel', 'bank', 'bakery', 'doctor', 'ranch', 'barber', 'gambling', 'house', 'house', 'house', 'house'] },
  { id: 'sanrafael',  n: 'San Rafael',     px: 0.10, py: 0.84, sz: 's', desc: 'Sınırın dibinde kerpiç evlerden bir kasaba. Kanun uzakta, kaçakçılar yakın.',
    b: ['cantina', 'general', 'fence', 'stable', 'church', 'doctor', 'smith', 'house', 'house', 'house'] },
  { id: 'millbrook',  n: 'Millbrook',      px: 0.40, py: 0.20, sz: 's', desc: 'Buğday tarlaları arasında sakin bir çiftçi köyü. Değirmeni uzaktan görünür.',
    b: ['mill', 'general', 'bakery', 'church', 'saloon', 'stable', 'smith', 'ranch', 'house', 'house', 'house'] },
];
/* Demiryolu hatları (istasyon sırası) */
/* Trenin ve rayın ölçeği: vagon çizimi (26×12 px, js/sprites.js trainCar) ve 3B modeli bu katla büyür; vagon aralığı,
   çarpışma, tehlike koridoru (js/rails.js), ray açıklığı ve traversler de onunla. TRAIN_HL/HW: vagonun yarı boyu ve eni */
const TRAIN_K = 2, TRAIN_HL = 13 * TRAIN_K, TRAIN_HW = 6 * TRAIN_K;
const RAIL_GAUGE = 3 * TRAIN_K, RAIL_TIE = 5 * TRAIN_K;   // ray ekseninden çelik raya ve traversin ucuna
const RAIL_LINES = [
  ['stclement', 'harlow', 'fortmercy', 'silverridge'],
  ['harlow', 'coyote', 'dustcreek'],
  // büyük dünya hatları
  ['brinecove', 'carverjct', 'cedarfalls'],
  ['stclement', 'longhorn', 'coyote'],
];

const REGIONS = [
  { n: 'Frostcrown', x: 0.35, y: 0.04 },
  { n: 'Ironpeak Range', x: 0.14, y: 0.26 },
  { n: 'Pinewood', x: 0.66, y: 0.18 },
  { n: 'Big Sky Plains', x: 0.52, y: 0.44 },
  { n: 'Sundown Desert', x: 0.2, y: 0.78 },
  { n: 'Red Canyon', x: 0.42, y: 0.88 },
  { n: 'Lowland Bayou', x: 0.74, y: 0.84 },
  { n: 'Eastmoor Coast', x: 0.86, y: 0.45 },
  { n: 'Dry Mesa', x: 0.3, y: 0.58 },
  { n: 'Gull Coast', x: 0.88, y: 0.2 },
  { n: 'Longhorn Range', x: 0.62, y: 0.62 },
  { n: 'Border Country', x: 0.1, y: 0.73 },
  { n: 'Millbrook Fields', x: 0.42, y: 0.22 },
  { n: 'Junction Valley', x: 0.72, y: 0.34 },
];

/* ---- Yaşayan dünya: kasabaların gelişimi (js/develop.js) ---- */
const DEV_END_YEAR = 1963;   // teknoloji tavanı: kasabalar bu yıla kadar gelişir
const DEV_TIERS = ['Köy', 'Kasaba', 'Gelişmiş Kasaba', 'Şehir', 'Büyük Şehir'];
const DEV_COST = [1.0, 1.8, 2.8, 4.0];   // bir üst basamağa geçmek için gereken ilerleme (yıllık gelişim bu ölçekte)
const ERAS = [
  { n: 'Sınır', y: 1890 }, { n: 'Tel ve Ray', y: 1900 }, { n: 'Elektrik ve Motor', y: 1910 },
  { n: 'Asfalt', y: 1920 }, { n: 'Modern Kasaba', y: 1935 }, { n: 'Yeni Çağ', y: 1950 },
];
/* Kasaba türleri: g yıllık temel gelişim; min/max basamak sınırları; ghost: terk edilip hayalet kasabaya dönebilir */
const TOWN_KINDS = {
  city:     { n: 'Kıyı şehri', g: 0.10, min: 3, max: 4 },
  junction: { n: 'Demiryolu kavşağı', g: 0.045, min: 1, max: 4 },
  hub:      { n: 'Ova kasabası', g: 0.035, min: 1, max: 4 },
  cattle:   { n: 'Sığırcı kasabası', g: 0.03, min: 0, max: 4 },
  mine:     { n: 'Maden kasabası', g: 0.05, min: 0, max: 3, ghost: 1 },
  lumber:   { n: 'Keresteci kasabası', g: 0.025, min: 0, max: 3 },
  port:     { n: 'Balıkçı limanı', g: 0.025, min: 0, max: 3 },
  fort:     { n: 'Karakol kasabası', g: 0.015, min: 0, max: 3, ghost: 1 },
  spring:   { n: 'Mola yeri', g: 0.012, min: 0, max: 3, ghost: 1 },
  desert:   { n: 'Çöl kasabası', g: 0, min: 0, max: 3, ghost: 1 },
  border:   { n: 'Sınır kasabası', g: 0.004, min: 0, max: 3, ghost: 1 },
  farm:     { n: 'Çiftçi köyü', g: 0.012, min: 0, max: 3 },
  swamp:    { n: 'Bataklık kasabası', g: 0.004, min: 0, max: 3 },
};
const TOWN_GROWTH = {
  harlow: 'hub', stclement: 'city', dustcreek: 'desert', silverridge: 'mine', cedarfalls: 'lumber', bayounoir: 'swamp', fortmercy: 'fort',
  coyote: 'spring', carverjct: 'junction', brinecove: 'port', longhorn: 'cattle', sanrafael: 'border', millbrook: 'farm',
};
/* Kader olayları: dünya tohumundan, her dünyada başka yılda olur ya da hiç olmaz. p ihtimal, y yıl aralığı
   (after: o olaydan kaç yıl sonra), g yıllık gelişime eklenen, d kaç yıl sürdüğü (0: kalıcı), alt: olmazsa onun yerine
   olan. Gazete: h manşet, t haber, s gazeteci çocuğun bağırdığı; {k} kasabanın adı. */
const DEV_FATES = {
  city: [{ id: 'factories', p: 0.6, y: [1895, 1915], g: 0.04, d: 15, h: 'FABRİKA BACALARI TÜTÜYOR', t: '{k} kıyısında yeni fabrikalar açıldı. Taşradan iş arayanlar şehre akın ediyor.', s: '{k} kıyısında yeni fabrikalar!' }],
  junction: [{ id: 'depot', p: 0.5, y: [1898, 1930], g: 0.04, d: 15, h: 'KAVŞAĞA YENİ AMBARLAR', t: '{k} kavşağına yeni ambarlar ve bir lokomotif onarım atölyesi kuruldu. İş arayanlar trenlerden iniyor.', s: '{k} kavşağına yeni ambarlar!' }],
  hub: [{ id: 'fair', p: 0.5, y: [1895, 1930], g: 0.03, d: 12, h: 'BÜYÜK PANAYIR KURULDU', t: '{k} artık her yaz büyük bir hayvan ve ürün panayırına ev sahipliği yapacak. Çevre çiftliklerden yüzlerce aile bekleniyor.', s: '{k} panayırı kuruluyor!' }],
  cattle: [
    { id: 'cattle_boom', p: 0.6, y: [1892, 1912], g: 0.05, d: 12, h: 'SIĞIR FİYATLARI TAVAN YAPTI', t: 'Doğudaki pazarlarda sığır eti kapış kapış gidiyor. {k} ağılları hiç bu kadar dolu olmamıştı.', s: '{k}: sığır fiyatları tavan yaptı!' },
    { id: 'cattle_bust', p: 0.45, y: [1910, 1940], g: -0.05, d: 15, h: 'SIĞIR FİYATLARI ÇAKILDI', t: 'Pazarlarda sığır fiyatları dibe vurdu. {k} çiftlikleri sürülerini zararına satıyor, kovboylar iş arıyor.', s: '{k}: sığır fiyatları çakıldı!' },
  ],
  mine: [
    { id: 'vein_out', p: 0.85, y: [1900, 1940], g: -0.11, d: 0, h: 'MADENDE DAMAR TÜKENDİ', t: '{k} madenindeki damar tükendi. Madenciler yeni iş aramaya başladı; kasabanın geleceği belirsiz.', s: '{k} madeninde damar tükendi!' },
    { id: 'vein_new', after: 'vein_out', p: 0.3, y: [6, 22], g: 0.13, d: 14, h: 'YENİ DAMAR BULUNDU', t: '{k} yakınlarında zengin bir damar bulundu. Kasabadan ayrılan madenciler kazmalarını kapıp geri dönüyor.', s: '{k} yakınlarında yeni damar!' },
  ],
  lumber: [
    { id: 'mill_boom', p: 0.6, y: [1895, 1915], g: 0.04, d: 15, h: 'KERESTE TALEBİ PATLADI', t: 'Yeni evler, köprüler ve ray traversleri için kereste aranıyor. {k} hızarhaneleri gece gündüz çalışıyor.', s: '{k}: kereste talebi patladı!' },
    { id: 'forest_thin', p: 0.5, y: [1925, 1955], g: -0.06, d: 0, h: 'ORMANLAR SEYRELDİ', t: '{k} çevresinde kesilecek iyi ağaç kalmadı. Keresteciler daha uzak ormanlara çekiliyor.', s: '{k} ormanları seyreldi!' },
  ],
  port: [{ id: 'harbor', p: 0.6, y: [1900, 1935], g: 0.05, d: 20, h: 'LİMAN GENİŞLETİLDİ', t: '{k} limanına yeni bir iskele ve ambarlar yapıldı. Daha büyük gemiler artık buraya yanaşabiliyor.', s: '{k} limanı genişletildi!' }],
  fort: [{ id: 'fort_closed', p: 0.5, y: [1905, 1935], g: -0.07, d: 0, h: 'KARAKOL KAPANIYOR', t: 'Ordu, {k} karakolundaki askerleri başka bir yere gönderiyor. Askerlere mal satan dükkânları zor günler bekliyor.', s: '{k} karakolu kapanıyor!',
    alt: { id: 'fort_grew', g: 0.03, d: 15, h: 'KARAKOL GENİŞLİYOR', t: '{k} karakoluna yeni bir bölük yerleşti. Kasabanın dükkânları ve saloonları sevinçli.', s: '{k} karakolu genişliyor!' } }],
  spring: [{ id: 'spring_dry', p: 0.3, y: [1910, 1950], g: -0.07, d: 0, h: 'KAYNAK SUYU AZALDI', t: '{k} kasabasına can veren kaynağın suyu azaldı. Yolcular artık burada daha az mola veriyor.', s: '{k} kaynağının suyu azaldı!' }],
  desert: [{ id: 'borax', p: 0.35, y: [1900, 1940], g: 0.05, d: 15, h: 'ÇÖLDE BORAKS BULUNDU', t: '{k} yakınlarındaki kuru göl yatağında boraks bulundu. Kazmasını kapan çöle koşuyor.', s: '{k} yakınlarında boraks bulundu!' }],
  border: [{ id: 'trade_road', p: 0.4, y: [1905, 1940], g: 0.04, d: 20, h: 'SINIR TİCARETİ CANLANDI', t: '{k} üzerinden geçen ticaret kervanları çoğaldı. Kasabanın hanları ve dükkânları dolup taşıyor.', s: '{k}: sınır ticareti canlandı!' }],
  farm: [
    { id: 'grain_boom', p: 0.5, y: [1900, 1950], g: 0.04, d: 10, h: 'BEREKETLİ HASAT', t: '{k} tarlalarında yılların en bol hasadı kaldırıldı. Değirmen taşları durmadan dönüyor.', s: '{k} tarlalarında bereketli hasat!' },
    { id: 'drought', p: 0.5, y: [1895, 1960], g: -0.05, d: 4, h: 'KURAKLIK', t: '{k} tarlaları susuz kaldı. Çiftçiler gökyüzüne bakıp yağmur bekliyor.', s: '{k} tarlalarında kuraklık!' },
  ],
  swamp: [
    { id: 'fever', p: 0.4, y: [1895, 1930], g: -0.05, d: 6, h: 'BATAKLIKTA HUMMA', t: '{k} kasabasında bataklık humması yayıldı. Doktorlar kaynatılmamış sudan uzak durulmasını öğütlüyor.', s: '{k} kasabasında humma!' },
    { id: 'drain', p: 0.4, y: [1915, 1950], g: 0.04, d: 15, h: 'BATAKLIK KURUTULUYOR', t: '{k} çevresindeki bataklığın bir kısmı kanallarla kurutuldu; yeni tarlalar açılıyor.', s: '{k} bataklığı kurutuluyor!' },
  ],
};
/* Basamak değişimi haberleri (up: ulaşılan basamağa göre) */
const DEV_NEWS = {
  up: [null,
    { h: '{k} ARTIK BİR KASABA', t: 'Yeni gelen ailelerle {k} köy olmaktan çıktı. Kasabalılar bir belediye başkanı seçmeyi konuşuyor.', s: '{k} artık bir kasaba!' },
    { h: '{k} BÜYÜYOR', t: 'Yeni dükkânlar açılıyor, boş arsalar hızla doluyor. {k} bölgenin sayılı kasabaları arasına girdi.', s: '{k} büyüyor!' },
    { h: '{k} ŞEHİR OLDU', t: 'Nüfusu hızla artan {k} şehir meclisini kurdu. Sokaklarda her gün yeni yüzler var.', s: '{k} şehir oldu!' },
    { h: '{k} BÜYÜK ŞEHİR OLDU', t: '{k} batının en kalabalık şehirlerinden biri oldu. Taşradan gelenler geniş caddelerde yollarını kaybediyor.', s: '{k} büyük şehir oldu!' },
  ],
  down: { h: '{k} İÇİN ZOR GÜNLER', t: 'Aileler birer birer göç ediyor, bazı dükkânlar kepenk indirdi. {k} eski canlılığını yitiriyor.', s: '{k} için zor günler!' },
  ghost: { h: '{k} TERK EDİLDİ', t: 'Son aileler de eşyalarını arabalara yükleyip gitti. {k} artık rüzgârın estiği bir hayalet kasaba.', s: '{k} terk edildi!' },
  revive: { h: '{k} YENİDEN CANLANIYOR', t: 'Terk edilmiş kasabaya yeniden yerleşenler var. {k} sokaklarında yeniden çekiç sesleri duyuluyor.', s: '{k} yeniden canlanıyor!' },
  // görünür gelişim (js/devworld.js): {b} binanın türü
  open: { h: '{k}: YENİ {b}', t: '{k} kasabasında yeni bir {b} kapılarını açtı. Kasabalılar ilk gün kapıda kuyruk oldu.', s: '{k}: yeni {b} açıldı!' },
  reopen: { h: '{k}: {b} YENİDEN AÇILDI', t: '{k} kasabasında yıllardır kapalı duran {b} yeniden açıldı. Tahta perdeler söküldü, vitrin yeniden pırıl pırıl.', s: '{k}: {b} yeniden açıldı!' },
  rise: { h: '{k}: {b} BÜYÜYOR', t: '{k} kasabasındaki {b} binasına kat çıkılıyor. Ustalar iskeleyi kurdu; tuğlalar arabalarla geliyor.', s: '{k}: {b} büyüyor!' },
  found: { h: 'HARİTADA YENİ BİR AD: {k}', t: 'Boş arazinin ortasında kazıklar çakıldı, kuyu kazıldı. {k} için ilk iki aile çadırlarını kurdu.', s: '{k}: yeni bir kasaba kuruluyor!' },
  mayor: { h: '{k} BAŞKANINI SEÇTİ', t: '{k} halkı sandığa gitti. Belediyenin başında artık {n} var.', s: '{k} seçimini yaptı: başkan {n}!' },
  shut: { h: '{k}: {b} KAPANDI', t: '{k} kasabasındaki {b} kepenk indirdi; sahibi eşyalarını arabasına yükleyip kasabadan ayrıldı.', s: '{k}: {b} kapandı!' },
};

/* ---- Binalar ---- */
const BUILDINGS = {
  general:  { n: 'Genel Mağaza', w: 10, h: 7, wall: '#8a6a48', roof: '#5b3a29', sign: '#c9a45c', svc: ['shop', 'news', 'rob'], shop: 'general' },
  saloon:   { n: 'Saloon', w: 12, h: 9, wall: '#7a4f33', roof: '#46291c', sign: '#b3261e', svc: ['meal', 'shop', 'poker', 'blackjack', 'billiards', 'darts', 'arm', 'rumor', 'guards', 'rob'], shop: 'saloon', tall: 1 },
  // surlu yerleşkeler: kale ve hapishane (js/compound.js); kasabada kurulmaz
  barracks: { n: 'Kışla', w: 14, h: 8, wall: '#8c7a5c', roof: '#4b4336', svc: [] },
  forthq:   { n: 'Komutanlık', w: 12, h: 8, wall: '#c8bea8', roof: '#3a3d48', sign: '#d8c890', svc: [] },
  armory:   { n: 'Cephanelik', lock: 1, w: 8, h: 7, wall: '#7c766c', roof: '#2f3036', svc: [], stone: 1 },
  sutler:   { n: 'Levazım', w: 8, h: 6, wall: '#8a6e4a', roof: '#4a3a28', sign: '#c8b080', svc: ['shop'], shop: 'sutler' },
  guardhut: { n: 'Nöbetçi Kulübesi', w: 6, h: 5, wall: '#84704e', roof: '#463c2e', svc: [] },
  cellblock:{ n: 'Hücre Bloğu', w: 20, h: 10, wall: '#726e68', roof: '#34353a', svc: [], stone: 1 },
  warden:   { n: 'Müdürlük', w: 9, h: 7, wall: '#7a756c', roof: '#383a40', sign: '#c8c0a8', svc: [], stone: 1 },
  sheriff:  { n: 'Şerif Ofisi', w: 9, h: 7, wall: '#9a8a70', roof: '#4a3a2a', sign: '#d8c080', svc: ['bounty', 'board'] },
  doctor:   { n: 'Doktor', w: 8, h: 7, wall: '#d8d0c0', roof: '#5a4a40', sign: '#e8e8e8', svc: ['heal', 'shop'], shop: 'doctor' },
  gunsmith: { n: 'Silahçı', w: 8, h: 6, wall: '#6a5a4a', roof: '#3a2e24', sign: '#909090', svc: ['shop', 'rob'], shop: 'gunsmith' },
  butcher:  { n: 'Kasap & Tuzakçı', w: 8, h: 6, wall: '#8a5040', roof: '#4a2a20', sign: '#a04030', svc: ['shop'], shop: 'butcher' },
  stable:   { n: 'Ahır', w: 11, h: 7, wall: '#9a6a3a', roof: '#6a3a22', sign: '#c08040', svc: ['horses', 'shop', 'horsecare', 'saddle', 'stage'], shop: 'stable', stable: 1 },
  hotel:    { n: 'Otel', w: 10, h: 8, wall: '#a07a5a', roof: '#5a3a2a', sign: '#e0c080', svc: ['room', 'bath'], tall: 1 },
  bank:     { n: 'Banka', w: 10, h: 8, wall: '#8a4a3a', roof: '#3a2a24', sign: '#d8b040', svc: ['bank', 'robbank'], brick: 1, tall: 1 },
  station:  { n: 'Tren İstasyonu', w: 11, h: 6, wall: '#7a6a50', roof: '#3a4a5a', sign: '#e0e0d0', svc: ['train'] },
  church:   { n: 'Kilise', w: 8, h: 10, wall: '#e8e0d0', roof: '#5a4a44', sign: '#ffffff', svc: ['donate', 'pray'], church: 1 },
  school:   { n: 'Okul', w: 9, h: 6, wall: '#a04534', roof: '#4a4038', sign: '#ece4d0', svc: ['schoolgift'], school: 1 },   // belediye kararıyla yapılır (js/mayor.js)
  land:     { n: 'Tapu Dairesi', w: 7, h: 6, wall: '#9a8a6a', roof: '#4a4030', sign: '#80a060', svc: ['property'] },
  barber:   { n: 'Berber', w: 7, h: 6, wall: '#c0b0a0', roof: '#6a3030', sign: '#d04040', svc: ['barber'] },
  tailor:   { n: 'Terzi', w: 8, h: 6, wall: '#a09080', roof: '#4a3a4a', sign: '#a080c0', svc: ['shop', 'order'], shop: 'tailor' },
  fence:    { n: 'Kaçakçı', w: 7, h: 6, wall: '#5a4a3a', roof: '#2a2420', sign: '#606060', svc: ['shop'], shop: 'fence' },
  mine:     { n: 'Maden Ofisi', w: 8, h: 6, wall: '#6a6058', roof: '#3a3430', sign: '#a0a0a0', svc: ['work', 'shop'], shop: 'mine', work: 'mine' },
  lumber:   { n: 'Kereste Fabrikası', w: 11, h: 7, wall: '#8a6a40', roof: '#4a3a22', sign: '#c0a060', svc: ['work'], work: 'lumber' },
  docks:    { n: 'Liman Deposu', w: 10, h: 6, wall: '#6a6a60', roof: '#3a3a40', sign: '#6080a0', svc: ['work', 'shop', 'tales'], shop: 'docks', work: 'docks' },
  ranch:    { n: 'Çiftlik Evi', w: 8, h: 6, wall: '#a07850', roof: '#6a4030', sign: '#c0a070', svc: ['work'], work: 'ranch' },
  barn:     { n: 'Ambar', w: 8, h: 7, wall: '#8a2a20', roof: '#4a2a22', sign: '#8a2a20', svc: [] },
  hs_shack: { n: 'Baraka', w: 6, h: 5, wall: '#7a5a3a', roof: '#4a3424', svc: [], home: 1 },
  hs_cabin: { n: 'Kütük Kulübe', w: 7, h: 6, wall: '#6a4a2a', roof: '#3a2a1a', svc: [], home: 1 },
  hs_house: { n: 'Çiftlik Evi', w: 9, h: 7, wall: '#a8906a', roof: '#5a3a2a', svc: [], home: 1 },
  house:    { n: 'Ev', lock: 1, w: 6, h: 6, wall: '#9a8060', roof: '#5a4030', svc: [] },
  property: { n: 'Satılık Mülk', w: 7, h: 6, wall: '#a08a6a', roof: '#4a3a2a', sign: '#80a060', svc: ['home'] },
  ruin:     { n: 'Harabe', w: 6, h: 5, wall: '#5a4a3a', roof: '#2a2420', svc: [], ruin: 1 },   // içine girilir (js/ruins.js)
  cabin:    { n: 'Kulübe', w: 6, h: 5, wall: '#6a4a2a', roof: '#3a2a1a', sign: '#a08050', svc: ['shop', 'tales'], shop: 'trapper' },
  hermit:   { n: 'Münzevi Kulübesi', noInt: 1, w: 5, h: 4, wall: '#5a4a32', roof: '#3a3022', svc: ['shop', 'rumor'], shop: 'hermit' },
  lighthouse:{ n: 'Deniz Feneri', w: 4, h: 4, wall: '#e8e0d8', roof: '#a02a20', svc: [], light: 1, noInt: 1 },
  mineentrance:{ n: 'Maden Girişi', w: 5, h: 3, wall: '#3a3028', roof: '#2a2420', svc: [], mine: 1, noInt: 1 },
  // büyük dünya binaları (işletme sistemiyle birlikte gelecek dükkânlar)
  bakery:   { n: 'Fırın', w: 8, h: 6, wall: '#c8a878', roof: '#7a4a30', sign: '#e8c890', svc: ['shop', 'rob'], shop: 'bakery' },
  smith:    { n: 'Demirci', w: 9, h: 6, wall: '#5a5048', roof: '#2e2824', sign: '#b0a090', svc: ['shop', 'horsecare'], shop: 'smith' },
  pharmacy: { n: 'Eczane', w: 7, h: 6, wall: '#d8d8c8', roof: '#3a5a4a', sign: '#80c0a0', svc: ['shop', 'rob'], shop: 'pharmacy' },
  laundry:  { n: 'Çamaşırhane', w: 8, h: 6, wall: '#b8b0a0', roof: '#5a6a7a', sign: '#a0c0e0', svc: ['bath'] },
  gambling: { n: 'Kumarhane', w: 11, h: 8, wall: '#5a2a2a', roof: '#2a1414', sign: '#e0b040', svc: ['poker', 'blackjack', 'billiards', 'darts', 'shop', 'rumor', 'guards', 'rob'], shop: 'saloon', tall: 1 },
  brewery:  { n: 'Bira İmalathanesi', w: 11, h: 8, wall: '#7a5030', roof: '#3a2818', sign: '#d8a040', svc: ['work', 'shop'], shop: 'brewery', work: 'brewery', brick: 1 },
  mill:     { n: 'Değirmen', w: 8, h: 7, wall: '#a88a60', roof: '#5a4030', sign: '#e0d0a0', svc: ['work', 'shop'], shop: 'mill', work: 'mill' },
  gas:      { n: 'Benzin İstasyonu', w: 8, h: 6, wall: '#e2d8c0', roof: '#7a2a22', sign: '#f0dca8', svc: ['shop'], shop: 'gas' },   // js/fuel.js
  // büyük fabrika: kasabanın dışında, çitli bahçesinde (js/factory.js); arsaya kurulmaz
  armsworks:{ n: 'Silah Fabrikası', w: 26, h: 13, wall: '#8a4a38', roof: '#3c4044', sign: '#c8b080', svc: ['shop', 'work'], shop: 'armsworks', work: 'factory', brick: 1, tall: 1 },
  // fabrikanın ek yapıları (js/factoryyard.js)
  fabhq:   { n: 'Yönetim Ofisi', w: 10, h: 7, wall: '#8a4a38', roof: '#3c4044', sign: '#c8b080', svc: [], brick: 1 },
  fabmess: { n: 'Kantin', w: 15, h: 9, wall: '#93583f', roof: '#4a3a30', sign: '#c8b080', svc: ['meal'], brick: 1 },
  fabstore:{ n: 'Mal Kabul ve Sevkiyat', w: 14, h: 8, wall: '#7e4536', roof: '#3c4044', sign: '#c8b080', svc: [], brick: 1 },
  county:   { n: 'İlçe Binası', w: 10, h: 8, wall: '#b8a888', roof: '#3a3a44', sign: '#e8e0c0', svc: ['property'], brick: 1, tall: 1 },
  post:     { n: 'Posta ve Telgraf', w: 8, h: 6, wall: '#8a9aa0', roof: '#3a4450', sign: '#e0e0e0', svc: ['mail', 'stage', 'news', 'rumor'] },
  warehouse:{ n: 'Toptancı Ambarı', w: 12, h: 8, wall: '#7a6a58', roof: '#40382e', sign: '#c8b080', svc: ['shop'], shop: 'warehouse' },
  // zengin şehrin açık hava pazarı: tenteli tezgâhlar, pahalı ama seçkin mallar
  market:   { n: 'Pazar Yeri', w: 12, h: 5, wall: '#8a6a48', roof: '#6a4a30', sign: '#e8d8a8', svc: ['shop'], shop: 'market', noInt: 1, market: 1 },
  cantina:  { n: 'Cantina', w: 10, h: 8, wall: '#c89a68', roof: '#8a5a38', sign: '#e06040', svc: ['meal', 'shop', 'poker', 'blackjack', 'billiards', 'darts', 'arm', 'rumor', 'guards', 'rob'], shop: 'saloon' },
  // Saint Clement'in iki katlı seçkin yapıları (dünya sürümü 5): satılık malikane ve üyelere açık özel kulüp
  mansion:  { n: 'Malikane', w: 14, h: 10, wall: '#d8d0c0', roof: '#3a3a44', svc: [], tall: 1 },
  club:     { n: 'Kulüp', w: 14, h: 10, wall: '#4a2e26', roof: '#2a2a30', sign: '#c8a040', svc: ['shop', 'poker'], shop: 'club', tall: 1 },
};

/* İş türleri */
const JOBS = {
  mine:   { n: 'Madende Çalış', hours: 5, pay: [1.6, 2.8], energy: 28, hunger: 18, thirst: 20, skill: 'strength', xp: 20, bonus: [['iron_ore', 0.5], ['silver_ore', 0.25]], desc: 'Kazma sallayarak cevher çıkar.' },
  lumber: { n: 'Kereste Kes', hours: 4, pay: [1.3, 2.2], energy: 24, hunger: 15, thirst: 15, skill: 'strength', xp: 18, desc: 'Tomrukları testere ile biç.' },
  rail:   { n: 'Ray Döşe', hours: 4, pay: [1.4, 2.4], energy: 24, hunger: 15, thirst: 17, skill: 'strength', xp: 18, desc: 'Travers diz, ray çek, çivi çak.' },
  docks:  { n: 'Limanda Yük Taşı', hours: 4, pay: [1.3, 2.4], energy: 22, hunger: 14, thirst: 16, skill: 'strength', xp: 16, desc: 'Gemilerden sandık indir.' },
  brewery:{ n: 'İmalathanede Çalış', hours: 4, pay: [1.2, 2.0], energy: 18, hunger: 12, thirst: 18, skill: 'strength', xp: 14, bonus: [['beer', 0.5]], desc: 'Arpa çuvalları taşı, fıçıları doldur.' },
  mill:   { n: 'Değirmende Çalış', hours: 4, pay: [1.0, 1.7], energy: 18, hunger: 14, thirst: 14, skill: 'strength', xp: 14, bonus: [['bread', 0.5]], desc: 'Tahıl çuvallarını taşı, taşları çevir.' },
  factory:{ n: 'Fabrikada Çalış', hours: 5, pay: [1.7, 2.7], energy: 26, hunger: 16, thirst: 20, skill: 'strength', xp: 20, bonus: [['iron_ore', 0.2]], desc: 'Demiri ocağa ver, çekicin altına koy, namluyu tornaya bağla.' },
  ranch:  { n: 'Çiftlikte Çalış', hours: 4, pay: [1.0, 1.8], energy: 18, hunger: 14, thirst: 16, skill: 'survival', xp: 16, bonus: [['corn', 0.6], ['apple', 0.4]], desc: 'Saman balyala, hayvanları besle.' },
};

/* Dükkan stokları ve alım oranları */
const SHOPS = {
  general: { n: 'Genel Mağaza', sell: ['beans', 'bread', 'milk', 'candy', 'soap_bar', 'jerky', 'peaches', 'corn', 'coffee', 'chocolate', 'health_cure', 'stamina_tonic', 'bandage', 'tobacco', 'cigarette', 'canteen', 'bedroll', 'fishing_rod', 'bait', 'gold_pan', 'pickaxe', 'axe', 'shovel', 'lantern', 'matches', 'torch', 'lighter', 'gascan', 'hay', 'horse_brush', 'horse_tonic', 'region_map', 'wildflower', 'harmonica', 'mask_bandana', 'mask_black', 'mask_blue', 'shirt_plaid', 'pants_jean', 'sarsaparilla', 'liniment', 'binoculars', 'stakes'],
             ammo: ['pistol', 'repeater'], buy: { food: 0.5, herb: 0.6, valuable: 0.5, animal: 0.35, collect: 0.5, tool: 0.4, clothing: 0.4, horse: 0.4 } },
  gas:     { n: 'Benzin İstasyonu', sell: ['gascan', 'matches', 'cigarette', 'coffee', 'lemonade', 'chocolate', 'candy', 'peaches', 'region_map'], buy: { food: 0.35, valuable: 0.35 } },
  // zengin şehrin pazarı: seçkin mallar, fiyatlar %25 yüksek; yiyecek ve otu iyi fiyata alır
  market:  { n: 'Pazar', mul: 1.25, sell: ['oysters', 'cheese', 'pastry', 'pie', 'milk', 'lemonade', 'fine_coffee', 'champagne', 'cigar', 'perfume', 'chocolate', 'apple'], buy: { food: 0.75, herb: 0.85, collect: 0.6 } },
  saloon:  { n: 'Bar', sell: ['beer', 'whiskey', 'lemonade', 'stew', 'coffee', 'cigarette', 'matches', 'bread', 'sarsaparilla'], buy: {} },
  club:    { n: 'Kulüp Barı', mul: 1.3, sell: ['cognac', 'cigar', 'champagne', 'fine_coffee', 'oysters', 'cheese', 'pastry'], buy: {} },
  doctor:  { n: 'Doktor', sell: ['health_cure', 'bandage', 'antidote', 'snake_oil', 'stamina_tonic', 'herbal_tonic', 'quinine', 'laudanum', 'liniment', 'smelling_salts'], buy: { herb: 1.0, med: 0.5 } },
  gunsmith:{ n: 'Silahçı', weapons: ['knife', 'lasso', 'cattleman', 'schofield', 'repeater', 'winchester', 'rifle', 'shotgun', 'bow'], ammo: ['pistol', 'repeater', 'rifle', 'shotgun', 'arrow'], sell: ['dynamite', 'binoculars'], buy: {} },
  armsworks:{ n: 'Fabrika Satışı', mul: 0.92, weapons: ['cattleman', 'schofield', 'repeater', 'winchester', 'rifle', 'shotgun'], ammo: ['pistol', 'repeater', 'rifle', 'shotgun'], sell: [], buy: {} },   // js/factory.js
  sutler: { n: 'Levazım', mul: 0.9, sell: ['jerky', 'beans', 'coffee', 'bread', 'bandage', 'canteen', 'bedroll', 'tobacco', 'cigarette', 'binoculars', 'horse_tonic'], ammo: ['pistol', 'repeater', 'rifle', 'shotgun'], buy: {} },   // kalenin levazımı (js/compound.js)
  butcher: { n: 'Kasap', sell: ['cooked_game', 'cooked_big', 'sausage', 'bacon', 'salted_fish', 'jerky', 'raw_game', 'bait'], buy: { animal: 1.0, food: 0.7 } },
  tailor:  { n: 'Terzi', sell: ['coat_duster', 'coat_sheep', 'coat_fur', 'coat_poncho', 'coat_linen', 'coat_frock', 'coat_denim', 'coat_cavalry', 'coat_fringe', 'coat_mack', 'coat_serape', 'coat_vest', 'coat_brocade', 'shirt_white', 'shirt_plaid', 'shirt_stripe', 'shirt_black', 'shirt_dot', 'shirt_floral', 'pants_jean', 'pants_pin', 'pants_buck', 'pants_susp', 'pants_chaps', 'pants_overall', 'skirt_plain', 'skirt_check', 'tie_bow', 'tie_string', 'neck_red', 'neck_gold', 'hat_cowboy', 'hat_bowler', 'hat_flat', 'hat_wide', 'hat_boss', 'hat_gambler', 'hat_slouch', 'hat_sombrero', 'hat_straw', 'hat_top', 'hat_fur', 'hat_bonnet', 'hat_floral', 'mask_bandana', 'mask_blue', 'mask_green', 'mask_stripe', 'mask_silk', 'mask_wool'], buy: { clothing: 0.5 } },
  fence:   { n: 'Kaçakçı', sell: ['dynamite', 'molotov', 'lighter', 'snake_oil', 'whiskey', 'tobacco', 'mask_bandana', 'mask_black', 'mask_skull', 'mask_sack', 'mask_stitch', 'mask_hood', 'lockpick', 'laudanum'], buy: { valuable: 1.0, collect: 0.9, clothing: 0.6 } },
  nomad_traders: { n: 'Kervan', sell: ['coffee', 'tobacco', 'snake_oil', 'bandage', 'harmonica', 'lantern', 'matches', 'mask_bandana', 'mask_sand', 'coat_serape', 'canteen', 'bedroll', 'chocolate', 'whiskey', 'quinine', 'binoculars'], buy: { animal: 0.7, valuable: 0.75, collect: 1.1, herb: 0.6 } },
  nomad_drovers: { n: 'Sığırtmaçlar', sell: ['cooked_big', 'jerky', 'coffee', 'beans', 'hay', 'horse_tonic', 'horse_brush'], buy: { food: 0.6, animal: 0.6 } },
  nomad_prospectors: { n: 'Arayıcılar', sell: ['gold_pan', 'pickaxe', 'shovel', 'lantern', 'matches', 'torch', 'coffee', 'beans', 'dynamite', 'binoculars'], buy: { valuable: 0.95 } },
  nomad_trappers: { n: 'Kürkçüler', sell: ['bait', 'jerky', 'coat_fur', 'coat_sheep', 'coat_fringe', 'mask_wool', 'stamina_tonic', 'bandage', 'liniment'], buy: { animal: 1.05, herb: 0.7 } },
  stable:  { n: 'Ahır', sell: ['hay', 'horseshoe', 'horse_brush', 'horse_reviver', 'horse_tonic', 'gascan'], buy: { horse: 0.5 } },
  mine:    { n: 'Maden Deposu', sell: ['pickaxe', 'gold_pan', 'lantern', 'torch', 'matches', 'coffee', 'beans'], buy: { valuable: 0.85 } },
  docks:   { n: 'Liman Tüccarı', sell: ['fishing_rod', 'bait', 'salted_fish', 'whiskey', 'peaches', 'beans'], buy: { food: 0.8, animal: 0.6 } },
  trapper: { n: 'Tuzakçı', sell: ['coat_fur', 'coat_sheep', 'jerky', 'bait'], ammo: ['arrow'], buy: { animal: 1.15, food: 0.6 } },
  hermit:  { n: 'Münzevi', sell: ['herbal_tonic', 'snake_oil', 'antidote', 'mushroom', 'treasure_map', 'quinine'], buy: { herb: 1.2, collect: 1.0 } },
  fairPie: { n: 'Turtacı', sell: ['pie', 'bun', 'pastry', 'corn'], buy: {} },
  fairDeli: { n: 'Kavanozcu', sell: ['peaches', 'apple', 'corn', 'jerky'], buy: {} },
  fairToy: { n: 'Şekerci', sell: ['candy', 'chocolate', 'apple'], buy: {} },
  fairCup: { n: 'Kahveci', sell: ['coffee', 'lemonade', 'beer', 'sarsaparilla'], buy: {} },
  bakery:  { n: 'Fırın', sell: ['bread', 'bun', 'pie', 'chocolate', 'coffee', 'corn'], buy: { food: 0.5 } },
  smith:   { n: 'Demirci', sell: ['horseshoe', 'pickaxe', 'axe', 'shovel', 'lantern', 'gold_pan', 'horse_brush'], weapons: ['knife'], buy: { valuable: 0.6, tool: 0.6 } },
  pharmacy:{ n: 'Eczane', sell: ['health_cure', 'bandage', 'antidote', 'stamina_tonic', 'herbal_tonic', 'snake_oil', 'tobacco', 'quinine', 'laudanum', 'liniment', 'smelling_salts', 'sarsaparilla', 'soap_bar'], buy: { herb: 1.1, med: 0.55 } },
  brewery: { n: 'İmalathane', sell: ['beer', 'whiskey'], buy: { food: 0.5 } },
  mill:    { n: 'Değirmen', sell: ['bread', 'corn', 'hay'], buy: { food: 0.6 } },
  warehouse:{ n: 'Toptancı', sell: ['beans', 'coffee', 'corn', 'tobacco', 'hay', 'whiskey', 'lantern', 'canteen', 'stakes'], ammo: ['pistol', 'repeater', 'rifle'], buy: { food: 0.45, animal: 0.45, valuable: 0.6, tool: 0.45 } },
  peddler: { n: 'Seyyar Satıcı', sell: ['snake_oil', 'chocolate', 'whiskey', 'bandage', 'gold_ring', 'necklace', 'matches', 'lighter', 'cig_card', 'liniment', 'sarsaparilla', 'lockpick'], ammo: ['pistol'], buy: { valuable: 0.7, collect: 0.8, animal: 0.5 } },
};
// değerli ya da koleksiyon alan dükkân kişisel eşyayı da alır, hangisine çok veriyorsa o orandan
for (const S of Object.values(SHOPS)) { const q = Math.max(S.buy && S.buy.valuable || 0, S.buy && S.buy.collect || 0); if (q) S.buy.trinket = q; }
/* Herhangi bir dükkanda satılan eşyalar (satış fiyatı sınırı için) */
const PURCHASABLE = new Set(Object.values(SHOPS).flatMap(S => S.sell || []));
/* Hizmet ücretleri ($): ürün değildir ama genel fiyat düzeyini izler. Otel odası kasabanın fiyat çarpanıyla çarpılır;
   biletler uzaklığa göre (tren en az trainMin, posta arabası en az stageMin; her piksel için trainPx / stagePx). */
const SVC = { room: 1, bath: 0.5, heal: 2, horsecare: 0.5, barber: 0.3, rumor: 0.1, tales: 0.5, fetchWagon: 1, trainMin: 0.5, trainPx: 1 / 5000, stageMin: 0.8, stagePx: 1 / 3600 };

/* ---- Önemli yerler ---- */
const LANDMARKS = [
  { id: 'crater',   n: 'Göktaşı Krateri',          type: 'crater',     near: [0.33, 0.9],  bio: ['DESERT', 'REDROCK', 'DRY'], desc: 'Gökten düşen bir ateş topunun izi.' },
  { id: 'sequoia',  n: 'Yaşlı Dev',                type: 'sequoia',    near: [0.74, 0.26], bio: ['FOREST'], desc: 'Bin yıllık dev bir sekoya.' },
  { id: 'mission',  n: 'San Lucia Misyon Harabesi', type: 'ruins',     near: [0.13, 0.68], bio: ['DESERT', 'DRY', 'REDROCK'], desc: 'İspanyol rahiplerin terk ettiği misyon.' },
  { id: 'ghost',    n: 'Hollow Rock',              type: 'ghost',      near: [0.4, 0.84],  bio: ['DESERT', 'DRY', 'REDROCK'], desc: 'Salgından sonra terk edilmiş hayalet kasaba.' },
  { id: 'oldmine',  n: 'Terk Edilmiş Maden',       type: 'mine',       near: [0.3, 0.38],  bio: ['ROCK', 'DRY', 'GRASS'], desc: 'Çökmüş galerileriyle eski bir gümüş madeni.' },
  { id: 'hotspring',n: 'Sıcak Kaynaklar',          type: 'hotspring',  near: [0.4, 0.1],   bio: ['SNOW', 'ROCK', 'FOREST'], desc: 'Karların ortasında buharı tüten şifalı sular.' },
  { id: 'dino',     n: 'Kemik Vadisi',             type: 'dino',       near: [0.1, 0.9],   bio: ['REDROCK', 'DESERT'], desc: 'Devasa kemiklerin gömülü olduğu vadi.' },
  { id: 'hanging',  n: 'Darağacı Tepesi',          type: 'hanging',    near: [0.44, 0.33], bio: ['DRY', 'GRASS'], desc: 'Kanunun sert yüzü.' },
  { id: 'wreck',    n: 'Devrilmiş Posta Arabası',  type: 'wreck',      near: [0.62, 0.52], bio: ['GRASS', 'DRY', 'FOREST'], desc: 'Soyulmuş ve terk edilmiş.' },
  { id: 'lighthouse',n: 'Gull Point Feneri',        type: 'lighthouse', near: [0.92, 0.3],  coast: 1, desc: 'Doğu kıyısını gözleyen yalnız fener.' },
  { id: 'hermit',   n: 'Münzevinin Kulübesi',      type: 'hermit',     near: [0.5, 0.12],  bio: ['FOREST', 'SNOW'], desc: 'Tuhaf bir yaşlı adam burada tek başına yaşıyor.' },
  { id: 'trapper',  n: 'Tuzakçı Kulübesi',         type: 'trapper',    near: [0.8, 0.2],   bio: ['FOREST', 'GRASS'], desc: 'Kürk ticareti yapan bir tuzakçı.' },
  { id: 'battle',   n: 'Eski Savaş Alanı',         type: 'battlefield',near: [0.66, 0.63], bio: ['GRASS', 'DRY', 'FOREST'], desc: 'İç Savaş\'ın unutulmuş mezarları.' },
  { id: 'fortruin', n: 'Yıkık Sterling Kalesi',     type: 'fortruin',   near: [0.07, 0.46], bio: ['DRY', 'ROCK', 'GRASS', 'DESERT'], desc: 'Terk edilmiş eski bir süvari kalesi.' },
  { id: 'windmill', n: 'Yalnız Değirmen',          type: 'windmill',   near: [0.58, 0.3],  bio: ['GRASS', 'DRY'], desc: 'Rüzgarla gıcırdayan terk edilmiş değirmen.' },
  { id: 'oasis',    n: 'Serap Vahası',             type: 'oasis',      near: [0.17, 0.6],  bio: ['DESERT', 'DRY'], desc: 'Çölün ortasında berrak bir su gözü.' },
  { id: 'look1',    n: 'Kartal Tepesi',            type: 'lookout',    near: [0.3, 0.28],  bio: ['ROCK', 'GRASS', 'DRY', 'FOREST'], desc: 'Buradan bütün ova görünüyor.' },
  { id: 'look2',    n: 'Gün Batımı Kayalığı',      type: 'lookout',    near: [0.45, 0.72], bio: ['DRY', 'DESERT', 'REDROCK', 'GRASS'], desc: 'Çölün en güzel manzarası.' },
  { id: 'look3',    n: 'Sisli Zirve',              type: 'lookout',    near: [0.78, 0.08], bio: ['FOREST', 'SNOW', 'ROCK'], desc: 'Kuzey ormanlarının tepesi.' },
  { id: 'look4',    n: 'Timsah Gözü',              type: 'lookout',    near: [0.64, 0.9],  bio: ['SWAMP', 'GRASS', 'FOREST'], desc: 'Bataklığın üzerinde yükselen bir tepe.' },
  { id: 'cave',     n: 'Ayı İni',                  type: 'cave',       near: [0.56, 0.2],  bio: ['FOREST', 'ROCK'], desc: 'Kemiklerle dolu karanlık bir mağara ağzı.' },
  { id: 'witch',    n: 'Cadının Kulübesi',         type: 'hermit',     near: [0.84, 0.9],  bio: ['SWAMP', 'FOREST', 'GRASS'], desc: 'Bataklığın derinliklerinde bir şifacı yaşar.' },
  { id: 'graves',   n: 'Unutulmuş Mezarlık',       type: 'graveyard',  near: [0.7, 0.4],   bio: ['GRASS', 'FOREST', 'DRY'], desc: 'Adı sanı silinmiş mezarlar.' },
  { id: 'ship',     n: 'Karaya Oturmuş Gemi',      type: 'shipwreck',  near: [0.92, 0.72], coast: 1, desc: 'Fırtınada karaya vurmuş bir ticaret gemisi.' },
  { id: 'totemrock',n: 'Kızıl Kemer',              type: 'arch',       near: [0.3, 0.7],   bio: ['REDROCK', 'DESERT', 'DRY'], desc: 'Rüzgarın oyduğu dev bir taş kemer.' },
];
/* Göçebe kamplar: 5-10 yılda bir başka yere göç ederler */
const NOMADS = [
  { kind: 'traders', n: 'Gezgin Tüccar Kervanı', bio: ['GRASS', 'DRY'], shop: 'nomad_traders', desc: 'Batıyı dolaşan bir tüccar kervanı. Her şeyden biraz satarlar.' },
  { kind: 'drovers', n: 'Sığırtmaç Kampı', bio: ['GRASS', 'DRY'], shop: 'nomad_drovers', desc: 'Sürülerini kuzeydeki pazarlara süren kovboylar.' },
  { kind: 'prospectors', n: 'Altın Arayıcıları', bio: ['ROCK', 'FOREST', 'DRY', 'SNOW'], shop: 'nomad_prospectors', desc: 'Şanslarını dere yataklarında arayan maden arayıcıları.' },
  { kind: 'traders', n: 'Seyyar Kumpanya', bio: ['DRY', 'DESERT', 'GRASS'], shop: 'nomad_traders', desc: 'Kasaba kasaba dolaşan oyuncular, çalgıcılar ve şarlatanlar.' },
  { kind: 'trappers', n: 'Kürkçü Kampı', bio: ['FOREST', 'SNOW', 'SWAMP'], shop: 'nomad_trappers', desc: 'Ormanlarda tuzak kuran avcılar. Post alır, malzeme satarlar.' },
];
const CAMPS = [
  { n: 'Kızıl Çakallar Kampı', near: [0.3, 0.68] },
  { n: 'O\'Malley Çetesi', near: [0.6, 0.25] },
  { n: 'Kaçakçı Sığınağı', near: [0.8, 0.76] },
  { n: 'Kanyon Haydutları', near: [0.18, 0.86] },
  { n: 'Dağ Adamları', near: [0.16, 0.36] },
  { n: 'Lemon Çetesi', near: [0.46, 0.5] },
  { n: 'Sınır Kurtları', near: [0.14, 0.76] },
  { n: 'Demiryolu Soyguncuları', near: [0.78, 0.36] },
  { n: 'Tuz Kaçakçıları', near: [0.84, 0.12] },
];
const FARMS = [
  { n: 'Miller Çiftliği', near: [0.47, 0.44] },
  { n: 'Hayes Ranch', near: [0.58, 0.47] },
  { n: 'Bright Çiftliği', near: [0.44, 0.62] },
  { n: 'Carver Ranch', near: [0.72, 0.5] },
  { n: 'Dawson Çiftliği', near: [0.62, 0.62] },
  { n: 'Ölü Adam Çiftliği', near: [0.33, 0.48] },
  { n: 'Whitaker Ranch', near: [0.7, 0.3] },
  { n: 'Longhorn Otlakları', near: [0.66, 0.54] },
  { n: 'Buğday Çiftliği', near: [0.36, 0.24] },
  { n: 'Sınır Ranch\'ı', near: [0.16, 0.8] },
  { n: 'Kıyı Çiftliği', near: [0.8, 0.26] },
];
const PROPERTIES = [
  { id: 'shack',  n: 'Bataklık Barakası', p: 45, near: [0.68, 0.78], perks: 'Ucuz bir sığınak. Uyku ve kayıt.', income: 0 },
  { id: 'cabin',  n: 'Göl Kıyısı Kulübe', p: 160, near: [0.6, 0.2], perks: 'Ormanın içinde huzurlu bir kulübe.', income: 0 },
  { id: 'ranch',  n: 'Harlow Çiftliği', p: 1000, near: [0.5, 0.47], perks: 'Günlük $2.50 gelir getiren küçük bir çiftlik.', income: 2.5 },
  { id: 'estate', n: 'Clement Konağı', p: 1800, near: [0.82, 0.52], perks: 'Lüks konak. Günlük $4 kira geliri.', income: 4 },
];

/* ---- Saint Clement malikanesi, hizmetçiler, özel kulüp ve özel arabacı (estate.js) ----
   Hizmetçilerin ve arabacının günlük ücreti önce bankadan, yetmezse cüzdandan ödenir; iki gün ödenmezse işi bırakırlar. */
const MANSION_PRICE = 3500;
const SERVANTS = {
  cook:   { n: 'Aşçı', wage: 0.6, d: 'Her sabah sıcak bir kahvaltı hazırlar: karnın doyar, içini ısıtır, güne dinç başlarsın.' },
  groom:  { n: 'Seyis', wage: 0.45, d: 'Atın malikanenin önündeyken tımarlanır, beslenir ve dinlenir; hep tımarlı ve dinç olur.' },
  butler: { n: 'Uşak', wage: 0.75, d: 'Seni kapıda karşılar; postları, değerli eşyaları ve koleksiyonu sandığa kaldırıp düzenler, faytonunu kapıya getirtir.' },
};
const CLUB_FEE = 250;
const CARRIAGE_PRICE = 400, CARRIAGE_WAGE = 0.75, CARRIAGE_SPD = 120;   // fayton: px/sn (gerçek zaman)

/* İnşa kademeleri: oyuncunun kendi kurduğu ev ve işletmenin tasarımı ve fiyatı (k: türün fiyatına çarpan). Kademe işlevi
   değiştirmez; eşya çeşidi, süs, döşeme, duvar ve dış cephe değişir. Satın alınan hazır yapılarda yoktur. */
const BUILD_TIERS = {
  eco: { n: 'Ekonomik', k: 0.75, d: 'Sade ve ucuz: boyasız, yıpranmış tahta; yalnızca gerekli eşyalar, sandık ve fıçılarla idare.' },
  std: { n: 'Normal', k: 1, d: 'Düzgün ve kullanışlı: işin gerektirdiği her şey yerli yerinde; olağan tahta cephe.' },
  adv: { n: 'Gelişmiş', k: 1.4, d: 'Rahat ve bakımlı: daha iyi döşeme ve duvar, halılar, süslü eşyalar; boyalı, beyaz pervazlı cephe.' },
  lux: { n: 'Lüks', k: 2, d: 'Gösterişli: en iyi döşeme ve duvar kaplaması, işlemeli halılar, palmiye ve lamba gibi süsler; çoğu yapıda tuğla ya da taş cephe.' },
};
const TIER_KEYS = ['eco', 'std', 'adv', 'lux'];
/* ---- Kendi yapın (homestead.js) ----
   Kasabalardan uzakta, uygun boş araziye; tapulu ya da kaçak. Yalnızca konaklama yapıları.
   Ekler (ahır, kuyu, bostan) yalnızca biten bir yapının yanına kurulur. p fiyat ($), days inşaat günü. */
const HOME_TYPES = {
  hs_shack: { p: 30, days: 3, d: 'Tek odalı tahta baraka. Yatak ve sandık.' },
  hs_cabin: { p: 80, days: 5, d: 'Sağlam kütük kulübe. Yatak, sandık ve yemek pişirebileceğin bir ocak.' },
  hs_house: { p: 200, days: 8, d: 'Geniş çiftlik evi. İki yatak, ocak, sandık ve sıcak banyo için küvet.' },
};
const HOME_ADDONS = {
  stable: { n: 'Ahır', p: 25, days: 2, d: 'Atın yemliğin başında dinlenir, sağlığı ve dayanıklılığı dolar.' },
  well:   { n: 'Kuyu', p: 15, days: 1, d: 'Temiz su: iç, matarayı doldur, yüzünü yıka.' },
  garden: { n: 'Bostan', p: 10, days: 1, d: 'Mısır yetişir; birkaç günde bir hasat edersin.' },
};
// HOME_FINE: ihbar edilen kaçak yapıyı tapuya bağlarken tapuya ek ödenen ceza (ürün değil; ürün fiyatlarıyla değişmez)
const HOME_FW = 18, HOME_FH = 11, DEED_PRICE = 50, HOME_FINE = 25;
/* ---- Evi düzenleme (homestead.js) ----
   Biten yapının içi dünyada, gerçek görünümüyle döşenir: eşya anında yerine konur. HOME_FURN anahtarı iç plan harfidir
   (INT_KEY, js/world.js); c: bölüm, p: fiyat ($), d: kısa not. İki karoluk eşya: yatak (ayakucu altında), bilardo masası
   (sağında). Kaldırılan eşya evin deposuna gider: oradan bedava yeniden konur ya da yarı fiyatına satılır.
   HOME_RUGS: halılar (w x h karo, k: desen; IntDeco.rugAt ile aynı), rengi RUG_COLS'tan seçilir. */
const HOME_FURN_CATS = [
  { id: 'sleep', n: 'Yatak Odası' }, { id: 'kitchen', n: 'Mutfak' }, { id: 'sit', n: 'Oturma' }, { id: 'decor', n: 'Süs' }, { id: 'rug', n: 'Halılar' },
  { id: 'build', n: 'Yapı' },
];
const HOME_FURN = {
  B: { n: 'Yatak', c: 'sleep', p: 3, d: 'Uyur, oyunu kaydedersin. Evde en az bir yatak kalmalı.' },
  H: { n: 'Sandık', c: 'sleep', p: 1.5, d: 'Eşya sandığın: her sandıktan aynı depoya ulaşırsın.' },
  d: { n: 'Gardırop', c: 'sleep', p: 3.5 },
  E: { n: 'Konsol', c: 'sleep', p: 2.5 },
  i: { n: 'Dolap', c: 'sleep', p: 2 },
  k: { n: 'Kitaplık', c: 'sleep', p: 3 },
  s: { n: 'Raf', c: 'sleep', p: 0.9 },
  x: { n: 'Tahta Kasa', c: 'sleep', p: 0.3 },
  b: { n: 'Fıçı', c: 'sleep', p: 0.5 },
  n: { n: 'Çuvallar', c: 'sleep', p: 0.4 },
  S: { n: 'Ocak', c: 'kitchen', p: 5, d: 'Yemek pişirirsin; kış gecelerinde de ısıtır.' },
  U: { n: 'Küvet', c: 'kitchen', p: 6, d: 'Sıcak banyo: tertemiz olur, uzun süre ısınırsın.' },
  j: { n: 'Lavabo', c: 'kitchen', p: 1.75 },
  T: { n: 'Masa', c: 'sit', p: 1.5, d: 'Yanlarındaki boş karolarda sandalyeleri olur.' },
  c: { n: 'Sandalye', c: 'sit', p: 0.75 },
  '1': { n: 'Tabure', c: 'sit', p: 0.5 },
  o: { n: 'Kanepe', c: 'sit', p: 3, d: 'Yan yana konan kanepeler birleşir.' },
  a: { n: 'Koltuk', c: 'sit', p: 2 },
  F: { n: 'Şömine', c: 'decor', p: 8, d: 'Odayı ısıtır, geceleri titrek bir ışık verir.' },
  p: { n: 'Piyano', c: 'decor', p: 25, d: 'Çalabilirsin.' },
  q: { n: 'Ayaklı Saat', c: 'decor', p: 6 },
  Q: { n: 'Ayaklı Lamba', c: 'decor', p: 1.5 },
  g: { n: 'Saksı Çiçeği', c: 'decor', p: 0.4 },
  G: { n: 'Palmiye', c: 'decor', p: 1.25 },
  h: { n: 'Askılık', c: 'decor', p: 0.6 },
  u: { n: 'Büst', c: 'decor', p: 4 },
  l: { n: 'Bilardo Masası', c: 'decor', p: 30, d: 'İki karo genişliğinde.' },
};
const HOME_RUGS = {
  R1: { n: 'Paspas', k: 'p', w: 1, h: 1, p: 0.4 },
  R2: { n: 'Yolluk', k: 'r', w: 3, h: 1, p: 1 },
  R3: { n: 'Desenli Halı', k: 'p', w: 2, h: 2, p: 1.5 },
  R4: { n: 'Geometrik Halı', k: 'g', w: 3, h: 2, p: 2 },
  R5: { n: 'İşlemeli Halı', k: 'o', w: 3, h: 2, p: 3.5 },
  R6: { n: 'Büyük İşlemeli Halı', k: 'o', w: 4, h: 3, p: 6 },
};
const RUG_COLS = ['#6a3a2a', '#5a1a24', '#1e3a4a', '#2e4a3e', '#5a3a24', '#3a2a4a', '#7a5a2a'];
/* Yapı işleri (bölmeler): karo kenarına örülür, ustalar hrs saatte bitirir (yanında çalışırsan hızlanır). Kapı: duvarsız
   kasalı geçit, açık kanadıyla. Yıkmak hemen olur, para geri gelmez; bitmemiş işten vazgeçilirse para geri verilir. */
const HOME_BUILD = {
  Y1: { n: 'Bölme Duvar', p: 1.2, hrs: 1, d: 'Karonun kenarına örülür; odaları ayırır.' },
  Y2: { n: 'Kapı', p: 2.5, hrs: 1.5, d: 'İki oda arasında kasalı, kanatlı geçit.' },
};
/* ---- Evin dışı ve boyutu (homestead.js; çizim js/scene3d.js, js/sprites.js, js/hybrid.js) ----
   Oyuncu evinin boyutunu (1 karo = 1 m), iç döşemesini (kademe), cephe malzemesini ve rengini, çatısını ve rengini,
   pervazını ve verandasını seçer. Fiyat metrekareyle: p dolar/m², hrs ustaların m² başına saati. Taban yeni alanın,
   iç döşeme tabanın, cephe duvar alanının (çevre × HOME_WALL_M), çatı çatı alanının m²'si üstünden; aynı malzemede
   yalnız renk değişirse boya işidir. Veranda ön cephenin metresi başına. Yeni yapının günü ustaların saatinden. */
const HOME_SIZE = { w0: 5, w1: 12, h0: 5, h1: 8 };
const HOME_WALL_M = 2.4;
const HOME_FRAME = { p: 0.9, hrs: 2.4 };     // taban ve iskelet (yeni alan)
const HOME_SHRINK = { p: 0.2, hrs: 0.6 };    // küçültme: sökülen alan
const HOME_PAINT = { p: 0.06, hrs: 0.04 };   // boya: rengi değişen yüzey
const HOME_TRIM = { p: 0.02, hrs: 0.02 };    // pervaz boyası: cephe alanı başına
const HOME_FINISH = {   // iç döşeme: kademe (BUILD_TIERS) başına taban m² fiyatı
  eco: { p: 0.1, hrs: 0.05 }, std: { p: 0.3, hrs: 0.1 }, adv: { p: 0.7, hrs: 0.15 }, lux: { p: 1.4, hrs: 0.2 },
};
const HOME_FACADES = {
  plank: { n: 'Ham Tahta', p: 0.2, hrs: 0.1, d: 'Boyasız dikey kalas: ucuz ve çabuk çakılır.', cols: ['#a8906a', '#8a6a48', '#7a5a3a', '#6a5038', '#8a7a66', '#7c7064'] },
  paint: { n: 'Boyalı Tahta', p: 0.4, hrs: 0.14, d: 'Bindirme tahta, boyalı: kasaba evlerinin cephesi.', cols: ['#e0d8c8', '#d8ccb0', '#c8b078', '#a8b4a0', '#9aa8b8', '#b8a0a0', '#8a3e2e', '#4a5a4a'] },
  log: { n: 'Kütük', p: 0.35, hrs: 0.2, d: 'Yontulmuş kütük: sağlam ve sıcak tutar.', cols: ['#6a4a2a', '#7a5434', '#8a6a44', '#5a3e28'] },
  adobe: { n: 'Kerpiç', p: 0.35, hrs: 0.18, d: 'Sıvalı kerpiç: sıcakta serin kalır.', cols: ['#c8a878', '#b8906a', '#d8c4a0', '#a87a58', '#e0d4bc'] },
  brick: { n: 'Tuğla', p: 1, hrs: 0.3, d: 'Pişmiş tuğla: kalıcı ve gösterişli.', cols: ['#8a3e2e', '#7a4a34', '#964a36', '#6e3a2c', '#a8604a'] },
  stone: { n: 'Taş', p: 1.3, hrs: 0.4, d: 'Kesme taş: en sağlamı, en pahalısı.', cols: ['#a89a86', '#8a8478', '#6a645c', '#b8a888', '#c8c0b0'] },
};
const HOME_ROOFS = {
  shingle: { n: 'Ahşap Padavra', p: 0.25, hrs: 0.08, d: 'Yarılmış ince tahta: ucuz ve hafif.', cols: ['#5a3a2a', '#4a3424', '#6a4a32', '#3a2a1a', '#4a4440'] },
  tin: { n: 'Teneke', p: 0.45, hrs: 0.06, d: 'Oluklu teneke: çabuk kaplanır, yağmuru tutmaz.', cols: ['#7a8288', '#5a646a', '#8a3a2e', '#3e4a52', '#4a5a3a'] },
  tile: { n: 'Kiremit', p: 0.8, hrs: 0.12, d: 'Pişmiş toprak kiremit: serin ve uzun ömürlü.', cols: ['#9a4a2e', '#8a3a24', '#a85a34', '#7a3a2a', '#6a2e24'] },
  slate: { n: 'Arduvaz', p: 1.1, hrs: 0.15, d: 'Yarılmış taş levha: ağır, pahalı, ömürlük.', cols: ['#2e343c', '#3a3e48', '#26292e', '#464a54'] },
};
const HOME_TRIMS = ['#ece6d8', '#d8c8a0', '#2e4a3a', '#5a1e1a', '#2a2a2e', '#6a4a2e'];   // pervaz: beyaz, krem, yeşil, bordo, siyah, ahşap
const HOME_PORCHES = [
  { n: 'Yok', p: 0, hrs: 0.2 },
  { n: 'Saçak', p: 0.5, hrs: 0.4 },
  { n: 'Veranda', p: 1.4, hrs: 0.8 },
];

/* ---- İşletmeler ----
   GOODS: toptan mal türleri. src: [bina tipi, fiyat çarpanı]; ilki asıl üretici (kendi zincirin olursa ucuz).
   BIZ: sahip olunabilen işletmeler. tier büyüklük, p fiyat. Ürünleri, malları ve müşterisi: js/bizdata.js (PRODS, BIZ_T). */
const GOODS = {
  dry:   { n: 'Erzak Sandığı', p: 4.25, look: 'crate', src: [['warehouse', 1], ['docks', 1.05], ['general', 1.5]] },
  drink: { n: 'İçki Fıçısı', p: 5, look: 'barrel', src: [['brewery', 1], ['warehouse', 1.15], ['saloon', 1.5]] },
  flour: { n: 'Un Çuvalı', p: 2.3, look: 'sack', src: [['mill', 1], ['warehouse', 1.2]] },
  grain: { n: 'Arpa Çuvalı', p: 2.75, look: 'sack', src: [['mill', 1], ['ranch', 1.1], ['warehouse', 1.2]] },
  feed:  { n: 'Yem Çuvalı', p: 2, look: 'sack', src: [['mill', 1], ['ranch', 1.1], ['warehouse', 1.2], ['stable', 1.5]] },
  meat:  { n: 'Et Sandığı', p: 3.5, look: 'crate', src: [['ranch', 1], ['butcher', 1.4]] },
  cloth: { n: 'Kumaş Balyası', p: 4, look: 'bale', src: [['warehouse', 1], ['docks', 1.05], ['general', 1.5]] },
  iron:  { n: 'Demir Sandığı', p: 4.75, look: 'crate', src: [['mine', 1], ['warehouse', 1.15], ['smith', 1.5]] },
  meds:  { n: 'İlaç Sandığı', p: 5.75, look: 'crate', src: [['warehouse', 1], ['doctor', 1.5]] },
  // işletmelerin ham maddeleri ve ürettikleri toptan mallar (js/bizdata.js tarifleri); c: çuval, balya ya da sandığın rengi
  wheat: { n: 'Buğday Çuvalı', p: 1.2, look: 'sack', c: '#d8b860', src: [['ranch', 1], ['warehouse', 1.15]] },
  veg:   { n: 'Sebze Kasası', p: 1.8, look: 'basket', c: '#5f8a3a', src: [['ranch', 1], ['market', 1.1], ['warehouse', 1.2]] },
  milk:  { n: 'Süt Güğümü', p: 1.6, look: 'churn', c: '#b8bec2', src: [['ranch', 1], ['market', 1.15]] },
  fish:  { n: 'Balık Fıçısı', p: 2.6, look: 'barrel', c: '#5a7a8a', src: [['docks', 1], ['market', 1.2]] },
  salt:  { n: 'Tuz Çuvalı', p: 1.5, look: 'sack', c: '#e8e4dc', src: [['docks', 1], ['mine', 1.1], ['warehouse', 1.1]] },
  sugar: { n: 'Şeker Çuvalı', p: 3.2, look: 'sack', c: '#f0e8dc', src: [['docks', 1], ['warehouse', 1.1]] },
  coffee:{ n: 'Kahve Çuvalı', p: 4.5, look: 'sack', c: '#7a5434', src: [['docks', 1], ['warehouse', 1.1]] },
  tobac: { n: 'Tütün Balyası', p: 4.8, look: 'bale', c: '#8a6230', src: [['docks', 1], ['warehouse', 1.05]] },
  hide:  { n: 'Deri Balyası', p: 5.5, look: 'bale', c: '#a8743e', src: [['butcher', 1], ['ranch', 1.05], ['warehouse', 1.2]] },
  coal:  { n: 'Kömür Çuvalı', p: 1.1, look: 'sack', c: '#3a3634', src: [['mine', 1], ['warehouse', 1.2]] },
  wood:  { n: 'Kereste Demeti', p: 2.4, look: 'ties', c: '#a87a48', src: [['lumber', 1], ['warehouse', 1.2]] },
  soap:  { n: 'Sabun Kolisi', p: 3, look: 'crate', c: '#8fb0b8', src: [['warehouse', 1], ['docks', 1.05]] },
  herbs: { n: 'Şifalı Ot Demeti', p: 2.2, look: 'basket', c: '#7f9a5a', src: [['ranch', 1.1], ['doctor', 1.2], ['warehouse', 1.2]] },
  tools: { n: 'Alet Sandığı', p: 11, look: 'crate', c: '#6a7078', src: [['smith', 1], ['warehouse', 1.1]] },
  wear:  { n: 'Giyim Kolisi', p: 10, look: 'bale', c: '#5a6a8a', src: [['tailor', 1], ['docks', 1.05], ['warehouse', 1.1]] },
  arms:  { n: 'Cephane Sandığı', p: 12, look: 'crate', c: '#5a6a40', src: [['gunsmith', 1], ['warehouse', 1.1], ['armsworks', 0.9]] },
  guns:  { n: 'Silah Sandığı', p: 40, look: 'crate', c: '#6a4a30', src: [['gunsmith', 1.05], ['warehouse', 1.1], ['armsworks', 0.9]] },   // tabanca, karabina, tüfek (js/bizdata.js gunsmith; en ucuzu fabrikada, js/factory.js)
  lux:   { n: 'Lüks Eşya Kolisi', p: 16, look: 'crate', c: '#7a2a3a', src: [['docks', 1], ['warehouse', 1.15]] },
  fuel:  { n: 'Benzin Fıçısı', p: 3.4, look: 'barrel', c: '#9a2e24', from: 1912, src: [['warehouse', 1], ['docks', 1.08]] },   // otomobil çağında (js/fuel.js)
  // satılmaz: Demiryolu hikâyesinde kesim yerinden ray kampına taşınan traversler
  ties:  { n: 'Travers Demeti', p: 0.8, look: 'ties', src: [] },
  // satılmaz: Sully'nin çiftliğinde samanlıktan ambara taşınan balyalar (Bölüm 6)
  hay:   { n: 'Saman Balyası', p: 0.4, look: 'hay', src: [] },
};
/* Binaların seviyeleri (js/bldlook.js) */
const BL_NAMES = ['Yıpranmış', 'Sade', 'Boyalı', 'Tuğla', 'İki Katlı', 'Şehir Binası'];
const BIZ = {
  barber:   { tier: 1, p: 140 },
  laundry:  { tier: 1, p: 135 },
  bakery:   { tier: 1, p: 160 },
  butcher:  { tier: 1, p: 215 },
  tailor:   { tier: 1, p: 235 },
  mill:     { tier: 2, p: 435 },
  smith:    { tier: 2, p: 465 },
  pharmacy: { tier: 2, p: 500 },
  cantina:  { tier: 2, p: 535 },
  stable:   { tier: 2, p: 585 },
  gas:      { tier: 2, p: 560, from: 1912 },   // from: bu yıldan önce kurulmaz
  general:  { tier: 2, p: 635 },
  gunsmith: { tier: 2, p: 680 },
  lumber:   { tier: 2, p: 760 },
  saloon:   { tier: 2, p: 700 },
  hotel:    { tier: 3, p: 1425 },
  brewery:  { tier: 3, p: 1500 },
  warehouse:{ tier: 3, p: 1650 },
  gambling: { tier: 3, p: 1825 },
  // büyük fabrika (js/factory.js): dünyada bir tane; her zaman satılık, arsaya kurulmaz. sw: sektör payındaki ağırlığı
  armsworks:{ tier: 3, p: 7500, sw: 2000, big: 1 },
  // banka satılık çıkmaz: teklifle alınır ya da gelişmiş bir kasabadaki büyük arsaya kurulur; geliri faiz farkıdır (BANK)
  bank:     { tier: 3, p: 2000 },
};
const BIZ_TIERS = ['', 'Küçük', 'Orta', 'Büyük'];
/* serve tezgâhın hızı, pull çekicilik, buy sipariş fiyatı, charm güler yüz, skim kasadan eksilme olasılığı */
const MGR_TRAITS = {
  honest: { n: 'Dürüst', d: 'Kasadan kuruş eksik olmaz.' },
  hard:   { n: 'Çalışkan', d: 'Müşteriyi bekletmez: tezgâh beşte bir daha hızlı işler.', serve: 1.2 },
  shady:  { n: 'Şüpheli', d: 'Tatlı dillidir, müşteri çeker; ama bazı günler kasadan para eksilir.', pull: 1.1, skim: 0.25 },
  trader: { n: 'Pazarlıkçı', d: 'Malı sıkı pazarlıkla alır: sipariş fiyatları %8 düşer.', buy: 0.92 },
  dear:   { n: 'Sevilen', d: 'Müşterinin adını bilir, hâlini sorar; dükkânın puanı daha çabuk yükselir.', charm: 0.12 },
};
const WAGON_PRICE = 130, WAGON_CAP = 8, STAGE_CAP = 6, BUILD_DAYS = 3;
const CAR_PRICE = 520, CAR_YEAR = 1912;   // ahırda otomobil satılmaya başladığı yıl
/* Nakliyeciler: işe alınır, kendi arabasıyla toptancıdan işletmelere mal taşır */
const HAUL_TRAITS = {
  reliable: { n: 'Güvenilir', d: 'Fırtınada bile yola çıkar, oyalanmaz; haydutlara direnir.', spd: 1, wage: 0.9, risk: 0.7 },
  fast:     { n: 'Hızlı', d: 'Arabayı hızlı sürer, daha sık sefer yapar; ama arada bir mola verir.', spd: 1.35, wage: 0.85, risk: 1 },
  coward:   { n: 'Korkak', d: 'Ucuzdur; ama haydut görünce yükü bırakıp kaçar.', spd: 1, wage: 0.55, risk: 1 },
};
const HAUL_HIRE = 10, HAUL_CAP = 6, HAUL_MAX = 4;

/* ---- Tekelleşme (js/tycoon.js) ----
   SECTORS: aynı pazara satan işletme türleri. Bir sektördeki payın, bütün kasabalardaki o türden işletmelerin değerinden
   (fiyat × kasaba çarpanı) senin olanların oranıdır; petrolde bütün kuyuların günlük üretiminden seninkilerin oranı.
   SECTOR_LV: hakimiyet basamakları. min en düşük pay; inc o sektördeki işletmelerinin gelir çarpanı (fiyatı artık sen
   belirlersin); goods toptan mal çarpanı (tedarikçi büyük müşteriye indirim yapar); offer satmak istemeyen bir rakibe
   yapılan teklifin fiyat çarpanı (büyüdükçe rakipler zorlanır, daha ucuza satar). */
const SECTORS = {
  gida:   { n: 'Gıda ve Erzak', types: ['general', 'bakery', 'butcher', 'mill'], ic: 'wheat' },
  icki:   { n: 'İçki ve Eğlence', types: ['saloon', 'cantina', 'brewery', 'gambling'], ic: 'glass' },
  hizmet: { n: 'Hizmet ve Zanaat', types: ['barber', 'laundry', 'tailor', 'pharmacy'], ic: 'scissors' },
  demir:  { n: 'Demir ve Ahır', types: ['smith', 'stable', 'gas', 'gunsmith', 'armsworks'], ic: 'horseshoe' },
  ticaret:{ n: 'Toptan ve Kereste', types: ['warehouse', 'lumber'], ic: 'crate' },
  konak:  { n: 'Konaklama', types: ['hotel'], ic: 'bed' },
  banka:  { n: 'Bankacılık', types: ['bank'], ic: 'bank' },
  // payın, bütün kuyuların günlük üretiminden seninkiler; minN: pazar en az bu kadar kuyuya ulaşmadan hakimiyet sayılmaz
  petrol: { n: 'Petrol', types: [], ic: 'derrick', minN: 6 },
};
const SECTOR_LV = [
  { n: 'Küçük', min: 0, inc: 1, goods: 1, offer: 2 },
  { n: 'Güçlü', min: 0.25, inc: 1.05, goods: 0.95, offer: 1.75 },
  { n: 'Hakim', min: 0.5, inc: 1.15, goods: 0.9, offer: 1.5 },
  { n: 'Tekel', min: 0.75, inc: 1.3, goods: 0.85, offer: 1.3 },
];
/* Zor durumdaki rakip bu çarpanla satılığa çıkar (DISTRESS_YRS yıl bekler); TEKEL_YEAR'dan sonra ticaret odası tekelleri
   soruşturur: günde 1/(TEKEL_ODDS × yıldaki gün) olasılıkla sektördeki işletmelerinin değerinin TEKEL_FINE katı ceza */
const DISTRESS_MUL = 0.7, DISTRESS_YRS = 3, TEKEL_YEAR = 1905, TEKEL_ODDS = 4, TEKEL_FINE = 0.06;
/* Ekonomi haberleri (gazete, gazeteci çocuk, Günlük). {p} oyuncunun adı, {x} sektör, {k} kasaba, {b} binanın türü, {m} tutar,
   {c} rakip şirket. Büyük harfli yer tutucu ({X}, {B}) manşette büyük harfle yazılır. */
const ECO_NEWS = {
  hakim: { h: '{p}: {X} PAZARINDA SÖZ SAHİBİ', t: 'Bölgedeki {x} işletmelerinin yarısından fazlası artık tek elde: {p}. Rakipler fiyatlarını onunkine bakarak belirliyor.', s: '{p} {x} pazarına hakim oldu!' },
  tekel: { h: '{X} PAZARINDA TEKEL', t: 'Bölgedeki {x} işletmelerinin neredeyse hepsi {p} adına çalışıyor. Küçük esnaf "fiyatları artık o belirliyor" diye yakınıyor.', s: '{x} pazarında tekel: {p}!' },
  ceza: { h: 'TİCARET ODASINDAN TEKEL CEZASI', t: 'Ticaret odası, {x} pazarındaki tekeli yüzünden {p} için {m} ceza kesti. Kasabalılar kararı alkışladı.', s: '{p} için tekel cezası: {m}!' },
  patronol: { h: '{Q} ÖLDÜRÜLDÜ', t: '{k} iş dünyasının tanınmış ismi {q} bir saldırıda hayatını kaybetti. Soruşturma sürüyor, şirketin geleceği belirsiz.', s: '{q} öldürüldü!' },
  sirketal: { h: '{Q} EL DEĞİŞTİRDİ', t: '{q}, kurucusunun ölümünün ardından {p} tarafından satın alındı. Bazıları satışın çok çabuk olduğunu söylüyor.', s: '{q} artık {p} adına çalışıyor.' },
  varis: { h: '{k}: ŞİRKETİN BAŞINA {Q} GEÇTİ', t: 'Cinayetin ardından satışa çıkan şirket ailede kaldı. {q} çalışanlara kimsenin işini kaybetmeyeceğini söyledi.', s: '{q} şirketin başına geçti.', good: 1 },
  zor: { h: '{K}: {B} ZOR DURUMDA', t: '{k} kasabasındaki {b} büyük rakibinin gölgesinde müşteri bulamıyor. Sahibi dükkânı ucuza satmaya razı.', s: '{k}: {b} satılığa çıktı!' },
  banka: { h: '{k}: YENİ BİR BANKA', t: '{p}, {k} kasabasında kendi bankasını açtı. Mermer tezgâhı ve çelik kasası görenleri hayran bırakıyor.', s: '{p} {k} kasabasında banka açtı!', good: 1 },
  bankal: { h: '{k} BANKASI EL DEĞİŞTİRDİ', t: '{k} bankasının hissedarları bankayı sattı. Yeni sahibi {p}; mevduat sahipleri yeni patronu merakla bekliyor.', s: '{k} bankasının yeni sahibi: {p}' },
  panik: { h: '{k}: BANKADA PANİK', t: 'Söylentiler yayılınca mevduat sahipleri {k} bankasının önünde kuyruk oldu. Herkes parasını geri istiyor.', s: '{k} bankasında panik!' },
  atlatti: { h: '{k} BANKASI PANİĞİ ATLATTI', t: '{k} bankası kapısına dayanan herkese parasını kuruşu kuruşuna ödedi. Kuyruk dağılınca çoğu parasını geri yatırdı.', s: '{k} bankası paniği atlattı!', good: 1 },
  iflas: { h: '{k} BANKASI BATTI', t: '{k} bankası ödemelerini durdurdu. Birikimini kaybeden aileler kapının önünde öfkeyle bekliyor; bankanın sahibi {p} ortalıkta görünmüyor.', s: '{k} bankası battı!' },
  soygun: { h: '{k}: BANKA SOYULDU', t: 'Silahlı adamlar güpegündüz {k} bankasına girip kasayı boşalttı. Şerif ve adamları peşlerinde.', s: '{k} bankası soyuldu!' },
  petrol: { h: 'KARA ALTIN', t: 'Şehirlerde gazyağına talep artıyor. {k} yakınlarındaki kara sızıntılar artık lanetli su değil, servet sayılıyor; spekülatörler araziyi kapmak için yollarda.', s: '{k} yakınlarındaki sızıntılarda petrol aranıyor!', good: 1 },
  rakip: { h: '{c} SONDAJA BAŞLADI', t: '{c}, {k} yakınlarındaki petrol sahasının haklarını aldı ve ilk sondaj kulesini dikiyor.', s: '{c} {k} yakınlarında sondaja başladı!' },
  fiskirdi: { h: '{k}: PETROL FIŞKIRDI', t: '{k} yakınlarında açılan kuyudan kara altın göğe fışkırdı. Sahibi {p} sondajcılarla birlikte petrol yağmurunun altında dans etti.', s: '{k} yakınlarında petrol fışkırdı!', good: 1 },
  sahaal: { h: '{c} SAHASINI SATTI', t: '{c}, {k} yakınlarındaki petrol sahasını kuyularıyla birlikte devretti. Yeni sahibi {p}.', s: '{k} yakınlarındaki petrol sahasının yeni sahibi: {p}' },
  zorp: { h: '{c} ZOR DURUMDA', t: 'Büyük rakibinin ucuz petrolüyle başa çıkamayan {c}, {k} yakınlarındaki sahasını ucuza elden çıkarmak istiyor.', s: '{c} sahasını ucuza satıyor!' },
  tukendi: { h: '{k} SAHASI TÜKENDİ', t: '{k} yakınlarındaki petrol sahasında kuyular bir bir kurudu. Sondajcılar yeni sızıntılar aramaya çıktı.', s: '{k} yakınlarındaki petrol tükendi!' },
  skandal: { h: '{k}: RÜŞVET SKANDALI', t: '{k} şerifinin cebine giren paralar ortaya çıktı; gazetelerin parmak bastığı isim {p}. Şerif görevden alındı, yerine dürüstlüğüyle bilinen biri atandı.', s: '{k} rüşvet skandalında adı geçen: {p}' },
  islah: { h: 'ISLAH KOMİSYONU KURULDU', t: 'Eyalet, kanun adamlarının cebine giren paraları soruşturacak bir ıslah komisyonu kurdu. {k} şerifi "bizim kasabada öyle şey olmaz" diyor.', s: 'Islah Komisyonu kuruldu: rüşvete savaş!' },
  islahceza: { h: 'ISLAH KOMİSYONUNDAN RÜŞVET CEZASI', t: 'Islah Komisyonu, {k} şerifine rüşvet verdiği anlaşılan {p} için {m} ceza kesti. Şerif görevden alındı.', s: '{p} için rüşvet cezası: {m}!' },
  // karanlık rekabet (js/sabotage.js)
  sahayan: { h: '{c}: SAHA ALEVLER İÇİNDE', t: '{k} yakınlarındaki {c} sahasında gece gündüz yangın sürüyor. Kuleler devrildi, varil fiyatı yükseldi. Şirket "bu bir kaza değil" diyor.', s: '{c} sahası yandı!' },
  rafyan: { h: '{k}: RAFİNERİ HAVAYA UÇTU', t: '{k} kasabasındaki {c} rafinerisi patladı; camlar istasyona kadar kırıldı. Gazyağı bulmak zorlaşacak.', s: '{c} rafinerisi patladı!' },
  rakipraf: { h: '{c} RAFİNERİ AÇTI', t: '{c}, {k} istasyonunun yanındaki rafinerisini çalıştırdı. Ucuz gazyağı küçük üreticileri düşündürüyor.', s: '{c} {k} kasabasında rafineri açtı!' },
  zorla: { h: '{c} SARSILIYOR', t: 'Üst üste gelen yangınlardan sonra {c}, {k} yakınlarındaki sahasını elden çıkarmaya hazır.', s: '{c} sahasını ucuza satıyor!' },
  cekil: { h: '{c} KEPENK İNDİRDİ', t: '{c} yangınların yükünü kaldıramadı ve battı. {k} yakınlarındaki saha sahipsiz kaldı.', s: '{c} battı!' },
  misil: { h: '{K}: PETROL SAVAŞI', t: '{k} yakınlarında {p} adına kayıtlı bir petrol tesisi gece yandı. Kasabada herkes {c} adını fısıldıyor.', s: 'Petrol savaşı kızışıyor!' },
  dukyan: { h: '{K}: {Q} KÜL OLDU', t: '{k} kasabasındaki {q} gece yarısı yandı. Sahibi dükkânı yeniden yapıp satacağını söylüyor.', s: '{q} yandı!' },
  rafineri: { h: '{k}: RAFİNERİ AÇILDI', t: '{p}, {k} istasyonunun yanında bir rafineri kurdu. Baca gece gündüz tütüyor; ham petrol vagon vagon geliyor.', s: '{p} {k} istasyonunun yanında rafineri açtı!', good: 1 },
  // dükkânlar ve piyasa (js/bizfirm.js); {q} işletmenin adı ya da piyasa haberi
  ilan: { h: '{Q}: KAPIMIZ HERKESE AÇIK', t: '{k} kasabasındaki {q} bütün müşterilerini bekliyor: temiz tezgâh, taze mal, dürüst terazi. Bu ilanı gösterene güler yüz bedava.', s: '{q} müşterilerini bekliyor!', good: 1 },
  ovgu: { h: '{K}: {Q} GÖZLERİ KAMAŞTIRIYOR', t: 'Muhabirimiz {k} kasabasındaki {q} işletmesini gezdi: raflar dolu, yerler parlıyor, usta işini biliyor. Uğramadan geçmeyin.', s: '{q}: kasabanın gururu!', good: 1 },
  yergi: { h: '{K}: {Q} HAYAL KIRIKLIĞI', t: 'Muhabirimiz {k} kasabasındaki {q} işletmesinden eli boş ve üstü tozlu döndü. Sahibi {p} belki biraz daha sık uğramalı.', s: '{q} sınıfta kaldı!' },
  soyuldu: { h: '{K}: DÜKKÂN SOYGUNU', t: 'Silahlı adamlar {k} kasabasındaki {q} işletmesine girip kasayı boşalttı. Esnaf daha çok bekçi istiyor.', s: '{q} soyuldu!' },
  piyasa: { h: 'PİYASADAN HABERLER', t: '{q} Toptancılar listelerini yeniden yazıyor; esnaf fiyatları konuşuyor.', s: '{q}' },
  panayir: { h: '{K}: PANAYIR KURULDU', t: '{k} kasabasında iki gün sürecek panayır başladı. Çevre çiftliklerden aileler akın akın geliyor; dükkânlar tezgâhlarını sokağa taşıdı.', s: '{k} kasabasında panayır var!', good: 1 },
};
/* ---- Petrol (js/tycoon.js) ----
   Sahalar dünya tohumundan gelir; yüzeyde kara sızıntılar görünür. year: sızıntılara ilgi başlar, arazi satılır. fields saha
   sayısı; land arazinin fiyatı; well sondaj kulesinin fiyatı, wellDays sondaj süresi (gün); dry kuru kuyu, gush fışkırma
   olasılığı; out bir kuyunun günlük üretimi (varil; rezerv azaldıkça düşer); res sahanın rezervi (varil, en az–en çok);
   ref rafinerinin fiyatı, refDays inşaat süresi, refYear en erken yılı, refMul rafine petrolün fiyat çarpanı; claim rakip
   şirketlerin sahipsiz sahaları aldığı yıllar (en erken–en geç), rivalGap rakibin yeni kule diktiği yıl aralığı */
const OIL = { year: 1900, fields: 6, land: 600, well: 450, wellDays: 3, dry: 0.2, gush: 0.12, out: 40, res: [24000, 52000], ref: 3000, refDays: 5, refYear: 1902, refMul: 1.8, claim: [1903, 1926], rivalGap: 2 };
/* ---- Nüfuz ve rüşvet (js/influence.js) ----
   INF_LV: nüfuz basamakları (en düşük puan). Nüfuz = servet (en çok 60) + onur (−25…+25) + varlıklar + kasabaya özel. */
const INF_LV = [
  { n: 'Sıradan', min: 0, d: 'Kimse senin için kural esnetmez.' },
  { n: 'Tanınmış', min: 25, d: 'Adın biliniyor: kanun adamları hafif suçlarda pazarlığa açık.' },
  { n: 'Nüfuzlu', min: 50, d: 'Sözün para eder: hafif ve orta suçların dosyası kapanabilir, şerifi maaşa bağlayabilir, koruma tutabilirsin.' },
  { n: 'Sözü Geçen', min: 75, d: 'Kasabalar paranı istiyor: soygun dosyaları bile kapanır, tanıkların bir kısmı susar.' },
  { n: 'Patron', min: 90, d: 'Bölgenin en güçlü adı: cinayet dosyası bile kapanabilir, tanıklar çoğu zaman susar. Kanun adamı öldürmek ise asla affedilmez.' },
];
/* Suç dosyası sınıfları: 0 hafif, 1 orta, 2 soygun, 3 cinayet, 4 affedilmez (kanun adamı öldürme). Bir dosyanın rüşvetle
   kapanması için en ağır suçunun sınıfı + 1 nüfuz basamağı gerekir; affedilmez suç hiç kapanmaz. */
const CRIME_CLS = { trespass: 0, livestock: 0, livestockHurt: 0, looting: 0, trample: 0, assault: 0, bribery: 0,
  robbery: 1, horsetheft: 1, cartheft: 1, assaultLaw: 1, storeNight: 2, storerob: 2, bankrob: 2, arson: 2, sabotage: 2, murder: 3, murderLaw: 4 };
const CRIME_CLS_N = ['Hafif suç', 'Orta suç', 'Soygun', 'Cinayet', 'Kanun adamı öldürme'];
/* Rüşvet: min en düşük bedel; cls sınıf çarpanı (ödüle; bedel nüfuzla ucuzlar ve hep resmî cezanın altında kalır: şerifin
   cebine girer, bedeli onur ve söylentidir); honor onur kaybı ve heat söylenti (sınıfa göre); fail rüşvet
   teklifi suçunun ödülü; scandal kasabadaki söylentinin skandala dönmeye başladığı eşik; taint skandaldan sonra
   nüfuzun kaybı (taintYrs yıl); reformYear kurgusal Islah Komisyonu'nun kurulduğu yıl: sonrasında rüşvet reform kat
   pahalı, rüşvet almayan şerif çok (honest: önce / sonra), skandalda ceza */
const BRIBE = { min: 3, cls: [0.7, 0.8, 0.9, 1], honor: [1, 2, 3, 5], heat: [1, 2, 4, 7], fail: 5, scandal: 10, taint: 15, taintYrs: 3,
  reformYear: 1915, reform: 1.4, honest: [0.2, 0.4] };
/* Şerifi maaşa bağlama: lv gereken nüfuz basamağı; wage kasabanın basamağına (DEV_TIERS) göre günlük maaş (Islah
   Komisyonu'ndan sonra BRIBE.reform kat); sign anlaşmada peşin ödenen gün sayısı; heat bir yılda biriken söylenti; local
   o kasabadaki nüfuz; mid orta suçların ödül çarpanı; bribe o kasabada rüşvet çarpanı; grudge anlaşma bozulunca küsen
   şerifin ağzından dökülen söylenti */
const PAYROLL = { lv: 2, wage: [1, 1.5, 2, 3, 4], sign: 10, heat: 3, local: 10, mid: 0.5, bribe: 0.5, grudge: 5 };
/* ---- Korumalar (js/guards.js) ----
   GUARD_MAX nüfuz basamağına göre en çok koruma; GUARD_HIRE tutma bedeli (günlük ücretin katı); GUARD_LEASH çatışmada
   senden en çok ne kadar uzaklaşır (px). GUARD_TRAITS: hp can, acc
   nişan sapması, dmg mermi hasarı, wage günlük ücret, weapon silah, hush kanuna koşan tanığı susturma olasılığı; loyal
   kanuna direnince yanında savaşır, coward canı yarıya inince kaçar. */
const GUARD_MAX = [0, 0, 1, 2, 3], GUARD_HIRE = 10, GUARD_LEASH = 300;
const GUARD_TRAITS = {
  sharp: { n: 'Keskin Nişancı', d: 'Uzaktan ve isabetli vurur.', hp: 110, acc: 0.025, dmg: 60, wage: 1.2, weapon: 'rifle', hush: 0.2 },
  brute: { n: 'İri Yarı', d: 'Kurşuna dayanıklıdır; tanıklar ondan çekinir.', hp: 190, acc: 0.08, dmg: 10, wage: 1, weapon: 'shotgun', hush: 0.6 },
  loyal: { n: 'Sadık', d: 'Asla kaçmaz; kanuna direnirsen yanında savaşır.', hp: 130, acc: 0.05, dmg: 22, wage: 1.4, weapon: 'repeater', hush: 0.3, loyal: 1 },
  cheap: { n: 'Ucuz', d: 'Ucuzdur; ama canı yanınca kaçar.', hp: 90, acc: 0.09, dmg: 16, wage: 0.5, weapon: 'cattleman', hush: 0.15, coward: 1 },
};
const GUARD_LINES = {
  hire: ['Silahım senin için.', 'Ücretimi aksatma, gerisini bana bırak.', 'Arkanı kollarım, patron.'],
  follow: ['Arkandayım.', 'Peşindeyim, patron.', 'Tamamdır.'],
  wait: ['Burada beklerim.', 'Burayı tutarım.', 'Kimse geçemez.'],
  fight: ['Patronu koruyun!', 'Eğil, patron!', 'Gelin bakalım!', 'Arkanı kolluyorum!'],
  flee: ['Bu kadarına para almıyorum!', 'Ben kaçıyorum!', 'Yeter, ben yokum!'],
  aside: ['Kanunla başım derde girmez, patron.', 'Bu işe karışamam.', 'Kanuna silah çekmem.'],
  quit: ['Bu iş bana göre değil. Hoşça kal.', 'Kanunla savaşmak için tutulmadım.', 'Parasız silah çekmem. Ben gidiyorum.'],
  hush: ['Sen bir şey görmedin, değil mi?', 'Çeneni kapalı tut, iyi olur.', 'Şerife gitmeyi aklından bile geçirme.'],
  fired: ['Peki. Bir gün yine lazım olursam yerimi bilirsin.', 'Nasıl istersen, patron.'],
};
/* Rakip petrol şirketleri (kurgusal) */
const OIL_COS = ['Kızılkaya Petrol', 'Batı Ovası Petrol Şirketi', 'Üç Kule Petrol', 'Kara Altın Ortaklığı', 'Kartaltepe Petrol', 'Demirtepe Yağcılık'];
/* ---- Kendi bankan (js/tycoon.js) ----
   pool: kasabanın basamağına göre bankalardaki toplam mevduat ($). Bankalar onu çekiciliklerine göre paylaşır: senin bankan
   güvene ve mevduat faizine göre, ötekiler 1; mattress parasını yastık altında tutanlar. flow: mevduatın günlük olarak
   hedefine yaklaşma oranı; reserve kasada kalması gereken karşılık (mevduatın). rates: mevduat faizi (yıllık) ve çekiciliği.
   lends: kredi politikası; k mevduatın krediye giden kısmı, r kredi faizi, def yıllık batık oranı. cap0 kuruluş sermayesi;
   wage veznedar, guard bekçi (günlük). run panik, rob soygun, spike büyük bir borçlunun batması: günlük olasılık. runDays
   paniği durdurmak için süre (gün). minTier bankanın kurulabildiği en küçük kasaba basamağı; honor gereken itibar. */
const BANK = {
  pool: [1500, 3500, 7000, 13000, 22000], mattress: 0.5, flow: 0.15, reserve: 0.1,
  rates: [{ n: 'Düşük', r: 0.01, pull: 0.65, d: 'Yıllık %1. Kâr payın büyük ama mevduat sahipleri öteki bankalara ya da yastık altına kayar.' },
    { n: 'Orta', r: 0.02, pull: 1, d: 'Yıllık %2. Kasabanın alışık olduğu faiz.' },
    { n: 'Yüksek', r: 0.035, pull: 1.45, d: 'Yıllık %3,5. Mevduat akın eder, halk bankana güvenir; ama faiz farkın daralır.' }],
  lends: [{ n: 'Temkinli', k: 0.35, r: 0.09, def: 0.01, d: 'Mevduatın üçte biri krediye gider; yalnızca sağlam borçlulara. Kasa dolu, panikten korkmazsın; kâr az.' },
    { n: 'Dengeli', k: 0.6, r: 0.11, def: 0.025, d: 'Mevduatın yarısından fazlası krediye gider. Kâr ve risk dengede.' },
    { n: 'Cesur', k: 0.85, r: 0.14, def: 0.06, d: 'Neredeyse bütün mevduat krediye gider, yüksek faizle herkese. Kâr çok ama batık krediler artar, kasa boşalır; bir panik bankayı batırabilir.' }],
  cap0: 400, wage: 1, guard: 0.6, run: 0.008, rob: 0.005, spike: 0.01, runDays: 2, minTier: 2, honor: 10,
};

/* ---- Başarımlar (perk içerir) ---- */
const ACHIEVEMENTS = [
  { id: 'begin',     n: 'Yeni Bir Hayat',        d: 'Batıda yeni bir hayata başla.', perk: '' },
  { id: 'story',     n: 'Geriye Kalan İsim',       d: 'Tepedeki ateşin başına otur ve isminin hikâyesini dinle.', perk: '' },
  { id: 'tale_book', n: 'Defter Tutan',         d: 'İsimler defterine on beş not düş.', perk: '' },
  { id: 'tale_stone', n: 'Taştaki İsim',        d: 'Haritada olmayan kasabada küçük bir mezar taşını oku.', perk: '' },
  { id: 'tale_five', n: 'Beş İmza',             d: 'Kapanış tutanağını imzalayan beş kişinin beşiyle de yüzleş.', perk: '' },
  { id: 'tale_last', n: 'Son Söz',              d: 'Birini ait olduğu yere göm ve taşına yazılacak sözü seç.', perk: '' },
  { id: 'hunt1',     n: 'İlk Av',                d: 'İlk hayvanını avla.', perk: 'Deri yüzünce +1 et şansı', s: 'animals', v: 1 },
  { id: 'hunt25',    n: 'Avcı',                  d: '25 hayvan avla.', perk: 'Post satış fiyatları +%15', s: 'animals', v: 25 },
  { id: 'hunt100',   n: 'Vahşi Batı\'nın Avcısı', d: '100 hayvan avla.', perk: 'Hayvanlar seni %30 daha geç fark eder', s: 'animals', v: 100 },
  { id: 'bear',      n: 'Ayı Boğuşan',           d: 'Bir boz ayı avla.', perk: 'Maksimum sağlık +15', s: 'bears', v: 1 },
  { id: 'legend1',   n: 'Efsane Avcısı',         d: 'Efsanevi bir hayvan avla.', perk: 'Efsanelerin arama çemberi %25 daha dar', s: 'legends', v: 1 },
  { id: 'legend6',   n: 'Vahşinin Efendisi',     d: 'Altı efsanevi hayvanın hepsini avla.', perk: 'Av ürünleri her dükkânda %10 daha değerli', s: 'legends', v: 6 },
  { id: 'explore5',  n: 'Meraklı Gezgin',        d: '5 yer keşfet.', perk: 'Harita açılma yarıçapı +%35', s: 'discoveries', v: 5 },
  { id: 'explore20', n: 'Kaşif',                 d: '20 yer keşfet.', perk: 'Yakındaki keşfedilmemiş yerler haritada "?" olarak görünür', s: 'discoveries', v: 20 },
  { id: 'towns',     n: 'Bütün Kasabalar',       d: 'En az 8 kasabayı ziyaret et.', perk: 'Tren biletleri %50 indirimli', s: 'towns', v: 8 },
  { id: 'rider',     n: 'Eyer Yarası',           d: 'At sırtında 15 mil yol git.', perk: 'Atın dörtnalda %25 daha az yorulur', s: 'rideMiles', v: 15 },
  { id: 'walker',    n: 'Tabanvay',              d: 'Yaya olarak 8 mil yürü.', perk: 'Maksimum dayanıklılık +%15', s: 'walkMiles', v: 8 },
  { id: 'eater',     n: 'Demir Mide',            d: '60 kez yemek ye.', perk: 'Yiyecekler %20 daha fazla doyurur, çiğ et daha az hasta eder', s: 'eaten', v: 60 },
  { id: 'herbs',     n: 'Şifacı',                d: '50 bitki topla.', perk: 'Bitki toplarken 2 kat verim şansı', s: 'herbs', v: 50 },
  { id: 'fisher',    n: 'Oltanın Ustası',        d: '20 balık tut.', perk: 'Balıklar daha çabuk vurur', s: 'fish', v: 20 },
  { id: 'legendfish',n: 'Derinlerin Ustası',     d: 'Dört efsanevi balığın hepsini tut.', perk: 'Misina %15 daha zor gerilir', s: 'legendFish', v: 4 },
  { id: 'tailor',    n: 'Kendi Postundan',       d: 'Terziye kendi postundan bir giysi diktir.', perk: 'Terzi ve saraç siparişleri %25 daha çabuk hazırlanır', s: 'orders', v: 1 },
  { id: 'longshot',  n: 'Keskin Nişancı',        d: '10 hedefi 25 metreden uzaktan vur.', perk: 'Odak %25 daha yavaş tükenir', s: 'longKills', v: 10 },
  { id: 'gunslinger',n: 'Silahşör',              d: '25 haydut öldür.', perk: 'Şarjör değiştirme %25 hızlı', s: 'bandits', v: 25 },
  { id: 'rich',      n: 'Cebi Dolu',             d: 'Cebinde $250 biriktir.', perk: 'Dükkanlarda %10 indirim', s: 'maxCash', v: 250 },
  { id: 'tycoon',    n: 'Baron',                 d: 'Toplam $2.500 kazan.', perk: 'Mülk gelirleri %50 artar', s: 'earned', v: 2500 },
  { id: 'boss',      n: 'Kendi İşinin Patronu',  d: 'İlk dükkânını aç.', perk: 'Dükkânlarının tanınırlığı daha çabuk yayılır', s: 'businesses', v: 1 },
  { id: 'counter',   n: 'Tezgâhın Arkasında',    d: 'Kendi dükkânında 40 müşteriye kendin bak.', perk: 'Tezgâhta aldığın bahşiş %50 artar', s: 'served', v: 40 },
  { id: 'patron',    n: 'İyi Patron',            d: '8 çalışan işe al.', perk: 'Çalışanlarının morali daha yüksek olur', s: 'hired', v: 8 },
  { id: 'supplier',  n: 'Sözünün Eri',           d: '6 sözleşme tamamla.', perk: 'Yeni sözleşmelerde bir gün fazla süre', s: 'contracts', v: 6 },
  { id: 'fivestar',  n: 'Beş Yıldızlı Dükkân',   d: 'Bir dükkânının puanını 4,5 yıldızın üstüne çıkar.', perk: 'Bütün dükkânlarına %5 daha çok müşteri gelir', s: 'maxStars', v: 5 },
  { id: 'magnate',   n: 'Sanayi Baronu',         d: 'Şirketini son basamağa çıkar.', perk: 'Şirket kredisinin faizi yarıya iner', s: 'firmRank', v: 5 },
  { id: 'worker',    n: 'Alın Teri',             d: '10 vardiya çalış.', perk: 'İş ücretleri %25 artar', s: 'shifts', v: 10 },
  { id: 'samaritan', n: 'İyi Samiriyeli',        d: '5 yabancıya yardım et.', perk: 'Onur kazanımı 1.5 kat', s: 'helped', v: 5 },
  { id: 'outlaw',    n: 'Kanun Kaçağı',          d: 'Başına $150 ödül konsun.', perk: 'Kanun seni daha çabuk kaybeder', s: 'maxBounty', v: 150 },
  { id: 'saint',     n: 'Aziz',                  d: 'Onurunu 80\'e çıkar.', perk: 'Doktor hizmetleri yarı fiyat', s: 'maxHonor', v: 80 },
  { id: 'devil',     n: 'Şeytanın Ta Kendisi',   d: 'Onurunu -80\'e düşür.', perk: 'Soygunlardan 2 kat kazanç', s: 'minHonor', v: 80 },
  { id: 'home',      n: 'Ev Sahibi',             d: 'Bir mülk satın al.', perk: 'Evde uyumak tüm çekirdekleri doldurur', s: 'properties', v: 1 },
  { id: 'married',   n: 'Mutlu Yuva',            d: 'Evlen.', perk: 'Sağlık yenilenmesi +%25', s: 'married', v: 1 },
  { id: 'parent',    n: 'Soy Ağacı',             d: 'Bir çocuğun olsun.', perk: 'Aile seni motive eder: yaşlanma etkileri azalır', s: 'children', v: 1 },
  { id: 'gambler',   n: 'Kumarbaz',              d: '10 el Yirmi Bir kazan.', perk: 'Kumarda şansın artar; pokerde rakiplerin yüzünü okursun', s: 'bjWins', v: 10 },
  { id: 'arm',       n: 'Demir Bilek',           d: '5 bilek güreşi kazan.', perk: 'Yakın dövüş hasarı +%30', s: 'armWins', v: 5 },
  { id: 'desert',    n: 'Çöl Faresi',            d: 'Çölde toplam 24 saat geçir.', perk: 'Sıcağa dayanım +6°C', s: 'hoursDesert', v: 24 },
  { id: 'cold',      n: 'Kutup Kurdu',           d: 'Soğuk bölgelerde toplam 24 saat geçir.', perk: 'Soğuğa dayanım +6°C', s: 'hoursCold', v: 24 },
  { id: 'gold',      n: 'Altına Hücum',          d: '10 altın parçası bul.', perk: 'Altın eleme verimi 2 kat', s: 'nuggets', v: 10 },
  { id: 'collector', n: 'Koleksiyoncu',          d: '12 koleksiyon eşyası bul.', perk: 'Sandıklardan daha değerli ganimet', s: 'collectibles', v: 12 },
  { id: 'tamer',     n: 'At Fısıldayan',         d: 'Yabani bir atı evcilleştir.', perk: 'Atınla bağın 2 kat hızlı gelişir', s: 'tamed', v: 1 },
  { id: 'camper',    n: 'Kamp Ateşi',            d: '10 kez kamp kur.', perk: 'Kamp ateşinde pişen yemekler +%30 besleyici', s: 'camps', v: 10 },
  { id: 'treasure',  n: 'Hazine Avcısı',         d: 'Gömülü bir hazine bul.', perk: '', s: 'treasures', v: 1 },
  { id: 'train',     n: 'Demir At',              d: 'Trenle 5 kez seyahat et.', perk: '', s: 'trainRides', v: 5 },
  { id: 'deadeye',   n: 'Keskin Göz',           d: 'Odak modunu 20 kez kullan.', perk: 'Odak çekirdeği daha yavaş azalır', s: 'deadeyes', v: 20 },
  { id: 'age30',     n: 'Olgunluk',              d: '30 yaşına gir.', perk: 'Tüm yetenek deneyimleri +%10', s: 'age', v: 30 },
  { id: 'age50',     n: 'Yarım Asır',            d: '50 yaşına gir.', perk: 'Tecrübe: dükkanlarda ek %5 indirim', s: 'age', v: 50 },
  { id: 'age65',     n: 'Ak Sakallı',            d: '65 yaşına gir.', perk: 'Yaşlılığın getirdiği halsizlik yavaşlar', s: 'age', v: 65 },
  { id: 'age80',     n: 'Ölümsüz Efsane',        d: '80 yaşına kadar hayatta kal.', s: 'age', v: 80 },
];

const SKILLS = {
  shooting: { n: 'Nişancılık', d: 'İsabet ve odak süresi' },
  hunting:  { n: 'Avcılık', d: 'Post kalitesi ve gizlilik' },
  survival: { n: 'Hayatta Kalma', d: 'Açlık, susuzluk ve ısıya dayanım' },
  riding:   { n: 'Binicilik', d: 'At hızı ve dayanıklılığı' },
  trade:    { n: 'Ticaret', d: 'Alım-satım fiyatları' },
  charisma: { n: 'Karizma', d: 'İlişkiler ve onur kazanımı' },
  strength: { n: 'Güç', d: 'Yakın dövüş ve iş verimi' },
};

/* Tek hikâye vardır: yeni hayat hep 'farm' ile, Harlow'daki çiftlikte başlar, geçmiş seçilmez. Öbürleri o geçmişlerle
   başlamış eski kayıtlar için durur; testler window.__fullVersion ile onlardan da başlatır (js/game.js newGame) */
const BACKGROUNDS = [
  { id: 'farm', n: 'Çiftçi Çocuğu', d: 'Harlow ovalarında büyüdün. Toprağı ve hayvanları bilirsin.', town: 'harlow', money: 6,
    skills: { survival: 2, riding: 1 }, items: { apple: 2, matches: 1, canteen: 1 }, weapons: ['knife', 'lasso', 'cattleman'], ammo: { pistol: 24 }, horse: 'nag' },
  { id: 'immigrant', n: 'Göçmen', d: 'Okyanusu aşıp Saint Clement limanına ayak bastın. Cebinde biraz para, kafanda hayaller.', town: 'stclement', money: 15,
    skills: { trade: 2, charisma: 2 }, items: { bread: 2, chocolate: 1, canteen: 1, pocket_watch: 1 }, weapons: ['knife'], ammo: {}, horse: null },
  { id: 'outlaw', n: 'Kanun Kaçağı', d: 'Genç yaşta yanlış insanlarla takıldın. Başında küçük bir ödül var; çetenin kasaba dışındaki saklı kampında uyanıyorsun.', town: 'dustcreek', start: 'hideout', money: 10, bounty: 20,
    skills: { shooting: 2, riding: 1 }, items: { jerky: 3, whiskey: 1, canteen: 1, tobacco: 2, bedroll: 1, mask_bandana: 1 }, weapons: ['knife', 'lasso', 'cattleman', 'repeater'], ammo: { pistol: 30, repeater: 24 }, horse: 'mustang', honor: -15 },
  { id: 'rail', n: 'Demiryolu İşçisi', d: 'Rayların döşenmesinde ter döktün. Güçlüsün ve yorulmazsın.', town: 'fortmercy', money: 9,
    skills: { strength: 3 }, items: { beans: 3, coffee: 2, canteen: 1, pickaxe: 1 }, weapons: ['knife', 'cattleman'], ammo: { pistol: 18 }, horse: null },
  { id: 'trapper', n: 'Tuzakçı', d: 'Kuzey ormanlarında avcı bir babanın yanında yetiştin.', town: 'cedarfalls', money: 4,
    skills: { hunting: 3, survival: 1 }, items: { jerky: 4, canteen: 1, bedroll: 1, coat_sheep: 1 }, weapons: ['knife', 'lasso', 'bow'], ammo: { arrow: 20 }, horse: 'morgan' },
];

const DIFFICULTIES = [
  { id: 'story', n: 'Normal', d: 'Ölürsen doktor kurtarır, paran azalır.' },
  { id: 'hard',  n: 'Tek Hayat', d: 'Ölünce kayıt silinir.' },
];
/* dpy: bir yılın oyun günü; was: önceki sürümlerdeki uzunluklar, yeniden eskiye (eski kayıtlar) */
const LIFE_PACES = [
  { id: 'slow',   n: 'Yavaş', d: 'Bir yıl 30 oyun günü.', dpy: 30, was: [18, 10] },
  { id: 'normal', n: 'Normal', d: 'Bir yıl 20 oyun günü.', dpy: 20, was: [12, 6] },
  { id: 'fast',   n: 'Hızlı', d: 'Bir yıl 10 oyun günü.', dpy: 10, was: [6, 3] },
];
const PACE_ECO = 0.6;   // para işlerinin yılı (faiz, vergi, aidat): yıl uzadı ama günlük kazanç ve gider aynı kaldı
const paceOf = (id) => LIFE_PACES.find(p => p.id === id) || LIFE_PACES[1];
/* Hayatın takvimi: [[d, n, s], …]; d. günden sonra bir yıl n gündür. s, o günün yılını ve mevsimini yerinde tutan
   kaydırmadır: yıl uzunluğu değişince (yeni sürüm ya da Ayarlar) tarih ve yaş atlamaz. null: baştan beri bugünkü uzunluk */
const calSeg = (cal, d) => { let S = cal[0]; for (const q of cal) if (d >= q[0]) S = q; return S; };
/* d. günden sonra yıl n gün olsun */
function calTurn(cal, d, n) {
  const [, o, s] = calSeg(cal, d); if (o === n) return cal; if (d <= 0) return [[0, n, 0]];
  const y = Math.floor((d + s) / o), k = d + s - y * o, x = k * n / o, se = (v, l) => Math.floor(v / l * 4);
  const m = [Math.round(x), Math.floor(x), Math.ceil(x)].find(v => v < n && se(v, n) === se(k, o));   // mevsim de değişmez
  return [...cal.filter(q => q[0] < d), [d, n, y * n + (m === undefined ? Math.min(n - 1, Math.floor(x)) : m) - d]];
}
function calOf(save) {
  const p = paceOf(save.pace), d = Math.floor((save.clock || 0) / 1440), c = save.cal;
  // takvimden önceki kayıt (en eski uzunluk), tek değişimli eski biçim { d, o, s }, baştan beri bir önceki uzunluk (0)
  return calTurn(Array.isArray(c) ? c : c === undefined ? [[0, p.was[1], 0]] : c ? [[0, c.o, 0], [c.d, p.was[0], c.s]] : [[0, p.was[0], 0]], d, p.dpy);
}
/* d. güne kadar geçen yıl (kesirli) */
const calYears = (cal, dpy, d) => { if (!cal) return d / dpy; const [, n, s] = calSeg(cal, d); return (d + s) / n; };

/* Görünüm seçenekleri */
const LOOKS = {
  skin: ['#f2d3b3', '#e0b48c', '#c8956a', '#a8734c', '#7a5236', '#5a3a26'],
  hair: ['#1a1410', '#3a2618', '#6a4424', '#a0682c', '#c89a58', '#8a3a1a', '#e0d0a0'],
  // saç stili: aynı sırayla erkek ve kadın adları (hairStyleN(look) doğru listeyi verir)
  hairStyle: ['Kısa', 'Uzun', 'Toplu', 'Kazınmış', 'Dalgalı', 'Yana Taralı', 'Arkaya Taralı', 'Kıvırcık', 'Örgülü', 'Açık Alın'],
  hairStyleF: ['Kısa', 'Uzun', 'Topuz', 'Sıkı Toplu', 'Dalgalı', 'Yana Taralı', 'Kabarık Topuz', 'Kıvırcık', 'Tek Örgü', 'İki Örgü'],
  beard: ['Yok', 'Bıyık', 'Keçi Sakalı', 'Kirli Sakal', 'Gür Sakal', 'Favori', 'Pala Bıyık', 'Çene Sakalı', 'Kısa Sakal'],
  hat: ['cowboy', 'boss', 'gambler', 'slouch', 'wide', 'sombrero', 'straw', 'bowler', 'top', 'flat', 'fur', 'bonnet', 'floral', 'none'],
  hatF: ['bonnet', 'floral'],   // yalnızca kadınlar
  hatN: { cowboy: 'Kovboy', boss: 'Ova Şapkası', wide: 'Geniş Kenar', straw: 'Hasır', bowler: 'Melon', top: 'Silindir', flat: 'Kasket', fur: 'Kürk Başlık', bonnet: 'Bone', fedora: 'Fötr', cloche: 'Çan Şapka', sombrero: 'Sombrero', gambler: 'Kumarbaz', slouch: 'Yumuşak Fötr', floral: 'Çiçekli', none: 'Şapkasız' },
  // kuşbakışı ve 3D çizim için şapka biçimi: br = kenar yarıçapı (kuşbakışı), w3 = 3D kenar, h3 = 3D tepe yüksekliği
  hatShape: { cowboy: { br: 4.8, w3: 0.42, h3: 0.2 }, boss: { br: 4.9, w3: 0.44, h3: 0.24 }, wide: { br: 5.6, w3: 0.5, h3: 0.18 }, straw: { br: 5.4, w3: 0.48, h3: 0.16 },
    bowler: { br: 3.8, w3: 0.3, h3: 0.2 }, top: { br: 3.6, w3: 0.28, h3: 0.36 }, flat: { br: 3.4, w3: 0.24, h3: 0.12 }, fur: { br: 3.5, w3: 0.22, h3: 0.16 }, bonnet: { br: 3.4, w3: 0.2, h3: 0.14 },
    sombrero: { br: 6.4, w3: 0.58, h3: 0.26 }, gambler: { br: 4.6, w3: 0.4, h3: 0.15 }, slouch: { br: 4.7, w3: 0.42, h3: 0.19 }, floral: { br: 5.0, w3: 0.44, h3: 0.16 },
    fedora: { br: 4.3, w3: 0.36, h3: 0.22 }, cloche: { br: 3.4, w3: 0.22, h3: 0.2 } },
  hatCol: ['#3a2a1e', '#6a5038', '#1a1614', '#8a7a64', '#c0a880', '#4a3a3a', '#4a4e56', '#2e3a2c', '#7a3a2a', '#d8c8a8'],
  coat: ['#5a4a3a', '#2e3a4a', '#6a3a2a', '#3a4a32', '#7a6a58', '#4a2a3a', '#2a2622'],
  shirt: ['#d8cdb4', '#8a9ab0', '#b04a3a', '#e8e4dc', '#6a7a5a'],
  pants: ['#3a3024', '#2a2a30', '#5a4a3a', '#4a3a2e'],
  eyes: ['#3a2a1a', '#4a6a8a', '#5a7a4a', '#6a5030'],
};

/* Döneme göre giyim (randomLook, o yılın modası): her dönem aynı sayıda seçim yapar, yalnızca listeler değişir (tohumla
   üretilen kasaba sakinlerinin adı ve öbür özellikleri bozulmasın). 1910'dan sonra erkeklerde fötr ve kasket, kadınlarda
   çan şapka; koyu takım renkleri, uzun palto azalır. 1935'ten sonra şapkasızlar çoğalır, gömlekler açık renklenir.
   Oyuncunun kendi görünümü değişmez. */
const LOOK_ERAS = [
  { y: 1890, long: 0.3,
    hatM: ['cowboy', 'cowboy', 'bowler', 'flat', 'wide', 'none', 'boss', 'straw', 'boss', 'fur', 'top'], hatF: ['none', 'none', 'wide', 'bowler', 'cowboy', 'bonnet', 'bonnet', 'straw'],
    coat: LOOKS.coat, shirt: LOOKS.shirt, pants: LOOKS.pants },
  { y: 1910, long: 0.12,
    hatM: ['fedora', 'fedora', 'bowler', 'flat', 'flat', 'none', 'fedora', 'straw', 'cowboy', 'bowler', 'boss'], hatF: ['none', 'cloche', 'cloche', 'wide', 'none', 'cloche', 'straw', 'bonnet'],
    coat: ['#3a3a40', '#2e3a4a', '#4a4036', '#5a5650', '#2a2622', '#4a3a3a', '#3e4a5a'], shirt: ['#e8e4dc', '#d8d4cc', '#c8d0d8', '#e8e4dc', '#b0a898'],
    pants: ['#2a2a30', '#3a3a40', '#4a4036', '#2e3440'] },
  { y: 1935, long: 0.05,
    hatM: ['fedora', 'none', 'fedora', 'flat', 'none', 'none', 'fedora', 'cowboy', 'none', 'fedora', 'straw'], hatF: ['none', 'none', 'cloche', 'none', 'none', 'cloche', 'straw', 'none'],
    coat: ['#4a4e56', '#2e3a4a', '#6a5e4e', '#5a5a5e', '#3a4a5a', '#7a6a5a', '#4a3e3a'], shirt: ['#e8e4dc', '#b8c8d8', '#d8e0d0', '#e0d0c0', '#c8b8d0'],
    pants: ['#3a3a40', '#4a4a50', '#5a5048', '#2e3440'] },
];
const lookEra = (y) => { let e = LOOK_ERAS[0]; for (const E of LOOK_ERAS) if (y >= E.y) e = E; return e; };

/* Görünüme göre saç stili adı (kadın ve erkek adları ayrı) */
const hairStyleN = (look, i = look.hairStyle) => (look.sex === 'f' ? LOOKS.hairStyleF : LOOKS.hairStyle)[i] || LOOKS.hairStyle[0];
/* Şapkanın görünen rengi: hasır kendi renginde, öbürleri seçilen renkte */
const hatColor = (hat, col) => (hat === 'straw' ? '#d4ba7a' : col);

const NAMES = {
  m: ['John', 'Arthur', 'William', 'Samuel', 'Thomas', 'Jesse', 'Wyatt', 'Levi', 'Eli', 'Jacob', 'Henry', 'Charles', 'Amos', 'Cyrus', 'Caleb', 'Virgil', 'Clay', 'Hosea', 'Otis', 'Walter', 'Isaac', 'Frank', 'Hank', 'Buck', 'Jeb', 'Luther', 'Enoch', 'Morgan'],
  f: ['Sadie', 'Abigail', 'Mary', 'Clara', 'Martha', 'Annie', 'Eliza', 'Grace', 'Rose', 'Hattie', 'Lillian', 'Molly', 'Josephine', 'Tilly', 'Emma', 'Ruth', 'Belle', 'Cora', 'Ida', 'Nellie', 'Olive', 'Pearl', 'Etta', 'Ada'],
  last: ['Hollister', 'Callahan', 'Pruitt', 'Hayes', 'Whitmore', 'Brandt', 'Tolliver', 'Kincaid', 'Harper', 'Bennett', 'Carver', 'Dawson', 'Holloway', 'McCoy', 'Pritchard', 'Quinn', 'Reyes', 'Sawyer', 'Tanner', 'Walsh', 'Barlow', 'Colter', 'Ramsey', 'Boone', 'Cassidy', 'Fletcher', 'Garrett', 'Lockhart'],
};

/* NPC konuşmaları */
/* Selamlaşmalar: günün saatine, havaya, role ve tanışıklığa göre. {ad} = oyuncunun adı, {kasaba} = bulunulan yer */
const GREETS = {
  kid: [
    "Islık çalmayı biliyor musun?",
    "Boyum uzayınca ben de öyle bir şapka alacağım.",
    "Beni gördüğünü söyleme. Saklanıyorum.",
  ],
  plain: [
    "Selam. Bugün işler nasıl?",
    "İyiyim, sağ ol. Senden ne haber?",
  ],
  pious: [
    "Sağ salim gelmişsin, çok şükür.",
    "Yolun açık olsun. Duam seninle.",
  ],
  gossip: [
    "Gel hele. Yolda birine rastladın mı?",
    "Sana da anlatmışlar mı? Yok, benden duyma.",
    "Selam. Sende ne haber var?",
  ],
  shy: [
    "Şey… Merhaba. Bana mı seslendin?",
    "Affedersin, yolunu kapattım galiba.",
    "Selam. İsmini kaçırdım, kusura bakma.",
  ],
  grumpy: [
    "Duydum, duydum. Ne var?",
    "Bugün pek havamda değilim.",
    "Bir dakika olsun kafamı dinleyeyim.",
  ],
  jolly: [
    "Şu gülüşüme bakma, cebimde beş kuruş yok.",
    "Gel, iyi bir haber ver de keyfim yerine gelsin.",
    "Islığımı duydun mu? Sonunu hâlâ tutturamıyorum.",
  ],
  morning: ["Günaydın. Kahvenin kokusu buraya kadar geliyor.", "Ben daha gözümü açamadım. Sen yola düşmüşsün.", "Günaydın. İyi uyudun mu bari?", 'Günaydın.', 'Günaydın, yabancı.', 'Hayırlı sabahlar.', 'Erkencisin bakıyorum.', 'Sabahın köründe nereye böyle?', 'Günaydın. Kahveni içtin mi?',
    'Horozlar bile yeni uyandı.', 'Güzel bir sabah, değil mi?', 'Sabah sabah yollara düşmüşsün.', 'Günaydın dostum, gün sana güzel geçsin.', 'Sabah ayazı insanın kemiğine işliyor.', 'Hayırlı işler.'],
  day: ["Selam. Biraz soluklanacak mısın?", "Kusura bakma, dalmışım. Ne haber?", "Geç bakalım, yol senin.", 'İyi günler.', 'Tünaydın.', 'Merhaba, yabancı.', 'Nasılsın dostum?', 'Güneş tepede, gölge bul kendine.', 'Selam.', 'Öğle sıcağında ne geziyorsun?',
    'Allah\'a emanet.', 'İyi günler, bayım.', 'Yolun açık olsun.', 'Hava bugün güzel, değil mi?', 'Başın belada değildir umarım.', 'Hoş geldin.', 'Buralarda yeni misin?'],
  evening: ["Akşam oldu mu? Saatim yine durmuş.", "Eve dönüyorsan selam söyle.", "Ben de tam paydos edecektim. İyi akşamlar.", 'İyi akşamlar.', 'Akşamın hayrolsun.', 'Güneş batıyor, yakında karanlık basar.', 'İyi akşamlar, yabancı.', 'Günün yorgunluğu yüzünden okunuyor.',
    'Akşam yemeğine geç kalma.', 'Saloonda bu akşam kalabalık olur.', 'Hava serinledi nihayet.', 'Akşam ezanı gibi sessiz her yer.', 'İyi akşamlar dostum, yolun açık olsun.'],
  night: ["Yavaş konuşalım. Millet uyudu.", "Karanlıkta çıkaramadım seni. İyi geceler.", "Bir ben kaldım sanıyordum ayakta.", 'İyi geceler.', 'Bu saatte ne işin var dışarıda?', 'Gece yarısı yollarda dolaşılmaz, yabancı.', 'Hayırlı geceler.', 'Uykun yok mu senin?',
    'Karanlıkta kimseye güvenme.', 'Kurtlar uluyor, dikkatli ol.', 'Geç oldu. Evine git.', 'Fenerin var mı? Yollar zifiri karanlık.', 'Şşşt, herkes uyuyor.'],
  rain: ["Şapkamın içi bile ıslandı.", "Çamura dikkat. Az önce ben kaydım.", 'Bu yağmur hiç dinmeyecek galiba.', 'Sırılsıklam olmuşsun.', 'Toprak susamıştı, iyi oldu bu yağmur.', 'Çamurda dikkat et, atın kayar.', 'Şemsiyen yok mu senin?'],
  snow: ['Kemiklerime kadar dondum.', 'Kalın giyin, bu soğuk adam öldürür.', 'Kar yolları kapatacak yakında.', 'Ateşin başından ayrılmamalı bu havada.'],
  hot: ['Bu sıcak insanı öldürür.', 'Suyun var mı yanında? Bol iç.', 'Güneş kafamı kaynatıyor.', 'Gölge bul kendine, yabancı.'],
  known: ["{ad}, sesinden tanıdım seni.", "Bir süredir denk gelmiyorduk, {ad}.", "İyi gördüm seni, {ad}.", 'Yine sen, {ad}!', 'Ooo {ad}, hoş geldin!', 'Seni görmek ne güzel, {ad}.', 'Nasıl gidiyor {ad}? Uzun zaman oldu.', '{ad}! Sağ salim dönmüşsün.', 'Bizim {ad} geldi!'],
  again: ["Bir şey mi unuttun?", "Buyur, dinliyorum.", "Söyleyecektim de… Neyse, aklımdan çıktı.", "Sen de mi aynı yerde dönüp duruyorsun?", "Az önce lafını kestim galiba. Söyle.", 'Az önce selamlaşmıştık ya.', 'Evet, evet, merhaba yine.', 'Hâlâ buradasın demek.', 'Bir şey mi istiyorsun?', 'Bugün ikinci kez görüyorum seni.'],
  law: ['Başını beladan uzak tut, evlat.', 'Gözüm üzerinde, yabancı.', 'Kasabamda sorun istemem.', 'Silahını kılıfında tut.', 'Kanun burada benim.', 'Sakin bir gün. Öyle kalsın.'],
  clerk: ['Hoş geldiniz! Neye bakmıştınız?', 'Buyurun, bir şey mi lazım?', 'Taze mallar geldi bugün.', 'Veresiye yok, baştan söyleyeyim.', 'Rahatınıza bakın, acele yok.'],
  nomad: ['Ateşimize hoş geldin.', 'Yolcu yolunda gerek.', 'Uzun yoldan mı geliyorsun?', 'Kervanımız her yıl başka yerde.', 'Otur biraz, hikâye anlat.'],
  traveler: ['Yolun açık olsun.', 'Bu yollarda haydut çok, dikkat et.', 'Kasabaya daha ne kadar var?', 'Atın yorgun görünüyor.', 'Selam, yolcu.'],
  farmer: ['Ekinler bu yıl iyi.', 'Toprak insanı yorar ama doyurur.', 'Çitlerime dikkat et, yabancı.', 'İnekleri korkutma sakın.'],
  reply: {
    morning: ['Günaydın.', 'Hayırlı sabahlar.', 'Günaydın, dostum.', 'Sabah şerifleriniz hayrolsun.'],
    day: ['İyi günler.', 'Merhaba.', 'Nasıl gidiyor?', 'Selam dostum.', 'Tünaydın.'],
    evening: ['İyi akşamlar.', 'Akşamınız hayrolsun.', 'İyi akşamlar, dostum.'],
    night: ['İyi geceler.', 'Hayırlı geceler.', 'Geç oldu, biliyorum.'],
  },
};
const LINES = {
  greet: ['İyi günler.', 'Selam, yabancı.', 'Hava bugün güzel, değil mi?', 'Hoş geldin.', 'Nasılsın dostum?', 'Merhaba.', 'Allah\'a emanet.', 'Başın belada değildir umarım.'],
  greetLow: ['Senin gibilerden uzak dururum.', 'Ne bakıyorsun?', 'Yoluna git.', 'Kanun kaçağı...', 'Sana güvenmiyorum.'],
  greetHigh: ['Seni tanıyorum! İyi bir insansın.', 'Sizin gibi insanlar bu kasabayı güzelleştiriyor.', 'Şapkamı çıkarıyorum efendim.'],
  antag: ['Ne dedin sen?!', 'Kendine dikkat et!', 'Beni kızdırma!', 'Sen kim oluyorsun?', 'Bunu ödeyeceksin!'],
  flee: ['İmdat!', 'Şerif! Şerif!', 'Yapma, yalvarırım!', 'Kaçın!'],
  robbed: ['Al, al! Hepsi bu!', 'Lütfen canımı bağışla!', 'Tamam, tamam, sakin ol...'],
  dirty: ['Uff, bu koku ne?', 'Bir banyo yapsan fena olmaz.', 'Leş gibi kokuyorsun.'],
  drunk: ['Sarhoş musun sen?', 'Git de ayıl biraz.'],
  law: ['Dur! Kanun adına!', 'Silahını bırak!', 'Teslim ol!', 'Ateş serbest!'],
  arrest: ['Eller yukarı!', 'Kanun adına tutuklusun!', 'Silahını bırak ve teslim ol!', 'Yavaş ol, kimse ölmek zorunda değil.', 'Dur olduğun yerde!', 'Teslim ol, cezanı öde, herkes evine gitsin.'],
  witness: ['Şerif! Şerif!', 'Yardım edin! Kanuna haber verin!', 'Gördüm! Her şeyi gördüm!', 'Şerifi çağırın!', 'Kanun nerede?!'],
  witnessHold: ['Ateş etme! Lütfen!', 'Tamam, tamam! Durdum!', 'Beni vurma!'],
  silenced: ['Tamam! Kimseye bir şey söylemeyeceğim!', 'Hiçbir şey görmedim, yemin ederim!', 'Ağzımı açmam, söz!'],
  bribed: ['Ne gördüğümü unuttum bile.', 'Bu para iyi gelir... Ben bir şey görmedim.', 'Sen hiç burada değildin, dostum.'],
  // rüşvet (js/influence.js): oyuncunun teklifi, kabul eden, pazarlığa yanaşmayan ve dürüst kanun adamı
  bribeOffer: ['Bu dosyayı unutalım, şerif.', 'Belki bu, sorunu çözer.', 'Aramızda kalsın.', 'Kasabanın sana ihtiyacı var; benim de.'],
  lawBribed: ['Ben bir şey görmedim, efendim.', 'Dosya mı? Hangi dosya?', 'İyi günler. Kimseye bir şey söylemem.'],
  lawGreedy: ['Bu kadarla olmaz.', 'Bugün olmaz. Başka zaman.', 'Bu iş bana pahalıya patlar.'],
  lawRefuse: ['Beni satın alamazsın!', 'Rüşvet mi? Bunu da dosyana yazıyorum!', 'Bu yıldızı parayla takmadım!'],
  infSilent: ['Onun işine karışmam.', 'Ben bir şey görmedim.', 'Belaya bulaşmam.'],
  payOffer: ['Kasabanın huzuru ikimize de iyi gelir; masrafı benden.', 'Seninle uzun bir dostluk kurmak isterim, şerif.', 'Adamlarına iyi bakarım. Sen de bana.'],
  payDeal: ['Anlaştık. Gözüm sende olmayacak.', 'Sen başımı ağrıtma, ben de seninkini.', 'Ödemeler aksamasın, yeter.'],
  payCut: ['Pişman olacaksın.', 'Bunu unutmam.', 'Peki. Artık kendi başınasın.'],
  lookAway: ['Bir şey görmedim.', 'Hadi, uzaklaş buradan.', 'Bu sefer görmedim say.'],
  maskLaw: ['Maskeni çıkar, yabancı!', 'O bez yüzünde ne arıyor? Çıkar onu!', 'Kasabada maskeli dolaşmak yasak, bilesin.'],
  maskTown: ['Neden maskelisin?', 'Tanrım, bir haydut!', 'Maskeli biri... Uzak dur benden.', 'Yüzünü neden saklıyorsun?'],
  reported: ['Şerif, adamı gördüm! Tarif edeyim...', 'Şu tarafa kaçtı, şerif!'],
  bandit: ['Öldürün şunu!', 'Parasını alın!', 'Bu yoldan sağ çıkamayacaksın!', 'Sıkın!'],
  rumor: [
    'Kuzeydeki dağlarda sıcak sular varmış, yaşlıların ağrılarına iyi gelirmiş.',
    'Çölde gökten bir taş düşmüş diyorlar. Göktaşı parçaları servet değerindeymiş.',
    'Bataklıkta bir cadı yaşarmış; iksirleri ölüyü bile diriltirmiş.',
    'Doğu kıyısında bir gemi karaya oturmuş. Yükünü kimse almamış.',
    'Kanyonda devasa kemikler bulunmuş. Ejderha kemiği diyenler var.',
    'Terk edilmiş madende hala gümüş varmış ama içeri girenler geri dönmemiş.',
    'Hollow Rock\'ta salgın herkesi silip süpürmüş. Geceleri ışıklar görünürmüş.',
    'Nehirlerde altın eleyenler iyi para kazanıyor. Dağ derelerini dene.',
    'Kurtlar geceleri kuzey ormanlarında sürü halinde avlanır. Dikkatli ol.',
    'Harlow\'daki tapu dairesinde satılık bir çiftlik var diyorlar.',
    'Şeriflerin panosunda yeni ödül ilanları var.',
  ],
};

const HEADLINES = [
  ['DEMİRYOLU BATIYA UZANIYOR', 'Yeni hat Silver Ridge dağlarını aşarak madencilere umut oldu. Yatırımcılar Saint Clement borsasında bayram ediyor.'],
  ['KANYONDA TREN SOYGUNU', 'Maskeli haydutlar posta vagonunu boşalttı. Şerif, ele başının Kızıl Çakallar çetesinden olduğunu düşünüyor.'],
  ['ALTIN BULUNDU!', 'Dağ derelerinde altın eleyen bir göçmen, bir haftada bir yıllık kazancı kadar altın buldu. Nehirlere akın başladı.'],
  ['KURAKLIK SIĞIRCILARI VURDU', 'Big Sky ovalarında otlaklar kurudu. Sığır fiyatları düşerken kasaplar et fiyatlarını artırdı.'],
  ['GÖKTEN ATEŞ DÜŞTÜ', 'Sundown çölünde çobanlar gece yarısı gökyüzünü yaran bir ateş topu gördüklerini anlatıyor.'],
  ['BATAKLIKTA KAYIP AVCI', 'Cypress Bend yakınlarında kaybolan tuzakçıdan hâlâ haber yok. Yerliler timsahlardan şüpheleniyor.'],
  ['KURT SÜRÜLERİ ÇOĞALDI', 'Cedar Falls keresteciler birliği, gece ormana girilmemesi konusunda uyardı.'],
  ['SİRK KASABAYA GELİYOR', 'Profesör Harriet\'in gezici gösterisi bu yaz Harlow\'a uğrayacak. Fil ve ateş yutan adam bekleniyor!'],
  ['YENİ ŞERİF ATANDI', 'Dust Creek\'e atanan yeni şerif, kasabayı kanunsuzlardan temizleyeceğine yemin etti.'],
  ['DOKTORDAN UYARI', 'Çiğ et ve bataklık suyu dizanteriye yol açıyor. Suyu kaynatın, eti iyi pişirin.'],
  ['ARAZİ SATIŞLARI PATLADI', 'Hükümetin yeni çiftçi yasasıyla ovadaki araziler hızla sahiplerini buluyor.'],
];
const SEASONS = ['İlkbahar', 'Yaz', 'Sonbahar', 'Kış'];
const SEASON_TEMP = [0, 8, -2, -12];

/* Kamp tarifleri */
const RECIPES = [
  { id: 'cook_game', n: 'Av Eti Pişir', need: { raw_game: 1 }, out: { cooked_game: 1 } },
  { id: 'cook_big', n: 'Biftek Pişir', need: { raw_big: 1 }, out: { cooked_big: 1 } },
  { id: 'cook_bird', n: 'Kuş Eti Pişir', need: { raw_bird: 1 }, out: { cooked_bird: 1 } },
  { id: 'cook_fish', n: 'Balık Pişir', need: { raw_fish: 1 }, out: { cooked_fish: 1 }, anyFish: true },
  { id: 'stew', n: 'Güveç Yap', need: { raw_game: 1, corn: 1, oregano: 1 }, out: { stew: 1 } },
  { id: 'coffee', n: 'Kahve Demle', need: { mint: 1, sage: 1 }, out: { coffee: 1 } },
  { id: 'herbal', n: 'Bitki Toniği', need: { ginseng: 1, yarrow: 2 }, out: { herbal_tonic: 1 } },
  { id: 'stamina', n: 'Enerji Toniği', need: { ginseng: 1, mint: 1, milkweed: 1 }, out: { stamina_tonic: 1 } },
  { id: 'bandage', n: 'Bandaj Hazırla', need: { yarrow: 1, milkweed: 1 }, out: { bandage: 1 } },
  { id: 'antidote', n: 'Panzehir', need: { snake_skin: 1, sage: 2 }, out: { antidote: 1 } },
  { id: 'torch', n: 'Meşale Yap', need: { firewood: 1, bandage: 1 }, out: { torch: 2 } },
  { id: 'molotov', n: 'Molotof Hazırla', need: { whiskey: 1, bandage: 1 }, out: { molotov: 1 } },
  { id: 'arrows', n: 'Ok Yap (x5)', need: { feather: 3 }, outAmmo: { arrow: 5 } },
];
