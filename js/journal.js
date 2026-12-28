'use strict';
/* ==========================================================
   FRONTIER'S END — oyuncunun defteri: Günlük ve Duraklat (UI'ya eklenir)
   Deri kaplı açık defter, iki sayfa (img/evrak/defter*.webp, tools/evrak-art.js defter; biçimi css/style.css .defter). Altı
   sekme kâğıt etiketlerdedir: Karakter, İşler (elindeki işler, işletmelerin), İnsanlar (İsimler defteri, yakınların),
   Dünya (kasabalar, haberler, yadigârlar, yol notları), İlerleme (tamamlanma, açılanlar, başarımlar) ve Posta. Süren bir
   işin varken İşler açılır. Oyunun kuralları wikidedir: alttaki düğme onu açar.
   Her sayfa kendi içinde kayar. Portre oyunun kendi modelinden mürekkeple çizilir (js/inkmodel.js): görünüş değişmedikçe
   bir kez çizilir, sayfa onu beklemez.
   ========================================================== */
const JournalUI = {
  jrTabs() { return [['ben', Tr('Karakter')], ['is', Tr('İşler')], ['insan', Tr('İnsanlar')], ['dunya', Tr('Dünya')], ['iler', Tr('İlerleme')], ['posta', Tr('Posta')]]; },
  /* tab: sekmenin adı; verilmezse süren iş varken İşler, yoksa Karakter */
  openJournal(tab) {
    const T = this.jrTabs(), n = T.length, el = el_('div', 'modal panel journal ev ev-kahve defter'), wiki = Tr('Oyun Rehberi (Wiki)');
    const m = this.makeModal(el, { scroll: true, page: (dx) => this.dfPage(el, m, dx), noFocus: true, onTab: (d) => { m.tab = (m.tab + d + n) % n; render(); Audio_.play('paper', { vol: 0.35 }); }, onAlt: () => this.openWiki($('.pf-wiki span', el), wiki) });
    m.ev = { ty: '', tone: 'kahve', book: 1 };
    m.tab = Math.max(0, T.findIndex(q => q[0] === (tab || (this.jobList().length ? 'is' : 'ben'))));
    const render = () => {
      const id = T[m.tab][0], dot = { posta: G.mail && G.mail.in.some(e => e.st === 1), insan: G.tale && G.tale.fresh };   // okunmamış mektup, deftere düşen yeni not
      const tabs = T.map(([k, t], i) => `<span class="tab ${i === m.tab ? 'on' : ''}" data-tab="${i}">${t}${dot[k] && k !== id ? '<i class="tab-new"></i>' : ''}</span>`).join(''), [L, R] = this.journalTab(id);
      m.focusEl = null; m.pg = -1;
      el.innerHTML = `<i class="df-b"></i><div class="p-tabs">${Input.glyph('tabL')}${tabs}${Input.glyph('tabR')}</div>
        <div class="df-l scroll jr">${Icons.iconize(L)}</div><div class="df-r scroll jr">${Icons.iconize(R)}</div>
        <div class="p-foot">${this.footBtn('alt', wiki, 'pf-wiki')}${this.footBtn('back', this.backLabel(m), 'pf-back')}</div>`;
      $$('.tab', el).forEach(q => (q.onclick = () => { if (+q.dataset.tab === m.tab) return; m.tab = +q.dataset.tab; Audio_.play('paper', { vol: 0.35 }); render(); }));
      $$('.jr', el).forEach((q, i) => (q.onmouseenter = () => { m.pg = i; }));
      this.tabsInView(el);
      if (id === 'ben') this.inkFace(el);
      if (id === 'posta') this.mailTabBind(el, render);
      if (id === 'is') this.jobsBind(el, render);
      const fb = $('[data-firm]', el); if (fb) fb.onclick = () => this.openFirm(G.bizOf(G.insideB));
      $$('[data-paper]', el).forEach(q => { q.onclick = () => { const [t, x] = TALE_PAPER[q.dataset.paper](); this.info(t, `<p class="note">${x}</p>`); }; });
    };
    render();
    this.push(m); Audio_.play('paper', { vol: 0.4 });
  },
  /* kaydırılan sayfa: seçili öğenin sayfası; yoksa farenin üstünde durduğu ya da ◀ ▶ ile geçilen, o da yoksa taşan sayfa */
  dfPage(el, m, dx) {
    const P = $$('.jr', el), over = (q) => q && q.scrollHeight > q.clientHeight + 4; if (P.length < 2) return P[0];
    if (dx) { const i = dx > 0 ? 1 : 0; if (over(P[i])) m.pg = i; return null; }
    if (m.focusEl) { const i = P.findIndex(q => q.contains(m.focusEl)); if (i >= 0) return P[i]; }
    return m.pg >= 0 && over(P[m.pg]) ? P[m.pg] : over(P[0]) ? P[0] : P[1];
  },
  /* sekmenin sol ve sağ sayfası */
  journalTab(id) {
    if (id === 'ben') return this.jrMe();
    if (id === 'is') return this.jrJobs();
    if (id === 'insan') return this.jrFolk();
    if (id === 'dunya') { const [a, b] = this.townsJournal(); return [a, b + G.heirJournal() + this.fieldJournal()]; }
    if (id === 'iler') return [this.dfHead(Tr('İlerleme')) + G.progressHtml() + G.unlocksHtml(), this.jrAch()];
    return this.mailTab();   // js/mailui.js
  },
  dfHead(t, r) { return `<h2 class="df-h">${t}${r ? `<small>${r}</small>` : ''}</h2>`; },
  /* satır: solda ad, noktalı çizgi, sağda değer */
  dfFact(l, v, c = '') { return `<div class="df-f ${c}"><span>${l}</span><b>${v}</b></div>`; },
  /* mürekkeple çizilmiş ölçek: v yüzde, T çentikler, w sözü */
  dfGauge(l, v, w, T = [], c = '') { return `<div class="df-g ${c}"><span>${l}</span><i>${T.map(q => `<u style="left:${q}%"></u>`).join('')}<b style="left:${clamp(v, 0, 100).toFixed(1)}%"></b></i><em>${w}</em></div>`; },
  honorWord() { const h = G.honor; return h > 60 ? Tr('Saygın') : h > 20 ? Tr('Dürüst') : h > -20 ? Tr('Nötr') : h > -60 ? Tr('Şüpheli') : Tr('Kötü Şöhretli'); },

  /* ---------------- portre ---------------- */
  /* oyuncunun mürekkep portresi; sayfadaki bütün img.df-fig'lere konur. Sayfa önce gelir, çizim ardından belirir */
  inkFace(root) {
    const P = G.player, look = G.saveLook(P, null).look, k = JSON.stringify(look) + Math.floor(G.age / 3);
    const put = (u, at) => { for (const q of $$('img.df-fig', at)) if (q.getAttribute('src') !== u) { q.src = u; q.classList.add('on'); } };
    if (this._inkK === k) { if (this._inkU) put(this._inkU, root); return; }   // pencere henüz sayfada olmayabilir
    this._inkK = k; const old = this._inkU; this._inkU = '';
    const done = (c) => c.toBlob((b) => { if (old) URL.revokeObjectURL(old); if (this._inkK !== k || !b) return; put(this._inkU = URL.createObjectURL(b)); });
    if (window.__testNoInk) { done(makeCanvas(60, 64)); return; }
    setTimeout(() => {
      const W = 600, H = 640; let F = null; try { F = InkModel.figure(look, null, W, H, { k: 45, x: 0, y: 20.55, age: G.age }); if (G.state !== 'menu') InkModel.free(); } catch (e) { /* çizici yok */ }
      const c = makeCanvas(W, H), g = c.getContext('2d'); if (F) g.drawImage(F, 0, 0, W, H); else Spr.portrait(g, W, H, look, G.age);
      // omuzlardan aşağısı kâğıtta solar
      if (F) { g.globalCompositeOperation = 'destination-in'; const f = g.createLinearGradient(0, 0, 0, H); f.addColorStop(0, '#000'); f.addColorStop(0.74, '#000'); f.addColorStop(0.985, 'rgba(0,0,0,0)'); g.fillStyle = f; g.fillRect(0, 0, W, H); }
      done(c);
    }, 70);
  },

  /* ---------------- Karakter ---------------- */
  jrMe() {
    const P = G.player, S = G.stats, C = G.gang, V = G.infl ? G.influence() : 0, IL = G.infl && INF_LV[G.infLv(V)], F = [], f = (l, v, c) => F.push(this.dfFact(l, v, c));
    f(Tr('Nakit'), fmtMoney(P.money)); f(Tr('Banka'), fmtMoney(G.bank));
    if (G.law.bounty > 0) f(Tr('Başındaki Ödül'), `${fmtMoney(G.law.bounty)} · ${CRIME_CLS_N[Math.min(4, G.recClass())]}`, 'no');
    if (C && (C.own || C.mem)) f(Tr('Çete'), `${escapeHtml(C.own ? C.own.n : G.gangN(C.mem.g))} · ${C.own ? Tr('Reis') : G.gangRankN(G.gangRank())}`);
    if (G.guards.length) f(Tr('Korumalar'), G.guards.map(g => escapeHtml(g.name)).join(', '));
    f(Tr('At'), G.horse ? `${escapeHtml(G.horse.name)} · ${Tr`Bağ ${G.horse.bondLv}/4`}` : Tr('Yok'));
    f(Tr('Mülkler'), G.props.length ? G.props.map(id => PROPERTIES.find(p => p.id === id).n).join(', ') : Tr('Yok'));
    f(Tr('Aile'), [G.family.spouse ? escapeHtml(G.family.spouse.name) : Tr('Bekar'), ...G.family.children.map(c => escapeHtml(c.name))].join(', '));
    const st = [[Tr('Hayatta kalınan gün'), G.day], [Tr('Avlanan hayvan'), S.animals], [Tr('Öldürülen haydut'), S.bandits], [Tr('Toplam öldürülen insan'), S.kills], [Tr('Yürünen mesafe'), S.walkMiles.toFixed(1) + Tr(' mil')], [Tr('At sırtında'), S.rideMiles.toFixed(1) + Tr(' mil')], [Tr('Toplanan bitki'), S.herbs], [Tr('Tutulan balık'), S.fish], [Tr('Yenen yemek'), S.eaten], [Tr('Kazanılan toplam para'), fmtMoney(S.earned)], [Tr('Çalışılan vardiya'), S.shifts], [Tr('Yardım edilen yabancı'), S.helped], [Tr('Keşfedilen yer'), G.discovered.size], [Tr('Ziyaret edilen kasaba'), G.visited.size + ' / ' + G.world.towns.length], [Tr('Kurulan kamp'), S.camps], [Tr('Tren yolculuğu'), S.trainRides], [Tr('Bulunan altın'), S.nuggets], [Tr('Kazanılan Yirmi Bir eli'), S.bjWins], [Tr('Kazanılan poker eli'), S.pokerWins || 0], [Tr('Kazanılan bilardo oyunu'), S.billiardsWon || 0], [Tr('Kazanılan dart oyunu'), S.dartWins || 0], [Tr('Bilek güreşi zaferi'), S.armWins]];
    const skill = (k) => { const s = G.skills[k], need = Math.round(40 * Math.pow(s.lv, 1.5)), p = s.lv >= 10 ? 0 : s.xp / need; return `<div class="skill"><span>${SKILLS[k].n}<small>${SKILLS[k].d}</small></span><i>${Array.from({ length: 10 }, (_, i) => `<u${i < s.lv ? ' class="on"' : i === s.lv && p > 0 ? ` style="--p:${Math.round(p * 100)}%"` : ''}></u>`).join('')}</i></div>`; };
    return [`<div class="df-me"><div class="df-t"${/[ğışçöüĞİŞÇÖÜ]/.test(P.name) ? '' : ' lang="en"'}>${Evrak.title(escapeHtml(P.name))}</div><div class="df-s">${Tr`${G.age} yaşında`} · ${G.dateStr()}</div><img class="df-fig" alt="" draggable="false">
      <div class="df-gs">${this.dfGauge(Tr('Onur'), 50 + G.honor / 2, this.honorWord(), [0, 50, 100], 'hon')}${IL ? this.dfGauge(Tr('Nüfuz'), V, IL.n, [0, ...INF_LV.slice(1).map(l => l.min), 100]) : ''}</div></div>`,
    `${F.join('')}${this.heatRow()}<h3 class="jr-sub">${Tr('Yetenekler')}</h3>${Object.keys(SKILLS).map(skill).join('')}<h3 class="jr-sub">${Tr('İstatistikler')}</h3>${st.map(r => this.dfFact(r[0], r[1])).join('')}`];
  },

  /* ---------------- İşler ----------------
     Süren her iş bir satır: çete işi (üyelikten ve kendi çetenden), çete daveti, ödül avı, komşu ricası, toplantı.
     { ic, t: ad, n: kaçı bitti, x: ne yapılacak, w: kimin için, r: ödeme, u: kalan süre, late, go: haritada göster, no: iptal } */
  jobList() {
    const L = [], S = G.gang, P = G.player, B = G.activeBounty, N = GANG_JOBN(), at = (x, y, n) => () => G.setWaypoint(x, y, n);
    for (const J of G.gangJobs()) {
      const own = S.own && S.own.job === J, M = S.mem, v = own ? J.pay : Math.round(J.pay * (M.test ? 1 : GANG.SHARE[G.gangRank(M)]) * (G.day > J.u ? 0.6 : 1));
      L.push({ ic: 'mask', t: N[J.k], n: J.need > 1 ? `${J.n}/${J.need}` : '', x: G.gangJobNote(J).replace(/ \(\d+\/\d+\)$/, ''), w: own ? S.own.n : G.gangN(M.g), r: (own ? '~' : '') + fmtMoney(v), u: J.done ? '' : G.gangJobLeft(J), late: !J.done && J.u <= G.day, go: G.gangJobAt(J) && (() => G.gangJobGo(J)) });
    }
    if (S && S.inv && G.day <= S.inv.d) { const q = G.gangPoi(S.inv.g); L.push({ ic: 'talk', t: G.gangN(S.inv.g), x: Tr('Kampta seni bekliyorlar. Silahını çekmeden gir.'), u: G.gangJobLeft({ u: S.inv.d }), go: at(q.x, q.y, Tr('Çete Kampı')) }); }
    if (B) {
      const near = (b) => dist2(b.door.x, b.door.y, P.x, P.y), o = B.done && G.world.buildings.filter(b => b.type === 'sheriff' && b.door).sort((a, b) => near(a) - near(b))[0];
      L.push({ ic: 'skull', t: Tr`Ödül Avı: ${B.name}`, x: B.done ? Tr('Teslim ettin. Ödülünü şerif ofisinden al.') : Tr('Canlı getirirsen ödülün tamamı, ölüsüne yarısı.'), r: fmtMoney(B.reward), go: B.done ? o && at(o.door.x, o.door.y, o.name) : at(B.bx || B.x, B.by || B.y, B.name) });
    }
    const f = G.favNow(); if (f) L.push({ ic: 'heartp', t: f.who, x: f.x, u: Tr`${f.h} saat`, late: f.h <= 3, go: G.favPoint() && (() => { G.setWaypoint(null); G.favMark(true); }) });
    if (G.meet) { const w = G.meetWhen(), b = G.meetB(); L.push({ ic: 'mail', t: G.meet.k === 'table' ? Tr('Baronlar Masası') : Tr('Randevu'), x: G.meet.who.map(id => MAGNATES[id].n).join(', '), w: w.b, u: w.h, go: b && at(b.door.x, b.door.y, Tr('Toplantı')), no: () => G.meetDrop() }); }
    return L;
  },
  jobsHtml() {
    const L = this.jobList(); if (!L.length) return `<p class="jr-note">${Tr('Şu an üstünde bir iş yok.')}</p>`;
    const row = (J, i) => {
      const s = [J.w && escapeHtml(J.w), J.r, J.u && (J.late ? `<b>${escapeHtml(J.u)}</b>` : escapeHtml(J.u))].filter(Boolean).join(' · ');
      const go = J.go ? `<button type="button" class="jb-g nav" data-job="${i}">${Tr('Haritada Göster')}</button>` : '', no = J.no ? `<button type="button" class="jb-g nav" data-job="${i}" data-no="1">${Tr('İptal Et')}</button>` : '';
      return `<div class="jb">${Icons.glyph(J.ic, 'currentColor')}<div><h4>${escapeHtml(J.t)}${J.n ? `<em>${J.n}</em>` : ''}</h4><p>${escapeHtml(J.x)}</p>${s ? `<small>${s}</small>` : ''}<div class="jb-b">${go}${no}</div></div></div>`;
    };
    return `<div class="jbs">${L.map(row).join('')}</div>`;
  },
  jrJobs() {
    const none = !this.jobList().length, z = G.biz.length || G.lotsOwned.length;
    return [`${this.dfHead(Tr('İşler'))}${this.jobsHtml()}${none ? Evrak.art('bina-sheriff', 'big') : ''}`, `${this.dfHead(Tr('İşletmelerim'))}${this.bizJournal()}${z ? '' : Evrak.art('bina-county', 'big')}`];
  },
  jobsBind(el, render) {
    const L = this.jobList();
    $$('[data-job]', el).forEach(b => (b.onclick = () => { const J = L[+b.dataset.job]; Audio_.ui('ok'); if (b.dataset.no) { J.no(); render(); return; } J.go(); $$('.jb-g.on', el).forEach(q => { q.classList.remove('on'); q.textContent = Tr('Haritada Göster'); }); b.classList.add('on'); b.textContent = Tr('İşaretlendi'); }));
  },

  /* ---------------- İnsanlar ---------------- */
  jrFolk() {
    let c = '', un = 0;
    for (const t of G.world.towns) {
      const R = G.romances[t.id]; if (!R) continue;
      const wed = G.family.spouse && G.family.spouse.id === R.id; if (!wed && !G.visited.has(t.id)) { un++; continue; }
      const v = wed ? 5 : Math.round(R.rel / 20);
      c += `<div class="rel"><span>${escapeHtml(R.name)}<small>${t.n}</small></span><i>${Array.from({ length: 5 }, (_, i) => Icons.glyph('heart', i < v ? '#a5281c' : 'rgba(42,26,18,0.20)')).join('')}</i><em>${wed ? Tr('Eşin') : R.rel >= 80 ? Tr('Evlenmeye hazır') : R.rel >= 50 ? Tr('Yakın') : R.rel >= 20 ? Tr('Tanıdık') : Tr('Yabancı')}</em></div>`;
    }
    const rel = `${this.dfHead(Tr('İlişkiler'))}${c}${un ? `<p class="jr-note">${Tr`Öteki kasabalarda daha tanımadığın ${un} kişi var.`}</p>` : ''}${G.family.spouse ? '' : `<p class="jr-note">${Tr('Yakınlık 80 olunca, bir mülkün de varsa evlenme teklif edebilirsin.')}</p>`}`, rest = G.favJournal() + G.kinJournal() + G.rumJournal();
    return G.tale ? [this.dfHead(Tr('İsimler')) + G.taleJournal(), rel + rest] : [rel, rest || Evrak.art('bina-church', 'big')];
  },

  /* ---------------- İlerleme: başarımlar ---------------- */
  jrAch() {
    const S = G.stats, A1 = (A) => {
      const got = G.achieved[A.id], prog = A.s ? Math.min(A.v, Math.floor(S[A.s] || (A.s === 'age' ? G.age : 0))) : 0;
      return `<div class="ach ${got ? 'got' : ''}">${Icons.glyph('trophy', got ? '#a5281c' : 'rgba(42,26,18,0.28)')}<div><b>${A.n}</b>${!got && A.s ? `<em>${prog}/${A.v}</em>` : ''}<p>${A.d}</p>${A.perk ? `<small>${A.perk}</small>` : ''}</div></div>`;
    };
    // önce kazanılanlar
    const L = [...ACHIEVEMENTS].sort((a, b) => !!G.achieved[b.id] - !!G.achieved[a.id]);
    return `${this.dfHead(Tr('Başarımlar'), `${Object.keys(G.achieved).length} / ${ACHIEVEMENTS.length}`)}${L.map(A1).join('')}`;
  },

  /* ---------------- Duraklat ----------------
     Aynı defter: solda seçenekler, sağda oyuncunun sayfası (portre, nerede ne zaman, para, at, süren iş) */
  openPause() {
    Audio_.ui('ok');
    document.body.classList.add('paused');
    const card = this.pauseDossier();
    this.menu({
      title: Tr('Duraklatıldı'), cls: 'pause', closeBtn: false, side: () => { requestAnimationFrame(() => this.inkFace()); return card; }, onClose: () => document.body.classList.remove('paused'),
      items: [
        { label: Tr('Devam Et'), fn: () => this.pop() },
        { label: Tr('Harita'), fn: () => { this.pop(); this.openMap(); } },
        { label: Tr('Çanta'), fn: () => { this.pop(); this.openSatchel(); } },
        { label: Tr('Günlük'), fn: () => { this.pop(); this.openJournal(); } },
        { label: Tr('Rehber'), fn: () => { this.pop(); this.openWelcome(); } },
        { label: G.difficulty === 'hard' ? Tr('Oyunu Kaydet') : Tr`Oyunu Kaydet (${G.slot}. yuva)`, fn: () => G.saveGame() },
        { label: Tr('Kayıt Yükle'), fn: () => this.openSlots('load') },
        { label: Tr('Ayarlar'), fn: () => this.openSettings() },
        { label: Tr('Tuş Atamaları'), fn: () => this.openControls() },
        ...(Platform.canQuit ? [{ label: Tr('Oyundan Çık'), fn: () => this.confirm(Tr('Oyundan Çık'), Tr('Oyun kaydedilip kapatılsın mı?'), () => { G.saveGame(true); Platform.quit(); }, Tr('Vazgeç'), Tr('Kaydet ve Çık')) }] : []),
        { label: Tr('Ana Menüye Dön'), fn: () => this.confirm(Tr('Ana Menü'), Tr('Kaydedilmemiş ilerleme kaybolabilir. Kaydedip çıkılsın mı?'), () => { G.saveGame(true); this.closeAll(); this.showMainMenu(); }, Tr('Vazgeç'), Tr('Kaydet ve Çık')) },
      ],
    });
  },
  pauseDossier() {
    const P = G.player, W = G.world, t = W.townAt(P.x, P.y, 20), reg = W.regionAt(P.x, P.y), df = DIFFICULTIES.find(d => d.id === G.difficulty), h = G.horse && !G.horse.dead ? G.horse : null;
    const sec = G.playtime || 0, ph = Math.floor(sec / 3600), pm = Math.floor(sec / 60) % 60, f = (l, v, c) => this.dfFact(l, v, c), J = this.jobList()[0], w = G.waypoint;
    return `<div class="df-me"><div class="df-t"${/[ğışçöüĞİŞÇÖÜ]/.test(P.name) ? '' : ' lang="en"'}>${Evrak.title(escapeHtml(P.name))}</div><div class="df-s">${Tr`${G.age} yaşında`}${df ? ' · ' + df.n : ''}</div><img class="df-fig" alt="" draggable="false">
      <div class="df-gs">${this.dfGauge(Tr('Onur'), 50 + G.honor / 2, this.honorWord(), [0, 50, 100], 'hon')}</div></div>
      <div class="df-fs">${f(Tr('Konum'), t ? t.n : reg)}${f(Tr('Zaman'), `${G.timeStr()} · ${G.dateStr()}`)}${f(Tr('Hava'), `${this.weatherName()} · ${Math.round(G.feltTemp)}°`)}${f(Tr('Para'), `${fmtMoney(P.money)}${G.bank ? ` · ${Tr('Banka')} ${fmtMoney(G.bank)}` : ''}`)}${f(Tr('At'), h ? `${escapeHtml(h.name)} · ${Tr`Bağ ${h.bondLv}/4`}` : Tr('Atın yok'))}${f(Tr('Oynama'), ph ? Tr`${ph} sa ${pm} dk` : Tr`${pm} dk`)}${G.law.bounty > 0 ? f(Tr('Başındaki Ödül'), fmtMoney(G.law.bounty), 'no') : ''}${J ? f(Tr('Süren iş'), `${escapeHtml(J.t)}${J.n ? ' ' + J.n : ''}`, 'is') : w ? f(Tr('Hedef'), `${w.n ? escapeHtml(w.n) + ' · ' : ''}${fmtDist(dist(P.x, P.y, w.x, w.y))}`, 'is') : ''}</div>`;
  },
};
Object.assign(UI, JournalUI);
