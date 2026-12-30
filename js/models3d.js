'use strict';
/* =====================================================================
   3B ÇİZİM — modeller: insan, at, hayvan, dış nesneler, araçlar, iç mekân eşyaları
   Ölçüler oyunun parça tanımlarından türetilmiş (omuz ±4.4, şapka tepesi ~27.6, at sırtı ~26).
   Yerel eksenler (canlılar): x ileri, y yukarı, z sağ. Kemikler dönme noktası etrafında döner.
   ===================================================================== */
(() => {
  const { V3, M4, C, mixc, shade, SHD, INK, MAT, F, SIDE, RNG, Mesh } = D3;
  const HEYE = C('#140c08'), BOOT = C('#3b2818'), LEATHER = C('#5c3c24'), GRIP = C('#2c2018'), BRASS = C('#c8a040'), IRON = C('#2e2e34');

  /* ---------------- iskeletler ---------------- */
  // insan: 0 kök, 1 kalça, 2 gövde, 3 baş, 4/5 sol kol üst/alt, 6/7 sağ kol, 8/9 sol bacak, 10/11 sağ bacak
  const HUMAN_SK = {
    n: 12,
    par: [-1, 0, 1, 2, 2, 4, 2, 6, 1, 8, 1, 10],
    piv: [[0, 0, 0], [0, 9.6, 0], [0, 10.4, 0], [0, 18.6, 0], [-0.1, 16.9, -4.1], [0.25, 13.2, -4.45], [-0.1, 16.9, 4.1], [0.25, 13.2, 4.45],
      [0, 9.4, -1.75], [0.25, 5.2, -1.8], [0, 9.4, 1.75], [0.25, 5.2, 1.8]],
  };
  // Sinematiklerde 12 ve 13 yüz için ayrılmıştır. Yalnız oynanış
  // ağında botu baldırdan ayırıp iki bilek ekle.
  const LIVE_SK = {
    n: 14, par: [...HUMAN_SK.par, 9, 11],
    piv: [...HUMAN_SK.piv, [0.05, 1.05, -1.85], [0.05, 1.05, 1.85]],
  };
  // at: 0 kök, 1 gövde, 2 boyun, 3 baş, 4 kuyruk, 5-12 bacaklar (üst/alt), 13/14 kulaklar, 15 kuyruk ucu
  const HORSE_SK = {
    n: 16,
    par: [-1, 0, 1, 2, 1, 1, 5, 1, 7, 1, 9, 1, 11, 3, 3, 4],
    piv: [[0, 0, 0], [0, 20, 0], [8.6, 23.6, 0], [14.6, 31.2, 0], [-11.8, 24.2, 0],
      [6.6, 18.8, -2.6], [6.9, 9.2, -2.6], [6.6, 18.8, 2.6], [6.9, 9.2, 2.6],
      [-7.6, 19.6, -2.7], [-8.5, 9.6, -2.7], [-7.6, 19.6, 2.7], [-8.5, 9.6, 2.7],
      [14.78, 33.21, -1], [14.78, 33.21, 1], [-13.65, 19.8, 0]],
  };
  // Aynı çıktı tamponunda kemik görünümlerini tekrar kullan. Her eklem
  // için ayrı öteleme ve dönme matrisleri üretmeden Ry · Rz · Rx yaz.
  const boneViews = new WeakMap(), localBone = new Float32Array(16);
  // from, to: yalnız o kemikler (el çözümünden sonra kollar: 4-8); üstlerindeki kemikler önceden hesaplanmış olmalı
  function skelPose(sk, pose, rootM, out, from = 0, to = sk.n) {
    let W = boneViews.get(out);
    if (!W) boneViews.set(out, W = []);
    const L = localBone;
    for (let i = from; i < to; i++) {
      const P = sk.piv[i], r = pose[i], tr = pose.t && pose.t[i];
      const parent = i ? W[sk.par[i]] : rootM;
      const dst = W[i] || (W[i] = out.subarray(i * 16, i * 16 + 16));
      if (!r && !tr) { dst.set(parent); continue; }
      const x = r ? r[0] : 0, y = r ? r[1] : 0, z = r ? r[2] : 0;
      const cx = Math.cos(x), cy = Math.cos(y), cz = Math.cos(z);
      const sx = Math.sin(x), sy = Math.sin(y), sz = Math.sin(z);
      L[0] = cy * cz; L[1] = sz; L[2] = -sy * cz;
      L[4] = sy * sx - cy * sz * cx; L[5] = cz * cx; L[6] = sy * sz * cx + cy * sx;
      L[8] = sy * cx + cy * sz * sx; L[9] = -cz * sx; L[10] = cy * cx - sy * sz * sx;
      for (let j = 0; j < 3; j++)
        L[12 + j] = P[j] + (tr ? tr[j] : 0) - L[j] * P[0] - L[j + 4] * P[1] - L[j + 8] * P[2];
      L[15] = 1;
      M4.mul(parent, L, dst);
    }
    return W;
  }

  /* ---------------- insan ---------------- */
  const BRIM = { cowboy: 4.1, boss: 4.2, wide: 4.6, straw: 4.6, fedora: 3.7, sombrero: 5.9, gambler: 4.0, slouch: 4.3, floral: 4.5 };
  // öteki kenarlı şapkalar: kenarın kıvrımı, tepe yüksekliği, tepenin üst yarıçapı, çukur
  const HATX = { sombrero: [1.6, 4.4, 1.35, .3], gambler: [.35, 2.3, 2.38, .05], slouch: [-.35, 2.9, 2.0, .35], floral: [.12, 2.2, 2.2, .5] };
  // Kesitler yükseklik, yarı genişlik, ön, arka ve burun sırtı.
  // X ileri, Z sağ. Göz kapağı ve dudaklar da bu yüzeyden başlar.
  const HEAD = [
    [19.05, 0.08, 1.15, 1.02, 0], [19.16, 0.83, 1.99, 0.07, 0],
    [19.38, 1.32, 2.36, -0.48, 0], [19.62, 1.63, 2.43, -0.99, 0],
    [19.91, 1.77, 2.38, -1.41, 0], [20.19, 1.85, 2.42, -1.72, 0],
    [20.42, 1.9, 2.46, -1.87, 0], [20.68, 1.96, 2.48, -1.99, 0],
    [20.88, 2.02, 2.44, -2.06, 0.04], [20.98, 2.05, 2.42, -2.1, 0.32],
    [21.09, 2.10, 2.41, -2.14, 0.71], [21.23, 2.14, 2.4, -2.19, 0.76],
    [21.39, 2.18, 2.39, -2.22, 0.65], [21.59, 2.20, 2.36, -2.25, 0.52],
    [21.78, 2.18, 2.32, -2.27, 0.43], [22, 2.16, 2.29, -2.28, 0.32],
    [22.21, 2.15, 2.32, -2.27, 0.19], [22.4, 2.16, 2.44, -2.24, 0.08],
    [22.57, 2.18, 2.49, -2.2, 0.02], [22.78, 2.20, 2.46, -2.15, 0],
    [23.16, 2.21, 2.37, -2.07, 0], [23.62, 2.12, 2.18, -1.95, 0],
    [24.04, 1.88, 1.82, -1.69, 0], [24.39, 1.30, 1.2, -1.06, 0],
    [24.62, 0, 0.10, 0.10, 0],
  ];
  /* küçük çocuğun başı (dört beş yaş): iri kafatası, başın ortasından aşağıda duran gözler, dolgun yanak, kısa çene, basık burun.
     Göz (22) ve ağız (20,36) yetişkinle aynı yüksekliktedir: sinematiğin yüz kemikleri değişmeden çalışır */
  const HEAD_KID = [
    [19.40, 0.08, 1.20, 1.02, 0], [19.48, 0.74, 1.88, 0.36, 0], [19.64, 1.24, 2.19, -0.10, 0], [19.86, 1.66, 2.33, -0.68, 0],
    [20.10, 1.94, 2.41, -1.18, 0], [20.36, 2.10, 2.46, -1.54, 0], [20.62, 2.21, 2.47, -1.80, 0], [20.86, 2.28, 2.43, -1.98, 0.03],
    [21.00, 2.30, 2.41, -2.07, 0.22], [21.12, 2.32, 2.40, -2.14, 0.42], [21.26, 2.33, 2.39, -2.22, 0.42], [21.42, 2.33, 2.37, -2.29, 0.32],
    [21.60, 2.33, 2.35, -2.35, 0.22], [21.80, 2.33, 2.33, -2.41, 0.15], [22, 2.34, 2.33, -2.46, 0.10], [22.22, 2.36, 2.38, -2.50, 0.05],
    [22.50, 2.40, 2.51, -2.54, 0.02], [22.80, 2.45, 2.61, -2.57, 0], [23.20, 2.49, 2.65, -2.57, 0], [23.70, 2.47, 2.56, -2.50, 0],
    [24.20, 2.33, 2.29, -2.30, 0], [24.70, 1.99, 1.82, -1.90, 0], [25.14, 1.37, 1.16, -1.25, 0], [25.44, 0, 0, 0, 0],
  ];
  const bell = (v, w) => Math.exp(-((v / w) ** 2));
  function liveHead(m, L, skin, hair) {
    const small = L.smallFace, rig = L.faceRig, kid = !!L.kid, HD = kid ? HEAD_KID : HEAD, topY = kid ? 25.44 : 24.62;
    const fem = L.fem || kid, age = clamp(((L.age || 30) - 32) / 45, 0, 1);
    const bd = fem || L.beardLen <= 0.05 ? 0 : L.beard | 0;
    const full = bd === 4 || bd === 8, chin = bd === 2 || bd === 7;
    const length = (L.beardLen ?? 1) * (bd === 4 ? 1 : chin ? 0.48 : 0.16);
    const extent = (y) => 1 - (kid ? 0 : fem ? 0.14 : 0) * ActorMotion.ease((21.2 - y) / 1.8);
    const cheek = (y, z) => bell(z - 1.13, 0.68) * bell(y - 21.43, 0.4);
    const socket = (y, z) => bell(z - 0.91, 0.56) * bell(y - 22, 0.32);
    function depth(y, z, c, front, back, nose) {
      const x = lerp(back, front, 0.5 + c * 0.5);
      if (c <= 0) return x;
      const a = Math.abs(z);
      if (kid) return x + c * (nose * 0.84 * bell(a, 0.34) + 0.13 * bell(a - 0.27, 0.19) * bell(y - 21.1, 0.17) + 0.19 * bell(a - 1.22, 0.62) * bell(y - 20.98, 0.52) - 0.13 * socket(y, a));
      const ridge = nose * (fem ? 0.69 : 0.91) * bell(a, y < 21.4 ? 0.31 : 0.265);
      const wing = 0.31 * bell(a - 0.34, 0.20) * bell(y - 21.1, 0.16);
      const brow = (fem ? 0.06 : 0.14) * bell(a - 0.94, 0.63) * bell(y - 22.48, 0.22);
      const hollow = (0.1 + 0.1 * age) * bell(a - 1.38, 0.46) * bell(y - 20.65, 0.52);
      return x + c * (ridge + wing + brow + 0.16 * cheek(y, a) - 0.23 * socket(y, a) - hollow);
    }
    function section(y) {
      let i = 1;
      while (i < HD.length - 1 && HD[i][0] < y) i++;
      const a = HD[i - 1], b = HD[i], t = clamp((y - a[0]) / (b[0] - a[0]), 0, 1);
      return k => lerp(a[k], b[k], t);
    }
    function frontAt(y, z) {
      const f = section(y);
      return depth(y, z, Math.sqrt(Math.max(0, 1 - (z / (f(1) * extent(y))) ** 2)), f(2), f(3), f(4));
    }
    const root = [0, 21.7, 0], dark = shade(hair, -0.29);
    const beardEdge = (y, z) => {
      const a = Math.abs(z);
      if (chin) return (20.02 - y) * 4 - (a / 0.78) ** 4;
      if (bd === 5) return Math.min((a - 1.76) * 8, (y - 20.15) * 4, (22.35 - y) * 4);
      return (19.99 + 1.91 * (a / 2.16) ** 2.55 - y) * 4;
    };
    m.set({ bone: 3, mat: MAT.FACE });
    // Alnın ortasında ve burunda dar aralıklarla, ensede seyrek örnekle.
    const angles = small ? [0, .135, .31, .53, .82, 1.22, 1.61, 2.05, 2.57, Math.PI] :
      [0, .068, .137, .215, .31, .42, .54, .67, .82, 1, 1.21, 1.42, 1.63, 1.92, 2.22, 2.53, 2.83, Math.PI];
    const count = angles.length - 1;
    const rows = small ? HD.filter((_, i) => ![2, 5, 7, 9, 10, 12, 14, 16, 19, 21].includes(i)) : HD;
    m.surf(count * 2, rows.length - 1, (u, v) => {
      const [y, w, front, back, nose] = rows[Math.round(v * (rows.length - 1))];
      const i = Math.round(u * 2 * count) - count, a = Math.sign(i) * angles[Math.abs(i)];
      const z = Math.sin(a) * w * extent(y), c = Math.cos(a);
      let x = depth(y, z, c, front, back, nose);
      const beard = (full || chin) ? ActorMotion.ease(beardEdge(y, z) + 0.5) * ActorMotion.ease((x + 0.6) / 1.6) : 0;
      const drop = length * beard * ActorMotion.ease((20.1 - y) / 0.82);
      const under = full && rig ? beard * 0.13 : 0;   // sinematikte üstüne tel tel kabuk gelir
      return [x + beard * (0.057 + length * 0.17) - under * c, y - drop * (full && rig ? 0.86 : 1), z * (1 + 0.07 * beard) - under * Math.sin(a)];
    }, ([x, y, z]) => {
      const a = Math.abs(z);
      let col = mixc(skin, [0.78, 0.35, 0.26], kid ? 0.13 * bell(a - 1.25, 0.6) * bell(y - 21.05, 0.5) : cheek(y, a) * 0.15);
      if (x > 0) {
        const ao = 0.21 * socket(y, a) + 0.18 * bell(y - 20.94, 0.10) * bell(z, 0.54)
          + 0.10 * bell(y - 19.98, 0.13) * bell(z, 0.67) + age * 0.10 * bell(y - 21.65, 0.13);
        col = shade(col, -ao);
      }
      if (bd && (full || chin || bd === 3 || bd === 5)) {
        const k = ActorMotion.ease(beardEdge(y, z) + (full ? 1.25 : 0.78)) * ActorMotion.ease((x + 0.85) / 1.32);
        col = mixc(col, hair, k * (bd === 3 ? 0.44 : 1));
      }
      return col;
    }, root);
    // Sakalın yanaktan çeneye inen üst sınırı üçgen sıralarından bağımsız.
    if (full && !small) {
      m.set({ mat: MAT.BEARD });
      m.surf(32, 5, (u, v) => {
        const z = (u - .5) * 4.09;
        const top = 20.19 + 1.88 * (Math.abs(z) / 2.16) ** 2.55 + .027 * Math.sin(18 * z);
        const y = top - 0.44 * v;
        const x = frontAt(y, z * (1 - .055 * v));
        return [x + .026 + .106 * Math.sin(v * Math.PI) + length * .10 * v, y, z, v];
      }, ([x,y,z,v]) => mixc(hair, skin, v === 0 ? .48 : .02), root, false);
    }
    // Sinematikte (yüz kemikleri olan baş) sakalın gövdesi ayrı bir kabuktur: tel tel dökülür, alt kenarı düz bitmez.
    if (full && rig) {
      m.set({ mat: MAT.BEARD });
      const lay = (off, cut, k0) => m.surf(56, 9, (u, v) => {
        const a = (u - .5) * 3.05, tip = .5 + .28 * Math.sin(u * 83 + cut) + .22 * Math.sin(u * 141 + 2 * cut);
        const w0 = section(20.4)(1) * extent(20.4), zt = Math.sin(a) * w0, top = 19.99 + 1.91 * (Math.abs(zt) / 2.16) ** 2.55 - .10 - cut * .34, y = lerp(top, 19.10, v * (.86 + .14 * tip));
        const f = section(y), z = Math.sin(a) * f(1) * extent(y), x = depth(y, z, Math.cos(a), f(2), f(3), f(4));
        const nar = ActorMotion.ease((v - .25) / .75), side = Math.cos(a) ** 2;   // aşağıya doğru daralır, yanlarda kısalır: çenenin biçimi kalır, düz bir önlük gibi durmaz
        const beard = ActorMotion.ease(beardEdge(y, z) + .5) * ActorMotion.ease((x + .6) / 1.6), dr = length * beard * ActorMotion.ease((20.1 - y) / .82) * (.90 + .24 * tip) * (.35 + .65 * side);
        const o = off * Math.sin(Math.min(1, v * 2.4) * Math.PI / 2) - cut * .05 * (1 - Math.min(1, v * 2.4));
        return [x + beard * (.057 + length * .17 * side) + o * Math.cos(a), y - dr, z * (1 + .07 * beard) * (1 - .30 * nar) + o * Math.sin(a), v, tip];
      }, ([x, y, z, v, tip]) => shade(hair, k0 - .16 * v + .10 * (tip - .5)), root, false);
      lay(.05, 0, -.05); lay(.10, 1, .02);
    }
    for (const side of [-1, 1]) {
      // Göz yuvasının içinde bombeli göz yüzeyi ve iki ayrı kapak.
      const eye = (u, v) => {
        const a = (u - 0.5) * 2, z = side * ((kid ? 0.97 : 0.90) + (kid ? 0.54 : 0.50) * a), h = 1 - a*a;
        const y = 22.0 + 0.033 * a + h * (kid ? v * .47 - .20 : v * (fem ? .306 : .295) - .124);
        const lens = (kid ? 2.215 : 2.151) - 0.195 * a - 0.156 * a*a - (kid ? 0.62 : 0.96) * (y - 22.0) ** 2;
        return [lerp(frontAt(y, z) + 0.012, lens, ActorMotion.ease(h * 1.7)), y, z];
      };
      // Oyun gözü gölgelendiricide boyar. Sinematikte iris ve ışık yansıması kapaklarla birlikte hareket eder.
      m.set({ mat: MAT.EYE, bone: rig ? rig.eye : 3 });
      m.surf(small ? 6 : 10, small ? 2 : 4, eye, C(rig ? '#d8c7aa' : L.eyes || '#3a2a1a'), [1.4, 22, side * 0.9], false);
      if (rig) {
        m.set({ bone: rig.iris });
        const iris = C(L.eyes || '#3a2a1a');
        m.surf(16, 5, (u, v) => {
          const a = u * Math.PI * 2, dz = (kid ? .225 : .163) * v * Math.cos(a), dy = (kid ? .208 : .143) * v * Math.sin(a);
          return [(kid ? 2.243 : 2.178) - side * .39 * dz - .62 * dz*dz - .96 * dy*dy, 22.02 + dy, side * (kid ? .96 : .9) + dz, v];
        }, ([x,y,z,v]) => v < .45 ? C('#170f0d') : shade(iris, v > .9 ? -.55 : .08), [1.4,22,side*.9], false);
        m.ell((kid ? 2.262 : 2.196) - side * .017, kid ? 22.105 : 22.072, side * (kid ? .96 : .9) + (kid ? .062 : .044), .016, kid ? .034 : .022, kid ? .034 : .022, C('#ffebc5'), { nu: 6, nv: 4 });
      }
      for (const top of [0, 1]) {
        m.set({ mat: MAT.LID, bone: rig ? (top ? rig.upperLid : rig.lowerLid) : 3 });
        m.surf(small ? 6 : 10, small ? 2 : 4, (u, v) => {
          const [x, y, z] = eye(u, top), a = (u - 0.5) * 2;
          const yy = lerp(y, 22 + (top ? (kid ? 0.56 : 0.47) : -0.52) + a * 0.04, v);
          const zz = z + side * a * 0.11 * v;
          const bulge = (1 - a*a) * Math.sin(Math.PI*v) * (top ? 0.042 : 0.065);
          return [lerp(x + 0.019, frontAt(yy, zz) - 0.042, v) + bulge - 0.06 * a**6 * v, yy, zz, v];
        }, ([x, y, z, v]) => {
          if (!v) return top ? (kid ? shade(dark, -.1) : dark) : shade(skin, kid ? -0.2 : -0.36);
          return shade(skin, top ? -0.055 : -0.02);
        }, [1.1, 22, side * 0.9], false);
      }
      m.set({ mat: MAT.FACE, bone: rig ? rig.brow : 3 });
      // Kaş kemiği üzerindeki kavis dış uca doğru incelir.
      m.surf(small ? 5 : 10, small ? 1 : 3, (u, v) => {
        const z = side * (kid ? 0.50 + u * 0.98 : 0.33 + u * 1.20);
        const y = 22.45 + (kid ? .36 : fem ? .11 : 0) + .137 * Math.sin(u * 3.35) + (v - .5) * (kid ? .078 : fem ? .092 : .154) * (1.05 - .85 * u);
        return [frontAt(y, z) + 0.027 + (kid ? 0.02 : 0.047) * Math.sin(v * Math.PI), y, z];
      }, kid ? mixc(hair, skin, .28) : dark, root, false);
      if (rig) m.set({ bone: 3 });
      if (!small) { if (kid) m.ell(frontAt(20.985, .2) + .01, 20.965, side * .205, .05, .026, .062, shade(skin, -0.6), { nu: 7, nv: 4 }); else m.ell(2.726, 21.027, side * 0.296, .085, .034, .09, shade(skin, -0.72), { nu: 7, nv: 4 }); }
    }
    const lipWidth = kid ? .55 : fem ? .72 : .78;
    const seam = a => 20.35 + .009 * a*a + .016 * Math.cos(a * 6);
    if (rig && L.mask !== 'bandana') {
      m.set({ bone: rig.mouth });
      m.surf(16, 3, (u, v) => {
        const a = u * 2 - 1, z = a * lipWidth, h = 1 - a*a;
        return [frontAt(seam(a), z) + .042 * h, 20.36 + (.009 + .009 * h) * (1 - v) - (.015 + .022 * h) * v, z];
      }, C('#341615'), root, false);
    }
    for (const top of [0, 1]) {
      if (rig && L.mask !== 'bandana') m.set({ bone: top ? rig.upperLip : rig.lowerLip });
      const lip = mixc(skin, kid ? [0.62, 0.24, 0.20] : [0.51, 0.158, 0.126], kid ? 0.42 : fem ? 0.53 : 0.34);
      m.surf(small ? 6 : 14, small ? 2 : 4, (u, v) => {
        const a = 2*u - 1, z = a * lipWidth, h = 1 - a*a;
        const y = seam(a) + v * h * (top ? 0.127 + 0.064 * bell(Math.abs(a) - 0.32, 0.24) : -0.178);
        return [frontAt(y, z) + h * (0.047 + 0.083 * Math.sin(v * Math.PI)) - 0.025 * v, y, z, v];
      }, ([x,y,z,v]) => !v ? shade(lip, -.61) : shade(lip, top ? -.15 : .025), root, false);
    }
    if (rig) m.set({ bone: 3 });
    if ([1, 2, 4, 6, 8].includes(bd)) for (const side of [-1, 1]) {
      m.set({ mat: MAT.BEARD });
      m.surf(small ? 6 : 12, small ? 2 : 5, (u, v) => {
        const z = side * (0.0 + u * (bd === 6 ? 1.31 : 1.02));
        const y = 20.733 - 0.57 * u*u + (bd === 6 ? .29 * u**6 : 0) + (v - .5) * (.255 + .185 * Math.sin(Math.PI*u)) * (1 - u**7);
        return [frontAt(y, z) + .02 + .125 * Math.sin(Math.PI*v) - .025 * u, y, z];
      }, hair, root, false);
    }
    if (L.hood) return;   // başa geçirilmiş çuval: saç ve kulak kumaşın içinde kalır
    // Ayrımın iki yanındaki saç alnı ve şakakları sarar.
    const hs = L.hairStyle, bare = !L.hat || L.hat === 'none', K = kid ? '' : hairKind(L), pulled = ['tail', 'braid', 'lowbun', 'topbun', 'plaits', 'slick', 'pomp'].includes(K);
    if (L.fem || hs !== 3) {
      const wave = K ? K === 'wavy' || K === 'curly' : hs === 4 || hs === 7, lift = bare ? (wave ? 0.65 : K === 'slick' ? 0.24 : pulled && K !== 'pomp' ? 0.2 : 0.39) : 0;
      const part = hs === 5 ? -0.88 : L.fem ? 0 : 0.78;
      m.set({ mat: MAT.LOCK });
      m.surf(small ? 22 : 40, small ? 5 : 9, (u, v) => {
        const a = (u - 0.5) * TAU, c = Math.cos(a), side = Math.sin(a);
        const temple = Math.abs(a);
        const fringe = (hs === 5 ? .30 * side : 0) + (kid ? (hs === 9 ? .25 : 0) : K === 'thin' ? .22 + .62 * bell(temple - .60, .30) : K === 'slick' ? .42 : pulled ? .20 : 0);
        const hairline = (kid ? 23.32 : 23.48) + fringe + .16 * bell(a - part, .18) - .24 * bell(a + .31, .43);
        const behind = (L.longHair ? 20.35 : K === 'bob' ? 20.1 : 20.84) + 1.58 * bell(temple - 1.56, .37);
        const edge = lerp(hairline, behind, ActorMotion.ease((temple - .68) / .67))
          - .68 * bell(temple - 1.22, .128);
        const t = Math.sin(v * Math.PI / 2), y = lerp(edge, topY, t), f = section(y);
        const curl = (wave ? .063 : .029) * Math.sin(13 * a + 5 * v);
        const sweep = Math.max(c, 0) * (0.065 + 0.11 * Math.cos(5*a + v*4));
        const thickness = (.15 + curl + sweep + .05 * Math.sin(v*Math.PI)) * (1 - v**5);
        const z = side * f(1) * extent(y), x = depth(y, z, c, f(2), f(3), f(4));
        const up = (K === 'pomp' && bare ? .95 * Math.max(0, c) ** 1.3 : K === 'side' && bare ? .26 * side : 0) * Math.sin(Math.PI * Math.min(1, v * 1.02)) ** .8;   // öne kabartma, yana tarama
        return [x + thickness * c - (K === 'slick' ? .16 * t * Math.max(0, c) : 0), y + t * (.14 + lift + up + curl*(1-t)), z + thickness * side];
      }, (p) => shade(hair, 0.038 * Math.sin(13 * Math.atan2(p[2], p[0]) + p[1])), [0, 22.2, 0]);
      // Saç ayrımından şakaklara doğru incelen, saç çizgisini kıran tutamlar.
      if (bare && !small && !pulled && K !== 'curly' && (kid ? hs !== 9 : K !== 'thin')) {
        for (const side of [-1, 1]) {
          const span = side < 0 ? part + 1.18 : 1.18 - part;
          m.surf(14, 4, (u, v) => {
            const a = part + side * u * span, c = Math.cos(a);
            const envelope = Math.sin(u * Math.PI);
            const y = 23.64 + (hs === 5 ? .22 * Math.sin(a) : 0) - .72 * u**3
              + .19 * Math.sin(4.8*u) - .31 * envelope * (1 - v) + .55 * v;
            const f = section(y), z = Math.sin(a) * f(1);
            const r = (.12 + .27 * Math.sin(v * Math.PI)) * envelope + .065;
            return [depth(y, z, c, f(2), f(3), 0) + r*c, y, z + r*Math.sin(a)];
          }, shade(hair,.025), [0,22,0], false);
        }
      }
      if (kid && L.fem) {
        // iki yandan örülmüş saç; biri hep kısa kalır (Peder Oakes'un anlattığı çocuk)
        for (const side of [-1, 1]) {
          const n = side < 0 ? 8 : 6;
          for (let i = 0; i < n; i++) m.ell(-.55 + .16 * i - .012 * i * i, 21.0 - .46 * i, side * (2.46 + .05 * i) + (i % 2 ? .10 : -.10), .40 - .018 * i, .34, .40 - .018 * i, shade(hair, i % 2 ? .05 : -.05), { nu: 8, nv: 5 });
          m.ell(-.55 + .16 * n - .012 * n * n, 21.0 - .46 * n, side * (2.46 + .05 * n), .24, .16, .24, C('#8a3a34'), { nu: 7, nv: 4 });
        }
      } else if (L.longHair) for (const side of [-1, 1]) {
        m.tube([-0.75, 23, side * 1.77], [-1.3, 19, side * 1.85], 0.69, 0.78, hair, { seg: 7 });
        if (wave) {
          m.tube([1.1, 23.3, side * 1.87], [0.72, 21.8, side * 2.18], 0.45, 0.38, hair, { seg: 7 });
          m.tube([0.72, 21.8, side * 2.18], [1.15, 20.25, side * 2.11], 0.38, 0.04, hair, { seg: 7 });
        }
      }
    }
    m.set({ mat: MAT.FACE });
    for (const side of [-1, 1]) {
      if (!small) {
        m.surf(12, 4, (u, v) => {
          const a = u * TAU, r = 1 - .46*v;
          return [.048 + .35 * r * Math.sin(a) - .075*Math.cos(a), 21.60 + .57*r*Math.cos(a),
            side * ((kid ? 2.44 : 2.33) + .155*Math.sin(v*Math.PI))];
        }, shade(skin, -.035), [.05, 21.6, side * 2.0]);
      }
      m.ell(0.05, 21.58, side * (kid ? 2.30 : 2.18), 0.39, 0.65, 0.29, skin, { nu: 8, nv: 5 });
      m.ell(0.19, 21.62, side * (kid ? 2.51 : 2.39), 0.20, 0.37, 0.09, shade(skin, -0.24), { nu: 6, nv: 4 });
    }
  }
  /* Saçın biçimi: katalogda seçilen her ad oyunda da ayrı görünür (js/data.js LOOKS.hairStyle, hairStyleF) */
  const HAIR_M = ['short', 'long', 'tail', 'bald', 'wavy', 'side', 'slick', 'curly', 'braid', 'thin'], HAIR_F = ['bob', 'long', 'topbun', 'lowbun', 'wavy', 'side', 'pomp', 'curly', 'braid', 'plaits'];
  const hairKind = (L) => (L.fem ? HAIR_F : HAIR_M)[L.hairStyle | 0] || 'short';
  /* saç çizgisinin dışına çıkan parçalar: topuz, kuyruk, örgü, bukle, küt kesim. Şapkalıyken tepedekiler enseye iner */
  function hairParts(m, L, hair, hatOn) {
    const K = hairKind(L), small = L.smallFace, tie = C(L.fem ? '#8a3a34' : '#3a2a20'), O = { nu: small ? 6 : 9, nv: small ? 4 : 6 };
    const bun = (x, y, r) => { m.ell(x, y, 0, r, r * .92, r * 1.06, shade(hair, -.05), O); if (!small) m.ell(x - .1, y + .12, 0, r * .62, r * 1.02, r * .55, shade(hair, .05), O); };
    // örgü: noktalar arasında sıra sıra düğüm, ucunda bağ
    const plait = (P, r0) => { let len = 0; for (let i = 1; i < P.length; i++) len += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1], P[i][2] - P[i - 1][2]); const n = Math.round(len / (r0 * (small ? 1.7 : 1.08))); for (let i = 0; i <= n; i++) { const t = i / n * (P.length - 1), k = Math.min(P.length - 2, Math.floor(t)), f = t - k, a = P[k], b = P[k + 1], r = r0 * (1 - .28 * i / n), q = i % 2 ? 1 : -1; m.ell(a[0] + (b[0] - a[0]) * f + q * .07, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f + q * .11, r, r * .86, r, shade(hair, q * .055), { nu: small ? 5 : 8, nv: small ? 3 : 5 }); } const e = P[P.length - 1]; m.ell(e[0], e[1] - r0 * .55, e[2], r0 * .42, r0 * .3, r0 * .42, tie, { nu: 6, nv: 4 }); m.ell(e[0], e[1] - r0 * 1.15, e[2], r0 * .36, r0 * .55, r0 * .36, hair, { nu: 6, nv: 4 }); };
    if (K === 'topbun') { if (hatOn) bun(-2.35, 20.95, .92); else bun(-1.05, 25.25, 1.28); }
    else if (K === 'pomp') bun(hatOn ? -2.35 : -2.0, hatOn ? 20.95 : 23.6, hatOn ? .92 : 1.12);
    else if (K === 'lowbun') bun(-2.45, 20.85, 1.1);
    else if (K === 'tail') { m.tube([-2.05, 21.5, 0], [-2.95, 20.2, 0], .52, .62, hair, { seg: 7 }); m.tube([-2.95, 20.2, 0], [-2.75, 17.3, 0], .62, .12, hair, { seg: 7 }); m.ell(-2.15, 21.45, 0, .42, .5, .6, tie, { nu: 7, nv: 5 }); }
    else if (K === 'braid') plait(L.fem ? [[-1.75, 20.6, .9], [-.6, 19.0, 2.35], [1.75, 17.4, 2.25], [2.15, 14.4, 1.9]] : [[-2.15, 21.2, 0], [-2.75, 19.4, 0], [-2.55, 15.6, 0]], L.fem ? .62 : .52);
    else if (K === 'plaits') for (const s of [-1, 1]) plait([[-.35, 21.1, s * 2.25], [.3, 19.2, s * 2.7], [1.95, 17.3, s * 2.35], [2.15, 14.8, s * 2.05]], .5);
    else if (K === 'bob') { m.ell(-1.05, 20.95, 0, 1.75, 2.0, 2.42, hair, { nu: 10, nv: 7 }); for (const s of [-1, 1]) { m.tube([.35, 23.2, s * 2.02], [.28, 20.3, s * 2.28], .55, .62, hair, { seg: 7 }); m.ell(.32, 20.2, s * 2.25, .72, .6, .55, hair, { nu: 7, nv: 5 }); } }
    else if (K === 'curly') {
      const rows = L.fem ? [[25.1, .95, .5], [24.2, 2.15, .85], [22.9, 2.6, .95], [21.5, 2.75, .98], [20.1, 2.7, .95], [18.9, 2.35, .8]] : [[25.0, 1.0, .5], [24.25, 2.1, .72], [23.1, 2.45, .72], [21.9, 2.5, .6]];
      rows.forEach(([y, R, r], j) => { if (hatOn && y > 22.4) return; const n = small ? 7 : 11; for (let i = 0; i < n; i++) { const a = (i + (j % 2) * .5) / n * TAU, c = Math.cos(a), face = y > 23.6 ? 2 : y > 22.5 ? .30 : .12; if (c > face) continue; const q = 1 + .16 * Math.sin(i * 5.3 + j * 2.1); m.ell(-.25 + R * .98 * c, y + .16 * Math.sin(i * 3.7 + j), R * Math.sin(a), r * q, r * q * .92, r * q, shade(hair, .06 * Math.sin(i * 2.9 + j * 4)), { nu: small ? 5 : 8, nv: small ? 3 : 5 }); } });
      if (!hatOn) for (const z of [-1.25, -.42, .42, 1.25]) m.ell(1.75 - Math.abs(z) * .22, 24.15 + .1 * Math.sin(z * 9), z, .62, .52, .56, shade(hair, .03 * Math.sin(z * 7)), { nu: small ? 5 : 8, nv: small ? 3 : 5 });
    }
  }
  // Yatay kesitler: yükseklik, derinlik yarıçapı, genişlik yarıçapı, merkez X ve Z.
  // Omuz, dirsek, kalça ve diz dikişlerinin iki tarafı aynı kesiti paylaşır.
  function garment(m, rows, segments, color, shape) {
    const mid = rows[rows.length >> 1];
    m.surf(segments, rows.length - 1, (u, v) => {
      const r = rows[Math.round(v * (rows.length - 1))], a = u * TAU;
      const p = [(r[3] || 0) + r[1] * Math.cos(a), r[0], (r[4] || 0) + r[2] * Math.sin(a)];
      return shape ? shape(p, a, v) : p;
    }, color, [mid[3] || 0, (rows[0][0] + rows[rows.length - 1][0]) / 2, mid[4] || 0]);
  }

  /* desenli kumaş: m'ye malzemeyi kurar. p: desen (1 çizgi, 2 ekose, 3 benek, 4 kuşak, 5 pötikare, 6 ince çizgi, 7 basma,
     8 zikzak; +10 ikinci rengi koyu); at: 0 giysi, 1 palto eteği, 2 panço (js/gl3d.js pattern) */
  const FABS = [0, .50, .34, .46, .30, .56, .62, .30, .40];
  const fab = (m, p, at = 0) => { const k = (p | 0) % 10, dk = (p | 0) >= 10; return m.set(k ? { mat: [40, 100, 110][at] + k - 1, wind: k === 4 ? ((p | 0) / 10 % 1) : dk ? .9 : .2, param: FABS[k] } : { mat: [MAT.SUIT, MAT.TAIL, MAT.PONCHO][at], wind: 0, param: 0 }); };
  // Bir kesitte ceketin sol ve sağ ön kenarları gömleğin bittiği yerden başlar.
  // Son sayı, gömleğin kesit üzerindeki yarı açıklık açısıdır.
  function jacket(m, L, coat, shirt, style) {
    const slim = L.fem ? 0.91 : 1, small = L.smallFace;
    const linen = style === 'linen' || style === 'overall', fur = style === 'fur', cav = style === 'cavalry', frock = style === 'frock', denim = style === 'denim';
    const trim = fur || denim ? mixc(coat,C('#e8cda4'),denim ? .8 : .58) : cav ? C('#d6a634') : frock ? shade(coat,-.42) : shade(coat,.10);
    const body = linen ? L.sp : L.cp;
    const rows = [
      [10.32, 2.37, 3.20, -.08, .22], [10.85, 2.43, 3.24, -.05, .18],
      [11.32, 2.32, 3.11, -.05, .155], [12.16, 2.29, 3.07, -.04, .15],
      [13.47, 2.44, 3.32, -.05, .18], [14.92, 2.60, 3.64, -.04, .235],
      [16.14, 2.53, 3.94, -.08, .30], [16.94, 2.28, 4.14, -.13, .36],
      [17.59, 1.98, 3.87, -.19, .41], [18.02, 1.6, 2.74, -.12, .47],
      [18.35, 1.29, 1.55, 0, .65],
    ];
    const chest = (i, a, offset = 0) => {
      const [y, rx, rz, x] = rows[i], c = Math.cos(a), s = Math.sin(a);
      const fold = (.081 * Math.sin(a * 9 + y * .67) + .038 * Math.cos(a * 14 - y * .72)) * bell(y - 12.6, 2.65);
      return [x + c * (rx * slim + offset + fold), y, s * (rz * slim + offset + fold)];
    };
    m.set({ bone: 2, mat: MAT.SUIT });
    const center = [0, 14.4, 0], N = rows.length - 1;
    const panel = (n, fn, color) => m.surf(n, N, (u, v) => {
      const i = Math.round(v * N);
      return fn(i, rows[i][4], u);
    }, color, center, false);
    fab(m, body); panel(small ? 14 : 24, (i, gap, u) => chest(i, gap + (TAU - 2*gap)*u),
      ([x,y,z]) => shade(coat, -.12 * bell(y-10.8, .5) - .12 * bell(Math.abs(z)-3.2, .52) * bell(y-15.9, 1.2)));
    fab(m, L.sp); panel(6, (i, gap, u) => chest(i, (2*u - 1)*gap, -.065 * Math.sin(u*Math.PI)),
      ([x,y,z]) => shade(shirt, -.095 * Math.min(1, Math.abs(z)) - .12 * bell(y-10.6, .52)));
    panel(2, (i, gap, u) => chest(i, (u-.5)*.109, -.015), shade(shirt, .045));
    panel(1, (i, gap, u) => chest(i, -.059 + u*.014, -.01), shade(shirt,-.245)); fab(m, 0);
    for (const side of [-1, 1]) {
      // Kıvrılan klapa, yaka çentiği ve gömleğin iki ucu.
      if (!linen && style !== 'poncho') {
        const widths = [.02,.055,.064,.096,.16,.239,.315,.355,.17,.275,.12];
        panel(4, (i, gap, u) => chest(i, side*(gap + widths[i]*u), .044 + (fur ? .27 : .093)*Math.sin(Math.PI*u)),
          ([x,y]) => y > 17.35 ? shade(trim,.036) : trim);
        panel(1, (i, gap, u) => chest(i, side*(gap + .022*u), .054), shade(coat,-.46));
        panel(1, (i, gap, u) => chest(i, side*(gap + widths[i] + .025*u), .046), shade(coat,-.24));
      }
      m.surf(3,3,(u,v) => {
        const i = 10-Math.round(v*3);
        const a = lerp(.066 + .61*u,.26,v);
        return chest(i,side*a,.117 + .058*Math.sin(u*Math.PI));
      }, ([x,y]) => shade(shirt,y < 17.2 ? -.115 : .034),center,false);
      if (!small) {
        // Omuz robası ve göğüs cebi gövdenin kıvrımında kalır.
        m.surf(6,2,(u,v) => {
          const i = 6 + Math.round(v*2);
          const p = chest(i, side*(.63 + u*.76),.046);
          p[1] -= .22*Math.sin(u*Math.PI)*(1-v);
          return p;
        },shade(coat,.048),center,false);
        if (style !== 'poncho') {
          m.surf(6,3,(u,v) => {
            const i = 4 + Math.round(v*2);
            const p = chest(i,side*(.504+.388*u),.083);
            p[1] += .22 - .32*Math.sin(Math.PI*u)*(1-v) - .73*v;
            return p;
          }, shade(coat,-.038),center,false);
          m.surf(6,2,(u,v) => {
            const p = chest(5,side*(.49+.411*u),.155);
            p[1] += .61 - (.35+.27*Math.sin(Math.PI*u))*v;
            return p;
          },([x,y]) => shade(coat,y<15.2 ? -.17 : .095),center,false);
          const button = chest(5, side*.695, .155);
          button[1] += .218;
          m.ell(...button,.083,.085,.085,BRASS,{nu:5,nv:3});
        }
      }
    }
    // Düğmeler gömlek patının yerel kesitini izler.
    if (!cav) for (const i of [3,4,5,6,7]) {
      const p = chest(i, 0, .028);
      m.ell(...p, .077, .117, .117, mixc(shirt, INK, .63), { nu: 6, nv: 3 });
    }
    garment(m, [[18.16,1.42,1.59],[18.51,1.3,1.44],[18.55,1.09,1.18]], 16,
      shade(shirt,-.12), (p,a) => { p[1] -= .43*Math.max(0,Math.cos(a))**8; return p; });
    if (fur) garment(m,[[17.68,1.96,2.62],[18.1,2.02,2.58],[18.67,1.62,1.86],[18.73,1.14,1.28]],
      20,trim,(p,a) => { p[1] += .091*Math.sin(a*11)-.58*Math.max(0,Math.cos(a))**4; return p; });
    dressUp(m, L, { chest, coat, shirt, style, small, center, cav, frock, denim });
    if (style === 'poncho') {
      // Ters V kesimli kenar ve ön yüzde iki dokuma şerit.
      fab(m, L.cp, 2); m.set({ flags: F.TWOSIDED });
      const hem = [0,.035,.07,.12,.16,.20,.42,.67,.84,.90,.94,.97,.99,1];
      m.surf(32,hem.length-1,(u,v) => {
        const a = u*TAU, t = hem[Math.round(v*(hem.length-1))], c = Math.cos(a), z = Math.sin(a);
        const r = 1 - t**10, fold = .105*Math.sin(a*14+.52*t)*r;
        const y = lerp(11.2+2.25*Math.abs(z),18.52,t);
        return [c*(1.38+1.68*r + fold),y,z*(1.54+4.34*r+fold),t];
      }, ([x,y,z,t]) => t===.035 || t===.16 ? C('#dab77b') : t<.16 ? shade(coat,-.36) : coat, center);
      fab(m, 0); m.set({ flags: 0 });
    }
  }

  /* gömleğin ve ceketin üstündekiler: askı, tulum önlüğü, yelek, süvari ceketinin düğmeleri, boyundaki fular, papyon, kravat */
  function dressUp(m, L, o) {
    const { chest, coat, shirt, small, center, cav, frock } = o, strip = (i0, i1, ang, w, off, col) => m.surf(1, i1 - i0, (u, v) => { const i = i0 + Math.round(v * (i1 - i0)); return chest(i, ang(i) + (u - .5) * w, off); }, col, center, false);
    const over = L.susp || (o.style === 'overall' ? L.pants : 0);
    if (over && (o.style === 'linen' || o.style === 'overall')) {   // askı: belden omza, omuzda birleşir
      const c = C(over), bib = o.style === 'overall';
      m.set({ mat: bib ? MAT.SUIT : MAT.HIDE });
      for (const sd of [-1, 1]) { const t = i => (Math.max(0, i - 4) / 5) ** 2.2; strip(0, 9, i => sd * (.40 + .92 * t(i)), bib ? .17 : .12, .10, c); strip(0, 9, i => sd * (Math.PI - .34 - .98 * t(i)), bib ? .17 : .12, .10, c); if (!small) for (const i of [bib ? 6 : 1]) { const p = chest(i, sd * .42, .16); m.ell(...p, .09, .15, .15, BRASS, { nu: 6, nv: 3 }); } }
      if (bib) { m.set({ mat: MAT.SUIT }); m.surf(8, 6, (u, v) => { const i = Math.round(v * 6); return chest(i, (u - .5) * (1.5 - .06 * i), .085); }, ([x, y, z]) => shade(c, y > 15.9 ? .10 : 0), center, false); if (!small) m.surf(4, 1, (u, v) => { const p = chest(4, (u - .5) * .66, .15); p[1] += (v - .35) * 1.3; return p; }, shade(c, -.14), center, false); }
    }
    if (frock || L.vestC) {   // ceketin altındaki yelek: V yaka, saat zinciri
      const c = C(L.vestC || '#6a2f2a'); fab(m, L.vestP); m.surf(6, 6, (u, v) => { const i = Math.round(v * 6); return chest(i, (u - .5) * 2 * (.16 + .25 * Math.min(1, (6.4 - i) / 3.2)) * (i > 5 ? .8 : 1.2), .012); }, c, center, false); fab(m, 0);
      if (!small) { for (const i of [2, 3, 4]) { const p = chest(i, 0, .05); m.ell(...p, .07, .11, .11, BRASS, { nu: 5, nv: 3 }); } m.tube(chest(3, .04, .06), chest(2, .34, .16), .05, .05, BRASS, { seg: 4 }); }
    }
    if (cav) {   // kapalı ön, çift sıra pirinç düğme
      m.surf(6, 8, (u, v) => { const i = Math.round(v * 8); return chest(i, (u - .5) * 1.1, .03); }, coat, center, false);
      for (const sd of [-1, 1]) for (const i of [2, 3, 4, 5, 6]) { const p = chest(i, sd * (.16 + .03 * i), .08); m.ell(...p, .09, .15, .15, BRASS, { nu: 6, nv: 3 }); }
    }
    const t = L.tie | 0; if (!t) return;
    const c = C(L.tieC || '#2a2024'), f = (y, z, d = 0) => [1.62 + (18.2 - y) * .62 - Math.max(0, 17 - y) * .37 + d, y, z];
    m.set({ mat: MAT.SUIT });
    if (t === 1) { for (const sd of [-1, 1]) m.tube(f(17.9, sd * .22), f(15.2, sd * .26, .14), .075, .06, c, { seg: 4 }); m.ell(...f(17.2, 0, .14), .12, .26, .22, BRASS, { nu: 6, nv: 4 }); }                                            // ip kravat
    else if (t === 2) { for (const sd of [-1, 1]) m.ell(...f(17.78, sd * .52, .12), .16, .32, .44, c, { nu: 7, nv: 4 }); m.ell(...f(17.78, 0, .16), .17, .2, .16, shade(c, .12), { nu: 5, nv: 3 }); }                                        // papyon
    else if (t === 3) {   // boyuna bağlı fular: halka, önde üçgen
      fab(m, L.tieP); garment(m, [[17.75, 1.66, 1.92], [18.2, 1.62, 1.78], [18.75, 1.42, 1.5], [18.95, 1.2, 1.26]], small ? 10 : 16, c, (p, a) => { p[1] -= .34 * Math.max(0, Math.cos(a)) ** 6; const q = .05 * Math.sin(a * 9); p[0] += q; p[2] += q; return p; });
      m.surf(6, 3, (u, v) => { const w = (1 - v) * 1.15; return f(17.95 - 2.1 * v, (u - .5) * 2 * w, .16 + .10 * Math.sin(u * Math.PI)); }, ([x, y]) => shade(c, y < 16.4 ? -.1 : 0), center, false); fab(m, 0); m.ell(...f(17.92, 0, .22), .26, .3, .34, shade(c, -.08), { nu: 7, nv: 4 });
    } else if (t === 4) { fab(m, L.tieP); m.surf(2, 6, (u, v) => { const i = 9 - Math.round(v * 6), w = i > 8 ? .10 : .07 + .05 * v; return chest(i, (u - .5) * 2 * w, .055 + .03 * Math.sin(u * Math.PI)); }, c, center, false); fab(m, 0); m.ell(...f(17.85, 0, .06), .17, .25, .24, shade(c, .06), { nu: 6, nv: 4 }); }   // kravat
    else if (t === 5) garment(m, [[18.12, 1.5, 1.7], [18.62, 1.32, 1.46], [18.72, 1.1, 1.2]], small ? 10 : 14, ([x, y, z]) => (x > .6 && Math.abs(z) < .6 ? C('#efe9da') : C('#17161a')), (p, a) => { p[1] -= .36 * Math.max(0, Math.cos(a)) ** 8; return p; });   // rahip yakası
  }

  /* etek: iki bacağa bağlı iki geniş kesit; ortada üst üste biner, yürürken, otururken ve at üstünde bacakla gider */
  function skirt(m, L, small) {
    const c = C(L.pants), n = small ? 10 : 18, hem = L.skirt === 2 ? 3.4 : 1.15, ap = L.apron ? C(L.apron) : null, ruf = !small && L.skirt === 3;
    m.set({ bone: 1 }); fab(m, L.pp); garment(m, [[8.2, 2.62, 3.72, -.1], [9.4, 2.46, 3.5, -.08], [10.2, 2.36, 3.24, -.08], [10.5, 2.2, 3.05, -.08]], small ? 12 : 20, c);
    for (const sd of [-1, 1]) {
      const leg = sd < 0 ? 8 : 10, fold = (p, a, v) => { const q = (.05 + .11 * v) * Math.sin(a * 7 + sd); p[0] += q * Math.cos(a); p[2] += q * Math.sin(a); return p; };
      const R1 = [[5.25, 2.46, 2.72, .10, sd * 1.12], [6.8, 2.36, 2.62, .02, sd * 1.12], [8.3, 2.24, 2.46, -.04, sd * 1.12], [9.7, 2.08, 2.12, -.08, sd * 1.14]], R2 = [[hem, 3.06, 3.26, .16, sd * 1.16], [hem + .5, 3.0, 3.2, .16, sd * 1.16], [Math.max(3.6, hem + 1), 2.66, 2.92, .13, sd * 1.14], [5.25, 2.46, 2.72, .10, sd * 1.12]];
      const col = ([x, y]) => shade(c, y < hem + .3 ? -.16 : ruf && y < hem + 1 ? .10 : -.03);
      fab(m, L.pp); m.set({ flags: F.TWOSIDED, bone: leg }); garment(m, R1, n, col, (p, a) => fold(p, a, .4)); m.set({ bone: leg + 1 }); garment(m, R2, n, col, (p, a, v) => fold(p, a, 1 - v * .5));
      if (ap) for (const [b, R] of [[leg, R1], [leg + 1, R2.slice(b0(hem))]]) { m.set({ bone: b, mat: MAT.SUIT, wind: 0, param: 0 }); m.surf(6, R.length - 1, (u, v) => { const r = R[Math.round(v * (R.length - 1))], a = lerp(sd > 0 ? -.72 : -.9, sd > 0 ? .9 : .72, u); return [r[3] + (r[1] + .2) * Math.cos(a), r[0], r[4] + (r[2] + .2) * Math.sin(a)]; }, ap, [0, 5, sd * 1.4], false); }
      m.set({ flags: 0 }); fab(m, 0); boots(m, sd, L._ank ? (sd < 0 ? 12 : 13) : leg + 1, small, L.boot);
    }
    if (ap) { m.set({ bone: 1, mat: MAT.SUIT }); m.surf(8, 2, (u, v) => { const a = (u - .5) * 1.9, y = 8.2 + v * 2.2; return [-.08 + (2.72 - .2 * v) * Math.cos(a), y, (3.82 - .5 * v) * Math.sin(a)]; }, ap, [0, 9, 0], false); }
  }
  const b0 = (hem) => (hem > 3 ? 0 : 1);
  /* bele bağlı önlük (pantolon üstüne): palto eteği gibi öndeki bacağa uyar; göğüslüğü yelekle birlikte iner */
  function apronOn(m, L, small) {
    const c = C(L.apron); m.set({ bone: 1, mat: MAT.TAIL, flags: F.TWOSIDED });
    for (const sd of [-1, 1]) m.surf(5, 5, (u, v) => { const a = sd * (u * 1.05), y = 10.6 - 5.4 * v; return [-.05 + (2.62 + .42 * v) * Math.cos(a), y, (3.5 + .35 * v) * Math.sin(a) + sd * .02]; }, ([x, y]) => shade(c, y < 5.7 ? -.12 : 0), [0, 8, 0], false);
    m.set({ flags: 0 });
  }

  function waist(m, L, pants, coat, style) {
    const slim = L.fem ? .91 : 1, small = L.smallFace;
    m.set({ bone: 1 }); fab(m, L.pp);
    garment(m, [[7.45,.76,1.48,-.3],[7.92,1.59,2.98,-.24],[8.71,2.12,3.29,-.21],
      [9.52,2.32*slim,3.32,-.12],[10.4,2.34*slim,3.18*slim,-.08],[10.64,2.23*slim,3.10*slim,-.08]],
      small ? 12 : 18, pants); fab(m, 0);
    if (L.apron && !L.skirt) apronOn(m, L, small);
    const line = a => 10.14 - .21*Math.cos(a) + .054*Math.sin(a);
    function belt(a, h, lift) {
      return [-.08 + (2.42*slim + lift)*Math.cos(a), line(a) + h, (3.31*slim + lift)*Math.sin(a)];
    }
    m.set({ mat: MAT.HIDE });
    const rim = [[-.40,-.07],[-.42,.06],[-.36,.136],[.35,.136],[.42,.07],[.4,-.07]];
    m.surf(small ? 16 : 24, 5, (u,v) => belt(u*TAU, ...rim[Math.round(v*5)]),
      ([x,y,z]) => shade(LEATHER, y > 10.45 ? .085 : -.13), [0,10,0]);
    for (const a of [-2.38, -1.33, -.56, .56, 1.33, 2.38]) {
      m.surf(2, 4, (u,v) => belt(a + (u-.5)*.12, (v-.5)*1.13, .045 + .184*Math.sin(v*Math.PI)),
        shade(LEATHER, .14), [0,10,0], false);
    }
    // Oval, pirinç kenarlı toka ve koyu deri dil.
    if (!small) for (const h of [-.303,.303]) {
      m.surf(32,1,(u,v) => belt(u*TAU,h+v*.034,.163),shade(LEATHER,.31),[0,10,0]);
    }
    const bx = 2.42*slim+.13;
    m.ell(bx, line(0), 0, .16, .50, .79, BRASS, {nu: 12, nv: 6});
    m.ell(bx+.073, line(0), 0, .125, .35, .6, shade(LEATHER,-.29), {nu: 10, nv: 5});
    m.tube([bx+.202,line(0),-.54],[bx+.202,line(0),.17],.07,.05,BRASS,{seg: 5});
    if (!small) for (const a of [.34,.45,-.36]) m.ell(...belt(a,0,.13),.073,.083,.083,BRASS,{nu: 5,nv: 3});
    if (!L.coatLen || style === 'vest' || style === 'poncho') return;
    fab(m, L.cp, 1); m.set({ flags: F.TWOSIDED });
    const length = 2.45 + Math.min(1.4, L.coatLen)*4.45;
    for (const side of [-1,1]) {
      // İki ayrı etek parçası, ön açıklık ve arkada yırtmaç.
      m.surf(small ? 7 : 12, 5, (u,v) => {
        const a = side*lerp(.53 + .38*v, Math.PI - .045*v*v, u);
        const flare = .49*v + .105*v*Math.sin(8*a + .65*v);
        return [-.21 - .38*v + (2.55*slim+flare)*Math.cos(a),
          10.71 - length*v + v*(.58*bell(u,.16)+.55*bell(u-1,.18)),
          (3.54*slim + flare + .33*v)*Math.sin(a)];
      }, shade(coat,-.055), [0,8,0], false);
    }
    fab(m, 0); m.set({ flags: 0 });
  }

  function boots(m, side, ankle, small, col) {
    const z = side * 1.85, n = small ? 8 : 12, bc = col ? C(col) : BOOT;
    const sole = C('#271c17'), trim = col ? shade(bc, .3) : C('#795033'), leather = shade(bc,.044);
    m.set({ bone: side < 0 ? 9 : 11, mat: MAT.HIDE });
    // Dar bilek, bele doğru açılan konç ve iki yanda yukarı kıvrılan ağız.
    garment(m, [[.88,.78,.69,.02,z],[1.48,.89,.79,.07,z],[1.65,.97,.86,.055,z],
      [1.81,.88,.8,.05,z],[2.27,.96,.86,.06,z],[3.36,1.13,1,.09,z],
      [3.51,1.17,1.05,.09,z],[3.63,1.12,1.02,.09,z],[3.64,1,.92,.09,z]], n,
      ([x,y]) => y > 3.5 ? trim : leather,
      (p,a,v) => { p[1] += .33 * Math.sin(a)**2 * ActorMotion.ease((v-.48)*3); return p; });
    if (!small) {
      // Koncun dış dikişi ve çift sıra deri şerit.
      const center = [.09,2.6,z];
      m.surf(2,4,(u,v) => [(.07+.18*(u-.5)),1.7+2.23*v,z+side*(.88+.18*v)],trim,center,false);
      for (const h of [2.96,3.13]) m.surf(12,1,(u,v) => {
        const a=u*TAU;
        return [.09+1.15*Math.cos(a),h+.38*Math.sin(a)**2+.059*v,z+1.03*Math.sin(a)];
      }, shade(leather,.18),center);
    }
    m.set({ bone: ankle });
    // Boyuna kalıp: X, en, taban yüksekliği ve sayanın tepesi.
    const last = [[-1.04,0,.32,1.05],[-.92,.62,.32,1.4],[-.57,.82,.32,1.61],
      [.11,.85,.32,1.72],[.62,.82,.26,1.47],[1.12,.85,.08,1.1],
      [1.6,.91,0,.92],[2.05,.80,0,.83],[2.42,.54,.075,.74],[2.64,.2,.17,.59],[2.68,0,.21,.49]];
    const center = [.7,.61,z], steps = last.length-1;
    const upper = (u,v) => {
      const [x,w,base,top] = last[Math.round(u*steps)], a = Math.PI*v;
      const h = base + .23 + (top-base-.23)*Math.sin(a)**.69;
      return [x,h,z + w*Math.cos(a)];
    };
    m.surf(steps,n/2,upper, ([x,y]) => x>1.5 && y>.56 ? shade(leather,.055) : leather, center, false);
    if (!small) m.surf(n,1,(u,v) => {
      const pt=upper(.6,u);
      return [pt[0]+.048*v,pt[1]+.023,pt[2]];
    },shade(leather,-.47),center,false);
    // Kavisli kösele ve topuk birbirinden ayrı. Ayak kemeri yerde sürünmez.
    for (const s of [-1,1]) {
      m.surf(steps,3,(u,v) => {
        const [x,w,h] = last[Math.round(u*steps)];
        return [x,h+.24*v,z+s*w*(1+.05*Math.sin(Math.PI*v)),v];
      }, ([x,y,z,v]) => v > .65 ? trim : sole,center,false);
    }
    m.surf(steps,1,(u,v) => {
      const [x,w,h] = last[Math.round(u*steps)];
      return [x,h,z+(2*v-1)*w];
    },sole,center,false);
    garment(m, [[0,.01,.01,-.39,z],[0,.56,.68,-.39,z],[.29,.64,.76,-.36,z],[.38,.62,.74,-.36,z]],
      n,sole);
  }

  function trousers(m, side, ankles, small, pants, L) {
    const leg = side < 0 ? 8 : 10, n = small ? 8 : 12;
    m.set({ bone: leg }); fab(m, L.pp);
    const seam = [5.25,1.08,1.02,.24,side*1.8];
    const fabric = ([x,y,z]) => shade(pants, -.13*bell(y-4.85,.16) + .043*bell(y-5.36,.19)
      - .10*bell(y-3.95,.16) - .14*bell(y-8.44,.4));
    garment(m, [seam,[5.68,1.17,1.09,.19,side*1.8],[6.69,1.33,1.25,.05,side*1.79],
      [7.88,1.56,1.43,-.02,side*1.74],[8.89,1.65,1.51,-.04,side*1.71],
      [9.52,1.35,1.23,-.11,side*1.63],[9.79,.68,.87,-.14,side*1.62]], n, fabric);
    m.set({ bone: leg + 1 });
    garment(m, [[3.19,.96,.89,.08,side*1.83],[3.86,1.03,.97,.11,side*1.83],
      [4.04,1.14,1.05,.11,side*1.82],[4.27,1.08,1,.13,side*1.81],
      [4.83,1,1,.17,side*1.8],[5.02,1.1,1.04,.21,side*1.8],seam], n, fabric); fab(m, 0);
    if (L.chaps) {   // deri tozluk: bacağın dışında ve önünde, kenarı saçaklı
      const c = C(L.chaps), R = [[9.4, 1.75, 1.6, -.02, side * 1.7], [7.8, 1.78, 1.66, 0, side * 1.74], [6.4, 1.6, 1.52, .08, side * 1.79], [5.25, 1.36, 1.3, .22, side * 1.8]], Q = [[5.25, 1.36, 1.3, .22, side * 1.8], [4.1, 1.5, 1.42, .12, side * 1.82], [2.6, 1.72, 1.66, .06, side * 1.84], [1.5, 1.86, 1.8, .04, side * 1.85]];
      for (const [b, W] of [[leg, R], [leg + 1, Q]]) { m.set({ bone: b, mat: MAT.SUIT, flags: F.TWOSIDED }); m.surf(8, 3, (u, v) => { const r = W[Math.round(v * 3)], a = side * lerp(-.55, 2.35, u); return [r[3] + r[1] * Math.cos(a), r[0], r[4] + r[2] * Math.sin(a)]; }, ([x, y, z]) => shade(c, .05 * Math.sin(y * 5)), [0, 5, side * 1.8], false); if (!small) for (let k = 0; k < 5; k++) { const v = k / 5, i = Math.min(2, Math.floor(v * 3)), r = W[i].map((q, j) => lerp(q, W[i + 1][j], v * 3 - i)), a = side * 2.35, x = r[3] + r[1] * Math.cos(a), z = r[4] + r[2] * Math.sin(a); m.tube([x, r[0], z], [x - .55, r[0] - .75, z + side * .25], .09, .03, shade(c, -.1), { seg: 3, caps: false }); } }
      m.set({ flags: 0 });
    }
    boots(m,side,ankles ? (side < 0 ? 12 : 13) : leg+1,small,L.boot);
  }

  function sleeve(m, side, small, coat, shirt, skin, L) {
    const arm = side < 0 ? 4 : 6, n = small ? 8 : 10, st = L.outfit, pt = st === 'vest' || st === 'poncho' || st === 'linen' || st === 'overall' ? L.sp : L.cp;
    const elbow = [13.2,1.02,.92,.24,side*4.45];
    m.set({ bone: arm }); fab(m, pt);
    garment(m, [elbow,[13.56,1.14,1.01,.20,side*4.4],[14.83,1.14,1.08,.05,side*4.3],
      [16.35,1.28,1.17,-.10,side*4.11],[17.13,1.21,1.17,-.12,side*3.95],
      [17.64,.93,.94,-.13,side*3.70],[17.93,.32,.29,-.16,side*3.27]], n, coat);
    if (st === 'fringe' && !small) { fab(m, 0); for (const [b, y0, y1] of [[arm, 13.6, 16.9], [arm + 1, 10.9, 13]]) { m.set({ bone: b }); for (let k = 0; k < 6; k++) { const y = lerp(y0, y1, k / 5), x = lerp(-.55, -1.25, (y - 10.9) / 6), z = side * lerp(4.75, 4.45, (y - 10.9) / 6); m.tube([x, y, z], [x - .5, y - 1.35, z + side * .12], .10, .03, shade(coat, .10), { seg: 3, caps: false }); } } fab(m, pt); }
    m.set({ bone: arm+1 });
    garment(m, [[10.29,.83,.78,.5,side*4.55],[10.79,.92,.84,.49,side*4.54],
      [10.88,.87,.82,.47,side*4.54],[11.94,1.03,.93,.38,side*4.52],
      [12.82,1.12,1.02,.32,side*4.45],[13.03,1,.92,.28,side*4.45],elbow],
      n, ([x,y]) => (st === 'cavalry' && y < 10.9 ? C('#d6a634') : shade(coat, y < 10.84 ? -.21 : -.10*bell(y-13,.11)))); fab(m, 0);
    garment(m, [[9.9,.49,.45,.52,side*4.55],[9.9,.68,.64,.52,side*4.55],[10.38,.81,.75,.51,side*4.55]], n, shirt);
    if (!small) {
      m.ell(.73,10.57,side*5.39,.115,.105,.075,BRASS,{nu:6,nv:3});
    }
    m.set({ mat: MAT.FACE });
    if (L.glove) { skin = C(L.glove); m.set({ mat: MAT.HIDE }); }
    m.ell(.6,9.27,side*4.55,.78,1.01,.63,skin,{nu:n,nv:6});
    m.ell(1.17,9.4,side*4.23,.37,.59,.34,shade(skin,-.055),{nu:6,nv:4});
  }

  /* battaniyeye sarılı küçük çocuk (sinematik): dar omuz, ince boyun; iki yumruğuyla battaniyeyi önünde tutar. L.wrap 1: at
     sırtında (kalçaya kadar), 2: ayakta (baldıra kadar; altından uzun gömlek ve çizmeler görünür) */
  function kidWrap(m, L, coat, shirt, skin) {
    const sit = L.wrap === 1, hem = sit ? 8.7 : 5.3, mid = [0, 13, 0];
    m.set({ bone: 1, mat: MAT.SUIT, flags: 0 });
    if (!sit) garment(m, [[3.7, 2.42, 2.75], [5.2, 2.46, 2.80], [8, 2.34, 2.72], [10.8, 2.1, 2.55]], 22, shirt, (p, a, v) => { const f = .13 * Math.sin(a * 9 + 1) * (1 - v); p[0] += f * Math.cos(a); p[2] += f * Math.sin(a); return p; });
    m.set({ bone: 2 });
    garment(m, [[10.2, 2.1, 2.55], [13, 2.1, 2.5], [16.2, 1.85, 2.35], [17.5, 1.35, 1.75], [18.1, .92, 1.0], [18.35, .86, .92]], 18, shirt);
    m.set({ mat: MAT.PONCHO, flags: F.TWOSIDED });
    // boyundan omuza, omuzdan eteğe: yükseklik, ön-arka ve yan yarıçap, öndeki açıklık (yarım açı). Yaka kıvrılıp kalınlaşır,
    // açıklık yumrukların tuttuğu yerde kapanır, aşağıda bir kenar ötekinin üstüne biner
    const R = [[17.55, 1.34, 1.50, .95], [18.20, 1.52, 1.78, .92], [18.52, 1.82, 2.18, .88], [18.40, 2.14, 2.58, .82], [17.95, 2.34, 3.02, .72], [17.2, 2.50, 3.50, .56], [16.2, 2.66, 3.80, .36], [15.0, 2.80, 3.92, .13], [14.0, 2.90, 3.94, 0], [12.4, 3.04, 3.98, -.05], [lerp(12.4, hem, .5), 3.24, 4.08, -.08], [hem + .5, 3.44, 4.22, -.10], [hem, 3.48, 4.26, -.10]], N = R.length - 1;
    const drape = (i, u) => {
      const [y, rx, rz, gap] = R[i], a = gap + (TAU - 2 * gap) * u, c = Math.cos(a), z = Math.sin(a), k = Math.max(0, (i - 4) / (N - 4));
      const fold = k * (.17 * Math.sin(a * 7 + .8) + .12 * Math.sin(a * 13 - y * .22)) + (i < 5 ? .06 * Math.sin(a * 9) : 0), over = gap < .2 ? .20 * (1 - u) ** 6 : 0, pinch = -.22 * bell(Math.min(u, 1 - u), .07) * bell(y - 14.3, 1.7);
      const r = fold + over + pinch, dip = -.55 * bell(Math.min(u, 1 - u), .16) * (i < 6 ? 1 : 0) + (i >= N - 1 ? .24 * Math.sin(a * 5 + 1.3) : 0);
      return [c * (rx + r) + .05, y + dip, z * (rz + r)];
    };
    m.surf(48, N, (u, v) => drape(Math.round(v * N), u), ([x, y, z]) => (y < hem + 1.3 && y > hem + .75 ? shade(coat, .24) : shade(coat, .03 - .13 * bell(Math.abs(z) - 2.6, .8) * bell(y - 17.9, .8) - (y < 14.5 ? .05 : 0))), mid);
    m.set({ mat: MAT.SOLID, flags: 0 });
    for (const u of [0, 1]) for (let i = 0; i < 8; i++) m.tube(drape(i, u), drape(i + 1, u), .13, .13, shade(coat, .10), { seg: 5, caps: false });   // dokunmuş kenar
    m.set({ mat: MAT.FACE, flags: 0 });
    for (const side of [-1, 1]) {
      const y = 14.55 + side * .42, z = side * .66 + .05, x = 2.92;
      m.ell(x, y, z, .66, .68, .64, skin, { nu: 12, nv: 8 });
      for (let i = 0; i < 4; i++) m.ell(x + .46, y + .40 - i * .26, z - side * .14, .22, .15, .40, shade(skin, -.03 - .02 * i), { nu: 7, nv: 5 });
      m.ell(x + .28, y + .62, z - side * .24, .34, .18, .20, shade(skin, -.02), { nu: 7, nv: 5 });
    }
  }

  /* mahkûm giysisinin koyu şeritleri: gövdede, kollarda ve paçalarda kumaşın üstüne oturan halkalar */
  const CON_BODY = [[10.32, 2.37, 3.20, -.08], [12.16, 2.29, 3.07, -.04], [13.47, 2.44, 3.32, -.05], [14.92, 2.60, 3.64, -.04], [16.14, 2.53, 3.94, -.08], [16.94, 2.28, 4.14, -.13], [17.59, 1.98, 3.87, -.19]];
  const CON_ARM = [[10.29, .83, .78, .5, 4.55], [11.94, 1.03, .93, .38, 4.52], [13.2, 1.02, .92, .24, 4.45], [14.83, 1.14, 1.08, .05, 4.3], [16.35, 1.28, 1.17, -.10, 4.11], [17.13, 1.21, 1.17, -.12, 3.95]];
  const CON_LEG = [[3.19, .96, .89, .08, 1.83], [4.27, 1.08, 1, .13, 1.81], [5.25, 1.08, 1.02, .24, 1.8], [6.69, 1.33, 1.25, .05, 1.79], [7.88, 1.56, 1.43, -.02, 1.74], [8.89, 1.65, 1.51, -.04, 1.71]];
  function convictBands(m, small) {
    const col = C('#2c2d33'), at = (R, y) => { let k = 0; while (k < R.length - 2 && R[k + 1][0] < y) k++; const a = R[k], b = R[k + 1], u = Math.max(0, Math.min(1, (y - a[0]) / (b[0] - a[0]))); return a.map((v, i) => v + (b[i] - v) * u); };
    const band = (R, bone, y, h, sd, n) => { const a = at(R, y), b = at(R, y + h), o = 0.085; m.set({ bone, mat: MAT.SUIT }); m.surf(n, 1, (u, v) => { const q = v < 0.5 ? a : b, t = u * TAU; return [q[3] + Math.cos(t) * (q[1] + o), q[0], (q[4] || 0) * sd + Math.sin(t) * (q[2] + o)]; }, col, [a[3], y + h / 2, (a[4] || 0) * sd]); };
    for (let k = 0; k < 5; k++) band(CON_BODY, 2, 10.75 + k * 1.42, 0.68, 0, small ? 14 : 20);
    for (const sd of [-1, 1]) { const A = sd < 0 ? 4 : 6, G_ = sd < 0 ? 8 : 10, n = small ? 8 : 11; for (const y of [10.7, 11.95]) band(CON_ARM, A + 1, y, 0.62, sd, n); for (const y of [13.6, 14.9, 16.15]) band(CON_ARM, A, y, 0.62, sd, n); for (const y of [3.5, 4.5]) band(CON_LEG, G_ + 1, y, 0.5, sd, n); for (const y of [5.75, 6.95, 8.15]) band(CON_LEG, G_, y, 0.6, sd, n); }
  }
  const maskCol = (L) => (typeof MASKV !== 'undefined' && MASKV[L.maskV | 0] || {}).c || (L.mask === 'sack' ? ['#8a6d42'] : ['#a02a20']);
  /* İnsan ve at ağı adım adım (üreteç): oyun sürerken yeni bir kasabalının modeli birkaç kareye yayılır (js/view3d.js meshFor) */
  const whole = (g) => { let r; do r = g.next(); while (!r.done); return r.value; };
  const buildHuman = (L, ankles) => whole(humanSteps(L, ankles));
  function* humanSteps(L, ankles = false) {
    if (L.rot >= 3) return D3.boneMan(L, L.rot); if (L.rot) L = D3.rotLook(L);   // çürüyen beden, iskelet (js/bones3d.js)
    const m = new Mesh(6000);
    const skin = C(L.skin), coat = C(L.coat), pants = C(L.pants), shirt = C(L.shirt), hair = C(L.hair || '#3a2618');
    const style = L.outfit || 'jacket';
    const layer = style === 'linen' ? coat : shirt, bare = style === 'vest' || style === 'poncho' || style === 'overall';
    const armC = mixc(bare ? layer : coat, SHD, 0.06);
    const B = (b, mat = MAT.CLOTH) => m.set({ bone: b, mat, flags: 0 });
    if (L.skirt && !L.wrap) skirt(m, Object.assign({ _ank: ankles }, L), L.smallFace); else for (const sd of [-1, 1]) { trousers(m, sd, ankles, L.smallFace, pants, L); yield; }
    if (L.wrap) {
      kidWrap(m, L, coat, shirt, skin);
      B(3, MAT.FACE); m.tube([0, 17.6, 0], [0.12, 19.9, 0], 0.84, 0.80, skin, { seg: 10, caps: false });
      liveHead(m, L, skin, hair);
      return m;
    }
    waist(m, L, pants, coat, style); yield;
    B(1, MAT.SOLID);
    if (L.gun) { m.box(-0.1, 8.5, 4.15, 1.15, 1.9, 0.55, LEATHER); m.box(-0.35, 10.7, 4.2, 0.55, 0.85, 0.45, GRIP); }
    jacket(m, L, style === 'overall' ? layer : coat, layer, style); yield;
    if (L.badge) { B(2, MAT.SOLID); m.box(2.55, 15.2, -1.7, 0.25, 0.62, 0.62, C('#e0c050')); }
    if (L.backGun) { B(2, MAT.SOLID); m.push(M4.mul(M4.translate(-3.0, 14.5, 0), M4.rotX(0.75))); m.box(0, 0, 0, 0.5, 7.5, 0.6, C('#4a3020')); m.box(0, 5.5, 0, 0.3, 4, 0.3, IRON); m.pop(); }
    for (const sd of [-1, 1]) { sleeve(m, sd, L.smallFace, armC, layer, skin, L); yield; }
    if (L.stripes) convictBands(m, L.smallFace);
    if (L.pick) {   // kazma: sap sağ elde öne uzanır, demiri ucunda (js/prison.js)
      B(7, MAT.SOLID); m.tube([-3.2, 9.1, 4.6], [10.5, 9.5, 4.3], 0.36, 0.42, C('#8a6a44'), { seg: 6 }); m.tube([10.3, 9.4, 4.3], [9.2, 13.6, 4.3], 0.62, 0.16, IRON, { seg: 6 }); m.tube([10.3, 9.4, 4.3], [9.2, 5.2, 4.3], 0.62, 0.16, IRON, { seg: 6 });
    }
    if (L.rod) { B(7, MAT.SOLID); m.tube([0.6, 9.2, 4.55], [12, 16, 4.0], 0.3, 0.2, C('#6a4a28'), { seg: 4 }); }
    // süpürge: sap sağ elde, çalı ucu yerde önde; gazete: sağ kolun altında
    if (L.broom) {
      B(7, MAT.SOLID); m.tube([-0.6, 13.4, 4.5], [3.6, 1.6, 4.9], 0.3, 0.3, C('#8a6a44'), { seg: 5 });
      B(7, MAT.STRAW); m.ell(4.1, 1.2, 4.95, 1.0, 1.3, 1.9, C('#c8a860'), { nu: 8, nv: 5 });
    }
    // kova: sapı sağ elde, kol kalkınca devrilir
    if (L.pail) {
      B(7, MAT.SOLID); for (const s of [-1, 1]) m.tube([0.5, 9.0, 5.2], [0.5, 6.7, 5.2 + s * 1.9], 0.14, 0.14, IRON, { seg: 4 });
      m.cyl(0.5, 3.1, 5.2, 1.55, 3.6, C('#8a6540'), { seg: 12, r2: 2.0 }); for (const y of [3.7, 5.9]) m.cyl(0.5, y, 5.2, 1.68 + (y - 3.1) * 0.125, 0.4, C('#6d7072'), { seg: 12 });
      m.cyl(0.5, 6.5, 5.2, 1.7, 0.24, C(L.pail === 1 ? '#5f8ea3' : '#2a1e14'), { seg: 12 });
    }
    if (L.paper) {
      B(6, MAT.SOLID); m.box(0.5, 14.6, 5.55, 1.5, 2.1, 0.28, C('#d8d0bc'));
      for (const y of [15.2, 14.3]) m.box(0.5, y, 5.86, 1.2, 0.12, 0.04, C('#8a8478'));
    }
    // boyun ve baş
    B(3, MAT.SOLID);
    m.tube([0, 17.4, 0], [0.12, 19.6, 0], 1.08, 1.0, skin, { seg: 8, caps: false });
    const hatOn = L.hat && L.hat !== 'none';
    if (L.portrait && (L.mask !== 'sack' || L.cloth)) {
      liveHead(m, L, skin, hair); yield;
    } else {
      const faceCol = (p, n) => (n[0] > 0.12 && p[1] < 23.1 - Math.abs(p[2]) * 0.12) || (n[0] > -0.35 && p[1] < 20.6) ? skin : hair;
      B(3, MAT.HAIR);
      m.ell(0.2, 21.75, 0, 2.4, 2.55, 2.3, faceCol, { nu: 14, nv: 10 });
      B(3, MAT.SOLID);
      for (const sd of [-1, 1]) {
        m.ell(0.2, 21.6, sd * 2.3, 0.55, 0.75, 0.35, skin, { nu: 6, nv: 4 });
        m.box(2.38, 22.25, sd * 0.85, 0.2, 0.3, 0.26, HEYE);
      }
      m.box(2.56, 21.45, 0, 0.36, 0.45, 0.33, shade(skin, -0.12));
      const bd = L.beard | 0, bc = shade(hair, -0.1);
      if (bd === 1 || bd === 6) m.box(2.45, 20.75, 0, 0.26, 0.3, bd === 6 ? 1.4 : 1.05, bc);
      else if (bd === 2 || bd === 7) { m.box(2.2, 19.6, 0, 0.5, 0.8, 0.7, bc); if (bd === 2) m.box(2.45, 20.75, 0, 0.26, 0.3, 1.0, bc); }
      else if (bd === 4 || bd === 8) { B(3, MAT.HAIR); m.ell(1.55, 20.1, 0, 1.25, bd === 4 ? 1.35 : 1.0, 1.85, bc, { nu: 10, nv: 6 }); }
      else if (bd === 5) for (const sd of [-1, 1]) m.box(0.9, 21.2, sd * 2.2, 0.6, 1.1, 0.3, bc);
    }
    if (L.cloth) { /* mendil ve çuval bez fiziğiyle ayrı çizilir (js/physics3d.js Cloth) */ }
    else if (L.mask === 'bandana') { B(3, MAT.CLOTH); m.ell(1.6, 20.2, 0, 1.4, 1.3, 2.25, C(maskCol(L)[0]), { nu: 10, nv: 6 }); }
    else if (L.mask === 'sack') { B(3, MAT.CLOTH); m.ell(0.2, 22.0, 0, 2.7, 2.95, 2.6, C(maskCol(L)[0]), { nu: 12, nv: 8 }); }
    if (!hatOn && L.mask !== 'sack' && !L.portrait) { B(3, MAT.HAIR); m.ell(-0.25, 22.9, 0, 2.35, 1.6, 2.35, hair, { nu: 12, nv: 6, ymin: -0.2 }); }
    if (L.longHair) { B(3, L.portrait ? MAT.LOCK : MAT.HAIR); m.ell(-1.6, 19.9, 0, 1.6, L.fem ? 3.6 : 2.8, 2.45, hair, { nu: 10, nv: 7 }); }
    if (L.portrait && !L.kid && !L.hood && !(L.mask === 'sack' && !L.cloth)) { B(3, MAT.LOCK); hairParts(m, L, hair, hatOn); }
    else if (L.bun && !L.hood) { B(3, MAT.HAIR); m.ell(-1.2, 24.4, 0, 1.4, 1.3, 1.4, shade(hair, -0.1), { nu: 8, nv: 5 }); }
    if (hatOn) {
      // Şapka kenarını saç çizgisine oturt.
      if (L.hatDrop) m.push(M4.translate(0, -L.hatDrop, 0));
      hatOf(m, B, L);
      if (L.hatDrop) m.pop();
    }
    return m;
  }
  /* şapka (başın üstünde, kemik 3; düşen şapka kendi başına: D3.hatMesh) */
  function hatOf(m, B, L) {
    const hc = C(L.hatCol || '#3a2a1e'), band = L.hat === 'straw' ? C('#8a3a2a') : mixc(hc, INK, 0.55);
    B(3, L.hat === 'straw' ? MAT.STRAW : MAT.SOLID);
    if (L.hat === 'bowler') {
      m.ell(-0.05, 25.0, 0, 2.6, 2.0, 2.5, hc, { nu: 14, nv: 7, ymin: 0 });
      brim(m, 2.4, 3.25, 24.9, hc, 0.25);
      m.cyl(-0.05, 24.95, 0, 2.62, 0.55, band, { seg: 14, top: false });
    } else if (L.hat === 'top') {
      brim(m, 2.3, 3.4, 24.8, hc, 0.4);
      m.cyl(-0.1, 24.8, 0, 2.35, 5.2, hc, { seg: 14, r2: 2.45 });
      m.cyl(-0.1, 24.85, 0, 2.4, 0.8, band, { seg: 14, top: false });
    } else if (L.hat === 'flat') {
      m.ell(-0.3, 24.4, 0, 2.7, 1.3, 2.6, hc, { nu: 12, nv: 5, ymin: 0 });
      m.box(2.3, 24.5, 0, 1.0, 0.2, 2.0, shade(hc, -0.2));
    } else if (L.hat === 'fur') {
      B(3, MAT.HAIR); m.cyl(-0.1, 23.9, 0, 2.7, 2.9, hc, { seg: 12, r2: 2.5, dome: 0.6 });
    } else if (L.hat === 'bonnet' || L.hat === 'cloche') {
      m.ell(-0.6, 23.6, 0, 3.0, 2.6, 2.75, hc, { nu: 12, nv: 7, ymin: -0.2 });
      if (L.hat === 'bonnet') m.ell(1.4, 23.2, 0, 0.8, 2.4, 2.9, shade(hc, 0.12), { nu: 8, nv: 5 });
    } else {
      const wide = BRIM[L.hat] || 4.1;
      if (L.faceRig && D3.film && D3.film.hat && !HATX[L.hat]) { D3.film.hat(m, L.hat, hc, band, wide); return; }   // sinematik oyuncusu (js/film-nature.js)
      const hx = HATX[L.hat]; if (hx) {
        brim(m, 2.3, wide, 24.55, hc, hx[0]); m.cyl(-0.1, 24.6, 0, 2.45, hx[1], hc, { seg: 14, r2: hx[2], dome: hx[3] }); m.cyl(-0.1, 24.6, 0, 2.5, 0.75, L.hat === 'sombrero' ? C('#c9a24a') : L.hat === 'floral' ? C('#a8485a') : band, { seg: 14, r2: 2.42, top: false });
        if (L.hat === 'sombrero') for (let k = 0; k < 14; k++) { const a = k / 14 * TAU; m.ell(Math.cos(a) * 5.2 - .1, 24.75 + 1.6 * (Math.sin(a) * .85) ** 2, Math.sin(a) * 5.0, .28, .1, .28, C('#c9a24a'), { nu: 5, nv: 3 }); }
        if (L.hat === 'floral') for (const [a, c] of [[.5, '#d8c25a'], [.95, '#c85a6a'], [1.4, '#e8e0d0'], [1.85, '#8a5a9a']]) { const x = Math.cos(a) * 2.6 - .1, z = Math.sin(a) * 2.6; m.ell(x, 25.15, z, .46, .4, .46, C(c), { nu: 6, nv: 4 }); m.ell(x * 1.1, 25.3, z * 1.1, .16, .2, .16, C('#6a4a20'), { nu: 4, nv: 3 }); }
        return;
      }
      brim(m, 2.3, wide, 24.55, hc, L.hat === 'fedora' ? 0.25 : 0.7);
      m.cyl(-0.1, 24.6, 0, 2.45, L.hat === 'boss' ? 3.6 : L.hat === 'fedora' ? 2.5 : 3.0, hc, { seg: 14, r2: 2.15, dome: -0.55 });
      m.cyl(-0.1, 24.6, 0, 2.5, 0.75, band, { seg: 14, r2: 2.42, top: false });
    }
  }
  D3.hatOf = hatOf;
  D3.hatMesh = (hat, col) => {
    const m = new Mesh(1600);
    m.push(M4.translate(0.1, -24.6, 0));
    hatOf(m, (b, mat) => m.set({ bone: 0, mat, wind: 0, flags: 0 }), { hat, hatCol: col });
    m.pop();
    return m;
  };
  function brim(m, r0, r1, y, col, curl) {
    const seg = 18;
    for (const side of [1, -1]) {
      const P = (u, v) => {
        const th = u * Math.PI * 2, r = r0 + (r1 - r0) * v, x = Math.cos(th) * r, z = Math.sin(th) * r * 0.96;
        return [x - 0.1, y + curl * Math.pow(Math.abs(z) / r1, 2) * v - 0.25 * Math.max(0, x / r1) * v + (side < 0 ? -0.35 : 0), z];
      };
      m.surf(seg, 2, P, col, [0, y + (side > 0 ? -10 : 10), 0]);
    }
    const P2 = (u, v) => {
      const th = u * Math.PI * 2, x = Math.cos(th) * r1, z = Math.sin(th) * r1 * 0.96;
      return [x - 0.1, y + curl * Math.pow(Math.abs(z) / r1, 2) - 0.25 * Math.max(0, x / r1) - 0.35 * v, z];
    };
    m.surf(seg, 1, P2, shade(col, 0.1), [0, y, 0]);
  }

  /* bacağın iki eklemli ters kinematiği: kalçadan ayağa (ileri dx, aşağı dy) → [uyluk, diz] dönmesi (z: uyluk öne +, diz
     arkaya -). Uyluk 4,2, baldır 5,2 (HUMAN_SK: kalça 9,4, diz 5,2, taban 0); ulaşılamazsa bacak düz uzanır */
  const LEG1 = 4.2, LEG2 = 5.2;
  function legIK(dx, dy) {
    const D = Math.max(1, Math.min(LEG1 + LEG2 - 0.02, Math.hypot(dx, dy)));
    const a = Math.atan2(dx, dy), cl = (v) => Math.max(-1, Math.min(1, v));
    const al = Math.acos(cl((LEG1 * LEG1 + D * D - LEG2 * LEG2) / (2 * LEG1 * D)));
    const kn = Math.acos(cl((LEG1 * LEG1 + LEG2 * LEG2 - D * D) / (2 * LEG1 * LEG2)));
    return [a + al, -(Math.PI - kn)];
  }
  /* çömelmenin ölçüleri: kalça ötelemesi (geri, aşağı), ayağın kök önündeki yeri, adımın yarı boyu ve ayağın kalkışı,
     gövdenin öne eğimi (radyan) */
  const CROUCH = { hipX: -0.9, hipY: -4.1, footX: 0.6, stride: 2.1, lift: 1.1, lean: 0.42 };
  /* duruşlar: kemik başına [x, y, z] dönme (x yana açma, y burulma, z öne-arkaya); t: kemik ötelemesi */
  const POSE = {
    swim(t, ph, mv) {
      // İlerlerken gövde yataylaşır, baş yüzeyde ileri bakar.
      const k = clamp(mv * 3, 0, 1), p = t * 4.8 + ph, lean = 0.24 + k * 0.85;
      const pose = { 1: [0, 0, -lean], 2: [0.09 * Math.sin(p), 0, 0], 3: [0, 0, lean - 0.06] };
      for (const side of [-1, 1]) {
        const arm = side < 0 ? 4 : 6, leg = arm + 4, s = side * Math.sin(p), c = side * Math.cos(p);
        pose[arm] = [-side * (0.85 + 0.55 * c), 0, lean + 1.35 + s * (0.3 + k * 0.78)];
        pose[arm + 1] = [0, 0, 0.48 + 0.35 * c];
        pose[leg] = [-side * 0.16, 0, side * 0.31 * Math.sin(2 * p)];
        pose[leg + 1] = [0, 0, -0.35 + 0.26 * s];
      }
      return pose;
    },
    stand(t, ph = 0) {
      const b = Math.sin(t * (1.65 + 0.18 * Math.sin(ph)) + ph);
      const weight = Math.sin(t * 0.84 + ph) * 0.7 + Math.sin(t * 0.39 - ph) * 0.3;
      const glance = ActorMotion.ease((Math.sin(t * 0.73 + ph) - 0.35) / 0.65);
      return {
        t: { 1: [0, -0.08, weight * 0.48], 2: [0.035 * b, 0.16 * b, 0] },
        2: [weight * 0.045, 0.09 * weight, -0.035 + b * 0.036],
        3: [-weight * 0.03, 0.42 * glance * Math.sin(t * 0.34 + ph) - weight * 0.08, 0.025 - b * 0.029],
        4: [0.09, 0, 0.02 - 0.08 * weight], 6: [-0.09, 0, 0.05 + 0.08 * weight],
        5: [0, 0, 0.19 + 0.06 * b], 7: [0, 0, 0.21 - 0.055 * b],
        8: [weight * 0.05, 0, 0.06], 9: [0, 0, -0.12],
        10: [weight * 0.05, 0, 0.06], 11: [0, 0, -0.12],
      };
    },
    walk(w, mv, turn = 0, pivot = 0, gait, plant = false) {
      const run = ActorMotion.ease((mv - 0.62) / 0.48), k = Math.min(1, mv * 1.45);
      const s = Math.sin(w), c = Math.cos(w), step = (2.2 + 1.65 * k + run * 0.5) * k;
      const sway = (gait === 'drunk' ? 0.85 : 0.31) * c;
      const hip = -0.14 - (0.64 + 0.36 * run) * k * s * s + (gait === 'kid' ? 0.22 : 0.12) * run * c * c;
      const pose = { t: { 1: [0, hip, sway] },
        2: [-turn * 0.08 + sway * 0.075, s * 0.145 * k, -0.06 - run * 0.16],
        3: [turn * 0.05, -s * 0.115 * k - turn * 0.21, 0.045 + run * 0.12] };
      for (const side of [-1, 1]) {
        const arm = side < 0 ? 4 : 6, leg = arm + 4;
        if (!plant) {
          const swing = Math.max(0, -side * c);
          const lift = (1.32 * k + 1.18 * run + 0.95 * pivot) * swing * swing;
          const x = -side * s * step + s * turn * pivot * 1.15;
          const q = legIK(x, 9.4 + hip - lift);
          pose[leg] = [sway * 0.105, 0, q[0]]; pose[leg + 1] = [0, 0, q[1]];
        }
        pose[arm] = [-side * 0.09, 0, -0.08 + side * s * (0.42 + run * 0.19) * k];
        pose[arm + 1] = [0, 0, 0.35 + run * 0.68 + side * 0.1 * c];
      }
      if (gait === 'limp') {   // aksak: sol ayağa basınca kalça düşer, gövde öbür yana devrilir, o yandaki kol kısa sallanır
        const b = Math.max(0, s) * k; pose.t[1][1] -= 1.05 * b; pose.t[1][2] += 0.55 * b; pose[2][0] += 0.2 * b; pose[2][2] -= 0.12 * k + 0.1 * b; pose[3][2] += 0.08 * k; pose[4][2] *= 0.35; pose[5][2] += 0.3 * k;
      } else if (gait === 'panic') {   // can havli: gövde öne, dirsekler yukarıda, kollar geniş savrulur
        const r = 0.3 + 0.7 * run; pose[2][2] -= 0.13 * r; pose[2][0] += 0.08 * c * r; pose[3][2] += 0.1 * r;
        for (const side of [-1, 1]) { const arm = side < 0 ? 4 : 6; pose[arm][0] = -side * (0.09 + 0.24 * r); pose[arm][2] = 0.18 * r + side * s * (0.42 + 0.5 * r) * k; pose[arm + 1][2] = 0.35 + 1.1 * r; }
      }
      return pose;
    },
    // Kalça geriye oturur, bel öne kapanır. Sol el dizden destek alır.
    ground(p,f) {
      const k=f.down, twist=f.both ? 0 : .16*f.bend;
      p.t[1]=[f.hip,lerp(p.t[1][1],-.08,k)+f.drop,lerp(p.t[1][2],0,k)];
      p.t[2]=V3.lerp(p.t[2] || [0,0,0],[0,0,0],k);
      p[2]=V3.lerp(p[2],[0,twist,-f.lean],k);
      p[3]=V3.lerp(p[3],[0,-twist*.55,.32*f.lean-.14*k],k);
      for (const side of [-1,1]) {
        const arm=side<0 ? 4 : 6;
        p[arm]=V3.lerp(p[arm],[side*-.08,0,.75*f.lean],k);
        p[arm+1]=V3.lerp(p[arm+1],[0,0,.2+.26*f.bend],k);
      }
      return p;
    },
    // Destek ayağı, gövdenin aldığı yol kadar geriye gider. Salınan ayak
    // aynı hızla yerden ayrılıp yumuşak bir yayla bir sonraki adıma gelir.
    plant(p, m, seatHeight, size = 1, ground = null, grade = 0, cross = 0) {
      // yandan yükselen yamaç: yukarıdaki ayak kalkar, kalça alttaki ayağa yetişecek kadar iner
      if (cross && p.t[1]) p.t[1] = [p.t[1][0], p.t[1][1] - Math.min(1.1, Math.abs(cross) * 1.5), p.t[1][2]];
      const hip = p.t[1], seated = ActorMotion.ease(m.seat), crouch = ActorMotion.ease(m.crouch);
      const run = ActorMotion.ease((m.mv - 0.58) / 0.52);
      const stride = ActorMotion.stride(m.mv, false) / size;
      const contact = Math.min(0.49 - 0.17 * run, 7.1 / stride);
      const moving = ActorMotion.ease(m.mv / 0.34) * (1 - seated);
      const pivot = m.pivot * (1 - seated);
      for (const side of [-1, 1]) {
        const leg = side < 0 ? 8 : 10, foot = side < 0 ? 12 : 13;
        const q = m.phase / TAU + (side < 0 ? 0.25 : 0.75);
        const cycle = q - Math.floor(q), swing = Math.min(1, cycle / (1 - contact));
        const wave = Math.sin(Math.PI * swing) ** 2;
        const reach = ActorMotion.ease(swing) - cycle - contact / 2;
        const drive = stride * moving * (1 - 0.4 * crouch) - side * 3.5 * m.turn * pivot;
        const x = reach * drive + seated * (m.chair ? 3.7 : 6.95) + 0.3 * crouch - side * 2.1 * (m.fs || 0) * (1 - moving);
        const height = wave * ((1.52 + 0.88 * run) * moving + pivot) + seated * 0.04;
        const toe = wave * (swing - 0.5) * 0.91 * moving;
        // Diz ve ayak bileği mafsallarının gerçek merkezlerine göre çöz.
        const footX = ground ? (side<0 ? ground.front : ground.back) : x;
        const lift = ground ? (side<0 ? ground.arc*1.05 : ground.rearArc*.72) : height + grade * x + cross * side * 1.85 + wave * Math.abs(grade) * 2.4 * moving;
        const dx = footX - hip[0], dy = 8.35 + hip[1] + seatHeight - lift;
        const upper = Math.hypot(4.2, 0.25), lower = Math.hypot(4.15, 0.2);
        const d = clamp(Math.hypot(dx, dy), 0.2, upper + lower - 0.001);
        const knee = Math.acos(clamp((d*d - upper*upper - lower*lower) / (2*upper*lower), -1, 1));
        const a = Math.atan2(dx, dy) + Math.atan2(lower * Math.sin(knee), upper + lower * Math.cos(knee));
        const thigh = a - Math.atan2(0.25, 4.2), shin = a - knee + Math.atan2(0.2, 4.15);
        const roll = Math.atan2(hip[2], Math.max(1, dy));
        p[leg] = [roll, 0, thigh];
        p[leg + 1] = [0, 0, shin - thigh];
        p[foot] = [-roll - Math.atan(cross), 0, toe - shin + Math.atan(grade)];
      }
    },
    gesture(p, st, t, ph) {
      const q = st.animT || 0, wave = Math.sin(q * 6 + ph);
      let f = st.hatK || (st.anim ? ActorMotion.ease(Math.min(q, (st.animDur || Infinity) - q) / 0.28) : 0);
      if (!f) return;
      if (st.anim === 'drink' || st.anim === 'eat' || st.anim === 'smoke') {
        const cycle = st.anim === 'eat' ? 2.7 : 5.5;
        f *= ActorMotion.ease(Math.min(q % cycle, 1.7 - q % cycle) / 0.55);
      }
      const g = {};
      const hand = (side, xyz, key) => reach(g, side, xyz, 'idle-' + key);
      if (st.hatK) { hand(1, [2.7, 22.9, 2.4], 'hat'); p[2] = [p[2][0], p[2][1], p[2][2] - 0.17 * f]; p[3] = [p[3][0], p[3][1], p[3][2] - 0.12 * f]; }   // selam: başıyla hafifçe eğilir
      else switch (st.anim) {
        case 'drink': case 'eat': case 'smoke':
          hand(1, [2.85, 20.2, 0.55], 'mouth');
          g[3] = [0, -0.08, 0.09 + wave * 0.035]; break;
        case 'watch': case 'scratch':
          hand(1, [1.2, 21.7, 2.7], 'temple');
          g[3] = [-0.13, wave * 0.08, -0.1]; break;
        case 'cross': case 'rub': case 'read':
          for (const side of [-1, 1]) hand(side, [3.55, 14.8, side * (st.anim === 'cross' ? -1.6 : 1)], st.anim);
          g[3] = [0, 0, -0.24]; break;
        case 'wave': case 'point': case 'gesture': case 'fan': case 'pat':
          g[6] = [-0.45, 0.21 * wave, st.anim === 'wave' ? 1.95 : 1.1 + wave * 0.29];
          g[7] = [0, 0, st.anim === 'point' ? 0.22 : 0.76 + 0.24 * wave]; break;
        case 'hips': case 'handsup': case 'stretch': case 'shrug':
          for (const side of [-1, 1]) {
            const i = side < 0 ? 4 : 6;
            const high = st.anim === 'handsup' || st.anim === 'stretch';
            g[i] = [-side * (high ? 0.68 : 0.4), 0, high ? 2.55 : st.anim === 'hips' ? -0.3 : 0.48];
            g[i + 1] = [0, 0, high ? 0.5 : 1.2];
          }
          break;
        // bando (js/bizfirm.js bandTick): boru ağızda, trampet belde, keman omuzda
        case 'horn': hand(1, [4.9, 19.9, 0.7], 'horn'); hand(-1, [4.3, 19.3, -0.8], 'horn'); g[3] = [0, 0, 0.1 + 0.04 * wave]; g[2] = [0, 0.05 * wave, -0.06]; break;
        case 'drum': hand(1, [4.3, 15.4, 1.9], 'drum'); hand(-1, [4.3, 15.4, -1.9], 'drum');
          g[7] = [g[7][0], g[7][1], g[7][2] + 0.3 * Math.max(0, Math.sin(q * 13))]; g[5] = [g[5][0], g[5][1], g[5][2] + 0.3 * Math.max(0, -Math.sin(q * 13))]; g[3] = [0, 0, -0.12]; break;
        case 'fiddle': hand(-1, [6.2, 19.6, -3.4], 'fiddle'); hand(1, [4.4, 19.2, 1.2], 'fiddle');
          g[6] = [g[6][0], g[6][1] + 0.2 * Math.sin(q * 5), g[6][2]]; g[3] = [-0.22, -0.25, 0]; break;
        case 'hurry': hand(1, [2.7, 22.9, 2.4], 'hat'); g[3] = [0, 0, -0.2]; g[4] = [0.12, 0, 0.5 + 0.2 * wave]; g[5] = [0, 0, 1.2]; break;   // yağmurda şapkasını tutar
        case 'fist': g[6] = [-0.3, 0, 1.75 + 0.3 * Math.sin(q * 12)]; g[7] = [0, 0, 1.15 - 0.45 * Math.sin(q * 12)]; g[4] = [0.42, 0, -0.25]; g[5] = [0, 0, 1.15]; g[3] = [0, 0, 0.08]; g[2] = [0, 0.06 * Math.sin(q * 12), -0.14]; break;
        case 'chest': hand(1, [3.35, 15.6, 0.3], 'chest'); g[4] = [0.12, 0, 0.12]; g[5] = [0, 0, 0.3]; g[2] = [0, 0, 0.03 + 0.05 * Math.sin(q * 4.6)]; g[3] = [0, 0, 0.15]; break;
        case 'gasp': hand(1, [2.95, 20.0, 0.4], 'gasp'); hand(-1, [3.3, 15.2, -0.4], 'gasp'); g[2] = [0, 0, 0.13]; g[3] = [0, 0.1 * wave, -0.1]; break;
        case 'cough': { const c = Math.max(0, Math.sin(q * 8.5)); hand(1, [3.1, 19.7, 0.6], 'cough'); hand(-1, [3.4, 13.4, -0.6], 'cough'); g[2] = [0, 0, -0.26 - 0.16 * c]; g[3] = [0, 0, -0.16 - 0.12 * c]; break; }
        case 'holster': g[6] = [-0.42, 0, -0.34]; g[7] = [0, 0, 0.72]; g[4] = [0.34, 0, 0.42]; g[5] = [0, 0, 0.7]; g[2] = [0, 0, -0.06]; break;
        case 'laugh': g[2] = [0, 0, 0.15 + 0.07 * Math.sin(q * 16)]; g[3] = [0, 0, 0.16]; break;
        default: return;
      }
      for (const i in g) {
        const a = p[i] || [0, 0, 0], b = g[i];
        p[i] = [lerp(a[0], b[0], f), lerp(a[1], b[1], f), lerp(a[2], b[2], f)];
      }
    },
    lower(base, seated, q, chair) {
      const f = ActorMotion.ease(q), lean = 0.35 * Math.sin(Math.PI * f);
      if (!chair) {
        // Yerde iki bacak da öne uzanır, topuklar zeminin üstünde kalır.
        seated[8] = [0.18, 0, 1.93]; seated[9] = [0, 0, -0.84];
        seated[10] = [-0.2, 0, 1.78]; seated[11] = [0, 0, -0.59];
      }
      const pose = POSE.mix(base, seated, f);
      pose[2][2] -= lean; pose[3][2] += lean * 0.7;
      pose.t[1][0] -= 0.95 * lean;
      return pose;
    },
    sit(t, ph = 0, arms = 'lap') {
      const p = {
        t: { 1: [-0.6, -4.0, 0] },
        2: [Math.sin(t * 0.63 + ph) * 0.052, Math.sin(t * 0.53 + ph) * 0.095, -0.09 + Math.sin(t * 1.6 + ph) * 0.052],
        3: [0, Math.sin(t * 0.65 + ph) * 0.32, 0.065 + Math.cos(t * 1.6 + ph) * 0.033],
        8: [0.08, 0, 1.52], 9: [0, 0, -1.5], 10: [-0.08, 0, 1.52], 11: [0, 0, -1.5],
      };
      if (arms === 'table') { p[4] = [0.15, 0, 0.75]; p[5] = [0, 0, 0.9]; p[6] = [-0.15, 0, 0.75]; p[7] = [0, 0, 0.9]; }
      else if (arms === 'drink') { const u = (Math.sin(t * 0.6 + ph) + 1) / 2, lift = u > 0.8 ? (u - 0.8) * 5 : 0; p[4] = [0.15, 0, 0.7]; p[5] = [0, 0, 0.9]; p[6] = [-0.1, 0, 0.7 + lift * 0.9]; p[7] = [0, 0, 0.9 + lift * 1.1]; }
      else if (arms === 'piano') { const k = Math.sin(t * 7 + ph) * 0.06, k2 = Math.sin(t * 6.1 + ph + 1) * 0.06; p[4] = [0.1, 0, 0.85 + k]; p[5] = [0.1, 0, 0.75]; p[6] = [-0.1, 0, 0.85 + k2]; p[7] = [-0.1, 0, 0.75]; }
      else { p[4] = [0.12, 0, 0.45]; p[5] = [0, 0, 0.6]; p[6] = [-0.12, 0, 0.45]; p[7] = [0, 0, 0.6]; }
      return p;
    },
    /* direksiyonda: sırt koltuğa yaslı, ayaklar pedallarda; gaz ve frende gövde öne arkaya, dönüşte yana esner */
    drive(t, ph = 0, steer = 0, load = 0, roll = 0, brake = 0) {
      const b = Math.sin(t * 1.6 + ph);
      return {
        t: { 1: [-0.6, -4.0, 0] },
        2: [roll * 0.9 - steer * 0.05, steer * 0.10, 0.045 + b * 0.012 + load],
        3: [-roll * 0.6, -steer * 0.34 + Math.sin(t * 0.41 + ph) * 0.10, -0.04 - load * 0.8],
        4: [0.1, 0, 0.9], 5: [0, 0, 0.7], 6: [-0.1, 0, 0.9], 7: [0, 0, 0.7],
        8: [0.10, 0, 1.38], 9: [0, 0, -1.02], 10: [-0.06, 0, 1.42 - brake * 0.10], 11: [0, 0, -1.10 + brake * 0.24],
      };
    },
    /* araba oturağında dizgin tutan sürücü: dizler açık, ayaklar önde dayalı, gövde yolun sekmesiyle oynar */
    coach(t, ph = 0, mv = 0, load = 0, roll = 0) {
      const b = Math.sin(t * 1.5 + ph), k = Math.min(1, mv);
      return {
        t: { 1: [-0.6, -4.0, 0] },
        2: [roll * 1.1, Math.sin(t * 0.5 + ph) * 0.05, -0.10 - k * 0.05 + b * 0.015 + load],
        3: [-roll * 0.7, Math.sin(t * 0.63 + ph) * 0.24 * (1 - 0.6 * k), 0.08 - load * 0.8],
        4: [0.1, 0, 0.8], 5: [0, 0, 0.8], 6: [-0.1, 0, 0.8], 7: [0, 0, 0.8],
        8: [0.24, 0, 1.36], 9: [0, 0, -1.12], 10: [-0.24, 0, 1.40], 11: [0, 0, -1.20],
      };
    },
    mount(t, ph, k, side, ride) {
      const q = ActorMotion.ease(k), arc = Math.sin(Math.PI * q);
      const p = POSE.mix(POSE.stand(t, ph), ride, ActorMotion.ease((k - 0.15) / 0.8));
      // Üzengiye yakın diz önce bükülür. Diğer bacak sağrı üzerinden geçer.
      const near = side < 0 ? 8 : 10, far = near === 8 ? 10 : 8;
      const step = Math.sin(Math.PI * ActorMotion.ease(k / 0.78));
      const swing = Math.sin(Math.PI * ActorMotion.ease((k - 0.32) / 0.66));
      p[near][2] += 0.87 * step; p[near + 1][2] -= 1.27 * step;
      p[far][0] += side * 0.89 * swing; p[far][2] -= 1.12 * swing;
      p[2][0] -= side * 0.31 * arc; p[2][2] -= 0.45 * arc;
      p[3][2] += 0.24 * arc;
      p[4][2] += 0.88 * step; p[6][2] += 0.88 * step;
      return p;
    },
    ride(t, mv = 0, ph = 0, stride = 0, turn = 0, pitch = 0) {
      const k = Math.min(1, mv), breath = Math.sin(t * 1.63 + ph);
      const beat = Math.sin(stride * 2 - 0.55) * k;
      const lean = -0.06 - 0.21 * k - 0.055 * beat - pitch * 0.75 + 0.035 * breath;
      return {
        t: { 1: [0.12 * beat, 0.18 * k * (1 + beat), 0.14 * turn] },
        2: [-turn * 0.115, -turn * 0.12, lean],
        3: [turn * 0.06, 0.26 * Math.sin(t * 0.69 + ph) * (1 - k) - turn * 0.21, -lean * 0.83],
        8: [0.68, 0, 1.02 + 0.04 * beat], 9: [0, 0, -1.17 - 0.07 * beat],
        10: [-0.68, 0, 1.02 + 0.04 * beat], 11: [0, 0, -1.17 - 0.07 * beat],
        4: [0.12, 0, 0.75 - 0.12 * turn - 0.08 * beat], 5: [0, 0, 0.77 + 0.1 * turn - 0.05 * breath],
        6: [-0.12, 0, 0.75 + 0.12 * turn - 0.08 * beat], 7: [0, 0, 0.77 - 0.1 * turn - 0.05 * breath],
      };
    },
    loot(q) {
      const p = POSE.kneel(), pocket = ActorMotion.ease((q - 0.68) / 0.28);
      const search = Math.sin(q * 16) * (1 - pocket);
      p.t[1] = [0.25, -3.9, 0.22 * search];
      p[2] = [0.05 * search, 0.12 * search, -0.91 + 0.31 * pocket];
      p[3] = [0, -0.14 * search, -0.06 + pocket * 0.18];
      return p;
    },
    kneel() {
      return { t: { 1: [-0.4, -3.6, 0] }, 2: [0, 0, 0.35], 3: [0, 0, 0.2], 8: [0, 0, 1.4], 9: [0, 0, -1.55], 10: [0, 0, -0.1], 11: [0, 0, -1.55], 4: [0.1, 0, 0.9], 5: [0, 0, 0.5], 6: [-0.1, 0, 1.0], 7: [0, 0, 0.6] };
    },
    // u: ayakta 0, yerde 1. Önce kalça alçalır, sonra sırt ve baş yere değer.
    // Ayılırken bir el arkada kalır, öndeki ayak ağırlığı daha geç alır.
    collapse(u, soft, rising, breath = 0) {
      const ramp = (a, b) => {
        const k = Math.max(0, Math.min(1, (u - a) / (b - a)));
        return k * k * (3 - 2 * k);
      };
      const sink = ramp(0.16, 0.62), roll = ramp(0.45, 0.84), rest = ramp(0.76, 1);
      const brace = ramp(0, 0.23) * (1 - roll), loose = ramp(0.33, 0.86);
      const recoil = soft || rising ? 0 : 0.31 * ramp(0, 0.12) * (1 - ramp(0.12, 0.36));
      const impact = rising ? 0 : (soft ? 0.09 : 0.24) * ramp(0.83, 0.9) * (1 - ramp(0.9, 1));
      const tilt = Math.PI / 2 * roll;
      const hx = 3.4 * loose - 1.7 * brace, hy = 9.4 - 6.8 * sink + impact;
      const p = {
        t: { 1: [hx, hy - 9.4, (rising ? 0.86 : -0.54) * brace], 2: [breath * rest * 0.18, 0, 0] },
        1: [0, 0, tilt],
        2: [(rising ? 0.22 : -0.12) * brace, -0.22 * brace, recoil - (rising ? 0.73 : soft ? 0.57 : 0.27) * brace - 0.03 * impact],
        3: [0, 0.61 * rest - 0.12 * brace, -0.65 * recoil - 0.32 * brace - 0.18 * (roll - rest) - 0.04 * rest],
      };
      for (let i = 0; i < 2; i++) {
        const side = i ? -1 : 1, arm = 4 + 2 * i, leg = 8 + 2 * i;
        const reach = ramp(0.04 + i * 0.1, 0.39) * (1 - ramp(0.54, 0.94));
        const hand = rising && i;
        p[arm] = [side * (0.12 + (i ? 0.21 : 0.42) * loose + 0.38 * reach), side * 0.14 * reach,
          (hand ? 0.3 - 1.25 * ramp(0.4, 0.62) : soft ? 0.32 : 0.72) * reach - 0.09 * loose];
        p[arm + 1] = [0, 0, (hand ? 0.16 : 1.18) * reach + (i ? 0.36 : 0.14) * loose];
        // Diz ve taban iki ayrı yay izler. Kalça dönerken ayaklar öne kayar.
        const stride = ramp(0.34 + (i ? 0.12 : 0), 0.87 + (i ? 0.08 : 0));
        const foot = (i ? 11.3 : 12.55) * stride + (i ? -0.45 : 1.3) * brace;
        const [upper, lower] = legIK(foot - hx, hy);
        p[leg] = [side * (0.06 + 0.12 * loose), 0, upper - tilt];
        p[leg + 1] = [0, 0, lower];
        p[12 + i] = [side * 0.22 * loose, 0, -(upper + lower) * (1 - loose) + 0.18 * loose];
      }
      return p;
    },
    lie() { return { 2: [0, 0, 0], 3: [0, 0.4, 0], 4: [0.25, 0, 0.1], 6: [-0.25, 0, 0.1], 5: [0, 0, 0.2], 7: [0, 0, 0.2] }; },
    /* yerde kıvranma: bir diz çekilip uzanır, el yaraya gider, baş yana döner */
    writhe(p, t, ph, k) {
      const a = Math.sin(t * 1.7 + ph), b = Math.sin(t * 1.1 + ph * 2), c = Math.max(0, a), j = (i, x, y, z) => { const q = p[i] || [0, 0, 0]; p[i] = [q[0] + x * k, q[1] + y * k, q[2] + z * k]; };
      j(8, 0, 0, 0.85 * c); j(9, 0, 0, -1.25 * c); j(10, 0, 0, 0.18 * Math.max(0, -a)); j(11, 0, 0, -0.3 * Math.max(0, -a)); j(2, 0.12 * b, 0, 0.1 * c); j(3, 0, 0.45 * b, 0.1 * c); j(6, 0.1, 0.3, 0.5 + 0.12 * a); j(7, 0, 0, 1.15); j(4, 0, 0, 0.18 * b); return p;
    },
    /* çömelme (sinsice): kalça alçak ve biraz geride, gövde öne eğik (CROUCH.lean), baş ileri bakar, kollar dizlerin önünde.
       Bacaklar iki eklemli ters kinematikle (uyluk 4,2, baldır 5,2) ayağı yere koyar; yürürken her ayak bir adım yolu izler
       (ileri giderken kalkar, geri giderken yere basar), kalça adımla hafifçe iner kalkar, gövde adıma göre burulur.
       w: oyunun adım evresi, mv: hız (0-1). cower: korkudan sinmiş (eller başın üstünde, baş eğik) */
    crouch(t, ph = 0, w = 0, mv = 0, cower = false) {
      const C = CROUCH, k = Math.min(1, mv * 1.6), s = Math.sin(w), c = Math.cos(w);
      const hx = C.hipX, hy = 9.4 + C.hipY + (Math.abs(c) * 0.3 - 0.15) * k + Math.sin(t * 1.6 + ph) * 0.04;
      const leg = (wv) => {
        const fx = C.footX + C.stride * Math.sin(wv) * k, fy = C.lift * Math.max(0, Math.cos(wv)) * k;
        return legIK(fx - hx, hy - fy);
      };
      const L = leg(w), R = leg(w + Math.PI);
      const p = {
        t: { 1: [hx, hy - 9.4, 0] },
        2: [0, s * 0.06 * k, -C.lean - 0.03 * k], 3: [0, -s * 0.04 * k, C.lean * 0.78],
        8: [0.1, 0, L[0]], 9: [0, 0, L[1]], 10: [-0.1, 0, R[0]], 11: [0, 0, R[1]],
        4: [0.14, 0, 0.5 - 0.2 * s * k], 5: [0, 0, 0.85], 6: [-0.14, 0, 0.5 + 0.2 * s * k], 7: [0, 0, 0.85],
      };
      if (cower) { p[2] = [0, 0, -0.6]; p[3] = [0, 0, -0.1]; p[4] = [0.5, 0, 2.5]; p[5] = [0, 0, 1.9]; p[6] = [-0.5, 0, 2.5]; p[7] = [0, 0, 1.9]; }
      return p;
    },
    /* iki duruşu karıştır (geçiş): her kemiğin dönmesi ve ötelemesi f oranında */
    mix(a, b, f, count = 12) {
      if (f <= 0) return a;
      if (f >= 1) return b;
      const o = { t: {} }, Z = [0, 0, 0], ta = a.t || {}, tb = b.t || {};
      for (let i = 0; i < count; i++) {
        const u = a[i] || Z, v = b[i] || Z;
        if (a[i] || b[i]) o[i] = [u[0] + (v[0] - u[0]) * f, u[1] + (v[1] - u[1]) * f, u[2] + (v[2] - u[2]) * f];
        const p = ta[i] || Z, q = tb[i] || Z;
        if (ta[i] || tb[i]) o.t[i] = [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f, p[2] + (q[2] - p[2]) * f];
      }
      return o;
    },
    // omza atılmış beden: kalçadan f kadar bükük (gövde ve bacaklar aşağı sarkar); kollar ve baş yerçekimiyle aşağıda.
    // kök, gövdeyle bacakların açıortayı dik olacak biçimde -(π/2 - f/2) eğilir (js/view3d.js)
    slung(f) {
      const a = Math.PI / 2 + f / 2;
      return { 2: [0, 0, -f], 3: [0, 0.3, -0.3], 4: [0.18, 0, a], 6: [-0.12, 0, a - 0.15], 5: [0, 0, 0.15], 7: [0, 0, 0.3], 9: [0, 0, -0.3], 11: [0, 0, -0.2], 10: [0, 0, 0.1] };
    },
  };
  // kollar: nişan (silaha göre), yumruk, eylem (yeme/içme), doldurma
  function armPose(p, st) {
    const wk = st.wk;
    if (st.act && !st.reload && !['rub','bandage'].includes(st.act.k)) {
      const a = st.act, frame = Juice.activityFrame(a);
      const { q, arc, nod, tilt } = frame;
      const blend = (side, target, key, amount) => {
        const goal = {}, i = side < 0 ? 4 : 6;
        reach(goal, side, target, key);
        for (const j of [i,i+1]) p[j] = V3.lerp(p[j] || [0,0,0], goal[j], amount);
      };
      if (a.k === 'subdue') {
        for (const side of [-1,1]) blend(side, [6,16.1,side*2.2], 'brace', q);
        p[2][2] -= .22*q;
        p[3][2] += .09*q;
        return;
      }
      const smoke = a.k === 'smoke', eat = a.k === 'eat';
      // Bilek önce öne açılır. Dirsek daha sonra bükülür, yudumda baş geriye gider.
      blend(1,[4.8,13,3.3],'lift',arc*.78);
      if (smoke) blend(1,[3.25,20.25,1.1],'cig',q);
      else if (eat) blend(1,[3.42,20.12,.82],'bite',q);
      else blend(1,[3.75,19.95,.95],'sip',q);
      if (!st.riding && (a.k === 'canteen' || a.k === 'cup'))
        blend(-1,[4.35,18.75,-.42],'steady',ActorMotion.ease((q-.2)/.8)*.93);
      p[2][2] += .049*tilt - .065*q*(smoke || eat ? 1 : 0);
      p[3][2] += nod;
      p[3][1] -= .065*q;
      return;
    }
    if (st.act && !st.reload && ['rub', 'bandage'].includes(st.act.k) && st.act.t !== undefined) return;   // eller js/gestures.js'de
    if (st.reload && st.reload.q !== undefined && !st.act) return;   // eller js/gunplay.js'de
    if (st.reload || st.act) { p[6] = [-0.1, 0, 0.9]; p[7] = [0, 0, 1.6]; p[4] = [0.1, 0, 0.7]; p[5] = [0, 0, 1.2]; return; }
    if (st.rope !== undefined && st.rope !== null) { ropeArm(p, st); return; }
    if (st.aim && wk === 'lasso' && !(st.swing > 0)) { p[6] = [-0.3, 0, 2.75]; p[7] = [0, 0, 0.25]; return; }   // ilmeği baş üstünde çevirir
    if (st.aim && (wk === 'long' || wk === 'bow' || wk === 'shotgun' || wk === 'rifle')) { p[4] = [0.35, 0, 1.45]; p[5] = [0, 0, 0.2]; p[6] = [-0.2, 0, 1.35]; p[7] = [0, 0, 0.5]; p[3] = [0, 0.15, 0]; return; }
    if (st.aim && (wk === 'fists' || wk === 'knife')) { const s3 = (st.swing || 0) > 0.2 ? 0.6 : 0; p[4] = [0.25, 0, 1.0]; p[5] = [0, 0, 1.0]; p[6] = [-0.15, 0, 1.0 + s3]; p[7] = [0, 0, 0.9 - s3]; return; }
    if (wk === 'throw' && st.toss !== undefined && st.toss < TOSS_T) { tossPose(p, st.toss, st); return; }
    if (st.aim && wk === 'throw') { tossPose(p, 0, st); return; }
    if (st.aim && wk === 'lasso') { p[6] = [-0.4, 0, 2.6 - (st.swing || 0) * 2.2]; p[7] = [0, 0, 0.3]; return; }
    if (st.aim && wk) { p[6] = [-0.1, 0, 1.5]; p[7] = [0, 0, 0.05]; return; }
    if (st.hold === 'rod') { p[6] = [-0.1, 0, 0.9]; p[7] = [0, 0, 0.5]; }
    else if (st.hold === 'broom') { p[6] = [-0.1, 0, 0.35]; p[7] = [0, 0, 0.35]; }
    else if (st.hold === 'pail') pailPose(p, st);
    else if (st.hold === 'paper') { p[6] = [-0.12, 0, 0.1]; p[7] = [0, 0, 0.75]; }
  }
  /* kova: taşırken kol aşağıda, elden ele verirken iki el önde; dökerken geriye alınıp öne savrulur */
  function pailPose(p, st) {
    const E = ActorMotion.ease, q = st.pour != null ? st.pour : st.anim === 'pour' ? st.animT || 0 : -1;
    if (q >= 0) {
      const w = E(q / 0.24) * (1 - E((q - 0.24) / 0.14)), f = E((q - 0.24) / 0.16) * (1 - E((q - 0.6) / 0.35));
      p[6] = [-0.12, 0, 0.12 - 0.75 * w + 1.35 * f]; p[7] = [0, 0, 0.2 + 0.25 * f]; p[4] = [0.12, 0, 0.3 - 0.5 * w + 1.0 * f]; p[5] = [0, 0, 0.35 + 0.2 * f];
      p[2] = [p[2][0], p[2][1] - 0.35 * w + 0.3 * f, p[2][2] + 0.12 * w - 0.3 * f]; return;
    }
    if (st.anim === 'pass') { const f = Math.sin(Math.min(1, (st.animT || 0) / 0.9) * Math.PI); p[6] = [-0.05, 0, 0.25 + 0.55 * f]; p[7] = [0, 0, 0.3 + 0.4 * f]; p[4] = [0.1, 0, 0.4 + 0.5 * f]; p[5] = [0, 0, 0.6 + 0.4 * f]; p[2] = [p[2][0], p[2][1], p[2][2] - 0.14 * f]; return; }
    p[6] = [0.1, 0, 0.06 + p[6][2] * 0.3]; p[7] = [0, 0, 0.12]; p[2] = [p[2][0] - 0.05, p[2][1], p[2][2]];
  }
  /* dinamit atışı: kol geride gerili, sol kol hedefi gösterir, gövde sağa burulu bekler; atınca önce kalça ve omuz döner, kol
     kırbaç gibi öne savrulur, çubuk elden çıkar (TOSS_OUT), kol karşı dize iner, ağırlık öndeki ayağa biner, sonra doğrulur */
  const TOSS_T = 0.72, TOSS_OUT = 0.11;
  // zaman: omuz (z), dirsek, kolun yana açıklığı, gövdenin burulması, gövdenin eğilmesi, adım
  const TOSS = [[0, 2.62, 1.38, 0.36, -0.44, 0.13, 0], [0.05, 2.60, 1.05, 0.30, -0.18, 0.02, 0.45], [0.11, 1.96, 0.42, 0.08, 0.26, -0.20, 0.9], [0.18, 1.02, 0.28, -0.16, 0.48, -0.36, 1], [0.30, 0.34, 0.42, -0.34, 0.52, -0.38, 1], [0.44, 0.30, 0.50, -0.22, 0.30, -0.22, 0.7], [0.72, 0.12, 0.40, -0.10, 0, 0, 0]];
  function tossPose(p, u, st) {
    let i = 1; while (i < TOSS.length - 1 && TOSS[i][0] < u) i++;
    const a = TOSS[i - 1], b = TOSS[i], k = Math.max(0, Math.min(1, (u - a[0]) / (b[0] - a[0]))), e = k * k * (3 - 2 * k), v = (j) => a[j] + (b[j] - a[j]) * e, out = ActorMotion.ease((u - 0.5) / 0.22);
    const mix = (q, r) => { const o = p[q] || [0, 0, 0]; p[q] = [r[0] + (o[0] - r[0]) * out, r[1] + (o[1] - r[1]) * out, r[2] + (o[2] - r[2]) * out]; };
    mix(6, [-v(3), 0, v(1) - v(5)]); mix(7, [0, 0, v(2)]);
    const w = Math.max(0, 1 - u / 0.2);   // sol kol: önde hedefi gösterir, atışta kalçaya çekilir
    mix(4, [0.18 + 0.12 * w, 0, 1.32 * w - 0.28 * (1 - w)]); mix(5, [0, 0, 0.22 + 0.75 * (1 - w)]);
    const c = p[2] || [0, 0, 0], h = p[3] || [0, 0, 0];
    p[2] = [c[0], c[1] - v(4), c[2] + v(5)]; p[3] = [h[0], h[1] + v(4) * 0.85, h[2] - v(5) * 0.7];
    if (!st.riding && !(st.mv > 0.25) && !st.kneel) {   // yerinde atarken sol ayakla adım
      const s = v(6), g = (q, z) => { const o = p[q] || [0, 0, 0]; p[q] = [o[0], o[1], o[2] + z * s]; };
      g(8, 0.52); g(9, -0.34); g(10, -0.36); g(11, -0.22);
      if (p.t) p.t[1] = [(p.t[1] || [0, 0, 0])[0] + 1.3 * s, (p.t[1] || [0, 0, 0])[1] - 0.75 * s, (p.t[1] || [0, 0, 0])[2]]; else p.t = { 1: [1.3 * s, -0.75 * s, 0] };
    }
  }
  /* kement ipi elde (st.rope: ipin gövdeye göre yönü, sağa +): sağ kol ipin yönüne uzanır; ip arkadaysa kol geride
     (sürükler). Fırlatışta (st.swing 1 → 0) el baş üstünden öne iner. Sol kol olduğu gibi (binicide dizgin) */
  function ropeArm(p, st) {
    const rel = st.rope, e = Math.pow(Math.max(0, Math.min(1, st.swing || 0)), 2);
    let x, y, z, el;
    if (Math.abs(rel) > 1.9) { x = -0.1; y = 0; z = -0.5; el = 0.3; }
    else { x = -0.12; y = -Math.max(-0.9, Math.min(1.3, rel)); z = 1.0; el = 0.35; }
    p[6] = [x + (-0.3 - x) * e, y * (1 - e), z + (2.75 - z) * e]; p[7] = [0, 0, el + (0.25 - el) * e];
  }
  /* ip sargıları (kemiğe bağlı model): ipin ucunun bağlandığı halka (kemik b, merkez C, yarı eksenler U ve V; modelin
     dinlenme çerçevesinde). İnsan: göğüste kolların üstünden (kollar gövdeye bağlı); at: boyun; dört ayaklı: boynun dibi;
     kuş: göğüs */
  function ropeAttach(kind, d) {
    if (kind === 'h') return { b: 2, C: [-0.1, 13.9, 0], U: [3.15, 0, 0], V: [0, 0, 5.95] };
    if (kind === 'horse') { const r = 3.35; return { b: 2, C: [10.4, 25.7, 0], U: [-0.79 * r, 0.61 * r, 0], V: [0, 0, r] }; }
    const { L, W, yb, bodyR } = D3.animalDims(d);
    const x = d.shape === 'bird' ? 0.12 : d.shape === 'gator' ? 0.18 : 0.29;
    return { b: 1, C: [L * x, yb, 0], U: [-bodyR * 0.14, bodyR * 1.04 + 0.2, 0], V: [0, 0, W * 0.52 + 0.2] };
  }
  const ROPE_A = C('#dcc28c'), ROPE_B = C('#b8945a');
  // elips boyunca kısa borular (iki tonlu: ipin bükümü)
  function ropeRing(m, Cc, U, V, r, n = 24) {
    let prev = null;
    for (let i = 0; i <= n; i++) {
      const a = i / n * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
      const p = [Cc[0] + U[0] * ca + V[0] * sa, Cc[1] + U[1] * ca + V[1] * sa, Cc[2] + U[2] * ca + V[2] * sa];
      if (prev) m.tube(prev, p, r, r, i % 2 ? ROPE_A : ROPE_B, { seg: 5, caps: false });
      prev = p;
    }
  }
  /* kementteki ya da bağlı canlının ip sargıları; bağlı insanın ayak bileklerinde de iki sargı (bacaklar bitişik) */
  function buildRopeBind(kind, d, tied) {
    const m = new Mesh(2600), at = ropeAttach(kind, d);
    m.set({ bone: at.b, mat: MAT.CLOTH, flags: 0 });
    if (kind === 'h') {
      ropeRing(m, at.C, at.U, at.V, 0.4);
      ropeRing(m, [-0.1, 12.2, 0], [3.02, 0, 0], [0, 0, 5.9], 0.4);
      if (tied) { m.set({ bone: 1 }); ropeRing(m, [0.05, 2.4, 0], [1.5, 0, 0], [0, 0, 3.05], 0.36); ropeRing(m, [0.05, 3.4, 0], [1.5, 0, 0], [0, 0, 3.05], 0.36); }
    } else ropeRing(m, at.C, at.U, at.V, kind === 'horse' ? 0.36 : Math.max(0.22, Math.min(0.34, ((d && d.len) || 8) * 0.025)));
    return m;
  }
  /* kol erişimi: el, gövde kemiğinin dinlenme çerçevesindeki bir hedefe uzanır (yük taşırken eller yükü kavrar). Omuz
     açma (x), öne kaldırma (z) ve dirsek bükümü kaba bir aramayla bulunur; key verilirse sonuç önbellekte (sabit hedef).
     side: -1 sol kol (kemik 4-5), 1 sağ kol (6-7) */
  const rX = (v, a) => { const c = Math.cos(a), s = Math.sin(a); return [v[0], c * v[1] - s * v[2], s * v[1] + c * v[2]]; };
  const rZ = (v, a) => { const c = Math.cos(a), s = Math.sin(a); return [c * v[0] - s * v[1], s * v[0] + c * v[1], v[2]]; };
  function armHand(side, q) {
    const u = rZ(rX([0.35, -3.7, side * 0.35], q[0]), q[1]), w = rZ(rX(rZ([0.35, -3.95, side * 0.1], q[2]), q[0]), q[1]);
    return [-0.1 + u[0] + w[0], 16.9 + u[1] + w[1], side * 4.1 + u[2] + w[2]];
  }
  const REACH = new Map(), RLO = [-1.4, -0.9, 0], RHI = [1.4, 2.9, 2.6];
  function reach(p, side, T, key) {
    let q = key ? REACH.get(key + side) : null;
    if (!q) {
      const err = (v) => { const h = armHand(side, v); return (h[0] - T[0]) ** 2 + (h[1] - T[1]) ** 2 + (h[2] - T[2]) ** 2 + v[2] * v[2] * 0.01; };
      q = [0, 0.5, 0.8];
      let e = err(q), st = 0.4;
      for (let it = 0; it < 80 && st > 0.003; it++) {
        let imp = false;
        for (let k = 0; k < 3; k++) for (const d of [st, -st]) {
          const v = q[k]; q[k] = Math.max(RLO[k], Math.min(RHI[k], v + d));
          const e2 = err(q);
          if (e2 < e - 1e-9) { e = e2; imp = true; } else q[k] = v;
        }
        if (!imp) st *= 0.5;
      }
      if (key) { if (REACH.size > 256) REACH.clear(); REACH.set(key + side, q); }
    }
    p[side < 0 ? 4 : 6] = [q[0], 0, q[1]]; p[side < 0 ? 5 : 7] = [0, 0, q[2]];
  }

  // Hareketli bir hedefi iki eklemle yakala. Önce dirseğin açısını kol
  // uzunluklarından, sonra omuzun eğim ve yönünü el vektöründen bul.
  // Açılar göğüs uzayındadır, gövdenin dönüşü tutuşu bozamaz.
  function contactHands(p, B, frame, weight, lootQ, ground = null) {
    const local = frame && M4.mul(M4.invert(B.subarray(32, 48)), frame);   // frame null: hedefler zaten göğsün ekseninde
    const pocket = lootQ == null ? 0 : ActorMotion.ease((lootQ - 0.68) / 0.28);
    for (const side of [-1, 1]) {
      const hold = ground && ground.wl !== undefined ? weight * (side < 0 ? ground.wl : ground.wr) : weight;   // tek elle tutma (öbür elde silah ya da fener)
      if (!hold) continue;
      const arm = side < 0 ? 4 : 6, pull = side > 0 ? pocket : 0;
      const s = lootQ == null ? 0 : Math.sin(lootQ * 16) * side;
      const target = ground ? (side<0 ? ground.left : ground.right) : lootQ == null ? [3.55, 29.55, side * 1.02] :
        V3.lerp([7 + s, 4.35 + 0.35 * s, side * (1.85 + 0.5 * s)], [1.5, 6.6, 3.15], pull);
      const [x, y, z] = V3.sub(local ? M4.xform(local, target) : target, HUMAN_SK.piv[arm]);
      const a = Math.hypot(0.35, 3.7), b = Math.hypot(0.35, 3.95);
      const bend = Math.acos(clamp((x*x + y*y + z*z - 0.45**2 - a*a - b*b) / (2*a*b), -0.95, 0.9999))
        + Math.atan2(0.35, 3.7) - Math.atan2(0.35, 3.95);
      const v = V3.add([0.35, -3.7, side * 0.35], rZ([0.35, -3.95, side * 0.1], bend));
      const tilt = Math.asin(clamp(y / Math.hypot(v[0], v[1]), -1, 1)) - Math.atan2(v[1], v[0]);
      const yaw = Math.atan2(v[2], rZ(v, tilt)[0]) - Math.atan2(z, x);
      p[arm] = V3.lerp(p[arm] || [0, 0, 0], [0, yaw, tilt], hold);
      p[arm + 1] = V3.lerp(p[arm + 1] || [0, 0, 0], [0, 0, bend], hold);
    }
  }

  /* ---------------- at ---------------- */
  // At ve diğer hayvanlar için gövde profili. Kesitler [x, y, yarı yükseklik, yarı genişlik, z].
  function loft(m, rows, color, seg = 10) {
    const mid = rows[rows.length >> 1];
    m.surf(seg, rows.length - 1, (u, v) => {
      const [x, y, ry, rz, z = 0] = rows[Math.round(v * (rows.length - 1))];
      return [x, y + ry * Math.cos(TAU * u), z + rz * Math.sin(TAU * u)];
    }, color, [mid[0], mid[1], mid[4] || 0]);
  }
  const buildHorse = (L) => whole(horseSteps(L));
  function* horseSteps(L) {
    const m = new Mesh(8000);
    // don: eski görünüşte (don yok) bacak uçları hep koyudur; yenide yalnız koyu uçlu donlarda
    const col = C(L.col || '#7a5434'), mane = C(L.mane || '#1a1410'), dk = !L.don || L.pts, pts = mixc(col, [0.094, 0.055, 0.04], dk ? 0.62 : 0.16), muz = mixc(col, [0.14, 0.094, 0.07], dk ? 0.5 : 0.26), hoof = C(L.sock === 15 ? '#8a7a62' : '#2a2018'), GW = L.gw || 1, white = C('#efe9dc');
    const B = (b, mat = MAT.SOLID) => m.set({ bone: b, mat, flags: 0, wind: 0, param: 0 }), H = (b) => m.set(L.pat ? { bone: b, mat: 49 + L.pat, flags: 0, wind: L.ps || 0, param: L.pk || .5 } : { bone: b, mat: MAT.SOLID, flags: 0, wind: 0, param: 0 }), wz = (R) => R.map(r => [r[0], r[1], r[2] * (1 + (GW - 1) * .35), r[3] * GW]);
    H(1);
    // Sağrı, bel, cidago ve göğüs. Eyerin ve koşumun bağlantı noktaları sabit.
    loft(m, wz([
      [-12.72, 21, 0, 0], [-12.02, 21.5, 3.52, 3.02], [-10.21, 21.4, 5.28, 4.2],
      [-7.5, 21.64, 5.4, 4.65], [-5, 21.28, 4.95, 4.16], [-3, 21.07, 4.89, 4.07],
      [0, 20.78, 5.08, 4.33], [3.4, 20.88, 5.5, 4.24], [5.9, 21.15, 5.96, 4.12],
      [8.1, 21.35, 5.24, 3.98], [10, 21.36, 3.47, 2.92], [10.95, 21.8, 0, 0],
    ]), ([x, y]) => shade(col, (y - 21) * 0.013 - (x < -9 ? 0.06 : 0)), 16);
    yield; H(2);
    m.ell(8.14, 23.24, 0, 3.7, 3.88, 3.57 * GW, col, { nu: 12, nv: 8 });
    m.tube([7.4, 23.4, 0], [14.4, 31.22, 0], 3.85 * (1 + (GW - 1) * .5), 1.88 * GW, col, { seg: 12 });
    m.tube([6.1, 25.1, 0], [13.96, 32.17, 0], 2.32, 1.62, shade(col, 0.04), { seg: 10 });
    B(2, MAT.HAIR);
    for (let i = 0; i < 11; i++) {
      const x = 5.65 + 0.78 * i, y = 26.55 + i * 0.64, z = 1.27 - 0.065 * i;
      if (L.maneS === 1) m.tube([x, y, 0], [x - .55, y + 1.5, 0], z * .5, .22, shade(mane, i % 3 * 0.03), { seg: 5 });   // kırkılmış dik yele
      else if (L.maneS === 2) { for (const s of [1, i % 2 ? 1 : -1]) m.tube([x, y, 0], [x - 1.7, y - 5.2 - 1.3 * Math.sin(i * 1.7), s * (z * 1.4 + 1.9)], z, .16, shade(mane, i % 3 * 0.025), { seg: 7 }); }   // uzun yele
      else m.tube([x, y, 0], [x - 1.4, y - 1.8 - 0.6 * Math.sin(i * 2), z * 1.84], z, 0.09, shade(mane, i % 3 * 0.018), { seg: 7 });
    }
    yield; H(3);
    const blaze = white, face = L.face | 0, faceW = (p, n) => n[1] > .1 && (face === 1 ? Math.hypot((p[0] - 16.2) * .8, p[2] * 1.4) < .95 : face === 2 ? Math.abs(p[2]) < .36 && p[0] < 20.8 : face === 4 ? p[0] > 14.6 && Math.abs(p[2]) < 1.5 : L.blaze && Math.abs(p[2]) < 0.63 && p[0] < 20.4);
    loft(m, [
      [12.83, 31.25, 0, 0], [13.78, 31.24, 1.83, 1.5], [15.42, 31.35, 2.64, 2.01],
      [16.65, 31.21, 2.46, 1.94], [17.67, 30.68, 1.94, 1.56], [19.26, 28.83, 1.69, 1.34],
      [20.33, 27.65, 1.54, 1.57], [21.34, 27.4, 1.1, 1.28], [21.87, 27.45, 0, 0],
    ], (p, n) => faceW(p, n) ? blaze : p[0] > 19 ? (face === 4 ? mixc(muz, white, .55) : muz) : col, 14); B(3);
    m.tube([15.35, 30.38, 0], [20.05, 26.65, 0], 1.62, 1.04, shade(muz, -0.06), { seg: 9 });
    for (const sd of [-1, 1]) {
      yield;
      B(3);
      m.ell(20.89, 27.83, sd * 1.26, 0.39, 0.28, 0.21, HEYE, { nu: 7, nv: 5 });
      m.ell(16.86, 32.04, sd * 1.77, 0.41, 0.35, 0.24, HEYE, { nu: 9, nv: 5 });
      m.ell(17.03, 32.16, sd * 1.96, 0.106, 0.096, 0.076, blaze, { nu: 5, nv: 3 });
      m.tube([16.25, 32.43, sd * 1.71], [17.37, 32.27, sd * 1.57], 0.21, 0.13, shade(col, 0.13), { seg: 6 });
      m.tube([19.76, 26.83, sd * 1.21], [21.29, 26.99, sd * 1.25], 0.07, 0.04, HEYE, { seg: 5 });
      if (L.saddle) {
        m.tube([14.51, 33.1, sd * 1.35], [19.32, 28.16, sd * 1.52], 0.17, 0.15, pts, { seg: 6 });
        m.ell(19.32, 28.16, sd * 1.53, 0.32, 0.32, 0.17, C('#b99654'), { nu: 7, nv: 4 });
        m.tube([19.32, 28.16, sd * 1.52], [19.86, 29.8, 0], 0.16, 0.18, pts, { seg: 6 });
      }
      B(sd < 0 ? 13 : 14); const EH = L.ear || 1;
      // kulak: tabanı dar, ortası geniş bir yaprak; önü oyuk, ucu hafifçe içe kıvrık
      m.surf(10, 7, (u, v) => {
        const a = u * Math.PI * 2, r = (0.60 + 0.58 * v) * Math.pow(Math.max(0, 1 - v ** 2.3), 0.75) + 0.03, f = Math.sin(a);
        return [14.8 + 0.42 * v + r * (f > 0 ? -0.12 : 0.62) * f + (f > 0 ? 0.16 * r : 0), 32.95 + 3.25 * v * EH, sd * (1.02 + 0.80 * v - 0.42 * v * v) + r * 0.86 * Math.cos(a) + sd * 0.10 * r * f, f, v];
      }, ([x, y, z, f, v]) => (f > 0.3 ? shade(col, 0.15 - 0.22 * v) : v > 0.72 ? pts : shade(col, 0.02)), [14.7, 34.2, sd * 1.35]);
    }
    B(3, MAT.HAIR);
    m.tube([15.16, 33.73, 0], [17.61, 32.73, 0.72], 0.94, 0.08, mane, { seg: 8 });
    B(4, MAT.HAIR);
    m.tube([-11.3, 24.42, 0], [-13.65, 19.8, 0], 1.24, 1.56, mane, { seg: 9 });
    B(15, MAT.HAIR);
    m.ell(-13.65, 19.8, 0, 1.57, 1.67, 1.54, mane, { nu: 9, nv: 6 });
    for (let j = -2; j <= 2; j++) {
      m.tube([-13.66, 19.99, j * 0.48], [-15.86 + j * 0.43, 7.15 + j * j * 0.72, j * 0.62],
        1.27 * (L.maneS === 2 ? 1.2 : L.ear > 1.3 ? .72 : 1), 0.2, shade(mane, Math.abs(j) * 0.02), { seg: 7 });
    }
    const leg = (bu, bl, x, z, hind) => {
      z *= 1 + (GW - 1) * .5; H(bu);
      if (hind) { m.ell(-7.0, 17.6, z * 1.05, 3.4, 4.6, 1.7, col, { nu: 10, nv: 7 }); m.tube([x, 19.8, z], [x - 0.9, 9.6, z], 2.2, 1.25, col, { seg: 8 }); }
      else {
        m.ell(x + 0.45, 18.7, z, 2.53, 4.36, 1.57, col, { nu: 10, nv: 7 });
        m.tube([x, 19.2, z], [x + 0.3, 9.2, z], 1.8, 1.15, col, { seg: 8 });
      }
      const pl = L.pat === 1 || L.pat === 6 || L.pat === 7, pc = pl ? col : pts; if (pl) H(bl); else B(bl);   // desen bacağın altında da sürer
      const bx = hind ? x - 0.9 : x + 0.3;
      const bit = (hind ? 4 : 1) << (z > 0 ? 1 : 0), sk = L.sock & bit ? 1 : 0, sock = sk || (!L.don && L.blaze && (hind || z > 0)) ? blaze : pts, th = L.feather ? 1.14 : 1;
      m.ell(bx, hind ? 9.6 : 9.2, z, 1.2, 1.34, 1.19, pc, { nu: 8, nv: 5 });
      m.tube([bx, hind ? 9.6 : 9.2, z], [bx - (hind ? -0.3 : 0.1), 2.6, z], 0.98, 0.86, pc, { seg: 7 }); B(bl);
      m.ell(bx + 0.1, 2.55, z, 1.05 * th, 1.54, 0.95 * th, sock, { nu: 8, nv: 5 });
      if (sk) { const y1 = 3.2 + 3.4 * (L.sockH || 0); m.tube([bx + (hind ? .22 : -.07) * (1 - (y1 - 2.6) / 7), y1, z], [bx + (hind ? .3 : -.1), 2.5, z], .99, .9, white, { seg: 7 }); }   // seki
      if (L.feather) { m.set({ mat: MAT.HAIR }); const fc = sk ? white : mixc(pts, mane, .5); for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; m.tube([bx + .1 + Math.cos(a) * .7, 3.4, z + Math.sin(a) * .7], [bx - .1 + Math.cos(a) * 1.75, .55, z + Math.sin(a) * 1.6], .55, .16, shade(fc, (k % 3) * .03), { seg: 4, caps: false }); } m.set({ mat: MAT.SOLID }); }   // paça tüyü
      m.cyl(bx + 0.34, 0, z, 1.24, 1.57, hoof, { seg: 8, r2: 0.95 });
    };
    yield; leg(5, 6, 6.6, -2.6, false); leg(7, 8, 6.6, 2.6, false); yield;
    leg(9, 10, -7.6, -2.7, true); leg(11, 12, -7.6, 2.7, true); yield;
    if (L.saddle) {
      const SZ = Math.max(1, GW), bl = C(L.blanket || '#8a2a20'), cream = C('#e6dcc4'), lc = C('#5a3820'), lh = C('#86603a');
      B(1, MAT.CLOTH); m.set({ flags: F.TWOSIDED });
      const P = (u, v) => { const ph = (v - 0.5) * 2 * 1.35, x = -3.8 + u * 8.4; return [x, 20.9 + 5.55 * (1 + (SZ - 1) * .4) * Math.cos(ph), 4.6 * SZ * Math.sin(ph)]; };
      if (L.bp) m.set({ mat: [0, 43, 47, 41][L.bp], wind: L.bp === 1 ? .35 : .2, param: [0, .55, .25, .2][L.bp] });   // kilimin deseni
      m.surf(10, 12, P, (p) => { const e = Math.abs(p[0] - 0.4) > 3.6 || Math.abs(Math.atan2(p[2], p[1] - 20.9)) > 1.18; const s = Math.abs(p[0] - 0.4) > 3.0 && !e; return e ? cream : s ? shade(bl, -0.3) : bl; }, [0.4, 20.9, 0], false);
      m.set({ flags: 0, wind: 0, param: 0 });
      B(1);
      m.ell(0.3, 26.6, 0, 3.7, 1.05, 2.75, (p) => Math.hypot((p[0] - 0.3) / 3.7, p[2] / 2.75) < 0.62 ? lh : lc, { nu: 14, nv: 6 });
      m.cyl(3.55, 26.6, 0, 0.7, 2.95, lc, { seg: 8 });
      m.ell(3.55, 29.55, 0, 0.88, 0.45, 1.12, lh, { nu: 8, nv: 4 });
      m.box(-2.9, 27.6, 0, 0.6, 0.95, 2.25, lc);
      for (const sd of [-1, 1]) {
        m.tube([0.35, 26.7, sd * 2.7], [0.4, 23.6, sd * 4.55 * SZ], 0.42, 0.38, lc, { seg: 6, caps: false });
        m.tube([0.4, 23.6, sd * 4.55 * SZ], [0.75, 22.5, sd * 4.95 * SZ], 0.38, 0.3, lc, { seg: 6 });
        for (const q of [-1, 1]) m.tube([0.75, 22.6, sd * 4.95 * SZ], [0.85 + q * 0.95, 20.7, sd * 5.05 * SZ], 0.16, 0.2, C('#8d8068'), { seg: 5 });
        m.box(0.85, 20.5, sd * 5.05 * SZ, 1.05, 0.2, 0.72, C('#3a2a1c'));
        if (L.bags) m.box(-5.4, 23.4, sd * 4.55, 1.6, 1.6, 0.75, C('#6a4424'));
      }
    }
    return m;
  }
  /* dur–kıpırda: her dilimde (per sn) yeni bir hedefe (0–1) yumuşakça gider, kalan sürede bekler. Yalnız zamana bağlıdır */
  const hash1 = (n, s) => { const x = Math.sin(n * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); };
  const hold = (t, per, s, move) => { const n = Math.floor(t / per), a = hash1(n - 1, s); return a + (hash1(n, s) - a) * ActorMotion.ease((t / per - n) / move); };
  const moving = (t, per, move) => Math.min(1, (t / per - Math.floor(t / per)) / move) % 1;   // kıpırdanan payın 0–1 ilerleyişi, beklerken 0
  const shift = (t, per, s) => { const n = Math.floor(t / per); return Math.min(1, Math.abs(hash1(n, s) - hash1(n - 1, s)) * 2.2); };   // o kıpırdanışın büyüklüğü
  // seyrek kısa hareket: dilimin içinde rastgele bir anda 0'dan 1'e ilerler, öbür zamanlar 0
  const burst = (t, per, s, dur) => { const n = Math.floor(t / per), u = (t - n * per - hash1(n, s + 9) * (per - dur)) / dur; return u > 0 && u < 1 ? u : 0; };
  /* atın bir bacağı: toynak dinlenme yerinden (dx, dz) ötede, lift kadar havada; gövde y inmiş, pitch eğilmiş, roll yana
     yatmış olsa da yere basar. Ön dizler öne, arka dizler arkaya bükülür */
  /* yokuşta at tepeye yüklenir: gövdesi toynaklarının önüne (inerken gerisine) kayar, bacakları çekül yönüne yaklaşır.
     hill: gövdenin eğimi (radyan); [toynakların kayması, gövdenin inişi] */
  // gövdenin toynaklara göre kaçışı (ürkme, sert duruş): [geri, aşağı, yana]; toynaklar yerinde kalır
  const HX = [0, 0, 0];
  const climb = (hill) => { const x = -Math.sin(clamp(hill, -0.6, 0.6)) * 8.2; return [x, -x * x / 34]; };
  function hleg(P, i, dx, dz, lift, y, pitch, roll) {
    const front = i < 9, side = i === 5 || i === 9 ? -1 : 1, l1 = front ? 9.6 : 10, l2 = front ? 9.2 : 9.6;
    const dy = l1 + l2 + y + pitch * (front ? 6.6 : -7.6) - side * 2.65 * roll - lift;
    const h = Math.hypot(dy, dz), len = Math.min(l1 + l2, Math.hypot(dx, h));
    const bend = (front ? 1 : -1) * Math.acos(clamp((len * len - l1 * l1 - l2 * l2) / (2 * l1 * l2), -1, 1));
    const upper = Math.atan2(dx, h) + Math.atan2(l2 * Math.sin(bend), l1 + l2 * Math.cos(bend));
    P[i] = [-Math.atan2(dz, dy) - roll, 0, upper - pitch];
    P[i + 1] = [0, 0, -bend];
  }
  const HPOSE = {
    swim(t, ph) {
      const p = t * 5 + ph, pose = { 1: [0.04 * Math.sin(p), 0, 0.035], 2: [0, 0, 0.13], 3: [0, 0, 0.11 + 0.05 * Math.sin(p)], 4: [0.18 * Math.sin(p), 0, -0.5], 15: [0.27 * Math.sin(p - 0.8), 0, -0.55] };
      for (const i of [5, 7, 9, 11]) {
        const a = p + (i === 7 || i === 9 ? Math.PI : 0);
        pose[i] = [0, 0, (i < 9 ? 0.48 : -0.45) + 0.6 * Math.sin(a)];
        pose[i + 1] = [0, 0, -0.75 + 0.46 * Math.cos(a)];
      }
      return pose;
    },
    /* Bekleyen at: soluk alır, ağırlığını bir arka bacaktan öbürüne geçirip birini dinlendirir (toynağının ucuna basar,
       sağrısı o yana iner), boynu gevşek durur, başını ağır ağır kaldırır, çevirir, sonra öylece bekler; kulakları ayrı ayrı
       oynar, kuyruğu ara sıra sinek kovalar. Hareketler dur–kıpırda düzenindedir (hold): sürekli salınma yoktur.
       look: başını çevirdiği yön (atına yaklaşan oyuncu) */
    stand(t, ph = 0, nod = 0, paw = 0, look = 0, hill = 0) {
      const E = ActorMotion.ease, b = Math.sin(t * 1.3 + ph), w = hold(t, 11, ph, 0.13);
      const restL = E((0.4 - w) / 0.16), restR = E((w - 0.6) / 0.16), roll = 0.03 * (restL - restR), sway = 0.42 * (restL - restR) + HX[2], [lx0, ly] = climb(hill), lx = lx0 + HX[0], y = -0.16 + 0.07 * b + ly - HX[1];
      const up = hold(t, 7.9, ph + 1.7, 0.2), turn = hold(t, 6.1, ph + 4.2, 0.16) - 0.5, seen = Math.min(1, Math.abs(look) * 1.6);
      const neck = lerp(-0.36, 0.03, Math.max(up * up, seen * 0.85)) + 0.018 * b - hill * 0.45, yaw = lerp(turn * 0.62, look * 0.62, seen);
      const P = { t: { 1: [0, y, sway] }, 1: [roll, 0, 0],
        2: [0, yaw * 0.8, neck - nod * 0.10],
        3: [0.05 * turn + nod * 0.13, yaw * 0.72 + nod * 0.05, -neck * 0.55 - 0.02 * b],
      };
      HPOSE.tail(P, t, ph); HPOSE.ears(P, t, ph, seen);
      // ayaklar yerinde: gövdenin inişi ve yana kayması bacaklarla karşılanır; önler ara sıra bir adım yer değiştirir
      for (const i of [5, 7]) {
        const T = t + (i === 5 ? 0 : 9.7), x = (hold(T, 23, ph + i, 0.035) - 0.5) * 2.4, p = i === 5 ? paw : 0;
        hleg(P, i, x + 3.4 * p + lx, -sway, 1.4 * Math.sin(Math.PI * moving(T, 23, 0.035)) * shift(T, 23, ph + i) + 3.6 * p, y, 0, roll);
      }
      for (const [i, r, x] of [[9, restL, -0.7], [11, restR, 0.5]]) hleg(P, i, x + 1.7 * r + lx, -sway, 1.15 * r, y, 0, roll);
      return P;
    },
    /* otlayan at: önü alçalır, bir ön ayağı önde, burnu otta; koparır, çiğner, ağır ağır yana kayar */
    graze(t, ph = 0) {
      const chew = Math.sin(t * 5.2 + ph), tug = Math.sin(Math.PI * burst(t, 3.4, ph, 0.5)), side = hold(t, 4.3, ph + 2, 0.3) - 0.5, near = hold(t, 5.9, ph + 6, 0.25);
      // gövde az iner: boyun dibinden öne kayıp uzar, bir ön ayak önde bir ön ayak geridedir (kısa adımlarla yer değişir)
      const y = -0.62, pitch = -0.1, step = hold(t, 13, ph, 0.07) > 0.5 ? 1 : -1, was = hold(t - 13 * 0.93, 13, ph, 0.07) > 0.5 ? 1 : -1, u = moving(t, 13, 0.07), k = lerp(was, step, ActorMotion.ease(u || 1));
      const P = { t: { 1: [0, y, 0], 2: [1.2, -1.5, 0], 3: [0.75, 0.95, 0] }, 1: [0, 0, pitch], 2: [0, side * 0.5, -1.98 + 0.15 * near + 0.05 * tug],
        3: [0.05 * side, side * 0.3, 1.16 - 0.1 * near + 0.028 * chew + 0.16 * tug] };
      HPOSE.tail(P, t, ph); HPOSE.ears(P, t, ph, 0);
      const lift = was === step ? 0 : 1.5 * Math.sin(Math.PI * u);
      hleg(P, 5, 0.8 + 3.1 * k, 0, step > 0 ? lift : 0, y, pitch, 0); hleg(P, 7, 0.8 - 3.1 * k, 0, step < 0 ? lift : 0, y, pitch, 0);
      hleg(P, 9, 1.0, 0, 0, y, pitch, 0); hleg(P, 11, -1.4, 0, 0, y, pitch, 0);
      return P;
    },
    // kuyruk gevşek sarkar; ara sıra iki yana savrulup sineği kovar (ucu geç kalır)
    tail(P, t, ph) {
      const u = burst(t, 8.5, ph + 3, 1.7), f = 0.6 * Math.sin(Math.PI * u), a = u * TAU * 2;
      P[4] = [0.05 * Math.sin(t * 0.8 + ph) + f * Math.sin(a), 0, -0.03 - 0.1 * f]; P[15] = [0.05 * Math.sin(t * 0.8 + ph - 0.9) + f * 0.9 * Math.sin(a - 1.1), 0, 0.03];
    },
    // kulaklar ayrı ayrı döner; look > 0 iken ikisi de öne dikilir; ara sıra seğirir
    ears(P, t, ph, look) {
      for (const [i, s] of [[13, -1], [14, 1]]) {
        const h = hold(t, 2.7, ph + 7 + i, 0.12), f = Math.sin(burst(t, 4.6, ph + i, 0.32) * TAU * 1.5) * 0.35;
        P[i] = [s * (0.1 * (1 - look) - f), s * (0.55 - h * 1.1) * (1 - look), lerp(0.42 * h - 0.04, -0.1, look)];
      }
    },
    walk(p, mv, turn = 0, pivot = 0, normalized = true, hill = 0) {
      // Ara sahnelerdeki 0–1 hız aralığını oyundaki at hızına çevir.
      if (normalized) mv *= 2.5;
      // Adım, tırıs ve dörtnal arasında her toynağın evresi sürekli kalır.
      const trot = ActorMotion.ease((mv - 0.45) / 0.85), gal = ActorMotion.ease((mv - 1.4) / 0.96);
      const k = Math.min(1, mv * 1.65), stride = (4.2 + 1.75 * trot + 1.8 * gal) * k;
      const bounce = Math.sin(2 * p) * (0.24 + 0.36 * trot) * (1 - gal) + Math.sin(p) * gal * 0.94;
      const pitch = (Math.sin(2 * p + 0.4) * 0.022 + gal * Math.cos(p) * 0.073) * k;
      const [lx0, ly] = climb(hill), lx = lx0 + HX[0], y = k * (bounce - 0.65 - 0.36 * trot) - 0.25 * pivot + ly - HX[1];
      const sway = 0.44 * pivot * Math.cos(p) + HX[2];
      const bank = clamp(turn, -1, 1) * (0.045 * trot + 0.085 * gal);   // hızlı dönüşte içe yatar
      const P = { t: { 1: [0, y, sway] }, 1: [bank, 0, pitch],
        2: [0, -0.23 * turn, 0.077 * Math.sin(2 * p + 0.55) * k - pitch - hill * 0.45],
        3: [0, -0.14 * turn, 0.055 * Math.sin(2 * p + 1.1) * k],
        4: [0.24 * Math.sin(p) - 0.28 * turn, 0, -0.34 * gal],
        13: [0.12, 0, 0.49 * gal + 0.08 * Math.sin(p)], 14: [-0.12, 0, 0.46 * gal + 0.08 * Math.cos(p)],
        15: [0.28 * Math.sin(p - 0.84), 0.22 * turn, -0.31 * gal + 0.14 * Math.cos(p)] };
      for (const i of [5, 7, 9, 11]) {
        const front = i < 9, side = i === 5 || i === 9 ? -1 : 1;
        const off = (side > 0 ? Math.PI - 2.55 * gal : 0) + (front ? 0 : Math.PI * (0.52 + 0.48 * trot));
        const a = p + off, s = Math.sin(a), up = Math.max(0, Math.cos(a));
        // Basan toynak gövdenin dönüşünü ters yönde izler. Havada
        // yeni basış konumuna taşınır. Ön ve arka çiftler ayrı yay çizer.
        const f = a / TAU + 0.25, cycle = f - Math.floor(f);
        const yaw = (ActorMotion.ease(cycle * 2) - cycle - 0.25) * TAU * 0.18 * clamp(turn * 4, -1, 1) * ActorMotion.ease(pivot / 0.45);
        const x = front ? 7.15 : -8.25, z = side * (front ? 2.6 : 2.7);
        const lift = up * up * ((2.1 + 2.6 * gal) * k + pivot * 1.75);
        const dx = s * (stride - side * turn * k * 0.46) + (Math.cos(yaw) - 1) * x - Math.sin(yaw) * z + lx;
        const dz = Math.sin(yaw) * x + (Math.cos(yaw) - 1) * z - sway;
        hleg(P, i, dx, dz, lift, y, pitch, bank);
      }
      return P;
    },
    // m.br fren, m.sh ürkme, m.sd ürktüğü yan (js/rider.js track, js/reflex.js shy)
    motion(m, t, ph, st, paw = 0, hill = 0) {
      const k = ActorMotion.ease(((m.mv || 0) + (m.pivot || 0)) / 0.35), br = m.br || 0, sh = m.sh || 0;
      HX[0] = 1.1 * br + 0.9 * sh; HX[1] = 0.55 * br + 1.0 * sh; HX[2] = (m.sd || 0) * 1.3 * sh;
      let pose = HPOSE.stand(t, ph, st.nod || 0, paw * (1 - k), st.look || 0, hill);
      if (m.graze > 0.001) pose = POSE.mix(pose, HPOSE.graze(t, ph), m.graze, HORSE_SK.n);
      if (k) pose = POSE.mix(pose, HPOSE.walk(m.phase, m.mv, m.turn, m.pivot, false, hill), k, HORSE_SK.n);
      HX[0] = HX[1] = HX[2] = 0;
      if (br > 0.01 || sh > 0.01) {   // başını kaldırır; ürkünce kulaklar yatar, boyun gerilir
        pose[2][2] += 0.30 * br + 0.46 * sh; pose[3][2] -= 0.12 * br + 0.10 * sh; pose[2][1] -= (m.sd || 0) * 0.34 * sh; pose[3][1] -= (m.sd || 0) * 0.3 * sh;
        for (const i of [13, 14]) pose[i] = [pose[i][0], pose[i][1] * (1 - sh), lerp(pose[i][2], 0.62, sh)];
        if (pose[4]) pose[4] = [pose[4][0], pose[4][1], pose[4][2] - 0.3 * sh];
      }
      if (st.rear > 0) pose = POSE.mix(pose, HPOSE.rear(st.rear), ActorMotion.ease(st.rear / 0.25), HORSE_SK.n);
      return pose;
    },
    rear(k) { return { t: { 1: [0, 4 * k, 0] }, 1: [0, 0, 0.55 * k], 2: [0, 0, 0.2 * k], 5: [0, 0, 0.9 * k], 6: [0, 0, -1.4 * k], 7: [0, 0, 0.7 * k], 8: [0, 0, -1.2 * k], 9: [0, 0, -0.5 * k], 11: [0, 0, -0.5 * k] }; },
  };

  /* ---------------- dış nesneler ---------------- */
  const P3 = {};
  // Boy ve taç genişliği ayrı: yaşlı ağaç büyürken gövde geçiş alanını kapatmaz.
  P3.oak = (m, x, y, z, s, rng, pal, form = 'oak') => {
    const birch = form === 'birch', slender = birch || form === 'poplar', fruit = form === 'apple';
    const tr = C(birch ? '#d9d1b5' : slender ? '#746447' : '#503a29');
    const h = 39 * s, w = (slender ? 0.57 : fruit ? 0.82 : 1.15) * (0.82 + 0.24 * s);
    const r = (slender ? 1.14 : 1.65) * (0.69 + 0.36 * s), bend = (rng() - 0.5) * w * 5;
    const cols = pal || [C('#314d22'), C('#3f6129'), C('#557a35')];
    m.set({ mat: MAT.SOLID, wind: 0, flags: F.HOLE, bone: 0 });
    // gövde ve dalların uçları toprağın, gövdenin ya da tacın içinde kalır: kapakları kurulmaz
    m.tube([x, y - 2, z], [x + bend, y + h * 0.68, z], r, r * 0.44, tr, { seg: 7, caps: false });
    if (birch) for (let i = 1; i < 7; i++) {
      const t = 0.055 * i + rng() * 0.025, rad = r * (1 - t * 0.8) + 0.08;
      m.tube([x + bend * t / 0.68, y + h * t, z], [x + bend * t / 0.68, y + h * t + 0.55, z], rad, rad, C('#756655'), { seg: 6, caps: false });
    }
    const n = slender ? 5 : 7, cy = y + h * (slender ? 0.64 : 0.72);
    for (let i = 0; i < n; i++) {
      const a = i * 2.4 + rng() * 0.55, dist = w * (7 + rng() * 4);
      const bx = x + bend + Math.cos(a) * dist, bz = z + Math.sin(a) * dist;
      const by = cy + (slender ? i * 0.078 - 0.18 : rng() * 0.21 - 0.14) * h;
      const rr = (6 + rng() * 3) * w;
      m.set({ mat: MAT.SOLID, wind: 0 });
      m.tube([x + bend * 0.48, y + h * 0.33, z], [bx, by, bz], r * 0.47, 0.34, tr, { seg: 4, caps: false });
      m.set({ mat: MAT.FOLIAGE, wind: 0.7, windBase: y + h * 0.35, windH: h * 0.65 });
      m.ell(bx, by, bz, rr, h * (slender ? 0.19 : 0.15), rr, cols[by > cy ? 2 : i % 3 ? 1 : 0],
        { nu: 8, nv: 5, amp: 0.18, fr: 2.6, seed: rng() * 50 });
      if (fruit && i % 2) m.ell(bx + Math.cos(a) * rr, by - 1, bz + Math.sin(a) * rr, 0.9, 1, 0.9, C('#b64631'), { nu: 5, nv: 3 });
    }
    m.ell(x + bend, cy, z, 12 * w, h * (slender ? 0.36 : 0.27), 12 * w, cols[1], { nu: 11, nv: 8, amp: 0.13, fr: 2.4, seed: rng() * 50 });
    m.ell(x + bend - w, y + h * 0.87, z - w, 7 * w, h * 0.13, 7 * w, cols[2], { nu: 8, nv: 5, amp: 0.15, seed: rng() * 50 });
    m.set({ wind: 0, flags: 0 });
  };
  P3.pine = (m, x, y, z, s, rng, snowy, form = 'pine') => {
    const giant = form === 'sequoia', narrow = form === 'cypress', fir = form === 'fir';
    const h = 46 * s, r = giant ? 5.4 : narrow ? 1.4 : 1.3 + 0.4 * s;
    const base = giant ? 0.42 : narrow || fir ? 0.13 : 0.22 + rng() * 0.14;
    const width = (giant ? 19 : narrow ? 6 : fir ? 14 : 12) * (0.79 + 0.14 * s);
    const tr = C(giant ? '#80442c' : '#513624');
    m.set({ mat: MAT.SOLID, wind: 0, flags: F.HOLE, bone: 0 });
    m.tube([x, y - r, z], [x, y + h * 0.86, z], r, r * 0.27, tr, { seg: giant ? 9 : 6, caps: false });
    if (giant) for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3;
      m.tube([x + 6 * Math.cos(a), y - 3, z + 6 * Math.sin(a)], [x, y + 26, z], 2.4, 1.3, tr, { seg: 5, caps: false });
    }
    m.set({ mat: MAT.FOLIAGE, wind: 0.36, windBase: y + base * h, windH: (1 - base) * h });
    const dark = C('#1d3523'), mid = C(fir ? '#315347' : narrow ? '#314927' : '#2f502e'), lt = C(fir ? '#567968' : '#466939');
    const layers = narrow ? 3 : giant || fir ? 6 : 4, snw = C('#e4eaf0');
    for (let i = 0; i < layers; i++) {
      const t = i / (layers - 1), ph = rng() * 6;
      const rad = width * (narrow ? 0.88 + 0.14 * Math.sin(Math.PI * t) - 0.26 * t : 1 - 0.61 * t);
      const y0 = y + h * (base + (1 - base) * t * 0.73), height = (1 - base) * h * (0.27 + (1 - t) * (narrow ? 0.4 : 0.19));
      const P = (u, v) => {
        const a = u * Math.PI * 2, edge = Math.sin(a * 7 + ph) * 0.16 + Math.cos(a * 3 + ph) * 0.09;
        const rr = rad * (1 - v ** (narrow ? 2.2 : 0.85)) * (1 + edge);
        return [x + Math.cos(a) * rr, y0 + v * height - (1 - v) * edge * 9, z + Math.sin(a) * rr];
      };
      m.surf(m.lod ? 11 : 16, m.lod ? 2 : 3, P, (p, n) => snowy && n[1] > 0.25 && p[1] > y0 + height * 0.25 ? snw : p[1] < y0 + height * 0.18 ? dark : n[1] > 0.48 ? lt : mid, [x, y0 - 4, z]);
    }
    m.set({ wind: 0, flags: 0 });
  };
  // kışın çıplak yaprak döken ağaç: gövde ve çatallanan dallar; karda dalların üstü beyaz
  P3.bare = (m, x, y, z, s, rng, snowy) => {
    const tr = C('#4e3826'), sn = C('#e8edf2');
    m.set({ mat: MAT.SOLID, wind: 0, flags: 0, bone: 0 });
    m.tube([x, y - 1, z], [x + 0.6 * s, y + 16 * s, z - 0.4 * s], 1.65 + 0.38 * s, 1.1, tr, { seg: 7 });
    const n = 5 + Math.floor(rng() * 2);
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2 + rng() * 0.6, h0 = (9 + rng() * 6) * s, L = (8 + rng() * 5) * Math.sqrt(s), up = (13 + rng() * 8) * s;
      const p0 = [x + 0.3 * s, y + h0, z], p1 = [x + Math.cos(a) * L, y + h0 + up, z + Math.sin(a) * L * 0.8];
      m.tube(p0, p1, 0.8 * s, 0.35 * s, tr, { seg: 4 });
      const p2 = [p1[0] + Math.cos(a + 0.8) * 4 * s, p1[1] + 3 * s, p1[2] + Math.sin(a + 0.8) * 3 * s];
      m.tube(p1, p2, 0.35 * s, 0.18 * s, tr, { seg: 3 });
      if (snowy) { m.ell(p1[0], p1[1] + 0.4 * s, p1[2], 1.1 * s, 0.5 * s, 1.1 * s, sn, { nu: 6, nv: 3, ymin: 0 }); }
    }
  };
  P3.dead = (m, x, y, z, s, burnt) => {
    const tr = C(burnt ? '#1e1916' : '#6a5a4a');   // burnt: yanmış ağaç (js/blaze.js)
    if (burnt) { m.set({ mat: MAT.SOLID, wind: 0, flags: 0, bone: 0 }); m.tube([x - 0.4, y + 8 * s, z], [x - 5 * s, y + 13 * s, z + 3 * s], 0.7 * s, 0.35 * s, tr, { seg: 5 }); m.tube([x, y - 0.6, z], [x, y + 0.5, z], 3.4 * s, 2.6 * s, C('#2b2521'), { seg: 9 }); }
    m.set({ mat: MAT.SOLID, wind: 0, flags: 0, bone: 0 });
    m.tube([x, y - 1, z], [x + 1, y + 22 * s, z], 1.8 * s, 0.8 * s, tr, { seg: 6 });
    m.tube([x + 0.5, y + 12 * s, z], [x + 8 * s, y + 20 * s, z + 2], 0.8 * s, 0.3 * s, tr, { seg: 5 });
    m.tube([x + 0.5, y + 15 * s, z], [x - 7 * s, y + 23 * s, z - 2], 0.7 * s, 0.3 * s, tr, { seg: 5 });
  };
  P3.bush = (m, x, y, z, s, rng, cols) => {
    cols = cols || (rng() > 0.5 ? [C('#3a5a26'), C('#4a6e30'), C('#5e8440')] : [C('#40562a'), C('#506a34'), C('#688246')]);
    m.set({ mat: MAT.FOLIAGE, wind: 0.5, windBase: y, windH: 10 * s, flags: 0, bone: 0 });
    const n = 3 + Math.floor(rng() * 3);
    for (let i = 0; i < n; i++) {
      const a = rng() * 6.28, r = rng() * 4 * s, rr = (3.5 + rng() * 2.5) * s;
      m.ell(x + Math.cos(a) * r, y + rr * 0.6, z + Math.sin(a) * r, rr, rr * 0.8, rr, cols[i % 3], { nu: 9, nv: 6, amp: 0.18, seed: rng() * 40, ymin: -0.6 });
    }
    m.set({ wind: 0 });
  };
  P3.tuft = (m, x, y, z, rng, cols, hgt = 3.2) => {
    m.set({ mat: MAT.FOLIAGE, wind: 0.9, windBase: y, windH: hgt, flags: F.TWOSIDED | F.NOSHADOW, bone: 0 });
    const n = 3 + Math.floor(rng() * 3);
    for (let i = 0; i < n; i++) {
      const a = rng() * Math.PI, ox = (rng() - 0.5) * 2.4, oz = (rng() - 0.5) * 2.4, hh = hgt * (0.6 + rng() * 0.6), lean = (rng() - 0.5) * 1.6;
      const dx = Math.cos(a) * 0.55, dz = Math.sin(a) * 0.55, c = cols[Math.floor(rng() * cols.length)], nrm = [Math.sin(a), 0.3, -Math.cos(a)];
      m.tri([x + ox - dx, y - 0.3, z + oz - dz], [x + ox + dx, y - 0.3, z + oz + dz], [x + ox + lean, y + hh, z + oz + lean * 0.5], nrm, nrm, nrm, c);
    }
    m.set({ wind: 0, flags: 0 });
  };
  P3.rock = (m, x, y, z, r, rng, col) => {
    const c1 = C(col || '#77706a'), c2 = C('#948c84');
    m.set({ mat: MAT.STONE, wind: 0, flags: 0, bone: 0 });
    m.ell(x, y + r * 0.25, z, r, r * 0.72, r * (0.8 + rng() * 0.3), (p, n) => n[1] > 0.55 ? c2 : c1, { nu: 9, nv: 6, amp: 0.22, fr: 1.8, seed: rng() * 60, ymin: -0.5 });
  };
  /* ---- kalıplar ----
     Ağaç, çalı ve kaya dünyada binlerce kez geçer. Her birini köşe köşe hesaplamak, hızlı giderken karenin en pahalı işiydi (telefonda
     tek meşe birkaç ms). Bunun yerine tür, biçim, renk ve boy basamağı başına MVAR kalıp bir kez kurulur; dünyadaki her örnek bir
     kalıbın döndürülmüş ve ölçeklenmiş kopyasıdır. Hangi kalıp ve hangi açı yerin tohumundan çıkar: aynı yerde hep aynı ağaç */
  const MOLDS = new Map(), MVAR = 7, RAW = { oak: P3.oak, pine: P3.pine, bare: P3.bare, bush: P3.bush, rock: P3.rock };
  const colKey = (L) => { if (!L) return 0; if (typeof L === 'string') return L; let h = 7; for (const c of L) h = h * 31 + c[0] * 997 + c[1] * 131 + c[2] * 17; return h.toFixed(4); };
  function mold(key, lod, build) {
    let T = MOLDS.get(key); if (T) return T;
    if (MOLDS.size > 500) MOLDS.clear();   // mevsim ve ayar değiştikçe birikmesin
    let h = 2166136261; for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
    const q = new Mesh(2048); q.lod = lod; build(q, RNG(h >>> 0));
    MOLDS.set(key, T = { n: q.count, f: new Float32Array(q.buf.slice(0, q.count * 32)), st: Object.assign({}, q.st) }); T.u = new Uint32Array(T.f.buffer);
    return T;
  }
  function stamp(m, T, x, y, z, k, a) {
    while (m.count + T.n > m.cap) m.grow();
    if (m.uBuf !== m.buf) { m.uBuf = m.buf; m.u32 = new Uint32Array(m.buf); }
    const F_ = m.f32, U = m.u32, S = T.f, V = T.u, bb = m.bb, n = T.n * 8, c = Math.cos(a), s = Math.sin(a), ck = c * k, sk = s * k;
    let o = m.count * 8, x0 = bb[0], y0 = bb[1], z0 = bb[2], x1 = bb[3], y1 = bb[4], z1 = bb[5];
    for (let i = 0; i < n; i += 8, o += 8) {
      const X = S[i], Z = S[i + 2], NX = S[i + 3], NZ = S[i + 5], px = x + X * ck + Z * sk, py = y + S[i + 1] * k, pz = z - X * sk + Z * ck;
      F_[o] = px; F_[o + 1] = py; F_[o + 2] = pz; F_[o + 3] = NX * c + NZ * s; F_[o + 4] = S[i + 4]; F_[o + 5] = NZ * c - NX * s; U[o + 6] = V[i + 6]; U[o + 7] = V[i + 7];
      if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py; if (pz < z0) z0 = pz; if (pz > z1) z1 = pz;
    }
    bb[0] = x0; bb[1] = y0; bb[2] = z0; bb[3] = x1; bb[4] = y1; bb[5] = z1; m.count += T.n; m.boneMask |= 1; Object.assign(m.st, T.st);
  }
  // boy basamağı: kalıp en yakın basamakta kurulur, kalan fark ölçekle kapanır (en çok %7)
  const stepOf = (s) => Math.pow(1.14, Math.round(Math.log(s) / Math.log(1.14)));
  const plain = (m) => !m.stack.length && m.st.bone === 0;
  P3.oak = (m, x, y, z, s, rng, pal, form = 'oak') => {
    if (!plain(m)) return RAW.oak(m, x, y, z, s, rng, pal, form); const q = stepOf(s), v = Math.floor(rng() * MVAR);
    stamp(m, mold(`o${form}|${colKey(pal)}|${q.toFixed(3)}|${v}|${m.lod}`, m.lod, (t, r) => RAW.oak(t, 0, 0, 0, q, r, pal, form)), x, y, z, s / q, rng() * TAU);
  };
  P3.pine = (m, x, y, z, s, rng, snowy, form = 'pine') => {
    if (!plain(m)) return RAW.pine(m, x, y, z, s, rng, snowy, form); const q = stepOf(s), v = Math.floor(rng() * MVAR);
    stamp(m, mold(`p${form}|${snowy ? 1 : 0}|${q.toFixed(3)}|${v}|${m.lod}`, m.lod, (t, r) => RAW.pine(t, 0, 0, 0, q, r, snowy, form)), x, y, z, s / q, rng() * TAU);
  };
  P3.bare = (m, x, y, z, s, rng, snowy) => {
    if (!plain(m)) return RAW.bare(m, x, y, z, s, rng, snowy); const q = stepOf(s), v = Math.floor(rng() * MVAR);
    stamp(m, mold(`b${snowy ? 1 : 0}|${q.toFixed(3)}|${v}|${m.lod}`, m.lod, (t, r) => RAW.bare(t, 0, 0, 0, q, r, snowy)), x, y, z, s / q, rng() * TAU);
  };
  P3.bush = (m, x, y, z, s, rng, cols) => {
    if (!plain(m)) return RAW.bush(m, x, y, z, s, rng, cols); const v = Math.floor(rng() * MVAR * 2);
    stamp(m, mold(`c${colKey(cols)}|${v}|${m.lod}`, m.lod, (t, r) => RAW.bush(t, 0, 0, 0, 1, r, cols)), x, y, z, s * (0.92 + rng() * 0.16), rng() * TAU);
  };
  P3.rock = (m, x, y, z, r, rng, col) => {
    if (!plain(m)) return RAW.rock(m, x, y, z, r, rng, col); const v = Math.floor(rng() * MVAR);
    stamp(m, mold(`r${colKey(col)}|${v}|${m.lod}`, m.lod, (t, g) => RAW.rock(t, 0, 0, 0, 8, g, col)), x, y, z, r / 8, rng() * TAU);
  };
  P3.barrel = (m, x, y, z, r = 4, h = 10.5) => {
    m.set({ mat: MAT.PLANKV, wind: 0, flags: 0, bone: 0 });
    const wood = C('#6a4428'), hoop = C('#2e2a26');
    const P = (u, v) => { const th = u * Math.PI * 2, b = 1 + 0.12 * Math.sin(v * Math.PI); return [x + Math.cos(th) * r * b, y + v * h, z + Math.sin(th) * r * b]; };
    m.surf(12, 6, P, (p) => (Math.abs(p[1] - y - h * 0.18) < 0.6 || Math.abs(p[1] - y - h * 0.82) < 0.6) ? hoop : wood, [x, y + h / 2, z], true);
    m.set({ mat: MAT.SOLID });
    m.cyl(x, y + h - 0.2, z, r, 0.25, shade(wood, 0.1), { seg: 12 });
  };
  P3.crate = (m, x, y, z, s = 5, col = '#9a6e40') => {
    m.set({ mat: MAT.PLANKH, wind: 0, flags: 0, bone: 0 });
    const c = C(col);
    m.box(x, y + s, z, s, s, s, c, { top: shade(c, 0.08) });
    m.set({ mat: MAT.SOLID });
    m.box(x, y + s, z + s + 0.05, s, 0.5, 0.15, shade(c, -0.3));
    m.box(x, y + s, z + s + 0.05, 0.5, s, 0.15, shade(c, -0.3));
  };
  P3.haybale = (m, x, y, z, ang) => {
    m.set({ mat: MAT.STRAW, wind: 0, flags: 0, bone: 0 });
    m.push(M4.mul(M4.translate(x, y + 5.5, z), M4.mul(M4.rotY(-ang), M4.rotX(Math.PI / 2))));
    m.cyl(0, -6, 0, 5.8, 12, C('#c8a860'), { seg: 12, bottom: true, topCol: C('#b89850') });
    m.pop();
  };
  /* toptan mal (js/data.js GOODS görünüşü): sandık, fıçı, çuval, travers demeti, saman ya da kumaş balyası. Merkez
     orijinde; x derinlik, y yükseklik, z en (taşıyan iki eliyle yanlarından tutar). GOODS_H: yarı boylar */
  const GOODS_H = { crate: [3.2, 3.0, 4.2], barrel: [3.0, 3.8, 3.0], sack: [3.0, 2.9, 4.0], ties: [2.5, 2.4, 6.6], hay: [3.2, 3.0, 4.6], bale: [3.0, 2.7, 4.2], basket: [3.0, 2.8, 4.0], churn: [2.7, 4.4, 2.7] };
  P3.goodsLook = (g) => { const d = typeof GOODS !== 'undefined' && GOODS[g]; return d && GOODS_H[d.look] ? d.look : 'crate'; };
  P3.goodsH = (g) => GOODS_H[P3.goodsLook(g)];
  P3.goods = (m, g) => {
    const look = P3.goodsLook(g), [hx, hy, hz] = GOODS_H[look], tint = typeof GOODS !== 'undefined' && GOODS[g] && GOODS[g].c;
    m.set({ mat: MAT.SOLID, wind: 0, flags: 0, bone: 0 });
    if (look === 'barrel') {
      const wood = C('#7a4e2a'), hoop = C('#2e2a26');
      m.set({ mat: MAT.PLANKV });
      const P = (u, v) => { const th = u * Math.PI * 2, r = hx * (0.9 + 0.1 * Math.sin(v * Math.PI)); return [Math.cos(th) * r, -hy + v * 2 * hy, Math.sin(th) * r]; };
      m.surf(12, 6, P, (p) => Math.abs(Math.abs(p[1]) - hy * 0.62) < 0.5 ? hoop : wood, [0, 0, 0], true);
      m.set({ mat: MAT.SOLID });
      m.cyl(0, hy - 0.2, 0, hx * 0.9, 0.2, shade(wood, 0.12), { seg: 12 });
      m.cyl(0, -hy, 0, hx * 0.9, 0.2, shade(wood, -0.1), { seg: 12, bottom: true, top: false });
    } else if (look === 'basket') {
      const c = C('#a07c48'), t = C(tint);
      m.set({ mat: MAT.STRAW });
      m.box(0, -0.6, 0, hx * 0.86, hy * 0.72, hz * 0.9, c, { top: shade(c, -0.3) });
      m.set({ mat: MAT.SOLID }); m.box(0, hy * 0.42, 0, hx, 0.35, hz, shade(c, -0.25));
      for (const [x, z, r, k] of [[-1.1, -2, 1.5, 0], [1.1, -1.4, 1.4, 1], [-0.9, 0.9, 1.6, 2], [1.2, 1.6, 1.4, 0], [0, 2.7, 1.2, 1]]) m.ell(x, hy * 0.55, z, r, r * 0.85, r, k === 1 && g === 'veg' ? C('#c8583a') : shade(t, k * 0.08), { nu: 7, nv: 5 });
    } else if (look === 'churn') {
      const c = C(tint);
      m.cyl(0, -hy, 0, hx, hy * 1.3, c, { seg: 14, bottom: true }); m.cyl(0, hy * 0.3, 0, hx, hy * 0.35, shade(c, 0.05), { seg: 14, r2: hx * 0.62 }); m.cyl(0, hy * 0.65, 0, hx * 0.62, hy * 0.22, c, { seg: 12 }); m.cyl(0, hy * 0.87, 0, hx * 0.74, hy * 0.14, shade(c, 0.14), { seg: 12 });
      for (const s of [-1, 1]) m.tube([0, hy * 0.2, s * hz], [0, -hy * 0.2, s * (hz + 0.5)], 0.3, 0.3, shade(c, -0.35), { seg: 5 });
    } else if (look === 'sack') {
      const c = C(tint || '#c8b48a');
      m.set({ mat: MAT.CLOTH });
      m.ell(0, -0.3, 0, hx, hy * 0.85, hz, c, { nu: 12, nv: 8, amp: 0.06, seed: 3 });
      m.ell(0, hy * 0.62, 0, hx * 0.45, hy * 0.4, hz * 0.4, shade(c, -0.08), { nu: 8, nv: 5 });
      m.set({ mat: MAT.SOLID }); m.cyl(0, hy * 0.75, 0, 0.7, 0.5, C('#8a6a44'), { seg: 6 });
    } else if (look === 'ties') {
      m.set({ mat: MAT.PLANKH });
      for (const [y, c] of [[-hy * 0.5, '#6a4a2c'], [hy * 0.5, '#7a5634']]) m.box(0, y, 0, hx, hy * 0.5 - 0.05, hz, C(c), { top: C('#9a7448') });
      m.set({ mat: MAT.SOLID });
      for (const z of [-hz * 0.5, hz * 0.5]) m.box(0, 0, z, hx + 0.12, hy + 0.12, 0.35, C('#3a2a1a'));
    } else if (look === 'hay' || look === 'bale') {
      const c = C(look === 'hay' ? '#c8a850' : tint || '#8a6a8a');
      m.set({ mat: look === 'hay' ? MAT.STRAW : MAT.CLOTH });
      m.box(0, 0, 0, hx, hy, hz, c, { top: shade(c, 0.12) });
      m.set({ mat: MAT.SOLID });
      for (const z of [-hz * 0.45, hz * 0.45]) m.box(0, 0, z, hx + 0.1, hy + 0.1, 0.3, C(look === 'hay' ? '#8a6a30' : '#4a3a2a'));
    } else {
      const c = C('#9a6e40'), d = C('#5a3a20');
      m.set({ mat: MAT.PLANKH });
      m.box(0, 0, 0, hx, hy, hz, c, { top: shade(c, 0.1) });
      m.set({ mat: MAT.SOLID });
      // kenar çıtaları ve yanlarda çapraz destek
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) m.box(sx * (hx - 0.2), 0, sz * (hz - 0.2), 0.32, hy + 0.05, 0.32, d);
      for (const sy of [-1, 1]) for (const sz of [-1, 1]) m.box(0, sy * (hy - 0.2), sz * (hz - 0.2), hx + 0.05, 0.32, 0.32, d);
      for (const sx of [-1, 1]) { m.push(M4.mul(M4.translate(sx * (hx + 0.06), 0, 0), M4.rotX(-Math.atan2(hy, hz)))); m.box(0, 0, 0, 0.1, 0.3, Math.hypot(hy, hz) - 0.4, d); m.pop(); }
      if (g === 'meds') { const r = C('#c02a20'); m.box(0, hy + 0.05, 0, 0.6, 0.06, 2.0, r); m.box(0, hy + 0.05, 0, 2.0, 0.06, 0.6, r); }
      else if (tint) { m.box(0, hy + 0.05, 0, 1.5, 0.06, 2.2, C(tint)); for (const sx of [-1, 1]) m.box(sx * (hx + 0.12), 0, 0, 0.06, 1.1, 1.8, C(tint)); }   // malın etiketi
    }
  };
  // dürülüp bağlanmış post: z ekseni boyunca rulo, iki bağ (2D çizimindeki gibi); merkez orijinde
  P3.peltR = (big) => (big ? 2.4 : 1.85);
  P3.peltRoll = (m, col, big) => {
    const r = P3.peltR(big), hl = big ? 5.4 : 4, c = C(col || '#7a5a3a');
    m.set({ mat: MAT.HAIR, wind: 0, flags: 0, bone: 0 });
    m.tube([0, 0, -hl], [0, 0, hl], r, r, (p, n) => n[1] > 0.55 ? shade(c, 0.12) : n[1] < -0.4 ? shade(c, -0.2) : c, { seg: 10 });
    m.set({ mat: MAT.SOLID });
    for (const k of [-0.5, 0.5]) m.tube([0, 0, hl * k - 0.35], [0, 0, hl * k + 0.35], r + 0.16, r + 0.16, C('#c8a870'), { seg: 10, caps: false });
  };
  // oyuncunun kampı (js/entities.js Camp, 2D çizimindeki düzen): ortada taş halka, çapraz odunlar ve alev; kuzeydoğuda
  // küçük çadır, batıda oturak kütüğü; merkez ateş, yer y = 0
  P3.campsite = (m, tent = true, lit = true) => {
    m.set({ mat: MAT.STONE, wind: 0, flags: 0, bone: 0 });
    for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2; m.ell(Math.cos(a) * 4.5, 0.6, Math.sin(a) * 4, 1.4, 1.0, 1.2, C('#6a6660'), { nu: 6, nv: 4 }); }
    m.set({ mat: MAT.SOLID });
    const wood = C(lit ? '#4a3222' : '#2c211a');
    m.tube([-3, 0.7, -1.1], [3, 0.7, 1.1], 0.6, 0.6, wood, { seg: 6 });
    m.tube([-3, 0.7, 1.1], [3, 0.7, -1.1], 0.6, 0.6, wood, { seg: 6 });
    m.tube([-16, 2, 4], [-6, 2, 4], 2, 2, (p, n) => Math.abs(n[0]) > 0.8 ? C('#a07a4a') : C('#6a4424'), { seg: 8 });   // kesik yüzleri açık renk
    if (lit) { m.set({ mat: MAT.FIRE, flags: F.NOSHADOW }); m.cyl(0, 1, 0, 2.4, 5.2, C('#f0a030'), { seg: 7, r2: 0.3 }); }
    if (!tent) { m.set({ mat: MAT.SOLID, flags: 0 }); return; }
    m.set({ mat: MAT.CLOTH, flags: F.TWOSIDED });
    m.cyl(16, 0, -9, 7.5, 12, C('#b8a880'), { seg: 4, r2: 0.2, a0: Math.PI / 4, a1: Math.PI / 4 + Math.PI * 2 });
    m.set({ mat: MAT.SOLID, flags: 0 });
  };
  // sokak lambası (gaz): direk, cam fener (kendinden yanar, gece)
  P3.lamp = (m, x, y, z, el) => {
    const iron = C(el ? '#2e3834' : '#3a322c');
    m.set({ mat: MAT.SOLID, wind: 0, flags: 0, bone: 0 });
    m.cyl(x, y, z, 1.1, 1.0, iron, { seg: 8 });
    m.cyl(x, y, z, 0.55, el ? 30 : 20, iron, { seg: 6 });
    m.set({ mat: MAT.EMIT, flags: F.NOSHADOW });
    if (el) m.ell(x, y + 32, z, 2.4, 2.4, 2.4, C('#ece8da'), { nu: 10, nv: 7 });
    else m.cyl(x, y + 20.2, z, 1.5, 3.4, C('#f0d890'), { seg: 6, r2: 1.3 });
    m.set({ mat: MAT.SOLID, flags: 0 });
    if (!el) { m.cyl(x, y + 23.6, z, 1.9, 1.2, iron, { seg: 6, r2: 0.4 }); m.box(x, y + 19.9, z, 1.8, 0.3, 1.8, iron); }
  };
  // direk: travers ve iki yalıtkan; dir: traversin yönü (elektrik direğinde tellere dik, js/scene3d.js poleDir)
  P3.pole = (m, x, y, z, dir) => {
    const wood = C('#5a4430'), ins = C('#86a898');
    m.set({ mat: MAT.SOLID, wind: 0, flags: 0, bone: 0 });
    m.tube([x, y - 1, z], [x, y + 36, z], 1.0, 0.8, wood, { seg: 6 });
    m.push(M4.mul(M4.translate(x, y, z), M4.rotY(dir ? -Math.atan2(dir[1], dir[0]) : 0)));
    m.box(0, 32, 0, 6.5, 0.6, 0.7, wood);
    m.box(-5.5, 33.2, 0, 0.35, 0.6, 0.35, ins); m.box(5.5, 33.2, 0, 0.35, 0.6, 0.35, ins);
    m.pop();
  };
  // çit: karo boyunca iki kat kalas ve uç direkleri; yön: 'h' doğu-batı, 'v' kuzey-güney
  P3.fence = (m, x, y, z, dir, endA, endB) => {
    const post = C('#5e4430'), rail = C('#7a5a38');
    m.set({ mat: MAT.SOLID, wind: 0, flags: 0, bone: 0 });
    const pts = dir === 'h' ? [[x - 8, z], [x + 8, z]] : [[x, z - 8], [x, z + 8]];
    if (endA) m.box(pts[0][0], y + 5.5, pts[0][1], 0.85, 6.5, 0.85, post, { top: shade(post, 0.1) });
    if (endB) m.box(pts[1][0], y + 5.5, pts[1][1], 0.85, 6.5, 0.85, post, { top: shade(post, 0.1) });
    m.box(x, y + 5.5, z, 0.85, 6.5, 0.85, post, { top: shade(post, 0.1) });
    m.set({ mat: MAT.PLANKH });
    for (const hh of [4.8, 9.2]) {
      if (dir === 'h') m.box(x, y + hh, z, 8, 0.7, 0.45, rail, { top: shade(rail, 0.12) });
      else m.box(x, y + hh, z, 0.45, 0.7, 8, rail, { top: shade(rail, 0.12) });
    }
  };
  /* surlu yerleşkelerin duvarı (js/compound.js): sivri kazıklar ya da sıvalı taş; w, e, n, s: o yanda duvar sürüyor mu */
  P3.wall = (m, x, y, z, stone, w, e, n, s, rng) => {
    const hz = w || e || !(n || s), vt = n || s;
    if (stone) {
      const c = C('#7e7a72'), cap = C('#625e57'), H = 15; m.set({ mat: MAT.STONE, wind: 0, flags: 0, bone: 0 }); const seg = (x0, x1, z0, z1) => { m.box((x0 + x1) / 2, y + H, (z0 + z1) / 2, (x1 - x0) / 2, H, (z1 - z0) / 2, c, { top: cap }); m.set({ mat: MAT.SOLID }); m.box((x0 + x1) / 2, y + H * 2 + 0.7, (z0 + z1) / 2, (x1 - x0) / 2 + 0.5, 0.8, (z1 - z0) / 2 + 0.5, cap); m.set({ mat: MAT.STONE }); };
      if (hz) seg(x - (w || !vt ? 8 : 3.6), x + (e || !vt ? 8 : 3.6), z - 3.6, z + 3.6); if (vt) seg(x - 3.6, x + 3.6, z - (n ? 8 : 3.6), z + (s ? 8 : 3.6));
      m.set({ mat: MAT.SOLID }); const I = C('#26272b'); for (let k = -6; k <= 6; k += 4) { if (hz && !(k < 0 && vt && !w) && !(k > 0 && vt && !e)) m.cyl(x + k, y + H * 2 + 1.2, z, 0.45, 3.4, I, { seg: 4, r2: 0.05 }); else if (vt) m.cyl(x, y + H * 2 + 1.2, z + k, 0.45, 3.4, I, { seg: 4, r2: 0.05 }); }
      return;
    }
    const log = (lx, lz) => { const r = 1.95 + rng() * 0.25, h = 25 + rng() * 2.4, c = C(['#6e4e30', '#65472b', '#775637', '#5e4128'][Math.floor(rng() * 4)]); m.set({ mat: MAT.LOG, wind: 0, flags: 0, bone: 0 }); m.cyl(lx, y, lz, r, h, c, { seg: 7 }); m.set({ mat: MAT.SOLID }); m.cyl(lx, y + h, lz, r, 4.2, C('#a98a5e'), { seg: 7, r2: 0.12 }); };
    const L = D3.meshLod ? 2 : 0; if (hz) for (let k = 0; k < 4; k++) { const q = -6 + k * 4; if ((q < 0 && vt && !w && q < -2.5) || (q > 0 && vt && !e && q > 2.5)) continue; log(x + q, z + (rng() - 0.5) * 0.5); } if (vt) for (let k = 0; k < 4; k++) { const q = -6 + k * 4; if (hz && Math.abs(q) < 2.5 || (q < 0 && !n) || (q > 0 && !s)) continue; log(x + (rng() - 0.5) * 0.5, z + q); }
    m.set({ mat: MAT.PLANKH }); const b = C('#53391f'); for (const h of [8, 19]) { if (hz) m.box(x + (w ? 0 : vt ? 4 : 0) - (e ? 0 : vt ? 4 : 0), y + h, z - 2.5, w && e || !vt ? 8 : 4, 0.8, 0.6, b); if (vt) m.box(x + 2.5, y + h, z + (n ? 0 : 4) - (s ? 0 : 4), 0.6, 0.8, n && s ? 8 : 4, b); }
  };
  /* gözetleme kulesi: dört ayak, çapraz bağlar, korkuluklu platform (y 38), kırma çatı, merdiven; taşlısı dolu gövdeli */
  P3.watchtower = (m, x, y, z, stone) => {
    const H = 38, w = C('#6d4c2e'), d = C('#4c341e'), l = C('#8a653f'); m.set({ mat: stone ? MAT.STONE : MAT.SOLID, wind: 0, flags: 0, bone: 0 });
    if (stone) { m.box(x, y + H / 2 - 1, z, 13, H / 2 - 1, 13, C('#7b776f')); m.set({ mat: MAT.SOLID }); m.box(x, y + 7, z + 13.2, 4, 7, 0.4, C('#2a221a')); m.box(x, y + 25, z + 13.2, 1, 4, 0.3, C('#17130f')); }
    else {
      for (const a of [-1, 1]) for (const b of [-1, 1]) m.tube([x + a * 15, y, z + b * 15], [x + a * 12.6, y + H, z + b * 12.6], 1.7, 1.3, w, { seg: 6 });
      for (const b of [-1, 1]) { m.tube([x - 14.4, y + 6, z + b * 14.6], [x + 13.2, y + 32, z + b * 13], 0.8, 0.8, d, { seg: 5 }); m.tube([x + 14.4, y + 6, z + b * 14.6], [x - 13.2, y + 32, z + b * 13], 0.8, 0.8, d, { seg: 5 }); m.tube([x + b * 14.6, y + 6, z - 14.4], [x + b * 13, y + 32, z + 13.2], 0.8, 0.8, d, { seg: 5 }); }
      for (let k = 0; k < 9; k++) m.box(x + 5, y + 3 + k * 4, z + 15.4 - k * 0.24, 3, 0.45, 0.45, l); for (const s of [2.2, 7.8]) m.tube([x + s, y, z + 15.8], [x + s, y + H + 4, z + 13.4], 0.55, 0.55, d, { seg: 5 });
    }
    m.set({ mat: MAT.PLANKH }); m.box(x, y + H - 0.9, z, 15.6, 0.9, 15.6, C('#7c5a38')); m.set({ mat: MAT.SOLID });
    for (const a of [-1, 1]) for (const b of [-1, 1]) m.box(x + a * 14.6, y + H + 14, z + b * 14.6, 0.9, 14, 0.9, w);
    m.set({ mat: MAT.PLANKH }); for (const s of [-1, 1]) { m.box(x, y + H + 4.6, z + s * 14.8, 14.6, 3.6, 0.5, s > 0 ? C('#7a5836') : C('#6a4a2c')); m.box(x + s * 14.8, y + H + 4.6, z, 0.5, 3.6, 14.6, C('#70502f')); }
    // kırma çatı
    m.set({ mat: MAT.SHINGLE }); const T0 = y + H + 27, T1 = y + H + 39, r = 18.6, R = C(stone ? '#3b3d43' : '#54402c'), Q = [[-r, -r], [r, -r], [r, r], [-r, r]]; for (let k = 0; k < 4; k++) { const a = Q[k], b = Q[(k + 1) % 4], nx = (a[0] + b[0]) / 2 / r, nz = (a[1] + b[1]) / 2 / r, N = V3.norm([nx * 0.55, 0.84, nz * 0.55]); m.tri([x + a[0], T0, z + a[1]], [x + b[0], T0, z + b[1]], [x, T1, z], N, N, N, R); m.tri([x + b[0], T0, z + b[1]], [x + a[0], T0, z + a[1]], [x, T1, z], N, N, N, R); }
    m.set({ mat: MAT.SOLID }); m.box(x, T0 - 0.4, z, r - 0.5, 0.35, r - 0.5, C('#2c2118'));
  };
  /* tören alanının bayrak direği: çizgili bayrak rüzgârda dalgalanır */
  P3.flagpole = (m, x, y, z) => {
    m.set({ mat: MAT.STONE, wind: 0, flags: 0, bone: 0 }); m.box(x, y + 1.4, z, 5, 1.4, 5, C('#8a857b')); m.box(x, y + 3.4, z, 3.2, 0.8, 3.2, C('#7a756c')); m.set({ mat: MAT.SOLID }); m.tube([x, y + 3, z], [x, y + 74, z], 0.95, 0.55, C('#e4dccb'), { seg: 8 }); m.ell(x, y + 75, z, 1.3, 1.3, 1.3, C('#cda23c'), { nu: 8, nv: 6 });
    m.set({ mat: MAT.CLOTH, flags: F.TWOSIDED, wind: 0.7 }); const X0 = x + 0.9, W_ = 27, Y1 = y + 72, h = 1.35; for (let k = 0; k < 11; k++) { const yy = Y1 - k * h, x0 = k < 6 ? X0 + 11 : X0; for (let j = 0; j < 4; j++) { const a = x0 + (X0 + W_ - x0) * j / 4, b = x0 + (X0 + W_ - x0) * (j + 1) / 4, sg = (u) => Math.sin((u - X0) / W_ * 5) * 0.9; m.quad([a, yy - h, z + sg(a)], [b, yy - h, z + sg(b)], [b, yy, z + sg(b)], [a, yy, z + sg(a)], C(k % 2 ? '#e9e2d2' : '#a5342c'), [0, 0, 1]); } }
    m.quad([X0, Y1 - 6 * h, z], [X0 + 11, Y1 - 6 * h, z + 0.75], [X0 + 11, Y1, z + 0.75], [X0, Y1, z], C('#263a63'), [0, 0, 1]); m.set({ wind: 0, flags: 0, mat: MAT.SOLID }); for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) m.box(X0 + 2.2 + a * 3.3, Y1 - 1.5 - b * 2.5, z + 0.9, 0.42, 0.42, 0.06, C('#ece6d8'));
  };
  /* sahra topu: iki tekerlek, namlu, kuyruk; güneye bakar */
  P3.cannon = (m, x, y, z) => {
    const I = C('#33343a'), W_ = C('#6a4a2c'); m.set({ mat: MAT.SOLID, wind: 0, flags: 0, bone: 0 }); for (const s of [-1, 1]) { m.push(M4.mul(M4.translate(x + s * 5.6, y + 5.2, z), M4.rotZ(Math.PI / 2))); m.cyl(0, -0.6, 0, 5.2, 1.2, C('#4a3220'), { seg: 14 }); m.cyl(0, -0.7, 0, 1.2, 1.5, I, { seg: 8 }); m.pop(); }
    m.box(x, y + 5.2, z, 5.6, 0.7, 0.9, W_); m.tube([x, y + 5.6, z - 1], [x, y + 0.8, z - 12], 1.5, 1.0, W_, { seg: 5 }); m.tube([x, y + 7.6, z - 5], [x, y + 9.4, z + 9.5], 2.0, 1.45, I, { seg: 10, caps: true }); m.tube([x, y + 9.25, z + 8.4], [x, y + 9.5, z + 10], 1.85, 1.85, C('#2a2b30'), { seg: 10, caps: true }); m.ell(x, y + 7.4, z - 5.6, 1.2, 1.2, 1.2, I, { nu: 6, nv: 5 });
    for (let a = 0; a < 3; a++) m.ell(x + 9 + (a % 2) * 2.4, y + 1.2 + (a === 2 ? 1.8 : 0), z + 2 + (a === 2 ? 0 : a * 0.6), 1.25, 1.25, 1.25, I, { nu: 7, nv: 5 });
  };
  P3.hitch = (m, x, y, z) => {
    m.set({ mat: MAT.SOLID, wind: 0, flags: 0, bone: 0 });
    const w = C('#5a3e26');
    m.box(x - 7.5, y + 4.5, z, 0.8, 4.5, 0.8, w); m.box(x + 7.5, y + 4.5, z, 0.8, 4.5, 0.8, w);
    m.set({ mat: MAT.PLANKH }); m.box(x, y + 8.6, z, 8.4, 0.7, 0.7, C('#7a5836'));
  };
  P3.trough = (m, x, y, z) => {
    m.set({ mat: MAT.PLANKH, wind: 0, flags: 0, bone: 0 });
    const w = C('#6a4a2c');
    m.box(x, y + 3.2, z - 2.8, 7.5, 3.2, 0.5, w); m.box(x, y + 3.2, z + 2.8, 7.5, 3.2, 0.5, w);
    m.box(x - 7.2, y + 3.2, z, 0.5, 3.2, 2.8, w); m.box(x + 7.2, y + 3.2, z, 0.5, 3.2, 2.8, w);
    m.set({ mat: MAT.SOLID }); m.box(x, y + 5.4, z, 6.8, 0.2, 2.4, C('#3e6a78'));
  };
  P3.well = (m, x, y, z) => {
    m.set({ mat: MAT.STONE, wind: 0, flags: 0, bone: 0 });
    m.cyl(x, y, z, 6, 6, C('#8a8278'), { seg: 14, topCol: C('#2a3a44') });
    m.set({ mat: MAT.SOLID });
    const w = C('#5a3e26');
    m.box(x - 5.5, y + 11, z, 0.7, 11, 0.7, w); m.box(x + 5.5, y + 11, z, 0.7, 11, 0.7, w);
    m.set({ mat: MAT.SHINGLE, flags: F.TWOSIDED });
    m.quad([x - 7.5, y + 19, z - 6], [x + 7.5, y + 19, z - 6], [x + 7.5, y + 24, z], [x - 7.5, y + 24, z], C('#5a3a2a'));
    m.quad([x - 7.5, y + 19, z + 6], [x + 7.5, y + 19, z + 6], [x + 7.5, y + 24, z], [x - 7.5, y + 24, z], C('#5a3a2a'));
    m.set({ mat: MAT.SOLID, flags: 0 }); m.tube([x - 5.5, y + 14, z], [x + 5.5, y + 14, z], 0.6, 0.6, C('#6a4a2c'), { seg: 5 });
  };
  P3.pump = (m, x, y, z) => {
    m.set({ mat: MAT.SOLID, wind: 0, flags: 0, bone: 0 });
    const ir = C('#3a3e44');
    m.cyl(x, y, z, 1.4, 10, ir, { seg: 8 }); m.box(x + 2.2, y + 7.5, z, 2, 0.5, 0.5, ir); m.tube([x - 0.5, y + 10.5, z], [x - 6, y + 13, z], 0.4, 0.4, ir, { seg: 4 });
    m.box(x + 2, y + 0.6, z + 3, 3, 0.6, 2.5, C('#6a4a2c'));
  };
  // benzin pompası: beton ayak, kırmızı sac gövde, gösterge, cam haznesi ve tepede ışıklı küre; hortum sokağa bakan yanda
  P3.gasPump = (m, x, y, z, a = 0) => {
    m.push(M4.mul(M4.translate(x, y, z), M4.rotY(a)));
    m.set({ mat: MAT.SOLID, wind: 0, flags: 0, bone: 0 });
    const red = C('#b23226'), dk = C('#7c2018'), cream = C('#e8dfc8'), ir = C('#2c2a2a'), br = C('#a8823c');
    m.box(0, 0.5, 0, 4.6, 0.7, 3.6, C('#a49c8c'));
    m.box(0, 1.6, 0, 2.7, 0.5, 2.2, dk); m.box(0, 7.4, 0, 2.3, 5.4, 1.8, red); m.box(0, 13.1, 0, 2.7, 0.4, 2.2, dk);
    for (const s of [1, -1]) { m.box(0, 9.7, s * 1.86, 1.5, 1.5, 0.12, cream); m.box(0.25, 10, s * 2.0, 0.12, 0.8, 0.06, ir); m.box(0, 5.2, s * 1.86, 1.3, 1.9, 0.08, dk); }
    m.cyl(0, 13.5, 0, 1.75, 5.2, C('#c9b98a'), { seg: 12 }); for (const [cx, cz] of [[1.8, 0], [-1.8, 0], [0, 1.8], [0, -1.8]]) m.cyl(cx, 13.4, cz, 0.16, 5.5, br, { seg: 4 });
    m.cyl(0, 18.7, 0, 2.2, 0.6, dk, { seg: 12, r2: 1.7 });
    m.set({ mat: MAT.EMIT, flags: F.NOSHADOW }); m.ell(0, 21.4, 0, 2.3, 2.3, 2.3, C('#f2e8cc'), { nu: 12, nv: 8 });
    m.set({ mat: MAT.SOLID, flags: 0 });
    m.box(2.6, 8.2, 0, 0.35, 0.9, 0.5, br); const h = [[2.4, 11.8, 0.3], [3.8, 9.4, 0.9], [4.0, 5.4, 1.1], [3.5, 3.4, 0.9], [2.9, 5.2, 0.5], [2.75, 8.4, 0.2]]; for (let k = 1; k < h.length; k++) m.tube(h[k - 1], h[k], 0.3, 0.3, ir, { seg: 5, caps: false });
    m.pop();
  };
  P3.board = (m, x, y, z) => {
    m.set({ mat: MAT.SOLID, wind: 0, flags: 0, bone: 0 });
    const w = C('#5a3e26');
    m.box(x - 6.5, y + 8, z, 0.7, 8, 0.7, w); m.box(x + 6.5, y + 8, z, 0.7, 8, 0.7, w);
    m.set({ mat: MAT.PLANKH }); m.box(x, y + 11, z, 7.4, 4.5, 0.5, C('#7a5a38'));
    m.set({ mat: MAT.SOLID });
    const rng = RNG(Math.round(x * 7 + z));
    for (let k = 0; k < 4; k++) m.box(x - 4.5 + k * 3 + rng(), y + 11 + (rng() - 0.5) * 3, z + 0.6, 1.2, 1.6, 0.1, C(['#e8dcc0', '#f0e8d0', '#d8c8a0'][k % 3]));
  };
  P3.bench = (m, x, y, z) => {
    m.set({ mat: MAT.PLANKH, wind: 0, flags: 0, bone: 0 });
    const w = C('#7a5434'), d = C('#5a3a22');
    m.box(x, y + 4.3, z, 7.5, 0.5, 2.4, w);
    m.box(x, y + 8, z - 2.3, 7.5, 2.4, 0.4, d);
    m.set({ mat: MAT.SOLID });
    for (const a of [-6.5, 6.5]) m.box(x + a, y + 2.1, z, 0.6, 2.1, 2.2, d);
  };
  P3.sign = (m, x, y, z, col) => {
    m.set({ mat: MAT.SOLID, wind: 0, flags: 0, bone: 0 });
    m.box(x, y + 7, z, 0.6, 7, 0.6, C('#5a3e26'));
    m.set({ mat: MAT.PLANKH }); m.box(x, y + 12, z + 0.6, 5.5, 3, 0.4, C(col || '#9a7a52'));
  };
  // ekin: yazın yeşil, sonbaharda olgun sarı başaklı; kışın kısa anız (karda soluk)
  P3.crop = (m, x, y, z, rng, season, snowy) => {
    if (season === 3) {
      m.set({ mat: MAT.STRAW, wind: 0, flags: F.NOSHADOW, bone: 0 });
      const c = C(snowy ? '#a8a090' : '#7a6a40');
      for (let k = 0; k < 3; k++) m.tube([x - 4 + k * 4, y, z + (rng() - 0.5) * 3], [x - 4 + k * 4, y + 2.4, z + (rng() - 0.5) * 3], 0.35, 0.3, c, { seg: 3 });
      m.set({ flags: 0 });
      return;
    }
    const ripe = season === 2;
    m.set({ mat: MAT.FOLIAGE, wind: 0.6, windBase: y, windH: 8, flags: F.NOSHADOW, bone: 0 });
    for (let k = 0; k < 4; k++) m.ell(x - 5 + k * 3.4, y + 3, z + (rng() - 0.5) * 3, 1.8, 3, 1.8, C(ripe ? (k % 2 ? '#a8883a' : '#b89a44') : (k % 2 ? '#6a8a3a' : '#7a9a44')), { nu: 6, nv: 4 });
    if (ripe) { m.set({ mat: MAT.STRAW }); for (let k = 0; k < 4; k++) m.ell(x - 5 + k * 3.4, y + 6.4, z + (rng() - 0.5) * 2, 0.9, 1.3, 0.9, C('#e0c050'), { nu: 5, nv: 3 }); }
    m.set({ wind: 0, flags: 0 });
  };
  // posta arabasının arka bagajı (x0 arka .. x1 kabin, y taban, top yığılabileceği en üst) ve tavanı (rx0..rx1, ry)
  P3.STAGE = { x0: -13.2, x1: -5.2, y: 8.6, top: 22.5, rx0: -4.6, rx1: 8.2, ry: 23.2 };
  // araba gövdesi: yük arabası açık kasa; posta arabası kapalı kabin, arkada bagaj (col: gövde rengi)
  P3.wagon = (m, x, y, z, ang, col, stage, noPole, rolling = false) => {
    m.set({ mat: MAT.PLANKH, wind: 0, flags: 0, bone: 0 });
    m.push(M4.mul(M4.translate(x, y, z), M4.rotY(-ang)));
    const w = C(col || '#7a5836'), d = shade(w, -0.28);
    m.box(0, 7, 0, 12, 1.0, 5.5, w);
    if (stage) {
      const B = P3.STAGE, iron = C('#2a2420'), hide = C('#4a3020');
      m.box(1.8, 15, 0, 6.8, 7.2, 5.2, w, { top: shade(w, -0.35) });
      m.set({ mat: MAT.GLASS }); for (const sd of [-1, 1]) m.box(1.8, 17, sd * 5.25, 3.2, 2.4, 0.1, C('#3a4a54'));
      m.set({ mat: MAT.SOLID }); m.box(1.8, 22.6, 0, 7.4, 0.6, 5.8, iron); m.box(10, 11, 0, 2, 1.5, 4.5, d);
      // sürücünün ayak tahtası, oturağın sırtı ve yan kolları; kabin kapısı ve altında demir basamak
      m.box(13.3, 9.0, 0, 1.5, 0.3, 4.4, d); m.quad([14.7, 9.0, -4.4], [14.7, 9.0, 4.4], [16.0, 11.0, 4.4], [16.0, 11.0, -4.4], d); m.quad([14.7, 9.0, 4.4], [14.7, 9.0, -4.4], [16.0, 11.0, -4.4], [16.0, 11.0, 4.4], d);
      for (const sd of [-1, 1]) {
        m.tube([8.8, 14.6, sd * 4.6], [11.6, 13.6, sd * 4.6], 0.2, 0.2, iron, { seg: 4 }); m.tube([11.6, 13.6, sd * 4.6], [11.8, 12.4, sd * 4.6], 0.2, 0.2, iron, { seg: 4, caps: false });
        for (const dx of [-2.5, 2.5]) m.box(1.8 + dx, 14.2, sd * 5.24, 0.12, 5.6, 0.06, iron); m.box(3.7, 13.6, sd * 5.4, 0.45, 0.14, 0.16, C('#c8a050'));
        m.box(1.8, 3.9, sd * 6.75, 1.7, 0.18, 0.95, iron); for (const dx of [-1.4, 1.4]) m.tube([1.8 + dx, 3.9, sd * 6.7], [1.8 + dx, 6.4, sd * 5.2], 0.16, 0.16, iron, { seg: 4, caps: false });
      }
      // arka bagaj: kabinin ardında yük tablası, alçak arka tahta; tavan köşesinden tablaya inen deri kayışlar
      m.set({ mat: MAT.PLANKH });
      m.box((B.x0 + B.x1) / 2, B.y - 0.6, 0, (B.x1 - B.x0) / 2 + 0.3, 0.6, 5.4, d);
      m.box(B.x0 - 0.1, B.y + 0.9, 0, 0.35, 1.1, 5.4, w);
      m.set({ mat: MAT.SOLID });
      for (const sd of [-1, 1]) {
        m.tube([B.x1 - 0.2, 21.6, sd * 5], [B.x0, B.y + 1.6, sd * 5.2], 0.22, 0.22, hide, { seg: 4 });
        m.tube([B.x0, B.y - 0.8, sd * 4.6], [B.x1 - 1.5, 5.2, sd * 4], 0.3, 0.3, iron, { seg: 4 });
      }
      // tavan korkuluğu
      for (const sd of [-1, 1]) m.box(1.8, 24.3, sd * 5.5, 7.2, 0.16, 0.16, iron);
      for (const ex of [-5.2, 8.8]) { m.box(ex, 24.3, 0, 0.16, 0.16, 5.5, iron); for (const sd of [-1, 1]) m.box(ex, 23.7, sd * 5.5, 0.2, 0.7, 0.2, iron); }
    } else {
      m.box(0, 9.5, -5.2, 12, 2.4, 0.4, d); m.box(0, 9.5, 5.2, 12, 2.4, 0.4, d); m.box(-11.7, 9.5, 0, 0.4, 2.4, 5.2, d); m.box(11.7, 9.5, 0, 0.4, 2.4, 5.2, d);
      m.box(8.6, 10.2, 0, 1.4, 0.4, 4.9, w, { top: shade(w, 0.12) });   // sürücü oturağı (yanlara oturur)
    }
    m.set({ mat: MAT.SOLID });
    for (const [wx, r] of [[-8, 5], [8, 4]]) for (const sd of [-1, 1]) {
      if (rolling) m.set({ bone: wx < 0 ? 1 : 2 });
      m.push(M4.mul(M4.translate(wx, r, sd * 6.2), M4.rotX(Math.PI / 2)));
      m.cyl(0, -0.5, 0, r, 1, C('#3a2a1a'), { seg: 12, bottom: true, topCol: C('#5a4028') });
      if (rolling) {
        for (let k = 0; k < 4; k++) {
          m.push(M4.rotY(k * Math.PI / 4));
          m.box(0, sd * 0.53, 0, r * 0.91, 0.08, 0.18, C('#8d6941'));
          m.pop();
        }
      }
      m.pop();
    }
    m.set({ bone: 0 });
    if (!noPole) m.tube([12, 6, 0], [24, 5, 0], 0.5, 0.5, d, { seg: 4 });
    m.pop();
  };
  /* posta arabasının açılan kapısı: 0. kemik karanlık eşik, 1. kemik kanat (js/boarding.js) */
  P3.stageDoor = (m, col, sd) => {
    const w = C(col || '#7a5836'), d = shade(w, -0.3), b = C('#c8a050'), dark = C('#140f0c');
    m.set({ mat: MAT.SOLID, wind: 0, flags: F.NOSHADOW, bone: 0 }); m.box(1.8, 14.3, sd * 5.32, 2.45, 5.5, 0.05, dark);
    m.set({ mat: MAT.PLANKH, flags: 0, bone: 1 }); m.box(1.8, 11.4, sd * 5.45, 2.4, 2.7, 0.18, w); m.box(1.8, 19.4, sd * 5.45, 2.4, 0.5, 0.18, w); for (const dx of [-2.1, 2.1]) m.box(1.8 + dx, 16.5, sd * 5.45, 0.3, 2.5, 0.18, d);
    m.set({ mat: MAT.GLASS }); m.box(1.8, 16.5, sd * 5.45, 1.85, 2.4, 0.08, C('#3a4a54')); m.set({ mat: MAT.SOLID }); m.box(0.0, 13.3, sd * 5.7, 0.4, 0.14, 0.16, b); m.set({ bone: 0 });
  };
  // devrilmiş yük arabası (js/roadevents.js): gövde uzun ekseni çevresinde yan yatmış, açık kasası döküldüğü yana (side)
  // bakar; bir çift tekerlek yerde, öbürü havada; çeki oku yere düşmüş
  P3.wagonWreck = (m, col, side) => {
    const sd = side < 0 ? -1 : 1;
    m.push(M4.mul(M4.translate(0, 6.9, -6 * sd), M4.rotX(sd * Math.PI / 2)));
    P3.wagon(m, 0, 0, 0, 0, col, false, true);
    m.pop();
    m.set({ mat: MAT.PLANKH, wind: 0, flags: 0, bone: 0 });
    m.tube([12, 0.7, sd * 0.6], [23.5, 0.5, sd * 2.4], 0.5, 0.5, shade(C(col || '#7a5836'), -0.28), { seg: 4 });
  };

  /* ---------------- otlar, maden, petrol, park süsleri, yaban yerleri (2D çizimlerinin ölçüleriyle) ---------------- */
  // toplanabilir ot: türün 2D renkleri (HERB_COLS); mantar, böğürtlen çalısı ya da yaprak demeti ve çiçek başları
  P3.herb = (m, x, y, z, type, rng) => {
    const cols = (typeof HERB_COLS !== 'undefined' && HERB_COLS[type]) || ['#5a7a3a', '#ffffff'], c0 = C(cols[0]), c1 = C(cols[1]);
    if (type === O.MUSHROOM) {
      m.set({ mat: MAT.SOLID, wind: 0, flags: F.NOSHADOW, bone: 0 });
      for (const [dx, dz, s] of [[0, 0, 1], [2.6, 1.4, 0.7]]) {
        m.cyl(x + dx, y, z + dz, 0.7 * s, 2.8 * s, c0, { seg: 6 });
        m.ell(x + dx, y + 2.6 * s, z + dz, 2.8 * s, 1.6 * s, 2.8 * s, c1, { nu: 10, nv: 4, ymin: 0 });
        m.box(x + dx - 0.9 * s, y + 3.7 * s, z + dz - 0.5 * s, 0.35, 0.2, 0.35, C('#f4efe4'));
      }
      m.set({ flags: 0 });
      return;
    }
    if (type === O.BERRY) {
      m.set({ mat: MAT.FOLIAGE, wind: 0.5, windBase: y, windH: 7, flags: 0, bone: 0 });
      for (const [dx, dz, c] of [[-2, 0.6, c0], [2, 0.6, c0], [0, -1.6, C('#4a6a30')]]) m.ell(x + dx, y + 2.4, z + dz, 3.2, 2.6, 3.2, c, { nu: 9, nv: 6, amp: 0.15, seed: rng() * 40, ymin: -0.6 });
      m.set({ mat: MAT.SOLID });
      for (let k = 0; k < 7; k++) { const a = k * 0.9 + rng() * 0.5; m.ell(x + Math.cos(a) * 3, y + 2.6 + rng() * 2.2, z + Math.sin(a) * 2.4 + 0.8, 0.75, 0.75, 0.75, c1, { nu: 5, nv: 4 }); }
      m.set({ wind: 0 });
      return;
    }
    m.set({ mat: MAT.FOLIAGE, wind: 0.9, windBase: y, windH: 6, flags: F.TWOSIDED | F.NOSHADOW, bone: 0 });
    for (let k = 0; k < 5; k++) {
      const a = (k - 2) * 0.45 + (rng() - 0.5) * 0.2, rot = rng() * Math.PI, ca = Math.cos(rot), sa = Math.sin(rot);
      const tx = Math.sin(a) * 4.2, ty = Math.cos(a) * 5, nrm = [sa, 0.3, -ca];
      m.tri([x - ca * 0.6, y - 0.2, z - sa * 0.6], [x + ca * 0.6, y - 0.2, z + sa * 0.6], [x + ca * tx, y + ty, z + sa * tx], nrm, nrm, nrm, c0);
    }
    m.set({ mat: MAT.SOLID, flags: F.NOSHADOW });
    for (let k = 0; k < 3; k++) m.ell(x - 2.4 + k * 2.4, y + 4.4 + (k % 2) * 0.9, z + (rng() - 0.5) * 2, 0.85, 0.75, 0.85, c1, { nu: 5, nv: 4 });
    m.set({ wind: 0, flags: 0 });
  };
  // maden damarı: koyu kaya, üstünde altın ya da gümüş parıltılı damar noktaları
  P3.ore = (m, x, y, z, rng, gold) => {
    P3.rock(m, x, y, z, 5.5, rng, '#6a625c');
    m.set({ mat: MAT.EMIT, flags: F.NOSHADOW });
    const fc = C(gold ? '#e8c858' : '#d0d8e0');
    for (const [dx, dy, dz] of [[-2, 3.4, -1.2], [1.4, 3.8, 0.4], [0.2, 2.6, 2.8], [2.6, 2.4, -1.8], [-3, 2.2, 1.6]]) m.box(x + dx, y + dy, z + dz, 0.45, 0.45, 0.45, fc);
    m.set({ mat: MAT.SOLID, flags: 0 });
  };
  // petrol sızıntısı: yere yayılmış kara birikinti, kenarında damlalar, yüzeyinde yanardöner yağ parlaması
  P3.seep = (m, x, y, z, h) => {
    const dx = (h - 0.5) * 3, flat = (cx, cz, rx, rz, yy, col) => m.ell(cx, y + yy, cz, rx, 0.12, rz, col, { nu: 12, nv: 3, ymin: 0 });
    m.set({ mat: MAT.SOLID, wind: 0, flags: F.NOSHADOW | F.NOOUTLINE, bone: 0 });
    flat(x + dx * 0.3, z + 0.6, 7.6, 4.6, 0.02, C('#5a4a34'));
    flat(x, z, 5.8, 3.4, 0.06, C('#15110d'));
    flat(x + 3.6 + dx, z + 2.2, 2.6, 1.5, 0.05, C('#1a1511'));
    flat(x - 4 - dx * 0.5, z + 1.4, 1.6, 1, 0.05, C('#1a1511'));
    flat(x - 1.4, z - 0.7, 2.6, 1.1, 0.1, C('#3c2c4c'));
    flat(x + 1.4, z - 0.2, 1.9, 0.8, 0.1, C('#24423c'));
    m.set({ flags: 0 });
  };
  // sondaj kulesi (kablolu sondaj): sivrilen ahşap kafes kule, tepede makara, solda buhar kazanı ve bacası, sağda sallanan kiriş
  P3.derrick = (m, x, y, z, h) => {
    const H = 46, wb = 7.6, wt = 2.2, lt = C('#866440'), dk = C('#5a4028'), mid = C('#6e5032');
    const w = (yy) => wb + (wt - wb) * yy / H;
    m.set({ mat: MAT.SOLID, wind: 0, flags: 0, bone: 0 });
    // döşeme, kazan ve bacası
    m.set({ mat: MAT.PLANKH }); m.box(x, y + 1, z, 9.5, 1, 9.5, C('#6a4a2e'), { top: C('#7e5a38') });
    m.set({ mat: MAT.SOLID });
    m.box(x - 12.3, y + 3.3, z - 2, 3.3, 3.3, 3.3, C('#2e2a26'), { top: C('#4c4642') });
    m.tube([x - 13, y + 6.5, z - 2], [x - 13, y + 15, z - 2], 0.9, 0.9, C('#1e1a18'), { seg: 6 });
    // dört ayak, kuşaklar ve çaprazlar
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) m.tube([x + sx * wb, y, z + sz * wb], [x + sx * wt, y + H, z + sz * wt], 0.65, 0.5, sx < 0 ? lt : dk, { seg: 4 });
    let prev = 2;
    for (const gy of [8, 16, 24, 32, 40, H]) {
      const a = w(gy), b = w(prev);
      for (const s of [-1, 1]) {
        m.tube([x - a, y + gy, z + s * a], [x + a, y + gy, z + s * a], 0.35, 0.35, mid, { seg: 4, caps: false });
        m.tube([x + s * a, y + gy, z - a], [x + s * a, y + gy, z + a], 0.35, 0.35, mid, { seg: 4, caps: false });
        // çaprazlar (her yüzde X)
        m.tube([x - b, y + prev, z + s * b], [x + a, y + gy, z + s * a], 0.22, 0.22, dk, { seg: 3, caps: false });
        m.tube([x + b, y + prev, z + s * b], [x - a, y + gy, z + s * a], 0.22, 0.22, dk, { seg: 3, caps: false });
        m.tube([x + s * b, y + prev, z - b], [x + s * a, y + gy, z + a], 0.22, 0.22, dk, { seg: 3, caps: false });
        m.tube([x + s * b, y + prev, z + b], [x + s * a, y + gy, z - a], 0.22, 0.22, dk, { seg: 3, caps: false });
      }
      prev = gy;
    }
    // tepe makarası ve sondaj halatı
    m.box(x, y + H + 1.6, z, 3.6, 1.6, 2.6, C('#4a3424'));
    m.push(M4.mul(M4.translate(x, y + H + 3.4, z), M4.rotX(Math.PI / 2))); m.cyl(0, -0.6, 0, 1.7, 1.2, C('#2a2420'), { seg: 10, bottom: true }); m.pop();
    m.tube([x + 0.3, y + H, z], [x + 0.3, y + 2, z], 0.15, 0.15, C('#26201a'), { seg: 3, caps: false });
    // sallanan kiriş: direği ve eğik kirişi
    const a = (h - 0.5) * 0.5;
    m.box(x + 11.1, y + 5.5, z + 1, 1.1, 5.5, 1.1, C('#5a4028'));
    m.tube([x + 3, y + 10 + a * 6, z + 1], [x + 17.5, y + 10 - a * 6, z + 1], 0.95, 0.95, C('#7a5a3a'), { seg: 4 });
  };
  // silindir depo: perçin kuşaklı pas kırmızısı sac, konik çatı, yan merdiven
  P3.oilTank = (m, x, y, z, r, H, col) => {
    const c = C(col || '#7a3a2a'), band = shade(c, -0.35), ir = C('#2a2a2a');
    m.set({ mat: MAT.SOLID, wind: 0, flags: 0, bone: 0 });
    m.cyl(x, y, z, r, H, c, { seg: 18, top: false });
    for (const k of [1, 2]) m.cyl(x, y + H * k / 3 - 0.3, z, r + 0.12, 0.6, band, { seg: 18, top: false });
    m.cyl(x, y + H, z, r + 0.2, r * 0.42, shade(c, -0.1), { seg: 18, r2: 0.3, topCol: shade(c, 0.25) });
    // yan merdiven (güneydoğu yüzünde)
    const a0 = Math.PI * 0.3, px = x + Math.cos(a0) * (r + 0.6), pz = z + Math.sin(a0) * (r + 0.6), tx = -Math.sin(a0), tz = Math.cos(a0);
    for (const s of [-0.7, 0.7]) m.box(px + tx * s, y + H / 2, pz + tz * s, 0.15, H / 2, 0.15, ir);
    for (let yy = 1.5; yy < H; yy += 2.4) m.tube([px - tx * 0.7, y + yy, pz - tz * 0.7], [px + tx * 0.7, y + yy, pz + tz * 0.7], 0.1, 0.1, ir, { seg: 3, caps: false });
  };
  // rafineri (3×3 karo): baca, ocaklı imbik ve kazanı, ayrıştırma kulesi (sahanlıklı, merdivenli), borular, iki depo
  P3.refinery = (m, x, y, z, h) => {
    m.set({ mat: MAT.BRICK, wind: 0, flags: F.HOLE, bone: 0 });
    // baca: tuğla, yukarı doğru incelir; tepede kurum
    m.cyl(x - 17.5, y, z - 8, 3.5, 50, C('#7a3e30'), { seg: 10, r2: 2.1, top: false });
    m.set({ mat: MAT.SOLID }); m.cyl(x - 17.5, y + 50, z - 8, 2.6, 2, C('#1a1614'), { seg: 10 });
    m.set({ flags: 0 });
    // imbik: tuğla ocak (üç ateş ağzı), üstünde yatık kazan
    m.set({ mat: MAT.BRICK }); m.box(x - 9.5, y + 2.6, z - 7, 12.5, 2.6, 4, C('#6e3a2c'));
    m.set({ mat: MAT.EMIT, flags: F.NOSHADOW });
    for (const fx of [-16.5, -8.5, -0.5]) m.box(x + fx, y + 1.8, z - 2.9, 1.4, 1.0, 0.1, C('#f08c3c'));
    m.set({ mat: MAT.SOLID, flags: 0 });
    m.push(M4.mul(M4.translate(x - 21, y + 9.6, z - 7), M4.rotZ(-Math.PI / 2)));   // yatık kazan: yerel y ekseni doğuya
    m.cyl(0, 0, 0, 4.4, 23, (a) => Math.cos(a) < -0.5 ? C('#6c6a66') : C('#4a4846'), { seg: 14, bottom: true, topCol: C('#3a3836') });
    m.pop();
    // ayrıştırma kulesi: sahanlıklar ve yan merdiven, tepede borucuk
    const kx = x + 9, kz = z - 8;
    m.set({ flags: F.HOLE });
    m.cyl(kx, y, kz, 4, 46, (a) => Math.cos(a) < -0.3 ? C('#7a7a76') : C('#5a5a58'), { seg: 12, topCol: C('#7a7a76') });
    m.tube([kx, y + 46, kz], [kx, y + 51, kz], 0.6, 0.6, C('#3a3a38'), { seg: 5 });
    for (const py of [14, 28, 40]) { m.cyl(kx, y + py - 0.35, kz, 6, 0.7, C('#2e2e2c'), { seg: 12, bottom: true }); for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; m.box(kx + Math.cos(a) * 5.7, y + py + 1.2, kz + Math.sin(a) * 5.7, 0.2, 1.2, 0.2, C('#4a4a48')); } }
    for (const s of [-0.8, 0.8]) m.box(kx + 4.6, y + 25, kz + s, 0.15, 25, 0.15, C('#2a2a2a'));
    for (let yy = 2; yy < 50; yy += 2.4) m.box(kx + 4.6, y + yy, kz, 0.1, 0.1, 0.8, C('#2a2a2a'));
    m.set({ flags: 0 });
    // borular: kazandan kuleye, kuleden depolara (yerde)
    const pc = C('#3a3836');
    m.tube([x + 2, y + 12, z - 7], [kx - 4, y + 12, kz], 0.8, 0.8, pc, { seg: 6 });
    m.tube([kx, y + 1, kz + 4], [kx, y + 1, z + 1], 0.7, 0.7, pc, { seg: 6 });
    m.tube([x - 12, y + 1, z - 3], [x - 12, y + 1, z + 2], 0.7, 0.7, pc, { seg: 6 });
    m.tube([x - 12, y + 1, z - 3], [kx, y + 1, z - 3], 0.7, 0.7, pc, { seg: 6 });
    P3.oilTank(m, x - 12, y, z + 9, 8, 13, '#6e3626');
    P3.oilTank(m, x + 12, y, z + 10, 9, 15, '#7a3a2a');
  };
  /* yanmış petrol tesisi (js/sabotage.js): yerde is lekesi, kömürleşmiş kirişler, yırtılmış sac */
  const soot = (m, x, y, z, rx, rz) => { m.set({ mat: MAT.SOLID, wind: 0, flags: F.NOSHADOW | F.NOOUTLINE, bone: 0 }); m.ell(x, y + 0.04, z, rx, 0.12, rz, C('#1c1815'), { nu: 14, nv: 3, ymin: 0 }); m.ell(x + rx * 0.2, y + 0.07, z - rz * 0.1, rx * 0.66, 0.12, rz * 0.62, C('#0f0d0b'), { nu: 12, nv: 3, ymin: 0 }); m.set({ flags: 0 }); };
  P3.wellWreck = (m, x, y, z, h) => {
    const ch = C('#1f1a17'), ch2 = C('#2e2620'), ash = C('#4a433d'), a0 = h * 6.28; soot(m, x, y, z, 15, 11);
    m.box(x, y + 0.8, z, 9, 0.8, 9, ch2, { top: C('#262019') }); m.box(x - 12.3, y + 2.6, z - 2, 3.3, 2.6, 3.3, C('#2a2624'), { top: C('#3e3936') });
    // ayakta kalan kırık ayaklar
    for (const [i, [sx, sz, H]] of [[-1, -1, 17], [1, -1, 9], [-1, 1, 12], [1, 1, 5]].entries()) { const k = 5.6 / 46; m.tube([x + sx * 7.6, y, z + sz * 7.6], [x + sx * (7.6 - H * k), y + H, z + sz * (7.6 - H * k)], 0.7, 0.35, i & 1 ? ch : ch2, { seg: 4 }); }
    m.tube([x - 6, y + 8, z - 6], [x + 6.6, y + 6, z - 6.4], 0.35, 0.3, ch, { seg: 4 }); m.tube([x - 6.4, y + 9, z - 6], [x - 6.6, y + 7, z + 6.4], 0.35, 0.3, ch, { seg: 4 });
    // yere devrilmiş gövde ve kirişler
    const c = Math.cos(a0), s = Math.sin(a0); for (const [u, v, l, e, y1] of [[2, -3, 30, 0.05, 3], [3, 3, 27, -0.08, 2.2], [-3, 0, 19, 0.6, 5], [4, 0, 15, -0.9, 1.4], [0, 5, 12, 1.4, 1.2]]) { const q = a0 + e, X = x + c * u - s * v, Z = z + s * u + c * v; m.tube([X, y + 1.2, Z], [X + Math.cos(q) * l, y + y1, Z + Math.sin(q) * l], 0.6, 0.45, v > 0 ? ch : ch2, { seg: 4 }); }
    for (let k = 0; k < 5; k++) { const u = 8 + k * 5; m.tube([x + c * u + s * 3.6, y + 2, z + s * u - c * 3.6], [x + c * (u + 2) - s * 3.6, y + 2.1, z + s * (u + 2) + c * 3.6], 0.28, 0.28, ch, { seg: 3 }); }
    for (let k = 0; k < 7; k++) { const a = k * 2.4 + h * 9, r = 5 + (k * 37 % 9); m.box(x + Math.cos(a) * r, y + 0.5, z + Math.sin(a) * r * 0.8, 0.9 + (k % 3) * 0.4, 0.5, 0.7, k & 1 ? ash : ch); }
  };
  P3.tankWreck = (m, x, y, z, r, h) => {
    const rust = C('#4a2a20'), dk = C('#241c19'), n = 11; soot(m, x, y, z, r + 7, r + 4); m.set({ flags: F.HOLE });
    // yırtılıp dışa açılmış sac şeritler
    for (let k = 0; k < n; k++) { const a = k / n * 6.283 + h, H = 3 + ((k * 53 + (h * 20 | 0)) % 7) * 1.35, o = 1 + ((k * 31) % 5) * 0.9, w = 6.283 / n * r * 0.54, X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r, tx = -Math.sin(a) * w, tz = Math.cos(a) * w, ox = Math.cos(a) * o, oz = Math.sin(a) * o; m.quad([X - tx, y, Z - tz], [X + tx, y, Z + tz], [X + tx * 0.6 + ox, y + H, Z + tz * 0.6 + oz], [X - tx * 0.8 + ox, y + H * 0.8, Z - tz * 0.8 + oz], k & 1 ? rust : dk, [Math.cos(a), 0.2, Math.sin(a)]); }
    m.set({ flags: 0 }); m.cyl(x, y, z, r * 0.96, 0.7, C('#0d0b0a'), { seg: 16 }); m.box(x + r + 5, y + 0.9, z + 3, 3.4, 0.5, 2.6, rust); m.box(x - r - 4, y + 0.8, z - 2, 2.2, 0.5, 3, dk); m.box(x + 2, y + 0.9, z + r + 4, 2.8, 0.4, 1.8, rust);
  };
  P3.refWreck = (m, x, y, z, h) => {
    const dk = C('#241f1c'), br = C('#4a2a22'); soot(m, x, y, z + 2, 31, 21);
    m.set({ mat: MAT.BRICK, flags: F.HOLE }); m.cyl(x - 17.5, y, z - 8, 3.5, 17, br, { seg: 10, r2: 2.9, top: false }); m.set({ flags: 0 });
    m.box(x - 9.5, y + 2, z - 7, 12.5, 2, 4, br, { top: C('#2a1c18') }); for (const [a, b, c] of [[-15, -1, 1.4], [-13, 1, 1], [-20, 0, 1.2], [-6, -1, 0.9], [-19, -14, 1.1]]) m.box(x + a, y + c * 0.6, z + b, c * 1.3, c * 0.6, c, br);
    m.set({ mat: MAT.SOLID }); m.push(M4.mul(M4.translate(x - 16, y + 5.4, z - 6), M4.rotZ(-1.32))); m.cyl(0, 0, 0, 4.4, 17, dk, { seg: 12, bottom: true, topCol: C('#0f0d0c') }); m.pop();
    // devrilen ayrıştırma kulesi
    m.cyl(x + 9, y, z - 8, 4, 7, dk, { seg: 12, topCol: C('#0f0d0c') }); m.push(M4.mul(M4.translate(x + 8, y + 4, z - 10), M4.mul(M4.rotY(0.5 + h), M4.rotZ(-1.5)))); m.cyl(0, 0, 0, 4, 31, C('#35312e'), { seg: 12, bottom: true, topCol: C('#1a1716') }); for (const q of [9, 21]) m.cyl(0, q, 0, 5.6, 0.7, C('#1c1a19'), { seg: 12, bottom: true }); m.pop();
    P3.tankWreck(m, x - 12, y, z + 9, 8, h); P3.tankWreck(m, x + 12, y, z + 10, 9, 1 - h);
  };
  // hayvan iskeleti (küçük): kaburga kemerleri ve kafatası
  const bone = (m, pts, r, col) => { for (let i = 1; i < pts.length; i++) m.tube(pts[i - 1], pts[i], r, r, col, { seg: 4, caps: i === 1 || i === pts.length - 1 }); };
  const ribArc = (m, x, y, z, r, col, rr) => { const pts = []; for (let k = 0; k <= 6; k++) { const t = Math.PI * (0.08 + 0.84 * k / 6); pts.push([x, y + Math.sin(t) * r, z + Math.cos(t) * r]); } bone(m, pts, rr, col); };
  P3.bones = (m, x, y, z) => {
    const c = C('#e8e0d0');
    m.set({ mat: MAT.SOLID, wind: 0, flags: 0, bone: 0 });
    m.tube([x - 5, y + 0.6, z], [x + 4, y + 0.8, z], 0.45, 0.45, c, { seg: 4 });
    for (let k = 0; k < 4; k++) ribArc(m, x + (k - 1.5) * 2, y + 0.4, z, 2.8, c, 0.35);
    m.ell(x + 5.2, y + 1.4, z + 0.4, 1.8, 1.4, 1.5, c, { nu: 8, nv: 5 });
  };
  // dev fosil iskelet: kavisli omurga, sekiz çift kaburga, kafatası ve göz çukuru
  P3.bigBones = (m, x, y, z) => {
    const c = C('#e4dccb'), sp = (t) => { const u = 1 - t; return [x + u * u * -26 + 2 * u * t * 0 + t * t * 22, y + 2 + Math.sin(t * Math.PI) * 4, z + u * u * 0 + 2 * u * t * -3 + t * t * 2]; };
    m.set({ mat: MAT.SOLID, wind: 0, flags: 0, bone: 0 });
    const pts = []; for (let k = 0; k <= 12; k++) pts.push(sp(k / 12));
    bone(m, pts, 0.9, c);
    for (let k = 0; k < 8; k++) { const px = x - 16 + k * 4.5, t = (px - (x - 26)) / 48, r = 7 - Math.abs(k - 3.5); ribArc(m, px, y + 0.2, sp(t)[2], r, c, 0.55); }
    m.ell(x + 26, y + 3, z + 2, 6, 3.6, 4, c, { nu: 10, nv: 6 });
    m.ell(x + 28.2, y + 4.4, z + 4.6, 1.2, 1.1, 0.6, C('#3a3028'), { nu: 6, nv: 4 });
  };
  // kaya kemeri: iki ayak ve kavisli kemer (kızıl kumtaşı, üstü açık tonlu); altından geçen oyuncu için delinir
  P3.arch = (m, x, y, z, rng) => {
    const dk = C('#8a4228'), md = C('#a8563a'), lt = C('#c0704e'), tp = C('#cf8460');
    const col = (p, n) => n[1] > 0.6 ? tp : n[1] > 0.25 ? lt : n[1] < -0.35 ? dk : md;
    m.set({ mat: MAT.STONE, wind: 0, flags: 0, bone: 0 });
    // ayaklar: yerden yükselen, üst üste binmiş pürüzlü kaya kütleleri (2D: 14 piksel geniş, kemerin iki ucunda)
    for (const s of [-1, 1]) {
      m.ell(x + s * 39, y + 7, z, 8.5, 10, 7.5, col, { nu: 10, nv: 7, amp: 0.16, fr: 1.7, seed: rng() * 40, ymin: -0.7 });
      m.ell(x + s * 39.5, y + 19, z + 0.5, 7.4, 9, 6.8, col, { nu: 10, nv: 6, amp: 0.15, fr: 1.9, seed: rng() * 40 });
    }
    // kemer: kemer çizgisi boyunca üst üste binen pürüzlü kaya öbekleri (iç ve dış kavisin ortası, kalınlığı aralarında)
    m.set({ flags: F.HOLE });
    const N = 13, q = (t, a, b, c2) => (1 - t) * (1 - t) * a + 2 * (1 - t) * t * b + t * t * c2;
    for (let k = 0; k <= N; k++) {
      const t = k / N, ox = q(t, -46, 0, 46), oy = q(t, 22, 76, 22), ix = q(t, -32, 0, 32), iy = q(t, 22, 55, 22);
      const cx = (ox + ix) / 2, cy = (oy + iy) / 2, th = Math.max(4.4, Math.hypot(ox - ix, oy - iy) / 2);
      m.ell(x + cx, y + cy - 2, z, 5.2 + th * 0.35, th, 6.2, col, { nu: 9, nv: 6, amp: 0.14, fr: 2.0, seed: rng() * 40 });
    }
    m.set({ flags: 0 });
  };
  // darağacı: tahta platform, direk ve kiriş, ilmekli ip
  P3.gallows = (m, x, y, z) => {
    m.set({ mat: MAT.PLANKH, wind: 0, flags: 0, bone: 0 });
    m.box(x, y + 2, z, 10, 2, 6, C('#6a4a2e'), { top: C('#7a5836') });
    m.set({ mat: MAT.SOLID });
    const w = C('#4a3422');
    m.box(x - 7, y + 4 + 11, z, 1, 11, 1, w);
    m.box(x, y + 26, z, 8.5, 0.9, 0.9, w);
    m.tube([x - 7, y + 19, z], [x - 3, y + 25.2, z], 0.4, 0.4, w, { seg: 4 });
    const rope = C('#a89060');
    m.tube([x + 5, y + 25.2, z], [x + 5, y + 16.6, z], 0.22, 0.22, rope, { seg: 4, caps: false });
    const pts = []; for (let k = 0; k <= 8; k++) { const a = k / 8 * Math.PI * 2; pts.push([x + 5 + Math.sin(a) * 1.6, y + 15 - Math.cos(a) * 1.6 + 1.6 - 1.6, z]); }
    bone(m, pts, 0.2, rope);
  };
  // batık gemi: yan yatmamış, kuma gömülü gövde (sivri pruva), güverte tahtaları, ambar ağzı, kırık eğik direk
  P3.ship = (m, x, y, z) => {
    m.push(M4.mul(M4.translate(x, y, z), M4.rotY(0.15)));
    const L0 = -36, L1 = 38, D = 7, hw = (u) => 12 * Math.pow(Math.max(0, Math.sin(Math.PI * (0.18 + 0.82 * u))), 0.55);
    const hull = C('#5a3e26'), deck = C('#7a5836'), line = C('#3a2818');
    m.set({ mat: MAT.PLANKH, wind: 0, flags: 0, bone: 0 });
    m.surf(16, 6, (u, v) => { const ph = Math.PI * v, w = hw(u); return [L0 + (L1 - L0) * u, D - D * Math.sin(ph) - 0.5, -w * Math.cos(ph)]; }, hull, [0, D * 0.5, 0], false);
    // kıç aynası
    const w0 = hw(0), pts = []; for (let k = 0; k <= 6; k++) { const ph = Math.PI * k / 6; pts.push([L0, D - D * Math.sin(ph) - 0.5, -w0 * Math.cos(ph)]); }
    for (let k = 1; k < pts.length - 1; k++) m.tri([L0, D - 0.5, 0], pts[k], pts[k + 1], [-1, 0, 0], [-1, 0, 0], [-1, 0, 0], shade(hull, -0.2));
    m.tri([L0, D - 0.5, 0], pts[0], pts[1], [-1, 0, 0], [-1, 0, 0], [-1, 0, 0], shade(hull, -0.2));
    // güverte
    m.set({ mat: MAT.SOLID });
    m.surf(16, 2, (u, v) => { const w = hw(u) * 0.96; return [L0 + (L1 - L0) * u, D - 0.4, -w + 2 * w * v]; }, (p) => (((p[0] - L0) % 6) + 6) % 6 < 1 ? line : deck, [0, -10, 0], false);
    m.box(-1.5, D - 0.2, 0.5, 4.5, 0.3, 3.5, C('#2a1c12'));
    // kırık direk (doğuya eğik)
    m.tube([2, D - 0.5, 0], [2 + Math.sin(0.5) * 30, D - 0.5 + Math.cos(0.5) * 30, 0], 1.4, 1.1, C('#4a3422'), { seg: 6 });
    m.pop();
  };
  // budanmış çit: koyu yeşil gövde, üstü yuvarlak tümsekli; komşu çitlere doğru uzanır, karda üstü beyaz
  P3.hedge = (m, x, y, z, rng, nb, snowy) => {
    const x0 = x - (nb.w ? 8 : 6.5), x1 = x + (nb.e ? 8 : 6.5), z0 = z - (nb.n ? 8 : 5), z1 = z + (nb.s ? 8 : 5);
    m.set({ mat: MAT.FOLIAGE, wind: 0.15, windBase: y, windH: 12, flags: 0, bone: 0 });
    m.box((x0 + x1) / 2, y + 4.5, (z0 + z1) / 2, (x1 - x0) / 2, 4.5, (z1 - z0) / 2, C('#2e4a24'), { top: C('#3e6230') });
    const n = 4;
    for (let k = 0; k < n; k++) {
      const u = (k + 0.5) / n, bx = x0 + (x1 - x0) * u, bz = z0 + (z1 - z0) * ((k * 0.37 + rng() * 0.3) % 1);
      m.ell(bx, y + 9, (z0 + z1) / 2 + (bz - (z0 + z1) / 2) * 0.4, 3.4, 2.2, Math.min(4.5, (z1 - z0) / 2), k % 2 ? C('#3e6230') : C('#527a3c'), { nu: 8, nv: 5, amp: 0.15, seed: rng() * 30, ymin: 0 });
    }
    if (snowy) { m.set({ mat: MAT.SOLID, wind: 0 }); m.box((x0 + x1) / 2, y + 10.4, (z0 + z1) / 2, (x1 - x0) / 2, 0.8, (z1 - z0) / 2, C('#e8edf2')); }
    m.set({ wind: 0 });
  };
  // çiçeklik: toprak yatak, çiçekler (mevsime göre renk; kışın ve karda boş)
  P3.flowerbed = (m, x, y, z, h, season, snowy) => {
    m.set({ mat: MAT.SOLID, wind: 0, flags: 0, bone: 0 });
    m.cyl(x, y, z, 7, 1.1, C('#4a3220'), { seg: 14, topCol: C('#5a3e26') });
    if (snowy || season === 3) return;
    const cols = season === 2 ? ['#c87a2a', '#a85a20', '#e0aa3a'] : ['#e04a5a', '#f0d040', '#f0f0f0', '#b060d0', '#f08a3a'];
    m.set({ mat: MAT.FOLIAGE, wind: 0.6, windBase: y + 1, windH: 3, flags: F.NOSHADOW });
    for (let k = 0; k < 9; k++) {
      const a = k * 2.4 + h * 7, r = 1.5 + (k % 3) * 1.5, fx = x + Math.cos(a) * r * 1.3, fz = z + Math.sin(a) * r * 1.1;
      m.tube([fx, y + 1, fz], [fx, y + 2.6, fz], 0.18, 0.18, C('#4e7a34'), { seg: 3, caps: false });
      m.ell(fx, y + 2.9, fz, 0.95, 0.6, 0.95, C(cols[(k + Math.floor(h * 5)) % cols.length]), { nu: 6, nv: 3 });
    }
    m.set({ wind: 0, flags: 0 });
  };
  // çeşme: taş havuz ve suyu, ortada kademeli sütun, üst çanak ve fışkıran su
  P3.fountain = (m, x, y, z, snowy) => {
    const st = C('#8a847a'), lt = C('#b4ada2'), wat = C('#3e6a80');
    m.set({ mat: MAT.STONE, wind: 0, flags: 0, bone: 0 });
    m.cyl(x, y, z, 12, 3.2, st, { seg: 22, topCol: lt });
    m.set({ mat: MAT.SOLID, flags: F.NOSHADOW });
    m.cyl(x, y + 3.25, z, 9.6, 0.05, wat, { seg: 22, topCol: wat });
    m.set({ mat: MAT.STONE, flags: 0 });
    m.cyl(x, y + 3, z, 1.6, 8.5, C('#a8a196'), { seg: 8 });
    m.cyl(x, y + 10.2, z, 1.8, 1.6, lt, { seg: 14, r2: 4.6, topCol: lt });
    m.set({ mat: MAT.SOLID, flags: F.NOSHADOW });
    m.cyl(x, y + 11.85, z, 3.4, 0.05, C('#4e7a90'), { seg: 14, topCol: C('#4e7a90') });
    m.set({ mat: MAT.EMIT });
    const jet = C('#d2ebf5');
    m.tube([x, y + 11.8, z], [x, y + 16.5, z], 0.45, 0.25, jet, { seg: 5 });
    for (const s of [-1, 1]) for (const k of [0, 1, 2]) m.ell(x + s * (2.4 + k * 1.1), y + 11 - k * 2.6, z + 0.3, 0.35, 0.5, 0.35, jet, { nu: 4, nv: 3 });
    if (snowy) { m.set({ mat: MAT.SOLID }); m.cyl(x, y + 11.9, z, 4.4, 0.6, C('#e8edf2'), { seg: 14 }); }
    m.set({ mat: MAT.SOLID, flags: 0 });
  };
  // heykel: kaide ve sütun başı üstünde, elini doğuya uzatmış bronz kurucu
  P3.statue = (m, x, y, z, snowy) => {
    m.set({ mat: MAT.STONE, wind: 0, flags: 0, bone: 0 });
    m.box(x, y + 1, z, 6, 1, 4.5, C('#8a847a'), { top: C('#a8a196') });
    m.box(x, y + 6.5, z, 4, 4.5, 3.2, C('#9a948a'));
    m.box(x, y + 11.6, z, 4.6, 0.7, 3.7, C('#b4ada2'));
    m.set({ mat: MAT.SOLID });
    const br = (p, n) => n[0] < -0.3 || n[1] > 0.6 ? C('#6a8a78') : C('#4e6a5a');
    m.tube([x - 0.9, y + 12.3, z], [x - 0.7, y + 17, z], 0.8, 0.7, br, { seg: 6 });
    m.tube([x + 0.9, y + 12.3, z], [x + 0.7, y + 17, z], 0.8, 0.7, br, { seg: 6 });
    m.ell(x, y + 20, z, 2, 3.6, 1.5, br, { nu: 8, nv: 6 });
    m.ell(x, y + 25, z, 1.6, 1.8, 1.6, br, { nu: 8, nv: 6 });
    m.tube([x + 1.2, y + 22.4, z], [x + 6.4, y + 23.6, z + 0.4], 0.6, 0.5, br, { seg: 5 });
    m.tube([x - 1.2, y + 22.4, z], [x - 2, y + 18.6, z + 0.4], 0.6, 0.5, br, { seg: 5 });
    if (snowy) { m.box(x, y + 12.4, z, 4.6, 0.35, 3.7, C('#e8edf2')); m.ell(x, y + 26.6, z, 1.2, 0.5, 1.2, C('#e8edf2'), { nu: 6, nv: 3 }); }
  };

  /* otomobil (2D'deki tenteli siyah gezinti otomobili; js/sprites.js Spr.motor ölçüleri): yerel x ileri, z sağ.
     İnce yüksek tekerlekler köşelerde, uzun ince kaput, pirinç radyatör ve fenerler, çamurluklar ve aralarında basamak,
     ön cam, iki sıra deri koltuk, dört kemerli kumaş tente; arkada kırmızı lamba */
  /* otomobil: oyunun kuşbakışı çizimiyle (js/sprites.js motor, 26×12 px) aynı yerleşim, yatayda CAR_K, dikeyde V katı;
     tekerlekler ölçekli çerçevenin dışında gerçek yarıçapla (yuvarlak kalır). Ön dingil FA, arka RA (gövde ortasına göre) */
  P3.carAxles = [[9.2, 5.75], [-8.6, 5.5]];
  P3.carRadius = k => 3.6 * (1 + (k - 1) * 0.9);
  /* cut: açık duran ön kapının yanı (−1 sol, 1 sağ); kapı ayrı ağ olarak çizilir (P3.carDoor) */
  P3.carDoorX = (K) => { const k = K / 1.75; return [6.7 * k, 1.1 * k]; };
  P3.car = (m, col, open = true, cut = 0, only = 0) => {
    const K = typeof CAR_K !== 'undefined' ? CAR_K : 1, k = K / 1.75, WR = P3.carRadius(K);
    const FX = P3.carAxles[0][0] * K, FZ = P3.carAxles[0][1] * K, RX = P3.carAxles[1][0] * K, RZ = P3.carAxles[1][1] * K;
    const blk = C(col === '#16161a' || !col ? '#26272f' : col), dark = C('#17171b'), brass = C('#b98a35'), rub = C('#1a1816'), wood = C('#9a6231'), lea = C('#5a3420'), leaD = C('#40241a'), stripe = C('#c9a25a');
    const set = (mat, bone = 0, flags = 0) => m.set({ mat, bone, flags, wind: 0, param: 0 });
    const ring = (at, R, r, c, seg = 18, sides = 6) => { for (let i = 0; i < seg; i++) m.tube(at(i / seg * TAU, R), at((i + 1) / seg * TAU, R), r, r, c, { seg: sides, caps: false }); };
    const [DX1, DX0] = P3.carDoorX(K), DR = only || cut;
    if (!only) {
    // ahşap parmaklıklı ince tekerlekler (kemik 1-4: dönüş ve direksiyon), pirinç göbek kapağı
    let w = 0;
    for (const [ax, az] of [[FX, FZ], [RX, RZ]]) for (const sd of [-1, 1]) {
      const at = (a, R) => [ax + Math.cos(a) * R, WR + Math.sin(a) * R, sd * az];
      set(MAT.SOLID, ++w);
      ring(at, WR - 0.72, 0.72, rub, 20);
      ring(at, WR - 1.42, 0.30, wood, 14, 4);
      for (let i = 0; i < 12; i++) m.tube(at(i / 12 * TAU, 0.8), at(i / 12 * TAU, WR - 1.4), 0.26, 0.20, i % 2 ? wood : shade(wood, -0.12), { seg: 4, caps: false });
      m.tube([ax, WR, sd * (az - 1.0)], [ax, WR, sd * (az + 0.55)], 1.15, 1.05, C('#33302b'), { seg: 8 });
      set(MAT.METAL, w); m.tube([ax, WR, sd * (az + 0.5)], [ax, WR, sd * (az + 1.05)], 0.72, 0.6, brass, { seg: 8 });
    }
    // şasi: iki kiriş, dingiller, enine makas yaylar, arka diferansiyel, egzoz
    set(MAT.SOLID);
    for (const sd of [-1, 1]) m.box(-1 * k, 6.7, sd * 4.1 * k, 19.4 * k, 0.55, 0.5, dark);
    m.tube([FX, WR, -FZ + 1], [FX, WR, FZ - 1], 0.42, 0.42, dark, { seg: 6, caps: false }); m.tube([RX, WR, -RZ + 1], [RX, WR, RZ - 1], 0.6, 0.6, dark, { seg: 6, caps: false });
    m.ell(RX, WR, 0, 1.9, 1.8, 1.7, dark, { nu: 8, nv: 6 });
    for (const ax of [FX, RX]) for (let i = 0; i < 6; i++) { const z = (u) => (u - 0.5) * 2 * (FZ - 2.2), y = (u) => WR + 0.9 + Math.sin(u * Math.PI) * 1.5; m.tube([ax, y(i / 6), z(i / 6)], [ax, y((i + 1) / 6), z((i + 1) / 6)], 0.45, 0.45, C('#2b2a2c'), { seg: 4, caps: false }); }
    m.tube([6 * k, 5.4, 2.6 * k], [-20.5 * k, 5.2, 3.4 * k], 0.42, 0.42, C('#4a4541'), { seg: 5 });
    m.box(0, 7.9, 0, 17.2 * k, 0.35, 6.0 * k, C('#3a2c20'));   // döşeme
    // çamurluklar: tekerleğin üstünde kavis, öndeki basamağa süzülür
    const fender = (ax, z0, z1, a0, a1, R, tail) => {
      set(MAT.PAINT, 0, F.TWOSIDED);
      const n = 10, P = (i, z) => { const a = a0 + (a1 - a0) * i / n; return [ax + Math.cos(a) * R, WR + Math.sin(a) * R * 0.98, z]; };
      const pts = []; for (let i = 0; i <= n; i++) pts.push([P(i, z0), P(i, z1)]);
      if (tail) pts.push([[tail[0], tail[1], z0], [tail[0], tail[1], z1]]);
      for (let i = 0; i + 1 < pts.length; i++) { const [a, b] = pts[i], [c, d] = pts[i + 1], t = V3.sub(c, a), nn = V3.norm([-t[1] || 0.01, t[0], 0]); m.quad(a, b, d, c, blk, nn[1] < 0 ? V3.mul(nn, -1) : nn); }
      for (const j of [0, 1]) for (let i = 0; i + 1 < pts.length; i++) m.tube(pts[i][j], pts[i + 1][j], 0.24, 0.24, shade(blk, 0.10), { seg: 4, caps: false });
    };
    for (const sd of [-1, 1]) {
      fender(FX, sd * (FZ - 1.9), sd * (FZ + 1.6), -0.05, 2.55, WR + 1.75, [6.6 * k, 5.9]);
      fender(RX, sd * (RZ - 1.9), sd * (RZ + 1.6), 0.42, 3.0, WR + 1.75, null);
      // basamak: pirinç kenarlı, tahta kaplı
      set(MAT.PLANKH); m.box(-1.1 * k, 5.7, sd * 8.2 * k, 7.9 * k, 0.35, 1.7 * k, C('#574433'));
      set(MAT.METAL); m.box(-1.1 * k, 5.75, sd * 9.95 * k, 7.9 * k, 0.42, 0.14, brass);
      m.tube([6.4 * k, 5.8, sd * 8.4 * k], [7.6 * k, WR + 4.6, sd * 8.4 * k], 0.2, 0.2, brass, { seg: 4, caps: false });
    }
    }
    // gövde: sağ yandan arkaya, soldan öne dolanan tek kabuk; ön kapıda alçalır, arka köşeler yuvarlak
    set(MAT.PAINT, 0, F.TWOSIDED);
    const X1 = 9.6 * k, X0 = -18.4 * k, HW = 6.5 * k, CR = 4.4 * k, side = X1 - X0 - CR;
    const total = 2 * side + Math.PI * CR + 2 * (HW - CR), at = (u) => {
      let d = u * total, sgn = 1; if (d > total / 2) { d = total - d; sgn = -1; }
      if (d < side) return [X1 - d, sgn * HW, 0, sgn];
      d -= side; const arc = CR * Math.PI / 2;
      if (d < arc) { const a = d / CR; return [X0 + CR - Math.sin(a) * CR, sgn * (HW - CR + Math.cos(a) * CR), -Math.sin(a), sgn * Math.cos(a)]; }
      return [X0, sgn * (HW - CR - (d - arc)), -1, 0];
    };
    const sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
    const topY = (x) => 14.4 + 2.5 * sm(3.2 * k, -1.8 * k, x) - 0.7 * sm(-3.4 * k, -6 * k, x) + 1.9 * sm(-10 * k, -15 * k, x);
    const NU = 40, rows = [[7.2, -0.55], [9.0, 0.05], [12.0, 0.32], [1, 0.1]];
    const shell = (u, j) => { const [x, z, nx, nz] = at(u), [yy, o] = rows[j], y = j === 3 ? topY(x) : Math.min(yy, topY(x) - 1); return [x + nx * o, y, z + nz * o]; };
    // kapının kapladığı dilimler
    const isDoor = (i) => { const q = at((i + 0.5) / NU); return DR && q[3] * DR > 0.9 && q[0] > DX0 && q[0] < DX1; };
    for (let i = 0; i < NU; i++) for (let j = 0; j < 3; j++) {
      if (only ? !isDoor(i) : isDoor(i)) continue;
      const a = shell(i / NU, j), b = shell((i + 1) / NU, j), c = shell((i + 1) / NU, j + 1), d = shell(i / NU, j + 1), q = at((i + 0.5) / NU), n = V3.norm([q[2], j === 0 ? -0.35 : j === 2 ? 0.10 : 0, q[3]]);
      m.quad(a, b, c, d, blk, n);
    }
    if (only) {   // kapı: dış yüzü kabuğun parçası, içi deri kaplı; üst kenar fitili, çizgisi ve kolu
      let x0 = 1e9, x1 = -1e9; for (let i = 0; i < NU; i++) if (isDoor(i)) for (const u of [i, i + 1]) { const x = at(u / NU)[0]; x0 = Math.min(x0, x); x1 = Math.max(x1, x); }
      const z = only * (HW - 0.25), y1 = topY((x0 + x1) / 2) - 0.2, cx = (x0 + x1) / 2, hw = (x1 - x0) / 2;
      set(MAT.SOLID); m.box(cx, (7.6 + y1) / 2, z, hw - 0.1, (y1 - 7.6) / 2, 0.22, lea); m.box(cx, 10.4, z - only * 0.26, hw - 0.7, 1.3, 0.12, leaD);
      for (let i = 0; i < NU; i++) if (isDoor(i)) m.tube(shell(i / NU, 3), shell((i + 1) / NU, 3), 0.42, 0.42, leaD, { seg: 5, caps: false });
      m.box(cx, 12.6, only * (HW + 0.36), hw, 0.24, 0.05, stripe); set(MAT.METAL); m.box(x0 + 0.9 * k, 13.1, only * (HW + 0.62), 0.9, 0.2, 0.22, brass); set(MAT.SOLID);
      return;
    }
    // üst kenarda deri fitil, yan boyunca ince altın çizgi, kapı aralıkları ve pirinç kollar
    set(MAT.SOLID); for (let i = 0; i < NU; i++) if (!isDoor(i)) m.tube(shell(i / NU, 3), shell((i + 1) / NU, 3), 0.42, 0.42, leaD, { seg: 5, caps: false });
    for (const sd of [-1, 1]) {
      for (let i = 0; i < 9; i++) { const x0 = X1 - 1 - i * 2.75 * k, x1 = x0 - 2.75 * k; if (sd === cut && (x0 + x1) / 2 > DX0 && (x0 + x1) / 2 < DX1) continue; m.box((x0 + x1) / 2, 12.6, sd * (HW + 0.36), (x0 - x1) / 2 + 0.05, 0.24, 0.05, stripe); }
      for (const dx of [6.6, 1.2, -5.6, -11.2]) m.box(dx * k, 11.3, sd * (HW + 0.30), 0.13, 3.2, 0.10, dark);
      set(MAT.METAL); for (const dx of [2.0, -6.4]) if (!(sd === cut && dx > 0)) m.box(dx * k, 13.1, sd * (HW + 0.62), 0.9, 0.2, 0.22, brass); set(MAT.SOLID);
    }
    // kaput: radyatöre doğru daralan beş yüzlü kapak, yanlarında havalandırma yarıkları, pirinç menteşe
    const HX0 = 9.9 * k, HX1 = 18.0 * k, prof = (t, q) => { const wd = 4.5 - 1.2 * t, ht = 15.6 - 0.7 * t; return [[wd, 8.2], [wd, ht - 1.9], [wd * 0.55, ht - 0.25], [0, ht], [-wd * 0.55, ht - 0.25], [-wd, ht - 1.9], [-wd, 8.2]][q]; };
    set(MAT.PAINT);
    for (let q = 0; q < 6; q++) { const A = prof(0, q), B = prof(0, q + 1), CC = prof(1, q + 1), D = prof(1, q), n = V3.norm([0.09, A[0] - B[0], B[1] - A[1]]); m.quad([HX0, A[1], A[0]], [HX0, B[1], B[0]], [HX1, CC[1], CC[0]], [HX1, D[1], D[0]], blk, [n[0], Math.abs(n[1]), (A[0] + B[0]) > 0 ? Math.abs(n[2]) : -Math.abs(n[2])]); }
    set(MAT.SOLID); for (const sd of [-1, 1]) for (let i = 0; i < 5; i++) m.box(HX0 + (1.6 + i * 1.25) * k, 11.2, sd * (4.38 - i * 0.19), 0.22, 1.5, 0.06, C('#0c0c0f'));
    set(MAT.METAL); m.tube([HX0, 15.68, 0], [HX1, 14.98, 0], 0.2, 0.2, brass, { seg: 4 });
    // ön göğüs: tahta gösterge paneli
    set(MAT.PAINT); m.box(9.7 * k, 11.3, 0, 0.35, 4.0, 6.4 * k, blk); set(MAT.PLANKH); m.box(9.2 * k, 14.2, 0, 0.3, 1.5, 6.0 * k, C('#7a4a26'));
    set(MAT.METAL); for (const z of [-0.6, 1.4]) { m.tube([9.0 * k, 14.2, z * k], [8.6 * k, 14.2, z * k], 0.62, 0.62, brass, { seg: 8 }); }
    // pirinç radyatör: yuvarlak omuzlu çerçeve, koyu petek, kapağı ve ısı göstergesi
    set(MAT.METAL);
    for (const sd of [-1, 1]) m.tube([18.6 * k, 7.6, sd * 3.15], [18.6 * k, 13.7, sd * 3.15], 0.62, 0.62, brass, { seg: 6 });
    for (let i = 0; i < 6; i++) { const f = (a) => [18.6 * k, 13.7 + Math.sin(a) * 1.7, Math.cos(a) * 3.15]; m.tube(f(i / 6 * Math.PI), f((i + 1) / 6 * Math.PI), 0.68, 0.68, brass, { seg: 6, caps: false }); }
    m.tube([18.6 * k, 7.6, -3.15], [18.6 * k, 7.6, 3.15], 0.55, 0.55, brass, { seg: 5 });
    m.cyl(18.6 * k, 15.5, 0, 0.55, 0.9, brass, { seg: 8 }); m.box(18.6 * k, 17.0, 0, 0.18, 0.75, 0.75, brass);
    set(MAT.SOLID); m.box(18.5 * k, 11.2, 0, 0.35, 3.5, 2.75, C('#1d1b1a')); for (let i = -2; i <= 2; i++) m.box(18.8 * k, 11.2, i * 1.05, 0.12, 3.4, 0.13, C('#4d463c'));
    m.tube([19.7 * k, 6.4, 0], [20.9 * k, 6.1, 0], 0.3, 0.25, C('#5b5650'), { seg: 5 });   // marş kolu
    m.tube([20.9 * k, 6.1, 0], [20.9 * k, 6.1, 2.0], 0.25, 0.25, C('#5b5650'), { seg: 5 });
    // farlar: pirinç gövde, cam mercek (P3.carLamp: ışığın çıktığı yer), ayak
    for (const sd of [-1, 1]) {
      const L = P3.carLamp(K), x = L[0], y = L[1], z = sd * L[2];
      set(MAT.METAL); m.tube([x - 2.3, y, z], [x - 1.2, y, z], 0.85, 1.75, brass, { seg: 10 }); m.tube([x - 1.2, y, z], [x - 0.1, y, z], 1.75, 1.85, brass, { seg: 12, caps: false });
      ring((a, R) => [x, y + Math.sin(a) * R, z + Math.cos(a) * R], 1.72, 0.26, shade(brass, 0.25), 12, 4);
      m.tube([x - 1.4, y - 1.6, z], [x - 2.6, 9.2, z], 0.3, 0.3, brass, { seg: 5, caps: false });
      set(MAT.SOLID); const lens = C('#d9dcc8'); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, b = (i + 1) / 12 * TAU; m.tri([x + 0.35, y, z], [x, y + Math.sin(a) * 1.7, z + Math.cos(a) * 1.7], [x, y + Math.sin(b) * 1.7, z + Math.cos(b) * 1.7], [1, 0, 0], [0.8, Math.sin(a) * 0.6, Math.cos(a) * 0.6], [0.8, Math.sin(b) * 0.6, Math.cos(b) * 0.6], lens, shade(lens, -0.2), shade(lens, -0.2)); }
      // ön cam yanında küçük yan fener
      set(MAT.METAL); m.cyl(10.4 * k, 14.6, sd * 7.3 * k, 0.75, 1.7, brass, { seg: 7, r2: 0.6, bottom: true }); m.cyl(10.4 * k, 16.3, sd * 7.3 * k, 0.45, 0.7, brass, { seg: 6 });
      set(MAT.SOLID); m.box(10.4 * k + 0.62, 15.4, sd * 7.3 * k, 0.12, 0.5, 0.45, C('#efe2b4'));
    }
    // ön cam çerçevesi: hafif geriye yatık, ortadan menteşeli (cam ayrı çizilir: view3d bitsOf, saydam)
    set(MAT.METAL);
    const W = P3.carGlass(K);
    for (const sd of [-1, 1]) { m.tube([W.x0, W.y0, sd * W.hw], [W.x1, W.y1, sd * W.hw], 0.3, 0.3, brass, { seg: 5 }); m.tube([W.x1, W.y1, sd * W.hw], [16.2 * k, 15.6, sd * 3.0], 0.16, 0.16, brass, { seg: 4, caps: false }); }
    for (const t of [0, 0.5, 1]) m.tube([W.x0 + (W.x1 - W.x0) * t, W.y0 + (W.y1 - W.y0) * t, -W.hw], [W.x0 + (W.x1 - W.x0) * t, W.y0 + (W.y1 - W.y0) * t, W.hw], t === 0.5 ? 0.18 : 0.28, t === 0.5 ? 0.18 : 0.28, brass, { seg: 5 });
    // dikiz aynası (sol dikmede)
    m.tube([W.x1, W.y1 - 1.5, -W.hw], [W.x1 - 0.3, W.y1 - 1.0, -W.hw - 1.7], 0.14, 0.14, brass, { seg: 4 }); m.ell(W.x1 - 0.5, W.y1 - 0.9, -W.hw - 2.3, 0.3, 0.95, 1.1, brass, { nu: 8, nv: 6 });
    // koltuklar: kapitone deri, ön ve arka sıra
    for (const [sx, bh] of [[0.3, 18.6], [-11.6, 19.2]]) {
      set(MAT.SOLID); m.box((sx - 0.2) * k, 9.6, 0, 2.7 * k, 1.5, 5.7 * k, leaD);
      for (const z of [-1, 1]) for (let i = 0; i < 3; i++) m.ell((sx + 1.6 - i * 1.75) * k, 11.2, z * 2.9 * k, 1.1 * k, 0.85, 2.85 * k, lea, { nu: 8, nv: 5 });
      for (let i = 0; i < 6; i++) m.ell((sx - 3.6) * k, (11.4 + bh) / 2, (-4.75 + i * 1.9) * k, 0.95 * k, (bh - 11.4) / 2, 1.05 * k, i % 2 ? lea : shade(lea, 0.05), { nu: 7, nv: 6 });
      m.tube([(sx - 3.8) * k, bh, -5.4 * k], [(sx - 3.8) * k, bh, 5.4 * k], 0.62, 0.62, leaD, { seg: 6 });
    }
    // direksiyon kolonu ve simidi (kemik 5: döner), vites kolu, pedallar
    const S = P3.carWheel(K), ax = S.axis;
    set(MAT.METAL); m.tube(V3.add(S.c, V3.mul(ax, -0.4)), V3.add(S.c, V3.mul(ax, -8.2)), 0.34, 0.34, brass, { seg: 6 });
    m.set({ bone: 5 }); m.tube(V3.add(S.c, V3.mul(ax, -0.35)), V3.add(S.c, V3.mul(ax, 0.3)), 0.6, 0.5, brass, { seg: 8 });
    set(MAT.SOLID, 5); const rim = (a, R) => V3.add(S.c, V3.add(V3.mul(S.u, Math.cos(a) * R), V3.mul(S.v, Math.sin(a) * R)));
    ring(rim, S.R, 0.3, C('#3a2212'), 18, 5); for (let i = 0; i < 4; i++) m.tube(rim(i / 4 * TAU + 0.6, 0.3), rim(i / 4 * TAU + 0.6, S.R - 0.1), 0.19, 0.17, C('#6b655d'), { seg: 4, caps: false });
    set(MAT.METAL); m.tube([4.6 * k, 8.2, -0.4 * k], [3.6 * k, 13.6, -0.2 * k], 0.22, 0.2, C('#8a8478'), { seg: 5 }); m.ell(3.55 * k, 14.0, -0.2 * k, 0.6, 0.6, 0.6, C('#1c1713'), { nu: 7, nv: 5 });
    // tente: hava açıkken arkada katlı durur, yağmurda ve karda kapalı
    const cloth = C('#3a332b'), bow = C('#6d4a2a');
    if (open) {
      set(MAT.CLOTH); for (let i = 0; i < 3; i++) m.ell((-17.8 - i * 0.9) * k, 17.9 + i * 0.8, 0, 1.5, 1.05, 6.9 * k, i % 2 ? shade(cloth, 0.08) : cloth, { nu: 9, nv: 6 });
      set(MAT.SOLID); for (const sd of [-1, 1]) { m.tube([-13.2 * k, 15.8, sd * 6.9 * k], [-19.4 * k, 19.4, sd * 6.7 * k], 0.26, 0.26, bow, { seg: 4 }); for (const x of [-16.6, -18.6]) m.box(x * k, 18.4, sd * 5.2 * k, 0.35, 1.5, 0.3, leaD); }
    } else {
      const roof = [[10.3, 26.0], [6.4, 29.6], [-0.5, 31.0], [-9, 30.8], [-16, 29.6], [-18.8, 26.8]];
      set(MAT.CLOTH, 0, F.TWOSIDED);
      for (let i = 0; i + 1 < roof.length; i++) for (const sd of [-1, 1]) {
        const [xa, ya] = roof[i], [xb, yb] = roof[i + 1], n = V3.norm([ya - yb, xa - xb, 0]);
        m.quad([xa * k, ya, 0], [xb * k, yb, 0], [xb * k, yb - 0.5, sd * 5.6 * k], [xa * k, ya - 0.5, sd * 5.6 * k], cloth, V3.norm([n[0], n[1], sd * 0.12]));
        m.quad([xa * k, ya - 0.5, sd * 5.6 * k], [xb * k, yb - 0.5, sd * 5.6 * k], [xb * k, yb - 2.1, sd * 6.9 * k], [xa * k, ya - 2.1, sd * 6.9 * k], shade(cloth, -0.1), V3.norm([0, 0.5, sd]));
      }
      m.quad([-18.8 * k, 26.6, -5.6 * k], [-18.8 * k, 26.6, 5.6 * k], [-18.6 * k, 17.5, 5.6 * k], [-18.6 * k, 17.5, -5.6 * k], shade(cloth, -0.08), [-1, 0, 0]);
      set(MAT.SOLID); for (const sd of [-1, 1]) for (const [x, y] of [[-1, 29.0], [-9, 28.9], [-16.4, 27.6]]) m.tube([-12.6 * k, 15.6, sd * 6.9 * k], [x * k, y, sd * 6.8 * k], 0.24, 0.24, bow, { seg: 4, caps: false });
    }
    // yedek lastik (arkada), plaka, stop lambası
    set(MAT.SOLID); ring((a, R) => [-19.6 * k, 12.4 + Math.sin(a) * R, Math.cos(a) * R], 3.9, 0.75, rub, 16); m.box(-19.2 * k, 12.4, 0, 0.3, 0.7, 3.4, dark); m.box(-19.2 * k, 12.4, 0, 0.3, 3.4, 0.7, dark);
    m.box(-19.6 * k, 8.4, 3.4, 0.15, 0.95, 1.9, C('#d8d0b8')); set(MAT.METAL); m.tube([-19.0 * k, 9.6, -5.2 * k], [-20.0 * k, 9.6, -5.2 * k], 0.85, 0.8, brass, { seg: 8 });
    set(MAT.EMIT, 0, F.NOSHADOW); m.box(-20.1 * k, 9.6, -5.2 * k, 0.1, 0.5, 0.5, C('#b8402a')); set(MAT.SOLID);
  };
  P3.carDoor = (m, col, side) => P3.car(m, col, true, 0, side);
  /* otomobilin sabit noktaları (yerel birim; view3d.js ışık, cam, direksiyon ve ellerin yeri için kullanır) */
  P3.carLamp = (K) => [18.9 * K / 1.75, 12.4, 5.5];
  P3.carGlass = (K) => { const k = K / 1.75; return { x0: 9.9 * k, y0: 15.4, x1: 8.7 * k, y1: 24.2, hw: 6.2 * k }; };
  P3.carWheel = (K) => { const k = K / 1.75, a = 0.74; return { c: [4.9 * k, 17.0, -3.85 * k], R: 2.75, axis: [-Math.cos(a), Math.sin(a), 0], u: [Math.sin(a), Math.cos(a), 0], v: [0, 0, 1] }; };
  P3.carSeat = (K) => [0.9 * K / 1.75, 8.0, 3.85 * K / 1.75];   // oturan kişinin kökü (z: sol −, sağ +)
  // köprü korkuluğu: karonun su tarafındaki kenarı boyunca dikmeler ve tırabzan (a, b: kenarın iki ucu, yerel)
  P3.bridgeRail = (m, a, b) => {
    const w = C('#5a3e26'), lt = C('#7a5836');
    m.set({ mat: MAT.SOLID, wind: 0, flags: 0, bone: 0, param: 0 });
    for (const t of [0, 0.5, 1]) { const x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t; m.box(x, 3, z, 0.6, 3, 0.6, w, { top: lt }); }
    m.set({ mat: MAT.PLANKH });
    m.tube([a[0], 6, a[1]], [b[0], 6, b[1]], 0.45, 0.45, lt, { seg: 4, caps: false });
    m.tube([a[0], 3.4, a[1]], [b[0], 3.4, b[1]], 0.3, 0.3, w, { seg: 4, caps: false });
    m.set({ mat: MAT.SOLID });
  };

  /* ---------------- tren ----------------
     Oyunun vagon çizimi (js/sprites.js trainCar) ölçüsünde: yerel x ileri (lokomotifin burnu +x), z yanlar, y yukarı;
     boy 28 (±14), en 12 (±6). Lokomotif: siyah kazan ve bantlar, önde baca ve buhar kubbesi, arkada kırmızı makinist
     kabini, önde kırmızı mahmuz ve fener; kömür vagonu; yeşil yolcu vagonu (sarı pencereler); kırmızı-kahve yük vagonu. */
  P3.trainAxles = [-10, -4.5, 4.5, 10];
  P3.trainCar = (m, kind) => {
    m.set({ mat: MAT.SOLID, wind: 0, flags: 0, bone: 0, param: 0 });
    const iron = C('#1e1c1c'), dark = C('#2e2a2a'), wheelC = C('#141212'), rim = C('#3a3030');
    // şasi, iki boji ve tekerlekler (her yanda dört; raylar ekseninden 3 birim uzakta: oyunun RAIL_GAUGE / TRAIN_K'sı)
    m.box(0, 3.6, 0, 13.6, 0.7, 5.2, dark, { top: C('#3a3434') });
    for (const bx of [-7.25, 7.25]) for (const sd of [-1, 1]) m.box(bx, 2.4, sd * 3.75, 4.2, 1.0, 0.3, iron);
    for (const [i, wx] of P3.trainAxles.entries()) for (const sd of [-1, 1]) {
      m.set({ bone: i + 1 });
      m.push(M4.mul(M4.translate(wx, 2.5, sd * 3.2), M4.rotX(Math.PI / 2)));
      m.cyl(0, -0.5, 0, 2.5, 1, wheelC, { seg: 10, bottom: true, topCol: rim });
      m.pop();
      m.box(wx + 1.25, 2.5, sd * 3.75, 0.27, 0.27, 0.12, C('#66564b'));
    }
    m.set({ bone: 0 });
    if (kind === 'loco') {
      const boiler = C('#24201f'), band = C('#c8a040'), red = C('#6a1a14');
      m.box(0, 4.6, 0, 14, 0.5, 6, iron);   // yürüme sahanlığı
      m.tube([-5, 10, 0], [12.6, 10, 0], 4.6, 4.6, boiler, { seg: 12, caps: false });
      m.push(M4.mul(M4.translate(12.6, 10, 0), M4.rotZ(-Math.PI / 2)));
      m.cyl(0, 0, 0, 4.7, 0.9, C('#141212'), { seg: 12, topCol: C('#2a2424') });
      m.pop();
      for (const bx of [-1.5, 3.5, 8.5]) m.tube([bx - 0.3, 10, 0], [bx + 0.3, 10, 0], 4.75, 4.75, band, { seg: 12, caps: false });
      m.cyl(9.5, 14, 0, 1.5, 6.5, iron, { seg: 10, r2: 2.4, topCol: C('#0a0808') });      // baca
      m.cyl(9.5, 20.5, 0, 2.4, 0.6, dark, { seg: 10 });
      m.ell(3.5, 14.6, 0, 1.9, 1.6, 1.9, C('#c8a040'), { nu: 10, nv: 6, ymin: 0 });      // buhar kubbesi
      // makinist kabini: kırmızı, koyu pencereler, siyah dam
      m.set({ mat: MAT.PLANKV });
      m.box(-9.5, 11.6, 0, 4.4, 6.6, 5.6, red, { top: red });
      m.set({ mat: MAT.SOLID });
      for (const sd of [-1, 1]) m.box(-9.5, 14.2, sd * 5.65, 2.6, 2.2, 0.1, C('#1a1414'));
      m.box(-9.5, 18.6, 0, 5.4, 0.55, 6.4, C('#1a1616'));
      // mahmuz (önde, kırmızı kama) ve fener
      const cw = C('#b0302a');
      m.tri([14, 5.0, -5.2], [14, 5.0, 5.2], [19, 1.0, 0], [0.62, 0.78, 0], null, null, cw);
      m.tri([14, 1.0, 5.2], [19, 1.0, 0], [14, 5.0, 5.2], [0.3, 0, 0.95], null, null, cw);
      m.tri([14, 1.0, -5.2], [14, 5.0, -5.2], [19, 1.0, 0], [0.3, 0, -0.95], null, null, cw);
      m.set({ mat: MAT.EMIT, flags: F.NOSHADOW }); m.box(13.9, 15.2, 0, 0.6, 1.2, 1.3, C('#f0e0a0'));
      m.set({ mat: MAT.SOLID, flags: 0 }); m.box(13.2, 15.2, 0, 0.8, 1.6, 1.7, C('#2a2420'));
    } else if (kind === 'tender') {
      m.set({ mat: MAT.PLANKV });
      m.box(0, 8.4, 0, 12, 4.4, 5.8, C('#2a2424'), { top: C('#2a2424') });
      m.set({ mat: MAT.STONE }); m.box(0, 12.9, 0, 10.6, 0.5, 4.6, C('#141010'));
      m.set({ mat: MAT.SOLID });
    } else {
      const fr = kind === 'freight', body = C(fr ? '#6a3a24' : '#3a4a3a'), roof = C(fr ? '#7a4a30' : '#4a5a48');
      m.set({ mat: fr ? MAT.PLANKV : MAT.PLANKH });
      m.box(0, 10.4, 0, 13, 6.2, 5.8, body, { top: roof });
      m.set({ mat: MAT.SOLID });
      m.box(0, 16.9, 0, 13.6, 0.45, 6.3, shade(roof, -0.2));
      if (!fr) {
        m.box(0, 17.8, 0, 9.5, 0.6, 3.2, roof);   // tepe penceresi sırası
        m.set({ mat: MAT.EMIT, flags: F.NOSHADOW });
        for (let k = 0; k < 4; k++) for (const sd of [-1, 1]) m.box(-9 + k * 6, 12.4, sd * 5.85, 1.5, 1.6, 0.1, C('#e8d890'));
        m.set({ mat: MAT.SOLID, flags: 0 });
        // camın ardında oturan yolcular
        for (const [k, sd, h] of [[0, 1, 0], [1, 1, 1], [3, 1, 0], [0, -1, 1], [2, -1, 0], [3, -1, 1]]) {
          const px = -9 + k * 6 + (k % 2 ? 0.3 : -0.3), c = C(h ? '#3a3026' : '#41352c');
          m.box(px, 11.3, sd * 5.9, 0.85, 0.5, 0.1, c); m.ell(px, 12.45, sd * 5.88, 0.42, 0.55, 0.14, c, { nu: 8, nv: 6 });
          if (h) { m.box(px, 12.85, sd * 5.92, 0.8, 0.07, 0.1, c); m.box(px, 13.1, sd * 5.92, 0.42, 0.24, 0.1, c); }
        }
        for (const ex of [-13.3, 13.3]) m.box(ex, 10.4, 0, 0.3, 5.2, 2.2, C('#2a3428'));   // uç kapıları
      } else {
        for (const sd of [-1, 1]) { m.box(0, 10.2, sd * 5.85, 4.2, 5.2, 0.12, C('#4a2616')); m.box(0, 10.2, sd * 5.95, 0.25, 5.2, 0.1, C('#2a160c')); }
      }
    }
  };
  /* bayrak kumaşı: direk yerel x = 0'da, kumaş +x yönünde uzanır; rüzgâr payı direkten uzaklaştıkça artar (F.CLOTH) */
  P3.flagCloth = (m, kind) => {
    const L = 9, H = 5.4, NX = 6, NY = 2;
    const cols = kind === 'law' ? [C('#a82a22'), C('#e8e0d0')] : [C('#2a4a7a'), C('#d8d0c0')];
    m.set({ mat: MAT.CLOTH, flags: F.CLOTH | F.TWOSIDED | F.ROOF, param: 0, windH: 0, bone: 0 });
    const n = [0, 0, 1];
    const v = (i, j, col) => { m.st.wind = Math.pow(i / NX, 0.8); m.vw([0.4 + L * i / NX, -H * j / NY, 0], n, col); };
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      const col = kind === 'law' ? cols[(j + (i >> 1)) % 2] : (j === 0 && i < 3 ? cols[0] : cols[(i + j) % 2]);
      v(i, j, col); v(i + 1, j, col); v(i + 1, j + 1, col);
      v(i, j, col); v(i + 1, j + 1, col); v(i, j + 1, col);
    }
    m.set({ wind: 0, flags: 0, mat: MAT.SOLID });
  };
  /* saloon kapısının yarım kanadı: menteşe yerel x = 0, kanat +x yönünde (genişlik w) */
  P3.batwing = (m, w) => {
    const c = C('#5e3c22'), trimC = C('#b08858');
    m.set({ mat: MAT.PLANKV, wind: 0, flags: 0, bone: 0, param: 0 });
    m.box(w / 2, 13, 0, w / 2 - 0.15, 6, 0.35, c);
    m.set({ mat: MAT.SOLID });
    m.box(w / 2, 18.6, 0, w / 2 - 0.15, 0.45, 0.42, trimC); m.box(w / 2, 8.2, 0, w / 2 - 0.15, 0.4, 0.42, trimC);
  };
  /* yapının kapı kanadı (js/scene3d.js kasası, js/view3d.js açıp kapar): menteşe yerel 0'da, kanat +x yönünde w boyunca,
     dış yüzü +z. Tek kanatta dış yüzde pirinç tokmak (2D'deki gibi); ahırın iki kanadında çapraz destek (2D'deki X) */
  P3.doorLeaf = (m, w, h, barn) => {
    m.set({ mat: MAT.PLANKV, wind: 0, flags: 0, bone: 0, param: 0 });
    if (barn) {
      m.box(w / 2, h / 2, 0, w / 2, h / 2, 0.5, C('#5a3a22'));
      m.set({ mat: MAT.SOLID });
      const d = Math.hypot(w, h), a = Math.atan2(h, w);
      for (const sg of [-1, 1]) { m.push(M4.mul(M4.translate(w / 2, h / 2, 0), M4.rotZ(sg * a))); m.box(0, 0, 0.56, d / 2 - 0.7, 0.5, 0.1, C('#a08a68')); m.box(0, 0, -0.56, d / 2 - 0.7, 0.5, 0.1, C('#a08a68')); m.pop(); }
    } else {
      m.box(w / 2, (h - 0.5) / 2, 0, w / 2, (h - 0.5) / 2, 0.45, C('#5a3e26'));
      m.set({ mat: MAT.SOLID });
      m.box(w - 1.7, h * 0.45, 0.62, 0.45, 0.45, 0.2, BRASS);
      m.box(w - 1.7, h * 0.45, -0.62, 0.45, 0.45, 0.2, BRASS);
    }
  };
  /* yuvarlanan çalı: kuru dallardan top (merkez yerel 0, yarıçap r) */
  P3.tumble = (m, r) => {
    const rng = RNG(Math.round(r * 977));
    m.set({ mat: MAT.SOLID, wind: 0, flags: 0, bone: 0 });
    const cols = [C('#9a7a4a'), C('#8a6a3c'), C('#b08c58')];
    for (let k = 0; k < 14; k++) {
      const a1 = rng() * Math.PI * 2, b1 = (rng() - 0.5) * Math.PI, a2 = a1 + 1.2 + rng() * 2, b2 = (rng() - 0.5) * Math.PI;
      const P1 = [Math.cos(a1) * Math.cos(b1) * r, Math.sin(b1) * r, Math.sin(a1) * Math.cos(b1) * r];
      const P2 = [Math.cos(a2) * Math.cos(b2) * r * 0.85, Math.sin(b2) * r * 0.85, Math.sin(a2) * Math.cos(b2) * r * 0.85];
      m.tube(P1, P2, 0.28, 0.22, cols[k % 3], { seg: 3, caps: false });
    }
  };

  /* ---------------- iç mekân eşyaları ----------------
     (x, z): karonun merkezi; yer y = 0. o.back: arka duvar karosu; o.wallZ: arka duvarın iç yüzü */
  const FURN = {
    chair(m, x, z, ang, col = '#4a2e1a', seat = '#6a4428') {
      m.set({ mat: MAT.SOLID, flags: 0, bone: 0, wind: 0 });
      m.push(M4.mul(M4.translate(x, 0, z), M4.rotY(-ang)));
      const c = C(col), s = C(seat);
      for (const [lx, lz] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) m.box(lx, 2.0, lz, 0.4, 2.0, 0.4, c);
      m.box(0, 4.2, 0, 2.6, 0.45, 2.6, s, { top: shade(s, 0.08) });
      m.box(-2.3, 8.0, 0, 0.35, 3.6, 2.5, c);
      m.box(-2.3, 10.6, 0, 0.45, 0.6, 2.7, s);
      m.pop();
    },
    stool(m, x, z, h = 6.2) {
      m.set({ mat: MAT.SOLID, flags: 0, bone: 0 });
      m.cyl(x, 0, z, 0.6, h, C('#3a2416'), { seg: 6 });
      m.cyl(x, 0.6, z, 1.8, 0.4, C('#3a2416'), { seg: 8 });
      m.cyl(x, h, z, 2.5, 1.0, C('#6a4428'), { seg: 10, topCol: C('#7a5434') });
    },
    table(m, x, z, r = 6.5, felt = false, rng) {
      m.set({ mat: MAT.SOLID, flags: 0, bone: 0 });
      m.cyl(x, 0, z, 2.6, 0.6, C('#3a2416'), { seg: 8 });
      m.cyl(x, 0.6, z, 1.0, 8.4, C('#4a2e1a'), { seg: 6 });
      m.cyl(x, 8.9, z, r, 0.8, C('#4a2e1a'), { seg: 16, topCol: C('#6e4a2c') });
      if (felt) {
        m.set({ mat: MAT.CLOTH }); m.cyl(x, 9.7, z, r - 1.0, 0.08, C('#2e6a3a'), { seg: 16 }); m.set({ mat: MAT.SOLID });
        for (let i = 0; i < 6; i++) m.box(x + (rng() - 0.5) * 7, 9.85, z + (rng() - 0.5) * 7, 0.75, 0.08, 1.05, C('#f0ece0'));
        for (let i = 0; i < 4; i++) m.cyl(x + (rng() - 0.5) * 6, 9.8, z + (rng() - 0.5) * 6, 0.65, 0.5 + i % 3 * 0.3, C(['#c83030', '#3050c0', '#e8e0d0'][i % 3]), { seg: 6 });
      } else if (rng() < 0.7) {
        m.cyl(x - 1.5, 9.7, z - 1, 0.7, 1.8, C('#d8c070'), { seg: 6, topCol: C('#f0ece0') });
        if (rng() < 0.5) { m.cyl(x + 2, 9.7, z + 1, 0.75, 2.8, C('#3a5a2a'), { seg: 6 }); m.cyl(x + 2, 12.5, z + 1, 0.3, 1.3, C('#3a5a2a'), { seg: 4 }); }
      }
    },
    counter(m, x, z, kind, L, R, back) {
      // tezgâh: karo boyunca; komşu tezgâhla birleşir (uçta yan kapak)
      const top = kind === 'bar' ? C('#4a2a18') : kind === 'ticket' ? C('#6a5236') : C('#9a7048'), front = shade(top, -0.3);
      const x0 = x - 8, x1 = x + 8, h = kind === 'bar' ? 12.5 : 11;
      m.set({ mat: MAT.PLANKV, flags: 0, bone: 0 });
      m.box(x, h / 2, z, 8, h / 2, 4.5, front);
      m.set({ mat: MAT.SOLID });
      m.box(x, h + 0.5, z, 8, 0.55, 5.5, top, { top: shade(top, 0.12) });
      if (!L) m.box(x0 + 0.4, h / 2, z, 0.4, h / 2, 4.6, shade(front, -0.25));
      if (!R) m.box(x1 - 0.4, h / 2, z, 0.4, h / 2, 4.6, shade(front, -0.25));
      if (kind === 'bar') { m.box(x, 1.6, z + 6.4, 8, 0.35, 0.35, BRASS); m.box(x, h / 2, z + 4.55, 5.6, h / 2 - 2, 0.1, shade(front, 0.16)); }
      if (kind === 'ticket' || kind === 'bank') { for (let k = -6; k <= 6; k += 3) m.box(x + k, h + 5, z, 0.25, 4.5, 0.25, C('#c8b060')); m.box(x, h + 9.6, z, 8, 0.4, 0.4, C('#c8b060')); }
    },
    backbar(m, x, wallZ, rng, sparse) {
      // bar arkası (arka duvar): dolap, raf ve şişeler
      m.set({ mat: MAT.PLANKV, flags: 0, bone: 0 });
      const wood = C('#3a1e10');
      m.box(x, 6, wallZ + 3.5, 8, 6, 3.2, wood, { top: shade(wood, 0.15) });
      m.set({ mat: MAT.SOLID });
      for (const y of [18, 25]) {
        m.box(x, y, wallZ + 2.2, 8, 0.45, 2.0, C('#4a2a18'));
        for (let bx = x - 6.8; bx < x + 7; bx += 2.3) {
          if (sparse && rng() < 0.65) continue;   // harabe: rafların çoğu boş
          const c = ['#6a3a1a', '#3a5a2a', '#8a7a4a', '#5a2a2a', '#c8b890', '#2a3a4a'][Math.floor(rng() * 6)], hh = 2.2 + rng() * 1.6;
          m.cyl(bx, y + 0.45, wallZ + 2.4, 0.75, hh, C(c), { seg: 5 }); m.cyl(bx, y + 0.45 + hh, wallZ + 2.4, 0.3, 1.1, C(c), { seg: 4 });
        }
      }
    },
    shelf(m, x, wallZ, rng, h = 26) {
      m.set({ mat: MAT.PLANKV, flags: 0, bone: 0 });
      const wood = C('#4a2e1a');
      m.box(x, h / 2, wallZ + 3, 7, h / 2, 3, wood);
      m.set({ mat: MAT.SOLID });
      const cols = ['#c8402c', '#e0c060', '#4a7aa8', '#6a9a4a', '#d8d0c0', '#8a5a2a'];
      for (let y = 3; y < h - 3; y += 6.5) {
        m.box(x, y, wallZ + 5.6, 6.4, 0.4, 0.5, shade(wood, 0.1));
        for (let bx = x - 5.2; bx < x + 5.5; bx += 2.6) { const hh = 2.5 + rng() * 2; m.box(bx, y + 0.4 + hh / 2, wallZ + 4.4, 1.0, hh / 2, 1.3, C(cols[Math.floor(rng() * cols.length)])); }
      }
    },
    bookcase(m, x, wallZ, rng) {
      m.set({ mat: MAT.PLANKV, flags: 0, bone: 0 });
      const wood = C('#4a2e1a'), h = 32;
      m.box(x, h / 2, wallZ + 3, 7, h / 2, 3, wood);
      m.set({ mat: MAT.SOLID });
      for (let y = 3; y < h - 4; y += 7) {
        m.box(x, y, wallZ + 5.6, 6.4, 0.4, 0.5, shade(wood, 0.1));
        for (let bx = x - 5.6; bx < x + 5.8; bx += 1.3 + rng() * 0.6) { const c = ['#7a2a2a', '#2a4a6a', '#5a4a2a', '#3a5a3a', '#6a5a4a', '#2a2a2a'][Math.floor(rng() * 6)], hh = 4 + rng() * 1.8; m.box(bx, y + 0.4 + hh / 2, wallZ + 4.6, 0.55, hh / 2, 1.5, C(c)); }
      }
    },
    piano(m, x, z) {
      m.set({ mat: MAT.SOLID, flags: 0, bone: 0 });
      const body = C('#2a1a12');
      m.box(x, 11, z - 3, 8, 11, 3.5, body, { top: C('#3e2a1c') });
      m.box(x, 10.3, z + 1.6, 8, 0.9, 2.2, body);
      m.box(x, 11.3, z + 1.4, 7.6, 0.15, 1.6, C('#f0ece0'));
      for (let k = -7; k < 7.5; k += 1.4) if (Math.round(k * 10) % 3 !== 0) m.box(x + k, 11.55, z + 1.0, 0.32, 0.18, 0.9, C('#1a1a1a'));
      m.box(x - 6.5, 1.2, z + 1, 1.2, 1.2, 1.6, body); m.box(x + 6.5, 1.2, z + 1, 1.2, 1.2, 1.6, body);
      m.cyl(x + 4, 22, z - 3, 0.9, 2.5, C('#e8d070'), { seg: 6 });
    },
    stove(m, x, z, pipeTop, cold, ash) {
      m.set({ mat: MAT.SOLID, flags: 0, bone: 0 });
      const iron = C(cold ? '#2a2826' : '#222226');
      for (const [a, b] of [[-3.5, -3.5], [3.5, -3.5], [-3.5, 3.5], [3.5, 3.5]]) m.box(x + a, 1.2, z + b, 0.6, 1.2, 0.6, iron);
      m.box(x, 7, z, 5, 4.6, 5, iron, { top: C(cold ? '#4a3a30' : '#3a3a40') });
      m.box(x, 11.9, z, 5.4, 0.4, 5.4, C(cold ? '#5a4232' : '#3a3a40'));
      // harabede soğuk soba: kapağı açık, içi kül; aranınca kül önüne dökülür
      if (cold) { m.box(x, 6.5, z + 5.05, 2.6, 1.8, 0.1, C('#0e0c0a')); if (ash) m.cyl(x + 0.5, 0, z + 8, 3.2, 0.35, C('#7a7670'), { seg: 9 }); }
      else { m.set({ mat: MAT.FIRE, flags: F.NOSHADOW }); m.box(x, 6.5, z + 5.05, 2.6, 1.8, 0.1, C('#e87020')); }
      m.set({ mat: MAT.SOLID, flags: 0 });
      m.cyl(x - 1, 12.2, z - 1, 1.5, pipeTop - 12.2, C('#2e2e32'), { seg: 8 });
      m.cyl(x + 2.3, 12.3, z + 1.5, 1.2, 2.2, C('#5a3a2a'), { seg: 6 });
    },
    fireplace(m, x, wallZ) {
      m.set({ mat: MAT.STONE, flags: 0, bone: 0 });
      const st = C('#7a7068');
      m.box(x, 11, wallZ + 3, 9, 11, 3, st);
      m.box(x, 22.5, wallZ + 3.5, 10, 0.8, 4, C('#5a3e26'));
      m.set({ mat: MAT.SOLID }); m.box(x, 6, wallZ + 6.05, 5, 5, 0.1, C('#120a06'));
      m.set({ mat: MAT.FIRE, flags: F.NOSHADOW }); m.cyl(x, 1, wallZ + 4.5, 2.6, 4.5, C('#f0a030'), { seg: 7, r2: 0.3 });
      m.set({ flags: 0 });
    },
    forge(m, x, z) {
      m.set({ mat: MAT.BRICK, flags: 0, bone: 0 });
      m.box(x, 5, z, 7, 5, 6, C('#6a3a2a'));
      m.set({ mat: MAT.FIRE, flags: F.NOSHADOW }); m.box(x, 10.2, z, 4, 0.4, 3.5, C('#f07020'));
      m.set({ mat: MAT.SOLID, flags: 0 }); m.cyl(x, 10, z - 2, 3.5, 22, C('#2e2e32'), { seg: 8, r2: 1.6 });
    },
    anvil(m, x, z) {
      m.set({ mat: MAT.SOLID, flags: 0, bone: 0 });
      m.cyl(x, 0, z, 3, 5, C('#5a3e26'), { seg: 8 });
      m.box(x, 6.2, z, 4.5, 1.2, 1.8, C('#3a3a40')); m.box(x + 5.2, 6.6, z, 1.6, 0.6, 1.0, C('#3a3a40'));
    },
    bed(m, x, z, len, blanket) {
      // yatak: başı kuzeyde, iki karo boyu (z boyunca)
      m.set({ mat: MAT.SOLID, flags: 0, bone: 0 });
      const fr = C('#5a3a22');
      for (const [a, b] of [[-5.5, -len / 2 + 1], [5.5, -len / 2 + 1], [-5.5, len / 2 - 1], [5.5, len / 2 - 1]]) m.box(x + a, 2.5, z + b, 0.6, 2.5, 0.6, fr);
      m.box(x, 4.6, z, 6, 0.6, len / 2, fr);
      m.box(x, 8, z - len / 2 + 0.6, 6, 4, 0.6, C('#3a2416'));
      m.set({ mat: MAT.CLOTH });
      m.box(x, 5.8, z, 5.4, 0.7, len / 2 - 0.5, C('#e8e4d8'));
      m.box(x, 6.9, z - len / 2 + 3.8, 3.8, 0.6, 2.6, C('#f8f4ec'));
      m.box(x, 6.7, z + len * 0.1, 5.6, 0.45, len * 0.36, C(blanket));
    },
    pew(m, x, z, L, R) {
      m.set({ mat: MAT.SOLID, flags: 0, bone: 0 });
      const w = C('#7a5434'), d = C('#5a3a22');
      m.box(x, 4.3, z, 8, 0.5, 2.8, w);
      m.box(x, 8.5, z + 2.6, 8, 3.6, 0.45, d);
      if (!L) m.box(x - 7.4, 4.4, z, 0.6, 4.4, 2.8, d);
      if (!R) m.box(x + 7.4, 4.4, z, 0.6, 4.4, 2.8, d);
    },
    altar(m, x, z) {
      m.set({ mat: MAT.SOLID, flags: 0, bone: 0 });
      m.box(x + 8, 5, z, 14, 5, 4.5, C('#6a4a2c'));
      m.set({ mat: MAT.CLOTH }); m.box(x + 8, 10.3, z, 14.2, 0.4, 4.7, C('#f0ece0')); m.box(x + 8, 7, z + 4.75, 4, 3, 0.1, C('#f0ece0'));
      m.set({ mat: MAT.SOLID }); m.box(x + 8, 14, z - 1, 0.5, 3.5, 0.5, C('#c8a040')); m.box(x + 8, 15.5, z - 1, 2, 0.5, 0.5, C('#c8a040'));
      m.set({ mat: MAT.EMIT }); for (const a of [-1, 17]) m.cyl(x + a, 10.7, z, 0.5, 3, C('#f8f0d8'), { seg: 5 });
      m.set({ mat: MAT.SOLID });
    },
    lectern(m, x, z) {
      m.set({ mat: MAT.SOLID, flags: 0, bone: 0 });
      m.box(x, 6, z, 1.2, 6, 1.2, C('#5a3a22')); m.box(x, 12.5, z, 3.5, 0.8, 2.8, C('#6a4a2c'));
      m.box(x, 13.5, z, 2.4, 0.2, 1.8, C('#f0e8d0'));
    },
    organ(m, x, wallZ) {
      m.set({ mat: MAT.SOLID, flags: 0, bone: 0 });
      m.box(x, 9, wallZ + 4, 8, 9, 3, C('#3a2416'));
      for (let k = -6; k <= 6; k += 2) m.cyl(x + k, 18, wallZ + 3, 0.7, 8 + (6 - Math.abs(k)) * 1.2, C('#c8b070'), { seg: 6 });
      m.box(x, 10.5, wallZ + 7.4, 6, 0.3, 1.2, C('#f0ece0'));
    },
    desk(m, x0, x1, z, rng, open, dead) {
      m.set({ mat: MAT.PLANKV, flags: 0, bone: 0 });
      const top = C('#6e4a2c'), front = C('#4a2e1a');
      m.box((x0 + x1) / 2, 5, z, (x1 - x0) / 2, 5, 4.5, front);
      m.set({ mat: MAT.SOLID });
      m.box((x0 + x1) / 2, 10.4, z, (x1 - x0) / 2 + 0.8, 0.5, 5.3, top, { top: shade(top, 0.1) });
      m.box(x0 + 5, 11, z, 2.6, 0.1, 3.0, C('#f0e8d0')); m.box(x0 + 10, 11, z - 1.5, 2.0, 0.1, 2.4, C('#e8dcc0'));
      m.cyl(x0 + 14, 10.9, z - 2, 0.7, 1.2, C('#1a1a1a'), { seg: 6 });
      // lamba: harabede sönük ve kırık camlı
      m.set({ mat: dead ? MAT.SOLID : MAT.EMIT }); m.cyl(x1 - 4, 10.9, z - 2, 1.0, 2.4, C(dead ? '#6a6a5a' : '#ffd890'), { seg: 6 }); m.set({ mat: MAT.SOLID });
      if (open) {
        // aranmış: iki çekmece dışarıda, kâğıtlar masada ve yerde dağınık
        for (const [cx, out] of [[x0 + 5, 3.2], [x1 - 6, 1.8]]) { m.box(cx, 7.4, z + 4.5 + out, 3.6, 1.2, out, shade(front, 0.1), { top: C('#1a120c') }); m.box(cx, 7.4, z + 4.6 + out * 2, 3.8, 1.3, 0.2, shade(front, -0.1)); }
        for (let k = 0; k < 3; k++) { m.push(M4.mul(M4.translate(x0 + 3 + k * 6 + rng() * 2, 0.35, z + 9 + rng() * 3), M4.rotY(rng() * 3))); m.box(0, 0, 0, 1.6, 0.06, 1.2, C('#e8dcc0')); m.pop(); }
      }
    },
    rack(m, x, wallZ) {
      m.set({ mat: MAT.SOLID, flags: 0, bone: 0 });
      const w = C('#4a2e1a');
      m.box(x, 22, wallZ + 1.2, 7.5, 1.0, 1.2, w); m.box(x, 6, wallZ + 1.2, 7.5, 1.0, 1.4, w);
      for (let k = -5; k <= 5; k += 3.4) { m.box(x + k, 14, wallZ + 2.2, 0.35, 8.5, 0.35, IRON); m.box(x + k, 7.5, wallZ + 2.4, 0.7, 3.5, 0.55, C('#6a4428')); }
    },
    /* Hücrenin parmaklığı: l, r, n, s dört yana uzunluk (0: o yanda yok); kapı karosunda yalnız kasa, kanat ayrı döner */
    cell(m, x, z, l, r, n, s, door) {
      m.set({ mat: MAT.SOLID, flags: 0, bone: 0 });
      const h = 26, P = C('#2b2c30'), rail = (x0, x1, z0, z1, y, t) => m.box((x0 + x1) / 2, y, (z0 + z1) / 2, Math.max(t, (x1 - x0) / 2), t, Math.max(t, (z1 - z0) / 2), IRON);
      if (door) { for (const k of [-7.6, 7.6]) m.box(x + k, h / 2 + 0.3, z, 0.75, h / 2 + 0.3, 0.75, P); rail(x - 8, x + 8, z, z, h - 0.4, 0.7); m.box(x, 0.25, z, 7, 0.25, 0.9, P); return; }
      for (const [a, c, X] of [[-l, r, 1], [-n, s, 0]]) {
        if (!(c - a)) continue;
        for (const [y, t] of [[h - 0.6, 0.6], [h * 0.55, 0.45], [1.2, 0.5]]) X ? rail(x + a, x + c, z, z, y, t) : rail(x, x, z + a, z + c, y, t);
        for (let k = Math.ceil((a + 1.2) / 2.8) * 2.8; k < c - 0.6; k += 2.8) m.cyl(X ? x + k : x, 0, X ? z : z + k, 0.42, h, IRON, { seg: 6 });
      }
      if ((l || r) && (n || s) || !(l && r) && !(n && s)) m.box(x, h / 2 + 0.3, z, 0.8, h / 2 + 0.3, 0.8, P);   // köşe direği
    },
    stall(m, x, z) {
      // ahır bölmesi: kuzey-güney uzanan yarım duvar ve direk
      m.set({ mat: MAT.PLANKV, flags: 0, bone: 0 });
      m.box(x, 6, z, 0.8, 6, 7.5, C('#6a4a2c'));
      m.set({ mat: MAT.SOLID }); m.box(x, 9, z - 7.5, 1.4, 9, 1.4, C('#5a3a1e'));
    },
    sofa(m, x, z, L, R, col = '#6a2a2a') {
      m.set({ mat: MAT.CLOTH, flags: 0, bone: 0 });
      const c = C(col);
      m.box(x, 3.2, z, 8, 2.2, 4.4, shade(c, -0.1));
      m.box(x, 5.8, z + 0.5, 8, 0.6, 3.6, c);
      m.box(x, 8.4, z - 3.6, 8, 3.4, 1.2, c);
      if (!L) m.box(x - 7.2, 6.2, z, 1.0, 2.6, 4.2, shade(c, -0.05));
      if (!R) m.box(x + 7.2, 6.2, z, 1.0, 2.6, 4.2, shade(c, -0.05));
    },
    armchair(m, x, z) {
      m.set({ mat: MAT.CLOTH, flags: 0, bone: 0 });
      const c = C('#5a3a5a');
      m.box(x, 3, z, 4.5, 2, 4.2, shade(c, -0.1)); m.box(x, 5.4, z + 0.6, 3.6, 0.6, 3.4, c); m.box(x, 8.6, z - 3.4, 4.5, 3.6, 1.0, c);
      for (const sd of [-1, 1]) m.box(x + sd * 4, 6, z, 0.9, 2.2, 4, shade(c, -0.05));
    },
    cabinet(m, x, wallZ, h = 18, col = '#5a3a22', open = false) {
      m.set({ mat: MAT.PLANKV, flags: 0, bone: 0 });
      const c = C(col);
      m.box(x, h / 2, wallZ + 3.5, 7, h / 2, 3.5, c, { top: shade(c, 0.12) });
      m.set({ mat: MAT.SOLID });
      if (open) {
        // aranmış: iki kanat sonuna dek açık, içi karanlık, rafta birkaç devrik şey
        m.box(x, h / 2, wallZ + 7.0, 6.2, h / 2 - 1, 0.15, C('#140e0a'));
        for (const sd of [-1, 1]) m.box(x + sd * 7.2, h / 2, wallZ + 7.0 + 3.1, 0.35, h / 2 - 1, 3.1, shade(c, 0.05));
        m.box(x, h * 0.45, wallZ + 6.2, 6.2, 0.35, 1, shade(c, -0.2));
        m.box(x - 2.5, h * 0.45 + 1, wallZ + 6.4, 1.2, 0.6, 0.8, C('#c8b890'));
        return;
      }
      m.box(x, h / 2, wallZ + 7.05, 0.15, h / 2 - 1, 0.1, shade(c, -0.35));
      m.box(x - 1.2, h * 0.55, wallZ + 7.15, 0.3, 0.6, 0.2, BRASS); m.box(x + 1.2, h * 0.55, wallZ + 7.15, 0.3, 0.6, 0.2, BRASS);
    },
    clock(m, x, wallZ) {
      m.set({ mat: MAT.SOLID, flags: 0, bone: 0 });
      const c = C('#4a2a18');
      m.box(x, 13, wallZ + 2.5, 2.6, 13, 2.2, c); m.cyl(x, 22, wallZ + 4.8, 1.8, 0.2, C('#f0ece0'), { seg: 10 });
      m.box(x, 10, wallZ + 4.75, 0.6, 3, 0.1, BRASS);
    },
    washstand(m, x, wallZ) {
      m.set({ mat: MAT.SOLID, flags: 0, bone: 0 });
      m.box(x, 5, wallZ + 3, 4.5, 5, 3, C('#6a4a2c'));
      m.cyl(x, 10, wallZ + 3, 2.8, 1.4, C('#e8e8e0'), { seg: 10, topCol: C('#7aa8c0') });
      m.box(x, 18, wallZ + 0.6, 3.2, 4, 0.3, C('#9fb0b6'));
    },
    tub(m, x, z) {
      m.set({ mat: MAT.SOLID, flags: 0, bone: 0 });
      // ayaklı emaye küvet: içi boş, kıvrık pirinç kenarlı, sıcak köpüklü suyla dolu; başında pirinç musluk
      const en = C('#dcd8cc'), wat = C('#6fa6b8'), K = 1.62;
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) m.box(x + sx * 5.6, 0.7, z + sz * 3, 0.7, 0.7, 0.7, BRASS);
      m.push(M4.mul(M4.translate(x, 0, z), M4.scale(K, 1, 1)));
      m.cyl(0, 1.1, 0, 4.3, 7, en, { seg: 18, r2: 5.5, top: false, bottom: true });
      m.cyl(0, 6.3, 0, 5.1, 1.8, shade(en, -0.16), { seg: 18, r2: 5.3, top: false });
      m.cyl(0, 6.2, 0, 5.15, 0.15, wat, { seg: 18, topCol: wat });
      m.pop();
      const rim = (i) => [x + Math.cos(i / 18 * Math.PI * 2) * 5.5 * K, 8.1, z + Math.sin(i / 18 * Math.PI * 2) * 5.5];
      for (let i = 0; i < 18; i++) m.tube(rim(i), rim(i + 1), 0.55, 0.55, shade(en, 0.1), { seg: 5, caps: false });
      for (const [fx, fz, r] of [[-3.6, -3, 1.3], [-1.4, -3.5, 1], [2.6, 3, 1.4], [4.4, 2.2, 1], [0.6, 3.6, 0.9], [5.4, -1.8, 1.1]]) m.ell(x + fx, 6.4, z + fz, r, 0.55, r * 0.8, C('#f2f4f2'), { nu: 7, nv: 4 });
      m.tube([x, 7.5, z - 5.7], [x, 11, z - 5.7], 0.4, 0.4, BRASS, { seg: 6 }); m.tube([x, 11, z - 5.7], [x, 10.3, z - 3.4], 0.4, 0.34, BRASS, { seg: 6 });
    },
    mannequin(m, x, z, rng) {
      m.set({ mat: MAT.SOLID, flags: 0, bone: 0 });
      m.cyl(x, 0, z, 2, 0.6, C('#3a2416'), { seg: 8 }); m.cyl(x, 0.6, z, 0.4, 10, C('#3a2416'), { seg: 5 });
      m.set({ mat: MAT.CLOTH }); m.ell(x, 15, z, 2.6, 5, 3.6, C(['#5a4a3a', '#2e3a4a', '#6a3a2a', '#7a6078'][Math.floor(rng() * 4)]), { nu: 10, nv: 7 });
      m.set({ mat: MAT.SOLID }); m.ell(x, 21, z, 1.2, 1.4, 1.2, C('#d8c8a8'), { nu: 8, nv: 5 });
    },
    display(m, x, z) {
      m.set({ mat: MAT.SOLID, flags: 0, bone: 0 });
      m.box(x, 4.5, z, 7, 4.5, 4, C('#4a2e1a'));
      m.set({ mat: MAT.GLASS }); m.box(x, 10.5, z, 6.6, 1.6, 3.6, C('#9fb0b6'));
      m.set({ mat: MAT.SOLID }); m.box(x - 2, 9.4, z, 1.6, 0.4, 1.2, BRASS); m.box(x + 2.5, 9.4, z + 1, 1.2, 0.4, 0.8, C('#c8ccd0'));
    },
    sacks(m, x, z, rng) {
      m.set({ mat: MAT.CLOTH, flags: 0, bone: 0 });
      for (let k = 0; k < 3; k++) m.ell(x - 4 + k * 4 + rng(), 3.2, z + (rng() - 0.5) * 4, 2.6, 3.4, 2.4, C(k % 2 ? '#b8a070' : '#c8b080'), { nu: 8, nv: 6 });
      m.ell(x - 2, 8, z, 2.4, 2.8, 2.2, C('#b8a070'), { nu: 8, nv: 6 });
    },
    workbench(m, x, z, butcher) {
      m.set({ mat: MAT.PLANKH, flags: 0, bone: 0 });
      m.box(x, 5, z, 8, 5, 4.5, C('#5a3a22'));
      m.box(x, 10.4, z, 8.2, 0.5, 4.8, C('#8a6440'));
      m.set({ mat: MAT.SOLID });
      m.box(x - 3, 11.2, z, 3, 0.3, 0.8, C('#9a9ea4')); m.box(x + 3, 11.4, z - 1, 0.4, 0.6, 2, C('#6a4428'));
      if (butcher) m.ell(x - 1, 11.6, z + 1, 2.6, 1, 1.8, C('#a8382a'), { nu: 8, nv: 4 });
    },
    scale(m, x, z) {
      m.set({ mat: MAT.SOLID, flags: 0, bone: 0 });
      m.box(x, 2, z, 4, 2, 3, C('#3a3a40')); m.box(x, 8, z - 2, 0.5, 6, 0.5, C('#3a3a40'));
      m.cyl(x, 4.2, z, 3, 0.4, BRASS, { seg: 10 }); m.cyl(x, 14, z - 2, 2.2, 0.3, C('#f0ece0'), { seg: 10 });
    },
    telegraph(m, x, z) {
      m.set({ mat: MAT.SOLID, flags: 0, bone: 0 });
      m.box(x, 5, z, 6, 5, 4, C('#5a3a22')); m.box(x, 10.6, z, 6.3, 0.5, 4.3, C('#6e4a2c'));
      m.box(x - 2, 11.6, z, 2, 0.6, 1.4, BRASS); m.box(x + 2.5, 12, z - 1, 1.5, 1, 1.5, C('#2e2e34'));
    },
    saddle(m, x, z) {
      m.set({ mat: MAT.SOLID, flags: 0, bone: 0 });
      m.box(x, 4.5, z, 6, 4.5, 1, C('#5a3a22'));
      m.ell(x, 10.5, z, 4.5, 2, 3.2, C('#6a4428'), { nu: 10, nv: 6 });
      m.cyl(x + 3.5, 11, z, 0.6, 2, C('#5a3820'), { seg: 6 });
    },
    oven(m, x, wallZ) {
      m.set({ mat: MAT.BRICK, flags: 0, bone: 0 });
      m.box(x, 9, wallZ + 4, 8, 9, 4, C('#8a4a30'));
      m.set({ mat: MAT.SOLID }); m.box(x, 7, wallZ + 8.05, 3.5, 2.5, 0.1, C('#1a0e08'));
      m.set({ mat: MAT.FIRE, flags: F.NOSHADOW }); m.box(x, 5.4, wallZ + 8.1, 2.6, 0.8, 0.1, C('#f07020'));
      m.set({ flags: 0 });
    },
    plant(m, x, z, rng) {
      m.set({ mat: MAT.SOLID, flags: 0, bone: 0 });
      m.cyl(x, 0, z, 3.0, 5.5, C('#8a5a3a'), { seg: 10, r2: 3.6, topCol: C('#3a2a1c') });
      m.set({ mat: MAT.FOLIAGE, flags: F.TWOSIDED, wind: 0 });
      for (let i = 0; i < 9; i++) {
        const a = i / 9 * Math.PI * 2 + rng() * 0.4, L = 6 + rng() * 3, tip = [x + Math.cos(a) * L * 0.75, 6 + L * 0.9, z + Math.sin(a) * L * 0.75];
        const w = [Math.cos(a + 1.57) * 1.4, 0, Math.sin(a + 1.57) * 1.4];
        m.tri([x - w[0], 5.6, z - w[2]], [x + w[0], 5.6, z + w[2]], tip, [Math.cos(a), 0.6, Math.sin(a)], null, null, C(i % 2 ? '#3a6a2a' : '#4e8034'));
      }
      m.set({ flags: 0 });
    },
    coatrack(m, x, z) {
      m.set({ mat: MAT.SOLID, flags: 0, bone: 0 });
      m.cyl(x, 0, z, 2.6, 0.5, C('#3a2416'), { seg: 8 });
      m.cyl(x, 0, z, 0.55, 26, C('#4a2e1a'), { seg: 6 });
      for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; m.tube([x, 23, z], [x + Math.cos(a) * 3, 25, z + Math.sin(a) * 3], 0.3, 0.3, C('#4a2e1a'), { seg: 4 }); }
      m.cyl(x + 2.6, 22.5, z, 2.4, 0.3, C('#3a2a1e'), { seg: 10 }); m.cyl(x + 2.6, 22.8, z, 1.5, 2, C('#3a2a1e'), { seg: 10 });
      m.set({ mat: MAT.CLOTH }); m.box(x - 1.6, 17, z, 1.3, 6, 2.6, C('#5a4a3a'));
    },
    bchair(m, x, z) {
      m.set({ mat: MAT.SOLID, flags: 0, bone: 0 });
      m.cyl(x, 0, z, 3, 0.6, C('#c0c4c8'), { seg: 10 }); m.cyl(x, 0.6, z, 0.8, 4.4, C('#c0c4c8'), { seg: 6 });
      m.set({ mat: MAT.CLOTH }); m.box(x, 6, z + 0.5, 4.2, 1.2, 3.8, C('#8a2020')); m.box(x, 10.5, z - 3.4, 4.2, 4.5, 0.9, C('#6a1818'));
      m.set({ mat: MAT.SOLID }); for (const sd of [-1, 1]) m.box(x + sd * 4.6, 8, z + 0.5, 0.4, 0.4, 3.4, C('#c0c4c8'));
    },
    vat(m, x, z) {
      // bakır mayşe kazanı: perçinli kuşaklı gövde, kubbe kapak, arka duvara giden boru, pirinç musluk
      m.set({ mat: MAT.SOLID, flags: 0, bone: 0 });
      const cu = C('#8a4a26'), hi = C('#c8783a');
      m.cyl(x, 0, z, 6.8, 9, (a) => Math.cos(a) < -0.45 ? hi : cu, { seg: 16, top: false });
      m.cyl(x, 4.4, z, 6.95, 0.7, C('#5a2e14'), { seg: 16, top: false });
      for (let k = 0; k < 8; k++) { const a = Math.PI * (0.15 + k * 0.1); m.box(x + Math.cos(a) * 7, 4.75, z + Math.sin(a) * 7, 0.3, 0.3, 0.3, C('#e0a060')); }
      m.ell(x, 9, z, 6.8, 3.4, 6.8, (p, n) => n[1] > 0.75 ? C('#c8803e') : C('#b0683a'), { nu: 16, nv: 5, ymin: 0 });
      m.tube([x, 11.8, z], [x, 20, z], 0.8, 0.8, C('#a8602e'), { seg: 6 });
      m.tube([x, 20, z], [x, 20, z - 9], 0.8, 0.8, C('#a8602e'), { seg: 6 });
      m.box(x + 7.3, 3, z + 2, 1.3, 0.45, 0.45, BRASS); m.box(x + 8.3, 2.2, z + 2, 0.35, 0.9, 0.35, BRASS);
    },
    bust(m, x, z) {
      // kaidede mermer büst: taban, sütun, sütun başı, omuzlar ve baş
      m.set({ mat: MAT.STONE, flags: 0, bone: 0 });
      const mb = C('#e4e0d8'), dk = C('#a8a49c');
      m.box(x, 0.8, z, 3.2, 0.8, 2.8, dk);
      m.box(x, 5.4, z, 2.4, 3.8, 2.2, mb);
      m.box(x, 9.5, z, 3, 0.4, 2.6, dk);
      m.ell(x, 11.2, z, 3.4, 1.6, 2.2, mb, { nu: 10, nv: 5, ymin: -0.2 });
      m.ell(x, 14.2, z, 1.9, 2.5, 2.0, mb, { nu: 10, nv: 6 });
      m.box(x, 16.2, z - 0.4, 1.5, 0.45, 1.5, dk);
    },
    roomDoor(m, x, z, open, back, plate) {
      // üst kattaki oda kapısı: duvar bandının boşluğunda kasa; kapalıyken kanat boşluğu kapatır, açıkken odaya doğru
      // açılmış durur. Otelde koridor yüzünde pirinç oda levhası. Kesitte bütün parçalar duvarlarla birlikte alçalır
      const zc = back ? z + 6 : z - 5, hd = back ? 2 : 3, H = 27;
      m.set({ mat: MAT.SOLID, flags: F.CUT, param: SIDE.any, bone: 0 });
      m.box(x - 7, H / 2, zc, 1, H / 2, hd + 0.3, C('#2a1a10'));
      m.box(x + 7, H / 2, zc, 1, H / 2, hd + 0.3, C('#2a1a10'));
      m.set({ mat: MAT.PLANKV });
      const dc = C('#7a5032');
      if (!open) m.box(x, H / 2, zc, 6, H / 2, 0.8, dc);
      else m.box(x - 5.2, H / 2, back ? zc - hd - 6 : zc + hd + 6, 0.6, H / 2, 6, dc);
      if (plate) { m.set({ mat: MAT.SOLID }); m.box(x, 4.2, back ? zc + hd + 0.2 : zc - hd - 0.2, 2.6, 1.6, 0.2, BRASS); }
      m.set({ flags: 0, param: 0 });
    },
    wardrobe(m, x, wallZ, open) { FURN.cabinet(m, x, wallZ, 28, '#4a2e1a', open); },
    dresser(m, x, wallZ, open, cracked) {
      const c = C('#6a4a2c');
      if (open) {
        // aranmış: üç çekmece farklı boylarda dışarı çekilmiş, biri yere düşmüş
        m.set({ mat: MAT.PLANKV, flags: 0, bone: 0 });
        m.box(x, 5.5, wallZ + 3.5, 7, 5.5, 3.5, c, { top: shade(c, 0.12) });
        m.set({ mat: MAT.SOLID });
        [[8.4, 3.2], [5.0, 1.6], [1.8, 0]].forEach(([y, out], k) => {
          m.box(x, y, wallZ + 7.0, 6.4, 1.3, 0.15, C('#120c08'));
          if (out) { m.box(x, y, wallZ + 6.2 + out, 6.2, 1.3, 1.2, shade(c, 0.08), { top: C('#1a120c') }); m.box(x, y, wallZ + 7.5 + out, 6.4, 1.4, 0.2, shade(c, -0.1)); }
          else { m.push(M4.mul(M4.translate(x + 2, 0.9, wallZ + 11), M4.rotY(0.4))); m.box(0, 0, 0, 6.2, 0.9, 1.4, shade(c, -0.05)); m.pop(); }
        });
      } else FURN.cabinet(m, x, wallZ, 11, '#6a4a2c');
      m.set({ mat: MAT.SOLID }); m.box(x, 18, wallZ + 0.7, 4, 5, 0.3, C(cracked ? '#5a6a70' : '#9fb0b6')); m.box(x, 18, wallZ + 0.5, 4.6, 5.6, 0.25, C('#4a2e1a'));
      if (cracked) { m.box(x - 0.6, 18.4, wallZ + 0.9, 0.15, 3.4, 0.05, C('#d8e0e2')); m.box(x + 0.8, 17.2, wallZ + 0.9, 2.2, 0.15, 0.05, C('#d8e0e2')); }
    },
    safe(m, x, wallZ, open) {
      m.set({ mat: MAT.SOLID, flags: 0, bone: 0 });
      m.box(x, 7, wallZ + 4, 6, 7, 4, C('#2e3238'));
      if (!open) { m.cyl(x, 8, wallZ + 8.1, 2.2, 0.3, C('#c8b060'), { seg: 10 }); return; }
      // aranmış: kapak yana açık, içi boş ve karanlık
      m.box(x, 7, wallZ + 8.05, 5, 6, 0.1, C('#0c0c0e'));
      m.box(x + 6.6, 7, wallZ + 8 + 4.2, 0.7, 6.4, 4.2, C('#353a42'));
      m.cyl(x + 7.4, 8, wallZ + 12, 1.6, 0.3, C('#c8b060'), { seg: 10 });
    },
    /* harabe: tavandan düşmüş kiriş, kırık tahtalar ve sıva parçalarından moloz yığını (karo merkezinde) */
    rubble(m, x, z, rng) {
      m.set({ mat: MAT.PLANKH, flags: 0, bone: 0 });
      const wc = ['#5a4028', '#6a4a30', '#4a3420', '#7a5a3a'];
      for (let k = 0; k < 7; k++) {
        const a = rng() * Math.PI, len = 5 + rng() * 6;
        m.push(M4.mul(M4.translate(x + (rng() - 0.5) * 7, 0.6 + k * 0.75, z + (rng() - 0.5) * 7), M4.mul(M4.rotY(a), M4.rotZ((rng() - 0.5) * 0.45))));
        m.box(0, 0, 0, len / 2, 0.45, 1.1, C(wc[k % 4]));
        m.pop();
      }
      // çatı kirişi: bir ucu yerde, öbürü yığının üstünde
      m.push(M4.mul(M4.translate(x + 1, 4.2, z - 1), M4.mul(M4.rotY(0.35 + rng() * 0.3), M4.rotZ(0.42))));
      m.box(0, 0, 0, 10.5, 1.5, 1.5, C('#3e2c1c'), { top: C('#4e3824') });
      m.pop();
      m.set({ mat: MAT.STONE });
      for (let k = 0; k < 6; k++) m.box(x + (rng() - 0.5) * 11, 0.55 + rng() * 0.4, z + (rng() - 0.5) * 10, 0.8 + rng() * 1.2, 0.55, 0.8 + rng(), C(['#8a7e6c', '#6e6458', '#a09480'][k % 3]));
    },
    /* mahzen kapağı (açık): demir halkalı kapak geriye yatık, döşemede karanlık delik, merdivenin uçları */
    trapdoor(m, x, z) {
      m.set({ mat: MAT.SOLID, flags: 0, bone: 0 });
      const fr = C('#2e2016');
      m.box(x, 0.45, z - 5.8, 6.4, 0.3, 0.6, fr); m.box(x, 0.45, z + 5.8, 6.4, 0.3, 0.6, fr);
      m.box(x - 5.8, 0.45, z, 0.6, 0.3, 5.8, fr); m.box(x + 5.8, 0.45, z, 0.6, 0.3, 5.8, fr);
      m.box(x, 0.43, z, 5.2, 0.04, 5.2, C('#030202'));
      for (const sd of [-1, 1]) m.box(x + sd * 2.6, 1.5, z + 4.4, 0.45, 1.2, 0.45, C('#5a4028'));
      m.box(x, 2.4, z + 4.4, 2.8, 0.3, 0.35, C('#5a4028'));
      m.set({ mat: MAT.PLANKH });
      m.push(M4.mul(M4.translate(x, 0.6, z - 6.2), M4.rotX(-1.35)));
      m.box(0, 0.5, 5.4, 5.6, 0.5, 5.4, C('#6a4c30'));
      m.set({ mat: MAT.SOLID }); m.box(0, 1.1, 7.6, 1.4, 0.15, 1.4, IRON);
      m.pop();
    },
    /* mahzenden yukarı merdiven: döşemeden kapağa (tavana) uzanır */
    ladder(m, x, z, top, cut = F.CUT) {
      m.set({ mat: MAT.SOLID, flags: cut, param: cut ? SIDE.any : 0, bone: 0 });
      const w = C('#6a4a2c');
      for (const sd of [-1, 1]) m.box(x + sd * 3.2, top / 2, z - 2, 0.55, top / 2, 0.55, w);
      for (let y = 3; y < top - 1; y += 3.6) m.box(x, y, z - 2, 3, 0.35, 0.4, shade(w, 0.1));
      m.set({ flags: 0, param: 0 });
    },
    /* sandık (asker sandığı, aile sandığı): kapağı kapalı ya da açık */
    footlocker(m, x, z, open) {
      m.set({ mat: MAT.PLANKH, flags: 0, bone: 0 });
      const c = C('#5a4028');
      m.box(x, 3, z, 6, 3, 4, c, { top: open ? C('#120c08') : shade(c, 0.1) });
      m.set({ mat: MAT.SOLID });
      m.box(x, 3, z + 4.05, 6.1, 0.4, 0.1, IRON); m.box(x, 3.6, z + 4.15, 0.8, 0.8, 0.1, BRASS);
      if (open) { m.set({ mat: MAT.PLANKH }); m.box(x, 7.2, z - 4.6, 6, 4, 0.5, shade(c, 0.06)); }
    },
    /* aranmış eşyanın önüne dökülenler: kâğıtlar, kırık şişe, toz */
    strewn(m, x, z, rng) {
      m.set({ mat: MAT.SOLID, flags: 0, bone: 0 });
      for (let k = 0; k < 4; k++) { m.push(M4.mul(M4.translate(x + (rng() - 0.5) * 10, 0.35, z + (rng() - 0.5) * 5), M4.rotY(rng() * 3))); m.box(0, 0, 0, 1.5, 0.06, 1.1, C(['#e8dcc0', '#d8c8a8', '#c8b890'][k % 3])); m.pop(); }
      if (rng() < 0.6) m.tube([x + 2, 0.7, z + 1], [x + 4.5, 0.7, z + 2], 0.65, 0.55, C('#3a5a2a'), { seg: 5 });
    },
    generic(m, x, z, col = '#6a4a2c', h = 8) { m.set({ mat: MAT.SOLID, flags: 0, bone: 0 }); m.box(x, h / 2, z, 6, h / 2, 5, C(col), { top: shade(C(col), 0.1) }); },
  };

  Object.assign(D3, { HUMAN_SK, LIVE_SK, HORSE_SK, horseShift: HX, skelPose, contactHands, buildHuman, humanSteps, POSE, CROUCH, legIK, armPose, reach, ropeAttach, buildRopeBind, loft, buildHorse, horseSteps, HPOSE, P3, FURN });
})();
