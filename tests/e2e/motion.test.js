'use strict';
module.exports = {
  name: 'Adım, dönüş, oturma ve bekleme hareketleri',
  async run(t) {
    const page = await t.newGame({ viewport: { width: 800, height: 560 } });
    await t.step('Durduğu yerde dönen at adım atar ve durunca gevşer', async () => {
      const result = await page.evaluate(() => [30, 60, 120].map(fps => {
        const e = {}, st = { mv: 0 };
        let m, min = Infinity, max = -Infinity;
        for (let i = 0; i <= fps; i++) {
          const a = 3 + i * 1.6 / fps;
          m = ActorMotion.sample(e, 'horse', i / fps, 0, 0, a > Math.PI ? a - TAU : a, st);
          const p = D3.HPOSE.motion(m, i / fps, 0, st);
          min = Math.min(min, p[5][0]); max = Math.max(max, p[5][0]);
        }
        const phase = m.phase, angle = m.ang;
        for (let i = 1; i <= fps; i++) ActorMotion.sample(e, 'horse', 1 + i / fps, 0, 0, 4.6, st);
        return { phase, angle, range: max - min, end: m.pivot };
      }));
      t.ok(result.every(r => r.range > 0.12 && Math.abs(r.angle - 4.6) < 0.001 &&
        r.end < 0.001 && Math.abs(r.phase - result[1].phase) < 0.24), 'Dönüş temposu', result);
    });
    await t.step('Sandalye geçişi iki yönde kesintisiz', async () => {
      const ok = await page.evaluate(() => {
        const e = { x: G.player.x, y: G.player.y, ang: 0, _seat: null, state: 'sit' };
        for (const down of [true, false]) {
          e.state = down ? 'sit' : 'idle';
          Juice.seatTrack(e);
          let prev = down ? 0 : 1;
          for (let i = 0; i <= 20; i++) {
            e.rise.t = e.rise.dur * i / 20;
            const st = Juice.riseSt(Juice.risePose(e));
            if (!st.chair || Math.abs(st.seatK - (down ? i / 20 : 1 - i / 20)) > 0.001) return false;
            const q = ActorMotion.ease(st.seatK);
            if (Math.abs(q - prev) > 0.08) return false;
            prev = q;
          }
          e.rise = null;
        }
        return true;
      });
      t.ok(ok, 'Oturma ile kalkma aynı yolu izlemeli');
    });
    await t.step('Destek ayağı yürüyüşte yerini korur', async () => {
      const result = await page.evaluate(() => [12, 13].map(foot => {
        const m = { mv: 0.54, pivot: 0, turn: 0, seat: 0, crouch: 0 };
        const bones = new Float32Array(D3.LIVE_SK.n * 16), xs = [];
        let min = Infinity, max = -Infinity;
        for (let i = 0; i <= 30; i++) {
          const cycle = 0.64 + i / 100;
          m.phase = (cycle - (foot === 12 ? 0.25 : 0.75)) * TAU;
          const pose = D3.POSE.walk(m.phase, m.mv, 0, 0, undefined, true);
          D3.POSE.plant(pose, m, 0);
          const x = cycle * ActorMotion.stride(m.mv, false);
          D3.skelPose(D3.LIVE_SK, pose, D3.M4.translate(x, 0, 0), bones);
          const mat = bones.subarray(foot * 16, (foot + 1) * 16);
          const tip = D3.M4.xform(mat, [2.5, 0, foot === 12 ? -1.85 : 1.85]);
          xs.push(tip[0]);
          min = Math.min(min, tip[1]); max = Math.max(max, tip[1]);
        }
        return { slip: Math.max(...xs) - Math.min(...xs), min, max };
      }));
      t.ok(result.every(r => r.slip < 0.08 && r.min > -0.04 && r.max < 0.15), 'Taban teması', result);
    });
    await t.step('Ata iki yandan binerken önce yakın diz bükülür', async () => {
      const ok = await page.evaluate(() => [-1, 1].every(side => {
        const near = side < 0 ? 8 : 10, far = near === 8 ? 10 : 8;
        const ride = () => D3.POSE.ride(0, 0, 0);
        const step = D3.POSE.mount(0, 0, 0.39, side, ride());
        const end = D3.POSE.mount(0, 0, 1, side, ride());
        return step[near + 1][2] < step[far + 1][2] - 1 &&
          [2, 3, 8, 9, 10, 11].every(i => end[i].every((a, j) => Math.abs(a - ride()[i][j]) < 1e-6));
      }));
      t.ok(ok, 'Üzengi adımı ve son eyer pozu');
    });
    await t.step('Binici dönüşte ve koşuda eyer kaşını bırakmaz', async () => {
      const err = await page.evaluate(() => {
        let max = 0;
        for (let i = 0; i < 90; i++) {
          const phase = i / 9, turn = Math.sin(phase), root = D3.M4.translate(-0.45, 18.4, 0);
          const pose = D3.POSE.ride(i / 30, i / 60, 0.7, phase, turn, 0.1 * turn);
          pose[2][1] -= turn * 0.38; pose[2][2] -= 0.22;
          const B = new Float32Array(16 * D3.LIVE_SK.n);
          D3.skelPose(D3.LIVE_SK, pose, root, B);
          D3.contactHands(pose, B, D3.M4.ident(), 1, null);
          D3.skelPose(D3.LIVE_SK, pose, root, B);
          for (const side of [-1, 1]) {
            const i = side < 0 ? 5 : 7;
            const [x, y, z] = D3.M4.xform(B.subarray(i * 16, i * 16 + 16), [0.6, 9.25, side * 4.55]);
            max = Math.max(max, Math.hypot(x - 3.55, y - 29.55, z - side * 1.02));
          }
        }
        return max;
      });
      t.ok(err < 0.05, 'İki el de eyerle temas etmeli', err);
    });
    await t.step('NPC aramayı bitirmeden para aktarılmaz', async () => {
      const ok = await page.evaluate(() => {
        const v = { x: 9, y: 0, dead: true, money: 4 };
        const b = { x: 0, y: 0, ang: 0, money: 1, feud: { v, st: 'loot', t: 4 } };
        const tick = dt => FeudSystems.robberStep.call({ player: {} }, b, dt, 300);
        tick(0.4);
        if (!b.feud.searchT || b.money !== 1 || v.looted) return false;
        tick(ActorMotion.lootDuration - 0.39);
        return v.looted && v.money === 0 && b.money === 5 && b.feud.st === 'leave';
      });
      t.ok(ok, 'Ganimet son harekette alınmalı');
    });
    await t.step('Menüden başlatılan arama yürüyünce iptal olur', async () => {
      const ok = await page.evaluate(() => {
        const p = G.player, old = { mv: p.mv, kneel: p.kneel };
        const ui = Object.create(UI);
        let taken = 0;
        const start = () => {
          ui.autoSearch = { player: p, x: p.x + 9, y: p.y, t: 0,
            action: { hold: ActorMotion.lootDuration, check: () => true, fn: () => taken++ } };
        };
        try {
          start(); p.mv = 0; ui.workUpdate(0.2);
          if (p.kneelPose()?.st.kneel !== 'loot' || taken) return false;
          p.mv = 1; ui.workUpdate(0.1);
          if (ui.autoSearch || taken) return false;
          start(); p.mv = 0; ui.workUpdate(ActorMotion.lootDuration);
          return !ui.autoSearch && taken === 1;
        } finally { Object.assign(p, old); }
      });
      t.ok(ok, 'Yalnızca tamamlanan arama sonuç vermeli');
    });
    await t.step('Göz çukuru, burun ve sakal 3B geometride ayrışır', async () => {
      const results = await page.evaluate(() => [true, false].map(smallFace => {
        const L = { ...G.player.look, portrait: true, mask: null, fem: false, smallFace,
          beard: 0, beardLen: 0.9, eyes: '#4a6a8a', hat: 'none' };
        const sample = look => {
          const mesh = D3.buildHuman(look, true), { u8, f32 } = mesh;
          let nose = 0, socket = 0, brow = 0, chin = Infinity, eye, lids = 0;
          for (let i = 0; i < mesh.count; i++) {
            const b = i * 32, mat = u8[b + 27];
            if (u8[b + 28] !== 3) continue;
            if (mat === D3.MAT.EYE) eye = u8[b + 26];
            if (mat === D3.MAT.LID) lids++;
            if (mat !== D3.MAT.FACE) continue;
            const x = f32[i*8], y = f32[i*8+1], z = Math.abs(f32[i*8+2]);
            chin = Math.min(chin, y);
            if (z < 0.2 && y > 21 && y < 21.4) nose = Math.max(nose, x);
            if (z > 0.6 && z < 1.15 && Math.abs(y - 22) < 0.1) socket = Math.max(socket, x);
            if (z > 0.6 && z < 1.15 && Math.abs(y - 22.5) < 0.2) brow = Math.max(brow, x);
          }
          return { nose, socket, brow, chin, eye, lids, count: mesh.count };
        };
        const a = sample(L), b = sample({ ...L, eyes: '#3a2a1a', beard: 4 });
        return { depth: a.socket > 1 && a.nose > a.brow + 0.35 && a.brow > a.socket + 0.12,
          eyes: a.lids > 0 && a.eye === 138 && b.eye === 26, beard: a.chin > b.chin + 0.5, count: a.count };
      }));
      t.ok(results.every(r => r.depth && r.eyes && r.beard) && results[0].count < results[1].count,
        'Her iki ayrıntı düzeyinde yüz hacmi ve görünüm seçimleri korunmalı', results);
    });
    await t.step('Giysi kesimi, eklem dikişleri ve çizme tabanı', async () => {
      const results = await page.evaluate(() => {
        const p = new Player(0, 0, { name: 'Test', look: { ...G.player.look } });
        const cases = [['coat_duster', 'jacket'], ['coat_cougar', 'vest'], ['coat_poncho', 'poncho'],
          ['coat_linen', 'linen'], ['coat_fur', 'fur']];
        return cases.map(([id, style], index) => {
          p.coat = id;
          const look = p.lookNow(), smallFace = !!(index % 2);
          const { count, f32, u8 } = D3.buildHuman({ ...look, smallFace, portrait: true, hat: 'none' }, true);
          const seams = Array.from({ length: 12 }, () => new Set());
          let tail = false, poncho = false, ball = 0, tip = 0, arch = Infinity, heel = false, sole = false;
          for (let i = 0; i < count; i++) {
            const bone = u8[i*32+28], mat = u8[i*32+27], x = f32[i*8], y = f32[i*8+1], z = f32[i*8+2];
            if (mat === D3.MAT.TAIL) tail = true;
            if (mat === D3.MAT.PONCHO) poncho = true;
            if (mat === D3.MAT.SUIT && bone >= 4 && bone <= 11 && Math.abs(y - (bone < 8 ? 13.2 : 5.25)) < .001)
              seams[bone].add(x + ',' + z);
            if (bone !== 12) continue;
            const width = Math.abs(z + 1.85);
            if (x > 2.4) tip = Math.max(tip, width);
            if (x > 1.3 && x < 2) ball = Math.max(ball, width);
            if (x > .45 && x < .9) arch = Math.min(arch, y);
            if (x < 0 && y === 0) heel = true;
            if (x > 1 && y === 0) sole = true;
          }
          return { id, fit: look.outfit === style && poncho === (style === 'poncho') &&
              tail === (style === 'jacket' || style === 'fur'),
            seams: [4, 6, 8, 10].every(b => seams[b].size >= 8 && seams[b].size === seams[b+1].size &&
              [...seams[b]].every(v => seams[b+1].has(v))),
            boot: heel && sole && arch > .15 && Number.isFinite(arch) && tip > 0 && tip < .75 * ball };
        });
      });
      t.ok(results.every(r => r.fit && r.seams && r.boot), 'Kesim, dikiş ve topuk biçimi korunmalı', results);
    });
    await t.step('Bekleme, duraklatma, sahne değişimi ve ortak eyer ritmi', async () => {
      const result = await page.evaluate(() => {
        const e = {}, st = { mv: 0.6 };
        ActorMotion.sample(e, 'human', 0, 0, 0, 0, st);
        const m = ActorMotion.sample(e, 'human', 0.1, 3, 0, 0, st), phase = m.phase;
        ActorMotion.sample(e, 'human', 0.1, 3, 0, 1, st);
        const frozen = m.phase === phase && m.ang === 0;
        const reset = ActorMotion.sample(e, 'human', 0.2, 300, 0, 2, { mv: 0 });
        const a = D3.POSE.stand(0, 0), b = D3.POSE.stand(1, 0), c = D3.POSE.stand(1, 1);
        const ride = p => D3.POSE.ride(0, 1, 0, p, 0)[8][2];
        return { frozen, reset: reset.ang === 2 && !reset.mv, breathe: a.t[2][1] !== b.t[2][1],
          unique: b[2][0] !== c[2][0], rider: ride(0) !== ride(1) };
      });
      t.ok(Object.values(result).every(Boolean), 'Hareketler ve zaman', result);
    });
  },
};
