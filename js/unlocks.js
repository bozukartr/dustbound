'use strict';
/* ==========================================================
   FRONTIER'S END — ilerledikçe açılanlar (G nesnesine eklenir)
   Oyunun başında işe yaramayacak ya da ne olduğu anlaşılmayacak seçenekler menüde durmaz; koşulu oluşunca açılır ve
   bildirilir. Kural: hayatta kalma, av, iş, yolculuk, silah, soygun, ilk dükkân ve ev her zaman açıktır; burada yalnız
   önceki adımı olmadan anlamı olmayanlar vardır.
   - Açılan bir daha kapanmaz (G.opened, kayda girer): dükkânını satsan da toptancı seni tanır.
   - Liste zaten koşulu olan özellikleri de (koruma, banka, petrol, otomobil) gösterir: sırada ne olduğu tek yerde yazar
     (Günlük → Keşifler ve Rehber → İlerleme).
   - Yeni bir özellik eklerken: tabloya satır, kullanıldığı menüde G.unlocked('kimlik').
   ========================================================== */

/* how: koşul, what: ne açılır, now: [eldeki, gereken] (sayılabilen koşulda), tp: el kitabındaki konu */
const UNLOCKS = {
  post: { ic: 'scissors', tp: 'craft', n: () => Tr('Postundan Sipariş'), how: () => Tr('Bir hayvan avla.'), what: () => Tr('Terzi postundan giysi diker, heybeni büyütür; ahırdaki saraç eyerini büyütür.'),
    ok: (g) => g.stats.animals > 0 || (g.orders || []).length > 0 },
  trade: { ic: 'crate', tp: 'firm', n: () => Tr('Toptan Mal ve Nakliye'), how: () => Tr('İlk işletmeni al ya da arsana kur.'), what: () => Tr('Toptancılar sana mal satar, nakliyeci tutarsın; İşletme Defteri\'nde sözleşmeler, piyasa ve finans açılır.'),
    ok: (g) => g.biz.length > 0 },
  gang: { ic: 'skull', tp: 'law', n: () => Tr('Azılı Çeteler'), how: () => Tr`Şerife ${WANTED_AT} suçlu teslim et.`, now: (g) => [g.stats.captures || 0, WANTED_AT], what: () => Tr('Şerifin panosuna ödülü yüksek, adamı çok çete reisleri de asılır.'),
    ok: (g) => (g.stats.captures || 0) >= WANTED_AT },
  rivals: { ic: 'scales', tp: 'tycoon', n: () => Tr('Rakipleri Satın Alma'), how: () => Tr`İkinci işletmeni aç ya da şirketini ${FIRM_LV[1].n} basamağına çıkar.`, now: (g) => [g.biz.length, 2], what: () => Tr('Satılık olmayan dükkânlara, kasabanın bankasına bile teklif yapabilirsin.'),
    ok: (g) => g.biz.length > 1 || (g.biz.length > 0 && g.firmLv() > 0) },
  lux: { ic: 'house', tp: 'estate', n: () => Tr('Fayton ve Malikane'), how: () => Tr`Adın duyulsun (${INF_LV[1].n}) ya da ${fmtMoney(LUX_AT)} biriktir.`, what: () => Tr('Ahırda özel fayton ve arabacı, ilçe binasında malikane ilanı çıkar.'),
    ok: (g) => !!g.estate || !!g.carriage || g.player.money + g.bank >= LUX_AT || g.infLv(g.influence()) >= 1 },
  guards: { ic: 'shield', tp: 'influence', n: () => Tr('Koruma ve Maaşlı Şerif'), how: () => Tr`${INF_LV[PAYROLL.lv].n} ol: nüfuzun ${INF_LV[PAYROLL.lv].min} olsun.`, now: (g) => [g.influence(), INF_LV[PAYROLL.lv].min], what: () => Tr('Saloonda silahlı koruma tutar, şerifi maaşa bağlarsın.'),
    ok: (g) => g.guards.length > 0 || g.infLv(g.influence()) >= PAYROLL.lv },
  bank: { ic: 'bank', tp: 'tycoon', n: () => Tr('Banka Sahipliği'), how: () => Tr`Onurun ${BANK.honor} olsun.`, now: (g) => [Math.max(0, Math.floor(g.honor)), BANK.honor], what: () => Tr('Gelişmiş bir kasabanın büyük arsasına banka kurabilirsin.'),
    ok: (g) => g.honor >= BANK.honor },
  oil: { ic: 'derrick', tp: 'tycoon', n: () => Tr('Petrol'), how: () => Tr`${OIL.year} yılına ulaş.`, what: () => Tr('Kara sızıntılı araziler satılır; sondaj kulesi, sonra rafineri kurarsın.'),
    ok: (g) => g.year >= OIL.year },
  car: { ic: 'car', tp: null, n: () => Tr('Otomobil'), how: () => Tr`${CAR_YEAR} yılına ulaş.`, what: () => Tr('Ahırlar otomobil de satar.'),
    ok: (g) => g.year >= CAR_YEAR },
};
const WANTED_AT = 3;    // azılı çetelerin ilanı için teslim edilecek suçlu
const LUX_AT = 500;     // fayton ve malikane ilanı için cüzdan ve bankadaki para
const GANG_PAY = [26, 44], GANG_MEN = [4, 5];   // azılı çete ilanı: ödül (× 5 $) ve adam sayısı

