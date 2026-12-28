'use strict';
/* ==========================================================
   FRONTIER'S END — kırda gecelemek (G nesnesine eklenir)
   Kamp tuşu, çantandakine göre:
     uyku tulumu + kibrit/çakmak   çadır ve ateş (ateş kendiliğinden yakılır)
     yalnız kibrit/çakmak          çadırsız kamp: ateş ve oturak
     yalnız uyku tulumu            çadır; ateşi kibrit ya da çakmak bulununca yakılır
     ikisi de yok                  yalnız uyku: olduğun yere kıvrılırsın
   Kibritten bir çöp gider (yağmurda ve rüzgârda iki). Çadır ateşi yağmurdan korur; açıkta sağanakta ateş tutmaz, yanıyorsa
   söner. Başında durulmayan çadırsız ateş kendiliğinden geçer; çadırlı kamp yerinde kalır (js/systems.js ownCampTick).
   ========================================================== */

const CAMPING = {
  REST: { camp: [12.5, 100], fire: [9, 75], ground: [7, 50] },   // uykunun saatte dolması ve en çok nereye kadar dolduğu
  NIGHT: { camp: 0.1, fire: 0.12, ground: 0.18 },                // gece uykudan bir sesle uyanma olasılığı
  DIE: 720,        // başında durulmayan çadırsız ateşin ömrü (oyun dakikası)
  DOUSE: 45,       // sağanak bu kadar sürünce açıktaki ateşi söndürür (oyun dakikası)
  RAIN: [0.3, 0.8],   // kibrit ve çakmak bundan sert yağmurda açıkta tutmaz
};

const CampingSystems = {
  /* Ateşi yanan kendi kampın (ısı, ışık, pişirme buna bakar) */
  campLit() { const C = this.camp; return C && !C.remove && C.lit !== false ? C : null; },
  /* Kamp tuşunun o anki işi (dokunmatik düğmesi ve oyun kolu menüsü) */
  campWord() { const P = this.player, C = this.camp; if (C && !C.hideout && !C.remove && dist(C.x, C.y, P.x, P.y) < CAMP_OWN.near) return Tr('Kamp'); return P.has('bedroll') ? Tr('Kamp Kur') : this.fireSrc() ? Tr('Ateş Yak') : Tr('Uyu'); },
  /* Kamp ateşini yak: bir çöp gider; shelter: çadırın altında, yağmur engellemez */
  campStrike(shelter) {
    const P = this.player, tool = this.fireSrc(), rain = this.localWeather(P.x, P.y).rain, w = FX.wind || { x: 0, y: 0 }; if (!tool) return false;
    if (!shelter && rain > CAMPING.RAIN[tool === 'matches' ? 0 : 1]) { UI.feed(tool === 'matches' ? Tr('Kibrit ıslandı, yanmadı.') : Tr('Bu yağmurda çakmak da tutmuyor.'), 'warn'); return false; }
    if (tool === 'matches') { this.matchUse(rain > CAMPING.RAIN[0] || Math.hypot(w.x, w.y) > 1.1 ? 2 : 1); Audio_.play('cloth', { vol: 0.7, rate: 2.3 }); } else Audio_.play('gun_dry', { vol: 0.5, rate: 1.7 });
    this.blzFlare(P.x, P.y, 0.5); return true;
  },
  /* sönük kampın ateşini sonradan yak */
  campLight() { const C = this.camp; if (!C || C.lit !== false || !this.campStrike(C.tent !== false)) return false; C.lit = true; C.wetAt = 0; C.seen = this.clock; return true; },
  /* tulum sonradan alındıysa ateşin yanına çadır */
  campTent() { const C = this.camp; if (!C || C.tent !== false || !this.player.has('bedroll')) return false; C.tent = true; Audio_.play('cloth', { vol: 1.2, rate: 0.85 }); return true; },
  campFireActs(C) { const tool = C.lit === false && this.fireSrc(); return tool ? [{ n: Tr('Ateşi Yak'), hold: tool === 'lighter' ? 1.05 : 1.35, kneel: 'lightlow', check: () => C.lit === false, fn: () => this.campLight() }] : []; },
  /* Çadırsız ateş: sağanakta söner, başında durulmayınca geçer. Kaldırıldıysa true */
  campFireTick(C) {
    if (C.tent !== false) return false; const P = this.player, d = dist(C.x, C.y, P.x, P.y);
    if (d < CAMP_OWN.see) {
      if (C.lit !== false && this.localWeather(C.x, C.y).rain > CAMPING.RAIN[1]) { if (!C.wetAt) C.wetAt = this.clock; else if (this.clock - C.wetAt > CAMPING.DOUSE) { C.lit = false; C.wetAt = 0; if (d < 200) UI.feed(Tr('Yağmur ateşi söndürdü.')); } } else C.wetAt = 0;
      return false;
    }
    if (this.clock - (C.seen || 0) < CAMPING.DIE) return false; this.campOut(C); return true;
  },
  /* kamp kalkar; yanan ateşin külü günlerce yerinde kalır (js/remains.js) */
  campOut(C) { C.remove = true; this.ents = this.ents.filter(e => e !== C); if (this.camp === C) this.camp = null; if (C.lit !== false) this.remMarkAt('ash', C.x, C.y, 6); },
  /* Kırda durulacak yer mi: neden olmadığı ya da '' */
  campNo() {
    const P = this.player; if (this.law.level > 0) return Tr('Aranırken kamp kuramazsın.');
    for (const e of this.ents) if (!e.dead && ((e.kind === 'npc' && e.hostile && !e.bound) || (e.kind === 'animal' && e.state === 'attack')) && dist2(e.x, e.y, P.x, P.y) < 400 * 400) return Tr('Yakında tehlike var!');
    return '';
  },
  /* Yere kıvrıl: tulumun da ateş yakacak bir şeyin de yokken. Harabenin içi olur, kasaba ve rayın dibi olmaz */
  groundSleep() {
    const P = this.player, W = this.world, b = this.insideB, no = P.riding ? Tr('Önce atından in.') : b && b.type !== 'ruin' ? Tr('Burada yatamazsın.') : !b && W.townAt(P.x, P.y, 30) ? Tr('Kasabada yere yatılmaz. Otelde oda tut.')
      : this.law.level > 0 ? Tr('Aranırken uyuyamazsın!') : W.railNear(P.x, P.y, CAMP_OWN.rail / 2) ? Tr('Rayların dibinde uyunmaz.') : W.waterDepth(P.x, P.y) > 0 ? Tr('Burası uyumak için uygun değil.') : this.campNo();
    if (no) { UI.feed(no, 'warn'); return false; }
    UI.openSleep('ground'); return true;
  },
};
