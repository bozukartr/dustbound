# Fragmanın kaynakları

Videoyu yayımlarken açıklama kısmına en alttaki atıf metnini ekle (CC BY 4.0 atıf ister).

## Anlatıcı: yapay ses

Satırlar `voice.py` ile [Chatterbox](https://github.com/resemble-ai/chatterbox) (Resemble AI, **MIT lisansı**) kullanılarak
üretildi; hiçbir satırı gerçek bir seslendirme sanatçısı okumadı. Chatterbox her kayda duyulmayan bir yapay ses filigranı
(Perth) ekler. Ses tonu, açık lisanslı konuşma veri kümelerindeki adsız okurların kısa örnek kayıtlarından gelir:

| Dil | Model | Örnek kayıt | Lisans |
|---|---|---|---|
| Türkçe | Chatterbox Multilingual | [FLEURS](https://huggingface.co/datasets/google/fleurs) `tr_tr`, test bölümü, `4259191060115902263.wav` | CC BY 4.0 |
| İngilizce | Chatterbox | [LibriTTS-R](https://www.openslr.org/141/), okur 3752 (`tools/vo-ref/hollis.ogg`) | CC BY 4.0 |

Değişiklik: ses bu kayıtlardan modellendi; metin, eşitleme, sıkıştırma ve mekân yankısı fragmana özgü.

## Steam logosu

Steam ve Steam logosu Valve Corporation'ındır. Logo dosyası **depoda tutulmaz**; Valve'ın marka kılavuzundaki
(`partner.steamgames.com/doc/marketing/branding`, `steam_brandGuidelines.pdf`, 7. sayfa) koyu zemin logosu değiştirilmeden
kullanılır: ® işaretiyle, kendi boşluğunda, en az 50 piksel yüksek; altında zorunlu marka satırı durur. Kılavuz logoyu
kullanma hakkı vermez: hak Steamworks ortaklığından gelir, Valve isterse kullanımın değiştirilmesini isteyebilir.

## Müzik ve efektler

Müzik oyunun geliştiricisinin verdiği dosyadır (depoda değil). Efektler oyunun kendi sesleridir (`audio/sfx/KAYNAKLAR.md`);
motor, su sıçraması, kürek, ağaç gıcırtısı ve alt vuruşlar `sound.py` içinde sentezlenir.

## Video açıklamasına eklenecek atıf

> Narration: synthetic voice made with Chatterbox (Resemble AI, MIT). Turkish voice reference: FLEURS (Google, CC BY 4.0).
> English voice reference: LibriTTS-R (CC BY 4.0). Changes were made.
