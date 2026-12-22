'use strict';
module.exports = {
  name: 'Mobil ses ayarları ve kayıtlı müzik',
  async run(t) {
    const p = await t.page({ touch: true, viewport: { width: 667, height: 375 } });
    const open = () => p.evaluate(() => { G.settings.fullscreen = false; UI.openSettings(1); });
    const row = k => p.locator('.st-row[data-k="' + k + '"]');
    const levels = () => p.evaluate(() => {
      const a = Audio_;
      return [a.master, a.rec, a.sfx, a.amb, a.revSends.sfx, a.revSends.amb].map(n => Math.round(n.gain.value * 100));
    });
    await open();
    await t.step('Dört kanala dokun, müziği artır, efekti azalt', async () => {
      for (const key of ['master', 'music', 'sfx', 'amb']) await row(key).locator('input[type=range]').tap();
      t.eq(await levels(), [50, 50, 50, 50, 50, 50], 'kanal ve yankı seviyeleri');
      await row('music').locator('.st-step').last().tap();
      await row('sfx').locator('.st-step').first().tap();
      t.eq(await levels(), [50, 55, 45, 50, 45, 50], 'bağımsız beş puanlık adımlar');
    });
    await t.step('Parmağı kaldırmadan sesi kes ve sayfa yenilenince değerleri koru', async () => {
      const r = await row('master').locator('input').boundingBox();
      const cdp = await p.context().newCDPSession(p);
      const drag = (type, x) => cdp.send('Input.dispatchTouchEvent', {
        type, touchPoints: x == null ? [] : [{ x, y: r.y + r.height / 2, id: 1 }],
      });
      await drag('touchStart', r.x + r.width / 2);
      try {
        await drag('touchMove', r.x + 1);
        await p.waitForFunction(() => Audio_.master.gain.value === 0, null, { timeout: 3000 });
      } finally { await drag('touchEnd'); }
      await p.waitForFunction(() => JSON.parse(localStorage.getItem(SET_KEY))?.master === 0);
      await p.reload();
      await p.waitForFunction(() => typeof G !== 'undefined' && G.state === 'menu');
      await open();
      const values = await p.locator('.st-touch-vol input').evaluateAll(inputs => inputs.map(n => n.valueAsNumber));
      t.eq(values, [0, 55, 45, 50, 85], 'dört kaydırıcı kayıtlı konumunda');
      await row('master').locator('.st-step').last().tap();
      t.eq(await levels(), [5, 55, 45, 50, 45, 50], 'sesi geri aç');
    });
    await t.step('Ses ayarı sabit seviyede doğrudan çalan müziğe de uygulanır', async () => {
      const out = await p.evaluate(() => {
        const a = Object.create(Audio_);
        const el = { volume: 1, muted: false }, fixed = { set volume(v) { throw Error('read only'); } };
        a.tr = { theme: { el, vol: .8 }, piano: { el: fixed, vol: .5 } };
        a.vol = { master: .5, music: 0 }; a.ctx = null;
        a.applyVolumes();
        const muted = [el.volume, el.muted, fixed.muted];
        a.vol.music = .5; a.applyVolumes();
        return [muted, [el.volume, el.muted, fixed.muted]];
      });
      t.eq(out, [[0, true, true], [.2, false, false]], 'müzik kapanır ve ana sesle geri açılır');
    });
  }
};
