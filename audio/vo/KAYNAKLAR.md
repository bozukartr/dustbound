# Seslendirme kaynakları

## Geriye Kalan İsim (`tr/`): ElevenLabs

Hikâyenin kişileri ElevenLabs (elevenlabs.io, `eleven_v4`) ile okunur; araç `tools/vo-eleven.py`, satır listesi `tools/vo-lines.js`.
Bu sesler yapaydır; hazır (ElevenLabs'in kendi) ses kitaplığından seçildi, gerçek bir kişinin sesi kopyalanmadı. Kayıtlar 48 kHz,
tek kanal, kurudur: gürültü altı kesilir, ıslıklılar yumuşatılır, düzey eşitlenir; yankı ve oda eklenmez.

| Kişi | Ses | Türkçe | İngilizce |
|---|---|---|---|
| Silas (fragmandaki anlatıcı) | Brian | tamam | yok |
| Dr. Marsh | Matilda | tamam | yok |
| Peder Oakes, komşu kadın | Bill, Sarah | tamam | yok |
| Mateo Reyes | Chris | tamam | yok |
| Edith Crewe | Lily | tamam | yok |
| Garrick, Reddick, kâtip, müşteri | George, Callum, Daniel, Eric | tamam | yok |
| Oyuncu (erkek, kadın) | Will, Jessica | tamam | yok |
| Açılıştaki çocuk | Laura (yetişkin bir hazır ses; perdesi ve gırtlak rengi `ffmpeg` ile 1,2 katına çıkarıldı) | tamam | yok |
| Açılış: genç Silas, komutan, asker, çiftçi kadın | Brian, Callum, Eric, Sarah | tamam | yok |

Türkçe kayıtlar tamdır (238 kayıt). Kaydı olmayan satır oyunda altyazıyla, sessiz geçer.

Aynı kişinin aynı konuşmadaki satırları tek istekte okunur ve sonradan bölünür: sınır, önceki satırın son harfiyle sonrakinin ilk
harfi arasındaki en sessiz andır (`cut`), böylece hiçbir satırın başında ya da sonunda komşu cümlenin sesi kalmaz.

> **Lisans:** bütün kayıtlar ElevenLabs'in ücretsiz planıyla üretildi (kaynak gösterilir: elevenlabs.io). İlk
> anahtar ücretsiz plandaydı; sonraki ikisinde servis "Free users cannot use library voices" yanıtını verdi. Ücretsiz planın kayıtları yalnızca deneme içindir ve satılan
> bir üründe kullanılamaz: oyun satışa çıkmadan bütün satırlar ücretli planla yeniden okunmalıdır (Türkçenin tek okuması yaklaşık
> 15.000 harf).

# Eski hikâyelerin kayıtları (`en/`)

Aşağıdaki kayıtlar artık oyunda çalmayan eski hikâyelere aittir.

Yalnızca **sinematik** satırları seslendirilir (açılış ve bölüm sinematikleri); oyun içi konuşmalar altyazıyla kalır.

## İngilizce (`en/`): yapay ses

İngilizce kayıtlar `tools/vo-tts.py` aracıyla [Chatterbox](https://github.com/resemble-ai/chatterbox) (Resemble AI,
**MIT lisansı**) metinden sese modelleriyle üretildi. Chatterbox her karakterin sesini kısa bir örnek kayıttan kopyalar
ve ürettiği her kayda duyulmayan bir yapay ses filigranı (Perth) ekler. Bu sesler yapaydır; hiçbir satırı gerçek bir
seslendirme sanatçısı okumadı.

- **Çiftçi Çocuğu (Sully'nin Senedi):** asıl Chatterbox modeli. Her satırın oyun yönergesindeki duygu (`js/quests.js`,
  `js/story_sully2.js`: satırın üçüncü öğesi, ör. `{ m: 'sad' }`; `lines.json` içinde `dir`) duygu yoğunluğunu
  (exaggeration), konuşma hızını (cfg_weight) ve değişkenliği belirler: fısıltı alçak ve sakin, acil satır hızlı ve
  yüksek, hüzünlü satır ağır. Karakter sesleri **işlenmemiş doğal seslerdir**: karaktere uygun okur (yaş, perde,
  konuşma hızı) aday okurlar arasından doğallık tahminiyle (UTMOS) seçildi.
- **Öbür hikâyeler:** Chatterbox Turbo; karakter seslerinin gırtlak rengi (formant oranı) ve perdesi Praat ile
  değiştirildi (tam sürümde yeniden üretilecek).

**Karakter sesleri.** Her karakterin örnek kaydı (`tools/vo-ref/<ses>.ogg`, `tools/vo-ref.py` kurar)
[LibriTTS-R](https://www.openslr.org/141/) veri kümesinin (**CC BY 4.0**) dev-clean bölümünden bir okurun iki üç
cümlesidir.

| Ses | Kim konuşuyor | LibriTTS-R okuru (cümleler) | Değişiklik |
|---|---|---|---|
| `sully` | Dunham Sully: yaşlı çiftçi | 2803 (`2803_154320_000012_000000`, `2803_154328_000048_000000`, `2803_154328_000035_000000`) | işlenmedi (doğal ses) |
| `pa` | baba (Çiftçi Çocuğu) | 6295 (`6295_244435_000015_000000`, `6295_244435_000032_000000`, `6295_64301_000009_000003`) | işlenmedi (doğal ses) |
| `hollis` | Hollis Crane: yaşlı kanun kaçağı | 3752 (`3752_4943_000029_000002`, `3752_4943_000018_000001`) | formant ×0.94, perde 98 Hz |
| `silas` | Silas Vance | 8297 (`8297_275155_000022_000002`, `8297_275155_000029_000001`) | formant ×1.04, perde 112 Hz |
| `walt` | Walt Boone: ustabaşı | 6241 (`6241_61943_000032_000000`, `6241_61943_000006_000000`) | formant ×0.95, perde 108 Hz |
| `mick` | Mick | 777 (`777_126732_000074_000000`, `777_126732_000076_000000`) | formant ×1.04, perde 125 Hz |
| `sven` | Sven | 5536 (`5536_43359_000005_000002`, `5536_43358_000011_000000`) | formant ×0.96, perde 104 Hz |
| `greta` | Greta Halvorsen | 6313 (`6313_66125_000061_000000`, `6313_76958_000047_000000`) | formant ×0.97, perde 176 Hz |
| `anton` | Anton, ağabey | 5694 (`5694_64038_000024_000025`, `5694_64038_000024_000002`) | formant ×1.03, perde 132 Hz |
| `sheriff` | şerif | 2086 (`2086_149220_000035_000000`, `2086_149220_000046_000000`) | formant ×0.95, perde 112 Hz |
| `elias` | Elias Crowe: yaşlı tuzakçı | 3000 (`3000_15664_000013_000001`, `3000_15664_000002_000003`) | formant ×0.95, perde 98 Hz |
| `abel` | Abel, baba (Tuzakçı) | 1272 (`1272_141231_000022_000000`, `1272_135031_000053_000002`, `1272_141231_000019_000000`) | formant ×0.95, perde 112 Hz |
| `player_m` | oyuncu (erkek) | 5694 (`5694_64038_000004_000000`, `5694_64038_000006_000000`, `5694_64038_000024_000025`) | işlenmedi (doğal ses) |
| `player_f` | oyuncu (kadın) | 1462 (`1462_170142_000002_000008`, `1462_170142_000030_000000`, `1462_170142_000026_000001`) | işlenmedi (doğal ses) |

**Atıf (CC BY 4.0):** Bu oyundaki İngilizce karakter sesleri, *LibriTTS-R: A Restored Multi-Speaker Text-to-Speech
Corpus* (Y. Koizumi, H. Zen, S. Karita, Y. Ding, K. Yatabe, N. Morioka, M. Bacchiani, Y. Zhang, W. Han, A. Bapna;
Google, 2023) veri kümesindeki kayıtlardan türetilmiştir. Veri kümesi [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
lisanslıdır; *LibriTTS* (H. Zen ve ark., Google, 2019, CC BY 4.0) üzerinden LibriVox'un kamu malı sesli kitap
kayıtlarından türetilmiştir. Değişiklikler: kayıtlar kesilip birleştirildi, öbür hikâyelerin seslerinde gırtlak rengi
ve perdesi değiştirildi, yapay sesle üretilen satırlar kesilip düzeyi eşitlendi.

Kayıtlar 24 kHz, tek kanal. Baştaki ve sondaki sessizlik kırpıldı, düzey eşitlendi, `.ogg` (Vorbis) ve `.mp3` yazıldı.
Her satır birkaç aday arasından seçildi (Çiftçi Çocuğu'nda en çok dört): konuşma tanıma (faster-whisper small.en) metni
doğru duymalı, sonra doğallık tahmini (UTMOS) en yüksek olan alınır. Oyunda seslendirme sahnenin mekânında duyulur
(açık ova, kasaba sokağı: sahnenin yankısı) ve konuşanın ağzı kaydın şiddet zarfıyla açılıp kapanır.
