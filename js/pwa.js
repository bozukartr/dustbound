'use strict';
/* ==========================================================
   FRONTIER'S END — web güncellemesi (sw.js'in sayfa tarafı)
   Yeni sürüm arka planda bütün olarak iner; hazır olunca ana menüde "Yeni sürüm hazır" düğmesi belirir. Dokunulmazsa
   sonraki açılışta kendiliğinden geçilir. Oyun sırasında hiçbir şey değişmez.
   Masaüstünde ve yerel sunucuda (geliştirme, testler) çalışmaz; testler window.__testSw ile açar.

   Telefon kabuğu (shell): ana ekrana ekleme daveti (menünün alt satırında; iPhone'da yolu anlatılır), film ve oyun sırasında ekranın
   sönmemesi, uygulama olarak açıldıysa müzik ve efektlerin arka planda inip internetsiz de duyulması.
   ========================================================== */
const Pwa = {
  ready: false, _t: 0, ask: null, app: false, lock: null,
  /* sayfa açılınca bir kez (main.js) */
  shell() {
    if (Platform.desktop || window.DEMO) return;
    const mm = (q) => { try { return matchMedia(q).matches; } catch (e) { return false; } };
    this.app = navigator.standalone === true || mm('(display-mode: standalone)') || (mm('(display-mode: fullscreen)') && !document.fullscreenElement);
    const ua = navigator.userAgent; this.ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && (navigator.maxTouchPoints || 0) > 1);
    window.addEventListener('appinstalled', () => { this.ask = null; this.installed = true; const b = document.getElementById('mm-app'); if (b) b.remove(); });
    if (navigator.wakeLock) { setInterval(() => this.awake(), 4000); document.addEventListener('visibilitychange', () => this.awake()); }
  },
  /* Ekran sönmesin: film oynarken ve oyunda dokunuş gelmese de (iki dakikalık açılış filmi, ata binip uzun yol). Pencere açık
     bırakılıp telefon elden bırakılırsa bir dakika sonra telefon kendi hâline döner */
  awake() {
    const on = document.visibilityState === 'visible' && Touch.avail && (Film.on || (G.state === 'play' && (!UI.isModal() || performance.now() - (Touch.menuT || 0) < 60e3)));
    if (on && !this.lock && !this._lk) { this._lk = true; navigator.wakeLock.request('screen').then((l) => { this.lock = l; l.addEventListener('release', () => { this.lock = null; }); }).catch(() => {}).finally(() => { this._lk = false; }); }
    else if (!on && this.lock) this.lock.release().catch(() => {});
  },
  /* ana ekrana ekleme: tarayıcının kendi penceresi; iPhone'da böyle bir pencere yoktur, yolu anlatılır */
  canAdd() { return !this.app && !this.installed && (!!this.ask || (this.ios && !!Touch.avail)); },
  add() {
    if (this.ask) { const a = this.ask; this.ask = null; a.prompt(); Promise.resolve(a.userChoice).then((r) => { if (r && r.outcome !== 'accepted') { this.ask = a; this.show(); } }).catch(() => {}); const b = document.getElementById('mm-app'); if (b) b.remove(); return; }
    UI.info(Tr('Ana Ekrana Ekle'), `<p>${Tr('Oyun telefonunda uygulama gibi açılır: tam ekran, adres çubuğu yok, internet olmadan da oynanır.')}</p><p>${Tr('1. Tarayıcının Paylaş düğmesine dokun.')}<br>${Tr('2. Ana Ekrana Ekle seçeneğini bul ve dokun.')}<br>${Tr('3. Oyunu ana ekrandaki simgesinden aç.')}</p>${G.latestSave() ? `<p class="note">${Tr('iPhone uygulamanın kayıtlarını tarayıcınınkinden ayrı tutar. Süren hayatını taşımak için: burada Kayıt Yükle ekranından Yedekler, Dosyaya Aktar; uygulamada ana menüden Kaydım Var, Dosyadan Al.')}</p>` : ''}`);
  },
  /* uygulama olarak açıldıysa: müzik ve efektler arka planda iner, internetsiz de duyulur. Veri tasarrufunda inmez, mobil ağda yalnız efektler */
  sounds() {
    const c = navigator.connection || {}; if (!this.app || c.saveData || this._ses) return; this._ses = true;
    const ext = Audio_.canOgg === false ? 'mp3' : 'ogg', L = [], m = Audio_.man || {};
    for (const k in m) for (const f of m[k].files || []) L.push('audio/sfx/' + (ext === 'mp3' ? (m[k].alt || {})[f] || f : f));
    if (c.type !== 'cellular') { L.push(Audio_.FILES.menu, Audio_.FILES.theme, ...Audio_.FILES.piano); const V = Audio_.vo.man && Audio_.vo.man[I18N.lang]; for (const id of V || []) L.push(`audio/vo/${I18N.lang}/${id}.${ext}`); }
    navigator.serviceWorker.ready.then((r) => { if (r.active) r.active.postMessage({ ses: L }); });
  },
  init() {
    if (Platform.desktop || !('serviceWorker' in navigator) || !window.isSecureContext) return;
    if (/^(localhost|127\.|\[::1\])/.test(location.hostname) && !window.__testSw) return;
    if (window.DEMO) return;   // demo paketleri (demo/demo.js) kendi sayfalarında yayınlanır
    const S = navigator.serviceWorker;
    S.addEventListener('message', (e) => { if (e.data && e.data.fe) this.on(e.data.fe); });
    S.register('sw.js', { updateViaCache: 'none' }).then(() => S.ready).then(() => {
      // açılışın indirmeleriyle yarışmasın
      setTimeout(() => this.check(), window.__testSw ? 0 : 4000);
      setTimeout(() => Audio_.voInit().then(() => this.sounds()), 25000);
      // günlerce arka planda açık kalan uygulama öne gelince
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') this.check(); });
    }).catch((e) => console.warn('servis çalışanı kurulamadı', e));
  },
  check(force) {
    const now = Date.now(); if (!force && now - this._t < 30 * 60e3) return; this._t = now;
    navigator.serviceWorker.ready.then((r) => { if (r.active) r.active.postMessage('denetle'); });
  },
  on(s) {
    this.last = s;
    if (s === 'hata' && (this._try = (this._try || 0) + 1) <= 3) setTimeout(() => this.check(true), 60e3 * this._try);   // yayın sürüyor olabilir
    if (s === 'hazir') { this.ready = true; this.show(); }
  },
  /* Ana menünün alt satırında */
  show() {
    const f = document.getElementById('mm-foot'); if (!f) return;
    const put = (id, a, b, fn) => { if (document.getElementById(id)) return; const e = document.createElement('button'); e.type = 'button'; e.id = id; e.className = 'mm-new' + (id === 'mm-app' ? ' app' : ''); e.innerHTML = `<b>${a}</b><span>${b}</span>`; e.onclick = (v) => { v.stopPropagation(); fn(); }; f.appendChild(e); };
    if (this.ready) put('mm-new', Tr('Yeni sürüm hazır'), Tr('Yenile'), () => location.reload());
    if (this.canAdd()) put('mm-app', Tr('Uygulama olarak oyna'), Tr('Ekle'), () => this.add());
  },
};
/* davet sayfa yüklenirken gelebilir: erken dinlenir, tarayıcının kendi şeridi çıkmaz */
window.addEventListener('beforeinstallprompt', (e) => { if (Platform.desktop || window.DEMO) return; e.preventDefault(); Pwa.ask = e; Pwa.show(); });
