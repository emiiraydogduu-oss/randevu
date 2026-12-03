// Sunucu (Google Apps Script) ile konuşma. AYAR.API boşsa tarayıcıda çalışan DEMO sunucu kullanılır.
(function () {
  const A = window.AYAR;

  function dk(s) { const [h, m] = s.split(":").map(Number); return h * 60 + m; }
  function saat(d) { return String(Math.floor(d / 60)).padStart(2, "0") + ":" + String(d % 60).padStart(2, "0"); }
  function gunStr(d) {
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function gunler() {
    const out = [], b = new Date();
    for (let i = 0; i < A.GUN; i++) { const d = new Date(b); d.setDate(b.getDate() + i); out.push(gunStr(d)); }
    return out;
  }

  async function gercek(islem, veri, get) {
    let r;
    if (get) {
      r = await fetch(A.API + "?" + new URLSearchParams(Object.assign({ islem }, veri || {})));
    } else {   // text/plain: tarayıcı ön kontrol (CORS preflight) yapmaz, Apps Script ile sorunsuz
      r = await fetch(A.API, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(Object.assign({ islem }, veri || {})) });
    }
    const j = await r.json();
    if (!j.ok) throw new Error(j.hata || "Sunucu hatası");
    return j;
  }

  // ---------------- DEMO (yalnızca önizleme; veriler bu tarayıcıda kalır) ----------------
  const DK = "furkan-seneroglu_demo_v1";
  function demoOku() {
    let d = null;
    try { d = JSON.parse(localStorage.getItem(DK)); } catch (e) { /* yok */ }
    if (!d) {
      d = { liste: [], pin: "1234" };
      const g = gunler(), ornek = [["10:00", "kesim", "Ahmet Y."], ["13:30", "komple", "Mehmet K."], ["17:00", "sakal", "Emre T."]];
      g.slice(0, 3).forEach((gun, i) => ornek.forEach(([s, h, ad], j) => {
        if ((i + j) % 2 === 0) d.liste.push({ id: "d" + i + j, gun, saat: s, hizmet: h, sure: A.HIZMETLER.find(x => x.id === h).sure,
          ad, tel: "0532 000 00 0" + j, durum: j === 1 && i === 0 ? "BEKLIYOR" : "ONAYLANDI", olusturma: new Date().toISOString() });
      }));
    }
    return d;
  }
  function demoYaz(d) { try { localStorage.setItem(DK, JSON.stringify(d)); } catch (e) { /* yok */ } }
  function doluSlotlar(liste, gun) {
    const s = new Set();
    liste.filter(r => r.gun === gun && (r.durum === "BEKLIYOR" || r.durum === "ONAYLANDI" || r.durum === "KAPALI"))
      .forEach(r => { for (let t = dk(r.saat); t < dk(r.saat) + Number(r.sure); t += A.ADIM) s.add(saat(t)); });
    return [...s];
  }
  async function demo(islem, v) {
    await new Promise(r => setTimeout(r, 350));
    const d = demoOku();
    const pinOk = () => { if (v.pin !== d.pin) throw new Error("PIN yanlış (demo PIN: 1234)"); };
    if (islem === "hafta") { const o = {}; gunler().forEach(g => o[g] = doluSlotlar(d.liste, g)); return { ok: true, dolu: o }; }
    if (islem === "talep") {
      const h = A.HIZMETLER.find(x => x.id === v.hizmet);
      const dolu = doluSlotlar(d.liste, v.gun);
      for (let t = dk(v.saat); t < dk(v.saat) + h.sure; t += A.ADIM) if (dolu.includes(saat(t))) throw new Error("Bu saat az önce doldu, lütfen başka bir saat seçin.");
      const id = "d" + Date.now().toString(36);
      d.liste.push({ id, gun: v.gun, saat: v.saat, hizmet: v.hizmet, sure: h.sure, ad: v.ad, tel: v.tel, maske: v.maske, not: v.not,
        durum: "BEKLIYOR", olusturma: new Date().toISOString() });
      demoYaz(d);
      return { ok: true, id };
    }
    if (islem === "liste") { pinOk(); return { ok: true, liste: d.liste }; }
    if (islem === "karar") {
      pinOk();
      const r = d.liste.find(x => x.id === v.id); r.durum = v.karar; demoYaz(d);
      return { ok: true, kayit: r };
    }
    if (islem === "kapat") {
      pinOk();
      const sure = v.saat ? Number(v.sure || A.ADIM) : dk(A.KAPANIS) - dk(A.ACILIS);
      d.liste.push({ id: "k" + Date.now().toString(36), gun: v.gun, saat: v.saat || A.ACILIS, sure, hizmet: "", ad: "KAPALI", tel: "",
        durum: "KAPALI", olusturma: new Date().toISOString() });
      demoYaz(d); return { ok: true };
    }
    throw new Error("bilinmeyen işlem");
  }

  window.SUNUCU = {
    demo: !A.API,
    hafta: () => (A.API ? gercek("hafta", {}, true) : demo("hafta", {})),
    talep: (v) => (A.API ? gercek("talep", v) : demo("talep", v)),
    liste: (pin) => (A.API ? gercek("liste", { pin }) : demo("liste", { pin })),
    karar: (pin, id, karar) => (A.API ? gercek("karar", { pin, id, karar }) : demo("karar", { pin, id, karar })),
    kapat: (pin, gun, saat, sure) => (A.API ? gercek("kapat", { pin, gun, saat, sure }) : demo("kapat", { pin, gun, saat, sure })),
    yardim: { dk, saat, gunler, gunStr }
  };
})();
