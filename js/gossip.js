'use strict';
/* ==========================================================
   FRONTIER'S END — dilden dile yayılan haber (G nesnesine eklenir)
   Kasabada olan bir olay önce görenlerce bilinir. Biri ötekine
   anlatır (js/npcmind.js sohbeti), ev halkına söyler; birkaç günde
   bütün kasaba duyar. Büyük haberler posta arabasıyla öbür
   kasabalara gider: yakına bir, uzağa dört günde.
   Haberi bilen senin hakkında ona göre düşünür (opOf), bilmeyen
   düşünmez. Yüzünü gören olmadıysa haber yayılır ama adın geçmez.
   Haber eskiyince unutulur.
   ========================================================== */
/* op: bilenin sana bakışı (adın geçiyorsa) · far: öbür kasabalara gider · d: kaç gün konuşulur */
const RUMS = {
  kill:   { op: -14, far: 1, d: 22 },
  rob:    { op: -8, far: 1, d: 14 },
  bounty: { op: 5, far: 1, d: 12 },
  rich:   { op: 2, far: 0, d: 7 },
  help:   { op: 6, far: 1, d: 14 },
  wed:    { op: 0, far: 0, d: 5 },
  fun:    { op: 0, far: 0, d: 5 },
  fire:   { op: 0, far: 1, d: 10 },
  saved:  { op: 10, far: 1, d: 16 },
  fair:   { op: 0, far: 1, d: 4 },
  race:   { op: 4, far: 1, d: 8 },
  mayor:  { op: 0, far: 1, d: 10 },
  nc:     { op: 0, far: 1, d: 8 },   // kasabalıların suçları (js/npccrime.js); n: { k suç, c yakalandı, nm suçlu, h ceset yok }
};
/* townNote türleri: yalnız bu ikisi burada yayılır; silah sesi ve dörtnal o an konuşulup unutulur */
const RUM_NOTE = { robbery: 'rob', bounty: 'bounty', rich: 'rich' };
const RUM_MAX = 14;

