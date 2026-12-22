# Fragmanın kaynakları

Videoyu yayımlarken açıklama kısmına en alttaki satırı ekle ve anlatıcı bölümündeki plan koşulunu denetle.

## Anlatıcı: yapay ses (ElevenLabs)

Fragmandaki satırlar [ElevenLabs](https://elevenlabs.io) ile, hazır **Brian** sesi (`nPczCjzI2devNBz1zQrb`) ve `eleven_v4` modeliyle
üretildi (`voice.py eleven`); hiçbir satırı gerçek bir seslendirme sanatçısı okumadı. Kullanım hakkı hesabın planına bağlıdır:

- **Ücretsiz plan:** ticari kullanım hakkı **yoktur**; yayımlanırsa başlıkta `elevenlabs.io` ya da `11.ai` yazmalıdır.
- **Ücretli plan:** abonelik sürerken üretilen ses ticari olarak kullanılabilir (beta hizmetleri dışında).
- Ücretsiz planda üretilen kayıt sonradan plan alınca ticari hak kazanmaz: satırlar plan alındıktan sonra **yeniden üretilmelidir**.

Kaynak: <https://elevenlabs.io/docs/help-center/legal/can-i-publish-the-content-i-generate-on-the-platform>

### Yedek ses (Chatterbox)

`voice.py gen` aynı satırları çevrimdışı [Chatterbox](https://github.com/resemble-ai/chatterbox) (Resemble AI, MIT) ile üretir. Örnek kayıtlar:
Türkçe [FLEURS](https://huggingface.co/datasets/google/fleurs) `tr_tr` test bölümü `4259191060115902263.wav`, İngilizce
[LibriTTS-R](https://www.openslr.org/141/) okur 3752 (`tools/vo-ref/hollis.ogg`); ikisi de CC BY 4.0. Bu ses kullanılırsa açıklamaya şu atıf eklenir:

> Narration: synthetic voice made with Chatterbox (Resemble AI, MIT). Turkish voice reference: FLEURS (Google, CC BY 4.0).
> English voice reference: LibriTTS-R (CC BY 4.0). Changes were made.

## Steam logosu

Steam ve Steam logosu Valve Corporation'ındır. Logo dosyası **depoda tutulmaz**; Valve'ın marka kılavuzundaki
(`partner.steamgames.com/doc/marketing/branding`, `steam_brandGuidelines.pdf`, 7. sayfa) koyu zemin logosu değiştirilmeden
kullanılır: ® işaretiyle, kendi boşluğunda, en az 50 piksel yüksek; altında zorunlu marka satırı durur. Kılavuz logoyu
kullanma hakkı vermez: hak Steamworks ortaklığından gelir, Valve isterse kullanımın değiştirilmesini isteyebilir.

## Müzik ve efektler

Müzik oyunun geliştiricisinin verdiği dosyadır (depoda değil). Efektler oyunun kendi sesleridir (`audio/sfx/KAYNAKLAR.md`);
motor, su sıçraması, kürek, ağaç gıcırtısı ve alt vuruşlar `sound.py` içinde sentezlenir.

## Video açıklamasına eklenecek satır

> Narration: AI voice generated with ElevenLabs (elevenlabs.io).
