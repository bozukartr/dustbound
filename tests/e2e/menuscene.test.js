'use strict';
/* Ana menü sahnesi (js/menu-scene.js, menu-life.js, inklive.js): oyunun dünyasından elle çizilmiş resim ve günün akışı, önünde son
   oynanan kişi ve atı (canlı), yol tabelası */
module.exports = {
  name: 'Ana menü: resim, kişi, tabela', timeout: 170000,
  async run(t) {
    const media = [], p = await t.page({ before: async page => { page.on('request', q => { if (/\.(mp4|webm)/i.test(q.url())) media.push(q.url()); }); } });
    const drawn = (n = 1) => p.waitForFunction((n) => UI.scene.person_ && UI.scene.person_.ready && UI.scene.shots >= n, n, { timeout: 30000 });
    const FACE = { look: { sex: 'f', skin: '#e8c4a2', hair: '#8a3f1c', hairStyle: 9, beard: 0, hat: 'gambler', hatCol: '#4a3a30', coat: '#4a6a78', outfit: 'duster', coatLen: 1, shirt: '#e6dcc4', pants: '#4a4038', eyes: '#4a6a4a', tie: 0 }, horse: { col: '#d8c8a8', mane: '#f0e6d0' } };
    const flat = () => p.waitForFunction(() => UI.scene.w && !UI.scene.bs, null, { timeout: 15000 });   // tabela karelere yayılarak çizilir
    const life = (o) => p.evaluate((o) => { G._si = G._si || G.saveInfo; G.saveInfo = () => (o ? Object.assign({ slot: 9, kind: 'auto', name: 'Clara Quinn', age: 24, money: 300, place: 'Harlow', year: 1893, playtime: 60, biz: 1 }, o) : null); UI.showMainMenu(); }, o).then(flat);
    // kişinin çizimi: ortalama renk ve dolu nokta sayısı
    const who = () => p.evaluate(() => { const c = UI.scene.snap(), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0, h = 0, b = 0; for (let i = 0; i < d.length; i += 16) if (d[i + 3] > 200) { n++; h = (h * 31 + d[i] * 3 + d[i + 2]) | 0; if (d[i + 2] > d[i] + 14) b++; } return { fill: n / (d.length / 16), h, blue: b / Math.max(1, n) }; });

    await t.step('dört katman resim günün hâliyle yüklenir, video yok; kişi ve atı çizilir', async () => {
      await drawn(); const r = await p.evaluate(async () => { const A = [...document.querySelectorAll('#mm-scene img')], L = A.filter(i => i.src); await Promise.all(L.map(i => i.decode())); return { n: [A.length, new Set(L.map(i => i.parentNode.className)).size, L.length < A.length], ok: L.every(i => i.naturalWidth >= 1600), v: !!document.querySelector('#mainmenu video'), mix: [...document.querySelectorAll('#mainmenu, #mainmenu *, #loading *')].filter(n => getComputedStyle(n).mixBlendMode !== 'normal').length }; });
      t.eq([r.n, r.ok, r.v, r.mix, media.length], [[16, 4, true], true, false, 0, 0], 'katmanlar'); const w = await who(); t.ok(w.fill > 0.14 && w.fill < 0.6, 'kişi ve at', w);
    });

    await t.step('kayıt yoksa Yeni Hayat, varsa Devam Et (adı ve yeri); resimdeki kişi kaydın kişisidir', async () => {
      t.eq(await p.evaluate(() => [...document.querySelectorAll('#mm-items .mm-item')].map(n => n.dataset.id)), ['new', 'online', 'set', 'file', 'guide', 'ctrl', 'about'], 'kayıtsız'); const a = await who();
      await life({ face: FACE }); await drawn(); const b = await who(); t.ok(a.h !== b.h, 'resim değişti'); t.ok(b.blue > a.blue, 'mavi paltosuyla', { a, b });
      const r = await p.evaluate(() => ({ ids: [...document.querySelectorAll('#mm-items .mm-item')].map(n => n.dataset.id).slice(0, 5), s: document.querySelector('.mm-hero .mm-s').textContent })); t.eq(r, { ids: ['cont', 'new', 'load', 'online', 'set'], s: 'Clara Quinn, Harlow' });
      const g = await p.evaluate((F) => { const o = G.saveFace({ look: F.look, coat: 'coat_vest' }, { look: F.horse }); return [o.look.outfit, o.look.hat, o.horse.col, JSON.stringify(G.saveFace({ look: F.look, coat: null }, { look: F.horse, dead: true }).horse)]; }, FACE); t.eq(g, ['vest', 'gambler', '#d8c8a8', 'null'], 'özet giysiyi de taşır; ölü at yok');
      const e = await p.evaluate((F) => { const o = G.saveFace({ look: F.look, money: 50, weapons: ['cattleman'] }, { look: F.horse }, { clock: 1440 * 3 + 600, bank: 2000, honor: 44.4, props: [], law: { bounty: 0 }, carry: { h: [{ k: 'pelt', id: 'deer_hide', q: 1 }, { k: 'npc', look: { sex: 'f' }, money: 5, name: 'X' }] } }); return [o.w, o.h, o.hr, o.gun, o.bty, JSON.stringify(o.load)]; }, FACE); t.eq(e, [2, 44, 10, 1, 0, '[{"k":"pelt","id":"deer_hide","q":1},{"k":"npc","look":{"sex":"f"}}]'], 'varlık, itibar, saat, silah, yük');
    });
    await t.step('eski sürümün kayıt özetinde görünüş yoksa kayıt dosyasından okunur', async () => {
      const r = await p.evaluate((F) => { const g = Platform.get; Platform.get = (k) => (k === slotKey(9, 'auto') ? JSON.stringify({ v: 1, player: { look: F.look }, horse: { look: F.horse } }) : g.call(Platform, k)); UI.showMainMenu(); Platform.get = g; return [UI.scene.face && UI.scene.face.look.hat, UI.scene.face && UI.scene.face.horse.col]; }, FACE).catch(e => String(e)); await life({}); t.ok(Array.isArray(r), 'okundu', r);
      const q = await p.evaluate((F) => { const g = Platform.get; Platform.get = (k) => (k === slotKey(9, 'auto') ? JSON.stringify({ v: 1, player: { look: F.look }, horse: { look: F.horse } }) : g.call(Platform, k)); UI.scene.setLife({ slot: 9, kind: 'auto' }); Platform.get = g; return [UI.scene.face.look.hat, UI.scene.face.horse.col]; }, FACE); t.eq(q, ['gambler', '#d8c8a8']);
    });

    await t.step('gün akar: hâller birbirine erir, güneş ve ay yer değiştirir, gece fener yanar; sahne kaydın saatinde açılır', async () => {
      const r = await p.evaluate(async (F) => {
        const M = UI.scene, o = {}, at = (h) => { M.hour = h; M.sky(); const v = {}; for (const i of document.querySelectorAll('#mm-scene .mm-ova img')) if (+i.style.opacity > 0.01) v[i.dataset.d] = +i.style.opacity; const L = M.light(); return { v, sun: document.querySelector('.mm-gunes').style.visibility !== 'hidden', moon: document.querySelector('.mm-ay').style.visibility !== 'hidden', lamp: L.lamp > 0.9 }; };
        o.noon = at(12); o.mid = at(16.8); o.night = at(23); const bad = []; for (let h = 0; h < 24; h += 0.25) { const q = at(h), n = Object.values(q.v); if (!n.includes(1) || n.length > 2 || (!q.sun && !q.moon)) bad.push([h, q]); } o.bad = bad.slice(0, 3);
        const h0 = M.hour = 12; for (let i = 0; i < 20; i++) M.update(0.1); o.flow = M.hour > h0; M.setLife({ slot: 9, kind: 'auto', age: 30, face: Object.assign({ w: 1, h: 0, hr: 22.3 }, F) }); M.open(); o.open = M.hour; return o;
      }, FACE);
      t.eq(r.noon, { v: { gunduz: 1 }, sun: true, moon: false, lamp: false }, 'öğle'); t.eq([Object.keys(r.mid.v), r.mid.v.gunduz], [['gunduz', 'aksam'], 1], 'ikindi'); t.eq(r.night, { v: { gece: 1 }, sun: false, moon: true, lamp: true }, 'gece'); t.eq(r.bad, [], 'her saatte resim ve gök cismi'); t.ok(r.flow, 'saat ilerler'); t.eq(r.open, 22.3, 'kaydın saati');
    });
    await t.step('kişi canlıdır: ayakları yerinde durur, sigarasını çıkarır, yakar, içer, atar; at başını eğip yeri koklar', async () => {
      const r = await p.evaluate(() => {
        const L = new MenuLife.Life({ look: MenuScene.BLANK, horse: { col: '#8a5a34' }, w: 1, h: 0 }, 30); while (!L.step()); const M = D3.M4, o = { foot: 0, jump: 0, nan: 0, cig: [], lit: 0 }, foot = () => [9, 11].map(i => M.xform(L.B.subarray(i * 16, i * 16 + 16), [0.25, 0, i === 9 ? -1.8 : 1.8])), hand = () => M.xform(L.B.subarray(112, 128), [0.6, 9.25, 4.55]); L.frame(0); const f0 = foot(); let h0 = hand(), hi = 0, lo = 99; o.acts = new Set(); o.pet = 99;
        for (let t = 0.05; t < MenuLife.LOOP * 2; t += 0.05) { const f = L.frame(t), g = foot(), h = hand(); if (L.act.n) o.acts.add(L.act.n); if (L.act.n === 'pet' && L.act.u > 3 && L.act.u < 7) o.pet = Math.min(o.pet, Math.hypot(...M.xform(L.HB.subarray(48, 64), [19.4, 28.2, -1.6]).map((v, k) => v - h[k]))); if (!['scuff', 'pet'].includes(L.act.n)) g.forEach((q, i) => { o.foot = Math.max(o.foot, Math.hypot(...q.map((v, k) => v - f0[i][k]))); }); o.jump = Math.max(o.jump, Math.hypot(...h.map((v, k) => v - h0[k]))); h0 = h; for (const p of f.parts) if (!isFinite(p.bones[0] + p.bones[12] + p.bones[13])) o.nan++; if (f.parts.includes(L.cig) || f.parts.includes(L.cig0)) o.cig.push(t); if (f.parts.includes(L.match)) o.lit++; hi = Math.max(hi, M.xform(L.HB.subarray(48, 64), [17, 30, 0])[1]); lo = Math.min(lo, M.xform(L.HB.subarray(48, 64), [17, 30, 0])[1]); }
        o.from = o.cig[0] - MenuLife.SMOKE[0]; o.n = o.cig.length; o.nod = hi - lo; o.n = o.n | 0; delete o.cig; o.acts = [...o.acts]; o.cold = MenuLife.plan({ w: 1 }, 0, 23).map(q => q[0]); o.hot = MenuLife.plan({ w: 1 }, 0, 13).map(q => q[0]); o.room = []; for (const hr of [1, 7, 13, 18, 22]) for (let n = 0; n < 40; n++) { const P = MenuLife.plan({ w: n % 4 }, n, hr).sort((a, b) => a[1] - b[1]); for (let i = 0; i < P.length; i++) if (P[i][1] + P[i][2] > (i + 1 < P.length ? P[i + 1][1] : MenuLife.LOOP + 5)) o.room.push([hr, n, P[i][0]]); } return o;
      });
      t.ok(r.foot < 0.35, 'ayaklar yerinde', r); t.ok(r.jump < 2.2, 'el sıçramaz', r); t.eq(r.nan, 0, 'bozuk kemik yok'); t.ok(r.from > 1.5 && r.from < 2.5 && r.n > 900 && r.lit > 100, 'önce cebine uzanır, sonra sigara ve kibrit', r); t.ok(r.nod > 14, 'at başını yere eğer', r);
      t.ok(r.acts.length >= 7 && r.pet < 2.4, 'atını sever, turlarda başka işler', r); t.ok(r.cold.includes('warm') && !r.cold.includes('brow') && r.hot.includes('brow') && !r.hot.includes('warm'), 'soğukta ellerini ovar, sıcakta alnını siler', r); t.eq(r.room, [], 'işler birbirine binmez');
    });
    await t.step('atını sever: kol, ön kol ve el insan eklemlerinin sınırındadır (ön kol ters dönmez), avuç çenesinin altına bakar, hiçbir şeyin içinden geçmez', async () => {
      const r = await p.evaluate(() => {
        UI.scene.update = () => {}; const M = D3.M4, un = (v) => { const l = Math.hypot(...v) || 1; return v.map(q => q / l); }, sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], o = {};
        const L = new MenuLife.Life({ look: MenuScene.BLANK, horse: { col: '#8a5a34' }, w: 1, h: 0, load: [{ k: 'animal', type: 'deer', male: true }] }, 30); while (!L.step());
        for (const [n, [a, d], arm, s, h0, h1] of [['pet', MenuLife.PET, 6, 1, 2.75, 9.1]]) {
          const q = o[n] = { wrist: 0, palm: 0, elbow: [180, 0], drop: 9, body: 9, face: 9, touch: 0, twist: 0, jump: 0, foot: 0, air: 0, back: 9 }; let ph = null, f0 = null;
          for (let u = 0; u < d; u += 1 / 30) {
            L.frame(a + u); const B = L.B, b = (i) => B.subarray(i * 16, i * 16 + 16), W = b(2), I = M.invert(W), sh = M.xform(W, [-0.1, 16.9, 4.1 * s]), el = M.xform(b(arm + 1), D3.HUMAN_SK.piv[arm + 1]), hb = L.open ? L.palm.bones.subarray(0, 16) : b(arm + 1), wr = M.xform(b(arm + 1), [0.55, 10.25, 4.55 * s]), hd = M.xform(hb, [0.58, 9.4, 4.55 * s]), fore = un(sub(wr, el)), up = un(sub(el, sh));
            const deg = (c) => Math.acos(Math.max(-1, Math.min(1, c))) * 57.3; q.wrist = Math.max(q.wrist, deg(dot(un([-hb[4], -hb[5], -hb[6]]), fore)));
            // ön kol ve el göğsün içinde mi (elips, 1: yüzey); kol geriye en çok ne kadar gider
            for (const k of [0.35, 0.6, 0.85, 1.15]) { const c = M.xform(I, el.map((v, i) => v + (wr[i] - v) * k)); if (c[1] > 9.5 && c[1] < 17) q.body = Math.min(q.body, Math.hypot(c[0] / 2.1, c[2] / 3.2)); } if (ph) q.jump = Math.max(q.jump, Math.hypot(...sub(hd, ph))); ph = hd;
            const f = [9, 11].map(i => M.xform(b(i), [0.25, 0, i === 9 ? -1.8 : 1.8])); if (u > 1.5 && u < d - 1.6) { if (!f0) f0 = f; f.forEach((v, i) => { q.foot = Math.max(q.foot, Math.hypot(...sub(v, f0[i]))); }); } f.forEach(v => { q.air = Math.max(q.air, v[1]); });
            if (u > h0 && u < h1) {
              const e = 180 - deg(dot(up, fore)); q.elbow = [Math.min(q.elbow[0], e), Math.max(q.elbow[1], e)]; q.drop = Math.min(q.drop, (sh[1] + wr[1]) / 2 - el[1]); q.back = Math.min(q.back, dot(un(sub(hd, sh)), un([W[0], W[1], W[2]])));
              const H = L.HB.subarray(48, 64), N = un([0, 1, 2].map(i => -0.651 * H[i] - 0.759 * H[4 + i])), c = M.xform(M.invert(H), hd), pal = [-hb[8], -hb[9], -hb[10]], b2 = -0.651 * (c[0] - 16) - 0.759 * (c[1] - 31.1);   // b2: çenenin altına uzaklık
              q.palm = Math.max(q.palm, deg(dot(un(pal), N.map(v => -v)))); q.face = Math.min(q.face, b2); q.touch = Math.max(q.touch, b2);
              // ön kolun burulması: 0 başparmak omza bakar, 90 avuç aşağı ya da yukarı; insan kolu 80-90'dan öteye dönmez
              const bi = un(up.map((v, i) => -v + fore[i] * dot(up, fore))), cr = [fore[1] * bi[2] - fore[2] * bi[1], fore[2] * bi[0] - fore[0] * bi[2], fore[0] * bi[1] - fore[1] * bi[0]], m = dot(cr, [W[8], W[9], W[10]]) * s > 0 ? cr.map(v => -v) : cr; q.twist = Math.max(q.twist, Math.abs(Math.atan2(-dot(pal, bi), dot(pal, m))) * 57.3);
            }
          }
          for (const k in q) q[k] = Array.isArray(q[k]) ? q[k].map(v => Math.round(v)) : +q[k].toFixed(2);
        }
        delete UI.scene.update; return o;
      });
      const a = r.pet; t.ok(a.wrist < 60, 'bilek en çok 60 derece kırılır', a); t.ok(a.palm < 20, 'avuç atın çenesine bakar', a); t.ok(a.twist < 70, 'ön kol ters dönmez', a); t.ok(a.elbow[0] > 75 && a.elbow[1] < 165, 'dirsek ne katlanır ne kilitlenir', a); t.ok(a.drop > 0.3 && a.back > 0.5, 'dirsek aşağıda, kol gövdenin önünde', a);
      t.ok(a.body > 0.95, 'kol gövdenin içinden geçmez', a); t.ok(a.face > 1.6 && a.touch < 3.6, 'el çenenin içine girmez, çeneden uzaklaşmaz', a); t.ok(a.jump < 0.75, 'el sıçramaz', a); t.ok(a.foot < 0.35 && a.air > 0.6 && a.air < 1.6, 'adımını kaldırıp atar, sonra ayakları yerinde', a);
    });
    await t.step('sigara: cebinden elinde çıkar, göğsüne girmez, parmaklarında durur; kibritin alevi tam ucundadır, sigara ancak o zaman yanar', async () => {
      const r = await p.evaluate(() => {
        UI.scene.update = () => {}; const M = D3.M4, dist = (a, b) => Math.hypot(...a.map((v, i) => v - b[i])), o = {};
        for (const w of [1, 3]) {
          const L = new MenuLife.Life({ look: MenuScene.BLANK, horse: { col: '#8a5a34' }, w, h: 0 }, 30), q = o[w] = { chest: 9, grip: 0, fire: 0, early: 0, lit: 99, dark: 0, body: 9, jump: 0 }; while (!L.step()); let ph = null;
          for (let u = 0; u < MenuLife.SMOKE[1]; u += 1 / 30) {
            const f = L.frame(MenuLife.SMOKE[0] + u), B = L.B, I = M.invert(B.subarray(32, 48)), c = f.parts.includes(L.cig) ? L.cig : f.parts.includes(L.cig0) ? L.cig0 : null, hd = M.xform(B.subarray(112, 128), [1.25, 8.9, 4.2]), in2 = (v, a, b) => { const k = M.xform(I, v); return k[1] > 9.5 && k[1] < 17 ? Math.hypot(k[0] / a, k[2] / b) : 9; };
            for (const k of [[0.25, 11.5, 4.5], [0.5, 10.2, 4.55], [0.6, 9.2, 4.55]]) q.body = Math.min(q.body, in2(M.xform(B.subarray(112, 128), k), 2.1, 3.2)); if (ph && (u < 4.5 || u > 4.85)) q.jump = Math.max(q.jump, dist(ph, hd)); ph = hd;   // kibriti çakışı hızlıdır
            if (c === L.cig) q.lit = Math.min(q.lit, u); if (!c || u > 31.2) continue; const m = c.bones, a = M.xform(m, [0, 0, 0]), e = M.xform(m, [L.cigL, 0, 0]); q.chest = Math.min(q.chest, in2(a, 2.1, 3.2), in2(e, 2.1, 3.2));
            if (u > 2.1 && (u < 3.25 || u > 8.3)) { const d = e.map((v, i) => v - a[i]), l = Math.hypot(...d), k = Math.max(0, Math.min(1, d.reduce((n, v, i) => n + v * (hd[i] - a[i]), 0) / l / l)); q.grip = Math.max(q.grip, dist(hd, a.map((v, i) => v + d[i] * k))); }
            if (u > 5.65 && u < 6.9) q.fire = Math.max(q.fire, L.fire ? dist(L.fire, e) : 99); if (u > 8 && L.fire) q.dark++; if (u < 4.6 && L.fire) q.early++;
          }
          for (const k in q) q[k] = +q[k].toFixed(2);
        }
        delete UI.scene.update; return o;
      });
      for (const w of [1, 3]) { const q = r[w]; t.ok(q.chest > 1 && q.body > 0.95, 'sigara ve kol göğsün dışında', r); t.ok(q.grip < 0.7, 'sigara parmaklarının ucunda', r); t.ok(q.fire < 0.4, 'alev sigaranın ucunda', r); t.ok(q.lit > 5.9 && q.lit < 6.2 && !q.early && !q.dark, 'alev değmeden yanmaz, sonra kibrit söner', r); t.ok(q.jump < 0.9, 'el sıçramaz', r); }
    });
    await t.step('atın yükü, varlık ve itibar resme yansır', async () => {
      const r = await p.evaluate(() => {
        const mk = (F) => { const L = new MenuLife.Life(Object.assign({ look: MenuScene.BLANK, horse: { col: '#8a5a34' }, w: 1, h: 0 }, F), 30); while (!L.step()); L.frame(2); return L; }, D = [{ k: 'animal', type: 'deer', male: true }, { k: 'animal', type: 'rabbit' }, { k: 'pelt', id: 'deer_hide', q: 1 }, { k: 'npc', look: { sex: 'm' } }], o = {};
        const L = mk({ load: D }), X = L.HB.subarray(16, 32), back = D3.M4.xform(X, [-7, 25, 0]); o.load = L.load.length; o.near = L.load.every(q => Math.hypot(q.bones[12] - back[0], q.bones[13] - back[1], q.bones[14] - back[2]) < 26); o.crate = mk({ load: [{ k: 'crate', g: 'flour' }, { k: 'crate', g: 'yok' }] }).load.length;
        const n = (F) => { const q = mk(F); return [q.fixed.length, q.birds.length, !!q.chain]; }; o.poor = n({ w: 0 }); o.rich = n({ w: 3 }); o.good = n({ h: 60 }); o.bad = n({ h: -60 }); return o;
      });
      t.eq([r.load, r.near, r.crate], [4, true, 1], 'yükler eyerin arkasında; tanınmayan mal atlanır'); t.ok(r.rich[0] > r.poor[0] && r.rich[2] && !r.poor[2], 'zenginde sandık, kasa, köstek', r); t.ok(r.good[1] === 3 && r.bad[1] === 3 && r.bad[0] > r.good[0], 'kuşlar; kötü ünde ilan', r);
    });
    await t.step('yükün fiziği: durunca sakin, at silkinince ve ayağını vurunca sallanır, hiçbir kare hızında savrulmaz', async () => {
      const r = await p.evaluate(() => {
        const M = D3.M4, o = {}; UI.scene.update = () => {};
        for (const [n, load, b, q] of [['beden', { k: 'npc', look: { sex: 'm' } }, 3, [0, 22, 0]], ['geyik', { k: 'animal', type: 'deer', male: true }, 10, [0, 0, 0]], ['tavşan', { k: 'animal', type: 'rabbit' }, 2, [4, 4, 0]], ['çuval', { k: 'crate', g: 'flour' }, 0, [0, 3, 0]]]) {
          const L = new MenuLife.Life({ look: MenuScene.BLANK, horse: { col: '#8a5a34' }, w: 1, h: 0, load: [load] }, 30); while (!L.step()); const at = () => M.xform(L.load[0].bones.subarray(b * 16, b * 16 + 16), q), low = () => M.xform(M.invert(L.HB.subarray(16, 32)), at());
          const run = (t0, t1, st) => { let v = 0, a = null; for (let x = t0; x < t1; x += st) { L.frame(x); L.frame(x + 1e-9); const c = at(); if (a) v = Math.max(v, Math.hypot(...c.map((e, i) => e - a[i])) / st); a = c; } return v; };
          const d0 = low(), R = [run(42.6, 44.6, 1 / 30), run(71.5, 76, 1 / 30), run(86.2, 88.5, 1 / 30)]; let far = 0; for (const st of [1 / 1000, 1 / 240, 1 / 60, 0.1, 0.8]) { run(9, 9 + Math.min(12, st * 900), st); far = Math.max(far, Math.hypot(...low().map((e, i) => e - d0[i]))); } o[n] = [R[0] < 2.2, R[1] > R[0] * 1.5, R[2] > R[0] * 1.5, far < 3.4, R.map(e => +e.toFixed(1)).join('/') + ' ' + far.toFixed(1)];
        }
        const L = new MenuLife.Life({ look: MenuScene.BLANK, horse: { col: '#8a5a34' }, w: 1, h: 0 }, 30); while (!L.step()); L.frame(3); o.rope = L.ropes.length; delete UI.scene.update; return o;
      });
      for (const n of ['beden', 'geyik', 'tavşan', 'çuval']) t.eq(r[n].slice(0, 4), [true, true, true, true], `${n} (sakin/silkinme/ayak vurma, sapma): ${r[n][4]}`); t.eq(r.rope, 1, 'yüksüz atta yalnız matara');
    });
    await t.step('yazılar tahtaya büyük harfle oyulmuş: Türkçede İ, yabancı kelimede I; çizim yazının üstünde, metin okuyucuda kalır', async () => {
      await life({ face: FACE }); await t.sleep(200);
      const r = await p.evaluate(() => { const o = {}; for (const n of document.querySelectorAll('#mm-sign .mm-n, #mm-sign .mm-s, #mm-wiki .mm-wb b')) { const c = n.previousElementSibling, a = n.getBoundingClientRect(), b = c.getBoundingClientRect(), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let hi = 0, lo = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { if (d[i] > 225 && d[i + 1] > 205) hi++; else if (d[i] < 70) lo++; } o[n._cut] = { txt: n.textContent, off: Math.round(Math.abs((a.left + a.right - b.left - b.right) / 2)), hi: hi > 40, lo: lo > 40, see: getComputedStyle(n).color }; } return o; });
      t.eq(Object.keys(r).sort(), ['WIKI', 'DEVAM ET', 'CLARA QUINN, HARLOW', 'YENİ HAYAT', 'KAYIT YÜKLE', 'ONLINE', 'AYARLAR', 'REHBER', 'KONTROLLER', 'HAKKINDA'].sort(), 'büyük harf');
      const bad = Object.entries(r).filter(([k, v]) => v.off > 6 || !v.hi || !v.lo || v.see !== 'rgba(0, 0, 0, 0)'); t.eq(bad, [], 'oyuk: açık iç, koyu kenar; yerinde'); t.eq(r['YENİ HAYAT'].txt, 'Yeni Hayat', 'metin duruyor');
    });

    await t.step('Online: kilitsiz, yarım kalmış oyma (sonraki harfler yalnız çizilmiş); nedeni yazmaz, tıklanınca yalnız sarsılır', async () => {
      await life(null); await t.sleep(200); const r = await p.evaluate(() => { const n = document.querySelector('.mm-item[data-id="online"]'), d0 = UI.stack.length, c = n.querySelector('.mm-cv'); n.click(); const g = c.getContext('2d'), part = (a, b) => { const x0 = Math.round(c.width * a), w = Math.round(c.width * (b - a)), d = g.getImageData(x0, 0, w, c.height).data; let k = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200 && d[i] > 225 && d[i + 1] > 205) k++; return k; }; return { text: n.textContent.trim(), dis: n.getAttribute('aria-disabled'), same: UI.stack.length === d0 && G.state === 'menu', rattle: n.classList.contains('rattle'), left: part(0, 0.42), right: part(0.6, 1), chain: !!n.querySelector('.mm-chain'), all: document.querySelector('#mainmenu').textContent }; });
      t.eq([r.text, r.dis, r.same, r.rattle, r.chain], ['Online', 'true', true, true, false]); t.ok(r.left > 60 && r.right < r.left * 0.08, 'ilk harfler açılmış, sonrakiler taslak', r); t.ok(!/tam sürüm|yakında|kilit/i.test(r.all), 'menüde açıklama yok', r.all);
    });

    await t.step('her pencere boyunda: resim boşluk bırakmaz, tabela ekranda ve kişiye değmez', async () => {
      const bad = []; for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768], [2560, 1080], [960, 540]]) {
        await p.setViewportSize({ width: w, height: h }); await life({ face: FACE }); await t.sleep(250); await flat();
        const r = await p.evaluate(() => { const B = (s) => { const b = (typeof s === 'string' ? document.querySelector(s) : s).getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom]; }, S = B('#mm-scene'), W = B('#mm-who'), T = B('#mm-logo canvas'), out = []; if (S[0] > 0.5 || S[1] > 0.5 || S[2] < innerWidth - 0.5 || S[3] < innerHeight - 0.5) out.push('boşluk ' + S); const man = W[0] + (W[2] - W[0]) * 0.22; for (const n of document.querySelectorAll('.mm-board')) { const b = B(n); if (b[0] < 0 || b[1] < T[3] - 14 || b[3] > innerHeight) out.push('tahta ' + b.map(Math.round)); if (b[2] > man) out.push('kişiye değiyor ' + b.map(Math.round)); } if (T[0] < 0 || T[2] > innerWidth) out.push('başlık'); return out; });
        if (r.length) bad.push(w + 'x' + h + ': ' + r.join('; ')); }
      t.eq(bad, []); await p.setViewportSize({ width: 1280, height: 720 });
    });

    await t.step('kişinin çizim bölgesi hiçbir saatte kırpmaz; tabela aynı boyda yeniden çizilmez', async () => {
      await life({ face: FACE }); await drawn(3); const r = await p.evaluate(() => {
        const S = UI.scene, L = S.live, k = L.rect, out = []; const px = () => { const c = S.snap(); return c.getContext('2d').getImageData(0, 0, c.width, c.height).data; }, h0 = S.hour, lt = S.lt, up = S.update; S.update = () => {};
        for (const h of [6, 12, 18.6, 23]) { S.hour = h; const a = px(), box = L.box.slice(); L.rect = (p, s, w) => [0, 0, w, w]; const b = px(); L.rect = k; let n = 0, f = 0; for (let i = 0; i < a.length; i += 4) { if (b[i + 3]) f++; if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2] || a[i + 3] !== b[i + 3]) n++; } out.push([h, n, f > 1000, box[2] * box[3] < 0.9 * L.w * L.w]); }
        S.hour = h0; S.lt = lt; S.update = up; const B = () => [...document.querySelectorAll('#mm-sign .mm-bd')], b0 = B(); let made = 0; const pl = InkArt.plank; InkArt.plank = function (...q) { made++; return pl.apply(this, q); }; UI.showMainMenu(); S.boards(); InkArt.plank = pl; const b1 = B(); return { out, made, n: b1.length, same: b1.every(c => b0.includes(c)) };
      });
      t.eq(r.out.filter(q => q[1] || !q[2] || !q[3]), [], 'bölge'); t.eq([r.made, r.same, r.n > 5], [0, true, true], 'tabela saklanır');
    });

    await t.step('oyuna girince durur ve çizimler bellekten iner; dönünce yeniden çizer', async () => {
      await life(null); await drawn(); await p.evaluate(() => { document.querySelector('.mm-item[data-id="new"]').click(); }); await p.waitForFunction(() => document.getElementById('mainmenu').classList.contains('hidden')); const t0 = await p.evaluate(() => UI.scene.time); await t.sleep(250); t.eq(await p.evaluate(() => UI.scene.time), t0, 'menü kapalıyken durur');
      t.eq(await p.evaluate(() => { UI.scene.close(); return [UI.scene.shots, !!UI.scene.live, !!document.querySelector('#mm-who')]; }), [0, false, false], 'bellek'); await p.evaluate(() => { UI.closeAll(); UI.showMainMenu(); }); await drawn(); t.ok((await who()).fill > 0.14, 'yeniden çizildi');
    });
  },
};
