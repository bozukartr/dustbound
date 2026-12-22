'use strict';
/* ==========================================================
   FRONTIER'S END — dokunmatik kontroller (telefon ve tablet)
   Dokunmatik ekranda ilk dokunuşla belirir; klavye, fare ya da kol kullanılınca gizlenir (Input.device).
   - Sol yarı: kayan çubuk. Parmağın değdiği yerde doğar, yürütür; halkanın dışına itince koşturur (atta dörtnala).
     Parmak çok uzaklaşırsa taban onu izler.
   - Sağ yarı: sürükleme. 3B çizimde kamerayı döndürür (yatay) ve bakışı uzatıp kısaltır (dikey); Klasik ve Melez
     çizimde kolun sağ çubuğudur (nişan yönü). Nişan açıkken her çizimde sağ çubuktur: savurunca hedef değişir.
   - Sağ alt: Ateş, Nişan (dokun: kilitle/değiştir, basılı tut: bırak), Etkileşim ve İş (kolun tuşu gibi kısa ya
     da basılı; o an yapılacak iş düğmenin yanında yazar), Şarjör, Dövüş, Çömel, Odak (nişan alırken) ve Silah (çark).
   - Solda: atı çağır, hızlı iyileş, fener, kamp, seçenekler ve geniş radar; üstte: Duraklat, Harita, Çanta, Günlük.
     Ekran dolmasın diye o an işe yaramayacak düğme görünmez (atın yokken Islık, şarjörsüz silahta Şarjör...: hud).
   - Silah çarkı dokunarak kullanılır: dilime dokun (seçer; seçili dilime yeniden dokununca aynı türde sıradaki),
     ortaya dokun (eşya sayfasında kullanır), dışarı ya da silah sayfasında ortaya dokun (kapatır, seçilen silah alınır).
   Eylemler kolun yolundan geçer (Input.device = 'touch'): hedef seçimi dokunmatiğe özeldir.
   index.html?touch: masaüstünde fareyle denemek için dokunmatik düzeni zorlar.
   ========================================================== */

