'use strict';
/* Masaüstü (Electron) kayıt kuyruğu: desktop/main.js, taklit Electron modülüyle yüklenir (tarayıcı açılmaz).
   Kayıtlar beklemeden yazılır (store:setAsync): okuma en son değeri görür, ara değerler birleşir, eşzamanlı yazım sıraya
   girer, silme bekleyen yazımı bekler, çıkış yazımlar bitene dek ertelenir, yazılamayan dosya oyuna bildirilir */
const path = require('path'), fs = require('fs'), Module = require('module');

module.exports = {
  name: 'Masaüstü kayıt kuyruğu',
  timeout: 60000,
  async run(t) {
    const UD = path.join(__dirname, '..', 'output', 'desktopstore');
    fs.rmSync(UD, { recursive: true, force: true }); fs.mkdirSync(UD, { recursive: true });
    const handlers = {}, appEv = {};
    let quits = 0;
    const electron = {
      app: { setName() {}, getPath: () => UD, isPackaged: false, commandLine: { appendSwitch() {} }, getGPUInfo: () => Promise.resolve({}), getGPUFeatureStatus: () => ({}),
        requestSingleInstanceLock: () => true, on: (ev, f) => { (appEv[ev] = appEv[ev] || []).push(f); }, whenReady: () => new Promise(() => {}), quit: () => { quits++; }, relaunch() {}, exit() {} },
      BrowserWindow: function () {}, Menu: { setApplicationMenu() {} }, shell: {},
      ipcMain: { on: (ch, f) => { handlers[ch] = f; }, handle: (ch, f) => { handlers[ch] = f; } },
    };
    const load = Module._load, warn = console.warn, err = console.error;
    Module._load = function (req) { if (req === 'electron') return electron; if (req === 'steamworks.js') throw new Error('yok'); return load.apply(this, arguments); };
    console.warn = () => {}; console.error = () => {};
    const main = require.resolve('../../desktop/main.js');
    delete require.cache[main];
    try { require(main); } finally { Module._load = load; console.warn = warn; console.error = err; }
    const sync = (ch, ...a) => new Promise((res) => handlers[ch]({ set returnValue(v) { res(v); } }, ...a));
    const sent = [], sender = { isDestroyed: () => false, send: (...a) => sent.push(a) };
    const setAsync = (k, v) => handlers['store:setAsync']({ sender }, k, v);
    const file = (k) => path.join(UD, 'saves', k + '.json');
    const wait = (ms) => new Promise(r => setTimeout(r, ms));

    await t.step('yazım beklenmez, okuma son değeri görür; ara değerler birleşir, önceki sürüm yedekte', async () => {
      for (let i = 1; i <= 20; i++) setAsync('slot1', 'v' + i);
      t.eq(await sync('store:get', 'slot1'), 'v20', 'yazım sürerken okuma');
      await wait(300);
      t.eq(fs.readFileSync(file('slot1'), 'utf8'), 'v20', 'diskte son değer');
      setAsync('slot1', 'v21'); await wait(200);
      t.eq([fs.readFileSync(file('slot1'), 'utf8'), fs.readFileSync(file('slot1') + '.bak', 'utf8')], ['v21', 'v20'], 'yeni dosya ve yedek');
      t.ok(!fs.readdirSync(path.join(UD, 'saves')).some(f => f.endsWith('.tmp')), 'geçici dosya kalmadı');
    });
    await t.step('eşzamanlı yazım sıraya girer, eski eşzamansız yazım üstüne yazmaz; silme ve olmayan anahtar', async () => {
      setAsync('meta', 'a1'); setAsync('meta', 'a2');
      t.eq(await sync('store:set', 'meta', 's3'), true, 'eşzamanlı yazım sonucu');
      await wait(200);
      t.eq(fs.readFileSync(file('meta'), 'utf8'), 's3', 'son yazım kalır');
      setAsync('gone', 'x');
      await sync('store:remove', 'gone'); await wait(100);
      t.ok(!fs.existsSync(file('gone')) && await sync('store:get', 'gone') === null, 'silinen anahtar yok');
      t.eq(await sync('store:get', 'nope'), null, 'olmayan anahtar');
    });
    await t.step('çıkış bekleyen yazımlar bitene dek ertelenir (ikinci çıkış isteği de); yazım hatası oyuna gider', async () => {
      setAsync('slot2', 'x'.repeat(4e6));
      let p1 = false, p2 = false;
      for (const f of appEv['before-quit'] || []) f({ preventDefault() { p1 = true; } });
      for (const f of appEv['before-quit'] || []) f({ preventDefault() { p2 = true; } });
      t.ok(p1 && p2 && quits === 0, 'çıkış ertelendi', { p1, p2, quits });
      await wait(600);
      t.ok(quits === 1 && fs.readFileSync(file('slot2'), 'utf8').length === 4e6, 'yazım bitti, çıkıldı');
      fs.mkdirSync(file('bad'), { recursive: true });   // aynı adda klasör: yazılamaz
      setAsync('bad', 'y'); await wait(200);
      t.ok(sent.some(a => a[0] === 'store:error' && a[1] === 'bad'), 'store:error gönderildi', sent);
    });
  },
};
