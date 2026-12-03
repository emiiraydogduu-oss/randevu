/**
 * Furkan Şeneroğlu Grooming & Style Studio – randevu sunucusu (Google Apps Script + Google E-Tablo)
 *
 * Komut Dosyası Özellikleri (Proje Ayarları > Komut dosyası özellikleri):
 *   PIN        : yönetim sayfası şifresi (ör. 4–6 haneli)
 *   SITE       : sitenin adresi, ör. https://kullanici.github.io/furkan-randevu/
 *   WA_TEL     : Furkan'ın WhatsApp numarası, ör. 905321234567  (CallMeBot bildirimi için)
 *   WA_APIKEY  : CallMeBot'un verdiği anahtar
 *   EPOSTA     : (isteğe bağlı) bildirim e-postası; boşsa betiğin sahibi
 */

var SAYFA = 'Randevular';
var BASLIK = ['id', 'olusturma', 'gun', 'saat', 'sure', 'hizmet', 'ad', 'tel', 'maske', 'not', 'durum', 'karar_zamani'];
var ACILIS = 540, KAPANIS = 1260, ADIM = 30, GUN = 7;
var TZ = 'Europe/Istanbul';
var HIZMET = {
  kesim: { ad: "Saç Analizi ve Kesim", sure: 30 },
  kesim_yikama: { ad: "Saç Analizi ve Kesim + Yıkama", sure: 60 },
  sakal: { ad: "Sakal Tasarım", sure: 30 },
  yikama: { ad: "Saç Yıkama ve Bakım", sure: 30 },
  komple: { ad: "Komple Bakım Paketi", sure: 60 },
  agda: { ad: "Ağda Uygulaması", sure: 30 },
  brezilya: { ad: "Brezilya Fönü", sure: 120 },
  keratin: { ad: "Keratin Botoks", sure: 120 },
  perma: { ad: "Perma", sure: 90 }
};
var DOLU_DURUM = { BEKLIYOR: 1, ONAYLANDI: 1, KAPALI: 1 };
var ADRES = "Camiikebir, 69000 Bayburt/Merkez";

// ---------------------------------------------------------------- giriş noktaları
function doGet(e) {
  try {
    var p = e.parameter || {};
    if (p.islem === 'hafta') return cevap({ ok: true, dolu: hafta() });
    return cevap({ ok: true, mesaj: "Furkan Şeneroğlu" + ' randevu sunucusu çalışıyor' });
  } catch (err) { return cevap({ ok: false, hata: String(err.message || err) }); }
}

function doPost(e) {
  try {
    var v = JSON.parse(e.postData.contents);
    switch (v.islem) {
      case 'talep': return cevap(talep(v));
      case 'liste': pinKontrol(v.pin); return cevap({ ok: true, liste: liste() });
      case 'karar': pinKontrol(v.pin); return cevap(karar(v.id, v.karar));
      case 'kapat': pinKontrol(v.pin); return cevap(kapat(v.gun, v.saat, v.sure));
    }
    return cevap({ ok: false, hata: 'bilinmeyen işlem' });
  } catch (err) { return cevap({ ok: false, hata: String(err.message || err) }); }
}

function cevap(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function ozellik(k) { return PropertiesService.getScriptProperties().getProperty(k) || ''; }

function pinKontrol(pin) {
  var dogru = ozellik('PIN');
  if (!dogru) throw new Error('PIN ayarlanmamış (Proje Ayarları > Komut dosyası özellikleri)');
  // kaba kuvvet denemesine karşı: 10 dakikada en fazla 20 hatalı deneme
  var c = CacheService.getScriptCache(), n = Number(c.get('pin_hata') || 0);
  if (n >= 20) throw new Error('Çok fazla hatalı deneme, 10 dakika sonra tekrar deneyin');
  if (String(pin) !== dogru) { c.put('pin_hata', String(n + 1), 600); throw new Error('PIN yanlış'); }
}

// ---------------------------------------------------------------- tablo
function tablo() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(SAYFA);
  if (!sh) {
    sh = ss.insertSheet(SAYFA);
    sh.getRange(1, 1, 1, BASLIK.length).setValues([BASLIK]).setFontWeight('bold');
    sh.getRange('A:L').setNumberFormat('@');   // tarih/saat otomatik dönüşmesin
    sh.setFrozenRows(1);
  }
  return sh;
}

