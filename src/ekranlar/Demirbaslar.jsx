import { useCallback, useEffect, useState } from "react";
import { supabase, tl } from "../supabase";

// Firmanın demirbaşları: kayıtlı olanlar + asistanın işlemesini bekleyen yeni alımlar.
// Yeni alım "Elle gir > Demirbaş alımı" ile ya da faturasının fotoğrafıyla gelir; deftere asistan işler.
export default function Demirbaslar({ firm, onAdd }) {
  const [rows, setRows] = useState(null);
  const [pending, setPending] = useState([]);

  const load = useCallback(async () => {
    const { data } = await supabase
      .from("fixed_assets")
      .select("id, name, acquisition_date, cost, useful_life_years, from_opening")
      .eq("firm_id", firm.firm_id)
      .order("acquisition_date", { ascending: false });
    setRows(data || []);
    const { data: p } = await supabase
      .from("documents")
      .select("id, extracted, status, created_at")
      .eq("firm_id", firm.firm_id)
      .eq("kind", "manuel")
      .in("status", ["bekliyor", "isleniyor", "soru"])
      .eq("extracted->>direction", "demirbas");
    setPending(p || []);
  }, [firm.firm_id]);

  useEffect(() => { load(); }, [load]);
  if (rows === null) return null;

  const total = rows.reduce((s, r) => s + Number(r.cost), 0);
  const yearly = rows.reduce((s, r) => s + (r.useful_life_years ? Number(r.cost) / r.useful_life_years : 0), 0);

  return (
    <div className="card">
      <div className="row">
        <h2 className="grow">Demirbaşlar</h2>
        <span className="small">{rows.length} kalem · {tl(total)}</span>
      </div>
      {rows.length === 0 && pending.length === 0 ? (
        <p className="sub" style={{ fontSize: 13 }}>Kayıtlı demirbaş yok. Önceden olanları "Açılış bakiyeleri"nden, yeni alımları aşağıdan ekle.</p>
      ) : null}
      {rows.map((r) => (
        <div key={r.id} className="row" style={{ fontSize: 14, alignItems: "flex-start" }}>
          <div className="stack grow">
            <span style={{ fontWeight: 600 }}>{r.name}</span>
            <span className="small">
              {new Date(r.acquisition_date).toLocaleDateString("tr-TR", { dateStyle: "medium" })}
              {r.from_opening ? " · açılıştan" : ""}
              {r.useful_life_years ? ` · ${r.useful_life_years} yıl, yıllık amortisman ${tl(Number(r.cost) / r.useful_life_years)}` : " · kullanım ömrü girilmedi"}
            </span>
          </div>
          <span className="amount">{tl(r.cost)}</span>
        </div>
      ))}
      {pending.map((p) => (
        <div key={p.id} className="row" style={{ fontSize: 14 }}>
          <div className="stack grow">
            <span style={{ fontWeight: 600 }}>{p.extracted?.description}</span>
            <span className="small">{p.status === "soru" ? "Asistanın sorusu var" : "Asistanın işlemesi bekleniyor"}</span>
          </div>
          <span className="amount">{tl(p.extracted?.total)}</span>
        </div>
      ))}
      {yearly > 0 ? <p className="small" style={{ margin: 0 }}>Yıllık toplam amortisman yaklaşık {tl(yearly)} (normal yöntem). Kesin oranları müşavirin ya da asistan GİB listesinden teyit eder.</p> : null}
      {onAdd ? <button className="btn" onClick={onAdd}>Yeni demirbaş alımı ekle</button> : null}
      <p className="small" style={{ margin: 0 }}>Faturası varsa "Fiş çek"ten fotoğrafını göndermen yeterli; asistan demirbaş olduğunu anlar.</p>
    </div>
  );
}
