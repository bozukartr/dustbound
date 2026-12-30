'use strict';
/* ==========================================================
   FRONTIER'S END — dokunmatik kontroller (telefon ve tablet)
   Dokunmatik ekranda ilk dokunuşla belirir; klavye, fare ya da kol kullanılınca gizlenir (Input.device).
   - Sol yarı: kayan çubuk. Parmağın değdiği yerde doğar, yürütür; halkanın dışına itince koşturur (atta dörtnala).
     Parmak çok uzaklaşırsa taban onu izler.
   - Sağ yarı: sürükleme. 3B çizimde kamerayı döndürür (yatay) ve bakışı uzatıp kısaltır (dikey), nişan alırken de;
     Klasik ve Melez çizimde kolun sağ çubuğudur (nişan yönü). Kilitliyken hızlı yana savurmak o yandaki hedefe geçer.
   - Ateş düğmesi nişan çubuğudur (fire*): dokun → köşe işaretli hedefe tek atış; basılı tut → seri atış; sürükle → o
     yöne nişan (yakındaki hedefe yapışır, nişan çizgisi görünür), bırakınca ateş eder, ortaya getirip bırakınca vazgeçer.
     Saldıran biri ya da kilitli hedef varken basar basmaz ateş eder; seri atış sürerken sürüklemek ateşi o yöndeki hedefe
     çevirir. Atıştan sonra nişan bir saniye kadar kilitli kalır: art arda dokunuşlar aynı hedefe gider.
   - Nişan düğmesi kilidi açar ve kapatır: kişi (kasabalı, yolcu, kanun adamı dahil) ya da hayvan, en uygununa (aimCls). Hedef
     düşünce kendiliğinden sıradaki düşmana ya da ava geçer; tarafsız kişiye ancak yeniden gösterince.
   - Sağ alt: Etkileşim ve İş (kolun tuşu gibi kısa ya da basılı; o an yapılacak iş düğmenin yanında yazar), Şarjör,
     Dövüş, Çömel, Odak (nişan alırken) ve Silah (çark). Radara dokunmak haritayı açar.
   - Solda: atı çağır, hızlı iyileş, fener, kamp, seçenekler ve geniş radar; üstte: Duraklat, Harita, Çanta, Günlük.
     Ekran dolmasın diye o an işe yaramayacak düğme görünmez (atın yokken Islık, şarjörsüz silahta Şarjör...: hud).
   - Silah çarkı, basılı tutarak (wheel*, masaüstündeki Tab gibi): Silah düğmesi basılıyken çark açık kalır, aynı parmak analog gibi
     dilimi seçer, bırakınca kuşanılır ya da kullanılır (ortada bırakmak vazgeçer). Ekranın öbür yanında sağa sola kaydırmak
     sekmeyi değiştirir (Aletler, Silahlar, Eşyalar), kısa dokunuş aynı türde sıradakine geçer.
   - Silah düğmesine kısa dokunmak masaüstündeki kısa Tab gibidir: yumruk ile son silah arasında geçer, elde alet varsa silaha döner.
   Eylemler kolun yolundan geçer (Input.device = 'touch'): hedef seçimi dokunmatiğe özeldir.
   - Kendini onarma (heal, settle): telefon parmağın kalktığını her zaman bildirmez (ekran çevrilince, bildirim perdesi inince,
     uygulama arka plana geçince). Kayıp parmağın kaydı kalırsa çubuk ya da düğme bir daha basılmaz, karakter kendi kendine yürür.
     Ekranda başka parmak yokken gelen her dokunuş ve son parmağın kalkışı eski kayıtları siler; ekran çevrilince ve oyuna
     dönünce hepsi bırakılır, boylar yerine oturana dek yeniden ölçülür. Telefon dik tutulurken oyun durur (port).
   index.html?touch: masaüstünde fareyle denemek için dokunmatik düzeni zorlar.
   ========================================================== */

/* a: eylem (Input), ic: simge (Icons.glyph), n: yazı, sz: b büyük, m orta, s küçük, t üst sıra; kind: aim | wheel */
const TOUCH_BTNS = [
  { a: 'fire', ic: 'gun', n: 'Ateş', sz: 'b' },
  { a: 'aim', ic: 'eye', n: 'Nişan', sz: 'm' },
  { a: 'interact', ic: 'talk', n: 'Etkileşim', sz: 'm' },
  { a: 'work', ic: 'pick', n: 'İş', sz: 'm' },
  { a: 'reload', ic: 'ammo', n: 'Şarjör', sz: 's' },
  { a: 'melee', ic: 'fist', n: 'Dövüş', sz: 's' },
  { a: 'crouch', ic: 'feet', n: 'Çömel', sz: 's' },
  { a: 'deadeye', ic: 'deadeye', n: 'Odak', sz: 's' },
  { a: 'wheel', ic: 'gun', n: 'Silah', sz: 's', kind: 'wheel' },
  { a: 'whistle', ic: 'horse', n: 'Islık', sz: 's' },
  { a: 'quick', ic: 'heartp', n: 'İyileş', sz: 's' },
  { a: 'lantern', ic: 'lamp', n: 'Fener', sz: 's' },
  { a: 'camp', ic: 'tent', n: 'Kamp', sz: 's' },
  { a: 'context', ic: 'gear', n: 'Seçenekler', sz: 's' },
  { a: 'radar', ic: 'pin', n: 'Geniş Radar', sz: 't' },
  { a: 'pause', ic: null, n: 'Duraklat', sz: 't' },
  { a: 'map', ic: 'map', n: 'Harita', sz: 't' },
  { a: 'satchel', ic: 'satchel', n: 'Çanta', sz: 't' },
  { a: 'journal', ic: 'book', n: 'Günlük', sz: 't' },
];
/* üst sıranın (radarın sağı, ikinci satır) bağlama göre görünen düğmeleri: görünenler bu sırayla boşluksuz dizilir */
const CTX_ROW = ['whistle', 'quick', 'lantern', 'camp', 'context'];
/* alt kümenin düğmeleri ve çubuk: oyuncu yerlerini değiştirebilir. [en, x, y]: köşeden uzaklık (css/style.css --x, --y ile aynı) */
const TOUCH_RC = { fire: [76, 22, 22], aim: [65, 111, 15], interact: [58, 29, 113], work: [54, 107, 92], reload: [46, 185, 13], melee: [46, 181, 71], crouch: [46, 173, 127], deadeye: [46, 117, 159], wheel: [46, 37, 191], stick: [104, 52, 52] };
const TOUCH_SIZES = [0.82, 0.91, 1, 1.12, 1.25];   // Ayarlar → Dokunmatik → Düğme Boyutu
/* Ayarlar > Kontroller > Dokunmatik: [simge, ad, anlatım] */
const TOUCH_HELP = [
  ['feet', 'Sol Çubuk', 'Ekranın sol yarısına dokun ve sürükle: yürürsün. Halkanın dışına itince koşarsın (atta dörtnala, arabada gaz).'],
  ['bolt', 'Kendiliğinden İlerle', 'Çubuk yarısına iki kez dokun: karakterin ya da atın kendisi ilerler, sen yalnız kamerayla yön verirsin. Çubuğa dokununca durur. Ayarlardan kapatabilirsin.'],
  ['eye', 'Sağa Sürükle', 'Kamerayı döndürür (yukarı-aşağı bakışı uzatıp kısaltır). Bir hedefe kilitliyken hızla yana savurursan o yandaki hedefe geçersin.'],
  ['gun', 'Ateş', 'Dokun: köşe işaretli hedefe ateş eder. Basılı tut: seri atar. Sürükle: o yöne nişan alırsın, bırakınca ateş eder; vazgeçmek için parmağını düğmenin ortasına getirip bırak. Silahsızken yumruk atar.'],
  ['eye', 'Nişan', ''],   // Ayarlar ve mobil kart aynı metni kullanır (MobileNotes.aimHelp)
  ['eye', 'Hedefe Dokun', 'Ekranda birine ya da bir hayvana dokun: nişan açılır ve ona kilitlenir. Saldıran kırmızı, öbürleri beyaz köşeyle görünür.'],
  ['talk', 'Etkileşim', 'Düğmeye dokunarak üzerindeki işi yap. Diğer eylemler için Seçenekler düğmesine dokun.'],
  ['pick', 'İş', 'Basılı tut: deri yüz, ara, bağla, göm, kapıyı kır… Kısa dokun: önündekini kışkırt.'],
  ['ammo', 'Şarjör', 'Silahı doldurur.'],
  ['fist', 'Dövüş', 'Yakın dövüş vuruşu.'],
  ['feet', 'Çömel', 'Çömelir ve gizlenirsin; yeniden dokun: kalkarsın.'],
  ['deadeye', 'Odak', 'Nişan alırken görünür: zaman yavaşlar.'],
  ['gun', 'Silah', 'Basılı tut: çark açılır, parmağını bir dilime doğru kaydır, bırakınca alırsın ya da kullanırsın; ortada bırakırsan vazgeçersin. Basılıyken ekranın öbür yanında sağa ya da sola kaydır: Aletler, Silahlar, Eşyalar. Öbür yana dokun: aynı türde sıradaki. Kısa dokun: yumruk ile son silahın arasında geçersin.'],
  ['horse', 'Islık', 'Atını çağırır.'],
  ['heartp', 'İyileş', 'Hızlı iyileş ya da ye (zehirliyken önce panzehir).'],
  ['lamp', 'Fener', 'Feneri yakar ya da söndürür.'],
  ['tent', 'Kamp', 'Kamp kurmak için bir kez dokun.'],
  ['map', 'Harita', 'Sol üstteki radara ya da harita düğmesine dokununca açılır. Dokun: hedef koy. Basılı tut: işaret koy (işaretin üstünde: sil). Sürükle: kaydır. İki parmak: yakınlaştır.'],
  ['satchel', 'Pencereler', 'Seçeneklere ve alttaki simgelere dokun: ✓ seçer, ✕ geri döner, ‹ › sekme değiştirir. Listeler parmakla kayar.'],
];
/* Pencere tuşlarının dokunmatik simgesi (pencerelerde simgeye dokunmak o tuşa basmaktır) */
const TOUCH_MENU_G = { confirm: '✓', back: '✕', alt: '◆', alt2: '▲', bulk: '▲', tabL: '‹', tabR: '›', up: '▲', down: '▼', left: '◀', right: '▶' };
/* Oyun eylemlerinin simgesi (istemlerde ve ipuçlarında; düğmedekiyle aynı) */
const TOUCH_ICON = Object.assign({ sprint: 'bolt', mask: 'mask', zoomIn: null, zoomOut: null }, ...TOUCH_BTNS.map(b => ({ [b.a]: b.ic })));

