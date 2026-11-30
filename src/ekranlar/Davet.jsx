import { useEffect, useState } from "react";
import { supabase, emailFor, normalizeUsername, callFunction } from "../supabase";
import { PinInput } from "../ui";

// Tek kullanımlık davet linkiyle gelen patron / mali müşavir.
// Yeni hesap açar ya da mevcut hesabıyla firmaya eklenir; onay beklemez.
export default function Davet({ token }) {
  const [info, setInfo] = useState(null);
  const [loadErr, setLoadErr] = useState("");
  const [mode, setMode] = useState("yeni");
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [pin, setPin] = useState("");
  const [pin2, setPin2] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const yeni = mode === "yeni";
  const u = yeni ? normalizeUsername(username || fullName) : normalizeUsername(username);

  useEffect(() => {
    callFunction("davet", { action: "bilgi", token })
      .then(setInfo)
      .catch((e) => setLoadErr(e.message));
  }, [token]);

  async function submit(e) {
    e.preventDefault();
    setErr("");
    if (yeni && fullName.trim().length < 2) return setErr("Adını ve soyadını yaz.");
    if (u.length < 3) return setErr("Kullanıcı adı en az 3 karakter olmalı.");
    if (pin.length !== 6) return setErr("PIN 6 haneli olmalı.");
    if (yeni && pin !== pin2) return setErr("İki PIN aynı değil.");
    setBusy(true);
    try {
      await callFunction("davet", { action: "kabul", token, mode, username: u, full_name: fullName.trim(), pin });
      await supabase.auth.signOut();
      const { error } = await supabase.auth.signInWithPassword({ email: emailFor(u), password: pin });
      if (error) throw new Error("Firmaya eklendin ama giriş yapılamadı. Giriş ekranından dene.");
      window.location.hash = "";
    } catch (ex) {
      setErr(ex.message);
    } finally {
      setBusy(false);
    }
  }

  const closedMsg = loadErr || info?.closed;
  if (!info && !loadErr) return <div className="center"><p className="empty">Davet kontrol ediliyor…</p></div>;
  if (closedMsg) {
    return (
      <div className="center">
        <img src="/icon.svg" alt="" className="logo" />
        <h1>Davet açılamadı</h1>
        <p className="sub">{closedMsg}</p>
        <a href="#" className="btn primary block">Giriş ekranına git</a>
      </div>
    );
  }

  return (
    <form className="center" onSubmit={submit}>
      <img src="/icon.svg" alt="" className="logo" />
      <div className="stack">
        <h1>{info.firm_name}</h1>
        <p className="sub">Bu firmaya <b>{info.role_label}</b> olarak davet edildin. Kaydın bitince panelin hemen açılır.</p>
      </div>
      <div className="seg" role="tablist" style={{ width: "100%" }}>
        <button type="button" role="tab" aria-selected={yeni} onClick={() => setMode("yeni")}>Yeni hesap</button>
        <button type="button" role="tab" aria-selected={!yeni} onClick={() => setMode("mevcut")}>Hesabım var</button>
      </div>
      {yeni ? (
        <label className="field" htmlFor="name">
          Ad soyad
          <input id="name" className="input" autoComplete="name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
        </label>
      ) : null}
      <label className="field" htmlFor="user">
        Kullanıcı adı
        <input id="user" className="input" autoCapitalize="none" autoComplete="username"
          placeholder={yeni ? normalizeUsername(fullName) || "ornek: ahmet.yilmaz" : ""}
          value={username} onChange={(e) => setUsername(e.target.value)} />
        {yeni && u ? <span className="small">Girişte kullanacağın ad: <b>{u}</b></span> : null}
      </label>
      <PinInput id="pin1" value={pin} onChange={setPin} label={yeni ? "6 haneli PIN belirle" : "PIN"} />
      {yeni ? <PinInput id="pin2" value={pin2} onChange={setPin2} label="PIN'i tekrar yaz" /> : null}
      {err ? <p className="error">{err}</p> : null}
      <button className="btn primary block" disabled={busy}>
        {busy ? "Kaydediliyor…" : yeni ? "Hesabımı aç" : "Firmaya katıl"}
      </button>
    </form>
  );
}
