# Frontier's End — Masaüstü ve Steam sürümü

Oyun, tarayıcı sürümüyle aynı kaynaktan (depo kökündeki `index.html`, `js/`, `css/`, `lang/`, `audio/`, `fonts/`) **Electron** ile masaüstü uygulamasına paketlenir. Steam özellikleri **steamworks.js** ile ana süreçte çalışır; oyun sayfası `preload.js` üzerinden dar bir köprüyle (`window.native`) erişir. Oyun tarafındaki karşılığı `js/platform.js`'tir. Tarayıcıda köprü olmadığı için aynı kod web'de de çalışır.

## Hızlı başlangıç

```bash
cd desktop
npm install            # electron, electron-builder, steamworks.js
npm start              # oyunu masaüstü penceresinde aç (Steam açıksa Steam'e bağlanır)
npm run dev            # geliştirici modu: F12 geliştirici araçları
npm run dist:win       # Windows paketi → dist/win-unpacked/
npm run dist:linux     # Linux / Steam Deck paketi → dist/linux-unpacked/
npm run dist:mac       # Mac paketi (yalnız Mac'te) → dist/Frontiers-End-<sürüm>-mac.dmg
npm run achievements   # steam/achievements.csv ve .md listesini yeniden üret
npm run steam-assets   # Steam istemci/topluluk simgeleri (build/icon.png'den)
```

`npm start` ve `dist:*` önce `scripts/prepare.js` ile oyun dosyalarını `desktop/app/` içine kopyalar. Bu klasör ve `dist/` git'e girmez. Her paket yalnızca kendi platformunun Steam kütüphanesini taşır (Windows'ta `steam_api64.dll`, Linux'ta `libsteam_api.so`).

## Mac sürümü

Tek `.dmg`, hem Intel hem Apple Silicon (M1 ve sonrası) için. Mac'in yoksa GitHub paketler: **Actions → Frontier's End Mac** (`.github/workflows/mac-electron.yml`). Akış paketi üretir, sonra iki tür Mac'te kurup açar: ana menü, yeni oyun, 3B kasaba, kaydet ve yükle, çıkış (`scripts/mac-check.js`). Dosya akışın **Artifacts** bölümünden iner.

Paketin ücretli Apple geliştirici imzası yoktur, geçici (ad-hoc) imzalıdır (`mac.identity: "-"`). Apple Silicon hiç imzasız uygulamayı açmaz ve "bozuk" der; geçici imza bunu önler. Mac yine de ilk açılışta geliştiriciyi doğrulayamadığını söyler:

1. Uygulamayı Applications'a sürükle, aç, uyarıda **Bitti** de.
2. **Sistem Ayarları → Gizlilik ve Güvenlik** → en altta **Yine de Aç**.

Düğme çıkmazsa Terminal'de `xattr -dr com.apple.quarantine "/Applications/Frontier's End.app"`. Aynı yönerge paketin içindedir (`build/mac/`). Uyarının hiç çıkmaması için Apple Developer üyeliği (yıllık ücretli) ve notarization gerekir.

macOS'ta menü çubuğu vardır (`macMenu`, `main.js`): Cmd+Q, Cmd+H, kopyala ve yapıştır oradan çalışır. Oyunun tuşlarıyla karışmasın diye Cmd+W ve Cmd+R yoktur.

## Steam AppID

`package.json` içindeki `"steamAppId"` şu an **480**. Bu, Valve'ın herkese açık test uygulaması Spacewar. Steam açıkken oyun ona bağlanır; overlay (Shift+Tab) ve Steam kütüphanesi test edilebilir. Frontier's End başarımları 480'de tanımlı olmadığı için başarım testleri gerçek AppID ile yapılmalı.

Gerçek AppID alınca:
1. `package.json` → `"steamAppId": <AppID>`
2. `steam/scripts/*.vdf` içindeki `0000000` (AppID) ve `0000001` / `0000002` (depo kimlikleri) değerlerini değiştir.

Paketlenmiş sürüm Steam dışından açılırsa `restartAppIfNecessary` oyunu Steam üzerinden yeniden başlatır. Bu davranış 480'de ve geliştirici modunda kapalı.

## Neler bağlı?

