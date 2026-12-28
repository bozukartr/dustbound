'use strict';
/* ==========================================================
   FRONTIER'S END — evrak: dükkân ve daire menülerinin kâğıtları
   Liste menüleri (UI.menu) koyu panel yerine kâğıtta açılır. Tek listeli menü bir sayfa, ayrıntılı menü iki sayfadır: solda
   liste, sağda seçilenin belgesi. Her işin kendi rengi ve üstünde kendi binasının çizimi vardır.
   Oyun içinde hiçbir şey çizilmez: kâğıtlar ve binalar önceden çizilmiş resimlerdir (img/evrak, tools/evrak-art.js), gerisi
   stil dosyasıdır (css/style.css .ev). Resimler binaya girerken arka planda alınır; menü açılınca hazırdır.
   Duraklatma, ayarlar, çanta, sandık ve dünyadaki hızlı seçenekler koyu panelde kalır.
   ========================================================== */
const Evrak = {
  DARK: new Set(['atsahne', 'pause', 'context', 'controls', 'satchel', 'stash', 'hearth', 'igrid', 'poi', 'com', 'scn-failm', 'story-choice', 'live', 'firmbook']),
  /* işin rengi: başlık, belge kenarı ve düğme */
  TONE: { land: 'yesil', county: 'yesil', doctor: 'yesil', pharmacy: 'yesil', ranch: 'yesil', lumber: 'yesil', market: 'yesil',
    bank: 'mavi', post: 'mavi', station: 'mavi', docks: 'mavi', tailor: 'mavi', laundry: 'mavi', school: 'mavi', church: 'mavi',
    general: 'kizil', saloon: 'kizil', cantina: 'kizil', gambling: 'kizil', stable: 'kizil', butcher: 'kizil', barber: 'kizil', hotel: 'kizil', bakery: 'kizil', club: 'kizil' },
  ART: new Set(['general', 'saloon', 'sheriff', 'doctor', 'gunsmith', 'butcher', 'stable', 'hotel', 'station', 'bank', 'land', 'post', 'tailor', 'barber', 'bakery', 'pharmacy', 'smith', 'brewery', 'gambling', 'cantina', 'church', 'county', 'docks', 'warehouse', 'mill', 'laundry', 'mine', 'lumber', 'ranch', 'fence', 'market', 'house', 'club', 'mansion', 'cabin', 'hermit', 'sutler']),
  got: new Map(),
  /* menü kâğıtta mı açılır, hangi renkte: altındaki kâğıdın rengi, yoksa içinde bulunulan bina */
  skin(spec, under) {
    if (spec.ev === false || typeof G === 'undefined' || !G.player || G.state === 'menu') return null;
    for (const c of (spec.cls || '').split(' ')) if (this.DARK.has(c)) return null;
    if (under && !under.ev && !spec.ev) return null;   // duraklatmanın, çantanın sorusu kendi panelinde
    const ty = spec.ev || (under && under.ev && under.ev.ty) || (G.insideB && G.insideB.type) || '';
    return { ty, tone: spec.tone || (spec.ev ? this.TONE[ty] : under && under.ev ? under.ev.tone : this.TONE[ty]) || 'kahve' };
  },
  url(n) { return `img/evrak/${n}.webp`; },
  /* çizim: önceden boyanmış resim; alınamıyorsa (internetsiz) yeri boş bırakılmaz */
  art(n, cls = '') { this.load(n); if (this.got.get(n) === 0) return ''; return `<div class="ev-art ${cls}" style="background-image:url(${this.url(n)})"></div>`; },
  bina(ty, b) { return b && b.prop ? 'mulk-' + b.prop : this.ART.has(ty) ? 'bina-' + ty : ''; },
  load(n) { if (!n || this.got.has(n) || typeof Image === 'undefined') return; const i = new Image(); this.got.set(n, i); i.decoding = 'async'; i.onerror = () => { this.got.set(n, 0); setTimeout(() => this.got.delete(n), 30000); }; i.src = this.url(n); },
  /* kâğıtlar oyun başlayınca, binanın çizimi içeri girince: menü açılırken beklenmez */
  warm() { for (const n of ['kagit', 'yaprak', 'alt', 'ince', 'belge-kahve', 'belge-kizil', 'belge-mavi', 'belge-yesil', 'dugme-kahve', 'dugme-kizil', 'dugme-mavi', 'dugme-yesil']) this.load(n); },
  enter(b) { if (b && b !== this.b) { this.b = b; if (!this.w) { this.w = 1; this.warm(); } this.load(this.bina(b.type, b)); if (b.def && b.def.svc && b.def.svc.includes('property')) for (const q of PROPERTIES) this.load('mulk-' + q.id); if (b.type === 'sheriff') { for (const n of ['ilan', 'civi', 'el', 'baski', 'cizgi']) this.load(n); for (const q of G.bounties || []) this.load('yuz-' + (q.f !== undefined ? q.f : 'yok')); } } },
  /* başlık harflerinin altındaki koyu kat aynı yazıdır (data-t); içinde etiket olan başlık düz yazılır */
  title(t) { const s = String(t), n = s.replace(/&[a-z#0-9]+;/gi, 'x').length; return /</.test(s) ? `<span>${s}</span>` : `<span class="ev-t" data-t="${s.replace(/"/g, '&quot;')}" style="--n:${Math.max(8, n)}">${s}</span>`; },
  /* kişi ve kasaba adı: yabancı ad Türkçe büyük harf kuralıyla yazılmaz (VIRGIL); tırnak içindeki lakap Türkçedir */
  name(n) { return String(n).split(' ').map(w => (w[0] === '"' ? w : `<span lang="en">${w}</span>`)).join(' '); },
  /* ayrıntısı olmayan satırda sağ sayfa: işin binası ve satırın adı */
  blank(ev, it) { const a = this.bina(ev.ty); return `${a ? this.art(a, 'big') : ''}<div class="ps-t">${it.label}</div>`; },
  /* ---------------- aranıyor ilanı ---------------- */
  /* dönemin ağaç harf dizgisi: satır, yazısı uzun da olsa kısa da olsa ilanın enini doldurur */
  _en: new Map(),
  fit(t, cls, font) {
    const k = font + t; let w = this._en.get(k); if (!w) { const c = this._cx || (this._cx = document.createElement('canvas').getContext('2d')); c.font = `100px ${font}`; w = Math.ceil(c.measureText(t).width); if (this._en.size > 60) this._en.clear(); this._en.set(k, w); }
    const u = /[ĞİÖÜ]/.test(t) ? 101 : 77, d = /[ÇŞQ$]/.test(t) ? 25 : 5;   // harfin noktası, çengeli sığsın
    return `<svg class="po-x ${cls}" viewBox="0 ${-u} ${w} ${u + d}" preserveAspectRatio="none" role="img" aria-label="${escapeHtml(t)}"><text style="font:100px ${font.replace(/"/g, "'")}" textLength="${w}" lengthAdjust="spacingAndGlyphs">${escapeHtml(t)}</text></svg>`;
  },
  /* büyük harf: yabancı ad kendi kuralıyla, tırnak içindeki lakap oyunun diliyle */
  caps(n) { const L = I18N.lang; return String(n).split(' ').map(w => w.toLocaleUpperCase(w[0] === '"' ? L : 'en')).join(' '); },
  /* eşkâl: görünüşten okunur; boy ve yaş ilanın kendisinden, hep aynı */
  eskal(b) {
    const L = b.lk || {}, near = (c, A) => { const q = (h) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), p = q(c || A[0]); let m = 0, d = 1e9; A.forEach((h, i) => { const o = q(h), e = Math.hypot(p[0] - o[0], p[1] - o[1], p[2] - o[2]); if (e < d) { d = e; m = i; } }); return m; }, s = [...String(b.name)].reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 7), r = (k) => hash2(s, k, 5);
    const hair = L.hairStyle === 3 && L.sex !== 'f' ? Tr('Kazınmış') : [Tr('Siyah'), Tr('Koyu kahve'), Tr('Kahverengi'), Tr('Açık kahve'), Tr('Kumral'), Tr('Kızıl'), Tr('Sarı')][near(L.hair, LOOKS.hair)], bd = L.sex === 'f' ? -1 : L.beard || 0, cm = Math.round((L.sex === 'f' ? 158 : 168) + r(1) * 20);
    return [[Tr('Boyu'), I18N.lang === 'tr' ? `${Math.floor(cm / 100)},${String(cm % 100).padStart(2, '0')} m` : `${Math.floor(cm / 30.48)}′ ${Math.round(cm / 2.54) % 12}″`], [Tr('Yaşı'), Math.round(22 + r(2) * 26)], [Tr('Saçı'), hair], [Tr('Gözü'), [Tr('Kahverengi'), Tr('Mavi'), Tr('Yeşil'), Tr('Ela')][near(L.eyes, LOOKS.eyes)]], bd < 0 ? null : [Tr('Sakalı'), Tr(LOOKS.beard[bd])], [Tr('Şapkası'), L.hat && L.hat !== 'none' ? Tr(LOOKS.hatN[L.hat] || 'Kovboy') : Tr('Yok')]].filter(Boolean);
  },
  ilan(b, town) {
    const E = this.eskal(b), h = Math.ceil(E.length / 2), ul = (A, c) => `<dl class="${c}">${A.map(([l, v]) => `<div><dt>${l}</dt><dd>${v}</dd></div>`).join('')}</dl>`, n = 'yuz-' + (b.f !== undefined ? b.f : 'yok'), RY = '"Rye"', SC = '"Playfair Display SC"'; this.load(n);
    return `<div class="ilan"><div class="po-h">${town ? Tr`@ilan|${town} Şerifliği` : Tr('Şeriflik Dairesi')}</div>${this.fit(Tr('ARANIYOR'), 'po-w', RY)}<div class="po-d"><i></i>${Tr('ölü ya da diri')}<i></i></div>
      <div class="po-m">${ul(E.slice(0, h), 'l')}<div class="po-f" style="background-image:url(${this.url(n)})"></div>${ul(E.slice(h), 'r')}</div>
      ${this.fit(this.caps(b.name), 'po-n', SC)}<div class="po-c">${Tr`@ilan|Suçu: ${b.crime}`}</div>
      <div class="po-r"><b></b>${this.fit(Tr`@ilan|${fmtMoney(b.reward).replace(/\.00$/, '')} ÖDÜL`, '', RY)}<b></b></div>
      <div class="po-s">${Tr('Canlısına tamamı, ölüsüne yarısı ödenir.')}</div><div class="po-l">${Tr`Son görüldüğü yer: ${b.where}`}.${b.hench ? ` <span>${Tr('Yalnız gezmez.')}</span>` : ''}</div></div>`;
  },
  /* sağ sayfanın belgesi: çizim, ad, ayrıntılar, açıklama */
  doc(o) {
    return `${o.art ? this.art(o.art, 'big') : ''}<div class="ps-t">${this.title(o.name)}</div>${o.facts && o.facts.length ? `<div class="ev-f">${o.facts.filter(Boolean).map(([l, v, c]) => `<div${c ? ` class="${c}"` : ''}><i>${l}</i>${v}</div>`).join('')}</div>` : ''}${o.desc ? `<div class="ps-d">${o.desc}</div>` : ''}${o.note ? `<div class="ps-p">${o.note}</div>` : ''}`;
  },
};

/* ödül ilanlarındaki kişiler: ilanda çizilmiş yüzü (img/evrak/yuz-<sıra>.webp), dünyada aynı görünüşü. Sıra değişirse yüzler yeniden
   çizilir (tools/evrak-art.js yuz); son üçü kadın */
const WANTED_LOOK = [
  { sex: 'm', skin: '#f2d3b3', hair: '#e0d0a0', hairStyle: 2, beard: 2, beardLen: 0.6, hat: 'cowboy', hatCol: '#3a2c20', coat: '#4a3b2e', shirt: '#e8e4dc', pants: '#3a3024', eyes: '#4a6a8a', coatLen: 0, boot: '#6a4426', sp: 12, outfit: 'vest', pp: 0 },
  { sex: 'm', skin: '#7a5236', hair: '#1a1410', hairStyle: 5, beard: 1, beardLen: 0.6, hat: 'slouch', hatCol: '#2a2422', coat: '#2f2a28', shirt: '#4f6e6a', pants: '#4a3a2e', eyes: '#3a2a1a', coatLen: 0, boot: '#3b2818', sp: 0, outfit: 'denim', pp: 0 },
  { sex: 'm', skin: '#f2d3b3', hair: '#c89a58', hairStyle: 0, beard: 3, beardLen: 0.6, hat: 'gambler', hatCol: '#6a5236', coat: '#5a4430', shirt: '#2a272b', pants: '#34496a', eyes: '#4a6a8a', coatLen: 0, boot: '#3b2818', sp: 0, outfit: 'jacket', pp: 0, tie: 1, tieC: '#1d181a' },
  { sex: 'm', skin: '#a8734c', hair: '#c89a58', hairStyle: 5, beard: 0, beardLen: 0.6, hat: 'flat', hatCol: '#4a4038', coat: '#3c4238', shirt: '#7a4a5a', pants: '#566f8c', eyes: '#6a5030', coatLen: 0, boot: '#3b2818', sp: 0, outfit: 'jacket', pp: 0, tie: 1, tieC: '#1d181a' },
  { sex: 'm', skin: '#5a3a26', hair: '#1a1410', hairStyle: 0, beard: 2, beardLen: 0.6, hat: 'wide', hatCol: '#1f1c1b', coat: '#8a3b32', shirt: '#4f6e6a', pants: '#2a2a30', eyes: '#3a2a1a', coatLen: 0, boot: '#1f1916', sp: 0, outfit: 'linen', susp: '#6a4426', pp: 6 },
  { sex: 'm', skin: '#a8734c', hair: '#1a1410', hairStyle: 5, beard: 3, beardLen: 0.6, hat: 'bowler', hatCol: '#3a2c20', coat: '#43352c', shirt: '#4a5f82', pants: '#566f8c', eyes: '#3a2a1a', coatLen: 0, boot: '#57402c', sp: 0, outfit: 'linen', pp: 0 },
  { sex: 'm', skin: '#a8734c', hair: '#8a3a1a', hairStyle: 7, beard: 1, beardLen: 0.6, hat: 'cowboy', hatCol: '#2a2422', coat: '#28303a', shirt: '#2a272b', pants: '#2a2a30', eyes: '#5a7a4a', coatLen: 0, boot: '#57402c', sp: 11, outfit: 'vest', cp: 6, pp: 6 },
  { sex: 'm', skin: '#a8734c', hair: '#a0682c', hairStyle: 1, beard: 4, beardLen: 0.6, hat: 'none', hatCol: '#6a5236', coat: '#4a3b2e', shirt: '#6a7a5a', pants: '#4a3a2e', eyes: '#3a2a1a', coatLen: 0, boot: '#3b2818', sp: 0, outfit: 'vest', pp: 0 },
  { sex: 'm', skin: '#e0b48c', hair: '#6a4424', hairStyle: 3, beard: 2, beardLen: 0.6, hat: 'slouch', hatCol: '#4a4038', coat: '#2f2a28', shirt: '#6a7a5a', pants: '#4a3a2e', eyes: '#4a6a8a', coatLen: 0.7, boot: '#57402c', sp: 0, outfit: 'jacket', vestC: '#5a3a4a', pp: 0 },
  { sex: 'm', skin: '#7a5236', hair: '#3a322c', hairStyle: 8, beard: 0, beardLen: 0.6, hat: 'cowboy', hatCol: '#1f1c1b', coat: '#d8cdb8', shirt: '#b98a4a', pants: '#2a2a30', eyes: '#5a7a4a', coatLen: 0, boot: '#57402c', sp: 12, outfit: 'linen', susp: '#8a6238', pp: 5 },
  { sex: 'm', skin: '#f2d3b3', hair: '#6a4424', hairStyle: 6, beard: 3, beardLen: 0.6, hat: 'gambler', hatCol: '#3a2c20', coat: '#3c4238', shirt: '#e8e4dc', pants: '#3f5a80', eyes: '#4a6a8a', coatLen: 0, boot: '#6a4426', sp: 3, outfit: 'overall', pp: 0 },
  { sex: 'm', skin: '#c8956a', hair: '#3a2618', hairStyle: 6, beard: 1, beardLen: 0.6, hat: 'none', hatCol: '#2a2422', coat: '#5c7690', shirt: '#6a7a5a', pants: '#3a3024', eyes: '#6a5030', coatLen: 0, boot: '#1f1916', sp: 0, outfit: 'linen', pp: 0 },
  { sex: 'm', skin: '#e0b48c', hair: '#a0682c', hairStyle: 0, beard: 2, beardLen: 0.6, hat: 'wide', hatCol: '#6a5236', coat: '#43352c', shirt: '#2a272b', pants: '#5a4a3a', eyes: '#6a5030', coatLen: 0, boot: '#1f1916', sp: 0, outfit: 'linen', pp: 0 },
  { sex: 'f', skin: '#f2d3b3', hair: '#6a4424', hairStyle: 2, beard: 0, beardLen: 0.6, hat: 'cowboy', hatCol: '#4a4038', coat: '#28303a', shirt: '#4d6b66', pants: '#4d6b66', eyes: '#5a7a4a', coatLen: 0, boot: '#57402c', sp: 7, skirt: 1, pp: 7, outfit: 'linen' },
  { sex: 'f', skin: '#7a5236', hair: '#1a1410', hairStyle: 6, beard: 0, beardLen: 0.6, hat: 'none', hatCol: '#1f1c1b', coat: '#4a3b2e', shirt: '#5a6a4a', pants: '#5a6a4a', eyes: '#4a6a8a', coatLen: 0, boot: '#6a4426', sp: 1, skirt: 1, pp: 1, outfit: 'linen', tie: 3, tieC: '#c39a3a' },
  { sex: 'f', skin: '#f2d3b3', hair: '#1a1410', hairStyle: 6, beard: 0, beardLen: 0.6, hat: 'flat', hatCol: '#3a2c20', coat: '#2f2a28', shirt: '#e8e4dc', pants: '#566f8c', eyes: '#3a2a1a', coatLen: 0, boot: '#57402c', sp: 6, outfit: 'overall' },
];
