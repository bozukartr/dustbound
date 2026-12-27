'use strict';
/* ==========================================================
   FRONTIER'S END — kırdaki karşılaşmalar (G nesnesine eklenir; spawnEvent'ten başlar, js/systems.js)
   Yerde yatan kişi: 12 ayrı durum (vurulmuş, yılan sokmuş, attan düşmüş, susuz, ateşli, aç, sızmış, numara yapan, kapana
   basmış, donmuş, soyulup bağlanmış, hayvan saldırmış). Her birinin duruşu, sözü, istediği ve sonu ayrıdır.
   Yolda karşılaşılanlar: çalgıcı, altın arayıcısı, yolunu şaşıran, gezgin vaiz, avcı, yazı turacı, atı kaçan, yas tutan,
   kaçak mahkûm, yarışçı, fotoğrafçı.
   Seçim tekrar etmez: son altı tür yeniden gelmez (evLast, kayıtta). Yer ve mevsim de sayılır: donan dağda, susuz çölde.
   Alanlar: ev = { type: 'enc', k, s: kişi, st }; kişi e.eventType = 'enc'. Oyuncu uzaklaşınca toplanır.
   ========================================================== */
const ENC = { FAR: 1500, CALL: 190, KEEP: 6, RACE: { D: [620, 820], WIN: 46, SPD: 176, BET: 2 }, STRAY: [320, 560] };
const has1 = (L) => L.find(id => G.player.has(id));
/* yerde yatanlar. w ağırlık, at(h) yer ve saat (h iklim: 0 soğuk, 1 sıcak), ok kurtulunca söyledikleri, lie 0 kanlı, 1 uyur gibi, 2 kıvranarak, 3 oturur, 4 bağlı; need istenen
   eşya (food: herhangi bir yiyecek, water: matara), act eylemin adı, hold basma süresi */
const FALLEN = {
  shot:   { w: 3, lie: 0, need: ['bandage', 'health_cure', 'herbal_tonic'], act: () => Tr('Yarasını Sar'), say: () => [Tr('Yardım et... vuruldum. Paramı alıp kaçtılar.'), Tr('Kurşun omzumda kaldı. Bezin var mı?'), Tr('Bir kart masası yüzünden. Bir kart masası...')], ok: () => [Tr('Titremiyor elin. Doktor musun sen?'), Tr('Bir dahaki sefere erken pas geçerim.'), Tr('Kasabaya kadar dayanırım artık. Sağ ol.')] },
  snake:  { w: 3, lie: 2, at: (h) => h > 0.35, need: ['antidote', 'snake_oil', 'herbal_tonic'], act: () => Tr('Panzehir Ver'), say: () => [Tr('Yılan! Baldırımdan! Daha şurada!'), Tr('Çıngırağını duydum da... ben kuş sandım.'), Tr('Bacağımı hissetmiyorum. Panzehir... lütfen.')], ok: () => [Tr('Çizme alacağım. Uzun çizme.'), Tr('Karıncalanma geçiyor. Sana borçlandım.'), Tr('O yılanı bir görürsem özür dileyeceğim.')] },
  fall:   { w: 3, lie: 2, horse: 1, need: ['bandage', 'liniment'], act: () => Tr('Bacağını Sar'), say: () => [Tr('At tavşandan ürktü. Koca at, küçücük tavşan.'), Tr('Bacağım tutmuyor. Atım da bana bakıyor öyle.'), Tr('Eyerin kayışını sıkmayı unutmuşum. Gülme.')], ok: () => [Tr('Beni eyere çıkar, gerisini o bilir.'), Tr('Atıma da teşekkür edeyim, kaçıp gitmedi.')] },
  thirst: { w: 2, lie: 1, at: (h) => h > 0.6, need: 'water', act: () => Tr('Su Ver'), say: () => [Tr('Su... bir yudum...'), Tr('Üç kuyu gördüm. Üçü de yokmuş.'), Tr('Mataram delikmiş. Dün öğrendim.')], ok: () => [Tr('Suyun tadı varmış. Unutmuşum.'), Tr('Yavaş içeyim, değil mi? Yavaş...')] },
  fever:  { w: 2, lie: 1, need: ['quinine', 'herbal_tonic', 'health_cure'], act: () => Tr('İlaç Ver'), say: () => [Tr('Üşüyorum. Güneşin altında üşüyorum.'), Tr('Anne? Kapıyı kapat, cereyan yapıyor.'), Tr('Ateşim üç gündür düşmedi. Yaklaşma istersen.')], ok: () => [Tr('Sen annem değilsin. Ama eline sağlık.'), Tr('Terledim. İyi bu, değil mi?')] },
  hungry: { w: 2, lie: 3, need: 'food', act: () => Tr('Yiyecek Ver'), say: () => [Tr('İki gündür ot çiğniyorum. Tavsiye etmem.'), Tr('Kemerimi yemeyi düşünüyordum. Hangi ucundan başlasam?'), Tr('Bir lokma ekmeğin var mı? Çalışırım karşılığında.')], ok: () => [Tr('Konuşmam birazdan. Ağzım dolu.'), Tr('Kasabaya varınca iş bulacağım. Söz.')] },
  drunk:  { w: 2, lie: 1, act: () => Tr('Uyandır'), hold: 0.8, say: () => [Tr('Hrrr... iki şeker... hrrr...'), Tr('Kapat perdeyi, Martha...'), Tr('Ben sarhoş değilim. Yer eğik.')], ok: () => [Tr('Burası neresi? Ben dün Dust Creek\'teydim!'), Tr('Şapkam nerede? Atım nerede? Benim atım var mıydı?'), Tr('Sessiz konuş. Kuşlara da söyle.')] },
  faker:  { w: 2, lie: 1, act: () => Tr('Yardım Et'), say: () => [Tr('Ah... ah... şuram ağrıyor. Biraz daha yaklaş.'), Tr('Ölüyorum galiba. Cüzdanın yanında mı, ne olur ne olmaz?'), Tr('Bacağım kırık! Şey, öbür bacağım.')], ok: () => [Tr('Çıkın çocuklar! Bu da yuttu!'), Tr('Kusura bakma, ekmek parası!')] },
  trap:   { w: 2, lie: 2, act: () => Tr('Kapanı Aç'), hold: 2.2, say: () => [Tr('Kendi kurduğum kapan. Kimseye anlatma.'), Tr('Yayı tek başıma açamıyorum. İki el daha lazım.'), Tr('Tilki için kurmuştum. Tilki şurada durup güldü.')], ok: () => [Tr('Ayak yerinde, onur değil.'), Tr('Bunu al. Tilkinin payı.')] },
  cold:   { w: 3, lie: 3, at: (h) => h < 0.32, need: ['whiskey', 'coffee', 'fine_coffee', 'matches', 'lighter'], act: () => Tr('Isıt'), say: () => [Tr('Parmaklarımı saydım. On taneydi. Şimdi emin değilim.'), Tr('Kibritlerim ıslandı. Hepsi.'), Tr('Uyumayacağım. Uyumayacağım. Uyu...')], ok: () => [Tr('Burnum acıyor. Ne güzel, acıyor!'), Tr('Güneyde bir kuzenim var. Yarın yola çıkıyorum.')] },
  tied:   { w: 3, lie: 4, act: () => Tr('İpini Çöz'), hold: 1.4, say: () => [Tr('Çizmelerimi bile aldılar! Çöz şunu!'), Tr('Hey! Ağacın dibine bak! Buradayım!'), Tr('Dün geceden beri karıncalarla konuşuyorum.')], ok: () => [Tr('Üç kişiydiler. Biri benim şapkamı takıyor.'), Tr('Düğümü iyi atmışlar, hakkını yemeyeyim.')] },
  beast:  { w: 2, lie: 0, need: ['bandage', 'health_cure', 'herbal_tonic'], beast: 1, act: () => Tr('Yarasını Sar'), say: () => [Tr('Sessiz ol. Daha gitmedi.'), Tr('Yavrusunu görmedim. Yemin ederim görmedim.'), Tr('Tüfeğim ağacın öbür yanında. Ben bu yanında.')], ok: () => [Tr('Onun dağıymış. Ben anladım.'), Tr('Bu izi torunlarıma ayı diye anlatırım. Neyse ne.')] },
};
/* yolda karşılaşılanlar */
const MEET = {
  music:  { w: 2, say: () => [Tr('Bir ezgi isteyen var mı? Kuşlar beğenmedi.'), Tr('Bu türküyü burada yazdım. Adı daha yok.')] },
  gold:   { w: 2, at: (h) => h < 0.8, say: () => [Tr('Yaklaşma! Bu dere benim! ...Tamam, yaklaş.'), Tr('Yirmi yıldır bugün bulacağım diyorum.')] },
  lost:   { w: 3, say: () => [Tr('Affedersin! Haritayı ters tutmuşum galiba.'), Tr('Güneşi sağıma aldım, sonra güneş yer değiştirdi.')] },
  preach: { w: 2, say: () => [Tr('Yolcu! Bir dakikan var mı? Sonsuzluk bekler ama ben üşüyorum.'), Tr('Kilisem bu eyer. Çanı da atımın nalı.')] },
  hunter: { w: 2, say: () => [Tr('Postun varsa alırım. Yoksa hikâyeni dinlerim.'), Tr('Rüzgâr dönmeden konuşalım. Geyik duyuyor.')] },
  coin:   { w: 2, say: () => [Tr('Yazı mı, tura mı? Bir dolarına.'), Tr('Bugün bir taşla bile iddiaya girdim. Taş kazandı.')] },
  stray:  { w: 2, say: () => [Tr('Atımı gördün mü? Yürüyerek dönersem kardeşim bir yıl güler.'), Tr('Eyeri bir çözdüm, bir daha gören olmadı.')] },
  mourn:  { w: 2, say: () => [Tr('Sesini biraz kıs, olur mu? Kardeşim burada yatıyor.'), Tr('Her sonbahar gelirim. Yol uzuyor sanki.')] },
  convict:{ w: 1, say: () => [Tr('Bu çizgiler moda. Doğuda herkes giyiyor.'), Tr('Dur, dur! Kaçmıyorum. Yani... senden kaçmıyorum.')] },
  racer:  { w: 2, at: () => !!(G.player.riding && G.player.riding.kind === 'horse'), say: () => [Tr('Güzel at. Benimki kadar değil ama güzel.'), Tr('Şu ileriye kadar, iki dolarına. Var mısın?')] },
  photo:  { w: 1, at: () => !G.isNight, say: () => [Tr('Kıpırdama! ...Kıpırdadın. Baştan alalım.'), Tr('Bir portre? Yirmi beş sent. Gülmek serbest, tavsiye etmem.')] },
};

