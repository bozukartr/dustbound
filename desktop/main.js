'use strict';
/* ==========================================================
   FRONTIER'S END — masaüstü (Electron) ana süreci

   - Oyunu app/ klasöründen (scripts/prepare.js ile kopyalanır) açar.
   - Steamworks (steamworks.js) yalnızca bu süreçte çalışır; oyun
     sayfası preload.js üzerinden dar bir köprüyle erişir.
   - Kayıtlar kullanıcı klasörüne JSON dosyası olarak yazılır
     (Windows: %APPDATA%/Frontier's End/saves). Steam Auto-Cloud bu
     klasörü eşitleyecek şekilde ayarlanır (desktop/README.md).
   ========================================================== */
const { app, BrowserWindow, dialog, ipcMain, Menu, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const GPU = require('./gpu.js');
const Crash = require('./crash.js');
// A packaged game reads exactly the same asset as the web build.
ipcMain.handle('map:read', () => fs.promises.readFile(path.join(__dirname, 'app', 'js', 'world.json'), 'utf8'));

const PKG = require('./package.json');
const DEV = process.argv.includes('--dev') || !app.isPackaged;
const APP_ID = Number(process.env.STEAM_APP_ID || PKG.steamAppId || 0);

app.setName(PKG.productName);

/* ---------------- Steam ---------------- */
let steam = null, steamworks = null;
try {
  steamworks = require('steamworks.js');
  // Paketlenmiş sürüm Steam dışından açılırsa Steam üzerinden yeniden başlat
  if (!DEV && APP_ID && APP_ID !== 480 && steamworks.restartAppIfNecessary(APP_ID)) { app.exit(0); }
  steam = steamworks.init(APP_ID || undefined);
} catch (e) {
  console.warn('[steam] kapalı:', e && e.message);
  steam = null;
}
if (steam) {
  // Steam arayüzünün (Shift+Tab) Electron penceresinde çizilebilmesi için. true: kütüphanenin 60 Hz'lik "pencereyi yeniden
  // boya" zamanlayıcısı kurulmaz. Oyun her karede zaten çizer; o zamanlayıcı ekranın yenilemesinden bağımsız ritimle
  // bütün pencereyi boyatıp kare aralıklarını düzensizleştiriyordu (144 Hz ekranda belirgin takılma)
  try { steamworks.electronEnableSteamOverlay(true); } catch (e) { console.warn('[steam] overlay:', e.message); }
}
const steamCall = (fn, fallback) => { if (!steam) return fallback; try { return fn(); } catch (e) { console.warn('[steam]', e.message); return fallback; } };

/* ---------------- Kayıt dosyaları ---------------- */
const SAVE_DIR = path.join(app.getPath('userData'), 'saves');
const DESK_CFG = path.join(app.getPath('userData'), 'desktop.json');
/* hata günlüğü (crash.js): <kullanıcı klasörü>/logs/error.log */
const log = Crash.logger(path.join(app.getPath('userData'), 'logs'), `${PKG.productName} ${PKG.version} · ${process.platform} ${process.arch} · Electron ${process.versions.electron}`);
process.on('uncaughtExceptionMonitor', (e) => log.write('ana süreç', e && e.stack || e));
app.on('child-process-gone', (e, d) => { if (d && d.reason !== 'clean-exit' && d.reason !== 'killed') log.write('yan süreç', `${d.type} ${d.reason} (${d.exitCode})`); });
app.on('will-quit', () => log.flush());
fs.mkdirSync(SAVE_DIR, { recursive: true });
const fileOf = (key) => path.join(SAVE_DIR, String(key).replace(/[^a-z0-9_.-]/gi, '_') + '.json');
/* Okunan ve yazılan değerler bellekte de tutulur: oyun her kayıtta yuva özetini yeniden okur, diske gitmeye gerek yok;
   eşzamansız yazım sürerken okuma da en son değeri görür */
const cache = new Map();
function readStore(key) {
  if (cache.has(key)) return cache.get(key);
  for (const f of [fileOf(key), fileOf(key) + '.bak']) {
    try { const s = fs.readFileSync(f, 'utf8'); if (s) { cache.set(key, s); return s; } } catch (e) {}
  }
  cache.set(key, null);   // olmayan anahtar da hatırlanır (boş yuvalar her açılışta yeniden aranmasın)
  return null;
}
/* Güvenli yazım: önce geçici dosya, sonra yeniden adlandır; bir önceki sürüm .bak olarak kalır */
let tmpSeq = 0;
async function writeFileSafe(key, value) {
  const f = fileOf(key), tmp = f + '.' + (++tmpSeq) + '.tmp';
  await fs.promises.writeFile(tmp, value, 'utf8');
  try { await fs.promises.copyFile(f, f + '.bak'); } catch (e) { if (e.code !== 'ENOENT') { try { await fs.promises.unlink(tmp); } catch (x) {} throw e; } }
  await fs.promises.rename(tmp, f);
}
/* Yazımlar anahtar başına sıraya girer ve oyunu bekletmez. Eskiden her kayıt eşzamanlı IPC ile diske yazılırdı: oyun
   kare çizmeyi bırakıp dosya yazılıp yedeklenene dek beklerdi (Windows'ta virüs taraması bunu onlarca ms uzatır; otomatik
   kayıt, hikâye adımı, uyku anında takılma). Aynı anahtara arka arkaya gelen yazımlardan yalnız sonuncusu diske gider. */
const queue = new Map();   // anahtar → bekleyen zincir
function writeStore(key, value) {
  cache.set(key, value);
  const prev = queue.get(key) || Promise.resolve(true);
  const p = prev.then(() => (cache.get(key) === value ? writeFileSafe(key, value).then(() => true) : true))
    .catch((e) => { console.error('[store]', e); return e; });
  queue.set(key, p);
  p.then(() => { if (queue.get(key) === p) queue.delete(key); });
  return p;
}
const pendingWrites = () => Promise.all([...queue.values()]);
async function removeStore(key) {
  cache.delete(key);
  await (queue.get(key) || null);
  for (const f of [fileOf(key), fileOf(key) + '.bak']) { try { fs.unlinkSync(f); } catch (e) {} }
}

let deskCfg = { fullscreen: true };
try { Object.assign(deskCfg, JSON.parse(fs.readFileSync(DESK_CFG, 'utf8'))); } catch (e) {}
const saveDeskCfg = () => { try { fs.writeFileSync(DESK_CFG, JSON.stringify(deskCfg)); } catch (e) {} };

/* ---------------- Ekran kartı (desktop/gpu.js) ----------------
   Tercih GPU süreci açılmadan uygulanmalı: anahtarlar ve ortam değişkenleri burada, hazır olmadan önce. */
const GPU_CARDS = process.platform === 'linux' ? GPU.linuxCards() : [];
const GPU_PLAN = GPU.launchPlan(deskCfg.gpu, process.platform, { cards: GPU_CARDS, nvidiaDriver: process.platform === 'linux' && GPU.nvidiaDriver(), envBad: deskCfg.gpuEnvBad });
for (const s of GPU_PLAN.switches) app.commandLine.appendSwitch(s);
Object.assign(process.env, GPU_PLAN.env);
/* Akıcılık:
   - V8'in genç nesil alanı büyür (yarı alan en çok 64 MB): oyun her karede kısa ömürlü nesneler üretir; küçük alan sık küçük
     toplamalar ve kısa sürede eskiyip ana alana taşınan çöp demek, o da ara ara 10-50 ms'lik büyük toplama (kare takılması)
   - Windows'ta pencerenin "örtülü" hesabı kapanır: üstte saydam katman (Discord, Xbox Game Bar, kayıt programı) varken
     Chromium pencereyi örtülü sayıp çizimi kısabiliyordu */
app.commandLine.appendSwitch('js-flags', '--max-semi-space-size=64');
if (process.platform === 'win32') app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion');
let gpuInfoP = null;
function gpuInfo() {
  if (!gpuInfoP) gpuInfoP = app.getGPUInfo('complete').catch(() => null).then((info) => {
    // Linux'ta güçlü kart denemesi WebGL'i açamadıysa (yazılım çizimi) bir dahaki açılışta değişkenler verilmez
    const webgl = String((app.getGPUFeatureStatus() || {}).webgl || '');
    if (Object.keys(GPU_PLAN.env).length && !/^enabled/.test(webgl)) { deskCfg.gpuEnvBad = true; saveDeskCfg(); }
    return Object.assign(GPU.summarize(info, GPU_CARDS), { webgl });
  });
  return gpuInfoP;
}

/* ---------------- Pencere ---------------- */
/* macOS'ta Cmd+Q, Cmd+H, kopyala ve yapıştır menü çubuğundan çalışır: menü boş olursa oyun klavyeyle kapatılamaz, kayıt kodu
   yapıştırılamaz. Cmd+W ve Cmd+R yok: W ile yürürken Cmd'ye basılırsa oyun kapanmasın, sayfa yenilenmesin */
function macMenu() {
  const tr = /^tr/i.test(app.getLocale()), L = (a, b) => (tr ? a : b), I = (role, a, b, o) => Object.assign({ role, label: L(a, b) }, o), sep = { type: 'separator' };
  return Menu.buildFromTemplate([
    { label: PKG.productName, submenu: [I('about', "Frontier's End Hakkında", "About Frontier's End"), sep, I('hide', "Frontier's End'i Gizle", "Hide Frontier's End"), I('hideOthers', 'Diğerlerini Gizle', 'Hide Others'), I('unhide', 'Tümünü Göster', 'Show All'), sep, I('quit', "Frontier's End'den Çık", "Quit Frontier's End")] },
    { label: L('Düzen', 'Edit'), submenu: [I('undo', 'Geri Al', 'Undo'), I('redo', 'Yinele', 'Redo'), sep, I('cut', 'Kes', 'Cut'), I('copy', 'Kopyala', 'Copy'), I('paste', 'Yapıştır', 'Paste'), I('selectAll', 'Tümünü Seç', 'Select All')] },
    { label: L('Pencere', 'Window'), submenu: [I('minimize', 'Simge Durumuna Küçült', 'Minimize'), I('togglefullscreen', 'Tam Ekran', 'Full Screen')] },
  ]);
}
let win = null, allowClose = false;
function createWindow() {
  win = new BrowserWindow({
    width: 1280, height: 720, minWidth: 960, minHeight: 540,
    fullscreen: !!deskCfg.fullscreen,
    backgroundColor: '#0b0806',
    title: PKG.productName,
    icon: path.join(__dirname, 'build', 'icon.png'),
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false,
      autoplayPolicy: 'no-user-gesture-required',   // açılış videosu sesli başlasın
      devTools: DEV,
      additionalArguments: ['--fe-gpu=' + GPU_PLAN.pref],   // bu açılışta uygulanan ekran kartı tercihi (preload.js)
    },
  });
  Menu.setApplicationMenu(process.platform === 'darwin' ? macMenu() : null);
  win.once('ready-to-show', () => { win.show(); gpuInfo(); });
  Crash.attach({ app, win, log, dialog, closing: () => allowClose });
  win.loadFile(path.join(__dirname, 'app', 'index.html'));
  // dış bağlantılar sistem tarayıcısında açılsın, oyun sayfası başka yere gitmesin
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  if (DEV) win.webContents.on('before-input-event', (e, input) => { if (input.type === 'keyDown' && input.key === 'F12') win.webContents.toggleDevTools(); });
  win.on('enter-full-screen', () => { deskCfg.fullscreen = true; saveDeskCfg(); });
  win.on('leave-full-screen', () => { deskCfg.fullscreen = false; saveDeskCfg(); });
  // Kapatılırken oyuna kaydetme fırsatı ver; oyun hazır değilse ya da cevap vermezse yine kapan
  win.on('close', (e) => {
    if (allowClose) return;
    e.preventDefault();
    allowClose = true;
    try { win.webContents.send('app:closing'); } catch (err) { app.quit(); }
    setTimeout(() => app.quit(), 1500);
  });
  win.on('closed', () => { win = null; });
}

