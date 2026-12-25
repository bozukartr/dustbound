/* Hikâye filmi: ses kaydedici. Ses motorunun çıkışını örnek örnek inpage.js'e yollar (AudioWorklet; yalnız çekim aracı yükler). */
registerProcessor('sf-rec', class extends AudioWorkletProcessor {
  process(i) { const a = i[0]; this.port.postMessage([currentFrame, a[0] ? a[0].slice() : null, a[1] ? a[1].slice() : null]); return true; }
});
