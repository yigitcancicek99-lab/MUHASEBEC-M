import { useEffect, useState } from "react";
import { supabase, tl } from "../supabase";
import { Header } from "../ui";

// Patronun ana ekranı. CFO yorumu asistan tarafından yazıldığında en üstte görünür.
export default function Ozet({ firm }) {
  const [d, setD] = useState(null);

  useEffect(() => {
    (async () => {
      const start = new Date(); start.setDate(1); start.setHours(0, 0, 0, 0);
      const [docs, insight, lines] = await Promise.all([
        supabase.from("documents").select("status, kind, extracted, created_at").eq("firm_id", firm.firm_id).gte("created_at", start.toISOString()),
        supabase.from("cfo_insights").select("content, period, created_at").eq("firm_id", firm.firm_id).order("created_at", { ascending: false }).limit(1),
        supabase.from("journal_lines").select("account_code, debit, credit, journal_entries!inner(entry_date)").eq("firm_id", firm.firm_id).gte("journal_entries.entry_date", start.toISOString().slice(0, 10)),
      ]);
      const L = lines.data || [];
      const sum = (pred, f) => L.filter((l) => pred(l.account_code)).reduce((s, l) => s + Number(f(l)), 0);
      // Tek Düzen Hesap Planı: 60 satışlar ve 64 diğer gelirler (eksi 61 indirimler) gelir;
      // 62-63, 65-66, 68 ve 70-77 gider/maliyet hesaplarıdır.
      const gelir = sum((c) => /^(60|64)/.test(c), (l) => l.credit - l.debit) - sum((c) => /^61/.test(c), (l) => l.debit - l.credit);
      const gider = sum((c) => /^(62|63|65|66|68|7[0-7])/.test(c), (l) => l.debit - l.credit);
      setD({ docs: docs.data || [], insight: insight.data?.[0], gelir, gider });
    })();
  }, [firm.firm_id]);

  const month = new Date().toLocaleDateString("tr-TR", { month: "long", year: "numeric" });
  if (!d) return <div className="page"><Header eyebrow={firm.firm_name} title={month} /><p className="empty">Yükleniyor…</p></div>;

  const count = (s) => d.docs.filter((x) => x.status === s).length;
  return (
    <div className="page">
      <Header eyebrow={firm.firm_name} title={month} />
      <div className="grid2">
        <div className="kpi"><span className="small">Gelir</span><b>{tl(d.gelir)}</b></div>
        <div className="kpi"><span className="small">Gider</span><b>{tl(d.gider)}</b></div>
        <div className="kpi"><span className="small">Net</span><b>{tl(d.gelir - d.gider)}</b></div>
        <div className="kpi"><span className="small">Bu ay gelen belge</span><b>{d.docs.length}</b><span className="small">{count("kaydedildi")} kayıtlı · {count("soru")} soru · {count("bekliyor") + count("isleniyor")} sırada</span></div>
      </div>
      <div className="card accent">
        <h2 style={{ color: "#134e4a" }}>Dijital CFO'nun yorumu</h2>
        {d.insight ? (
          <p style={{ margin: 0, fontSize: 14, lineHeight: 1.55, whiteSpace: "pre-line" }}>{d.insight.content}</p>
        ) : (
          <p className="sub" style={{ fontSize: 13 }}>İlk fişler işlendikçe asistan burada harcamaların, nakit akışın ve tahsilatların hakkında yorum ve öneri yazacak.</p>
        )}
      </div>
    </div>
  );
}
