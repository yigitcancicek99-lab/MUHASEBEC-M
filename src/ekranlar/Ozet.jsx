import { useEffect, useState } from "react";
import { supabase, tl } from "../supabase";
import { Header } from "../ui";

// Patronun ana ekranı. CFO yorumu asistan tarafından yazıldığında en üstte görünür.
export default function Ozet({ firm, user, canRequest = false }) {
  const [d, setD] = useState(null);
  const [busy, setBusy] = useState(false);
  const [tick, setTick] = useState(0);

  async function requestInsight() {
    setBusy(true);
    await supabase.from("cfo_requests").insert({ firm_id: firm.firm_id, requested_by: user.id });
    setBusy(false);
    setTick((t) => t + 1);
  }

  useEffect(() => {
    (async () => {
      const start = new Date(); start.setDate(1); start.setHours(0, 0, 0, 0);
      const monthStart = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, "0")}-01`;
      const [docs, insight, lines, pend] = await Promise.all([
        supabase.from("documents").select("status, kind, extracted, created_at").eq("firm_id", firm.firm_id).gte("created_at", start.toISOString()),
        supabase.from("cfo_insights").select("content, period, created_at").eq("firm_id", firm.firm_id).order("created_at", { ascending: false }).limit(1),
        supabase.from("journal_lines").select("account_code, debit, credit, journal_entries!inner(entry_date)").eq("firm_id", firm.firm_id).gte("journal_entries.entry_date", monthStart),
        supabase.from("cfo_requests").select("id", { count: "exact", head: true }).eq("firm_id", firm.firm_id).is("done_at", null),
      ]);
      const L = lines.data || [];
      const sum = (pred, f) => L.filter((l) => pred(l.account_code)).reduce((s, l) => s + Number(f(l)), 0);
      // Tek Düzen Hesap Planı: 60 satışlar ve 64 diğer gelirler (eksi 61 indirimler) gelir;
      // 62-63, 65-66, 68 ve 70-78 gider/maliyet hesaplarıdır.
      const gelir = sum((c) => /^(60|64)/.test(c), (l) => l.credit - l.debit) - sum((c) => /^61/.test(c), (l) => l.debit - l.credit);
      const gider = sum((c) => /^(62|63|65|66|68|7[0-8])/.test(c), (l) => l.debit - l.credit);
      setD({ docs: docs.data || [], insight: insight.data?.[0], gelir, gider, pending: (pend.count || 0) > 0 });
    })();
  }, [firm.firm_id, tick]);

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
          <>
            <p style={{ margin: 0, fontSize: 14, lineHeight: 1.55, whiteSpace: "pre-line" }}>{d.insight.content}</p>
            <span className="small">{new Date(d.insight.created_at).toLocaleString("tr-TR", { dateStyle: "medium", timeStyle: "short" })}</span>
          </>
        ) : (
          <p className="sub" style={{ fontSize: 13 }}>Asistan her pazartesi haftalık yorum yazar. İstediğin an yeni bir yorum da isteyebilirsin.</p>
        )}
        {canRequest ? (
          d.pending ? (
            <p className="small" style={{ margin: 0 }}>Yorum istendi; asistan bir sonraki turda (en geç 1 saat içinde, mesai saatlerinde) yazacak.</p>
          ) : (
            <button className="btn" onClick={requestInsight} disabled={busy}>{busy ? "İsteniyor…" : "Güncel yorum iste"}</button>
          )
        ) : null}
      </div>
    </div>
  );
}
