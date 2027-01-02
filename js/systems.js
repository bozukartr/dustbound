'use strict';
/* ==========================================================
   FRONTIER'S END — oyun sistemleri (G nesnesine eklenir)
   zaman, hava, sıcaklık, hayatta kalma, kanun, doğma,
   etkileşim, rastgele olaylar, başarımlar, yetenekler
   ========================================================== */

const ALWAYS_OPEN = new Set(['saloon', 'hotel', 'sheriff', 'station', 'church', 'mine', 'lumber', 'docks', 'ranch', 'stable', 'barn', 'cantina', 'gambling', 'warehouse', 'club']);   // gece de açık binalar
const MIN_PER_SEC = 2.2; // gerçek saniye başına oyun dakikası
const TRUCE_SEC = 30;    // aranan oyuncu şerif ofisine girince kanunun ateş etmeden teslim olmasını beklediği süre (sn)
/* Hayatta kalma ayarları (tehlike kartı da bunları okur). Süreler oyun dakikası, can oranları en yüksek cana göre. */
const SURV = {
  WARM_CAP: 26,                 // ateş ve sıcak yemek hissedilen sıcaklığı yalnızca bu dereceye dek yükseltir (ateş başında sıcaktan bunalınmaz)
  LOAD2: 1, LOAD3: 2.5, LOAD_MAX: 3,   // sıcak/soğuk yükü: 2. aşama (bitkinlik) ve 3. aşama (sıcak çarpması/donma) eşikleri, tavan
  GAIN: [0.2, 0.6],             // maruz kalırken oyun saatinde biriken yük: a + b × şiddet (şiddet 0-1)
  REC: 0.5, REC_FAST: 1.5,      // maruz kalmayınca saatte azalan yük; içeride, ateş başında (soğuk), suda ya da serinlemişken (sıcak) hızlı
  HEAT_DMG: [3, 7], COLD_DMG: [3, 9],  // 3. aşamada, maruz kaldıkça oyun saatinde giden can: a + b × şiddet
  DRINK: 0.4, WARM: 0.4,        // su içmek sıcak yükünü, sıcak yiyecek/içecek soğuk yükünü bu kadar azaltır
  STAGE2_SPD: 0.88, STAGE2_AIM: 1.5,   // 2. aşamada yürüyüş hızı ve nişan dağılımı çarpanı
  POISON_MIN: 360, POISON_MORE: 120, POISON_MAX: 720,   // yılan sokması: ilk sokmada, zehirliyken her yeni sokmada eklenen süre, tavan
  POISON_HP: 16,                // tam güçteki zehrin (kalan süre ≥ ilk sokma) oyun saatinde götürdüğü can; zehir azaldıkça zayıflar
  POISON_FLOOR: 0.15,           // zehir tek başına canı bu oranın altına indirmez
  HUNGER_HP: 2, THIRST_HP: 4, TIRED_HP: 3, SICK_HP: 2.5,   // sıfıra inen ihtiyaçların ve hastalığın oyun saatinde götürdüğü can
  FAINT_HP: 0.1, FAINT_WAKE: 0.15, FAINT_CD: 720, FAINT_FEE: 3, FAINT_H: [2, 4],   // bayılma: can oranı, kendine gelince en az can, yeniden bayılamama süresi, doktor ücreti, baygın kalınan saat
};

/* Oyuncunun kampı: near: kur tuşuna basınca menünün açıldığı uzaklık (px); see: kampı "gördüğün" uzaklık; lose: görülmeden
   geçince haydutların yerleşebildiği süre (oyun dakikası); far: oyuncu en az bu kadar uzaktayken; perHour: o zaman her oyun
   saati ele geçirilme olasılığı; pid0: eski kamplardan doğan haydut kamplarının POI kimliklerinin başlangıcı; rail: kampın
   demiryolu hattına en az uzaklığı (px) */
const CAMP_OWN = { near: 120, see: 700, lose: 2880, far: 1600, perHour: 0.05, pid0: 50000, rail: 96 };

/* Kapı kırma (breakDoor): basılı tutma, ilk vuruş, vuruş arası, omuz atma süresi, vuruş sayısı, son vuruştan sonra */
const DOOR_BASH = { HOLD: 0.5, FIRST: 0.12, GAP: 0.42, LUNGE: 0.3, HITS: 3, AFTER: 0.5 };
/* Kanun takviyesi (aranırken, lawUpdate): yeni kanun adamı oyuncunun dibinde ya da ekranında "yoktan" belirmez. En az
   MIN px uzakta ve ekranın (PAD payıyla) dışında doğar, atlıdır; en yakın şerif ofisinin bulunduğu kasabanın yönünden
   (oradan atla gelir) R uzaklıklarında yer aranır. Oyuncu SEEN sn'den beri görülmüyorsa takviye oyuncunun şimdiki yerine
   değil son görüldüğü yere gelir (orayı arar); arama çemberinin dışına çıkıp gözden kaybolan oyuncuya hiç takviye gelmez
   (kaçışın süresi işler) */