| Özellik | Nasıl |
|---|---|
| **Başarımlar** | Oyunda bir başarım kazanılınca `ACH_<KİMLİK>` API adıyla Steam'e işlenir. Kayıt yüklenince daha önce kazanılanlar da eşitlenir. Liste: `steam/achievements.md` / `.csv`. Simgeler: `steam/achievement-icons/` (256×256 JPG; `ACH_X.jpg` kazanılmış, `ACH_X_locked.jpg` kilitli). 55 başarımın her biri ayrı çizimdir, hepsi tek stildedir: koyu zemin, krem, tek kırmızı vurgu. Çizimler `../tools/icons2d/b_*.py` içinde; yeniden üretmek için ana README'deki **Başarım simgeleri** satırına bak. |
| **Bulut kayıt** | Kayıt ve ayarlar kullanıcı klasörüne JSON dosyası olarak yazılır: Windows `%APPDATA%\Frontier's End\saves\`, Linux `~/.config/Frontier's End/saves/`, macOS `~/Library/Application Support/Frontier's End/saves/`. Her yazım önce geçici dosyaya yapılır, bir önceki kayıt `.bak` olarak saklanır. Oyun kayıtları beklemeden yazılır (`store:setAsync`): ana süreç yazımları anahtar başına sıraya alır, arka arkaya gelenlerden yalnız sonuncusunu diske yazar, okumayı bellekten verir; yazılamazsa oyun "Kayıt başarısız" der. Çıkışta bekleyen yazımlar bitene dek (en çok 8 sn) beklenir. |
| **Rich Presence** | Arkadaş listesinde "In the main menu" ya da "Age 34 · Harlow". Çeviri dosyaları: `steam/rich_presence_english.vdf`, `steam/rich_presence_turkish.vdf`. |
| **Overlay** | `electronEnableSteamOverlay(true)` ile Shift+Tab çalışır. `true`: kütüphanenin 60 Hz'lik "pencereyi yeniden boya" zamanlayıcısı kurulmaz (oyun her karede zaten çizer; zamanlayıcı ekranın ritminden bağımsız boyatıp kare aralıklarını bozuyordu). Pencere odağı kaybedilince oyun duraklar. |
| **Akıcılık** | V8'in genç nesil alanı büyütülür (`--js-flags=--max-semi-space-size=64`: daha seyrek ve kısa çöp toplama); Windows'ta pencere örtülme hesabı kapalıdır (`CalculateNativeWinOcclusion`: üstte saydam katman varken çizim kısılmasın). |
| **Dil** | İlk açılışta Steam'in oyun dili kullanılır (Türkçe ya da İngilizce). Sonra Ayarlar > Dil / Language. |
| **Pencere** | Varsayılan olarak tam ekran açılır; F11 ya da Ayarlar > Tam Ekran ile değişir ve tercih hatırlanır. Menülerde "Masaüstüne Çık". Pencere kapatılırken oyun kaydedilir. |
| **Ekran klavyesi** | Steam Deck'te (ya da Big Picture'da kolla oynarken) karakter adı kutusu seçilince Steam'in yüzen ekran klavyesi kutunun yanında açılır; Enter yazmayı bitirir. Deck'te isim kutusu kendiliğinden odaklanmaz. |
| **Simge** | Uygulama simgesi `build/icon.png` (1024×1024). Windows .exe, Linux pencere simgesi ve Mac paketi bundan üretilir. Steamworks için küçük boyutlar `steam/icons/` altında: `client_icon.ico` (16–256) ve `community_icon.jpg` (184×184). |
| **Ekran kartı** | Ayarlar > Görüntü > Ekran Kartı: Otomatik, güçlü (harici) ya da tasarruflu (tümleşik) kart. Kartlar `app.getGPUInfo('complete')` ile (Linux'ta ayrıca `/sys/class/drm` ile) bulunur ve adlarıyla listelenir. Tercih `desktop.json`'a yazılır ve bir sonraki açılışta GPU süreci başlamadan uygulanır (`desktop/gpu.js`): Otomatik ve güçlü → `force_high_performance_gpu`, tasarruflu → `force_low_power_gpu`. Linux'ta iki kartlı dizüstünde güçlü kart için PRIME değişkenleri verilir (Mesa: `DRI_PRIME=1`, NVIDIA sürücüsü yüklüyse render offload); bu deneme WebGL'i açamazsa bir sonraki açılışta değişkenler kullanılmaz. Steam'den açılınca seçimden sonra oyun kaydedilip kapatılır (Steam'den yeniden açılır), Steam dışında kendini yeniden başlatır. |
| **Kollar** | Xbox, PlayStation ve Steam Deck tuş simgeleri. Bağlı kola ya da Steam Deck'e göre otomatik seçilir; Ayarlar > Kol Simgeleri ile elle de seçilebilir. |

## Steamworks panelinde yapılacaklar

1. **Stats & Achievements:** `steam/achievements.csv` içindeki 55 başarımı API adları, İngilizce ve Türkçe ad/açıklamalarıyla gir. Simgeleri `steam/achievement-icons/` klasöründen yükle ve **Publish** et.
2. **Simgeler:** App Admin > Community Assets bölümüne `steam/icons/community_icon.jpg` (Community Icon) ve `steam/icons/client_icon.ico` (Client Icon) dosyalarını yükle.
3. **Steam Cloud → Auto-Cloud:** Kotayı ayarla (örn. 10 MB, 20 dosya). Kök yolları ekle:
   - Windows: Root `WinAppDataRoaming`, Subdirectory `Frontier's End/saves`, Pattern `*.json`
   - Linux: Root `LinuxXdgConfigHome`, Subdirectory `Frontier's End/saves`, Pattern `*.json`
   - macOS: Root `MacAppSupport`, Subdirectory `Frontier's End/saves`, Pattern `*.json`
