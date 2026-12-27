'use strict';
/* ==========================================================
   FRONTIER'S END — başlatıcı
   ========================================================== */
window.addEventListener('load', () => {
  const boot=window.FrontierBoot;
  if (boot?.failed) return;
  // The two non-blocking stylesheets are now downloaded. Activate before
  // reading layout or creating the game canvas.
  for (const sheet of document.querySelectorAll('link[data-fe-style]')) sheet.media='all';
  const reveal=()=>{
    if (boot) boot.reveal();
    else document.getElementById('fe-boot')?.remove();
  };
  I18N.setLang(I18N.detect());
  boot?.prepare(I18N.lang);
  Input.init();
  UI.init();
  Touch.init();   // telefon ve tablet: dokunmatik düğmeler (ilk dokunuşta belirir)
  G.resetState();
  G.init();
  Pwa.shell();  // telefon: ana ekrana ekleme, ekranın sönmemesi
  Pwa.init();   // web: güncellemeler bütün olarak iner (js/pwa.js, sw.js)
  SaveKeep.boot();   // kayıtların yedeği ve onarımı (js/savekeep.js)
  Audio_.prewarm();   // ses bağlamı şimdi kurulur: ilk tuşta menü takılmasın
  // her açılışta önce açılış videosu (video/intro.mp4), sonra ana menü
  // ana ekrandaki simgeye basılı tutunca çıkan "Devam Et" (?devam): video ve menü geçilir, son kayıt açılır
  const go = /[?&]devam\b/.test(location.search) && !!G.saveInfo();
  if (go) { UI.showMainMenu(); reveal(); const h = document.querySelector('.mm-item[data-id="cont"]'); if (h) h.click(); }
  else Intro.play(() => {
    UI.showMainMenu();
    reveal();
  },reveal);
  // F11: tam ekran (tarayıcıda ve masaüstünde)
  window.addEventListener('keydown', (e) => { if (e.code === 'F11') { e.preventDefault(); G.setFullscreenPref(!Platform.isFullscreen()); } });
  Platform.watchFullscreen(() => !!G.settings.fullscreen);
  Platform.watchKeyboard();
  // pencere odağı kaybedince (Alt+Tab, Steam arayüzü) oyunu duraklat
  window.addEventListener('blur', () => { if (G.state === 'play' && !UI.isModal()) UI.openPause(); });
  // masaüstü: kayıtlar beklemeden yazılır (Platform.setLater); yazılamazsa oyuncu haberdar olsun
  Platform.onStoreError = (key, msg) => { try { UI.feed(Tr('Kayıt başarısız: ') + msg, 'warn'); } catch (e) {} };
  // masaüstü: pencere kapatılırken oyunu kaydet
  if (Platform.native && Platform.native.onClosing) Platform.native.onClosing(() => {
    try { if (G.state === 'play') { G.saveGame(true); G.flushThumb(); } } catch (e) {}
    Platform.quit();
  });
  // tarayıcı sekmesi kapanırken ya da arka plana geçerken kaldığın yeri kaydet
  const quickSave = () => { try { if (G.state === 'play' && G.player) { G.saveGame(true); G.flushThumb(); } } catch (e) {} };
  window.addEventListener('pagehide', quickSave);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState !== 'hidden') { G.mapBack = true; setTimeout(() => { if (G.world && G.state === 'play') G.world.mapAlive(); }, 600); return; }   // arka planda silinen harita resmi yeniden kurulur
    quickSave(); if (Touch.avail && G.state === 'play' && !UI.isModal() && !Film.on && !G.cine) UI.openPause(); });   // iPhone arka plana geçerken 'blur' vermeyebilir
  // ilk kullanıcı etkileşiminde ses bağlamını aç. Dokunmatikte tarayıcı sesi ancak parmak kalkınca (pointerup, touchend)
  // açtırır; dokunuşun başı (pointerdown) yetmez
  // İlk açılıştan sonra da dokunuş sonunda kesilen sesi ve engellenen parçayı yeniden dene.
  window.addEventListener('touchend', () => Audio_.unlock(), { capture: true, passive: true });
  const EV = ['keydown', 'pointerdown', 'pointerup', 'click'];
  const unlock = () => { Audio_.unlock(); if (Audio_.ctx && Audio_.ctx.state === 'running') for (const k of EV) window.removeEventListener(k, unlock, true); };
  for (const k of EV) window.addEventListener(k, unlock, true);
});
