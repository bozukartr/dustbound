'use strict';
/* ==========================================================
   FRONTIER'S END — oyun çekirdeği: durum, döngü, render, kayıt
   ========================================================== */

const SET_KEY = 'frontiersend_settings_v1';
/* Kayıt yuvaları: her yuva ayrı bir hayat; içinde bir otomatik, bir manuel kayıt.
   Yuva bilgileri (ad, yaş, yer, küçük ekran görüntüsü) ayrı bir anahtarda tutulur ki menü büyük kayıtları okumadan listelesin. */
const SLOTS = 3;
/* Kayıt biçimi: 5, 3072 karoluk dünyanın kaydıdır. Daha eski kayıtlar açılmaz; yuvaları boş sayılır ve yeni bir hayat
   üstlerine yazılır. */
const SAVE_V = 5;
/* Arayüz (HUD) boyutu seçenekleri; ayarda dizin tutulur */
const HUD_SCALES = [0.8, 0.9, 1, 1.1, 1.25, 1.4];
const SLOT_META = 'frontiersend_slots_v1';
/* yuvarlanan çalı: saniyedeki doğma olasılığı (sakin hava, kum fırtınası) ve üstünde yuvarlanabildiği zeminler */
const TUMBLE = { RATE: 1 / 60, STORM: 1 / 20, ON: new Set(['DESERT', 'SAND', 'ROAD', 'REDROCK', 'ROCK']) };
const slotKey = (n, kind) => `frontiersend_slot${n}_${kind}`;
/* Eski adla (Dustbound) tarayıcıda yapılmış ayarları yeni anahtara taşı */
if (!Platform.desktop) try {
  const v = localStorage.getItem('dustbound_settings_v1');
  if (v !== null && localStorage.getItem(SET_KEY) === null) localStorage.setItem(SET_KEY, v);
} catch (e) {}

