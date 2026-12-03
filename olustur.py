# -*- coding: utf-8 -*-
"""Berber randevu sitesi üretici.

  python olustur.py                      -> berberler/*.json'un hepsi
  python olustur.py furkan-seneroglu     -> sadece biri

Her berber için:
  <slug>/            yayınlanan site: index.html (müşteri), yonetim.html (berber), ayar.js, api.js, logo.svg
  kurulum/<slug>/    Kod.gs (Google Apps Script sunucusu), qr.png, qr.svg, afis_a5.pdf, afis_hikaye.png (Instagram hikâye)
Yeni berber: berberler/ içine furkan-seneroglu.json'u kopyala, bilgileri değiştir, bu betiği çalıştır.
"""
import glob
import html
import json
import os
import subprocess
import sys

import qrcode
import qrcode.image.svg

KOK = os.path.dirname(os.path.abspath(__file__))
SITE_KOK = "https://emiiraydogduu-oss.github.io/randevu/"
CHROME = r"C:\Program Files\Google\Chrome\Application\chrome.exe"


def tr_buyuk(s):
    return s.replace("i", "İ").replace("ı", "I").upper()


def dk(s):
    h, m = s.split(":")
    return int(h) * 60 + int(m)


def doldur(metin, d):
    for k, v in d.items():
        metin = metin.replace("{{" + k + "}}", str(v))
    if "{{" in metin:
        raise SystemExit("doldurulmamış alan: " + metin[metin.index("{{"):metin.index("{{") + 30])
    return metin


def olustur(yol):
    b = json.load(open(yol, encoding="utf-8"))
    slug = b["slug"]
    url = SITE_KOK + slug + "/"
    site = os.path.join(KOK, slug)
    kur = os.path.join(KOK, "kurulum", slug)
    os.makedirs(site, exist_ok=True)
    os.makedirs(kur, exist_ok=True)

    ust = tr_buyuk(b["isim"])
    alt = tr_buyuk(b["alt"]) if b["alt"].isascii() else tr_buyuk(b["alt"])
    d = {
        "ISIM": html.escape(b["isim"]), "AD": html.escape(b["ad"]), "ALT": html.escape(b["alt"], quote=True),
        "ALT_HTML": html.escape(b["alt"]), "SEHIR": html.escape(b["sehir"]), "SEMT": html.escape(b["semt"]),
        "SAAT_YAZI": html.escape(b["saat_yazi"]), "INSTAGRAM": html.escape(b["instagram"]), "SLUG": slug,
        "UST_YAZI": html.escape(ust), "UST_BOY": 25 if len(ust) <= 17 else max(17, int(25 * 17 / len(ust))),
        "UST_ARALIK": 5 if len(ust) <= 17 else 3,
        "ALT_YAZI": html.escape(b["alt"].upper()), "ALT_BOY": 14 if len(b["alt"]) <= 24 else 12, "ALT_ARALIK": 5 if len(b["alt"]) <= 24 else 3,
        "MONOGRAM": html.escape(b["monogram"]), "MONO_BOY": 92 if len(b["monogram"]) <= 2 else 70,
        "SEHIR_UST": html.escape(tr_buyuk(b["sehir"])),
    }
    for ad in ("index.html", "yonetim.html", "api.js", "logo.svg"):
        s = open(os.path.join(KOK, "sablon", ad), encoding="utf-8").read()
        open(os.path.join(site, ad), "w", encoding="utf-8", newline="\n").write(doldur(s, d))

    ayar = {
        "API": b.get("api", ""), "ISIM": b["isim"], "AD": b["ad"], "ALT": b["alt"], "WHATSAPP": b.get("whatsapp", ""),
        "INSTAGRAM": b["instagram"], "ADRES": b["adres"],
        "HARITA": b.get("harita") or "https://www.google.com/maps/search/?api=1&query=" + __import__("urllib.parse").parse.quote(b["adres"]),
        "ACILIS": b["acilis"], "KAPANIS": b["kapanis"], "ADIM": b["adim"], "GUN": b["gun"],
        "HIZMETLER": b["hizmetler"], "SURE_GOSTER": b.get("sure_goster", True), "EKSTRA": b.get("ekstra") or {"id": "", "ad": "", "fiyat": ""},
    }
    open(os.path.join(site, "ayar.js"), "w", encoding="utf-8", newline="\n").write(
        "// " + b["isim"] + " – site ayarları (olustur.py üretir; elle değiştirmeyin, berberler/" + slug + ".json'u düzenleyin)\n"
        "window.AYAR = " + json.dumps(ayar, ensure_ascii=False, indent=1) + ";\n")

    hz = "{\n" + ",\n".join(f"  {h['id']}: {{ ad: {json.dumps(h['ad'], ensure_ascii=False)}, sure: {int(h['sure'])} }}" for h in b["hizmetler"]) + "\n}"
    gs = doldur(open(os.path.join(KOK, "sablon", "Kod.gs"), encoding="utf-8").read(), {
        "ISIM": b["isim"], "ALT": b["alt"], "AD": b["ad"], "ACILIS_DK": dk(b["acilis"]), "KAPANIS_DK": dk(b["kapanis"]),
        "ADIM": b["adim"], "GUN": b["gun"], "HIZMET_GS": hz, "ADRES_JS": json.dumps(b["adres"], ensure_ascii=False),
        "ISIM_JS": json.dumps(b["isim"], ensure_ascii=False)})
    open(os.path.join(kur, "Kod.gs"), "w", encoding="utf-8", newline="\n").write(gs)

    # QR kod (yüksek hata düzeltmeli) + afişler
    qr = qrcode.QRCode(error_correction=qrcode.constants.ERROR_CORRECT_H, box_size=20, border=2)
    qr.add_data(url)
    qr.make(fit=True)
    qr.make_image(fill_color="black", back_color="white").save(os.path.join(kur, "qr.png"))
    qr.make_image(image_factory=qrcode.image.svg.SvgPathImage).save(os.path.join(kur, "qr.svg"))
    afis(b, url, site, kur)
    print(f"{slug}: site -> {site}  | adres {url}")