const UnlockSystems = {
  /* Açık mı. Koşulu yeni oluştuysa o anda açılır (menü bir saniyelik denetimi beklemez) */
  unlocked(id) {
    const O_ = this.opened || (this.opened = {});
    if (O_[id]) return true;
    let ok = false; try { ok = !!UNLOCKS[id].ok(this); } catch (e) { console.warn('açılım denetlenemedi', id, e); }
    if (ok) this.unlockOpen(id);
    return ok;
  },
  unlockOpen(id, silent) {
    if (this.opened[id]) return;
    const U = UNLOCKS[id]; this.opened[id] = this.day + 1;
    if (silent) return;
    UI.toast(U.n(), U.what(), 'open'); Audio_.chime();
    if (U.tp) this.guideFlag(U.tp);
  },
  /* Saniyede bir (başarımlarla birlikte) */
  unlockTick() { for (const id in UNLOCKS) this.unlocked(id); },
  /* Yeni hayat ve eski kayıt: baştan sağlanan koşullar bildirimsiz açılır. d: açılımlardan önceki kaydın verisi; o hayatta
     kullanılmış ya da görülmüş hiçbir şey sonradan kilitlenmez */
  unlockInit(d) {
    this.opened = this.opened || {};
    if (d) {
      const F = (d.biz && d.biz.firm) || {}, W = d.biz && d.biz.wagon, any = (a) => Array.isArray(a) && a.length > 0;
      const dealt = this.biz.length > 0 || this.haulers.length > 0 || F.xp > 0 || any(F.hist) || any(F.con && F.con.filter(c => c.on)) || (W && any(W.crates)) || any(d.biz && d.biz.ground);
      for (const id of ['post', 'lux']) this.unlockOpen(id, true);
      if (dealt) this.unlockOpen('trade', true);
      if (this.biz.length) this.unlockOpen('rivals', true);
    }
    for (const id in UNLOCKS) { let ok = false; try { ok = UNLOCKS[id].ok(this); } catch (e) {} if (ok) this.unlockOpen(id, true); }
  },
  /* Liste: önce sıradakiler (koşuluyla), sonra açılanlar */
  unlocksHtml() {
    const L = Object.keys(UNLOCKS), on = L.filter(id => this.unlocked(id)), off = L.filter(id => !on.includes(id));
    const row = (id) => {
      const U = UNLOCKS[id], open = on.includes(id), q = !open && U.now ? U.now(this) : null;
      return `<div class="ul-r ${open ? 'on' : ''}">${Icons.glyph(U.ic, open ? '#e8c060' : '#9a8a6c')}<div><b>${U.n()}</b>${open ? `<em>${Tr('@açılım|Açık')}</em>` : q ? `<em>${Math.min(q[0], q[1])} / ${q[1]}</em>` : ''}<p>${open ? '' : `<i>${U.how()}</i> `}${U.what()}</p></div></div>`;
    };
    return `<div class="ul"><h4>${Tr('İlerledikçe Açılanlar')}<small>${on.length} / ${L.length}</small></h4>${off.map(row).join('')}${on.map(row).join('')}</div>`;
  },
};
