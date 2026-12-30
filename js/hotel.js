'use strict';
/* ==========================================================
   FRONTIER'S END — otel: iki kat ve oda kiralama (G nesnesine eklenir)
   (iki kat altyapısı malikane ve kulüpte de kullanılır: merdiven, kat değişimi, üst kat odaları)
   - Zemin kat lobidir: girişin karşısında ortada resepsiyon, sol arka köşede üst kata, sağ arka
     köşede bodruma merdiven, önde oturma köşeleri. Merdivenden yürüyerek çıkılır ve inilir.
   - Bodrumda dört banyo odası vardır (HOTEL_DOWN). Resepsiyondan banyo tutulur (rentBath), aşağıda
     kapısı açılan odadaki küvette yıkanılır (bathStart): kişi sıcak suya girer, kalkınca temizdir.
   - Oyunda ilk kez oda ya da banyo tutulunca doğru merdiven parlar (stairGlow); o kata varınca söner,
     bir daha yanmaz.
   - Üst katta dört oda vardır. Bazıları o gece başka konuklarla doludur; boş odalar da
     kilitlidir, yalnızca resepsiyondan kiralanan odanın kapısı açılır. Otel oyuncunun
     işletmesiyse oda ücretsizdir. Uyumak için üst kata çıkılır, odadaki yatakta uyunur.
   - Merdiven lobi korkuluğu boyunca kuzeye yükselen tek kollu bir merdivendir: tepesindeki sahanlıktan yan duvar
     boyunca uzanan balkon üst katın koridoruna iner (düzeni js/world.js STAIR). Kolun ortası geçilince kat kararmadan
     değişir; binanın iç mekânı o katınkiyle değişir (World.setFloor). Üst kattayken alt kattaki kişiler görünmez ve
     beklemede kalır (floorHid). 3B'de üst kat yukarıda çizilir, oyuncu döşemenin yüksekliğindedir (floorZ).
   ========================================================== */