const G = {
  state: 'boot',
  world: null, player: null, horse: null, ents: [], projs: [], trains: [],
  parts: new Particles(),
  t: 0, timeScale: 1, uiBlocksMove: false, wheelOpen: false,
  fx: { flash: 0, shake: 0, muzzle: 0, boom: 0, lightning: 0 },
  cam: { x: 0, y: 0, ox: 0, oy: 0, sx(x) { return x - G.cam.ox; }, sy(y) { return y - G.cam.oy; } },
  scale: 3, vw: 640, vh: 360,
  settings: { awareMarks: true, imarks: true, master: 0.7, music: 0.4, sfx: 0.7, amb: 0.5, voice: 0.85, taleVoice: true, mixV: 2, zoom: 0, fps: false, shake: true, aimAssist: 2, aimSens: 1, d3Sens: 0.5, tone: 0, lang: null, padGlyphs: 0, guideNew: true, hudScale: 2, meters: 0, mapHide: [], tkSens: 0.5, tkSize: 2, tkOp: 1, tkLeft: false, tkFix: false, tkAuto: true, tkBuzz: true, tkPos: null, gfx: 2, gfxAuto: true, gfxV: 1, smooth: 1, gpu: 0,
    // grafik (Ayarlar → Grafik): çizim hep 3B,
    // hazır seviye Yüksek, kare hızı sınırsız, parlaklık normal (js/fx.js GFX)
    gfxPreset: 2, fpsCap: 0, bright: 2, ...GFX_PRESETS[2] },
  timers: { spawn: 0, disc: 0.07, ach: 0.31, fire: 0.13, amb: 0.02, gps: 0.19, hud: 0, radar: 0, dev: 0.23, leg: 0.41, stk: 0.67 },   // saniyelik işler aynı kareye düşmesin
  coldness: 0, hotness: 0, feltTemp: 20, nearFire: false, heatLoad: 0, coldLoad: 0,

  resetState() {
    this._soon = [];
    this.wheelOpen = this.wheelHold = false; this.wheelStart = null;
    this._saveMore = null; this._saveLost = null; this.loadNote = null;   // yüklenen kaydın tanınmayan ve açılamayan bölümleri
    this.ents = []; this.projs = []; this.trains = []; this.parts = new Particles();
    this.life = null; this._fin = null; this.clock = 8 * 60; this.pace = 'normal'; this.cal = null; this.difficulty = 'story';
    this.weather = { type: 'clear', t: 180, i: 0, cloud: 0, fogI: 0 };
    this.law = { level: 0, bounty: 0, lastX: 0, lastY: 0, unseen: 0, spawnT: 0, radius: 0, maskBounty: 0, masked: false, desc: null, v2: 1 }; this.lawLoc = null;
    this.reports = []; this.nomads = null; this.truce = null; this.truceUsed = 0; this.truceArm = false;
    this.talks = []; this.townNews = {}; this.teaseT = 0;
    this.honor = 0; this.bank = 0; this.scars = 0;
    this.stats = { animals: 0, bears: 0, discoveries: 0, towns: 0, rideMiles: 0, walkMiles: 0, eaten: 0, herbs: 0, fish: 0, longKills: 0, bandits: 0, kills: 0, maxCash: 0, earned: 0, shifts: 0, helped: 0, maxBounty: 0, maxHonor: 0, minHonor: 0, properties: 0, married: 0, children: 0, bjWins: 0, armWins: 0, pokerWins: 0, locksPicked: 0, homesBuilt: 0, hoursDesert: 0, hoursCold: 0, nuggets: 0, collectibles: 0, tamed: 0, camps: 0, treasures: 0, trainRides: 0, deadeyes: 0, age: START_AGE };
    this.skills = {}; for (const k in SKILLS) this.skills[k] = { lv: 1, xp: 0 };
    this.achieved = {}; this.opened = {};   // ilerledikçe açılanlar (js/unlocks.js)
    this.visited = new Set(); this.discovered = new Set(); this.rumored = new Set();
    this.props = []; this.family = { spouse: null, children: [] }; this.romances = {}; this.stable = [];
    this.memorials = []; this.cemeteries = []; this.dueRecords = []; this.visitDue = new Set(); this.oddities = new Map(); this.antics = {};
    this.campCleared = {}; this.chestsOpened = {}; this.graves = {}; this.dailyTalk = {}; this.robbed = {}; this.lostItems = []; this.events = [];
    this.dynCamps = []; this.campsGone = {}; this.dynCampSeq = 0;   // haydutların ele geçirdiği eski kamplar, toplanan haydut kampları
    this.fab = null; this._fabB = null; this.treasure = null; this.activeBounty = null; this.bounties = null; this.stash = {}; this.resMem = {}; this.fieldNotes = {}; this.ruinNotes = {}; this.heir = null; this._heirNpc = null; this._heirClub = null; this.settlement = null; this.kin = this.kinNew(false); this._cerS = null; this._cerR = null; this._fairS = this._fairF = this._race = null; this.raceSay(); this._fireS = null; this.tfire = this.fireNew(); this._mayS = null; this._mayF = null; this._mayB = null; this.may = this.mayNew(); this.rum = []; this.jail = this.jailNew(); this._jailR = null; this.ncr = this.ncNew(); this._ncS = null; this._wlC = null; this.cmp = {}; this.fav = this.favNew(); this._favE = this._favH = null; this._favW = 0; this._krC = null; this._feltOk = false; this.fireHeat = 0; this.heatLoad = 0; this.coldLoad = 0; this.debugUsed = false;
    if (typeof Bubbles !== 'undefined') Bubbles.clear();
    if (typeof AwareMarks !== 'undefined') AwareMarks.clear();
    if (typeof InteractMarks !== 'undefined') InteractMarks.clear();
    this.woodlots = new Map(); this.treeFall = null; this.rem = []; this._vult = []; this.blzNew();
    this.waypoint = null; this.gps = null; if (typeof Nav !== 'undefined') Nav.clear(); this.skiff = null; this.fishing = null; this.camp = null; this.horse = null; this.hideout = null; this.pins = [];
    this.biz = []; this.lotsOwned = []; this.myWagon = null; this.myCar = null; this._fill = null; this.haulers = []; this.raids = [];
    this.firm = this.firmInit(); this.heist = null; this.counter = null; this._band = null; this.gBuy = null; this._gt = null; this._bizC = undefined; this._bd = undefined; this._bizIn = null;   // şirket ve dükkânlar (js/bizcore.js, js/bizfirm.js)
    this.playtime = 0; this.autoT = 0; this.posse = null; this.pokerTables = {}; this.homes = []; this.homeSeq = 0; this.hsale = null; this.homePreview = null; this.hitStopT = 0; Juice.reset();
    this.dmgLog = []; this.deathInfo = null;   // ölüm ekranının son anlar dökümü
    this.upB = null; this.hotelRent = this.bathRent = this.bath = this.stairGlow = null;   // otelin üst katı (oyuncu oradaysa), kiralık oda
    this.estate = null; this.club = null; this.carriage = null; this.coach = null; this._serv = null; this._manB = null; this._estIn = null;   // malikane, kulüp, özel fayton
    this.dev = null; this._devF = null; this._devCamps = null; this._devB = null; this._bq = null;   // kasabaların gelişimi (js/develop.js, js/devworld.js)
    this.tycoon = null; this._sec = null;   // tekelleşme (js/tycoon.js)
    this.infl = null;   // nüfuz (js/influence.js)
    this.guards = [];   // korumalar (js/guards.js)
    this.legendInit();   // efsaneler, terzi siparişleri, heybe ve eyer (js/legends.js)
    if (this.binoc) this.binocOff();
    if (this.homeEdit) this.homeEditEnd(true);   // evi düzenleme kipi (js/homestead.js)
    this.reveal = new Uint8Array(FW * FW);
    if (!this.fogCanvas || this.fogCanvas.width !== FW) { this.fogCanvas = makeCanvas(FW, FW); this.fogCtx = this.fogCanvas.getContext('2d'); this.fogEdge = makeCanvas(FW, FW); this.fogEdgeCtx = this.fogEdge.getContext('2d'); }
    this.travelT = 10; this.eventT = 70; this.evLast = []; this.said = {};
    this.amb = { birds: [], tumbles: [], flies: [] };
    this.curTown = null; this.curRegion = null; this.hints = {};
    this.tale = null; this.tk = null; this.cine = false;
    FX.reset();
  },

  init() {
    this.canvas = $('#game');
    this.alphaCv = this.isMobile();   // telefonda 3B görüntünün üstünde saydam katman (js/view3d.js present)
    this.ctx = this.canvas.getContext('2d', { alpha: this.alphaCv });
    this.light = makeCanvas(16, 16); this.lctx = this.light.getContext('2d');
    this.over = makeCanvas(16, 16); this.octx = this.over.getContext('2d');
    // ışık sprite'ı
    this.lightSpr = makeCanvas(64, 64);
    const lc = this.lightSpr.getContext('2d');
    const g = lc.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.4, 'rgba(255,255,255,0.75)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    lc.fillStyle = g; lc.fillRect(0, 0, 64, 64);
    this.glowSpr = makeCanvas(64, 64);
    const gc = this.glowSpr.getContext('2d');
    const g2 = gc.createRadialGradient(32, 32, 0, 32, 32, 32);
    g2.addColorStop(0, 'rgba(255,190,90,0.55)'); g2.addColorStop(1, 'rgba(255,150,60,0)');
    gc.fillStyle = g2; gc.fillRect(0, 0, 64, 64);
    this.holeSpr = makeCanvas(64, 64);
    const hc = this.holeSpr.getContext('2d');
    const g3 = hc.createRadialGradient(32, 32, 10, 32, 32, 32);
    g3.addColorStop(0, 'rgba(0,0,0,0.75)'); g3.addColorStop(1, 'rgba(0,0,0,0)');
    hc.fillStyle = g3; hc.fillRect(0, 0, 64, 64);
    this.rain = []; for (let i = 0; i < 220; i++) this.rain.push({ x: Math.random(), y: Math.random(), s: rnd(0.7, 1.3) });
    FX.init();
    this.loadSettings();
    window.addEventListener('resize', () => this.resize());
    // telefonda göstergeye dokununca son dakikaların ölçümü panoya kopyalanır (js/pace.js report)
    $('#fps').addEventListener('click', () => { if (Pace.on()) try { navigator.clipboard.writeText(Pace.report()).then(() => UI.feed(Tr('Ölçüm kopyalandı.')), () => {}); } catch (e) {} });
    this.resize();
    this.last = performance.now();
    requestAnimationFrame(t => this.frame(t));
  },
  loadSettings() {
    try {
      const s = JSON.parse(Platform.get(SET_KEY));
      if (!s) this.mobileDefaults();
      if (s) {
        // eski varsayılan ses seviyeleri (fazla yüksekti) yeni varsayılanlara iner; oyuncunun kendi seçtiği değer korunur
        if (!s.mixV) { const D = { master: [0.8, 0.7], sfx: [0.8, 0.7], music: [0.5, 0.4], amb: [0.6, 0.5] }; for (const k in D) if (s[k] === D[k][0]) s[k] = D[k][1]; s.mixV = 2; }
        // 3B artık varsayılan çizim: eski varsayılanda (Melez) kalan ayar bir kez 3B'ye geçer; Klasik seçen Klasik'te kalır
        if (!s.gfxV) { if (!s.gfx) { s.gfx = 2; s.gfxAuto = true; } s.gfxV = 1; }
        Object.assign(this.settings, s);
      }
      if (!GFX.OLD) { this.settings.gfx = 2; this.settings.gfxAuto = true; }   // Klasik ya da Melez seçmiş olan da 3B'de oynar
      GFX.migrate(this.settings, s);
      this.paceMigrate(s);
    } catch (e) {}
    // masaüstünde geçerli olan, bu açılışta uygulanan ekran kartı tercihidir (desktop.json)
    if (Platform.gpuLaunch) this.settings.gpu = Platform.GPU_PREFS.indexOf(Platform.gpuLaunch);
    Input.setBinds(this.settings.binds);
    this.applySettings();
  },
  /* Telefon ve tablet (dokunmatik, ince imleç yok): ilk açılışta tam ekran, Orta grafik seviyesi (Melez yarım çözünürlük,
     düşük gölge, az ışık, bulut/hava/duman/salınım kapalı) ve 60 kare sınırı (120 Hz ekranda pil ve ısı). Kare hızı
     düşünce çizimi geçici olarak hafifletip düzelince geri veren kare temposudur (js/pace.js). */
  isMobile() {
    if (Platform.native) return false;
    try { return !!(window.matchMedia && matchMedia('(pointer: coarse)').matches && (navigator.maxTouchPoints || 0) > 0); } catch (e) { return false; }
  },
  mobileDefaults() {
    if (!this.isMobile()) return;
    const S = this.settings;
    S.fullscreen = true;
    GFX.apply(S, 1);
    S.fpsCap = 3;
    S.gfxMobile = true;
  },
  /* Eski kare hızı bekçisi telefon bir kez ısınınca grafiği Düşük'e indirip hızı kalıcı olarak 30'a sabitliyordu. O ayarlarda kalan
     telefon bir kez Orta seviyeye ve 60 kareye döner; bundan sonrası geçici kademelerle yürür (js/pace.js) */
  paceMigrate(s) {
    const S = this.settings;
    if (S.paceV) return;
    S.paceV = 1; if (!s || !this.isMobile()) return;
    if (S.gfxMobile ? S.gfxPreset === 0 || S.fpsCap === 4 : S.gfxPreset === 0 && S.fpsCap === 4) { GFX.apply(S, 1); S.fpsCap = 3; S.gfxMobile = true; }
    if (S.gfxSharp < 0) delete S.gfxSharp;
  },
  // Kalabalık sahnelerde geçici bütçe (busy: her cihazda, mobileBusy: telefonda). Kare hızı bir saniyeye yakın düşük kalınca
  // açılır, tek takılmada kip değişmez, toparlanmak için daha uzun bir pencere beklenir. Kayıtlı ayarlara dokunmaz.
  mobileBudget(ts) {
    if (this.state !== 'play' || UI.isModal() || UI.mapShown() || document.hidden) {
      this._mobileWindow = null;
      if (this.state !== 'play') this.busy = this.mobileBusy = false;
      return;
    }
    const w = this._mobileWindow;
    if (!w || ts-w.last > 400) {
      this._mobileWindow = {start:ts,last:ts,frames:0};
      return;
    }
    w.last = ts; w.frames++;
    const elapsed = ts-w.start;
    if (elapsed < (this.busy ? 3000 : 800)) return;
    const fps = 1000*w.frames/elapsed;
    const cap = Pace.on() ? Pace.goal() : GFX.FPS[this.settings.fpsCap] || 60;
    if (fps < Math.min(46,cap*.82)) this.busy = true;
    else if (fps > Math.min(54,cap*.94)) this.busy = false;
    this.mobileBusy = this.busy && Touch.on;
    this._mobileWindow = null;
  },
  /* Tam ekran tercihi: ayarlarda ve F11 ile değişir, kayıtta saklanır */
  setFullscreenPref(on) {
    this.settings.fullscreen = !!on;
    Platform.setFullscreen(!!on);
    this.saveSettings();
  },
  saveSettings() { this.storeSettings(); this.applySettings(); },
  storeSettings() {
    this.settings.binds = JSON.parse(JSON.stringify(Input.binds));
    try { Platform.setLater(SET_KEY, JSON.stringify(this.settings)); } catch (e) {}   // oyun içinde de değişir (yakınlaşma tuşu): beklemeden
  },
  /* Piksel ölçeğini ayarlara girmeden değiştir: +1 / -1, 0 = döngü (kol R3) */
  binds_zoom() { return Input.binds.pad.zoomIn != null || Input.binds.pad.zoomOut != null; },
  quickZoom(d) {
    const H = window.innerHeight, W = window.innerWidth;
    const auto = Math.max(2, Math.round(H / 270)), maxS = Math.max(2, Math.min(7, Math.floor(W / 320)));
    let s = this.scale || auto;
    if (d === 0) s = s >= maxS ? 2 : s + 1; else s = clamp(s + d, 2, maxS);
    this.settings.zoom = s === auto ? 0 : s;
    this.applySettings(); this.saveSettings();
    this.prefetch(true);
    UI.feed(Tr`Piksel Ölçeği: ${s}x${this.settings.zoom ? '' : Tr(' (otomatik)')}`);
    Audio_.ui('move');
  },
  applySettings() {
    const S = this.settings;
    if (!window.__test2D) S.gfx = 2;   // çizim yöntemi seçilmez: dünya hep 3B
    if (S.gfx !== 2 && this.player) this.player.heldTool = null;
    Object.assign(Audio_.vol, { master: S.master, music: S.music, sfx: S.sfx, amb: S.amb, voice: S.voice === undefined ? 0.85 : S.voice });
    Audio_.applyVolumes();
    $('#fps') && $('#fps').classList.toggle('hidden', !S.fps);
    if (Touch.avail) Touch.layout();   // düğme boyu, yeri, görünürlüğü (Ayarlar → Kontroller)
    // salınan bitkiler açılıp kapanınca bitkiler parçalara gömülür / çıkarılır (Ayarlar → Grafik)
    if (this._sway !== undefined && this._sway !== S.sway && this.world) this.world.refreshChunks();
    this._sway = S.sway;
    // parlaklık (Klasik: tuvalin CSS süzgecinde, Melez: son ışık geçişinde) ve köşe karartması
    document.documentElement.style.setProperty('--bri', String(GFX.BRIGHT[S.bright] || 1));
    document.body.classList.toggle('novig', !S.vignette);
    // görüntü tonu: 0 doğal (yumuşak, gerçekçi), 1 canlı (eski doygun renkler)
    document.body.classList.toggle('vivid', S.tone === 1);
    if (this._tone !== S.tone) { setTerrainTone(S.tone !== 1); if (this._tone !== undefined && this.world) this.world.refreshChunks(); }
    this._tone = S.tone;
    // ekran kartı tercihi değişti: masaüstünde açılış ayarına yazılır (yeniden başlatınca geçerli),
    // tarayıcıda Melez'in WebGL bağlamı yeni güç tercihiyle hemen yeniden kurulur
    const gp = S.gpu || 0;
    if (this._gpu !== undefined && this._gpu !== gp) {
      if (Platform.gpuLaunch) Platform.gpuSave(this.gpuPref());
      else if (typeof HY !== 'undefined') HY.reset();
      UI.gpuDet = UI.gpuDetP = null;   // kullanılan kart yeniden algılanır (yarım kalan eski algılama sayılmaz)
    }
    this._gpu = gp;
    Pace.settings();
    this.resize();
  },
  /* Ekran kartı tercihi: auto (varsa güçlü kart) | high | low */
  gpuPref() { return Platform.GPU_PREFS[this.settings.gpu] || 'auto'; },
  /* WebGL bağlamının güç tercihi: masaüstünde bu açılışın tercihi (kart süreç boyunca sabit), tarayıcıda ayar */
  gpuPower() { return (Platform.gpuLaunch || this.gpuPref()) === 'low' ? 'low-power' : 'high-performance'; },
  /* Melez çizim açık mı: yalnız test düzeneğinde (window.__test2D); oyun hep 3B çizer (js/view3d.js) */
  hybridOn() { return !!window.__test2D && (this.settings.gfx || 0) === 0 && typeof HY !== 'undefined' && HY.available(); },
  /* Arayüz ölçeği: kullanıcının seçimi × ekran boyuna göre temel; kısa ekranda taşmasın diye sınırlanır */
  hudScaleApply() {
    const S = this.settings, w = innerWidth, h = innerHeight;
    const base = w >= 1500 && h >= 1000 ? 1.2 : w <= 800 ? 0.75 : 1;
    const hs = Math.min((HUD_SCALES[S.hudScale === undefined ? 2 : S.hudScale] || 1) * base, h / 560);
    document.documentElement.style.setProperty('--hs', hs.toFixed(3)); UI.hudScale = hs;
    if (typeof UI !== 'undefined' && UI.cache) UI.dangerFit();   // sağ üst sütun sağ alttakine binmesin
  },
  resize() {
    this.hudScaleApply();
    const W = window.innerWidth, H = window.innerHeight;
    this.winW = W; this.winH = H;   // her karede sormak, arayüz değiştiyse bütün sayfayı yerleştirir (js/nav.js, js/view3d.js)
    let s = this.settings.zoom || Math.max(2, Math.round(H / 270));
    if (W / s < 320) s = Math.max(1, Math.floor(W / 320));
    this.scale = s;
    if (this.binoc) this.binocEl(true);
    // kenar payı: tuval ekrandan biraz büyük çizilir; dörtnala giderken kamera bu payı açarak uzaklaşır
    this.os = OVERSCAN;
    this.vw = Math.ceil(W / s * OVERSCAN); this.vh = Math.ceil(H / s * OVERSCAN);
    const c = this.canvas;
    // melez ve 3B çizimde tuval iki kat yoğun (dünya pikseli başına 2x2 piksel); klasikte ve yarım çözünürlükte 1.
    // hy: melez çizim açık mı (yoğunluktan ayrı: yarım çözünürlükte melez açık, yoğunluk 1)
    const hy = this.hybridOn(), d3 = typeof D3 !== 'undefined' && typeof D3.want3D === 'function' && D3.want3D();
    const ds = (hy || d3) && Pace.dense(d3) ? 2 : 1;
    if (hy && !this.hy && this.world) HY.flush(this.world);   // klasikteyken değişen yerler eskimiş kalmasın
    this.hy = hy; this.ds = ds;
    document.body.classList.toggle('hyb', hy);   // melezde renk tonu ışık geçişinde (tuvalde CSS süzgeci yok)
    c.width = this.vw * ds; c.height = this.vh * ds;
    c.style.width = this.vw * s + 'px'; c.style.height = this.vh * s + 'px';
    const L = Math.round((W - this.vw * s) / 2), Tp = Math.round((H - this.vh * s) / 2);
    this.cvL = L; this.cvT = Tp;   // tuvalin penceredeki yeri (melez köşe karartması)
    c.style.left = L + 'px'; c.style.top = Tp + 'px';
    c.style.transformOrigin = `${W / 2 - L}px ${H / 2 - Tp}px`;   // yakınlaşma ekranın ortasından
    this._cRect = null;
    this.light.width = this.vw; this.light.height = this.vh;
    this.over.width = this.vw; this.over.height = this.vh;
    this.ctx.imageSmoothingEnabled = false;
    if (UI.mapCanvas && UI.mapShown()) { UI.mapResize(); UI.mapDirty = this.mapBack = true; }   // harita açıkken ekran çevrildi
  },

  /* ---------------- Yeni oyun ---------------- */
  async newGame(profile, replaceSlot = false) {
    // Read and validate before touching an existing save slot.
    const fixed = await FixedWorld.load();
    if (replaceSlot) this.deleteSlot(profile.slot);
    this.resetState();
    this._thumbDue = null;   // önceki oyunun ertelenmiş küçük resmi bu oyunun görüntüsüyle yazılmasın
    // dünya kurulurken (await) eski oyunun döngüsü sıfırlanmış durumla işlemesin: güncelleme, arayüz ve belirteç taraması bekler
    if (this.state !== 'menu') this.state = 'loading';
    const seed = fixed.seed;
    this.seed = seed;
    if (!window.__fullVersion || !profile.bg) profile.bg = 'farm';   // tek hikâye, tek başlangıç (js/data.js BACKGROUNDS)
    this.pace = profile.pace; this.difficulty = profile.difficulty; this.background = profile.bg;
    this.slot = profile.slot || this.freeSlot() || 1;
    SaveKeep.claim(this.slot);
    this.profile = profile;
    this.buildWorld(fixed);
    Underground.init(this);
    this.restoreMemorials([]);
    this.devPrep();
    this.devInit();
    this.housingFill(); this.hsaleInit();   // kasabaların evleri nüfusa göre; satılık evler (js/townhome.js)
    this.acct = this.acctInit(); this.tycoonInit(); this.loadMail(null); this.gangInit(); this.fndInit();
    this.infInit();
    this.cmpMount(null);   // kale ve hapishane, bütün binalardan sonra (js/compound.js)
    this.fabMount(null);   // silah fabrikası ve işçilerinin evleri (js/factory.js)
    this.upReady(null);    // iki katlı görünen binaların üst katı (js/upstairs.js)
    const BG = BACKGROUNDS.find(b => b.id === profile.bg);
    const town = this.world.towns.find(t => t.id === BG.town);
    // kanun kaçağı kasabada değil, çetenin saklı kampında başlar (kanun adamları tanımasın)
    if (BG.start === 'hideout') this.hideout = this.findHideout(town);
    // herkes büyüdüğü çiftlikte, on dört yıl önce bırakıldığı çitin yanında başlar (js/story_film.js); hikâye kapalıyken de.
    // __testNoStory: testlerin çoğu kasabanın içinde başlamayı bekler
    const tale = profile.story !== false && !window.__testNoStory, home = BG.id === 'farm' && !window.__testNoStory ? FARM_START : null;
    const sx = this.hideout ? this.hideout.x : home ? home.x : town.spawn.x, sy = this.hideout ? this.hideout.y : home ? home.y : town.spawn.y;
    const P = this.player = new Player(sx, sy, profile);
    P.money = BG.money;
    for (const k in BG.skills) this.skills[k].lv += BG.skills[k];
    const kit = this.startKit(BG);
    for (const id in kit) P.addItem(id, kit[id], true);
    for (const w of BG.weapons) P.giveWeapon(w, true);
    for (const a in BG.ammo) P.ammo[a] = BG.ammo[a];
    if (BG.weapons.includes('cattleman')) P.weapon = 'fists';
    if (BG.bounty) this.law.bounty = BG.bounty;
    if (BG.honor) this.honor = BG.honor;
    if (P.has('coat_sheep')) P.coat = 'coat_sheep';
    const hat = profile.look.hat;
    if (hat !== 'none') P.inv['hat_' + hat] = 1;
    // katalogdan alınanlar (js/catalog.js): üstlük giyilir, ötekiler heybede; harcanmayan para cepte
    if (profile.coat) { P.inv[profile.coat] = 1; P.coat = profile.coat; }
    for (const id of profile.items || []) P.inv[id] = (P.inv[id] || 0) + 1;
    if (profile.money !== undefined) P.money = profile.money;
    if (BG.horse) {
      // başlangıç atı oyuncunun yanında boş bir yerde (lamba, çit, fıçı, kaya, ağaç üstünde değil)
      const f = this.spiralFree(sx + 20, sy + 10, 160, (x, y) => this.horseFree(x, y, 0) ? [x, y] : null) || [sx + 20, sy + 10];
      const h = new Horse(f[0], f[1], BG.horse, { owner: 'player', name: pick(HORSE_NAMES) });
      if (home) { h.x = home.horse[0]; h.y = home.horse[1]; h.ang = home.horse[2]; P.ang = home.ang; h.name = Tr('Yaşlı Kısrak'); }
      if (profile.horse) { this.horseRename(h, profile.horse.name); h.named = profile.horse.own || undefined; }
      this.setHorse(h, true);
    }
    if (this.world._mapLate) { this.world._mapLate = false; this._late = [() => this.world.buildMapImage(true)]; }   // haritanın kaba resmi filmin karanlığında
    this.taleNew(tale); this.taleWorld();   // hikâye (js/tale.js)
    this.initRomances();
    this.rebuildFog();
    this.revealAt(town.cx, town.cy, 1000);
    this.visited.add(town.id);
    if (home) this.revealAt(home.x, home.y, 1100);
    if (this.hideout) { this.revealAt(this.hideout.x, this.hideout.y, 900); this.placeHideout(); }
    // açılış sinematiği (js/story_film.js): Hollow Rock'tan kaçış ve oyuncunun başladığı yer; kamera oyunun kamerasına iner.
    // Hikâyesiz başlangıçta yalnızca varış oynar. Film açılamıyorsa (WebGL2 yok) oyun doğrudan başlar.
    // testler açılışı yalnızca film testinde çizer (yazılım GL'de ağırdır); öbürlerinde eski varış sinematiğinin süresi kadar
    // beklenir, böylece oyunun ilk saniyelerindeki zamanlama aynı kalır
    if (window.__testNoCine) await new Promise(r => setTimeout(r, 7800));
    else try { await Film.play(tale ? 'acilis' : 'varis'); } catch (e) { console.warn(e); }
    this.lateRun();
    this.unlock('begin');
    this.unlockInit();   // baştan sağlanan koşullar bildirimsiz (js/unlocks.js)
    this.startPlay();
    const hints = () => {
      UI.help(Tr('Aç, susuz ve uykusuz kalma.'), 12);
      if (this.hideout) setTimeout(() => UI.help(Tr`Başında <b>${fmtMoney(this.law.bounty)}</b> ödül var. Kasabaya <b>Bandana</b> takmadan girme.`, 12), 13000);
      setTimeout(() => UI.help(Tr`${Input.glyph('map')} Harita &nbsp; ${Input.glyph('satchel')} Çanta &nbsp; ${Input.glyph('journal')} Günlük &nbsp; ${Input.glyph('wheel')} Silah Çarkı &nbsp; ${Input.glyph('pause')} Duraklat`, 10), this.hideout ? 26000 : 13000);
    };
    // her yeni hayatta sinematikten hemen sonra kısa rehber açılır (Ayarlar'dan ya da rehberden kapatılabilir);
    // kapanınca hikâye ya da ipuçları başlar
    const seen = Film.settled();   // film görüntüsü oyuna tam eriyince
    if (this.settings.guideNew !== false && !window.__testNoGuide) seen.then(() => setTimeout(() => { if (this.state === 'play' && !UI.isModal()) UI.openWelcome(() => setTimeout(hints, 600)); else hints(); }, tale && !window.__testNoCine ? 3400 : 700));   // hikâyede açılışın son sözü ve müziği sönsün
    else seen.then(() => setTimeout(hints, 1200));
    this.saveGame(true);
  },
  /* Geçmişin başlangıç çantası (karakter ekranı da bunu gösterir) */
  startKit(BG) { return Object.assign({}, BG.items); },
  initRomances() {
    const R = new RNG(this.seed + 900);
    this.world.towns.forEach((t, i) => {
      const sex = i % 2 ? 'm' : 'f';
      const look = randomLook(sex, R);
      look.hat = sex === 'f' ? R.pick(['none', 'wide', 'bowler']) : R.pick(['cowboy', 'bowler', 'none']);
      this.romances[t.id] = { id: 'rom_' + t.id, name: R.pick(NAMES[sex]) + ' ' + R.pick(NAMES.last), sex, look, rel: 0 };
    });
  },
  /* season: yüklenen kaydın mevsimi (önbellekten gelen dünyanın haritası doğrudan bu mevsimle çizilir) */
  buildWorld(w) {
    World.initTables(w.seed);
    this.mapProgress = Object.create(null);
    this.depths = Object.create(null);
    this.world = w;
    w.doorFn = (b) => this.doorOpen(b);
    this._lgSp = null; this.legendSpots();   // efsanelerin inleri ve suları: oyuncunun evleri dünyaya eklenmeden (js/legends.js)
    this.insideB = null; this.exitB = null; this.closing = null; this.nightVisit = null;
    this.trains = w.lines.map((l, i) => new Train(l, i));
    Audio_.revWarm();   // mekân yankıları yükleme ekranında hazırlanır (menüde ve oyunda takılma olmasın)
    UI.loading(Tr('Hazır.'), 1);
  },
  /* yeni oyunun ertelenen işleri: film oynuyorsa karanlıkta teker teker (js/film.js feed), yoksa hemen */
  lateRun(one) { const L = this._late; while (L && L.length) { try { L.shift()(); } catch (e) { console.warn(e); } if (one) return true; } this._late = null; return false; },
  startPlay() {
    this.state = 'play'; UI.scene.close(); setTimeout(() => Evrak.book(), 3000);
    setTimeout(() => { if (this.state === 'play' && typeof Film !== 'undefined') Film.heat(); }, 9000);   // ilk filmin gölgelendiricileri
    UI.showLoading(false);
    UI.hideScreens();
    $('#hud').classList.remove('hidden');
    this.cam.x = this.player.x; this.cam.y = this.player.y;
    this.world.setSeason(this.season);
    if (this.world._mapLate) { this.world._mapLate = false; this.world.buildMapImage(true); }
    if (this.world._mapQ) this.world.mapNear(4, this.player.x / TS, this.player.y / TS);
    // görünür chunk'ları önceden üret
    this.prefetch(true);
    Audio_.playMusic('explore');
    this.curTown = null;
    this.unstickOwned();   // kayıttaki yerinde sonradan dikilen bir direk, lamba ya da bina varsa at ve araçlar boş bir yere
  },

  /* ---------------- Kayıt ---------------- */
  /* silent: otomatik kayıt (gün dönümü, uyku, birkaç dakikada bir); aksi hâlde oyuncunun istediği manuel kayıt.
     Tek Hayat zorluğunda yalnızca otomatik kayıt tutulur (eski bir kayda dönülemez). */
  saveGame(silent, kind) {
    if (!this.player || this.state === 'dead') return;
    if (Film.on) { this._saveDue = true; return; }   // sinematikte dünya geçici olarak değişmiştir (js/film.js): bitince kaydedilir
    kind = kind || (silent || this.difficulty === 'hard' ? 'auto' : 'manual');
    if (!this.slot) this.slot = this.freeSlot() || 1;
    const P = this.player, sat = P.sitAt && P.sitAt.ev && isFinite(P.sitAt.ev.x0) ? P.sitAt.ev : null;   // sandalyede ya da küvetteyken: oturmadan önce durduğu yer (eşyanın içi değil)
    const enc = (a) => { const w = new Uint32Array(a.buffer, a.byteOffset, a.length >> 2), n = w.length >> 1, o = new Uint8Array(n), nib = (x) => Math.imul(x & 0x01010101, 0x10204080) >>> 28; for (let j = 0; j < n; j++) { const x = w[j * 2], y = w[j * 2 + 1]; if (x | y) o[j] = nib(x) | nib(y) << 4; } let s = ''; for (let i = 0; i < n; i += 8192) s += String.fromCharCode.apply(null, o.subarray(i, i + 8192)); return btoa(s); };
    const h = this.horse;
    this.noteBountyState();
    const data = {
      depths: this.depths, below: this.upB?.depth ? { level:this.upB.depth.level, origin:this.upB.depth.origin, litBefore:this.upB.depth.litBefore, lit:!!P.lantern } : null,
      v: SAVE_V, mapId: this.world._mapId, bt: this.world._bt, mapProgress: this.mapProgress, clock: this.clock, pace: this.pace, cal: this.cal || [[0, this.dpy, 0]], difficulty: this.difficulty, background: this.background,
      profile: this.profile,
      player: { x: sat ? sat.x0 : P.x, y: sat ? sat.y0 : P.y, name: P.name, look: P.look, inv: P.inv, weapons: [...P.weapons], ammo: P.ammo, clip: P.clip, weapon: P.weapon, lastWeapon: P.lastWeapon, heldTool: P.heldTool, struck: P.struck || 0, torchT: P.torchT || 0, money: P.money, hp: P.hp, sta: P.sta, de: P.de, hunger: P.hunger, thirst: P.thirst, energy: P.energy, clean: P.clean, deCore: P.deCore, sick: P.sick, immuneT: P.immuneT, painT: P.painT, limberT: P.limberT, coolT: P.coolT, poison: P.poison, poisonBy: P.poisonBy, faintCd: P.faintCd, canteen: P.canteen, coat: P.coat, wear: P.wear, mask: P.masked ? P.mask : null, lastMask: P.lastMask || null, lantern: P.lantern, riding: P.riding ? (P.riding.kind === 'wagon' ? 2 : 1) : 0 },
      horse: h ? { breed: h.breed, name: h.name, named: h.named, look: h.look, hp: h.hp, bond: h.bond, x: h.x, y: h.y, dead: h.dead, shod: h.shod } : null,
      weather: this.weather, loads: [this.heatLoad || 0, this.coldLoad || 0], law: this.law, honor: this.honor, bank: this.bank, scars: this.scars, stats: this.stats, skills: this.skills, achieved: this.achieved,
      visited: [...this.visited], discovered: [...this.discovered], rumored: [...this.rumored], props: this.props, family: this.family, romances: this.romances, stable: this.stable,
      hsold: this.hsold || null, evLast: this.evLast || [], said: Object.fromEntries(SAID.KEEP.filter(k => this.said && this.said[k]).map(k => [k, this.said[k]])), woodlots: [...this.woodlots], burnt: this.blzSave(), rem: this.saveRem(),
      campCleared: this.campCleared, chestsOpened: this.chestsOpened, robbed: this.robbed, graves: this.graves, memorials: this.memorials, harvested: [...this.world.harvested], treasure: this.treasure, activeBounty: this.activeBounty, stash: this.stash,
      sight: 1, opened: this.opened, hsale: this.saveHsale(), skiff: this.skiff, tale: this.saveTale(), gang: this.saveGang(), acct: this.acct, fnd: this.saveFnd(), hideout: this.hideout, life: this.life, camps: this.saveCamps(), upB: this.upB ? this.upB.id : null, upF: this.upB ? this.upB.floor : 0, searched: [...this.world.searched], ruinNotes: this.ruinNotes, heir: this.saveHeir(), hotelRent: this.hotelRent, bathRent: this.bathRent, reveal: enc(this.reveal), hints: this.hints, pins: this.pins, carry: this.saveCarry(), biz: this.saveBiz(), haul: this.saveHaul(), homes: this.saveHomes(), estate: this.saveEstate(), dev: this.saveDev(), tycoon: this.saveTycoon(), infl: this.saveInfl(), mail: this.saveMail(), guards: this.saveGuards(), legends: this.saveLegends(), world: this.saveEnts(), poker: this.pokerTables, playtime: Math.round(this.playtime), resMem: this.resMem, fieldNotes: this.fieldNotes, settlement: this.settlement, kin: this.kin, tfire: this.tfire, may: this.may, rum: this.rum, jail: this.jail, ncr: this.ncr, fab: this.fabSave(), cmp: this.cmpSave(), fav: this.fav, debugUsed: !!this.debugUsed, savedAt: Date.now(),
    };
    // bu sürümün tanımadığı bölümler (kayıt daha yeni bir sürümden) ve açılamayan bölümlerin ham hâli silinmez (js/savekeep.js)
    for (const k in this._saveMore) if (!(k in data)) data[k] = this._saveMore[k];
    if (this._saveLost) data.lost = this._saveLost; else delete data.lost;
    try {
      const M = this.slotMetaAll(), raw = JSON.stringify(data);
      SaveKeep.before(this.slot, kind, M);
      // masaüstünde yazım beklenmez (Platform.setLater): kayıt anında kare takılmaz
      Platform.setLater(slotKey(this.slot, kind), raw);
      // küçük resim tuvalden okunur ve ekran kartının kareyi bitirmesini bekletir: oyun akarken yapılan sessiz kayıtta
      // (otomatik kayıt, hikâye adımı) alınmaz, yuvada önceki resim kalır, yenisi oyun durunca (menü açılınca, pencere arka
      // plana geçince, kapanırken) alınır (flushThumb). Elle kayıtta hemen alınır
      const live = silent && this.state === 'play' && !UI.halts() && !document.hidden;
      const meta = this.slotMetaNow(!live);
      meta.savedAt = data.savedAt;
      if (live) { const old = M[this.slot] && M[this.slot][kind]; meta.thumb = old ? old.thumb : null; this._thumbDue = { n: this.slot, kind, savedAt: meta.savedAt }; }
      else this._thumbDue = null;
      this.writeSlotMeta(this.slot, kind, meta, M);
      SaveKeep.saved(this.slot, kind, raw, data, meta);
      if (!silent) UI.feed(Tr`💾 ${this.slot}. yuvaya kaydedildi.`);
    } catch (e) { UI.feed(Tr('Kayıt başarısız: ') + e.message, 'warn'); }
  },
  /* ---------------- Kayıt yuvaları ---------------- */
  slotMetaAll() {
    let M = null;
    try { M = JSON.parse(Platform.get(SLOT_META) || 'null'); } catch (e) { M = null; }
    if (!M || typeof M !== 'object') M = {};
    return M;
  },
  writeSlotMeta(n, kind, meta, M = this.slotMetaAll()) {
    M[n] = M[n] || {};
    if (meta) M[n][kind] = meta; else delete M[n][kind];
    if (!M[n].auto && !M[n].manual) delete M[n];
    Platform.setLater(SLOT_META, JSON.stringify(M));
  },
  /* Ertelenmiş küçük resim (saveGame): oyun durmuşken alınır; arada aynı yuvaya yeni kayıt yapıldıysa o kaydınki beklenir */
  flushThumb() {
    const d = this._thumbDue;
    if (!d) return;
    this._thumbDue = null;
    if (!this.player || !this.world) return;
    const thumb = this.slotThumb();
    if (!thumb) return;
    const M = this.slotMetaAll(), m = M[d.n] && M[d.n][d.kind];
    if (!m || m.savedAt !== d.savedAt) return;
    m.thumb = thumb;
    try { Platform.setLater(SLOT_META, JSON.stringify(M)); } catch (e) {}
  },
  /* Şu anki oyunun yuva özeti: yer adı ve küçük bir ekran görüntüsü (thumb: false → resimsiz) */
  slotMetaNow(thumb = true) {
    const P = this.player, t = this.curTown ? this.world.towns.find(x => x.id === this.curTown) : null;
    const reg = this.world.regionAt ? this.world.regionAt(P.x, P.y) : null;
    return { name: P.name, age: this.age, money: P.money, bg: this.background, diff: this.difficulty, day: this.day, year: this.year, place: t ? t.n : (reg ? (reg.n || reg) : ''), savedAt: Date.now(), playtime: Math.round(this.playtime), biz: (this.biz || []).length, thumb: thumb ? this.slotThumb() : null, face: this.saveFace(P), v: SAVE_V };
  },
  /* Yuvanın küçük resmi: ekranda görünen alan, JPEG */
  slotThumb() {
    let thumb = null;
    try {
      if (this.canvas && this.canvas.width) {
        // telefonda oyunun tuvali yalnız üst katmandır: birleşik görüntü çizilir, sayfa gizliyse son alınan kopya kullanılır
        const D = typeof D3 !== 'undefined' && D3.state && D3.state.direct && D3.on3D();
        if (!D || (!D3.flat() && !this._thumbCv)) this.thumbGrab();
        if (this._thumbCv) thumb = this._thumbCv.toDataURL('image/jpeg', 0.72);
      }
    } catch (e) { thumb = null; }
    return thumb;
  },
  /* yalnız ekranda görünen alan (yakınlaşma dahil): tuvalin görünmeyen kenarı melezde siyah kalır */
  thumbGrab() {
    const c = this._thumbCv || (this._thumbCv = makeCanvas(224, 126)), g = c.getContext('2d'), cv = this.canvas, k = cv.width / this.vw, zo = this.camZoom && this.camZoom.out > 0 ? this.camZoom.out : 1;
    const hw = Math.min(this.vw / 2, innerWidth / (2 * this.scale * zo)), hh = Math.min(this.vh / 2, innerHeight / (2 * this.scale * zo));
    g.drawImage(cv, (this.vw / 2 - hw) * k, (this.vh / 2 - hh) * k, 2 * hw * k, 2 * hh * k, 0, 0, c.width, c.height);
  },
  /* Yuvalar: eski biçimdeki (SAVE_V öncesi) kayıtlar yok sayılır, yuva boş görünür */
  slotList() {
    const M = this.slotMetaAll(), out = [], cur = (m) => (m && m.v >= SAVE_V ? m : null);
    for (let n = 1; n <= SLOTS; n++) out.push({ n, auto: cur(M[n] && M[n].auto), manual: cur(M[n] && M[n].manual) });
    return out;
  },
  freeSlot() { const L = this.slotList().find(s => !s.auto && !s.manual); return L ? L.n : null; },
  /* En yeni kayıt: { n, kind, meta } */
  latestSave(n) {
    let best = null;
    for (const s of this.slotList()) {
      if (n && s.n !== n) continue;
      for (const kind of ['auto', 'manual']) if (s[kind] && (!best || s[kind].savedAt > best.meta.savedAt)) best = { n: s.n, kind, meta: s[kind] };
    }
    return best;
  },
  hasSave() { return !!this.latestSave(); },
  /* ana menüdeki çizim (js/menu-scene.js): kişinin görünüşü ve atı. Oyundan ya da kayıt dosyasından */
  /* ana menüdeki kişinin özeti (js/menu-scene.js): görünüş, at ve yükü, varlık (0-3), itibar, saat, silah, başındaki ödül.
     d: eski kaydın kendisi (özetinde bunlar yoktu); verilmezse şimdiki oyun */
  saveFace(P, h = this.horse, d = null) { const F = this.saveLook(P, h), load = d ? (d.carry && d.carry.h) || [] : h && h.load && !h.dead ? h.load.map(e => this.serCarry(e)) : []; let v = 0; if (!d) v = this.player ? this.netWorth() : 0; else { v = (+P.money || 0) + (+d.bank || 0) + (d.biz && Array.isArray(d.biz.list) ? d.biz.list.length * 400 : 0); for (const id of d.props || []) { const q = PROPERTIES.find(p => p.id === id); if (q) v += q.p; } }
    const clock = d ? d.clock || 0 : this.clock, W = [...(P.weapons || [])];
    return Object.assign(F, { load: h && !h.dead ? load.slice(0, 4).map(e => (e.k === 'npc' ? { k: 'npc', look: e.look } : e.k === 'animal' ? { k: 'animal', type: e.type, male: e.male, legend: e.legend } : { k: e.k, g: e.g, id: e.id, q: e.q })) : [], w: v < 80 ? 0 : v < 900 ? 1 : v < 6000 ? 2 : 3, h: Math.round((d ? d.honor : this.honor) || 0), hr: Math.round(clock % 1440 / 6) / 10, gun: W.some(k => WEAPONS[k] && WEAPONS[k].kind === 'pistol') ? 1 : 0, bty: ((d ? d.law && d.law.bounty : this.law.bounty) || 0) > 5 ? 1 : 0 }); },
  saveLook(P, h) { const c = P.coat && ITEMS[P.coat] ? ITEMS[P.coat].coat : null, L = Object.assign({}, P.look, c ? { coat: c.col || P.look.coat, coatLen: c.len || 0, outfit: c.style || 'jacket', cp: c.cp || 0, vestC: c.vestC || 0, vestP: c.vestP || 0 } : {}); delete L.mask; return { look: L, horse: h && !h.dead ? h.look : null }; },
  saveInfo() { const L = this.latestSave(); return L ? Object.assign({ slot: L.n, kind: L.kind }, L.meta) : null; },
  deleteSlot(n) {
    if (!n) return;
    SaveKeep.forget(n);
    for (const kind of ['auto', 'manual']) Platform.remove(slotKey(n, kind));
    const M = this.slotMetaAll(); delete M[n];
    try { Platform.set(SLOT_META, JSON.stringify(M)); } catch (e) {}
  },
  /* Tek Hayat'ta ölüm: bu hayatın yuvası silinir */
  deleteSave() { this.deleteSlot(this.slot); },
  /* n, kind verilmezse en yeni kayıt yüklenir; kind verilmezse o yuvanın en yeni kaydı */
  async loadGame(n, kind) {
    this._thumbDue = null;   // önceki oyunun ertelenmiş küçük resmi yüklenen oyunun görüntüsüyle yazılmasın
    const L = n && kind ? { n, kind } : this.latestSave(n);
    this.loadErr = null;   // açılamazsa nedeni: 'bad' (dosya bozuk ya da yok), 'old' (eski sürüm) — UI.loadSave
    if (!L) { this.loadErr = 'bad'; return false; }
    let d;
    const text = Platform.get(slotKey(L.n, L.kind));
    try { d = JSON.parse(text); } catch (e) { d = null; }
    if (!d || typeof d !== 'object') { this.loadErr = 'bad'; return false; }
    if (!(d.v >= SAVE_V)) { this.loadErr = 'old'; UI.feed(Tr('Bu kayıt oyunun eski bir sürümüne ait ve açılamıyor. Yeni bir hayata başla.'), 'warn'); return false; }
    const before = this.state;
    if (before === 'play') this.state = 'loading';
    let fixed;
    try { fixed = await FixedWorld.load(); }
    catch (e) { this.state = before; throw e; }
    SaveKeep.loaded(L.n, L.kind); SaveKeep.claim(L.n);   // üstüne yazılmadan önceki hâli yedeklenir
    this.resetState();
    if (this.state !== 'menu') this.state = 'loading';   // oyun içinden yüklerken dünya kurulana dek döngü bekler (bkz. newGame)
    this.slot = L.n;
    this.seed = fixed.seed;
    Object.assign(this, { clock: d.clock, pace: d.pace, cal: calOf(d) });   // mevsim dünya kurulmadan bilinsin
    this.buildWorld(fixed);
    /* Bölüm bölüm yükleme: bir bölüm bu sürümde açılamazsa kaydın geri kalanı yine açılır. Açılamayan bölümün ham hâli
       kayıtta saklanır (d.lost); sonraki açılışlarda bölüm hâlâ boşsa yeniden denenir. Bu sürümün tanımadığı bölümler de
       durur (_saveMore): eski kod yeni kaydın üstüne yazınca hiçbir şey silinmez */
    const lost = d.lost || {}, bad = [];
    const empty = (v) => !v || (Array.isArray(v) ? !v.length : Array.isArray(v.list) ? !v.list.length : typeof v === 'object' && Object.values(v).every(x => x === null || x === undefined));
    for (const k in lost) if (empty(d[k])) { d[k] = lost[k]; delete lost[k]; }
    const part = (k, fn, alt) => {
      try { fn(); } catch (e) {
        console.warn('kaydın bir bölümü açılamadı:', k, e); bad.push(k);
        const o = JSON.parse(text), was = empty(o[k]) ? (o.lost || {})[k] : o[k];   // yükleyici veriyi değiştirmiş olabilir: dokunulmamış hâli
        if (!empty(was)) lost[k] = was;
        if (alt) try { alt(); } catch (x) { console.warn('bölüm sıfırdan da kurulamadı:', k, x); }
      }
    };
    const more = this._saveMore = Object.assign({}, d); for (const k of ['lost', 'reveal', 'world', 'bt']) delete more[k];
    // kayıt başka bir haritadan (js/world.json değişti): numaralar ve yerler yeni haritaya taşınır (js/savekeep.js SaveMove)
    const moved = d.mapId !== this.world._mapId;
    let same = true;
    if (moved) same = SaveMove.run(d, this.world);
    Object.assign(this.mapProgress, d.mapProgress || {});
    Object.assign(this.depths, d.depths || {});
    Underground.init(this);
    this.devPrep();   // kasabaların üretimdeki sokakları (oyuncunun ve gelişimin değişikliklerinden önce)
    Object.assign(this, { clock: d.clock, pace: d.pace, cal: calOf(d), difficulty: d.difficulty, background: d.background, profile: d.profile, honor: d.honor, bank: d.bank, scars: d.scars || 0 });
    Object.assign(this.weather, d.weather); [this.heatLoad, this.coldLoad] = Array.isArray(d.loads) ? d.loads.map(v => +v || 0) : [0, 0]; Object.assign(this.law, d.law); if (!(d.law && d.law.v2)) { this.law.v2 = 0; this.lawMigrate(); } this.lawLoc = null; this.law.level = 0; this.law.maskBounty = 0; this.law.masked = false; this.law.resist = false; this.law.arrestT = 0; this.law.warned = false;
    Object.assign(this.stats, d.stats); Object.assign(this.skills, d.skills); this.achieved = d.achieved || {};
    this.visited = new Set(d.visited); this.discovered = new Set(d.discovered); this.rumored = new Set(d.rumored || []);
    this.props = d.props || []; this.family = d.family || { spouse: null, children: [] }; this.romances = d.romances || {}; this.stable = d.stable || [];
    this.campCleared = d.campCleared || {}; this.robbed = d.robbed || {}; this.chestsOpened = d.chestsOpened || {}; this.graves = d.graves || {}; this.treasure = d.treasure; this.activeBounty = d.activeBounty; this.stash = d.stash || {};
    if (this.activeBounty) this.activeBounty.spawned = false;
    this.hints = d.hints || {}; this.pins = Array.isArray(d.pins) ? d.pins.filter(p => p && isFinite(p.x) && isFinite(p.y)).slice(0, MAP_PINS) : []; this.resMem = d.resMem || {}; this.fieldNotes = d.fieldNotes || {}; this.settlement = d.settlement || null; this.kinLoad(d.kin); this._fairS = this._fairF = this._race = null; this.raceSay(); this._fireS = null; this.tfire = this.fireLoad(d.tfire); this._mayS = null; this._mayF = null; this._mayB = null; this.may = this.mayLoad(d.may); this.rum = Array.isArray(d.rum) ? d.rum : []; this.jail = this.jailLoad(d.jail); this.ncr = this.ncLoad(d.ncr); this.fav = this.favLoad(d.fav); this._favE = this._favH = null; this._favW = 0; this.debugUsed = !!d.debugUsed; this.playtime = d.playtime || 0;
    part('memorials', () => this.restoreMemorials(d.memorials || []), () => this.restoreMemorials([]));
    this.world.harvested = new Map(d.harvested || []);
    part('burnt', () => this.blzRestore(d.burnt), () => { this.burnt = new Map(); });   // yanmış ağaç ve çalılar (js/blaze.js)
    part('woodlots', () => Woodcutting.restore(d.woodlots)); this.evLast = Array.isArray(d.evLast) ? d.evLast.slice(-ENC.KEEP) : []; this.said = {}; if (d.said) for (const k of SAID.KEEP) if (Array.isArray(d.said[k])) this.said[k] = d.said[k].slice(-SAID.WORLD); this.hsold = d.hsold && Array.isArray(d.hsold.s) ? d.hsold : null;
    this.world.searched = new Map(d.searched || []); this.ruinNotes = d.ruinNotes || {};   // harabe ve ofislerde aranan eşyalar (js/ruins.js)
    part('heir', () => this.loadHeir(d.heir), () => this.loadHeir(null));   // Ashcombe yadigârları (js/heirlooms.js)
    part('ruinNotes', () => this.applyRuinState());
    for (const b of this.world.buildings) if (b.prop && this.props.includes(b.prop)) b.owned = true;
    part('reveal', () => { const bin = atob(d.reveal || ''); for (let i = 0; i < bin.length; i++) { const b = bin.charCodeAt(i); for (let k = 0; k < 8; k++) this.reveal[i * 8 + k] = (b >> k) & 1; } });
    if (d.sight !== 1) this.widenReveal((MAP_SIGHT - 150) / TS / 4);   // eski kayıt: yollar dar açılmıştı
    this.rebuildFog();
    const p = d.player;
    // bu sürümün tanımadığı eşya çantayı bozmasın; kayıtta ayrı durur, tanıyan sürümde çantaya döner
    { const inv = p.inv || {}, x = d.invX || {}; for (const k in x) if (ITEMS[k]) { inv[k] = (inv[k] || 0) + x[k]; delete x[k]; } for (const k in inv) if (!ITEMS[k]) { x[k] = (x[k] || 0) + inv[k]; delete inv[k]; } p.inv = inv; if (Object.keys(x).length) more.invX = x; else delete more.invX; }
    p.weapons = (p.weapons || []).filter(w => WEAPONS[w]); if (!WEAPONS[p.weapon]) p.weapon = 'fists'; if (!WEAPONS[p.lastWeapon]) p.lastWeapon = 'fists';
    const P = this.player = new Player(p.x, p.y, { name: p.name, look: p.look });
    Object.assign(P, { inv: p.inv, ammo: p.ammo, clip: p.clip, weapon: p.weapon, lastWeapon: p.lastWeapon, money: p.money, hp: p.hp, sta: p.sta, de: p.de, hunger: p.hunger, thirst: p.thirst, energy: p.energy, clean: p.clean, deCore: p.deCore, sick: p.sick, immuneT: p.immuneT || 0, painT: p.painT || 0, limberT: p.limberT || 0, coolT: p.coolT || 0, poison: p.poison || 0, poisonBy: p.poisonBy || null, faintCd: p.faintCd || 0, canteen: p.canteen, coat: p.coat && ITEMS[p.coat] ? p.coat : null, wear: Object.fromEntries(Object.entries(p.wear || {}).filter(([k, v]) => ITEMS[v] && ITEMS[v].wear === k)), mask: p.mask || null, lastMask: p.lastMask || null, lantern: p.lantern });
    P.weapons = new Set(p.weapons); P.struck = p.struck | 0; P.torchT = +p.torchT || 0;   // kibrit kutusu, yanan meşale (js/firetools.js)
    if (this.settings.gfx === 2 && p.heldTool && P.has(p.heldTool) && TOOL_SLOTS.some(s => s.includes(p.heldTool))) P.heldTool = p.heldTool;
    // otelin üst katında kaydedildiyse o kat geri kurulur (oyuncunun yeri zemin katta bir eşyanın içine düşebilir)
    this.hotelRent = d.hotelRent || null;
    this.bathRent = d.bathRent || null;
    if (d.upB != null && upPlan(this.world.buildings[d.upB]) && (d.upF !== -1 || downPlan(this.world.buildings[d.upB])) && this.world.buildingAtPx(P.x, P.y) === this.world.buildings[d.upB]) this.setFloor(this.world.buildings[d.upB], d.upF === -1 ? -1 : 1);
    // harabenin mahzeninde kaydedildiyse mahzen geri kurulur
    else if (d.upB != null && d.upF === -1 && cellarPlan(this.world.buildings[d.upB]) && this.world.buildingAtPx(P.x, P.y) === this.world.buildings[d.upB]) this.setFloor(this.world.buildings[d.upB], -1);
    if (!this.romances || !Object.keys(this.romances).length) this.initRomances();
    if (d.horse && !HORSE_BREEDS[d.horse.breed]) d.horse.breed = Object.keys(HORSE_BREEDS)[0];
    if (d.horse) {
      const h = new Horse(d.horse.x, d.horse.y, d.horse.breed, { owner: 'player', name: d.horse.name, look: d.horse.look, bond: d.horse.bond, hp: d.horse.hp });
      h.dead = d.horse.dead; h.shod = d.horse.shod; h.named = d.horse.named;
      this.setHorse(h, true);
      if (p.riding && p.riding !== 2 && !h.dead) { h.x = P.x; h.y = P.y; P.mount(h, true); }   // 2: arabadaydı (kendi arabası loadBiz'de, ele geçirdiği loadEnts'te)
    }
    part('carry', () => this.loadCarry(d.carry));
    // sonradan dikilen binalar (oyuncunun işletmeleri ve yapıları, kasabaların yeni binaları) kayıttaki numaralarıyla
    // sırayla dikilir: bina numaraları kayıttan kayda aynı kalır (bkz. js/devworld.js bqAdd)
    this._bq = [];
    this._keepOff = SaveMove.keepOff(d); this._fresh = [];   // bu açılışta dikilen binalar kayıttakilerin üstüne gelmesin
    part('fnd', () => this.loadFnd(d.fnd, d), () => this.fndInit());   // kurduğun kasaba, işletmelerden ve gelişimden önce (js/found.js)
    if (moved) part('homes', () => { SaveMove.lots(this, d.biz); SaveMove.homes(this, d.homes); });
    part('biz', () => this.loadBiz(d.biz), () => { this.biz = []; });
    part('biz', () => this.officeSyncAll());   // kendi işletmenin arka ofisi açık (js/ruins.js)
    part('homes', () => this.loadHomes(d.homes), () => { this.homes = []; });
    part('estate', () => this.loadEstate(d.estate), () => this.loadEstate(null));
    part('cmp', () => this.bqAdd(d.cmp && d.cmp.fort && isFinite(d.cmp.fort.b) ? d.cmp.fort.b : 1e10, () => this.cmpMount(d.cmp, this._keepOff.concat(d.hideout ? [{ x: d.hideout.x >> 4, y: d.hideout.y >> 4, r: 14 }] : []))), () => { this.cmp = {}; });   // kale ve hapishane (js/compound.js); loadDev kuyruğu boşaltmadan sıraya girer
    part('fab', () => this.bqAdd(d.fab && isFinite(d.fab.b) ? d.fab.b : 1.1e10, () => this.fabMount(d.fab, this._keepOff.concat(d.hideout ? [{ x: d.hideout.x >> 4, y: d.hideout.y >> 4, r: 14 }] : []))), () => { this.fab = null; this._fabB = null; });   // silah fabrikası (js/factory.js)
    part('dev', () => this.loadDev(d.dev), () => this.loadDev(null));
    part('dev', () => this.bqFlush()); this._bq = null; part('fnd', () => this.fndReady()); part('dev', () => this.roadSync(true));   // genişleyen kır yolları (js/roadwide.js)
    part('homes', () => this.loadHsale(d.hsale), () => this.hsaleInit());
    let paid = []; if (moved) part('biz', () => { paid = SaveMove.end(this); });
    // eski kayıtta oyuncu sonradan kurulan bir arka ofisin yerindeyse kapı açılır: içeride kilitli kalmaz, çıkınca kilitlenir
    { const ob = this.world.buildingAtPx(P.x, P.y); if (ob && ob.off && !ob.offOpen && this.inOfficeP(ob)) { ob.offOpen = true; this.world.buildingSolid(ob); } }
    part('tycoon', () => this.loadTycoon(d.tycoon), () => this.loadTycoon(null));
    part('infl', () => this.loadInfl(d.infl), () => this.loadInfl(null));
    part('mail', () => this.loadMail(d.mail), () => this.loadMail(null));
    part('acct', () => this.loadAcct(d.acct), () => { this.acct = this.acctInit(); });   // hesap cüzdanı, bireysel kredi, vadeli hesap (js/bank.js)
    part('gang', () => this.loadGang(d.gang), () => this.gangInit());
    part('guards', () => this.loadGuards(d.guards), () => { this.guards = []; });
    part('legends', () => this.loadLegends(d.legends), () => this.loadLegends(null));
    this.pokerTables = d.poker || {};
    part('haul', () => this.loadHaul(d.haul), () => { this.haulers = []; this.raids = []; });
    // işletmelerin alanları, döşemesi ve tabelası; eski kayıt yeni düzene geçer. Olmazsa işletmeler kapanır, ham hâli saklanır
    part('biz', () => this.bizReady(), () => { this.biz = []; this.bizReady(); });
    part('up', () => this.upReady(d));   // iki katlı görünen binaların üst katı (js/upstairs.js)
    part('skiff', () => { this.skiff = Harbor.load(d.skiff); }, () => { this.skiff = null; });
    if (this.skiff?.aboard) P.ang = this.skiff.ang;
    // kurulu kamp, haydutların ele geçirdiği eski kamplar ve toplanan kamplar (kamp yerlerinin haydutları anlık görüntüde)
    part('camps', () => this.loadCamps(d.camps));
    // çevredeki dünya kaldığı gibi: NPC'ler, hayvanlar, arabalar, cesetler, yerdeki eşyalar
    part('rem', () => this.loadRem(d.rem), () => { this.rem = []; });   // geride kalan ölüler (js/remains.js)
    try { this.loadEnts(d.world); } catch (e) { console.warn('dünya anlık görüntüsü yüklenemedi', e); }
    try { this.remTick(); } catch (e) { console.warn('kalıntılar yerleştirilemedi', e); }
    this.hideout = d.hideout || null;
    if (moved && !same && this.hideout) this.hideout = this.findHideout(this.nearestTown(this.hideout.x, this.hideout.y)) || this.hideout;
    part('hideout', () => this.placeHideout(), () => { this.hideout = null; });
    part('tale', () => this.loadTale(d.tale, d), () => { this.tale = null; });
    try { this.trainLoad(d.train); this.rideLoad(d.ride); } catch (e) { console.warn('yolculuk yüklenemedi', e); }
    if (d.below && !Underground.restore(this,d) && this.world.blocked(P.x,P.y,4,true,!p.riding)) {
      const t=this.nearestTown(P.x,P.y); P.x=t.spawn.x; P.y=t.spawn.y;
    }
    this.life = Object.assign(this.finNew(), d.life && typeof d.life === 'object' ? d.life : {});   // ömrün sonu (js/finale.js)
    part('pop', () => this.popHeal());   // sınırsız kalabalıklaşmış eski kayıt (js/growth.js)
    try { SaveMove.settle(this, d, this._fresh); } catch (e) { console.warn('kayıttaki yer denetlenemedi', e); } this._keepOff = this._fresh = null;   // dünyada artık kapalı olan bir yerde kaydedilmişse en yakın boş yere
    Platform.syncAchievements(this.achieved);
    this._saveLost = Object.keys(lost).length ? lost : null;
    this.opened = d.opened && typeof d.opened === 'object' ? d.opened : {}; this.unlockInit(d.opened ? null : d);   // eski kayıtta kullanılmış hiçbir şey kilitlenmez
    this.startPlay();
    UI.feed(Tr('Kayıt yüklendi. Hoş geldin, ') + P.name + '.');
    this.loadNote = { moved, bad: [...new Set(bad)], paid };
    if (bad.length) setTimeout(() => { if (this.state === 'play') UI.help(Tr('Kaydının bir bölümü bu sürümde açılamadı. Silinmedi, sonraki güncellemede yeniden denenecek.'), 14); }, 2500);
    else if (moved) setTimeout(() => { if (this.state === 'play') UI.help(Tr('Oyunun haritası yenilendi. Hayatın yeni haritaya taşındı.') + (paid.length ? ' ' + Tr`Yeni haritada yeri olmayan işletmenin bedeli bankana yattı: <b>${fmtMoney(paid.reduce((a, b) => a + b, 0))}</b>.` : ''), 10); }, 2500);
    return true;
  },

  /* ---------------- Döngü ---------------- */
  coast(e, dt) {
    if (e.kind !== 'npc' || e.mounted || e.dead || e.bound || e.fall || e.hide || Math.abs(e.x - this.player.x) + Math.abs(e.y - this.player.y) < 90) return false;
    const C = e._co || (e._co = { on: false, x: 0, y: 0, cx: 0, cy: 0, vx: 0, vy: 0 });
    if ((this.uno + e.id) & 1) {
      e.lodS = (e.lodS || 0) + dt; C.x = e.x; C.y = e.y;
      const nx = e.x + C.vx * dt, ny = e.y + C.vy * dt;
      if ((C.on = (C.vx || C.vy) !== 0 && !this.world.blocked(nx, ny, e.r))) { e.x = C.cx = nx; e.y = C.cy = ny; }
      return true;
    }
    if (C.on) { C.on = false; if (e.x === C.cx && e.y === C.cy) { e.x = C.x; e.y = C.y; } }   // bu arada başka bir şey yerini değiştirdiyse dokunulmaz
    const d = dt + (e.lodS || 0), x0 = e.x, y0 = e.y; e.lodS = 0; e.update(d);
    C.vx = (e.x - x0) / d; C.vy = (e.y - y0) / d; if (Math.abs(C.vx) + Math.abs(C.vy) > 260) C.vx = C.vy = 0;
    return true;
  },
  onScreenResident(e, pad = 64) {
    if (typeof D3 !== 'undefined' && D3.on3D && D3.on3D()) {
      const cam = D3.state.cam;
      const dx = e.x - cam.cx, dy = e.y - cam.cy;
      return Math.abs(dx * cam.c - dy * cam.s) < cam.vw / 2 + pad &&
        Math.abs(dx * cam.s + dy * cam.c) * cam.st < cam.vh / 2 + pad;
    }
    return Math.abs(e.x - this.cam.ox - this.vw / 2) < this.vw / 2 + pad &&
      Math.abs(e.y - this.cam.oy - this.vh / 2) < this.vh / 2 + pad;
  },
  frame(ts) {
    // kare hızı sınırı (Ayarlar → Grafik): sıradaki karenin zamanı gelmediyse bu ekran yenilemesi atlanır (js/pace.js)
    if (!Pace.due(ts, Pace.cap())) { requestAnimationFrame(t => this.frame(t)); return; }
    Pace.begin(ts);
    const tf0 = performance.now();
    this.fno = (this.fno || 0) + 1;   // kare sayacı (kare başına iş bütçeleri için)
    if (BgWork.last) BgWork.note(ts - BgWork.last, this.jsMs || 0); BgWork.last = ts; BgWork.begin(this.jsMs || 6, this.frameMs);   // js/pace.js
    const dt = clamp((ts - this.last) / 1000, 0, 0.05);   // zaman geri gitmez, uzun duraksama tek kareye yayılmaz
    // ekranın kare aralığı (yumuşatılmış): arka plan işlerinin bütçesi buna göre; 144 Hz'de 60 Hz'in bütçesi kareyi taşırır
    this.frameMs = this.frameMs ? this.frameMs + (clamp(ts - this.last, 2, 50) - this.frameMs) * 0.1 : 16.7;
    this.last = ts;
    Input.poll(dt);
    if (this.state !== 'play') Audio_.pianoLevel = 0;
    Audio_.update(dt);
    if ((Touch.held || D3.down()) && this.state !== 'menu') { Input.endFrame(); requestAnimationFrame(t => this.frame(t)); return; }   // telefon dik tutuluyor ya da 3B çizici yeniden kuruluyor: oyun ve film durur
    if (Film.on) { Film.frame(dt); UI.update(dt); Input.endFrame(); requestAnimationFrame(t => this.frame(t)); return; }   // sinematik (js/film.js)
    try {
      const w0 = performance.now(); if (this.state === 'play' || this.state === 'dead') this.update(dt);
      const w1 = performance.now(); UI.update(dt); const w2 = performance.now(); BgWork.u = w1 - w0; BgWork.i = w2 - w1; BgWork.d = 0;
      const ending = this.state === 'dead' || this.state === 'faint' ? this.state : '';
      if (this._ending !== ending) {
        this._ending = ending;
        document.body.classList.toggle('fall-death', ending === 'dead');
        document.body.classList.toggle('fall-faint', ending === 'faint');
      }
      // Çarkın girdisi ve simülasyon her karede işler. Beşte bir hızdaki arka planı
      // en çok 20 Hz çiz, seçim bırakılır bırakılmaz tam hıza dön.
      const wheel = this.wheelOpen && this.state === 'play' && !UI.isModal();
      // Açılışta son dünya karesini koru, çark 3B çizimi beklemesin.
      if (wheel && this._wheelDrawAt === undefined) this._wheelDrawAt = ts + 1000 / 60;
      // telefonda pencere açıkken dünya durur: arkadaki görüntü saniyede 10 kez tazelenir (pil ve ısı). Ana menünün ateşi 30 kare
      const still = Touch.on && !wheel && ((this.state === 'play' && UI.halts() && UI.state !== 'fade') || this.state === 'menu');
      if (still && this._wheelDrawAt === undefined) this._wheelDrawAt = ts;
      if ((!wheel && !still) || ts >= this._wheelDrawAt - 0.5) {
        this._wheelDrawAt = wheel ? ts + 50 : still ? ts + (this.state === 'menu' ? 30 : 100) : undefined;
        if (!UI.mapShown() || this.mapBack) this.hyOk = false;   // harita arkasındaki kare olduğu gibi kalır, köşe karartması da
        // harita açıkken dünya durur, arkasında son kare kalır; o kare silindiyse (boy değişti, uygulamaya dönüldü) bir kez çizilir
        if (this.world && this.player && (this.state === 'play' || this.state === 'dead' || this.state === 'faint') && (!UI.mapShown() || this.mapBack)) { this.mapBack = false; const w3 = performance.now(); this.render(dt + (this._wheelDt || 0)); BgWork.d = performance.now() - w3; }
        else if (this.state === 'menu' && !UI.loadOn) { if (FX.drunkCss) FX.clearCss(); UI.menuBg(dt + (this._wheelDt || 0)); }
        this._wheelDt = 0;
        Film.handTick(this);   // sinematikten dönüş: film görüntüsü oyunun çizilen karelerinin üstünden kalkar
      } else this._wheelDt = (this._wheelDt || 0) + dt;
      // köşe karartması: melez çizim dünyayı çizdiyse son ışık geçişinde, değilse sayfadaki katman (#fx-vignette)
      if (this._glv !== this.hyOk) { this._glv = this.hyOk; document.body.classList.toggle('glvig', this.hyOk); }
    } catch (e) {
      console.error(e);
      if (!this._errShown) { this._errShown = true; UI.feed(Tr('Hata: ') + e.message, 'warn'); }
    }
    Input.endFrame();
    this.mobileBudget(ts);
    Pace.tick(ts);
    this.presenceTick(dt);
    this.jsMs = performance.now() - tf0;   // son karenin işlemci süresi (darboğaz ölçümü)
    this.jsAvg = this.jsAvg ? this.jsAvg + (this.jsMs - this.jsAvg) * 0.01 : this.jsMs;
    // FPS ve kare başına işlemci süresi (oyunun kendi işi): FPS düşük ama süre kısaysa darboğaz ekran kartında. Melez
    // çizimde sürenin dökümü: 2D çizim (parçalar, zemin ayrıntıları, canlılar, üst katman, son katmanlar), GL komutları ve ekran kartının
    // kareyi bitirmesini bekleme (ışıklı görüntü ekrana kopyalanırken)
    if (this.settings.fps) {
      this._fc = (this._fc || 0) + 1; this._ft = (this._ft || 0) + dt; this._fw = (this._fw || 0) + performance.now() - tf0;
      if (this._ft > 0.5) {
        let t = Math.round(this._fc / this._ft) + ' FPS · ' + (this._fw / this._fc).toFixed(1) + ' ms';
        if (this.hy && typeof HY !== 'undefined') {
          const s = HY.stat.seg, v = (k) => s[k] || 0;
          t += ` (2D ${(v('parçalar') + v('zemin ayrıntıları') + v('canlılar') + v('üst katman') + v('2D üst katman')).toFixed(1)} · GL ${v('ışık (GPU komutları)').toFixed(1)} · ${Tr('bekleme')} ${v('GPU bekleme').toFixed(1)})`;
        }
        // telefonda: kısan telefonsa yazar (boş ölçümle anlaşılır, js/pace.js), oyunun geçici sınırıysa 30
        if (Pace.on() && Pace.hot) t += ' · ' + Tr('telefon 30\'da tutuyor'); else if (Pace.lock) t += ' · 30';
        $('#fps').textContent = t; this._fc = 0; this._ft = 0; this._fw = 0;
      }
    }
    requestAnimationFrame(t => this.frame(t));
  },
  /* Steam arkadaş listesinde görünen durum (rich presence) */
  presenceTick(dt) {
    if (!Platform.steam) return;
    this._presT = (this._presT || 0) - dt;
    if (this._presT > 0) return;
    this._presT = 5;
    if ((this.state === 'play' || this.state === 'dead' || this.state === 'faint') && this.player && this.world) {
      const P = this.player, t = this.world.townAt(P.x, P.y, 60);
      Platform.presence('age', this.age);
      Platform.presence('place', t ? t.n : this.world.regionAt(P.x, P.y));
      Platform.presence('steam_display', this.state === 'dead' ? '#StatusDead' : '#StatusPlaying');
    } else Platform.presence('steam_display', '#StatusMenu');
  },
  update(dt) {
    const P = this.player, I = Input;
    // hikâye sinematiği oynarken dünya bekler
    if (this.cine) { P.pendingShot = null; this.cancelWheel(); this.uiBlocksMove = true; return; }
    const modal = UI.isModal() || UI.state === 'fade', halt = UI.halts() || UI.state === 'fade';   // halt: dünya durur; canlı panelde (balık tutma) yalnız girdi panelindir
    this.uiBlocksMove = modal || this.state !== 'play' || !!this.counter;
    if (this.binoc) { if (modal || this.state !== 'play') this.binocOff(); else this.binocUpdate(dt); }
    // evi düzenleme (js/homestead.js): oyuncu durur, tuşlar düzenlemeye gider; katalog penceresi açıkken bekler
    if (this.homeEdit) { this.homeEditEl(true, modal); if (!modal) this.homeEditUpdate(dt); }   // pencere açıkken panel gizli
    if (this.tk && this.state === 'play' && !modal) this.taleKeys();   // konuşma seçenekleri tuşları silahtan önce alır
    if (this.state === 'play' && !modal && !this.homeEdit) this.handleGlobalInput(dt);
    else this.cancelWheel();
    if (halt || this.state !== 'play') { Bubbles.clear(); AwareMarks.clear(); } else { this.talkTick(dt); Bubbles.update(dt); AwareMarks.update(); }
    if (this.uiBlocksMove || this.wheelOpen || this.binoc || this.homeEdit || this.wheelStart != null) P.pendingShot = null;
    if (halt) { this.updateCamera(dt); return; }
    // Kısa isabet duraklamasında basılan tetik kaybolmasın.
    if (this.hitStopT > 0) {
      if (!this.uiBlocksMove && !this.wheelOpen && !this.binoc && !this.homeEdit && I.pressed('fire')) P.queueShot();
      this.hitStopT -= dt; this.updateCamera(dt); return;
    }
    let ts = 1;
    if (this.wheelOpen) ts = 0.2;
    if (P.deadeye) ts = 0.35;
    this.timeScale = ts;
    const sdt = dt * ts;
    this.t += dt;
    if (this.treeFall) Woodcutting.update();
    if (this.state === 'play') {
      this.playtime += dt;
      // birkaç dakikada bir sessiz otomatik kayıt (kovalamaca ya da baskın sırasında değil)
      if ((this.autoT += dt) > 240 && this.law.level === 0) { this.autoT = 0; this.saveGame(true); }
    }
    // Respawn or scripted relocation must leave the boat behind.
    if (this.skiff?.aboard && (P.riding || dist2(P.x,P.y,this.skiff.x,this.skiff.y) > 4)) this.skiff.aboard = false;
    if (this.state === 'play' && !this.binoc && !this.homeEdit) P.update(sdt);
    this.uno = (this.uno || 0) + 1;   // güncelleme sayacı: seyrek düşünen canlıların sırası (kare çizilmeden ilerleyen adımlarda da döner)
    for (const e of this.ents) {
      if (e === P) continue;
      if ((e.kind === 'npc' && !e.dead && !e.bound && !e.hide) || (e.kind === 'horse' && !e.rider && !e.dead) || (e.kind === 'wagon' && e !== P.riding)) {
        if (Math.abs(e.x - P.x) < 300 && Math.abs(e.y - P.y) < 220 && !this.world.isWaterPx(e.x, e.y)) Audio_.footTick(e, sdt); else e._sx = undefined;
      }
      // Kamerada görünen kasabalılar uzaklaşınca 5 Hz hızına düşmesin.
      // 3B kameranın son çizilen görüş alanına da bak (serbest kamera).
      if (e.res && !e.hostile && e.state !== 'flee' && e.state !== 'report' && !e.bound && Math.abs(e.x - P.x) + Math.abs(e.y - P.y) > 620 &&
          !this.onScreenResident(e)) {
        e.lodT = (e.lodT || 0) + sdt;
        if (e.lodT < 0.2) continue;
        e.update(e.lodT); e.lodT = 0;
        continue;
      }
      // ekranın dışındaki kişi ve hayvan iki karede bir (telefonda ve yoğun anda üç karede bir) düşünür ve yürür: görünmeyen
      // adımların akıcılığı fark edilmez, süre toplanıp bir kerede verilir
      if ((e.kind === 'npc' || e.kind === 'animal') && !e.mounted && !e.rider && Math.abs(e.x - P.x) + Math.abs(e.y - P.y) > 330 && !e.fall && !this.onScreenResident(e)) {
        e.lodS = (e.lodS || 0) + sdt;
        if ((this.uno + e.id) % (this.busy || Touch.on ? 3 : 2) && e.lodS < 0.1) continue;
        const d = e.lodS; e.lodS = 0; e.update(d);
        continue;
      }
      // yoğun anda (busy) uzaktaki yaya iki karede bir düşünür; aradaki karede son hızıyla kayar (coast), sonra düşünmesi kaldığı
      // yerden iki karelik süreyle sürer. Hareketi akıcı kalır, kararların maliyeti yarıya iner
      if (this.busy && this.coast(e, sdt)) continue;
      if (e.lodS) { const d = e.lodS; e.lodS = 0; e.update(sdt + d); continue; }
      e.update(sdt);
    }
    this.bodyTick(sdt);   // gövde çarpışmaları: canlılar birbirinin içinden geçmez (js/bodies.js)
    this.updateProjectiles(sdt);
    this.ambientLife(sdt);
    for (const tr of this.trains) tr.update(sdt);
    this.trainTick(sdt);   // yolcusunu bırakan tren (js/trainride.js)
    // demiryolu: tehlike koridorları (herkes yaklaşan trenden kaçınır), raya girmiş araba kenara itilir
    this.railTick();
    for (const tr of this.trains) this.trainShove(tr);
    this.parts.update(sdt);
    FX.update(sdt, dt);
    Juice.update(sdt);
    Antics.update(this,sdt);
    if (this.state !== 'play') { this.updateCamera(dt); return; }
    const dmin = sdt * MIN_PER_SEC;
    if (this._soon.length) this._soon.shift()();   // aynı kareye binmesin diye bırakılan işler: karede bir
    this.advanceClock(dmin, true);
    this.weatherUpdate(dmin);
    this.survivalUpdate(dmin, false);
    // dead eye
    if (P.deadeye) {
      P.de -= dt * 18 * (this.hasPerk('longshot') ? 0.75 : 1) * this.coatFx('de');
      if (P.de <= 0 || !P.aiming) { P.de = Math.max(0, P.de); P.deadeye = false; Audio_.play('focus_out'); }
    } else P.de = Math.min(100, P.de + dt * (0.6 + P.deCore / 60));
    P.poisonFx(dt);   // zehrin hasarı oyun saatiyle survivalUpdate'te
    P.hp = Math.min(P.hp, P.maxHp);
    this.lawUpdate(dt);
    this.taleTick(dt);   // hikâye: izler, Silas'ın sesi, konuşma (js/tale.js)
    this.doorBashTick(dt);   // kapı kırma animasyonu (js/systems.js breakDoor)
    this.hunterTick(dt);
    this.guardTick();
    this.oilTick(dt); this.postTick(dt); if (!this.tale && this.tk) this.taleTalkTick(dt);
    this.witnessUpdate(dt);
    const ib = this.world.buildingAtPx(P.x, P.y);
    if (ib !== this.insideB) {
      if (ib && (!this.insideB || this.insideB !== ib)) {
        UI.feed(`${Icons.glyph('door', '#efe6d2', 'ic inl')} ${ib.name}`);
        this.qEvent('enter', ib);
        if (ib.home !== undefined && typeof this.homeEditHint === 'function') this.homeEditHint(ib);   // kendi evin: düzenleme ipucu
        this.hintOnce('indoor', Tr`Tezgâhtarla ve eşyalarla ${Input.glyph('interact')} ile etkileşime geç.`);
      }
      if (this.insideB && !ib) this.exitB = this.insideB;
      // kapı sesi: saloonda yaylı kanatlar, öbür binalarda menteşe gıcırtısı
      const db = ib || this.insideB;
      if (db && db.door) Audio_.play(db.type === 'saloon' || db.type === 'cantina' ? 'saloon_door' : 'door_open', { x: db.door.x, y: db.door.y, vol: 0.8 });
      this.insideB = ib; Evrak.enter(ib);
    }
    this.closingTick(ib, dt);
    this.bizLive(dt); this.bandTick(dt); if (this._race) this.raceTick(dt); if (this._fireS) this.fireStep(dt); this.blzTick(dt); this.fireToolTick(dt); this.heistTick(dt); this.counterTick(dt); if (this._fill) this.fuelTick(dt);
    this.floorTick(); this.upTick();
    this.hotelStairsTick();
    this.estateTick(dt);
    this.heirSync();   // Ashcombe yadigârlarının koleksiyoncusu kulüpte (js/heirlooms.js)
    // çıkılan binanın kapısı, oyuncu kapıdan uzaklaşana kadar açık kalır
    if (this.exitB && (ib || dist2(P.x, P.y, this.exitB.door.x, this.exitB.door.y) > 30 * 30)) this.exitB = null;
    const T_ = this.timers;
    T_.spawn -= dt; if (T_.spawn <= 0) { T_.spawn = 1; this.spawnTick(true); }
    T_.dev -= dt; if (T_.dev <= 0) { T_.dev = 0.5; this.devTick(); }
    if ((T_.stk = (T_.stk || 0) - dt) <= 0) { T_.stk = 1; this.unstickOwned(); if (ib && ib.off) this.officeSync(ib); }   // satın alınan işletmenin arka ofisi açılır (js/ruins.js)   // katının içinde kalan at, araç ya da oyuncu (js/systems.js)
    T_.leg -= dt; if (T_.leg <= 0) { T_.leg = 0.5; this.legendTick(); }   // efsaneler ve siparişler (js/legends.js)   // görüş alanından çıkan kasabanın bekleyen gelişimi
    T_.disc -= dt; if (T_.disc <= 0) { T_.disc = 0.4; this.discoverUpdate(); }
    T_.ach -= dt; if (T_.ach <= 0) { T_.ach = 1; this.checkAchievements(); this.unlockTick(); }
    T_.fire -= dt; if (T_.fire <= 0) { T_.fire = 0.5; this.checkFire(); if (this.t > 30) this.hintTick(); }
    T_.gps -= dt; if (T_.gps <= 0 && this.waypoint && !this.waypoint.fav && !this.waypoint.race && !this.waypoint.fire) { T_.gps = 0.5; if (dist(P.x, P.y, this.waypoint.x, this.waypoint.y) < 40) { this.setWaypoint(null); UI.feed(Tr('📍 Hedefe ulaştın')); } }
    Nav.tick(dt);   // rotalar: kişisel hedef ve görev (js/nav.js)
    T_.amb -= dt;
    if (T_.amb <= 0) {
      T_.amb = 0.25;
      const env = this.envTick(0.25);
      const b = this.world.biomeAt(P.x, P.y);
      const tw = this.world.townAt(P.x, P.y, 2);
      Audio_.ambientTick({ town: !!tw && !tw.ghost, indoor: !!this.insideB, storm: !!env.storm, rain: env.rain, wind: Math.max(env.dust, env.snow * 0.6, env.storm ? 0.6 : 0.12, 0.12 + (this.alt || 0) * 0.5), fire: clamp((this.fireHeat || 0) / 18, 0, 1), water: this.world.nearWater(P.x, P.y, 40) ? 1 : 0, night: this.isNight, nature: b === 'FOREST' || b === 'GRASS' || b === 'SWAMP' ? 1 : 0.4, wolves: b === 'FOREST' || b === 'SNOW',
        hour: this.hour, farm: !tw && this.poiNear(P, 'farm', 700), ghost: (!!tw && !!tw.ghost) || this.poiNear(P, 'ghost', 520), bell: tw && this.townBell(tw),
        forest: b === 'FOREST', swamp: b === 'SWAMP', cold: b === 'SNOW' || env.snow > 0.2, sea: this.seaNear(P), cave: !!(this.insideB && this.insideB.def && this.insideB.def.mine) });
      if (env.storm && Math.random() < 0.02) { this.fx.lightning = 1; Audio_.thunder(); Reflex.sky(); }
      // piyano dosyası yüklenemezse eski prosedürel piyano
      if (Audio_.tr && Audio_.tr.piano && Audio_.tr.piano.failed && Audio_.pianoLevel > 0.02) {
        const scale = [262, 294, 330, 392, 440, 523, 587, 659], v = 0.12 * Audio_.pianoLevel;
        if (Math.random() < 0.7) Audio_.pluck(pick(scale), v);
        if (Math.random() < 0.3) Audio_.pluck(pick(scale) / 2, v * 1.2);
      }
    }
    this.saloonAudio();
    TownPath.warmNear(this.player.x, this.player.y);   // yaklaşılan kasabanın yol ızgarası önceden, azar azar
    this.bathTick(dt); this.stairGlowTick();   // oteldeki banyo ve yön gösteren merdiven (js/hotel.js)
    this.updateCamera(dt);
  },
  /* Saloon piyanosu: içeride tam, dışarıda kapıya yaklaştıkça yükselir; duvar arkasından boğuk */
  saloonAudio() {
    const P = this.player, W = this.world;
    let lvl = 0, muf = 1;
    // müzikli binalar bir kez toplanır (her karede bütün binalar taranmaz); bina eklenince, dünya değişince yenilenir
    if (this._salW !== W || this._salN !== W.buildings.length) {
      this._salW = W; this._salN = W.buildings.length;
      this._salB = W.buildings.filter(b => b.type === 'saloon' || b.type === 'gambling');
    }
    const SB = this._salB;
    for (let i = 0; i < SB.length; i++) {
      const b = SB[i];
      if (!this.isOpen(b)) continue;
      if (Math.abs(b.door.x - P.x) > 420 || Math.abs(b.door.y - P.y) > 420) continue;
      if (this.insideB === b) { lvl = 1; muf = 0; break; }
      const dd = dist(P.x, P.y, b.door.x, b.door.y);
      const cx = (b.x + b.w / 2) * TS, cy = (b.y + b.h / 2) * TS;
      const dc = Math.max(0, dist(P.x, P.y, cx, cy) - b.w * 7);
      const k = clamp(1 - (dd - 18) / 250, 0, 1), door = k * k * (3 - 2 * k) * 0.6;
      const k2 = clamp(1 - dc / 150, 0, 1), wall = k2 * k2 * 0.22;
      const v = Math.max(door, wall);
      if (v > lvl) { lvl = v; muf = door >= wall ? 0.35 + 0.5 * clamp((dd - 18) / 200, 0, 1) : 1; }
    }
    Audio_.pianoLevel = lvl; Audio_.pianoMuffle = muf;
  },
  cancelWheel() {
    this.wheelStart = null;
    if (this.wheelOpen) UI.closeWheel(false);
    this.wheelOpen = this.wheelHold = false;
  },
  quickWeapon() {
    const p = this.player;
    const owned = id => id && id !== 'fists' && p.owns(id);
    const next = p.heldTool ? (owned(p.weapon) ? p.weapon : 'fists') :
      p.weapon !== 'fists' ? 'fists' : owned(p.lastWeapon) ? p.lastWeapon :
      ['cattleman', ...p.weapons].find(owned);
    if (!next) return;
    if (p.weapon !== 'fists') p.lastWeapon = p.weapon;
    p.equipWeapon(next);
    Audio_.ui('move');
  },
  handleGlobalInput(dt) {
    const I = Input, P = this.player;
    if (this.counter) { this.counterInput(); return; }   // tezgâhta: rakamlar ürün verir (js/bizui.js)
    // silah / eşya çarkı (açıkken diğer kısayollar çalışmaz)
    if (P.weapon !== 'fists') P.lastWeapon = P.weapon;
    // dokunmatik: Silah düğmesi basılı tutuluyor (js/touch.js wheelBegin); bırakınca Tab gibi kapanır
    if (!this.wheelOpen && Touch.wh && Touch.wh.open && !Touch.wh.on && I.down('wheel')) { this.wheelOpen = this.wheelHold = true; UI.openWheel(); return; }
    if (!this.wheelOpen && I.device === 'kb' && I.pressed('wheel')) this.wheelStart = performance.now();
    if (this.wheelStart != null) {
      if (I.pressed('pause')) { this.cancelWheel(); return; }
      if (!I.down('wheel')) { this.wheelStart = null; this.quickWeapon(); return; }
      if (performance.now() - this.wheelStart >= 120) {
        this.wheelStart = null;
        this.wheelOpen = this.wheelHold = true;
        UI.openWheel();
      }
      return;
    }
    if (this.wheelHold) {
      if (I.pressed('pause')) { this.cancelWheel(); return; }
      UI.updateWheel();
      if (!I.down('wheel')) {
        this.wheelOpen = this.wheelHold = false;
        UI.closeWheel(UI.wheelHover, true);
      }
      return;
    }
    if (I.device === 'touch' && !this.wheelOpen && I.pressed('wheel')) { this.quickWeapon(); return; }   // Silah düğmesine kısa dokunuş: kısa Tab gibi
    if (I.pressed('wheel') || (this.wheelOpen && I.pressed('pause'))) {
      this.wheelOpen = !this.wheelOpen;
      if (this.wheelOpen) UI.openWheel();
      else UI.closeWheel();
      return;
    }
    if (this.wheelOpen) { UI.updateWheel(); return; }
    if (I.pressed('pause')) { UI.openPause(); return; }
    if (I.pressed('map')) { UI.openMap(); return; }
    if (I.pressed('satchel')) { UI.openSatchel(); return; }
    if (I.pressed('journal')) { UI.openJournal(); return; }
    if (I.pressed('firm')) { const hb = UI.cache.bizhud; UI.openFirm(this.bizOf(this.insideB) || (hb && hb._z) || null); return; }   // içindeki ya da kapısındaki dükkân, yoksa şirket
    // Odak (ağır çekim; klavyede Alt, kolda R3): nişan alırken açılır. Kolda aynı tuş nişan almıyorken iş tuşudur (klavyede
    // Q): önünde basılı tutulacak bir iş ya da kışkırtılacak biri varsa o işler (UI.workUpdate)
    if (I.pressed('deadeye')) {
      if (P.deadeye) { P.deadeye = false; Audio_.play('focus_out'); }
      else if (P.aiming && P.isArmed && P.de > 12) {
        P.deadeye = true; this.stat('deadeyes', 1); Audio_.play('focus_in');
        this.hintOnce('deadeye', Tr`Odak zamanı yavaşlatır. ${I.glyph('deadeye')} ile erken kapat.`, 7);
      }
      else if (!P.aiming && I.sameKey('deadeye', 'work') && UI.workFor(UI.curInteract)) {}   // tuş önündeki işte
      else if (!P.aiming && I.device === 'pad' && !this.binds_zoom()) this.quickZoom(0);   // kolda nişan almadan R3: piksel ölçeğini değiştir
      else if (!P.aiming) UI.feed(Tr('Odak için önce nişan al.'), 'warn');
    }
    if (I.pressed('zoomIn')) this.quickZoom(1);
    if (I.pressed('zoomOut')) this.quickZoom(-1);
    if (Input.mouse.wheel && Input.device === 'kb') this.cycleWeapon(Input.mouse.wheel > 0 ? 1 : -1);
    if (I.pressed('camp')) { this.setupCamp(); return; }
    if (I.pressed('radar')) UI.expandHud();
    if (I.pressed('quick')) this.quickUse();
    // Çarkı yeniden açmadan eldeki aleti yeni hedefte kullan.
    if (P.heldTool && I.pressed('fire') && !this.uiBlocksMove && !this.binoc &&
        !UI.workTarget && !UI.holdTarget && !P.carry && !P.act && !P.rise && !P.mountAnim) {
      UI.useTool(P.heldTool);
      return;
    }
    if (!this.counter) UI.interactUpdate(dt);
  },
  cycleWeapon(d) {
    const P = this.player;
    const list = [];
    for (const s of WHEEL_SLOTS) { const w = s.w.includes(P.weapon) && P.owns(P.weapon) ? P.weapon : s.w.find(id => P.owns(id)); if (w) list.push(w); }
    if (!list.length) return;
    let i = list.indexOf(P.weapon);
    i = (i + d + list.length) % list.length;
    P.equipWeapon(list[i]);
    Audio_.play('gun_draw');
  },
  /* kasabanın kilisesi: saat başı çanın çaldığı yer (yoksa null) */
  townBell(tw) { const B = this._bellB || (this._bellB = {}); if (B[tw.id] === undefined) { const b = this.world.buildings.find(q => q.town === tw.id && q.type === 'church'); B[tw.id] = b ? { x: b.door.x, y: b.door.y } : null; } return B[tw.id]; },
  /* o türden bir önemli yer yakın mı (çiftlik, hayalet kasaba) */
  poiNear(P, type, r) { return this.world.pois.some(p => p.type === type && dist2(P.x, P.y, p.tx * TS, p.ty * TS) < r * r); },
  /* Açık su (deniz, büyük göl) ne kadar yakın: 0..1. Çevredeki sekiz noktanın kaçı suda (js/audio.js: dalga sesi) */
  seaNear(P) {
    let n = 0;
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; for (const r of [150, 300]) if (this.world.isWaterPx(P.x + Math.cos(a) * r, P.y + Math.sin(a) * r)) n++; }
    return n < 5 ? 0 : Math.min(1, (n - 3) / 6);
  },
  /* Bir ipucunu yalnızca bir kez göster; true: gösterildi */
  hintOnce(key, html, dur = 8) {
    this.hints = this.hints || {};
    if (this.hints[key]) return false;
    this.hints[key] = 1;
    UI.help(html, dur);
    return true;
  },
  hintTick() {
    const P = this.player, g = k => Input.glyph(k);
    if (P.hunger < 30) this.hintOnce('hunger', Tr`Acıktın. ${g('satchel')} ile çantanı aç ya da ${g('quick')} ile atıştır.`);
    else if (P.thirst < 30) this.hintOnce('thirst', Tr`Susadın. Mataranı iç (${g('quick')}) ya da su başında ${g('interact')} ile iç.`);
    else if (P.energy < 25) this.hintOnce('sleep', Tr`Yorgunsun. Otelde, evinde ya da kırda ${g('camp')} ile uyu.`);
    else if (this.coldness > 0.05) this.hintOnce('cold', Tr('Üşüyorsun. Kalın bir palto giy ya da ateş yak.'));
    else if (this.hotness > 0.05) this.hintOnce('hot', Tr('Sıcak basıyor. Su iç, bir binaya gir.'));
    else if (this.isNight) this.hintOnce('night', Tr`Gece çöktü. ${g('lantern')} ile fenerini yak.`);
    // klavyede at ve araba dizginle sürülür (ipucu bu yüzden ayrı: eski kayıtta da bir kez çıkar)
    else if (P.riding && !P.riding.motor && Input.device === 'kb') this.hintOnce('rideKb', Tr`${g('moveUp')} sür, ${g('moveLeft')} ${g('moveRight')} dön, ${g('moveDown')} dur. ${g('sprint')} basılı tut: dörtnal. ${g('interact')} ile in.`, 10);
    else if (P.riding && !P.riding.motor) this.hintOnce('ride', Tr`${g('sprint')} basılı tut: dörtnal. ${g('interact')} ile in.`);
    else if (this.law.level > 0) this.hintOnce('law', Tr('Aranıyorsun! Kırmızı alanın dışına çık, görünme.'));
    else if (!this.world.townAt(P.x, P.y, 60) && this.hour >= 17) this.hintOnce('camp', this.fireSrc() ? Tr`Akşam oluyor. ${g('camp')} ile kamp kurabilirsin.` : Tr`Akşam oluyor. Kamp ateşi için kibrit ya da çakmak gerek (genel mağazada kibrit ${fmtMoney(ITEMS.matches.p)}).`, 10);
    else if (this.world.nearWater(P.x, P.y, 20)) this.hintOnce('water', Tr`${g('interact')} ile su iç, ${g('context')} ile diğer seçenekler.`);
  },
  /* Hızlı kullanımda ne kullanılacağı (tehlike kartı da gösterir): zehirliyken önce panzehir, sonra can, su,
     yiyecek, dayanıklılık. 'canteen': matara */
  quickPick() {
    const P = this.player;
    if (P.poison > 0) for (const id of ['antidote', 'snake_oil']) if (P.has(id)) return id;
    if (P.hp < P.maxHp * 0.8) for (const id of ['health_cure', 'herbal_tonic', 'bandage', 'cooked_big', 'cooked_game', 'cooked_fish', 'stew']) if (P.has(id)) return id;
    if (P.thirst < 70 && P.canteen > 0) return 'canteen';
    if (P.hunger < 70) for (const id of ['cooked_game', 'cooked_big', 'beans', 'bread', 'jerky', 'cooked_fish', 'cooked_bird', 'peaches', 'apple', 'corn', 'berries']) if (P.has(id)) return id;
    if (P.sta < P.maxSta * 0.4) for (const id of ['stamina_tonic', 'chocolate', 'ginseng']) if (P.has(id)) return id;
    return null;
  },
  quickUse() {
    const id = this.quickPick();
    if (!id) { UI.feed(Tr('Hızlı kullanılacak bir şey yok.'), 'warn'); return; }
    if (id === 'canteen') this.drinkCanteen(); else this.consume(id);
  },
  /* Ortam canlıları: kuş sürüleri, çalı topları (çölde), ateşböcekleri */
  ambientLife(dt) {
    const A = this.amb, P = this.player, C = this.cam;
    if (!A) return;
    const env = this.envCache || { rain: 0, snow: 0 };
    const b = this.world.biomeAt(P.x, P.y);
    const x0 = C.ox, y0 = C.oy, vw = this.vw, vh = this.vh;
    this.vultTick(dt);   // leşin üstündeki akbabalar (js/remains.js)
    if (!this.isNight && env.rain < 0.3 && A.birds.length < 12 && Math.random() < dt * 0.04) {
      const dir = Math.random() < 0.5 ? 1 : -1, n = rndi(4, 8);
      const sy = y0 + rnd(0, vh), sx = dir > 0 ? x0 - 60 : x0 + vw + 60, vy = rnd(-15, 15);
      for (let i = 0; i < n; i++) A.birds.push({ x: sx - dir * (i % 2 ? i : -i) * 3 - dir * i * 6, y: sy + (i % 2 ? 1 : -1) * i * 5, vx: dir * rnd(55, 70), vy, ph: Math.random() * 6 });
    }
    for (let i = A.birds.length - 1; i >= 0; i--) { const q = A.birds[i]; q.x += q.vx * dt; q.y += q.vy * dt; q.ph += dt * 12; if (q.x < x0 - 200 || q.x > x0 + vw + 200) A.birds.splice(i, 1); }
    // yuvarlanan çalı: yalnız çölde, kasaba dışında, seyrek (dakikada bir; kum fırtınasında sıklaşır) ve rüzgârın yönünde.
    // Çölden çıkan çalı çime takılıp durur
    if (b === 'DESERT' && !this.insideB && A.tumbles.length < (env.dust ? 2 : 1) && Math.random() < dt * (env.dust ? TUMBLE.STORM : TUMBLE.RATE)) {
      const dir = FX.wind.x < 0 ? -1 : 1, x = dir > 0 ? x0 - 20 : x0 + vw + 20, y = y0 + rnd(20, vh - 20);
      if (this.world.biomeAt(x, y) === 'DESERT' && !this.world.townAt(x, y, 4) && !this.world.isSolidPx(x, y)) A.tumbles.push({ x, y, vx: dir * rnd(35, 65) * (env.dust ? 2 : 1), r: rnd(3, 5.5), rot: 0, bt: 0 });
    }
    for (let i = A.tumbles.length - 1; i >= 0; i--) {
      const q = A.tumbles[i], sand = TUMBLE.ON.has(this.world.biomeAt(q.x, q.y));
      if (!sand) q.vx *= Math.exp(-dt * 1.8);
      const go = Math.min(1, Math.abs(q.vx) / 20);
      q.x += q.vx * dt; q.rot += q.vx * dt / q.r; q.bt += dt * 6 * go; q.y += Math.sin(q.bt * 0.7) * dt * 6 * go;
      if (this.world.isSolidPx(q.x, q.y)) q.vx *= -0.6;
      if (q.x < x0 - 60 || q.x > x0 + vw + 60 || q.y < y0 - 200 || q.y > y0 + vh + 200) A.tumbles.splice(i, 1);
    }
    if (this.isNight && this.season < 3 && (b === 'GRASS' || b === 'FOREST' || b === 'SWAMP') && A.flies.length < 34 && Math.random() < dt * 4) {
      A.flies.push({ x: x0 + rnd(0, vw), y: y0 + rnd(0, vh), vx: rnd(-6, 6), vy: rnd(-6, 6), t: 0, life: rnd(4, 9) });
    }
    for (let i = A.flies.length - 1; i >= 0; i--) { const q = A.flies[i]; q.t += dt; q.vx += rnd(-12, 12) * dt; q.vy += rnd(-12, 12) * dt; q.x += q.vx * dt; q.y += q.vy * dt; if (q.t > q.life) A.flies.splice(i, 1); }
  },
  drawTumbles(ctx) {
    for (const q of this.amb.tumbles) {
      const hop = Math.abs(Math.sin(q.bt)) * 3;
      Spr.shadow(ctx, q.x + 1, q.y + q.r * 0.6, q.r, q.r * 0.4, 0.2);
      ctx.save(); ctx.translate(q.x, q.y - hop); ctx.rotate(q.rot);
      ctx.strokeStyle = '#9a7a4a'; ctx.lineWidth = 0.8;
      ctx.beginPath(); ctx.arc(0, 0, q.r, 0, TAU);
      for (let k = 0; k < 5; k++) { const a = k * 1.3; ctx.moveTo(Math.cos(a) * q.r, Math.sin(a) * q.r); ctx.lineTo(-Math.cos(a + 2) * q.r * 0.6, -Math.sin(a + 2) * q.r * 0.6); }
      ctx.stroke(); ctx.restore();
    }
  },
  drawBirds(ctx) {
    for (const q of this.amb.birds) {
      ctx.fillStyle = 'rgba(0,0,0,0.15)'; ctx.fillRect(q.x + 24, q.y + 36, 2, 1);
      const f = Math.sin(q.ph) * 2;
      ctx.strokeStyle = '#1a1614'; ctx.lineWidth = 0.9;
      ctx.beginPath(); ctx.moveTo(q.x - 3, q.y - f); ctx.lineTo(q.x, q.y); ctx.lineTo(q.x + 3, q.y - f); ctx.stroke();
    }
  },
  drawFlies(ctx) {
    const x0 = this.cam.ox, y0 = this.cam.oy;
    ctx.fillStyle = 'rgba(18,14,12,0.85)'; this.remFlies((x, y, h) => ctx.fillRect(x - x0 - 0.5, y - h * 0.7 - y0 - 0.5, 1, 1));   // leşin sinekleri (js/remains.js); 3B'de flies3D
    ctx.globalCompositeOperation = 'lighter';
    for (const q of this.amb.flies) {
      const a = Math.max(0, Math.sin(q.t * 3 + q.life)) * Math.min(1, (q.life - q.t));
      if (a <= 0.05) continue;
      ctx.fillStyle = `rgba(200,255,120,${a * 0.25})`; ctx.beginPath(); ctx.arc(q.x - x0, q.y - y0, 3, 0, TAU); ctx.fill();
      ctx.fillStyle = `rgba(240,255,180,${a})`; ctx.fillRect(q.x - x0 - 0.5, q.y - y0 - 0.5, 1, 1);
    }
    ctx.globalCompositeOperation = 'source-over';
  },
  checkFire() {
    const P = this.player, W = this.world;
    // ateşin ısısı mesafeyle azalır: dibinde +18°, kenarda birkaç derece
    let heat = 0;
    const src = (x, y, R) => { const d = dist(x, y, P.x, P.y); if (d < R) heat = Math.max(heat, 18 * clamp((R - d) / (R * 0.6), 0, 1)); };
    const K = this.campLit(); if (K) src(K.x, K.y, K.stokedUntil > this.clock ? 140 : 90);
    if (this.nomads) for (const c of this.nomads) if (c.spawned) src(c.x, c.y, 80);
    for (const [fx, fy] of this.evFires()) src(fx, fy, 80);   // yol kenarındaki yabancının ateşi (js/roadevents.js)
    const S = this._fireS; if (S && !S.end && S.f.h > 0.1) { const b = S.b; src(clamp(P.x, b.x * TS, (b.x + b.w) * TS), clamp(P.y, b.y * TS, (b.y + b.h) * TS), 90 + 150 * clamp(S.f.h, 0, 1)); }   // yanan bina
    const tx = P.x >> 4, ty = P.y >> 4;
    for (let y = ty - 5; y <= ty + 5; y++) for (let x = tx - 5; x <= tx + 5; x++) if (W.inb(x, y) && W.obj[y * WW + x] === O.CAMPFIRE) src(x * TS + 8, y * TS + 8, 80);
    if (this.blzOn) heat = Math.max(heat, this.blzWarm());   // yanan ağaç, araba, kişi (js/blaze.js)
    this.fireHeat = heat;
    this.nearFire = heat > 6;
  },
  updateProjectiles(dt) {
    const L = this.projs;
    const terrain = typeof D3 !== 'undefined' && D3.on3D?.();
    const wallAt = (x, y) => this.world.isSolidPx(x, y) && !this.world.isWaterPx(x, y) &&
      !(terrain && this.world.solid[(y >> 4) * WW + (x >> 4)] === 4);
    for (let i = L.length - 1; i >= 0; i--) {
      const p = L[i];
      if (p.type === 'arrow') {
        p.life -= dt;
        // ara adımlar hıza göre (adım ≤ 3 px): ince duvar bandı ve dar gövde atlanmaz; isabet kutusu mermininkiyle aynı
        const steps = Math.max(2, Math.min(16, Math.ceil(Math.hypot(p.vx, p.vy) * dt / 3)));
        let done = false;
        for (let s = 0; s < steps && !done; s++) {
          p.x += p.vx * dt / steps; p.y += p.vy * dt / steps;
          if (wallAt(p.x, p.y)) { done = true; break; }
          for (const e of this.ents) {
            if (e.dead || e === p.owner || e === this.player.riding || e.kind === 'camp' || e.kind === 'prop' || e.kind === 'pelt' || e.kind === 'crate' || e.kind === 'gun' || e.low || e === this.horse || this.floorHid(e)) continue;
            if (Math.abs(e.x - p.x) > 40 || Math.abs(e.y - p.y) > 40) continue;
            if (e.kind === 'wagon') {
              // arabada: koltuk sürücüye isabet, gövde ve atlar oku tutar
              if (e.seat && dist2(e.seat.x, e.seat.y, p.x, p.y) < 81) { e.hurt(p.dmg, 'player', 'arrow'); done = true; break; }
              if (e.bx !== undefined && e.circles().some(c => dist2(c[0], c[1], p.x, p.y) < (c[2] + 1) * (c[2] + 1))) { e.hurt(p.dmg, 'player', 'body'); done = true; break; }
              continue;
            }
            const n = this.hitCircles(e, HITC, 0.5);
            let hitE = false;
            for (let k = 0; k < n && !hitE; k++) hitE = dist2(HITC[k * 3], HITC[k * 3 + 1], p.x, p.y) < HITC[k * 3 + 2] * HITC[k * 3 + 2];
            if (hitE) { e.hurt(p.dmg, 'player', 'arrow'); if (e.kind === 'npc' && !e.dead) Juice.flinch(e, Math.atan2(p.vy, p.vx), 0.9); done = true; break; }
          }
        }
        if (done || p.life <= 0) L.splice(i, 1);
      } else if (p.type === 'lasso') {
        // kement ilmeği: ilk değdiği kişiyi yakalar
        p.life -= dt; p.t += dt;
        const tg = p.tg;
        if (tg && !tg.dead && !tg.bound && !tg.remove) { const sp = Math.hypot(p.vx, p.vy), aa = Math.atan2(tg.y - p.y, tg.x - p.x); p.vx = Math.cos(aa) * sp; p.vy = Math.sin(aa) * sp; }
        let hit = null, wall = false;
        const end = () => { if (p.snd) p.snd.stop(0.15); L.splice(i, 1); };   // ip sesi ilmekle biter
        // ara adımlar (adım ≤ 4 px): ilmek ince duvarın ya da dar gövdenin içinden geçmez
        const n = Math.max(1, Math.min(10, Math.ceil(Math.hypot(p.vx, p.vy) * dt / 4)));
        for (let s = 0; s < n && !hit && !wall; s++) {
          p.x += p.vx * dt / n; p.y += p.vy * dt / n;
          if (wallAt(p.x, p.y)) { wall = true; break; }
          for (const e of this.ents) {
            if (e.dead || e.remove || e.bound || this.floorHid(e)) continue;
            let r;
            if (e.kind === 'npc') { if (e.role === 'spouse' || e.role === 'child') continue; r = e.r + (e.mounted ? 7 : 4); }
            else if (e.kind === 'animal') { if (e.def.shape === 'snake' || e.def.shape === 'gator') continue; r = e.r + 4; }
            else if (e.kind === 'wagon') { if (!e.driver || e.hauler || e.coach) continue; r = 12; }   // sürücüyü arabadan çeker
            else continue;
            const hc = e.kind === 'wagon' ? e.seat : e;
            if (dist2(hc.x, hc.y, p.x, p.y) < r * r) { hit = e; break; }
          }
        }
        // ilmeğin yayı: elden hedefin gövde hizasına (yolun ortasında en yüksekte); ip arkasından açılır
        const u = Math.min(1, p.t / (p.dur || 0.4));
        p.z = (p.z0 !== undefined ? p.z0 : 14) + ((p.z1 !== undefined ? p.z1 : 3) - (p.z0 !== undefined ? p.z0 : 14)) * u + ROPE.ARC * Math.sin(Math.PI * u);
        // ip avuçtan ilmeğin arkasındaki düğüme uzanır
        if (p.rope) { const h = Rope.hand(p.owner), k = Rope.knot(p); Rope.step(p.rope, h, k, Math.hypot(k.x - h.x, k.y - h.y, k.z - h.z) * 1.06 + 4, dt); }
        if (wall) { this.ropeBack(p); end(); continue; }
        if (hit) {
          if (hit.kind === 'animal') this.lassoAnimal(hit);
          else if (hit.kind === 'wagon') this.lassoHit(hit.throwDriver());
          else this.lassoHit(hit);
          // tuttu: ip kementteki kişiye bağlı kalır (ilmek gövdede sıkılır); tutmadıysa ip geri sarılır
          const P = this.player;
          if (p.rope && p.owner === P && P.rope) { P.ropeSim = p.rope; P.ropeCatchT = 0; } else this.ropeBack(p);
          end();
        }
        else if (p.life <= 0) { this.ropeBack(p); end(); }
      } else if (p.type === 'lassoback') {
        // ıskalanan ya da bırakılan ilmek yere düşer, ip ele geri sarılır
        p.t += dt;
        const h = Rope.hand(p.owner), k = Math.min(1, p.t / ROPE.BACK), e2 = k * k;
        const bx = p.x + (h.x - p.x) * e2, by = p.y + (h.y - p.y) * e2, bz = k < 0.8 ? 0.4 : 0.4 + (k - 0.8) / 0.2 * (h.z - 0.4);
        Rope.step(p.rope, h, { x: bx, y: by, z: bz }, Math.hypot(bx - h.x, by - h.y) + 3, dt);
        p.bx = bx; p.by = by; p.bz = bz;
        if (k >= 1) L.splice(i, 1);
      } else if (p.type === 'ropeend') {
        // kopan ipin hayvanda kalan ucu: boynundan sarkıp peşinden sürünür
        p.t += dt; p.x = p.e.x; p.y = p.e.y;
        Rope.step(p.rope, Rope.anchor(p.e, p.rope.P[3]), null, p.len, dt);
        if (p.t > p.life || p.e.remove) { p.e.ropeCut = 0; L.splice(i, 1); }
      } else if (p.type === 'molotov') {
        if (this.molotovStep(p, dt)) L.splice(i, 1);   // js/firetools.js
      } else if (p.type === 'dynamite') {
        if (p.wait > 0) { p.wait -= dt; p.x = p.sx; p.y = p.sy; p.z = 0; continue; }   // henüz elde
        p.t += dt; p.fuse -= dt;
        const f = Math.min(1, p.t / p.dur);
        p.x = lerp(p.sx, p.tx, f); p.y = lerp(p.sy, p.ty, f); p.z = Math.sin(f * Math.PI) * 20;
        if (Math.random() < dt * 30) this.parts.add('spark', p.x, p.y - p.z, rnd(-10, 10), rnd(-20, 0), 0.3, 1);
        if (p.fuse <= 0) { this.explode(p.x, p.y, p.owner); L.splice(i, 1); }
      }
    }
  },
  /* Binaya girince kamera yumuşakça binaya doğru yaklaşır (bina ekranı tamamen doldurmaz),
     çıkınca aynı yumuşaklıkla geri uzaklaşır. Yakınlaşma tuvalin CSS ölçeğiyle yapılır;
     dünya çizimi ve piksel ölçeği değişmez. */
  zoomFor(b) {
    const R = bRect(b), fill = 0.8, bw = (R[2] - R[0]) * TS, bh = (R[3] - R[1] + 1) * TS, os = this.os || 1;   // arka ofisiyle birlikte
    return clamp(Math.min(this.vw / os * fill / bw, this.vh / os * fill / bh), 1, 2.2);
  },
  /* Yükseklik hissi: oyuncunun bulunduğu yerin yükseltisi 0-1 arası yumuşakça izlenir (yüksek tepelerden uçurum
     seviyesine); kamera, rüzgâr, zerreler ve rüzgâr sesi buna bakar. İçeride sıfırdır. */
  reliefTick(dt) {
    const P = this.player;
    if (!P || !this.world) return;
    const R = this.world.reliefPt(P.x, P.y, this._rp || (this._rp = new Float32Array(3)));
    const want = this.insideB ? 0 : clamp((R[0] - 168) / 50, 0, 1);
    this.alt = (this.alt || 0) + (want - (this.alt || 0)) * Math.min(1, dt * 0.8);
    if (Math.abs(this.alt - want) < 0.002) this.alt = want;
  },
  /* Yokuş: yürüme ya da sürme yönünde yokuş yukarı yavaşlatır (en çok %18), yokuş aşağı biraz hızlandırır (en çok %10);
     hafif eğim düz sayılır. Bina içinde (yamaçtaki binanın döşemesi düzdür) ve suda etkisiz */
  slopeMul(x, y, ang) {
    const W = this.world;
    if (W.indoorPx(x, y) || W.isWaterPx(x, y)) return 1;
    if (typeof D3 !== 'undefined' && D3.on3D?.()) {
      const grade = W.gradeAt(x, y, ang);
      return grade > 0 ? 1 - Math.min(0.58, grade * 0.98) : 1 + Math.min(0.07, -grade * 0.5) - Math.max(0, -grade - 0.2) * 0.83;
    }
    const R = W.reliefPt(x, y, this._sp || (this._sp = new Float32Array(3)));
    const up = R[1] * Math.cos(ang) + R[2] * Math.sin(ang), m = Math.min(1, Math.max(0, Math.abs(up) - SLOPE_FLAT) / (SLOPE_STEEP - SLOPE_FLAT));
    return up > 0 ? 1 - m * 0.18 : 1 + m * 0.1;
  },
  /* kamerayı oyuncunun üstüne hemen oturt (yakındaki bir yere geçişte: istasyondan trene, postaneden arabaya) */
  camSnap() { this.cam.x = this.player.x; this.cam.y = this.player.y; if (this.camZoom) this.camZoom.snap = true; },
  zoomUpdate(dt) {
    const Z = this.camZoom || (this.camZoom = { z: 1, from: 1, to: 1, k: 0, kFrom: 0, kTo: 0, t: 1, b: null, cx: 0, cy: 0 });
    // oyuncu ışınlandıysa (yolculuk, uyku, kayıt) yakınlaşma eski binadan yumuşakça ayrılmaz: kamera eski yerin üstünden bütün
    // haritayı geçip yeni yere uçardı. Geçiş o karede biter
    const PZ = this.player, jump = Z.snap || (Z.px !== undefined && Math.abs(PZ.x - Z.px) + Math.abs(PZ.y - Z.py) > 400);
    Z.px = PZ.x; Z.py = PZ.y; Z.snap = false;
    // karartma sürerken insideB hâlâ ayrılınan binadır: o binaya artık yakınlaşılmaz
    if (jump) Z.gone = this.insideB && this.world.buildingAtPx(PZ.x, PZ.y) !== this.insideB ? this.insideB : null; else if (Z.gone && this.insideB !== Z.gone) Z.gone = null;
    if (this.state === 'play') this.reliefTick(dt);
    const IB = this.state === 'play' && this.insideB && this.insideB.enter && this.insideB !== Z.gone ? this.insideB : null;
    if (IB !== Z.b) {
      Z.b = IB; Z.t = 0; Z.from = Z.z; Z.kFrom = Z.k;
      Z.to = IB ? this.zoomFor(IB) : 1; Z.kTo = IB ? 1 : 0;
      if (IB) { const R = bRect(IB); Z.cx = (R[0] + R[2]) / 2 * TS; Z.cy = (R[1] + R[3]) / 2 * TS; Z.bw = (R[2] - R[0]) * TS; Z.bh = (R[3] - R[1] + 1) * TS; }
    }
    if (jump) { Z.t = 1; Z.z = Z.to; Z.k = Z.kTo; this.cam.x = PZ.x; this.cam.y = PZ.y; }
    if (Z.t < 1) {
      Z.t = Math.min(1, Z.t + dt / 0.75);
      const u = Z.t, e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;   // yumuşak başlayıp yumuşak biten geçiş
      Z.z = lerp(Z.from, Z.to, e); Z.k = lerp(Z.kFrom, Z.kTo, e);
    }
    // dörtnala giderken kenar payı açılır: kamera hafifçe uzaklaşır
    const R = !IB && this.state === 'play' ? this.player.riding : null;
    const sp = R ? R.spd : 0, sTo = 1 - (1 - 1 / (this.os || 1)) * clamp((sp - 100) / 60, 0, 1);
    Z.sz = (Z.sz || 1) + (sTo - (Z.sz || 1)) * Math.min(1, dt * 1.6);
    if (Math.abs(Z.sz - sTo) < 0.002) Z.sz = sTo;
    // yüksekteyken de kenar payı açılır: tepede kamera biraz uzaklaşır, daha geniş görürsün (dörtnalla birlikte payı aşmaz)
    const aTo = IB ? 1 : 1 - (1 - 1 / (this.os || 1)) * 0.85 * (this.alt || 0);
    Z.az = (Z.az || 1) + (aTo - (Z.az || 1)) * Math.min(1, dt * 1.2);
    if (Math.abs(Z.az - aTo) < 0.002) Z.az = aTo;
    Z.out = Z.z * Math.min(Z.sz, Z.az);
    if (FX.drunkCss) return Z;   // sarhoşken dönüşümü FX.post yazar (yakınlaşmayı da içerir)
    const tf = Math.abs(Z.out - 1) > 0.001 ? `scale(${Z.out.toFixed(4)})` : '';
    if (this.canvas.style.transform !== tf) this.canvas.style.transform = tf;
    return Z;
  },
  updateCamera(dt) {
    const P = this.player, C = this.cam;
    // atlıyken (arabada, otomobilde) kamera gidilen yöne hızla orantılı önden bakar. Hız yumuşak değiştiği için bu pay
    // da yumuşak değişir. Binek frende hızını 2 px/sn altına inince birden sıfırlar; o son adımdan önceki karede hızı
    // 15 px/sn altındadır (fren en çok 260 px/sn², kare en çok 0,05 sn), pay da orada zaten sıfırdır: binek durduğu karede
    // kamera da durur. Yönü dönüşe yumuşakça girsin diye kısa bir gecikmeyle izler
    let lax = 0, lay = 0;
    if (P.riding) {
      const R0 = P.riding, dir = R0.ang + (R0.back ? Math.PI : 0), lv = Math.max(0, R0.spd - 15) * 0.2;
      C.la = C.lr && C.la !== undefined ? C.la + angDiff(C.la, dir) * (1 - Math.exp(-dt * 6)) : dir;
      lax = Math.cos(C.la) * lv; lay = Math.sin(C.la) * lv;
    }
    C.lr = !!P.riding;
    let tx = P.x + lax, ty = P.y + lay;
    if (P.aiming || P.rsAim) { const d = Math.min(P.aimDist, 90) * 0.45; tx += Math.cos(P.aimAng) * d; ty += Math.sin(P.aimAng) * d; }
    if (this.binoc) { tx += this.binoc.x; ty += this.binoc.y; }
    // içeride kamera oyuncuyu izlemez: binanın ortasına oturur ve orada durur. Bina görünen alana sığmıyorsa (büyük
    // piksel ölçeği) yalnızca sığmayan yönde oyuncuyu bina sınırları içinde izler. lx/ly: o yönde kamera oyuncuyu izliyor mu
    const Z = this.zoomUpdate(dt);
    let lx = true, ly = true;
    if (Z.k > 0.001) {
      const hw = this.vw / (this.os || 1) / Z.out / 2, hh = this.vh / (this.os || 1) / Z.out / 2;
      const ix = Z.bw > hw * 2 ? clamp(P.x, Z.cx - Z.bw / 2 + hw, Z.cx + Z.bw / 2 - hw) : Z.cx;
      const iy = Z.bh > hh * 2 ? clamp(P.y, Z.cy - Z.bh / 2 + hh, Z.cy + Z.bh / 2 - hh) : Z.cy;
      tx = lerp(tx, ix, Z.k); ty = lerp(ty, iy, Z.k);
      lx = Z.k >= 1 && ix === P.x; ly = Z.k >= 1 && iy === P.y;
      // tezgâhta alttaki sipariş paneli müşterileri örtmesin: sahne yukarı kayar (js/bizui.js)
      if (this.counter) { ty += hh * 0.36; ly = false; }
    }
    // kamera oyuncuyla (ve atın önden bakış payıyla) birlikte taşınır: yürürken geride kalıp durunca yetişmeye çalışmaz,
    // oyuncu durduğu karede durur. Yalnızca hedefin geri kalanı (nişan, dürbün, iç mekân, at şahlanınca ya da inince
    // önden bakışın sıçraması) yumuşakça izlenir. Kamerayı başka kod yerleştirdiyse (ışınlanma, uyku, kat değişimi) o
    // kare taşınmaz; ışınlanma boyu bir yer değişimi de taşınmaz
    const pcx = C.x, pcy = C.y;
    if (C.qx !== undefined) {
      const dpx = P.x - C.qpx, dpy = P.y - C.qpy, dlx = lax - C.qlx, dly = lay - C.qly;
      const mp = Math.hypot(dpx, dpy) <= Math.max(24, 900 * dt) ? 1 : 0, ml = Math.hypot(dlx, dly) <= Math.max(1, 150 * dt) ? 1 : 0;
      if (lx && C.x === C.qx) C.x += dpx * mp + dlx * ml;
      if (ly && C.y === C.qy) C.y += dpy * mp + dly * ml;
    }
    // kalan fark: üstel yaklaşım (katsayı kare hızından bağımsız; 60 Hz ile 144 Hz'de aynı), son piksellerde en az
    // 16 px/sn hızla gelip tam oturur. Salt üstel yaklaşım, sahne durmuş gibiyken seyrekleşen tek piksellik kaymalar bırakır
    const cf = this.binoc ? 7 : 4, k = 1 - Math.exp(-dt * cf), m = 16 * dt;
    const ease = (c, t) => { const d = t - c; if (Math.abs(d) <= m) return t; const s = d * k; return Math.abs(s) < m ? c + Math.sign(d) * m : c + s; };
    C.x = ease(C.x, tx);
    C.y = ease(C.y, ty);
    if (Z.k >= 1 && !lx && Math.abs(C.x - tx) < 0.5) C.x = tx;
    if (Z.k >= 1 && !ly && Math.abs(C.y - ty) < 0.5) C.y = ty;
    C.qx = C.x; C.qy = C.y; C.qpx = P.x; C.qpy = P.y; C.qlx = lax; C.qly = lay;
    let sx = 0, sy = 0;
    if (this.fx.shake > 0 && this.settings.shake) { sx = rnd(-1, 1) * this.fx.shake; sy = rnd(-1, 1) * this.fx.shake; }
    this.fx.shake = Math.max(0, this.fx.shake - dt * 18);
    if (this.settings.shake) { sx += this.fx.kx || 0; sy += this.fx.ky || 0; }   // yönlü tepme (atış, patlama)
    // 3B kamera, sarsıntıyı da içeren merkezi piksel ızgarasına oturtmadan kullanır.
    C.shakeX = sx; C.shakeY = sy;
    // piksel kamerası oyuncuya kilitli: kamera oyuncuyu izlerken oyuncunun yuvarlanmış konumuyla birlikte yuvarlanır;
    // böylece karakter ekranda titremez, zemin onunla aynı adımda kayar. Kamera durunca (içeride) kendi konumuyla
    // yuvarlanır: oyuncuya kilitli yuvarlama, oyuncu yürüdükçe bütün sahneyi bir piksel ileri geri oynatırdı.
    // Melez çizimde (iki kat yoğun tuval) ızgara yarım pikseldir; yarım çözünürlükte ve Klasik'te tam piksel.
    const q = this.ds === 2 ? 2 : 1, R = (v) => Math.round(v * q) / q;
    const ex = C.x - this.vw / 2 + sx, ey = C.y - this.vh / 2 + sy;
    // atın önden bakış payı değişirken (hızlanıp yavaşlarken) kilitli yuvarlama sahneyi bir kare geri oynatabilir:
    // sarsıntı yokken sahne, kameranın gittiği yönün tersine tek ızgara adımı kaymaz. Kamera bu karede hiç kıpırdamadıysa
    // sahne de tek adım kaymaz: frende geri tutulan adım, binek durduğu karede bırakılıp her şey durduktan sonra sahneyi
    // bir kez oynatmasın. Kameradan sapma bir ızgara adımını aşmaz; daha büyük fark (ışınlanma) hemen işler. Sarsıntının
    // bittiği karede ve pencere boyu ya da ızgara değişince tutulmaz: sahne yerine tam oturur
    const hk = this.vw + ',' + this.vh + ',' + q, fresh = C.hk !== hk;
    const hold = (o, prev, move, shook) => (!fresh && !shook && prev !== undefined && o !== prev && Math.abs(o - prev) <= 1 / q + 1e-6 && (!move || (o - prev) * move < 0) ? prev : o);
    C.ox = lx ? (sx ? R(P.x) - R(P.x - ex) : hold(R(P.x) - R(P.x - ex), C.ox, C.x - pcx, C.shx)) : R(ex);
    C.oy = ly ? (sy ? R(P.y) - R(P.y - ey) : hold(R(P.y) - R(P.y - ey), C.oy, C.y - pcy, C.shy)) : R(ey);
    C.hk = hk; C.shx = !!sx; C.shy = !!sy;
  },
  /* Tuvalin ekrandaki dikdörtgeni (CSS pikseli). getBoundingClientRect, arayüz o karede değiştiyse bütün sayfa
     düzenini hesaplatır; bu yüzden yalnızca tuvalin boyu ve yeri (resize) ya da CSS dönüşümü (iç mekân yakınlaşması,
     dörtnala uzaklaşma, sarhoşluk) değişince yeniden ölçülür. */
  canvasRect() {
    const tf = this.canvas.style.transform;
    if (!this._cRect || this._cRectTf !== tf) { this._cRect = this.canvas.getBoundingClientRect(); this._cRectTf = tf; }
    return this._cRect;
  },
  /* Dünya koordinatı → ekran (CSS pikseli); tuvalin kenar payını ve yakınlaşmasını hesaba katar */
  toScreen(x, y) {
    const r = this.canvasRect(), k = r.width / this.vw;
    return { x: r.left + (x - this.cam.ox) * k, y: r.top + (y - this.cam.oy) * k };
  },
  /* 2D parça alanı: görünen parçalar ve hareket yönünde bir halka (atlıyken gidilen yönde iki). Önbellek bu alanı her
     zaman tutar (World.chunkNeed); çizimden önce kurulur ki ışınlanınca yeni parçalar eski alana göre atılmasın.
     Dönen dizi: [cx0, cy0, cx1, cy1, batı, kuzey, doğu, güney halka genişliği] (her çağrıda aynı dizi). */
  chunkArea() {
    const C = this.cam, P = this.player, A = this._chunkA || (this._chunkA = [0, 0, 0, 0, 1, 1, 1, 1]);
    A[0] = Math.floor(C.ox / CPX); A[1] = Math.floor(C.oy / CPX); A[2] = Math.floor((C.ox + this.vw) / CPX); A[3] = Math.floor((C.oy + this.vh) / CPX);
    const vx = P.riding ? Math.cos(P.riding.ang) : 0, vy = P.riding ? Math.sin(P.riding.ang) : 0;
    A[4] = vx < -0.3 ? 2 : 1; A[5] = vy < -0.3 ? 2 : 1; A[6] = vx > 0.3 ? 2 : 1; A[7] = vy > 0.3 ? 2 : 1;
    this.world.chunkNeed(A[0] - A[4], A[1] - A[5], A[2] + A[6], A[3] + A[7]);
    return A;
  },
  prefetch(sync) {
    if (this.hy || (typeof D3 !== 'undefined' && D3.want3D && D3.want3D())) return;   // melez ve 3B çizim kendi parçalarını kurar; 2D parçalar boşuna pişip bellekte kalmasın
    const W = this.world, A = this.chunkArea(), cx0 = A[0], cy0 = A[1], cx1 = A[2], cy1 = A[3];
    const NC = WW / CHUNK;
    if (sync) for (let cy = Math.max(0, cy0); cy <= Math.min(NC - 1, cy1); cy++) for (let cx = Math.max(0, cx0); cx <= Math.min(NC - 1, cx1); cx++) W.getChunk(cx, cy, true);
    for (let cy = cy0 - A[5]; cy <= cy1 + A[7]; cy++) for (let cx = cx0 - A[4]; cx <= cx1 + A[6]; cx++) W.getChunk(cx, cy, false);
  },

  /* ---------------- Render ---------------- */
  render(dt) {
    // melez çizim (js/hybrid.js): iki kat piksel, yükseklik haritasıyla güneş gölgesi, duvarda duran ışık
    if (this.hy) {
      if (HY.render(this, dt)) { this.hyOk = true; if (this.binoc) this.binocDraw(); return; }
      this.resize();   // WebGL koptu: klasik çizime dön
    }
    HY.beat();   // canlı sprite önbelleğinin yaşı (Klasik de Melez'in sprite'larını kullanır)
    const ctx = this.ctx, W = this.world, P = this.player, C = this.cam;
    const vw = this.vw, vh = this.vh;
    const x0 = C.ox, y0 = C.oy, x1 = x0 + vw, y1 = y0 + vh;
    const cx0 = Math.floor(x0 / CPX), cy0 = Math.floor(y0 / CPX), cx1 = Math.floor(x1 / CPX), cy1 = Math.floor(y1 / CPX);
    const chunks = [];
    const NC = WW / CHUNK;
    this.chunkArea();
    for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) {
      if (cx < 0 || cy < 0 || cx >= NC || cy >= NC) { ctx.fillStyle = '#2c4b5e'; ctx.fillRect(cx * CPX - x0, cy * CPX - y0, CPX, CPX); continue; }
      const c = W.getChunk(cx, cy, true);
      chunks.push([c, cx * CPX - x0, cy * CPX - y0]);
      ctx.drawImage(c.g, cx * CPX - x0, cy * CPX - y0);
    }
    ctx.save();
    ctx.translate(-x0, -y0);
    FX.beginFrame();
    FX.drawGround(ctx);
    Juice.drawGround(ctx, x0, y0, x1, y1);
    // dinamik zemin öğeleri
    const tx0 = Math.max(0, (x0 >> 4) - 1), ty0 = Math.max(0, (y0 >> 4) - 1), tx1 = Math.min(WW - 1, (x1 >> 4) + 1), ty1 = Math.min(WH - 1, (y1 >> 4) + 1);
    const obj = W.obj, tile = W.tile, flags = W.flags, day = this.day, t = this.t;
    const swayOn = !!this.settings.sway, amb = !!this.settings.ambient, autumn = W.season === 2;
    const fires = [];
    for (const ch of chunks) if (ch[0].w) FX.water(ctx, ch[0].w, t, x0, y0, x1, y1, amb);   // kıyı köpüğü, ışık ağları, dalga
    for (let ty = ty0; ty <= ty1; ty++) {
      const row = ty * WW;
      for (let tx = tx0; tx <= tx1; tx++) {
        const o = obj[row + tx];
        if (!o) continue;
        if (swayOn && SWAY_O[o] && !(flags[row + tx] & 16)) { FX.sway(ctx, o, tx * TS + 8, ty * TS + 8, hash2(tx, ty, 77)); continue; }
        if (autumn && amb && (o === O.OAK || o === O.APPLE || o === O.BIRCH)) FX.leafTree(tx * TS + 8, ty * TS - 4, hash2(tx, ty, 78));
        if (o >= 20 && o <= 28) {
          if (W.season === 3 && W.snowyTile(tx, ty)) continue;
          const hv = W.harvested.get(row + tx);
          if (hv !== undefined && hv > day) continue;
          const near = dist2(tx * TS + 8, ty * TS + 8, P.x, P.y) < 60 * 60;
          Spr.herb(ctx, o, tx * TS + 8, ty * TS + 10, t, near);
        } else if (o === O.ARTIFACT) {
          const hv = W.harvested.get(row + tx);
          if (hv === undefined) Spr.sparkle(ctx, tx * TS + 8, ty * TS + 8, t + tx);
        } else if (o === O.CAMPFIRE) { Spr.fire(ctx, tx * TS + 8, ty * TS + 8, t); fires.push([tx * TS + 8, ty * TS + 8]); if (Math.random() < dt * 6) this.parts.add('ember', tx * TS + 8, ty * TS + 4, 0, -10, 1, 1); FX.fireSource(tx * TS + 8, ty * TS + 8); }
        else if (o === O.STEAM) { if (Math.random() < dt * 18) this.parts.add('steam', tx * TS + rnd(-40, 56), ty * TS + rnd(-40, 56), rnd(-4, 4), -6, 2.5, 3); }
      }
    }
    for (const L of this.lostItems) Spr.sparkle(ctx, L.x, L.y, t * 1.3);
    for (const ev of this.events) if (ev.wagon && dist2(ev.wagon.x, ev.wagon.y, P.x, P.y) < 800 * 800) Spr.object(ctx, ctx, O.WAGON, ev.wagon.x - 6, ev.wagon.y, 0.9, W);
    if (this.treasure && P.has('treasure_map') && dist2(this.treasure.x, this.treasure.y, P.x, P.y) < 120 * 120) { ctx.fillStyle = 'rgba(90,60,30,0.6)'; ctx.beginPath(); ctx.ellipse(this.treasure.x, this.treasure.y, 6, 4, 0, 0, TAU); ctx.fill(); }
    // trenler
    for (const tr of this.trains) tr.draw(ctx, x0, y0, x1, y1);
    if (this.woodlots.size) Woodcutting.draw(ctx, x0, y0, x1, y1);
    this.drawTumbles(ctx);
    // varlıklar
    Juice.sunOn = !this.insideB && this.settings.shadows > 0;   // varlık gölgeleri güneşe göre (Ayarlar → Grafik → Güneş Gölgeleri)
    const vis = [];
    for (const e of this.ents) if (e.x > x0 - 40 && e.x < x1 + 40 && e.y > y0 - 40 && e.y < y1 + 40 && !(e.rider === P) && !this.floorHid(e) && !Juice.lowerHid(e)) vis.push(e);
    if (P.riding) vis.push(P.riding);
    vis.push(P);
    for (const g of Juice.ghosts) if (g.x > x0 - 40 && g.x < x1 + 40 && g.y > y0 - 40 && g.y < y1 + 40) vis.push(g);   // binerken gelen, inince giden at
    // yerde yatanlar altta; eyerden sıçrayan ya da düşen atın üstünde çizilir
    const flat = (e) => (e.dead && !e.die) || e.bound || e.kind === 'pelt' || e.kind === 'crate' || e.kind === 'gun' || e.kind === 'lamp' ? -20 : e.kind === 'grave' ? -30 : e.hop || e.fall ? 24 : 0;
    vis.sort((a, b) => (a.y + flat(a)) - (b.y + flat(b)));
    // her varlık kamerayla aynı piksel ızgarasına oturur: kayarken kenarları titremez
    let sdx = 0, sdy = 0;
    Harbor.draw(ctx,this.skiff);
    for (const e of vis) {
      if (e === P && P.riding) continue;
      const nx = Math.round(e.x) - e.x, ny = Math.round(e.y) - e.y;
      ctx.translate(nx - sdx, ny - sdy); sdx = nx; sdy = ny;
      if (e.rider === P) { e.draw(ctx); if (e.kind === 'horse' || P.mountAnim) P.draw(ctx); continue; }   // araba sürücüyü kendisi çizer (binme animasyonu hariç)
      if (e.child) { ctx.save(); const kk = e.kk || 0.7; ctx.translate(e.x, e.y); ctx.scale(kk, kk); ctx.translate(-e.x, -e.y); e.draw(ctx); ctx.restore(); continue; }
      e.draw(ctx);
      if (e.gr && e.dead) e.gr.drawFill(ctx);   // üstüne atılan toprak
    }
    ctx.translate(-sdx, -sdy);
    if (UI.workTarget) Woodcutting.drawAxe(ctx, P);
    this.drawProjs(ctx);
    Juice.sunOn = false;
    this.parts.draw(ctx, x0, y0, x1, y1);
    this.drawCovers(ctx, x0, y0, x1, y1, dt);
    Juice.drawAfterCovers(ctx, x0, y0, x1, y1, dt);
    ctx.restore();
    // üst katman (ağaç tepeleri, çatılar)
    const under = this.playerUnderCanopy();
    if (under) {
      const oc = this.octx;
      oc.clearRect(0, 0, vw, vh);
      for (const [c, x, y] of chunks) oc.drawImage(c.o, x, y);
      oc.globalCompositeOperation = 'destination-out';
      const px = P.x - x0, py = P.y - y0 - 4;
      oc.drawImage(this.holeSpr, px - 34, py - 34, 68, 68);
      oc.globalCompositeOperation = 'source-over';
      ctx.drawImage(this.over, 0, 0);
    } else for (const [c, x, y] of chunks) ctx.drawImage(c.o, x, y);
    this.renderTail(ctx, dt, x0, y0, x1, y1, fires, true);
    // sonraki chunk'lar
    this.prefetch(false);
    W.runJobs(clamp(this.frameMs * 0.25, 1, 4));
    if (this.binoc) this.binocDraw();
  },
  /* Mermiler, kement ve ip (dünya koordinatında; 2D ve 3D çizim ortak) */
  drawProjs(ctx) {
    const P = this.player;
    for (const p of this.projs) {
      if (p.type === 'arrow') { ctx.strokeStyle = '#6a4a2a'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - Math.cos(p.ang) * 7, p.y - Math.sin(p.ang) * 7); ctx.stroke(); ctx.fillStyle = '#e8e0d0'; ctx.fillRect(p.x - Math.cos(p.ang) * 7 - 1, p.y - Math.sin(p.ang) * 7 - 1, 2, 2); }
      else if (p.type === 'lasso') {
        // 3B görünümde ip gerçek yüksekliğiyle ayrıca çizilir (Rope.all3D)
        if (this._rope3D) continue;
        // yay: ilmek ekranda düz yolundan yayın yüksekliği kadar yukarıda; ip elden ilmeğin düğümüne
        const u = Math.min(1, p.t / (p.dur || 0.4)), z0 = p.z0 !== undefined ? p.z0 : 14, zb = z0 + ((p.z1 !== undefined ? p.z1 : 3) - z0) * u, dz = (p.z || 8) - zb;
        if (p.rope) Rope.draw2D(ctx, p.rope, undefined, Rope.knot(p).z - dz); else { const o = p.owner; Spr.rope(ctx, o.x, o.y, p.x, p.y, 2); }
        Rope.fly2D(ctx, p, dz * ROPE.ZK);
      } else if (p.type === 'lassoback' || p.type === 'ropeend') { if (!this._rope3D && p.rope) Rope.draw2D(ctx, p.rope); }
      else if (p.type === 'dynamite') { Spr.shadow(ctx, p.x, p.y + 2, 3, 1.5, 0.3); ctx.save(); ctx.translate(p.x, p.y - p.z); ctx.rotate(p.t * 12); ctx.fillStyle = '#b02a20'; ctx.fillRect(-3, -1, 6, 2.4); ctx.restore(); }
    }
    // kementteki kişiye uzanan ip
    if (P.rope && !this._rope3D) {
      const e = P.rope;
      // ip avuçtan göğüsteki (hayvanda boyundaki) sargıya; ilmek önce gövdede sıkılır
      if (P.ropeSim) { Rope.draw2D(ctx, P.ropeSim); const k = Math.min(1, (P.ropeCatchT || 0) / ROPE.TIGHT_T); if (k < 1) Rope.cinch2D(ctx, e, 1 - k); }
      else { const d = dist(P.x, P.y, e.x, e.y); Spr.rope(ctx, P.x, P.y, e.x, e.y, Math.max(0, 44 - d) * 0.25); }
    }
  },
  /* Üst katmanlar: kuşlar, bulutlar, dünya arayüzü, hava, (2D'de) ışık, renk tonu ve flaşlar */
  renderTail(ctx, dt, x0, y0, x1, y1, fires, lit2d, weatherPass, light) {
    const vw = this.vw, vh = this.vh;
    // dünya uzayı arayüz öğeleri
    ctx.save();
    ctx.translate(-x0, -y0);
    this.drawWires(ctx, x0, y0, x1, y1);
    FX.drawHigh(ctx);
    this.drawBirds(ctx);
    Juice.drawHigh(ctx, x0, y0, x1, y1);
    ctx.restore();
    FX.drawClouds(ctx);
    if (weatherPass) weatherPass(this, ctx, dt, light);
    ctx.save();
    ctx.translate(-x0, -y0);
    this.drawWorldUI(ctx, dt);
    ctx.restore();
    if (!weatherPass) this.drawWeather(ctx, dt);
    if (lit2d) this.drawLighting(ctx, fires);
    Juice.drawGlow(ctx, x0, y0);
    if (this.amb.flies.length || this.remBuzz()) this.drawFlies(ctx);
    FX.post(ctx, dt);
    Juice.drawScreen(ctx);
    // flaşlar
    if (this.fx.lightning > 0) { ctx.fillStyle = `rgba(230,235,255,${this.fx.lightning * (weatherPass ? (this.settings.weather ? 0.18 : 0.065) : 0.6)})`; ctx.fillRect(0, 0, vw, vh); this.fx.lightning = Math.max(0, this.fx.lightning - dt * 3); }
    if (this.fx.boom > 0) { ctx.fillStyle = `rgba(255,220,160,${this.fx.boom})`; ctx.fillRect(0, 0, vw, vh); this.fx.boom = Math.max(0, this.fx.boom - dt * 2); }
    this.fx.flash = Math.max(0, this.fx.flash - dt * 1.5);
    this.fx.muzzle = Math.max(0, this.fx.muzzle - dt);
  },
  /* Elektrik telleri (js/devworld.js devWires): direklerin traversindeki iki izolatör arasında hafifçe sarkan iki tel */
  drawWires(ctx, x0, y0, x1, y1) {
    const WS = this.world.wires;
    if (!WS) return;
    ctx.strokeStyle = 'rgba(26,22,17,0.85)'; ctx.lineWidth = 0.7;
    ctx.beginPath();
    for (const id in WS) for (const [ax, ay, bx, by] of WS[id]) {
      if (Math.max(ax, bx) + 8 < x0 || Math.min(ax, bx) - 8 > x1 || Math.max(ay, by) - 14 < y0 || Math.min(ay, by) - 28 > y1) continue;
      const sag = clamp(Math.hypot(bx - ax, by - ay) * 0.05, 2, 7);
      for (const [dx, k] of [[-4.5, 1], [4.5, 1.35]]) {
        const sx = ax + dx, sy = ay - 28, ex = bx + dx, ey = by - 28;
        ctx.moveTo(sx, sy); ctx.quadraticCurveTo((sx + ex) / 2, (sy + ey) / 2 + sag * 2 * k, ex, ey);
      }
    }
    ctx.stroke();
  },
  /* Bina cepheleri ve çatıları: içerideyken ya da arkasındayken soluklaşır */
  drawCovers(ctx, x0, y0, x1, y1, dt) {
    const W = this.world, P = this.player, IB = this.insideB;
    const k = Math.min(1, dt * 7), BS = W.buildings;
    for (let bi = 0; bi < BS.length; bi++) {
      const b = BS[bi], bx = b.x * TS, by = b.y * TS, bw = b.w * TS, bh = b.h * TS;
      if (bx + bw + 50 < x0 || bx - 50 > x1 || by + bh + 30 < y0 || by - 80 > y1) continue;
      // arka ofisin çatısı (ana binanınkinin altında kalır): oyuncu ofisteyken saydam, arkasındayken yarı saydam
      const A = annexOn(b) && b.off;
      if (A) {
        const ptx = P.x >> 4, pty = P.y >> 4, inA = b === IB && (inAnnex(b, ptx, pty) || (ptx === A.dx && pty === b.y));
        const ta = inA ? 0 : P.x > A.x * TS - 6 && P.x < (A.x + A.w) * TS + 6 && P.y > A.y * TS - 34 && P.y < by ? 0.4 : 1;
        b.acoverA = b.acoverA === undefined ? ta : b.acoverA + (ta - b.acoverA) * k;
        if (b.acoverA >= 0.02) { const c = Spr.annexCover(b, W); ctx.globalAlpha = b.acoverA; ctx.drawImage(c.c, c.x, c.y); }
      }
      let target = 1;
      if (b === IB) target = 0;
      else if (P.x > bx - 6 && P.x < bx + bw + 6 && P.y > by - 34 && P.y < by + bh - (b.def.tall ? 30 : 22)) target = 0.4;
      b.coverA = b.coverA === undefined ? target : b.coverA + (target - b.coverA) * k;
      if (b.coverA < 0.02) continue;
      const c = Spr.cover(b, W);
      ctx.globalAlpha = b.coverA;
      ctx.drawImage(c.c, c.x, c.y);
    }
    ctx.globalAlpha = 1;
  },
  playerUnderCanopy() {
    const P = this.player, W = this.world;
    const tx = P.x >> 4, ty = P.y >> 4;
    for (let y = ty; y <= ty + 2; y++) for (let x = tx - 1; x <= tx + 1; x++) {
      if (!W.inb(x, y)) continue;
      const o = W.obj[y * WW + x];
      if (o === O.PINE || o === O.OAK || o === O.BIRCH || o === O.CYPRESS || o === O.SNOWPINE || o === O.APPLE || o === O.SEQUOIA || o === O.SAGUARO || o === O.WELL || o === O.SIGN || o === O.LAMP || o === O.DERRICK) return true;
    }
    for (let y = ty - 4; y <= ty + 4; y++) for (let x = tx - 4; x <= tx + 4; x++) { if (W.inb(x, y) && (W.obj[y * WW + x] === O.SEQUOIA || W.obj[y * WW + x] === O.REFINERY)) return true; }
    return false;
  },
  drawWorldUI(ctx, dt = 1 / 60) {
    const P = this.player;
    // etkileşim hedefi
    const it = UI.hintTarget;
    if (it && !it.riding) {
      const b = Math.sin(this.t * 5) * 1.5;
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.beginPath(); ctx.moveTo(it.x - 3, it.y - 16 + b); ctx.lineTo(it.x + 3, it.y - 16 + b); ctx.lineTo(it.x, it.y - 12 + b); ctx.fill();
    }
    // nişangah
    if (P.aiming || (P.rsAim && P.isArmed) || (Input.device === 'kb' && P.isArmed && this.state === 'play' && !UI.isModal())) {
      const d = (P.aiming || P.rsAim) ? P.aimDist : Math.min(P.aimDist, 60);
      const rx = P.x + Math.cos(P.aimAng) * d, ry = P.y + Math.sin(P.aimAng) * d;
      let enemy = false;
      for (const e of this.ents) if (!e.dead && (e.kind === 'animal' || e.kind === 'npc') && dist2(e.x, e.y, rx, ry) < 64) { enemy = true; break; }
      const L = P.lockTarget;
      if (L && !L.dead && (P.aiming || P.rsAim)) {
        // kilit göstergesi: hedefin çevresinde köşe işaretleri
        const hostile = P.targetClass(L) >= 2.5, r = (L.r || 4) + 4 + Math.sin(this.t * 8) * 0.6;
        ctx.fillStyle = hostile ? '#ff4a3a' : 'rgba(255,255,255,0.95)';
        for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { ctx.fillRect(L.x + sx * r - (sx > 0 ? 2 : 0), L.y + sy * r - (sy > 0 ? 0.6 : 0), 2.6, 0.9); ctx.fillRect(L.x + sx * r - (sx > 0 ? 0.6 : 0), L.y + sy * r - (sy > 0 ? 2 : 0), 0.9, 2.6); }
        enemy = hostile;
      }
      if (Touch.on && P.aiming) {   // dokunmatik: silahtan nişan noktasına kesik çizgi
        ctx.fillStyle = enemy ? '#ff6a50' : 'rgba(255,248,226,0.9)'; ctx.globalAlpha = 0.75;
        for (let q = 12; q < d - 4 && q < 170; q += 6) ctx.fillRect(P.x + Math.cos(P.aimAng) * q - 0.7, P.y - 5 + Math.sin(P.aimAng) * q - 0.7, 1.4, 1.4);
        ctx.globalAlpha = 1;
      }
      const col = P.deadeye ? '#ff3b26' : enemy ? '#ff5040' : 'rgba(255,255,255,0.9)';
      ctx.fillStyle = col;
      if (P.aiming || P.rsAim) {
        const hk = this.hgK(P, { x: rx, y: ry });   // yüksek zemin (js/highground.js): dağılım ve ▲/▼ işareti
        const sp = P.W && P.W.spread ? P.W.spread * d * (P.deadeye ? 0.2 : 1) * (P.aiming ? 1 : 1.7) * (1 - 0.45 * clamp((P.aimSteady || 0) / 0.7, 0, 1)) * this.hgSpreadMul(hk) + 2 : 3;
        const XR = [[rx - 0.5, ry - 0.5, 1, 1], [rx - sp - 2, ry - 0.5, 2, 1], [rx + sp, ry - 0.5, 2, 1], [rx - 0.5, ry - sp - 2, 1, 2], [rx - 0.5, ry + sp, 1, 2]];
        // Odak: koyu dış çizgi (soluk renk süzgecinde de nişangâh seçilsin)
        if (P.deadeye) { ctx.fillStyle = 'rgba(24,12,6,0.85)'; for (const r of XR) ctx.fillRect(r[0] - 0.75, r[1] - 0.75, r[2] + 1.5, r[3] + 1.5); ctx.fillStyle = col; }
        for (const r of XR) ctx.fillRect(r[0], r[1], r[2], r[3]);
        this.hgMark(ctx, rx, ry, sp, hk); ctx.fillStyle = col;
        if (P.W && P.W.throw) { ctx.strokeStyle = 'rgba(255,200,100,0.6)'; ctx.beginPath(); ctx.arc(rx, ry, 20, 0, TAU); ctx.stroke(); }
      } else { ctx.globalAlpha = 0.5; ctx.fillRect(rx - 0.5, ry - 0.5, 1, 1); ctx.globalAlpha = 1; }
    }
    // dokunmatik, nişan kapalı: Ateş'in döneceği hedef (yumuşak kilit) soluk köşe işaretiyle
    const HT = Input.device === 'touch' && this.state === 'play' ? P.hipTarget() : null;
    if (HT) {
      const r = (HT.r || 4) + 5;
      ctx.globalAlpha = 0.8; ctx.fillStyle = P.targetClass(HT) >= 2.5 ? '#ff6a50' : 'rgba(255,255,255,0.92)';
      for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { ctx.fillRect(HT.x + sx * r - (sx > 0 ? 2 : 0), HT.y + sy * r - (sy > 0 ? 0.6 : 0), 2.6, 0.9); ctx.fillRect(HT.x + sx * r - (sx > 0 ? 0.6 : 0), HT.y + sy * r - (sy > 0 ? 2 : 0), 0.9, 2.6); }
      ctx.globalAlpha = 1;
    }
    if (this.homeEdit) this.homeEditDraw(ctx, false);   // evi düzenleme: elde tutulan eşya ve imlecin karoları
    // yapı kurma önizlemesi: arazinin sınırı (uygun değilse kırmızı)
    const HP = this.homePreview;
    if (HP) {
      if (HP.t !== undefined && (HP.t -= dt) <= 0) this.homePreview = null;
      ctx.strokeStyle = HP.bad ? 'rgba(230,80,60,0.9)' : 'rgba(240,220,140,0.9)'; ctx.lineWidth = 1; ctx.setLineDash([3, 2]);
      ctx.strokeRect(HP.tx * TS + 0.5, HP.ty * TS + 0.5, HOME_FW * TS - 1, HOME_FH * TS - 1); ctx.setLineDash([]);
    }
    // gözcülükle işaretlenenler (js/binoculars.js): başlarının üstünde ok
    this.spotDraw(ctx, this.cam.ox, this.cam.oy, this.cam.ox + this.vw, this.cam.oy + this.vh);
    // waypoint oku (ekran dışı)
    if (this.waypoint) {
      const wp = this.waypoint;
      ctx.fillStyle = '#e8c860';
      if (Math.abs(wp.x - this.cam.x) < this.vw / 2 && Math.abs(wp.y - this.cam.y) < this.vh / 2) {
        ctx.beginPath(); ctx.moveTo(wp.x, wp.y); ctx.lineTo(wp.x - 4, wp.y - 8); ctx.lineTo(wp.x + 4, wp.y - 8); ctx.fill();
      }
    }
  },
  drawWeather(ctx, dt) {
    if (PERF_OFF.weather) return;
    const env = this.envCache || { rain: 0, snow: 0, dust: 0, fog: 0, cloud: 0 };
    const vw = this.vw, vh = this.vh;
    if (env.cloud > 0.05) { ctx.fillStyle = `rgba(40,48,60,${env.cloud * 0.22})`; ctx.fillRect(0, 0, vw, vh); }
    if (this.insideB) return;
    const wind = clamp(FX.wind.x * 0.55, -0.4, 0.4), wk = this.settings.weather ? 1 : 0.4;   // Ayarlar → Grafik → Hava Efektleri: Az
    if (env.rain > 0.05) {
      ctx.strokeStyle = `rgba(190,205,225,${0.25 + env.rain * 0.35})`; ctx.lineWidth = 1;
      ctx.beginPath();
      const n = Math.floor(this.rain.length * env.rain * wk);
      for (let i = 0; i < n; i++) {
        const r = this.rain[i];
        r.y += dt * 1.6 * r.s; r.x += dt * wind * r.s;
        if (r.y > 1) { r.y -= 1; r.x = Math.random(); }
        if (r.x > 1) r.x -= 1; if (r.x < 0) r.x += 1;
        const x = r.x * vw, y = r.y * vh;
        ctx.moveTo(x, y); ctx.lineTo(x - wind * 10, y - 8 * r.s);
      }
      ctx.stroke();
    }
    if (env.snow > 0.05) {
      ctx.fillStyle = 'rgba(250,250,255,0.85)';
      const n = Math.floor(this.rain.length * env.snow * 0.7 * wk);
      for (let i = 0; i < n; i++) {
        const r = this.rain[i];
        r.y += dt * 0.12 * r.s; r.x += dt * (wind * 0.25 + Math.sin(this.t + i) * 0.03);
        if (r.y > 1) { r.y -= 1; r.x = Math.random(); }
        if (r.x > 1) r.x -= 1; if (r.x < 0) r.x += 1;
        ctx.fillRect(r.x * vw, r.y * vh, r.s > 1 ? 2 : 1, r.s > 1 ? 2 : 1);
      }
      ctx.fillStyle = `rgba(230,236,245,${env.snow * 0.18})`; ctx.fillRect(0, 0, vw, vh);
    }
    if (env.dust > 0.05) {
      ctx.fillStyle = `rgba(180,140,90,${env.dust * 0.45})`; ctx.fillRect(0, 0, vw, vh);
      ctx.fillStyle = `rgba(200,160,110,${env.dust * 0.5})`;
      for (let i = 0, n = Math.round(120 * wk); i < n; i++) { const r = this.rain[i]; r.x += dt * 0.6 * r.s; if (r.x > 1) { r.x -= 1; r.y = Math.random(); } ctx.fillRect(r.x * vw, r.y * vh, 3, 1); }
    }
    this.drawMotes(ctx, dt);
    if (env.fog > 0.05) {
      const g = ctx.createRadialGradient(vw / 2, vh / 2, 30, vw / 2, vh / 2, Math.max(vw, vh) * 0.6);
      g.addColorStop(0, `rgba(215,220,225,${env.fog * 0.15})`); g.addColorStop(1, `rgba(215,220,225,${env.fog * 0.6})`);
      ctx.fillStyle = g; ctx.fillRect(0, 0, vw, vh);
    }
  },
  drawMotes(ctx, dt) {
    const vw = this.vw, vh = this.vh;
    // yüksekte rüzgârla savrulan ince zerreler (toz, kar kırıntısı): rüzgâr yönünde hızlı, kısa çizgiler
    const al = this.alt || 0;
    if (al > 0.08) {
      const M = this.motes || (this.motes = Array.from({ length: 56 }, () => ({ x: Math.random(), y: Math.random(), s: 0.6 + Math.random() * 0.9 })));
      const wx = FX.wind.x || 0.2, wy = FX.wind.y || 0, wl = Math.hypot(wx, wy) || 1, ux = wx / wl, uy = wy / wl, n = Math.floor(M.length * al);
      ctx.fillStyle = `rgba(232,234,238,${0.12 + al * 0.2})`;
      for (let i = 0; i < n; i++) {
        const m = M[i], sp = (0.22 + wl * 0.5) * m.s;
        m.x += ux * sp * dt; m.y += (uy * sp + Math.sin(this.t * 1.7 + i) * 0.02) * dt;
        if (m.x > 1) { m.x -= 1; m.y = Math.random(); } else if (m.x < 0) { m.x += 1; m.y = Math.random(); }
        if (m.y > 1) m.y -= 1; else if (m.y < 0) m.y += 1;
        ctx.fillRect(m.x * vw, m.y * vh, m.s > 1.1 ? 3 : 2, 1);
      }
    }
  },
  drawLighting(ctx, fires) {
    const dl = this.daylight;
    const h = this.hour;
    const vw = this.vw, vh = this.vh, x0 = this.cam.ox, y0 = this.cam.oy;
    // gün doğumu / batımı renkleri FX.post içindeki derecelendirmede
    // harabenin mahzeni (js/ruins.js): gece gündüz karanlık; yalnızca fener ve kapaktan sızan ışık, yapının dışı simsiyah
    const CB = this.cellarB();
    const dark = CB ? 0.95 : (1 - dl) * 0.84 + (this.envCache ? this.envCache.cloud * 0.08 * dl : 0);
    if (dark < 0.03) return;
    if (CB) { this.drawCellarDark(CB, dl); return; }
    const lc = this.lctx;
    lc.globalCompositeOperation = 'source-over';
    lc.fillStyle = `rgba(6,10,28,${dark})`;
    lc.clearRect(0, 0, vw, vh);
    lc.fillRect(0, 0, vw, vh);
    lc.globalCompositeOperation = 'destination-out';
    const lights = [];
    const P = this.player;
    const inView = (x, y, r) => x + r > x0 && x - r < x0 + vw && y + r > y0 && y - r < y0 + vh;
    const night = dark > 0.35;
    for (const L of this.world.lightsIn(x0, y0, x0 + vw, y0 + vh)) {
      if (!inView(L.x, L.y, L.r)) continue;
      if (L.type === 'window' && (!night || !Juice.windowLit(L))) continue;
      if (L.type === 'lamp' && (!night || L.off)) continue;   // hayalet kasabada lambalar sönük
      if ((L.type === 'inner' || L.type === 'hearth') && !(this.insideB && this.insideB.id === L.b)) continue;
      if (L.type === 'hearth' && this.upB && this.upB.id === L.b) continue;   // üst kattayken alt kattaki ocak ışımaz
      const fl = L.type === 'fire' || L.type === 'hearth' ? Juice.flicker(L.x, this.t, 0.08) : L.type === 'lamp' && !L.el ? Juice.flicker(L.x + L.y, this.t * 0.6, 0.035) : 1;   // elektrikli lamba titremez
      lights.push([L.x, L.y, L.r * fl, L.type === 'window' ? 0.75 : 1]);
    }
    for (const [x, y] of fires) lights.push([x, y, 80 * Juice.flicker(x * 0.37 + y, this.t, 0.07), 1]);
    const K = this.campLit(); if (K) lights.push([K.x, K.y, (K.stokedUntil > this.clock ? 140 : 90) * Juice.flicker(3.1, this.t, 0.07), 1]);
    for (const [fx, fy] of this.evFires()) if (inView(fx, fy, 100)) lights.push([fx, fy, 90 * Juice.flicker(fx * 0.37 + fy, this.t, 0.07), 1]);
    for (const f of Juice.flashes) if (inView(f.x, f.y, 80)) lights.push([f.x, f.y, 80, f.t * 12]);
    if (this.nomads) for (const c of this.nomads) if (c.spawned && inView(c.x, c.y, 100)) lights.push([c.x, c.y, 95 + Math.sin(this.t * 10) * 5, 1]);
    this.lampsIn(e => { if (inView(e.x, e.y, 100)) lights.push([e.x, e.y, 96 * Juice.flicker(e.x + e.y, this.t, 0.035), 1]); });   // yere konmuş fener
    if (P.lantern && P.has('lantern')) lights.push([P.x + Math.cos(P.ang) * 6, P.y + Math.sin(P.ang) * 6, 100, 1]);
    else lights.push([P.x, P.y, 26, 0.35]);
    if (this.fx.muzzle > 0) lights.push([P.x, P.y, 90, this.fx.muzzle * 12]);
    for (const tr of this.trains) if (tr.pos[0]) { const [x, y, a] = tr.pos[0]; if (inView(x, y, 120)) lights.push([x + Math.cos(a) * (37 + TRAIN_HL), y + Math.sin(a) * (37 + TRAIN_HL), 70, 0.9]); }
    // motorlu taşıtların farları (motoru çalışırken)
    if (night) for (const e of this.ents) if (e.motor && (e.driver || e.rider) && !e.driverEnt && inView(e.x, e.y, 90)) lights.push([e.x + Math.cos(e.ang) * 24, e.y + Math.sin(e.ang) * 24, 48, 0.85]);
    if (night) for (const e of this.ents) if (e.legend === 'ghost' && !e.dead && !e.remove && inView(e.x, e.y, 50)) lights.push([e.x, e.y, 42, 0.55]);   // Ak Hayalet: soluk ay ışığı
    if (night) for (const e of this.ents) if (e.lantern && !e.dead && !e.remove && inView(e.x, e.y, 90)) lights.push([e.x + Math.cos(e.ang + 0.9) * 4, e.y + Math.sin(e.ang + 0.9) * 4, 90 * Juice.flicker(e.x, this.t, 0.04), 1]);   // elinde fenerli NPC
    // Ayarlar → Grafik → Işık Sayısı: ekranın ortasına en yakın ışıklar kalır
    const nL = GFX.LIGHTS[this.settings.lightN] || GFX.LIGHTS[2];
    if (lights.length > nL) { const cx = x0 + vw / 2, cy = y0 + vh / 2; lights.sort((a, b) => dist2(a[0], a[1], cx, cy) - dist2(b[0], b[1], cx, cy)); lights.length = nL; }
    for (const [x, y, r, a] of lights) {
      lc.globalAlpha = Math.min(1, a);
      lc.drawImage(this.lightSpr, x - x0 - r, y - y0 - r, r * 2, r * 2);
    }
    lc.globalAlpha = 1;
    lc.globalCompositeOperation = 'source-over';
    ctx.drawImage(this.light, 0, 0);
    // sıcak parıltı (Ayarlar → Grafik → Parlama)
    if (!this.settings.bloom) return;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = Math.min(1, dark * 1.2);
    for (const [x, y, r] of lights) ctx.drawImage(this.glowSpr, x - x0 - r * 0.6, y - y0 - r * 0.6, r * 1.2, r * 1.2);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  },

  /* Mahzenin karanlığı (klasik ve melez çizim): ışık katmanı neredeyse siyah; fener (yoksa gözün seçtiği küçük bir
     daire) ve kapaktan merdivenin dibine sızan gün ışığı delik açar; yapının dışı tamamen kapalı */
  drawCellarDark(b, dl) {
    const vw = this.vw, vh = this.vh, x0 = this.cam.ox, y0 = this.cam.oy, lc = this.lctx, P = this.player, ctx = this.ctx;
    lc.globalCompositeOperation = 'source-over';
    lc.clearRect(0, 0, vw, vh);
    lc.fillStyle = 'rgba(3,3,6,0.95)'; lc.fillRect(0, 0, vw, vh);
    lc.globalCompositeOperation = 'destination-out';
    const H = b.depth?.hatch || RUIN_PLANS[b.rk].hatch, L = [[(b.x + H[0]) * TS + 8, (b.y + H[1]) * TS + 6, 44, 0.25 + 0.6 * dl]];
    if (P.lantern && P.has('lantern')) L.push([P.x + Math.cos(P.ang) * 6, P.y + Math.sin(P.ang) * 6, 92 * Juice.flicker(P.x * 0.1, this.t, 0.03), 1]);
    else L.push([P.x, P.y, 24, 0.4]);
    this.lampsIn(e => L.push([e.x, e.y, 90 * Juice.flicker(e.x + e.y, this.t, 0.035), 1]));
    for (const [x, y, r, a] of L) { lc.globalAlpha = Math.min(1, a); lc.drawImage(this.lightSpr, x - x0 - r, y - y0 - r, r * 2, r * 2); }
    lc.globalAlpha = 1;
    lc.globalCompositeOperation = 'source-over';
    // yapının dışı: kapalı
    const bx = b.x * TS - x0, by = b.y * TS - y0, bw = b.w * TS, bh = b.h * TS;
    lc.fillStyle = '#030306';
    lc.fillRect(0, 0, vw, Math.max(0, by)); lc.fillRect(0, by + bh, vw, vh); lc.fillRect(0, by, Math.max(0, bx), bh); lc.fillRect(bx + bw, by, vw, bh);
    ctx.drawImage(this.light, 0, 0);
  },

  /* ---------------- Ölüm & yeniden doğma ---------------- */
  respawn() {
    const P = this.player;
    P.lastFall = null;
    const t = this.nearestTown(P.x, P.y, t => t.buildings.some(b => b.type === 'doctor'));
    const doc = t.buildings.find(b => b.type === 'doctor');
    const lost = P.money * (this.tale && this.tale.tr.marsh === undefined && !this.taleGone('marsh') ? 0 : 0.25);   // ilk dönüşte başında Marsh vardır, para almaz
    P.money -= lost;
    this.scars = Math.min(30, (this.scars || 0) + 3);
    // omzundaki yük (ceset, bağlı kişi, leş) düştüğün yerde kalır; kement de elinden kaymıştır
    this.dropCarry(true);
    if (P.rope) P.releaseRope();
    P.x = doc.door.x; P.y = doc.door.y + 10;
    if (P.riding) P.dismount();
    P.hp = P.maxHp * 0.6; P.hunger = Math.max(P.hunger, 50); P.thirst = Math.max(P.thirst, 50); P.energy = Math.max(P.energy, 60); P.poison = 0; P.sick = 0; P.retchT = 0; P.faintCd = 0;
    this.heatLoad = this.coldLoad = 0;
    P.deadeye = false; this.dmgLog = [];
    this.law.level = 0;
    for (const e of this.ents) if (e.kind === 'npc' && (e.hostile || e.role === 'bandit')) e.remove = true;
    for (const e of this.ents) if (e.kind === 'animal' && e.state === 'attack') e.remove = true;
    this.advanceClock(18 * 60);
    this.cam.x = P.x; this.cam.y = P.y;
    this.state = 'play'; UI.scene.close(); setTimeout(() => Evrak.book(), 3000);
    Audio_.playMusic('explore');
    const msg = Tr`${t.n} doktoru seni ölümün kıyısından döndürdü. <b>${fmtMoney(lost)}</b> kaybettin ve vücudunda kalıcı izler kaldı (maks. sağlık -3).`;
    if (!this.hintOnce('death', msg, 9)) UI.help(msg, 9);
    this.saveGame(true);
    this.taleWake(doc);
  },
};
Object.defineProperties(G, Object.getOwnPropertyDescriptors(GameSystems));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(CarrySystems));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(LootSystems));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(CampingSystems));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(TownLifeSystems));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(DriveSystems));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(GroundworkSystems));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(MemorialSystems));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(KinSystems));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(GrowthSystems));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(FinaleSystems));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(CeremonySystems));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(GossipSystems));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(FavorSystems));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(FairSystems));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(FireSystems));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(MayorSystems));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(JailSystems));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(CrimeSystems));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(CompoundSystems));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(FactoryYard));   // fabrikanın ofisi, kantini, ambarı ve arabaları (js/factoryyard.js)
Object.defineProperties(G, Object.getOwnPropertyDescriptors(FactorySystems));   // büyük silah fabrikası (js/factory.js)
Object.defineProperties(G, Object.getOwnPropertyDescriptors(PrisonSystems));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(WillSystems));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(CrimeMind));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(DailySystems));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(RemainSystems));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(BlazeSystems));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(FireToolSystems));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(SabotageSystems));
for (const S of [BankSystems, MagnateSystems, MailSystems, ParleySystems, SuccessionSystems, GangSystems, FoundSystems]) Object.defineProperties(G, Object.getOwnPropertyDescriptors(S));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(PlotSystems));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(CitySystems));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(NpcNav));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(NpcMind));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(DialogSystems));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(NpcSense));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(NpcCombat));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(NpcMorale));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(NpcCamp));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(NpcActs));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(WorldSave));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(BizSystems));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(BizCore));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(FirmSystems));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(BizDesk));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(BizFurnUse));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(BizDeco));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(TycoonSystems));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(InfluenceSystems));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(LawWordSystems));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(WardrobeSystems));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(HorseSystems));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(GuardSystems));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(FeudSystems));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(RoadEventSystems));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(EncounterSystems));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(BodySystems));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(HighGround));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(HaulSystems));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(LegendSystems));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(RailSystems));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(TrainRideSystems));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(BrawlSystems));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(HunterSystems));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(PokerSystems));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(BinocSystems));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(HomeSystems));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(TownHomeSystems));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(UnlockSystems));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(RestSystems));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(JailCineSystems));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(HotelSystems));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(UpFloorSystems));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(OwnShop));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(RuinSystems));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(EstateSystems));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(HeirloomSystems));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(DevSystems));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(DevWorldSystems));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(RoadWideSystems));
Object.defineProperties(G, Object.getOwnPropertyDescriptors(FuelSystems));   // otomobilin benzini ve istasyonlar (js/fuel.js)
Object.defineProperties(G, Object.getOwnPropertyDescriptors(TaleSystems));
