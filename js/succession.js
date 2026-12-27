'use strict';
/* ==========================================================
   FRONTIER'S END — patronun ölümü ve şirketin kaderi (G'ye eklenir)
   Rakip patron öldürülünce şirketi başsız kalır. Bir gün sonra avukatı
   yazar: tereke SUC.EST gün satıştadır. Alırsan sahaları ya da
   dükkânları toptan senin olur, geride kalan rakipler de zorlanır:
   tekele giden kısa yol. Almazsan başına varisi geçer (ya da şirketi
   başka bir petrolcü alır); varis de ölürse şirket dağılır.
   Bedeli şüphedir (mags.sus, 0…100): gören haber verirse herkes bilir;
   gören yoksa da randevunda ölmesi ya da şirketini hemen satın alman
   göze batar. Şüphe yüksekken dedektif gelir, masaya çağrılmazsın,
   patronlar korumayla oturur, başına ödül konabilir; varis düşmansa
   adam yollar. Zamanla unutulur.
   Patronlar kendi kasabalarında öğlen ve akşam bir masada otururken
   görülebilir (magOut): selam verilir, konuşulur.
   Kayıt: mags.m[id] { dead, est { u son gün, p fiyat, sh dükkânlar },
   heir { n, sex, seed }, sold }, mags { sus, detD, blk, gun }
   ========================================================== */
const SUC = { EST: 8, CUT: 0.72, SHOPS: 5, MET: 46, SAW: 38, DARK: 16, COOL: 1.5, BUY: 24, DET: 38, LAW: 64, BAN: 50, GUARD: 30 };
/* varisler: kiminin adını mektuplardan bilirsin (js/mail_tales.js) */
const HEIRS = {
  thorne: ['Edmund Thorne', 'm'], voss: ['Clara Voss', 'f'], tull: ['Nell Tull', 'f'], vane: ['Bartholomew Crewe', 'm'], renshaw: ['Pete Lonergan', 'm'], finch: ['Josiah Finch', 'm'], quill: ['Agnes Quill', 'f'],
  devereux: ['Adèle Devereux', 'f'], latch: ['Ruth Latch', 'f'], hammond: ['Jonah Hammond', 'm'], holt: ['Lydia Holt', 'f'], ames: ['Cordelia Ames', 'f'], sloane: ['Miriam Sloane', 'f'],
};
const HEIR_LIFE = () => [
  Tr('Hâlâ her sabah odasına girerken kapıyı çalıyorum. Alışkanlık. İçeriden cevap gelmeyince hatırlıyorum.'),
  Tr('Defterleri baştan öğreniyorum. Bazı satırların yanına küçük işaretler koymuş, ne anlama geldiğini kimse bilmiyor.'),
  Tr('Eski ustabaşı bana hâlâ "ufaklık" diyor. Düzeltmedim. Sanırım ikimize de iyi geliyor.'),
  Tr('Geçen gün çalışanların maaşını ilk defa ben dağıttım. Herkesin adını ezberlemiştim, birini yine de karıştırdım, gülüp geçti.'),
  Tr('Ceketini giymeyi denedim, omuzları büyük geldi. Terziye vermedim, dolaba astım.'),
];
const HEIR_TALK = () => [
  [Tr('Bu masada o otururdu, biliyorum. Garson söyledi. Ben de aynı sandalyeyi istedim, nedenini bilmiyorum.'), [Tr('"Alışmak zor mu?"'), Tr('İşe değil de insanlara. Herkes bana bakınca onu görüyor. Bir gün beni görecekler herhalde.')], [Tr('"İyi iş çıkarıyorsunuz diyorlar."'), Tr('Kim diyor? Bana kimse söylemedi. Sağ olun, eve gidince düşünürüm bunu.')]],
  [Tr('Ben bu işi hiç istemedim. Başka planlarım vardı. Şimdi iki yüz kişi sabah kapıda beni bekliyor.'), [Tr('"Ne yapacaktınız?"'), Tr('Uzağa gidecektim. Nereye olduğunu seçmemiştim. Haritayı sakladım, çekmecede duruyor.')], [Tr('"Bırakıp gidebilirsiniz."'), Tr('Gidebilirim. Her akşam bunu düşünüyorum, her sabah kalkıp işe geliyorum.')]],
];
const HEIR_HI = () => ({
  bad: [Tr('Oturun. Ellerinizi masanın üstünde görmek istiyorum. Ailemden birini kaybettim ve herkes bana sizin adınızı söylüyor.'), Tr('Sizinle oturmamı istemediler. Ben yüzünüze bakmak istedim. Bakıyorum işte.')],
  ok: [Tr('Tanıştığımıza memnun oldum. Ondan kalan defterde adınız geçiyor, yanına bir şey yazmamış. Kendim öğreneyim dedim.'), Tr('Hoş geldiniz. Bu işlerde daha yeniyim, bir yanlışım olursa söyleyin lütfen.')],
});