function metin(v, bicim) {
  if (v instanceof Date) return Utilities.formatDate(v, TZ, bicim);
  return String(v);
}

function kayitlar() {
  var sh = tablo(), son = sh.getLastRow();
  if (son < 2) return [];
  return sh.getRange(2, 1, son - 1, BASLIK.length).getValues().map(function (r, i) {
    var o = { satir: i + 2 };
    BASLIK.forEach(function (b, j) { o[b] = r[j]; });
    o.gun = metin(o.gun, 'yyyy-MM-dd');
    o.saat = metin(o.saat, 'HH:mm');
    o.sure = Number(o.sure);
    return o;
  });
}

function dk(s) { var p = String(s).split(':'); return Number(p[0]) * 60 + Number(p[1]); }
function saat(d) { return ('0' + Math.floor(d / 60)).slice(-2) + ':' + ('0' + d % 60).slice(-2); }
function bugun() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'); }
function gunler() {
  var out = [], t = new Date();
  for (var i = 0; i < GUN; i++) out.push(Utilities.formatDate(new Date(t.getTime() + i * 864e5), TZ, 'yyyy-MM-dd'));
  return out;
}

function doluHarita(liste) {
  var o = {};
  gunler().forEach(function (g) { o[g] = []; });
  liste.forEach(function (r) {
    if (!DOLU_DURUM[r.durum] || !o[r.gun]) return;
    for (var t = dk(r.saat); t < dk(r.saat) + r.sure; t += ADIM) if (o[r.gun].indexOf(saat(t)) < 0) o[r.gun].push(saat(t));
  });
  return o;
}

function hafta() { return doluHarita(kayitlar()); }

// ---------------------------------------------------------------- müşteri talebi
function talep(v) {
  var h = HIZMET[v.hizmet];
  if (!h) throw new Error('Hizmet bulunamadı');
  var ad = String(v.ad || '').trim().slice(0, 60), tel = String(v.tel || '').replace(/\D/g, '');
  if (ad.length < 3) throw new Error('Lütfen adınızı yazın');
  if (!/^05\d{9}$/.test(tel)) throw new Error('Telefon numarası 05XX XXX XX XX biçiminde olmalı');
  if (gunler().indexOf(v.gun) < 0) throw new Error('Bu gün için randevu alınamaz');
  var bas = dk(v.saat);
  if (isNaN(bas) || bas < ACILIS || bas + h.sure > KAPANIS || (bas - ACILIS) % ADIM) throw new Error('Geçersiz saat');
  if (v.gun === bugun()) {
    var su = new Date(), simdi = Number(Utilities.formatDate(su, TZ, 'H')) * 60 + Number(Utilities.formatDate(su, TZ, 'm'));
    if (bas < simdi + 15) throw new Error('Bu saat geçti, lütfen başka bir saat seçin');
  }

  var kilit = LockService.getScriptLock();
  kilit.waitLock(20000);
  try {
    var liste = kayitlar();
    var bekleyen = liste.filter(function (r) { return r.tel === tel && r.durum === 'BEKLIYOR'; }).length;
    if (bekleyen >= 2) throw new Error('Onay bekleyen 2 talebiniz var. Furkan yanıtlayınca yeni talep oluşturabilirsiniz.');
    var dolu = doluHarita(liste)[v.gun] || [];
    for (var t = bas; t < bas + h.sure; t += ADIM) if (dolu.indexOf(saat(t)) >= 0) throw new Error('Bu saat az önce doldu, lütfen başka bir saat seçin.');
    var id = Utilities.getUuid().slice(0, 8);
    var not = String(v.not || '').slice(0, 200);
    tablo().appendRow([id, Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm'), v.gun, v.saat, h.sure, v.hizmet, ad, tel,
                       v.maske ? 'evet' : '', not, 'BEKLIYOR', '']);
    SpreadsheetApp.flush();
  } finally { kilit.releaseLock(); }

  bildir(id, ad, tel, h.ad + (v.maske ? ' + Yüz maskesi' : ''), v.gun, v.saat, not);
  return { ok: true, id: id };
}