def afis(b, url, site, kur):
    qr_svg = open(os.path.join(kur, "qr.svg"), encoding="utf-8").read()
    qr_svg = qr_svg[qr_svg.index("<svg"):]
    logo = open(os.path.join(site, "logo.svg"), encoding="utf-8").read()
    for ad, (w, h, kenar) in {"afis_a5": (148, 210, "mm"), "afis_hikaye": (1080, 1920, "px")}.items():
        olc = 1 if kenar == "px" else 3.78   # mm -> css px yaklaşık
        W, H = w * olc, h * olc
        k = W / 560
        sayfa = f"""<!doctype html><html lang="tr"><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@600;700&family=Inter:wght@500;600&display=swap" rel="stylesheet">
<style>@page{{size:{w}{kenar} {h}{kenar};margin:0}}*{{margin:0;padding:0;box-sizing:border-box}}
html,body{{width:{W}px;height:{H}px;background:#0b0b0b;color:#f3efe6;font-family:Inter,Arial,sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}}
body{{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:{22*k}px;text-align:center;
 background:radial-gradient(ellipse 90% 45% at 50% 0%,rgba(201,164,92,.22),transparent 70%),#0b0b0b}}
.logo svg{{width:{170*k}px;height:{170*k}px}}
h1{{font-family:'Cormorant Garamond',Georgia,serif;font-weight:700;font-size:{40*k}px;line-height:1.05}}
.alt{{color:#c9a45c;letter-spacing:{5*k}px;font-size:{13*k}px;font-weight:600;margin-top:{6*k}px}}
.cagri{{font-family:'Cormorant Garamond',Georgia,serif;font-size:{30*k}px;font-weight:600;color:#e5cc94}}
.qr{{background:#f6f1e6;border-radius:{22*k}px;padding:{16*k}px;box-shadow:0 0 0 {2*k}px #c9a45c,0 {14*k}px {40*k}px rgba(0,0,0,.6)}}
.qr svg{{width:{250*k}px;height:{250*k}px;display:block}}
.kucuk{{color:#9a958b;font-size:{13*k}px;line-height:1.6}} .kucuk b{{color:#f3efe6;font-weight:600}}
</style></head><body>
<div class="logo">{logo}</div>
<div><h1>{html.escape(b['isim'])}</h1><div class="alt">{html.escape(tr_buyuk(b['alt']) if False else b['alt'].upper())}</div></div>
<div class="cagri">Randevu için okutun</div>
<div class="qr">{qr_svg}</div>
<div class="kucuk"><b>Boş saatleri görün, saniyeler içinde randevu alın</b><br>{html.escape(b['saat_yazi'])} · {html.escape(b['adres'])}<br>@{html.escape(b['instagram'])}</div>
</body></html>"""
        hp = os.path.join(kur, f"_{ad}.html")
        open(hp, "w", encoding="utf-8").write(sayfa)
        if not os.path.exists(CHROME):
            continue
        dosya = "file:///" + hp.replace("\\", "/")
        if kenar == "mm":
            subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--no-pdf-header-footer", "--virtual-time-budget=5000",
                            f"--print-to-pdf={os.path.join(kur, ad + '.pdf')}", dosya], capture_output=True)
        else:
            subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--hide-scrollbars", f"--window-size={w},{h}",
                            "--virtual-time-budget=5000", f"--screenshot={os.path.join(kur, ad + '.png')}", dosya], capture_output=True)


if __name__ == "__main__":
    hedef = sys.argv[1:]
    for p in sorted(glob.glob(os.path.join(KOK, "berberler", "*.json"))):
        if not hedef or os.path.basename(p)[:-5] in hedef:
            olustur(p)
