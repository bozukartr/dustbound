'use strict';
/* ==========================================================
   FRONTIER'S END — Günlük (UI'ya eklenir)
   Altı sekme: Karakter (portre, yetenekler, istatistikler), İşler
   (elindeki işler, yeriyle; işletmelerin), İnsanlar (İsimler
   defteri, yakınların, söylentiler), Dünya (kasabalar, yadigârlar,
   yol notları), İlerleme (tamamlanma, açılanlar, başarımlar) ve
   Posta. Süren bir işin varken İşler sekmesinde açılır. Oyunun
   kuralları wikidedir: alttaki düğme onu açar.
   ========================================================== */
const JournalUI = {
  jrTabs() { return [['ben', Tr('Karakter')], ['is', Tr('İşler')], ['insan', Tr('İnsanlar')], ['dunya', Tr('Dünya')], ['iler', Tr('İlerleme')], ['posta', Tr('Posta')]]; },
  /* tab: sekmenin adı; verilmezse süren iş varken İşler, yoksa Karakter */
  openJournal(tab) {
    const T = this.jrTabs(), n = T.length, el = el_('div', 'modal panel journal'), wiki = Tr('Oyun Rehberi (Wiki)');
    const m = this.makeModal(el, { scroll: true, noFocus: true, onTab: (d) => { m.tab = (m.tab + d + n) % n; render(); Audio_.ui('move'); }, onAlt: () => this.openWiki($('.pf-wiki span', el), wiki) });
    m.tab = Math.max(0, T.findIndex(q => q[0] === (tab || (this.jobList().length ? 'is' : 'ben'))));
    const render = () => {
      const id = T[m.tab][0], dot = { posta: G.mail && G.mail.in.some(e => e.st === 1), insan: G.tale && G.tale.fresh };   // okunmamış mektup, deftere düşen yeni not
      const tabs = T.map(([k, t], i) => `<span class="tab ${i === m.tab ? 'on' : ''}" data-tab="${i}">${t}${dot[k] && k !== id ? '<i class="tab-new"></i>' : ''}</span>`).join('');
      m.focusEl = null;
      el.innerHTML = `<div class="p-head"><div class="p-title">${Tr`Günlük`}</div></div><div class="p-tabs">${Input.glyph('tabL')}${tabs}${Input.glyph('tabR')}</div>
        <div class="p-body"><div class="scroll jr">${Icons.iconize(this.journalTab(id))}</div></div>
        <div class="p-foot"><span class="pf-hint">${Input.glyph('tabL')}${Input.glyph('tabR')}<span>${Tr('Sekme')}</span></span>${this.footBtn('alt', wiki, 'pf-wiki')}${this.footBtn('back', this.backLabel(m), 'pf-back')}</div>`;
      $$('.tab', el).forEach(q => (q.onclick = () => { m.tab = +q.dataset.tab; render(); }));
      this.tabsInView(el);
      const pc = $('#jr-portrait', el); if (pc) Spr.portrait(pc.getContext('2d'), pc.width, pc.height, G.player.look, G.age);
      if (id === 'posta') this.mailTabBind(el, render);
      if (id === 'is') this.jobsBind(el, render);
      const fb = $('[data-firm]', el); if (fb) fb.onclick = () => this.openFirm(G.bizOf(G.insideB));
      $$('[data-paper]', el).forEach(q => { q.onclick = () => { const [t, x] = TALE_PAPER[q.dataset.paper](); this.info(t, `<p class="note">${x}</p>`); }; });
    };
    render();
    this.push(m);
  },
  journalTab(id) {
    if (id === 'ben') return this.jrMe();
    if (id === 'is') return `${this.jobsHtml()}<h3 class="jr-sub">${Tr('İşletmelerim')}</h3>${this.bizJournal()}`;
    if (id === 'insan') return this.jrFolk();
    if (id === 'dunya') return this.townsJournal() + G.heirJournal() + this.fieldJournal();
    if (id === 'iler') return G.progressHtml() + G.unlocksHtml() + this.jrAch();
    return this.mailTab();   // js/mailui.js
  },

  /* ---------------- Karakter ---------------- */
  jrMe() {
    const P = G.player, S = G.stats, born = START_YEAR - START_AGE;
    const honorTxt = G.honor > 60 ? Tr('Saygın') : G.honor > 20 ? Tr('Dürüst') : G.honor > -20 ? Tr('Nötr') : G.honor > -60 ? Tr('Şüpheli') : Tr('Kötü Şöhretli');
    const rows = [[Tr('Hayatta kalınan gün'), G.day], [Tr('Avlanan hayvan'), S.animals], [Tr('Öldürülen haydut'), S.bandits], [Tr('Toplam öldürülen insan'), S.kills], [Tr('Yürünen mesafe'), S.walkMiles.toFixed(1) + Tr(' mil')], [Tr('At sırtında'), S.rideMiles.toFixed(1) + Tr(' mil')], [Tr('Toplanan bitki'), S.herbs], [Tr('Tutulan balık'), S.fish], [Tr('Yenen yemek'), S.eaten], [Tr('Kazanılan toplam para'), fmtMoney(S.earned)], [Tr('Çalışılan vardiya'), S.shifts], [Tr('Yardım edilen yabancı'), S.helped], [Tr('Keşfedilen yer'), G.discovered.size], [Tr('Ziyaret edilen kasaba'), G.visited.size + ' / ' + G.world.towns.length], [Tr('Kurulan kamp'), S.camps], [Tr('Tren yolculuğu'), S.trainRides], [Tr('Bulunan altın'), S.nuggets], [Tr('Kazanılan Yirmi Bir eli'), S.bjWins], [Tr('Kazanılan poker eli'), S.pokerWins || 0], [Tr('Kazanılan bilardo oyunu'), S.billiardsWon || 0], [Tr('Kazanılan dart oyunu'), S.dartWins || 0], [Tr('Bilek güreşi zaferi'), S.armWins]];
    const skills = Object.keys(SKILLS).map(k => {
      const s = G.skills[k], need = Math.round(40 * Math.pow(s.lv, 1.5));
      return `<div class="skill"><div class="sk-n">${SKILLS[k].n} <span>${Tr`Sv. ${s.lv}/10`}</span></div><div class="sk-d">${SKILLS[k].d}</div><div class="sk-bar"><i style="width:${s.lv >= 10 ? 100 : s.xp / need * 100}%"></i></div></div>`;
    });
    return `<div class="jr-char"><canvas id="jr-portrait" width="220" height="264"></canvas><div class="jr-info">
      <h2>${escapeHtml(P.name)}</h2>
      <div class="jr-row">${Tr`<b>Doğum:</b> ${born} &nbsp; <b>Yaş:</b> ${G.age} &nbsp; <b>Yıl:</b> ${G.year}`}</div>
      <div class="jr-row">${Tr`<b>Onur:</b> ${honorTxt} (${Math.round(G.honor)})`}<div class="honorbar"><i style="left:${50 + G.honor / 2}%"></i></div></div>
      ${this.infRow()}
      <div class="jr-row">${Tr`<b>Nakit:</b> ${fmtMoney(P.money)} &nbsp; <b>Banka:</b> ${fmtMoney(G.bank)}`}</div>
      ${G.law.bounty > 0 ? `<div class="jr-row">${Tr`<b>Başındaki Ödül:</b> ${fmtMoney(G.law.bounty)}`} <span class="dim">(${Tr`dosya: ${CRIME_CLS_N[Math.min(4, G.recClass())]}`})</span></div>` : ''}
      ${this.heatRow()}
      ${G.gang && (G.gang.own || G.gang.mem) ? `<div class="jr-row">${Tr`<b>Çete:</b> ${escapeHtml(G.gang.own ? G.gang.own.n : G.gangN(G.gang.mem.g))} (${G.gang.own ? Tr('Reis') : G.gangRankN(G.gangRank())})`}</div>` : ''}
      ${G.guards.length ? `<div class="jr-row">${Tr`<b>Korumalar:</b> ${G.guards.map(g => `${escapeHtml(g.name)} (${GUARD_TRAITS[g.trait].n})`).join(', ')}`}</div>` : ''}
      <div class="jr-row">${Tr`<b>At:</b> ${G.horse ? Tr`${G.horse.name} (${G.horse.def.n}) — Bağ ${G.horse.bondLv}/4` : Tr('Yok')}`}</div>
      <div class="jr-row">${Tr`<b>Mülkler:</b> ${G.props.length ? G.props.map(id => PROPERTIES.find(p => p.id === id).n).join(', ') : Tr('Yok')}`}</div>
      <div class="jr-row">${Tr`<b>Aile:</b> ${G.family.spouse ? Tr`Eşi: ${G.family.spouse.name}` : Tr('Bekar')}${G.family.children.length ? Tr(' • Çocuklar: ') + G.family.children.map(c => c.name).join(', ') : ''}`}</div>
    </div></div>
    <h3 class="jr-sub">${Tr('Yetenekler')}</h3><div class="skills">${skills.join('')}</div>
    <h3 class="jr-sub">${Tr('İstatistikler')}</h3><div class="jr-st">${rows.map(r => `<div><span>${r[0]}</span><b>${r[1]}</b></div>`).join('')}</div>`;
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
      return `<div class="jb">${Icons.glyph(J.ic, '#d9b36a')}<div><h4>${escapeHtml(J.t)}${J.n ? `<em>${J.n}</em>` : ''}</h4><p>${escapeHtml(J.x)}</p>${s ? `<small>${s}</small>` : ''}</div><span>${go}${no}</span></div>`;
    };
    return `<div class="jbs">${L.map(row).join('')}</div>`;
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
      c += `<div class="rel"><div class="r-n">${escapeHtml(R.name)}</div><div class="r-t">${t.n}</div><div class="r-bar"><i style="width:${wed ? 100 : R.rel}%"></i></div><div class="r-s">${wed ? Tr('❤ Eşin') : R.rel >= 80 ? Tr('Evlenmeye hazır') : R.rel >= 50 ? Tr('Yakın') : R.rel >= 20 ? Tr('Tanıdık') : Tr('Yabancı')}</div></div>`;
    }
    return `${G.tale ? `<h3 class="jr-sub">${Tr('İsimler')}</h3>${G.taleJournal()}` : ''}<h3 class="jr-sub">${Tr('İlişkiler')}</h3>${c ? `<div class="rels">${c}</div>` : ''}${un ? `<p class="jr-note">${Tr`Öteki kasabalarda daha tanımadığın ${un} kişi var.`}</p>` : ''}${G.family.spouse ? '' : `<p class="jr-note">${Tr('Yakınlık 80 olunca, bir mülkün de varsa evlenme teklif edebilirsin.')}</p>`}${G.favJournal()}${G.kinJournal()}${G.rumJournal()}`;
  },

  /* ---------------- İlerleme: başarımlar ---------------- */
  jrAch() {
    const S = G.stats, A1 = (A) => {
      const got = G.achieved[A.id], prog = A.s ? Math.min(A.v, Math.floor(S[A.s] || (A.s === 'age' ? G.age : 0))) : 0;
      return `<div class="ach ${got ? 'got' : ''}"><div class="a-i">${Icons.glyph('trophy', got ? '#e2b64a' : 'rgba(239,230,210,0.18)')}</div><div><div class="a-n">${A.n}</div><div class="a-d">${A.d}${!got && A.s ? ` <span class="a-p">(${prog}/${A.v})</span>` : ''}</div>${A.perk ? `<div class="a-perk">${A.perk}</div>` : ''}</div></div>`;
    };
    // önce kazanılanlar
    const L = [...ACHIEVEMENTS].sort((a, b) => !!G.achieved[b.id] - !!G.achieved[a.id]);
    return `<div class="ul"><h4>${Tr('Başarımlar')}<small>${Object.keys(G.achieved).length} / ${ACHIEVEMENTS.length}</small></h4></div><div class="achs">${L.map(A1).join('')}</div>`;
  },
};
Object.assign(UI, JournalUI);
