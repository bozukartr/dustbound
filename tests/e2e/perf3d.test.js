'use strict';
/* 3B akıcılık: nesne bloğu ve zemin penceresi karelere bölünerek kurulur (sonuç tek seferdekiyle aynı), zemin izi dokusu
   boşken yüklenmez, kasabaya girince yeni kasabalı ağları aynı karede topluca kurulmaz (kare başı süre bütçesi); kalabalık
   bütçeleri: canlının sade çizimi, engel sorgusunun kısa yolu, balon sayısı, yoğun anda iki karede bir düşünen yaya */
module.exports = {
  name: '3B akıcılık: bölünen kurulum, iz dokusu, ağ bütçesi',
  timeout: 300000,
  async run(t) {
    const p = await t.newGame({ init: () => { window.__d3Soft = true; } });
    await p.evaluate(() => { G.settings.gfx = 2; G.settings.hyRes = 1; G.applySettings(); });
    await p.waitForFunction(() => D3.on3D() && D3.renderer && D3.stream.terr, null, { timeout: 60000 });
    const frames = (n) => p.evaluate((n) => new Promise(res => { const f0 = G.fno; const k = () => (G.fno - f0 >= n ? res() : requestAnimationFrame(k)); requestAnimationFrame(k); }), n);

    await t.step('nesne bloğu karo karo kurulunca tek seferdekiyle aynı (köşe sayısı, sınır kutusu, efekt listeleri)', async () => {
      const r = await p.evaluate(() => {
        const gl = D3.renderer.gl, W = G.world, P = G.player, out = [];
        // oyuncunun çevresinde nesnesi en çok olan blok
        let best = null;
        for (let by = -3; by <= 3; by++) for (let bx = -3; bx <= 3; bx++) {
          const tx = (Math.floor(P.x / 256) + bx) * 16, ty = (Math.floor(P.y / 256) + by) * 16;
          let n = 0; for (let y = ty; y < ty + 16; y++) for (let x = tx; x < tx + 16; x++) if (x >= 0 && y >= 0 && x < WW && y < WH && W.obj[y * WW + x]) n++;
          if (!best || n > best[2]) best = [tx, ty, n];
        }
        const [tx, ty] = best;
        const a = D3.objectsPart(gl, W, tx, ty, tx + 16, ty + 16);
        const job = D3.objectsBegin(gl, W, tx, ty, tx + 16, ty + 16);
        let steps = 0; while (!job.step(0)) steps++;   // süre hiç yok: her adımda tek karo
        const b = job.finish();
        const sum = (r) => r.mesh ? [r.mesh.count, ...r.mesh.bb.map(v => Math.round(v * 1000))] : [0];
        out.push(best[2], steps, JSON.stringify(sum(a)) === JSON.stringify(sum(b)), ['fires', 'leafy', 'herbs', 'arts', 'steam'].every(k => JSON.stringify(a[k]) === JSON.stringify(b[k])));
        if (a.mesh) a.mesh.dispose(); if (b.mesh) b.mesh.dispose();
        return out;
      });
      t.ok(r[0] > 0 && r[1] > 10, 'blok birçok adımda kuruldu', r);
      t.ok(r[2] && r[3], 'sonuç aynı', r);
    });

    await t.step('zemin penceresi satır satır kurulunca tek seferdekiyle aynı; yolda pencere arka planda yenilenir', async () => {
      const r = await p.evaluate(() => {
        const gl = D3.renderer.gl, W = G.world, P = G.player, tx = Math.floor(P.x / 16) - 128, ty = Math.floor(P.y / 16) - 128;
        // doku yüklemesi yakalanır: iki kurulumun baytları karşılaştırılır
        const up = D3.renderer.tileTexture, got = [];
        D3.renderer.tileTexture = function (bytes, w, h) { got.push(bytes.slice()); return up.call(this, bytes, w, h); };
        const a = D3.terrainPart(gl, W, tx, ty, 256, 256);
        const job = D3.terrainBegin(gl, W, tx, ty, 256, 256);
        let steps = 0; while (!job.step(0)) steps++;
        const b = job.finish();
        D3.renderer.tileTexture = up;
        const same = got.length === 2 && got[0].length === got[1].length && got[0].every((v, i) => v === got[1][i]);
        a.mesh.dispose(); gl.deleteTexture(a.tex); b.mesh.dispose(); gl.deleteTexture(b.tex);
        return { steps, same };
      });
      t.ok(r.steps >= 200 && r.same, 'satır satır, aynı doku', r);
      // 50 karo öteye: sert sınırın (64) altında, yumuşak sınırın (40) üstünde → yeni pencere birkaç karede gelir
      const s = await p.evaluate(() => { window.__T0 = D3.stream.terr; const P = G.player; TH.goto(P.x + 50 * 16, P.y); return !!D3.stream.terr; });
      await frames(2);
      const mid = await p.evaluate(() => ({ same: D3.stream.terr === __T0, job: !!D3.stream.terrJob }));
      await p.waitForFunction(() => D3.stream.terr !== __T0, null, { timeout: 30000 });
      t.ok(s && mid.same && mid.job, 'yeni pencere arka planda kuruluyor, eskisi görünür', mid);
    });

    await t.step('zemin izi dokusu: iz yokken yüklenmez, iz düşünce yüklenir', async () => {
      const r = await p.evaluate(async () => {
        const fr = (n) => new Promise(res => { const f0 = G.fno; const k = () => (G.fno - f0 >= n ? res() : requestAnimationFrame(k)); requestAnimationFrame(k); });
        const R = D3.renderer, up = R.decalUpload; let n = 0;
        R.decalUpload = function (cv) { n++; return up.call(this, cv); };
        FX.tracks.length = 0; FX.snowTracks.length = 0; FX.ripples.length = 0; Juice.decals.length = 0; Juice.hats.length = 0; Juice.wet = 0;
        await fr(4); const n0 = n;
        await fr(10); const empty = n - n0;
        const P = G.player; FX.tracks.push({ x: P.x + 4, y: P.y + 4, life: 20, c: '96,70,40', kind: 'foot' });
        await fr(4); const withTrack = n - n0 - empty;
        R.decalUpload = up;
        return { empty, withTrack };
      });
      t.eq(r.empty, 0, 'iz yokken yükleme yok');
      t.ok(r.withTrack >= 1, 'iz düşünce yüklendi', r);
    });

    await t.step('yeni kasabalı ağları karelere yayılır: bir karede topluca kurulmaz, hepsi birkaç karede görünür', async () => {
      const r = await p.evaluate(async () => {
        const fr = () => new Promise(res => requestAnimationFrame(() => res()));
        const P = G.player, S = D3.state, made = [];
        for (let i = 0; i < 10; i++) {
          const n = new NPC(P.x + 30 + (i % 5) * 18, P.y + 20 + Math.floor(i / 5) * 20, 'traveler', {});
          n.look = Object.assign({}, n.look, { shirt: '#' + (0x102030 + i * 0x0a1b2c).toString(16).slice(-6), coat: '#' + (0x405060 + i * 0x1c2b0a).toString(16).slice(-6) });
          n.update = () => {};   // yerinde dursun
          G.addEnt(n);
        }
        let prev = S.meshes.size, maxStep = 0;
        for (let k = 0; k < 40; k++) { await fr(); const d = S.meshes.size - prev; prev = S.meshes.size; maxStep = Math.max(maxStep, d); made.push(d); }
        return { maxStep, total: made.reduce((a, b) => a + b, 0), made: made.join(',') };
      });
      t.ok(r.total >= 10, 'on yeni kasabalının ağı kuruldu', r);
      t.ok(r.maxStep <= 4, 'bir karede en çok birkaç ağ', r);
    });

    await t.step('canlı ağının sade çizimi: gölgede ve kalabalıkta daha az üçgen, aynı köşeler, gövde kutusu korunur', async () => {
      const r = await p.evaluate(() => {
        const gl = D3.renderer.gl, live = [...D3.state.meshes].filter(([k]) => /^live\|/.test(k)).map(([, m]) => m), m = live[0];
        gl.bindVertexArray(m.vao); const all = new Uint16Array(m.count + m.mid[1] + m.low[1]); gl.getBufferSubData(gl.ELEMENT_ARRAY_BUFFER, 0, all);
        const size = gl.getBufferParameter(gl.ARRAY_BUFFER, gl.BUFFER_SIZE); gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, m.buf); const v = new Float32Array(gl.getBufferParameter(gl.ARRAY_BUFFER, gl.BUFFER_SIZE) / 4); gl.getBufferSubData(gl.ARRAY_BUFFER, 0, v); gl.bindBuffer(gl.ARRAY_BUFFER, null);
        const box = (q) => { const b = [9e9, 9e9, 9e9, -9e9, -9e9, -9e9]; let max = 0; for (let i = q[0]; i < q[0] + q[1]; i++) { const o = all[i] * 8; max = Math.max(max, all[i]); for (let j = 0; j < 3; j++) { b[j] = Math.min(b[j], v[o + j]); b[j + 3] = Math.max(b[j + 3], v[o + j]); } } return [b, max]; };
        const F = box([0, m.count]), M = box(m.mid), L = box(m.low), gap = (a, b) => Math.max(...a.map((x, i) => Math.abs(x - b[i])));
        return { n: live.length, hepsi: live.every(q => q.mid && q.low), oran: [m.mid[1] / m.count, m.low[1] / m.count], kutu: [gap(F[0], M[0]), gap(F[0], L[0])], uc: m.low[1] % 3 === 0 && m.mid[1] % 3 === 0, kose: Math.max(M[1], L[1]) < v.length / 8, size };
      });
      t.ok(r.n > 0 && r.hepsi && r.uc && r.kose, 'her kasabalının iki sade dizini var, köşeler tamponda', r);
      t.ok(r.oran[0] < 0.7 && r.oran[1] < 0.35, 'üçgen sayısı azalır', r.oran); t.ok(r.kutu[0] < 0.7 && r.kutu[1] < 1.7, 'gövdenin boyu ve eni korunur', r.kutu);
    });
    await t.step('engel sorgusunun kısa yolu tam sorguyla aynı sonucu verir; sadeleştirilen rota engele girmez', async () => {
      const r = await p.evaluate(() => {
        const W = G.world, o = { fark: 0, n: 0, dolu: 0, rota: 0, kotu: 0 }, T = W.towns.filter(t => !t.ghost).slice(0, 6), rng = new RNG(7), rn = (a, b) => a + rng.next() * (b - a);
        // tam sorgu: kısa yol olmadan, köşe örneklemesi ve ağaç gövdeleri (World.blocked'ın eski hâli)
        const src = World.prototype.blocked.toString(), i = src.indexOf('const S = this.solid'), j = src.indexOf('const sp = '), full = (0, eval)('(function ' + src.slice(0, i) + src.slice(j) + ')');
        for (const t of T) for (let k = 0; k < 4000; k++) { const x = rn(t.x * 16, (t.x + t.w) * 16), y = rn(t.y * 16, (t.y + t.h) * 16), q = rn(2, 9), a = !!W.blocked(x, y, q), b = !!full.call(W, x, y, q); o.n++; if (a !== b) o.fark++; if (b) o.dolu++; }
        for (const t of T.slice(0, 3)) for (let k = 0; k < 12; k++) {
          const g = TownPath.grid(t), cell = () => { for (let n = 0; n < 200; n++) { const x = Math.floor(rn(0, g.w)), y = Math.floor(rn(0, g.h)); if (g.pass[y * g.w + x]) return [(g.x0 + x) * 16 + 8, (g.y0 + y) * 16 + 8]; } return null; }, A = cell(), B = cell(); if (!A || !B) continue;
          const R = TownPath.find(t, A[0], A[1], B[0], B[1]); if (!R) continue; o.rota++; let a = A; for (const q of R) { if (Math.hypot(q[0] - a[0], q[1] - a[1]) > 24 && !TownPath.walkable(a, q, 4.2)) o.kotu++; a = q; }
        }
        return o;
      });
      t.ok(r.fark === 0 && r.dolu > 500, 'iki sorgu birebir aynı', r); t.ok(r.rota > 10 && r.kotu === 0, 'uzun parçaların hepsi yürünebilir', r);
    });
    await t.step('kalabalıkta bütçe: konuşma balonu en çok sekiz, yerinde duranın konumu yeniden yazılmaz; yoğun anda uzaktaki yaya iki karede bir düşünür, yolu ve hızı aynı kalır', async () => {
      const r = await p.evaluate(async () => {
        const fr = (n) => new Promise(res => { const f0 = G.fno; const k = () => (G.fno - f0 >= n ? res() : requestAnimationFrame(k)); requestAnimationFrame(k); }), P = G.player, o = {};
        const mb = G.mobileBudget; G.mobileBudget = () => {}; G.busy = false;   // yazılım çizimi yavaş: yoğun an kendiliğinden açılmasın
        G.ents = G.ents.filter(e => e === P || e === G.horse); Bubbles.clear(); const men = [];
        for (let i = 0; i < 14; i++) { const n = new NPC(P.x - 100 + i * 14, P.y + 40 + (i % 3) * 14, 'traveler', {}); n.update = () => {}; G.addEnt(n); men.push(n); }
        men.forEach((n, i) => Bubbles.add(n, 'Söz ' + i, 20)); Bubbles.add(P, 'Ben', 20); o.balon = Bubbles.list.length; o.ben = Bubbles.list.some(b => b.e === P);
        await fr(20); let w = 0; const ob = new MutationObserver(L => { w += L.length; }); for (const b of Bubbles.list) ob.observe(b.el, { attributes: true }); const f0 = G.fno; await fr(20); o.yazis = +(w / (G.fno - f0)).toFixed(2); ob.disconnect();
        const u = Bubbles.list.find(b => b.e !== P), q = D3.w2s(u.e.x, u.e.y, G.floorZ(u.e.x, u.e.y)), k = G.canvasRect(), m = /translate\(([-\d.]+)px/.exec(u.el.style.transform); o.kayma = Math.abs(+m[1] - (k.left + q[0] * k.width / G.vw)); Bubbles.clear();
        // yoğun an: aynı yürüyüş iki yolla
        const yol = (busy) => { const n = new NPC(P.x + 100, P.y + 60, 'traveler', {}); let calls = 0; n.update = function (dt) { calls++; this.x += 40 * dt; this.age2 = (this.age2 || 0) + dt; }; const b0 = W0.blocked; W0.blocked = () => false; let jump = 0, last = n.x; for (let i = 0; i < 61; i++) { G.fno++; if (!(busy && G.coast(n, 1 / 60))) n.update(1 / 60); jump = Math.max(jump, Math.abs(n.x - last)); last = n.x; } W0.blocked = b0; return { calls, x: +(n.x - P.x - 100).toFixed(1), t: +n.age2.toFixed(2), jump: +jump.toFixed(2) }; }, W0 = G.world;
        o.normal = yol(false); o.yogun = yol(true); G.busy = true; Bubbles.clear(); for (let i = 0; i < 5; i++) Bubbles.add(men[i], 'x', 5); o.balonYogun = Bubbles.list.length; Bubbles.clear(); G.busy = false; G.mobileBudget = mb; G.ents = G.ents.filter(e => e === P || e === G.horse); return o;
      });
      t.ok(r.balon === 8 && r.ben && r.balonYogun === 3, 'en çok sekiz balon (yoğun anda üç), oyuncununki kalır', r); t.ok(r.yazis < 0.6 && r.kayma < 3, 'duran balon yeniden yazılmaz, 3B görüntüdeki başın üstünde', r);
      t.ok(r.yogun.calls <= r.normal.calls / 2 + 1 && Math.abs(r.yogun.x - r.normal.x) < 1.5 && Math.abs(r.yogun.t - r.normal.t) < 0.04 && r.yogun.jump < 1.6, 'yarı düşünme, aynı yol, sıçrama yok', r);
    });
  },
};
