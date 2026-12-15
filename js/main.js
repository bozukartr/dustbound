'use strict';
/* ==========================================================
   FRONTIER'S END — başlatıcı
   ========================================================== */
window.addEventListener('load', () => {
  I18N.setLang(I18N.detect());
  Input.init();
  UI.init();
  Touch.init();   // telefon ve tablet: dokunmatik düğmeler (ilk dokunuşta belirir)
  G.resetState();
  G.init();
  Audio_.prewarm();   // ses bağlamı şimdi kurulur: ilk tuşta menü takılmasın
  // her açılışta önce açılış videosu (video/intro.mp4), sonra ana menü
  Intro.play(() => UI.showMainMenu());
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
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') quickSave(); });
  // ilk kullanıcı etkileşiminde ses bağlamını aç. Dokunmatikte tarayıcı sesi ancak parmak kalkınca (pointerup, touchend)
  // açtırır; dokunuşun başı (pointerdown) yetmez
  const EV = ['pointerdown', 'pointerup', 'touchend', 'click'];
  const unlock = () => { Audio_.unlock(); if (Audio_.ctx && Audio_.ctx.state === 'running') for (const k of EV) window.removeEventListener(k, unlock, true); };
  for (const k of EV) window.addEventListener(k, unlock, true);
});
