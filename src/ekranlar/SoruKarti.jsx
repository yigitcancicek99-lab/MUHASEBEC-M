import { useState } from "react";
import { supabase, tl } from "../supabase";

// Asistanın bir belge için sorduğu soru. Seçeneklerden biri ya da serbest cevap verilir.
export default function SoruKarti({ q, doc, userId, onAnswered }) {
  const [other, setOther] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const options = Array.isArray(q.options) ? q.options : [];

  async function answer(value) {
    if (!value?.trim()) return;
    setBusy(true);
    setErr("");
    const { error } = await supabase
      .from("questions")
      .update({ status: "cevaplandi", answer: value.trim(), answered_by: userId, answered_at: new Date().toISOString() })
      .eq("id", q.id);
    setBusy(false);
    if (error) return setErr("Cevap kaydedilemedi, tekrar dene.");
    onAnswered?.();
  }

  const ex = doc?.extracted || {};
  return (
    <div className="card">
      {doc ? (
        <div className="stack">
          <span style={{ fontWeight: 600, fontSize: 14 }}>
            {ex.vendor || "Belge"} {ex.total != null ? "· " + tl(ex.total) : ""}
          </span>
          <span className="small">{new Date(doc.created_at).toLocaleString("tr-TR", { dateStyle: "medium", timeStyle: "short" })}</span>
        </div>
      ) : null}
      <p style={{ margin: 0, fontSize: 16, fontWeight: 600, lineHeight: 1.35 }}>{q.question}</p>
      {q.suggestion ? <p className="sub" style={{ fontSize: 13, lineHeight: 1.5, color: "#374151" }}>{q.suggestion}</p> : null}
      {q.source_note ? <span className="small">Kaynak: {q.source_note}</span> : null}
      {options.map((o, i) => (
        <button key={i} className={"btn " + (i === 0 ? "primary" : "")} disabled={busy} onClick={() => answer(o)}>{o}</button>
      ))}
      {other ? (
        <div className="row">
          <input className="input grow" aria-label="Cevabın" value={text} onChange={(e) => setText(e.target.value)} placeholder="Cevabını yaz" />
          <button className="btn primary" disabled={busy || !text.trim()} onClick={() => answer(text)}>Gönder</button>
        </div>
      ) : (
        <button className="btn" onClick={() => setOther(true)}>Başka bir şey yaz</button>
      )}
      {err ? <p className="error">{err}</p> : null}
      <span className="small">Cevabın bu firma için kural olarak saklanır; bir dahakine asistan sormaz.</span>
    </div>
  );
}
