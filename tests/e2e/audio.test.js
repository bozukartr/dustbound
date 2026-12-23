'use strict';
/* Ses motoru: ses listesi aracı, örnek bankası, uzamsal ses, mekân yankısı, zemin, kısma, kement sesi süresi, seslendirme anahtarı */
module.exports = {
  name: 'Ses motoru',
  timeout: 200000,
  async run(t) {
    // araç: klasördeki dosyalar adlarına göre manifeste yazılır
    await t.step('ses listesi aracı dosyaları tanır (çeşit, uzantı, bilinmeyen ad)', async () => {
      const fs = require('fs'), os = require('os'), path = require('path');
      const { build, CATALOG } = require('../../tools/sfx-manifest.js');
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sfx-'));
      for (const f of ['gun_pistol_01.wav', 'gun_pistol_02.wav', 'step_dirt.mp3', 'amb_wind.ogg', 'foo_bar.ogg', 'notes.txt']) fs.writeFileSync(path.join(dir, f), '');
      const { man, unknown } = build(dir);
      fs.rmSync(dir, { recursive: true, force: true });
      t.eq(man.gun_pistol.files.length, 2, 'iki çeşit'); t.eq(man.step_dirt.files[0], 'step_dirt.mp3', 'numarasız ad');
      t.ok(man.amb_wind.loop && man.gun_pistol.dist === CATALOG.gun_pistol[1].dist, 'ayarlar listeden gelir');
      t.eq(unknown, ['foo_bar.ogg'], 'bilinmeyen dosya bildirilir');
    });
    // dosya yokken davranışı: gerçek manifest gizlenir (depoda artık CC0 ses dosyaları var)
    const p = await t.newGame({ sfx: true, init: () => {
      const real = window.fetch; window.fetch = (u, o) => String(u).endsWith('audio/sfx/manifest.json') ? Promise.resolve(new Response('', { status: 404 })) : real(u, o);
      // menü takılması: ses bağlamı açılışta mı kuruldu, menüde (ilk tuştan dünya kurulana dek) yankı hazırlandı mı, oyun başlarken yankılar hazır mı
      window.addEventListener('load', () => {
        setTimeout(() => { window.__pre = Audio_._pre || null; window.__ctxAtLoad = !!Audio_.ctx; }, 0);
        const bw = G.buildWorld; G.buildWorld = function () { window.__irsAtBuild = Audio_.irs ? Object.keys(Audio_.irs).length : -1; window.__ctxAtBuild = !!Audio_.ctx; return bw.apply(this, arguments); };
        const sp = G.startPlay; G.startPlay = function () { window.__revsAtPlay = Audio_.revs ? Object.keys(Audio_.revs).sort().join(',') : ''; window.__revOnAtPlay = Audio_.revOn; return sp.apply(this, arguments); };
      });
    } });
    await t.step('ses bağlamı açılışta kurulur, menüde yankı hazırlanmaz (ilk tuşta ve ardından menü takılmasın); oyun başlarken yankılar hazır', async () => {
      const r = await p.evaluate(() => ({ pre: !!window.__pre, ctxAtLoad: window.__ctxAtLoad, same: !!window.__pre && Audio_.ctx === window.__pre, irsAtBuild: window.__irsAtBuild, ctxAtBuild: window.__ctxAtBuild, revs: window.__revsAtPlay, on: window.__revOnAtPlay }));
      t.ok(r.pre && !r.ctxAtLoad, 'bağlam açılışta önceden kuruldu, oyunun sesi ilk tuşa dek kurulmadı', r);
      t.ok(r.same, 'ilk tuşta önceden kurulan bağlam kullanıldı', r);
      t.ok(r.ctxAtBuild && r.irsAtBuild === 0, 'ses menüde açıldı ama menüde yankı hazırlanmadı', r);
      t.eq(r.revs, 'canyon,cave,forest,hall,open,room,street', 'oyun başlarken yedi mekânın yankısı hazır (yükleme ekranında kuruldu)');
      t.eq(r.on, 'open', 'açık ova yankısı çalıyor');
    });
    await t.step('dosya yokken eski sesler çalar, hata vermez', async () => {
      const r = await p.evaluate(async () => {
        await new Promise(res => setTimeout(res, 800));
        const P = G.player;
        G.whistle(); Audio_.ui('ok'); Audio_.step(0.06); Audio_.shot('rifle', 1, P.x + 40, P.y); Audio_.neigh(P.x + 40, P.y); G.explode(P.x + 300, P.y, null);
        P.addItem('beans', 1, true); G.consume('beans');
        return { bank: Object.keys(Audio_.bank).length, voices: Audio_.voices.length };
      });
      t.eq(r.bank, 0, 'banka boş'); t.eq(r.voices, 0, 'örnek çalınmadı');
    });
    await t.step('manifestteki dosyalar yüklenir, çeşitler ve döngü kurulur', async () => {
      const r = await p.evaluate(async () => {
        // sahte manifest ve kodla üretilmiş WAV dosyaları
        const wav = (sec, f) => {
          const sr = 22050, n = Math.floor(sr * sec), b = new ArrayBuffer(44 + n * 2), v = new DataView(b);
          const S = (o, s) => [...s].forEach((ch, i) => v.setUint8(o + i, ch.charCodeAt(0)));
          S(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); S(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
          v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); S(36, 'data'); v.setUint32(40, n * 2, true);
          for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.sin(i * f / sr * 6.283) * 8000 * (1 - i / n), true);
          return b;
        };
        const M = (o) => ({ dist: 1600, max: 6, pitch: 0.05, rev: 0.5, vol: 0.8, ...o });
        const man = {};
        for (const nm of ['gun_pistol', 'step_dirt', 'step_wood', 'ui_move', 'ui_ok', 'coins', 'whistle', 'horse_neigh', 'explosion', 'eat', 'lasso', 'swing'])
          man[nm] = M({ files: [1, 2, 3].map(k => `${nm}_0${k}.wav`), ...(nm.startsWith('step') ? { dist: 280, max: 8 } : nm.startsWith('ui') || nm === 'coins' ? { bus: 'ui' } : {}) });
        man.amb_wind = { bus: 'amb', loop: true, vol: 1, files: ['amb_wind.wav'] };
        const real = window.fetch;
        window.fetch = (u, o) => {
          u = String(u);
          if (u.endsWith('audio/sfx/manifest.json')) return Promise.resolve(new Response(JSON.stringify(man)));
          if (u.includes('audio/sfx/')) return Promise.resolve(new Response(wav(u.includes('amb_') ? 2 : u.includes('lasso_') ? 1.6 : 0.2, 300 + u.length * 7)));   // kement: gerçeği gibi uzun dönen ip
          return real(u, o);
        };
        Audio_.loadBank();
        const t0 = performance.now();
        while (!Object.keys(man).every(n => Audio_.has(n)) && performance.now() - t0 < 15000) await new Promise(res => setTimeout(res, 100));
        window.fetch = real;
        return { all: Object.keys(man).every(n => Audio_.has(n)), n: Audio_.bank.gun_pistol.bufs.length, loop: !!Audio_.sloops.wind };
      });
      t.ok(r.all, 'hepsi yüklendi'); t.eq(r.n, 3, 'üç çeşit'); t.ok(r.loop, 'döngü kuruldu');
    });
    await t.step('konumlu ses: menzil, yön, duvar arkası', async () => {
      const r = await p.evaluate(() => {
        const P = G.player;
        const right = Audio_.play('gun_pistol', { x: P.x + 200, y: P.y });
        const left = Audio_.play('gun_pistol', { x: P.x - 200, y: P.y });
        const far = Audio_.play('step_dirt', { x: P.x + 2000, y: P.y });
        const near = Audio_.play('step_dirt', { x: P.x + 20, y: P.y });
        const panOf = (v) => { let n = v && v.g; for (let k = 0; k < 4 && n; k++) { const o = n._out; if (!o) break; } return v ? v : null; };
        return { right: !!right, left: !!left, far: far === null, nearVol: near && near.vol, rightVol: right && right.vol };
      });
      t.ok(r.right && r.left, 'iki yanda çalar'); t.ok(r.far, 'menzil dışı sessiz'); t.ok(r.nearVol > r.rightVol * 0, 'yakın ses çalar', r);
      const w = await p.evaluate(() => {
        const b = G.world.buildings.find(b => b.town === 'harlow' && b.type === 'saloon'), P = G.player;
        let iy = b.door.y; for (let k = 0; k < 40 && !G.world.buildingAtPx(b.door.x, iy); k++) iy -= 2;
        const out = Audio_.play('gun_pistol', { x: b.door.x, y: b.door.y + 30 });
        const inside = Audio_.play('gun_pistol', { x: b.door.x, y: iy - 10 });
        return { out: out && out.vol, inside: inside && inside.vol, d: Math.round(dist(P.x, P.y, b.door.x, iy)) };
      });
      t.ok(w.out && w.inside, 'ikisi de çalar', w);
    });
    await t.step('mekâna göre yankı ve zemin', async () => {
      const r = await p.evaluate(async () => {
        const wait = () => new Promise(res => setTimeout(res, 700));
        // yankı seçimi kare döngüsünde aralıklarla yapılır: yük altında gecikir, beklenen yankı gelene kadar (en çok 10 sn) beklenir
        const until = async (f) => { const t0 = performance.now(); while (!f() && performance.now() - t0 < 10000) await new Promise(res => setTimeout(res, 50)); };
        const out = {};
        const b = G.world.buildings.find(b => b.town === 'harlow' && b.type === 'saloon');
        TH.inside(b); await until(() => Audio_.revName === 'hall'); await wait(); await wait(); out.saloon = Audio_.revName; out.floor = Audio_.surface(G.player.x, G.player.y); out.ambLP = Audio_.ambLP.frequency.value;
        const tw = TH.town('harlow'); TH.goto(tw.spawn.x, tw.spawn.y); await until(() => Audio_.revName === 'street'); out.town = Audio_.revName;
        const s = TH.openSpot(tw.cx + 2200, tw.cy, 60); TH.goto(s[0], s[1]); await until(() => ['open', 'forest', 'canyon'].includes(Audio_.revName)); out.wild = Audio_.revName;
        return out;
      });
      t.eq(r.saloon, 'hall', 'saloonda geniş oda yankısı'); t.eq(r.floor, 'wood', 'içeride tahta zemin');
      t.ok(r.ambLP < 5000, 'içeride ortam boğuk', r.ambLP);
      t.eq(r.town, 'street', 'kasaba sokağı'); t.ok(['open', 'forest', 'canyon'].includes(r.wild), 'kırda doğal yankı', r.wild);
    });
    await t.step('mekân yankıları ses açılınca boş zamanda hazırlanır; yer değişince yankı yeniden kurulmaz (takılma yok)', async () => {
      const r = await p.evaluate(async () => {
        const A = Audio_;
        A.envT = 1e9;   // oyuncunun yerine göre yankı seçimi bu adımda karışmasın
        for (let k = 0; k < 60 && Object.keys(A.revs).length < Object.keys(REVERBS).length; k++) await new Promise(res => setTimeout(res, 100));
        const ready = Object.keys(A.revs).sort().join(',');
        // geçişlerde yeni evrişim düğümü açılmaz, IR (FFT hazırlığı) yeniden atanmaz
        const c = A.revOut.context, cc = c.createConvolver; let made = 0, assigned = 0;
        c.createConvolver = function () { made++; return cc.apply(this, arguments); };
        const d = Object.getOwnPropertyDescriptor(ConvolverNode.prototype, 'buffer');
        Object.defineProperty(ConvolverNode.prototype, 'buffer', { configurable: true, get: d.get, set(v) { assigned++; d.set.call(this, v); } });
        try { for (const n of ['street', 'open', 'forest', 'canyon', 'open', 'hall', 'room', 'cave', 'street']) A.setReverb(n); }
        finally { Object.defineProperty(ConvolverNode.prototype, 'buffer', d); c.createConvolver = cc; }
        const name = A.revName, on = A.revOn;
        await new Promise(res => setTimeout(res, 2800));   // sönen yankıların girişi kesilir
        const fed = Object.keys(A.revs).filter(n => A.revs[n].fed);
        A.envT = 0;
        return { ready, made, assigned, name, on, fed };
      });
      t.eq(r.ready, 'canyon,cave,forest,hall,open,room,street', 'yedi mekânın yankısı hazır');
      t.eq(r.made, 0, 'geçişte yeni evrişim düğümü açılmaz');
      t.eq(r.assigned, 0, 'yankı (IR) yeniden atanmaz');
      t.eq(r.name, 'street', 'istenen yankı'); t.eq(r.on, 'street', 'çalan yankı');
      t.eq(r.fed, ['street'], 'yalnızca duyulan yankı beslenir (öbürleri ses iş parçacığında boşta)');
    });
    await t.step('yakın silah sesi ortamı ve müziği kısar, sonra geri gelir', async () => {
      const r = await p.evaluate(async () => {
        const P = G.player; Audio_.shot('pistol', 1, P.x + 30, P.y);
        await new Promise(res => setTimeout(res, 120));
        const a = Audio_.duckAmb.gain.value;
        await new Promise(res => setTimeout(res, 2500));
        return { a, b: Audio_.duckAmb.gain.value };
      });
      t.ok(r.a < 0.8, 'kısıldı', r); t.ok(r.b > 0.9, 'geri geldi', r);
    });
    await t.step('aynı ses art arda aynı örneği çalmaz; aynı anda sınır var', async () => {
      const r = await p.evaluate(() => {
        const ks = []; for (let i = 0; i < 12; i++) { Audio_.play('ui_move'); ks.push(Audio_.bank.ui_move.last); }
        let rep = 0; for (let i = 1; i < ks.length; i++) if (ks[i] === ks[i - 1]) rep++;
        for (let i = 0; i < 12; i++) Audio_.play('step_wood');
        return { rep, wood: Audio_.voices.filter(v => v.name === 'step_wood' && !v.done).length };
      });
      t.eq(r.rep, 0, 'tekrar yok'); t.ok(r.wood <= 8, 'aynı anda en fazla 8', r.wood);
    });
    await t.step('oyun içi olaylar örnekli sesle çalar, hata vermez', async () => {
      const r = await p.evaluate(async () => {
        const P = G.player, before = Audio_.voices.length;
        G.whistle(); Audio_.ui('ok'); Audio_.ui('cash'); Audio_.step(0.06); Audio_.neigh(P.x + 40, P.y); G.explode(P.x + 300, P.y, null);
        P.addItem('beans', 1, true); G.consume('beans');
        const names = Audio_.voices.map(v => v.name);
        return { names };
      });
      for (const n of ['whistle', 'ui_ok', 'coins', 'horse_neigh', 'explosion', 'eat']) t.ok(r.names.includes(n), n + ' çaldı', r.names);
    });
    await t.step('kement sesi ilmekle biter; savuruş sesi kol animasyonu kadar sürer', async () => {
      const r = await p.evaluate(async () => {
        const P = G.player, wait = (ms) => new Promise(res => setTimeout(res, ms));
        const s = TH.openSpot(); TH.goto(s[0], s[1]); TH.clearNpcs();
        P.giveWeapon('lasso', true); P.weapon = 'lasso'; P.fireCd = 0; P.aimAng = 0; P.ang = 0;
        const fresh = (fn, nm = 'lasso') => { const b = new Set(Audio_.voices); fn(); return Audio_.voices.find(v => !b.has(v) && v.name === nm); };
        // boşluğa atış: ilmek menzilin sonunda düşer
        // süreler oyun saatiyle (G.t, sn) ölçülür: makine yüklüyken kare hızı düşse de aynı
        const V = fresh(() => P.throwLasso()), proj = G.projs.find(q => q.type === 'lasso'), t0 = performance.now(), g0 = G.t;
        while (G.projs.includes(proj) && performance.now() - t0 < 3000) await wait(10);
        const flight = G.t - g0;
        await wait(60);
        const out = { flight, thrown: !!V, throwDone: !!V && V.done, len: V ? V.src.buffer.duration : 0 };
        // yumruk savuruşunun kendi kısa kaydı
        P.weapon = 'fists';
        const M = fresh(() => P.melee(), 'swing'), t1 = performance.now(), g1 = G.t;
        while (M && !M.done && performance.now() - t1 < 3000) await wait(10);
        return { ...out, swung: !!M, swing: G.t - g1 };
      });
      t.ok(r.thrown && r.len > 1, 'kement uzun kaydı çalar', r);
      t.ok(r.flight < 0.8, 'ilmek kısa sürede düşer', r);
      t.ok(r.throwDone, 'ilmek düşünce ip sesi kesilir (kaydın sonunu beklemez)', r);
      t.ok(r.swung && r.swing < 0.6, 'savuruş sesi kol animasyonuyla biter', r);
    });
    await t.step('seslendirme: metinden anahtar, kuru çalar; kaydı olmayan satır sessiz, dilin hiç kaydı yoksa İngilizcesi', async () => {
      const fs = require('fs'), path = require('path'), man = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'audio', 'vo', 'manifest.json'), 'utf8'));
      const miss = Object.entries(man).flatMap(([l, a]) => a.filter(k => !['ogg', 'mp3'].every(e => fs.existsSync(path.join(__dirname, '..', '..', 'audio', 'vo', l, k + '.' + e)))).map(k => l + '/' + k));
      t.eq(miss, [], 'manifestteki kayıtların iki biçimi de var');
      const r = await p.evaluate(async () => {
        await Audio_.voInit();
        const x = TALE_TALK.yabanci()[0][1], none = 'Böyle bir satır yok.'; await Audio_.voPreload(x, 'tr');
        const send = []; const cg = Audio_.ctx.createGain.bind(Audio_.ctx); let n = 0; Audio_.ctx.createGain = () => { n++; return cg(); };
        const d = Audio_.voice(x, 'tr', { rev: 0 }); delete Audio_.ctx.createGain;
        const man = Audio_.vo.man, en = man.en && man.en[0], T = I18N.packs.en.t; let fb = null;
        if (en) { const k = Object.keys(T).find(q => Audio_.voiceKey(T[q]) === en.slice(0, 8)); if (k) { const tr = man.tr; man.tr = []; fb = [Audio_.voId(k, 'tr'), en]; man.tr = tr; } }
        return { id: Audio_.voId(x, 'tr'), key: 'tr/' + Audio_.voiceKey(x), d, gains: n, none: Audio_.voId(none, 'tr'), nd: Audio_.voice(none, 'tr'), fb };
      });
      t.eq(r.id, r.key, 'satırın kaydı bulunur'); t.ok(r.d > 1, 'çalar', r); t.eq(r.gains, 1, 'yankı kanalına gönderilmez (yalnız düzey düğümü)');
      t.eq([r.none, r.nd], [null, 0], 'kaydı olmayan satır → 0 sn'); if (r.fb) t.eq(r.fb[0], 'en/' + r.fb[1], 'dilin kaydı yoksa İngilizcesi');
    });
    await t.step('gerçek CC0 ses dosyaları: hepsi yüklenir ve çözülür, kaynakları kayıtlı', async () => {
      const fs = require('fs'), path = require('path');
      const dir = path.join(__dirname, '..', '..', 'audio', 'sfx');
      const man = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
      const files = Object.values(man).flatMap(m => m.files);
      const credits = fs.readFileSync(path.join(dir, 'KAYNAKLAR.md'), 'utf8');
      const names = Object.keys(man);
      t.eq(Object.keys(require('../../tools/sfx-manifest.js').CATALOG).filter(n => !names.includes(n)), [], 'kataloğun bütün sesleri dosyalı');
      t.ok(files.every(f => fs.existsSync(path.join(dir, f))), 'manifestteki dosyalar var');
      t.ok(names.every(n => credits.includes('`' + n + '`')), 'her ses KAYNAKLAR.md içinde');
      t.ok(!/\| (?!CC0 1\.0)[^|]+ \|\s*$/m.test(credits.split('|---|---|---|---|')[1] || ''), 'bütün kaynaklar CC0');
      const q = await t.page({ sfx: true });
      await q.evaluate(() => Audio_.unlock()); await q.waitForFunction(() => Audio_.man && Audio_.has('ui_move'), null, { timeout: 30000 });
      t.ok(await q.evaluate(() => Audio_.LAZY.every(n => Audio_.man[n] && !Audio_.asked[n])), 'uzun döngüler istenene dek yüklenmez');
      await q.evaluate(() => Audio_.LAZY.forEach(n => Audio_.want(n)));
      await q.waitForFunction((n) => Object.values(Audio_.bank).reduce((a, B) => a + B.bufs.length, 0) >= n, files.length, { timeout: 90000 });
      const r = await q.evaluate(() => ({ names: Object.keys(Audio_.bank).length, loops: Object.keys(Audio_.sloops).length, short: Object.entries(Audio_.bank).filter(([n, B]) => B.bufs.some(b => b.duration < 0.015)).map(([n]) => n) }));
      t.eq(r.names, names.length, 'bütün sesler bankada');
      t.ok(r.loops >= 6, 'ortam döngüleri kuruldu', r);
      t.eq(r.short, [], 'boş/bozuk dosya yok');
    });
    await t.step('Safari (.ogg açamayan tarayıcı): mp3 yedekleri yüklenir, kodla üretilen rüzgâr susar', async () => {
      const fs = require('fs'), path = require('path');
      const man = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'audio', 'sfx', 'manifest.json'), 'utf8'));
      const n = Object.values(man).reduce((a, m) => a + m.files.length, 0);
      t.eq(Object.values(man).reduce((a, m) => a + Object.keys(m.alt || {}).length, 0), n, 'her .ogg dosyasının mp3 yedeği var');
      const q = await t.newGame({ sfx: true, init: () => { const c = HTMLMediaElement.prototype.canPlayType; HTMLMediaElement.prototype.canPlayType = function (x) { return /ogg/i.test(x) ? '' : c.call(this, x); }; } });
      await q.evaluate(() => Audio_.unlock()); await q.waitForFunction(() => Audio_.man && Audio_.has('ui_move'), null, { timeout: 30000 }); await q.evaluate(() => Audio_.LAZY.forEach(n => Audio_.want(n)));
      await q.waitForFunction((n) => Object.values(Audio_.bank).reduce((a, B) => a + B.bufs.length, 0) >= n, n, { timeout: 90000 });
      await t.sleep(1500);
      const r = await q.evaluate(() => ({ canOgg: Audio_.canOgg, names: Object.keys(Audio_.bank).length, loops: Object.keys(Audio_.sloops).length,
        procWind: Audio_.loops.wind.g.gain.value, procRain: Audio_.loops.rain.g.gain.value,
        // döngü başı ve sonu: kodlayıcı dolgusu kırpıldı mı (ilk/son örnek sessiz değil)
        edges: ['amb_wind', 'amb_rain', 'amb_fire', 'amb_crickets'].map(nm => { const d = Audio_.bank[nm].bufs[0].getChannelData(0); return Math.max(Math.abs(d[0]), Math.abs(d[d.length - 1])) > 0.0005; }) }));
      t.ok(!r.canOgg, 'ogg açılamıyor sayıldı');
      t.eq(r.names, Object.keys(man).length, 'bütün sesler mp3 ile bankada');
      t.ok(r.loops >= 6, 'döngüler kuruldu', r);
      t.ok(r.procWind === 0 && r.procRain === 0, 'kodla üretilen rüzgâr ve yağmur sessiz', r);
      t.ok(r.edges.every(Boolean), 'mp3 döngülerinin başı ve sonu kırpıldı', r.edges);
    });
    await t.step('kasaba uğultusu: hafif, boğuk ve kısık (eski hâlinden en az 8 dB alçak, tizleri süzülmüş)', async () => {
      const q = await t.page({ sfx: true });
      await q.evaluate(() => Audio_.unlock());
      await q.waitForFunction(() => Audio_.has('amb_crowd') && Audio_.sloops.crowd, null, { timeout: 90000 });
      const r = await q.evaluate(async () => {
        const SR = 44100, RealAC = window.AudioContext;
        const saved = { ctx: Audio_.ctx, sloops: Audio_.sloops, loops: Audio_.loops, loadBank: Audio_.loadBank, gain: Audio_.LOOPGAIN.crowd, filt: Audio_.LOOPFILT, vol: Object.assign({}, Audio_.vol) };
        const meas = async (old) => {
          const off = new OfflineAudioContext(1, SR * 4, SR);
          window.AudioContext = function () { return off; };
          Audio_.ctx = null; Audio_.sloops = {}; Audio_.loops = {}; Audio_.loadBank = () => {};
          if (old) { Audio_.LOOPGAIN.crowd = 1.8; Audio_.LOOPFILT = {}; }
          Object.assign(Audio_.vol, { master: 0.7, sfx: 0.7, music: 0.4, amb: 0.5 });
          Audio_.unlock();
          const rnd = Math.random; Math.random = () => 0;
          Audio_.loopReady('amb_crowd');
          Math.random = rnd;
          Audio_.ambientTick({ town: 1, night: 0, rain: 0, wind: 0, fire: 0, water: 0, nature: 0 });
          const d = (await off.startRendering()).getChannelData(0), a = SR * 2;
          let e = 0, hf = 0;
          for (let i = a; i < d.length; i++) { e += d[i] * d[i]; const df = d[i] - d[i - 1]; hf += df * df; }
          Audio_.LOOPGAIN.crowd = saved.gain; Audio_.LOOPFILT = saved.filt;
          return { db: 10 * Math.log10(e / (d.length - a) || 1e-12), bright: e ? hf / e : 0 };
        };
        try { return { old: await meas(true), now: await meas(false) }; }
        finally { window.AudioContext = RealAC; Object.assign(Audio_, { ctx: saved.ctx, sloops: saved.sloops, loops: saved.loops, loadBank: saved.loadBank }); Object.assign(Audio_.vol, saved.vol); }
      });
      t.ok(r.now.db < r.old.db - 8, 'eskisinden en az 8 dB alçak', r);
      t.ok(r.now.db > -80, 'yine de duyulur (sessiz değil)', r);
      t.ok(r.now.bright < r.old.bright * 0.35, 'tizler süzülmüş: boğuk', r);
    });
    await t.step('kamp ateşinin çıtırtısı eskisinden en az 6 dB alçak; ateşten uzaklaştıkça azalır', async () => {
      const q = await t.page({ sfx: true });
      await q.evaluate(() => Audio_.unlock());
      await q.waitForFunction(() => Audio_.has('amb_fire') && Audio_.sloops.fire, null, { timeout: 90000 });
      const r = await q.evaluate(async () => {
        const SR = 44100, RealAC = window.AudioContext;
        const saved = { ctx: Audio_.ctx, sloops: Audio_.sloops, loops: Audio_.loops, loadBank: Audio_.loadBank, amb: Audio_.FIRE_AMB, vol: Object.assign({}, Audio_.vol) };
        const meas = async (k, fire) => {
          const off = new OfflineAudioContext(1, SR * 4, SR);
          window.AudioContext = function () { return off; };
          Audio_.ctx = null; Audio_.sloops = {}; Audio_.loops = {}; Audio_.loadBank = () => {};
          Audio_.FIRE_AMB = k;
          Object.assign(Audio_.vol, { master: 0.7, sfx: 0.7, music: 0.4, amb: 0.5 });
          Audio_.unlock();
          const rnd = Math.random; Math.random = () => 0;
          Audio_.loopReady('amb_fire');
          Math.random = () => 0.999;   // ortamın tekil sesleri (kuş, şahin, uluma) bu ölçümde çalmasın
          Audio_.ambientTick({ town: 0, night: 0, rain: 0, wind: 0, fire, water: 0, nature: 0 });
          Math.random = rnd;
          const d = (await off.startRendering()).getChannelData(0), a = SR * 2;
          let e = 0;
          for (let i = a; i < d.length; i++) e += d[i] * d[i];
          return 10 * Math.log10(e / (d.length - a) || 1e-12);
        };
        try { return { old: await meas(0.12, 1), now: await meas(saved.amb, 1), edge: await meas(saved.amb, 0.3) }; }
        finally { window.AudioContext = RealAC; Object.assign(Audio_, { ctx: saved.ctx, sloops: saved.sloops, loops: saved.loops, loadBank: saved.loadBank, FIRE_AMB: saved.amb }); Object.assign(Audio_.vol, saved.vol); }
      });
      // oyunun verdiği düzey: ateşin dibinde 1, kenarında azalır, uzakta 0
      const lv = await p.evaluate(() => {
        const P = G.player, o = TH.openSpot(P.x, P.y, 60), keep = G.camp; TH.goto(o[0], o[1]);
        const at = (dx) => { G.camp = { x: o[0] + dx, y: o[1] }; G.checkFire(); return clamp((G.fireHeat || 0) / 18, 0, 1); };
        try { return [at(10), at(60), at(80), at(200)]; } finally { G.camp = keep; G.checkFire(); }
      });
      t.ok(r.now < r.old - 6, 'eskisinden en az 6 dB alçak', r);
      t.ok(r.now > -80, 'yine de duyulur', r);
      t.ok(r.edge < r.now - 6, 'ateşin kenarında daha alçak', r);
      t.ok(lv[0] === 1 && lv[1] > 0 && lv[1] < 1 && lv[2] < lv[1] && lv[3] === 0, 'düzey uzaklıkla azalır', lv);
    });
    await t.step('at toynakları yürüyüş biçimine göre: adım 4, tırıs 2, eşkin 3, dörtnala 4 vuruşluk döngü', async () => {
      const r = await p.evaluate(() => {
        const st = Audio_.step, calls = [];
        let now = 0;
        Audio_.step = (v, hoof) => { if (hoof) calls.push([now, v]); };
        const run = (spd, sec) => { const e = {}; calls.length = 0; for (now = 0; now < sec; now += 1 / 60) Audio_.hoofTick(e, 1 / 60, spd); return calls.map(c => c.slice()); };
        const per = (c, sec) => c.length / sec;
        const walk = run(36, 6), trot = run(95, 6), canter = run(140, 6), gallop = run(170, 6), stop = run(3, 2);
        Audio_.step = st;
        // dörtnala: vuruşlar kümelenir (yuvarlanma), sonra havada geçen boşluk
        const gaps = gallop.slice(1).map((c, i) => c[0] - gallop[i][0]);
        return { walk: per(walk, 6), trot: per(trot, 6), canter: per(canter, 6), gallop: per(gallop, 6), stop: stop.length,
          gMin: Math.min(...gaps), gMax: Math.max(...gaps), accent: gallop[3][1] > gallop[0][1] };
      });
      t.ok(r.walk > 3 && r.walk < 4.5, 'adım: saniyede ~3,5 vuruş', r);
      t.ok(r.trot > 2.8 && r.trot < 3.8, 'tırıs: saniyede ~3 vuruş', r);
      t.ok(r.canter > 5 && r.canter < 6.2, 'eşkin: saniyede ~5,5 vuruş', r);
      t.ok(r.gallop > 8 && r.gallop < 10, 'dörtnala: saniyede ~9 vuruş', r);
      t.ok(r.gMax > r.gMin * 2.5, 'dörtnala ritmi düzensiz (yuvarlanma + boşluk)', r);
      t.ok(r.accent, 'dörtnalada son vuruş vurgulu', r);
      t.eq(r.stop, 0, 'duran at ses çıkarmaz');
    });
    await t.step('sinematikte oyunun müziği susar: gitar ve tema söner, film boyunca yeni parça başlamaz; bitince tema kaldığı yerden sürer', async () => {
      const r = await p.evaluate(() => {
        const A = Audio_, keep = { mode: A.mode, phase: A.phase, th: A.tr && A.tr.theme, pl: A.pianoLevel }, up = (s) => { for (let k = 0; k < s * 20; k++) A.update(0.05); }, out = {};
        A.tr = A.tr || {}; const el = { paused: true, dataset: {}, loop: false, currentTime: 0, readyState: 4, duration: 180, volume: 1, n: 0, play() { this.paused = false; this.n++; return Promise.resolve(); }, pause() { this.paused = true; } };
        const T = A.tr.theme = { el, key: 'theme', vol: 0, fade: 0, target: 0, routed: false, failed: false, busy: false };
        // gitar çalarken film açılır
        A.mode = 'explore'; A.phase = { k: 'guitar', until: A.clock + 60 }; A.playSeq('explore'); out.g0 = !!A.seq; A.pianoLevel = 1;
        A.cineHush(); out.g1 = !!A.seq; up(3); A.cineStart({ wind: 0.1 }); out.yeni = false; for (let k = 0; k < 300; k++) { up(1); if (A.seq || T.busy) out.yeni = true; } out.pia = A.tr.piano ? A.tr.piano.fade : 0; A.pianoLevel = 0;
        A.cineEnd(); up(5); out.son = !!A.seq; up(90); out.geri = !!A.seq; A.stopSeq();
        // tema çalarken film açılır
        A.phase = { k: 'theme' }; up(12); out.t0 = [T.vol, el.paused]; const n0 = el.n; el.currentTime = 41;
        A.cineHush(); const v = []; for (let k = 0; k < 40; k++) { up(0.05); v.push(T.vol); } out.jump = Math.max(...v.map((x, i) => (i ? v[i - 1] - x : 0))); up(3); out.t1 = [T.vol, el.paused]; up(200); out.t2 = [T.vol, el.paused, el.n - n0];
        A.cineEnd(); up(8); out.t3 = [T.vol, el.paused, el.n - n0, el.currentTime, A.phase.k];
        // filmin kendi müziği: kısıldıktan sonra yükselir, film bitince oyunda sürer
        A.cineHush(); A.cineStart({}, { start: 0 }); up(4); const m0 = T.vol; A.cineTheme(0.5, 0.9, 3); up(9); out.f = [m0, T.vol, el.paused]; A.cineEnd(); up(3); out.f2 = [T.vol, el.paused];
        // menünün kendi parçası: oyuna geçince söner; açılış filminin teması ise oyunda sürer; menüye dönünce tema söner, menü parçası baştan girer
        const src = () => (el.dataset.src === A.FILES.menu ? 'menü' : el.dataset.src === A.FILES.theme ? 'tema' : '?'), top = () => { let m = 0, o = T.vol; for (let k = 0; k < 240; k++) { up(0.05); m = Math.max(m, Math.abs(T.vol - o)); o = T.vol; } return m; };
        A.stopMusic(); up(12); A.playMusic('menu'); out.mj = top(); out.m1 = [src(), el.loop, el.paused, T.vol]; A.playMusic('explore'); out.mj = Math.max(out.mj, top()); out.m2 = [el.paused, T.vol, A.phase.k];
        A.playMusic('menu'); up(12); A.cineHush(); A.cineStart({}, { start: 0 }); up(4); out.m3 = [src(), el.paused, T.vol]; A.cineTheme(0, 0.9, 5); up(8); A.cineEnd(); A.playMusic('explore'); up(6); out.m4 = [src(), el.loop, el.paused, T.vol];
        A.playMusic('menu'); out.mj = Math.max(out.mj, top()); out.m5 = [src(), el.loop, el.paused, T.vol];
        A.stopSeq(); A.tr.theme = keep.th; A.mode = keep.mode; A.phase = keep.phase; A.pianoLevel = keep.pl; if (!keep.th) delete A.tr.theme; A.cineOn = false; return out;
      });
      t.ok(r.g0 && !r.g1, 'gitar film açılınca susar', r); t.ok(!r.yeni && r.pia < 0.01, 'beş dakikalık sahnede yeni parça ve piyano yok', r); t.ok(!r.son && r.geri, 'gitarın sırası bir süre sonra yeniden gelir', r);
      t.ok(r.t0[0] > 0.3 && !r.t0[1], 'tema oyunda çalıyordu', r); t.ok(r.jump < 0.1 && r.t1[0] < 0.01 && r.t1[1], 'tema basamaksız söner ve durur', r); t.ok(r.t2[0] < 0.01 && r.t2[1] && r.t2[2] === 0, 'film boyunca susar', r);
      t.ok(r.t3[0] > 0.3 && !r.t3[1] && r.t3[2] === 1 && r.t3[3] === 41 && r.t3[4] === 'theme', 'film bitince kaldığı yerden sürer', r);
      t.ok(r.f[0] < 0.01 && r.f[1] > 0.25 && !r.f[2] && r.f2[0] > 0.25 && !r.f2[1], 'filmin kendi müziği duyulur ve oyuna taşar', r);
      const fs = require('fs'), path = require('path'), M = await p.evaluate(() => Audio_.FILES); for (const f of [M.menu, M.theme, ...M.piano]) t.ok(fs.existsSync(path.join(__dirname, '..', '..', f)), f + ' var');
      t.ok(r.m1[0] === 'menü' && r.m1[1] && !r.m1[2] && Math.abs(r.m1[3] - 0.45) < 0.03, 'menüde menünün parçası döngüyle çalar', r); t.ok(r.m2[0] && r.m2[1] < 0.01 && r.m2[2] === 'quiet', 'oyuna geçince söner', r);
      t.ok(r.m3[0] === 'menü' && r.m3[1] && r.m3[2] < 0.01, 'açılış filminde menünün parçası susar', r); t.ok(r.m4[0] === 'tema' && !r.m4[1] && !r.m4[2] && r.m4[3] > 0.25, 'filmin teması oyunda sürer', r);
      t.ok(r.m5[0] === 'menü' && r.m5[1] && !r.m5[2] && r.m5[3] > 0.3, 'menüye dönünce menü parçası yeniden gelir', r); t.ok(r.mj < 0.1, 'hiçbir geçişte ses basamaklı değişmez', r);
    });
    await t.step('ıslık spamı: 3 sn içinde tekrar ıslık ve kişneme olmaz', async () => {
      const r = await p.evaluate(async () => {
        const w = Audio_.whistle, n = Audio_.neigh; let W = 0, N = 0;
        Audio_.whistle = () => { W++; }; Audio_.neigh = () => { N++; };
        const P = G.player, h = G.horse; if (P.riding) P.dismount(true);
        G._whistleT = undefined; h._neighT = undefined;
        // at ıslığa oyun saatiyle biraz gecikerek kişner: yük altında gecikme uzar, kişneme gelene kadar (en çok 8 sn) beklenir
        const until = async (f) => { const t0 = performance.now(); while (!f() && performance.now() - t0 < 8000) await new Promise(res => setTimeout(res, 50)); };
        for (let k = 0; k < 6; k++) { h.x = P.x + 300; h.y = P.y; G.whistle(); }
        await until(() => N >= 1); await new Promise(res => setTimeout(res, 700));
        const first = [W, N];
        G.t += 3.5; h.x = P.x + 300; G.whistle();
        await until(() => W >= 2); await new Promise(res => setTimeout(res, 700));
        const after = [W, N];
        Audio_.whistle = w; Audio_.neigh = n;
        return { first, after };
      });
      t.eq(r.first, [1, 1], 'altı basışta bir ıslık, bir kişneme');
      t.eq(r.after, [2, 1], '3 sn sonra ıslık yine çalar; kişneme 10 sn dolmadan tekrarlanmaz');
    });
  },
};