const HotelSystems = {
  /* Bu otelde geçerli kiralık odan varsa oda sırası (0-3), yoksa -1 */
  hotelRoom(b) { const R = this.hotelRent; return R && b && R.b === b.id && this.clock < R.until ? R.room : -1; },
  /* O gece dolu odalar otele ve güne bağlıdır (her oyunda aynı): 1-3 oda dolu, en az biri hep boş; senin odan dolu sayılmaz */
  hotelOccupied(b, k) {
    if (k === this.hotelRoom(b)) return false;
    const n = 1 + Math.floor(hash2(b.id, this.day, 431) * 3);
    const order = [0, 1, 2, 3].sort((a, c) => hash2(b.id * 4 + a, this.day, 433) - hash2(b.id * 4 + c, this.day, 433));
    return order.indexOf(k) < n;
  },
  hotelFree(b) { return [0, 1, 2, 3].filter(k => !this.hotelOccupied(b, k)); },
  /* Üst kattaki bir karo hangi odanın kapısı ya da yatağı: oda sırası, yoksa -1 */
  hotelRoomAt(b, i, part) {
    const lx = (i % WW) - b.x, ly = Math.floor(i / WW) - b.y;
    return HOTEL_UP.rooms.findIndex(R => R[part][0] === lx && R[part][1] === ly);
  },
  /* Oyuncu üst kattaki k odasının içinde mi (yatak duvarın öbür yanından kullanılmasın) */
  hotelInRoom(b, k) {
    const R = (planNow(b) || HOTEL_UP).rooms[k], P = this.player;
    if (!R || !b.floor) return false;
    const lx = Math.floor(P.x / TS) - b.x, ly = Math.floor(P.y / TS) - b.y, A = R.area;
    return lx >= A[0] && lx <= A[2] && ly >= A[1] && ly <= A[3];
  },
  /* Resepsiyondan oda kirala: ödeme (kendi otelinde ya da hikâyede ücretsiz), boş bir oda; kapısı yalnızca sana açılır.
     Kira bir gün sürer. */
  rentRoom(b, free) {
    if (!isHotel2(b)) return false;
    const has = this.hotelRoom(b);
    if (has >= 0) { UI.feed(Tr`🔑 ${has + 1} numaralı oda zaten senin. Üst katta.`); return true; }
    const own = !!this.bizOf(b), cost = own || free ? 0 : SVC.room * this.priceMul(true);
    const fr = this.hotelFree(b);
    if (!fr.length) { UI.feed(Tr('Bu gece bütün odalar dolu.'), 'warn'); return false; }
    if (cost && !this.taleCover(cost) && !this.spend(cost)) return false;
    const k = fr[0];
    this.hotelRent = { b: b.id, room: k, until: this.clock + 24 * 60 };
    if (cost) Audio_.ui('cash');
    UI.feed(own ? Tr`🔑 Kendi otelin: ${k + 1} numaralı oda senin, ücret yok.` : free ? Tr`🔑 ${k + 1} numaralı oda senin.` : Tr`🔑 ${k + 1} numaralı oda senin (${fmtMoney(cost)}).`);
    this.hintOnce('hotel', Tr('Odan üst katta, merdiven solda.'), 8);
    this.stairShow(b, 'room');
    this.qEvent('rent', b);
    return true;
  },
  /* ---------------- bodrum: banyolar ---------------- */
  /* Tuttuğun banyonun sırası (0-3), yoksa -1. Kira bir yıkanmalıktır, en çok üç saat bekler */
  bathRoom(b) { const R = this.bathRent; return R && b && R.b === b.id && this.clock < R.until ? R.room : -1; },
  /* Resepsiyondan banyo tut: su ısıtılır, aşağıda bir banyonun kapısı sana açılır. Kendi otelinde ücretsiz */
  rentBath(b) {
    if (!downPlan(b)) return false;
    const has = this.bathRoom(b);
    if (has >= 0) { UI.feed(Tr`🛁 ${has + 1} numaralı banyo hazır. Merdiven sağda.`); this.stairShow(b, 'bath'); return true; }
    const own = !!this.bizOf(b), mine = own && this.ownSvc(b, ['tub']); if (mine && mine.ok) mine.pay();   // kendi otelin: sabun ve kömür depodan
    if (!own && !this.spend(SVC.bath)) return false;
    const k = Math.floor(hash2(b.id, this.day * 24 + Math.floor(this.hour), 77) * 4) % 4;
    this.bathRent = { b: b.id, room: k, until: this.clock + 180 };
    if (!own) Audio_.ui('cash');
    UI.feed(Tr`🛁 ${k + 1} numaralı banyoda suyun ısındı. Merdiven sağda.`);
    this.stairShow(b, 'bath');
    return true;
  },
  /* Yön gösterme, oyunda bir kez: ilk oda için soldaki, ilk banyo için sağdaki merdiven parlar */
  stairShow(b, k) {
    const H = this.hints, key = 'stair_' + k;
    if (H[key] || b.floor) return;
    H[key] = 1; this.stairGlow = { b: b.id, left: k === 'room', to: k === 'room' ? 1 : -1 };
  },
  stairGlowTick() {
    const Q = this.stairGlow, b = Q && this.world.buildings[Q.b];
    if (Q && (!b || (b.floor | 0) === Q.to || this.insideB !== b)) { if (b && this.insideB !== b && dist2(b.door.x, b.door.y, this.player.x, this.player.y) < 300 * 300) return; this.stairGlow = null; }
  },
  /* Küvete gir: sıcak suda oturur, birkaç saniyede temizlenir. Yürümek (ya da saldırı) yarıda keser */
  bathStart(b, i) {
    const P = this.player;
    if (this.bath || P.sitAt || P.carry) return false;
    // küvetin boyuna oturulur: sırt duvar yanındaki uca, ayaklar odaya doğru
    const ang = (i % WW) - b.x < b.w / 2 ? 0 : Math.PI, x = (i % WW) * TS + 8 - Math.cos(ang) * 4.2, y = Math.floor(i / WW) * TS + 8;
    this.bath = { bath: true, b, x, y, t: 0, dur: 7.5, x0: P.x, y0: P.y, c0: P.clean, gone: false };
    P.vx = P.vy = P.mv = 0; P.aiming = P.crouch = false; P.x = x; P.y = y; P.ang = ang;
    P.sitAt = { x, y, ang, ev: this.bath };
    Audio_.play('splash', { x, y, vol: 0.5, rate: 1.2 }) || Audio_.ui('pick');
    UI.curInteract = null; UI._scanT = 0.4;
    return true;
  },
  bathTick(dt) {
    const B = this.bath, P = this.player;
    if (!B) return;
    if (P.sitAt?.ev !== B) { this.bathEnd(false); return; }
    const t0 = B.t; B.t += dt;
    if (Math.random() < dt * 9) this.parts.add('steam', B.x + rnd(-7, 7), B.y + rnd(-4, 4), rnd(-3, 3), -7, 1.8, 2.2);
    if (Math.floor(t0 / 1.7) !== Math.floor(B.t / 1.7)) Audio_.play('splash', { x: B.x, y: B.y, vol: 0.22, rate: 1.3 + Math.random() * 0.4 });
    P.clean = Math.max(P.clean, lerp(B.c0, 100, clamp(B.t / B.dur, 0, 1)));
    if (B.t >= B.dur) this.bathEnd(true);
  },
  bathEnd(done) {
    const B = this.bath, P = this.player;
    if (!B) return;
    this.bath = null; B.gone = true; if (P.sitAt?.ev === B) P.sitAt = null;
    if (!P.dead && dist2(P.x, P.y, B.x, B.y) < 64) { P.x = B.x0; P.y = B.y0; P.ang = Math.atan2(B.y - B.y0, B.x - B.x0) + Math.PI; }
    if (!done) return;
    P.clean = 100; P.warmBuff = Math.max(P.warmBuff, 60); this.advanceClock(20);
    if (this.bathRent) this.bathRent.until = Math.min(this.bathRent.until, this.clock + 30);
    UI.feed(Tr('🛁 Sıcak suda bütün yorgunluğun aktı. Tertemizsin.'));
    this.qEvent('bath', B.b);
  },
  /* Merdiven (js/world.js STAIR): kolda yürürken ortası geçilince kat kararmadan değişir (çıkarken v < 47, inerken
     v > 49; arada kat olduğu gibi kalır, sınırda gidip gelince titremez). İki katlı her yapıda (otel, malikane, kulüp)
     aynı. Aranırken ya da omzunda yükle yukarı çıkılmaz: kolun ortasında bir adım geri itilirsin. */
  hotelStairsTick() {
    const P = this.player, b = this.insideB;
    if (!b || P.riding || !upPlan(b)) return;
    const q = stairUV(b, P.x, P.y);
    if (!q || q.u < STAIR.U0) return;
    const up = q.up;   // şeridin üst katında mı (bodrum merdiveninde üst kat lobidir)
    // sahanlık üst kat hizasındadır: oraya başka yoldan (ışınlanma, kayıt) gelinmişse üst kata geçilir
    if (q.v < STAIR.LAND) { if (!up) this.setFloor(b, q.hi); return; }
    if (q.u < STAIR.FL) return;   // balkon katı değiştirmez
    const barred = () => this.law.level > 0 || P.carry;
    if (!up && q.v < STAIR.SWAP[0]) {
      if (q.hi === 1 && barred()) {
        this.stairPut(b, q.u, STAIR.SWAP[1] + 3, P.x < b.x * TS + b.w * 8);
        if (!(this.t < this._stairWarnT)) { UI.feed(this.law.level > 0 ? (b.type === 'hotel' ? Tr('"Kanun peşindeyken yukarı çıkamazsın!" diye bağırıyor resepsiyondaki.') : Tr('Kanun peşindeyken yukarı çıkıp saklanamazsın.')) : Tr('Omzunda yükle merdiveni çıkamazsın.'), 'warn'); this._stairWarnT = this.t + 3; }
        return;
      }
      this.setFloor(b, q.hi);
    } else if (up && q.v > STAIR.SWAP[1]) {
      if (q.lo === -1 && barred()) {   // bodruma da aranırken ya da yükle inilmez
        this.stairPut(b, q.u, STAIR.SWAP[0] - 3, P.x < b.x * TS + b.w * 8);
        if (!(this.t < this._stairWarnT)) { UI.feed(this.law.level > 0 ? Tr('"Kanun peşindeyken aşağı inemezsin!" diye bağırıyor resepsiyondaki.') : Tr('Omzunda yükle merdivenden inemezsin.'), 'warn'); this._stairWarnT = this.t + 3; }
        return;
      }
      this.setFloor(b, q.lo);
    }
  },
  /* Öbür kata doğrudan geç (testler, kayıttan dönüş): üst katta balkonun, zemin katta merdiven kolunun güney ucunun
     önünde, güneye bakarak durursun */
  hotelStairs(b, lv) {
    const P = this.player, UP = upPlan(b), from = b.floor | 0;
    if (!UP || !this.setFloor(b, lv)) return;
    const left = lv === -1 || from === -1 ? downPlan(b).stairs.includes(1) : UP.stairs.includes(1), top = lv === 1 || (from === -1 && lv === 0), u = top ? (STAIR.U0 + STAIR.DIV) / 2 : (STAIR.FL + STAIR.U1) / 2;
    this.stairPut(b, u, STAIR.V1 + 8, left); P.ang = Math.PI / 2 - (b.facing | 0) * Math.PI / 2; P.mv = 0;
    this.cam.x = P.x; this.cam.y = P.y;
  },
  /* Oyuncuyu merdiven şeridinin yerel (u, v) noktasına koy (left: soldaki merdiven); döndürülmüş evde de doğru yere */
  stairPut(b, u, v, left) {
    const P = this.player; [P.x, P.y] = Facade.point(b, left ? u : b.w * TS - u, v); P.vx = P.vy = 0;
  },
  /* İki katlı yapıda (x, y) noktasının döşeme yüksekliği (3B; dünya pikseli): merdiven kolunda rampa, sahanlıkta üst kat
     hizası (STAIR.H); balkon ve binanın geri kalanı o anki katın hizasında. Başka her yerde 0. Bodrum merdiveninde lobiden
     bakınca kol yerin altına iner (eksi); bodrumdayken bodrumun döşemesi 0'dır, kol ondan yükselir */
  floorZ(x, y) {
    const b = this.world.buildingAtPx(x, y);
    if (!b) return this.world.groundZ(x, y) + (this._mayS ? this.mayStep(x, y) : 0);   // seçim kürsüsünün üstü (js/mayor.js)
    if (!b.enter || !upPlan(b)) return 0;
    const q = stairUV(b, x, y), H = STAIR.H;
    if (q && q.u >= STAIR.U0) {
      const z = q.up && q.lo === -1 ? -H : 0;
      if (q.v < STAIR.LAND) return H + z;
      if (q.u >= STAIR.FL) return z + H * clamp((STAIR.V1 - q.v) / (STAIR.V1 - STAIR.LAND), 0, 1);
    }
    return b.floor === 1 ? H : 0;
  },
  /* Kat değiştir: binanın iç mekânı, çarpışması ve çizimi o katınki olur; üst kattayken alt kattakiler gizlenir */
  setFloor(b, lv) {
    if (b.depth) return lv === 0 && Underground.close(this,b);
    const f0 = b.floor | 0;
    if (!this.world.setFloor(b, lv, b.type === 'hotel' ? (lv === -1 ? this.bathRoom(b) : this.hotelRoom(b)) : -1)) return false;
    this.upB = lv ? b : null;
    // lobi ile bodrum aynı yükseklikte çizilir: kamera kat farkı kadar kayar, yürüyen kişi ekranda yerinde kalır
    if (downPlan(b) && (f0 === -1) !== (lv === -1) && typeof D3 !== 'undefined' && D3.state && Number.isFinite(D3.state.camZ)) D3.state.camZ += lv === -1 ? STAIR.H : -STAIR.H;
    if (typeof Bubbles !== 'undefined') Bubbles.clear();
    if (lv === 1 && b.type === 'hotel') this.hintOnce('hotelup', this.hotelRoom(b) >= 0 ? Tr('Odanın kapısı açık.') : Tr('Odalar kilitli.'), 6);
    return true;
  },
  /* İki katlı yapının üst katında bir yerel karonun bulunduğu oda (koridor ve merdivende -1) */
  upRoomAt(b, lx, ly) {
    const UP = planNow(b);
    if (!UP) return -1;
    if (b.facing) [lx, ly] = Facade.inv(b, (b.x + lx) * TS + 8, (b.y + ly) * TS + 8).map(v => v >> 4);
    return UP.rooms.findIndex(R => lx >= R.area[0] && lx <= R.area[2] && ly >= R.area[1] && ly <= R.area[3]);
  },
  /* Üst katta eşya (karo i) oyuncuyla aynı odada mı: duvarın öbür yanındaki eşya kullanılmaz (kapılar hariç) */
  upSameRoom(b, i) {
    if (!planNow(b)) return true;
    const P = this.player;
    return this.upRoomAt(b, (i % WW) - b.x, Math.floor(i / WW) - b.y) === this.upRoomAt(b, Math.floor(P.x / TS) - b.x, Math.floor(P.y / TS) - b.y);
  },
  /* Oyuncu otelin üst katındayken bu nokta o binanın içinde mi (oyuncunun yanında bu, üst kattaki bir nokta demektir) */
  upAt(x, y) {
    const B = this.upB;
    return !!B && x >= B.x * TS && x < (B.x + B.w) * TS && y >= B.y * TS && y < (B.y + B.h) * TS;
  },
  /* Üst kattayken alt kattaki (binanın içindeki) varlıklar görünmez, etkileşilmez, beklemede kalır; vurulamaz,
     hiçbir şey görmez (tanık olmaz, ceset bulmaz) */
  floorHid(e) {
    if (e && e.kind === 'lamp') return e.lv !== this.lampLv(e.x, e.y);   // yere konmuş fener bırakıldığı katta görünür
    if (!this.upB || !e || e === this.player || (this.player && e === this.player.carry)) return false;
    return this.upAt(e.x, e.y);
  },
  /* Üst kattan başka bir yolla çıkılınca (ölüm, ışınlanma, yolculuk) bina zemin katına döner */
  floorTick() {
    const B = this.upB;
    if (B && this.world.buildingAtPx(this.player.x, this.player.y) !== B) this.setFloor(B, 0);
  },
};