const GossipSystems = {
  /* o: { t, x, y, v: adı geçen, n: ek söz, who: 1 oyuncunun adı geçer } */
  rumAdd(k, o) {
    const D = RUMS[k]; if (!D || !this.rum || !o.t) return null;
    const who = o.who !== undefined ? o.who : ['wed', 'fun', 'fire', 'fair', 'mayor', 'nc'].includes(k) ? 0 : k === 'rob' ? +!this.anonymous() : 1;
    const same = this.rum.find(r => r.k === k && r.src === o.t.id && (r.v || '') === (o.v || '') && this.clock - r.c < 360); if (same) { if (who) same.who = 1; return same; }
    const R = { id: (this.rum.reduce((m, r) => Math.max(m, r.id), 0) || 0) + 1, k, c: Math.round(this.clock), d: this.day, src: o.t.id, who, v: o.v, n: o.n, tw: {} };
    // ilk bilenler: görenler ve duyanlar; kimse yoksa bir kişi
    const L = this.rumFolk(o.t), at = o.x === undefined ? [] : L.filter(r => r.ent && !r.ent.remove && dist2(r.ent.x, r.ent.y, o.x, o.y) < 220 * 220).map(r => r.id);
    R.tw[o.t.id] = { c: R.c, kn: at.length ? at.slice(0, 8) : L.length ? [pick(L).id] : [] };
    if (D.far) { R.go = {}; const T = this.world.towns.filter(t => t !== o.t && !t.ghost), far = Math.max(1, ...T.map(t => dist(t.cx, t.cy, o.t.cx, o.t.cy))); for (const t of T) R.go[t.id] = Math.round(this.clock + 1440 * (1 + 3 * dist(t.cx, t.cy, o.t.cx, o.t.cy) / far)); }
    this.rum.push(R); if (this.rum.length > RUM_MAX) this.rum.shift();
    return R;
  },
  rumFolk(t) { return this.residents(t).filter(r => !r.dead && !r.temp && r.occ !== 'baby'); },
  rumKnows(r, R) { const T = r.t && R.tw[r.t.id]; return !!T && (!!T.all || T.kn.includes(r.id)); },
  rumLearn(r, R) { const T = R.tw[r.t.id]; if (T && !T.all && !T.kn.includes(r.id)) T.kn.push(r.id); },
  rumOp(r) { let s = 0; const L = this.rum; if (L) for (const R of L) if (R.who && RUMS[R.k].op && this.rumKnows(r, R)) s += RUMS[R.k].op; return s && clamp(s, -45, 25); },

  /* saat başı: ev halkı birbirine anlatır, haber büyür; posta arabası yola çıkarır */
  rumTick() {
    const h = Math.floor(this.clock / 60); if (!this.rum || !this.rum.length) { this._rumH = h; return; } if (this._rumH === undefined || this._rumH > h) this._rumH = h;
    for (let n = Math.min(72, h - this._rumH); n > 0; n--) this.rumHour((h - n + 1) * 60);
    this._rumH = h;
  },
  rumHour(c) {
    const night = (c / 60) % 24 < 6, here = this.curTown;
    this.rum = this.rum.filter(R => c - R.c < (R.n && R.n.u ? Math.max(1, R.n.u - R.d + 1) : RUMS[R.k].d) * 1440);
    for (const R of this.rum) {
      if (R.go) for (const id of Object.keys(R.go)) if (c >= R.go[id]) {
        const t = this.world.towns.find(q => q.id === id); delete R.go[id]; if (!t) continue; const L = this.rumFolk(t);
        // yolcuyu ilk karşılayanlar: istasyon, saloon ve seyis
        R.tw[id] = { c, kn: [...new Set([...L.filter(r => r.occ === 'keeper' && r.work && ['station', 'saloon', 'cantina', 'stable', 'post'].includes(r.work.type)), ...(L.length ? [pick(L)] : [])])].slice(0, 4).map(r => r.id) };
        if (R.who && here === id) UI.feed(Tr`📯 Posta arabası haber getirdi. ${t.n} artık ${this.rumName(R)} konuşuyor.`);
      }
      if (night) continue;
      for (const id in R.tw) {
        const T = R.tw[id]; if (T.all) continue; const t = this.world.towns.find(q => q.id === id), L = t ? this.rumFolk(t) : []; if (!L.length) { T.all = 1; T.kn = []; continue; }
        const K = L.filter(r => T.kn.includes(r.id)), rest = L.filter(r => !T.kn.includes(r.id)); if (rest.length <= L.length * 0.08) { T.all = 1; T.kn = []; continue; }
        let n = Math.max(chance(0.5) ? 1 : 0, Math.round(K.length * 0.16 * rest.length / L.length)); const homes = new Set(K.map(r => r.home)); rest.sort((a, b) => homes.has(b.home) - homes.has(a.home) || Math.random() - 0.5);
        for (const r of rest) { if (n-- <= 0) break; T.kn.push(r.id); }
      }
    }
  },

  /* ---------------- sözler ---------------- */
  rumSrc(R) { return this.world.towns.find(t => t.id === R.src)?.n || ''; },
  /* haberin adı (günlükte ve bildirimde) */
  rumName(R) {
    switch (R.k) {
      case 'kill': return Tr`${R.v} cinayetini`; case 'rob': return Tr('soygununu'); case 'bounty': return Tr('teslim ettiğin kaçağı'); case 'rich': return Tr('yeni dükkânını');
      case 'help': return Tr`${R.v} için yaptığını`; case 'saved': return Tr('söndürdüğün yangını'); case 'race': return Tr('kazandığın yarışı'); default: return Tr('seni');
    }
  },
  /* iki kişinin sohbeti: [anlatan, dinleyen, anlatan] */
  rumScript(R, t) {
    const P = this.player.name.split(' ')[0], s = this.rumSrc(R), far = R.src !== t.id, v = R.v;
    switch (R.k) {
      case 'kill':
        if (!R.who) return pick([[Tr`${v} öldürülmüş, duydun mu?`, Tr('Kim yapmış?'), Tr('Gören yok. Kapını kilitle.')], [Tr`${s} kasabasında ${v} adında birini öldürmüşler.`, Tr('Yakalamışlar mı?'), Tr('Kim olduğunu bilen yok.')]]);
        return far ? pick([[Tr`${s} kasabasından gelen yolcu anlattı: ${P}, ${v} adında birini vurmuş.`, Tr('Buraya da uğrar mı dersin?'), Tr('Umarım uğramaz.')], [Tr`${P} adını duydun mu? ${s} kasabasında adam öldürmüş.`, Tr('Duydum. Şerif de duymuştur.'), Tr('Duysa ne olacak?')]])
          : pick([[Tr`${v} öldü. Vuran ${P} diyorlar.`, Tr('Emin misin?'), Tr('Gören olmuş.')], [Tr`${P} bizim ${v.split(' ')[0]} için ne düşünüyordu ki?`, Tr('Bilmem. Evine başsağlığına gittim, kimse konuşmuyor.')]]);
      case 'rob':
        if (!R.who) return far ? [Tr`${s} kasabasında soygun olmuş.`, Tr('Kimmiş?'), Tr('Yüzü kapalıymış.')] : [Tr('Soygun olmuş, duydun mu?'), Tr('Kimin işi?'), Tr('Yüzünü gören yok.')];
        return far ? [Tr`${P} ${s} kasabasında soygun yapmış.`, Tr('Kasayı arkaya saklayalım.'), Tr('Ben çoktan sakladım.')] : [Tr`Soyan ${P} imiş. Yüzünü görmüşler.`, Tr('Utanmadan sokakta geziyor.'), Tr('Göz göze gelme.')];
      case 'bounty': return far ? [Tr`${P} ${s} kasabasında bir kanun kaçağını teslim etmiş.`, Tr('Ödül avcısı mı?'), Tr('Öyle diyorlar.')] : [Tr`${P} şerife bir kaçak getirmiş.`, Tr('Diri mi?'), Tr('Ona bakamadım.')];
      case 'rich': return pick([[Tr`${P} yeni bir dükkân almış diyorlar.`, Tr('Parası nereden?'), Tr('Sorma. Ben sormadım, sen de sorma.')], [Tr`${P} artık esnaf sayılır.`, Tr('Veresiye yazar mı?'), Tr('İlk günden sorma istersen.')]]);
      case 'help': return far ? [Tr`${s} kasabasında ${P} adında biri ${v} için koşturmuş.`, Tr('Karşılığında ne almış?'), Tr('Pek bir şey almamış.')] : [Tr`${P} dün ${v} için koşturdu.`, Tr('Öyle birine benzemiyordu.'), Tr('Ben de öyle sanıyordum.')];
      case 'saved': return far ? [Tr`${s} kasabasında yangın çıkmış. ${P} kova taşımış.`, Tr('Ev kurtulmuş mu?'), Tr('Kurtulmuş.')] : [Tr`${P} olmasa ${R.n || Tr('bina')} yanacaktı.`, Tr('Gördüm. Kovayı elinden bırakmadı.')];
      case 'fire': return far ? [Tr`${s} kasabasında yangın çıkmış.`, Tr('Ölen var mı?'), Tr('Yokmuş. Bina kül olmuş.')] : [Tr`${R.n || Tr('Bina')} kül oldu.`, Tr('Yeniden yapacaklar mı?'), Tr('Keresteler yolda diyorlar.')];
      case 'wed': return [Tr`${v} evlendi, duydun mu?`, Tr('Oradaydım. Bando geç kaldı.'), Tr('Bando hep geç kalır.')];
      case 'fun': return [Tr`${v} öldü. Haberin var mı?`, Tr('Var. Cenazesine gidelim.'), Tr('Gidelim.')];
      case 'fair': return far ? [Tr`${s} kasabasında panayır kuruluyormuş.`, Tr('At yarışı var mı?'), Tr('Ödülü de iyiymiş.')] : [Tr('Panayıra gidiyor musun?'), Tr('Bütün paramı at yarışına yatırdım.'), Tr('Eşine söyledin mi?')];
      case 'race': return [Tr`Panayırda yarışı ${P} kazanmış.`, Tr('Ata para basmayan var mı?'), Tr('Var. Ben.')];
      case 'mayor': return far ? [Tr`${s} kasabası belediye başkanını seçmiş: ${v}.`, Tr('Bizde de seçim olsa.'), Tr('Olsa da aynı kişi kazanır.')] : [Tr`Başkan ${v} ne yapacak dersin?`, Tr('Söz verdiğini yaparsa iyi.'), Tr('Yapmazsa iki yıl bekleriz.')];
      case 'nc': {
        const N = R.n || {}, w = N.nm;
        if (N.k === 'murder') return N.h ? pick([[Tr`${v} iki gündür ortada yok.`, Tr('Belki başka kasabaya gitti.'), Tr('Şapkasını almadan mı?')], [Tr`${v} nerede, bilen var mı?`, Tr('Kürekle birini görmüşler tepede.'), Tr('Gece vakti bahçe işi olmaz.')]])
          : w ? [Tr`${v} cinayetini ${w} işlemiş.`, Tr('Dün bana şapka çıkarmıştı.'), Tr('Şimdi şapkası da yok.')] : [far ? Tr`${s} kasabasında ${v} ölü bulunmuş.` : Tr`${v} ölü bulunmuş, duydun mu?`, Tr('Kim yapar bunu?'), Tr('Aramızdan biri. Kapını kilitle.')];
        if (N.k === 'arson') return w ? [Tr`Kundakçı ${w} çıktı.`, Tr('Cebinde hep kibrit olurdu.'), Tr('Sigara içmezdi ki.')] : [far ? Tr`${s} kasabasında bir evi yakmaya kalkmışlar.` : Tr`${v} kundaklanmış.`, Tr('Kim yapar bunu?'), Tr('Kibriti olan herkes.')];
        if (N.k === 'horse') return w ? [Tr`At hırsızı ${w} çıktı.`, Tr('Yürüyerek gezerdi hep.'), Tr('Demek bundanmış.')] : [far ? Tr`${s} kasabasında at çalınmış.` : Tr('Dün gece bir at gitmiş.'), Tr('Kendi mi gitmiş?'), Tr('Üstünde biri varmış.')];
        if (N.k === 'rob') return w ? [Tr`${w} yol kesmiş. Yakalamışlar.`, Tr('Tabancası var mıymış?'), Tr('Varmış. Mermisi yokmuş.')] : [far ? Tr`${s} sokaklarında gece adam soyuyorlarmış.` : Tr`${v} dün gece soyulmuş.`, Tr('Ne almışlar?'), Tr('Parasını. Bir de uykusunu.')];
        return w ? [Tr`${v} hırsızı bulundu: ${w}.`, Tr('Ne çalmış?'), Tr('Bir kaşık takımı. Çatallar duruyormuş.')] : [Tr`${v} soyulmuş.`, Tr('Kapı kilitli değil miymiş?'), Tr('Kilitliymiş. Hâlâ kilitli. İçi boş.')];
      }
    }
    return null;
  },
  /* sana söylenen söz */
  rumTell(R, r) {
    const s = this.rumSrc(R), far = R.src !== r.t.id, v = R.v;
    if (R.who) switch (R.k) {
      case 'kill': return far ? Tr`${s} kasabasında birini vurmuşsun. Yolcular anlattı.` : Tr`${v} için senin adını söylüyorlar.`;
      case 'rob': return far ? Tr`${s} kasabasındaki soygunu duyduk. Burada öyle şeyler yapma.` : Tr('Soygunu herkes biliyor. Benden uzak dur.');
      case 'bounty': return Tr('Şerife getirdiğin kaçağı konuşuyorlar. İyi iş.');
      case 'rich': return Tr('Dükkân almışsın. Hayırlı olsun.');
      case 'help': return Tr`${v} için yaptığını duydum. Bunu kimse unutmaz.`;
      case 'saved': return far ? Tr`${s} kasabasındaki yangını sen söndürmüşsün. Şapka çıkarılır.` : Tr('Yangında yaptığını gördüm. Eline sağlık.');
      case 'race': return Tr('Yarışı sen kazanmışsın! Bir dahaki sefere sana oynarım.');
    }
    switch (R.k) {
      case 'kill': return far ? Tr`${s} kasabasında bir cinayet işlenmiş. Kimin yaptığı belli değil.` : Tr`${v} öldürüldü. Kim yaptı, bilen yok.`;
      case 'rob': return far ? Tr`${s} kasabasını soymuşlar. Yüzleri kapalıymış.` : Tr('Soygunu duydun mu? Yüzünü gören olmamış.');
      case 'fire': return far ? Tr`${s} kasabasında bir bina yanmış.` : Tr`${R.n || Tr('Bina')} yandı. Yenisini yapıyorlar.`;
      case 'wed': return Tr`${v} evlendi. Bütün kasaba oradaydı.`;
      case 'fun': return Tr`${v} öldü. İyi insandı.`;
      case 'fair': return far ? Tr`${s} kasabasında panayır var. Atın iyiyse git.` : Tr('Panayır kuruldu. Yarışa yazılmayı unutma.');
      case 'nc': {
        const N = R.n || {}, w = N.nm;
        if (w) return Tr`${w} hücrede. ${this.jailCrime(N.k)}. Kim derdi ki?`;
        if (N.k === 'murder') return N.h ? Tr`${v} kayıp. Gece kürek sesi duyan olmuş.` : Tr`${v} öldürüldü. Katil aramızda geziyor.`;
        if (N.k === 'arson') return Tr('Kasabada bir kundakçı var. Kovayı kapının yanında tut.');
        if (N.k === 'horse') return Tr('At çalıyorlar. Seninkini sıkı bağla.'); if (N.k === 'rob') return Tr('Gece sokağa çıkma. Yol kesiyorlar.'); return Tr`${v} soyuldu. Bizim köpeği eve aldım.`;
      }
      case 'mayor': return far ? Tr`${s} kasabasının yeni başkanı ${v} olmuş.` : Tr`Başkan artık ${v}. Göreceğiz bakalım.`;
    }
    return null;
  },
  /* startTalk: konuşanlardan biri ötekinin bilmediği bir haberi anlatır, dinleyenler öğrenir */
  rumTalk(ppl, t) {
    if (!t || !this.rum || !this.rum.length || ppl.some(p => p.child)) return null; const L = [...this.rum].reverse();
    for (const R of L) {
      const k = ppl.findIndex(p => p.res && this.rumKnows(p.res, R)); if (k < 0) continue; const news = ppl.some(p => p.res && !this.rumKnows(p.res, R)); if (!chance(news ? 0.8 : 0.12)) continue;
      const s = this.rumScript(R, t); if (!s) continue; if (k > 0) ppl.unshift(ppl.splice(k, 1)[0]);   // anlatan başlar
      for (const p of ppl) if (p.res) this.rumLearn(p.res, R); return s;
    }
    return null;
  },
  /* selamda: henüz sana söylemediği en yeni haber */
  rumLine(r) {
    if (!this.rum || r.occ === 'kid') return null; const m = this.mem(r);
    for (let i = this.rum.length - 1; i >= 0; i--) { const R = this.rum[i]; if (R.id <= (m.rn || 0)) return null; if (!this.rumKnows(r, R)) continue; const s = this.rumTell(R, r); if (s) { m.rn = R.id; return s; } }
    return null;
  },
  /* Sohbet Et: sorarsan başka kasabalardan haber verir */
  rumAsk(r) {
    const L = (this.rum || []).filter(R => this.rumKnows(r, R)), R = L.length && (L.filter(q => q.src !== r.t.id).pop() || pick(L)); const s = R && this.rumTell(R, r);
    return s ? [R.src !== r.t.id ? Tr('Başka kasabalardan haber var mı?') : Tr('Kasabada ne konuşuluyor?'), s] : null;
  },
  /* Günlük: senin hakkında konuşulanlar ve nerelere ulaştığı */
  rumJournal() {
    const L = (this.rum || []).filter(R => R.who).reverse(); if (!L.length) return '';
    return `<h3 class="jr-sub">${Tr('Hakkında Konuşulanlar')}</h3><ul class="jr-news">${L.slice(0, 6).map(R => {
      const T = Object.keys(R.tw).map(id => { const t = this.world.towns.find(q => q.id === id); return t && t.n; }).filter(Boolean);
      return `<li><b class="${RUMS[R.k].op < 0 ? 'dv-dn' : 'dv-up'}">${escapeHtml(capFirst(this.rumTitle(R)))}</b>${T.join(', ')}</li>`;
    }).join('')}</ul>`;
  },
  rumTitle(R) {
    switch (R.k) {
      case 'kill': return Tr`${R.v} cinayeti`; case 'rob': return Tr`${this.rumSrc(R)} soygunu`; case 'bounty': return Tr('Teslim edilen kaçak'); case 'rich': return Tr('Yeni dükkân');
      case 'help': return Tr`${R.v} için iyilik`; case 'saved': return Tr`${this.rumSrc(R)} yangını`; default: return Tr('Panayır yarışı');
    }
  },
};