4. **Rich Presence:** Community > Rich Presence Localization bölümüne iki `.vdf` dosyasını yükle.
5. **Başlatma seçenekleri (Installation > General):** Windows `Frontier's End.exe`; Linux `frontiers-end` (yürütülebilir dosya adı `dist/linux-unpacked` içindekiyle aynı olmalı).
6. **SteamPipe yükleme:** `npm run dist:win` ve `npm run dist:linux`, ardından Steamworks SDK'daki steamcmd ile:
   ```
   steamcmd +login <kullanıcı> +run_app_build <depo>/desktop/steam/scripts/app_build.vdf +quit
   ```
7. **İçerik anketi / yapay zekâ beyanı:** Oyundaki müzikler (Suno, ücretli plan), seslendirmeler (ElevenLabs, `audio/vo/`) ile yapay zekâ yardımıyla yazılmış metinler ve çeviri beyan edilmeli. Hepsi önceden üretilmiştir; oyun çalışırken yapay zekâ kullanmaz.

## Hata günlüğü

Oyun sayfasının hataları ve çökmeleri `logs/error.log` dosyasına yazılır (Windows `%APPDATA%\Frontier's End\logs\`, Linux `~/.config/Frontier's End/logs/`, macOS `~/Library/Application Support/Frontier's End/logs/`). Hata yoksa dosya oluşmaz, 512 KB'ı geçince `error.old.log` olur, hiçbir yere gönderilmez. Oyuncudan hata bildirirken bu dosyayı isteyebilirsin. Sayfa çökerse oyun kendiliğinden yeniden açılır (son kayıt durur); bir dakikada üçüncü kez çökerse dosyanın yerini söyleyip kapanır (`crash.js`).

## Güvenlik notları

Oyun sayfası `contextIsolation` ve `sandbox` açıkken çalışır; Node erişimi yoktur. Sayfa başka bir adrese gidemez, dış bağlantılar sistem tarayıcısında açılır. `index.html` bir Content-Security-Policy ile yalnızca yerel dosyaları yükler. Fontlar `fonts/` içinde, lisansları `fonts/LICENSES/` altında.

## Bilinen eksikler

- macOS paketinde Apple Developer imzası ve notarization yok (yukarıda **Mac sürümü**).
- Mağaza görüntüleri (`../steam/screenshots/`, 6 adet 1920×1080, `node tools/steam-shots.js`) oyuncunun kamerası ve arayüzüyle çekilir; ışıkları oyunun kendi ışığından zengindir (yalnız çekim aracında). Oyunun kendi ışığıyla çekmek için `--duz`.
- Kapsül resimleri depoda yok.
- `steam/scripts/` altında Mac deposu tanımlı değil (Windows ve Linux var).
