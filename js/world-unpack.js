'use strict';
/* ==========================================================
   FRONTIER'S END — harita dosyasını açma
   js/world.json 8 MB'tır: çözülmesi, içindeki sıkıştırılmış katmanların açılması ve harita kimliğinin hesabı telefonda bir
   saniyeye yakın sürer. Bu iş ayrı bir iş parçacığında (Worker) yapılır, menü ve yükleme ekranı takılmaz. Aynı dosya iki yerde
   çalışır: sayfada (WorldUnpack.open) ve iş parçacığının kendisinde. İş parçacığı açılamazsa (masaüstü sürümünde dosyadan
   açılan sayfa) js/fixed-world.js aynı işlevlerle kendisi açar.

   İş parçacığı sırayla parça verir; sayfa hazır oldukça sıradakini ister:
     head    dosyanın katmanlar dışındaki alanları ve harita kimliği
     grid    bir katman (bellek kopyalanmadan el değiştirir)
     rows    kayıt tablosunun bir bölümü
   ========================================================== */
const WorldUnpack = (() => {
  const GRIDS = ['tile', 'obj', 'flags', 'bid', 'heat', 'elev', 'bcell'], ROWS = 1500, LIMIT = 96 * 1024 * 1024;
  const valid = (ok) => { if (!ok) throw Error('Geçersiz dünya verisi'); };
  /* base64 + gzip. target: çıktı tam bu boydadır; yoksa JSON olarak döner */
  async function inflate(src, limit, target) {
    valid(typeof src === 'string' && src.length <= 32 * 1024 * 1024);
    let bytes;
    if (Uint8Array.fromBase64) bytes = Uint8Array.fromBase64(src);
    else { const s = atob(src), n = s.length; bytes = new Uint8Array(n); for (let i = 0; i < n; i++) bytes[i] = s.charCodeAt(i); }
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
    const decoder = new TextDecoder('utf-8', { fatal: true });
    let off = 0, text = '';
    try {
      for (;;) {
        const { value, done } = await stream.read();
        if (done) break;
        valid(off + value.length <= limit);
        if (target) target.set(value, off);
        else text += decoder.decode(value, { stream: true });
        off += value.length;
      }
    } finally { await stream.cancel().catch(() => {}); }
    if (target) valid(off === limit);
    else return JSON.parse(text + decoder.decode());
  }
  /* Harita kimliği: içerikten çıkar, dosyanın yazılışından bağımsızdır. Başka haritanın kaydı bu haritaya taşınır (js/savekeep.js SaveMove).
     İki karışım birlikte yürür; araya girilebilsin diye üreteçtir, sonuç out[0]'da */
  function* tag(p, out) {
    const text = JSON.stringify([p.layers, p.discoveries, p.wideRivers, p.seed, ...(p.spans?.length ? [p.spans] : [])]);
    let a = 2166136261, b = 5381;
    for (let i = 0; i < text.length;) { const e = Math.min(text.length, i + 300000); for (; i < e; i++) { const c = text.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = Math.imul(b, 33) ^ c; } yield; }
    out[0] = 'world4-' + (a >>> 0).toString(36) + '-' + (b >>> 0).toString(36);
  }

  /* ---- sayfa tarafı ---- */
  /* buf: dosyanın ham baytları, len: katmanların bayt boyu. Açılamazsa null döner (buf elde kalır).
     Dönen next(tür) sıradaki parçayı verir */
  async function open(buf, len) {
    if (typeof Worker === 'undefined' || !/^http/.test(location.protocol)) return null;
    let w; try { w = new Worker('js/world-unpack.js'); } catch (e) { return null; }
    let ok, no; const wait = () => new Promise((a, b) => { ok = a; no = b; });
    w.onmessage = (e) => (e.data.error ? no(Error(e.data.error)) : ok(e.data)); w.onerror = (e) => { if (e.preventDefault) e.preventDefault(); no(Error('harita iş parçacığı')); };
    const up = wait(), late = setTimeout(() => no(Error('harita iş parçacığı')), 5000);
    try { await up; } catch (e) { w.terminate(); return null; } finally { clearTimeout(late); }
    let first = true;
    return {
      async next(kind) { const p = wait(); if (first) { first = false; w.postMessage({ buf, len }, [buf]); } else w.postMessage(0); const m = await p; valid(m.kind === kind); return m; },
      close() { w.terminate(); },
    };
  }

  /* ---- iş parçacığı ---- */
  function serve(self) {
    const out = []; let ask = null, src = null;   // hazır parçalar, bekleyen istek
    const give = () => { if (ask && out.length) { ask = null; const m = out.shift(); self.postMessage(m, m.buf ? [m.buf] : []); } };
    const put = (m) => { out.push(m); give(); };
    async function work({ buf, len }) {
      let p = JSON.parse(new TextDecoder().decode(buf)); buf = null;
      const L = p && p.layers, r = []; if (L && p.version === 4) for (const s of tag(p, r)) void s;
      const { layers, runs, ...head } = p || {}; void layers; void runs; head.layers = !!L; put({ kind: 'head', p: head, id: r[0] }); p = null;
      if (!r[0]) return;
      for (const k of GRIDS) { const b = new Uint8Array(len[k]); await inflate(L[k], b.length, b); L[k] = null; put({ kind: 'grid', k, buf: b.buffer }); }
      const T = await inflate(L.records, LIMIT); valid(Array.isArray(T) && T.length < 2000000);
      for (let i = 0; i < T.length || !i; i += ROWS) put({ kind: 'rows', rows: T.slice(i, i + ROWS), n: T.length });
    }
    self.onmessage = (e) => { ask = true; if (!src && e.data) { src = true; work(e.data).catch(x => put({ error: String(x && x.message || x) })); } else give(); };
    self.postMessage({ kind: 'ready' });
  }
  if (typeof document === 'undefined') serve(self);
  return { GRIDS, LIMIT, inflate, tag, open };
})();
