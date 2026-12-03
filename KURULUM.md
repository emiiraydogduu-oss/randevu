# Berber randevu sistemi – kurulum

Her berber için: `berberler/<slug>.json` doldur → `python olustur.py <slug>` → GitHub'a gönder.
Site adresi: `https://emiiraydogduu-oss.github.io/randevu/<slug>/` · Yönetim: `.../<slug>/yonetim.html`

## 1. Google tarafı (berberin Google hesabıyla, ~10 dk)
1. sheets.google.com → **Boş e-tablo**. Adı: "<İsim> Randevular".
2. Menü **Uzantılar → Apps Script**.
3. Soldaki `Kod.gs` içindekileri sil, `kurulum/<slug>/Kod.gs` dosyasının TAMAMINI yapıştır, 💾 Kaydet.
4. Sol menü ⚙️ **Proje Ayarları**:
   - "Saat dilimi" → **(GMT+03:00) İstanbul**.
   - En altta **Komut dosyası özellikleri → Özellik ekle**:
     - `PIN` → berberin seçtiği şifre (ör. 6 hane)
     - `SITE` → `https://emiiraydogduu-oss.github.io/randevu/<slug>/`
     - `WA_TEL` → berberin numarası (90 ile, + olmadan), ör. `905377258939`
     - `WA_APIKEY` → 2. adımda alınacak
5. Üstte fonksiyon seçiciden **kurulum** seç → **Çalıştır** → izin iste ekranında hesabı seç →
   "Gelişmiş → (güvenli değil) devam et" → **İzin ver**. (Kendi yazdığımız betik olduğu için bu uyarı normaldir.)
6. **Dağıt → Yeni dağıtım** → tür: **Web uygulaması**
   - Şu kullanıcı olarak çalıştır: **Ben**
   - Erişimi olanlar: **Herkes**
   → **Dağıt** → çıkan **Web uygulaması URL**'sini kopyala (…/exec ile biter).
7. Bu URL'yi Claude'a ver → `berberler/<slug>.json` içindeki `"api"` alanına yazılır, site yeniden üretilip yayınlanır.

> Kod.gs değişirse: **Dağıt → Dağıtımları yönet → ✏️ → Sürüm: Yeni sürüm → Dağıt** (URL aynı kalır).

## 2. WhatsApp bildirimi (CallMeBot – ücretsiz)
1. callmebot.com → **WhatsApp API** sayfasındaki güncel bot numarasını berberin telefon rehberine ekle.
2. O numaraya WhatsApp'tan şu mesajı gönder: `I allow callmebot to send me messages`
3. Gelen cevaptaki **apikey**'i Apps Script'te `WA_APIKEY` özelliğine yaz.
4. Apps Script'te **bildirimTesti** fonksiyonunu çalıştır → telefona test mesajı gelmeli.
   (WhatsApp gelmese bile her talep Google hesabının e-postasına da gider.)

## 3. Paylaşım
- Instagram profil linki / hikâye bağlantısı ve WhatsApp durum: site adresi.
- `kurulum/<slug>/afis_a5.pdf` → yazdırıp tezgâha/aynaya; `afis_hikaye.png` → Instagram hikâyesi.
- Berber yönetim sayfasını telefonda açıp **Ana ekrana ekle** yapsın; PIN bir kez girilir.

## Notlar
- Randevular Google E-Tablo'daki "Randevular" sayfasında durur; berber oradan da görebilir/düzeltebilir.
- Onay bekleyen talep de saati doldurur (çift randevu olmaz). Reddedilen/iptal edilen saat tekrar boşalır.
- Aynı telefondan en fazla 2 bekleyen talep olabilir (spam koruması).
