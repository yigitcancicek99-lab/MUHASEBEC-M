import { useCallback, useEffect, useState } from "react";
import { supabase, tl, STATUS, KINDS } from "../supabase";
import { Header, Icon } from "../ui";
import SoruKarti from "./SoruKarti";

const dayLabel = (d) => {
  const t = new Date(); t.setHours(0, 0, 0, 0);
  const x = new Date(d); x.setHours(0, 0, 0, 0);
  const diff = (t - x) / 864e5;
  if (diff === 0) return "Bugün";
  if (diff === 1) return "Dün";
  return x.toLocaleDateString("tr-TR", { day: "numeric", month: "long" });
};

export default function Gonderdiklerim({ firm, user, limit }) {
  const [docs, setDocs] = useState(null);
  const [questions, setQuestions] = useState([]);

  const load = useCallback(async () => {
    const { data } = await supabase
      .from("documents")
      .select("id, created_at, status, kind, note, extracted, vehicles(plate)")
      .eq("firm_id", firm.firm_id)
      .eq("uploaded_by", user.id)
      .order("created_at", { ascending: false })
      .limit(100);
    setDocs(data || []);
    const ids = (data || []).filter((d) => d.status === "soru").map((d) => d.id);
    if (ids.length) {
      const { data: qs } = await supabase.from("questions").select("*").in("document_id", ids).eq("status", "acik");
      setQuestions(qs || []);
    } else setQuestions([]);
  }, [firm.firm_id, user.id]);

  useEffect(() => { load(); }, [load]);

  if (!docs) return <div className="page"><p className="empty">Yükleniyor…</p></div>;

  const monthStart = new Date(); monthStart.setDate(1); monthStart.setHours(0, 0, 0, 0);
  const monthTotal = docs
    .filter((d) => new Date(d.created_at) >= monthStart && d.status === "kaydedildi" && d.kind !== "satis_faturasi")
    .reduce((s, d) => s + (Number(d.extracted?.total) || 0), 0);

  const groups = [];
  for (const d of docs) {
    const label = dayLabel(d.created_at);
    if (!groups.length || groups[groups.length - 1].label !== label) groups.push({ label, items: [] });
    groups[groups.length - 1].items.push(d);
  }

  return (
    <div className="page">
      <Header eyebrow={firm.firm_name} title="Gönderdiklerim" />
      <div className="card" style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        <div className="stack">
          <span className="small">{new Date().toLocaleDateString("tr-TR", { month: "long" })} ayı kayıtlı harcaman</span>
          <span style={{ fontSize: 22, fontWeight: 700 }}>{tl(monthTotal)}</span>
        </div>
        {limit ? (
          <div className="stack" style={{ alignItems: "flex-end" }}>
            <span className="small">Limit</span>
            <span style={{ fontWeight: 600 }}>{tl(limit)}</span>
          </div>
        ) : null}
      </div>

      {questions.map((q) => (
        <SoruKarti key={q.id} q={q} doc={docs.find((d) => d.id === q.document_id)} userId={user.id} onAnswered={load} />
      ))}

      {docs.length === 0 ? <p className="empty">Henüz fiş göndermedin. "Fiş çek"ten ilkini gönder.</p> : null}

      {groups.map((g) => (
        <div key={g.label} className="stack" style={{ gap: 10 }}>
          <span className="section-label">{g.label}</span>
          {g.items.map((d) => {
            const s = STATUS[d.status] || STATUS.bekliyor;
            const ex = d.extracted || {};
            const kind = KINDS.find((k) => k.v === d.kind)?.l;
            return (
              <div key={d.id} className="card" style={{ padding: 14 }}>
                <div className="item">
                  <div className="thumb" style={{ display: "flex", alignItems: "center", justifyContent: "center" }}><Icon.receipt size={22} color="#6b7280" /></div>
                  <div className="stack grow" style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ fontWeight: 600, fontSize: 14 }}>{ex.vendor || kind}</span>
                    <span className="small">
                      {[ex.category, d.vehicles?.plate, new Date(d.created_at).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })].filter(Boolean).join(" · ")}
                    </span>
                  </div>
                  <div className="stack" style={{ alignItems: "flex-end" }}>
                    <span className="amount">{ex.total != null ? tl(ex.total) : ""}</span>
                    <span className={"pill " + s.cls}>{s.label}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
