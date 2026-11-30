import { useState } from "react";
import { supabase, emailFor, normalizeUsername, callFunction } from "../supabase";
import { PinInput } from "../ui";

// QR'dan gelen kişi: firma koduyla kayıt olur, patron onayını bekler.
// mode="kurulum" ise sistemdeki ilk yönetici hesabını açar.
export default function Katil({ code: initialCode = "", mode = "katil" }) {
  const [code, setCode] = useState(initialCode.toUpperCase());
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [pin, setPin] = useState("");
  const [pin2, setPin2] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const kurulum = mode === "kurulum";
  const suggested = normalizeUsername(username || fullName);

  async function submit(e) {
    e.preventDefault();
    setErr("");
    const u = suggested;
    if (!kurulum && !/^[A-Z0-9]{6}$/.test(code)) return setErr("Firma kodu 6 karakter olmalı.");
    if (fullName.trim().length < 2) return setErr("Adını ve soyadını yaz.");
    if (u.length < 3) return setErr("Kullanıcı adı en az 3 karakter olmalı.");
    if (pin.length !== 6) return setErr("PIN 6 haneli olmalı.");
    if (pin !== pin2) return setErr("İki PIN aynı değil.");
    setBusy(true);
    try {
      await callFunction(kurulum ? "kurulum" : "katil", { code, username: u, full_name: fullName.trim(), pin });
      const { error } = await supabase.auth.signInWithPassword({ email: emailFor(u), password: pin });
      if (error) throw new Error("Kayıt oldu ama giriş yapılamadı. Giriş ekranından dene.");
      window.location.hash = "";
    } catch (ex) {
      setErr(ex.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="center" onSubmit={submit}>
      <img src="/icon.svg" alt="" className="logo" />
      <div className="stack">
        <h1>{kurulum ? "Yönetici kurulumu" : "Firmana katıl"}</h1>
        <p className="sub">
          {kurulum ? "Sistemin ilk ve tek kurulumu. Bu hesap tüm firmaları yönetir." : "Bir kez kayıt ol; sonra kullanıcı adın ve PIN'inle girersin."}
        </p>
      </div>
      {!kurulum ? (
        <label className="field" htmlFor="code">
          Firma kodu
          <input id="code" className="input" autoCapitalize="characters" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))} />
        </label>
      ) : null}
      <label className="field" htmlFor="name">
        Ad soyad
        <input id="name" className="input" autoComplete="name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
      </label>
      <label className="field" htmlFor="user">
        Kullanıcı adı
        <input id="user" className="input" autoCapitalize="none" autoComplete="username" placeholder={normalizeUsername(fullName) || "ornek: ahmet.yilmaz"} value={username} onChange={(e) => setUsername(e.target.value)} />
        {suggested ? <span className="small">Girişte kullanacağın ad: <b>{suggested}</b></span> : null}
      </label>
      <PinInput id="pin1" value={pin} onChange={setPin} label="6 haneli PIN belirle" />
      <PinInput id="pin2" value={pin2} onChange={setPin2} label="PIN'i tekrar yaz" />
      {err ? <p className="error">{err}</p> : null}
      <button className="btn primary block" disabled={busy}>{busy ? "Kaydediliyor…" : kurulum ? "Kurulumu tamamla" : "Kayıt ol"}</button>
      <a href="#" className="small">Zaten hesabım var, giriş yap</a>
    </form>
  );
}
