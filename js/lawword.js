'use strict';
/* ==========================================================
   FRONTIER'S END — kanun bir suçu nasıl duyar, ödül nasıl birikir (G nesnesine eklenir)
   Suçu yalnız oradaki kanun adamı gördüyse kanunun haberi yoktur: peşine o düşer, takviye gelmez, ödül yazılmaz.
   Haber şöyle yayılır: kasabada ya da başka bir kanun adamının yakınında birkaç saniyede (silah sesi, bağırış); ıssızda
   seni gözden kaçırıp uzaklaşınca ya da dakikaya yakın sağ kalınca. Yayılmadan ölür, bağlanır ya da bayılırsa kimse
   bilmez; başka gören varsa o koşar. Bağlı bırakılan kurtulunca anlatır. Ceset sonradan bulunabilir (js/carry.js).
   Haber yayılınca atlılar en yakın şerifli kasabadan yola çıkar: uzaksan geç gelirler.
   Ödül: ilk suçta tam, dosya kabardıkça her yeni suç daha az ekler; üst sınırı vardır.
   ========================================================== */
const LAWW = {
  TOWN: 5, HEAR: 4, EAR: 650, FAR: 420, LOST: 10, MAX: 55,   // haberin yayılma süreleri (sn), duyma ve gözden kaybetme uzaklığı (px)
  SPEED: 110, ETA: [6, 75], WANT: [0, 2, 3, 5, 6, 8],        // atlıların hızı (px/sn), en erken ve en geç varış (sn), yıldıza göre takviye
  SOFT: 90, CAP: 250, CHASE: 12, OLD: 0.55,                  // ödülün yumuşaması ve üst sınırı ($), kovalamacada öldürülen kanun adamı, eski kayıtların çarpanı
};

