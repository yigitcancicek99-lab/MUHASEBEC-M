import { useCallback, useEffect, useState } from "react";
import { supabase } from "../supabase";
import { Header } from "../ui";
import SoruKarti from "./SoruKarti";

// firmIds boşsa (yönetici) görebildiği tüm firmaların açık soruları gelir
export default function Sorular({ title = "Asistanın soruları", eyebrow, firmId, userId, firmsById, onCount }) {
  const [rows, setRows] = useState(null);

  const load = useCallback(async () => {
    let q = supabase
      .from("questions")
      .select("*, documents(id, created_at, extracted, firm_id)")
      .eq("status", "acik")
      .order("created_at");
    if (firmId) q = q.eq("firm_id", firmId);
    const { data } = await q;
    setRows(data || []);
    onCount?.((data || []).length);
  }, [firmId, onCount]);

  useEffect(() => { load(); }, [load]);

  return (
    <div className="page">
      <Header eyebrow={eyebrow} title={title} />
      {rows === null ? <p className="empty">Yükleniyor…</p> : null}
      {rows?.length === 0 ? <p className="empty">Bekleyen soru yok. Asistan her şeyi kaydedebildi.</p> : null}
      {rows?.length ? <p className="sub" style={{ marginTop: -8 }}>{rows.length} kayıt cevabını bekliyor</p> : null}
      {rows?.map((q) => (
        <div key={q.id} className="stack" style={{ gap: 6 }}>
          {firmsById ? <span className="section-label">{firmsById[q.firm_id] || ""}</span> : null}
          <SoruKarti q={q} doc={q.documents} userId={userId} onAnswered={load} />
        </div>
      ))}
    </div>
  );
}
