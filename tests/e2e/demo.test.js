'use strict';
/* Demo paketi (npm run build:demo): paket kurulur, tarayıcıda hatasız açılır; yalnızca Çiftçi Çocuğu ve oyundaki hikâye var,
   eski hikâyeler ve geliştirici araçları pakette yok; açılış filmi oynar, kayıtlar ayrı tutulur; on dördüncü günün sonunda ya da
   mezar taşı bulununca demo biter, kayıt yeniden yüklenince de biter. Depodaki tam oyun bu testten etkilenmez. */
const path = require('path'), fs = require('fs'), { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..', '..');
module.exports = {
  name: 'Demo paketi',
  timeout: 420000,
  async run(t) {
    const errInit = () => { window.__errs = []; const ce = console.error; console.error = (...a) => { window.__errs.push(String(a[0] && a[0].stack || a[0]).slice(0, 300)); ce(...a); }; };
    const open = (o = {}) => t.page(Object.assign({ path: 'dist-demo/index.html', init: errInit }, o));
    const start = async (p) => {
      await t.sleep(300); await p.keyboard.press('Enter'); await t.sleep(400);
      await p.evaluate(() => { for (let k = 0; k < 8 && document.querySelector('#cr-go'); k++) document.querySelector('#cr-go').click(); });
    };
    const ended = (p) => p.waitForFunction(() => { const e = document.getElementById('demo-end'); return e && G.state === 'demo'; }, null, { timeout: 20000 });

    await t.step('paket kurulur: eski hikâyeler, geliştirici aracı ve okunabilir kaynak yok', async () => {
      execFileSync(process.execPath, [path.join(ROOT, 'tools', 'build-demo.js')], { cwd: ROOT, stdio: 'pipe' });
      const D = path.join(ROOT, 'dist-demo'), html = fs.readFileSync(path.join(D, 'index.html'), 'utf8');
      t.ok(fs.existsSync(path.join(ROOT, 'dist-demo.zip')), 'zip hazır');
      const js = fs.readdirSync(path.join(D, 'js')).filter(f => f.endsWith('.js')), used = [...html.matchAll(/<script src="js\/([^"]+)"/g)].map(m => m[1]);
      t.eq(js.filter(f => !used.includes(f)), [], 'yalnızca oyunun yüklediği betikler'); t.eq(used.filter(f => !js.includes(f)), [], 'yüklenen her betik pakette');
      t.ok(!/debug\.js/.test(html) && /demo\/demo\.js[\s\S]*js\/main\.js/.test(html), 'index.html betikleri');
      const all = ['js', 'lang', 'demo'].flatMap(d => fs.readdirSync(path.join(D, d)).map(f => fs.readFileSync(path.join(D, d, f), 'utf8'))).join('\n');
      for (const w of ['GRETA_LOOK', 'Greta', 'Hollis Crane', 'Dunham', 'Ezra', 'PIN_HASH']) t.ok(!all.includes(w), 'pakette eski hikâyelerden ya da geliştirici aracından iz yok');
      t.ok(!/\/\*|\n {2}/.test(fs.readFileSync(path.join(D, 'js', 'tale.js'), 'utf8').slice(0, 4000)), 'kod küçültülmüş');
      const VO = path.join(D, 'audio', 'vo'), man = JSON.parse(fs.readFileSync(path.join(VO, 'manifest.json'), 'utf8'));
      for (const l of Object.keys(man)) t.eq([...new Set(fs.readdirSync(path.join(VO, l)).map(f => f.replace(/\.(ogg|mp3)$/, '')))].sort(), man[l].slice().sort(), l + ' kayıtları manifestle aynı');
      t.ok(man.tr && man.tr.length > 0 && !fs.existsSync(path.join(VO, 'lines.json')) && fs.existsSync(path.join(VO, 'KAYNAKLAR.md')), 'yalnızca oyundaki hikâyenin seslendirmesi');
      t.ok(fs.existsSync(path.join(ROOT, 'js', 'debug.js')), 'depodaki tam oyun yerinde');
    });

    await t.step('ana menü: DEMO işareti, yalnızca Çiftçi Çocuğu', async () => {
      const p = await open();
      const r = await p.evaluate(() => ({ bgs: BACKGROUNDS.map(b => b.id), dbg: typeof Debug, ver: document.querySelector('.mm-ver').textContent, tag: document.getElementById('demo-tag').textContent, errs: window.__errs }));
      t.eq(r.bgs, ['farm'], 'geçmiş'); t.eq(r.dbg, 'undefined', 'geliştirici aracı yok');
      t.ok(/DEMO/.test(r.ver) && /Çiftçi Çocuğu/.test(r.tag) && /on dört gün/.test(r.tag), 'menüde demo işareti', r);
      await p.evaluate(() => { I18N.setLang('en'); UI.showMainMenu(); });
      t.ok(/Farm Kid/.test(await p.evaluate(() => document.getElementById('demo-tag').textContent)), 'İngilizce demo işareti');
      t.eq(r.errs, [], 'konsol hatası yok');
    });

    await t.step('yeni oyun: hikâye başlar, kayıtlar ayrı; gün sınırında biter, kayıt yüklenince de biter', async () => {
      const p = await open({ story: true });
      await start(p);
      await p.waitForFunction(() => G.state === 'play', null, { timeout: 150000 });
      const r = await p.evaluate(() => { UI.closeAll(); G.saveGame(true); return { bg: G.background, tale: !!G.tale, keys: Object.keys(localStorage), errs: window.__errs, days: DEMO.days }; });
      t.eq(r.bg, 'farm', 'geçmiş'); t.ok(r.tale, 'hikâye açık'); t.eq(r.days, 14, 'sınır on dört gün');
      t.ok(r.keys.length > 0 && r.keys.every(k => k.startsWith('demo_')), 'bütün kayıt anahtarları demo_ ile başlar', r.keys);
      await p.evaluate(() => { G.clock = 13.5 * 1440; }); await t.sleep(600);
      t.ok(await p.evaluate(() => !document.getElementById('demo-end')), 'on dördüncü gün oynanır');
      await p.evaluate(() => { G.clock = 14 * 1440 + 5; });
      await ended(p);
      t.ok(/DEMO SONU/.test(await p.evaluate(() => document.getElementById('demo-end').textContent)), 'demo sonu ekranı');
      await t.sleep(500); await p.keyboard.press('Enter');   // klavye ve oyun koluyla da çıkılır
      await p.waitForFunction(() => G.state === 'menu' && !document.getElementById('demo-end'), null, { timeout: 10000 });
      await p.click('.mm-item[data-id="cont"]');
      await ended(p);
      t.eq(await p.evaluate(() => window.__errs), [], 'konsol hatası yok');
    });
  },
};
