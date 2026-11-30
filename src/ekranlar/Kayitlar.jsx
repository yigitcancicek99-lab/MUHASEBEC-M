import { useEffect, useMemo, useState } from "react";
import { supabase, tl } from "../supabase";
import { Header } from "../ui";
import Bilanco from "./Bilanco";

// Tüm kayıtlar: ay seçilir, tür filtrelenir, gider dağılımı ve madde detayı görülür.
const isExpense = (c) => /^(62|63|65|66|68|7[0-8])/.test(c);
const isIncome = (c) => /^(60|64)/.test(c);
const TABS = [
  { id: "hepsi", l: "Tümü" },
  { id: "gider", l: "Giderler" },
  { id: "gelir", l: "Gelirler" },
  { id: "para", l: "Tahsilat / ödeme" },
];

function monthOptions(n = 12) {
  const out = [];
  const d = new Date(); d.setDate(1);
  for (let i = 0; i < n; i++) {
    out.push({ v: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`, l: d.toLocaleDateString("tr-TR", { month: "long", year: "numeric" }) });
    d.setMonth(d.getMonth() - 1);
  }
  return out;
}

// Kalemin görünen adı: "Genel Yönetim Giderleri (yakıt)" -> "Yakıt"
const label = (name) => {
  const m = name.match(/\(([^)]+)\)/);
  const s = m ? m[1] : name;
  return s.charAt(0).toLocaleUpperCase("tr") + s.slice(1);
};

export default function Kayitlar({ firm, toast }) {
  const months = useMemo(() => monthOptions(), []);
  const [month, setMonth] = useState(months[0].v);
  const [tab, setTab] = useState("hepsi");
  const [rows, setRows] = useState(null);
  const [open, setOpen] = useState(null);
  const [pending, setPending] = useState(0);
  const [view, setView] = useState("kayitlar");

  useEffect(() => {
    setRows(null);
    const [y, m] = month.split("-").map(Number);
    const from = `${month}-01`;
    const to = m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, "0")}-01`;
    (async () => {
      const { data } = await supabase
        .from("journal_entries")
        .select("id, entry_no, entry_date, description, entry_type, document_id, documents(storage_path, kind, processing_note, extracted), vehicles(plate), journal_lines(account_code, account_name, debit, credit)")
        .eq("firm_id", firm.firm_id)
        .gte("entry_date", from)
        .lt("entry_date", to)
        .order("entry_date", { ascending: false })
        .order("entry_no", { ascending: false });
      setRows(data || []);
      const { count } = await supabase.from("documents").select("id", { count: "exact", head: true }).eq("firm_id", firm.firm_id).in("status", ["bekliyor", "isleniyor", "soru"]);
      setPending(count || 0);
    })();
  }, [firm.firm_id, month]);

  const enriched = useMemo(() => (rows || []).map((e) => {
    const L = e.journal_lines || [];
    const exp = L.filter((l) => isExpense(l.account_code) && Number(l.debit) > 0);
    const inc = L.filter((l) => isIncome(l.account_code) && Number(l.credit) > 0);
    const kind = e.entry_type === "acilis" ? "acilis" : exp.length ? "gider" : inc.length ? "gelir" : "para";
    const amount = kind === "gider" ? exp.reduce((s, l) => s + Number(l.debit), 0)
      : kind === "gelir" ? inc.reduce((s, l) => s + Number(l.credit), 0)
      : L.reduce((s, l) => s + Number(l.debit), 0);
    const total = L.reduce((s, l) => s + Number(l.debit), 0);
    const cat = kind === "gider" ? label(exp[0].account_name) : kind === "gelir" ? "Satış" : kind === "acilis" ? "Açılış" : L.some((l) => /^25[3-5]/.test(l.account_code) && Number(l.debit) > 0) ? "Demirbaş / araç alımı" : "Para hareketi";
    return { ...e, kind, amount, total, cat };
  }), [rows]);

  const shown = enriched.filter((e) => tab === "hepsi" || e.kind === tab);
  const sum = (k) => enriched.filter((e) => e.kind === k).reduce((s, e) => s + e.amount, 0);
  const byCat = useMemo(() => {
    const m = {};
    enriched.filter((e) => e.kind === "gider").forEach((e) => { m[e.cat] = (m[e.cat] || 0) + e.amount; });
    return Object.entries(m).sort((a, b) => b[1] - a[1]);
  }, [enriched]);
  const maxCat = byCat[0]?.[1] || 1;

  async function showPhoto(path) {
    const { data, error } = await supabase.storage.from("belgeler").createSignedUrl(path, 120);
    if (error || !data?.signedUrl) return toast("Fotoğraf bulunamadı.");
    window.open(data.signedUrl, "_blank", "noopener");
  }

  return (
    <div className="page">
      <Header eyebrow={firm.firm_name} title={view === "bilanco" ? "Bilanço" : "Kayıtlar"} />
      <div className="seg" role="tablist">
        <button role="tab" aria-selected={view === "kayitlar"} onClick={() => setView("kayitlar")}>Kayıtlar</button>
        <button role="tab" aria-selected={view === "bilanco"} onClick={() => setView("bilanco")}>Bilanço</button>
      </div>
      {view === "bilanco" ? <Bilanco firm={firm} /> : (<>
      <select className="input" aria-label="Ay" value={month} onChange={(e) => setMonth(e.target.value)}>
        {months.map((m) => <option key={m.v} value={m.v}>{m.l}</option>)}
      </select>

      {rows === null ? <p className="empty">Yükleniyor…</p> : (
        <>
          <div className="grid2">
            <div className="kpi"><span className="small">Gider (KDV hariç)</span><b>{tl(sum("gider"))}</b></div>
            <div className="kpi"><span className="small">Gelir (KDV hariç)</span><b>{tl(sum("gelir"))}</b></div>
          </div>
          {pending ? <p className="small" style={{ margin: 0 }}>{pending} belge henüz işlenmedi ya da soru bekliyor; bu listede yok.</p> : null}

          {byCat.length ? (
            <div className="card">
              <h2>Gider dağılımı</h2>
              {byCat.map(([c, v]) => (
                <div key={c} className="stack" style={{ gap: 4 }}>
                  <div className="row" style={{ fontSize: 13 }}><span className="grow">{c}</span><span className="amount" style={{ fontSize: 13 }}>{tl(v)}</span></div>
                  <div style={{ height: 8, background: "#f3f4f6", borderRadius: 4 }}><div style={{ width: `${(v / maxCat) * 100}%`, height: 8, background: "var(--accent)", borderRadius: 4 }} /></div>
                </div>
              ))}
            </div>
          ) : null}

          <div className="row" role="tablist" style={{ overflowX: "auto", gap: 6 }}>
            {TABS.map((t) => (
              <button key={t.id} role="tab" aria-selected={tab === t.id} className={"btn small" + (tab === t.id ? " primary" : "")} onClick={() => setTab(t.id)}>{t.l}</button>
            ))}
          </div>

          {shown.length === 0 ? <p className="empty">Bu ay için kayıt yok.</p> : null}
          {shown.map((e) => {
            const isOpen = open === e.id;
            const doc = e.documents;
            return (
              <div key={e.id} className="card" style={{ padding: 14, gap: 10 }}>
                <button onClick={() => setOpen(isOpen ? null : e.id)} aria-expanded={isOpen} style={{ all: "unset", cursor: "pointer", display: "flex", gap: 12, alignItems: "center" }}>
                  <div className="stack" style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ fontWeight: 600, fontSize: 14 }}>{e.description}</span>
                    <span className="small">{[new Date(e.entry_date).toLocaleDateString("tr-TR", { day: "numeric", month: "short" }), e.cat, e.vehicles?.plate].filter(Boolean).join(" · ")}</span>
                  </div>
                  <div className="stack" style={{ alignItems: "flex-end" }}>
                    <span className="amount" style={{ color: e.kind === "gelir" ? "#047857" : undefined }}>{e.kind === "gider" ? "−" : e.kind === "gelir" ? "+" : ""}{tl(e.amount)}</span>
                    {e.kind === "gider" && e.total !== e.amount ? <span className="small">KDV dahil {tl(e.total)}</span> : null}
                  </div>
                </button>
                {isOpen ? (
                  <div className="stack" style={{ gap: 6, borderTop: "1px solid var(--line)", paddingTop: 10 }}>
                    <span className="small">Yevmiye madde {e.entry_no}</span>
                    {e.journal_lines.map((l, i) => (
                      <div key={i} className="row" style={{ fontSize: 13, paddingLeft: Number(l.credit) > 0 ? 16 : 0 }}>
                        <span style={{ width: 34, color: "var(--accent)", fontWeight: 600 }}>{l.account_code}</span>
                        <span className="grow">{l.account_name}</span>
                        <span className="amount" style={{ fontSize: 13 }}>{tl(Number(l.debit) || Number(l.credit))}</span>
                      </div>
                    ))}
                    {doc?.processing_note ? <p className="small" style={{ margin: 0 }}>Asistanın notu: {doc.processing_note}</p> : null}
                    {doc?.storage_path ? <button className="btn small" style={{ alignSelf: "flex-start" }} onClick={() => showPhoto(doc.storage_path)}>Fişi gör</button> : null}
                    {doc && !doc.storage_path ? <span className="small">Elle girilmiş kayıt (belge fotoğrafı yok)</span> : null}
                  </div>
                ) : null}
              </div>
            );
          })}
        </>
      )}
      </>)}
    </div>
  );
}