function tarihYazi(g) {
  var AY = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
  var GN = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
  var p = g.split('-').map(Number), d = new Date(p[0], p[1] - 1, p[2], 12);
  return p[2] + ' ' + AY[p[1] - 1] + ' ' + GN[d.getDay()];
}

function bildir(id, ad, tel, hizmet, gun, st, not) {
  var link = ozellik('SITE') ? ozellik('SITE').replace(/\/?$/, '/') + 'yonetim.html?id=' + id : '';
  var msj = '✂️ YENİ RANDEVU TALEBİ\n' + ad + ' · ' + tel + '\n' + hizmet + '\n📅 ' + tarihYazi(gun) + ' · ' + st +
            (not ? '\n📝 ' + not : '') + (link ? '\n\nOnayla / Reddet:\n' + link : '');
  try {   // WhatsApp (CallMeBot – ücretsiz, sadece kendi numarana mesaj atar)
    if (ozellik('WA_TEL') && ozellik('WA_APIKEY')) {
      UrlFetchApp.fetch('https://api.callmebot.com/whatsapp.php?phone=' + encodeURIComponent(ozellik('WA_TEL')) +
        '&text=' + encodeURIComponent(msj) + '&apikey=' + encodeURIComponent(ozellik('WA_APIKEY')), { muteHttpExceptions: true });
    }
  } catch (e) { console.log('whatsapp bildirimi gitmedi: ' + e); }
  try {   // yedek: e-posta
    var kime = ozellik('EPOSTA') || Session.getEffectiveUser().getEmail();
    if (kime) MailApp.sendEmail(kime, 'Yeni randevu: ' + ad + ' – ' + tarihYazi(gun) + ' ' + st, msj);
  } catch (e) { console.log('e-posta gitmedi: ' + e); }
}

// ---------------------------------------------------------------- yönetim
function liste() {
  var bas = Utilities.formatDate(new Date(Date.now() - 2 * 864e5), TZ, 'yyyy-MM-dd');
  return kayitlar().filter(function (r) { return r.gun >= bas; }).map(function (r) {
    return { id: r.id, gun: r.gun, saat: r.saat, sure: r.sure, hizmet: r.hizmet, ad: r.ad, tel: r.tel, maske: r.maske === 'evet',
             not: r.not, durum: r.durum, olusturma: metin(r.olusturma, 'yyyy-MM-dd HH:mm') };
  });
}

function karar(id, k) {
  if (['ONAYLANDI', 'REDDEDILDI', 'IPTAL'].indexOf(k) < 0) throw new Error('geçersiz karar');
  var r = kayitlar().filter(function (x) { return x.id === id; })[0];
  if (!r) throw new Error('Randevu bulunamadı');
  var sh = tablo();
  sh.getRange(r.satir, BASLIK.indexOf('durum') + 1).setValue(k);
  sh.getRange(r.satir, BASLIK.indexOf('karar_zamani') + 1).setValue(Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm'));
  r.durum = k;
  return { ok: true, kayit: { id: r.id, gun: r.gun, saat: r.saat, ad: r.ad, tel: r.tel, hizmet: r.hizmet, durum: k } };
}

function kapat(gun, st, sure) {
  if (gunler().indexOf(gun) < 0 && gun < bugun()) throw new Error('Geçmiş gün kapatılamaz');
  var bas = st ? dk(st) : ACILIS, s = st ? Number(sure || ADIM) : KAPANIS - ACILIS;
  tablo().appendRow([Utilities.getUuid().slice(0, 8), Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm'), gun, saat(bas), s,
                     '', 'KAPALI', '', '', '', 'KAPALI', '']);
  return { ok: true };
}

// Kurulumda bir kez çalıştırın: tabloyu hazırlar ve izinleri ister (e-posta, dış istek).
function kurulum() {
  tablo();
  UrlFetchApp.fetch('https://www.google.com', { muteHttpExceptions: true });
  console.log('Kurulum tamam. Bildirim e-postası: ' + (ozellik('EPOSTA') || Session.getEffectiveUser().getEmail()));
}

// İsteğe bağlı test: WhatsApp bildirimini dener.
function bildirimTesti() { bildir('test', 'Test Müşteri', '05000000000', 'Saç Analizi ve Kesim', bugun(), '12:00', 'deneme'); }
