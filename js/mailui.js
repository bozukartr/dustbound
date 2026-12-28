'use strict';
/* ==========================================================
   FRONTIER'S END — posta ekranları (UI nesnesine eklenir)
   Mektup ve telgraf kâğıdı, postane menüsü, kime yazılacağı, patronun
   kartı, katalog ve Günlük'teki Posta sekmesi. Kurallar js/mail.js.
   ========================================================== */
const MailUI = {
  /* patronun yüzü (küçük resim, bir kez çizilir) */
  magFace(id) { const F = this._mf || (this._mf = {}), h = G.magHeir(id), k = id + (h ? h.n : ''); return F[k] || (F[k] = this.facePic(G.magLook(id), h ? 34 : MAGNATES[id].tr === 'old' ? 68 : 48)); },
  facePic(look, age) { try { const c = makeCanvas(132, 158); Spr.portrait(c.getContext('2d'), 132, 158, look, age); return c.toDataURL(); } catch (e) { return ''; } },
  magTrait(id) { return { proud: Tr('Gururlu'), cold: Tr('Hesapçı'), warm: Tr('Babacan'), sly: Tr('Kurnaz'), hot: Tr('Çabuk parlar'), old: Tr('Eski toprak') }[MAGNATES[id].tr]; },
  magCard(id) {
    const s = G.magS(id), m = MAGNATES[id], L = [G.truceOn(id) ? Tr('ateşkes') : '', G.pactOn(G.secKey(id)) ? Tr('fiyat anlaşması') : ''].filter(Boolean);
    return `<div class="mg-card"><img src="${this.magFace(id)}" alt=""><div><b>${m.n}</b><span>${G.magCo(id)}</span><i class="mg-r" style="--r:${Math.round((s.r + 100) / 2)}%"></i><em>${G.magWord(s.r)}</em><p>${s.no ? Tr`Huyu: ${this.magTrait(id)}` : Tr('Yüzünü henüz görmedin.')}</p>${s.gk ? `<p>${Tr`Sevdiği: ${ITEMS[m.gift].n}`}</p>` : ''}${L.length ? `<p>${L.join(', ')}</p>` : ''}</div></div>`;
  },
  paper(v) { return `<div class="ml-paper${v.tel ? ' tel' : ''}">${v.tel ? `<h5>${Tr('OVA TELGRAF ŞİRKETİ')}</h5>` : ''}${v.date ? `<div class="ml-d">${escapeHtml(v.date)}</div>` : ''}${v.hi ? `<p class="ml-h">${escapeHtml(v.hi)}</p>` : ''}${v.x.map(x => `<p>${escapeHtml(x)}</p>`).join('')}${v.bye ? `<div class="ml-c">${escapeHtml(v.bye)}</div>` : ''}<div class="ml-s${v.bye ? ' on' : ''}">${escapeHtml(v.who)}${v.co ? `<small>${escapeHtml(v.co)}</small>` : ''}</div>${v.ps ? `<p class="ml-n">${escapeHtml(v.ps)}</p>` : ''}${v.ans ? `<div class="ml-a">${Tr('Cevabın:')} ${escapeHtml(v.ans)}</div>` : ''}</div>`; },
  /* cevap ekranda görünmüyorsa önce oraya kaydır (uzun mektup, küçük ekran) */
  letterSeen() { const L = $$('.panel.letter .p-list').pop(), n = L && $('.p-item.focus', L); if (!n || n.getBoundingClientRect().top < L.getBoundingClientRect().bottom - 8) return true; n.scrollIntoView({ block: 'nearest' }); return false; },
  /* mektupları sırayla aç */
  openLetters(L, i = 0) {
    const e = L[i]; if (!e || !G.mail.in.includes(e)) return; e.st = 2; if (e.c.m && MAGNATES[e.c.m]) G.magS(e.c.m).met = 1; const v0 = G.mailView(e), last = i >= L.length - 1; Audio_.play('paper', { vol: 0.5 });
    const next = () => { this.pop(); if (!last) this.openLetters(L, i + 1); };
    this.menu({
      title: v0.tel ? Tr('Telgraf') : Tr('Mektup'), cls: 'small letter', wallet: v0.acts.some(a => a.fx && a.fx.m), sub: () => (L.length > 1 ? `${i + 1} / ${L.length}` : ''), build: () => {
        const v = G.mailView(e), it = [{ html: this.paper(v) }]; for (const a of v.acts) { const m = a.fx && a.fx.m < 0 ? -a.fx.m : 0; it.push({ label: a.t, disabled: G.player.money < m || !!a.can && !a.can(), why: Tr('Yeterli paran yok.'), fn: () => { if (!this.letterSeen()) return; if (G.mailAct(e, a)) next(); } }); }
        if (!last) it.push({ label: Tr`Sonraki (${L.length - 1 - i})`, cls: 'dim', fn: next }); else if (!v.acts.length) it.push({ label: Tr('Katla, Kaldır'), fn: next }); return it;
      },
    }); const S = $$('.panel.letter .p-list').pop(); if (S) S.scrollTop = 0;   // uzun mektup başından okunsun
  },
  /* postane tezgâhı (postanesi olmayan kasabada bakkal) */
  postItems(b) {
    if (!G.mail || !G.mailAt(b)) return []; const W = G.mailWaiting(), it = []; if (W.length) it.push({ icon: '✉️', label: W.length > 1 ? Tr`Postanı Al (${W.length})` : Tr('Postanı Al'), fn: () => { for (const e of W) { e.st = 1; e.told = 1; } this.openLetters(W); } });
    it.push({ icon: '📨', label: Tr('Telgraf ve Mektup'), fn: () => this.openPost(b) }); return it;
  },
  openPost(b) {
    this.menu({
      title: Tr('Telgraf ve Mektup'), wallet: true, cls: 'post', side: (it) => it.sideHtml || '', sub: () => b.name, build: () => {
        const it = [], T = G.magTier(), W = G.mailWaiting(); if (W.length) it.push({ icon: '✉️', label: Tr`Postanı Al (${W.length})`, fn: () => { for (const e of W) { e.st = 1; e.told = 1; } this.openLetters(W); } });
        it.push({ header: Tr('Patronlar') }); if (!T) it.push({ html: `<p class="dim">${Tr('Seni henüz tanımıyorlar. İşin ya da adın büyüsün.')}</p>` }); else for (const id of G.magList().sort((x, y) => G.magR(y) - G.magR(x))) it.push({ label: MAGNATES[id].n, right: G.magWord(G.magR(id)), sideHtml: this.magCard(id), fn: () => this.openMag(id, true) });
        const F = G.mailFolk(5, 8); if (F.length) { it.push({ header: Tr('Tanıdıklar') }); for (const q of F) it.push({ label: `${escapeHtml(q.r.name)} <span class="dim">— ${q.t.n}</span>`, right: q.o >= 45 ? Tr('dost') : Tr('tanıdık'), fn: () => this.openFolk(q) }); }
        const Z = G.biz.filter(z => !z.site); if (Z.length) { it.push({ header: Tr('Dükkânların') }); for (const z of Z) it.push({ label: Tr`${G.bizName(z)}: Durum Sor`, right: fmtMoney(MAIL.WIRE), disabled: G.player.money < MAIL.WIRE, why: Tr('Yeterli paran yok.'), fn: () => { G.player.money -= MAIL.WIRE; this.menu({ title: Tr('Telgraf'), cls: 'small letter', build: () => [{ html: this.paper({ tel: 1, x: [G.bizWire(z)], who: G.bizName(z) }) }, { label: Tr('Tamam'), fn: () => this.pop() }] }); } }); }
        it.push({ header: Tr('Öteki') }); it.push({ icon: '📦', label: Tr('Hatch ve Howell Kataloğu'), fn: () => this.openCatalog() });
        if (T) { it.push({ icon: '📰', label: Tr('Gazeteye Haber Sızdır'), right: fmtMoney(15), disabled: G.player.money < 15 || G.sentAgo('slur:') < 4, why: G.sentAgo('slur:') < 4 ? Tr('Gazete geçen haberin peşinde.') : Tr('Yeterli paran yok.'), fn: () => this.openTarget(Tr('Haber Kimin Hakkında?'), (id) => { if (!G.spend(15)) return; G.mailSend('slur', { mm: id }, false); }) }); it.push({ icon: '🤠', label: Tr('İsimsiz İhbar Yaz'), right: fmtMoney(MAIL.STAMP), disabled: G.sentAgo('tip:') < 6, why: Tr('Son ihbarın dosyası hâlâ açık.'), fn: () => this.openTarget(Tr('Kimi İhbar Ediyorsun?'), (id) => { G.addHonor(-0.5); G.mailSend('tip', { mm: id }, false); }) }); }
        return it;
      },
    });
  },
  openTarget(title, f) { this.menu({ title, cls: 'post', side: (it) => it.sideHtml || '', build: () => G.magList().map(id => ({ label: MAGNATES[id].n, right: G.magWord(G.magR(id)), sideHtml: this.magCard(id), fn: () => { this.pop(); f(id); } })) }); },
  /* patrona telgraf ya da mektup */
  openMag(id, tel) {
    const S = { tel }, pickX = {};
    this.menu({
      title: MAGNATES[id].n, wallet: true, cls: 'post', sub: () => G.magCo(id), side: (it) => (it.sideHtml || this.magCard(id)), build: () => {
        const it = [{ icon: S.tel ? '📨' : '✉️', label: S.tel ? Tr('Telgrafla (bugün varır)') : Tr('Mektupla (bir iki gün)'), right: fmtMoney(S.tel ? MAIL.WIRE : MAIL.STAMP), fn: () => { S.tel = !S.tel; Audio_.ui('move'); } }];
        for (const q of G.magMsgs(id)) { const x = pickX[q.k] || (pickX[q.k] = pick(q.x)), t = S.tel && !q.letter; it.push({ label: q.t, disabled: !!q.why || G.player.money < (t ? MAIL.WIRE : MAIL.STAMP), why: q.why || Tr('Yeterli paran yok.'), sideHtml: this.paper({ tel: t, x: [t ? x.toLocaleUpperCase(I18N.lang === 'tr' ? 'tr' : 'en').replace(/[.!?] ?/g, ' STOP ').trim().replace(/ STOP$/, '') : x], who: G.player.name, hi: t ? '' : Tr`Sayın ${MAGNATES[id].n},`, bye: t ? '' : MAIL_BYE().cold }), fn: () => (q.gift ? this.openGift((i) => { G.player.removeItem(i, 1); G.mailSend('gift', { m: id }, false, { it: i }); this.closeAll(); }) : (G.mailSend(q.k, { m: id }, t) && this.closeAll())) }); }
        return it;
      },
    });
  },
  openGift(f) { const L = MAIL_GIFTS.filter(i => ITEMS[i] && G.player.has(i)); this.menu({ title: Tr('Ne Yollayacaksın?'), cls: 'small', build: () => (L.length ? L.map(i => ({ label: ITEMS[i].n, right: `×${G.player.count(i)}`, fn: () => f(i) })) : [{ html: `<p class="dim">${Tr('Çantanda hediye olacak bir şey yok. İçki, puro, kahve, çikolata, turta iş görür.')}</p>` }]) }); },
  openFolk(q) {
    const c = { r: q.r.id, n: q.r.name, t: q.t.id, o: q.r.occ }, ago = (k) => G.sentAgo(k + ':' + c.r) < 3, w = Tr('Cevabını beklemeden bir daha yazma.');
    this.menu({
      title: q.r.name, wallet: true, cls: 'small', sub: () => q.t.n, build: () => {
        const it = [{ icon: '✉️', label: Tr('Hâl Hatır Sor'), right: fmtMoney(MAIL.STAMP), disabled: ago('folk'), why: w, fn: () => { if (G.mailSend('folk', c, false)) this.closeAll(); } }];
        for (const a of [2, 10]) it.push({ icon: '💵', label: Tr('Para Yolla'), right: fmtMoney(a), disabled: ago('cash') || G.player.money < a, why: ago('cash') ? w : Tr('Yeterli paran yok.'), fn: () => { if (G.spend(a) && G.mailSend('cash', c, false, { a })) this.closeAll(); } });
        if (q.o >= 45) it.push({ icon: '🤝', label: Tr('Yardım İste'), right: fmtMoney(MAIL.STAMP), disabled: G.sentAgo('help:' + c.r) < 14, why: Tr('Daha geçenlerde yardım etti.'), fn: () => { if (G.mailSend('help', c, false, { a: rndi(2, 8) })) this.closeAll(); } }); return it;
      },
    });
  },
  openCatalog() { this.menu({ title: Tr('Hatch ve Howell Kataloğu'), wallet: true, cls: 'post', okLabel: Tr('Satın Al'), side: (it) => it.sideHtml || '', build: () => [{ icon: '📦', label: Tr('Sürpriz Paket'), right: fmtMoney(2), disabled: G.player.money < 2, why: Tr('Yeterli paran yok.'), sideHtml: this.shopSide({ pic: Icons.glyph('crate', '#7a5230', 'ic g big'), name: Tr('Sürpriz Paket'), desc: Tr('Ne çıkarsa bahtına. İade yok.') }), fn: () => { G.catOrder('?'); } }, ...CATALOG.filter(i => ITEMS[i]).map(i => ({ label: ITEMS[i].n, right: fmtMoney(G.catPrice(i)), disabled: G.player.money < G.catPrice(i), why: Tr('Yeterli paran yok.'), sideHtml: this.shopSide({ pic: Icons.item(i, 'ic big'), name: ITEMS[i].n, tag: this.itemCat(ITEMS[i]), desc: ITEMS[i].d || '', eff: this.itemEffects(ITEMS[i]) }), fn: () => { G.catOrder(i); } }))] }); },
  /* Günlük → Posta */
  mailTab() {
    const M = G.mail; if (!M) return ''; const L = M.in.filter(e => e.st > 0).slice().reverse(), W = G.mailWaiting().length, T = G.magTier(); let h = '';
    if (G.meet) { const w = G.meetWhen(); h += `<h3 class="jr-h">${G.meet.k === 'table' ? Tr('Baronlar Masası') : Tr('Randevu')}</h3><p class="jr-note">${G.meet.who.map(id => MAGNATES[id].n).join(', ')}<br>${w.b} · ${w.h} <button type="button" class="ml-b" data-meet="go">${Tr('Haritada Göster')}</button> <button type="button" class="ml-b" data-meet="no">${Tr('İptal Et')}</button></p>`; }
    h += `<h3 class="jr-h">${Tr('Mektuplar')}</h3>`; if (W) h += `<p class="jr-note">${Tr`Postanede seni bekleyen ${W} mektup var.`}</p>`;
    h += L.length ? `<div class="ml-list">${L.slice(0, 24).map(e => { const v = G.mailView(e); return `<button type="button" data-mail="${e.i}" class="${e.st < 2 ? 'new' : ''}${v.acts.length ? ' ask' : ''}"><b>${escapeHtml(v.who)}</b><span>${escapeHtml((v.pre || v.x[0]).slice(0, 62))}${(v.pre || v.x[0]).length > 62 ? '…' : ''}</span></button>`; }).join('')}</div>` : `<p class="jr-note">${Tr('Henüz mektup almadın.')}</p>`;
    // satılık şirketler ve hakkında konuşulanlar (js/succession.js)
    const E = G.estates(), sw = G.suspWord(); if (E.length) h += `<h3 class="jr-h">${Tr('Satılık Şirketler')}</h3>` + E.map(id => { const s = G.magS(id); return `<p class="jr-note"><b>${G.magCo(id)}</b> · ${Tr`${s.est.u - G.day} gün kaldı`}<br>${escapeHtml(G.estWhat(id))}<br><button type="button" class="ml-b" data-est="${id}">${Tr`Şirketi Satın Al (${fmtMoney(s.est.p)})`}</button></p>`; }).join('');
    if (sw) h += `<p class="jr-note">${sw}</p>`;
    if (T) h += `<h3 class="jr-h">${Tr('Rakip Patronlar')}</h3><div class="mg-list">${G.magList().filter(id => G.magS(id).met || G.magS(id).r).map(id => this.magCard(id)).join('') || `<p class="jr-note">${Tr('Henüz hiçbiriyle tanışmadın. Postaneden yazabilirsin.')}</p>`}</div>`;
    return h;
  },
  mailTabBind(el, render) {
    for (const n of el.querySelectorAll('[data-mail]')) n.onclick = () => { const e = G.mail.in.find(q => q.i === +n.dataset.mail); if (e) this.openLetters([e]); };
    for (const n of el.querySelectorAll('[data-est]')) n.onclick = () => { if (G.magBuyCo(n.dataset.est)) render(); };
    for (const n of el.querySelectorAll('[data-meet]')) n.onclick = () => { const b = G.meetB(); if (n.dataset.meet === 'go' && b) { G.setWaypoint(b.door.x, b.door.y, Tr('Toplantı')); this.feed(Tr('Toplantının yeri haritada işaretlendi.')); } else if (n.dataset.meet === 'no') { G.meetDrop(); render(); } };
  },
};
Object.assign(UI, MailUI);