/* yanındaki küçük eşyalar: 3B modeli js/view3d.js kurar, 2B'de sade bir leke */
class EncProp extends Ent {
  constructor(x, y, type, ev, o = {}) { super(x, y); this.kind = 'encp'; this.type = type; this.event = ev; this.r = 0; this.low = true; this.keep = true; this.ang = o.ang || 0; this.n = o.n || 0; }
  update() {}
  draw(ctx) { const c = { stone: '#6a5a48', trap: '#5a5c60', tripod: '#4a3322', pan: '#6d7074', saddle: '#6a3f20', pack: '#7a6238', bottle: '#3f5a3a', snake: '#8a7a3a', cart: '#7a5230', rope: '#b49a68' }[this.type] || '#555'; Spr.circ(ctx, this.x, this.y, this.type === 'cart' ? 9 : 3, c); }
  build3(m, D3) {
    const C = D3.C, M = D3.MAT, k = this.type, W = C('#7a5a3a'), W2 = C('#5e4229'), S = C('#74777c'), S2 = C('#9a9da2'); m.set({ mat: M.SOLID, flags: 0, wind: 0, bone: 0 });
    const bottle = (x, z, a, c) => { const dx = Math.cos(a), dz = Math.sin(a); m.tube([x, 0.7, z], [x + dx * 2.2, 0.7, z + dz * 2.2], 0.62, 0.62, c, { seg: 8 }); m.tube([x + dx * 2.2, 0.7, z + dz * 2.2], [x + dx * 3.4, 0.7, z + dz * 3.4], 0.4, 0.24, c, { seg: 7 }); };
    if (k === 'stone') { m.ell(-5.5, 0.2, 0, 6.6, 1.5, 3.2, C('#6b4e3c'), { nu: 16, nv: 6 }); m.box(1.6, 4.4, 0, 0.42, 4.4, 0.42, W); m.box(1.6, 6.2, 0, 0.4, 0.42, 2.4, W2); for (let i = 0; i < 6; i++) m.ell(-9.5 + i * 1.9, 1.3, 2.9 * (i % 2 ? 1 : -1), 1.0, 0.7, 0.9, C(i % 2 ? '#8b867b' : '#9d988c'), { nu: 7, nv: 5 }); for (let i = 0; i < 4; i++) m.ell(0.3 + (i % 2) * 0.7, 1.7 + i * 0.12, -0.9 + i * 0.6, 0.42, 0.4, 0.42, C(['#e9c153', '#d8e0ea', '#c8506a', '#e9c153'][i]), { nu: 6, nv: 5 }); }
    else if (k === 'trap') { const q = 1.7; m.box(0, 0.4, 0, 3.4 * q, 0.3, 0.6, S); m.cyl(0, 0.3, 0, 1.3 * q, 0.4, S2, { seg: 12 }); for (const s of [-1, 1]) for (let i = 0; i <= 8; i++) { const a = -Math.PI / 2 + i / 8 * Math.PI, x = Math.sin(a) * 2.7 * q, h = 0.5 + Math.cos(a) * 1.9 * q, z = s * (0.5 + Math.cos(a) * 0.7 * q); m.box(x, h, z, 0.95, 0.42, 0.34, S); if (i % 2) m.tube([x, h, z], [x, h + 1.3, z * 0.55], 0.36, 0.08, S2, { seg: 5 }); } for (let i = 0; i < 6; i++) m.ell(6.4 + i * 1.4, 0.36, Math.sin(i * 1.7) * 0.8, 0.85, 0.3, 0.5, S, { nu: 6, nv: 4 }); m.cyl(14.8, 0, 0.6, 0.6, 2.8, W2, { seg: 6 }); }
    else if (k === 'tripod') { for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + 0.5; m.tube([Math.cos(a) * 3.6, 0, Math.sin(a) * 3.6], [Math.cos(a) * 0.5, 12.4, Math.sin(a) * 0.5], 0.3, 0.26, W, { seg: 6 }); } m.box(-0.4, 14.6, 0, 1.5, 2.3, 2.1, C('#7a4a2a')); m.box(-0.4, 17.0, 0, 1.6, 0.2, 2.2, C('#5a3420')); for (const x of [1.4, 2.1, 2.8]) m.box(x, 14.6, 0, 0.25, 1.9 - (x - 1.4) * 0.35, 1.7 - (x - 1.4) * 0.35, C('#2b2422')); m.box(3.4, 14.6, 0, 0.3, 1.5, 1.4, C('#7a4a2a')); m.tube([3.6, 14.6, 0], [4.7, 14.6, 0], 0.7, 0.75, C('#b08a34'), { seg: 12 }); m.tube([4.7, 14.6, 0], [4.8, 14.6, 0], 0.5, 0.5, C('#15181c'), { seg: 12 }); m.box(-2.0, 15.0, 0, 0.35, 2.1, 2.2, C('#201e22')); m.box(-5, 1.6, 3.4, 2.2, 1.6, 1.5, C('#4c2f1d')); m.box(-5, 2.6, 4.95, 0.5, 0.4, 0.1, C('#c8a13c')); }
    else if (k === 'pan') { m.cyl(0, 0.1, 0, 2.0, 0.9, S, { seg: 16, r2: 3.0 }); m.cyl(0, 0.9, 0, 2.6, 0.1, C('#5d4a34'), { seg: 16 }); for (let i = 0; i < 3; i++) m.ell(Math.sin(i * 2.4), 1.05, Math.cos(i * 2.4), 0.2, 0.14, 0.2, C('#f0c03c'), { nu: 6, nv: 4 }); m.tube([-5.6, 0.5, -3.4], [1.4, 0.6, -5.2], 0.34, 0.3, W, { seg: 7 }); m.tube([1.0, 0.6, -7.2], [1.5, 0.7, -5.2], 0.12, 0.5, S, { seg: 6 }); m.tube([1.5, 0.7, -5.2], [2.4, 0.6, -3.4], 0.5, 0.12, S, { seg: 6 }); m.cyl(-4.6, 0, 3.2, 1.7, 3.2, C('#6a5236'), { seg: 12, r2: 2.0 }); for (const h of [0.6, 2.5]) m.cyl(-4.6, h, 3.2, h > 1 ? 2.04 : 1.86, 0.3, S, { seg: 12 }); }
    else if (k === 'saddle') { const L = C('#74451f'), L2 = C('#54301a'); m.ell(0, 1.5, 0, 3.4, 1.5, 2.6, L, { nu: 14, nv: 7 }); m.ell(-2.8, 3.0, 0, 0.8, 1.2, 1.9, L2, { nu: 10, nv: 6 }); m.tube([2.6, 2.4, 0], [3.0, 4.4, 0], 0.55, 0.38, L2, { seg: 8 }); m.ell(3.0, 4.6, 0, 0.7, 0.35, 0.7, C('#b89a5a'), { nu: 8, nv: 5 }); for (const s of [-1, 1]) { m.box(0.2, 0.5, s * 3.3, 1.7, 0.18, 1.6, L2); m.box(0.4, 0.3, s * 5.4, 0.7, 0.16, 0.5, W); } m.box(-5.4, 0.4, 0.8, 2.4, 0.3, 2.2, C('#8a3428')); }
    else if (k === 'pack') { const T = C(['#7a6238', '#5d6a4a', '#6a4a52'][this.n % 3]); m.tube([-2.6, 1.3, 0], [2.6, 1.3, 0], 1.3, 1.3, T, { seg: 12 }); for (const x of [-1.5, 1.5]) m.tube([x - 0.2, 1.3, 0], [x + 0.2, 1.3, 0], 1.38, 1.38, C('#4a2f1c'), { seg: 12 }); m.ell(1.2, 1.4, 3.0, 1.7, 1.5, 1.4, C('#a58d64'), { nu: 10, nv: 7 }); m.ell(1.2, 2.9, 3.0, 0.6, 0.6, 0.5, C('#8d7550'), { nu: 7, nv: 5 }); }
    else if (k === 'bottle') { bottle(0, 0, 0.4, C('#46613c')); bottle(-1.6, 3.2, 2.2, C('#6a4a26')); bottle(3.4, 2.6, -1.1, C('#46613c')); m.cyl(-3.2, 0, -1, 0.65, 2.4, C('#6a4a26'), { seg: 9 }); m.cyl(-3.2, 2.4, -1, 0.42, 1.2, C('#6a4a26'), { seg: 8, r2: 0.24 }); }
    else if (k === 'snake') { let q = [2.4, 0.34, 0]; for (let i = 1; i <= 26; i++) { const a = i * 0.46, r = 2.4 - i * 0.055, p = [Math.cos(a) * r, 0.34 + i * 0.045, Math.sin(a) * r]; m.tube(q, p, 0.3 + 0.12 * Math.sin(i / 26 * 3), 0.3 + 0.12 * Math.sin((i + 1) / 26 * 3), C(i % 3 ? '#8d7a45' : '#4c3a22'), { seg: 7 }); q = p; } m.tube(q, [q[0] + 0.9, q[1] + 0.9, q[2] + 0.4], 0.34, 0.3, C('#8d7a45'), { seg: 7 }); m.ell(q[0] + 1.3, q[1] + 1.05, q[2] + 0.55, 0.7, 0.34, 0.46, C('#7a6838'), { nu: 8, nv: 5 }); }
    else if (k === 'rope') { for (let i = 0; i < 22; i++) { const a = i * 0.6, b = a + 0.6, r = 2.2 - (i % 11) * 0.03; m.tube([Math.cos(a) * r, 0.3 + i * 0.03, Math.sin(a) * r], [Math.cos(b) * r, 0.33 + i * 0.03, Math.sin(b) * r], 0.24, 0.24, C(i % 2 ? '#bda06a' : '#a98c58'), { seg: 5 }); } }
    else if (k === 'cart') { const P = C('#7d5631'), P2 = C('#65431f'), wheel = (x, y, z, flat) => { const R = 5; for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, b = (i + 1) / 14 * TAU, p = (q, r) => flat ? [x + Math.cos(q) * r, y + 0.5, z + Math.sin(q) * r] : [x + Math.cos(q) * r, y + Math.sin(q) * r, z]; m.tube(p(a, R), p(b, R), 0.52, 0.52, P2, { seg: 6 }); if (i % 2) m.tube(p(a, 0.6), p(a, R), 0.26, 0.26, P, { seg: 5 }); } m.ell(x, y + (flat ? 0.5 : 0), z, 0.95, 0.95, 0.95, P2, { nu: 8, nv: 6 }); };
      const h = (x, z) => 6.2 - (x > 0 ? 0 : 0.21 * -x) - (z > 0 ? 0.14 * z : 0), bar = (a, b, r, c) => m.tube([a[0], h(a[0], a[1]) + a[2], a[1]], [b[0], h(b[0], b[1]) + b[2], b[1]], r, r, c, { seg: 5 });
      for (let i = -5; i <= 5; i++) bar([-13, i, 0], [11, i, 0], 0.6, i % 2 ? P : P2); for (const s of [-5.6, 5.6]) for (const y of [1.2, 2.6]) bar([-13, s, y], [11, s, y], 0.55, y > 2 ? P : P2); for (const x of [-13, 11]) for (const y of [1.2, 2.6]) bar([x, -5.6, y], [x, 5.6, y], 0.55, P); bar([11, 0, -0.6], [21, 0.8, -4.6], 0.5, P2);
      wheel(7.4, 5, -7, 0); wheel(7.4, 5, 7, 0); wheel(-9, 4.6, -7, 0); wheel(-14.5, 0, 9.5, 1); for (const [x, z, c] of [[-4, -2.4, '#8a6a42'], [1.4, 1.2, '#9c7a4c']]) m.box(x, h(x, z) + 2.4, z, 2.1, 1.8, 1.9, C(c)); m.ell(5.6, h(5.6, -1) + 2, -1, 2, 1.8, 1.6, C('#b7a47c'), { nu: 10, nv: 7 }); }
  }
}
const ENC_NAMES = { shot: 'Vurulmuş', snake: 'Yılan sokmuş', fall: 'Attan düşmüş', thirst: 'Susuz', fever: 'Ateşli', hungry: 'Aç', drunk: 'Sızmış', faker: 'Numara yapan', trap: 'Kapana basmış', cold: 'Donmuş', tied: 'Bağlanmış', beast: 'Hayvan saldırmış', music: 'Çalgıcı', gold: 'Altın arayıcısı', lost: 'Yolunu şaşıran', preach: 'Gezgin vaiz', hunter: 'Avcı', coin: 'Yazı tura', stray: 'Atı kaçan', mourn: 'Yas tutan', convict: 'Kaçak mahkûm', racer: 'Yarışçı', photo: 'Fotoğrafçı' };
const FALLEN_PROP = { shot: 'pack', snake: 'snake', thirst: 'pack', fever: 'pack', hungry: 'pack', drunk: 'bottle', trap: 'trap', cold: 'pack', tied: 'rope' }, MEET_PROP = { gold: 'pan', stray: 'saddle', mourn: 'stone', photo: 'tripod', music: 'pack', hunter: 'pack' };

