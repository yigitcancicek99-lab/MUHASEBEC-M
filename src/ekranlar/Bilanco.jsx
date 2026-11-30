import { useEffect, useMemo, useState } from "react";
import { supabase } from "../supabase";

// Muhasebe Sistemi Uygulama Genel Tebliği (Tek Düzen Hesap Planı) bilanço şablonu.
// Kaynak: GİB, MSUGT ekleri — Bilanço ilkeleri.
const AD = {
  "100": "Kasa", "101": "Alınan Çekler", "102": "Bankalar", "103": "Verilen Çekler ve Ödeme Emirleri (-)", "108": "Diğer Hazır Değerler",
  "120": "Alıcılar", "121": "Alacak Senetleri", "126": "Verilen Depozito ve Teminatlar", "128": "Şüpheli Ticari Alacaklar",
  "131": "Ortaklardan Alacaklar", "135": "Personelden Alacaklar", "136": "Diğer Çeşitli Alacaklar",
  "150": "İlk Madde ve Malzeme", "153": "Ticari Mallar", "159": "Verilen Sipariş Avansları",
  "180": "Gelecek Aylara Ait Giderler", "181": "Gelir Tahakkukları",
  "190": "Devreden KDV", "191": "İndirilecek KDV", "193": "Peşin Ödenen Vergiler ve Fonlar", "195": "İş Avansları", "196": "Personel Avansları",
  "250": "Arazi ve Arsalar", "252": "Binalar", "253": "Tesis, Makine ve Cihazlar", "254": "Taşıtlar", "255": "Demirbaşlar",
  "257": "Birikmiş Amortismanlar (-)", "258": "Yapılmakta Olan Yatırımlar", "260": "Haklar", "264": "Özel Maliyetler", "268": "Birikmiş Amortismanlar (-)",
  "280": "Gelecek Yıllara Ait Giderler",
  "300": "Banka Kredileri", "303": "Uzun Vadeli Kredilerin Anapara Taksitleri", "309": "Diğer Mali Borçlar",
  "320": "Satıcılar", "321": "Borç Senetleri", "326": "Alınan Depozito ve Teminatlar",
  "331": "Ortaklara Borçlar", "335": "Personele Borçlar", "336": "Diğer Çeşitli Borçlar",
  "340": "Alınan Sipariş Avansları", "360": "Ödenecek Vergi ve Fonlar", "361": "Ödenecek Sosyal Güvenlik Kesintileri",
  "380": "Gelecek Aylara Ait Gelirler", "381": "Gider Tahakkukları", "391": "Hesaplanan KDV",
  "400": "Banka Kredileri", "420": "Satıcılar",
  "500": "Sermaye", "501": "Ödenmemiş Sermaye (-)", "540": "Yasal Yedekler", "570": "Geçmiş Yıllar Kârları", "580": "Geçmiş Yıllar Zararları (-)",
  "590": "Dönem Net Kârı", "591": "Dönem Net Zararı (-)",
};

const AKTIF = [
  { no: "I", ad: "DÖNEN VARLIKLAR", gruplar: [
    ["A", "Hazır Değerler", "10"], ["B", "Menkul Kıymetler", "11"], ["C", "Ticari Alacaklar", "12"], ["D", "Diğer Alacaklar", "13"],
    ["E", "Stoklar", "15"], ["F", "Yıllara Yaygın İnşaat ve Onarım Maliyetleri", "17"], ["G", "Gelecek Aylara Ait Giderler ve Gelir Tahakkukları", "18"], ["H", "Diğer Dönen Varlıklar", "19"]] },
  { no: "II", ad: "DURAN VARLIKLAR", gruplar: [
    ["A", "Ticari Alacaklar", "22"], ["B", "Diğer Alacaklar", "23"], ["C", "Mali Duran Varlıklar", "24"], ["D", "Maddi Duran Varlıklar", "25"],
    ["E", "Maddi Olmayan Duran Varlıklar", "26"], ["F", "Özel Tükenmeye Tabi Varlıklar", "27"], ["G", "Gelecek Yıllara Ait Giderler ve Gelir Tahakkukları", "28"], ["H", "Diğer Duran Varlıklar", "29"]] },
];
const PASIF = [
  { no: "III", ad: "KISA VADELİ YABANCI KAYNAKLAR", gruplar: [
    ["A", "Mali Borçlar", "30"], ["B", "Ticari Borçlar", "32"], ["C", "Diğer Borçlar", "33"], ["D", "Alınan Avanslar", "34"],
    ["E", "Yıllara Yaygın İnşaat ve Onarım Hakedişleri", "35"], ["F", "Ödenecek Vergi ve Diğer Yükümlülükler", "36"], ["G", "Borç ve Gider Karşılıkları", "37"],
    ["H", "Gelecek Aylara Ait Gelirler ve Gider Tahakkukları", "38"], ["I", "Diğer Kısa Vadeli Yabancı Kaynaklar", "39"]] },
  { no: "IV", ad: "UZUN VADELİ YABANCI KAYNAKLAR", gruplar: [
    ["A", "Mali Borçlar", "40"], ["B", "Ticari Borçlar", "42"], ["C", "Diğer Borçlar", "43"], ["D", "Alınan Avanslar", "44"],
    ["E", "Borç ve Gider Karşılıkları", "47"], ["F", "Gelecek Yıllara Ait Gelirler ve Gider Tahakkukları", "48"], ["G", "Diğer Uzun Vadeli Yabancı Kaynaklar", "49"]] },
  { no: "V", ad: "ÖZKAYNAKLAR", gruplar: [
    ["A", "Ödenmiş Sermaye", "50"], ["B", "Sermaye Yedekleri", "52"], ["C", "Kâr Yedekleri", "54"], ["D", "Geçmiş Yıllar Kârları", "57"],
    ["E", "Geçmiş Yıllar Zararları (-)", "58"], ["F", "Dönem Net Kârı (Zararı)", "59"]] },
];