// Bildirimler oyuncu değişince temizlenir. Normal oyunda tek satır,
// notlar açıldığında duraklatılmış, kaydırılabilir tam metin.
const MobileNotes = {
  items: [], unread: 0, until: 0,
  get title() { return I18N.lang === 'en' ? 'Field notes' : 'Saha notları'; },
  get aimHelp() {
    return I18N.lang === 'en'
      ? 'Drag the Fire button to aim and release to shoot. Tap it to fire at the marked target. Aim locks onto the nearest person or animal; tap it again to let go. Swipe sideways to switch targets.'
      : 'Ateş düğmesini sürükleyerek nişan al, bırakınca ateş edersin. Dokunursan köşe işaretli hedefe ateş eder. Nişan düğmesi en yakın kişiye ya da hayvana kilitlenir, yeniden dokununca bırakır. Kilitliyken yana savurarak hedef değiştir.';
  },
  active() { return Input.device === 'touch' && G.state === 'play' && G.player && !G.cine; },
  sync() {
    if (this.owner === G.player) return;
    this.owner = G.player;
    this.items.length = this.unread = this.until = 0;
    this.preview = null;
    this.paint();
  },
  /* quiet: ekranda kendi bildirimi var (UI.gain), deftere sessizce yazılır */
  add(html, kind = 'info', quiet) {
    if (typeof Film !== 'undefined' && Film.hand) { Film.settled().then(() => this.add(html, kind, quiet)); return; }   // sinematikten dönülürken beklenir
    this.sync();
    const now = performance.now();
    let note = this.items[0];
    if (note && note.html === html && note.kind === kind && now-note.at < 5000) {
      note.count++;
    } else {
      note = { html, kind, count:1 };
      this.items.unshift(note);
      if (this.items.length > 40) this.items.pop();
      if (!quiet) this.unread = Math.min(this.unread+1,this.items.length);
    }
    note.at = now;
    if (quiet) { this.unread = Math.min(this.unread, this.items.length); return; }
    // Kritik uyarı, art arda gelen ganimet mesajlarının altında kalmaz.
    if (now >= this.until || this.preview?.kind !== 'warn' || kind === 'warn') {
      this.preview = note;
      this.until = now + (kind === 'warn' ? 4200 : 2900);
    }
    this.paint();
  },
  build(root) {
    this.button = el_('button','tn-button',Icons.glyph('scroll','#e6c27a')+
      '<b></b><span aria-live="polite"></span>');
    this.button.type = 'button';
    this.button.dataset.tb = 'notes';
    root.appendChild(this.button);
    this.badge = this.button.querySelector('b');
    this.line = this.button.querySelector('span[aria-live]');
    this.paint();
  },
  paint() {
    if (!this.button) return;
    const n = this.preview;
    this.button.setAttribute('aria-label',this.title + ' · ' + this.unread);
    this.badge.textContent = this.unread || '';
    this.button.classList.toggle('warn',n?.kind === 'warn');
    this.button.classList.toggle('show',!!n);
    this.line.innerHTML = n ? n.html + (n.count > 1 ? ' ×'+n.count : '') : '';
  },
  update(now) {
    this.sync();
    if (this.preview && now >= this.until) {
      this.preview = null;
      this.paint();
    }
  },
  open() {
    if (!Touch.vis || !Touch.wantShow()) return;
    this.sync();
    const en = I18N.lang === 'en';
    const titles = en ? {warn:'Warning',guide:'Guide',info:'Event',news:'News'} :
      {warn:'Uyarı',guide:'Rehber',info:'Olay',news:'Haber'};
    const panel = el_('div','modal panel tn-panel');
    const live = (id,label) => {
      const node = document.getElementById(id);
      return node && !node.classList.contains('hidden') && node.textContent.trim()
        ? '<section class="tn-pin"><h3>'+label+'</h3>'+node.innerHTML+'</section>' : '';
    };
    panel.innerHTML = '<header><h2>'+this.title+'</h2><button type="button" class="nav">'+
      (en ? 'Guide' : 'Rehber')+'</button></header><div class="scroll">'+
      live('hud-danger',en ? 'Survival' : 'Hayatta kalma')+
      live('hud-quest',en ? 'Current objective' : 'Güncel hedef')+
      live('hud-job',en ? 'Gang job' : 'Çete işi')+
      this.items.map(n => '<section class="tn-'+n.kind+'"><h3>'+titles[n.kind]+
        (n.count > 1 ? ' ×'+n.count : '')+'</h3>'+n.html+'</section>').join('')+
      '<section><h3>'+(en ? 'Aiming' : 'Nişan')+'</h3>'+this.aimHelp+'</section></div>';
    panel.querySelector('header button').onclick = () => UI.openWelcome();
    this.preview = null; this.unread = this.until = 0;
    this.paint();
    Touch.reset();
    UI.push(UI.makeModal(panel,{scroll:true,noFocus:true}));
  },
};