const LawWordSystems = {
  /* dosyaya yeni suç: { eklenen } ; cur: o anki ödül */
  lawSoft(b, cur) { const v = Math.min(b * LAWW.SOFT / (LAWW.SOFT + Math.max(0, cur)), Math.max(0, LAWW.CAP - cur)); return v >= 5 ? Math.round(v) : Math.round(v * 4) / 4; },
  /* ödülü yazar; döner: gerçekte eklenen */
  lawAdd(type, b, masked) {
    const L = this.law, k = masked ? 'maskBounty' : 'bounty', v = this.lawSoft(b, L[k] || 0); L[k] = Math.round(((L[k] || 0) + v) * 100) / 100; this.recAdd(type, v, masked); return v;
  },
  /* eski kayıt: ödüller yeni ölçüye bir kez indirilir */
  lawMigrate() {
    const L = this.law; if (L.v2) return; L.v2 = 1; const f = (b) => Math.round(Math.min(LAWW.CAP, (+b || 0) * LAWW.OLD) * 4) / 4;
    if (L.bounty > 0) { L.bounty = Math.max(1, f(L.bounty)); for (const r of L.rec || []) if (r && r.b > 0) r.b = f(r.b); }
  },
  /* atlıların en yakın şerifli kasabadan varış süresi (sn) */
  lawETA() {
    const L = this.law, t = this.nearestTown(L.lastX, L.lastY, (q) => q.buildings.some(b => b.type === 'sheriff')) || this.nearestTown(L.lastX, L.lastY);
    const d = t ? Math.max(0, dist(t.cx, t.cy, L.lastX, L.lastY) - Math.max(t.w, t.h) * TS / 2) : 6000; return clamp(5 + d / LAWW.SPEED, LAWW.ETA[0], LAWW.ETA[1]);
  },

  /* ---------------- haber henüz yayılmadı ---------------- */
  /* r: suç; ws: görenler. Kanun adamları peşine düşer, ötekiler kaçışır */
  lawLocal(r, ws) {
    const L = this.law, P = this.player, first = !this.lawLoc, Q = this.lawLoc || (this.lawLoc = { t: 0, end: 0, ws: new Set(), civ: new Set(), L: [] });
    Q.L.push(r); for (const w of ws) (w.isLaw ? Q.ws : Q.civ).add(w);
    if (/murder|Law/.test(r.type)) L.resist = true; if (first) L.masked = !!r.masked; else if (!r.masked) L.masked = false;
    L.level = Math.max(L.level, Math.min(2, r.lvl)); L.lastX = P.x; L.lastY = P.y; L.unseen = 0; L.spawnT = 1e9;
    for (const w of Q.ws) if (!w.dead) w.hostile = true;
    for (const e of this.ents) if (e.kind === 'npc' && !e.isLaw && !e.dead && !e.bound && !e.hostile && e.role !== 'bandit' && e.state !== 'report' && dist2(e.x, e.y, r.x, r.y) < 300 * 300) { e.state = 'flee'; e.t = 10; }
    if (first) { UI.feed(Tr('Kanun adamı seni gördü. Haber henüz yayılmadı.'), 'law'); this.hintOnce('lawword', Tr('Haber yayılmadan kimse kalmazsa kanun duymaz. Kasabada hemen duyulur.'), 8); }
  },
  lawAble(e) { return !e.dead && !e.remove && !e.bound && e.state !== 'downed' && e.state !== 'tied'; },
  lawWord(dt) {
    const Q = this.lawLoc, L = this.law, P = this.player; Q.t += dt;
    for (const e of this.ents) if (e.kind === 'npc' && e.isLaw && e.hostile && !e.dead) Q.ws.add(e);
    const A = [...Q.ws].filter(e => this.lawAble(e)); if (!A.length) { if ((Q.end += dt) > 0.5) this.lawSilent(); return; } Q.end = 0;
    if (Q.t > LAWW.TOWN && this.world.townAt(P.x, P.y, 200)) return this.lawOut();
    if (Q.t > LAWW.HEAR && this.ents.some(e => e.kind === 'npc' && e.isLaw && !Q.ws.has(e) && this.lawAble(e) && !this.floorHid(e) && A.some(a => dist2(a.x, a.y, e.x, e.y) < LAWW.EAR * LAWW.EAR))) return this.lawOut();
    if (Q.t > LAWW.MAX || L.unseen > LAWW.LOST && A.every(a => dist2(a.x, a.y, P.x, P.y) > LAWW.FAR * LAWW.FAR)) this.lawOut();
  },
  /* biriken suçlar tek dosyada: en ağırının adıyla */
  lawMerge(Q) {
    const g = Q.L.reduce((a, b) => (CRIME_CLS[b.type] || 0) >= (CRIME_CLS[a.type] || 0) ? b : a);
    return Object.assign({}, g, { parts: Q.L.map(q => ({ t: q.type, b: q.bounty })), bounty: Q.L.reduce((a, q) => a + q.bounty, 0), lvl: Math.max(...Q.L.map(q => q.lvl)), masked: Q.L.every(q => q.masked), vics: Q.L.map(q => q.victim).filter(Boolean), t: 0, ws: [] });
  },
  /* haber yayıldı: ödül yazılır, kovalamaca büyür, atlılar yola çıkar */
  lawOut(quiet) {
    const Q = this.lawLoc; if (!Q) return; this.lawLoc = null; if (!Q.L.length) return; this.applyCrime(this.lawMerge(Q), true); if (!quiet) UI.feed(Tr('Haber kanuna ulaştı.'), 'law');
  },
  /* kanun adamlarından anlatacak kimse kalmadı */
  lawSilent() {
    const Q = this.lawLoc, L = this.law; if (!Q) return; this.lawLoc = null; const r = Q.L.length ? this.lawMerge(Q) : null;
    L.level = 0; L.masked = false; L.resist = false; L.arrestT = 0; L.warned = false; L.fleeWarn = false; L.fleeT = 0; L.spawnT = 0; this.truce = null;
    for (const e of Q.ws) if (!e.dead && !e.remove && r) e.lawMem = r;   // bağlı ya da baygın: kurtulunca anlatır
    const C = [...Q.civ].filter(e => this.lawAble(e) && !e.silenced && e.state !== 'surrender'); if (r && C.length) { this.witnessRun(r, C); return; }
    UI.feed(Tr('Gören kalmadı. Kanunun haberi yok.'), 'ok'); Audio_.ui('ok');
  },
  /* bağlı ya da baygın bırakılan kanun adamı kendine geldi (js/entities.js recover) */
  lawFreed(e) { const r = e.lawMem; e.lawMem = null; if (!r || e.dead) return; r.x = e.x; r.y = e.y; this.applyCrime(r, false); UI.feed(Tr`${e.name} kurtuldu ve olanları anlattı.`, 'law'); },
};