const fmt = (n) => (Math.abs(n) < 0.005 ? "—" : Number(n).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

// Haftalık bilanço tarihleri: bugün + son 12 haftanın pazar günleri (hafta sonu)
function weekDates() {
  const out = [{ v: iso(new Date()), l: "Bugün (güncel)" }];
  const d = new Date();
  d.setDate(d.getDate() - ((d.getDay() + 7) % 7 || 7));
  for (let i = 0; i < 12; i++) {
    out.push({ v: iso(d), l: d.toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" }) + " (hafta sonu)" });
    d.setDate(d.getDate() - 7);
  }
  return out;
}

// Hesap bakiyelerini (borç - alacak) bilanço kalemlerine çevirir
function build(data) {
  const acc = {};
  (data?.hesaplar || []).forEach((h) => { acc[h.kod] = Number(h.bakiye); });
  // Kapanış kaydı yapılmadığı için dönem sonucu gelir tablosu hesaplarından hesaplanır
  const donem = Number(data?.donem_kari || 0);
  const gecmis = Number(data?.gecmis_kar || 0);
  if (donem >= 0) acc["590"] = (acc["590"] || 0) - donem; else acc["591"] = (acc["591"] || 0) - donem;
  if (gecmis > 0) acc["570"] = (acc["570"] || 0) - gecmis; else if (gecmis < 0) acc["580"] = (acc["580"] || 0) - gecmis;
  return acc;
}

function side(sections, acc, sign) {
  return sections.map((s) => {
    const gruplar = s.gruplar.map(([harf, ad, pre]) => {
      const kalemler = Object.keys(acc).filter((k) => k.startsWith(pre)).sort().map((k) => ({ kod: k, ad: AD[k] || `${k} hesabı`, tutar: sign * acc[k] }));
      return { harf, ad, kalemler, toplam: kalemler.reduce((t, x) => t + x.tutar, 0) };
    });
    return { ...s, gruplar, toplam: gruplar.reduce((t, g) => t + g.toplam, 0) };
  });
}

export default function Bilanco({ firm }) {
  const dates = useMemo(() => weekDates(), []);
  const [tarih, setTarih] = useState(dates[0].v);
  const [cur, setCur] = useState(null);
  const [prev, setPrev] = useState(null);
  const [err, setErr] = useState("");
  const [names, setNames] = useState({});

  // Hesap adları: Tek Düzen Hesap Planı bilgi tabanından
  useEffect(() => {
    supabase.from("hesap_plani").select("kod, ad").then(({ data }) => {
      const m = {}; (data || []).forEach((h) => { m[h.kod] = h.ad; }); setNames(m);
    });
  }, []);

  const prevDate = useMemo(() => { const d = new Date(tarih + "T12:00:00"); d.setDate(d.getDate() - 7); return iso(d); }, [tarih]);

  useEffect(() => {
    setCur(null); setErr("");
    Promise.all([
      supabase.rpc("bilanco", { fid: firm.firm_id, tarih }),
      supabase.rpc("bilanco", { fid: firm.firm_id, tarih: prevDate }),
    ]).then(([a, b]) => {
      if (a.error) return setErr("Bilanço hazırlanamadı.");
      setCur(build(a.data)); setPrev(build(b.data));
    });
  }, [firm.firm_id, tarih, prevDate]);

  const view = useMemo(() => {
    if (!cur) return null;
    const ak = side(AKTIF, cur, 1), pk = side(PASIF, cur, -1);
    const akp = side(AKTIF, prev || {}, 1), pkp = side(PASIF, prev || {}, -1);
    const tA = ak.reduce((t, s) => t + s.toplam, 0), tP = pk.reduce((t, s) => t + s.toplam, 0);
    const tAp = akp.reduce((t, s) => t + s.toplam, 0), tPp = pkp.reduce((t, s) => t + s.toplam, 0);
    return { ak, pk, akp, pkp, tA, tP, tAp, tPp };
  }, [cur, prev]);

  const longDate = new Date(tarih + "T12:00:00").toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" });
  const prevLabel = new Date(prevDate + "T12:00:00").toLocaleDateString("tr-TR", { day: "2-digit", month: "2-digit", year: "numeric" });
  const curLabel = new Date(tarih + "T12:00:00").toLocaleDateString("tr-TR", { day: "2-digit", month: "2-digit", year: "numeric" });

  function Side({ title, list, plist, total, ptotal }) {
    return (
      <div className="bl-side">
        <div className="bl-row bl-head"><span>{title}</span><span>{curLabel}</span><span>{prevLabel}</span></div>
        {list.map((s, i) => (
          <div key={s.no}>
            <div className="bl-row bl-sec"><span>{s.no}. {s.ad}</span><span>{fmt(s.toplam)}</span><span>{fmt(plist[i].toplam)}</span></div>
            {s.gruplar.map((g, j) => {
              const pg = plist[i].gruplar[j];
              if (Math.abs(g.toplam) < 0.005 && Math.abs(pg.toplam) < 0.005) return null;
              const kodlar = Array.from(new Set([...g.kalemler.map((x) => x.kod), ...pg.kalemler.map((x) => x.kod)])).sort();
              return (
                <div key={g.harf}>
                  <div className="bl-row bl-grp"><span>{g.harf}. {g.ad}</span><span>{fmt(g.toplam)}</span><span>{fmt(pg.toplam)}</span></div>
                  {kodlar.map((kod) => {
                    const c = g.kalemler.find((x) => x.kod === kod);
                    const p = pg.kalemler.find((x) => x.kod === kod);
                    return (
                      <div key={kod} className="bl-row bl-acc">
                        <span>{kod} {names[kod] || AD[kod] || `${kod} hesabı`}</span><span>{fmt(c?.tutar || 0)}</span><span>{fmt(p?.tutar || 0)}</span>
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        ))}
        <div className="bl-row bl-total"><span>{title} TOPLAMI</span><span>{fmt(total)}</span><span>{fmt(ptotal)}</span></div>
      </div>
    );
  }

  return (
    <>
      <div className="row no-print">
        <select className="input grow" aria-label="Bilanço tarihi" value={tarih} onChange={(e) => setTarih(e.target.value)}>
          {dates.map((d) => <option key={d.v} value={d.v}>{d.l}</option>)}
        </select>
        <button className="btn small" onClick={() => window.print()}>Yazdır / PDF</button>
      </div>
      {err ? <p className="error">{err}</p> : null}
      {!view ? <p className="empty">Bilanço hazırlanıyor…</p> : (
        <div className="card bl-doc">
          <div className="bl-title">
            <b>{firm.firm_name}</b>
            <span>{longDate} TARİHLİ BİLANÇO</span>
            <span className="small">Tek Düzen Hesap Planı · TL</span>
          </div>
          <Side title="AKTİF (VARLIKLAR)" list={view.ak} plist={view.akp} total={view.tA} ptotal={view.tAp} />
          <Side title="PASİF (KAYNAKLAR)" list={view.pk} plist={view.pkp} total={view.tP} ptotal={view.tPp} />
          <p className={Math.abs(view.tA - view.tP) < 0.01 ? "ok" : "error"} style={{ fontSize: 12 }}>
            {Math.abs(view.tA - view.tP) < 0.01 ? "✓ Aktif toplamı pasif toplamına eşit." : `Uyarı: aktif ve pasif arasında ${fmt(view.tA - view.tP)} fark var.`}
          </p>
          <p className="small" style={{ margin: 0 }}>
            Geçici (dönem içi) bilançodur: amortisman, reeskont, karşılık ve dönem sonu kapanış kayıtları henüz yapılmamıştır; dönem net kârı vergi öncesidir.
            Biçim, Muhasebe Sistemi Uygulama Genel Tebliği'nin bilanço şablonuna göredir. Resmi beyan için mali müşavir onayı gerekir.
          </p>
        </div>
      )}
    </>
  );
}