/* ---------------- Köprü (preload.js) ---------------- */
ipcMain.on('store:get', (e, key) => { e.returnValue = readStore(key); });
// eşzamanlı yazım (ayarlar): oyun yazım bitene dek bekler, sonuç döner
ipcMain.on('store:set', async (e, key, value) => { const r = await writeStore(key, value); e.returnValue = r === true; });
// eşzamansız yazım (kayıtlar): oyun beklemez; yazılamazsa oyuna haber verilir ("Kayıt başarısız")
ipcMain.on('store:setAsync', (e, key, value) => {
  const sender = e.sender;
  writeStore(key, value).then((r) => { if (r !== true && !sender.isDestroyed()) sender.send('store:error', key, String((r && r.message) || r)); });
});
ipcMain.on('store:remove', async (e, key) => { await removeStore(key); e.returnValue = true; });
ipcMain.on('steam:info', (e) => {
  e.returnValue = steam ? {
    enabled: true,
    appId: steamCall(() => steam.utils.getAppId(), APP_ID),
    lang: steamCall(() => steam.apps.currentGameLanguage(), null),
    deck: steamCall(() => steam.utils.isSteamRunningOnSteamDeck(), false),
    name: steamCall(() => steam.localplayer.getName(), ''),
  } : { enabled: false };
});
ipcMain.on('steam:achievement', (e, api) => { steamCall(() => { if (!steam.achievement.isActivated(api)) steam.achievement.activate(api); }); });
ipcMain.on('steam:presence', (e, key, value) => { steamCall(() => steam.localplayer.setRichPresence(key, value || null)); });
// Steam Deck / Big Picture: yazı kutusu odaklanınca yüzen ekran klavyesi (kutu alanı pencere pikselleriyle)
ipcMain.on('steam:keyboard', (e, x, y, w, h) => {
  steamCall(() => { const p = steam.utils.showFloatingGamepadTextInput(0, x, y, w, h); if (p && p.catch) p.catch(err => console.warn('[steam] klavye:', err.message)); });
});
ipcMain.on('win:isFullscreen', (e) => { e.returnValue = !!(win && win.isFullScreen()); });
ipcMain.on('win:fullscreen', (e, on) => { if (win) win.setFullScreen(!!on); });
ipcMain.on('app:quit', () => { allowClose = true; app.quit(); });
ipcMain.on('app:relaunch', () => { allowClose = true; app.relaunch(); app.quit(); });
// ekran kartı: bulunan kartlar ve bu açılışın tercihi; seçim desktop.json'a yazılır, yeniden başlatınca geçerli olur
ipcMain.handle('gpu:info', async () => {
  const info = await gpuInfo();
  return Object.assign({ launch: GPU_PLAN.pref, saved: GPU.prefOf(deskCfg.gpu), platform: process.platform, env: Object.keys(GPU_PLAN.env), envBad: !!deskCfg.gpuEnvBad }, info);
});
ipcMain.on('gpu:set', (e, pref) => {
  const p = GPU.prefOf(pref);
  if (p === GPU.prefOf(deskCfg.gpu)) return;
  deskCfg.gpu = p; delete deskCfg.gpuEnvBad;   // yeni seçimde Linux denemesine yeniden izin
  saveDeskCfg();
});

/* ---------------- Yaşam döngüsü ---------------- */
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(createWindow);
  app.on('window-all-closed', () => app.quit());
  // çıkışta (pencere kapanırken yapılan son kayıt dahil) sıradaki yazımlar bitirilir; en çok 8 sn beklenir. Beklerken gelen
  // başka çıkış istekleri (pencerenin 1,5 sn'lik yedek kapanışı) de bekletilir
  let quitWait = null;
  app.on('before-quit', (e) => {
    if (quitWait === 'done' || !queue.size) return;
    e.preventDefault();
    if (quitWait) return;
    quitWait = Promise.race([pendingWrites(), new Promise(r => setTimeout(r, 8000))]).finally(() => { quitWait = 'done'; app.quit(); });
  });
}
