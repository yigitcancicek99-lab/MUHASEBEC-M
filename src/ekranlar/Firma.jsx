import { useCallback, useEffect, useState } from "react";
import QRCode from "qrcode";
import { supabase, callFunction, tl } from "../supabase";

const ROLE_LABEL = { patron: "Patron", calisan: "Çalışan", musavir: "Mali müşavir" };

export function joinUrl(code) {
  return `${window.location.origin}/#/katil?kod=${code}`;
}

export function FirmaKodu({ name, code }) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    if (code) QRCode.toDataURL(joinUrl(code), { width: 400, margin: 1 }).then(setSrc);
  }, [code]);
  if (!code) return null;
  return (
    <div className="card print-only-card" style={{ alignItems: "center", textAlign: "center" }}>
      <h2>{name} · katılım kodu</h2>
      {src ? <img className="qr" src={src} alt={`${name} katılım QR kodu`} /> : null}
      <div className="code">{code}</div>
      <p className="sub" style={{ fontSize: 13 }}>Çalışan bu QR'ı telefonunun kamerasıyla okutur, kayıt olur. Sen onaylayınca fiş gönderebilir.</p>
      <div className="row no-print" style={{ width: "100%" }}>
        <button className="btn grow" onClick={() => navigator.clipboard?.writeText(joinUrl(code))}>Linki kopyala</button>
        <button className="btn grow" onClick={() => window.print()}>Yazdır</button>
      </div>
    </div>
  );
}

// Firma üyeleri: onay, rol, limit, PIN yenileme. Yönetici patron atayabilir.
export function Uyeler({ firmId, isAdmin, myId, toast }) {
  const [rows, setRows] = useState(null);

  const load = useCallback(async () => {
    const { data: ms } = await supabase
      .from("memberships")
      .select("id, user_id, role, status, display_name, spending_limit, created_at")
      .eq("firm_id", firmId)
      .neq("status", "removed")
      .order("created_at");
    const ids = (ms || []).map((m) => m.user_id);
    const { data: ps } = ids.length ? await supabase.from("profiles").select("user_id, username, full_name").in("user_id", ids) : { data: [] };
    setRows((ms || []).map((m) => ({ ...m, profile: (ps || []).find((p) => p.user_id === m.user_id) })));
  }, [firmId]);

  useEffect(() => { load(); }, [load]);

  async function update(id, patch, okMsg) {
    const { error } = await supabase.from("memberships").update(patch).eq("id", id);
    if (error) toast("İşlem yapılamadı.");
    else { okMsg && toast(okMsg); load(); }
  }

  async function resetPin(m) {
    const pin = window.prompt(`${m.profile?.full_name || "Kişi"} için yeni 6 haneli PIN:`);
    if (pin == null) return;
    if (!/^\d{6}$/.test(pin)) return toast("PIN 6 haneli rakam olmalı.");
    try {
      await callFunction("pin-sifirla", { user_id: m.user_id, firm_id: firmId, new_pin: pin });
      toast("PIN yenilendi. Yeni PIN'i kişiye sen ilet.");
    } catch (e) { toast(e.message); }
  }

  if (!rows) return <p className="empty">Yükleniyor…</p>;
  const pending = rows.filter((r) => r.status === "pending");
  const active = rows.filter((r) => r.status === "active");
  const roles = isAdmin ? ["calisan", "patron", "musavir"] : ["calisan", "musavir"];

  return (
    <>
      {pending.length ? <span className="section-label">Onay bekleyenler</span> : null}
      {pending.map((m) => (
        <PendingRow key={m.id} m={m} roles={roles} onApprove={(role) => update(m.id, { status: "active", role }, "Onaylandı.")} onReject={() => update(m.id, { status: "removed" }, "Reddedildi.")} />
      ))}
      <span className="section-label">Ekip ({active.length})</span>
      {active.length === 0 ? <p className="empty">Henüz onaylı kimse yok.</p> : null}
      {active.map((m) => (
        <div key={m.id} className="card" style={{ padding: 14, gap: 10 }}>
          <div className="row">
            <div className="stack grow">
              <span style={{ fontWeight: 600 }}>{m.profile?.full_name || m.display_name}</span>
              <span className="small">@{m.profile?.username} · {ROLE_LABEL[m.role]}</span>
            </div>
            {m.role === "calisan" ? <span className="small">Limit: {m.spending_limit ? tl(m.spending_limit) : "yok"}</span> : null}
          </div>
          {m.user_id !== myId ? (
            <div className="row" style={{ flexWrap: "wrap" }}>
              {m.role === "calisan" ? (
                <button className="btn small" onClick={() => {
                  const v = window.prompt("Aylık harcama limiti (TL, boş bırak = limit yok):", m.spending_limit ?? "");
                  if (v === null) return;
                  const n = v.trim() === "" ? null : Number(v.replace(/\./g, "").replace(",", "."));
                  if (n !== null && (isNaN(n) || n < 0)) return toast("Geçerli bir tutar yaz.");
                  update(m.id, { spending_limit: n }, "Limit güncellendi.");
                }}>Limit</button>
              ) : null}
              <button className="btn small" onClick={() => resetPin(m)}>PIN yenile</button>
              <button className="btn small danger" onClick={() => window.confirm("Bu kişiyi firmadan çıkar?") && update(m.id, { status: "removed" }, "Çıkarıldı.")}>Çıkar</button>
            </div>
          ) : null}
        </div>
      ))}
    </>
  );
}