const EncounterSystems = {
  /* olay türü seç: son çıkanlar beklemede; types eski olayların listesi */
  evPick(types) {
    const P = this.player, h = this.world.climateAt(P.x, P.y), last = this.evLast || (this.evLast = []), pool = [];
    for (const t of types) if (!last.includes(t)) pool.push(t, t);
    // on olaydan altısı eski türler, ikisi yerde yatan, ikisi yolda karşılaşılan: yol hep konuşkanlarla dolmasın
    const u = Math.random(), of = (T, p) => { const L = []; for (const k in T) if (!last.includes(p + k) && (!T[k].at || T[k].at(h))) for (let i = 0; i < T[k].w; i++) L.push(p + k); return L; }, F = of(FALLEN, 'f:'), M = of(MEET, 'm:');
    const L = u < 0.2 ? F : u < 0.4 ? M : pool; return pick(L.length ? L : pool.length ? pool : F.concat(M));
  },
  evNote(k) { const L = this.evLast || (this.evLast = []); L.push(k); while (L.length > ENC.KEEP) L.shift(); },
  /* karşılaşmayı kur; yer uygun değilse false */
  encMake(ev, key, x, y) {
    const k = key.slice(2), f = key[0] === 'f', D = (f ? FALLEN : MEET)[k]; if (!D) return false; ev.type = 'enc'; ev.k = k; ev.f = f ? 1 : 0; ev.st = 'wait'; ev.D = D;
    const say = D.say(); ev.line = pick(say); const state = f ? (D.lie === 3 ? 'sit' : D.lie === 4 ? 'tied' : 'hurt') : k === 'mourn' ? 'static' : 'static', o = { state, event: ev, money: rnd(0.2, 3) };
    if (k === 'racer') o.mounted = true; if (k === 'faker') o.look = dressRole(randomLook(), 'traveler');
    const n = new NPC(x, y, 'stranger', o); ev.s = n; n.eventType = 'enc'; n.home = { x, y, r: 4 }; n.lieK = f ? D.lie : undefined; if (D.lie === 4) { n.tieT = 1e9; n.wrig = 0; n.look = Object.assign({}, n.look, { hat: 'none' }); } n.ang = rnd(-Math.PI, Math.PI);
    if (!f) n.ang = Math.atan2(this.player.y - y, this.player.x - x);
    if (k === 'preach') wearSet(n.look, SHOP_WEAR.church, n.sex === 'f'); else if (k === 'hunter') wearSet(n.look, { outfit: 'fringe', coat: '#a8763f', chaps: '#6a4426' }, n.sex === 'f'); else if (k === 'convict') n.look = this.conLook(n.look); else if (k === 'photo') wearSet(n.look, { outfit: 'vest', cp: 6, tie: 2, tieC: '#2a2024', hat: 'bowler' }, n.sex === 'f');
    this.addEnt(n);
    if (D.horse || k === 'stray') { const p = k === 'stray' ? this.findSpawnPos(x, y, ENC.STRAY[0], ENC.STRAY[1]) : this.findSpawnPos(x, y, 24, 44); if (!p) { if (k === 'stray') { n.remove = true; return false; } } else { const h = new Horse(p[0], p[1], pick(MOUNT_BREEDS), { owner: 'npc' }); h.enc = ev; h.saddle = true; ev.h = h; this.addEnt(h); } }
    if (D.beast) { const p = this.findSpawnPos(x, y, 150, 230); if (p) { const a = new Animal(p[0], p[1], this.world.climateAt(x, y) < 0.5 ? 'bear' : 'cougar'); this.addEnt(a); } }
    const pk = (f ? FALLEN_PROP : MEET_PROP)[k]; if (pk) { const trap = pk === 'trap', a = trap ? n.ang : k === 'mourn' ? rnd(-Math.PI, Math.PI) : n.ang + (chance(0.5) ? 1 : -1) * rnd(1.2, 1.9), r = trap ? 10 : k === 'mourn' ? 15 : k === 'photo' ? 11 : rnd(9, 13); ev.pr = new EncProp(x + Math.cos(a) * r, y + Math.sin(a) * r, pk, ev, { n: rndi(0, 2), ang: k === 'photo' || k === 'mourn' ? a : rnd(-Math.PI, Math.PI) }); this.addEnt(ev.pr); if (k === 'mourn') { n.ang = a; ev.face = a; } }
    return true;
  },
  /* saniyede bir (roadEvTick) */
  encTick(ev) {
    const P = this.player, s = ev.s, d = Math.hypot(ev.x - P.x, ev.y - P.y); if (!s || s.remove) { if (d > ENC.FAR) { ev.gone = true; if (ev.pr) ev.pr.remove = true; } return; }
    if (d > ENC.FAR && Math.hypot(s.x - P.x, s.y - P.y) > ENC.FAR) { this.evDrop(s); if (ev.h && ev.h !== this.horse && ev.h !== P.riding) this.evDrop(ev.h); if (ev.pr) ev.pr.remove = true; ev.gone = true; return; }
    if (s.dead) { if (ev.st === 'race') { ev.st = 'done'; ev.done = true; if (this.waypoint && this.waypoint.race) this.setWaypoint(null); } return; }   // yarışçı öldü: bitiş işareti kalkar
    if (ev.f) { if (d < 150) ev.met = 1; else if (ev.met && !ev.done && !ev.passed && d > 900) { ev.passed = 1; this.qEvent('passed'); } }
    if (!ev.called && d < ENC.CALL && this.los(s.x, s.y, P.x, P.y)) { ev.called = 1; if (!ev.f && !s.mounted) s.lookAt = Math.atan2(P.y - s.y, P.x - s.x); s.say(ev.line, 3.4); ev.t2 = this.t + rnd(9, 14); }
    else if (ev.called && !ev.done && ev.st === 'wait' && d < 110 && this.t > ev.t2) { ev.t2 = 1e9;   /* bir kez daha seslenir, sonra susar */ const L = ev.D.say().filter(l => l !== ev.line); if (L.length) { ev.line = pick(L); s.say(ev.line, 3.2); } }
    if (ev.k === 'music' && !ev.done && d < 260 && !s.anim) this.setAnim(s, 'fiddle', 6);
    if (ev.k === 'cold' && !ev.done && !s.anim) this.setAnim(s, 'rub', 4);
    if (ev.leave && this.t > ev.leave) { ev.leave = 0; this.encLeave(ev); }
    if (ev.k === 'stray' && ev.st === 'seek') this.encStray(ev);
    if (ev.k === 'convict' && !ev.law && d < 260) { ev.law = 1; ev.lawAt = this.t + rnd(16, 28); }
    if (ev.lawAt && this.t > ev.lawAt) { ev.lawAt = 0; const p = this.findSpawnPos(s.x, s.y, 200, 300); if (p && !s.bound) { const c = new NPC(p[0], p[1], 'law', { weapon: 'repeater' }); c.event = ev; this.addEnt(c); this.defStart(c, s, pick([Tr('Orada! Çizgili olan!'), Tr('Yat yere, mahkûm!')])); s.state = 'flee'; s.t = 14; ev.done = true; } }
  },
  /* işi biten yoluna gider: yaya uzaklaşır, atı varsa biner */
  encLeave(ev) {
    const s = ev.s; if (!s || s.dead || s.remove || s.bound) return; const a = rnd(-Math.PI, Math.PI), t = this.nearestTown(s.x, s.y), b = t ? Math.atan2(t.cy - s.y, t.cx - s.x) : a, h = ev.h;
    if (h && !h.dead && !h.remove && h !== this.horse && !h.rider && dist2(h.x, h.y, s.x, s.y) < 90 * 90) { s.x = h.x; s.y = h.y; s.ang = h.ang; s.mounted = Object.assign({}, h.look); h.remove = true; Audio_.neigh(); }
    s.state = 'idle'; s.eventType = null; s.role = 'traveler'; s.home = { x: s.x + Math.cos(b) * 900, y: s.y + Math.sin(b) * 900, r: 50 }; s.path = null;
  },
  /* minnet: para, eşya ya da bilgi; hiçbiri hep aynı değil */
  encThanks(ev, k = 1) {
    const P = this.player, s = ev.s, u = Math.random(); this.addHonor(6 * k); this.stat('helped', 1); this.skillXp('charisma', 6 * k);
    if (u < 0.34) { this.earn(Math.round(rnd(1, 3.4) * 4) / 4, Tr('Minnet')); return; }
    if (u < 0.68) { const id = pick(['gold_ring', 'pocket_watch', 'chocolate', 'whiskey', 'cig_card', 'tobacco', 'neck_red', 'mask_blue', 'harmonica', 'old_coin', 'hat_slouch', 'matches', 'jerky']); if (ITEMS[id] && !P.has(id) && P.addItem(id)) return; this.earn(rnd(0.75, 2), Tr('Minnet')); return; }
    const r = this.cfRumor(); if (r) { setTimeout(() => { if (!s.dead && !s.remove) s.say(r.say, 4); }, 2800); if (r.feed) UI.feed(r.feed, 'ok'); else if (r.help) UI.help(r.help, 8); } else this.earn(rnd(1, 2.5), Tr('Minnet'));
  },
  /* yerdekine yardım */
  encHelp(ev) {
    const P = this.player, s = ev.s, D = ev.D; let used = null; if (ev.done || !s || s.dead) return;
    if (D.need === 'water') { if (!P.has('canteen') || P.canteen <= 0) { UI.feed(Tr('Mataranda su yok.'), 'warn'); return; } P.canteen--; Audio_.play('drink'); }
    else if (D.need === 'food') { used = Object.keys(P.inv).filter(id => ITEMS[id] && ITEMS[id].c === 'food' && ITEMS[id].e && !ITEMS[id].raw && P.count(id) > 0).sort((a, b) => ITEMS[a].p - ITEMS[b].p)[0]; if (!used) { UI.feed(Tr('Çantanda yiyecek yok.'), 'warn'); return; } P.removeItem(used); }
    else if (D.need) { used = has1(D.need); if (!used) { UI.feed(Tr`Yardım için ${D.need.map(n => ITEMS[n].n).join(' / ')} gerekli.`, 'warn'); s.say(sayPick([Tr('Lütfen... bir şeyler bul...'), Tr('Bir şey yap, ne olursa.')]), 2.5); return; } if (used !== 'lighter') P.removeItem(used); }
    ev.done = true; ev.st = 'helped'; const line = pick(D.ok());
    if (ev.k === 'faker') { this.encSpring(ev, line); return; }
    if (s.state === 'tied') { s.tieT = 0; if (s.recover) s.recover(); } if (s.lieK !== undefined && s.lieK < 3) Juice.rise(s); s.lieK = undefined; s.state = 'idle'; s.home = { x: s.x, y: s.y, r: 14 }; s.say(line, 3.4);
    if (ev.k === 'drunk') { this.addHonor(1); if (chance(0.5)) setTimeout(() => { if (s.grateful) { s.say(Tr('Al şunu. Bir daha içmeyeceğim. Bugün.'), 3); P.addItem('whiskey'); } }, 2600); }
    else if (ev.k === 'trap') { this.addHonor(4); P.addItem(pick(['fox_pelt', 'rabbit_pelt', 'bait'].filter(q => ITEMS[q]))); this.stat('helped', 1); }
    else if (ev.k === 'tied') { this.addHonor(6); this.stat('helped', 1); const c = this.world.pois.filter(q => q.kind === 'camp' && !q.gone && !this.discovered.has(q.id)).sort((a, b) => dist2(a.x, a.y, s.x, s.y) - dist2(b.x, b.y, s.x, s.y))[0]; if (c && dist2(c.x, c.y, s.x, s.y) < 4200 * 4200) { this.rumored.add(c.id); UI.feed(Tr`🗺 Haydut kampı haritana işlendi: ${dirWord(c.x - s.x, c.y - s.y)}.`, 'ok'); } else this.earn(1, Tr('Minnet')); }
    else this.encThanks(ev);
    ev.leave = this.t + rnd(12, 20);
  },
  /* numara yapan: arkadaşları çıkar */
  encSpring(ev, line) {
    const P = this.player, s = ev.s; Juice.rise(s, 0.6); s.lieK = undefined; s.state = 'idle'; s.role = 'bandit'; s.hostile = true; s.eventType = null; s.weapon = 'cattleman'; s.aggro = true; s.say(line, 2.4); s.alertUntil = this.t + 600;
    for (let i = rndi(1, 2); i > 0; i--) { const p = this.findSpawnPos(s.x, s.y, 90, 150); if (p) { const b = new NPC(p[0], p[1], 'bandit', { hostile: true, money: rnd(1, 6), home: { x: s.x, y: s.y, r: 40 } }); b.alertUntil = this.t + 600; b.ang = Math.atan2(P.y - p[1], P.x - p[0]); this.addEnt(b); } }
  },
  /* kaçan at: dizginini tutunca peşinden gelir, sahibinin yanında bırakılır */
  encStray(ev) {
    const P = this.player, h = ev.h, s = ev.s; if (!h || h.dead || h.remove) return;
    if (ev.led && h.state !== 'come' && dist2(h.x, h.y, P.x, P.y) > 60 * 60) h.state = 'come';
    if (dist2(h.x, h.y, s.x, s.y) < 85 * 85 && (ev.led || h.rider === P)) { if (h.rider === P) P.dismount(true); ev.st = 'back'; ev.done = true; h.state = 'idle'; this.setWaypoint(null); s.say(sayPick([Tr('Seni hain! ...Atıma dedim, sana değil.'), Tr('Kardeşim bunu hiç duymayacak. Al, sus payı.')]), 3.4); this.earn(Math.round(rnd(2, 4.5) * 4) / 4, Tr('Kaçan at')); this.addHonor(6); this.stat('helped', 1); ev.leave = this.t + 9; }
  },
  encHorseActs(h) {
    const ev = h.enc; if (!ev || ev.done || h.rider || h.dead) return null; if (ev.k !== 'stray') return undefined; if (ev.st !== 'seek' || ev.led) return ev.led ? [] : undefined;
    return [{ n: Tr('Dizginini Tut'), mt: 1, fn: () => { ev.led = 1; h.state = 'come'; Audio_.neigh(); UI.feed(Tr('At peşinden geliyor. Sahibine götür.')); } }];
  },
  /* kişinin yanındaki eylemler */
  encActs(e) {
    const ev = e.event, P = this.player, k = ev.k, D = ev.D, A = [], talk = (L) => ({ n: Tr('Konuş'), mt: 1, fn: () => e.say(this.freshLine(e, L), 3.2) }), end = (L, w = 8) => { ev.done = true; ev.st = 'done'; e.say(sayPick(L), 3.2); ev.leave = this.t + w; };
    if (ev.f) {
      if (ev.done) return [talk([Tr('Sağ ol yabancı. Seni unutmayacağım.'), Tr('Biraz soluklanıp yola çıkarım.'), Tr('Adını söyle de dua ederken karıştırmayayım.')])];
      A.push(Object.assign({ n: D.act(), fn: () => this.encHelp(ev) }, D.hold ? { hold: D.hold, kneel: 'work', check: () => !ev.done && !e.dead } : {}));
      if (k === 'faker' && P.isArmed && P.aiming) A.unshift({ n: Tr('Kalk Ayağa'), mt: 1, fn: () => { ev.done = true; Juice.rise(e, 0.5); e.lieK = undefined; e.state = 'flee'; e.t = 9; e.eventType = null; e.say(sayPick([Tr('Tamam! Tamam! İyileştim!'), Tr('Mucize! Yürüyorum!')]), 2.6); this.addHonor(1); } });
      A.push({ n: Tr('Üstünü Ara (Soy)'), hold: ActorMotion.lootDuration, kneel: 'loot', check: () => !ev.done && !e.remove && !e.dead, fn: () => { ev.done = true; if (k === 'faker') { this.encSpring(ev, pick(D.ok())); return; } this.earn(rnd(0.25, 1.5), ''); this.crime('robbery', e.x, e.y, e); this.addHonor(-4); e.say(k === 'drunk' ? Tr('O cep değil... öbür cep...') : pick([Tr('Seni... alçak...'), Tr('Yazıklar olsun.'), Tr('Bir bu eksikti.')])); } });
      return A;
    }
    if (ev.done) return [talk(k === 'mourn' ? [Tr('Biraz daha kalacağım.')] : [Tr('Yolun açık olsun.'), Tr('Belki yine karşılaşırız.')])];
    const pay = (v) => { if (P.money < v) { UI.feed(Tr('Yeterli paran yok.'), 'warn'); return false; } return this.spend(v); };
    if (k === 'music') { A.push({ n: Tr('Dinle'), fn: () => { this.advanceClock(15); P.deCore = Math.min(100, (P.deCore || 0) + 18); P.energy = Math.min(100, P.energy + 5); this.skillXp('charisma', 2); UI.feed(Tr('Omuzların gevşedi.'), 'ok'); e.say(sayPick([Tr('Bunun sonunu daha yazmadım.'), Tr('Bir de hüzünlüsü var. Onu yağmurda çalarım.')]), 3); ev.heard = (ev.heard || 0) + 1; if (ev.heard > 1) end([Tr('Parmaklarım yoruldu. Yola koyulayım.')]); } }, { n: Tr`Bahşiş Ver (${fmtMoney(0.25)})`, mt: 1, fn: () => { if (pay(0.25)) { this.addHonor(2); end([Tr('Bu akşam sıcak çorba var demek!'), Tr('Adını bir türküye koyacağım. Kafiyesi zor ama.')], 14); } } }); }
    else if (k === 'gold') { const id = 'treasure_map', can = !this.treasure && !P.has(id); A.push(can ? { n: Tr`Haritasını Al (${fmtMoney(4)})`, fn: () => { if (pay(4)) { P.addItem(id, 1, true); this.makeTreasure(); end([Tr('Kazmaya belim yetmiyor artık. Sen bul.')]); } } } : { n: Tr('Yer Sor'), mt: 1, fn: () => { const r = this.cfRumor(); if (r) { e.say(r.say, 4); if (r.feed) UI.feed(r.feed, 'ok'); else if (r.help) UI.help(r.help, 8); } else e.say(Tr('Bildiğim her yeri kazdım. Sana kalmadı.'), 3); ev.done = true; } }, talk([Tr('Altın sabırlı olana gelir. Bana ne zaman gelecek, bilmem.'), Tr('Bir kere fındık kadar buldum. Ayakkabıya verdim.'), Tr('Katırım benden zengin. Borcum ona.')])); }
    else if (k === 'lost') { const t = this.nearestTown(e.x, e.y), a = Math.atan2(t.cy - e.y, t.cx - e.x), W = [a, a + 2.1, a - 2.1].map((q, i) => ({ w: dirWord(Math.cos(q), Math.sin(q)), ok: !i, q })).sort((x, y) => (x.w < y.w ? -1 : 1)); for (const o of W) A.push({ n: Tr`Kasaba ${o.w}`, mt: 1, fn: () => { ev.done = true; if (o.ok) { this.addHonor(3); e.say(sayPick([Tr('Demek ben hep ters gitmişim. Sağ ol!'), Tr('Haritayı çeviriyorum. Hah, oldu!')]), 3); if (chance(0.5)) this.earn(rnd(0.25, 1), Tr('Yol tarifi')); } else { this.addHonor(-2); e.say(Tr('Öyle mi? Peki... sana güveniyorum.'), 3); } e.eventType = null; e.role = 'traveler'; e.state = 'idle'; e.home = { x: e.x + Math.cos(o.q) * 900, y: e.y + Math.sin(o.q) * 900, r: 50 }; } }); }
    else if (k === 'preach') A.push({ n: Tr('Dua İste'), mt: 1, fn: () => { P.deCore = Math.min(100, (P.deCore || 0) + 12); this.addHonor(1); end([Tr('Yolun düz, gecen kısa olsun.'), Tr('Affedildin. Neyi yaptıysan.')]); } }, { n: Tr`Bağış Yap (${fmtMoney(0.5)})`, mt: 1, fn: () => { if (pay(0.5)) { this.addHonor(4); end([Tr('Bununla bir yetime ayakkabı alınır.')]); } } }, talk([Tr('Vaazım kısa: iyi ol. Uzun hâli de aynı.'), Tr('Geçen pazar cemaatim üç sığırdı. İyi dinlediler.')]));
    else if (k === 'hunter') A.push({ n: Tr('Alışveriş Yap'), fn: () => UI.openShop('trapper', Tr('Gezgin Avcı')) }, talk([Tr('İz okumak mektup okumak gibi. İmla hatası çok.'), Tr('Rüzgârı arkana alırsan aç kalırsın.'), Tr('Geçen kış bir kurtla aynı mağarada uyudum. O horladı.')]));
    else if (k === 'coin') { const bet = (g) => ({ n: g ? Tr`Yazı (${fmtMoney(1)})` : Tr`Tura (${fmtMoney(1)})`, mt: 1, fn: () => { if (!pay(1)) return; const u = chance(0.5); Audio_.ui('cash'); ev.n = (ev.n || 0) + 1; if (u === !!g) { P.money += 2; e.say(sayPick([Tr('Hah! Kazandın. Bir daha?'), Tr('Bu para seni sevdi.')]), 2.6); } else e.say(sayPick([Tr('Kısmet! Bir daha?'), Tr('Para konuştu.')]), 2.6); if (ev.n >= 5) end([Tr('Yeter. Annem bile bu kadar oynatmazdı.')]); } }); A.push(bet(1), bet(0)); }
    else if (k === 'stray') { if (ev.st === 'wait') A.push({ n: Tr('Ben Bulurum'), mt: 1, fn: () => { ev.st = 'seek'; const h = ev.h; this.setWaypoint(h.x, h.y, Tr('Kaçan at')); e.say(Tr`Şu yana kaçtı! ${dirWord(h.x - e.x, h.y - e.y)}! Adı ${h.name}.`, 3.6); } }); A.push(talk([Tr('Aslında iyi attır. Kaçmayı sever, o kadar.'), Tr('Elma uzattım, elmayı alıp kaçtı.')])); }
    else if (k === 'mourn') { A.push({ n: Tr('Başın Sağ Olsun De'), mt: 1, fn: () => { this.addHonor(2); end([Tr('Sağ ol. Onu tanısan severdin.'), Tr('İyi ata binerdi. Benden iyi. Şimdi söyleyebilirim.')], 60); } }); if (P.has('wildflower')) A.push({ n: Tr('Çiçek Bırak'), kneel: 'work', hold: 0.8, fn: () => { P.removeItem('wildflower'); this.addHonor(5); end([Tr('Sarıyı severdi. Nereden bildin?')], 60); } }); }
    else if (k === 'convict') { A.push({ n: Tr('Yiyecek Ver'), fn: () => { const id = Object.keys(P.inv).find(q => ITEMS[q] && ITEMS[q].c === 'food' && ITEMS[q].e && !ITEMS[q].raw && P.count(q) > 0); if (!id) { UI.feed(Tr('Çantanda yiyecek yok.'), 'warn'); return; } P.removeItem(id); const a = rnd(0, TAU), q = this.findSpawnPos(e.x + Math.cos(a) * 260, e.y + Math.sin(a) * 260, 0, 60); if (q) { this.lostItems.push({ x: q[0], y: q[1], item: pick(['gold_ring', 'pocket_watch', 'old_coin', 'necklace']) }); this.setWaypoint(q[0], q[1], Tr('Mahkûmun zulası')); } ev.done = true; e.say(Tr('Şurada bir şey gömmüştüm. Senin olsun, bana lazım değil artık.'), 3.6); } }, talk([Tr('On iki yıl. Bir tavuk için on iki yıl.'), Tr('Tüneli çorba kaşığıyla kazdım. Çorba daha zordu.')])); }
    else if (k === 'racer') { if (ev.st === 'wait') A.push({ n: Tr`Yarış (${fmtMoney(ENC.RACE.BET)})`, mt: 1, fn: () => this.encRace(ev) }); A.push(talk([Tr('Atımın adı Yıldırım. Kendi istedi.'), Tr('Bugüne kadar bir kez kaybettim. O da trendi.')])); }
    else if (k === 'photo') A.push({ n: Tr`Poz Ver (${fmtMoney(0.25)})`, fn: () => { if (!pay(0.25)) return; const f = document.createElement('div'); f.style.cssText = 'position:fixed;inset:0;background:#fff;pointer-events:none;z-index:40;transition:opacity .5s'; document.body.appendChild(f); requestAnimationFrame(() => requestAnimationFrame(() => { f.style.opacity = 0; setTimeout(() => f.remove(), 600); })); Audio_.play('cap', { vol: 0.5 }); this.skillXp('charisma', 3); P.deCore = Math.min(100, (P.deCore || 0) + 8); if (chance(0.5)) P.addItem('cig_card'); end([Tr('Gözünü kırptın. Olsun, doğal çıktı.'), Tr('Bir kopyası gazeteye gider belki. Arka sayfaya.')]); } }, talk([Tr('Sekiz dakika kıpırdamadan durabilen tek kişi bir ölüydü.'), Tr('Bu kutunun içinde dört eyalet var.')]));
    return A;
  },
  /* yarış: önünüzdeki noktaya ilk varan */
  encRace(ev) {
    const P = this.player, s = ev.s, R = ENC.RACE; if (!P.riding || P.riding.kind !== 'horse') { UI.feed(Tr('Önce atına bin.'), 'warn'); return; } if (P.money < R.BET) { UI.feed(Tr('Yeterli paran yok.'), 'warn'); return; }
    let q = null; for (let i = 0; i < 40 && !q; i++) { const a = P.riding.ang + rnd(-0.9, 0.9) * (1 + i / 20), d = rnd(R.D[0], R.D[1]), p = this.findSpawnPos(P.x + Math.cos(a) * d, P.y + Math.sin(a) * d, 0, 60); if (!p || this.world.townAt(p[0], p[1], 6)) continue; let ok = true; for (let u = 0.1; u < 1 && ok; u += 0.1) if (this.world.isWaterPx(lerp(P.x, p[0], u), lerp(P.y, p[1], u))) ok = false; if (ok) q = p; }
    if (!q) { s.say(Tr('Burası yarışacak yer değil.'), 2.6); return; }
    P.money -= R.BET; ev.st = 'race'; ev.goal = q; ev.go = this.t + 3; s.evAI = { k: 'race', ev }; this.setWaypoint(q[0], q[1], Tr('Bitiş')); if (this.waypoint) this.waypoint.race = 1; for (let i = 0; i < 3; i++) setTimeout(() => { if (ev.st === 'race') s.say(['3', '2', '1'][i], 0.9); }, i * 1000); setTimeout(() => { if (ev.st === 'race') s.say(Tr('Hadi!'), 1.2); }, 3000);
  },
  encRaceStep(e, A, dt) {
    const ev = A.ev, P = this.player, R = ENC.RACE, g = ev.goal; if (ev.st !== 'race') { e.evAI = null; return false; } if (this.t < ev.go) { e.mv = 0; e.wspd = 0; return true; }
    this.navStep(e, g[0], g[1], dt, R.SPD * (0.86 + 0.14 * Math.sin(this.t * 0.7 + e.id)));
    const ed = dist2(e.x, e.y, g[0], g[1]) < R.WIN * R.WIN, pd = dist2(P.x, P.y, g[0], g[1]) < R.WIN * R.WIN, far = dist2(P.x, P.y, e.x, e.y) > 1300 * 1300;
    if (!ed && !pd && !far && this.t - ev.go < 60) return true;
    const won = pd && P.riding; ev.st = 'done'; ev.done = true; e.evAI = null; if (this.waypoint && this.waypoint.race) this.setWaypoint(null); if (won) { this.earn(R.BET * 2, Tr('At yarışı')); this.skillXp('riding', 8); e.say(sayPick([Tr('Eyerim gevşekti. Yemin ederim gevşekti.'), Tr('İyi bindin. Atını satar mısın?')]), 3.2); } else e.say(sayPick([Tr('Atına kızma. Biniciye de. Peki, biniciye kız.'), Tr('Toz yutmak iştah açar derler.')]), 3.2); ev.leave = this.t + 7; e.eventType = 'enc'; return true;
  },
};