const Touch = {
  avail: false,          // cihazda dokunmatik ekran var (ya da ?touch)
  force: false,
  live: false,           // en az bir kez dokunuldu
  on: false,             // dokunmatik düzen etkin (son kullanılan giriş dokunma)
  vis: false,            // düğmeler ekranda
  act: Object.create(null),   // eylem → basılı
  tap: Object.create(null),   // eylem → bir yoklamada okunacak basış (iki kare arasında bırakılan kısa dokunuş)
  ax: [0, 0, 0, 0],      // sol çubuk (0, 1), sağ çubuk (2, 3)
  ptr: new Map(),        // parmak → { k: 'btn' | 'stick' | 'look', a, el }
  stick: null, look: null,
  fire: null,            // Ateş düğmesindeki parmak: { id, x0, y0, x, y, d, t0, gun, once, drag, shot }
  aimOn: false, aimKeep: 0, aimIdle: 0, searchT: 0, lostT: 0, fresh: 0, shy: false, lockDir: null, swipe: 0, flickAt: 0,
  wheelCyc: 0,
  wh: null,              // Silah düğmesindeki parmak (wheelDown): { id, x0, y0, x, y, held, open, on, up, i, sw }
  auto: null, tapT: 0,   // kendiliğinden ilerleme (çubuğa çift dokunuş): { ride, run }
  edit: null,            // düğmeleri yerleştirme ekranı açık (editOpen)
  lastT: -1e9, lastPT: null, tk: 1, tb: 1,
  ghost: new Map(),      // pencere açılınca bırakılan ama hâlâ ekranda duran çubuk ve kamera parmağı: { k, x0, y0 }
  downN: 0, port: false, portT: 0, wd: 0, sT: [],
  el: null, btns: {},

  init() {
    window.addEventListener('blur', () => { if (this.vis) this.reset(); });
    this.force = typeof location !== 'undefined' && /[?&]touch\b/.test(location.search);
    this.avail = this.force || 'ontouchstart' in window || (navigator.maxTouchPoints || 0) > 0;
    document.body.classList.toggle('touchdev', this.avail);
    if (!this.avail) return;
    this.build(); TurnHint.build();
    // dokunuş: dokunmatik düzen açılır (klavye, fare ya da kol kullanılınca Input başka cihaza geçer)
    window.addEventListener('pointerdown', (e) => {
      this.downN++;
      if (e.pointerType === 'touch' && e.isPrimary) this.heal(e.pointerId);   // ekrandaki tek parmak bu: öncekilerin kaydı bayattır
      if (e.pointerType === 'touch' || e.pointerType === 'pen' || this.force) this.note();
    }, true);
    const left = (e) => { if (e.touches && !e.touches.length && (this.ptr.size || this.mk.size || this.ghost.size)) { const n = this.downN; setTimeout(() => { if (n === this.downN) this.heal(); }, 0); } };
    for (const k of ['touchend', 'touchcancel']) window.addEventListener(k, left, { capture: true, passive: true });
    window.addEventListener('touchstart', () => this.note(), { capture: true, passive: true });
    // son işaretçinin türü: gerçek fare her fare olayından önce 'mouse' işaretçi olayı üretir; dokunuşun ardından gelen
    // taklit fare olaylarının önünde 'touch' kalır (kare ne kadar gecikirse geciksin)
    const pt = (e) => { this.lastPT = e.pointerType; };
    for (const k of ['pointerdown', 'pointermove', 'pointerup']) window.addEventListener(k, pt, true);
    // iOS: iki parmakla sayfa yakınlaşmasın, uzun basınca seçim/menü çıkmasın
    document.addEventListener('gesturestart', (e) => e.preventDefault());
    window.addEventListener('resize', () => { this.layout(); this.settle(); });
    // telefon çevrildi (baş aşağı da: boyut aynı kalır, çentik öbür yana geçer), arka plana geçti ya da geri geldi: parmaklar bırakılır
    const fresh = () => { this.heal(); this.reset(); this.settle(); };
    for (const k of ['orientationchange', 'pagehide', 'pageshow']) window.addEventListener(k, fresh);
    document.addEventListener('visibilitychange', fresh);
    document.addEventListener('fullscreenchange', () => this.settle());
    const mq = this.mq = window.matchMedia ? matchMedia('(orientation: portrait)') : null;   // css #rotate ile aynı koşul
    if (mq) if (mq.addEventListener) mq.addEventListener('change', fresh); else if (mq.addListener) mq.addListener(fresh);
    if (window.visualViewport) visualViewport.addEventListener('resize', () => this.settle());
    window.addEventListener('focusout', () => this.settle());   // ekran klavyesi kapanınca iOS sayfayı kaymış bırakır: dokunuş yerini şaşırır
    // pencerelerde basılı tutma: alt simgeye (ya da balık panelinin herhangi bir yerine) basılı tutan parmak o pencere
    // tuşunu basılı tutar (olta atmak, makara sarmak); bırakınca bırakılır. Ardından gelen tıklama ikinci basış sayılmaz
    document.addEventListener('pointerdown', (e) => this.menuDown(e), true);
    document.addEventListener('pointerup', (e) => this.menuUp(e), true);
    document.addEventListener('pointercancel', (e) => this.menuUp(e), true);
    document.addEventListener('pointermove', (e) => this.menuMove(e), { capture: true, passive: true });
    this.fit();
  },
  /* bayat parmak kayıtlarını siler (keep: şimdi basan parmak). Silinen kayıt yarıda kesilmiş sayılır: ateş etmez, seçmez */
  heal(keep) {
    this.ghost.clear();
    for (const id of [...this.ptr.keys()]) if (id !== keep) this.drop(id);
    for (const id of [...this.mk.keys()]) if (id !== keep) this.menuUp({ pointerId: id });
  },
  drop(id) { this.up({ pointerId: id, type: 'pointercancel', timeStamp: performance.now(), clientX: 0, clientY: 0, target: this.el }); },
  /* Ekran çevrilince telefon yeni boyu birkaç yüz milisaniye sonra bildirir (iOS çoğu zaman ikinci bir olay da vermez): yerine
     oturana dek birkaç kez ölçülür */
  settle() {
    if (!this.avail) return;
    for (const t of this.sT) clearTimeout(t);
    this.sT = [0, 120, 350, 800, 1600].map(ms => setTimeout(() => this.fit(), ms));
  },
  fit() {
    const port = !!(this.mq && this.mq.matches), a = document.activeElement;
    if (this.port && !port) this.portT = performance.now() + 350;
    this.port = port;
    if (!(a && /^(INPUT|TEXTAREA)$/.test(a.tagName)) && (window.scrollY || window.scrollX || document.body.scrollTop)) { window.scrollTo(0, 0); document.body.scrollTop = 0; }
    if (G.canvas && (innerWidth !== G.winW || innerHeight !== G.winH)) G.resize();
    this.layout();
  },
  /* dik tutuluyor ("yatay çevir" yazısı görünür): oyun durur, çevrilince görüntü oturunca sürer (js/game.js frame) */
  get held() { return this.avail && (this.port || performance.now() < this.portT); },
  mk: new Map(), menuT: 0, menuAct: null,
  menuDown(e) {
    if (e.pointerType !== 'touch' || typeof UI === 'undefined' || !UI.isModal()) return;
    const top = UI.top(), root = top && top.el, t = e.target;
    if (root && !root.contains(t) && top.opts.freeLook && this.camLook()) { this.lk = { id: e.pointerId, x: e.clientX, y: e.clientY }; return; }   // balık tutarken panelin dışında sürüklemek kamerayı döndürür
    if (!root || !root.contains(t)) return;
    const a = t.closest ? t.closest('[data-act]') : null;
    let act = a && root.contains(a) ? a.dataset.act : null;
    if (!act && !a && root.classList.contains('fishing')) act = 'confirm';   // balık paneli: her yeri onay tuşu
    const B = act && BINDS[act];
    if (!B || !B.k || MENU_NAV[act]) return;
    const code = B.k[0];
    Input.keys.add(code); Input.tapped.add(code);
    this.mk.set(e.pointerId, code);
    this.menuT = performance.now(); this.menuAct = act;
  },
  menuMove(e) {
    const L = this.lk; if (!L || L.id !== e.pointerId) return;
    const dx = e.clientX - L.x, dy = e.clientY - L.y; L.x = e.clientX; L.y = e.clientY;
    if (UI.isModal() && UI.top().opts.freeLook && D3.lookBy) { const k = this.sens(); D3.lookBy(dx * k, dy * k); }
  },
  menuUp(e) {
    if (this.lk && this.lk.id === e.pointerId) this.lk = null;
    const code = this.mk.get(e.pointerId);
    if (code === undefined) return;
    this.mk.delete(e.pointerId);
    Input.keys.delete(code);
  },
  /* pencerenin tıklama dinleyicisi (UI.mouseExits): bu tuşa az önce parmakla basıldıysa tıklama yeniden basmaz */
  ateClick(act) { return this.avail && act === this.menuAct && performance.now() - this.menuT < 900; },
  /* Dokunmadan gelen (taklit) fare olayı mı: Input bunları yok sayar (cihaz klavyeye geçmesin, dokunuş ateş sayılmasın) */
  fromTouch(e) {
    if (!this.avail) return false;
    if (this.force && this.on) return true;
    if (e && e.sourceCapabilities && e.sourceCapabilities.firesTouchEvents) return true;
    if (this.lastPT) return this.lastPT !== 'mouse';
    return performance.now() - this.lastT < 900;
  },
  note() {
    this.lastT = performance.now();
    this.live = true;
    if (Input.device !== 'touch') Input.device = 'touch';
    // dokunmatik ekranlı dizüstü: fareyle oynarken (3B'de fare kilitli) ekrana dokunulunca kilit bırakılır
    if (document.pointerLockElement) try { document.exitPointerLock(); } catch (e) {}
  },

  build() {
    const r = document.createElement('div');
    r.id = 'touch'; r.className = 'hidden';
    const ic = (b) => b.ic ? Icons.glyph(b.ic, '#f3e6c8', 'ic tg') : '<b class="tg tp">❚❚</b>';
    r.innerHTML = '<div class="tz tz-l"></div><div class="tz tz-r"></div><div class="tz tz-map" role="button"></div><div class="t-stick ghost"><i></i></div><div class="t-aim"><i></i></div><div class="t-sw"><b>‹</b><span></span><i></i><span></span><b>›</b></div>'
      + TOUCH_BTNS.map(b => `<div class="tb tb-${b.a} ${b.sz}${b.a in TOUCH_RC ? ' rc' : ''}" data-tb="${b.a}"><span class="ti">${ic(b)}</span><span class="tl"></span></div>`).join('');
    const hud = document.getElementById('hud');
    (hud && hud.parentNode ? hud.parentNode : document.body).insertBefore(r, hud ? hud.nextSibling : null);
    this.el = r;
    MobileNotes.build(r);
    for (const b of TOUCH_BTNS) { const n = r.querySelector(`[data-tb="${b.a}"]`); this.btns[b.a] = { el: n, lb: n.querySelector('.tl'), ic: n.querySelector('.ti'), def: b }; }
    this.stickEl = r.querySelector('.t-stick'); this.knobEl = this.stickEl.querySelector('i');
    this.aimEl = r.querySelector('.t-aim'); this.aimKnob = this.aimEl.querySelector('i'); this.mapEl = r.querySelector('.tz-map'); this.swEl = r.querySelector('.t-sw');
    this.labels();
    r.addEventListener('pointerdown', (e) => this.down(e));
    r.addEventListener('pointermove', (e) => this.move(e));
    r.addEventListener('pointerup', (e) => this.up(e));
    r.addEventListener('pointercancel', (e) => this.up(e));
    r.addEventListener('lostpointercapture', (e) => this.up(e));
    // dokunuştan taklit fare olayı, çift dokunuş yakınlaşması ve kaydırma çıkmasın
    r.addEventListener('touchstart', (e) => { if (!(e.target.closest && e.target.closest('.te-bar'))) e.preventDefault(); }, { passive: false });
    r.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
    r.addEventListener('contextmenu', (e) => e.preventDefault());
    const wh = document.getElementById('wheel');   // çark açıkken bütün ekranı kaplar
    if (wh) wh.addEventListener('touchstart', (e) => { if (this.on) e.preventDefault(); }, { passive: false });
  },
  /* düğme yazıları (dil değişince yeniden) */
  labels() {
    if (!this.el) return;
    // TOUCH_BTNS çeviri tablolarındadır (I18N.TABLES): dil değişince yerinde çevrilir
    for (const a in this.btns) { const B = this.btns[a]; B.lb.textContent = B.def.n; B.el.setAttribute('aria-label', B.def.n); }
    MobileNotes.paint();
    this.mapEl.setAttribute('aria-label', this.btns.map.def.n);
    this.aimCaption = this.fireCaption = null; this._car = undefined; this._lang = I18N.lang; this._ce = this._cw = undefined;
  },
  /* Ölçek: kısa telefonda küçük, tablette büyük düğmeler */
  layout() {
    const S = G.settings, st = document.documentElement.style, sf = UI.safe();
    this.tk = clamp(Math.min(innerHeight / 400, innerWidth / 800), 0.82, 1.4);
    // alt küme ve çubuk oyuncunun seçtiği boyda; küme sağ üstteki para ve saate (solak düzende radara) değmeyecek kadar büyür
    this.tb = Math.min(this.tk * (TOUCH_SIZES[S.tkSize] || 1), Math.max(this.tk * 0.82, (innerHeight - sf.b - sf.t - (S.tkLeft ? 127 * this.tk : 58)) / 240));
    st.setProperty('--tk', this.tk.toFixed(3));   // üst sıra ve dokunmatik HUD yerleşimi
    st.setProperty('--tb', this.tb.toFixed(3));
    st.setProperty('--to', String(clamp(S.tkOp === undefined ? 1 : S.tkOp, 0.25, 1)));
    if (!this.el) return;
    this.el.classList.toggle('lefty', !!S.tkLeft); this.el.classList.toggle('fixed', !!S.tkFix);
    document.body.classList.toggle('tklefty', !!S.tkLeft);
    for (const a in TOUCH_RC) {
      const n = a === 'stick' ? this.stickEl : this.btns[a].el, q = S.tkPos && S.tkPos[a];
      if (q) { const [x, y] = this.keepIn(a, q[0], q[1]); n.style.setProperty('--x', x); n.style.setProperty('--y', y); }
      else { n.style.removeProperty('--x'); n.style.removeProperty('--y'); }
    }
  },
  /* düğme ekranın (çentik ve alt çubuk dışındaki) içinde kalır: başka telefonda, başka boyda da */
  keepIn(a, x, y) {
    const w = TOUCH_RC[a][0], sf = UI.safe();
    const f = (v, m) => Math.round(clamp(v, 2, Math.max(2, m)) * 10) / 10;
    return [f(x, (innerWidth - sf.l - sf.r) / this.tb - w - 2), f(y, (innerHeight - sf.t - sf.b) / this.tb - w - 2)];
  },
  R() { return 48 * this.tb; },    // çubuk yarıçapı
  /* sabit çubuğun ortası (Ayarlar → Dokunmatik → Sabit Çubuk) */
  stickHome() {
    const S = G.settings, q = (S.tkPos && S.tkPos.stick) || [TOUCH_RC.stick[1], TOUCH_RC.stick[2]], p = this.keepIn('stick', q[0], q[1]), sf = UI.safe();
    const x = (p[0] + 52) * this.tb, y = innerHeight - sf.b - (p[1] + 52) * this.tb;
    return [S.tkLeft ? innerWidth - sf.r - x : sf.l + x, y];
  },
  cam3D() { return typeof D3 !== 'undefined' && D3.on3D && D3.on3D(); },
  /* sağ sürükleme kamerayı mı döndürür (3B) yoksa sağ çubuk mu (Klasik, Melez) */
  camLook() { return this.cam3D(); },

  wantShow() {
    if (typeof G === 'undefined' || G.state !== 'play' || !G.player || (G.wheelOpen && !(this.wh && this.wh.open))) return false;
    if (UI.isModal() || UI.mapShown()) return false;
    const c = document.getElementById('cinema');
    if (c && c.classList.contains('on')) return false;
    return !document.body.classList.contains('dying');
  },

  down(e) {
    if (this.edit) { this.editDown(e); return; }
    if (!this.vis) return;
    e.preventDefault();
    const id = e.pointerId, t = e.target, b = t.closest ? t.closest('[data-tb]') : null;
    try { this.el.setPointerCapture(id); } catch (x) {}
    const x = e.clientX, y = e.clientY;
    if (this.wh && this.wh.open) { this.swipeDown(id, x, y, e.timeStamp); return; }
    if (b) {
      const a = b.dataset.tb;
      if (b.classList.contains('on')) {   // önceki parmağın kalkışı bildirilmemiş: düğme yeni parmağın
        for (const [k, q] of [...this.ptr]) if (q.el === b) this.drop(k);
        b.classList.remove('on');
      }
      this.ptr.set(id, { k: 'btn', a, el: b });
      b.classList.add('on');
      if (a === 'fire') this.fireDown(id, x, y, b, e.timeStamp); else if (a === 'wheel') this.wheelDown(id, x, y); else if (a !== 'notes') this.press(a);
      return;
    }
    // çubuğun ya da kameranın parmağı çoktandır kıpırdamıyorsa kaydı bayat olabilir: yeni parmak devralır
    const now = performance.now(), old = t.classList.contains('tz-l') ? this.stick : t.classList.contains('tz-r') ? this.look : null;
    if (old && now - (old.mt || 0) > 700) this.drop(old.id);
    if (t.classList.contains('tz-map')) { this.ptr.set(id, { k: 'map', x, y, t0: e.timeStamp }); return; }
    if (t.classList.contains('tz-l') && !this.stick) {
      if (this.auto) { this.auto = null; this.autoOff = e.timeStamp; }   // kendiliğinden ilerlerken çubuğa dokunmak durdurur
      const c = G.settings.tkFix ? this.stickHome() : [x, y];
      this.stick = { id, x0: c[0], y0: c[1], x, y, sx: x, sy: y, t0: e.timeStamp, mt: now };
      this.ptr.set(id, { k: 'stick' });
      this.drawStick();
    } else if (t.classList.contains('tz-r') && !this.look) {
      this.look = { id, x0: x, y0: y, x, y, lx: x, ly: y, cam: this.camLook(), t0: e.timeStamp, mt: now };
      this.ptr.set(id, { k: 'look' });
    }
  },
  move(e) {
    if (this.edit) { this.editMove(e); return; }
    const p = this.ptr.get(e.pointerId) || this.adopt(e);
    if (!p) return;
    const x = e.clientX, y = e.clientY;
    if (p.a === 'fire') this.fireMove(x, y);
    else if (p.a === 'wheel') this.wheelMove(x, y);
    else if (p.k === 'sw') this.swipeMove(x, y);
    else if (p.k === 'stick' && this.stick) {
      const s = this.stick, R = this.R(), F = R * 1.6;
      s.x = x; s.y = y; s.mt = performance.now();
      const dx = x - s.x0, dy = y - s.y0, d = Math.hypot(dx, dy);
      if (d > F && !G.settings.tkFix) { s.x0 = x - (dx / d) * F; s.y0 = y - (dy / d) * F; }   // taban parmağı izler
      this.drawStick();
    } else if (p.k === 'look' && this.look) {
      const L = this.look, dx = x - L.lx, dy = y - L.ly;
      L.lx = L.x = x; L.ly = L.y = y; L.mt = performance.now();
      if (Math.hypot(x - L.x0, y - L.y0) > 20 * this.tk) this.shy = false;   // kamerayı birine çevirdi
      if (L.cam && this.camLook() && D3.lookBy) { const k = this.sens(); D3.lookBy(dx * k, dy * k); }
    }
  },
  /* pencere açılıp kapandı, parmak hiç kalkmadı: çubuk ve kamera kaldığı yerden sürer (yeniden dokunmak gerekmez) */
  adopt(e) {
    const g = this.ghost.get(e.pointerId);
    if (!g || !this.vis || !e.buttons || this.wh || (g.k === 'stick' ? this.stick : this.look)) return null;
    this.ghost.delete(e.pointerId);
    const o = { id: e.pointerId, x0: g.x0, y0: g.y0, x: e.clientX, y: e.clientY, t0: -1e9, mt: performance.now() }, p = { k: g.k };
    if (g.k === 'stick') { o.sx = o.x; o.sy = o.y; this.stick = o; } else { o.x0 = o.lx = o.x; o.y0 = o.ly = o.y; o.cam = this.camLook(); this.look = o; }
    this.ptr.set(e.pointerId, p);
    return p;
  },
  up(e) {
    if (e.type === 'lostpointercapture' && e.target !== this.el) return;   // yakalama düğmeden katmana geçti: parmak kalkmadı
    this.ghost.delete(e.pointerId);
    if (this.edit) { this.editUp(e); return; }
    const p = this.ptr.get(e.pointerId);
    if (!p) return;
    this.ptr.delete(e.pointerId);
    const cancelled = e.type !== 'pointerup';
    // evi düzenlerken (js/homestead.js) kısa dokunuş imleci o karoya götürür
    const tapped = (o, x0, y0) => !cancelled && o && typeof G !== 'undefined' && G.homeEdit && e.timeStamp - o.t0 < 350 && Math.hypot(o.x - x0, o.y - y0) < 14 && G.homeEditPoint(o.x, o.y);
    // kısa dokunuş (sürüklemeden): dokunulan yerde bir düşman ya da av varsa ona nişan alınıp kilitlenir (tapAim)
    const quick = (o, x0, y0) => !cancelled && o && e.timeStamp - o.t0 < 300 && Math.hypot(o.x - x0, o.y - y0) < 14;
    if (p.k === 'btn') {
      p.el.classList.remove('on');
      if (p.a === 'notes') { if (!cancelled) MobileNotes.open(); }
      else if (p.a === 'fire') this.fireUp(cancelled);
      else if (p.a === 'wheel') this.wheelUp(cancelled);
      else this.release(p.a);
    }
    else if (p.k === 'sw') this.swipeUp(cancelled, e.timeStamp);
    // radara dokunmak haritayı açar
    else if (p.k === 'map') { if (!cancelled && e.timeStamp - p.t0 < 700 && Math.hypot(e.clientX - p.x, e.clientY - p.y) < 24 * this.tk) { this.buzz(6); this.tap.map = true; } }
    else if (p.k === 'stick') { const s = this.stick; this.stick = null; if (s && !tapped(s, s.sx, s.sy) && quick(s, s.sx, s.sy) && !this.tapAim(s.sx, s.sy, true)) this.tapRun(s, e.timeStamp); this.drawStick(); }
    else if (p.k === 'look') { const L = this.look; if (L && !cancelled) this.swipeEnd(L, e.timeStamp); if (L && !tapped(L, L.x0, L.y0) && quick(L, L.x0, L.y0)) this.tapAim(L.x, L.y); this.look = null; }
  },
  /* Ekranda birine ya da bir hayvana dokunmak: nişan açılır ve o hedefe kilitlenir (sonra Ateş). Hedefin gövdesi
     parmağın değdiği yerin yakınında olmalı (dünya → ekran: 3B'de D3.w2s, öbür çizimlerde oyun kamerası).
     low (çubuk yarısı): yalnız düşman ve av; yürürken yapılan dokunuş kasabalıya silah doğrultmaz */
  canAim(P) {
    return !!(P && P.isArmed && !P.dead && !P.carry && !G.homeEdit && !G.wheelOpen);
  },
  clearAim() {
    this.aimOn = this.act.aim = false; this.aimKeep = 0;
    delete this.tap.aim;
    this.searchT = this.lostT = this.fresh = 0; this.lockDir = null; this.swipe = 0; this.shy = false;
    const P = G.player;
    if (P) P.lockTarget = P.tapLock = P.tapL = P.autoT = null;
  },
  /* kısa titreşim (Ayarlar → Dokunmatik → Titreşim; iPhone'un tarayıcısında titreşim yoktur) */
  buzz(ms) { if (navigator.vibrate && G.settings.tkBuzz !== false) try { navigator.vibrate(ms); } catch (x) {} },
  /* sürüklemenin kamerayı döndürme hızı: kendi ayarı var, farenin ayarından etkilenmez */
  sens() { const v = +G.settings.tkSens; return 1.6 * Math.pow(2, ((v >= 0 && v <= 1 ? v : 0.5) - 0.5) * 3) / (D3.sensMul ? D3.sensMul() : 1); },
  /* Çubuk yarısına art arda iki kısa dokunuş: kendiliğinden ilerler; yön kameradır. Uzun yolda baş parmak dinlenir */
  tapRun(s, t) {
    if (G.settings.tkAuto === false || !this.cam3D() || t - (this.autoOff || -1e9) < 500) { this.tapT = 0; return; }
    const P = G.player;
    if (t - this.tapT > 380) { this.tapT = t; return; }
    this.tapT = 0;
    if (P.carry || P.aiming || G.homeEdit || (P.riding && P.riding.motor)) return;
    this.auto = { ride: P.riding || null, run: true };
    this.buzz(14); this.drawStick();
  },
  autoStop() { if (!this.auto) return; this.auto = null; this.drawStick(); },
  /* nişan etkin mi: düğmeyle açık, Ateş sürükleniyor ya da atıştan sonraki kısa süre */
  aiming() { return this.aimOn || !!(this.fire && this.fire.drag) || performance.now() < this.aimKeep; },

  /* ---- Ateş düğmesi: dokun, basılı tut, sürükle ----
     shot: bu basış zaten ateş etti (bırakınca yeniden etmez). Tabanca ve tüfekte, saldıran biri ya da kilitli hedef varken
     basar basmaz ateş; yoksa kısa süre beklenir: sürüklenirse nişan, bırakılırsa tek atış, basılı kalırsa seri atış.
     t: olayın kendi zamanı (kare gecikse de dokunuşun süresi doğru ölçülür) */
  fireDown(id, x, y, el, t = performance.now()) {
    const P = G.player, W = (P && P.W) || {}, gun = this.canAim(P) && !W.melee && !P.heldTool, r = el ? el.getBoundingClientRect() : null;
    const F = this.fire = { id, x0: x, y0: y, x, y, d: 0, t0: t, gun, once: !!(W.lasso || W.throw), drag: false, shot: false, cx: r ? r.left + r.width / 2 : x, cy: r ? r.top + r.height / 2 : y };
    this.buzz(6); this.aimIdle = F.t0;
    const hip = gun && P.hipTarget && P.hipTarget(), threat = hip && (hip.kind === 'animal' ? hip.state === 'attack' : !!hip.aggro);
    if (!gun || P.weapon === 'bow' || (W.lasso && P.rope) || (!F.once && ((this.aiming() && P.lockTarget) || threat))) this.fireShot(F);
  },
  fireShot(F) { F.shot = true; this.act.fire = true; this.tap.fire = true; },
  fireMove(x, y) {
    const F = this.fire; if (!F) return;
    F.x = x; F.y = y; F.d = Math.hypot(x - F.x0, y - F.y0);
    if (!F.gun || F.drag || F.d < 14 * this.tb) return;
    F.drag = true; this.searchT = 0; this.act.aim = this.tap.aim = true;
    // hemen sürüklendi: seri atış başlamaz, nişan alınır ve bırakınca ateş edilir (yay gerilmeyi sürdürür)
    if (F.shot && !F.auto && G.player.weapon !== 'bow') { F.shot = false; this.act.fire = false; }
  },
  fireUp(cancelled) {
    const F = this.fire, P = G.player; this.fire = null; this.act.fire = false;
    if (!F) return;
    const off = cancelled || (F.drag && F.d < 14 * this.tb);   // ortaya getirip bırakmak: vazgeç
    if (off && F.drag && P) P.draw_ = 0;                       // yay gerilmişse ok atılmaz
    if (!off && !F.shot) this.tap.fire = true;
    if (F.drag || F.gun) this.aimKeep = off ? 0 : F.drag ? performance.now() + 1300 : this.aimKeep && performance.now() + 1300;
    this.aimIdle = performance.now();
    this.drawAim();
  },
  /* sürükleme halkası: Ateş düğmesinin çevresinde; ortası vazgeçme yeri */
  drawAim() {
    const E = this.aimEl, F = this.fire, on = !!(F && F.drag);
    if (!E) return;
    if (this._aimVis !== on) { this._aimVis = on; E.classList.toggle('show', on); this.btns.fire.el.classList.toggle('drag', on); }
    if (!on) return;
    const R = this.aimR(), k = F.d > R ? R / F.d : 1, off = F.d < 14 * this.tb;
    E.style.transform = `translate(${F.cx.toFixed(1)}px, ${F.cy.toFixed(1)}px)`;
    this.aimKnob.style.transform = `translate(${((F.x - F.x0) * k).toFixed(1)}px, ${((F.y - F.y0) * k).toFixed(1)}px)`;
    const c = off ? 'off' : G.player && G.player.lockTarget ? 'hit' : '';
    if (this._aimC !== c) { this._aimC = c; E.classList.toggle('off', c === 'off'); E.classList.toggle('hit', c === 'hit'); }
  },
  aimR() { return 58 * this.tb; },   // sürükleme halkasının yarıçapı

  /* Nişanın hedef sınıfı. 3: düşman, 2.5: saldıran hayvan, 1.5: av (Player.targetClass); 1: tarafsız kişi (kasabalı, yolcu,
     kanun adamı); 0.5: yalnız parmakla gösterilince (kendi adamın, eşin, çiftlik hayvanı); 0: hedef değil (çocuk, teslim olan).
     Kilitli kişi elini kaldırırsa kilit düşmez (soygun) */
  aimCls(P, e, held) {
    const c = P.targetClass(e);
    if (c > 0) return c;
    if (e.kind === 'animal') return 0.5;
    if (e.kind !== 'npc' || G.isKid(e) || (e.state === 'surrender' && !held)) return 0;
    if (e.state === 'fightFist') return 3;   // sana yumruk atan
    return e.guard || e.servant || e.bizS || e.role === 'spouse' ? 0.5 : 1;
  },
  targetOK(P, e, range, min = 1) {
    return !!(e && !e.dead && !e.remove && !e.bound && e.state !== 'downed' &&
      this.aimCls(P, e, e === P.lockTarget) >= min && dist2(P.x,P.y,e.x,e.y) <= range*range && P.validTarget(e,range));
  },
  /* dir yönüne göre en uygun hedef. cone: yarım açı (verilmezse her yön; arkadakiler geride kalır, saldıranlar öne geçer).
     keep: eldeki hedef, sınırda titremesin diye küçük bir üstünlük alır. min: en düşük sınıf (aimCls).
     Menzilde sana saldıran varken yanındaki tarafsız kişi araya girmez */
  pick(P, range, dir, cone, keep, min = 1) {
    let best = null, bs = Infinity, foe = null, fs = Infinity;
    const cam = !cone && this.cam3D() && D3.state ? Math.atan2(-Math.cos(D3.state.yaw), -Math.sin(D3.state.yaw)) : null;
    for (const e of G.ents) {
      if (e.kind !== 'npc' && e.kind !== 'animal') continue;
      const d = Math.hypot(e.x - P.x, e.y - P.y);
      if (d > range || d < 1) continue;
      const a = Math.atan2(e.y - P.y, e.x - P.x);
      let da = Math.abs(angDiff(dir, a));
      if (cam !== null) da = Math.min(da, Math.abs(angDiff(cam, a)));   // önündeki de ekranda baktığın yön de önde sayılır
      if (cone && da > (e === keep ? cone * 1.35 : cone)) continue;
      const cls = this.aimCls(P, e, e === keep);
      if (cls < min) continue;
      const hot = cls >= 2.5, sc = cone ? da / cone + d / range * 0.4 - (hot ? 0.15 : 0) - (e === keep ? 0.35 : 0) : d / range + da * 0.32 - (hot ? 0.6 : 0);
      if (sc >= (hot ? fs : bs) || !this.targetOK(P, e, range, min)) continue;
      if (hot) { fs = sc; foe = e; } else { bs = sc; best = e; }
    }
    return foe && (!best || fs <= bs + (best.kind === 'npc' ? 0.6 : 0)) ? foe : best;
  },
  /* ekranda kilitli hedefin sağındaki (side 1) ya da solundaki (-1) hedef; o yanda yoksa öbür uçtaki */
  beside(P, range, cur, side) {
    const y = this.cam3D() && D3.state ? D3.state.yaw : 0, c = Math.cos(y), s = Math.sin(y), sx = (e) => (c * (e.x - P.x) - s * (e.y - P.y)) * side, x0 = sx(cur);
    // düşmana kilitliyken önce düşmanlar arasında geçilir, o yanda düşman yoksa öbürlerine
    for (const min of this.aimCls(P, cur, true) >= 2.5 ? [2.5, 1] : [1]) {
      let next = null, nx = Infinity, far = null, fx = Infinity;
      for (const e of G.ents) {
        if (e === cur || (e.kind !== 'npc' && e.kind !== 'animal') || !this.targetOK(P, e, range, min)) continue;
        const x = sx(e);
        if (x > x0 && x < nx) { nx = x; next = e; }
        if (x <= x0 && x < fx) { fx = x; far = e; }
      }
      if (next || far) return next || far;
    }
    return cur;
  },
  /* sağ yarıda hızlı yana savurma: kilitliyken hedef değiştirir */
  swipeEnd(L, t = performance.now()) {
    const dx = L.x - L.x0, dy = L.y - L.y0;
    this.aimIdle = performance.now();
    if (this.flickAt > L.t0) return;   // Klasik ve Melez: çubuk savurması hedefi bu dokunuşta zaten değiştirdi
    if (G.player && G.player.lockTarget && t - L.t0 < 280 && Math.abs(dx) > 44 * this.tk && Math.abs(dx) > 1.6 * Math.abs(dy)) this.swipe = Math.sign(dx);
  },
  /* nişan alırken (Player.padAim çağırır). stick: sürükleme yönü (dünya açısı; 3B'de kameraya göre çevrilmiş) */
  track(P, dt, mv, stick, flick) {
    const range = P.W.range || 200, old = P.lockTarget, F = this.fire, drag = !!(F && F.drag);
    const moving = mv && mv.m > .12;
    if (moving || this.lockDir == null) this.lockDir = moving ? Math.atan2(mv.y,mv.x) : (P.riding || P).ang;
    let target = this.targetOK(P,old,range,.5) ? old : null;
    // hedef bir an direğin ya da birinin arkasında kaldı: kilit hemen düşmez, başkasına atlamaz
    if (target) this.lostT = 0;
    else if (old && !old.dead && !old.remove && !old.bound && old.state !== 'downed' && (this.lostT += dt) < .45 && dist2(P.x,P.y,old.x,old.y) <= range*range*1.2) target = old;
    // hedef düşünce kilit kendiliğinden yalnız düşmana ya da ava geçer; yanındaki kişiye geçmesi için yeniden göstermek gerekir
    if (old && !target) this.shy = true;
    if (drag || flick) this.shy = false;
    const tap = P.tapLock, side = this.swipe, m = Math.min(1, Math.hypot(this.ax[2], this.ax[3]));
    this.swipe = 0; P.tapLock = P.autoT = null;
    this.searchT -= dt;
    if (tap && G.t - tap.t < .6 && this.targetOK(P,tap.e,range,.5)) target = tap.e;
    else if (drag) { if (stick !== null) target = this.pick(P,range,stick,.36,old); }   // parmağın gösterdiği yöndeki hedefe yapışır
    else if (flick && stick !== null) { target = this.pick(P,range,stick,1,null) || target; this.flickAt = performance.now(); }
    else if (side && target) target = this.beside(P,range,target,side);
    else if (!target && this.aimOn && (old || this.searchT <= 0)) {
      // düğmeye yeni basıldıysa en uygun kişi ya da hayvan; sonra düşman ve av her yönden, tarafsız kişi yalnız nişanın ucundayken
      target = this.fresh > 0 ? this.pick(P,range,this.lockDir,0,null) : this.pick(P,range,this.lockDir,0,null,1.5) || (this.shy ? null : this.pick(P,range,P.aimAng,.22,null));
      this.searchT = .12;
    }
    this.fresh = target ? 0 : this.fresh - dt;
    P.lockTarget = target;
    if (target) {
      if (target !== old) Input.rumble(.36,.1,16);
      this.aimIdle = performance.now();
      P.aimAng = P.angTo(target);
      P.aimDist = dist(P.x,P.y,target.x,target.y);
      return;
    }
    // hedefsiz: parmağın yönü; parmak yoksa 3B'de kameranın baktığı yön (sağda sürükleyerek çevrilir), öbür çizimlerde yürüyüş yönü
    // (sürükleme biterken ve atıştan sonraki kısa sürede son yön korunur)
    const hold = stick === null && (drag || !this.aimOn);
    if (hold) return;
    const free = stick !== null ? stick : this.cam3D() ? Math.atan2(-Math.cos(D3.state.yaw), -Math.sin(D3.state.yaw)) : this.lockDir;
    P.aimAng = stick !== null && drag ? free : turnTo(P.aimAng, free, dt * 14);
    P.aimDist = lerp(P.aimDist, stick !== null ? lerp(50, Math.min(range, 170), m) : clamp(range*.3,55,130), Math.min(1,dt*9));
  },
  tapAim(x, y, low) {
    const P = G.player;
    if (!this.canAim(P) || G.state !== 'play') return false;
    const r = G.canvasRect(), k = r.width / G.vw, d3 = this.cam3D() && typeof D3.w2s === 'function';
    const range = (P.W && P.W.range) || 200;
    // düşman ve av için geniş, tarafsız kişi için dar dokunma payı: kasabada gelişigüzel dokunuş kimseye silah doğrultmasın
    let best = null, bs = 1;
    for (const e of G.ents) {
      if (!this.targetOK(P,e,range,low ? 1.5 : .5)) continue;
      const R = (this.aimOn || this.aimCls(P,e) >= 1.5 ? 34 : 24) * this.tk;
      const q = d3 ? D3.w2s(e.x, e.y, 11 + (typeof G.floorZ === 'function' ? G.floorZ(e.x, e.y) : 0)) : [e.x - G.cam.ox, e.y - 8 - G.cam.oy];
      const sc = Math.hypot(r.left + q[0] * k - x, r.top + q[1] * k - y) / R;
      if (sc < bs) { bs = sc; best = e; }
    }
    if (!best) return false;
    P.tapLock = { e: best, t: G.t };
    if (!this.aimOn) { this.aimOn = true; this.act.aim = true; this.tap.aim = true; }
    this.aimIdle = performance.now();
    this.buzz(10);
    return true;
  },
  press(a) {
    this.buzz(6); this.aimIdle = performance.now();
    if (a === 'aim') {
      if (!this.canAim(G.player)) return;
      if (this.aimOn) { this.clearAim(); return; }
      this.aimOn = this.act.aim = this.tap.aim = true;
      this.searchT = 0; this.lockDir = null; this.shy = false; this.fresh = .3;
      return;
    }
    this.act[a] = true; this.tap[a] = true;
  },
  release(a) {
    if (a === 'aim' || a === 'wheel') return;
    this.act[a] = false;
  },
  /* düğmeler gizlenince bütün basışları bırak */
  /* keep: denetimler bir pencere yüzünden gizlendi; ekranda duran çubuk ve kamera parmağı pencere kapanınca sürer (adopt) */
  reset(keep) {
    this.ghost.clear();
    if (keep) for (const o of [this.stick, this.look]) if (o && this.ptr.has(o.id)) this.ghost.set(o.id, { k: o === this.stick ? 'stick' : 'look', x0: o.x0, y0: o.y0 });
    if (this.wh) { const on = this.wh.open; this.wheelOff(); if (on && G.wheelHold) G.cancelWheel(); }   // telefon çaldı, pencere açıldı: çark seçmeden kapanır
    this.act = Object.create(null); this.tap = Object.create(null);
    this.ax.fill(0);
    this.ptr.clear(); this.stick = null; this.look = null; this.fire = null; this.auto = null;
    if (this.aimOn || this.aimKeep || (G.player && G.player.lockTarget)) this.clearAim();
    if (this.el) { this.el.querySelectorAll('[data-tb].on').forEach(n => n.classList.remove('on')); this.drawStick(); this.drawAim(); }
  },
  drawStick() {
    const s = this.stick, E = this.stickEl;
    if (!E) return;
    if (E.classList.contains('auto') !== !!this.auto) E.classList.toggle('auto', !!this.auto);
    const cl = (c, on) => { if (E.classList.contains(c) !== on) E.classList.toggle(c, on); };   // her dokunuş olayında çağrılır: yalnız değişince yaz
    if (!s) { cl('ghost', true); cl('run', false); if (E.style.transform) E.style.transform = ''; if (this.knobEl.style.transform) this.knobEl.style.transform = ''; return; }
    const R = this.R(), dx = s.x - s.x0, dy = s.y - s.y0, d = Math.hypot(dx, dy), k = d > R ? R / d : 1;
    cl('ghost', false);
    const tf = `translate(${(s.x0).toFixed(1)}px, ${(s.y0).toFixed(1)}px)`; if (this._stTf !== tf || !E.style.transform) E.style.transform = this._stTf = tf;
    this.knobEl.style.transform = `translate(${(dx * k).toFixed(1)}px, ${(dy * k).toFixed(1)}px)`;
    cl('run', d > R * (this.act.sprint ? 1.06 : 1.18));
  },

  /* ---- düğmeleri yerleştirme (Ayarlar → Dokunmatik → Düğmeleri Yerleştir) ----
     Alt kümenin bütün düğmeleri ve çubuk görünür, parmakla sürüklenir. Yer köşeden uzaklık olarak saklanır (settings.tkPos),
     solak düzende ve başka boyda da geçerlidir. Birbirine binen düğmeler kırmızı kenarlı görünür. */
  editOpen(done) {
    if (!this.el) return;
    const S = G.settings, el = el_('div', 'modal tb-edit'), E = this.el, was = E.classList.contains('hidden'), bar = el_('div', 'te-bar');
    bar.innerHTML = `<div class="te-t">${Tr('Düğmeleri Yerleştir')}</div><div class="te-s">${Tr('Düğmeleri ve çubuğu parmağınla istediğin yere sürükle.')}</div>
      <div class="te-b"><button type="button" class="st-btn nav" data-te="less" aria-label="${Tr('Küçült')}">−</button><span class="te-n"></span><button type="button" class="st-btn nav" data-te="more" aria-label="${Tr('Büyült')}">+</button><button type="button" class="st-btn nav" data-te="def">${Tr('Varsayılana Dön')}</button><button type="button" class="st-btn nav pref" data-te="ok">${Tr('Tamam')}</button></div>`;
    this.reset(); this.edit = { p: new Map() };
    const paint = () => { this.layout(); bar.querySelector('.te-n').textContent = Math.round(this.tb / this.tk * 100) + '%'; this.editClash(); };
    const m = UI.makeModal(el, { noFocus: true, onBack: () => UI.pop(), onClose: () => {
      this.edit = null; bar.remove(); E.classList.remove('edit'); E.classList.toggle('hidden', was || !this.vis); document.body.classList.remove('tb-editing');
      for (const n of E.querySelectorAll('.clash')) n.classList.remove('clash');
      G.saveSettings(); this.layout(); if (done) done();
    } });
    E.appendChild(bar);
    bar.addEventListener('click', (e) => {
      const b = e.target.closest('[data-te]'); if (!b) return;
      const k = b.dataset.te; Audio_.ui(k === 'ok' ? 'ok' : 'move');
      if (k === 'ok') { UI.pop(); return; }
      if (k === 'def') { S.tkPos = null; S.tkSize = 2; } else S.tkSize = clamp((S.tkSize === undefined ? 2 : S.tkSize) + (k === 'more' ? 1 : -1), 0, TOUCH_SIZES.length - 1);
      paint();
    });
    E.classList.remove('hidden', 'aim-mode'); E.classList.add('edit'); document.body.classList.add('tb-editing'); this._focus = undefined;
    UI.push(m); paint();
  },
  editDown(e) {
    const t = e.target.closest ? e.target.closest('.tb.rc, .t-stick') : null;
    if (!t) return;
    e.preventDefault();
    const a = t.dataset.tb || 'stick', r = t.getBoundingClientRect();
    try { this.el.setPointerCapture(e.pointerId); } catch (x) {}
    this.edit.p.set(e.pointerId, { a, t, dx: e.clientX - r.left, dy: e.clientY - r.top, w: r.width, h: r.height });
    t.classList.add('drag'); this.buzz(8);
  },
  editMove(e) {
    const q = this.edit.p.get(e.pointerId); if (!q) return;
    const S = G.settings, sf = UI.safe(), l = e.clientX - q.dx, x = (q.a === 'stick') === !!S.tkLeft ? innerWidth - sf.r - l - q.w : l - sf.l;
    const p = this.keepIn(q.a, x / this.tb, (innerHeight - sf.b - (e.clientY - q.dy) - q.h) / this.tb);
    S.tkPos = Object.assign({}, S.tkPos, { [q.a]: p });
    q.t.style.setProperty('--x', p[0]); q.t.style.setProperty('--y', p[1]);
    this.editClash();
  },
  editUp(e) {
    const q = this.edit.p.get(e.pointerId); if (!q) return;
    this.edit.p.delete(e.pointerId); q.t.classList.remove('drag');
    G.saveSettings();
  },
  editClash() {
    const L = Object.keys(TOUCH_RC).map(a => a === 'stick' ? this.stickEl : this.btns[a].el).concat([...this.el.querySelectorAll('.tb.t, .tz-map')]);
    const R = L.map(n => { const r = n.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width / 2]; });
    const bad = new Set();
    for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) if (Math.hypot(R[i][0] - R[j][0], R[i][1] - R[j][1]) < R[i][2] + R[j][2] - 3) { bad.add(i); bad.add(j); }
    L.forEach((n, i) => n.classList.toggle('clash', bad.has(i)));
  },

  /* ---- silah çarkı: basılı tutarak ----
     Çarkı oyunun Tab yolu açar ve kapatır (G.wheelHold); seçim de farenin yolundan geçer: parmağın yönü, imleci o dilimin ortasına koyar */
  wheelDown(id, x, y) { this.buzz(6); this.wh = { id, x0: x, y0: y, x, y, held: 0, i: -1, page: -1, open: false, on: false, up: false, sw: null }; },
  wheelMove(x, y) {
    const w = this.wh; if (!w) return;
    w.x = x; w.y = y;
    const F = 62 * this.tb, dx = x - w.x0, dy = y - w.y0, d = Math.hypot(dx, dy);
    if (d > F) { w.x0 = x - (dx / d) * F; w.y0 = y - (dy / d) * F; }   // taban parmağı izler: yön değiştirmek uzun yol istemez
  },
  wheelUp(cancelled) {
    const w = this.wh; if (!w) return;
    if (!w.open) { this.wh = null; if (!cancelled) this.tap.wheel = true; return; }   // kısa dokunuş: son silah ya da yumruk (G.quickWeapon)
    w.up = true; this.act.wheel = false;   // oyun çarkı bu karede kapatır, seçileni alır (G.handleGlobalInput)
    if (cancelled) G.cancelWheel();
  },
  /* çark açılırken: yürüyen parmak çubuğu bırakmadan sekme kaydırabilsin diye 'sw' olur, yürüyüş aynı yöne sürer */
  wheelBegin() {
    const w = this.wh, s = this.stick; w.open = true;
    if (this.aimOn || this.aimKeep) this.clearAim();
    const run = !!this.act.sprint;
    this.act = Object.create(null); this.act.wheel = true; this.fire = null; this.look = null; this.drawAim();
    if (s) { w.sw = { id: s.id, x0: s.x, ext: s.x, x: s.x, y: s.y, dir: 0, t0: -1e9, ox: s.x - s.x0, oy: s.y - s.y0, go: [this.ax[0], this.ax[1], run] }; this.ptr.set(s.id, { k: 'sw' }); this.stick = null; }
    this.ptr.forEach((p, id) => { if (p.k === 'look') this.ptr.delete(id); });
    Input.mouse.x = innerWidth / 2; Input.mouse.y = innerHeight / 2;
    this.el.classList.add('wheeling'); this.el.classList.toggle('wh-l', w.x0 < innerWidth / 2); document.body.classList.add('wheel-hold');
    this.aimEl.classList.add('show'); this._aimVis = true; this._aimC = undefined;
    this.swLabel(0); this.drawStick(); this.buzz(10);
  },
  /* çark kapandı ya da iptal: öbür parmak hâlâ ekrandaysa kaldığı yerden yürütür */
  wheelOff() {
    const w = this.wh, q = w && w.sw; this.wh = null; this.act.wheel = false;
    this.el.classList.remove('wheeling', 'wh-l'); document.body.classList.remove('wheel-hold');
    this.btns.wheel.el.classList.remove('on'); this._aimVis = undefined; this._aimC = undefined; this.aimEl.classList.remove('hit', 'off'); this.drawAim();
    if (q && this.ptr.has(q.id)) {
      const c = G.settings.tkFix ? this.stickHome() : [q.x - (q.ox || 0), q.y - (q.oy || 0)];
      this.stick = { id: q.id, x0: c[0], y0: c[1], x: q.x, y: q.y, sx: q.x, sy: q.y, t0: -1e9 }; this.ptr.set(q.id, { k: 'stick' });
    }
    this.drawStick();
  },
  /* her kare; true: çark kipi sürüyor, öbür denetimler bekler */
  wheelFrame(dt) {
    const w = this.wh;
    if (!w.open) {
      // süre karelerle birikir: takılan tek kare kısa dokunuşu basılı tutma saydırmaz
      w.held += Math.min(dt || 0, 0.05);
      if (w.held < 0.14 && Math.hypot(w.x - w.x0, w.y - w.y0) < 16 * this.tb) return false;
      this.wheelBegin();
    }
    if (G.wheelOpen && G.wheelHold) w.on = true; else if (w.on || w.up) { this.wheelOff(); return false; }
    const q = w.sw, A = this.auto && !q && (G.player.riding || null) === this.auto.ride ? this.auto : null;
    this.ax[0] = q && q.go ? q.go[0] : 0; this.ax[1] = q && q.go ? q.go[1] : A ? -1 : 0; this.ax[2] = this.ax[3] = 0;
    this.act.sprint = q && q.go ? q.go[2] : !!(A && A.run);
    // parmağın yönü dilimi seçer; sınırda titremesin diye komşuya geçmek küçük bir fazlalık ister
    const dx = w.x - w.x0, dy = w.y - w.y0, d = Math.hypot(dx, dy), R = 58 * this.tb, k = d > R ? R / d : 1, off = d < 18 * this.tb;
    if (w.on && !w.up) {
      const pg = UI.wheelPage, N = UI.wheelSlots(pg).length, sc = UI.wheelScale || 1, mid = (i) => (i / N) * TAU - Math.PI / 2;
      if (w.page !== pg) { w.page = pg; w.i = -1; this.swLabel(pg); }
      if (off) { Input.mouse.x = innerWidth / 2; Input.mouse.y = innerHeight / 2; }
      else {
        const a = Math.atan2(dy, dx);
        if (w.i < 0 || Math.abs(angDiff(mid(w.i), a)) > Math.PI / N + 0.07) { w.i = ((Math.round(((a + Math.PI / 2) / TAU) * N) % N) + N) % N; this.buzz(5); }
        Input.mouse.x = innerWidth / 2 + Math.cos(mid(w.i)) * 166 * sc; Input.mouse.y = innerHeight / 2 + Math.sin(mid(w.i)) * 166 * sc;
      }
    }
    this.aimEl.style.transform = `translate(${w.x0.toFixed(1)}px, ${w.y0.toFixed(1)}px)`;
    this.aimKnob.style.transform = `translate(${(dx * k).toFixed(1)}px, ${(dy * k).toFixed(1)}px)`;
    if (this._aimC !== off) { this._aimC = off; this.aimEl.classList.toggle('off', off); }
    return true;
  },
  /* öbür yandaki parmak: sağa kaydır sağdaki sekme, sola kaydır soldaki; kısa dokunuş aynı türde sıradaki */
  swipeDown(id, x, y, t) {
    const w = this.wh; if (w.sw || (x < innerWidth / 2) === this.el.classList.contains('wh-l')) return;
    w.sw = { id, x0: x, ext: x, x, y, dir: 0, t0: t, go: null }; this.ptr.set(id, { k: 'sw' });
  },
  swipeMove(x, y) {
    const q = this.wh && this.wh.sw; if (!q) return;
    q.x = x; q.y = y;
    // ilk sekme 40 birimde; aynı yöne ikincisi parmak kalkmadan 100 birim daha, geri dönüş yine 40
    const T = 40 * this.tk, D = q.dir;
    if (D) q.ext = D > 0 ? Math.max(q.ext, x) : Math.min(q.ext, x);
    const go = !D ? (Math.abs(x - q.x0) > T ? Math.sign(x - q.x0) : 0) : (q.ext - x) * D > T ? -D : (x - q.x0) * D > 100 * this.tk ? D : 0;
    if (!go) return;
    q.dir = go; q.x0 = q.ext = x; this.wheelGo(go);
  },
  swipeUp(cancelled, t) {
    const w = this.wh, q = w && w.sw; if (!q) return;
    w.sw = null;
    if (!cancelled && !q.dir && t - q.t0 < 300) { this.wheelCyc = 1; this.buzz(6); }
  },
  /* sekmeler ekranda soldan sağa: Aletler (2), Silahlar (0), Eşyalar (1) */
  wheelGo(step) { if (!G.wheelOpen) return; UI.wheelPage = (UI.wheelPage + step + 3) % 3; UI.wheelHover = false; this.buzz(8); Audio_.ui('move'); UI.renderWheel(); },
  swLabel(p) {
    const L = [Tr('Silahlar'), Tr('Eşyalar'), Tr('Aletler')], S = this.swEl.querySelectorAll('span');
    S[0].textContent = L[(p + 2) % 3]; S[1].textContent = L[(p + 1) % 3];
  },

  /* ---- her kare (Input.poll başında) ---- */
  frame(dt) {
    if (!this.avail || this.edit) return;
    const on = this.live && Input.device === 'touch';
    // gövde sınıfları her karede korunur (ana menü body.className'i sıfırlar)
    const bc = document.body.classList;
    if (!bc.contains('touchdev')) bc.add('touchdev');
    if (bc.contains('touch') !== on) bc.toggle('touch', on);
    if (on !== this.on) {
      this.on = on;
      if (!on) this.reset();
      if (G.state === 'menu' && UI.mmFoot) UI.mmFoot();
    }
    if (this._lang !== I18N.lang) this.labels();
    const vis = on && this.wantShow();
    if (vis !== this.vis) { this.vis = vis; this.el.classList.toggle('hidden', !vis); if (!vis) this.reset(true); }
    // saniyede bir: ekranın boyu bildirimsiz değiştiyse yeniden ölç; parmağı kaybolmuş çark açık kalmasın
    if (on && (this.wd -= dt || 0) <= 0) {
      this.wd = 1;
      if (innerWidth !== G.winW || innerHeight !== G.winH || this.port !== !!(this.mq && this.mq.matches)) this.settle();
      const lost = G.wheelOpen && !(this.wh && this.wh.open);
      if (lost && this.wdW) G.cancelWheel();
      this.wdW = lost;
    }
    if (!vis) { this.ax.fill(0); return; }
    if (this.wh && this.wheelFrame(dt)) return;
    const now = performance.now(), F = this.fire, armed = this.canAim(G.player);
    if (F && F.gun && !armed) { this.fire = null; this.act.fire = false; this.drawAim(); }
    if ((this.aimOn || this.aimKeep) && !armed) this.clearAim();
    // basılı tutulan Ateş (sürüklenmeden): kısa bir bekleyişten sonra seri atış
    // (süre karelerle birikir: takılan tek bir kare, henüz işlenmemiş bir sürüklemeyi basılı tutma saydırmaz)
    if (F) F.held = (F.held || 0) + Math.min(dt || 0, 0.05);
    if (F && F.gun && !F.shot && !F.drag && !F.once && F.held > 0.23) this.fireShot(F);
    if (F && F.shot && !F.drag && F.held > 0.23) F.auto = true;   // seri atış: artık sürüklemek yalnız hedef değiştirir
    // düğmeyle açılan nişan hedefsiz ve dokunulmadan kalırsa kendiliğinden kapanır (oyuncu yavaş yürümeye takılıp kalmasın)
    if (this.aimOn && !G.player.lockTarget && !this.look && !(F && F.drag) && now - this.aimIdle > 6000) this.clearAim();
    if (this.aiming()) this.act.aim = true; else if (this.act.aim) this.clearAim();
    // sol çubuk: yön ve itiş; halkanın dışında koşu
    const s = this.stick, R = this.R();
    if (s) {
      const dx = s.x - s.x0, dy = s.y - s.y0, d = Math.hypot(dx, dy), m = clamp((d / R - .09) / .91, 0, 1);
      this.ax[0] = d ? (dx / d) * m : 0; this.ax[1] = d ? (dy / d) * m : 0;
      this.act.sprint = d > R * (this.act.sprint ? 1.06 : 1.18);
    } else if (this.auto && !this.aiming() && !G.player.carry && (G.player.riding || null) === this.auto.ride) {
      // kendiliğinden ilerleme: ileri, koşarak; nefes azalınca yürür, toparlanınca yeniden koşar
      const A = this.auto, o = A.ride || G.player, k = (o.sta || 0) / (o.maxSta || 100);
      if (A.run ? k < 0.2 : k > 0.75) A.run = !A.run;
      this.ax[0] = 0; this.ax[1] = -1; this.act.sprint = A.run;
    } else { if (this.auto) this.autoStop(); this.ax[0] = this.ax[1] = 0; this.act.sprint = false; }
    // sağ sürükleme: 3B'de kamera (nişan kapalıyken), değilse sağ çubuk; kip değişince başlangıç noktası yenilenir
    const L = this.look;
    if (L) {
      const cam = this.camLook();
      if (cam !== L.cam) { L.cam = cam; L.x0 = L.x; L.y0 = L.y; }
    }
    if (L && !L.cam) {
      const Rr = R * 1.15, dx = L.x - L.x0, dy = L.y - L.y0, d = Math.hypot(dx, dy), m = Math.min(1, d / Rr);
      this.ax[2] = d ? (dx / d) * m : 0; this.ax[3] = d ? (dy / d) * m : 0;
    } else { this.ax[2] = this.ax[3] = 0; }
    // sürüklenen Ateş nişan çubuğudur
    if (this.fire && this.fire.drag) {
      const q = this.fire, r = this.aimR(), m = q.d < 14 * this.tb ? 0 : Math.min(1, q.d / r);
      this.ax[2] = q.d ? (q.x - q.x0) / q.d * m : 0; this.ax[3] = q.d ? (q.y - q.y0) / q.d * m : 0;
      this.drawAim();
    }
    this.hud();
  },
  /* düğmelerin durumu: bağlama göre gizli, etkileşim ve işin o anki adı. Telefonun dar ekranı dolmasın diye bir düğme
     o an işe yaramayacaksa ekranda durmaz: şarjörsüz silahta Şarjör, yakın dövüş silahında Dövüş (Ateş zaten vurur),
     önünde iş ya da kışkırtılacak biri yokken İş; üst sırada (CTX_ROW) atın yokken Islık, yiyecek/ilaç yokken İyileş,
     fenerin yokken ya da aydınlıkta (yanmıyorsa) Fener, kasabada Kamp (evinin ve kampının yanı hariç), birden çok
     seçeneği olmayan hedefte Seçenekler. Görünenler sırada boşluksuz dizilir */
  hud() {
    const P = G.player, B = this.btns, W = P.W || {}, ride = !!P.riding, H = UI.touchHint || {};
    const st = (a, cls, v) => { const n = B[a].el; if (n.classList.contains(cls) !== v) n.classList.toggle(cls, v); };
    st('aim', 'act', this.aimOn);
    st('aim', 'off', !this.canAim(P));
    st('aim', 'locked', this.aimOn && !!P.lockTarget);
    const caption = this.aimOn ? Tr('@nişan|Bırak') : B.aim.def.n, hit = W.melee && !P.heldTool ? Tr('Vur') : B.fire.def.n;
    if (this.aimCaption !== caption) {
      this.aimCaption = caption;
      B.aim.lb.textContent = caption;
      B.aim.el.setAttribute('aria-label',caption);
    }
    if (this.fireCaption !== hit) { this.fireCaption = hit; B.fire.lb.textContent = hit; B.fire.el.setAttribute('aria-label', hit); }
    st('deadeye', 'off', !(P.aiming && P.isArmed));
    st('reload', 'off', !W.clip || !!P.heldTool || P.clip[P.weapon] >= W.clip);
    // otomobilde Çömel düğmesi el frenidir, Islık düğmesi korna
    const car = ride && !!P.riding.motor;
    st('crouch', 'off', ride && !car);
    if (this._car !== car) {
      this._car = car;
      for (const [a, n] of [['crouch', car ? Tr('El Freni') : Tr('Çömel')], ['whistle', car ? Tr('Korna') : Tr('Islık')]]) { B[a].lb.textContent = n; B[a].el.setAttribute('aria-label', n); }
    }
    st('melee', 'off', ride || !!W.melee);
    st('work', 'off', !H.w);
    st('interact','dim',!H.e);
    const now = performance.now();
    MobileNotes.update(now);
    const focus = this.aiming();
    if (this._focus !== focus) {
      this._focus = focus;
      this.el.classList.toggle('aim-mode',focus);
    }
    if (!(now < this._rowT)) { this._rowT = now + 250; UI.safe(); this.ctxRow(P, ride); }
    // silah düğmesi elindeki silahın simgesini taşır
    const held = P.heldTool || P.weapon;
    if (this._wpn !== held) {
      this._wpn = held;
      const s = P.heldTool ? Icons.item(held, 'ic tg') : Icons.weapon(held, 'ic wpn tg');
      B.wheel.ic.innerHTML = s || Icons.glyph('gun', '#f3e6c8', 'ic tg');
    }
    this.ctxLabel('interact', 'e', H.e); this.ctxLabel('work', 'w', H.w);
    this.ctxLabel('camp', 'c', this._home === 1 ? Tr('Evi Düzenle') : this._home === 2 ? Tr('Evi Tasarla') : P.has('bedroll') ? '' : G.campWord());   // kendi evinin içinde ya da önünde
  },
  /* üst sıranın bağlama göre görünen düğmeleri (saniyede dört kez yoklanır) */
  ctxRow(P, ride) {
    const B = this.btns, it = UI.curInteract, C = G.camp;
    this._home = typeof G.homeEditable === 'function' && G.homeEditable() ? 1 : typeof G.homeExtNear === 'function' && G.homeExtNear() ? 2 : 0;
    const dark = G.daylight < 0.7 || !!G.insideB || !!(G.cellarB && G.cellarB());
    const campNear = C && !C.hideout && !C.remove && dist(C.x, C.y, P.x, P.y) < CAMP_OWN.near;
    const vis = {
      whistle: ride ? !!P.riding.motor : !!G.horse,
      quick: !!G.quickPick(),
      lantern: !!P.lantern || (dark && P.has('lantern')),
      camp: !ride && (!!this._home || campNear || !G.world.townAt(P.x, P.y, 30)),
      context: !!it && UI.allActs(it).length > 1,
    };
    let i = 0;
    for (const a of CTX_ROW) {
      const n = B[a].el, on = vis[a];
      if (n.classList.contains('off') === on) n.classList.toggle('off', !on);
      if (!on) continue;
      const x = 150 + 52 * i++;
      if (B[a].x !== x) { B[a].x = x; n.style.left = `calc(var(--tk) * ${x}px)`; }
    }
  },
  /* Etkileşim ve İş düğmesinin yazısı o an yapılacak iştir (Konuş, Ata Bin, Deri Yüz…); iş varken düğme parlar */
  ctxLabel(a, k, txt) {
    const v = txt ? String(txt).replace(/<[^>]*>/g, '').trim() : '';
    if (this['_c' + k] === v) return;
    this['_c' + k] = v;
    const B = this.btns[a];
    B.lb.textContent = v || B.def.n;
    B.el.classList.toggle('ctx', !!v);
  },
  /* Input.poll: eksenler (dokunmatik düzen etkinken kolun yerine) */
  axesInto(axes) { for (let i = 0; i < 4; i++) axes[i] = this.ax[i]; },
  afterPoll() { for (const k in this.tap) delete this.tap[k]; },
  /* İstemlerdeki ve ipuçlarındaki tuş simgesi */
  glyph(action) {
    if (action in TOUCH_MENU_G) return `<span class="btn tch">${TOUCH_MENU_G[action]}</span>`;
    if (action === 'moveUp') return `<span class="btn tch stk"><i></i></span>`;
    if (action === 'moveDown' || action === 'moveLeft' || action === 'moveRight') return '';
    if (action === 'pause') return '<span class="btn tch">❚❚</span>';
    const ic = TOUCH_ICON[action];
    if (ic) return `<span class="btn tch">${Icons.glyph(ic, '#f3e6c8')}</span>`;
    return null;
  },
};
