import { useCallback, useEffect, useState } from "react";
import { supabase } from "../supabase";
import { Header } from "../ui";
import { FirmaKodu, Uyeler, Araclar, DavetLinki } from "./Firma";
import Acilis from "./Acilis";

export default function Yonetici({ user, toast, onFirmsLoaded, onOpenFirm }) {
  const [firms, setFirms] = useState(null);
  const [open, setOpen] = useState(null);
  const [form, setForm] = useState({ name: "", vkn: "", ledger_type: "bilanco", gider_secenegi: "7A" });
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const { data } = await supabase.from("firms").select("id, name, vkn, ledger_type, join_code, created_at").order("created_at", { ascending: false });
    const { data: pend } = await supabase.from("memberships").select("firm_id").eq("status", "pending");
    const counts = {};
    (pend || []).forEach((p) => { counts[p.firm_id] = (counts[p.firm_id] || 0) + 1; });
    const list = (data || []).map((f) => ({ ...f, pending: counts[f.id] || 0 }));
    setFirms(list);
    onFirmsLoaded?.(list);
  }, [onFirmsLoaded]);

  useEffect(() => { load(); }, [load]);

  async function create(e) {
    e.preventDefault();
    if (form.name.trim().length < 2) return toast("Firma adını yaz.");
    setBusy(true);
    const { data, error } = await supabase.from("firms").insert({ name: form.name.trim(), vkn: form.vkn.trim() || null, ledger_type: form.ledger_type, gider_secenegi: form.gider_secenegi }).select("id").single();
    setBusy(false);
    if (error) return toast("Firma oluşturulamadı.");
    setForm({ name: "", vkn: "", ledger_type: "bilanco", gider_secenegi: "7A" });
    await load();
    setOpen(data.id);
    toast("Firma açıldı. Patron davet linkini oluşturup patrona gönder.");
  }

  const firm = firms?.find((f) => f.id === open);
  if (firm) {
    return (
      <div className="page">
        <button className="btn small" style={{ alignSelf: "flex-start" }} onClick={() => { setOpen(null); load(); }}>← Firmalar</button>
        <Header eyebrow={firm.ledger_type === "bilanco" ? "Bilanço esası" : "İşletme defteri"} title={firm.name} />
        <button className="btn primary" onClick={() => onOpenFirm?.(firm.id)}>Firmanın panelini aç (Özet, Kayıtlar, Sorular)</button>
        <DavetLinki firmId={firm.id} firmName={firm.name} role="patron" toast={toast} />
        <DavetLinki firmId={firm.id} firmName={firm.name} role="musavir" toast={toast} />
        <FirmaKodu name={firm.name} code={firm.join_code} />
        <Acilis firm={{ firm_id: firm.id, firm_name: firm.name }} toast={toast} />
        <Uyeler firmId={firm.id} isAdmin myId={user.id} toast={toast} />
        <Araclar firmId={firm.id} toast={toast} />
      </div>
    );
  }

  return (
    <div className="page">
      <Header eyebrow="Yönetici" title="Firmalar" />
      <form className="card" onSubmit={create}>
        <h2>Yeni firma</h2>
        <label className="field" htmlFor="fn">Firma adı<input id="fn" className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
        <div className="grid2">
          <label className="field" htmlFor="vkn">VKN / TCKN<input id="vkn" className="input" inputMode="numeric" value={form.vkn} onChange={(e) => setForm({ ...form, vkn: e.target.value.replace(/\D/g, "").slice(0, 11) })} /></label>
          <label className="field" htmlFor="lt">Defter türü
            <select id="lt" className="input" value={form.ledger_type} onChange={(e) => setForm({ ...form, ledger_type: e.target.value })}>
              <option value="bilanco">Bilanço esası</option>
              <option value="isletme">İşletme defteri</option>
            </select>
          </label>
        </div>
        <label className="field" htmlFor="gs">Gider hesapları
          <select id="gs" className="input" value={form.gider_secenegi} onChange={(e) => setForm({ ...form, gider_secenegi: e.target.value })}>
            <option value="7A">7/A — fonksiyonlarına göre (760, 770, 780…)</option>
            <option value="7B">7/B — çeşitlerine göre (790–797)</option>
          </select>
          <span className="small">Firmanın hangi seçeneği kullandığını mali müşavirine sor.</span>
        </label>
        <button className="btn primary" disabled={busy}>Firmayı aç</button>
      </form>
      {firms === null ? <p className="empty">Yükleniyor…</p> : null}
      {firms?.length === 0 ? <p className="empty">Henüz firma yok. İlk müşterini yukarıdan ekle.</p> : null}
      {firms?.map((f) => (
        <button key={f.id} className="card" style={{ textAlign: "left", cursor: "pointer", flexDirection: "row", alignItems: "center" }} onClick={() => setOpen(f.id)}>
          <div className="stack" style={{ flex: 1 }}>
            <span style={{ fontWeight: 600 }}>{f.name}</span>
            <span className="small">Kod {f.join_code} · {f.ledger_type === "bilanco" ? "Bilanço" : "İşletme"}</span>
          </div>
          {f.pending ? <span className="pill pill-amber">{f.pending} onay bekliyor</span> : null}
        </button>
      ))}
      {firms?.length ? <span className="section-label">Hızlı erişim</span> : null}
      {firms?.map((f) => (
        <button key={"p" + f.id} className="btn" onClick={() => onOpenFirm?.(f.id)}>{f.name} panelini aç</button>
      ))}
    </div>
  );
}
