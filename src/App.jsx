import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "./supabase";
import { Nav, Icon, useToast } from "./ui";
import Giris from "./ekranlar/Giris";
import Katil from "./ekranlar/Katil";
import Davet from "./ekranlar/Davet";
import FisCek from "./ekranlar/FisCek";
import Gonderdiklerim from "./ekranlar/Gonderdiklerim";
import Sorular from "./ekranlar/Sorular";
import Ozet from "./ekranlar/Ozet";
import Yonetici from "./ekranlar/Yonetici";
import { FirmaKodu, Uyeler, Araclar, DavetLinki } from "./ekranlar/Firma";
import Acilis from "./ekranlar/Acilis";
import Kayitlar from "./ekranlar/Kayitlar";
import Demirbaslar from "./ekranlar/Demirbaslar";
import ElleGir from "./ekranlar/ElleGir";

function useHash() {
  const [hash, setHash] = useState(window.location.hash);
  useEffect(() => {
    const f = () => setHash(window.location.hash);
    window.addEventListener("hashchange", f);
    return () => window.removeEventListener("hashchange", f);
  }, []);
  return hash;
}

export default function App() {
  const hash = useHash();
  const [session, setSession] = useState(undefined);
  const [ctx, setCtx] = useState(null);
  const [toastNode, toast] = useToast();

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  const loadCtx = useCallback(async () => {
    const { data } = await supabase.rpc("my_context");
    setCtx(data);
  }, []);

  useEffect(() => {
    if (session) loadCtx();
    else setCtx(null);
  }, [session, loadCtx]);

  const route = hash.replace(/^#\/?/, "");
  if (route.startsWith("davet")) {
    const t = new URLSearchParams(route.split("?")[1] || "").get("t") || "";
    return <Davet token={t} />;
  }
  if (route.startsWith("katil") && !session) {
    const code = new URLSearchParams(route.split("?")[1] || "").get("kod") || "";
    return <Katil code={code} />;
  }
  if (route.startsWith("kurulum") && !session) return <Katil mode="kurulum" />;

  if (session === undefined) return <div className="center"><p className="empty">Yükleniyor…</p></div>;
  if (!session) return <Giris />;
  if (!ctx) return <div className="center"><p className="empty">Yükleniyor…</p></div>;

  return <Main ctx={ctx} user={session.user} reload={loadCtx} toast={toast} toastNode={toastNode} />;
}

function Main({ ctx, user, reload, toast, toastNode }) {
  const active = (ctx.memberships || []).filter((m) => m.status === "active");
  const pending = (ctx.memberships || []).filter((m) => m.status === "pending");
  const [firmId, setFirmId] = useState(active[0]?.firm_id || null);
  const [mode, setMode] = useState(ctx.is_admin ? "admin" : "firm");
  const [qCount, setQCount] = useState(0);
  const [adminFirms, setAdminFirms] = useState([]);
  const firmsById = useMemo(() => Object.fromEntries(adminFirms.map((f) => [f.id, f.name])), [adminFirms]);

  // Yönetici tüm firmaları görür ve herhangi birinin panelini patron yetkisiyle açabilir
  useEffect(() => {
    if (!ctx.is_admin) return;
    supabase.from("firms").select("id, name, join_code").order("name").then(({ data }) => setAdminFirms(data || []));
  }, [ctx.is_admin]);
  const viewable = useMemo(() => {
    const list = [...active];
    if (ctx.is_admin) {
      adminFirms.forEach((f) => {
        if (!list.some((m) => m.firm_id === f.id)) list.push({ firm_id: f.id, firm_name: f.name, role: "patron", status: "active", join_code: f.join_code, viaAdmin: true });
      });
    }
    return list;
  }, [active, adminFirms, ctx.is_admin]);
  const firm = viewable.find((m) => m.firm_id === firmId) || viewable[0];
  const openFirm = (id) => { setFirmId(id); setMode("firm"); };

  const logout = () => supabase.auth.signOut();

  const switcher = (viewable.length > 1 || (ctx.is_admin && viewable.length > 0)) ? (
    <div className="row no-print" style={{ padding: "12px 20px 0", maxWidth: 560, margin: "0 auto", width: "100%" }}>
      <select className="input grow" aria-label="Görünüm" value={mode === "admin" ? "admin" : firm?.firm_id}
        onChange={(e) => { if (e.target.value === "admin") setMode("admin"); else openFirm(e.target.value); }}>
        {ctx.is_admin ? <option value="admin">Yönetici paneli</option> : null}
        {viewable.map((m) => <option key={m.firm_id} value={m.firm_id}>{m.firm_name}{m.viaAdmin ? " (yönetici olarak)" : ""}</option>)}
      </select>
      <button className="btn small" onClick={logout} aria-label="Çıkış yap"><Icon.logout size={18} /></button>
    </div>
  ) : (
    <div className="row no-print" style={{ padding: "12px 20px 0", maxWidth: 560, margin: "0 auto", width: "100%", justifyContent: "flex-end" }}>
      <span className="small grow">{ctx.profile?.full_name}</span>
      <button className="btn small" onClick={logout}><Icon.logout size={18} /> Çıkış</button>
    </div>
  );

  if (mode === "admin" && ctx.is_admin) {
    return <AdminShell user={user} toast={toast} switcher={switcher} toastNode={toastNode} firmsById={firmsById} setAdminFirms={setAdminFirms} onOpenFirm={openFirm} />;
  }

  if (!firm) {
    return (
      <div className="center">
        <h1>Onay bekleniyor</h1>
        <p className="sub">
          {pending.length ? `${pending[0].firm_name} için kaydın alındı. Patronun onayladığında fiş göndermeye başlayabilirsin.` : "Henüz bir firmaya bağlı değilsin. İş yerindeki QR kodu okut."}
        </p>
        <button className="btn primary" onClick={reload}>Tekrar kontrol et</button>
        <button className="btn" onClick={logout}>Çıkış yap</button>
      </div>
    );
  }

  const shellProps = { firm, user, toast, switcher, toastNode, qCount, setQCount };
  if (firm.role === "patron") return <PatronShell key={firm.firm_id} {...shellProps} />;
  if (firm.role === "musavir") return <MusavirShell key={firm.firm_id} {...shellProps} />;
  return <CalisanShell key={firm.firm_id} {...shellProps} />;
}

function CalisanShell({ firm, user, toast, switcher, toastNode }) {
  const [tab, setTab] = useState("cek");
  const tabs = [
    { id: "cek", label: "Fiş çek", icon: Icon.camera },
    { id: "liste", label: "Gönderdiklerim", icon: Icon.list },
  ];
  return (
    <div className="app">
      {switcher}
      {tab === "cek" ? <FisCek firm={firm} user={user} toast={toast} /> : <Gonderdiklerim firm={firm} user={user} />}
      <Nav tabs={tabs} active={tab} onChange={setTab} />
      {toastNode}
    </div>
  );
}

function PatronShell({ firm, user, toast, switcher, toastNode, qCount, setQCount }) {
  const [tab, setTab] = useState("ozet");
  const [addAsset, setAddAsset] = useState(false);
  useEffect(() => {
    supabase.from("questions").select("id", { count: "exact", head: true }).eq("firm_id", firm.firm_id).eq("status", "acik").then(({ count }) => setQCount(count || 0));
  }, [firm.firm_id, setQCount, tab]);
  const tabs = [
    { id: "ozet", label: "Özet", icon: Icon.chart },
    { id: "kayitlar", label: "Kayıtlar", icon: Icon.list },
    { id: "cek", label: "Fiş çek", icon: Icon.camera },
    { id: "sorular", label: "Sorular", icon: Icon.question, badge: qCount || null },
    { id: "firma", label: "Firma", icon: Icon.people },
  ];
  return (
    <div className="app">
      {switcher}
      {tab === "ozet" ? <Ozet firm={firm} user={user} canRequest /> : null}
      {tab === "kayitlar" ? <Kayitlar firm={firm} toast={toast} /> : null}
      {tab === "cek" ? <FisCek firm={firm} user={user} toast={toast} /> : null}
      {tab === "sorular" ? <Sorular eyebrow={firm.firm_name} firmId={firm.firm_id} userId={user.id} onCount={setQCount} /> : null}
      {tab === "firma" && addAsset ? (
        <ElleGir firm={firm} user={user} toast={toast} initialType="demirbas" onDone={() => setAddAsset(false)} />
      ) : null}
      {tab === "firma" && !addAsset ? (
        <div className="page">
          <FirmaKodu name={firm.firm_name} code={firm.join_code} />
          <Acilis firm={firm} toast={toast} />
          <Demirbaslar firm={firm} onAdd={() => setAddAsset(true)} />
          <Araclar firmId={firm.firm_id} toast={toast} />
          <DavetLinki firmId={firm.firm_id} firmName={firm.firm_name} role="musavir" toast={toast} />
          <Uyeler firmId={firm.firm_id} myId={user.id} toast={toast} />
        </div>
      ) : null}
      <Nav tabs={tabs} active={tab} onChange={setTab} />
      {toastNode}
    </div>
  );
}

function MusavirShell({ firm, toast, switcher, toastNode }) {
  const [tab, setTab] = useState("kayitlar");
  const tabs = [
    { id: "kayitlar", label: "Kayıtlar", icon: Icon.list },
    { id: "ozet", label: "Özet", icon: Icon.chart },
  ];
  return (
    <div className="app">
      {switcher}
      {tab === "kayitlar" ? <Kayitlar firm={firm} toast={toast} /> : <Ozet firm={firm} />}
      <Nav tabs={tabs} active={tab} onChange={setTab} />
      {toastNode}
    </div>
  );
}

function AdminShell({ user, toast, switcher, toastNode, firmsById, setAdminFirms, onOpenFirm }) {
  const [tab, setTab] = useState("firmalar");
  const [qCount, setQCount] = useState(0);
  const tabs = [
    { id: "firmalar", label: "Firmalar", icon: Icon.building },
    { id: "sorular", label: "Sorular", icon: Icon.question, badge: qCount || null },
  ];
  useEffect(() => {
    supabase.from("questions").select("id", { count: "exact", head: true }).eq("status", "acik").then(({ count }) => setQCount(count || 0));
  }, [tab]);
  return (
    <div className="app">
      {switcher}
      {tab === "firmalar" ? <Yonetici user={user} toast={toast} onFirmsLoaded={setAdminFirms} onOpenFirm={onOpenFirm} /> : (
        <Sorular title="Tüm firmaların soruları" eyebrow="Yönetici" userId={user.id} firmsById={firmsById} onCount={setQCount} />
      )}
      <Nav tabs={tabs} active={tab} onChange={setTab} />
      {toastNode}
    </div>
  );
}
