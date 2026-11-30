import { useEffect, useState } from "react";
import { supabase } from "../supabase";
import { Header } from "../ui";

// Fişi olmayan işlemler: belgesiz gider, nakit tahsilat, havale, kesilen fatura vb.
// Kayıt fotoğraflı fiş gibi dijital muhasebeciye gider; hesap kodunu o seçer.
const TYPES = [
  { v: "gider", l: "Gider / harcama" },
  { v: "gelir", l: "Gelir / satış" },
  { v: "tahsilat", l: "Tahsilat (bana ödendi)" },
  { v: "odeme", l: "Ödeme (ben ödedim)" },
  { v: "demirbas", l: "Demirbaş alımı (bilgisayar, makine, mobilya…)" },
];
const METHODS = [
  { v: "nakit", l: "Nakit" },
  { v: "banka", l: "Banka / havale" },
  { v: "kart", l: "Kredi kartı" },
  { v: "vadeli", l: "Henüz ödenmedi (vadeli)" },
];
const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const parseTL = (s) => {
  const n = Number(String(s).replace(/\s/g, "").replace(/\./g, "").replace(",", "."));
  return isNaN(n) ? NaN : n;
};

export default function ElleGir({ firm, user, toast, onDone, initialType = "gider" }) {
  const [f, setF] = useState({ life: "", type: initialType, date: today(), amount: "", vat: "20", method: "nakit", counterparty: "", description: "", vehicle_id: "" });
  const [vehicles, setVehicles] = useState([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  useEffect(() => {
    supabase.from("vehicles").select("id, plate").eq("firm_id", firm.firm_id).order("plate").then(({ data }) => setVehicles(data || []));
  }, [firm.firm_id]);

  const hasVat = f.type === "gider" || f.type === "gelir" || f.type === "demirbas";
  const isAsset = f.type === "demirbas";
  const needsParty = f.type === "tahsilat" || f.type === "odeme";

  async function save(e) {
    e.preventDefault();
    setErr("");
    const total = parseTL(f.amount);
    if (!(total > 0)) return setErr("Tutarı yaz, ör. 1.250,00");
    if (f.description.trim().length < 3) return setErr("Ne olduğunu kısaca yaz.");
    if (needsParty && !f.counterparty.trim()) return setErr("Kimden alındı / kime ödendi?");
    if (f.date > today()) return setErr("İleri tarihli kayıt girilemez.");
    const life = f.life === "" ? null : Number(f.life);
    if (isAsset && life !== null && !(life >= 1 && life <= 50)) return setErr("Kullanım ömrünü yıl olarak yaz (1-50) ya da boş bırak.");
    setBusy(true);
    const { error } = await supabase.from("documents").insert({
      firm_id: firm.firm_id,
      uploaded_by: user.id,
      storage_path: null,
      kind: "manuel",
      vehicle_id: f.vehicle_id || null,
      note: f.description.trim(),
      extracted: {
        source: "manuel",
        direction: f.type,
        date: f.date,
        total,
        vat_rate: hasVat ? Number(f.vat) : null,
        payment_method: f.method,
        vendor: f.counterparty.trim() || null,
        description: f.description.trim(),
        has_document: false,
        ...(isAsset ? { useful_life: life } : {}),
      },
    });
    setBusy(false);
    if (error) return setErr("Kaydedilemedi, tekrar dene.");
    toast("Kaydedildi. Dijital muhasebecin sıradaki turda deftere işleyecek.");
    onDone?.();
  }

  return (
    <form className="page" onSubmit={save}>
      <Header eyebrow={firm.firm_name} title="Elle gir" />
      <p className="sub" style={{ marginTop: -8 }}>Fişi ya da faturası olmayan işlemler için. Hesabı asistan seçer.</p>
      <div className="card">
        <label className="field" htmlFor="t">Ne oldu?
          <select id="t" className="input" value={f.type} onChange={set("type")}>
            {TYPES.map((t) => <option key={t.v} value={t.v}>{t.l}</option>)}
          </select>
        </label>
        <div className="grid2">
          <label className="field" htmlFor="d">Tarih<input id="d" className="input" type="date" max={today()} value={f.date} onChange={set("date")} /></label>
          <label className="field" htmlFor="a">Tutar (₺, KDV dahil)<input id="a" className="input" inputMode="decimal" placeholder="0,00" value={f.amount} onChange={set("amount")} /></label>
        </div>
        <div className="grid2">
          {hasVat ? (
            <label className="field" htmlFor="v">KDV oranı
              <select id="v" className="input" value={f.vat} onChange={set("vat")}>
                {["20", "10", "1", "0"].map((r) => <option key={r} value={r}>%{r}</option>)}
                <option value="-1">Bilmiyorum</option>
              </select>
            </label>
          ) : null}
          <label className="field" htmlFor="m">Ödeme şekli
            <select id="m" className="input" value={f.method} onChange={set("method")}>
              {METHODS.filter((m) => !(needsParty && m.v === "vadeli")).map((m) => <option key={m.v} value={m.v}>{m.l}</option>)}
            </select>
          </label>
        </div>
        <label className="field" htmlFor="c">{needsParty ? "Kimden / kime" : "Firma veya kişi (varsa)"}
          <input id="c" className="input" placeholder="ör. ABC İnşaat" value={f.counterparty} onChange={set("counterparty")} />
        </label>
        <label className="field" htmlFor="ds">{isAsset ? "Demirbaşın adı" : "Açıklama"}
          <input id="ds" className="input" placeholder={isAsset ? "ör. Dizüstü bilgisayar (Lenovo)" : "ör. Depo için nalbur alışverişi"} value={f.description} onChange={set("description")} />
        </label>
        {isAsset ? (
          <label className="field" htmlFor="lf">Kullanım ömrü (yıl, biliyorsan)
            <input id="lf" className="input" inputMode="numeric" placeholder="Boş bırakırsan asistan GİB listesinden bulur" value={f.life} onChange={set("life")} />
          </label>
        ) : null}
        {vehicles.length ? (
          <label className="field" htmlFor="vh">Araç (varsa)
            <select id="vh" className="input" value={f.vehicle_id} onChange={set("vehicle_id")}>
              <option value="">Araç yok</option>
              {vehicles.map((v) => <option key={v.id} value={v.id}>{v.plate}</option>)}
            </select>
          </label>
        ) : null}
        {f.type === "gider" || isAsset ? <p className="small" style={{ margin: 0 }}>Belgesi olmayan gider vergide gider yazılamayabilir; kayıt "belgesiz" olarak işaretlenir ve müşavir bunu görür.</p> : null}
        {err ? <p className="error">{err}</p> : null}
        <div className="row">
          {onDone ? <button type="button" className="btn grow" onClick={onDone} disabled={busy}>Vazgeç</button> : null}
          <button className="btn primary grow" disabled={busy}>{busy ? "Kaydediliyor…" : "Kaydet"}</button>
        </div>
      </div>
    </form>
  );
}
