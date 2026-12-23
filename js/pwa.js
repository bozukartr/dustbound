'use strict';
/* ==========================================================
   FRONTIER'S END — web güncellemesi (sw.js'in sayfa tarafı)
   Yeni sürüm arka planda bütün olarak iner; hazır olunca ana menüde "Yeni sürüm hazır" düğmesi belirir. Dokunulmazsa
   sonraki açılışta kendiliğinden geçilir. Oyun sırasında hiçbir şey değişmez.
   Masaüstünde ve yerel sunucuda (geliştirme, testler) çalışmaz; testler window.__testSw ile açar.
   ========================================================== */
const Pwa = {
  ready: false, _t: 0,
  init() {
    if (Platform.desktop || !('serviceWorker' in navigator) || !window.isSecureContext) return;
    if (/^(localhost|127\.|\[::1\])/.test(location.hostname) && !window.__testSw) return;
    if (window.DEMO) return;   // demo paketleri (demo/demo.js) kendi sayfalarında yayınlanır
    const S = navigator.serviceWorker;
    S.addEventListener('message', (e) => { if (e.data && e.data.fe) this.on(e.data.fe); });
    S.register('sw.js', { updateViaCache: 'none' }).then(() => S.ready).then(() => {
      // açılışın indirmeleriyle yarışmasın
      setTimeout(() => this.check(), window.__testSw ? 0 : 4000);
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
    const f = document.getElementById('mm-foot'); if (!f || !this.ready || document.getElementById('mm-new')) return;
    const b = document.createElement('button'); b.type = 'button'; b.id = 'mm-new'; b.className = 'mm-new';
    b.innerHTML = `<b>${Tr('Yeni sürüm hazır')}</b><span>${Tr('Yenile')}</span>`;
    b.onclick = (e) => { e.stopPropagation(); location.reload(); };
    f.appendChild(b);
  },
};
