'use strict';
/* Film yönetmeni ve hikâyenin açılışı (js/film.js, js/film3d.js, js/story_film.js): film gölgelendiricileri derlenir,
   hikâyeli yeni oyun açılışla başlar (şeritler, gizli göstergeler), konuşma yankısızdır, sonunda kamera oyunun kamerasıyla
   örtüşür ve oyun kaldığı yerden sürer; basılı tutunca kararıp geçilir; hikâyesiz başlangıçta kısa varış oynar */
module.exports = {
  name: 'Film',
  timeout: 480000,
  async run(t) {
    const init = () => { window.__d3Soft = true; window.__filmTier = 0; try { localStorage.setItem('frontiersend_settings_v1', JSON.stringify({ lang: 'tr', gfx: 2 })); } catch (e) {} };
    const start = async (o) => {
      const p = await t.page(Object.assign({ cine: true, viewport: { width: 480, height: 270 }, init }, o));
      await p.evaluate((story) => { G.newGame({ name: 'Ada Miller', look: { ...randomLook('f', new RNG(4)), hat: 'cowboy' }, bg: 'farm', difficulty: 'normal', pace: 'normal', story, slot: 1 }); }, !!o.story);
      await p.waitForFunction(() => Film.cur && Film.cur.phase === 'play', null, { timeout: 90000 });
      return p;
    };
    const p = await start({ story: true });
    await t.step('hikâyeli yeni oyun açılış filmiyle başlar', async () => {
      const r = await p.evaluate(() => ({ id: Film.cur.id, dur: Film.cur.total, bars: document.getElementById('film').className, hud: getComputedStyle(document.getElementById('hud')).opacity, body: document.body.classList.contains('film'), ents: G.ents.length, P: [G.player.x, G.player.y], st: G.state, lines: Film.cur.lines.length }));
      t.eq(r.id, 'acilis', 'sahne'); t.ok(r.dur > 100 && r.dur < 160, 'süre', r.dur); t.ok(/bars/.test(r.bars) && r.body, 'şeritler', r);
      t.eq(r.P, [22902, 21722], 'oyuncu çiftlikteki çitin yanında'); t.ok(r.st !== 'play', 'oyun beklemede'); t.ok(r.lines > 25, 'konuşmalar', r.lines);
    });
    await t.step('açılışta süreklilik: çekimin içinde kimse kaybolmaz, belirmez ya da sıçramaz; konuşan ya kadrajdadır ya adı yazar', async () => {
      const r = await p.evaluate(() => {
        const S = Film.make('acilis', {}), bad = [], dt = 1 / 15; let end = 0, said = 0;
        for (let i = 0; i < S.shots.length; i++) {
          const c = S.shots[i], was = new Map(); S.si = i; if (Math.abs(c.t0 - end) > 1e-6) bad.push(['çekimler ardışık değil', i]); end = c.t0 + c.d;
          for (let u = 0; u < c.d; u += dt) {
            S.t = c.t0 + u; S.u = u; for (const e of S.ents) e.update(dt);
            for (const e of S.ents) { const a = was.get(e), q = { h: !!e.hide, x: e.x, y: e.y, g: e.ang }; was.set(e, q); if (!a) continue; if (a.h !== q.h) bad.push([q.h ? 'kayboldu' : 'belirdi', i, u.toFixed(2), e.name || e.kind]); else if (!q.h && Math.hypot(a.x - q.x, a.y - q.y) > 3) bad.push(['sıçradı', i, u.toFixed(2), e.name || e.kind]); else if (!q.h && Math.abs(Math.atan2(Math.sin(a.g - q.g), Math.cos(a.g - q.g))) > 0.2) bad.push(['birden döndü', i, u.toFixed(2), e.name || e.kind]); }
          }
          for (const l of c.say || []) { said++; if (l.t < c.t0 - 1e-6 || l.t > end) bad.push(['söz çekimin dışında', i, l.text]); if (l.who && !(c.block && c.block[l.who]) && !l.name) bad.push(['konuşan belirsiz', i, l.text]); }
          if (c.block && !Object.keys(c.block).length) bad.push(['boş çekim', i]);
        }
        const L = S.lines.slice().sort((a, b) => a.t - b.t); for (let i = 1; i < L.length; i++) if (L[i].t < L[i - 1].t + L[i - 1].vd - 0.01) bad.push(['sözler üst üste', L[i].text]);
        for (const u of S.undo.reverse()) u();
        return { bad, said, kid: ['C', 'C2'].every(k => { const a = S.actors.find(a => a.key === k); return a.H.look.kid === 1 && a.scale < 0.7; }), who: [...new Set(S.lines.map(l => l.who))].length };
      });
      t.eq(r.bad, [], 'süreklilik'); t.ok(r.said > 25 && r.who >= 6, 'karşılıklı konuşma', r); t.ok(r.kid, 'çocuk kendi modeliyle: küçültülmüş yetişkin değil');
    });
    await t.step('açılışın bütün Türkçe sözlerinin kaydı var', async () => {
      const r = await p.evaluate(async () => { const M = await (await fetch('audio/vo/manifest.json')).json(); return Film.cur.lines.filter(l => !M.tr.includes(Audio_.voiceKey(l.text))).map(l => l.text); });
      t.eq(r, [], 'kaydı olmayan söz');
    });
    await t.step('bütün kalite kademelerinin gölgelendiricileri derlenir', async () => {
      const r = await p.evaluate(() => { const F = D3.film, k = F.tier, out = []; for (const q of [1, 2, 0]) { F.tier = q; try { F.compile(); out.push('tamam'); } catch (e) { out.push(e.message); } } F.tier = k; F.compile(); return out; });
      t.eq(r, ['tamam', 'tamam', 'tamam'], 'derleme');
    });
    await t.step('görüntü boş değil, konuşma yankısız, oyuncular çizilir', async () => {
      const r = await p.evaluate(async () => {
        const said = []; const v0 = Audio_.voice; Audio_.voice = function (x, l, o) { said.push([x, o.rev]); return v0.call(this, x, l, o); };
        const lum = () => { const c = document.querySelector('.fm-a'), g = c.getContext('2d'), d = g.getImageData(0, 0, c.width, c.height).data; let s = 0, q = 0, n = 0; for (let i = 0; i < d.length; i += 164) { const l = d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11; s += l; q += l * l; n++; } return [s / n, Math.sqrt(q / n - (s / n) ** 2)]; };
        // oyunun telefon tonu (js/view3d.js gradeOf) filmin son geçişine sızmaz
        const R = D3.renderer, FX = R.pFxaa; R.gl.useProgram(FX.p); R.gl.uniform4f(FX.U.uTone, 0.5, 0.5, 0.5, 1);
        Film.seek(5.0, 0.2); const ton = R.gl.getUniform(FX.p, FX.U.uTone)[3]; const a = lum(); await new Promise(r => { const f = () => (said.length || Film.cur.t > 9 ? r() : setTimeout(f, 100)); f(); });
        Film.seek(Film.cur.shots.find(c => c.place === 1).t0 + 6, 0.25); const b = lum(); Audio_.voice = v0; return { a, b, said, ton, dr: D3.renderer.stats.draws };
      });
      t.ok(r.a[1] > 6 && r.b[1] > 12 && r.b[0] > 30, 'iki planda da görüntü var', r); t.eq(r.said[0], ['Bu topraklar kimseye söz vermez.', 0], 'anlatıcı yankısız konuşur'); t.eq(r.ton, 0, 'oyunun tonu filme uygulanmaz');
    });
    await t.step('sonunda kamera oyunun kamerasıyla örtüşür, oyun başlar, durum geri gelir', async () => {
      const r = await p.evaluate(async () => {
        const S = Film.cur; Film.seek(S.total - 0.02, 0.25); const F = D3.film, pj = (x, y, h) => { const m = F.VP, q = [x - F.eye[0], h - F.eye[1], y - F.eye[2]], w = m[3] * q[0] + m[7] * q[1] + m[11] * q[2] + m[15]; return [(m[0] * q[0] + m[4] * q[1] + m[8] * q[2] + m[12]) / w, (m[1] * q[0] + m[5] * q[1] + m[9] * q[2] + m[13]) / w * S.band]; };
        const P = G.player, pts = [[P.x, P.y, 0], [P.x + 60, P.y + 20, 0], [P.x - 40, P.y - 50, 0]], film = pts.map(q => pj(q[0], q[1], S.z(q[0], q[1])));
        await new Promise(r => { const f = () => (Film.cur ? setTimeout(f, 50) : r()); f(); });
        await new Promise(r => { const f = () => (G.state === 'play' && D3.state.frames > 0 && D3.state.cam.ok ? r() : setTimeout(f, 50)); f(); }); await new Promise(r => setTimeout(r, 1500));
        const game = pts.map(q => { const w = D3.w2s(q[0], q[1], G.world.groundZ(q[0], q[1])); return [w[0] / G.vw * 2 - 1, 1 - w[1] / G.vh * 2]; });
        return { film, game, st: G.state, cine: G.cine, me: G.ents.some(e => e.quest === 'film'), horse: G.horse && [Math.round(G.horse.x), Math.round(G.horse.y)], cls: document.body.className, w: G.weather.type, h: G.hour };
      });
      t.eq(r.st, 'play', 'oyun başladı'); t.ok(!r.cine && !r.me && !/\bfilm\b/.test(r.cls), 'film temizlendi', r);
      for (let i = 0; i < 3; i++) t.ok(Math.hypot(r.film[i][0] - r.game[i][0], r.film[i][1] - r.game[i][1]) < 0.12, 'aynı nokta aynı yerde: geçiş sıçramasız', r);
      t.ok(r.horse && Math.hypot(r.horse[0] - 22912, r.horse[1] - 21694) < 40, 'kısrak çitin yanında', r.horse);
    });
    await t.step('hikâye sahneleri (mezar taşı, ateşin başı, kış sabahı) oyunun kamerasına sıçramadan döner, geride iz bırakmaz', async () => {
      const r = await p.evaluate(async () => {
        const wait = (f, n = 400) => new Promise(r => { let k = 0; const q = () => (f() || ++k > n ? r() : setTimeout(q, 50)); q(); }), out = {}, P = G.player, T = G.tale, s = G.taleStone();
        G.settings.taleVoice = false; UI.closeAll();
        for (const [id, o, x, y] of [['tas', {}, s[0] - 30, s[1] + 26], ['ates', { at: [20212, 41470] }, 20180, 41500], ['sonkis', { at: [20212, 41470] }, 20240, 41500]]) {
          G.state = 'play'; P.x = x; P.y = y; await new Promise(r => setTimeout(r, 1200));
          const n0 = G.ents.length; let err = null; const pr = Film.play(id, o).catch(e => { err = e.message; }); await wait(() => Film.cur && Film.cur.phase === 'play'); const S = Film.cur; if (!S) { out[id] = { err: err || 'başlamadı' }; continue; }
          S.auto = [/Kiminle/, /yok\)/, /taşıyacağım/]; Film.seek(400, 0.25); for (let k = 0; k < 4 && S.dg; k++) Film.seek(400 + k * 200, 0.25);
          const F = D3.film, pj = (x, y, h) => { const m = F.VP, q = [x - F.eye[0], h - F.eye[1], y - F.eye[2]], w = m[3] * q[0] + m[7] * q[1] + m[11] * q[2] + m[15]; return [(m[0] * q[0] + m[4] * q[1] + m[8] * q[2] + m[12]) / w, (m[1] * q[0] + m[5] * q[1] + m[9] * q[2] + m[13]) / w]; };
          Film.seek(S.total - 0.02, 0.25); const pts = [[P.x, P.y], [P.x + 60, P.y + 20], [P.x - 40, P.y - 50]], film = pts.map(q => pj(q[0], q[1], S.z(q[0], q[1])));
          await wait(() => !Film.cur, 600); await pr; await wait(() => G.state === 'play' && D3.state.cam.ok); await new Promise(r => setTimeout(r, 900));
          const game = pts.map(q => { const w = D3.w2s(q[0], q[1], G.world.groundZ(q[0], q[1])); return [w[0] / G.vw * 2 - 1, 1 - w[1] / G.vh * 2]; });
          out[id] = { err, st: G.state, cine: !!G.cine, body: /\bfilm\b/.test(document.body.className), gap: Math.max(...film.map((q, i) => Math.hypot(q[0] - game[i][0], q[1] - game[i][1]))), left: G.ents.filter(e => e.quest === 'film').length };
          UI.closeAll();
        }
        return out;
      });
      for (const id of ['tas', 'ates', 'sonkis']) { t.ok(r[id] && !r[id].err && r[id].st === 'play' && !r[id].cine && !r[id].body && !r[id].left, id + ': oyun kaldığı yerden sürer', r[id]); t.ok(r[id].gap < 0.15, id + ': geçiş sıçramasız', r[id]); }
    });
    await t.step('film oynarken uygulama arka plana atılırsa kayıt bozulmaz: kamp, canlılar ve saat filmden önceki hâliyle durur', async () => {
      const r = await p.evaluate(async () => {
        const wait = (f, n = 400) => new Promise(r => { let k = 0; const q = () => (f() || ++k > n ? r() : setTimeout(q, 50)); q(); }), rd = () => JSON.parse(Platform.get(slotKey(G.slot, 'auto'))), P = G.player, s = G.taleStone();
        UI.closeAll(); P.x = s[0] - 30; P.y = s[1] + 26; G.clock = Math.floor(G.clock / 1440) * 1440 + 14 * 60; G.camp = new Camp(P.x + 60, P.y); G.addEnt(G.camp); G.addEnt(new Crate(P.x + 30, P.y, Object.keys(GOODS)[0])); P.lantern = false;
        const pr = Film.play('tas').catch(() => {}); await wait(() => Film.cur && Film.cur.phase === 'play'); const mid = { camp: !!G.camp, n: G.ents.length }; Film.seek(3, 0.25);
        const t0 = rd().savedAt; window.dispatchEvent(new Event('pagehide')); await new Promise(r => setTimeout(r, 100)); const a = rd(), out = { mid, same: a.savedAt === t0, camp: !!(a.camps && a.camps.own), crate: a.world.ents.some(e => e.k === 'crate') || (a.biz.ground || []).length > 0, h: Math.floor(a.clock / 60) % 24 };
        Film.seek(400, 0.25); await wait(() => !Film.cur, 600); await pr; await new Promise(r => setTimeout(r, 500)); const b = rd(); return Object.assign(out, { later: b.savedAt > t0, camp2: !!(b.camps && b.camps.own), due: !!G._saveDue });
      });
      t.ok(!r.mid.camp, 'film sırasında dünya geçici olarak boş', r); t.ok(r.same && r.camp && r.crate && r.h === 14, 'arka plan kaydı filmden önceki hâl', r); t.ok(r.later && r.camp2 && !r.due, 'ertelenen kayıt film bitince alınır', r);
    });
    await t.step('hikâyesiz başlangıçta kısa varış oynar, basılı tutunca kararıp geçilir', async () => {
      const q = await start({ story: false }); const a = await q.evaluate(() => [Film.cur.id, Film.cur.total]);
      t.eq(a[0], 'varis', 'sahne'); t.ok(a[1] < 14, 'kısa', a);
      await q.keyboard.down('Enter'); const b = await q.waitForFunction(() => Film.cur && Film.cur.skipK > 0.2, null, { timeout: 30000 }).then(() => true, () => false);
      await q.waitForFunction(() => !Film.cur && G.state === 'play', null, { timeout: 60000 }); await q.keyboard.up('Enter'); t.ok(b, 'geçerken önce kararır');
      const c = await q.evaluate(() => [Math.round(G.player.x), Math.round(G.player.y)]); t.ok(Math.hypot(c[0] - 25611, c[1] - 19786) < 60, 'Harlow meydanında', c);
    });
  },
};