const SuccessionSystems = {
  magHeir(id) { const s = this.mags && this.mags.m[id]; return s && s.heir || null; },
  susp() { return this.mags ? this.mags.sus || 0 : 0; },
  suspAdd(v) { const M = this.mags; M.sus = clamp((M.sus || 0) + v, 0, 100); return M.sus; },
  /* hakkında konuşulanlar */
  suspWord() { const v = this.susp(); return v >= 70 ? Tr('Herkes senden şüpheleniyor.') : v >= SUC.DET ? Tr('Cinayet için senin adın geçiyor.') : v >= 14 ? Tr('Hakkında fısıldaşıyorlar.') : ''; },

  /* ---------------- ölüm ---------------- */
  /* patron öldü (js/systems.js onNpcKill): işi başsız kalır, ötekiler seni unutmaz */
  magDied(e) {
    const id = e.patron, m = MAGNATES[id]; if (!m) return; const s = this.magS(id), M = this.mags, n = m.n; if (s.dead) return;
    const met = this.meet && this.meet.who.includes(id) || this._out && this._out.on, saw = this.ents.some(q => q !== e && q.kind === 'npc' && !q.dead && !q.remove && !q.hostile && !q.guard && this.witnessSees(q, e.x, e.y));
    s.dead = 1; s.dd = this.day; M.sus = Math.max(M.sus || 0, this.anonymous() ? SUC.DARK + (saw ? 8 : 0) : met ? SUC.MET : saw ? SUC.SAW : SUC.DARK); delete M.d.truce[id]; if (m.sec) delete M.d.pact[m.sec];
    for (const o of this.magList()) if (o !== id) this.magRel(o, M.sus >= SUC.SAW ? -18 : -7);
    if (m.oil !== undefined) for (const f of this.tycoon.oil.f) if (f.own === m.oil) f.hurt = Math.max(f.hurt || 0, SAB.WEAK - 6);
    const t = this.world.towns.find(q => q.id === m.town), sh = m.oil !== undefined ? null : this.estShops(id); this.rumAdd('fun', { t, v: n }); this.ecoLog('patronol', t, { q: n });
    if (this.magTier() > 0 || this.biz.length) { s.est = { u: this.day + SUC.EST, sh, p: 0 }; s.est.p = this.estPrice(id); if (s.est.p > 0) this.mailPut('s_estate', { o: id, v: n }, { delay: rndi(500, 1000) }); else s.est = null; }
    const W = this.magList().filter(o => this.magS(o).met).sort(() => Math.random() - 0.5).slice(0, 2); W.forEach((o, i) => this.mailPut('m_fun', { m: o, v: n, q: M.sus >= SUC.SAW ? 1 : 0 }, { delay: 700 + i * 900 }));
    UI.toast(Tr`${n} Öldü`, Tr`${this.magCo(id)} başsız kaldı. Öteki patronlar bunu konuşuyor.`, 'warn');
  },
  /* suç kanuna ulaştı (js/systems.js applyCrime): maskesizsen artık herkes biliyor */
  magKnown(id, masked) {
    if (masked) { this.suspAdd(6); return; } this.mags.sus = 100; for (const o of this.magList()) if (o !== id) this.magRel(o, -14); const s = this.magS(id); s.known = 1; UI.feed(Tr`${MAGNATES[id].n} cinayeti için adın geçiyor. Patronlar da duydu.`, 'warn');
  },

  /* ---------------- tereke ---------------- */
  /* sektör patronunun dükkânları: önce kendi kasabasından, en çok SUC.SHOPS */
  estShops(id) {
    const m = MAGNATES[id], t = this.world.towns.find(q => q.id === m.town), L = this.world.buildings.filter(b => b.town && SECTORS[m.sec].types.includes(b.type) && this.bizOfferable2(b)), w = (b) => (this.bizTown(b.town) === t ? -1 : 0) + hash2(b.id, m.seed, 7);
    return L.sort((a, b) => w(a) - w(b)).slice(0, SUC.SHOPS).map(b => this.bKey(b));
  },
  bizOfferable2(b) { return !!(b && BIZ[b.type] && b.town && !b.def.lock && !b.shut && !this.bizOf(b)); },
  estList(id) { const s = this.magS(id); return s.est && s.est.sh ? s.est.sh.map(k => this.bByKey(k)).filter(b => this.bizOfferable2(b)) : []; },
  estPrice(id) { const m = MAGNATES[id]; let v = 0; if (m.oil !== undefined) this.tycoon.oil.f.forEach((f, i) => { if (f.own === m.oil) v += this.oilOfferPrice(i); }); else for (const b of this.estList(id)) v += this.bizPrice(b) * 1.15; return Math.round(v * SUC.CUT / 10) * 10; },
  /* terekede ne var: "iki saha" ya da dükkânların adları */
  estWhat(id) { const m = MAGNATES[id]; if (m.oil !== undefined) return this.tycoon.oil.f.map((f, i) => (f.own === m.oil ? Tr`${this.oilTown(i).n} yakınındaki saha` : '')).filter(Boolean).join(', '); return this.estList(id).map(b => { const t = this.bizTown(b.town).n; return b.name.includes(t) ? b.name : `${b.name} (${t})`; }).join(', '); },
  estates() { return this.mags ? Object.keys(MAGNATES).filter(id => { const s = this.mags.m[id]; return s && s.dead && s.est && s.est.u > this.day; }) : []; },
  estCan(id) { const s = this.magS(id); return !!s.est && this.law.level === 0 && (this.bank >= s.est.p || this.player.money >= s.est.p); },
  /* şirketi toptan al */
  magBuyCo(id) {
    const s = this.magS(id), m = MAGNATES[id], E = s.est; if (!E) return false; if (this.law.level > 0) { UI.feed(Tr('Aranırken kimse sana tapu vermez.'), 'warn'); return false; } if (!this.sabTake(E.p)) { UI.feed(Tr('Yeterli paran yok.'), 'warn'); return false; }
    const n0 = this.sectors()[this.secKey(id)].share, co = this.magCo(id), t = this.world.towns.find(q => q.id === m.town);
    if (m.oil !== undefined) { this.tycoon.oil.f.forEach((f, i) => { if (f.own !== m.oil) return; Object.assign(f, { own: 'p', known: true, since: this.day, hurt: 0 }); delete this.tycoon.dist['o' + i]; this.oilApply(i); }); for (const R of this.tycoon.oil.rr || []) if (R.co === m.oil) R.burnt = 1e9; this.refApply(); }
    else { for (const b of this.estList(id)) this.buyBiz(b, 0, true); const L = this.world.buildings.filter(b => b.town && SECTORS[m.sec].types.includes(b.type) && this.bizOfferable(b)); for (const b of L) if (hash2(b.id, this.day, 3) < 0.5) this.tycoon.dist[this.bKey(b)] = { y: this.year }; }
    s.est = null; s.sold = 1; this.suspAdd(this.day - (s.dd || 0) < 5 ? SUC.BUY : SUC.BUY * 0.6); this.secDirty(); this.ecoCheck(); this.ecoLog('sirketal', t, { q: co }); this.stat('companies', 1); Audio_.ui('cash');
    const S = this.sectors()[this.secKey(id)]; UI.toast(Tr`${co} Artık Senin`, Tr`${SECTORS[this.secKey(id)].n} pazarındaki payın ${this.pct(n0)} iken ${this.pct(S.share)} oldu.`, 'ok'); return true;
  },
  /* fiyat kırdırma: şüphe azsa avukat iner */
  estHaggle(id) { const s = this.magS(id); if (!s.est || s.est.h) return; s.est.h = 1; if (chance(clamp(0.62 + this.skill('charisma') * 0.03 - this.susp() / 160, 0.1, 0.9))) { s.est.p = Math.round(s.est.p * 0.84 / 10) * 10; UI.feed(Tr`Avukat kabul etti: ${this.magCo(id)} için ${fmtMoney(s.est.p)}.`); } else UI.feed(Tr('Avukat fiyattan inmiyor. Terekede başka talipler de var.')); this.mailPut('s_estate', { o: id, v: MAGNATES[id].n, q: 1 }, { delay: 5, tel: 0 }).st = 1; },
  /* süre doldu: varis, başka bir alıcı ya da dağılma */
  estEnd(id) {
    const s = this.magS(id), m = MAGNATES[id], n = m.n; s.est = null; const riv = m.oil !== undefined && this.magList().filter(o => MAGNATES[o].oil !== undefined && o !== id);
    if (s.heir) { s.gone = 1; if (m.oil !== undefined) this.tycoon.oil.f.forEach((f, i) => { if (f.own === m.oil) this.sabQuit(f, i); }); else { for (const b of this.world.buildings) if (b.town && SECTORS[m.sec].types.includes(b.type) && this.bizOfferable(b)) this.tycoon.dist[this.bKey(b)] = { y: this.year }; this.secDirty(); UI.toast(Tr`${this.magCo(id)} Dağıldı`, Tr('Dükkânları ucuza satılığa çıktı.'), 'biz'); } return; }
    if (riv && riv.length && chance(0.35)) { const o = pick(riv); this.tycoon.oil.f.forEach((f, i) => { if (f.own === m.oil) { f.own = MAGNATES[o].oil; f.hurt = 0; this.oilApply(i); } }); s.sold = 2; this.secDirty(); UI.toast(Tr('Tereke Satıldı'), Tr`${this.magCo(id)} artık ${MAGNATES[o].n} adına çalışıyor.`, 'biz'); return; }
    const H = HEIRS[id], bad = this.susp() >= SUC.DET || s.known; s.heir = { n: H[0], sex: H[1], seed: m.seed * 7 + 3, d: this.day }; delete s.dead; delete s.dd; s.r = bad ? -70 : this.susp() >= 14 ? -22 : 0; s.met = 0; s.no = 0; s.tl = 0; delete s.hd; delete s.ar;
    if (m.oil !== undefined) for (const f of this.tycoon.oil.f) if (f.own === m.oil) f.hurt = 0; this.ecoLog('varis', this.world.towns.find(q => q.id === m.town), { q: H[0] }); UI.toast(Tr`${this.magCo(id)}: Yeni Patron`, Tr`${H[0]} işin başına geçti.`, 'biz'); if (this.magTier() > 0) this.mailPut('m_heir', { m: id, v: n, q: bad ? 1 : 0 }, { delay: rndi(300, 1200) });
  },

  /* ---------------- günlük ---------------- */
  sucDaily() {
    const M = this.mags; if (!M) return; M.sus = Math.max(0, (M.sus || 0) - SUC.COOL);
    for (const id in M.m) { const s = M.m[id]; if (!MAGNATES[id] || !s.dead || !s.est) continue; if (this.day >= s.est.u) this.estEnd(id); else if (s.est.u - this.day === 2) this.mailPut('s_estlast', { o: id, v: MAGNATES[id].n }, { delay: 60, tel: 1 }); }
    const v = M.sus, D = this.day; if (v >= SUC.DET && D - (M.detD === undefined ? -99 : M.detD) > 6 && chance(0.45)) { M.detD = D; this.mailPut('s_det', { a: clamp(Math.round(this.netWorth() * 0.01 / 5) * 5, 20, 300) }, { delay: rndi(60, 600) }); }
    if (v >= 14 && v < 80 && !M.blk && chance(0.12)) { M.blk = 1; this.mailPut('s_black', { a: clamp(Math.round(this.netWorth() * 0.006 / 5) * 5, 15, 150) }, { delay: rndi(60, 600) }); }
    if (v >= SUC.LAW && this.law.level === 0 && chance(0.2)) { M.sus -= 34; const b = this.lawAdd('murder', 26); UI.toast(Tr('Soruşturma Sonuçlandı'), Tr`Patron cinayeti için başına ${fmtMoney(b)} ödül kondu.`, 'wanted'); }
    if (!M.gun) for (const id of this.magList()) if (this.magHeir(id) && this.magR(id) <= -50 && !this.truceOn(id) && chance(0.09)) { M.gun = { c: id, d: D }; break; }
  },
  /* varisin adamları: kasaba dışında, açıktayken */
  sucTick() {
    const M = this.mags, P = this.player, g = M && M.gun; if (!g || this.insideB || this.law.level > 0 || this.tk || UI.isModal() || !this.taleQuiet() || this.world.townAt(P.x, P.y, 80)) return; if (this.day - g.d > 6 || !this.magOn(g.c)) { M.gun = null; return; } if (!chance(0.02)) return; M.gun = null; this.sucAmbush(g.c);
  },
  sucAmbush(id) {
    const P = this.player, n = 2 + (this.guards.length ? 1 : 0) + (chance(0.5) ? 1 : 0); let first = null; const a = rnd(0, TAU);
    for (let k = 0; k < n; k++) { const s = this.findSpawnPos(P.x + Math.cos(a) * 180, P.y + Math.sin(a) * 180, 120, 260); if (!s) continue; const e = new NPC(s[0], s[1], 'bandit', { hostile: true, money: rnd(4, 14), weapon: pick(['cattleman', 'repeater', 'cattleman']), home: { x: P.x, y: P.y, r: 60 } }); e.aggro = true; this.addEnt(e); first = first || e; }
    if (first) { first.say(sayPick([Tr`Bu ${MAGNATES[id].n} için!`, Tr('Selam getirdik! Kimden, biliyorsun!'), Tr('Kaçma! Parasını peşin aldık!')]), 2.6); UI.feed(Tr`${MAGNATES[id].n} adam yollamış!`, 'warn'); } return first;
  },

  /* ---------------- patronlar kendi kasabasında ---------------- */
  /* saniyede bir: o gün oradaysa öğlen ve akşam bir masada oturur; oyuncu yaklaşınca belirir */
  outTick() {
    const P = this.player, O = this._out; if (this.meet && O && !O.on) { this.outEnd(); return; } const t = this.world.townAt(P.x, P.y, 40), h = this.hour, on = h >= 12 && h < 14.5 || h >= 18 && h < 21.5;
    if (O) { if (O.on) return; const e = O.L[0]; if (e && (e.dead || e.hostile || e.bound)) this.meetGuard(O); if (!e || e.remove || e.dead || e.hostile || e.bound || !on || !this.magOn(O.who[0]) || dist2(P.x, P.y, e.x, e.y) > 1100 * 1100) this.outEnd(); return; }
    if (!on || this.meet || !t || t.ghost || !t.spawned || this.law.level > 0 || this.magTier() < 1 || (this._outT = (this._outT || 0) - 1) > 0) return; this._outT = 6;
    for (const id of this.magList()) {
      const m = MAGNATES[id]; if (m.town !== t.id || hash2(this.day, m.seed, h < 16 ? 1 : 2) > 0.42) continue; const b = t.buildings.find(q => ['hotel', 'saloon', 'cantina'].includes(q.type) && !q.def.lock && this.meetTable(q)); if (!b || this.insideB === b || dist2(P.x, P.y, b.door.x, b.door.y) > PAR.SEE ** 2) continue;
      const N = this._out = { k: 'one', who: [id], b: this.bKey(b), at: this.clock, out: 1 }; this.meetSpawn(N, b); return;
    }
  },
  outEnd() { const O = this._out; if (!O) return; this.meetLeave(O); this._out = null; },
  outScan(add) {
    const O = this._out; if (!O || O.on || this.meet || this.tk || !O.L || !O.L[0] || O.L[0].dead) return; const id = O.who[0], s = this.magS(id), A = [{ n: Tr('Selam Ver'), fn: () => this.outHi() }]; if (this.magTier() >= 2 && s.r > -45) A.push({ n: Tr('Masasına Otur'), fn: () => { if (O.sat === this.day) { UI.feed(Tr('Bugün yeterince konuştunuz.')); return; } O.sat = this.day; O.at = this.clock; this.meet = O; this._out = null; if (!this.meetSit()) { this.meet = null; this._out = O; } } }); add(O.t.cx, O.t.cy, MAGNATES[id].n, A, 46);
  },
  /* ayaküstü selam: birkaç söz, günde bir kere yakınlık */
  outHi() {
    const O = this._out, id = O.who[0], s = this.magS(id), tr = this.parTr(id), sour = s.r < -25, T = this.magTalks(id), t = T[(s.tl || 0) % T.length], first = s.hiD !== this.day; if (first) { s.hiD = this.day; this.magRel(id, 2); } const was = s.met; s.met = 1;
    const L = [['P', pick([Tr('"İyi günler. Rahatsız etmiyorum ya?"'), Tr('"Merhaba. Sizi burada görmek güzel."'), Tr('"Afiyet olsun."')])], ['M', parU(sour ? pick([Tr('Yemeğimi yiyorum. Söyleyecek bir şey{iniz|in} varsa mektup {yazın|yaz}.'), Tr('Burada olmaz. Herkes bize bakıyor.')]) : pick(was ? PAR_HI.again()[tr] : PAR_HI.first()[tr]), id)]];
    if (!sour && first) { s.tl = (s.tl || 0) + 1; L.push(['M', t[0]]); if (t.length > 1) L.push({ ask: t.slice(1).map(([q, a], i) => ({ t: q, k: 'c' + i, go: [['M', a]] })) }); } this.taleTalk('selam', { e: O.L[0], far: false, names: { M: MAGNATES[id].n, P: this.player.name }, nodes: L });
  },
  /* anlattıkları: kendi konuları ve günlük hayatı; varisin kendi sözleri */
  magTalks(id) { return this.magHeir(id) ? [...HEIR_TALK(), ...HEIR_LIFE().map(x => [x])] : [...PAR_TALK[id](), ...MAG_LIFE[id]().map(x => [x])]; },
};
/* mektuplar */
Object.assign(LETTERS, {
  s_estate: { w: 0, hi: 'inst', who: () => Tr('Avukat Jeremiah Peabody'), x: (c) => { const s = G.magS(c.o), p = s.est ? fmtMoney(s.est.p) : ''; return s.est ? (c.q ? [Tr`Teklifinizi aileyle görüştüm. Son rakam ${p}. Terekede şunlar var: ${G.estWhat(c.o)}.`] : [Tr`${c.v} vefat ettiğinden beri ${G.magCo(c.o)} işlerine ben bakıyorum. Aile şirketi sürdürmek istediğinden emin değil, borçların kapanması da gerekiyor. Terekeyi toptan satmaya karar verdik.\nSatılanlar şunlar: ${G.estWhat(c.o)}. İstenen bedel ${p}. ${s.est.u - G.day} gün içinde alıcı çıkmazsa şirket varise geçecek.`]) : [Tr('Tereke kapandı. İlginiz için teşekkür ederim.')]; },
    acts: (c) => { const s = G.magS(c.o); return s.est && s.dead ? [{ t: Tr`Şirketi Satın Al (${fmtMoney(s.est.p)})`, can: () => G.estCan(c.o), go: () => G.magBuyCo(c.o) }, { t: Tr('Fiyat Kır'), if: () => !s.est.h, go: () => G.estHaggle(c.o) }, { t: Tr('"İlgilenmiyorum"'), go: () => { if (s.est) s.est.u = G.day + 1; } }] : []; } },
  s_estlast: { w: 0, tel: 1, who: () => Tr('Avukat Jeremiah Peabody'), x: (c) => [Tr`${mUp(G.magCo(c.o))} TEREKESİ İKİ GÜN SONRA KAPANIYOR STOP İLGİLENİYORSANIZ BEKLETMEYİN`], acts: (c) => { const s = G.magS(c.o); return s.est && s.dead ? [{ t: Tr`Şirketi Satın Al (${fmtMoney(s.est.p)})`, can: () => G.estCan(c.o), go: () => G.magBuyCo(c.o) }] : []; } },
  m_fun: { w: 0, who: mN, plain: 1, x: (c) => { const sen = 'warm hot old'.includes(mTr(c)); return c.q ? (sen ? [Tr`${c.v} cenazesinden dönüyorum. Yol boyunca herkes aynı şeyi konuştu, senin adın da geçti. İnanmak istemiyorum. Ama bir süre seninle aynı masaya oturamam, bunu anlarsın.`, Tr`${c.v} için mezarın başında birkaç söz söylememi istediler, söyleyemedim. Bu işte parmağın varsa bunu bana yazma, bilmek istemiyorum. Yoksa yaz.`] : [Tr`${c.v} bugün toprağa verildi. Törende sizin yokluğunuz konuşuldu. Bir kanıt yok, bunu biliyorum. Ama korumalarımın sayısını artırdım ve sebebini saklamıyorum.`, Tr`${c.v} öldü ve herkes kimin kazançlı çıkacağını hesaplıyor. Hesap çoğu zaman sizde bitiyor. Dikkatli olmanızı öneririm.`]) : (sen ? [Tr`${c.v} haberini almışsındır. Aramız iyi değildi, yine de sabah kahvemi içemedim. Bu işler nereye gidiyor, anlamıyorum. Kendine dikkat et.`] : [Tr`${c.v} öldürüldü. Kimin yaptığı bilinmiyor. Bölgede iş yapan herkes gibi ben de kapılarımı kontrol ettiriyorum. Sizin de aynısını yapmanızı öneririm.`]); }, acts: (c) => [{ t: Tr('"Başımız Sağ Olsun"'), ...OK('', { r: 3 }) }, ...(c.q ? [{ t: Tr('"Benim İlgim Yok"'), go: () => { G.magRel(c.m, chance(0.5) ? 6 : -4); } }] : [])] },
  m_heir: { w: 0, who: mN, plain: 1, x: (c) => (c.q ? [Tr`Beni tanımıyorsunuz. ${c.v} benim ailemdi, şimdi masasında ben oturuyorum. O gün neler olduğunu herkes bana anlattı, isminizle birlikte. Bir gün bunun hesabını soracağım. Bilmenizi istedim.`, Tr`Şirketi sattırmadım, çünkü sizin almanızdan korktum. ${c.v} bunu hak etmemişti. Yolda arkanıza bakın.`] : [Tr`Adımı henüz duymamışsınızdır. ${c.v} vefat edince şirketin başına ben geçtim. Bu işi istemiyordum, ama çalışanların yüzüne bakınca bırakamadım. Bir süre çok soru soracağım, sabrınız için şimdiden teşekkür ederim.`, Tr`${c.v} adına yazışmaları gözden geçirirken sizin mektuplarınızı buldum. Aranız nasıldı bilmiyorum. Benimle baştan başlamanızı isterim.`]), acts: (c) => (c.q ? [{ t: Tr('"Yanılıyorsunuz"'), go: () => { G.magRel(c.m, chance(0.35) ? 18 : -3); } }, { t: Tr`Aileye Tazminat Yolla (${fmtMoney(150)})`, ...OK('', { m: -150, r: 30, hon: 3 }) }, { t: Tr('Cevapsız Bırak'), ...OK('', {}) }] : [{ t: Tr('"Başınız Sağ Olsun, Hoş Geldiniz"'), ...OK('', { r: 12 }) }, { t: Tr('Cevapsız Bırak'), ...OK('', { r: -4 }) }]) },
  s_det: { w: 0, hi: 'inst', who: () => Tr('Dedektif Nathan Ward'), x: () => [Tr('Bir cinayeti soruşturuyorum, aile beni tuttu. Birkaç kişiyle konuştum, hikâyelerin hepsi bir noktada size uğruyor. Belki tesadüf. O gün nerede olduğunuzu yazarsanız dosyaya koyarım, kimseyi de yormamış oluruz.')], acts: (c) => [{ t: Tr('"O Gün Başka Kasabadaydım"'), go: () => { const ok = chance(clamp(0.45 + G.influence() / 200 + G.skill('charisma') * 0.03, 0.1, 0.9)); G.suspAdd(ok ? -22 : 12); UI.feed(ok ? Tr('Dedektif cevabını dosyaya koydu.') : Tr('Dedektif söylediğini kontrol etmiş. Tutmamış.'), ok ? '' : 'warn'); } }, { t: Tr`Avukatın Cevaplasın (${fmtMoney(25)})`, ...OK(Tr('Avukatın üç sayfa yazmış, bir şey söylememiş.'), { m: -25 }), go: () => G.suspAdd(-14) }, { t: Tr`Zarfa Para Koy (${fmtMoney(c.a)})`, ...OK('', { m: -c.a, hon: -2 }), go: () => { const ok = chance(0.72); G.suspAdd(ok ? -38 : 16); UI.feed(ok ? Tr('Dedektif başka bir işe geçmiş.') : Tr('Dedektif parayı kanıt diye saklamış.'), ok ? '' : 'warn'); } }, { t: Tr('Cevap Verme'), go: () => { G.suspAdd(6); } }] },
  s_black: { w: 0, bare: 1, who: () => Tr('İmza yok'), x: (c) => [Tr`O gün orada olanı gördüm. Kimseye söylemedim, söylemek de istemiyorum, benim de başım derde girer. ${fmtMoney(c.a)} yollarsan buradan taşınırım, bir daha adımı duymazsın.`], acts: (c) => [{ t: Tr`Parayı Yolla (${fmtMoney(c.a)})`, ...OK('', { m: -c.a }), go: () => G.suspAdd(-15) }, { t: Tr('"Yanlış Kişiye Yazdın"'), go: () => { const ok = chance(0.5); G.suspAdd(ok ? -4 : 24); UI.feed(ok ? Tr('Bir daha yazan olmadı.') : Tr('Biri şerife bir mektup bırakmış.'), ok ? '' : 'warn'); } }, { t: Tr('Şerife Götür'), go: () => { G.suspAdd(chance(0.55) ? -18 : 14); G.addHonor(1); } }] },
});
