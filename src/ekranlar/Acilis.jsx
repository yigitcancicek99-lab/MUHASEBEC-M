import { useEffect, useState } from "react";
import { supabase, tl } from "../supabase";

// Uygulamaya başlamadan önceki durum: tek seferde girilir, asistan "açılış kaydı"na çevirir.
const parseTL = (s) => {
  if (s === "" || s == null) return 0;
  const n = Number(String(s).replace(/\s/g, "").replace(/\./g, "").replace(",", "."));
  return isNaN(n) ? NaN : n;
};
const firstOfMonth = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
};

function Rows({ title, hint, rows, setRows, nameLabel, valueLabel, nameKey = "name", valueKey = "amount" }) {
  const upd = (i, k, v) => setRows(rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  return (
    <div className="stack" style={{ gap: 8 }}>
      <span style={{ fontWeight: 600, fontSize: 13 }}>{title}</span>
      {hint ? <span className="small">{hint}</span> : null}
      {rows.map((r, i) => (
        <div key={i} className="row">
          <input className="input grow" aria-label={nameLabel} placeholder={nameLabel} value={r[nameKey]} onChange={(e) => upd(i, nameKey, e.target.value)} />
          <input className="input" style={{ width: 130 }} aria-label={valueLabel} inputMode="decimal" placeholder="₺" value={r[valueKey]} onChange={(e) => upd(i, valueKey, e.target.value)} />
          <button type="button" className="btn small" aria-label="Satırı sil" onClick={() => setRows(rows.filter((_, j) => j !== i))}>×</button>
        </div>
      ))}
      <button type="button" className="btn small" style={{ alignSelf: "flex-start" }} onClick={() => setRows([...rows, { [nameKey]: "", [valueKey]: "" }])}>+ Satır ekle</button>
    </div>
  );
}

export default function Acilis({ firm, toast }) {
  const [existing, setExisting] = useState(undefined);
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState(firstOfMonth());
  const [kasa, setKasa] = useState("");
  const [banka, setBanka] = useState("");
  const [stok, setStok] = useState("");
  const [krediler, setKrediler] = useState("");
  const [alacaklar, setAlacaklar] = useState([{ name: "", amount: "" }]);
  const [borclar, setBorclar] = useState([{ name: "", amount: "" }]);
  const [tasitlar, setTasitlar] = useState([]);
  const [demirbaslar, setDemirbaslar] = useState([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function load() {
    const { data } = await supabase
      .from("journal_entries")
      .select("id, entry_date, journal_lines(account_code, account_name, debit, credit)")
      .eq("firm_id", firm.firm_id)
      .eq("entry_type", "acilis")
      .maybeSingle();
    setExisting(data || null);
  }
  useEffect(() => { load(); }, [firm.firm_id]); // eslint-disable-line

  const clean = (rows, nk, vk) => rows.filter((r) => String(r[nk] || "").trim() && parseTL(r[vk]) > 0).map((r) => ({ [nk]: r[nk].trim(), [vk]: parseTL(r[vk]) }));

  async function save(e) {
    e.preventDefault();
    setErr("");
    const nums = [kasa, banka, stok, krediler].map(parseTL);
    const lists = [alacaklar, borclar].flatMap((l) => l.map((r) => parseTL(r.amount))).concat(tasitlar.map((r) => parseTL(r.value)), demirbaslar.map((r) => parseTL(r.value)));
    if ([...nums, ...lists].some((n) => isNaN(n) || n < 0)) return setErr("Tutarları sadece rakamla yaz, ör. 25.000 veya 1.250,50");
    const p = {
      date,
      kasa: nums[0], banka: nums[1], stok: nums[2], krediler: nums[3],
      alacaklar: clean(alacaklar, "name", "amount"),
      borclar: clean(borclar, "name", "amount"),
      tasitlar: clean(tasitlar, "plate", "value"),
      demirbaslar: clean(demirbaslar, "name", "value"),
    };
    if (existing && !window.confirm("Mevcut açılış kaydı silinip bu bilgilerle yeniden oluşturulacak. Devam?")) return;
    setBusy(true);
    const { error } = await supabase.rpc("save_opening", { fid: firm.firm_id, p });
    setBusy(false);
    if (error) return setErr(error.message.includes("en az bir") ? "En az bir tutar gir." : "Kaydedilemedi: " + error.message);
    toast("Açılış kaydı oluşturuldu.");
    setOpen(false);
    load();
  }

  if (existing === undefined) return null;

  const lines = existing?.journal_lines || [];
  const total = lines.reduce((s, l) => s + Number(l.debit), 0);

  return (
    <div className="card">
      <h2>Açılış bakiyeleri</h2>
      {existing ? (
        <>
          <p className="sub" style={{ fontSize: 13 }}>
            {new Date(existing.entry_date).toLocaleDateString("tr-TR", { dateStyle: "long" })} itibarıyla devreden durum kayıtlı (toplam varlık {tl(total)}).
          </p>
          <div className="stack" style={{ gap: 4 }}>
            {lines.map((l, i) => (
              <div key={i} className="row" style={{ fontSize: 13, paddingLeft: Number(l.credit) > 0 ? 16 : 0 }}>
                <span style={{ width: 34, color: "var(--accent)", fontWeight: 600 }}>{l.account_code}</span>
                <span className="grow">{l.account_name}</span>
                <span className="amount" style={{ fontSize: 13 }}>{tl(Number(l.debit) || Number(l.credit))}</span>
              </div>
            ))}
          </div>
        </>
      ) : (
        <p className="sub" style={{ fontSize: 13 }}>Uygulamayı kullanmaya başlamadan önceki durumu bir kez gir: kasa, banka, alacaklar, borçlar, araçlar ve demirbaşlar. Raporlar ilk günden doğru başlar.</p>
      )}
      {!open ? (
        <button className="btn" onClick={() => setOpen(true)}>{existing ? "Açılışı düzelt" : "Açılış bakiyelerini gir"}</button>
      ) : (
        <form className="stack" style={{ gap: 14 }} onSubmit={save}>
          <label className="field" htmlFor="od">Başlangıç tarihi
            <input id="od" className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            <span className="small">Genellikle ayın ya da yılın ilk günü. Bu tarihteki durumu yaz.</span>
          </label>
          <div className="grid2">
            <label className="field" htmlFor="ok">Kasadaki nakit<input id="ok" className="input" inputMode="decimal" placeholder="₺" value={kasa} onChange={(e) => setKasa(e.target.value)} /></label>
            <label className="field" htmlFor="ob">Banka bakiyeleri<input id="ob" className="input" inputMode="decimal" placeholder="₺" value={banka} onChange={(e) => setBanka(e.target.value)} /></label>
            <label className="field" htmlFor="os">Elindeki stok (satılacak mal)<input id="os" className="input" inputMode="decimal" placeholder="₺" value={stok} onChange={(e) => setStok(e.target.value)} /></label>
            <label className="field" htmlFor="ocr">Kalan kredi borcu<input id="ocr" className="input" inputMode="decimal" placeholder="₺" value={krediler} onChange={(e) => setKrediler(e.target.value)} /></label>
          </div>
          <Rows title="Alacaklar (sana borçlu olanlar)" rows={alacaklar} setRows={setAlacaklar} nameLabel="Müşteri" valueLabel="Tutar" />
          <Rows title="Borçlar (senin borçlu oldukların)" rows={borclar} setRows={setBorclar} nameLabel="Tedarikçi" valueLabel="Tutar" />
          <Rows title="Araçlar" hint="Bugünkü yaklaşık değeriyle" rows={tasitlar} setRows={setTasitlar} nameLabel="Plaka" valueLabel="Değer" nameKey="plate" valueKey="value" />
          <Rows title="Demirbaşlar" hint="Bilgisayar, makine, mobilya vb." rows={demirbaslar} setRows={setDemirbaslar} nameLabel="Ne" valueLabel="Değer" nameKey="name" valueKey="value" />
          <p className="small" style={{ margin: 0 }}>Varlıklarla borçlar arasındaki fark otomatik olarak sermayeye yazılır. Müşavirin varsa rakamları ondan almak en doğrusu.</p>
          {err ? <p className="error">{err}</p> : null}
          <div className="row">
            <button type="button" className="btn grow" onClick={() => setOpen(false)} disabled={busy}>Vazgeç</button>
            <button className="btn primary grow" disabled={busy}>{busy ? "Kaydediliyor…" : "Açılışı kaydet"}</button>
          </div>
        </form>
      )}
    </div>
  );
}