function PendingRow({ m, roles, onApprove, onReject }) {
  const [role, setRole] = useState("calisan");
  return (
    <div className="card amber" style={{ padding: 14, gap: 10 }}>
      <div className="stack">
        <span style={{ fontWeight: 600 }}>{m.profile?.full_name || m.display_name}</span>
        <span className="small">@{m.profile?.username} · {new Date(m.created_at).toLocaleString("tr-TR", { dateStyle: "short", timeStyle: "short" })}</span>
      </div>
      <div className="row">
        <select className="input grow" aria-label="Rol" value={role} onChange={(e) => setRole(e.target.value)}>
          {roles.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
        </select>
        <button className="btn primary small" onClick={() => onApprove(role)}>Onayla</button>
        <button className="btn small danger" onClick={onReject}>Reddet</button>
      </div>
    </div>
  );
}

export function Araclar({ firmId, toast }) {
  const [rows, setRows] = useState([]);
  const [plate, setPlate] = useState("");
  const load = useCallback(() => supabase.from("vehicles").select("id, plate, brand, model").eq("firm_id", firmId).order("plate").then(({ data }) => setRows(data || [])), [firmId]);
  useEffect(() => { load(); }, [load]);

  async function add(e) {
    e.preventDefault();
    const p = plate.toLocaleUpperCase("tr").replace(/\s+/g, " ").trim();
    if (p.length < 5) return toast("Plakayı yaz, ör. 34 ABC 12");
    const { error } = await supabase.from("vehicles").insert({ firm_id: firmId, plate: p });
    if (error) return toast(error.code === "23505" ? "Bu plaka zaten kayıtlı." : "Eklenemedi.");
    setPlate("");
    load();
  }

  return (
    <div className="card">
      <h2>Araçlar</h2>
      {rows.length === 0 ? <p className="small">Kayıtlı araç yok. Ruhsat fotoğrafı gönderildiğinde asistan da ekleyebilir.</p> : null}
      {rows.map((v) => (
        <div key={v.id} className="row"><span className="grow" style={{ fontWeight: 600 }}>{v.plate}</span><span className="small">{[v.brand, v.model].filter(Boolean).join(" ")}</span></div>
      ))}
      <form className="row" onSubmit={add}>
        <input className="input grow" aria-label="Plaka" placeholder="34 ABC 12" value={plate} onChange={(e) => setPlate(e.target.value)} />
        <button className="btn small">Ekle</button>
      </form>
    </div>
  );
}

// Patron / mali müşavir için tek kullanımlık davet linki (7 gün geçerli).
export function DavetLinki({ firmId, firmName, role, toast }) {
  const label = role === "patron" ? "Patron" : "Mali müşavir";
  const [link, setLink] = useState("");
  const [src, setSrc] = useState("");
  const [state, setState] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const { data } = await supabase
      .from("invites")
      .select("created_at, expires_at, used_at, revoked_at")
      .eq("firm_id", firmId)
      .eq("role", role)
      .order("created_at", { ascending: false })
      .limit(1);
    setState(data?.[0] || null);
  }, [firmId, role]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (link) QRCode.toDataURL(link, { width: 400, margin: 1 }).then(setSrc);
  }, [link]);

  async function create() {
    if (state && !state.used_at && !state.revoked_at && new Date(state.expires_at) > new Date()
      && !window.confirm("Geçerli bir link zaten var. Yeni link oluşturursan eskisi çalışmaz. Devam edilsin mi?")) return;
    setBusy(true);
    const { data, error } = await supabase.rpc("create_invite", { fid: firmId, r: role });
    setBusy(false);
    if (error) return toast("Davet linki oluşturulamadı.");
    setLink(`${window.location.origin}/#/davet?t=${data}`);
    load();
  }

  const msg = `${firmName} için Muhasebecim'e ${label.toLowerCase()} olarak davet edildin. Bu linke tıklayıp kullanıcı adı ve PIN belirle (7 gün geçerli, tek kullanımlık): ${link}`;
  const fmt = (d) => new Date(d).toLocaleDateString("tr-TR", { day: "numeric", month: "long" });
  let status = "Henüz davet oluşturulmadı.";
  if (state?.used_at) status = `Son davet ${fmt(state.used_at)} tarihinde kullanıldı.`;
  else if (state && !state.revoked_at && new Date(state.expires_at) > new Date()) status = `Gönderilmiş, kullanılmamış bir link var (${fmt(state.expires_at)} tarihine kadar geçerli).`;
  else if (state) status = "Son linkin süresi doldu ya da iptal edildi.";

  return (
    <div className="card">
      <h2>{label} davet linki</h2>
      <p className="small">{status}</p>
      {link ? (
        <div className="stack" style={{ alignItems: "center", textAlign: "center" }}>
          {src ? <img className="qr" src={src} alt={`${label} davet QR kodu`} /> : null}
          <p className="small" style={{ wordBreak: "break-all" }}>{link}</p>
          <div className="row" style={{ width: "100%" }}>
            <button className="btn grow" onClick={() => { navigator.clipboard?.writeText(msg); toast("Mesaj kopyalandı."); }}>Kopyala</button>
            <a className="btn grow" href={`https://wa.me/?text=${encodeURIComponent(msg)}`} target="_blank" rel="noreferrer">WhatsApp</a>
          </div>
          <p className="small">Link sadece şimdi görünür; kaybolursa yenisini oluştur.</p>
        </div>
      ) : (
        <button className="btn primary" disabled={busy} onClick={create}>{busy ? "Oluşturuluyor…" : `${label} davet linki oluştur`}</button>
      )}
    </div>
  );
}