/* a: eylem (Input), ic: simge (Icons.glyph), n: yazı, sz: b büyük, m orta, s küçük, t üst sıra; kind: aim | wheel */
const TOUCH_BTNS = [
  { a: 'fire', ic: 'gun', n: 'Ateş', sz: 'b' },
  { a: 'aim', ic: 'eye', n: 'Nişan', sz: 'm', kind: 'aim' },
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
/* Ayarlar > Kontroller > Dokunmatik: [simge, ad, anlatım] */
const TOUCH_HELP = [
  ['feet', 'Sol Çubuk', 'Ekranın sol yarısına dokun ve sürükle: yürürsün. Halkanın dışına itince koşarsın (atta dörtnala, arabada gaz).'],
  ['eye', 'Sağa Sürükle', '3B çizimde kamerayı döndürür (yukarı-aşağı bakışı uzatıp kısaltır). Klasik ve Melez çizimde nişan yönüdür. Nişan açıkken savurursan hedef değişir.'],
  ['gun', 'Ateş', 'Ateş eder. Nişan kapalıyken köşe işaretli hedefe (önündeki düşman ya da av) döner; basılı tutunca seri atar. Silahsızken yumruk atar, yakın dövüş silahıyla vurur.'],
  ['eye', 'Nişan', ''],   // Ayarlar ve mobil kart aynı metni kullanır (MobileNotes.aimHelp)
  ['eye', 'Hedefe Dokun', 'Ekranda bir düşmana ya da ava dokun: nişan açılır ve ona kilitlenir. Kasabalıya kilitlenmez.'],
  ['talk', 'Etkileşim', 'Düğmeye dokunarak üzerindeki işi yap. Diğer eylemler için Seçenekler düğmesine dokun.'],
  ['pick', 'İş', 'Basılı tut: deri yüz, ara, bağla, göm, kapıyı kır… Kısa dokun: önündekini kışkırt.'],
  ['ammo', 'Şarjör', 'Silahı doldurur.'],
  ['fist', 'Dövüş', 'Yakın dövüş vuruşu.'],
  ['feet', 'Çömel', 'Çömelir ve gizlenirsin; yeniden dokun: kalkarsın.'],
  ['deadeye', 'Odak', 'Nişan alırken görünür: zaman yavaşlar.'],
  ['gun', 'Silah', 'Üst sekmelerden silah, eşya veya alet seç. Dilime tekrar dokunarak değiştir. Kullanmak için ortaya dokun.'],
  ['horse', 'Islık', 'Atını çağırır.'],
  ['heartp', 'İyileş', 'Hızlı iyileş ya da ye (zehirliyken önce panzehir).'],
  ['lamp', 'Fener', 'Feneri yakar ya da söndürür.'],
  ['tent', 'Kamp', 'Kamp kurmak için bir kez dokun.'],
  ['map', 'Harita', 'Dokun: hedef koy. Basılı tut: işaret koy (işaretin üstünde: sil). Sürükle: kaydır. İki parmak: yakınlaştır.'],
  ['satchel', 'Pencereler', 'Seçeneklere ve alttaki simgelere dokun: ✓ seçer, ✕ geri döner, ‹ › sekme değiştirir. Listeler parmakla kayar.'],
];
/* Pencere tuşlarının dokunmatik simgesi (pencerelerde simgeye dokunmak o tuşa basmaktır) */
const TOUCH_MENU_G = { confirm: '✓', back: '✕', alt: '◆', alt2: '▲', tabL: '‹', tabR: '›', up: '▲', down: '▼', left: '◀', right: '▶' };
/* Oyun eylemlerinin simgesi (istemlerde ve ipuçlarında; düğmedekiyle aynı) */
const TOUCH_ICON = Object.assign({ sprint: 'bolt', mask: 'mask', zoomIn: null, zoomOut: null }, ...TOUCH_BTNS.map(b => ({ [b.a]: b.ic })));

// Bildirimler oyuncu değişince temizlenir. Normal oyunda tek satır,
// notlar açıldığında duraklatılmış, kaydırılabilir tam metin.
const MobileNotes = {
  items: [], unread: 0, until: 0,
  get title() { return I18N.lang === 'en' ? 'Field notes' : 'Saha notları'; },
  get aimHelp() {
    return I18N.lang === 'en'
      ? 'Tap Aim to lock onto the nearest target ahead. Tap again to switch. Hold to unlock.'
      : 'Nişana dokununca yürüdüğün yöndeki en yakın hedefe kilitlenirsin. Tekrar dokunarak hedef değiştir. Kilidi bırakmak için basılı tut.';
  },
  active() { return Input.device === 'touch' && G.state === 'play' && G.player && !G.cine; },
  sync() {
    if (this.owner === G.player) return;
    this.owner = G.player;
    this.items.length = this.unread = this.until = 0;
    this.preview = null;
    this.paint();
  },
  add(html, kind = 'info') {
    this.sync();
    const now = performance.now();
    let note = this.items[0];
    if (note && note.html === html && note.kind === kind && now-note.at < 5000) {
      note.count++;
    } else {
      note = { html, kind, count:1 };
      this.items.unshift(note);
      if (this.items.length > 40) this.items.pop();
      this.unread = Math.min(this.unread+1,this.items.length);
    }
    note.at = now;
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
  aimOn: false, aimHold: false, aimT: 0, aimAgain: false, cycle: 0, searchT: 0, lockDir: null,
  wheelCyc: 0, wheelUseReq: false,
  lastT: -1e9, lastPT: null, tk: 1,
  el: null, btns: {},

  init() {
    window.addEventListener('blur', () => { if (this.vis) this.reset(); });
    this.force = typeof location !== 'undefined' && /[?&]touch\b/.test(location.search);
    this.avail = this.force || 'ontouchstart' in window || (navigator.maxTouchPoints || 0) > 0;
    document.body.classList.toggle('touchdev', this.avail);
    if (!this.avail) return;
    this.build();
    // dokunuş: dokunmatik düzen açılır (klavye, fare ya da kol kullanılınca Input başka cihaza geçer)
    window.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch' || e.pointerType === 'pen' || this.force) this.note(); }, true);
    window.addEventListener('touchstart', () => this.note(), { capture: true, passive: true });
    // son işaretçinin türü: gerçek fare her fare olayından önce 'mouse' işaretçi olayı üretir; dokunuşun ardından gelen
    // taklit fare olaylarının önünde 'touch' kalır (kare ne kadar gecikirse geciksin)
    const pt = (e) => { this.lastPT = e.pointerType; };
    for (const k of ['pointerdown', 'pointermove', 'pointerup']) window.addEventListener(k, pt, true);
    // iOS: iki parmakla sayfa yakınlaşmasın, uzun basınca seçim/menü çıkmasın
    document.addEventListener('gesturestart', (e) => e.preventDefault());
    window.addEventListener('resize', () => this.layout());
    // pencerelerde basılı tutma: alt simgeye (ya da balık panelinin herhangi bir yerine) basılı tutan parmak o pencere
    // tuşunu basılı tutar (olta atmak, makara sarmak); bırakınca bırakılır. Ardından gelen tıklama ikinci basış sayılmaz
    document.addEventListener('pointerdown', (e) => this.menuDown(e), true);
    document.addEventListener('pointerup', (e) => this.menuUp(e), true);
    document.addEventListener('pointercancel', (e) => this.menuUp(e), true);
    this.layout();
  },
  mk: new Map(), menuT: 0, menuAct: null,
  menuDown(e) {
    if (e.pointerType !== 'touch' || typeof UI === 'undefined' || !UI.isModal()) return;
    const top = UI.top(), root = top && top.el, t = e.target;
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
  menuUp(e) {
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
    r.innerHTML = '<div class="tz tz-l"></div><div class="tz tz-r"></div><div class="t-stick ghost"><i></i></div>'
      + TOUCH_BTNS.map(b => `<div class="tb tb-${b.a} ${b.sz}" data-tb="${b.a}"><span class="ti">${ic(b)}</span><span class="tl"></span></div>`).join('');
    const hud = document.getElementById('hud');
    (hud && hud.parentNode ? hud.parentNode : document.body).insertBefore(r, hud ? hud.nextSibling : null);
    this.el = r;
    MobileNotes.build(r);
    for (const b of TOUCH_BTNS) { const n = r.querySelector(`[data-tb="${b.a}"]`); this.btns[b.a] = { el: n, lb: n.querySelector('.tl'), ic: n.querySelector('.ti'), def: b }; }
    this.stickEl = r.querySelector('.t-stick'); this.knobEl = this.stickEl.querySelector('i');
    this.labels();
    r.addEventListener('pointerdown', (e) => this.down(e));
    r.addEventListener('pointermove', (e) => this.move(e));
    r.addEventListener('pointerup', (e) => this.up(e));
    r.addEventListener('pointercancel', (e) => this.up(e));
    r.addEventListener('lostpointercapture', (e) => this.up(e));
    // dokunuştan taklit fare olayı, çift dokunuş yakınlaşması ve kaydırma çıkmasın
    r.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
    r.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
    r.addEventListener('contextmenu', (e) => e.preventDefault());
    // silah çarkı: dokunarak seç (çark açıkken bütün ekranı kaplar)
    const wh = document.getElementById('wheel');
    if (wh) {
      wh.addEventListener('pointerup', (e) => this.wheelTap(e));
      wh.addEventListener('touchstart', (e) => { if (this.on) e.preventDefault(); }, { passive: false });
    }
  },
  /* düğme yazıları (dil değişince yeniden) */
  labels() {
    if (!this.el) return;
    // TOUCH_BTNS çeviri tablolarındadır (I18N.TABLES): dil değişince yerinde çevrilir
    for (const a in this.btns) { const B = this.btns[a]; B.lb.textContent = B.def.n; B.el.setAttribute('aria-label', B.def.n); }
    MobileNotes.paint();
    this.aimCaption = null; this._car = undefined; this._lang = I18N.lang; this._ce = this._cw = undefined;
  },
  /* Ölçek: kısa telefonda küçük, tablette büyük düğmeler */
  layout() {
    this.tk = clamp(Math.min(innerHeight / 400, innerWidth / 800), 0.82, 1.4);
    document.documentElement.style.setProperty('--tk', this.tk.toFixed(3));   // düğmeler ve dokunmatik HUD yerleşimi
  },
  R() { return 48 * this.tk; },    // çubuk yarıçapı
  cam3D() { return typeof D3 !== 'undefined' && D3.on3D && D3.on3D(); },
  /* sağ sürükleme kamerayı mı döndürür (3B, nişan kapalı) yoksa sağ çubuk mu */
  camLook() { return this.cam3D() && !this.aimOn; },

  wantShow() {
    if (typeof G === 'undefined' || G.state !== 'play' || !G.player || G.wheelOpen) return false;
    if (UI.isModal() || UI.mapShown()) return false;
    const c = document.getElementById('cinema');
    if (c && c.classList.contains('on')) return false;
    return !document.body.classList.contains('dying');
  },

  down(e) {
    if (!this.vis) return;
    e.preventDefault();
    const id = e.pointerId, t = e.target, b = t.closest ? t.closest('[data-tb]') : null;
    try { this.el.setPointerCapture(id); } catch (x) {}
    const x = e.clientX, y = e.clientY;
    if (b) {
      const a = b.dataset.tb;
      if (b.classList.contains('on')) return;
      this.ptr.set(id, { k: 'btn', a, el: b });
      b.classList.add('on');
      if (a !== 'notes') this.press(a);
      return;
    }
    if (t.classList.contains('tz-l') && !this.stick) {
      this.stick = { id, x0: x, y0: y, x, y, sx: x, sy: y, t0: performance.now() };
      this.ptr.set(id, { k: 'stick' });
      this.drawStick();
    } else if (t.classList.contains('tz-r') && !this.look) {
      this.look = { id, x0: x, y0: y, x, y, lx: x, ly: y, cam: this.camLook(), t0: performance.now() };
      this.ptr.set(id, { k: 'look' });
    }
  },
  move(e) {
    const p = this.ptr.get(e.pointerId);
    if (!p) return;
    const x = e.clientX, y = e.clientY;
    if (p.k === 'stick' && this.stick) {
      const s = this.stick, R = this.R(), F = R * 1.6;
      s.x = x; s.y = y;
      const dx = x - s.x0, dy = y - s.y0, d = Math.hypot(dx, dy);
      if (d > F) { s.x0 = x - (dx / d) * F; s.y0 = y - (dy / d) * F; }   // taban parmağı izler
      this.drawStick();
    } else if (p.k === 'look' && this.look) {
      const L = this.look, dx = x - L.lx, dy = y - L.ly;
      L.lx = L.x = x; L.ly = L.y = y;
      if (L.cam && this.camLook() && D3.lookBy) D3.lookBy(dx * 1.6, dy * 1.6);
    }
  },
  up(e) {
    const p = this.ptr.get(e.pointerId);
    if (!p) return;
    this.ptr.delete(e.pointerId);
    const cancelled = e.type !== 'pointerup';
    // evi düzenlerken (js/homestead.js) kısa dokunuş imleci o karoya götürür
    const tapped = (o, x0, y0) => !cancelled && o && typeof G !== 'undefined' && G.homeEdit && performance.now() - o.t0 < 350 && Math.hypot(o.x - x0, o.y - y0) < 14 && G.homeEditPoint(o.x, o.y);
    // kısa dokunuş (sürüklemeden): dokunulan yerde bir düşman ya da av varsa ona nişan alınıp kilitlenir (tapAim)
    const quick = (o, x0, y0) => !cancelled && o && performance.now() - o.t0 < 300 && Math.hypot(o.x - x0, o.y - y0) < 14;
    if (p.k === 'btn') {
      p.el.classList.remove('on');
      if (p.a === 'notes') { if (!cancelled) MobileNotes.open(); }
      else if (cancelled && p.a === 'aim') this.clearAim();
      else this.release(p.a);
    }
    else if (p.k === 'stick') { const s = this.stick; if (s && !tapped(s, s.sx, s.sy) && quick(s, s.sx, s.sy)) this.tapAim(s.sx, s.sy); this.stick = null; this.drawStick(); }
    else if (p.k === 'look') { const L = this.look; if (L && !tapped(L, L.x0, L.y0) && quick(L, L.x0, L.y0)) this.tapAim(L.x, L.y); this.look = null; }
  },
  /* Ekranda bir düşmana ya da ava dokunmak: nişan açılır ve o hedefe kilitlenir (sonra Ateş). Hedefin gövdesi
     parmağın değdiği yerin yakınında olmalı (dünya → ekran: 3B'de D3.w2s, öbür çizimlerde oyun kamerası); kasabalı
     (tarafsız) seçilmez, kaza ile suç işlenmesin */
  canAim(P) {
    return !!(P && P.isArmed && !P.dead && !P.carry && !P.passenger && !G.homeEdit && !G.wheelOpen);
  },
  clearAim() {
    this.aimOn = this.aimHold = this.aimAgain = this.act.aim = false;
    delete this.tap.aim;
    this.cycle = 0; this.searchT = 0; this.lockDir = null;
    const P = G.player;
    if (P) P.lockTarget = P.tapLock = P.tapL = P.autoT = null;
  },
  checkAimHold() {
    if (!this.aimHold || performance.now() - this.aimT < 380) return;
    this.clearAim();
    Input.rumble(.4, .12, 24);
  },
  // İlk kilit ve tekrar dokunuşlar aynı ileri koniyi kullanır. Oyuncu durduğunda
  // silahın hedefe dönmesi, bir sonraki dokunuş için yönü değiştirmesin.
  targetOK(P, e, range) {
    return e && !e.dead && !e.remove && !e.bound && e.state !== 'downed' &&
      P.targetClass(e) > 0 && dist2(P.x,P.y,e.x,e.y) <= range*range && P.validTarget(e,range);
  },
  nearest(P, range, dir, current, steps) {
    const fx = Math.cos(dir), fy = Math.sin(dir);
    const choices = steps ? [] : null;
    let best = null, nearest = Infinity;
    for (const e of G.ents) {
      const x = e.x-P.x, y = e.y-P.y, d = x*x+y*y, dot = x*fx+y*fy;
      // ±60°. Uzaklık ve açıdan sonra yalnızca adaylar için görüş testi yap.
      if (dot <= 0 || dot*dot < d*.25 || d > range*range || (!choices && d >= nearest)) continue;
      if (!this.targetOK(P,e,range)) continue;
      if (choices) choices.push(e);
      else { nearest = d; best = e; }
    }
    if (!choices || !choices.length) return best;
    choices.sort((a,b) => dist2(P.x,P.y,a.x,a.y)-dist2(P.x,P.y,b.x,b.y));
    return choices[(choices.indexOf(current)+steps) % choices.length];
  },
  track(P, dt, mv, stick, flick) {
    const range = P.W.range || 200, old = P.lockTarget;
    const first = this.lockDir == null;
    const moving = mv && mv.m > .12;
    if (moving || first)
      this.lockDir = moving ? Math.atan2(mv.y,mv.x) : (P.riding || P).ang;
    let target = this.targetOK(P,old,range) ? old : null;
    const tap = P.tapLock, cycle = this.cycle || 0;
    this.cycle = 0; P.tapLock = P.autoT = null;
    this.searchT -= dt;
    if (tap && G.t - tap.t < .6 && this.targetOK(P,tap.e,range)) {
      target = tap.e;
      this.lockDir = P.angTo(target);
    } else if (flick && stick !== null) {
      this.lockDir = stick;
      target = this.nearest(P,range,stick,null,0) || target;
    } else if (cycle || (!target && (old || this.searchT <= 0))) {
      // Düşük kare hızında iki dokunuş aynı kareye sığabilir.
      const steps = cycle && first && !target ? cycle + 1 : cycle;
      target = this.nearest(P,range,this.lockDir,target,steps) || target;
      this.searchT = .12;
    }
    P.lockTarget = target;
    if (target) {
      if (target !== old) Input.rumble(.36,.1,16);
      P.aimAng = P.angTo(target);
      P.aimDist = dist(P.x,P.y,target.x,target.y);
    } else {
      P.aimAng = stick ?? this.lockDir;
      P.aimDist = lerp(P.aimDist,clamp(range*.3,55,130),Math.min(1,dt*5));
    }
  },
  tapAim(x, y) {
    const P = G.player;
    if (!this.canAim(P) || G.state !== 'play') return false;
    const r = G.canvasRect(), k = r.width / G.vw, d3 = this.cam3D() && typeof D3.w2s === 'function';
    const range = (P.W && P.W.range) || 200;
    let best = null, bd = (34 * this.tk) ** 2;
    for (const e of G.ents) {
      if (!this.targetOK(P,e,range)) continue;
      const q = d3 ? D3.w2s(e.x, e.y, 11 + (typeof G.floorZ === 'function' ? G.floorZ(e.x, e.y) : 0)) : [e.x - G.cam.ox, e.y - 8 - G.cam.oy];
      const dd = (r.left + q[0] * k - x) ** 2 + (r.top + q[1] * k - y) ** 2;
      if (dd < bd) { bd = dd; best = e; }
    }
    if (!best) return false;
    this.cycle = 0; P.tapLock = { e: best, t: G.t };
    if (!this.aimOn) { this.aimOn = true; this.act.aim = true; this.tap.aim = true; }
    if (navigator.vibrate) try { navigator.vibrate(10); } catch (x) {}
    return true;
  },
  press(a) {
    if (navigator.vibrate) try { navigator.vibrate(6); } catch (x) {}
    if (a === 'aim') {
      if (!this.canAim(G.player)) return;
      this.aimAgain = this.aimOn;
      this.aimHold = true; this.aimT = performance.now();
      if (!this.aimOn) {
        this.aimOn = this.act.aim = this.tap.aim = true;
        this.searchT = 0; this.lockDir = null;
      }
      return;
    }
    if (a === 'wheel') { this.wheelToggle(); return; }
    this.act[a] = true; this.tap[a] = true;
  },
  release(a) {
    if (a === 'aim') {
      this.checkAimHold();
      if (this.aimHold && this.aimAgain) this.cycle++;
      this.aimHold = this.aimAgain = false;
      return;
    }
    if (a === 'wheel') return;
    this.act[a] = false;
  },
  /* düğmeler gizlenince bütün basışları bırak */
  reset() {
    this.act = Object.create(null); this.tap = Object.create(null);
    this.ax.fill(0);
    this.ptr.clear(); this.stick = null; this.look = null;
    if (this.aimOn || this.aimHold) this.clearAim();
    if (this.el) { this.el.querySelectorAll('[data-tb].on').forEach(n => n.classList.remove('on')); this.drawStick(); }
  },
  drawStick() {
    const s = this.stick, E = this.stickEl;
    if (!E) return;
    if (!s) { E.classList.add('ghost'); E.style.transform = ''; this.knobEl.style.transform = ''; E.classList.remove('run'); return; }
    const R = this.R(), dx = s.x - s.x0, dy = s.y - s.y0, d = Math.hypot(dx, dy), k = d > R ? R / d : 1;
    E.classList.remove('ghost');
    E.style.transform = `translate(${(s.x0).toFixed(1)}px, ${(s.y0).toFixed(1)}px)`;
    this.knobEl.style.transform = `translate(${(dx * k).toFixed(1)}px, ${(dy * k).toFixed(1)}px)`;
    E.classList.toggle('run', d > R * (this.act.sprint ? 1.06 : 1.18));
  },

  /* ---- silah çarkı ---- */
  wheelToggle() {
    this.tap.wheel = true;
    // çark fareyle seçer: işaretçi ortada başlar (son dokunuşun yeri bir dilimi seçmesin)
    Input.mouse.x = innerWidth / 2; Input.mouse.y = innerHeight / 2;
  },
  wheelTap(e) {
    if (!this.on || !G.wheelOpen) return;
    e.preventDefault();
    const tab = e.target.closest ? e.target.closest('.wh-tabs span') : null;
    if (tab) {
      const i = +tab.dataset.page;
      Input.mouse.x = innerWidth / 2; Input.mouse.y = innerHeight / 2;
      if (i >= 0 && i !== UI.wheelPage) { UI.wheelPage = i; Audio_.ui('move'); UI.renderWheel(); }
      return;
    }
    const sc = UI.wheelScale || 1, dx = e.clientX - innerWidth / 2, dy = e.clientY - innerHeight / 2, d = Math.hypot(dx, dy);
    if (d < 92 * sc) { if (UI.wheelPage !== 0) this.wheelUseReq = true; else this.tap.wheel = true; return; }
    if (d > 252 * sc) { this.tap.wheel = true; return; }
    const N = UI.wheelSlots(UI.wheelPage).length, i = ((Math.round(((Math.atan2(dy, dx) + Math.PI / 2) / TAU) * N) % N) + N) % N;
    if (UI.wheelSelP && i === UI.wheelSelP[UI.wheelPage]) this.wheelCyc = 1;   // seçili dilim: aynı türde sıradaki
    Input.mouse.x = e.clientX; Input.mouse.y = e.clientY;
  },
  takeWheelUse() { const u = this.wheelUseReq; this.wheelUseReq = false; return u; },

  /* ---- her kare (Input.poll başında) ---- */
  frame() {
    if (!this.avail) return;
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
    if (vis !== this.vis) { this.vis = vis; this.el.classList.toggle('hidden', !vis); if (!vis) this.reset(); }
    if (!vis) { this.ax.fill(0); return; }
    if (this.aimOn && !this.canAim(G.player)) this.clearAim();
    this.checkAimHold();
    // sol çubuk: yön ve itiş; halkanın dışında koşu
    const s = this.stick, R = this.R();
    if (s) {
      const dx = s.x - s.x0, dy = s.y - s.y0, d = Math.hypot(dx, dy), m = clamp((d / R - .09) / .91, 0, 1);
      this.ax[0] = d ? (dx / d) * m : 0; this.ax[1] = d ? (dy / d) * m : 0;
      this.act.sprint = d > R * (this.act.sprint ? 1.06 : 1.18);
    } else { this.ax[0] = this.ax[1] = 0; this.act.sprint = false; }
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
    const locked = this.aimOn && !!P.lockTarget;
    st('aim', 'locked', locked);
    const caption = locked ? (I18N.lang === 'en' ? 'Next' : 'Değiştir') : B.aim.def.n;
    if (this.aimCaption !== caption) {
      this.aimCaption = caption;
      B.aim.lb.textContent = caption;
      B.aim.el.setAttribute('aria-label',caption);
    }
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
    if (this._focus !== this.aimOn) {
      this._focus = this.aimOn;
      this.el.classList.toggle('aim-mode',this.aimOn);
    }
    if (!(now < this._rowT)) { this._rowT = now + 250; this.ctxRow(P, ride); }
    // silah düğmesi elindeki silahın simgesini taşır
    const held = P.heldTool || P.weapon;
    if (this._wpn !== held) {
      this._wpn = held;
      const s = P.heldTool ? Icons.item(held, 'ic tg') : Icons.weapon(held, 'ic wpn tg');
      B.wheel.ic.innerHTML = s || Icons.glyph('gun', '#f3e6c8', 'ic tg');
    }
    this.ctxLabel('interact', 'e', H.e); this.ctxLabel('work', 'w', H.w);
    this.ctxLabel('camp', 'c', this._home === 1 ? Tr('Evi Düzenle') : this._home === 2 ? Tr('Evi Tasarla') : '');   // kendi evinin içinde ya da önünde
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
