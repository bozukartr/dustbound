'use strict';
/* ==========================================================
   HİKÂYE FİLMİ — kurgu listesi (tools/story-film/run.js)
   Her satır bir sahne: film (Film.add adı), o (sahnenin girdisi), at (oyuncunun yeri), go (oyunun kendi işlevi başlatır),
   ans (verilen cevaplar, sırayla), in/out (kesilecek yer: sayı saniye, 's1' ikinci çekimin başı, 's-1' son çekimin başı),
   vo (üstüne bindirilen Silas cümlesi: [saniye, TALE_SAY adı]), fi/fo (kurguda eklenen açılma/kararma), bol (bölüm adı, TR|EN)
   ========================================================== */
const H = [20212, 41470];   // Hollow Rock'a bakan tepe: Silas'ın ateşi
module.exports = [
  { id: 'acilis', film: 'acilis', out: 's-1', fo: 1.6, bol: '1876|1876' },
  { id: 'baslik', film: 'k_baslik' },
  { id: 'yola', film: 'k_yola', bol: 'Yola çıkış|Setting out' },
  { id: 'varis', film: 'varis', at: 'harlow', out: 's1', fo: 0.8 },
  { id: 'salon', go: 'salon', in: 0.9, out: 5.0, fi: 0.5, fo: 0.8, vo: [1.0, 'sarki'] },
  { id: 'ates1', film: 'k_ates1' },
  { id: 'banka', film: 'k_banka', bol: 'Beş yabancı|Five strangers' },
  { id: 'garrick1', film: 'yuz', o: { who: 'garrick', key: 'garrick1', town: 'stclement' }, in: 1.6 },
  { id: 'tren', go: 'tren', kart: 0, in: 0.95, out: 4.85, fi: 0.5, fo: 0.7, vo: [0.9, 'tren'] },
  { id: 'reyes1', film: 'k_reyes', ans: [/Neden/] },
  { id: 'araba', go: 'araba', in: 0.95, out: 4.85, fi: 0.5, fo: 0.7 },
  { id: 'serif', film: 'k_serif' },
  { id: 'reddick1', film: 'yuz', o: { who: 'reddick', key: 'reddick1', town: 'fortmercy' }, in: 1.6, hour: 21 },
  { id: 'kar', film: 'k_kar', season: 3, bol: 'Tepedeki ateş|The fire on the hill' },
  { id: 'isik', film: 'k_isik' },
  { id: 'mektup', film: 'k_mektup', kagit: 'mektup' },
  { id: 'silah', film: 'k_silah' },
  { id: 'uyanis', film: 'uyanis', o: { b: 'stclement/doctor' } },
  { id: 'marsh2', film: 'yuz', o: { who: 'marsh', key: 'marsh2', town: 'stclement' }, in: 2.0, ans: [/Bilmiyorum/] },
  { id: 'tepe', film: 'k_tepe', o: { at: H } },
  { id: 'kilise', film: 'k_kilise' },
  { id: 'oakes1', film: 'yuz', o: { who: 'oakes', key: 'oakes1', town: 'millbrook' }, in: 1.6, ans: [/Francis kim/] },
  { id: 'giris', film: 'k_giris', bol: 'Hollow Rock|Hollow Rock' },
  { id: 'tas', film: 'tas', at: 'tas', hour: 18.6, in: 's1', out: 's-1', fi: 0.8, fo: 1.6 },
  { id: 'tutanak', film: 'k_tutanak', kagit: 'tutanak', bol: 'Beş imza|Five signatures' },
  { id: 'garrick2', film: 'yuz', o: { who: 'garrick', key: 'garrick2', town: 'stclement' }, ans: [/Otuz bir kişi/, /Hesabını kapat/] },
  { id: 'marsh3', film: 'yuz', o: { who: 'marsh', key: 'marsh3', town: 'stclement' }, ans: [/imzaladın/, /Dört/, /birlikte/] },
  { id: 'oakes2', film: 'yuz', o: { who: 'oakes', key: 'oakes2', town: 'millbrook' }, ans: [/Bağışlandın/] },
  { id: 'reddick2', film: 'yuz', o: { who: 'reddick', key: 'reddick2', town: 'fortmercy' }, hour: 21, ans: [/babamdı/, /otuz mezar/] },
  { id: 'reyes2', film: 'yuz', o: { who: 'reyes', key: 'reyes2' }, ans: [/Silas kim/, /Yarın sabah/] },
  { id: 'ates', film: 'ates', o: { at: H }, out: 's-1', fo: 1.4, bol: 'Ateşin başı|By the fire', ans: [/Kiminle/, /Mezarda/, /Ben kimim/, /Adımı neden/, /Neden beni/, /Yalan/, /Pişman/, /Neden bunca/, /yok\)/, /ikimizi/] },
  { id: 'yaz', film: 'k_yaz', o: { at: H }, bol: 'Son|The end' },
  { id: 'sonkis', film: 'sonkis', o: { at: H }, at: [20240, 41500], season: 3, in: 's1', out: 's-1', fi: 1.0, fo: 1.4 },
  { id: 'son', film: 'k_son' },
  { id: 'bitis', film: 'k_bitis' },
];
/* Ana tema (audio/main-theme.mp3): T(sahne, pay) sahnenin filmdeki yeri; music: filmlerin temayı başlattığı anlar.
   from: parçanın neresinden, in/out: yükselme ve sönme süresi */
module.exports.MUSIC = (T, music) => {
  const at = (id) => (music.find(m => m.id === id) || { t: T(id) }).t;
  return [
    { t: at('acilis'), to: T('salon') + 1.0, from: 0, vol: 0.34, in: 5, out: 5 },
    { t: at('ates'), to: T('sonkis') + 0.5, from: 0, vol: 0.32, in: 5, out: 5 },
    { t: T('son', 0.28), to: T('bitis', 1), from: 0, vol: 0.42, in: 5, out: 5 },
  ];
};