const LAW_SPAWN = { MIN: 520, R: [560, 680, 800], SEEN: 3, PAD: 60 };
const GameSystems = {
  /* ================= ZAMAN ================= */
  get dpy() { return paceOf(this.pace).dpy; },
  get dpe() { return this.dpy * PACE_ECO; },   // para işlerinin yılı (js/data.js)
  /* yaşlanma hızı oyun sırasında değişir: bugünkü yaş, tarih ve mevsim yerinde kalır */
  paceSet(id) { const c = this.cal || [[0, this.dpy, 0]]; this.pace = id; this.cal = calTurn(c, this.day, this.dpy); },
  /* takvim (js/data.js calOf): d. günde geçmiş yıl, takvim yılı, yılın kaçıncı günü; a gününden b gününe geçen yıl */
  yearsAt(d = this.day) { return calYears(this.cal, this.dpy, d); },
  yearAt(d) { return START_YEAR + Math.floor(this.yearsAt(d)); },
  yearDay(d = this.day) { if (!this.cal) return d % this.dpy; const [, n, s] = calSeg(this.cal, d); return (d + s) % n; },
  yearsBetween(a, b) { return this.yearsAt(b) - this.yearsAt(a) + 1e-9; },
  get day() { return Math.floor(this.clock / 1440); },
  get hour() { return (this.clock / 60) % 24; },
  get age() { return START_AGE + this.yearsPassed(); },
  get year() { return START_YEAR + this.yearsPassed(); },
  get season() { return Math.floor((this.yearDay() / this.dpy) * 4) % 4; },
  get isNight() { const h = this.hour; return h < 5.5 || h > 20.5; },
  get daylight() {
    const h = this.hour;
    if (h < 4.5 || h > 21.5) return 0;
    if (h < 7) return (h - 4.5) / 2.5;
    if (h > 19) return (21.5 - h) / 2.5;
    return 1;
  },
  timeStr() { const h = Math.floor(this.hour), m = Math.floor(this.clock % 60); return pad2(h) + ':' + pad2(m); },
  dateStr() { return Tr`${SEASONS[this.season]} ${this.year} • Gün ${this.yearDay() + 1}`; },

  /* live: oyun kendi akışında (bekleme, yolculuk değil): gün dönümünün kaydı sonraki kareye kalır */
  advanceClock(mins, live) {
    const prevDay = this.day, prevAge = this.age;
    this.clock += mins;
    this.haulTick(mins);
    if (this.homeRenoTick) this.homeRenoTick(mins);   // evin bölmelerini ören ustalar (js/homestead.js)
    if (this.day !== prevDay) for (let d = prevDay + 1; d <= this.day; d++) this.onNewDay(d, d === this.day, live);
    this.bizTick();   // dükkânların müşterisi, üretimi, teslimatı (js/bizcore.js)
    if (this.age !== prevAge) for (let a = prevAge + 1; a <= this.age; a++) this.onBirthday(a);
    this.devAnnounce();
  },
  /* last: birden çok gün birden geçerken (bekleme, yolculuk) kayıt yalnızca son günde alınır */
  onNewDay(d, last = true, live = false) {
    this.census(d-1);
    if (last) this.ruinDayTick();   // arka ofisler yeniden dolu, kırılan kapılar onarıldı (js/ruins.js)
    if (this.yearDay(d) === 0) this.devYear(this.yearAt(d));   // yıl dönümü: kasabaların gelişimi
    if (last && this.woodlots.size) Woodcutting.regrow(d);
    if (last && this.burnt && this.burnt.size) this.blzRegrow(d);   // yanan ağaçlar yeniden yeşerir (js/blaze.js)
    this.settleDay(d);
    this.lifeDay(d);   // yaşlanma, evlilik, doğum, ölüm (js/families.js)
    this.memorialDay(d);
    if (this.world && this.world.setSeason(this.season)) {
      const msg = [Tr('İlkbahar geldi. Karlar eriyor, ovalar yeşeriyor.'), Tr('Yaz geldi. Güneş yakıyor, suyunu eksik etme.'), Tr('Sonbahar geldi. Yapraklar sararıyor, geceler serinliyor.'), Tr('Kış geldi. Kuzey ve ovalar karla örtüldü.')][this.season];
      UI.toast(SEASONS[this.season], msg, 'ok');
    }
    // mülk geliri
    let inc = 0;
    for (const id of this.props) { const P = PROPERTIES.find(p => p.id === id); if (P && P.income) inc += P.income; }
    if (inc > 0) { inc *= this.hasPerk('tycoon') ? 1.5 : 1; this.bank += inc; UI.feed(Tr`🏠 Mülk geliri bankaya yatırıldı: ${fmtMoney(inc)}`); this.stats.earned += inc; }
    this.bizDaily(d); this.bizBuildTick(); this.tycoonDaily(d); this.haulDaily(); this.homeDaily(); this.hsaleDaily(); this.estateDaily(); this.infDaily(d); this.guardDaily(); this.gangDaily(); this.fndDaily(); this.mailDaily(); this.acctDaily();
    this.bounties = null; // ilanlar yenilenir
    const L = this.player.look;
    if (L.sex === 'm' && L.beard > 0) { L.beardLen = Math.min(1, (L.beardLen || 0.3) + 0.08); this.player._lk = null; }
    this.dailyTalk = {};
    if (last) this.finDaily(d);   // ömrün sonu (js/finale.js)
    if (last) { if (live) this.soon(() => { if (this.state === 'play') this.saveGame(true); }); else this.saveGame(true); }
  },
  soon(f) { this._soon.push(f); },
  onBirthday(age) {
    if (age >= 33) this.hintOnce('aging', Tr('Yaşın ilerliyor: dayanıklılığın her yıl biraz azalır.'), 8);
    UI.toast(Tr`${age} Yaşındasın`, pick([Tr('Doğum günün kutlu olsun.'), Tr('Bir yıl daha geride kaldı.'), Tr('Batı seni yaşlandırıyor ama yıkamıyor.'), Tr('Zaman akıp gidiyor.')]), 'year');
    this.qEvent('birthday', age);
    // yaşlılık hastalıkları
    if (age >= 62 && Math.random() < 0.15 + (age - 62) * 0.012) {
      this.sicken(30, Tr('Hastalandın. Doktora görün ya da tonik iç.'), 8);
    }
    // aile
    if (this.family.spouse && this.family.children.length < 4 && Math.random() < 0.4 && age < 58) {
      const sex = chance(0.5) ? 'm' : 'f';
      const name = pick(NAMES[sex]);
      this.family.children.push({ name, sex, born: this.year });
      this.stats.children = this.family.children.length;
      UI.toast(Tr('Bir Çocuğun Oldu!'), Tr`${name} dünyaya geldi.`, 'family');
    }
    if (this.bank > 0) this.bankMove('int', bizR2(this.bank * BANKING.rate));
  },

  /* ================= HAVA ================= */
  weatherUpdate(dtMin) {
    const W = this.weather;
    W.t -= dtMin;
    if (W.t <= 0) {
      const s = this.season;
      const r = Math.random();
      const wet = [0.35, 0.2, 0.35, 0.45][s];
      let type = 'clear';
      if (r < wet * 0.2) type = 'storm'; else if (r < wet * 0.65) type = 'rain'; else if (r < wet + 0.2) type = 'cloudy'; else if (r < wet + 0.26) type = 'fog';
      W.type = type; W.t = rnd(90, 360);
    }
    const tgt = W.type === 'storm' ? 1 : W.type === 'rain' ? 0.6 : 0;
    W.i = lerp(W.i, tgt, Math.min(1, dtMin * 0.02));
    W.cloud = lerp(W.cloud, W.type === 'clear' ? 0 : W.type === 'fog' ? 0.4 : W.type === 'cloudy' ? 0.5 : 0.8, Math.min(1, dtMin * 0.02));
    W.fogI = lerp(W.fogI || 0, W.type === 'fog' ? 1 : 0, Math.min(1, dtMin * 0.02));
  },
  /* Bir noktadaki hava: genel hava durumu, çevrenin zemin karışımı ve iklimle harmanlanır.
     Kar, toz ve yağmur oranları keskin sınır yerine geçiş bölgesinde karışır. */
  localWeather(px, py) {
    const W = this.weather, Wd = this.world;
    const h = Wd.climateAt(px, py);
    const out = { rain: 0, snow: 0, dust: 0, fog: 0, cloud: W.cloud, storm: W.type === 'storm' && W.i > 0.6 };
    const snowF = Wd.areaFrac(px, py, T.SNOW, T.SNOWCLIFF), dryF = Wd.areaFrac(px, py, T.DESERT, T.REDROCK, T.MESA);
    // soğuk: iklim eşiğinin çevresinde yumuşak; karlı zemin baskınsa tam
    const cold = Math.max(clamp((0.27 - h) / 0.06, 0, 1), this.season === 3 ? clamp((SNOW_LINE + 0.03 - h) / 0.06, 0, 1) : 0, clamp(snowF * 2 - 0.2, 0, 1));
    const dry = clamp(dryF * 2 - 0.2, 0, 1) * clamp((h - 0.52) / 0.06, 0, 1) * (1 - cold);
    if (W.i > 0.05) {
      const storm = W.type === 'storm' ? 1 : 0;
      out.snow = W.i * cold;
      out.dust = W.i * dry * storm;
      out.rain = W.i * ((1 - cold - dry) + dry * (1 - storm) * 0.15);
    }
    let fog = W.fogI || 0;
    const hr = this.hour;
    const swampF = clamp(Wd.areaFrac(px, py, T.SWAMP, T.MUD) * 2, 0, 1), forestF = clamp(Wd.areaFrac(px, py, T.FOREST) * 2, 0, 1);
    if (hr < 9 || hr > 21) fog = Math.max(fog, 0.6 * swampF);
    if (hr > 5 && hr < 8) fog = Math.max(fog, 0.35 * forestF);
    out.fog = fog;
    return out;
  },
  /* Oyuncunun havası: hedef havaya birkaç saniyede yumuşakça yaklaşır (ışınlanma ve yüklemede hemen) */
  envTick(dt) {
    const P = this.player, tgt = this.localWeather(P.x, P.y), env = this.envCache;
    const jump = !env || !this._envAt || dist(P.x, P.y, this._envAt[0], this._envAt[1]) > 800;
    this._envAt = [P.x, P.y];
    if (jump) return (this.envCache = tgt);
    const k = 1 - Math.exp(-dt / 5);
    for (const key of ['rain', 'snow', 'dust', 'fog', 'cloud']) env[key] += (tgt[key] - env[key]) * k;
    env.storm = tgt.storm;
    return env;
  },
  ambientTemp(px, py) {
    const Wd = this.world, h = Wd.climateAt(px, py);
    const t = Wd.tileAtPx(px, py), F = (...ts) => Wd.areaFrac(px, py, ...ts);
    const sun = Math.max(0, Math.sin((this.hour - 6) / 12 * Math.PI));
    let T0 = -4 + h * 36 + sun * 4;
    // zemin etkileri çevrenin karışımıyla orantılı (bölge sınırında sıcaklık yavaşça değişir)
    T0 -= 5 * F(T.ROCK, T.CLIFF, T.MESA, T.SNOWCLIFF);
    T0 -= 5 * F(T.SNOW);
    T0 += 3 * F(T.DESERT, T.REDROCK);
    // suyun içindeyken: serin su ya da kaplıca
    if (t === T.WATER) T0 -= 2;
    if (t === T.HOTWATER) T0 += 25;
    T0 += SEASON_TEMP[this.season];
    const dry = clamp((h - 0.57) / 0.06, 0, 1) * F(T.DESERT, T.REDROCK, T.SAND, T.DRY);
    T0 -= (1 - this.daylight) * (8 + 9 * dry);
    const lw = this.envCache || { rain: 0, snow: 0 };
    T0 -= lw.rain * 4 + lw.snow * 6;
    return T0;
  },

  /* ================= HAYATTA KALMA =================
     travel: trende, posta arabasında ya da faytonda geçen süre (içerisi gibi korunaklı; yolda bayılıp ölünmez) */
  survivalUpdate(dtMin, sleeping, travel) {
    const P = this.player;
    const hours = dtMin / 60;
    const surv = 1 - this.skill('survival') * 0.04;
    // sıcaklık
    const amb = this.ambientTemp(P.x, P.y);
    let felt = amb;
    if (P.coat) felt += ITEMS[P.coat].coat.warm;
    if (P.masked && ITEMS[P.mask].warm) felt += ITEMS[P.mask].warm;   // yün atkı, çöl atkısı
    if (P.coolT > 0 && amb > 20) felt -= 7;   // sarsaparilla: sıcakta serinletir
    // ateş (checkFire: yakınlığa göre) ve sıcak yemek ısıtır ama yalnızca rahat bir sıcaklığa dek: ateş başında sıcaktan bunalınmaz
    const warm = (this.fireHeat || 0) + (P.warmBuff > 0 ? 8 : 0);
    if (warm > 0 && felt < SURV.WARM_CAP) felt = Math.min(SURV.WARM_CAP, felt + warm);
    if (P.look.hat === 'wide' && amb > 28) felt -= 2;
    if (this.envCache && this.envCache.rain > 0.3 && !(P.coat && ITEMS[P.coat].coat.rain) && !this.insideB && !travel) felt -= 3;
    if (this.insideB || travel) felt = lerp(felt, 21, 0.6); // iç mekân: rüzgâr ve güneşten korunur
    if (sleeping) felt = Math.max(felt, this._bedW === undefined ? 18 : this._bedW);
    // hissedilen sıcaklık yavaşça değişir: ateşe yaklaşınca ısınmak, uzaklaşınca soğumak zaman alır (~20 oyun dakikası)
    if (!this._feltOk || dtMin > 30) { this.feltTemp = felt; this._feltOk = true; }
    else this.feltTemp += (felt - this.feltTemp) * (1 - Math.exp(-dtMin / 20));
    felt = this.feltTemp;
    const coldT = 3 - (this.hasPerk('cold') ? 6 : 0) - this.skill('survival') * 0.4;
    const hotT = 33 + (this.hasPerk('desert') ? 6 : 0) + this.skill('survival') * 0.4;
    this.coldness = clamp((coldT - felt) / 14, 0, 1);
    this.hotness = clamp((felt - hotT) / 12, 0, 1);
    // sıcak ve soğuk yükü: zararı anlık sıcaklık değil, birikmiş maruziyet verir (aşamalar: heatStage, coldStage)
    const t = this.world.tileAtPx(P.x, P.y);
    this.heatLoad = this.loadStep(this.heatLoad, this.hotness, hours, this.loadFast('heat', travel, t));
    this.coldLoad = this.loadStep(this.coldLoad, this.coldness, hours, this.loadFast('cold', travel, t));
    const act = P.sprinting ? 1.5 : 1;
    const sl = sleeping ? 0.5 : 1;
    // 1. aşama: sıcakta susuzluk, soğukta açlık hızlanır
    P.hunger = Math.max(0, P.hunger - 2.8 * hours * surv * act * sl * (1 + this.coldness * 0.5));
    P.thirst = Math.max(0, P.thirst - 4 * hours * surv * act * sl * (1 + this.hotness * 1.5));
    if (!sleeping) P.energy = Math.max(0, P.energy - 3.4 * hours * (P.drunk > 40 ? 1.5 : 1));
    P.clean = Math.max(0, P.clean - 1 * hours);
    P.drunk = Math.max(0, P.drunk - 25 * hours);
    P.warmBuff = Math.max(0, P.warmBuff - dtMin);
    for (const k of ['immuneT', 'limberT', 'coolT', 'faintCd']) if (P[k] > 0) P[k] = Math.max(0, P[k] - dtMin);
    P.deCore = Math.max(0, P.deCore - 1.2 * hours * (this.hasPerk('deadeye') ? 0.6 : 1));
    if (P.sick > 0) P.sick = Math.max(0, P.sick - hours);
    // bölge istatistikleri
    if (t === T.DESERT || t === T.REDROCK) this.stats.hoursDesert += hours;
    if (amb < 2) this.stats.hoursCold += hours;
    // sağlık: yenilenme, hayatta kalma hasarı ve zehir (tehlike kartının tahmini de aynı adımı kullanır)
    const hp0 = P.hp, s = { hp: P.hp, sick: P.sick, poison: P.poison, painT: P.painT, heatLoad: this.heatLoad, coldLoad: this.coldLoad };
    const r = this.hpStep(s, dtMin, sleeping);
    P.poison = s.poison; P.painT = s.painT;
    if (r.pd > 0) this.logHurt('zehir', r.pd);
    if (r.dmg > 0) for (const k in r.parts) this.logHurt(k, Math.min(P.hp, r.parts[k] * hours));
    let hp = s.hp;
    if (travel) hp = Math.max(hp, Math.min(hp0, P.maxHp * SURV.FAINT_HP));   // yolculukta yol arkadaşları ayakta tutar
    P.hp = hp;
    if (r.dmg > 0 && !travel && hp < hp0 && hp <= P.maxHp * SURV.FAINT_HP && !(P.faintCd > 0)) { P.hp = Math.max(1, hp); this.faint(r.key); return; }
    if (P.hp <= 0) { P.hp = 0; this.playerDied(r.key || 'zehir'); }
  },
  /* Yükün bir adımı: maruz kalırken birikir, kalmayınca azalır (fast: hızlı toparlanma) */
  loadStep(L, e, hours, fast) {
    if (e > 0) return Math.min(SURV.LOAD_MAX, (L || 0) + (SURV.GAIN[0] + SURV.GAIN[1] * e) * hours);
    return Math.max(0, (L || 0) - (fast ? SURV.REC_FAST : SURV.REC) * hours);
  },
  /* Yük hızlı mı azalır: içeride ya da yolculukta her ikisi; ateş başında ya da ısınmışken soğuk; suyun içinde ya da serinlemişken sıcak */
  loadFast(kind, travel, tile) {
    const P = this.player;
    if (this.insideB || travel) return true;
    return kind === 'cold' ? !!this.nearFire || P.warmBuff > 0 : tile === T.WATER || P.coolT > 0;
  },
  /* Aşama: 3 (yük ≥ LOAD3: can gider), 2 (yük ≥ LOAD2: bitkinlik), 1 (şu an maruz kalıyorsun), 0 */
  stageOf(L, e) { return L >= SURV.LOAD3 ? 3 : L >= SURV.LOAD2 ? 2 : e > 0 ? 1 : 0; },
  get heatStage() { return this.stageOf(this.heatLoad, this.hotness); },
  get coldStage() { return this.stageOf(this.coldLoad, this.coldness); },
  /* 2. aşama ve sonrası: yürüyüş yavaşlar, nişan titrer, can kendiliğinden dolmaz */
  get worn() { return this.heatLoad >= SURV.LOAD2 || this.coldLoad >= SURV.LOAD2; },
  /* Canın bir adımı: yenilenme, hayatta kalma hasarı ve zehir. survivalUpdate ve ölüm tahmini aynı hesabı kullanır.
     s: { hp, sick, poison, painT, heatLoad, coldLoad } yerinde değişir; memo verilirse oranlar duruma göre önbelleklenir. */
  hpStep(s, dtMin, sleeping, memo) {
    const P = this.player, hours = dtMin / 60;
    const mk = memo && `${s.sick > 0}|${s.poison > 0}|${this.stageOf(s.heatLoad, 0)}|${this.stageOf(s.coldLoad, 0)}`;
    const r = memo ? (memo[mk] || (memo[mk] = this.survRates(sleeping, s))) : this.survRates(sleeping, s);
    s.hp = Math.min(P.maxHp, s.hp + r.reg * hours) - r.dmg * hours;
    // zehir: başta güçlü, kalan süreyle orantılı zayıflar; tek başına canı POISON_FLOOR'un altına indirmez; laudanum acısını uyuşturur
    let pd = 0;
    if (s.poison > 0) {
      const m = Math.min(dtMin, s.poison), a = Math.min(2, s.poison / SURV.POISON_MIN), b = Math.min(2, (s.poison - m) / SURV.POISON_MIN);
      pd = SURV.POISON_HP * (a + b) / 2 * m / 60 * (s.painT > 0 ? 0.6 : 1);
      pd = Math.max(0, Math.min(pd, s.hp - P.maxHp * SURV.POISON_FLOOR));
      s.hp -= pd;
      s.poison = Math.max(0, s.poison - dtMin);
    }
    if (s.painT > 0) s.painT = Math.max(0, s.painT - dtMin);
    return { reg: r.reg, dmg: r.dmg, key: r.key, parts: r.parts, pd };
  },
  /* Oyun saati başına can yenilenmesi ve hayatta kalma hasarı (açlık, susuzluk, sıcak çarpması, donma, bitkinlik, hastalık).
     s: durum (varsayılan oyuncunun şu anki durumu; tahmin kendi kopyasını verir) */
  survRates(sleeping, s) {
    const P = this.player;
    const sick = s ? s.sick : P.sick, poison = s ? s.poison : P.poison;
    const hL = s ? s.heatLoad : this.heatLoad, cL = s ? s.coldLoad : this.coldLoad;
    let reg = 0;
    // 2. aşamada (bitkinlik), hastayken ya da zehirliyken can kendiliğinden dolmaz
    if (P.hunger > 20 && P.thirst > 20 && P.energy > 10 && sick <= 0 && !(poison > 0) && hL < SURV.LOAD2 && cL < SURV.LOAD2) {
      reg = 7 + (P.hunger > 60 && P.thirst > 60 ? 6 : 0) + (sleeping ? 8 : 0);
      if (this.hasPerk('married')) reg *= 1.25;
    }
    const parts = {};   // can/oyun saati, kaynak kaynak
    if (P.hunger <= 0) parts.hunger = SURV.HUNGER_HP;
    if (P.thirst <= 0) parts.thirst = SURV.THIRST_HP;
    // 3. aşama: yalnızca hâlâ maruz kalırken can gider (gölgeye ya da ateşe ulaşınca durur)
    if (cL >= SURV.LOAD3 && this.coldness > 0) parts.cold = SURV.COLD_DMG[0] + SURV.COLD_DMG[1] * this.coldness;
    if (hL >= SURV.LOAD3 && this.hotness > 0) parts.heat = SURV.HEAT_DMG[0] + SURV.HEAT_DMG[1] * this.hotness;
    if (P.energy <= 0) parts.tired = SURV.TIRED_HP;
    if (sick > 0) parts.sick = SURV.SICK_HP;
    let dmg = 0;
    for (const k in parts) dmg += parts[k];
    // ölüm sebebi önceliği: sıcak, soğuk, susuzluk, açlık; bunlar yoksa bitkinlik, hastalık
    const key = parts.heat ? 'heat' : parts.cold ? 'cold' : parts.thirst ? 'thirst' : parts.hunger ? 'hunger' : parts.tired ? 'tired' : parts.sick ? 'sick' : null;
    return { reg, dmg, key, parts };
  },
  /* Bu gidişle bayılmaya ya da ölüme kalan süre (gerçek saniye): oyunun kendi adımıyla (hpStep) yarım saat ileriye
     bakılır; sıcak/soğuk yükü şimdiki sıcaklıkla birikir ya da azalır, zehir ve hastalık geçer. ttd: kalan süre (yarım
     saatte bir şey olmuyorsa null); faint: önce bayılırsın (yakın zamanda bayılmadıysan); low: canın ineceği en düşük oran. */
  dangerForecast() {
    const P = this.player, dm = MIN_PER_SEC, k = dm / 60;   // gerçek saniyede geçen oyun dakikası / saati
    const t0 = this.world.tileAtPx(P.x, P.y), fh = this.loadFast('heat', false, t0), fc = this.loadFast('cold', false, t0);
    const s = { hp: P.hp, sick: Math.max(0, P.sick), poison: Math.max(0, P.poison), painT: Math.max(0, P.painT), heatLoad: this.heatLoad || 0, coldLoad: this.coldLoad || 0 };
    const faintHp = P.faintCd > 0 ? -1 : P.maxHp * SURV.FAINT_HP, memo = {};
    let low = s.hp;
    for (let t = 0; t < 1800; t++) {
      s.heatLoad = this.loadStep(s.heatLoad, this.hotness, k, fh); s.coldLoad = this.loadStep(s.coldLoad, this.coldness, k, fc);
      if (s.sick > 0) s.sick = Math.max(0, s.sick - k);
      const h0 = s.hp, r = this.hpStep(s, dm, false, memo);
      if (r.dmg > 0 && s.hp < h0 && s.hp <= faintHp) return { ttd: t + (h0 - faintHp) / Math.max(1e-6, h0 - s.hp), low: SURV.FAINT_HP, faint: true };
      if (s.hp <= 0) return { ttd: t + h0 / Math.max(1e-6, h0 - s.hp), low: 0 };
      low = Math.min(low, s.hp);
      // can götüren bir şey kalmadı ve kalmayacak: zehir, hastalık bitti; yük 3. aşamaya ulaşmayacak
      const rising = (this.hotness > 0 && s.heatLoad < SURV.LOAD3) || (this.coldness > 0 && s.coldLoad < SURV.LOAD3);
      if (s.poison <= 0 && s.sick <= 0 && r.dmg <= 0 && !rising) break;
    }
    return { ttd: null, low: clamp(low / P.maxHp, 0, 1) };
  },
  consume(id) {
    const P = this.player, it = ITEMS[id];
    if (!it || !P.has(id)) return false;
    const e = it.e || {};
    if (it.c === 'horse') return this.useHorseItem(id);
    if (it.c === 'clothing') return this.equipClothing(id);
    if (P.swims && Juice.actOf(id, it)[0] === 'smoke') { UI.feed(Tr('Suyun içinde yanmaz.'), 'warn'); return false; }
    if (id === 'binoculars') { this.toggleBinoc(); return true; }
    if (id === 'stakes') { this.useStakes(); return true; }
    if (id === 'lockpick') { UI.feed(Tr('Maymuncuğu kilitli ya da kapalı bir kapının önünde kullan.'), 'warn'); return false; }
    if (it.autoUse || id === 'region_map') { this.useRegionMap(); P.removeItem(id); return true; }
    if (id === 'treasure_map') { UI.showTreasureMap(); return true; }
    if (!it.e) { UI.feed(Tr('Bu eşya kullanılamaz.'), 'warn'); return false; }
    P.removeItem(id, 1);
    { const [k, col] = Juice.actOf(id, it); Juice.act(P, k, col); }   // eli ağzına götürür (js/juice.js)
    const mult = it.c === 'food' && this.hasPerk('eater') ? 1.2 : 1;
    if (e.hunger) P.hunger = clamp(P.hunger + e.hunger * mult, 0, 100);
    if (e.thirst) P.thirst = clamp(P.thirst + e.thirst * mult, 0, 100);
    if (e.health) P.hp = clamp(P.hp + e.health * mult, 0, P.maxHp);
    if (e.stamina) P.sta = clamp(P.sta + e.stamina, 0, P.maxSta);
    if (e.energy) P.energy = clamp(P.energy + e.energy, 0, 100);
    if (e.deadeye) { P.de = clamp(P.de + e.deadeye, 0, 100); P.deCore = clamp(P.deCore + e.deadeye * 0.5, 0, 100); }
    if (e.drunk) P.drunk = clamp(P.drunk + e.drunk, 0, 100);
    if (e.clean) { P.clean = clamp(P.clean + e.clean, 0, 100); UI.feed(Tr('Köpürte köpürte yıkandın; mis gibi kokuyorsun.')); }
    if (e.warmth) { P.warmBuff = Math.max(P.warmBuff, e.warmth * 4); this.warmUp(); }
    if (e.thirst > 0 && !e.drunk) this.coolDown();
    if (e.cure) { if (P.sick > 0) UI.feed(Tr('Kendini daha iyi hissediyorsun.')); P.sick = 0; }
    if (e.poison) { if (P.poison > 0) UI.feed(Tr('Zehir etkisini yitirdi.')); P.poison = 0; }
    // süreli etkiler (oyun dakikası)
    if (e.immune) P.immuneT = Math.max(P.immuneT, e.immune * 60);
    if (e.pain) P.painT = Math.max(P.painT, e.pain * 60);
    if (e.limber) P.limberT = Math.max(P.limberT, e.limber * 60);
    if (e.cool) P.coolT = Math.max(P.coolT, e.cool * 60);
    if (e.sober && P.drunk > 0) { P.drunk = 0; UI.feed(Tr('Burnun yandı, başın bir anda açıldı.')); }
    if (it.raw && Math.random() < it.raw * (this.hasPerk('eater') ? 0.5 : 1)) this.sicken(8, Tr('Çiğ et dokundu. Hastasın.'));
    const liquid = e.thirst > 0 && !e.hunger || e.drunk;
    if (it.c === 'food') { this.qEvent('eat', id); this.stat('eaten', 1); Audio_.play(liquid ? 'drink' : 'eat'); }
    else if (!(liquid && Audio_.play('drink'))) Audio_.ui('pick');
    UI.feed(Tr`${Icons.item(id, 'ic inl')} ${it.n} kullanıldı`);
    return true;
  },
  /* Hastalık kapma: kinin etkisi sürerken hastalanmazsın */
  /* Su içmek sıcak yükünü, sıcak bir şey yiyip içmek soğuk yükünü biraz azaltır */
  coolDown() { this.heatLoad = Math.max(0, (this.heatLoad || 0) - SURV.DRINK); },
  warmUp() { this.coldLoad = Math.max(0, (this.coldLoad || 0) - SURV.WARM); },
  sicken(v, msg, t = 5) {
    const P = this.player;
    if (P.immuneT > 0) return false;
    P.sick = Math.max(P.sick, v);
    if (msg && !this.hintOnce('sick', msg, t)) UI.help(msg, t);
    return true;
  },
  drinkCanteen() {
    const P = this.player;
    if (!P.has('canteen')) { UI.feed(Tr('Mataran yok.'), 'warn'); return; }
    if (P.canteen <= 0) { UI.feed(Tr('Matara boş. Bir kuyu ya da nehirde doldur.'), 'warn'); return; }
    P.canteen--; P.thirst = Math.min(100, P.thirst + 32);
    Juice.act(P, 'canteen');
    this.coolDown();
    Audio_.play('drink');
    UI.feed(Tr`🫗 Matara: ${P.canteen}/${CANTEEN_MAX}`);
  },
  equipClothing(id) {
    const P = this.player, it = ITEMS[id];
    if (it.coat) {
      if (P.coat === id) { P.coat = null; UI.feed(Tr`${it.n} çıkarıldı`); }
      else { P.coat = id; UI.feed(`${it.n} giyildi`); }
    } else if (it.mask) {
      this.toggleMask(id);
    } else if (it.wear) {
      this.wearItem(id);
    } else if (it.hat) {
      P.look.hat = P.look.hat === it.hat ? 'none' : it.hat;
      UI.feed(P.look.hat === 'none' ? Tr('Şapka çıkarıldı') : Tr`${it.n} takıldı`);
    }
    P._lk = null;
    return true;
  },
  useHorseItem(id) {
    const h = this.horse, P = this.player;
    if (!h || dist(P.x, P.y, h.x, h.y) > 40) { UI.feed(Tr('Atın yakınında olmalısın.'), 'warn'); return false; }
    if (id === 'horse_reviver') {
      if (!h.dead) { UI.feed(Tr('Atın ayakta.'), 'warn'); return false; }
      h.dead = false; h.hp = h.maxHp * 0.5; P.removeItem(id); UI.feed(Tr`${h.name} ayağa kalktı!`); Audio_.neigh(); return true;
    }
    if (h.dead) return false;
    P.removeItem(id);
    if (id === 'hay') { h.hp = Math.min(h.maxHp, h.hp + 40); h.sta = h.maxSta; h.addBond(6); }
    if (id === 'horseshoe') { h.shod = this.clock + 3 * 1440; UI.feed(Tr`🐴 ${h.name} yeni nallarını giydi: üç gün daha hızlı koşar.`); Audio_.play('anvil', { vol: 0.8 }); return true; }
    if (id === 'horse_tonic') { h.sta = h.maxSta; h.hp = Math.min(h.maxHp, h.hp + 15); }
    UI.feed(Tr`🐴 ${h.name} beslendi`);
    Audio_.neigh();
    return true;
  },
  useRegionMap() {
    const P = this.player;
    const t = this.nearestTown(P.x, P.y);
    this.revealAt(t.cx, t.cy, 200);
    UI.feed(Tr`📜 ${t.n} çevresinin haritası açıldı`);
  },

  /* ================= YETENEKLER / BAŞARIMLAR ================= */
  skill(k) { return this.skills[k] ? this.skills[k].lv : 1; },
  skillXp(k, xp) {
    const s = this.skills[k];
    if (!s || s.lv >= 10) return;
    s.xp += xp * (this.hasPerk('age30') ? 1.1 : 1);
    const need = Math.round(40 * Math.pow(s.lv, 1.5));
    if (s.xp >= need) {
      s.xp -= need; s.lv++;
      UI.toast(Tr`${SKILLS[k].n} Seviye ${s.lv}`, SKILLS[k].d, 'skill');
      Audio_.chime();
    }
  },
  stat(k, v) { this.stats[k] = (this.stats[k] || 0) + v; },
  hasPerk(id) { return !!this.achieved[id]; },
  checkAchievements() {
    const S = this.stats, P = this.player;
    S.maxCash = Math.max(S.maxCash || 0, P.money);
    S.maxHonor = Math.max(S.maxHonor || 0, this.honor);
    S.minHonor = Math.max(S.minHonor || 0, -this.honor);
    S.maxBounty = Math.max(S.maxBounty || 0, this.law.bounty);
    S.towns = this.visited.size;
    S.discoveries = this.discovered.size;
    S.properties = this.props.length;
    S.married = this.family.spouse ? 1 : 0;
    S.age = this.age;
    if (this.biz.length) { S.firmRank = this.firmLv() + 1; for (const z of this.biz) if (z.rat) S.maxStars = Math.max(S.maxStars || 0, z.rat >= 4.5 ? 5 : Math.floor(z.rat)); }
    for (const A of ACHIEVEMENTS) {
      if (this.achieved[A.id] || !A.s) continue;
      if ((S[A.s] || 0) >= A.v) this.unlock(A.id);
    }
  },
  unlock(id) {
    if (this.achieved[id]) return;
    const A = ACHIEVEMENTS.find(a => a.id === id);
    this.achieved[id] = this.day + 1;
    Platform.achievement(id);
    UI.toast(A.n, A.perk ? Tr('Kazanım: ') + A.perk : A.d, 'ach', id);
    Audio_.chime();
  },

  /* ================= ONUR / PARA ================= */
  addHonor(v) {
    if (v > 0 && this.hasPerk('samaritan')) v *= 1.5;
    if (v > 0) v *= 1 + this.skill('charisma') * 0.05;
    const before = this.honor;
    this.honor = clamp(this.honor + v, -100, 100);
    if (Math.abs(v) >= 1) UI.honorFlash(v > 0);
    return this.honor - before;
  },
  earn(v, why) {
    this.player.money += v;
    this.stats.earned += v;
    UI.gainMoney(v, why);
    Audio_.ui('cash');
  },
  spend(v) {
    if (this.player.money < v - 0.001) { UI.feed(Tr('Yeterli paran yok.'), 'warn'); Audio_.ui('error'); return false; }
    this.player.money -= v;
    return true;
  },
  priceMul(buying) {
    let m = 1;
    if (buying) {
      if (this.hasPerk('rich')) m *= 0.9;
      if (this.hasPerk('age50')) m *= 0.95;
      m *= 1 - this.skill('trade') * 0.02;
      if (this.honor > 50) m *= 0.95; else if (this.honor < -50) m *= 1.1;
      if (this.player.clean < 20) m *= 1.1;
      m *= this.mayPrice();   // kasabanın vergisi (js/mayor.js)
    } else {
      m *= 1 + this.skill('trade') * 0.025;
    }
    // dükkân sahibinin oyuncu hakkındaki fikri: en fazla %10 indirim ya da zam
    const st = this.insideB && this.insideB.staffNpc;
    if (st && st.res && !st.dead) { const op = this.opOf(st.res); m *= buying ? (1 - op * 0.001) * this.favDisc(st.res) : 1 + op * 0.0006; }
    return m;
  },
  buyPrice(id) { return ITEMS[id].p * this.priceMul(true); },
  /* Bilet ücretleri: iki kasaba arası uzaklığa göre ("Kasabalar" kazanımı indirim yapar); hikâyeler de bunu kullanır */
  trainPrice(a, b) { return Math.max(SVC.trainMin, dist(a.cx, a.cy, b.cx, b.cy) * SVC.trainPx) * (this.hasPerk('towns') ? 0.5 : 1); },
  stagePrice(a, b) { return Math.max(SVC.stageMin, dist(a.cx, a.cy, b.cx, b.cy) * SVC.stagePx) * (this.hasPerk('towns') ? 0.75 : 1); },
  sellPrice(id, shop) {
    const it = ITEMS[id];
    const S = SHOPS[shop];
    if (!S || !S.buy) return 0;
    const r = S.buy[it.c];
    if (!r) return 0;
    let p = it.p * r * this.priceMul(false);
    if (it.c === 'animal' && this.hasPerk('hunt25')) p *= 1.15;
    if (it.c === 'animal' && this.hasPerk('legend6')) p *= 1.1;
    // dükkanlarda satılan bir eşya, en ucuza alınabileceği fiyatın altında satılır (al-sat döngüsüyle para basılamasın)
    if (PURCHASABLE.has(id)) p = Math.min(p, it.p * 0.6);
    return Math.max(0.01, p);
  },

  /* ================= KANUN ================= */
  crime(type, x, y, victim, opts = {}) {
    if (this.gang) this.gangCrime(type, x, y);   // çetenin işi (js/gang.js)
    if (type === 'robbery' || type === 'storerob' || type === 'storeNight' || type === 'bankrob') this.townNote(x, y, 'robbery');   // dilden dile (js/gossip.js)
    const C = {
      murder: [30, 2, -12, Tr('Cinayet')], murderLaw: [50, 2, -15, Tr('Kanun adamı öldürme')], arson: [20, 2, -8, Tr('Kundakçılık')], sabotage: [24, 2, -6, Tr('Sabotaj')], assault: [3, 1, -3, Tr('Saldırı')], assaultLaw: [6, 1, -4, Tr('Kanun adamına saldırı')],
      livestock: [3, 0, -3, Tr('Hayvan öldürme'), 1], livestockHurt: [0, 0, -1, ''], horsetheft: [12, 1, -4, Tr('At hırsızlığı')], cartheft: [15, 1, -4, Tr('Araç hırsızlığı')], robbery: [5, 1, -6, Tr('Soygun')],
      storerob: [18, 2, -8, Tr('Dükkan soygunu')], storeNight: [10, 2, -6, Tr('Gece dükkan soygunu')], trespass: [1, 0, -2, Tr('Haneye tecavüz'), 1], jailbreak: [15, 2, -6, Tr('Mahkûm kaçırma')], trespassMil: [6, 2, -3, Tr('Yasak bölgeye girme')], armoryrob: [45, 3, -8, Tr('Kale soygunu')], bankrob: [90, 4, -15, Tr('Banka soygunu')], looting: [1, 1, -2, Tr('Ceset soyma')], theft: [4, 1, -1, Tr('Hırsızlık')], trample: [3, 1, -3, Tr('Ezme')],
    }[type];
    if (!C) return;
    let [bounty, lvl, honor, name, minor] = C;
    if (type === 'livestock' && victim && victim.type === 'chicken') { bounty = 0.5; honor = -1; name = Tr('Tavuk öldürme'); }
    if (!opts.noHonor) this.addHonor(honor);
    if (lvl > 0 || bounty > 0) this.qEvent('crime', type);
    if (lvl > 0) this.devNote(x, y, 'crime');   // kasabada işlenen suç o yıl kasabanın gelişimini yavaşlatır
    if (lvl === 0 && !minor) return;
    if (this.truce && lvl > 0) this.lawResist(name);   // şerif ofisindeki ateşkes sırasında işlenen suç ateşkesi bozar
    const P = this.player;
    // dükkan ve banka soygununda alarm hemen verilir
    const alarm = type === 'storerob' || type === 'bankrob'; let instant = alarm;
    const ws = [];
    // nüfuz (js/influence.js): sözü geçen ve patronun suçunu görenlerin bir kısmı karışmaz (kanun adamı ve kurban hariç)
    const ilv = this.anonymous() || type === 'murderLaw' ? 0 : this.infLv(this.influence(this.world.townAt(x, y, 60) || this.nearestTown(x, y)));
    const hush = ilv >= 4 ? 0.4 : ilv >= 3 ? 0.2 : 0;
    for (const e of this.ents) {
      if (e.kind !== 'npc' || e.dead || e.remove || e.hostile || e.role === 'bandit' || e.role === 'gang' || e.role === 'hunter' || e.role === 'spouse' || e.role === 'child' || e.guard || e.silenced) continue;
      if (e.state === 'hurt' || e.bound || this.floorHid(e)) continue;   // oyuncu otelin üst katındayken alt kattakiler bir şey görmez
      if (e.res && e !== victim && this.opOf(e.res) >= 50 && chance(0.5)) continue;   // oyuncuyu seven sakin bazen görmezden gelir
      // tanık: kurban hep görür; ötekiler gece daha kısa mesafeden ve 120 px'in ötesinde ancak o yöne bakıyorsa (js/npcsense.js)
      const see = e === victim ? dist2(e.x, e.y, x, y) < 60 * 60 : this.witnessSees(e, x, y);
      if (!see) continue;
      if (hush && !e.isLaw && e !== victim && chance(hush)) { if (chance(0.5)) e.say(sayPick(LINES.infSilent), 2); continue; }
      if (e.isLaw) instant = true;
      ws.push(e);
    }
    // sakinler gördüklerini unutmaz
    if (!this.anonymous()) {
      for (const w of ws) if (w.res && w !== victim) this.resOpinion(w, type === 'trespass' || type === 'livestock' ? -3 : -10);
      if (victim && victim.res && !victim.dead) this.resOpinion(victim, -35, type === 'robbery' ? 'robbed' : 'hurt');
    }
    if (!instant && !ws.length && !this.lawLoc) { UI.feed(Tr('Kimse görmedi...')); return; }
    // maaştaki şerifin kasabası (js/influence.js): hafif suça göz yumulur, orta suçun ödülü yarıya iner
    const pt = this.anonymous() ? null : this.payTownAt(x, y), cls = CRIME_CLS[type] !== undefined ? CRIME_CLS[type] : 1;
    if (pt && cls === 0) {
      const lw = ws.find(e => e.isLaw);
      if (lw) lw.say(sayPick(LINES.lookAway), 2.5);
      UI.feed(Tr`🤝 ${pt.n} şerifi maaşında: kanun görmezden geldi.`, 'law');
      return;
    }
    if (pt && cls === 1) bounty = Math.round(bounty * PAYROLL.mid * 100) / 100;
    // küçük kabahat: kovalamaca yok, yalnızca para cezası
    if (minor) {
      if (this.anonymous()) { UI.feed(Tr('Maskeli olduğun için kimse seni tanımadı.')); return; }
      bounty = this.lawAdd(type, bounty);
      const by = ws.find(e => e.isLaw) || ws[0];
      if (by) by.say(sayPick([Tr('Hey! O hayvanın bir sahibi var!'), Tr('Bunun cezasını ödeyeceksin!'), Tr('Şerife söyleyeceğim!')]), 2.5);
      UI.feed(Tr`${name}: ${fmtMoney(bounty)} para cezası yazıldı. Şerif ofisinde ödeyebilirsin.`, 'law');
      return;
    }
    const r = { type, name, bounty, lvl, masked: this.anonymous(), desc: this.outfit(), x, y, t: 0, victim, ws: [] };
    if (alarm) { this.lawOut(true); this.applyCrime(r, true); return; }
    // yalnız oradaki kanun adamı gördü: haber henüz yayılmadı (js/lawword.js)
    if (this.lawLoc || instant && this.law.level === 0) { this.lawLocal(r, ws); return; }
    if (instant) { this.applyCrime(r, true); return; }
    this.witnessRun(r, ws);
  },
  /* tanıklar kanuna haber vermeye koşar */
  witnessRun(r, ws) {
    const { type, name, bounty, lvl, x, y } = r;
    let R = this.reports.find(o => !o.done && o.masked === r.masked && (o.ws.some(w => ws.includes(w)) || (o.t < 30 && dist2(o.x, o.y, x, y) < 500 * 500)));
    if (R) {
      R.parts = (R.parts || [{ t: R.type, b: R.bounty }]).concat(r.parts || [{ t: type, b: bounty }]);
      R.vics = (R.vics || [R.victim]).concat(r.vics || [r.victim]).filter(Boolean);
      R.bounty += bounty; R.lvl = Math.max(R.lvl, lvl); R.name = lvl >= R.lvl ? name : R.name; R.desc = r.desc; R.t = Math.min(R.t, 8);
      if (type === 'murderLaw') R.type = type;
    } else {
      R = r;
      R.limit = this.reportTarget({ x, y }) ? 40 : 70;
      this.reports.push(R);
    }
    for (const e of ws) {
      if (!R.ws.includes(e)) R.ws.push(e);
      e.witness = R; e.state = 'report'; e.held = false; e.braveT = 0; e.tgtT = 0; e.chatT = rnd(0.2, 1.2);
    }
    UI.feed(Tr`${Icons.glyph('witness', '#f0b050', 'ic inl')} ${R.ws.length > 1 ? R.ws.length + Tr(' tanık') : Tr('Bir tanık')} kanuna haber vermeye koşuyor! Onları durdur ya da kaç.`, 'law');
    this.hintOnce('witness', Tr`Tanığa silah doğrultup ${Input.glyph('interact')} ile tehdit et ya da rüşvet ver. Tanık kalmazsa suç kayda geçmez.`);
    for (const e of this.ents) if (e.kind === 'npc' && !e.dead && !e.bound && !e.hostile && e.role !== 'bandit' && e.state !== 'report' && dist2(e.x, e.y, x, y) < 300 * 300) { e.state = 'flee'; e.t = 10; }
  },
  /* Maskeli ve kimliği bilinmeyen biri mi? */
  anonymous() {
    const P = this.player, L = this.law;
    return P.masked && !P.maskBlown && (L.level === 0 || L.masked);
  },
  outfit() { const P = this.player; return { hat: P.look.hat, coat: P.coat || null }; },
  /* Kanun peşindeki kişi oyuncu olarak mı tanınıyor? */
  suspect() { return !this.law.masked || this.player.masked; },
  applyCrime(r, instant) {
    const L = this.law, P = this.player;
    const b0 = r.bounty; this.favAlibi(r); if (r.parts && b0 > 0 && r.bounty !== b0) for (const q of r.parts) q.b *= r.bounty / b0;   // senden yana tanıklık edecek biri varsa (js/favors.js)
    if (/murder|Law/.test(r.type) || (L.level > 0 && r.type === 'assault')) L.resist = true;   // öldürme ve kanuna saldırı: doğrudan çatışma
    const was = L.level > 0;
    for (const v of r.vics || [r.victim]) if (v && v.patron && v.dead) this.magKnown(v.patron, r.masked);   // patron cinayeti (js/succession.js)
    for (const v of r.vics || [r.victim]) if (v && v.dead) v.evidence = false;   // bilinen cinayet: cesedi yeniden suç yazdırmaz
    // her suç dosyaya ayrı girer, dosya kabardıkça daha az ekler (js/lawword.js)
    let add = 0; for (const q of r.parts || [{ t: r.type, b: r.bounty }]) add += this.lawAdd(q.t, q.b, r.masked);
    if (r.masked) { if (!was) L.masked = true; }
    else { L.masked = false; L.desc = r.desc; if (L.maskBounty) { L.bounty = Math.min(LAWW.CAP, L.bounty + L.maskBounty); L.maskBounty = 0; } this.recUnmask(); }
    L.level = Math.max(L.level, r.lvl);
    if (r.type === 'murderLaw') L.level = Math.min(5, L.level + 1);
    L.lastX = instant ? P.x : r.x; L.lastY = instant ? P.y : r.y; L.unseen = 0;
    L.spawnT = was ? Math.min(Math.max(L.spawnT, 4), this.lawETA()) : this.lawETA() + (instant ? 0 : 2);   // atlılar en yakın şeriften yola çıkar
    if (r.masked) UI.toast(r.name.toUpperCase(), Tr`Maskeli bir yabancı aranıyor (+${fmtMoney(add)})`, 'wanted');
    else UI.wanted(r.name, add);
    if (r.masked) this.hintOnce('masked', Tr('Kanun maskeli birini arıyor. Kimse görmeden maskeni çıkar.'));
    for (const e of this.ents) if (e.kind === 'npc' && e.isLaw && !e.dead && dist2(e.x, e.y, r.x, r.y) < 900 * 900) e.hostile = true;
    if (instant) for (const e of this.ents) if (e.kind === 'npc' && !e.dead && !e.bound && !e.hostile && e.role !== 'bandit' && e.state !== 'report' && dist2(e.x, e.y, r.x, r.y) < 300 * 300) { e.state = 'flee'; e.t = 10; }
  },
  reportTarget(e) {
    let best = null, bd = 800 * 800;
    for (const o of this.ents) if (o.kind === 'npc' && o.isLaw && !o.dead && !o.remove) { const d = dist2(o.x, o.y, e.x, e.y); if (d < bd) { bd = d; best = o; } }
    if (best) return best;
    bd = 1500 * 1500;
    for (const b of this.world.buildings) if (b.type === 'sheriff' && !b.shut) { const d = dist2(b.door.x, b.door.y, e.x, e.y); if (d < bd) { bd = d; best = { x: b.door.x, y: b.door.y + 4, door: true }; } }
    return best;
  },
  deliverReport(r, by, tg) {
    if (r.done) return;
    r.done = true;
    if (by) by.say(sayPick(LINES.reported), 2.5);
    if (tg && tg.kind === 'npc') { tg.say(sayPick(LINES.law), 2); tg.hostile = true; }
    for (const w of r.ws) if (w.witness === r) { w.witness = null; w.held = false; if (!w.dead && !w.bound) { w.state = 'flee'; w.t = 8; } }
    this.lawOut(true); this.applyCrime(r, false);
    UI.feed(Tr`${Icons.glyph('witness', '#f0b050', 'ic inl')} Tanık kanuna ulaştı${r.masked ? Tr(' — ama yüzünü görmedi.') : '.'}`, 'law');
  },
  cancelReport(r, why) {
    if (r.done) return;
    r.done = true;
    for (const w of r.ws) if (w.witness === r) { w.witness = null; w.held = false; }
    UI.feed(why || Tr('Tanık kalmadı. Suç kanuna ulaşmayacak.'), 'ok');
    Audio_.ui('ok');
  },
  silenceWitness(e) {
    const r = e.witness;
    e.silenced = true; e.witness = null; e.held = false;
    e.state = 'cower'; e.cowerT = rnd(4, 7);
    if (r && !r.done) { r.ws = r.ws.filter(w => w !== e); if (!r.ws.some(w => !w.dead && !w.silenced)) this.cancelReport(r); }
  },
  intimidate(e) {
    const P = this.player, r = e.witness;
    if (!r) return;
    UI.subtitle(P.name, sayPick([Tr('Tek kelime edersen geri gelirim.'), Tr('Hiçbir şey görmedin. Anlaşıldı mı?'), Tr('Çeneni kapalı tut, yaşarsın.')]), 2, true);
    let ch = 0.55 + this.skill('charisma') * 0.03 + (this.honor < -30 ? 0.15 : 0) + (P.masked ? 0.05 : 0) - (r.victim === e ? 0.15 : 0) - (e.intimidated ? 0.3 : 0);
    if (e.isLaw) ch = 0;
    if (chance(ch)) {
      setTimeout(() => e.say(sayPick(LINES.silenced), 2.5), 700);
      this.silenceWitness(e);
      this.resOpinion(e, -20, 'threat');
      this.addHonor(-2); this.skillXp('charisma', 2);
      UI.feed(Tr`${Icons.glyph('witness', '#efe6d2', 'ic inl')} Tanık susturuldu.`);
    } else {
      e.intimidated = true; e.held = false; e.braveT = 4; e.fear = 1.35;
      setTimeout(() => e.say(sayPick([Tr('Yardım edin! Deli bu!'), Tr('Asla! Şerife gidiyorum!'), Tr('Beni korkutamazsın!')]), 2), 600);
      UI.feed(Tr('Tanık korkmadı ve kaçıyor!'), 'warn');
    }
  },
  bribeCost(e) { return Math.round((0.5 + (e.witness ? e.witness.bounty : 5) * 0.2) * (1 - 0.5 * this.influence(this.infTown()) / 100) * 4) / 4; },   // çeyrek dolara yuvarlanır; nüfuzla ucuzlar
  bribeWitness(e) {
    const P = this.player, r = e.witness;
    if (!r) return;
    const cost = this.bribeCost(e);
    if (P.money < cost) { UI.feed(Tr('Rüşvet için yeterli paran yok.'), 'warn'); Audio_.ui('error'); return; }
    UI.subtitle(P.name, sayPick([Tr('Al şunu ve unut.'), Tr('Bu senin sessizliğin için.'), Tr('Kimse bir şey görmedi, değil mi?')]), 2, true);
    const ch = 0.7 + this.skill('charisma') * 0.03 - (r.victim === e ? 0.35 : 0) - (r.type === 'murder' || r.type === 'murderLaw' ? 0.15 : 0) + this.influence(this.infTown()) / 250;
    e.bribeTried = true;
    if (chance(ch)) {
      P.money -= cost; Audio_.ui('cash');
      setTimeout(() => e.say(sayPick(LINES.bribed), 2.5), 700);
      this.silenceWitness(e); e.state = 'idle'; e.t = 3;
      this.addHonor(-1); this.skillXp('charisma', 1.5);
      UI.feed(Tr`💵 -${fmtMoney(cost)} — tanık parayı aldı.`);
    } else {
      e.braveT = 4; e.held = false;
      setTimeout(() => e.say(sayPick([Tr('Paranı istemiyorum!'), Tr('Beni satın alamazsın!'), Tr('Kanun seni bulacak!')]), 2), 600);
      UI.feed(Tr('Tanık rüşveti reddetti!'), 'warn');
    }
  },
  witnessUpdate(dt) {
    const P = this.player, L = this.law;
    for (let i = this.reports.length - 1; i >= 0; i--) {
      const r = this.reports[i];
      if (r.done) { this.reports.splice(i, 1); continue; }
      r.t += dt;
      r.ws = r.ws.filter(w => !w.dead && !w.silenced && !w.bound && w.witness === r);   // bağlanan tanık da haber veremez
      if (!r.ws.length) { this.cancelReport(r); this.reports.splice(i, 1); continue; }
      const gone = r.ws.find(w => w.remove);
      if (gone || r.t > r.limit) this.deliverReport(r, gone ? null : r.ws[0], null);
    }
    // maske: kasabada tepkiler
    this._maskT = (this._maskT || 0) - dt;
    if (this._maskT <= 0) {
      this._maskT = 1;
      if (P.masked && L.level === 0 && this.world.townAt(P.x, P.y)) {
        for (const e of this.ents) {
          if (e.kind !== 'npc' || e.dead || e.hostile || e.remark > this.clock) continue;
          const d = dist(e.x, e.y, P.x, P.y);
          if (e.isLaw && d < 110 && e.canSee(P.x, P.y, 110)) { e.say(sayPick(LINES.maskLaw), 2.5); e.remark = this.clock + 60; break; }
          if (!e.isLaw && d < 60 && chance(0.25)) { e.say(sayPick(LINES.maskTown), 2); e.remark = this.clock + 90; break; }
        }
      }
    }
  },
  /* Maskeyi tak / çıkar */
  toggleMask(id, force) {
    const P = this.player;
    P._lk = null;
    P.maskAt = this.t;   // takma ve çıkarma hareketi (3B: js/view3d.js maskState)
    if (P.masked && (!id || id === P.mask)) {
      P.mask = null;
      UI.feed(Tr`${Icons.glyph('mask', '#efe6d2', 'ic inl')} Maske çıkarıldı`);
      Audio_.ui('pick');
      this.unmaskCheck(force);
      P.maskBlown = false;
      this.qEvent('mask', false);
      return;
    }
    id = id || (P.lastMask && P.has(P.lastMask) ? P.lastMask : Object.keys(P.inv).find(k => ITEMS[k] && ITEMS[k].mask && P.has(k)));
    if (!id) P.maskAt = undefined;
    if (!id) { UI.feed(Tr('Maskenin yok. Bandana genel mağazada satılır.'), 'warn'); Audio_.ui('error'); return; }
    const was = P.masked;
    P.mask = id; P.lastMask = id;
    UI.feed(Tr`${Icons.item(id, 'ic inl')} ${ITEMS[id].n} takıldı`);
    Audio_.ui('pick');
    if (!was) {
      P.maskBlown = !!this.watcher(90);
      if (P.maskBlown) UI.feed(Tr('Maskeni takarken biri seni gördü.'), 'warn');
    }
    this.qEvent('mask', true);
  },
  /* Oyuncuyu gören en yakın kişi */
  watcher(r) {
    const P = this.player;
    for (const e of this.ents) {
      if (e.kind !== 'npc' || e.dead || e.role === 'bandit' || e.role === 'gang' || e.guard || e.state === 'hurt') continue;
      const rr = e.isLaw ? r * 2 : r;
      if (Math.abs(e.x - P.x) > rr || Math.abs(e.y - P.y) > rr) continue;
      if (e.canSee(P.x, P.y, rr)) return e;
    }
    return null;
  },
  unmaskCheck(force) {
    const L = this.law;
    const hot = (L.level > 0 && (L.masked || L.maskBounty > 0)) || this.reports.some(r => !r.done && r.masked);
    if (!hot) return;
    const by = this.watcher(130) || (force ? { say() {} } : null);
    if (by) this.identify(by);
  },
  identify(by) {
    const L = this.law, P = this.player;
    let mb = 0;
    for (const r of this.reports) if (!r.done && r.masked) { r.masked = false; r.desc = this.outfit(); }
    if (L.maskBounty > 0 || L.masked) {
      mb = L.maskBounty || 0;
      L.bounty = Math.min(LAWW.CAP, L.bounty + mb); L.maskBounty = 0; L.masked = false; L.desc = this.outfit();
      this.recUnmask();
      if (L.level > 0) {
        L.lastX = P.x; L.lastY = P.y; L.unseen = 0;
        for (const e of this.ents) if (e.kind === 'npc' && e.isLaw && !e.dead && dist2(e.x, e.y, P.x, P.y) < 700 * 700) e.hostile = true;
      }
    }
    if (by && by.say) by.say(sayPick([Tr('Bu o! Maskeli adam bu!'), Tr('Yüzünü gördüm! Sensin!'), Tr('Seni tanıdım!')]), 2.5);
    UI.toast(Tr('KİMLİĞİN AÇIĞA ÇIKTI'), mb ? Tr`Maskeli suçlar artık senin adına: +${fmtMoney(mb)}` : Tr('Tanıklar yüzünü gördü.'), 'wanted');
    Audio_.ui('error');
  },
  lawUpdate(dt) {
    const L = this.law, P = this.player;
    if (L.level <= 0) {
      this.lawLoc = null;
      // ateşkes yalnızca aranırken ofise dışarıdan girene verilir (ofisin içinde işlenen suçla başlayan aranmada yok)
      const off = this.officeIn();
      this.truce = null; this.truceUsed = 0; this.truceArm = !off;
      this.officeGreet(off);
      // tanınma (şerif ofisinin içinde değil: oraya gelen, başındaki ödülü ödemeye gelmiştir)
      if (L.bounty >= 12 && !P.masked) {
        const town = this.world.townAt(P.x, P.y);
        // kıyafet eşkâle ne kadar uyuyor? (şapka + palto)
        const D = L.desc, match = D ? (D.hat === P.look.hat) + (D.coat === (P.coat || null)) : 2;
        const [need, near] = match === 2 ? [6, 70] : match === 1 ? [14, 45] : L.bounty >= 55 ? [20, 34] : [1e9, 0];
        if (town && !this.onPay(town)) {   // maaştaki şerifin adamları seni tanımazdan gelir (js/influence.js)
          L.recog = (L.recog || 0) + dt;
          if (!off) for (const e of this.ents) if (e.kind === 'npc' && e.isLaw && !e.dead && dist(e.x, e.y, P.x, P.y) < near && L.recog > need && e.canSee(P.x, P.y, near)) {
            L.level = 1; L.lastX = P.x; L.lastY = P.y; L.unseen = 0; L.spawnT = this.lawETA(); e.hostile = true;
            UI.wanted(Tr('Tanındın! Başında ödül var'), 0); e.say(Tr('Seni tanıyorum! Başında ödül var!')); L.recog = 0; break;
          }
        } else L.recog = 0;
      }
      return;
    }
    if (this.lawLoc) { this.lawWord(dt); if (L.level <= 0) return; }
    this.truceUpdate(dt);
    this.arrestUpdate(dt);
    const lawmen = this.ents.filter(e => e.kind === 'npc' && e.isLaw && !e.dead && !e.bound);
    let seen = false;
    // görüldü: düşman kanun adamının kendi gözü (bakış yönü, ışık; js/npcsense.js); henüz hiç bakmamışsa görüş hattı
    if (this.suspect()) {
      const k = this.litK(), R = 450 * k;
      for (const e of lawmen) if (e.hostile && (e.sees === undefined ? e.canSee(P.x, P.y, 280 * k) : e.sees && dist2(e.x, e.y, P.x, P.y) < R * R)) { seen = true; break; }
    }
    if (seen) { L.lastX = P.x; L.lastY = P.y; L.unseen = 0; } else L.unseen += dt;
    L.radius = 360 + L.level * 110;
    const out = dist(P.x, P.y, L.lastX, L.lastY) > L.radius;
    const need = this.hasPerk('outlaw') ? 7 : 12;
    if (out && L.unseen > need) {
      this.lawOut(true);   // elinden kaçtığı kanun adamı olanları anlatır
      L.level = 0;
      if (L.masked && L.bounty <= 0) UI.feed(Tr('Maskeli yabancının izi kayboldu.'), 'law');
      else UI.feed(L.masked ? Tr('Maskeli yabancının izi kayboldu.') : Tr('Kanundan kaçtın. Ama başındaki ödül hâlâ duruyor.'), 'law');
      L.maskBounty = 0; L.masked = false; L.resist = false; L.arrestT = 0; L.warned = false; L.fleeWarn = false; L.fleeT = 0;
      this.recDropMasked();
      Audio_.ui('ok');
      for (const e of lawmen) { e.hostile = false; if (!this.world.townAt(e.x, e.y)) e.remove = true; }
      return;
    }
    L.spawnT -= dt;
    if (L.spawnT <= 0) {
      L.spawnT = clamp(this.lawETA() * 0.4, 9, 30);
      const want = LAWW.WANT[Math.min(5, L.level)], away = out && L.unseen > LAW_SPAWN.SEEN;
      if (!away && lawmen.filter(e => e.hostile).length < want && this.suspect()) {
        for (let k = 0; k < 2; k++) {
          const pos = this.lawSpawnPos();
          if (!pos) continue;
          const n = new NPC(pos[0], pos[1], 'law', { hostile: true, mounted: true, weapon: L.level >= 3 ? 'repeater' : pick(['cattleman', 'repeater']) });
          n.personal = false;
          // ekip son bildirilen yere gelir (oyuncunun şimdiki yerini bilmez), görünce izler (js/npcsense.js)
          n.lkp = { x: L.lastX + rnd(-40, 40), y: L.lastY + rnd(-40, 40) }; n.sees = false; n.aw = 1; n.awState = 'alert'; n.alertT = -9;
          this.addEnt(n);
        }
      }
    }
  },
  /* ---- Şerif ofisi: aranan oyuncu ofise kendi ayağıyla girerse kanun ateş etmez, silah zoruyla tutup teslim olmasını
     bekler (cezayı öder ya da hapse girer). Ateşkes bir aranma boyunca toplam TRUCE_SEC saniye sürer; ofisten çıkınca
     durur, geri girince kalan süreden devam eder. Ateş etmek, kanun adamına silah doğrultmak ya da suç işlemek
     ateşkesi bozar ve o aranmada yenisi verilmez. Aranma ofisin içinde işlenen bir suçla başladıysa ateşkes için
     önce dışarı çıkıp yeniden girmek gerekir. ---- */
  officeIn() { const P = this.player, b = this.world.buildingAtPx(P.x, P.y); return b && b.type === 'sheriff' ? b : null; },
  /* Ofisteki kanun adamı: masadaki şerif, yoksa binanın içindeki en yakın kanun adamı */
  officeCop(b) {
    const s = b.staffNpc, P = this.player, W = this.world;
    if (s && !s.dead && !s.remove && !s.bound) return s;
    let best = null, bd = Infinity;
    for (const e of this.ents) if (e.kind === 'npc' && e.isLaw && !e.dead && !e.remove && !e.bound && W.buildingAtPx(e.x, e.y) === b) { const d = dist2(e.x, e.y, P.x, P.y); if (d < bd) { bd = d; best = e; } }
    return best;
  },
  truceUpdate(dt) {
    const P = this.player, off = this.officeIn(), b = off && this.suspect() ? off : null;
    if (!b) {
      if (this.truce) { this.truceUsed = this.truce.t; this.truce = null; if (!off) UI.feed(Tr('Şerif ofisinden çıktın: dışarıda ateşkes yok!'), 'warn'); }
      if (!off) this.truceArm = true;
      return;
    }
    if (!this.truce) {
      const used = this.truceUsed || 0;
      if (!this.truceArm || used >= TRUCE_SEC) return;
      const last = used > TRUCE_SEC - 10;
      this.truce = { t: used, warned: last };
      const cop = this.officeCop(b);
      if (cop) cop.say(last ? Tr('Son kez söylüyorum: teslim ol!') : P.aiming && P.isArmed ? Tr('Silahını indir! Hemen!') : pick([Tr('Olduğun yerde dur! Ellerini görebileceğim yerde tut.'), Tr('Teslim olmaya geldiysen silahına dokunma.')]), 3);
      UI.feed(Tr('⚖ Silahına dokunmazsan ateş etmezler.'), 'law');
      this.hintOnce('office', Tr`Kanun ${TRUCE_SEC} saniye ateş etmez. ${Input.glyph('interact')} ile teslim ol: ceza öde ya da hapis yat.`, 10);
      return;
    }
    const T = this.truce;
    T.t += dt;
    if (!T.warned && T.t > TRUCE_SEC - 10) { T.warned = true; const cop = this.officeCop(b); if (cop) cop.say(Tr('Son kez söylüyorum: teslim ol!'), 3); }
    if (T.t >= TRUCE_SEC) this.lawResist(Tr('Teslim olmadın'));
  },
  /* Başında ödülle (aranmadan) şerif ofisine giren oyuncuyu şerif masaya çağırır; ofiste tanınıp aranmaz */
  officeGreet(b) {
    const L = this.law, P = this.player;
    if (!b) { this._greetB = null; return; }
    if (this._greetB === b.id || L.bounty <= 0 || P.masked) return;
    const cop = this.officeCop(b);
    if (!cop || !cop.canSee(P.x, P.y, 160)) return;
    this._greetB = b.id;
    cop.say(Tr('Başındaki ödülü ödemeye geldiysen masaya gel.'), 3);
  },
  /* Şerifin masasında teslim ol (aranırken) */
  turnIn(b) {
    const cop = this.officeCop(b);
    this.surrender(cop || { say() {} });
  },
  /* ---- Tutuklama: düşük aranma seviyesinde kanun önce teslim olmanı ister ---- */
  canArrest() { const L = this.law; return L.level > 0 && this.suspect() && (!!this.truce || (L.level <= 2 && !L.resist)); },
  arrestingCop(r) {
    if (!this.canArrest()) return null;
    const P = this.player;
    let best = null, bd = r;
    for (const e of this.ents) if (e.kind === 'npc' && e.isLaw && e.hostile && !e.dead && !e.bound) { const d = dist(e.x, e.y, P.x, P.y); if (d < bd && e.canSee(P.x, P.y, r)) { bd = d; best = e; } }
    return best;
  },
  /* Oyuncu ateş etti: kanun tutuklamaya geliyorsa direniş sayılır */
  onPlayerFire() {
    const L = this.law, P = this.player;
    if (L.level <= 0 || (L.resist && !this.truce)) return;
    if (this.ents.some(e => e.kind === 'npc' && e.isLaw && e.hostile && !e.dead && dist2(e.x, e.y, P.x, P.y) < 450 * 450)) this.lawResist(Tr('Ateş ettin'));
  },
  lawResist(why) {
    const L = this.law;
    if (L.level <= 0 || (L.resist && !this.truce)) return;
    if (this.truce) { this.truce = null; this.truceUsed = TRUCE_SEC; }   // bozulan ateşkes bu aranmada yeniden verilmez
    L.resist = true; L.arrestT = 0;
    const P = this.player;
    const cop = this.ents.find(e => e.kind === 'npc' && e.isLaw && e.hostile && !e.dead && dist(e.x, e.y, P.x, P.y) < 300);
    if (cop) cop.say(sayPick([Tr('Ateş serbest!'), Tr('Direniyor! Vurun!'), Tr('Kendin istedin!'), Tr('Canlı ya da ölü!')]), 2.5);
    UI.feed(Tr`${why || Tr('Tutuklamaya direndin')} — kanun ateş açıyor!`, 'warn');
    for (const e of this.ents) if (e.kind === 'npc' && e.isLaw && e.hostile) e.cool = Math.min(e.cool, rnd(0.2, 0.8));
  },
  arrestUpdate(dt) {
    const L = this.law, P = this.player;
    if (!this.canArrest()) { L.arrestT = 0; return; }
    const cop = this.arrestingCop(260);
    if (!cop) { L.fleeT = Math.max(0, (L.fleeT || 0) - dt); return; }
    const d = dist(cop.x, cop.y, P.x, P.y);
    if (!this.truce) this.hintOnce('surrender', Tr`${Input.glyph('work')} basılı tut: teslim ol. Kaçarsan ateş açarlar.`, 9);
    // kanun adamına silah doğrultmak
    if (P.aiming && P.isArmed && Math.abs(angDiff(P.aimAng, Math.atan2(cop.y - P.y, cop.x - P.x))) < 0.3) { L.aimT = (L.aimT || 0) + dt; if (L.aimT > 1.1) { this.lawResist(Tr('Kanun adamına silah doğrulttun')); return; } } else L.aimT = 0;
    // şerif ofisinde kaçmak ve beklemek sayılmaz: süreyi ateşkes tutar, ofisten çıkınca ateşkes biter
    if (this.truce) { L.lastD = d; L.fleeT = 0; return; }
    // kaçmak
    const away = L.lastD !== undefined && d > L.lastD + 0.05;
    if (d > 70 && away) { L.fleeT = (L.fleeT || 0) + dt * (P.sprinting || P.riding ? 1.4 : 1); if (L.fleeT > 5) { this.lawResist(Tr('Kaçmaya çalıştın')); return; } }
    else L.fleeT = Math.max(0, (L.fleeT || 0) - dt * 0.4);
    if (L.fleeT > 2 && !L.fleeWarn) { L.fleeWarn = true; cop.say(sayPick([Tr('Dur! Kaçarsan ateş ederim!'), Tr('Bir adım daha atarsan vururum!')]), 2.5); }
    L.lastD = d;
    // yakındayken beklemek
    if (d < 100) {
      L.arrestT = (L.arrestT || 0) + dt;
      if (L.arrestT > 10 && !L.warned) { L.warned = true; cop.say(Tr('Son kez söylüyorum: teslim ol!'), 3); }
      if (L.arrestT > 16) this.lawResist(Tr('Teslim olmadın'));
    }
  },
  surrender(cop) {
    const L = this.law, P = this.player; this.lawOut(true);
    if (this.taleMercy(cop, L.bounty + (L.maskBounty || 0))) return;   // ilk hafif suç: Reddick görmezden gelir (js/tale.js)
    if (P.masked) this.identify(cop);
    if (P.riding) P.dismount();
    P.aiming = false; P.crouch = false; P.rope = null;
    this.dropCarry(true);
    if (this.horse && this.horse.load.length) { const n = this.horse.load.length; this.dropHorseLoad(this.horse); if (n) UI.feed(Tr('Eyerindeki yükleri indirdiler.'), 'law'); }
    const fine = Math.round((L.bounty + (L.maskBounty || 0)) * 100) / 100;
    const big = this.prisonFor(fine), days = big ? this.prisonDays(fine) : clamp(Math.ceil(fine / 8), 1, 7);   // ağır suç hapishaneye (js/prison.js)
    const sheriff = this.nearestTown(P.x, P.y, t => t.buildings.some(b => b.type === 'sheriff'));
    const office = sheriff && sheriff.buildings.find(b => b.type === 'sheriff');
    cop.say(sayPick([Tr('Akıllıca bir karar.'), Tr('Eller arkaya. Yavaşça.'), Tr('Hadi bakalım, şerif ofisine.')]), 3);
    Audio_.ui('back');
    const finish = (paid) => {
      this.lawClear();
      this.stat(paid ? 'finesPaid' : 'jailed', 1);
    };
    // nüfuzluysan şerifle anlaşabilirsin (js/influence.js)
    const bt = this.infTown(), bwhy = this.bribeWhy(bt), bp = this.bribePrice(bt), deal = this.infLv(this.influence(bt)) >= 1 && !(cop && cop.bribeTried);
    UI.menu({
      title: Tr('Tutuklandın'), cls: 'small', sub: Tr`${sheriff ? sheriff.n + Tr(' şerifi') : Tr('Kanun')} seni bekliyor`,
      onBack: () => {}, noClose: true, footer: () => Tr`${Input.glyph('confirm')} Seç`,
      items: [
        { html: `<p>${big ? Tr`Başındaki ödül: ${fmtMoney(fine)}. Ödemezsen ${days} gün Ironstone hapishanesinde yatarsın.` : Tr`Başındaki ödül: ${fmtMoney(fine)}. Ödemezsen ${days} gün hapis yatarsın.`}</p>` },
        { label: Tr`Cezayı Öde (${fmtMoney(fine)})`, disabled: P.money < fine, why: Tr('Yeterli paran yok.'), fn: () => {
          P.money -= fine; UI.closeAll(); finish(true); this.addHonor(1);
          UI.feed(Tr`⚖ ${fmtMoney(fine)} ceza ödendi. Serbestsin.`); Audio_.ui('cash');
        } },
        ...(deal ? [{ label: Tr`Şerifle Anlaş (${fmtMoney(bp)})`, disabled: !!bwhy || P.money < bp, why: bwhy || Tr('Yeterli paran yok.'), fn: () => {
          const r = this.bribeLaw(cop && cop.kind === 'npc' ? cop : null, bt);
          UI.closeAll();
          if (r !== 'ok') this.surrender(cop);   // geri çevirdi ya da dürüst çıktı: tutukluluk sürer (dosya kabarmış olabilir)
        } }] : []),
        { label: big ? Tr`Hapishaneye Git (${days} gün)` : Tr`Hapse Gir (${days} gün)`, fn: () => {
          UI.closeAll(); this.jailServe(big, office, days, () => finish(false));   // ceza kısa bir filmle geçer (js/jailcine.js)
        } },
      ],
    });
  },
  payBounty() {
    const b = this.law.bounty;
    if (b <= 0) return;
    if (this.law.level > 0) { UI.feed(Tr('Aranırken ödül ödeyemezsin!'), 'warn'); return; }
    if (!this.spend(b)) return;
    this.law.bounty = 0; this.law.desc = null; this.recClear();
    this.addHonor(2);
    UI.feed(Tr`⚖️ ${fmtMoney(b)} ödül ödendi. Artık temizsin.`);
  },

  /* ================= BİNALAR ================= */
  knock(b) {
    Audio_.play('door_knock') || Audio_.thud(0.3);
    const t = this.hour;
    setTimeout(() => UI.subtitle(Tr('İçeriden bir ses'), t < 6 || t > 21 ? pick([Tr('Gecenin bu saatinde ne istiyorsun?!'), Tr('Git buradan, yoksa şerifi çağırırım!')]) : pick([Tr('Kim o? Bir şey almıyoruz!'), Tr('Evde kimse yok... yani, git!'), Tr('Kapıyı çalan kim? Yabancılara açmam.')]), 3), 600);
  },
  /* Kapıyı kır: ekran kararmaz. Oyuncu kapıya döner, üç kez omuz atar (gövde öne atılır); her vuruşta tahta sesi,
     sarsıntı ve kıymık, 3B'de kapı kanadı sarsılır; üçüncüde kapı içe savrulur, gürültü kasabaya yayılır */
  breakDoor(b) {
    if (this.doorBash) return;
    const P = this.player, [dx,dy]=Facade.vector(b.facing,0,-6), x=b.door.x+dx, y=b.door.y+dy;
    if (P.riding) { P.dismount(); P.mountAnim = null; }
    P.aiming = false; P.vx = P.vy = 0; P.ang = Math.atan2(y - P.y, x - P.x);
    this.doorBash = { b, t: 0, n: 0, x, y };
  },
  doorBashTick(dt) {
    const B = this.doorBash;
    if (!B) return;
    const P = this.player;
    B.t += dt;
    P.vx = P.vy = 0; P.ang = Math.atan2(B.y - P.y, B.x - P.x);
    if (B.n < DOOR_BASH.HITS && B.t >= DOOR_BASH.FIRST + B.n * DOOR_BASH.GAP) {
      B.n++;
      const last = B.n === DOOR_BASH.HITS;
      P.bash = { t: 0, dur: DOOR_BASH.LUNGE };
      if (!Audio_.play('hit_wood', { vol: last ? 1.3 : 0.9, rate: last ? 0.8 : 1 + B.n * 0.06 })) Audio_.thud(last ? 0.9 : 0.6);
      this.fx.shake = last ? 4.5 : 2.5;
      this.doorChips(B, last ? 16 : 6);
      B.b.jolt = 1;
      this.noise(B.x, B.y, last ? 260 : 150, 'loud');
      if (last) {
        B.b.forced = this.day; B.b.burst = this.t;
        Audio_.play('door_open', { vol: 1.1, rate: 0.8 });
        this.crime('trespass', B.x, B.y);
        UI.feed(Tr('Kapıyı kırdın.'), 'warn');
      }
    }
    if (B.n >= DOOR_BASH.HITS && B.t >= DOOR_BASH.FIRST + (DOOR_BASH.HITS - 1) * DOOR_BASH.GAP + DOOR_BASH.AFTER) this.doorBash = null;
  },
  /* kapıdan oyuncuya doğru savrulan tahta kıymıkları */
  doorChips(B, n) {
    const a = Math.atan2(this.player.y - B.y, this.player.x - B.x);
    for (let k = 0; k < n; k++) {
      const s = rnd(20, 75), aa = a + rnd(-1.1, 1.1), p = this.parts.add('chip', B.x + rnd(-3, 3), B.y + rnd(-2, 2), Math.cos(aa) * s, Math.sin(aa) * s, rnd(0.6, 1.3), Math.random() < 0.3 ? 1.5 : 1, pick(['#6a4a2a', '#8a6a3a', '#3a2818']));
      if (p) { p.vz = rnd(20, 70); p.z = rnd(4, 14); }
    }
  },
  /* Maymuncukla açılan kapı: gürültü yok, yalnızca görülürse suç */
  pickLock(b) {
    this.advanceClock(5);
    b.picked = this.day;
    this.crime('trespass', b.door.x, b.door.y);
    this.stat('locksPicked', 1);
    UI.feed(Tr('🗝️ Kilit sessizce açıldı.'));
  },
  /* İç mekân eşyası -> etkileşimler (i: eşyanın karo indeksi) */
  /* Binanın içinde bu eşya var mı */
  hasFurn(b, o) { for (let y = b.y + 1; y < b.y + b.h - 1; y++) for (let x = b.x + 1; x < b.x + b.w - 1; x++) if (this.world.obj[y * WW + x] === o) return true; return false; },
  furnActions(b, o, i) {
    const P = this.player, U = UI;
    const svc = (...ids) => {
      const acts = [];
      for (const id of ids) if (b.def.svc.includes(id)) for (const it of U.svcItems(b, id)) acts.push({ n: it.label + (it.right ? ` (${it.right})` : ''), qe: it.qe, qn: it.qn, fn: () => { if (P.masked && b.type !== 'fence' && !/rob/.test(id)) { UI.feed(Tr('"Maskeni çıkar, yoksa sana hizmet etmem."'), 'warn'); return; } it.fn(); } });
      return acts;
    };
    const staff = b.staffNpc && !b.staffNpc.dead && !b.staffNpc.remove ? b.staffNpc : null;
    const counter = (label) => {
      const oz = this.bizOf(b);
      if (oz && !oz.fin && b.staff) return { label, acts: [{ hintId: 'counter.own', n: staff ? Tr`${staff.name} ile Konuş` : Tr('Dükkânına Bak'), fn: () => U.openBuilding(b) }, { n: Tr('Tezgâha Geç'), fn: () => this.counterStart(oz, b) }, { n: this.bizOpenAt(oz) ? Tr('Dükkânı Kapat') : Tr('Dükkânı Aç'), fn: () => this.bizSet(oz, !this.bizOpenAt(oz)) }, { n: Tr('İşletme Defteri'), fn: () => U.openFirm(oz) }] };
      if (staff || !b.staff) return { label, acts: [{ hintId: 'counter.' + b.type, n: staff ? Tr`${staff.name} ile Konuş` : Tr('Hizmet Al'), fn: () => U.openBuilding(b) }] };
      const acts = [{ n: Tr('Tezgahta kimse yok'), fn: () => UI.feed(Tr('Tezgahın arkasında kimse yok.')) }];
      if (b.def.svc.includes('rob') && !this.bizOf(b)) acts.push({ n: Tr('Kasayı Boşalt'), fn: () => U.robStore(b, true) });
      return { label, acts };
    };
    if (b._up && b.floor === 1) { const r = this.upFurn(b, o, i); if (r !== undefined) return r; }   // js/upstairs.js
    // arka ofis (js/ruins.js): kapısı ve içindeki eşyalar
    if (b.off && (o === O.RDOOR || inAnnex(b, i % WW, Math.floor(i / WW)))) { const r = this.officeFurn(b, o, i); if (r !== undefined) return r; }
    if (this.tradingHouse(b) && !this.bizOf(b) && (!this.shopHours(b) || (this.nightEntry(b) && !this.isOpen(b)))) {
      if (this.closingForGuest(b)) return null;
      // Gece satış ve gündüz hizmetleri yok. Kasa içeriden, mevcut onayla açılır.
      if (b.def.svc.includes('robbank')) {
        if (o !== O.SAFE) return null;
      } else {
        // Berberde tezgâh yerine koltuk, imalathanede iş masası var.
        const register = b.type === 'barber' ? O.BCHAIR : b.type === 'brewery' ? O.DESK : O.COUNTER;
        if (o !== register) return null;
        return { label: b.name, acts: [{ n: Tr('Kasayı Boşalt'), fn: () => {
          if (this.insideB === b && this.nightEntry(b) && !this.isOpen(b) && !this.bizOf(b)) U.robStore(b, true);
        } }] };
      }
    }
    if (b.type === 'ruin') return this.ruinFurn(b, o, i);   // harabe ve mahzeni (js/ruins.js)
    if (b.off && this.inOfficeP(b)) return null;   // arka ofisten salondaki eşyaya duvarın ardından uzanılmaz
    if (b.home !== undefined) { const r = this.homeFurn(b, o); if (r !== undefined) return r; }
    if (b.type === 'mansion') { const r = this.mansionFurn(b, o); if (r !== undefined) return r; }
    if (b.type === 'club') { const r = this.clubFurn(b, o); if (r !== undefined) return r; }
    if (b.cmp) { const r = this.cmpFurn(b, o, i); if (r !== undefined) return r; }
    if (b.type === 'armsworks' || b.fab) { const r = this.fabFurn(b, o); if (r !== undefined) return r; }
    if (o === O.DARTBOARD) return { label: Tr('Dart Tahtası'), acts: svc('darts') };
    if (o >= O.TILL) return this.bizFurnActs(b, o, i);   // işletme donanımı (js/bizfurn.js)
    switch (o) {
      case O.COUNTER: return counter(b.type === 'bank' ? Tr('Veznedar') : b.type === 'hotel' ? Tr('Resepsiyon') : Tr('Tezgah'));
      case O.BAR: return counter(Tr('Bar'));
      case O.TICKET: return staff ? { label: Tr('Bilet Gişesi'), acts: svc('train') } : counter(Tr('Bilet Gişesi'));
      case O.DESK:
        if (b.type === 'sheriff') return { label: Tr('Şerifin Masası'), acts: [...svc('bounty', 'board'), { n: Tr('Konuş'), fn: () => U.openBuilding(b) }, ...this.mayBtn()] };
        if (b.type === 'land') return counter(Tr('Tapu Memuru'));   // öbür tezgâhlar gibi: E memurun bütün işlerini açar
        if (b.type === 'ranch' || b.type === 'lumber' || b.type === 'brewery') return { label: Tr('İş Masası'), acts: svc('work') };
        if (b.type === 'county') { const c = counter(Tr('İlçe Memuru')); c.acts.push(...this.mayBtn()); return c; }
        return counter(Tr('Masa'));
      case O.BED:
        if (b.type === 'hotel') {
          if (!isHotel2(b)) return { label: Tr('Otel Odası'), acts: svc('room') };
          const k = this.hotelRoomAt(b, i, 'bed');
          return k >= 0 && k === this.hotelRoom(b) && this.hotelInRoom(b, k) ? { label: Tr`${k + 1} Numaralı Oda`, acts: [{ n: Tr('Uyu'), fn: () => U.openSleep('hotel') }] } : null;   // yalnızca kiraladığın odanın içinden
        }
        if (b.type === 'doctor') return { label: Tr('Muayene Yatağı'), acts: svc('heal') };
        if (b.type === 'property' && this.props.includes(b.prop)) return { label: Tr('Yatağın'), acts: [{ n: Tr('Uyu'), fn: () => U.openSleep('home') }, { n: Tr('Oyunu Kaydet'), fn: () => this.saveGame() }, ...this.finActs()] };
        return null;
      case O.TUB: if (b.floor === -1 && downPlan(b)) return this.upSameRoom(b, i) && !this.bath ? { label: Tr('Küvet'), acts: [{ n: Tr('Küvete Gir'), fn: () => this.bathStart(b, i) }] } : null;
        return b.def.svc.includes('bath') ? { label: Tr('Küvet'), acts: svc('bath') } : null;
      case O.CARDTABLE: return { label: Tr('Kart Masası'), acts: svc('poker', 'blackjack') };
      case O.BILLIARD: return { label: Tr('Bilardo Masası'), acts: svc('billiards') };
      case O.TABLE:
        if (b.type === 'saloon' || b.type === 'cantina' || b.type === 'gambling') return { label: Tr('Masa'), acts: [...svc('meal'), ...svc('rumor'), ...svc('guards'), ...svc('arm')] };
        if (b.type === 'bakery') return { label: Tr('Masa'), acts: [{ n: Tr('Otur ve Bekle'), fn: () => U.openWait() }] };
        if (b.type === 'house') return { label: Tr('Masa'), acts: [{ n: Tr('Otur ve Bekle'), fn: () => U.openWait() }, { n: Tr('Evi Ara'), hold: 1.2, fn: () => this.searchHouse(b) }] };
        return { label: Tr('Masa'), acts: [{ n: Tr('Otur ve Bekle'), fn: () => U.openWait() }] };
      case O.PIANO: return { label: Tr('Piyano'), acts: [{ n: Tr('Piyano Çal'), fn: () => this.playPiano(b) }] };
      case O.PEW:
        if (b.type === 'church') return { label: Tr('Sıra'), acts: svc('pray') };
        return { label: 'Bank', acts: [{ n: Tr('Otur ve Bekle'), fn: () => U.openWait() }] };
      case O.ALTAR: return { label: Tr('Sunak'), acts: [...svc('donate'), ...svc('pray')] };
      case O.SAFE: {
        // kendi bankanın kasası: yönetim (js/tycoon.js)
        const z = this.bizOf(b);
        if (z && z.fin) return { label: Tr('Kasa'), acts: [{ n: Tr('Bankayı Yönet'), fn: () => U.openBankMgmt(z) }] };
        return b.def.svc.includes('robbank') ? { label: Tr('Kasa'), acts: svc('robbank') } : null;
      }
      case O.BCHAIR: return { label: Tr('Berber Koltuğu'), acts: svc('barber') };
      case O.STALL: return b.type === 'stable' ? counter(Tr('Ahır Bölmesi')) : null;
      case O.STOVE:
        if (b.type === 'property' && this.props.includes(b.prop)) return { label: Tr('Ocak'), acts: [{ n: Tr('Yemek Pişir'), fn: () => U.openCook() }] };
        return { label: Tr('Soba'), acts: [{ n: Tr('Isın'), fn: () => { P.warmBuff = Math.max(P.warmBuff, 90); UI.feed(Tr('Sobanın başında ısındın.')); this.advanceClock(10); } }] };
      case O.HOMECHEST: return this.props.includes(b.prop) ? { label: Tr('Sandık'), acts: [{ n: Tr('Sandığı Aç'), fn: () => U.openStash() }] } : null;
      case O.SHELF: case O.RACK: case O.MANNEQUIN: case O.CABINET: case O.DISPLAY: case O.SADDLE:
        return b.def.shop ? { label: o === O.CABINET || o === O.DISPLAY ? Tr('Vitrin') : Tr('Raflar'), acts: [{ n: Tr('Mallara Bak'), fn: () => (staff || !b.staff ? U.openBuilding(b) : UI.feed(Tr('Satıcı yok.'))) }] } : null;
      case O.WORKBENCH: return b.def.work ? { label: Tr('Tezgah'), acts: svc('work') } : null;
      case O.VAT: return b.def.work ? { label: Tr('Kazan'), acts: svc('work') } : null;
      case O.TELEGRAPH: return counter(Tr('Telgraf'));
      case O.FIREPLACE: case O.FORGE: case O.OVEN: {
        const fire = o === O.FIREPLACE;
        return { label: fire ? Tr('Şömine') : o === O.FORGE ? Tr('Demirci Ocağı') : Tr('@ocak|Fırın'), acts: [{ n: Tr('Isın'), fn: () => { P.warmBuff = Math.max(P.warmBuff, 90); UI.feed(fire ? Tr('Şöminenin başında ısındın.') : Tr('Ocağın sıcağında ısındın.')); this.advanceClock(10); } }] };
      }
      case O.ARMCHAIR: return { label: Tr('Koltuk'), acts: [{ n: Tr('Otur ve Bekle'), fn: () => U.openWait() }] };
      case O.GCLOCK: return { label: Tr('Ayaklı Saat'), acts: [{ n: Tr('Saate Bak'), fn: () => UI.feed(Tr`🕰️ Saat ${this.timeStr()}.`) }] };
      case O.WASHSTAND: return { label: Tr('Lavabo'), acts: [{ n: Tr('Elini Yüzünü Yıka'), fn: () => { P.clean = Math.min(100, P.clean + 25); UI.feed(Tr('Elini yüzünü yıkadın.')); this.advanceClock(5); } }] };
      case O.BOOKCASE: return { label: Tr('Kitaplık'), acts: [{ n: Tr('Kitaplara Göz At'), fn: () => { this.advanceClock(15); UI.feed(pick([Tr('Tozlu bir almanak, bir ilahi kitabı ve yarım kalmış bir roman.'), Tr('Bir kanun kitabının sayfaları kıvrılmış, kenarlarına notlar düşülmüş.'), Tr('Bir atlasta demiryolu hatları kurşun kalemle işaretlenmiş.')])); } }] };
      case O.ORGAN: return { label: Tr('Org'), acts: [{ n: Tr('Org Çal'), fn: () => this.playPiano(b, true) }] };
      case O.LECTERN: return b.type === 'church' ? { label: Tr('Kürsü'), acts: svc('pray') } : null;
      case O.WARDROBE: case O.DRESSER: return b.type === 'house' ? { label: o === O.WARDROBE ? Tr('Gardırop') : Tr('Konsol'), acts: [{ n: Tr('Evi Ara'), hold: 1.2, fn: () => this.searchHouse(b) }] } : null;
      case O.RDOOR: {
        if (b.type !== 'hotel') return null;   // malikane ve kulüpte oda kapıları hep açık
        const k = this.hotelRoomAt(b, i, 'door');
        if (k < 0 || b.openRoom === k) return null;   // açık kapıdan geçilir
        const occ = this.hotelOccupied(b, k);
        return { label: Tr`${k + 1} Numaralı Oda`, acts: [{ n: occ ? Tr('Kilitli (Dolu)') : Tr('Kilitli'), fn: () => {
          const line = occ && this.oddLine('door',b.id + ':' + k,3,Tr('“Madem uyutmuyorsun, sabah altıda bir daha vur. Treni kaçırmayayım.”'));
          UI.feed(line || (occ ? pick([Tr('İçeriden horultu geliyor. Oda dolu.'), Tr('"Meşgul!" diye sesleniyor biri içeriden.')]) : Tr('Oda boş ama kilitli. Resepsiyondan kiralayabilirsin.')), 'warn');
        } }] };
      }
      case O.SOFA: return { label: Tr('Kanepe'), acts: [{ n: Tr('Otur ve Bekle'), fn: () => U.openWait() }] };
      case O.CELLDOOR: return this.jailDoorActs(b);
    }
    return null;
  },
  playPiano(b, organ) {
    if (!organ) this.qEvent('song');
    Audio_.pianoHold = 4;
    const sc = [262, 294, 330, 349, 392, 440, 494, 523];
    const tune = organ ? [0, 4, 7, 4, 5, 4, 2, 0, 2, 4, 0] : [0, 2, 4, 4, 5, 4, 2, 0, 1, 2, 4, 2, 0];
    tune.forEach((n, k) => setTimeout(() => { Audio_.pluck(sc[n], 0.12); if (organ || k % 3 === 0) Audio_.pluck(sc[n] / 2, 0.08); }, k * (organ ? 380 : 230)));
    if (organ) { UI.feed(Tr('🎵 Orgda ağır bir ilahi çaldın.')); return; }
    UI.feed(Tr('🎵 Piyanoda eski bir türkü çaldın.'));
    const k = 'piano' + b.id;
    if (!this.dailyTalk[k]) { this.dailyTalk[k] = 1; if (chance(0.5)) { const tip = rnd(0.05, 0.3); setTimeout(() => this.earn(tip, Tr('Bahşiş')), tune.length * 230); } this.skillXp('charisma', 1); }
  },
  /* Çalışma saatleri: kasaba yapıları 06–22, her saat açık yapılar (otel, saloon...) hep. Dükkân sahibi bu saatlerde işe
     gelir; dükkânın açık olması ayrıca sahibinin gelip kapıyı açmasına bağlıdır (isOpen) */
  shopHours(b) {
    if (b.fw || b.wip && b.def.school) return false;   // yapılmakta olan okul
    if (b.shut) return false;   // kasaba gerilerken tahta perdeyle kapanan bina (js/devworld.js)
    const z = this.bizOf(b);
    if (z && z.hrs) return this.bizOpenAt(z);   // kendi dükkânının saatini sen belirlersin
    if (ALWAYS_OPEN.has(b.type) || (b.def.home && b.home === undefined)) return true;
    const owner = this.keeperRun(b);
    if (!owner || this.bizOf(b)) return this.hour >= 6 && this.hour <= 22;
    if (this.cerShut(owner)) return false;   // ailesinin düğünü ya da cenazesi (js/ceremony.js)
    const a = this.personalDay(owner);
    return this.hour >= a.start && this.hour < a.end;
  },
  // Yalnızca müşteriye hizmet veren fiziksel işletmeler. Kamu binaları ve evler ayrı kalır.
  tradingHouse(b) {
    return !!(b?.enter && !b.shut && !b.def.lock && b.home === undefined &&
      !ALWAYS_OPEN.has(b.type) && b.def.svc?.some(s => ['shop','rob','robbank','barber','bath'].includes(s)));
  },
  nightEntry(b) {
    return b.forced === this.day || b.picked === this.day || this.nightVisit === b;
  },
  closingForGuest(b) {
    return this.tradingHouse(b) && !this.shopHours(b) && !this.bizOf(b) && !this.nightEntry(b);
  },
  closingTick(b, dt) {
    // Gece yarısı gün değişse de içerideki oyuncu çıkana veya mesai başlayana dek kalabilir.
    if (b !== this.nightVisit) this.nightVisit = null;
    if (b && this.nightEntry(b)) this.nightVisit = this.tradingHouse(b) && !this.isOpen(b) ? b : null;
    if (!this.closingForGuest(b)) { this.closing = null; return; }
    if (this.closing?.b !== b) {
      this.closing = { b, left: 7 };
      const text = Tr('Paydos vakti. Kusura bakma, dükkânı kapatıyorum.');
      const clerk = b.staffNpc;
      if (clerk && !clerk.dead && !clerk.remove) clerk.say(text, 4);
      else UI.feed(this.shopNotice(b));
      UI.curInteract = null; UI._scanT = 0;
    }
    if (this.cine || (this.tk && this.tk.ask) || UI.isModal() || this.player.carry || this.player.rise || this.player.hp <= 0) return;
    this.closing.left -= dt;
    if (this.closing.left <= 0) this.leaveShop(b);
  },
  leaveShop(b) {
    const p = this.player, w = this.world;
    if (this.insideB !== b || !this.closingForGuest(b) || this.closing?.leaving) return;
    const dest = [10, 18, 26, 34].map(d => ({ x:b.door.x, y:b.door.y+d }))
      .find(q => !w.buildingAtPx(q.x,q.y) && !w.blocked(q.x,q.y,p.r || 4) && !this.solidAt(q.x,q.y,p.r || 4,p));
    if (!dest) return; // normal çıkış hâlâ açık
    this.closing = { b, leaving: true, left: 0 };
    UI.fade(() => {
      this.closing = null;
      if (this.player !== p || w.buildingAtPx(p.x,p.y) !== b || !this.closingForGuest(b)) return;
      p.x = dest.x; p.y = dest.y; p.vx = p.vy = p.mv = 0; p.ang = Math.PI/2;
      this.insideB = this.exitB = null; // görevli de çıkınca townStaff kapıyı kilitler
      UI.curInteract = UI.workTarget = UI.holdTarget = UI.autoSearch = null; UI._scanT = 0;
      Audio_.play('door_open');
      UI.feed(this.shopNotice(b));
    }, Tr('Dükkân kapandı'));
  },
  shopNotice(b) {
    const owner = this.keeperRun(b);
    if (owner && !this.bizOf(b)) {
      if (this.cerShut(owner)) return this.cerAt(owner.t).k === 'wed' ? Tr('Düğün var. Bugün öğleden sonra açık.') : Tr('Cenaze var. Bugün kapalı.');
      const a = this.personalDay(owner);
      if (this.hour < a.start) {
        const mins = Math.ceil(a.start*60);
        const time = pad2(Math.floor(mins/60)) + ':' + pad2(mins%60);
        return Tr`${owner.name} bugün ${time} civarı gelecek.`;
      }
      if (a.short && this.hour >= a.end) return Tr`${owner.name} bugün erken kapattı. Yarın uğra.`;
      if (this.hour < a.end) return Tr`${owner.name} henüz gelmedi.`;
    }
    return Tr('Dükkân kapalı. Sabah tekrar uğra.');
  },
  /* Açık mı: çalışma saatlerinde ve sahibi olan dükkânda sahibi gelip kapıyı açmışsa (b.kOpen; akşam çıkarken kilitler).
     Saat gelince dükkân kendiliğinden açılmaz, tezgâhtar gelince açılır. Sahibi olmayan (şerif ofisi, sahibi ölmüş,
     işletmecisi tutulmuş) ya da kasabası yüklü olmayan yapıda yalnızca saatler */
  isOpen(b) {
    if (!this.shopHours(b) || this.taleShut(b)) return false;
    const own = this.bizOf(b);
    return !this.keeperRun(b) || !!b.kOpen || !!(own && own.man && own.man.o);   // kendi dükkânını sahibi gelmeden de açabilirsin (js/bizcore.js bizSet)
  },
  /* Dükkânı sahibi açıp kapatıyor mu: sahibi (kasabanın sakini) kim; yoksa null. Saniyede bir yenilenir */
  keeperRun(b) {
    if (!b.staff || !b.town || ALWAYS_OPEN.has(b.type) || b.type === 'sheriff' || (b.def && b.def.lock) || !this.keeperOf) return null;
    const C = this._krC || (this._krC = new Map()), c = C.get(b);
    if (c && Math.abs(this.t - c.t) < 1) return c.r;
    const t = this.world.towns.find(x => x.id === b.town);
    let kr = t && t.spawned ? this.keeperOf(b) : null;
    const z = kr && this.bizOf ? this.bizOf(b) : null;
    if (z && z.mgr && kr.name !== z.mgr.name) kr = null;
    C.set(b, { r: kr, t: this.t });
    return kr;
  },
  /* e'nin gövdesi b'nin kapı karosuna değiyor mu (eşikte duruyor) */
  onDoor(e, b) {
    const W = this.world, r = e.r || 4;
    for (let k = 0; k < 4; k++) {
      const x = e.x + (k & 1 ? r : -r), y = e.y + (k & 2 ? r : -r), i = (y >> 4) * WW + (x >> 4);
      if (W.solid[i] === 3 && W.buildings[W.bid[i]] === b) return true;
    }
    return false;
  },
  /* Kapanmış kendi dükkânı: kapı yalnız sen önündeyken (elinde anahtarla) açılır, başkasına kilitlidir */
  ownKey(b) { const P = this.player; return !!P && !P.dead && (this.insideB === b || dist2(P.x, P.y, b.door.x, b.door.y) < 44 * 44); },
  doorOpen(b) {
    if (!b) return true;
    if (this.insideB === b || (b.def && b.def.ruin)) return true;   // harabenin kapısı menteşesinden sarkıyor
    // içeriden çıkan oyuncu kapıda sıkışmasın: kapanış saati geçmiş ya da kilitli olsa da çıkış hep açık
    if (this.exitB === b && (!this.closingForGuest(b) || this.player.y < b.door.y)) return true;
    const P = this.player;
    if (P) { const W = this.world, i = (P.y >> 4) * WW + (P.x >> 4); if (W.solid[i] === 3 && W.buildings[W.bid[i]] === b) return true; }   // tam kapı eşiğindeyken kapanırsa
    if (b.shut) return false;
    if (b.type === 'property') return this.props.includes(b.prop);
    if (b.forced === this.day || b.picked === this.day) return true;
    if (b.fab) return this.fabDoorOpen(b);   // fabrikanın ofisi, kantini, ambarı (js/factoryyard.js)
    if (b.cmp) return this.cmpDoorOpen(b);   // kale, hapishane (js/compound.js)
    if (b.home !== undefined) { const h = this.homeOf(b); return !!h && !h.sealed; }   // kendi yapın: mühürlenmediyse hep açık   // kırılan ya da maymuncukla açılan kapı o gün açık kalır
    if (b.type === 'mansion') return !!this.estate;   // malikane yalnızca sahibine
    if (b.type === 'club') return !!this.club || this.heirGuest();   // kulüp yalnızca üyelere (ve Bay Ashcombe'a yadigâr getirene)
    if (b.def.lock) return false;
    if (this.bizOf(b) && this.ownKey(b)) return true;   // kendi dükkânının anahtarı sende: saat kaç olursa olsun girersin
    if (b.kOpen && this.keeperRun(b)) return true;   // kapanışta sahibi içeriden çıkıp kilitleyene dek kapı açık (js/systems.js townStaff)
    return this.isOpen(b);
  },

  /* ================= SAVAŞ YARDIMCILARI ================= */
  /* Görüş hattı: çizginin geçtiği her karo sırayla denetlenir (DDA). Bina duvarları karonun kenarındaki ince
     bantlardır; çizginin bantla kesişip kesişmediği tam hesaplanır, böylece duvarın ardı hiçbir açıdan görünmez. */
  los(x1, y1, x2, y2) { return this.losTrace(x1, y1, x2, y2, false) > 0; },
  /* Görüş hattı izi: 0 kesik .. 1 açık. Duvar, kapalı kapı, kaya, harabe duvarı ve uçurum keser. Küçük nesneler (ağaç,
     çalı): soft (NPC algısı, js/npcsense.js) her biri görüşü 0,55 ile çarpar, belirleyicidir (fark etme titremez);
     değilse (çatışma, tanık) her biri %50 olasılıkla keser. */
  losTrace(x1, y1, x2, y2, soft) {
    // oyuncu otelin üst katındayken üst kat ile dışarısı (ve alt kat) arasında görüş yok: kapıdan bakan onu görmez
    if (this.upB && this.upAt(x1, y1) !== this.upAt(x2, y2)) return 0;
    const W = this.world;
    const dx = x2 - x1, dy = y2 - y1;
    let tx = Math.floor(x1 / 16), ty = Math.floor(y1 / 16);
    const ex = Math.floor(x2 / 16), ey = Math.floor(y2 / 16), sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1;
    const tdx = dx ? Math.abs(16 / dx) : Infinity, tdy = dy ? Math.abs(16 / dy) : Infinity;
    let tmx = dx ? (dx > 0 ? (tx + 1) * 16 - x1 : x1 - tx * 16) / Math.abs(dx) : Infinity;
    let tmy = dy ? (dy > 0 ? (ty + 1) * 16 - y1 : y1 - ty * 16) / Math.abs(dy) : Infinity;
    // doğru parçası dikdörtgenle kesişiyor mu (Liang–Barsky)
    const hit = (rx0, ry0, rx1, ry1) => {
      let t0 = 0, t1 = 1;
      const P = [-dx, dx, -dy, dy], Q = [x1 - rx0, rx1 - x1, y1 - ry0, ry1 - y1];
      for (let k = 0; k < 4; k++) {
        if (P[k] === 0) { if (Q[k] < 0) return false; continue; }
        const r = Q[k] / P[k];
        if (P[k] < 0) { if (r > t1) return false; if (r > t0) t0 = r; } else { if (r < t0) return false; if (r < t1) t1 = r; }
      }
      return t0 < t1;
    };
    const terrain = typeof D3 !== 'undefined' && D3.on3D?.();
    if (terrain) {
      const d = Math.hypot(dx, dy);
      if (d > 16 && W.ridgeHit(x1, y1, dx / d, dy / d, d) < d) return 0;
    }
    const first = tx, firstY = ty;
    let v = 1;
    for (let guard = 0; guard < 4000; guard++) {
      if (tx >= 0 && ty >= 0 && tx < WW && ty < WH) {
        const idx = ty * WW + tx, sv = W.solid[idx];
        if (sv && !(terrain && sv === 4) && !isWaterT(W.tile[idx])) {
          if (sv === 3) { if (!W.doorOpen(idx)) return 0; }
          else if (sv >= 16) {
            const X = tx * 16, Y = ty * 16;
            if (((sv & 1) && hit(X, Y, X + 16, Y + 6)) || ((sv & 2) && hit(X, Y + 12, X + 16, Y + 16)) || ((sv & 4) && hit(X, Y, X + 5, Y + 16)) || ((sv & 8) && hit(X + 11, Y, X + 16, Y + 16))) return 0;
          } else if (!(tx === first && ty === firstY) && !(tx === ex && ty === ey)) {
            // bütün karo: bina, kaya, harabe duvarı, uçurum; küçük nesneler (ağaç, çalı) görüşü azaltır ya da bazen keser
            const o = W.obj[idx];
            if (!isFurnO(o)) {
              if ((W.flags[idx] & 8) || o === O.BOULDER || WALL_O[o] || isCliffT(W.tile[idx])) return 0;
              if (o && o < 20 && SOLID_O[o]) { if (soft) { v *= 0.55; if (v < 0.1) return 0; } else if (Math.random() < 0.5) return 0; }
            }
          }
        }
      }
      if (tx === ex && ty === ey) break;
      if (tmx < tmy) { tmx += tdx; tx += sx; } else { tmy += tdy; ty += sy; }
    }
    return v;
  },
  /* İsabet kutusu: insan (yaya) tek daire; at, atlı ve uzun hayvan boyunca üç daire (baş, gövde, sağrı). out: [x, y, r]×n */
  hitCircles(e, out, pad = 0) {
    const horse = e.kind === 'horse', mnt = e.kind === 'npc' && e.mounted;
    const r = (e.r || 4) + (horse ? 3 : 1.5) + pad;
    let len = 0, a = e.ang;
    if (horse) len = e.len || 11;
    else if (mnt) { len = 11; a = e.hAng === undefined ? e.ang : e.hAng; }
    else if (e.kind === 'animal' && e.def && e.def.len) len = e.def.len * 0.5;
    out[0] = e.x; out[1] = e.y; out[2] = r;
    if (len <= r) return 1;
    const c = Math.cos(a), s = Math.sin(a), rr = Math.max(2.5, r - (mnt ? 1 : 0.5));
    out[3] = e.x + c * len * 0.7; out[4] = e.y + s * len * 0.7; out[5] = rr;
    out[6] = e.x - c * len * 0.6; out[7] = e.y - s * len * 0.6; out[8] = rr;
    return 3;
  },
  fireRay(ox, oy, ang, range, dmg, owner, opts = {}) {
    const dx = Math.cos(ang), dy = Math.sin(ang);
    const W = this.world;
    const terrain = typeof D3 !== 'undefined' && D3.on3D?.();
    // duvar mesafesi
    let wallD = range;
    for (let s = 4; s < range; s += 4) {
      const x = ox + dx * s, y = oy + dy * s;
      const idx = (y >> 4) * WW + (x >> 4);
      if (x < 0 || y < 0 || x >= WW * TS || y >= WH * TS) { wallD = s; break; }
      const sv = W.solid[idx];
      if (sv && !(terrain && sv === 4) && !isWaterT(W.tile[idx])) {
        if (sv === 3) { if (W.doorOpen(idx)) continue; wallD = s; break; }
        if (sv >= 16) { if (W.isSolidPx(x, y)) { wallD = s; break; } continue; }
        const o = W.obj[idx];
        if (isFurnO(o) && o !== O.SAFE && o !== O.STOVE && o !== O.FIREPLACE && o !== O.FORGE && o !== O.ANVIL && o !== O.OVEN) continue;   // demir ve taş eşyalar mermiyi tutar
        if ((W.flags[idx] & 8) || isCliffT(W.tile[idx]) || o === O.BOULDER || WALL_O[o] || o === O.CRATE || o === O.BARREL || o === O.WAGON || (o && o < 20 && Math.random() < 0.6)) { wallD = s; break; }
      }
    }
    let hit = null, hd = wallD, hitBody = false;
    // koruma (js/guards.js) yalnızca düşmana ve saldıran hayvana isabet ettirir; atışından önce yolun açık olduğuna bakar.
    // Savunan NPC (js/npcfeud.js: kanun adamı, direnen yolcu) haydudu ve avlanan, saldıran yırtıcıyı vurur
    const cands = opts.guard || opts.def ? this.ents.filter(e => (e.kind === 'npc' && e.hostile && !e.dead) || (e.kind === 'animal' && !e.dead && (e.state === 'attack' || (opts.def && (e.state === 'hunt' || e.state === 'eat')))))
      : opts.npc ? [this.player, ...(this.horse && !this.horse.dead ? [this.horse] : []), ...this.ents.filter(e => e.kind === 'npc' && !e.hostile && !e.dead)] : this.ents;
    for (const e of cands) {
      if (e === owner || e.dead || e.remove || e.hide || this.floorHid(e)) continue;   // üst kattayken alt kattakiler vurulmaz
      if (e === this.player && !opts.npc) continue;
      if (e === this.player && this.upB && !this.upAt(ox, oy)) continue;   // dışarıdan (kapıdan) atılan mermi üst kattaki oyuncuya ulaşmaz
      if (e.kind === 'camp' || e.kind === 'prop' || e.kind === 'pelt' || e.kind === 'crate' || e.kind === 'gun' || e.low || (e === this.horse && owner === this.player)) continue;
      if (e === this.player.riding && owner === this.player) continue;
      if (opts.npc && e.kind === 'npc' && owner.role === e.role) continue;
      if (Math.abs(e.x - ox) > range + 40 || Math.abs(e.y - oy) > range + 40) continue;
      // isabet kutusu: insan tek daire; at, atlı ve uzun hayvan boyunca iki daire (baş ve sağrı da vurulur); arabada
      // sürücü koltuğu (sürücüye isabet), gövde ve atlar mermiyi tutar (siper)
      let t = -1, body = false;
      if (e.kind === 'wagon') {
        if (e.seat) t = rayCircle(ox, oy, dx, dy, e.seat.x, e.seat.y, 9);
        if (e.bx !== undefined) for (const c of e.circles()) { const tc = rayCircle(ox, oy, dx, dy, c[0], c[1], c[2] + 1); if (tc >= 0 && (t < 0 || tc < t - 1)) { t = tc; body = true; } }
      } else {
        const n = this.hitCircles(e, HITC);
        for (let k = 0; k < n; k++) { const tc = rayCircle(ox, oy, dx, dy, HITC[k * 3], HITC[k * 3 + 1], HITC[k * 3 + 2]); if (tc >= 0 && (t < 0 || tc < t)) t = tc; }
      }
      if (t >= 0 && t < hd) { hd = t; hit = e; hitBody = body; }
    }
    // NPC'lerin ve korumanın mermisini de arabalar ve tren vagonları tutar (oyuncunun mermisi arabayı yukarıda vurur)
    let cover = false;
    const block = (cx, cy, r) => { const tc = rayCircle(ox, oy, dx, dy, cx, cy, r); if (tc >= 0 && tc < hd) { hd = tc; hit = null; cover = true; } };
    if (opts.npc || opts.guard || opts.def) for (const w of this.wagonsNow || []) {
      if (w === owner || w.rider === owner || w.bx === undefined || Math.abs(w.x - ox) > range + 60 || Math.abs(w.y - oy) > range + 60) continue;
      if (w.rider === this.player && opts.npc) continue;   // oyuncunun sürdüğü araba: mermi sürücüye (oyuncuya) gider
      for (const c of w.circles()) block(c[0], c[1], c[2] + 1);
    }
    for (const tr of this.trains || []) {
      const B = tr.box, cc = tr.circles;
      if (!B || !cc) continue;
      if (Math.max(ox, ox + dx * hd) < B[0] || Math.min(ox, ox + dx * hd) > B[2] || Math.max(oy, oy + dy * hd) < B[1] || Math.min(oy, oy + dy * hd) > B[3]) continue;
      for (let i = 0; i < cc.length; i++) block(cc[i][0], cc[i][1], TRAIN_HW);
    }
    // ıskalayan mermi nişan noktasının biraz ötesinde yere saplanır (opts.gd): toz görünür yerde kalkar
    if (!hit && opts.gd && opts.gd < hd) hd = opts.gd;
    if (terrain) {
      const stop = W.ridgeHit(ox, oy, dx, dy, hd);
      if (stop < hd) { hd = stop; hit = null; cover = true; }
    }
    if (owner === this.player) { this.suppress(ox, oy, dx, dy, hd, hit); this.sabShot(ox, oy, dx, dy, hd, dmg); }   // yakınından mermi geçen düşman titrer (js/npccombat.js)
    Reflex.whiz(ox, oy, dx, dy, hd, owner, hit);   // yanından geçtiği kişi eğilir (js/reflex.js)
    const ex = ox + dx * hd, ey = oy + dy * hd;
    this.parts.tracer(ox, oy, ex, ey);
    if (hit) {
      const was = hit.dead;
      if (hit === this.player) { if (owner) Juice.hurtFrom(owner.x, owner.y); hit.hurt(dmg, owner && owner.role === 'law' ? 'kanun' : owner && owner.role === 'hunter' ? 'avci' : 'haydut', false, owner, opts.weapon || (owner && owner.weapon)); }
      // korumanın (js/guards.js) vurduğu kanun adamı senin suçun; ödül hedefi ve hikâye kişileri de senin vurduğun gibi
      // yere yığılabilir (canlı yakalanabilsin, hikâye bozulmasın)
      else {
        if (owner && owner !== this.player) hit.hurtBy = owner;   // vuranı bilsin: kaçar ya da karşılık verir (js/npcfeud.js)
        hit.hurt(dmg, owner === this.player || (opts.guard && (hit.isLaw || hit.role === 'target' || hit.quest)) ? 'player' : 'npc', hitBody ? 'body' : 'gun');
        // savunan NPC'nin vurduğu haydut ona döner
        if (opts.def && hit.kind === 'npc' && hit.hostile && !hit.dead) { hit.foe = owner; hit.foeT = 10; hit.aggro = true; }
      }
      if (hit !== this.player && hit.kind === 'npc' && !hit.dead) Juice.flinch(hit, Math.atan2(dy, dx), dmg / 35);   // isabet tepkisi: vuruş yönünde sarsılır
      if (hit.kind === 'npc' || hit.kind === 'animal' || hit === this.player) Audio_.play('hit_flesh', { x: ex, y: ey, vol: hit === this.player ? 1.2 : 0.8 });
      else if (hit.kind === 'wagon') Audio_.play('hit_wood', { x: ex, y: ey });
      // vuruşun hissi: ölümde savrulma ve uçan şapka; oyuncunun isabetinde mikro duraklama
      if (hit !== this.player && hit.dead && !was) {
        const W_ = WEAPONS[opts.weapon || (owner && owner.weapon)] || {}, pow = W_.pellets ? 120 : W_.kind === 'long' ? 85 : 60;
        Juice.knock(hit, ang, pow); Juice.hatOff(hit, ang, pow * 0.9);
        if (owner === this.player) Juice.hitStop(hit.kind === 'animal' ? 0.032 : 0.04);
      } else if (owner === this.player && hit !== this.player && dmg >= 40) Juice.hitStop(0.012);
      if (hit.kind === 'wagon' && Math.abs(ex - this.player.x) < 700) FX.impact(ex, ey, ang);
      if (owner === this.player && hit.dead && hd > 400) this.stat('longKills', 1);
    } else {
      if (Math.abs(ex - this.player.x) < 700 && Math.abs(ey - this.player.y) < 500) FX.impact(ex, ey, ang);
      // isabetsiz mermi: duvar/taşta sekme, toprakta gömülme
      const W2 = this.world, st = W2.tileAtPx(ex, ey);
      if (hd < range - 2) Audio_.play(cover || W2.buildingAtPx(ex, ey) || W2.indoorPx(ex, ey) ? 'hit_wood' : (st === T.ROCK || st === T.CLIFF || st === T.REDROCK || st === T.MESA) || Math.random() < 0.25 ? 'ricochet' : 'hit_dirt', { x: ex, y: ey });
    }
    return hit;
  },
  explode(x, y, owner) {
    Audio_.boom(1, x, y);
    if (Phys.on) Juice.blast3D(x, y);   // 3B: ateş topu, toz halkası, savrulan parçalar (js/physics3d.js)
    else {
      this.parts.burst('smoke', x, y, 16, 50, 2, 5, '80,70,60');
      this.parts.burst('spark', x, y, 30, 140, 0.6, 1);
      this.parts.burst('debris', x, y, 14, 110, 0.9, 2, '#5a4a3a');
      this.parts.add('flash', x, y, 0, 0, 0.25, 26);
      this.parts.add('ring', x, y, 0, 0, 0.4, 50);
    }
    this.fx.shake = 9; this.fx.boom = 0.35;
    Input.rumble(1, 1, 400);
    const R = 55;
    for (const e of [...this.ents, this.player]) {
      if (e.dead || !e.hurt || this.floorHid(e)) continue;   // üst kattaki patlama alt kattakilere değmez
      const d = dist(x, y, e.x, e.y);
      if (d >= R) continue;
      const was = e.dead;
      if (e === this.player) Juice.hurtFrom(x, y);
      if (e === this.player) e.hurt(WEAPONS.dynamite.dmg * (1 - d / R) + 10, 'patlama', 'explosion', owner, 'dynamite');
      else e.hurt(WEAPONS.dynamite.dmg * (1 - d / R) + 10, owner === this.player ? 'player' : 'npc', 'explosion');
      if (e !== this.player && e.dead && !was) { const a = Math.atan2(e.y - y, e.x - x); Juice.knock(e, a, 150 * (1 - d / R) + 40); Juice.hatOff(e, a, 110); }
    }
    Juice.explosion(x, y);
    this.noise(x, y, 900, 'gun');
    Reflex.blast(x, y, R);
    this.sabBlast(x, y, owner);   // petrol tesisi, dükkân (js/sabotage.js)
    this.qEvent('blast', { x, y, owner });
  },
  noise(x, y, r, type) {
    if (type === 'gun') this._bangT = this.t;   // leşteki akbabalar ürker (js/remains.js)
    if (type === 'gun') this.townNote(x, y, 'gunfire');
    this.lastNoise = { x, y, t: this.t, type };   // tanıklar: yakın silah sesi başı çevirir (js/npcsense.js)
    Reflex.sound(x, y, r, type);   // duyan irkilir (js/reflex.js)
    this.guardNoise(x, y, r);   // uyuklayan gardiyan uyanır, devriye bakmaya gider (js/plotters.js)
    const wanted = this.law.level > 0 && this.suspect();
    for (const e of this.ents) {
      if (e.dead) continue;
      const d2 = dist2(e.x, e.y, x, y);
      if (d2 > r * r) continue;
      if (e.kind === 'animal') {
        if (e.def.beh === 'hostile' && d2 < 200 * 200) { e.state = 'attack'; e.t = 15; }
        else if (e.def.beh !== 'hostile') { e.state = 'flee'; e.t = rnd(6, 10); e.fleeFrom({ x, y }); }
      } else if (wanted && e.kind === 'npc' && e.isLaw && !e.bound) this.senseNoise(e, x, y, r, type, d2);   // aranırken kanun adamı sesi araştırır
      else if (e.kind === 'npc' && !e.hostile && e.role !== 'bandit' && !e.guard && type === 'gun') {
        if (e.talk) e.talk = null;
        if (e.isLaw) { if (e.state !== 'hurt') Reflex.alert(e, x, y); continue; }   // kanun adamı kaçmaz, bakmaya gider
        if (e.state !== 'hurt' && e.state !== 'static' && e.state !== 'report' && !e.bound) { e.state = e.role === 'town' && e.state !== 'flee' && chance(0.4) ? 'cower' : 'flee'; e.t = rnd(5, 10); if (chance(0.2)) e.say(sayPick(LINES.flee), 2); if (e.state === 'cower') setTimeout(() => { if (e.state === 'cower') e.state = 'idle'; }, 8000); }
      } else if (e.kind === 'horse' && e.owner !== 'player' && !e.rider && type === 'gun' && !e.hitch) { e.state = 'flee'; e.t = 5; e.ang = Math.atan2(e.y - y, e.x - x); }
      // haydut ve ödül hedefi: yakın silah sesi alarm, uzak ses şüphe; ses tam yeri vermez (js/npcsense.js)
      else if (e.kind === 'npc' && (e.role === 'bandit' || e.role === 'target') && !e.bound && e.state !== 'surrender') this.senseNoise(e, x, y, r, type, d2);
    }
    if (type === 'gun' && this.horse && !this.horse.dead && !this.horse.rider && this.horse.bondLv < 2 && Math.random() < 0.3) { this.horse.state = 'flee'; this.horse.t = 3; this.horse.ang = Math.random() * TAU; }
  },
  onAnimalKill(a, how) {
    this.stat('animals', 1);
    if (a.type === 'bear') this.stat('bears', 1);
    this.skillXp('hunting', a.def.xp);
    if (a.def.owned) this.crime('livestock', a.x, a.y, a);
    else this.hintOnce('hunt', Tr`İlk avın! ${Input.glyph('work')} basılı tut: derisini yüz. ${Input.glyph('interact')}: omzuna al.`, 9);
    const d = dist(this.player.x, this.player.y, a.x, a.y);
    if (d > 400) this.stat('longKills', 1);
    a.how = how;   // hikâye: ör. yayla avlanmış mı
    this.qEvent('kill', a);
  },
  onNpcKill(n, how) {
    if (n.gc !== undefined) this.gangKill(n);   // çete üyesi (js/gang.js)
    if (n.patron) this.magDied(n);   // rakip patron (js/parley.js)
    if (n.guard) { this.guardDied(n.guard, true); this.addHonor(-3); return; }   // kendi korumanı öldürdün (js/guards.js)
    this.stat('kills', 1);
    if (n.role === 'bandit' || n.role === 'target') { this.stat('bandits', 1); this.addHonor(1); this.skillXp('shooting', 6); }
    else if (n.isLaw) { if (!n.hostile || this.law.level === 0 || this.lawLoc) this.crime('murderLaw', n.x, n.y, n); else { const v = this.lawAdd('murderLaw', LAWW.CHASE, this.anonymous()); this.law.level = Math.min(5, this.law.level + (chance(0.3) ? 1 : 0)); this.addHonor(-4); UI.wanted(Tr('Kanun adamı öldürüldü'), v); } }
    else if (!n.hostile && !this.outlawed(n)) { if (n.assaulted) { this.law.bounty = Math.max(0, this.law.bounty - 3); this.addHonor(3); } this.crime(how === 'trample' ? 'trample' : 'murder', n.x, n.y, n); }
    // masum birinin cesedi kanıttır: bulunursa ve sen yakındaysan suç sana yazılır
    if (!(n.role === 'bandit' || n.role === 'target' || n.hostile && n.ncw || this.outlawed(n))) n.evidence = true;
    if (n.event && n.event.onDeath) n.event.onDeath(n);
    if (n.role === 'target' && this.activeBounty && n.bountyId === this.activeBounty.id) {
      const B = this.activeBounty;
      UI.toast(Tr('Hedef Öldü'), Tr`${n.name} — cesedini şerif ofisine götür: ${fmtMoney(Math.round(B.reward * 0.5))} (canlı teslimde ${fmtMoney(B.reward)})`, 'bounty');
    }
    if (this.player.deadeye) this.stat('deadeyeKills', 1);
    this.qEvent('kill', n);
  },
  playerDied(cause, by) {
    if (this.state !== 'play') return;
    this.state = 'dead';
    const CAUSES = { train: Tr('tren kazası'), fist: Tr('kavga'), fall: Tr('attan düşme'), kaza: Tr('otomobil kazası'), patlama: Tr('patlama'), yangin: Tr('yanma'), haydut: Tr('haydut kurşunu'), kanun: Tr('kanun adamlarının kurşunu'), avci: Tr('ödül avcısı kurşunu'), duello: Tr('düello kurşunu'), zehir: Tr('zehirlenme'), gocuk: Tr('göçük'),
      hunger: Tr('açlık'), thirst: Tr('susuzluk'), cold: Tr('soğuk'), heat: Tr('sıcak çarpması'), tired: Tr('bitkinlik'), sick: Tr('hastalık'), test: Tr('bilinmeyen') };
    this.deathCause = ANIMALS[cause] ? ANIMALS[cause].n + Tr(' saldırısı') : (CAUSES[cause] || cause || Tr('bilinmeyen'));
    this.deathInfo = this.deathReport(cause);
    if (this.difficulty === 'hard') this.deleteSave();
    this.player.deadeye = false;
    if (this.player.riding) this.player.dismount();
    Audio_.stopMusic();
    Audio_.playMusic('death');
    const P = this.player, D = Juice.playerFall(P, 'dead', cause, by);
    setTimeout(() => {
      const on = () => this.state === 'dead' && this.player === P && P.lastFall === D;
      if (on()) this.taleFuneral(() => { if (on()) UI.showDeath(); });   // Tek Hayat: cenaze (js/tale.js)
    }, 1800);
  },

  /* ================= SON ANLAR =================
     Oyuncunun aldığı hasar kaynak kaynak birikir (ölüm ekranındaki "Son anlar"): aynı kaynaktan ve aynı saldırgandan
     15 sn içinde gelen hasar tek satırda toplanır; 2 dakikadan eski satırlar atılır, en çok 8 satır tutulur.
     src: hasar anahtarı (haydut, zehir, hayvan türü, hunger...), by: saldıran (NPC ise adı yazılır), weapon: silahı */
  logHurt(src, dmg, by, weapon) {
    if (!(dmg > 0) || !src) return;
    let L = this.dmgLog || (this.dmgLog = []);
    const now = this.t, key = src + '|' + (by && by.id ? by.id : '');
    let e = null;
    for (let i = L.length - 1; i >= 0; i--) if (L[i].key === key && now - L[i].t1 < 15) { e = L[i]; break; }
    if (!e) {
      const P = this.player;
      const who = by && by.kind === 'npc' ? by.name : by && by.kind === 'animal' && by.legend ? by.def.n : src === 'zehir' && ANIMALS[P.poisonBy] ? ANIMALS[P.poisonBy].n : null;
      e = { key, src, who, weapon: weapon || (by && by.kind === 'npc' && by.weapon) || null, sum: 0, n: 0, t0: now, t1: now };
      L.push(e);
      if (L.length > 8 || now - L[0].t1 > 120) L = this.dmgLog = L.filter(x => now - x.t1 <= 120).sort((a, b) => a.t1 - b.t1).slice(-8);
    }
    e.sum += dmg; e.n++; e.t1 = now;
    if (weapon) e.weapon = weapon;
  },
  /* Son anlar satırının adı (büyük harfle başlar) */
  hurtLabel(src) {
    if (ANIMALS[src]) return Tr`${ANIMALS[src].n} saldırısı`;
    const S = { zehir: Tr('Zehir'), fall: Tr('Attan düşme'), patlama: Tr('Patlama'), yangin: Tr('Alev'), train: Tr('Tren çarpması'), fist: Tr('Yumruk'), haydut: Tr('Haydut kurşunu'), kanun: Tr('Kanun adamlarının kurşunu'), avci: Tr('Ödül avcısı kurşunu'), duello: Tr('Düello kurşunu'), gocuk: Tr('Göçük'),
      hunger: Tr('Açlık'), thirst: Tr('Susuzluk'), cold: Tr('Soğuk'), heat: Tr('Sıcak çarpması'), tired: Tr('Bitkinlik'), sick: Tr('Hastalık') };
    return S[src] || src;
  },
  /* Ölüm anının özeti: sebep, öldüren (adı ve silahı), yer, zaman ve son iki dakikanın hasar dökümü */
  deathReport(src) {
    const P = this.player, W = this.world, now = this.t;
    const tw = W.townAt(P.x, P.y, 60), near = tw ? null : this.nearestTown(P.x, P.y);
    const log = (this.dmgLog || []).filter(e => now - e.t1 <= 120).sort((a, b) => a.t1 - b.t1).slice(-6);
    let k = null;
    for (let i = log.length - 1; i >= 0 && !k; i--) if (log[i].src === src) k = log[i];   // ölümcül darbenin satırı
    return {
      src, cause: this.deathCause, who: k ? k.who : null, weapon: k ? k.weapon : null, hits: k ? k.n : 0,
      place: tw ? tw.n : W.regionAt(P.x, P.y), near: near ? { n: near.n, d: dist(P.x, P.y, near.cx, near.cy), dir: dirWord(near.cx - P.x, near.cy - P.y) } : null,
      time: this.timeStr(), date: this.dateStr(),
      log: log.map(e => ({ src: e.src, who: e.who, weapon: e.weapon, sum: e.sum, n: e.n, dur: e.t1 - e.t0, ago: now - e.t1, kill: e === k })),
      money: P.money, bank: this.bank || 0, scars: this.scars || 0,
    };
  },
  /* Ölüm sebebine göre kısa öğüt (oyunun gerçek işleyişine göre) */
  deathTip(src) {
    if (ANIMALS[src]) return Tr('Vahşi hayvanı uzaktan vur.');
    const g = k => Input.glyph(k);
    switch (src) {
      case 'zehir': return Tr('Yılan sokunca hemen Panzehir kullan.');
      case 'thirst': return Tr('Mataranı dolu tut.');
      case 'hunger': return Tr('Çantanda hep yiyecek bulunsun.');
      case 'cold': return Tr('Soğuk bölgelere kalın paltoyla git.');
      case 'heat': return Tr('Çölde sık su iç.');
      case 'tired': return Tr('Otelde, evinde ya da kampta uyu.');
      case 'sick': return Tr('Kirli su içme, çiğ et yeme. Kinin iyileştirir.');
      case 'haydut': return Tr('Canın azalınca geri çekil, Bandaj kullan.');
      case 'kanun': return Tr('Aranırken kasabalardan uzak dur.');
      case 'avci': return Tr('Ödül avcılarına para verebilir ya da teslim olabilirsin.');
      case 'duello': return Tr('«ÇEK!» yazısından önce davranma.');
      case 'fall': return Tr('Çatışmada attan in.');
      case 'kaza': return Tr('Dönüşten önce frene bas.');
      case 'patlama': return Tr('Dinamiti atınca uzaklaş.');
      case 'yangin': return Tr('Yanarken yerde yuvarlan ya da suya gir.');
      case 'train': return Tr('Raylardan uzak dur; tren yaklaşırken raydan çekil.');
    }
    return '';
  },

  /* ================= AT ================= */
  // Tepki yalnızca gerçekleşen eylemde sayılır. Etkileşim taraması sayacı ilerletmez.
  oddLine(key, target, count, line) {
    if (this.law?.level || this.player.dead || this.ents.some(e => e.mourning && !e.remove && !e.dead &&
        dist2(e.x,e.y,this.player.x,this.player.y) < 160*160)) return '';
    const prev = this.oddities.get(key);
    const hits = prev && prev.target === target && this.t - prev.t < 24 ? prev.hits + 1 : 1;
    const item = { target, t:this.t, hits, shown:prev?.shown ?? -Infinity };
    this.oddities.set(key,item);
    if (hits < count || this.t-item.shown < 180 || this.t-(this.oddities.get('last') ?? -Infinity) < 12) return '';
    item.shown = this.t;
    item.hits = 0;
    this.oddities.set('last',this.t);
    return line;
  },
  bystanderRemark(kind) {
    const P = this.player;
    const witness = this.ents.find(e => e.kind === 'npc' && e.role === 'town' && !e.remove && !e.dead &&
      !e.hide && !e.hostile && !e.mourning && !e.quest && !e.child &&
      (e.state === 'idle' || e.state === 'walk' || e.state === 'sit') &&
      dist2(P.x,P.y,e.x,e.y) < 85*85 && !this.floorHid(e) && this.los(e.x,e.y,P.x,P.y));
    const light = kind === 'lantern';
    const birds = light ? [] : Antics.flock(this);
    const signal = light && this.isNight && !this.insideB;
    if (!witness && !birds.length && !signal) return;
    const line = light
      ? this.oddLine(kind,0,8,Tr('Mors biliyorum evlat. Az önce bir çuval patates sipariş ettin.'))
      : this.oddLine(kind,0,10,Tr('Boşuna eğilip kalkma. Düşürdüğün parayı tavuk yuttu.'));
    if (!line) return;
    if (birds.length) Antics.march(this,birds);
    if (signal) Antics.signal(this);
    if (witness) witness.say(line,3.5);
  },
  whistle() {
    const P = this.player, h = this.horse;
    // art arda basılırsa (3 sn içinde) ne ıslık çalar ne at yeniden çağrılır: ses spam olmasın
    if (this.t - (this._whistleT === undefined ? -99 : this._whistleT) < 3) return;
    this._whistleT = this.t;
    Audio_.whistle();
    this.qEvent('whistle'); this.ncWarn(); this.wlWhistle();
    if (P.riding) {
      if (P.riding === h) {
        const line = this.oddLine('saddle',h.id,2,Tr('Atın kulaklarını geriye çevirdi. Seni bulmuş gibi görünüyor.'));
        if (line) { Antics.answer(h,2); UI.feed(line); }
      }
      return;
    }
    if (!h) { UI.feed(Tr('Bir atın yok.'), 'warn'); return; }
    if (h.dead) { UI.feed(Tr`${h.name} yaralı yatıyor. At Diriltici gerekli.`, 'warn'); return; }
    const d = dist(P.x, P.y, h.x, h.y);
    if (d <= 26) {
      const line = this.oddLine('nearby',h.id,3,Tr('At bir adım daha yaklaşırsa bu sefer o sana binecek.'));
      if (line) { Antics.answer(h,3); UI.feed(line); }
    }
    h.cnav = null; h._doorB = null;   // yeni çağrı: rota (ve oyuncu içerideyse kapıdaki bekleme yeri) baştan
    if (d > 1100) {
      // çok uzaktaysa oyuncunun yakınında, ekranın hemen dışında belirir (gövdesi boş bir yerde, tercihen oyuncuya yolu açık)
      const pos = this.horseNear(P, h);
      if (pos) { h.x = pos[0]; h.y = pos[1]; h.ang = pos[2]; h.spd = 0; }
    }
    // at çağrıya kişneyerek karşılık verir; ama 10 sn içinde bir kez (ıslık tekrarında kişneme yığılmaz)
    if (d > 26) { h.state = 'come'; h.t = 30; if (this.t - (h._neighT === undefined ? -99 : h._neighT) > 10) { h._neighT = this.t; setTimeout(() => Audio_.neigh(h.x, h.y), 500); } }
  },
  setHorse(h, silent) {
    if (this.horse && this.horse !== h && !this.horse.dead) {
      const old = this.horse;
      if (old.load && old.load.length) this.dropHorseLoad(old);
      this.stable.push({ breed: old.breed, name: old.name, look: old.look, bond: old.bond, named: old.named });
      if (this.stable.length > 3) this.stable.shift();
      old.remove = true;
      if (!silent) UI.feed(Tr`${old.name} ahıra gönderildi.`);
    } else if (this.horse && this.horse.dead) { const o = this.horse; if (o.load && o.load.length) this.dropHorseLoad(o); o.owner = 'npc'; o.rot = 0; o.rotC = o.rd = this.clock; }   // ölen atın düştüğü yerde kalır (js/remains.js)
    h.owner = 'player'; h.saddle = true; h.hitch = false;
    // artık kasabanın, çiftliğin ya da kampın malı değil: oradan uzaklaşınca onlarla birlikte silinmez
    delete h.town; delete h.poi; delete h.camp; h.remove = false;
    this.horse = h;
    if (!this.ents.includes(h)) this.addEnt(h);
  },

  /* ================= DOĞMA (SPAWN) ================= */
  addEnt(e) { this.ents.push(e); return e; },
  /* Kanun takviyesinin doğacağı yer (LAW_SPAWN): görülüyorsa oyuncunun, değilse son görüldüğü yerin çevresinde, en
     yakın şerifli kasabanın yönünden başlayarak; oyuncudan en az MIN px uzakta ve ekranın dışında. Bulunamazsa null */
  lawSpawnPos() {
    const L = this.law, P = this.player, seen = L.unseen < LAW_SPAWN.SEEN;
    const bx = seen ? P.x : L.lastX, by = seen ? P.y : L.lastY;
    const t = this.nearestTown(bx, by, (t) => t.buildings.some(b => b.type === 'sheriff')) || this.nearestTown(bx, by);
    const a0 = t ? Math.atan2(t.cy - by, t.cx - bx) : Math.random() * TAU;
    const ok = (x, y) => dist(x, y, P.x, P.y) >= LAW_SPAWN.MIN && !this.inSight(x, y, LAW_SPAWN.PAD);
    for (const da of [0, 0.4, -0.4, 0.8, -0.8, 1.3, -1.3, 2, -2, Math.PI]) for (const r of LAW_SPAWN.R) {
      const x = bx + Math.cos(a0 + da) * r, y = by + Math.sin(a0 + da) * r;
      if (!ok(x, y)) continue;
      const pos = this.findSpawnPos(x, y, 0, 40);
      if (pos && ok(pos[0], pos[1])) return pos;
    }
    return null;
  },
  /* (x, y) oyuncunun ekranında mı: 2B'de kamera dikdörtgeni; 3B'de eğik kameranın izdüşümü (yerde ya da baş hizasında) */
  inSight(x, y, pad = 0) {
    if (typeof D3 !== 'undefined' && D3.on3D && D3.on3D() && D3.w2s) {
      const K = D3.state.cam, on = (h) => { const q = D3.w2s(x, y, h + this.floorZ(x, y)); return q[0] > -pad && q[0] < K.vw + pad && q[1] > -pad && q[1] < K.vh + pad; };
      return on(0) || on(26);
    }
    return this.onScreen(x, y, pad);
  },
  findSpawnPos(cx, cy, r0, r1, road) {
    const W = this.world;
    for (let k = 0; k < 24; k++) {
      const a = Math.random() * TAU, r = rnd(r0, r1);
      const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
      if (x < 40 || y < 40 || x > WW * TS - 40 || y > WH * TS - 40) continue;
      if (W.blocked(x, y, 6) || W.isWaterPx(x, y) || W.indoorPx(x, y)) continue;
      return [x, y];
    }
    return null;
  },

  /* ================= BOŞ YER: atın ve araçların duracağı, sıkışmayacağı yer =================
     Satın alınan, getirilen ya da çağrılan at ve araçlar sabit bir noktaya konmaz: gövdenin tamamı (atın burnu ve sağrısı,
     aracın önü, ortası ve arkası) duvara, nesneye (lamba, elektrik direği, çit, bağlama direği, ağaç, fıçı), suya, bina
     içine ve başka bir araca değmeyen bir yer aranır. Yıllar içinde kasabaya dikilen direk ve lambalar sabit noktayı
     kapatabiliyor, araç ya da at içinde doğup kıpırdayamıyordu. */
  /* (x, y, r) bir aracın (oyuncununki, yoldaki, park etmiş) gövdesine giriyor mu (self hariç) */
  vehAt(x, y, r, self) {
    const E = this.ents;
    for (let i = 0; i < E.length; i++) {
      const o = E[i];
      if (o.kind !== 'wagon' || o === self || o.remove || o.hide || o.bx === undefined || Math.abs(o.x - x) > 80 || Math.abs(o.y - y) > 80) continue;
      if (o.penAt(x, y, r) > 0) return o;
    }
    return null;
  },
  /* At (x, y)'de ang yönüne bakarak durabilir mi: gövde, burun ve sağrı */
  horseFree(x, y, ang, self) {
    const W = this.world, c = Math.cos(ang), s = Math.sin(ang);
    if (x < 40 || y < 40 || x > WW * TS - 40 || y > WH * TS - 40) return false;
    if (W.blocked(x, y, 6) || W.indoorPx(x, y) || W.isWaterPx(x, y) || this.vehAt(x, y, 6, self) || this.trainBlock(x, y, 6)) return false;
    for (let k = 0; k < 2; k++) { const d = k ? -9 : 11, px = x + c * d, py = y + s * d; if (W.blocked(px, py, 3) || W.indoorPx(px, py)) return false; }
    return !Traffic.clash(x, y, ang, self);   // orada başka bir at ya da araba duruyorsa yer dolu
  },
  /* Araç (otomobil ya da atlı araba) ön noktası (x, y), ang yönüne bakarak durabilir mi: boyunca sıralı noktalar (ön
     uç, ön nokta, orta, arka) payla boşta; önü ya da arkası açık (sürülüp çıkılabilir) */
  VEH_PTS: { car: [[3, 6], [-5, 7], [-14, 7], [-22, 7]], wagon: [[9, 5], [0, 7], [-10, 6], [-19, 7], [-26, 6]] },
  vehFree(x, y, ang, car, self) {
    const W = this.world, c = Math.cos(ang), s = Math.sin(ang), L = this.VEH_PTS[car ? 'car' : 'wagon'];
    if (x < 60 || y < 60 || x > WW * TS - 60 || y > WH * TS - 60) return false;
    for (let k = 0; k < L.length; k++) {
      const px = x + c * L[k][0], py = y + s * L[k][0], r = L[k][1];
      if (W.blocked(px, py, r) || W.indoorPx(px, py) || W.isWaterPx(px, py) || this.vehAt(px, py, r - 1, self) || this.trainBlock(px, py, r)) return false;
    }
    const open = (d) => { const px = x + c * d, py = y + s * d; return !W.blocked(px, py, 6) && !W.indoorPx(px, py) && !W.isWaterPx(px, py); };
    return (open(18) || open(L[L.length - 1][0] - 16)) && !Traffic.clash(x, y, ang, self, car ? 'car' : 'wagon');
  },
  /* (x, y) çevresinde test(x, y) sağlanan en yakın yer: içten dışa halkalar (6 px adım, en çok R). test bir sonuç
     (ör. [x, y, ang]) ya da null döner. */
  spiralFree(x, y, R, test) {
    for (let d = 0; d <= R; d += 6) {
      const n = d ? Math.max(8, Math.round(d * TAU / 9)) : 1, a0 = (d * 0.37) % TAU;
      for (let k = 0; k < n; k++) {
        const a = a0 + k / n * TAU, r = test(x + Math.cos(a) * d, y + Math.sin(a) * d);
        if (r) return r;
      }
    }
    return null;
  },
  /* Ahırın (ya da başka bir binanın) önünde aracın bekleyeceği yer. side: tercih edilen yan (otomobil kapının solunda
     -1, yük arabası sağında 1). Arama tercih edilen noktadan başlar ve sokak boyunca genişler; kapının önü boş kalır.
     Döner: { x, y, ang } (ön nokta ve yön) */
  vehSpot(b, car, side, self) {
    const y0 = b.curbY || b.door.y + 26, dx0 = side * 30, dX = b.door.x, dY = b.door.y + 6;
    const half = car ? 9 : 11;   // ön noktanın gövde ortasına uzaklığı (yaklaşık)
    const C = this._vsc || (this._vsc = []);
    C.length = 0;
    for (const dy of [0, 8, -6, 16, 26, 38, 52]) for (let k = 0; k <= 14; k++) for (let sg = 1; sg >= -1; sg -= 2) {
      if (!k && sg < 0) continue;
      for (let q = 0; q < 2; q++) C.push([dX + dx0 + sg * k * 9, y0 + dy, q * Math.PI, Math.abs(dy) * 1.7 + k * 9 + q * 7]);
    }
    C.sort((p, q) => p[3] - q[3]);
    for (const [cx, cy, ang] of C) {
      const c = Math.cos(ang), s = Math.sin(ang), x = cx + c * half, y = cy + s * half;
      // kapının önü boş kalsın: aracın ekseni kapı noktasına 16 px'ten yaklaşmaz
      const ex = x - c * 2 * half, ey = y - s * 2 * half, vx = ex - x, vy = ey - y;
      const t = clamp(((dX - x) * vx + (dY - y) * vy) / (vx * vx + vy * vy || 1), 0, 1);
      if (Math.hypot(dX - x - vx * t, dY - y - vy * t) < 16) continue;
      if (this.vehFree(x, y, ang, car, self)) return { x, y, ang };
    }
    // sokakta yer yok: kapının çevresinde daha geniş arama
    const f = this.spiralFree(dX, dY + 40, 260, (x, y) => this.vehFree(x, y, 0, car, self) ? [x, y, 0] : this.vehFree(x, y, Math.PI, car, self) ? [x, y, Math.PI] : null);
    return f ? { x: f[0], y: f[1], ang: f[2] } : { x: dX + dx0, y: y0, ang: 0 };
  },
  /* Çağrılan atın oyuncunun yakınında belireceği yer (uzaktaysa ya da yolu yoksa): tercihen ekranın hemen dışında,
     oyuncuya düz yolu açık bir yer; olmazsa ekran dışında herhangi bir boş yer, o da olmazsa yakında boş bir yer.
     Döner: [x, y, oyuncuya bakan yön] ya da null */
  horseNear(P, h) {
    const vw = (this.vw || 900) / 2, vh = (this.vh || 600) / 2;
    for (let pass = 0; pass < 3; pass++) {
      for (let k = 0; k < 36; k++) {
        const a = Math.random() * TAU, c = Math.cos(a), s = Math.sin(a);
        const r = pass < 2 ? clamp(Math.min(vw / Math.max(0.05, Math.abs(c)), vh / Math.max(0.05, Math.abs(s))) + rnd(30, 90), 140, 460) : rnd(50, 180);
        const x = P.x + c * r, y = P.y + s * r, ang = a + Math.PI;
        if (!this.horseFree(x, y, ang, h)) continue;
        if (pass === 0 && !TownPath.walkable([x, y], [P.x, P.y], 5)) continue;
        return [x, y, ang];
      }
    }
    return null;
  },
  /* Eyerden ya da koltuktan düşen kişinin ineceği yer: (x, y)'den ang yönünde d uzaklıkta (olmazsa yanlara doğru açılarak)
     boş, suya ve bina içine düşmeyen, oraya düz yolu açık bir yer; avoid (oyuncu) varsa onun üstüne düşmez */
  fallSpot(x, y, ang, d, avoid) {
    const W = this.world;
    for (const da of [0, 0.6, -0.6, 1.2, -1.2, 1.8, -1.8, Math.PI]) for (const k of [1, 0.7]) {
      const px = x + Math.cos(ang + da) * d * k, py = y + Math.sin(ang + da) * d * k;
      if (W.blocked(px, py, 4) || W.indoorPx(px, py) || W.isWaterPx(px, py) || !TownPath.walkable([x, y], [px, py], 2)) continue;
      if (avoid && dist2(px, py, avoid.x, avoid.y) < 12 * 12) continue;
      return [px, py];
    }
    return [x, y];
  },
  /* Atı bir varlık olmayan NPC (koruma, Sully) ata biner. Gözü önündeyse oyuncunun binişi gibi: atı arkadan tırısla gelir
     (js/juice.js ghostHorse), kendisi yanından eyere sıçrar; uzaktaysa hemen atlıdır. */
  npcMount(e, look) {
    if (e.mounted || e.dead) return;
    e.mounted = look;
    if (e.hop || e.rise || e.fall || !this.onScreen(e.x, e.y, 30)) return;
    const ha = e.ang, sx = e.x, sy = e.y, sd = Math.random() < 0.5 ? 1 : -1;
    const bx = e.x + Math.cos(ha + sd * Math.PI / 2) * 9, by = e.y + Math.sin(ha + sd * Math.PI / 2) * 9;
    const sp = this.horseFree(bx, by, ha) ? [bx, by] : this.horseDrop(e.x, e.y, ha);
    e.x = sp[0]; e.y = sp[1]; e.hAng = ha;
    Juice.hop(e, true, { sx, sy, hx: sp[0], hy: sp[1], ha, ghost: true, look });
  },
  /* İner: gözü önündeyse eyerden yana sıçrar, atı öne doğru uzaklaşıp gözden kaybolur; uzaktaysa hemen yayadır */
  npcDismount(e) {
    const look = e.mounted;
    if (!look) return;
    const ha = e.hAng === undefined ? e.ang : e.hAng, hx = e.x, hy = e.y;
    e.mounted = null; e.hAng = undefined;
    if (e.dead || e.fall || e.hop || !this.onScreen(hx, hy, 30)) return;
    const land = this.fallSpot(hx, hy, ha + (Math.random() < 0.5 ? 1 : -1) * Math.PI / 2, 10);
    e.x = land[0]; e.y = land[1];
    Juice.hop(e, false, { hx, hy, ha, ghost: true, look });
  },
  /* Binicisinden ayrılan (kementle, zorla indirilen, ölen binicinin) atın yeri: binicinin yanında boş bir yer (duvara, çite,
     ağaca gömülmesin; oyuncu atı alıp binerse sıkışmasın), yoksa binicinin yeri */
  horseDrop(x, y, ang) {
    return this.spiralFree(x + 6, y, 60, (px, py) => this.horseFree(px, py, ang) ? [px, py] : null) || [x, y];
  },
  /* Yolculuktan (tren, posta arabası), hapisten sonra at oyuncunun yanında boş bir yerde bekler (lamba, direk, bağlama
     direği, fıçı üstünde değil) */
  horseBeside(h, x, y) {
    const f = this.spiralFree(x + 24, y + 8, 120, (px, py) => this.horseFree(px, py, Math.PI / 2, h) ? [px, py] : null);
    h.x = f ? f[0] : x + 24; h.y = f ? f[1] : y + 8; h.ang = Math.PI / 2; h.spd = 0; h.cnav = null;
  },
  /* Ahırdan alınan ya da çıkarılan atın duracağı yer: kapının sağ önü, olmazsa yakında boş bir yer (kapının önü boş kalır) */
  horseSpot(b, self) {
    const dX = b.door.x, dY = b.door.y + 6;
    const ok = (x, y, a) => dist2(x, y, dX, dY) >= 14 * 14 && this.horseFree(x, y, a, self);
    for (const dy of [14, 22, 30, 8, 40, 52]) for (let k = 0; k <= 10; k++) for (let sg = 1; sg >= -1; sg -= 2) {
      if (!k && sg < 0) continue;
      const x = dX + 20 + sg * k * 8, y = dY + dy;
      for (const a of [Math.PI / 2, 0, Math.PI]) if (ok(x, y, a)) return { x, y, ang: a };
    }
    const f = this.spiralFree(dX + 20, dY + 20, 220, (x, y) => ok(x, y, Math.PI / 2) ? [x, y, Math.PI / 2] : ok(x, y, 0) ? [x, y, 0] : null);
    return f ? { x: f[0], y: f[1], ang: f[2] } : { x: dX + 20, y: dY + 14, ang: Math.PI / 2 };
  },
  /* Katının içinde kalmış oyuncu atını, araçlarını ve oyuncuyu en yakın boş yere alır. Hareket katıya girmeye izin
     vermediği için bu yalnız dışarıdan gelen değişiklikte olur: yıllar içinde kasabaya dikilen direk, lamba, bağlama
     direği ya da yeni bina, eski kayıt. Oyuncu ancak iki denetim üst üste gömülü kalırsa taşınır (kapı kapanırken
     eşikte duruyorsa bir an gömülü görünebilir). */
  unstickOwned(load) {   // load: kayıt açılırken (js/savekeep.js settle), oyun başlamadan
    const W = this.world, P = this.player;
    if (!W || !P || (!load && this.state !== 'play')) return 0;
    let n = 0;
    const m = P.riding;
    for (const h of [this.horse, m && m.kind === 'horse' && m !== this.horse ? m : null]) {
      if (!h || h.dead || h.remove || (h.rider && h.rider !== P) || (!W.blocked(h.x, h.y, h.r, true) && !W.indoorPx(h.x, h.y))) continue;
      const a0 = h.ang, f = this.spiralFree(h.x, h.y, 200, (x, y) => this.horseFree(x, y, a0, h) ? [x, y, a0] : this.horseFree(x, y, a0 + Math.PI, h) ? [x, y, a0 + Math.PI] : null);
      if (!f) continue;
      h.x = f[0]; h.y = f[1]; h.ang = f[2]; h.spd = 0; h.cnav = null; n++;
      if (h.rider === P) { P.x = h.x; P.y = h.y; }
    }
    for (const w of [this.myCar, this.myWagon, m && m.kind === 'wagon' && m !== this.myCar && m !== this.myWagon ? m : null]) {
      if (!w || w.remove || (w.rider && w.rider !== P) || (!W.blocked(w.x, w.y, w.r) && !W.indoorPx(w.x, w.y)) || !this.ents.includes(w)) continue;
      const car = !!w.motor, a0 = w.ang;
      const f = this.spiralFree(w.x, w.y, 240, (x, y) => this.vehFree(x, y, a0, car, w) ? [x, y, a0] : this.vehFree(x, y, a0 + Math.PI, car, w) ? [x, y, a0 + Math.PI] : null);
      if (!f) continue;
      w.x = f[0]; w.y = f[1]; w.ang = f[2]; w.spd = 0; w.acc = 0; w.bx = undefined; w.trail(true);
      if (w.rider === P) { P.x = w.x; P.y = w.y; }
      n++;
    }
    if (!P.riding && !P.mountAnim && !P.sitAt && W.blocked(P.x, P.y, P.r, true, true)) {
      if (this._pStuck) {
        const ind = W.indoorPx(P.x, P.y);
        const f = this.spiralFree(P.x, P.y, 120, (x, y) => !W.blocked(x, y, P.r + 1) && W.indoorPx(x, y) === ind && !W.isWaterPx(x, y) ? [x, y] : null);
        if (f) { P.x = f[0]; P.y = f[1]; n++; }
        this._pStuck = false;
      } else this._pStuck = true;
    } else this._pStuck = false;
    return n;
  },
  /* split: oyun döngüsünden; ağır olan iki yarı ayrı karelerde görülür */
  spawnTick(split) {
    if (split) for (const t of this.world.towns) if (!t._res && !t.ghost) { this.residents(t); break; }   // sakin listeleri azar azar hazır olur (gece yarısı hepsi birden kurulmasın)
    this.memorialTick();
    const P = this.player, W = this.world;
    const ents = this.ents;
    const fair = this._fairS, mine = (e) => (e.dead && this.remCan(e)) || this.remThing(e) || e === this.horse || e === P.riding || e.owner === 'player' || (fair && (e.race || e.cer) && (fair.rid.includes(e) || fair.ppl.includes(e)));   // oyuncununki ya da üstünde olduğu: bölge kapanınca silinmez
    // uzaktakileri temizle; ölüler silinmez, yerinde kalır (js/remains.js)
    this.remTick(); this.graveSweep();
    for (const e of ents) {
      const d = dist(e.x, e.y, P.x, P.y);
      if (mine(e) || e.kind === 'camp' || e.keep) continue;
      if (e.kind === 'animal' && (d > 1200 || (e.dead && e.deadT > 200 && d > 500))) e.remove = true;
      if (e.kind === 'npc' && !e.town && d > 1400 && !e.bountyId) e.remove = true;
      if (e.kind === 'npc' && e.dead && e.deadT > 180 && d > 450 && !this.isBountyTarget(e)) e.remove = true;
      if (e.kind === 'horse' && e.owner !== 'player' && d > 1300 && !e.hitch && !(e.fav && this.fav.cur?.st)) e.remove = true;
    }
    // kasabalar
    for (const t of W.towns) {
      const d = dist(t.cx, t.cy, P.x, P.y);
      if (d < 1100 && !t.spawned) this.spawnTown(t);
      else if (d > 1500 && t.spawned) { t.spawned = false; t._res = null; for (const e of ents) if (e.town === t.id && !mine(e) && !e.post && !(this._fabB && e.work === this._fabB.id)) e.remove = true; }
    }
    // kasaba hayatı: sakinlerin günlük programı, dükkân çalışanları, yol trafiği
    for (const t of W.towns) if (t.spawned) { this.townTick(t); this.townStaff(t); if (t.net) this.cityTick(t); else this.townRiderTick(t); }
    if (split) { this.soon(() => this.lifeTick(1)); this.soon(() => this.lifeTick(2)); } else this.lifeTick();   // düğün, cenaze ve kasabanın öbür olayları
    this.trafficTick();
    this.nomadTick();
    this.finTick();
    // çiftlikler & kamplar
    for (const p of W.pois) {
      const d = dist(p.x, p.y, P.x, P.y);
      if (p.kind === 'farm') {
        if (d < 980 && !p.spawned) {
          p.spawned = true;
          const b = W.buildings[p.building];
          if (!p.sully) {
            const n = new NPC(b.door.x, b.door.y + 6, 'farmer', { home: { x: b.door.x, y: b.door.y + 10, r: 30 }, state: 'idle' });
            n.poi = p.pid; n.keepPoi = true; this.addEnt(n);
          }
          for (let k = 0; k < 4; k++) { const c = new Animal(p.x + rnd(-60, 60), p.y + rnd(40, 110), chance(0.6) ? 'cow' : 'chicken'); c.home = { x: p.x, y: p.y + 70, r: 80 }; c.poi = p.pid; this.addEnt(c); }
        } else if (d > 1100 && p.spawned) { p.spawned = false; for (const e of ents) if (e.poi === p.pid && !mine(e)) e.remove = true; }
      }
      if (p.kind === 'camp' && !p.gone) {
        const cleared = this.campCleared[p.pid];
        if (d < 600 && !p.spawned && !(cleared !== undefined && this.day - cleared < 3)) {
          p.spawned = true;
          const n = rndi(3, 5), gl = [];
          for (let k = 0; k < n; k++) {
            const pos = this.findSpawnPos(p.x, p.y, 20, 70);
            if (!pos) continue;
            const b = new NPC(pos[0], pos[1], 'bandit', { hostile: true, home: { x: p.x, y: p.y, r: 60 }, money: rnd(3, 15) });
            b.poi = p.pid; b.camp = p.pid; this.addEnt(b); gl.push(b);
          }
          this.gangSpawnCamp(p, gl);   // reisi, dost çeteyse tavrı (js/gang.js)
        } else if (p.spawned && d > 1100) { p.spawned = false; for (const e of ents) if (e.poi === p.pid && !e.dead && !mine(e)) e.remove = true; }
        if (p.spawned && !cleared) {
          const alive = ents.some(e => e.camp === p.pid && !e.dead && !e.remove && !e.bound);
          if (!alive && ents.some(e => e.camp === p.pid)) {
            this.gangCampOut(p.pid); this.campCleared[p.pid] = this.day; UI.toast(Tr('Kamp Temizlendi'), p.n, 'bounty'); this.addHonor(4); this.devNote(p.x, p.y, 'camp', DEV_CAMP_R);
            for (const e of ents) if (e.camp === p.pid) e.camp = -1;
            if (this.campTakeable(p)) UI.feed(Tr`${p.n}: kamp boşaldı. Ateşin başında toplayabilir ya da sahiplenebilirsin.`);
          }
        } else if (p.spawned && cleared !== undefined && this.day - cleared >= 3) delete this.campCleared[p.pid];
      }
      if (p.kind === 'property' && this.props.includes(p.prop) && this.family.spouse) {
        if (d < 600 && !p.spawned) {
          p.spawned = true;
          const b = W.buildings[p.building];
          const s = this.family.spouse;
          const f = this.frontAt(b, 10, 10), h = this.frontAt(b, 0, 16), n = new NPC(f[0], f[1], 'spouse', { look: s.look, name: s.name, home: { x: h[0], y: h[1], r: 40 } });
          n.poi = p.pid; n.keep = true; this.addEnt(n);
          this.family.children.forEach((c, i) => { const f = this.frontAt(b, -10 - i * 8, 16), k = new NPC(f[0], f[1], 'child', { look: c.look || (c.look = randomLook(c.sex)), name: c.name, home: { x: h[0], y: h[1], r: 50 } }); k.child = true; k.poi = p.pid; k.keep = true; this.addEnt(k); });
        } else if (d > 1100 && p.spawned) { p.spawned = false; for (const e of ents) if (e.poi === p.pid && !mine(e)) e.remove = true; }
      }
    }
    this.ownCampTick();
    this.feudTick();   // yırtıcılar avlanır, haydutlar yolcuları soyar, kanun adamları müdahale eder (js/npcfeud.js)
    // av hayvanları
    const inTown = W.townAt(P.x, P.y, 20);
    const nearAnimals = ents.filter(e => e.kind === 'animal' && !e.dead && !e.def.owned && dist2(e.x, e.y, P.x, P.y) < 1000 * 1000).length;
    const tgt = inTown ? 0 : 14;
    if (nearAnimals < tgt) this.spawnAnimals();
    // yolcular
    this.travelT -= 1;
    if (this.travelT <= 0 && !inTown) {
      this.travelT = rndi(8, 20);
      const cnt = ents.filter(e => e.role === 'traveler' && !e.dead).length;
      if (cnt < 4) this.spawnTraveler();
    }
    this.evidenceTick();
    // av ödülü hedefi
    const B = this.activeBounty;
    if (B && B.status === 'carried') B.spawned = true;
    const bx = B && B.status ? B.bx || B.x : B && B.x, by = B && B.status ? B.by || B.y : B && B.y;
    if (B && !B.done && !B.spawned && dist(P.x, P.y, bx, by) < 650) {
      B.spawned = true;
      const t = new NPC(bx, by, 'target', { hostile: true, name: B.name, hp: B.gang ? 230 : 170, weapon: 'repeater', home: { x: B.x, y: B.y, r: 40 }, money: rnd(3, 10), look: B.lk });
      t.bountyId = B.id; this._bountyK = JAILK[B.k] ? B.k : null; t.keep = true; t.camp = 'b' + B.id; this.addEnt(t);
      // kayıttan dönüş: hedef önceden öldürülmüş ya da bağlanmışsa öyle belirir
      if (B.status === 'dead') { t.dead = true; t.hp = 0; t.state = 'dead'; t.deadT = 0; }
      else if (B.status === 'tied') { t.state = 'tied'; t.tieT = rnd(80, 140); t.hp = 60; }
      if (!B.status) for (let k = 0; k < B.hench; k++) { const pos = this.findSpawnPos(B.x, B.y, 20, 60); if (pos) { const h = new NPC(pos[0], pos[1], 'bandit', { hostile: true, home: { x: B.x, y: B.y, r: 60 } }); h.keep = true; h.camp = 'b' + B.id; this.addEnt(h); } }
    }
    // rastgele olaylar
    this.eventT -= 1;
    if (this.eventT <= 0 && !inTown) { this.eventT = rndi(60, 120); this.spawnEvent(); }   // yolcuyken (tren, fayton) olay çıkmaz
    this.roadEvTick();   // yol olayları: kaçırma, kamp ateşi, devrilmiş araba (js/roadevents.js)
    // tümünü temizle
    this.ents = this.ents.filter(e => !e.remove);
    if (this.horse && this.horse.remove) this.horse = null;
  },
  spawnAnimals() {
    const P = this.player, W = this.world;
    let pos;
    for (let i=0; i<12; i++) {
      const q = this.findSpawnPos(P.x, P.y, 420, 880);
      if (q && !this.onScreenResident({x:q[0], y:q[1]}, 110)) { pos = q; break; }
    }
    if (!pos) return;
    const biome = W.biomeAt(pos[0], pos[1]);
    const cands = [];
    let total = 0;
    for (const k in ANIMALS) {
      const A = ANIMALS[k];
      let w = A.b[biome] || 0;
      if (!w) continue;
      if (this.isNight && A.night) w *= A.night;
      if (k === 'bear' || k === 'cougar') w *= 0.6;
      cands.push([k, w]); total += w;
    }
    if (!total) return;
    let r = Math.random() * total, type = cands[0][0];
    for (const [k, w] of cands) { r -= w; if (r <= 0) { type = k; break; } }
    const A = ANIMALS[type];
    const n = rndi(A.grp[0], A.grp[1]);
    let leader = null;
    for (let i = 0; i < n; i++) {
      const x = pos[0] + rnd(-30, 30), y = pos[1] + rnd(-30, 30);
      if (W.blocked(x, y, 5) || W.isWaterPx(x, y) && type !== 'gator') continue;
      const a = new Animal(x, y, type);
      if (leader) a.leader = leader; else leader = a;
      this.addEnt(a);
    }
  },
  spawnTown(t) {
    t.spawned = true;
    t._res = null;
    const sheriff = t.buildings.find(b => b.type === 'sheriff' && !b.shut);
    t._dep = this.mayLaw(t); if (sheriff) for (let i = 0; i < t._dep; i++) this.mayDep(t, sheriff);   // başkanın tuttuğu yardımcılar (js/mayor.js)
    if (sheriff) for (let i = 0; i < 2; i++) {
      const x = sheriff.door.x + rnd(-30, 30), y = sheriff.door.y + 20;
      const law = new NPC(x, y, 'law', { home: { x, y, r: 200 } });
      law.town = t.id; this.addEnt(law);
    }
    // romantik NPC
    const R = this.romances[t.id];
    if (R && !(this.family.spouse && this.family.spouse.id === R.id)) {
      const bs = t.buildings.filter(b => b.type !== 'station' && b.type !== 'armsworks' && !b.shut), b = bs.length ? pick(bs) : t.buildings[0];
      const at = this.frontAt(b, 6, 12), hm = this.frontAt(b, 0, 16);   // kapı kuzeye de bakabilir: evin içinde belirmesin
      const npc = new NPC(at[0], at[1], 'romance', { look: R.look, name: R.name, home: { x: hm[0], y: hm[1], r: 70 } });
      npc.town = t.id; npc.romId = R.id; this.addEnt(npc);
    }
    // bağlı atlar
    if (t.hitch && !t.ghost) for (const h of t.hitch) if (chance(0.6)) {   // hayalet kasabada bağlı at yok
      const horse = new Horse(h.x, h.y + 10, pick(['morgan', 'tennessee', 'mustang', 'nag', 'mule', 'quarter', 'paint', 'saddler']), { owner: 'npc' });
      horse.ang = Math.PI / 2; horse.hitch = true; horse.town = t.id; this.addEnt(horse);
    }
    for (let i = 0; i < 3; i++) {
      const b = pick(t.buildings.filter(b => b.type !== 'armsworks'));
      const c = new Animal(b.door.x + rnd(-20, 20), b.door.y + 16, 'chicken');
      c.home = { x: b.door.x, y: b.door.y + 16, r: 40 }; c.town = t.id; c.keepTown = true; this.addEnt(c);
    }
    for (const e of this.ents) if (e.town === t.id && e.kind === 'animal') e.keep = false;
    this.townTick(t);
    this.townStaff(t);
  },
  /* ================= GÖÇEBELER ================= */
  nomadInit() {
    this.nomads = NOMADS.map((N, k) => {
      const h = hash2(k * 17 + 3, this.seed & 0xffff, 511);
      const period = 5 + Math.floor(h * 6);                 // 5-10 yıl
      return Object.assign({}, N, { k, period, phase: Math.floor(hash2(k, this.seed & 0xffff, 77) * period), era: -1, x: 0, y: 0, spawned: false, ents: [] });
    });
  },
  yearsPassed() { return Math.floor(this.yearsAt()); },
  nomadId(c) { return 'nomad' + c.k + '_' + c.era; },
  nomadPlace(c) {
    const W = this.world, R = new RNG((this.seed * 131 + c.k * 977 + c.era * 7919) >>> 0);
    const others = (this.nomads || []).filter(o => o !== c && o.era >= 0);
    for (let tries = 0; tries < 500; tries++) {
      const x = R.int(40, WW - 40), y = R.int(40, WH - 40), i = y * WW + x;
      if (!c.bio.includes(TNAME[W.tile[i]]) || (W.flags[i] & 14)) continue;
      let dT = 1e9; for (const tw of W.towns) dT = Math.min(dT, dist(x, y, tw.cx / TS, tw.cy / TS));
      if (dT < 80 || dT > 240) continue;
      if (W.pois.some(p => dist2(p.tx, p.ty, x, y) < 26 * 26)) continue;
      if (others.some(o => dist2(o.x / TS, o.y / TS, x, y) < 90 * 90)) continue;
      if (W.railNear(x * TS + 8, y * TS + 8, 160)) continue;   // demiryolunun üstüne ya da dibine kurulmaz
      let bad = 0;
      for (let yy = -5; yy <= 5; yy++) for (let xx = -6; xx <= 6; xx++) { const j = (y + yy) * WW + x + xx, tt = W.tile[j]; if (isWaterT(tt) || isCliffT(tt) || (W.flags[j] & 14) || SOLID_O[W.obj[j]] === 1 && W.obj[j] < 20 && (Math.abs(xx) < 3 && Math.abs(yy) < 3)) bad++; }
      if (bad > 3) continue;
      return [x * TS + 8, y * TS + 8];
    }
    return null;
  },
  nomadTick() {
    if (!this.nomads) this.nomadInit();
    const P = this.player, yrs = this.yearsPassed();
    for (const c of this.nomads) {
      const era = Math.floor((yrs + c.phase) / c.period);
      if (era !== c.era) {
        const wasKnown = c.era >= 0 && this.discovered.has(this.nomadId(c));
        if (c.spawned) this.nomadDespawn(c);
        c.era = era;
        const pos = this.nomadPlace(c);
        if (!pos) { c.x = c.y = -9999; continue; }
        [c.x, c.y] = pos;
        if (wasKnown) UI.toast(Tr('Göçebeler Taşındı'), Tr`${c.n} başka bir yere göç etti. Yeni yerleri bilinmiyor.`, 'ok');
      }
      const d = dist(c.x, c.y, P.x, P.y);
      if (!c.spawned && d < 960) this.nomadSpawn(c);
      else if (c.spawned && d > 1150) this.nomadDespawn(c);
      if (c.spawned) {
        if (d < 230 && !this.discovered.has(this.nomadId(c))) {
          this.discovered.add(this.nomadId(c));
          UI.toast(Tr('Keşfedildi'), c.n, 'ok'); Audio_.chime(); this.skillXp('survival', 3);
        }
        this.nomadRoutine(c);
      }
    }
  },
  nomadSpawn(c) {
    c.spawned = true; c.ents = []; c.dyn = [];
    const W = this.world, R = new RNG((this.seed * 7 + c.k * 31 + c.era * 101) >>> 0);
    const add = (e) => { e.nomad = c.k; this.addEnt(e); c.ents.push(e); return e; };
    const fire = add(new Prop(c.x, c.y, 'fire'));
    c.fire = fire;
    const tentCols = c.kind === 'trappers' ? ['#8a7a5a', '#6a5a40'] : c.kind === 'drovers' ? ['#c8b890', '#b0a078'] : ['#d8ccb0', '#c8b890', '#b8a070'];
    const nt = c.kind === 'traders' ? 3 : 2 + R.int(0, 1);
    for (let k = 0; k < nt; k++) {
      const a = -Math.PI / 2 + (k - (nt - 1) / 2) * 0.95 + R.range(-0.2, 0.2), r = R.range(46, 58);
      const x = c.x + Math.cos(a) * r, y = c.y + Math.sin(a) * r * 0.75;
      if (W.blocked(x, y, 10)) continue;
      add(new Prop(x, y, c.kind === 'trappers' && k === 0 ? 'tipi' : 'tent', { col: R.pick(tentCols) }));
      const d = { x0: x - 11, y0: y - 8, x1: x + 11, y1: y + 3 }; W.dyn.push(d); c.dyn.push(d);
    }
    const wx = c.x + R.range(40, 60) * (R.chance(0.5) ? 1 : -1), wy = c.y + R.range(14, 30);
    if (!W.blocked(wx, wy, 12)) { add(new Prop(wx, wy, 'wagon')); const d = { x0: wx - 16, y0: wy - 6, x1: wx + 16, y1: wy + 6 }; W.dyn.push(d); c.dyn.push(d); c.wagon = { x: wx, y: wy }; }
    else c.wagon = { x: c.x + 30, y: c.y + 20 };
    add(new Prop(c.x - 16, c.y + 12, 'log')); add(new Prop(c.x + 16, c.y - 12, 'log'));
    if (c.kind === 'trappers') add(new Prop(c.x - 40, c.y + 20, 'rack'));
    if (c.kind === 'prospectors') add(new Prop(c.x + 44, c.y - 20, 'sluice'));
    W.pathVer++;   // çadırlar ve araba kasaba dışı yol bulmada engel (WildPath)
    // insanlar
    c.seats = []; for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + 0.3; c.seats.push({ x: c.x + Math.cos(a) * 17, y: c.y + Math.sin(a) * 12 }); }
    const n = 3 + R.int(0, 2);
    for (let k = 0; k < n; k++) {
      const s = c.seats[k];
      const e = add(new NPC(s.x, s.y, 'nomad', { home: { x: c.x, y: c.y, r: 70 }, money: rnd(2, 10), weapon: c.kind === 'traders' ? null : (R.chance(0.6) ? 'repeater' : null) }));
      e.seat = s; e.camp = null;
      if (k === 0) { e.leader = true; e.shop = c.shop; e.name = e.name + (c.kind === 'traders' ? Tr(' (Tüccar)') : c.kind === 'prospectors' ? Tr(' (Arayıcı)') : c.kind === 'trappers' ? Tr(' (Kürkçü)') : Tr(' (Kâhya)')); }
    }
    // atlar ve sığırlar
    for (let k = 0; k < 2; k++) { const h = add(new Horse(c.wagon.x + (k ? 14 : -14), c.wagon.y + 18, R.pick(['mule', 'nag', 'morgan', 'criollo', 'belgian']), { owner: 'npc' })); h.hitch = true; h.ang = Math.PI / 2; }
    if (c.kind === 'drovers') for (let k = 0; k < 6; k++) { const a = new Animal(c.x + R.range(-120, 120), c.y + R.range(70, 140), 'cow'); a.home = { x: c.x, y: c.y + 100, r: 90 }; add(a); }
    c.routineT = 0;
    this.nomadRoutine(c, true);
  },
  nomadDespawn(c) {
    c.spawned = false;
    for (const e of c.ents) if (!(e === this.horse)) e.remove = true;
    const W = this.world;
    W.dyn = W.dyn.filter(d => !c.dyn.includes(d));
    W.pathVer++;
    c.ents = []; c.dyn = [];
  },
  /* Göçebe gündelik hayatı: gündüz iş, akşam ateş başı, gece uyku */
  nomadRoutine(c, force) {
    c.routineT = (c.routineT || 0) - 1;
    if (c.routineT > 0 && !force) return;
    c.routineT = 5;
    const h = this.hour, P = this.player;
    const evening = h >= 18 || h < 1, night = h >= 1 && h < 6;
    for (const e of c.ents) {
      if (e.kind !== 'npc' || e.dead || e.bound || e.hostile || e.state === 'flee' || e.state === 'report' || e.state === 'robbed') continue;
      const far = dist(e.x, e.y, P.x, P.y) > 320;
      if ((evening || night) && e.seat) {
        if (e.state !== 'sit' && (far || force)) { e.x = e.seat.x; e.y = e.seat.y; }
        if (dist(e.x, e.y, e.seat.x, e.seat.y) < 10) { e.x = e.seat.x; e.y = e.seat.y; e.state = night ? 'sleep' : 'sit'; e.ang = Math.atan2(c.y - e.y, c.x - e.x); }
        else { e.state = 'walk'; e.target = e.seat; e.t = 12; }
      } else if (e.state === 'sit' || e.state === 'sleep') { e.state = 'idle'; e.t = rnd(1, 5); }
    }
  },
  nomadActions(e) {
    const acts = [{ n: Tr('Selamla'), mt: 1, fn: () => this.greet(e) }];
    if (e.leader && e.shop) acts.push({ n: Tr('Takas Et'), fn: () => UI.openShop(e.shop, NOMADS.find(n => n.shop === e.shop).n) });
    if (this.hour >= 17 || this.hour < 2) acts.push({ n: Tr('Ateş Başında Dinlen'), fn: () => this.nomadRest(e) });
    else acts.push({ n: Tr('Sohbet Et'), fn: () => this.nomadTalk(e) });
    return acts;
  },
  nomadTalk(e) {
    const c = this.nomads && this.nomads.find(n => n.k === e.nomad);
    const lines = { traders: [Tr('Doğudan mal getirdik, her şeyden biraz var.'), Tr('Yol uzun, kazanç az ama hayat güzel.'), Tr('Birkaç yıla kalmaz yine göçeriz.')],
      drovers: [Tr('Sürüyü Kansas\'a götürüyoruz. Kurtlara dikkat.'), Tr('İnek sayısı dün gece iki eksikti. Hırsız mı, kurt mu, bilemedim.'), Tr('Toz, ter ve boğa. Bizim hayatımız bu.')],
      prospectors: [Tr('Bu derede altın var, hissediyorum.'), Tr('Kazmasız adam, silahsız adam gibidir.'), Tr('Geçen hafta bir parmak kadar külçe buldum!')],
      trappers: [Tr('Kış erken geliyor bu yıl, postlar kalın.'), Tr('Ayı izleri gördüm doğu sırtında.'), Tr('Kasaba adamları postun değerini bilmez.')] };
    e.say(sayPick((c && lines[c.kind]) || lines.traders), 3.5);
    if (!this.dailyTalk['nt' + e.id]) { this.dailyTalk['nt' + e.id] = 1; this.skillXp('charisma', 1); }
  },
  nomadRest(e) {
    const P = this.player;
    e.say(sayPick([Tr('Otur, kahve taze.'), Tr('Ateş herkese yeter, yabancı.'), Tr('Gel bakalım, bir hikâye anlat.')]), 3);
    P.energy = Math.min(100, P.energy + 12); P.warmBuff = Math.max(P.warmBuff, 120); P.deCore = Math.min(100, P.deCore + 10);
    this.advanceClock(60);
    const unk = this.world.pois.filter(p => p.kind === 'landmark' && !this.discovered.has(p.id) && !this.rumored.has(p.id));
    if (unk.length && !this.dailyTalk['nr' + e.nomad]) {
      this.dailyTalk['nr' + e.nomad] = 1;
      const p = pick(unk); this.rumored.add(p.id);
      UI.feed(Tr`Ateş başında ${p.n} anlatıldı. Haritanda işaretli.`);
    } else UI.feed(Tr('Ateş başında bir saat dinlendin.'));
  },

  /* Dükkan çalışanları, saloon müşterileri, piyanist: saate göre gelir ve gider */
  townStaff(t, one) {   // one: yalnız bu yapı (kasabadan uzak fabrika, js/factory.js)
    const h = this.hour, day = this.day;
    const alive = e => e && !e.dead && !e.remove;
    for (const b of one ? [one] : t.buildings) {
      if (!b.enter) continue;
      // çalışan
      if (b.staff) {
        if (b.staffNpc && b.staffNpc.dead) {
          if (b.type === 'sheriff') {
            const S = this.census();
            S.offices[t.id] = day;
          }
          b.staffDead = day; b.staffNpc = null;
        }
        // sahibi olan dükkânın kapısını sahibi açar (içeride ya da tezgâhta) ve akşam binadan çıkınca kilitler; kilitlerken
        // içeride kalan müşteriler de çıkmış sayılır (oyuncu içeride değilken)
        const ko = this.keeperRun(b);
        if (ko) {
          const hrs = this.shopHours(b), ke = ko.ent && !ko.ent.remove && !ko.ent.dead ? ko.ent : null;
          // eşikte duran (gövdesi kapı karosunda) henüz çıkmamıştır: kapı üstüne kilitlenirse orada sıkışır
          const kIn = (ko.inside === b && !ke) || (ke && (ke.staffOf === b || this.world.buildingAtPx(ke.x, ke.y) === b || this.onDoor(ke, b)));
          if (hrs && kIn) b.kOpen = true;
          else if (!hrs && !kIn && b.kOpen && this.insideB !== b) {
            b.kOpen = false;
            for (const o of this.ents) if (o.res && !o.remove && !o.dead && !o.staffOf && this.world.buildingAtPx(o.x, o.y) === b) { o.res.inside = b; o.res.ent = null; o.remove = true; o.entered = true; }
          }
        }
        const open = this.isOpen(b) && !b.def.lock;
        // tezgâhtaki kişi, kasabanın kalıcı sakinlerinden dükkân sahibidir: işe yürüyerek gelir
        // oyuncunun işletmesi: tezgâhta işletmecisi durur (dükkânı satan eski sahip ya da sonradan tutulan biri)
        const z = this.bizOf(b);
        let kr = b.type === 'sheriff' ? null : this.keeperOf(b);
        if (z && (!kr || kr.name !== z.mgr.name)) kr = null;
        const mg = z && !kr ? z.mgr : null;
        // her saat açık yapıda (otel, saloon, istasyon...) sahibi gece evindeyken tezgâhta gece görevlisi durur: otelde
        // oda tutulur, saloonda içki alınır. Sabah sahibi işe gelince görevi ona bırakıp çekilir
        const keeperIn = !kr || (kr.inside === b && !kr.ent), shift = open && !!kr && !keeperIn && ALWAYS_OPEN.has(b.type);
        if (alive(b.staffNpc) && b.staffNpc.nightClerk && keeperIn && this.insideB !== b) { b.staffNpc.remove = true; b.staffNpc = null; }
        if (alive(b.staffNpc) && b.staffNpc.staffOf === b && kr && this.insideB !== b && this.cerShut(kr)) this.leaveWork(b.staffNpc, b, kr);   // ailesinin törenine gider; her saat açık yerde yerine görevli bakar
        if (open && !alive(b.staffNpc) && b.staffDead !== day && (keeperIn || shift) && !this.bizAfterHours(z) && !(this.counter && this.counter.b === b)) {
          const role = b.type === 'sheriff' ? 'law' : 'clerk', own = kr && keeperIn;
          const staff = b.type === 'sheriff' ? this.identity(this.sheriffId(t)) : own ? kr : mg;
          const n = new NPC(b.staff.x, b.staff.y, role, { state: 'static', home: { x: b.staff.x, y: b.staff.y, r: 6 }, money: rnd(1, 4), look: staff?.look, name: staff?.name });
          n.ang = Math.PI / 2; n.town = t.id; n.work = b.id; n.keepTown = true; if (!own) n.look = role === 'law' ? dressRole(Object.assign({}, n.look), 'law') : dressOcc(Object.assign({}, n.look), 'keeper', b.type);   // işine göre giyim
          if (own) { n.res = kr; n.staffOf = b; kr.ent = n; kr.inside = null; }
          else if (shift) n.nightClerk = true;
          if (b.type === 'church') { n.look = wearSet(Object.assign({}, n.look), SHOP_WEAR.church, n.look.sex === 'f'); n.name = Tr('Peder ') + n.name.split(' ')[1]; }
          this.taleStaff(n, b);   // hikâyenin insanı mı (js/tale.js)
          this.addEnt(n); b.staffNpc = n;
        } else if (!open && alive(b.staffNpc) && this.insideB !== b) {
          // kapanış: sahibi tezgâhtan kalkıp kapıdan çıkar, evine gider (kapıyı arkasından kilitler); uzaktaysa görünmeden
          const s = b.staffNpc;
          if (s.staffOf === b && s.res && (one || dist2(t.cx, t.cy, this.player.x, this.player.y) < 1400 * 1400)) this.leaveWork(s, b, s.res);
          else { s.remove = true; b.staffNpc = null; }
        }
      }
      // saloon müşterileri ve piyanist
      if ((b.type === 'saloon' || b.type === 'gambling' || b.type === 'cantina') && !b.shut) {
        b.patrons = (b.patrons || []).filter(alive);
        const night = h >= 19 || h < 1;
        if (night && !alive(b.pianist) && b.piano) { const n = new NPC(b.piano.x, b.piano.y + 2, 'clerk', { state: 'sit' }); n.ang = -Math.PI / 2; n.town = t.id; n.name = Tr('Piyanist ') + n.name.split(' ')[0]; this.addEnt(n); b.pianist = n; }
        else if (!night && alive(b.pianist) && this.insideB !== b) { b.pianist.remove = true; b.pianist = null; }
      }
    }
  },
  spawnTraveler() {
    const P = this.player;
    const W = this.world;
    let best = null;
    for (let tries = 0; tries < 10 && !best; tries++) {
      const r = pick(W.roads);
      if (r.spur) continue;
      const i = rndi(0, r.pts.length - 1);
      const [x, y] = r.pts[i];
      const d = dist(x, y, P.x, P.y);
      if (d > 320 && d < 810 && !this.onScreenResident({x,y}, 75)) best = { r, i, x, y };
    }
    if (!best) return;
    const dir = chance(0.5) ? 1 : -1;
    const npc = new NPC(best.x, best.y, 'traveler', { path: best.r.pts, pi: best.i, pdir: dir, mounted: chance(0.55), weapon: chance(0.3) ? 'cattleman' : null });
    this.addEnt(npc);
  },

  /* ================= RASTGELE OLAYLAR ================= */
  spawnEvent() {
    const P = this.player;
    const ahead = P.riding ? P.riding.ang : P.ang;
    // Önce yolculuk yönüne bak. Olaydaki en uzaktaki karakter için de yer bırak.
    let pos;
    for (let i=0; i<24; i++) {
      const a = ahead + rnd(-1,1) * (i < 12 ? .55 : 1.55), d = rnd(410,960);
      const q = this.findSpawnPos(P.x + Math.cos(a)*d, P.y + Math.sin(a)*d, 0, 70);
      if (q && !this.onScreenResident({x:q[0],y:q[1]},240) && !this.world.townAt(q[0],q[1],2)) { pos=q; break; }
    }
    if (!pos) { this.eventT = 4; return; }
    const [x, y] = pos;
    const types = ['robbery', 'robbery', 'ambush', 'wagon', 'peddler', 'lostitem', 'duel', 'hunt', 'lawchase', 'kidnap', 'kidnap'];
    if (this.isNight) types.push('wolves', 'wolves', 'hunt', 'campfire', 'campfire', 'campfire');
    if (this.wreckNear()) types.push('wreck', 'wreck', 'wreck');   // kasabanın çevresinde
    let type = this.forceEvent || this.evPick(types);   // son çıkanlar beklemede (js/encounters.js)
    const forced = !!this.forceEvent; if (type === 'injured' || type === 'snakebite') type = type === 'injured' ? 'f:shot' : 'f:snake'; if (!forced) this.evNote(type);
    this.forceEvent = null;
    const ev = { type, x, y, done: false };
    // yol olayları kendi yerlerini seçer (js/roadevents.js); yer bulunamazsa başka bir olay çıkar
    if (type === 'kidnap' || type === 'campfire' || type === 'wreck') {
      if ((type === 'kidnap' ? this.evKidnap(ev) : type === 'campfire' ? this.evCampfire(ev) : this.evWreck(ev))) { this.events.push(ev); return; }
      if (forced) return;
      type = ev.type = pick(types.filter(t => t !== 'kidnap' && t !== 'campfire' && t !== 'wreck'));
    }
    if (type[1] === ':') { if (!this.encMake(ev, type, x, y)) return; }
    else if (type === 'robbery') {
      // yolda soygun: haydut yolcuya yaklaşıp soyar; oyuncu karışmazsa soygun tamamlanır ya da yolcu direnir (js/npcfeud.js)
      this.feudRobberyEvent(ev, x, y);
    } else if (type === 'hunt') {
      // yırtıcılar bir yolcuyu ya da geyiği avlıyor (js/npcfeud.js)
      this.feudHuntEvent(ev, x, y);
    } else if (type === 'lawchase') {
      // kanun adamları bir haydudu kovalıyor, çatışma (js/npcfeud.js)
      this.feudChaseEvent(ev, x, y);
    } else if (type === 'ambush') {
      const n = rndi(2, 4);
      // pusu: yolu gözetlerler (yüzleri gelen oyuncuya dönük) ve tetiktedirler (js/npcsense.js); yine de gece ya da
      // çömelerek yandan dolaşan fark edilmeden geçebilir
      for (let k = 0; k < n; k++) { const p = this.highSpot(x, y, 10, 110, 10); if (p) { const b = new NPC(p[0], p[1], 'bandit', { hostile: true, home: { x: p[0], y: p[1], r: 50 } }); b.aggro = false; b.ang = Math.atan2(P.y - p[1], P.x - p[0]) + rnd(-0.6, 0.6); b.alertUntil = this.t + 600; this.addEnt(b); } }
    } else if (type === 'wagon') {
      const n = new NPC(x, y, 'stranger', { state: 'static', event: ev });
      n.eventType = 'wagon'; ev.who = n; this.addEnt(n);
      ev.wagon = { x: x + 14, y: y - 4 }; ev.pr = new EncProp(x + 22, y - 9, 'cart', ev, { ang: rnd(-0.5, 0.5) }); this.addEnt(ev.pr);
      setTimeout(() => n.say(Tr('Hey dostum! Arabamın tekerleği kırıldı, bir el atar mısın?')), 400);
    } else if (type === 'peddler') {
      const n = new NPC(x, y, 'stranger', { state: 'static', event: ev, look: wearSet(randomLook('m'), { outfit: 'frock', coat: '#4a2a3a', vestC: '#7a6238', vestP: 7, tie: 2, tieC: '#24344e', hat: 'bowler' }) });
      n.eventType = 'peddler'; this.addEnt(n);
      setTimeout(() => n.say(Tr('Tonikler, iksirler, mücevherler! Gel bak, yabancı!')), 400);
    } else if (type === 'duel') {
      const n = new NPC(x, y, 'stranger', { state: 'static', event: ev, weapon: 'cattleman', money: rnd(5, 25), look: wearSet(randomLook('m'), { outfit: 'frock', coat: '#2a2622', vestC: pick(WARD.vests), tie: 1, tieC: '#1d181a', hat: pick(['cowboy', 'gambler', 'boss']) }) });
      n.eventType = 'duel'; this.addEnt(n);
      setTimeout(() => n.say(Tr('Hey sen! Bu topraklara ikimiz fazlayız. Düello mu, yoksa korkak mısın?')), 400);
    } else if (type === 'wolves') {
      // gece kurtlar: yarısında bir yolcuyu ya da geyiği avlıyorlar, yarısında doğrudan sana saldırırlar
      if (chance(0.5)) this.feudHuntEvent(ev, x, y);
      else {
        for (let k = 0; k < rndi(3, 4); k++) { const p = this.findSpawnPos(x, y, 0, 60); if (p) { const a = new Animal(p[0], p[1], 'wolf'); a.state = 'attack'; a.t = 30; this.addEnt(a); } }
        Audio_.growl();
      }
    } else if (type === 'lostitem') {
      ev.item = pick(['pocket_watch', 'gold_ring', 'old_coin', 'cig_card', 'necklace']);
      this.lostItems.push({ x, y, item: ev.item });
    }
    this.events.push(ev);
  },

  /* kırık arabanın tekerleği takıldı: sahibi oradaysa öder ve teşekkür eder; öldürüldüyse, bağlıysa, kaçtıysa karşılığı yoktur */
  fixCart(ev) {
    if (ev.done) return;
    const n = ev.who; ev.done = true; this.skillXp('strength', 5);
    if (!n || !n.grateful || dist2(n.x, n.y, ev.x, ev.y) > 200 * 200) return;
    this.earn(rnd(0.25, 1), Tr('Tamir')); this.addHonor(4); this.stat('helped', 1);
    n.say(sayPick([Tr('Allah razı olsun dostum!'), Tr('Sağ ol dostum! Kasabaya gelirsen bir içki benden.')]), 3);
  },

  /* ================= KEŞİF / HARİTA ================= */
  revealAt(px, py, r) {
    const cx = px / TS / 4, cy = py / TS / 4, cr = r / TS / 4;
    const M = this.reveal;
    let x0 = FW, y0 = FW, x1 = -1, y1 = -1;
    for (let y = Math.max(0, Math.floor(cy - cr)); y <= Math.min(FW - 1, Math.ceil(cy + cr)); y++) {
      for (let x = Math.max(0, Math.floor(cx - cr)); x <= Math.min(FW - 1, Math.ceil(cx + cr)); x++) {
        const i = y * FW + x;
        if (M[i] || (x - cx) * (x - cx) + (y - cy) * (y - cy) > cr * cr) continue;
        M[i] = 1; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
    }
    if (x1 < 0) return false;
    this.paintFog(x0 - 6, y0 - 6, x1 + 6, y1 + 6);
    return true;
  },
  rebuildFog() { this.paintFog(0, 0, FW - 1, FW - 1); },
  /* Keşfedilmemiş yerin örtüsü (hücre başına bir piksel, haritada büyütülür): fogCanvas örtünün kendisi, fogEdge açılan yerin
     kıyısı. Keşif ızgarası keskin karelerden oluşur; burada komşularıyla yumuşatılır ve kıyısı gürültüyle bozulur, böylece
     harita elle boyanmış gibi düzensiz bir kıyıyla açılır (suluboyanın kuruyan kenarı). Yalnız değişen pencere boyanır */
  paintFog(x0, y0, x1, y1) {
    x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(FW - 1, x1); y1 = Math.min(FW - 1, y1);
    const w = x1 - x0 + 1, h = y1 - y0 + 1, M = this.reveal, R = 5;
    if (w < 1 || h < 1) return;
    // toplam tablosu: pencere + R kenar; haritanın dışı keşfedilmemiş sayılır
    const W = w + 2 * R + 1, S = new Int32Array(W * (h + 2 * R + 1));
    for (let y = 1; y <= h + 2 * R; y++) {
      const gy = y0 - R + y - 1; let row = 0;
      for (let x = 1; x < W; x++) { const gx = x0 - R + x - 1; row += gx < 0 || gy < 0 || gx >= FW || gy >= FW || !M[gy * FW + gx] ? 1 : 0; S[y * W + x] = S[(y - 1) * W + x] + row; }
    }
    const fc = this.fogCtx, ec = this.fogEdgeCtx, A = fc.createImageData(w, h), B = ec.createImageData(w, h), a = A.data, b = B.data, D = 2 * R + 1, n2 = D * D;
    const vn = (x, y, s, k) => { const u = x / s, v = y / s, i = Math.floor(u), j = Math.floor(v), p = u - i, r = v - j, fx = p * p * (3 - 2 * p), fy = r * r * (3 - 2 * r); return lerp(lerp(hash2(i, j, k), hash2(i + 1, j, k), fx), lerp(hash2(i, j + 1, k), hash2(i + 1, j + 1, k), fx), fy); };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const q = (S[(y + D) * W + x + D] - S[y * W + x + D] - S[(y + D) * W + x] + S[y * W + x]) / n2, o = (y * w + x) * 4;
      a[o] = 201; a[o + 1] = 180; a[o + 2] = 138; b[o] = 74; b[o + 1] = 44; b[o + 2] = 18;
      if (q <= 0) continue;
      let k = 1;
      if (q < 1) {
        const gx = x0 + x, gy = y0 + y, e = q + (vn(gx, gy, 9, 61) * 0.72 + vn(gx, gy, 3.6, 62) * 0.28 - 0.5) * 1.05 * Math.min(1, 4 * q * (1 - q)), t = clamp((e - 0.2) / 0.4, 0, 1), d = (e - 0.44) / 0.15;
        k = t * t * (3 - 2 * t); b[o + 3] = 118 * Math.exp(-d * d);
      }
      a[o + 3] = 255 * k;
    }
    fc.putImageData(A, x0, y0); ec.putImageData(B, x0, y0);
    this.fogVer = (this.fogVer || 0) + 1;
  },
  /* Eski kayıtlar: gezilen yollar dar açılmıştı; açılmış her yer bugünkü görüş kadar genişler (kayıtta bir kez) */
  widenReveal(r) {
    const M = this.reveal, src = M.slice(), c = Math.round(r), W = new Int8Array(2 * c + 1);
    for (let k = -c; k <= c; k++) W[k + c] = Math.floor(Math.sqrt(c * c - k * k));
    for (let y = 0; y < FW; y++) for (let x = 0; x < FW; x++) {
      const i = y * FW + x;
      if (!src[i] || (x && src[i - 1] && x < FW - 1 && src[i + 1] && y && src[i - FW] && y < FW - 1 && src[i + FW])) continue;   // yalnız kıyıdaki hücreler yayılır
      for (let k = -c; k <= c; k++) { const yy = y + k; if (yy < 0 || yy >= FW) continue; M.fill(1, yy * FW + Math.max(0, x - W[k + c]), yy * FW + Math.min(FW - 1, x + W[k + c]) + 1); }
    }
  },
  discoverUpdate() {
    if (this.upB?.depth) return;   // yeraltında: üstteki bölge ve yerler bildirilmez
    const P = this.player, W = this.world;
    // görüş: yayan MAP_SIGHT (56 karo), at üstünde biraz daha uzak, yüksekten bakınca daha da uzak
    const high = clamp((this.alt || 0) * 0.5, 0, 0.5);
    const r = MAP_SIGHT * (P.riding ? 1.2 : 1) * (1 + high) * (this.hasPerk('explore5') ? 1.35 : 1);
    this.revealAt(P.x, P.y, r);
    // kasabalar
    const t = W.townAt(P.x, P.y, 6);
    if (t) {
      if (!this.visited.has(t.id)) { this.visited.add(t.id); this.revealAt(t.cx, t.cy, 800); this.skillXp('survival', 5); }
      if (this.curTown !== t.id) { this.curTown = t.id; UI.locationTitle(t.n, W.regionAt(t.cx, t.cy)); }
    } else this.curTown = null;
    // bölge
    const reg = W.regionAt(P.x, P.y);
    if (reg !== this.curRegion) { if (this.curRegion) UI.locationTitle(reg, ''); this.curRegion = reg; }
    // yerler
    for (const p of W.pois) {
      if (this.discovered.has(p.id)) continue;
      if (dist2(p.x, p.y, P.x, P.y) < 110 * 110) {
        this.discovered.add(p.id);
        if (p.kind === 'landmark' || p.kind === 'camp' || p.kind === 'comp') {
          UI.locationTitle(p.n, Tr('Keşfedildi'));
          Audio_.discover();
          this.skillXp('survival', 8);
          if (p.type === 'lookout') { this.revealAt(p.x, p.y, 1400); UI.help(Tr('Haritanın büyük bir kısmı açıldı.'), 6); }
        } else UI.feed(Tr`📍 Keşfedildi: ${p.n}`);
      }
    }
  },
  nearestTown(px, py, filter) {
    let best = null, bd = 1e18;
    for (const t of this.world.towns) { if (filter && !filter(t)) continue; const d = dist2(px, py, t.cx, t.cy); if (d < bd) { bd = d; best = t; } }
    return best;
  },

  /* ================= GPS ================= */
  /* Dörtnala giderken kanun adamına ya da sivile çarpma: ilk iki çarpma uyarı (itilir, hasar ve
     suç yok), ikiden fazlası saldırıdır. İki dakika çarpmazsan sayaç sıfırlanır. true: bu çarpma uyarıydı */
  npcBump(e, h) {
    const now = this.playtime || 0;
    if (e._bumpAt !== undefined && now - e._bumpAt < 1.2) return true;      // aynı çarpışmanın devamı
    e.bumps = e._bumpAt === undefined || now - e._bumpAt > 120 ? 1 : (e.bumps || 0) + 1;
    e._bumpAt = now;
    if (e.bumps > 2) return false;
    e.x += Math.cos(h.ang) * 14; e.y += Math.sin(h.ang) * 14;
    h.spd *= 0.5; this.fx.shake = Math.max(this.fx.shake, 2);
    if (e.isLaw) e.say(e.bumps === 1 ? Tr('Hey! Önüne baksana!') : Tr('Bir daha çarparsan seni içeri atarım!'));
    else e.say(e.bumps === 1 ? Tr('Hey! Dikkat etsene!') : Tr('Bir daha çarparsan şerife giderim!'));
    if (e.bumps === 2) UI.feed(e.isLaw ? Tr('⚠ Kanun adamı uyardı: bir daha çarparsan saldırı sayılır.') : Tr('⚠ Uyarıldın: bir daha çarparsan saldırı sayılır.'), 'warn');
    return true;
  },
  setWaypoint(x, y, n) {
    if (x === null) { this.waypoint = null; this.gps = null; Nav.wp = null; return; }
    this.waypoint = n ? { x, y, n } : { x, y };   // n: yerin adı (haritadaki kartta yazar)
    this.computeGps();
    Audio_.ui('ok');
  },
  /* Kişisel hedefin rotası hemen kurulur (yolları izler; js/nav.js); sonra Nav.tick izler */
  computeGps() {
    Nav.wp = null; Nav.tT = 0;
    Nav.tick(0);
  },

  /* ================= ETKİLEŞİM ================= */
  /* scan (px) verilirse etkileşim belirteçleri için tarama kipi (js/imarks.js): menzil scan olur, yalnız yaya hâlde
     çalışır ve bütün adaylar (her biri kalıcı anahtarıyla: varlık, karo sırası, bina...) dizi olarak döner. Su kenarı ve
     rafinerinin adayları anahtarsızdır (belirteç çıkmaz). */
  findInteraction(scan, toolsOnly = false) {
    if (this.player.bury) return null;   // mezar kazarken, cesedi çekerken istem çıkmaz
    if(this.upB?.depth) return Underground.targets(this,this.upB,scan,toolsOnly);
    const P = this.player, W = this.world;
    const boat = this.skiff;
    if (boat?.aboard) return scan ? null : Harbor.interaction(boat);
    if (scan && (P.carry || P.riding)) return null;
    if (P.sitAt && this.meet && this.meet.on) return null;   // toplantıda: kalkış konuşma seçeneklerinden (js/parley.js)
    if (P.sitAt && P.sitAt.ev && P.sitAt.ev.rest) return scan ? null : { x: P.x, y: P.y, label: Tr('Oturuyorsun'), actions: [{ n: Tr('Kalk'), fn: () => this.campStand() }, { n: Tr('Bekle'), fn: () => UI.openWait() }] };
    if (this.bath) return scan ? null : { x: this.bath.x, y: this.bath.y, label: Tr('Küvet'), actions: [{ n: Tr('Küvetten Çık'), fn: () => this.bathEnd(false) }] };
    const cands = [], R = scan || 0;
    let ck = null;   // adayın anahtarı (tarama kipinde belirteç aynı şeye bağlı kalır)
    const add = (x, y, label, actions, pri = 0, alt = null) => {
      if (toolsOnly && !actions.some(a => a.toolId)) return;
      const d = dist(P.x, P.y, x, y) - pri;
      cands.push({ x, y, label, actions, d, alt, key: ck, menu: actions.ask, ask: actions.ask });   // ask: cevap bekleyen soru (js/dialog.js)
    };
    if (boat && !P.carry && !P.riding && !P.rope && dist2(P.x,P.y,boat.x,boat.y) <= 38*38) {
      ck = boat;
      add(boat.x,boat.y,Tr('Kürekli Kayık'),[{ n:Tr('Kayığa Bin'), fn:()=>{
        if (boat !== this.skiff || dist2(P.x,P.y,boat.x,boat.y)>38*38 || !Harbor.fits(W,boat.x,boat.y,boat.ang)) return;
        boat.aboard = true; Harbor.movePlayer(boat,boat.ang,true);
      } }],45);
      ck = null;
    }
    // kanun adamı tutuklamaya geliyorsa: teslim ol (uzaktan, at üstünden de; atlı kanun adamı geniş daireler çizer)
    const cop = this.arrestingCop(130);
    if (cop) return scan ? null : { x: cop.x, y: cop.y, far: true, label: cop.name + Tr(' (Kanun)'), actions: [{ n: Tr('Teslim Ol'), hold: 0.7, fn: () => this.surrender(cop) }, ...this.bribeActs(cop)] };
    // ödül avcıları sıkıştırdıysa en yakınına seslenilir (at üstünden de): basılı tutunca teslim ol, kısa basınca seçenekler
    const hn = this.posseNear(240);
    if (hn) return scan ? null : { x: hn.x, y: hn.y, far: true, label: `${hn.name} · ${Tr('Ödül Avcısı')}`, actions: this.hunterActions(hn) };
    // omuzda yük varken etkileşim yalnızca yükle ilgilidir
    if (P.carry && !P.riding) return this.carryInteraction();
    if (P.riding) {
      const acts = [{ n: Tr('İn'), fn: () => P.dismount(false, true) }];
      if (P.riding.kind === 'wagon' && P.riding.cargo) acts.push({ n: P.riding.stage ? Tr('Posta Çantasını Ara') : Tr('Yükü Ara'), hold: 1.2, fn: () => this.lootWagon(P.riding) });
      // at sırtında şerif ofisinin kapısına gelince eyerdeki suçluyu teslim et
      const h = P.riding;
      if ((h === this.horse || h.kind === 'wagon' && this.cargoWagon(h)) && h.load.length) {
        const off = W.buildings.find(b => b.type === 'sheriff' && !b.shut && dist2(b.door.x, b.door.y, P.x, P.y) < 60 * 60);
        if (off) for (const e of h.load) if (e.kind === 'npc') acts.push({ n: Tr`Şerife Teslim Et: ${e.name}`, fn: () => this.deliverToSheriff({ e, h }) });
      }
      this.bizRidingActions(acts);
      // yakındaki biriyle (yaya, atlı ya da araba sürücüsü) eyerden selamlaşılır. Bugün selam vermediğin biri varsa E'ye kısa
      // basmak selam verir, inmek için basılı tutulur (long); selamlaştıktan sonra ya da kimse yokken kısa basış indirir.
      // Öbür seçenekler menüde; istem ilkini seçeneklerin yanında gösterir, menü onun üstünde açılır (peek)
      const so = this.mountedSocial(), k = acts.length;
      if (so) for (const a of so.acts) acts.push(Object.assign({}, a, { n: a.n + ': ' + so.name }));
      const fr = this.fairRide(), hi = !fr && so && so.acts[0].mt && (so.acts[0].fav || so.acts[0].n === Tr('Selamla') && (so.e.kind === 'wagon' ? !(this.t - (so.e.hiT || -99) < 40) : so.e.greetDay !== this.day));
      if (hi) acts.unshift(acts.splice(k, 1)[0]);
      const fv = hi ? null : fr || this.fuelRide() || this.favRide(); if (fv) acts.unshift(fv);   // komşunun kaçan atı, ilacın bırakılacağı kapı (js/favors.js)
      // at sırtından kapı/tren vb. yok
      return { x: P.x, y: P.y, label: P.riding.name || Tr('At'), actions: acts, riding: true, peek: hi || fv ? 0 : so ? k : 0, long: hi || fv ? { a: acts[1], t: 0.45 } : null };
    }
    if (!scan && this.closingForGuest(this.insideB)) {
      const b = this.insideB;
      return { x: P.x, y: P.y, label: b.name, urgent: true, actions: [{ n: Tr('Dışarı Çık'), fn: () => this.leaveShop(b) }] };
    }
    if (this.fndT) this.fndScan(add);   // kurduğun kasaba: şantiyeler, yapı yeri gösterme (js/found.js)
    if (this.gang) this.gangScan(add);   // çete işleri, reisi olduğun kamp (js/gang.js)
    if (this._out) this.outScan(add);   // kendi kasabasında oturan patron (js/succession.js)
    if (this.meet) this.meetScan(add);   // toplantı masası (js/parley.js)
    if (this._mayS) this.mayScan(add);   // seçim kürsüsü (js/mayor.js)
    if (this._fireS) this.fireScan(add);   // kova doldurma ve dökme (js/townfire.js)
    this.fireToolScan(add, toolsOnly);   // kibrit, çakmak: "Ateşe Ver" (js/firetools.js)
    if (P.fire) this.blzScan(add);   // üstün yanıyor: yuvarlan (js/blaze.js)
    this.favScan(add, R);   // komşu ricası: doktorun tezgâhı, evin kapısı (js/favors.js)
    // varlıklar
    for (const e of this.ents) {
      if (e.hide || this.floorHid(e) || e.patron && !e.dead && !e.bound && !e.hostile || e.postie && !e.dead) continue;
      if (e.remove || e.fall) continue;   // eyerden düşen kişiyle o yarım saniyede etkileşim yok
      const d = e.kind === 'wagon' ? Math.min(dist(P.x, P.y, e.x, e.y), dist(P.x, P.y, e.bx, e.by), dist(P.x, P.y, e.bx - Math.cos(e.bang) * 12, e.by - Math.sin(e.bang) * 12))   // arabanın gövdesi atların arkasında; arkasından da yetişilir
        : e.type === 'wreck' ? this.wrReach(e) : dist(P.x, P.y, e.x, e.y);   // yan yatmış araba: gövdenin boyunca
      if (d > (R || (e.held ? 50 : e.mounted ? 40 : 30))) continue;   // atlının atı uzun: yanındaki yayaya biraz daha uzaktan yetişir
      ck = e;
      if (e.kind === 'horse') {
        if (e === this.horse) {
          if (e.dead) { add(e.x, e.y, e.name, [{ n: Tr('At Diriltici Kullan'), fn: () => this.consume('horse_reviver') }]); continue; }
          const acts = [{ n: Tr('Bin'), fn: () => P.mount(e) }, { n: Tr('Atı Okşa'), fn: () => { e.addBond(3); Audio_.neigh(); UI.feed(Tr`${e.name} mutlu görünüyor.`); } }];
          const st = this.homeStableNear(e.x, e.y);
          if (st) acts.push({ n: Tr('Atını Besle ve Dinlendir'), fn: () => this.homeRestHorse(st) });
          if (P.has('horse_brush')) acts.push({ n: Tr('Fırçala'), toolId: 'horse_brush', fn: () => { e.addBond(5); e.dirty = 0; UI.feed(Tr`${e.name} tertemiz oldu.`); this.qEvent('brush', e); } });
          if (P.has('hay')) acts.push({ n: Tr('Saman Ver'), fn: () => this.consume('hay') });
          if (P.has('horse_tonic')) acts.push({ n: Tr('At Toniği Ver'), fn: () => this.consume('horse_tonic') });
          acts.push({ n: Tr('Heybeyi Aç'), fn: () => UI.openSatchel() });
          acts.push(...this.horseLoadActions(e), { n: e.named ? Tr('Adını Değiştir') : Tr('Ad Ver'), fn: () => this.nameHorse(e) });
          add(e.x, e.y, e.name, acts, 4);
        } else if (e.fav && !e.dead) {
          if (this.fav.cur && !this.fav.cur.st) add(e.x, e.y, e.name, [{ n: Tr('Dizginini Tut'), mt: 1, fn: () => this.favLead(e) }], 6);   // komşunun kaçan atı (js/favors.js)
        } else if (e.enc && this.encHorseActs(e)) { const A = this.encHorseActs(e); if (A.length) add(e.x, e.y, e.name, A, 6);   // kaçan at
        } else if (!e.dead && !e.rider && e.owner === 'npc') {
          add(e.x, e.y, Tr('Başkasının Atı'), [{ n: Tr('Atı Çal'), fn: () => { this.crime('horsetheft', e.x, e.y); this.setHorse(e); P.mount(e); } }]);
        }
        continue;
      }
      // yerdeki silah cesedin hemen önüne düşer: ancak silaha belirgin biçimde daha yakınken onun eylemi çıkar, ceset önde kalır
      if (e.kind === 'gun') { const a = this.gunPickAction(e); if (a) add(e.x, e.y, e.name, [a], -4); continue; }
      if (e.kind === 'lamp') { add(e.x, e.y, e.name, this.lampActions(e), 1); continue; }
      if (e.kind === 'grave') { const a = this.graveActions(e); if (a.length) add(e.x, e.y, e.name, a, -6); continue; }
      if ((e.kind === 'animal' || e.kind === 'npc' || e.kind === 'pelt' || e.kind === 'crate') && this.carryableActions(e, add, d)) continue;
      if (e.kind === 'animal') {
        if (!e.dead && e.def.tame && d < 30) add(e.x, e.y, e.def.n, [{ n: Tr('Sakinleştir ve Evcilleştir'), hold: 2.5, fn: () => this.tameHorse(e), check: () => P.crouch || e.state !== 'flee' }]);
        continue;
      }
      // kamp ateşindeki yabancının kampı (js/roadevents.js)
      if (e.kind === 'camp' && e.stranger) { const acts = this.cfActs(e.stranger); if (acts.length) add(e.x, e.y, Tr('Yolcunun Kampı'), acts, 3); continue; }
      if (e.kind === 'camp' && e.tent === false) { add(e.x, e.y, Tr('Kamp Ateşi'), [{ n: Tr('Kamp Menüsü'), fn: () => UI.openCamp() }, ...this.campFireActs(e), { n: Tr('Ateşi Söndür'), hold: 0.8, kneel: 'work', fn: () => this.packCamp() }], 4); continue; }
      if (e.kind === 'camp') { add(e.x, e.y, Tr('Kamp'), [{ n: Tr('Kamp Menüsü'), fn: () => UI.openCamp() }, ...this.campFireActs(e), { n: Tr('Kampı Topla'), hold: 1.2, kneel: 'work', fn: () => this.packCamp() }, ...(this.gang.mem || e.hideout ? [] : [this.gang.own ? { n: Tr('Çeteyi Yönet'), fn: () => UI.openGang() } : { n: Tr('Çete Kur'), fn: () => UI.openGangFound() }]), ...this.fndCampActs(e)], 4); continue; }
      // efsanenin izi: incelenince arama çemberi daralır (js/legends.js)
      if (e.kind === 'prop' && e.lgClue) { add(e.x, e.y, e.label, [{ n: Tr('İzi İncele'), hold: 0.8, kneel: 'look', fn: () => this.legendClue(e) }], 1); continue; }
      // devrilmiş yük arabası (js/roadevents.js)
      if (e.kind === 'prop' && e.type === 'wreck' && e.event) { const acts = this.wrPropActs(e.event), q = this.wrPoint(e); if (acts.length) add(q[0], q[1], Tr('Devrilmiş Araba'), acts, 1); continue; }
      // hikâyenin yerdeki küçük eşyaları (js/tale.js)
      if (e.town3) { const acts = e.acts ? e.acts() : []; if (acts.length) add(e.x, e.y, e.label, acts, 4); continue; }   // kasaba olaylarının eşyası (js/townprops.js)
      if (e.kind === 'tale') { const acts = this.talePropActs(e); if (acts.length) add(e.x, e.y, e.type === 'fire' ? Tr('Ateş') : e.type === 'kinin' ? Tr('Raf') : Tr('Sönmüş Ateş'), acts, 5); continue; }
      if (e.kind === 'wagon') { this.wagonActions(e, add); continue; }
      if (e.kind === 'npc') {
        if (e.dead) continue;
        if (e.hostile && e.aggro) continue;
        const acts = e.tale ? this.taleActs(e, this.npcActions(e)) : this.npcActions(e);   // hikâyenin insanları (js/tale.js)
        // barışçıl atlıya E'ye dokununca selam verilir; eyerden çekmek X ile açılan seçeneklerde
        if (acts.length > 1 && acts[0].pull && !e.hostile && !e.bountyId && e.role !== 'bandit' && e.role !== 'target') acts.push(acts.shift());
        if (acts.length) add(e.x, e.y, e.res ? `${e.name} · ${this.occName(e.res)} <span class="dim">(${MOODS[this.moodOf(e.res)].n})</span>` : e.role === 'hunter' ? `${e.name} · ${Tr('Ödül Avcısı')}` : e.servant ? `${e.name} · ${SERVANTS[e.servant].n}` : e.heirNpc ? `${e.name} · ${Tr('Koleksiyoncu')}` : e.guard ? `${e.name} · ${GUARD_TRAITS[e.guard.trait].n} ${Tr('Koruma')}` : e.name, acts, 3);
      }
    }
    this.cmpWallActs(add, R);   // surdaki gizli geçit (js/compound.js)
    // kayıp eşyalar
    for (let i = 0; i < this.lostItems.length; i++) {
      const L = this.lostItems[i];
      ck = L;
      if (dist2(P.x, P.y, L.x, L.y) < (R || 26) * (R || 26)) add(L.x, L.y, Tr('Yerde bir şey parlıyor'), [{
        n: Tr('Al'), kneel:'pick', check:() => this.lostItems.includes(L), fn:() => {
          const index=this.lostItems.indexOf(L);
          if (index>=0 && P.addItem(L.item)) this.lostItems.splice(index,1);
        }
      }]);
    }
    // olay arabası
    for (const ev of this.events) if (ev.wagon && !ev.done && dist2(P.x, P.y, ev.wagon.x, ev.wagon.y) < (R || 30) * (R || 30) && (ck = ev)) add(ev.wagon.x, ev.wagon.y, Tr('Kırık Araba'), [{ n: Tr('Tekerleği Tamir Et'), hold: 3, kneel: 'work', fn: () => this.fixCart(ev) }]);
    for(const port of W._ports||[]){
      const {x,y}=port.harborPier,px=x-3*TS;
      if(dist2(P.x,P.y,px,y)<(R||30)**2){
        const offer=Harbor.offer(port);ck=port;
        add(px,y,Tr('Saint Clement · Doğu Rıhtımı'),[{n:offer.label+(offer.right?' · '+offer.right:''),fn:offer.fn}],6);ck=null;
      }
    }
    // Editor interactions also cover empty tiles (notes and buried caches).
    Underground.surface(this,W.buildingAtPx(P.x,P.y),R,(x,y,label,actions,pri)=>{
      ck='furniture:'+x+','+y; add(x,y,label,actions,pri); ck=null;
    });
    FixedWorld.nearby(this, R, (x,y,label,actions,pri,id) => {
      ck = id; add(x,y,label,actions,pri); ck = null;
    });
    // nesneler
    const tRad = R ? Math.ceil(R / TS) : 1, tx0 = (P.x >> 4) - tRad, ty0 = (P.y >> 4) - tRad;
    for (let ty = ty0; ty <= ty0 + tRad * 2; ty++) for (let tx = tx0; tx <= tx0 + tRad * 2; tx++) {
      if (!W.inb(tx, ty)) continue;
      const i = ty * WW + tx, o = W.obj[i];
      if (!o && !this.woodlots.has(i)) continue;
      // Never let generic loot or harvesting bypass an authored condition.
      const site = W._authored?.cells.get(i);
      if (site && site.object === o && (!site.building || !W.buildings[W.bid[i]]?.floor)) continue;
      const ox = tx * TS + 8, oy = ty * TS + 8;
      if (dist2(P.x, P.y, ox, oy) > (R || 22) * (R || 22)) continue;
      const secret=W.buildings[W.bid[i]]?.secret;
      if(secret && (secret.a===i || secret.z===i)) continue;
      ck = i;
      if (!o) {
        const a = Woodcutting.pickup(i, ox, oy);
        if (a) add(ox, oy, Tr('Odun Yığını'), [a], 6);
        continue;
      }
      // Ormandaki her gövde için uzaktan işaret ve kesim eylemi üretme.
      if (!R && P.has('axe') && Woodcutting.cuttable(W,i) && Woodcutting.handsFree(P)) {
        add(ox, oy, Tr('Ağaç'), [Woodcutting.action(i,ox,oy)], -5);
        continue;
      }
      // harabenin (ve mahzeninin) içindeki sandık, fıçı ve iskelet de aranır (js/ruins.js)
      if ((o === O.CRATE || o === O.BARREL || o === O.BONES) && W.bid[i] >= 0 && W.buildings[W.bid[i]].type === 'ruin' && W.buildingAtPx(P.x, P.y) === W.buildings[W.bid[i]]) {
        const fa = this.ruinFurn(W.buildings[W.bid[i]], o, i);
        if (fa) add(ox, oy, fa.label, fa.acts, 2);
        continue;
      }
      const H = HARVEST[o];
      if (H && W.season === 3 && (isHerbO(o) || o === O.APPLE || o === O.CROP) && (W.snowyTile(tx, ty) || o !== O.ORE && W.bareTree(tx, ty) && o === O.APPLE)) continue;
      if (H) {
        const hv = W.harvested.get(i);
        if (hv !== undefined && hv > this.day) continue;
        // yerden toplama E'de kalır (e: 1); aletle kazmak Q'nun işidir (js/ui.js isWork)
        const available = () => W.obj[i]===o && (W.harvested.get(i) ?? -1)<=this.day;
        if (o === O.ARTIFACT) { add(ox, oy, Tr('Parlayan Bir Şey'), [{ n: Tr('İncele'), hold: 0.5, e: 1, kneel: 'inspect', check:available, fn: () => this.pickArtifact(i) }]); continue; }
        if (H.tool && !P.has(H.tool)) { add(ox, oy, Tr('Cevher Kayası'), [{ n: Tr('Kazma gerekli'), fn: () => UI.feed(Tr('Cevher kazmak için bir kazmaya ihtiyacın var.'), 'warn') }]); continue; }
        const kneel = H.tool ? null : o===O.APPLE ? 'fruit' : o===O.CROP ? 'crop' : 'pluck';
        add(ox, oy, H.label.split(' ')[0], [{ n: H.label, toolId: H.tool, hintId: 'harvest.' + o, hold: H.tool ? 2 : 0.6, e: H.tool ? 0 : 1, kneel, check:available, fn: () => this.harvest(i, o) }]);
        continue;
      }
      switch (o) {
        case O.FOUNTAIN:
          add(ox, oy, Tr('Çeşme'), [{ n: Tr('Su İç'), fn: () => this.drinkWater(true) }, { n: Tr('Matarayı Doldur'), fn: () => this.fillCanteen() }, { n: Tr('Yüzünü Yıka'), fn: () => { Juice.act(P, 'rinse'); P.clean = Math.min(100, P.clean + 25); UI.feed(Tr('Biraz temizlendin.')); } }, { n: Tr('Bozuk Para At'), fn: () => { if (this.spend(0.01)) { P.deCore = Math.min(100, (P.deCore || 0) + 5); UI.feed(Tr('Bir dilek tuttun. İçin biraz ferahladı.')); } } }]);
          break;
        case O.GASPUMP: { const acts = this.fuelPumpActs(ox, oy); if (acts) add(ox, oy, Tr('Benzin Pompası'), acts); break; }
        case O.WELL: case O.PUMP: case O.TROUGH:
          { const acts = [{ n: Tr('Su İç'), fn: () => this.drinkWater(true) }, { n: Tr('Matarayı Doldur'), fn: () => this.fillCanteen() }, { n: Tr('Yüzünü Yıka'), fn: () => { Juice.act(P, 'rinse'); P.clean = Math.min(100, P.clean + 25); UI.feed(Tr('Biraz temizlendin.')); } }];
            const hm = o === O.TROUGH ? this.homeAtIdx(i) : null;
            if (hm && this.horse && !this.horse.dead && dist(this.horse.x, this.horse.y, ox, oy) < 90) acts.unshift({ n: Tr('Atını Besle ve Dinlendir'), fn: () => this.homeRestHorse(hm) });
            add(ox, oy, o === O.TROUGH ? (hm ? Tr('Yemlik') : Tr('Yalak')) : Tr('Kuyu'), acts); }
          break;
        case O.CHEST: {
          const c = W.chests.get(i);
          const op = this.chestsOpened[i];
          if (op !== undefined && this.day - op < 7) break;
          add(ox, oy, Tr('Sandık'), [{ n: Tr('Sandığı Aç'), hold: 0.9, kneel: 'chest', fn: () => this.openChest(i, c) }]);
          break;
        }
        case O.HEADSTONE: {
          const plot = W.memorialPlots?.get(i);
          if (plot && plot.tale) { add(ox, oy, Tr('Küçük Mezar'), this.taleStoneActs(plot), 4); break; }
          if (plot) add(ox,oy,plot.register ? plot.site.n : escapeHtml(plot.records[0].name), this.memorialActions(plot,i),4);
          break;
        }
        case O.GRAVE: case O.CROSS:
          if (!this.graves[i]) add(ox, oy, Tr('Mezar'), [{ n: Tr('Saygı Göster'), hold: 1, kneel: 'pray', fn: () => { this.graves[i] = 1; this.addHonor(1); UI.feed(Tr('Ölüye saygı gösterdin. Huzur içinde yatsın.')); } }]);
          break;
        case O.FIELDNOTE: {
          const page = W.pois.find(p => p.type === 'trail' && p.ty*WW+p.tx === i);
          if (page) { add(ox, oy, page.n, [{ n: Tr('Notu Oku'), fn: () => this.readTrail(page) }], 4); }
          break;
        }
        case O.SIGN: { const hm = this.homes.find(h => h.sign === i); if (hm) { add(ox, oy, this.homeSignLabel(hm), this.homeSignActs(hm)); break; } }
          add(ox, oy, Tr('Yol Tabelası'), [{ n: Tr('Tabelayı Oku'), fn: () => UI.showSign(ox, oy) }]); break;
        case O.BENCH: add(ox, oy, 'Bank', [{ n: Tr('Otur ve Bekle'), fn: () => UI.openWait() }]); break;
        case O.LOTSIGN: { const hs = this.hsale && this.hsale.list.find(e => e.i === i); if (hs) { add(ox, oy, Tr('Satılık Ev'), [{ n: Tr('İlanı Oku'), fn: () => UI.openHouseSale(hs) }]); break; } const lot = W.lots.find(l => l.sign === i); if (lot) add(ox, oy, this.lotOwned(lot) ? Tr('Arsan') : Tr('Satılık Arsa'), [{ n: this.lotOwned(lot) ? Tr('Arsaya Bak') : Tr('İlanı Oku'), fn: () => UI.showLot(lot) }]); break; }
        case O.BOARD: add(ox, oy, this.fndNearBoard() ? this.fndT.n : Tr('İlan Panosu'), [...(this.fndNearBoard() ? [{ n: Tr('Kasaba Defteri'), fn: () => UI.openFnd() }] : []), { n: Tr('İlanlara Bak'), fn: () => UI.openBountyBoard() }, ...this.mayBtn()]); break;
        case O.CAMPFIRE: {
          // temizlenmiş haydut kampının ateşi: kamp toplanır ya da sahiplenilir
          const cp = W.pois.find(p => p.kind === 'camp' && p.tx === tx && p.ty === ty && !p.gone);
          const acts = [{ n: Tr('Isın ve Pişir'), fn: () => UI.openCook() }];
          if (cp && this.campTakeable(cp)) acts.push(...this.campPackActions(cp));
          add(ox, oy, cp ? cp.n : Tr('Kamp Ateşi'), acts);
          break;
        }
        case O.HAY: add(ox, oy, Tr('Saman'), [{ n: Tr('Saman Al'), fn: () => { const k = 'hay' + i; if (this.dailyTalk[k]) { UI.feed(Tr('Bugün zaten aldın.')); return; } this.dailyTalk[k] = 1; P.addItem('hay', 2); } }]); break;
        case O.STEAM: add(ox, oy, Tr('Sıcak Kaynak'), [{ n: Tr('Kaplıcada Dinlen'), fn: () => this.hotSpring() }]); break;
        case O.SEEP: case O.DERRICK: case O.OILTANK: case O.WELLWRECK: case O.TANKWRECK: { const r = this.oilActs(tx, ty, o); if (r) add(ox, oy, r.label, r.acts); break; }
        case O.BIGBONES: case O.BONES: break;
        case O.GALLOWS:   // Darağacı Tepesi: direğin dibindeki oyukta Ashcombe yadigârı (js/heirlooms.js)
          if (!this.heirFound('hl_cufflinks')) add(ox, oy, Tr('Darağacı'), [{ n: Tr('Direğin Dibini Ara'), hold: 1.6, kneel: 'inspect', fn: () => this.heirGallows() }], 3);
          break;
        default:
          if (isFurnO(o) && W.bid[i] >= 0) {
            const step=Facade.step(W.buildings[W.bid[i]]), fi = o === O.IBLOCK ? (W.obj[i-step] === O.BED ? i-step : i-1) : i, fo = W.obj[fi];
            if (fo !== O.RDOOR && !this.upSameRoom(W.buildings[W.bid[i]], fi)) break;   // üst katta duvarın öbür yanındaki eşya
            const room = W.buildings[W.bid[i]];
            if (this.tradingHouse(room) && room !== W.buildingAtPx(P.x, P.y)) break;
            let fa = this.furnActions(room, fo, fi);
            if (room.home !== undefined && typeof this.homeEditActs === 'function') fa = this.homeEditActs(room, fo, fa);   // kendi evinde: Evi Düzenle
            if (fa) add(ox, oy, fa.label, fa.acts, 2);
          }
      }
    }
    // temizlenmiş haydut kampının ateşi yoksa (eski kampın ateşi suya ya da bir yapıya denk geldi): kampın ortasında
    ck = null;
    for (const p of W.pois) if (p.kind === 'camp' && !p.gone && dist2(P.x, P.y, p.x, p.y) < 26 * 26 && W.obj[p.ty * WW + p.tx] !== O.CAMPFIRE && this.campTakeable(p)) add(p.x, p.y, p.n, this.campPackActions(p), 2);
    // rafineri (3×3: merkezine yaklaşılamaz)
    { const r = this.refActs(P.x, P.y); if (r) add(r.x, r.y, r.label, r.acts, 4); }
    const fish = this.antics.fish;
    if (Antics.catchable(this,fish)) {
      ck = fish;
      add(fish.x,fish.y,Tr('Çırpınan Levrek'),[{ n:Tr('Balığı Yakala'), kneel:'pick', check:() => Antics.catchable(this,fish), fn:() => Antics.catchFish(this,fish) }],20);
    }
    // su
    const onT = W.tileAtPx(P.x, P.y);
    let wx = null, wy = null;
    for (const [dx, dy] of [[0, 0], [10, 0], [-10, 0], [0, 10], [0, -10]]) { const t = W.tileAtPx(P.x + dx, P.y + dy); if (t === T.WATER || t === T.DEEP) { wx = P.x + dx; wy = P.y + dy; break; } if (t === T.HOTWATER) { add(P.x + dx, P.y + dy, Tr('Sıcak Kaynak'), [{ n: Tr('Kaplıcada Dinlen'), fn: () => this.hotSpring() }]); break; } }
    if (wx !== null) {
      const acts = [{ n: Tr('Su İç'), fn: () => this.drinkWater(false) }, { n: Tr('Matarayı Doldur'), fn: () => this.fillCanteen() }, { n: Tr('Yıkan'), hold: 2.05, kneel: 'wash', fn: () => this.wash(wx,wy) }];
      // olta ve elek ayakta ya da diz üstünde kullanılır: yüzerken yok
      if (P.has('fishing_rod') && !P.swims) acts.push({ n: Tr('Balık Tut'), toolId: 'fishing_rod', fn: () => UI.startFishing() });
      if (P.has('gold_pan') && !P.swims) acts.push({ n: Tr('Altın Ele'), toolId: 'gold_pan', hold: 3, kneel: 'pan', fn: () => this.panGold() });
      add(wx, wy, P.swims ? Tr('Derin Su') : onT === T.WATER ? Tr('Nehir') : Tr('Su Kenarı'), acts, -6);
    }
    // binalar: kapılar
    for (const b of W.buildings) {
      if (Math.abs(b.door.x - P.x) > (R || 40) || Math.abs(b.door.y - P.y) > (R || 30)) continue;
      if (dist2(P.x, P.y, b.door.x, b.door.y) > (R || 20) * (R || 20)) continue;
      ck = b;
      if (b.type === 'property' && !this.props.includes(b.prop)) { add(b.door.x, b.door.y, b.name, [{ n: Tr('Mülkü İncele'), fn: () => UI.openProperty(b) }], 5); continue; }
      { // kapıda: sözleşmenin malı ya da kendi dükkânının malı (arabadan, attan)
        const c = this.firm.con.length ? this.conAt(b) : null, dl = this.bizOf(b) ? this.deliverables(b) : [];
        if (c && this.cratesNear(b).some(it => it.g === c.g && it.from !== 'p')) add(b.door.x, b.door.y, b.name, [{ n: Tr`Siparişi Teslim Et: ${c.who}`, fn: () => this.conDeliver(c, b) }], 7);
        if (dl.some(it => it.from !== 'p')) add(b.door.x, b.door.y, b.name, [{ n: Tr`Malı Boşalt (${dl.length})`, fn: () => this.deliverGoods(b) }], 6);
      }
      if (!b.enter) {
        if (b.def.svc && b.def.svc.length) {
          const acts = [{ n: Tr('Gir'), fn: () => UI.openBuilding(b) }];
          if (b.type === 'hermit' && !this.heirFound('hl_musicbox') && b === this.heirHermitB()) acts.push({ n: Tr('Müzik Kutusunu Sor'), fn: () => this.heirHermit() });   // js/heirlooms.js
          add(b.door.x, b.door.y, b.name, acts, 5);
        }
        else if (b.type === 'mineentrance') add(b.door.x, b.door.y, b.name, [{ n: b.cave ? Tr('Mağaraya gir') : Tr('Madene Gir'), hold: 1, nofade:true, fn: () => this.exploreMine(b) }], 5);
        else if (b.type === 'lighthouse') add(b.door.x, b.door.y, b.name, [{ n: Tr('Fenere Tırman'), hold: 1, fn: () => this.climbLighthouse(b) }], 5);
        continue;
      }
      if (this.doorOpen(b)) continue;
      if (b.fire) continue; if (b.burnt) { add(b.door.x, b.door.y, b.name, [{ n: Tr('Yanık Bina'), fn: () => UI.feed(b.wip ? Tr`${b.name} yeniden yapılıyor.` : Tr`${b.name} yandı. Yarın iskele kurulur.`) }], 5); continue; }
      if (b.fw) continue;   // yapımı sürüyor: şantiye işareti (js/found.js)
      if (b.shut) { add(b.door.x, b.door.y, b.name, [{ n: Tr('Tahta Perdeli'), fn: () => UI.feed(Tr`${b.name} kapanmış; kapısına ve pencerelerine tahta çakılmış.`) }], 5); continue; }
      const pickA = P.has('lockpick') ? [{ n: Tr('Maymuncukla Aç'), toolId: 'lockpick', fn: () => UI.openLockpick(b) }] : [];
      if (b.type === 'mansion') { add(b.door.x, b.door.y, b.name, [{ n: Tr('Malikaneyi İncele'), fn: () => UI.openMansion(b) }, ...pickA], 5); continue; }
      if (b.type === 'club') { add(b.door.x, b.door.y, b.name, [{ n: Tr('Kapı Görevlisiyle Konuş'), fn: () => UI.openClubJoin(b) }], 5); continue; }
      if (b.home !== undefined) { add(b.door.x, b.door.y, Tr('Mühürlü Kapı'), [{ n: Tr('Mührü Oku'), fn: () => UI.feed(Tr('İlçe mührü: tapusuz yapı. Girmek yasak.'), 'warn') }, ...pickA, { n: Tr('Kapıyı Kır'), hold: DOOR_BASH.HOLD, nofade: true, fn: () => this.breakDoor(b) }], 5); continue; }
      if (b.def.lock) { const hs = this.hsaleOf(b); add(b.door.x, b.door.y, hs ? Tr('Satılık Ev') : Tr('Kilitli Kapı'), [...(hs ? [{ n: Tr`İlanı Oku (${fmtMoney(hs.p)})`, fn: () => UI.openHouseSale(hs) }] : []), { n: Tr('Kapıyı Çal'), fn: () => this.knock(b) }, ...pickA, { n: Tr('Kapıyı Kır'), hold: DOOR_BASH.HOLD, nofade: true, fn: () => this.breakDoor(b) }], 5); continue; }
      const acts = [{ n: Tr('Kapalı · Saatlere Bak'), fn: () => UI.feed(this.shopNotice(b)) }, ...pickA];
      if (this.tradingHouse(b) && !this.bizOf(b)) acts.push({ n: Tr('Kapıyı Kır'), hold: DOOR_BASH.HOLD, nofade: true, menu: true,
        check: () => !this.doorOpen(b) && !b.shut && !this.bizOf(b) && dist2(P.x,P.y,b.door.x,b.door.y) <= 36*36,
        fail: () => { UI._scanT = 0; }, fn: () => this.breakDoor(b) });
      add(b.door.x, b.door.y, b.name, acts, 5);
    }
    // hazine
    if (P.has('treasure_map') && this.treasure) {
      const tr = this.treasure;
      ck = tr;
      if (dist2(P.x, P.y, tr.x, tr.y) < (R || 28) * (R || 28)) add(tr.x, tr.y, Tr('Taze Toprak'), [{ toolId: 'shovel', n: P.has('shovel') ? Tr('Kaz') : Tr('Kürek gerekli'), hold: P.has('shovel') ? 3 : 0, fn: () => this.digTreasure() }], 6);
    }
    if (!cands.length) return null;
    if (R) return cands;
    // yön tercihi: baktığın yöndeki öne geçer. Ayağının dibindekinin yönü anlamsız (tam üstündeyken atan2 hep doğu der):
    // ceza uzaklıkla artar, 8 pikselde tamdır (cesedin yanına düşen silahın üstünde durunca silah, nereye bakarsan bak)
    const face = P.ang;
    for (const c of cands) { const dd = dist(P.x, P.y, c.x, c.y), da = Math.abs(angDiff(face, Math.atan2(c.y - P.y, c.x - P.x))); c.d += da * 4 * Math.min(1, dd / 8); }
    cands.sort((a, b) => a.d - b.d);
    return toolsOnly ? cands : cands[0];
  },
  // Çarktaki bütün aletler için tek yakınlık taraması. Normal etkileşimlerin
  // menzil ve yön sırasını koru. Kayık gibi özel durumlar tek hedef döndürür.
  toolTargets() {
    const targets = new Map(), hits = this.findInteraction(0, true);
    if (!hits) return targets;
    for (const target of Array.isArray(hits) ? hits : [hits]) {
      for (const action of target.actions) {
        if (action.toolId && !targets.has(action.toolId)) targets.set(action.toolId, {target, action});
      }
    }
    return targets;
  },
  /* At ya da araba üstündeyken konuşulacak kişi: baktığı yöne göre en yakın yaya, atlı ya da araba sürücüsü ve
     onunla eyerden yapılabilen eylemler (mt: selam, karşılık, özür, sohbet). Bina içindekiler sayılmaz; yoksa null */
  mountedSocial() {
    const P = this.player, W = this.world;
    let best = null;
    for (const e of this.ents) {
      if ((e.kind !== 'npc' && e.kind !== 'wagon') || e === P.riding || e.remove || e.hide || e.dead) continue;
      if (Math.abs(e.x - P.x) > 80 || Math.abs(e.y - P.y) > 80) continue;
      const d = e.kind === 'wagon' ? Math.min(dist(P.x, P.y, e.x, e.y), dist(P.x, P.y, e.bx, e.by)) : dist(P.x, P.y, e.x, e.y);
      if (d > 48 || this.floorHid(e) || W.indoorPx(e.x, e.y)) continue;
      let acts = [];
      if (e.kind === 'wagon') this.wagonActions(e, (x, y, l, a) => { acts = a; });
      else if (!(e.hostile && e.aggro) && !e.bound) acts = this.npcActions(e);
      acts = acts.filter(a => a.mt);
      if (!acts.length) continue;
      const k = d + Math.abs(angDiff(P.ang, Math.atan2(e.y - P.y, e.x - P.x))) * 4;
      if (!best || k < best.k) best = { k, e, acts, name: e.kind === 'wagon' && e.driver ? e.driver.name : e.name };
    }
    return best;
  },
  npcActions(e) {
    if (e.fire) return [{ n: Tr('Üstünü Söndür'), hold: 0.9, live: true, check: () => !!e.fire, fn: () => this.blzHelp(e) }];   // üstü yanıyor (js/blaze.js)
    if (e.jail) return this.jailActs(e);   // tutuklu (js/jail.js)
    if (e.post) { const a = this.cmpActs(e); if (a) return a; }   // asker, gardiyan, işçi (js/compound.js); yoldaki işçi kasabalı gibi konuşur
    if (e.nc) { const a = this.ncActs(e); if (a) return a; }   // suçüstü (js/npccrime.js)
    if (e.wl) { const a = this.wlActs(e); if (a) return a; }   // kendi işinde (js/npcdaily.js)
    const cer = this.cerActs(e); if (cer) return cer;   // düğünde, cenazede (js/ceremony.js)
    const mr = this.mayActs(e); if (mr) return mr;   // aday, seçim memuru (js/mayor.js)
    const fav = this.favActs(e); if (fav) return fav;   // komşu ricası (js/favors.js)
    if (e.askQ) { const a = this.askActs(e); if (a) return a; }   // sana soru sordu (js/dialog.js)
    const fr = this.fairActs(e); if (fr) return fr;   // panayırın çalışanları (js/streetfair.js)
    if (e.mourning) return [{ n:Tr('Başsağlığı Dile'), mt:1, fn:() => e.say(Tr('Sağ ol. Biraz yalnız kalacağım.'),3) }];
    if (e.guard) return this.guardActions(e);
    if (e.gc !== undefined) { const a = this.gangActs(e); if (a) return a; }   // çete üyesi, reis (js/gang.js)
    if (e.servant) return this.servantActions(e);
    if (e.heirNpc) return this.heirActions(e);   // Ashcombe yadigârlarının koleksiyoncusu (js/heirlooms.js)
    if (e.role === 'hunter') return this.hunterActions(e);
    if (e.bizS) { const a = this.crewActs(e); if (a) return a; }   // kendi çalışanın (js/bizfirm.js)
    // fark etmemiş haydudun arkasına çömelerek sokuldun: bayılt ya da (uyuyorsa) sessizce bağla (js/npccamp.js)
    const td = this.takedownActs(e);
    if (td) return td;
    const P = this.player;
    const acts = this.ncTellActs(e);   // gördüğün suçu bildir
    // mt: at ya da araba üstünden de yapılabilen (sözlü) eylem
    // yumruk kavgasından sonra özür dilenebilir
    if (this.canApologize(e)) acts.push({ n: Tr('Özür Dile'), mt: 1, fn: () => this.apologize(e) });
    // az önce sana laf attı: karşılık verebilirsin
    if (e.teased && this.t - e.teased.rt < 8 && !e.hostile && !e.dead) acts.push({ n: Tr('Karşılık Ver'), mt: 1, fn: () => this.retort(e) });
    const ev = e.event;
    // yol olaylarının kişileri (js/roadevents.js)
    if (e.eventType === 'campfire') return this.cfActs(ev);
    if (e.eventType === 'wreck') return this.wrNpcActs(e);
    if (e.eventType === 'freed') return [{ n: Tr('Konuş'), mt: 1, fn: () => e.say(sayPick([Tr('Seni hiç unutmayacağım.'), Tr('Kasabaya varınca herkese anlatacağım.'), Tr('Bir daha o yoldan tek başıma geçmem.')]), 2.6) }];
    if (e.eventType === 'enc') return this.encActs(e);   // js/encounters.js
    if (e.witness && !e.witness.done) {
      if (P.isArmed && (P.aiming || P.rsAim || e.held)) acts.push({ n: Tr('Tehdit Et'), fn: () => this.intimidate(e) });
      if (!e.bribeTried) acts.push({ n: Tr`Rüşvet Ver (${fmtMoney(this.bribeCost(e))})`, fn: () => this.bribeWitness(e) });
      if (acts.length) return acts;
    }
    // atlı birini eyerden çekip atını çalabilirsin
    if (e.mounted && !e.bound && !e.dead) acts.push({ n: Tr('Attan İndir'), hold: 0.4, pull: 1, fn: () => this.pullOffHorse(e) });
    if (e.eventType === 'wagon' && !ev.done) { acts.push({ n: Tr('Konuş'), fn: () => e.say(Tr('Arabanın yanındaki tekerleğe bir bak, tamir edebilir misin?')) }); return acts; }
    if (e.eventType === 'peddler') { acts.push({ n: Tr('Alışveriş Yap'), fn: () => UI.openShop('peddler', Tr('Seyyar Satıcı')) }); }
    if (e.eventType === 'duel') { acts.push({ n: Tr('Düelloyu Kabul Et'), fn: () => UI.openDuel(e) }); acts.push({ n: Tr('Reddet'), fn: () => { e.say(sayPick([Tr('Korkak!'), Tr('Tahmin etmiştim, tavuk.'), Tr('Git anana ağla.')])); e.eventType = null; e.state = 'idle'; } }); return acts; }
    if (e.role === 'farmer') {
      acts.push({ n: Tr('İş İste'), fn: () => UI.openWork('ranch', Tr('Çiftlik')) });
      acts.push({ n: Tr('Selamla'), mt: 1, fn: () => this.greet(e) });
      return acts;
    }
    if (e.role === 'spouse') {
      acts.push({ n: Tr('Sohbet Et'), fn: () => { e.say(sayPick([Tr('Seni özledim.'), Tr('Bugün nasıldı?'), Tr('Eve erken gel, olur mu?'), ...((this.family && this.family.children || []).length ? [Tr('Çocuklar seni soruyordu.')] : []), ...HOME_LINES.spouse])); P.hp = Math.min(P.maxHp, P.hp + 10); } });
      return acts;
    }
    if (e.role === 'nomad') { const a = this.nomadActions(e); if (P.aiming && P.isArmed && !e.robbed) a.push({ n: Tr('Soy'), fn: () => this.robNpc(e) }); return a; }
    if (e.role === 'child') { acts.push({ n: Tr('Oyna'), fn: () => { e.say(sayPick([Tr('Bak ne buldum!'), Tr('Hikaye anlatır mısın?'), Tr('Ben de büyüyünce kovboy olacağım!'), ...HOME_LINES.child])); } }); return acts; }
    acts.push({ n: Tr('Selamla'), mt: 1, fn: () => this.greet(e) });
    if (e.res && !e.res.temp && !e.bound) {
      if (e.role !== 'romance' && !e.mourning && !e.talk) acts.push({ n: Tr('Sohbet Et'), mt: 1, fn: () => this.smallTalk(e) });
      acts.push({ n: Tr('Bugünkü Planını Sor'), mt: 1, fn: () => this.askPlans(e) });
      if (e.res.occ === 'elder' || e.res.occ === 'drifter' || this.moodOf(e.res) === 'gossip')
        acts.push({ n: Tr('Yöreyi Sor'), mt: 1, fn: () => this.askTrail(e) });
    }
    if (e.role === 'romance') {
      const R = this.romances[e.town];
      acts.push({ n: Tr`Sohbet Et (Yakınlık ${Math.round(R.rel)})`, fn: () => this.courtTalk(e, R) });
      acts.push({ n: Tr('Hediye Ver'), fn: () => UI.openGift(e, R) });
      if (R.rel >= 80) acts.push({ n: Tr('Evlenme Teklif Et'), fn: () => this.propose(e, R) });
    }
    if (e.role !== 'law') acts.push({ n: Tr('Kışkırt'), q: 1, fn: () => this.antagonize(e) });   // q: Odak tuşunda (Q)
    if (P.aiming && P.isArmed && e.state !== 'robbed' && !e.robbed) acts.push({ n: Tr('Soy'), fn: () => this.robNpc(e) });
    return acts;
  },
  timeOfDay() { const h = this.hour; return h < 5 || h >= 21 ? 'night' : h < 11 ? 'morning' : h < 17 ? 'day' : 'evening'; },
  greet(e) {
    const P = this.player, tod = this.timeOfDay();
    const env = this.envCache || {};
    const town = this.world.townAt(P.x, P.y);
    const fmt = (l) => l.replace('{ad}', P.name.split(' ')[0]).replace('{kasaba}', town ? town.n : 'buralar');
    let line;
    const ack = this.helloAck(e);   // sakin önce selam verdiyse ve karşılık bekliyorsa sevinir
    const rl = !ack && !P.masked && this.residentGreet(e);
    let joke = '';
    if (!ack && !P.masked && !e.hostile && !e.mourning && !e.quest) {
      if (P.crouch && !P.riding && e.state !== 'sit') joke = this.oddLine('crouch',e.id,2,Tr('Şapkanı görüyorum. Gerisini de tahmin edebiliyorum.'));
      else if (P.riding?.kind === 'horse' && P.riding.name === P.name) joke = this.oddLine('names',e.id,1,Tr('İkinizden hangisine selam verdim, ben de bilmiyorum.'));
      else joke = this.oddLine('greet',e.id,4,Tr('Bir dahakine ben selam vereyim. Sen biraz dinlen.'));
    }
    const cx = !ack && !joke && !P.masked && !e.hostile && !e.isLaw && town && P.clean >= 20 && P.drunk <= 50 && chance(rl ? 0.08 : 0.15) ? this.ctxLine(e) : null;   // mevsim, kasaba, atın, yaptıkların (js/dialog.js)
    if (this.fireNear(e.x, e.y)) line = this.freshLine(e, REACT.fire);
    else if (ack) line = ack;
    else if (joke) line = joke;
    else if (cx) line = cx;
    else if (P.masked) line = this.freshLine(e, LINES.maskTown);
    else if (rl) line = rl;
    else if (P.clean < 20 && chance(0.5)) line = this.freshLine(e, LINES.dirty);
    else if (P.drunk > 50) line = this.freshLine(e, LINES.drunk);
    else if (this.honor < -40 && chance(0.7)) line = this.freshLine(e, LINES.greetLow);
    else if (e.greetDay === this.day && chance(0.7)) line = this.freshLine(e, GREETS.again);
    else if (this.honor > 40 && chance(0.35)) line = this.freshLine(e, LINES.greetHigh);
    else {
      let pool = GREETS[tod].slice();
      const role = e.isLaw ? 'law' : e.role === 'clerk' ? 'clerk' : e.role;
      if (GREETS[role] && chance(0.45)) pool = GREETS[role];
      if (P.greeted.has(e.id) && e.greetDay !== this.day && chance(0.6)) pool = GREETS.known;
      if (env.rain > 0.3 && chance(0.55)) pool = GREETS.rain;
      else if (this.coldness > 0.2 && chance(0.5)) pool = GREETS.snow;
      else if (this.hotness > 0.2 && chance(0.5)) pool = GREETS.hot;
      line = this.freshLine(e, this.brief(pool));
    }
    e.greetDay = this.day;
    this.qEvent('greet', e);
    // önce oyuncu selam verir, NPC karşılık verir
    UI.subtitle(P.name, this.freshLine(P, GREETS.reply[tod], 'reply'), 1.3, true);
    e.ang = Math.atan2(P.y - e.y, P.x - e.x);
    setTimeout(() => { if (!e.dead && !e.remove) e.say(fmt(line), 3); }, 900);
    if (!P.greeted.has(e.id)) { P.greeted.add(e.id); this.addHonor(0.3); this.skillXp('charisma', 1.5); }
  },
  antagonize(e) {
    UI.subtitle(this.player.name, sayPick([Tr('Ne bakıyorsun öyle?'), Tr('Kıyafetlerin çok komik.'), Tr('Yolumdan çekil!'), Tr('Korkak herif.')]), 1.5, true);
    this.addHonor(-0.5);
    if (e.role === 'traveler' || e.role === 'town') {
      if (e.sex === 'm' && chance(0.45)) { e.say(sayPick(LINES.antag)); e.state = 'fightFist'; e.fistOK = true; e.cool = 1; e.calmT = 0; }
      else { e.say(sayPick([Tr('Bırak beni!'), Tr('Delisin sen!'), Tr('Seni şerife şikayet edeceğim!')])); e.state = 'flee'; e.t = 6; }
    } else e.say(sayPick(LINES.antag));
  },
  robNpc(e) {
    const mul = this.hasPerk('devil') ? 2 : 1;
    e.robbed = true;
    if (!e.bound) { e.state = 'robbed'; e.t = 3; }
    e.say(sayPick(LINES.robbed));
    const v = Math.max(0.1, e.money) * mul;
    this.earn(v, Tr('Soygun'));
    if (chance(LOOT.ROB)) for (const id of this.pockets(e, { n: 1, live: true })) this.player.addItem(id);   // js/loot.js
    this.crime('robbery', e.x, e.y, e);
  },
  lootBody(e) {
    e.looted = true;
    const P = this.player;
    const innocent = !(e.role === 'bandit' || e.role === 'target' || (e.isLaw && e.hostile) || this.outlawed(e));
    if (e.money > 0.2) this.earn(e.money * (this.hasPerk('devil') ? 1.5 : 1), Tr('Ceset'));
    // kemerdeki yedek mermi; silahın kendisi öldüğünde yere düştü (dropNpcWeapon), yerden alınır
    if (e.weapon) { const W = WEAPONS[e.weapon]; if (W.ammo) { const n = rndi(3, 8); P.ammo[W.ammo] = Math.min(AMMO[W.ammo].max, P.ammo[W.ammo] + n); UI.gainAmmo(W.ammo, n); } }
    for (const id of this.pockets(e)) P.addItem(id);   // kim olduğuna göre (js/loot.js)
    const mk = e.look && e.look.mask && chance(0.5) && Object.keys(ITEMS).find(k => ITEMS[k].mask === e.look.mask && maskV(k) === (e.look.maskV | 0)); if (mk && !P.has(mk)) P.addItem(mk);   // yüzündeki bez
    if (e.role === 'target' && chance(0.5)) P.addItem('treasure_map') && this.makeTreasure();
    if (innocent) this.crime('looting', e.x, e.y, e);
    Audio_.ui('pick');
  },
  /* Silahlı biri ölünce son kullandığı silah, durduğu yerin biraz önüne düşer; şarjöründe kalan mermi silahla
     birlikte kalır (hiç ateş etmediyse dolu). Suya düşen silah kaybolur. Yumruk, dinamit ve kement düşmez. */
  dropNpcWeapon(e) {
    const W = WEAPONS[e.weapon], Wd = this.world;
    if (!W || e.weapon === 'fists' || W.throw || W.lasso) return;
    // önüne düşer; önü kapalıysa (duvar) yanına ya da arkasına. Cesedin üstüne düşerse ceset eylemi hep önde kalır,
    // silah alınamazdı: o yüzden yalnızca her yan kapalıyken cesedin dibine
    let x = e.x + rnd(-3, 3), y = e.y + rnd(-3, 3);
    const a0 = e.ang + rnd(-0.5, 0.5), d = rnd(8, 11);
    let a = a0;
    for (const da of [0, Math.PI / 2, -Math.PI / 2, Math.PI]) {
      const fx = e.x + Math.cos(a0 + da) * d, fy = e.y + Math.sin(a0 + da) * d;
      if (Wd.blocked(fx, fy, 1)) continue;
      a = a0 + da; x = fx; y = fy;
      break;
    }
    if (Wd.isWaterPx(x, y)) return;   // suya düşen silah kaybolur
    const n = W.ammo ? Math.max(0, Math.min(W.clip || 1, e.mag === undefined ? W.clip || 1 : e.mag)) : null;
    const g = new GunDrop(x, y, e.weapon, n);
    g.ang = a + rnd(-0.8, 0.8);
    this.addEnt(g);
  },
  /* Yerdeki silahın eylemi: sende yoksa silahı al; varsa yalnızca şarjöründeki mermileri. Alınacak bir şey
     yoksa (sende olan boş ya da mermisiz silah) eylem yoktur, yakındaki cesedin eylemlerini kapatmaz. */
  gunPickAction(g) {
    const W = WEAPONS[g.w], worn = this.remWorn(g); if (worn > 1) return { n: Tr('İncele'), dip: true, fn: () => { UI.feed(Tr('Pas yemiş. Tetiği bile dönmüyor.'), 'warn'); } };   // js/remains.js
    if (!this.player.weapons.has(g.w)) return { n: Tr('Silahı Al'), dip: true, fn: () => this.pickGun(g) };
    if (W.ammo && g.n > 0 && !worn) return { n: Tr`Mermilerini Al (${g.n})`, dip: true, fn: () => this.pickGun(g) };
    return null;
  },
  pickGun(g) {
    const P = this.player, W = WEAPONS[g.w];
    if (!P.weapons.has(g.w)) {
      P.giveWeapon(g.w);
      if (W.clip) P.clip[g.w] = this.remWorn(g) ? 0 : Math.min(W.clip, g.n || 0);   // şarjör, silah yere düştüğündeki kadar dolu; günlerce kalanın barutu nemlenmiş
      g.remove = true;
    } else {
      if (!W.ammo || !(g.n > 0)) return;
      const add = Math.min(g.n, AMMO[W.ammo].max - P.ammo[W.ammo]);
      if (add <= 0) { UI.feed(Tr('Daha fazla taşıyamazsın.'), 'warn'); return; }
      P.ammo[W.ammo] += add; g.n -= add;
      UI.gainAmmo(W.ammo, add);
      if (g.n <= 0) g.remove = true;   // mermisi alınan silah yerde bırakılmaz
    }
    Audio_.ui('pick');
  },
  skin(a) {
    if (a.legend && LEGENDS[a.legend]) { this.legendSkin(a); return; }   // efsanevi av: eşsiz post ve ganimet (js/legends.js); hikâyenin Yaşlı Kral'ı sıradan ayı postu verir
    const P = this.player, d = a.def, old = this.rotStage(a) > 0;   // bir gün beklemiş: eti yenmez, postu sıradan
    a.skinned = true; if (old) { a.clean = false; UI.feed(Tr('Eti bozulmuş. Yalnız postunu aldın.'), 'warn'); }
    const lvl = this.skill('hunting');
    if (d.pelt) {
      let n = d.pelt[1];
      if (lvl >= 5 && chance(0.3)) n++;
      if (ITEMS[d.pelt[0]].big) {
        // büyük postlar çantaya sığmaz: omuza alınır ya da eyere yüklenir. Temiz vuruşla (tek atış) düşen hayvanın postu kusursuz
        const pe = new Pelt(a.x, a.y, d.pelt[0], n > 1 || a.clean ? 1.5 : 1);
        if (a.clean) UI.feed(Tr('Temiz vuruş: post kusursuz çıktı.'));
        if (!P.carry && !P.riding) { P.carry = pe; UI.feed(Tr`${pe.name} omzunda.`); this.hintOnce('carry', Tr`${Input.glyph('interact')} ile yere bırak. Atının yanındayken eyere yükle.`, 10); }
        else this.placeDown(pe, a.x + rnd(-6, 6), a.y + rnd(-6, 6));
      } else P.addItem(d.pelt[0], n);
    }
    if (d.meat && !old) {
      let n = d.meat[1] + (this.hasPerk('hunt1') && chance(0.5) ? 1 : 0);
      P.addItem(d.meat[0], n);
    }
    if (d.extra && a.male && chance(d.extra[1] + 0.3)) P.addItem(d.extra[0], 1);
    P.clean = Math.max(0, P.clean - 6);
    Audio_.play('skin', { x: a.x, y: a.y });
    this.skillXp('hunting', 3);
    this.parts.burst('blood', a.x, a.y, 6, 20, 0.6, 1.2);
    this.qEvent('skin', a);
  },
  /* Rüzgâr kokuyu taşır: oyuncudan hayvana doğru esiyorsa hayvanın sezme yarıçapı büyür (rüzgârın gücüyle, en çok 2,5
     kat). Rüzgârı karşına alarak (hayvan rüzgârın üstünde kalacak biçimde) yaklaşanın kokusu ona ulaşmaz */
  scentK(a) {
    const P = this.player, w = FX.wind, down = Math.cos(angDiff(w.a, Math.atan2(a.y - P.y, a.x - P.x)));
    return down <= 0.3 ? 1 : 1 + (down - 0.3) / 0.7 * Math.min(1.5, 0.6 + w.s * 2.5);
  },
  tameHorse(a, lassoed) {
    const P = this.player;
    if (P.rope === a) P.rope = null;
    if (chance(0.65 + this.skill('riding') * 0.04 + (lassoed ? 0.25 : 0))) {
      const h = new Horse(a.x, a.y, 'mustang', { look: a.look.don ? Object.assign({}, a.look) : { col: a.look.col, mane: shadeHex(a.look.col, -0.5), blaze: chance(0.3), blanket: '#6a4a2a' } });
      h.ang = a.ang;
      a.remove = true;
      this.setHorse(h);
      h.bond = 10;
      P.mount(h);
      this.stat('tamed', 1);
      this.skillXp('riding', 20);
      this.nameTamed(h);
      Audio_.neigh();
    } else {
      a.state = 'flee'; a.t = 6; a.fleeFrom(P);
      UI.feed(Tr('At ürktü ve kaçtı! Eğilerek (çömel) yavaşça yaklaş.'), 'warn');
      Audio_.neigh();
    }
  },
  harvest(i, o) {
    const P = this.player, W = this.world, H = HARVEST[o];
    let n = rndi(H.n[0], H.n[1]);
    if (isHerbO(o) && this.hasPerk('herbs') && chance(0.5)) n *= 2;
    if (o === O.ORE) {
      const r = Math.random();
      const item = r < 0.08 ? 'gold_nugget' : r < 0.35 ? 'silver_ore' : 'iron_ore';
      if (!P.addItem(item, item === 'gold_nugget' ? 1 : n)) return false;
      if (item === 'gold_nugget') this.stat('nuggets', 1);
      P.energy = Math.max(0, P.energy - 3);
      this.advanceClock(20);
      this.skillXp('strength', 3);
      Audio_.thud(0.4);
    } else {
      if (!P.addItem(H.item, n)) return false;
      if (isHerbO(o)) { this.stat('herbs', 1); this.skillXp('survival', 1.5); }
      Audio_.ui('pick');
    }
    W.harvested.set(i, this.day + H.re);
    return true;
  },
  pickArtifact(i) {
    const P = this.player, W = this.world;
    const tx = i % WW, ty = (i / WW) | 0;
    const t = W.tile[i];
    const item = (t === T.DESERT || t === T.REDROCK) && chance(0.4) ? 'dino_bone' : pick(['arrowhead', 'arrowhead', 'old_coin', 'cig_card']);
    if (!P.addItem(item, 1)) return;
    W.harvested.set(i, 99999);
    Audio_.ui('pick');
  },
  // İlk okunmayan sayfayı işaretle. Son sayfa önce bulunursa başa dön.
  readTrail(p) {
    const pages = this.world.pois.filter(q => q.type === 'trail' && q.group === p.group);
    const first = !this.fieldNotes[p.id];
    this.fieldNotes[p.id] = true;
    this.discovered.add(p.id);
    const left = pages.filter(q => !this.fieldNotes[q.id]);
    const next = left.find(q => q.step > p.step) || left[0];
    let hint;
    if (next) {
      this.rumored.add(next.id);
      const miles = (dist(p.x,p.y,next.x,next.y) / 1609 * 3.2).toFixed(1);
      const a = Math.round(Math.atan2(next.y-p.y,next.x-p.x) * 4 / Math.PI);
      const arrow = ['→','↘','↓','↙','←','↖','↑','↗'][(a+8)%8];
      hint = Tr`${arrow} ${next.n} · ${miles} mil. Haritana işledin.`;
    } else {
      hint = Tr('Öykünün bütün sayfalarını topladın.');
      if (first) {
        this.skillXp('survival', 35);
        this.revealAt(p.x,p.y,1650);
        this.earn(12, Tr('Keşif ödülü'));
        hint += ' ' + Tr('Yakın çevrenin haritası açıldı.');
      }
    }
    UI.info(p.n, `<p><b>${p.title} · ${pages.length-left.length}/${pages.length}</b></p><p>${p.note}</p><p>${hint}</p>`);
  },
  openChest(i, c) {
    const P = this.player;
    this.chestsOpened[i] = this.day;
    const loot = c ? c.loot : 'random';
    const good = this.hasPerk('collector') ? 1.5 : 1;
    const pool = {
      crater: [['meteorite', 1]], dino: [['dino_bone', 2], ['arrowhead', 1]], ship: [['gold_ring', 1], ['old_coin', 3], ['whiskey', 2]],
      mine: [['silver_ore', 3], ['gold_nugget', 1], ['dynamite', 1]], ghost: [['old_coin', 2], ['pocket_watch', 1], ['snake_oil', 1]],
      ruins: [['old_coin', 3], ['arrowhead', 2]], battle: [['old_coin', 2], ['ammo_pistol', 12]], grave: [['necklace', 1], ['old_coin', 2]],
      camp: [['whiskey', 1], ['ammo_repeater', 12], ['gold_ring', 1], ['jerky', 2]], cave: [['bear_pelt', 1], ['gold_nugget', 1]],
      nature: [['ginseng', 3], ['health_cure', 1]], wreck: [['pocket_watch', 1], ['beans', 2], ['cig_card', 2]], coast: [['old_coin', 2], ['fish_salmon', 1]], farm: [['corn', 3], ['apple', 3]],
      random: [['beans', 1], ['bandage', 1], ['old_coin', 1]],
    }[loot] || [['beans', 1]];
    for (const [id, n] of pool) {
      if (id.startsWith('ammo_')) { const a = id.slice(5); P.ammo[a] = Math.min(AMMO[a].max, P.ammo[a] + n); UI.gainAmmo(a, n); continue; }
      if (chance(0.85)) P.addItem(id, Math.max(1, Math.round(n * good)));
    }
    const money = rnd(0.5, 4) * good * (loot === 'ship' || loot === 'ghost' ? 3 : 1);
    this.earn(money, Tr('Sandık'));
    // Ashcombe yadigârları (js/heirlooms.js): soygunun yerindeki posta arabasının ve karaya oturan geminin sandığında
    if (loot === 'wreck') this.heirSource('wreck', Tr('Sandığın dibinde, kurumuş bir posta çantasının içinde armalı bir cep saati!'));
    else if (loot === 'ship') this.heirSource('ship', Tr('Kaptan sandığının çift dibinde pirinç bir dürbün saklıymış.'));
    if (!this.treasure && chance(0.25)) { P.addItem('treasure_map'); this.makeTreasure(); UI.help(Tr('Sandıktan bir hazine haritası çıktı. Çantanda.'), 6); }
  },
  makeTreasure() {
    if (this.treasure) return;
    const W = this.world;
    for (let k = 0; k < 50; k++) {
      const x = rndi(60, WW - 60), y = rndi(60, WH - 60);
      const t = W.t(x, y);
      if (W.solid[y * WW + x] || isWaterT(t) || t === T.TOWN || t === T.ROAD || isStoneT(t)) continue;
      if (W.townAt(x * TS, y * TS, 20)) continue;
      const near = W.pois.slice().sort((a, b) => dist2(a.tx, a.ty, x, y) - dist2(b.tx, b.ty, x, y))[0];
      this.treasure = { x: x * TS + 8, y: y * TS + 8, hint: near ? near.n : W.regionAt(x * TS, y * TS), region: W.regionAt(x * TS, y * TS) };
      return;
    }
  },
  digTreasure() {
    const P = this.player;
    if (!P.has('shovel')) { UI.feed(Tr('Kazmak için bir küreğe ihtiyacın var.'), 'warn'); return; }
    P.removeItem('treasure_map');
    this.treasure = null;
    this.advanceClock(30);
    const v = rnd(25, 80);
    this.earn(v, Tr('Hazine'));
    if (chance(0.5)) P.addItem('gold_bar', 1);
    P.addItem(pick(['gold_ring', 'necklace', 'pocket_watch']));
    this.stat('treasures', 1);
    UI.toast(Tr('Hazine Bulundu!'), Tr('Toprağın altından paslı bir sandık çıktı.'), 'ach');
  },
  drinkWater(clean) {
    const P = this.player;
    P.thirst = Math.min(100, P.thirst + 40);
    Juice.act(P, 'scoop');   // diz çöküp avuçla içer
    this.coolDown();
    Audio_.play('drink');
    if (!clean) {
      const t = this.world.tileAtPx(P.x, P.y);
      if (chance(0.06) || (t === T.SWAMP && chance(0.2))) this.sicken(6, Tr('Su pek temiz değildi. <b>Midende bir bulantı hissediyorsun.</b>'));
    }
    UI.feed(Tr('💧 Su içtin'));
  },
  fillCanteen() {
    const P = this.player;
    if (!P.has('canteen')) { UI.feed(Tr('Mataran yok. Genel mağazadan alabilirsin.'), 'warn'); return; }
    const line = P.canteen === CANTEEN_MAX && this.oddLine('canteen',0,2,Tr('Matara hâlâ 10/10. On birinci yudumu cebine koymayı denedin.'));
    if (line) Antics.spill(this);
    P.canteen = CANTEEN_MAX; UI.feed(line || Tr`🫗 Matara dolduruldu (${CANTEEN_MAX}/${CANTEEN_MAX})`);
    this.qEvent('fill');
    Audio_.play('pour');
  },
  wash(wx,wy) {
    const P = this.player;
    const line = P.clean >= 99 && this.oddLine('wash',0,2,Tr('Bu sefer de suyu sen temizledin.'));
    if (line) Antics.beach(this,wx,wy);
    P.clean = 100;
    if (this.ambientTemp(P.x, P.y) < 8) {
      P.warmBuff = 0;
      UI.feed(Tr('Buz gibi suda yıkandın. Brrr!'));
      if (line) UI.feed(line);
    } else UI.feed(line || Tr('🧼 Yıkandın. Tertemiz oldun.'));
    this.advanceClock(15);
  },
  /* Başkasının evini aramak: suçtur (görülürse), her ev haftada bir kez bir şey verir */
  searchHouse(b) {
    const P = this.player, k = 'house' + b.id, last = this.chestsOpened[k];
    this.crime('trespass', P.x, P.y);
    this.addHonor(-2);
    this.advanceClock(10);
    this.qEvent('search', b);   // hikâye: aranan evde belge bulunur, çekmeceler boş olsa da
    if (last !== undefined && this.day - last < 7) { UI.feed(Tr('Çekmeceler boş. Burayı yakın zamanda aradın.')); return; }
    this.chestsOpened[k] = this.day;
    const money = rnd(0.25, 2.5) * (this.hasPerk('devil') ? 1.5 : 1);
    this.earn(money, Tr('Hırsızlık'));
    if (chance(0.45)) P.addItem(pick(['bread', 'beans', 'coffee', 'whiskey', 'bandage', 'tobacco', 'cig_card', 'pocket_watch']));
  },
  /* ---- İç mekânı olmayan yapılar ---- */
  exploreMine(b) { Underground.enter(this,b); },
  climbLighthouse(b) {
    const k = 'light' + b.id;
    this.advanceClock(15);
    this.revealAt(b.door.x, b.door.y, 1600);
    if (this.chestsOpened[k] === undefined) { this.chestsOpened[k] = this.day; this.addHonor(0.5); }
    UI.help(Tr('Haritanın büyük bir kısmı açıldı.'), 6);
    this.heirSource('light', Tr('Fenercinin dolabında, eski seyir defterlerinin arasında yıldız kakmalı gümüş bir pusula duruyor.'));
  },
  panGold() {
    const P = this.player, W = this.world;
    const e = W.elev[((P.y >> 4) * WW) + (P.x >> 4)] / 255;
    const h = W.climateAt(P.x, P.y);
    if (P.count('gold_nugget') >= P.cap('gold_nugget')) {
      UI.feed(Tr`Çantada yer yok: ${ITEMS.gold_nugget.n}`, 'warn');
      return false;
    }
    const ch = 0.08 + e * 0.35 + (h < 0.35 ? 0.08 : 0);
    this.advanceClock(40);
    P.energy = Math.max(0, P.energy - 3);
    if (Math.random() < ch) {
      const n = this.hasPerk('gold') ? 2 : 1;
      const received = P.addItem('gold_nugget', n);
      this.stat('nuggets', received);
      Audio_.ui('cash');
    } else UI.feed(Tr('Elekte sadece çamur ve çakıl var...'));
    this.skillXp('survival', 2);
    return true;
  },
  hotSpring() {
    const P = this.player;
    this.advanceClock(60);
    P.hp = P.maxHp; P.clean = 100; P.warmBuff = 240; P.sick = 0; P.energy = Math.min(100, P.energy + 15);
    UI.toast(Tr('Sıcak Kaynak'), Tr('Kemiklerin ısındı, yaraların iyileşti.'), 'ok');
  },
  courtTalk(e, R) {
    const k = 'talk' + R.id;
    if (this.dailyTalk[k]) { e.say(sayPick([Tr('Bugün yeterince konuştuk, yarın gel.'), Tr('Hep burada mısın sen?'), Tr('Yarın yine uğra.')])); return; }
    this.dailyTalk[k] = 1;
    let g = 4 + this.skill('charisma') * 0.8;
    if (this.player.clean < 30) { g -= 3; e.say(sayPick(LINES.dirty)); }
    else if (this.honor < -30) { g -= 1; e.say(Tr('Hakkında kötü şeyler duyuyorum...')); }
    else e.say(sayPick([Tr('Seni görmek güzel.'), Tr('Bugün çok şıksın.'), Tr('Anlat bakalım, nerelerdeydin?'), Tr('Kasabada senden bahsediyorlar.'), Tr('Bir gün beni de at gezintisine çıkarır mısın?')]));
    R.rel = clamp(R.rel + g, 0, 100);
    this.skillXp('charisma', 3);
    UI.feed(Tr`❤ ${R.name}: Yakınlık ${Math.round(R.rel)}`);
  },
  giveGift(e, R, id) {
    const P = this.player, it = ITEMS[id];
    P.removeItem(id);
    const g = (it.gift || 2) * (1 + this.skill('charisma') * 0.05);
    R.rel = clamp(R.rel + g, 0, 100);
    e.say(g > 15 ? Tr('Aman Tanrım, çok güzel! Teşekkür ederim!') : Tr('Ne kadar düşüncelisin, teşekkürler.'));
    UI.feed(Tr`❤ ${R.name}: Yakınlık ${Math.round(R.rel)}`);
  },
  propose(e, R) {
    if (!this.props.length && !this.homes.some(h => h.done && !h.sealed)) { e.say(Tr('Seni seviyorum ama... başımızı sokacak bir evimiz bile yok.')); return; }
    if (this.family.spouse) { e.say(Tr('Sen zaten evlisin!')); return; }
    const ring = this.player.has('gold_ring');
    if (ring || R.rel >= 95 || chance(0.6)) {
      if (ring) this.player.removeItem('gold_ring');
      this.family.spouse = { name: R.name, sex: R.sex, look: R.look, id: R.id, since: this.year };
      e.remove = true;
      this.stats.married = 1;
      UI.toast(Tr('Evlendin!'), Tr`${R.name} artık hayat arkadaşın. Seni evinizde bekleyecek.`, 'family');
      Audio_.chime();
      for (const p of this.world.pois) if (p.kind === 'property') p.spawned = false;
    } else e.say(Tr('Bu... çok ani oldu. Biraz daha zamana ihtiyacım var.'));
  },
  work(jobId, place) {
    const J = JOBS[jobId], P = this.player;
    const h = this.hour;
    if (h < 6 || h > 18) { UI.feed(Tr('İş saatleri 06:00 - 18:00 arası.'), 'warn'); return false; }
    if (P.energy < J.energy * 0.6) { UI.feed(Tr('Çalışamayacak kadar yorgunsun.'), 'warn'); return false; }
    UI.fade(() => {
      this.advanceClock(J.hours * 60);
      P.energy = Math.max(0, P.energy - J.energy);
      P.hunger = Math.max(0, P.hunger - J.hunger);
      P.thirst = Math.max(0, P.thirst - J.thirst);
      P.clean = Math.max(0, P.clean - 20);
      let pay = rnd(J.pay[0], J.pay[1]) * (1 + this.skill(J.skill) * 0.05) * (this.hasPerk('worker') ? 1.25 : 1);
      if (this.background === 'rail' && jobId !== 'ranch') pay *= 1.15;
      this.earn(pay, J.n);
      if (J.bonus) for (const [id, c] of J.bonus) if (chance(c)) P.addItem(id, 1);
      this.stat('shifts', 1);
      this.skillXp(J.skill, J.xp);
      this.qEvent('work', jobId);
    }, Tr`${J.hours} saat çalıştın...`);
    return true;
  },
  sleep(hours, where) {
    const P = this.player;
    if (this.law.level > 0) { UI.feed(Tr('Aranırken uyuyamazsın!'), 'warn'); return; }
    UI.fade(() => {
      // tehlike (restBreak) uykuyu böler: uykuda ölünmez
      const steps = Math.round(hours * 6), hp0 = P.hp, rough = where === 'ground' || where === 'fire', [gain, cap] = CAMPING.REST[where] || CAMPING.REST.camp;   // yer, ateş başı, çadır, yatak (js/camping.js)
      let why = null, wet = 0;
      this._bedW = rough ? -99 : where === 'camp' && !this.campLit() ? 12 : 18;   // yatağın, tulumun sıcaklığı; yerde yalnız ateş ısıtır
      for (let k = 0; k < steps && !why; k++) {
        const h1 = P.hp;
        this.advanceClock(10);
        this.weatherUpdate(10);
        this.survivalUpdate(10, true);
        const rain = rough && !this.insideB && this.localWeather(P.x, P.y).rain > CAMPING.RAIN[0]; if (rain) wet++;
        P.energy = Math.max(P.energy, Math.min(cap, P.energy + gain / 6 * (rain ? 0.5 : 1)));
        if (this.state !== 'play') return;
        why = this.restBreak(hp0, h1);
      }
      if (why) {
        UI.fadeText(Tr('Uykun bölündü...'));
        UI.help(Tr`Uykun bölündü. ${why}`, 8);
      } else {
        P.sta = Math.max(P.sta, P.maxSta * (rough ? 0.7 : 1)); if (!rough) P.de = Math.max(P.de, 50); else if (wet > 3) UI.feed(Tr('Yağmurda sırılsıklam uyandın.'));
        if (where === 'home' && this.hasPerk('home')) { P.hp = P.maxHp; P.deCore = 100; }
        if (where === 'home' && this.family.spouse) { P.hp = P.maxHp; UI.feed(Tr`❤ ${this.family.spouse.name} ile huzurlu bir uyku.`); }
        if (where === 'hotel') P.clean = Math.max(P.clean, 60);
        if (where === 'home') this.mailHome();   // kapının altından atılan mektuplar (js/mail.js)
        if (where === 'home' && this.insideB && this.insideB.type === 'mansion') this.estateWake();   // aşçının kahvaltısı
      }
      this.saveGame(true);
      UI.feed(Tr('💾 Oyun kaydedildi'));
      // uyurken saldırı
      if (!why && CAMPING.NIGHT[where] && this.isNight && chance(CAMPING.NIGHT[where])) { this.eventT = 0; UI.help(Tr('Bir ses seni uyandırdı...'), 4); }
      this.qEvent('sleep', rough ? 'camp' : where);   // hikâyede kırda geçen her gece sayılır
    }, Tr`${Math.round(hours)} saat uyudun...`);
  },
  /* Saatler onar dakikalık adımlarla geçer; tehlikede durur, nedenini döndürür (yoksa null) */
  passHours(hours) {
    const P = this.player, steps = Math.round(hours * 6), hp0 = P.hp;
    let why = null;
    for (let k = 0; k < steps && !why; k++) {
      const h1 = P.hp;
      this.advanceClock(10); this.weatherUpdate(10); this.survivalUpdate(10, false);
      if (this.state !== 'play') return null;
      why = this.restBreak(hp0, h1);
    }
    return why;
  },
  passTime(hours) {
    UI.fade(() => {
      const why = this.passHours(hours);
      if (why) { UI.fadeText(Tr('Beklemeyi bıraktın...')); UI.help(Tr`Beklemeyi bıraktın. ${why}`, 8); }
    }, Tr`${hours} saat geçti...`);
  },
  /* Uyurken ya da beklerken tehlike: sıcak/soğukta 2. aşama, susuzluk ya da açlık dibe vurdu, can belirgin düşüyor.
     Sebebi ve ne yapmalı yazar (yoksa null). hp0: dinlenmeye başlarken, hPrev: bu adımdan önceki can */
  restBreak(hp0, hPrev) {
    const P = this.player;
    if (this.heatStage >= 2) return Tr('Sıcak bunalttı: bir binaya gir, su iç.');
    if (this.coldStage >= 2) return Tr('Titriyorsun: ateş yak ya da bir binaya gir.');
    if (P.thirst <= 5) return Tr('Boğazın kurudu: su iç.');
    if (P.hunger <= 5) return Tr('Açlıktan miden kazınıyor: bir şey ye.');
    if (P.hp < hPrev && (hp0 - P.hp >= 10 || P.hp < P.maxHp * 0.25)) return P.poison > 0 ? Tr('Zehrin sancısı geçmiyor: panzehir kullan ya da doktora git.') : Tr('Kendini kötü hissediyorsun.');
    return null;
  },
  /* ================= BAYILMA =================
     Sıcak, soğuk, susuzluk, açlık, uykusuzluk ya da hastalık canını bitirmek üzereyken (can %10'a inince) ölmeden önce
     bayılırsın: birkaç saat sonra olduğun yerde kendine gelirsin ya da yoldan geçen biri seni en yakın doktora götürür
     (kasabaya yakınsan daha olası; aranırken kimse yardım etmez). Bayıldıktan sonraki 12 oyun saatinde can yine biterse
     bayılmadan ölürsün. */
  faint(cause) {
    const P = this.player;
    if (this.state !== 'play') return;
    this.state = 'faint';
    P.faintCd = SURV.FAINT_CD;
    P.mountAnim = null;
    if (P.riding) P.dismount();
    if (this.binoc) this.binocOff();
    // yere yığılan omzundakini düşürür (doktora onunla taşınmaz), kement de elinden kayar
    this.dropCarry(true);
    if (P.rope) P.releaseRope();
    P.deadeye = false; P.aiming = false; P.sprinting = false; P.crouch = false; P.retchT = 0; P.vx = P.vy = 0;
    this.stat('faints', 1);
    Audio_.play('body_fall') || Audio_.thud(0.5);
    const D = Juice.playerFall(P, 'faint', cause);
    UI.fade(() => {
      if (this.state === 'faint' && this.player === P && P.lastFall === D) this.faintWake(cause);
    }, Tr('Bayıldın...'), false, true);
  },
  faintWake(cause) {
    // iki rastlantı en başta: baygın kalınan saat ve yardımın gelip gelmediği
    const P = this.player, hrs = rndi(SURV.FAINT_H[0], SURV.FAINT_H[1]), roll = Math.random();
    // baygınken geçen saatler: ihtiyaçlar uykudaki gibi yavaş azalır, uyku dolar, zehir ve hastalık sürer
    for (let k = 0; k < hrs * 6; k++) { this.advanceClock(10); this.weatherUpdate(10); }
    P.hunger = Math.max(0, P.hunger - 1.4 * hrs); P.thirst = Math.max(0, P.thirst - 2 * hrs);
    P.energy = Math.min(100, P.energy + 12.5 * hrs);
    P.poison = Math.max(0, P.poison - hrs * 60); P.sick = Math.max(0, P.sick - hrs);
    this.heatLoad = Math.min(this.heatLoad || 0, SURV.LOAD2 + 0.5); this.coldLoad = Math.min(this.coldLoad || 0, SURV.LOAD2 + 0.5);
    this._feltOk = false;
    const town = this.nearestTown(P.x, P.y, t => t.buildings.some(b => b.type === 'doctor'));
    const doc = town && town.buildings.find(b => b.type === 'doctor');
    const d = town ? dist(P.x, P.y, town.cx, town.cy) : Infinity;
    const help = this.law.level > 0 || !doc ? 0 : d < 2500 ? 0.75 : d < 7000 ? 0.5 : 0.3;
    this.state = 'play';
    Juice.rise(P, 1.25, 0.45, { a0: P.lastFall?.dir ?? P.ang });
    P.rise.fromDown = true;
    P.lastFall = null;   // ekran açılınca bir an yatar, sonra doğrulup kalkar
    let msg;
    if (roll < help) {
      // yoldan geçen biri doktora götürür: doktor ayıltır, zehri ve hastalığı tedavi eder
      const fee = Math.min(P.money, SVC.heal * 1.5 * (this.hasPerk('saint') ? 0.5 : 1));
      P.money -= fee;
      P.x = doc.door.x; P.y = doc.door.y + 10;
      P.hp = Math.max(P.hp, P.maxHp * 0.5); P.thirst = Math.max(P.thirst, 40); P.hunger = Math.max(P.hunger, 30);
      P.poison = 0; P.sick = 0; this.heatLoad = this.coldLoad = 0;
      this.cam.x = P.x; this.cam.y = P.y;
      this.prefetch(true);
      msg = fee > 0 ? Tr`Yoldan geçen biri seni baygın bulup ${town.n} doktoruna getirdi. Doktor seni ayılttı ve <b>${fmtMoney(fee)}</b> aldı.`
        : Tr`Yoldan geçen biri seni baygın bulup ${town.n} doktoruna getirdi. Cebinde para yoktu; doktor seni yine de ayılttı.`;
    } else {
      P.hp = Math.max(P.hp, P.maxHp * SURV.FAINT_WAKE);
      msg = Tr`Bayıldın; ${hrs} saat sonra olduğun yerde kendine geldin. ${this.faintTip(cause)}`;
    }
    msg += ' ' + Tr('Yakında yine bu hâle düşersen bu kez ölebilirsin.');
    if (!this.hintOnce('faint', msg, 10)) UI.help(msg, 10);
    this.saveGame(true);
  },
  faintTip(cause) {
    switch (cause) {
      case 'heat': return Tr('Hâlâ sıcaktan bitkinsin: bir binaya gir, su iç.');
      case 'cold': return Tr('Hâlâ titriyorsun: ateş yak ya da bir binaya gir.');
      case 'thirst': return Tr('Hemen su bulmalısın.');
      case 'hunger': return Tr('Hemen bir şeyler yemelisin.');
      case 'tired': return Tr('Bir an önce uyumalısın.');
      case 'sick': return Tr('Bir doktora görün.');
    }
    return '';
  },
  /* Kanun kaçağının saklı kampı: kasabanın dışında, haydut kamplarından ve yerlerden uzak, düz ve açık bir yer */
  findHideout(town) {
    const W = this.world, R = new RNG((this.seed || 1) + 4111), a0 = R.range(0, TAU);
    for (const r of [1500, 1300, 1750, 1150, 2000, 2300]) for (let k = 0; k < 16; k++) {
      const a = a0 + k / 16 * TAU, x = town.cx + Math.cos(a) * r, y = town.cy + Math.sin(a) * r;
      if (x < 400 || y < 400 || x > WW * TS - 400 || y > WH * TS - 400) continue;
      const s = this.findSpawnPos(x, y, 0, 90);
      if (!s || W.townAt(s[0], s[1], 45) || W.blocked(s[0], s[1] + 14, 12) || W.nearWater(s[0], s[1], 30) || W.railNear(s[0], s[1], 260)) continue;
      if (W.towns.some(t => t !== town && dist(t.cx, t.cy, s[0], s[1]) < 1400)) continue;
      if (W.pois.some(p => dist(p.x, p.y, s[0], s[1]) < (p.kind === 'camp' ? 1300 : 380))) continue;
      return { x: s[0], y: s[1] };
    }
    const s = this.findSpawnPos(town.cx + 1500, town.cy, 0, 300) || [town.cx + 1500, town.cy];
    return { x: s[0], y: s[1] };
  },
  /* saklı kamp haritada işaretli, ateşi yanar (yüklemede de) */
  placeHideout() {
    const H = this.hideout, W = this.world;
    if (!H || !W) return;
    if (!W.pois.some(p => p.id === 'hideout')) {
      const town = this.world.towns.find(t => t.id === (BACKGROUNDS.find(b => b.id === this.background) || {}).town) || this.nearestTown(H.x, H.y);
      W.pois.push({ id: 'hideout', pid: -77, kind: 'hideout', x: H.x, y: H.y, tx: (H.x / TS) | 0, ty: (H.y / TS) | 0, n: Tr('Saklı Kamp'), desc: Tr`Çetenin ${town.n} dışındaki saklı kampı. Burada kasabanın kanunundan uzaktasın.` });
    }
    this.discovered.add('hideout');
    if (!this.camp) { this.camp = new Camp(H.x, H.y + 14); this.camp.hideout = true; this.addEnt(this.camp); }
  },
  setupCamp() {
    if (this.skiff?.aboard) { UI.feed(Tr('Önce kıyıya çık.'),'warn'); return; }
    // kendi evinin içinde kamp tuşu evi düzenler (js/homestead.js)
    const hm = typeof this.homeEditable === 'function' ? this.homeEditable() : null;
    if (hm) { this.homeEditStart(hm); return; }
    const hx = typeof this.homeExtNear === 'function' ? this.homeExtNear() : null;   // evin önünde: dışını tasarla
    if (hx) { this.homeExtStart(hx); return; }
    const P = this.player, W = this.world, C0 = this.camp;
    // kurulu kamp tektir: yanındaysan kamp menüsü açılır; uzaktaysa önce onu toplamalısın (saklı kamp hikâyenin yeri, sayılmaz)
    if (C0 && !C0.hideout && !C0.remove) {
      const d = dist(C0.x, C0.y, P.x, P.y);
      if (d < CAMP_OWN.near) { UI.openCamp(); return; }
      if (C0.tent !== false) {   // çadırsız ateş geride kalabilir: yenisi yanınca eskisi geçer
        UI.feed(Tr`Kampın kurulu: ${fmtDist(d)} ${dirWord(C0.x - P.x, C0.y - P.y)}. Önce onu topla.`, 'warn');
        if (P.energy < 60) this.groundSleep();   // yorgunsan burada kıvrılırsın
        return;
      }
    }
    const bed = P.has('bedroll'), src = this.fireSrc(); if (!bed && !src) { this.groundSleep(); return; }   // js/camping.js
    if (W.townAt(P.x, P.y, 30)) { UI.feed(Tr('Kasabaya bu kadar yakın kamp kuramazsın.'), 'warn'); return; }
    if (W.railNear(P.x, P.y + 14, CAMP_OWN.rail)) { UI.feed(Tr('Demiryoluna bu kadar yakın kamp kuramazsın.'), 'warn'); return; }
    const no = this.campNo(); if (no) { UI.feed(no, 'warn'); return; }
    if (W.blocked(P.x, P.y + 14, 6) || W.isWaterPx(P.x, P.y + 14)) { UI.feed(Tr('Burası kamp için uygun değil.'), 'warn'); return; }
    const lit = !!src && this.campStrike(bed); if (!bed && !lit) { if (P.energy < 60) this.groundSleep(); return; }   // yağmur: ateş tutmadı
    if (this.camp) this.campOut(this.camp);
    this.camp = new Camp(P.x, P.y + 14, bed, lit);
    this.camp.seen = this.clock;
    if (!lit) UI.feed(Tr('Ateş yakacak bir şeyin yok. Kibrit ya da çakmak bulunca yakarsın.'));
    this.addEnt(this.camp);
    this.stat('camps', 1);
    Audio_.ui('ok');
    UI.openCamp();
    this.qEvent('camp');
  },
  /* kurulu kendi kampın yok (saklı kamp sayılmaz: kurulan kamp onun yerine geçer) */
  campFree() { const C = this.camp; return !C || C.hideout || C.remove || C.tent === false; },
  /* Kampı topla (kamp menüsü): uyku tulumu sende kalır, yeni kamp kurulabilir */
  packCamp() {
    const C = this.camp;
    if (!C) return;
    this.campOut(C);
    Audio_.play('cloth', { vol: 1.2, rate: 0.85 }) || Audio_.thud(0.25);
    UI.feed(C.tent === false ? Tr('Ateşi söndürdün.') : Tr('Kampı topladın.'));
  },
  /* ---------------- unutulan kamp ve haydut kampları ----------------
     Oyuncunun kampı (G.camp) dünyada kalır, haritada işaretlidir, kayıtla korunur. Yanında bulundukça "görülür"; iki
     günden uzun süre görülmez ve oyuncu uzaktaysa haydutlar onu ele geçirebilir (saat başı küçük bir olasılıkla): kamp
     haritada bir haydut kampına (POI, kind 'camp', dyn) döner, yaklaşınca haydutlar belirir. Temizlenen haydut kampı
     (dünyanın kampları da) ateşinin başında toplanabilir (çadırlar, ateş, sandık ve fıçı kalkar; erzak ve biraz para;
     bir daha haydut gelmez) ya da kampın yoksa sahiplenilebilir. Hikâyenin kampı hikâye sürerken toplanmaz. */
  ownCampTick() {
    const C = this.camp, P = this.player;
    if (!C || C.hideout || C.remove || this.campFireTick(C)) return;
    if (C.seen === undefined || dist(C.x, C.y, P.x, P.y) < CAMP_OWN.see) { C.seen = this.clock; return; }
    const hr = Math.floor(this.clock / 60);
    if (C.chkH === hr) return;
    C.chkH = hr;
    if (C.tent !== false && this.clock - C.seen > CAMP_OWN.lose && dist(C.x, C.y, P.x, P.y) > CAMP_OWN.far && Math.random() < CAMP_OWN.perHour) this.loseCamp();
  },
  loseCamp() {
    const C = this.camp;
    if (!C || this.gang.own && this.gang.own.g === null && this.gang.own.crew.some(m => m.st === 'camp')) return;   // adamların kampı tutuyor
    C.remove = true; this.camp = null;
    const p = this.addDynCamp(null, C.x, C.y);
    UI.toast(Tr('Kampın Ele Geçirildi'), Tr('Kampına haydutlar yerleşti. Haritada işaretli.'), 'bounty');
    return p;
  },
  /* Oyuncunun eski kampından haydut kampı: dünyaya iki çadır, ateş ve bir sandık konur (koyulan karolar kayıtta, toplanınca
     yalnızca onlar kalkar). rec: kayıttan (yüklemede), yoksa yeni */
  addDynCamp(rec, x, y) {
    const W = this.world;
    if (!rec) {
      const tx = Math.floor(x / TS), ty = Math.floor(y / TS), seq = (this.dynCampSeq = (this.dynCampSeq || 0) + 1);
      rec = { id: 'pcamp_' + seq, pid: CAMP_OWN.pid0 + seq, tx, ty, cells: [] };
      for (const [dx, dy, o] of [[0, 0, O.CAMPFIRE], [3, -2, O.TENT], [-3, -2, O.TENT], [2, 3, O.CRATE]]) {
        const cx = tx + dx, cy = ty + dy;
        if (!W.inb(cx, cy)) continue;
        const i = cy * WW + cx, tt = W.tile[i], ti = TINFO[tt];
        if ((W.flags[i] & 8) || ti.solid || ti.water || tt === T.BRIDGE) continue;   // bina, su, uçurum, köprü
        if (o !== O.CAMPFIRE && (W.obj[i] || tt === T.ROAD)) continue;   // çadır ve sandık başka nesnenin ya da yolun üstüne kurulmaz
        rec.cells.push([cx, cy, o]);
      }
      this.dynCamps.push(rec);
    } else this.dynCampSeq = Math.max(this.dynCampSeq || 0, rec.pid - CAMP_OWN.pid0);
    const p = { id: rec.id, pid: rec.pid, n: Tr('Eski Kampın'), type: 'camp', kind: 'camp', dyn: true, tx: rec.tx, ty: rec.ty, x: rec.tx * TS + 8, y: rec.ty * TS + 8, desc: Tr('Uzakta unuttuğun kampa haydutlar yerleşti.') };
    W.pois.push(p);   // POI dizisinden çıkarılmaz (addPOI numarayı dizinin uzunluğundan verir): toplanınca gone
    if (this.campsGone[p.id] !== undefined) { p.gone = true; return p; }
    for (const [cx, cy, o] of rec.cells) W.setObj(cx, cy, o);
    W.lights.push({ x: p.x, y: p.y, r: 70, type: 'fire', camp: p.id });
    this.campDirty(p);
    this.discovered.add(p.id);
    this._devCamps = null;
    return p;
  },
  campDirty(p) { this.world.refreshArea(p.tx - 7, p.ty - 7, p.tx + 7, p.ty + 7); },
  /* haydut kampı toplanabilir mi: temizlenmiş (yaşayan, serbest haydutu yok) ve hikâyenin kampı değil */
  campTakeable(p) {
    if (p.kind !== 'camp' || p.gone || this.campCleared[p.pid] === undefined) return false;
    if (this.ents.some(e => e.camp === p.pid && !e.dead && !e.remove && !e.bound)) return false;
    return true;
  },
  /* Kampı topla (claim: kampın yoksa burası senin kampın olur): çadırlar, ateş, sandık ve fıçı kalkar; bir daha haydut gelmez */
  packBanditCamp(p, claim) {
    if (!this.campTakeable(p)) return;
    const W = this.world, P = this.player;
    this.unstampCamp(p);
    p.gone = true; this.campsGone[p.id] = this.day; this._devCamps = null;
    if (claim && this.campFree() && P.has('bedroll')) {
      if (this.camp) this.campOut(this.camp);   // saklı kampın ya da çadırsız ateşin yerine
      this.camp = new Camp(p.x, p.y); this.camp.seen = this.clock; this.addEnt(this.camp);
      UI.feed(Tr`${p.n}: kamp artık senin.`);
    } else {
      const m = Math.round(rnd(2, 7) * 4) / 4;
      P.money += m; this.stat('earned', m);
      P.addItem('jerky', rndi(1, 2)); P.addItem('coffee', 1);
      UI.feed(Tr`${p.n} toplandı: ${fmtMoney(m)}, kurutulmuş et ve kahve.`);
    }
    this.addHonor(2);
    Audio_.thud(0.3);
    this.qEvent('campPack', p);
  },
  /* kampın dünyadaki nesneleri kalkar: eski kampın koyduğu karolar ya da dünya kampının çadırları, ateşi, sandığı, fıçısı
     (sandık/hazine kutusu O.CHEST kalır) ve ateşinin ışığı */
  unstampCamp(p) {
    const W = this.world, rec = p.dyn && this.dynCamps.find(r => r.id === p.id);
    if (rec) { for (const [cx, cy, o] of rec.cells) if (W.obj[cy * WW + cx] === o) W.obj[cy * WW + cx] = 0; }
    else for (let ty = p.ty - 6; ty <= p.ty + 6; ty++) for (let tx = p.tx - 6; tx <= p.tx + 6; tx++) {
      if (!W.inb(tx, ty) || (tx - p.tx) ** 2 + (ty - p.ty) ** 2 > 36) continue;
      const i = ty * WW + tx, o = W.obj[i];
      if (o === O.TENT || o === O.CAMPFIRE || o === O.CRATE || o === O.BARREL) W.obj[i] = 0;
    }
    W.lights = W.lights.filter(L => !(L.type === 'fire' && Math.abs(L.x - p.x) < 4 && Math.abs(L.y - p.y) < 4));
    this.campDirty(p);
  },
  /* temizlenmiş haydut kampının ateşinin başında: topla ya da (kampın yoksa) sahiplen */
  campPackActions(p) {
    const acts = [{ n: Tr('Kampı Topla'), hold: 2.5, kneel: 'work', fn: () => this.packBanditCamp(p, false) }];
    if (this.campFree() && this.player.has('bedroll')) acts.push({ n: Tr('Kampı Sahiplen'), hold: 2.5, kneel: 'work', fn: () => this.packBanditCamp(p, true) });
    return acts;
  },
  saveCamps() {
    const C = this.camp;
    return { own: C && !C.hideout && !C.remove ? { x: Math.round(C.x), y: Math.round(C.y), seen: C.seen, stokedUntil: C.stokedUntil, tent: C.tent !== false, lit: C.lit !== false } : null, dyn: this.dynCamps, gone: this.campsGone, seq: this.dynCampSeq || 0 };
  },
  loadCamps(d) {
    this.dynCamps = []; this.campsGone = {}; this.dynCampSeq = 0;
    if (!d) return;
    this.dynCampSeq = d.seq || 0;
    this.campsGone = d.gone || {};
    for (const r of d.dyn || []) { this.dynCamps.push(r); this.addDynCamp(r); }
    for (const p of this.world.pois) if (p.kind === 'camp' && !p.dyn && this.campsGone[p.id] !== undefined) { this.unstampCamp(p); p.gone = true; }
    if (d.own) { const C = new Camp(d.own.x, d.own.y, d.own.tent !== false, d.own.lit !== false); C.seen = d.own.seen; C.stokedUntil = d.own.stokedUntil; this.camp = C; this.addEnt(C); }
  },
};
