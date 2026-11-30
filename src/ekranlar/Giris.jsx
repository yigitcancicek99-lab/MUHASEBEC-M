import { useState } from "react";
import { supabase, emailFor, normalizeUsername } from "../supabase";
import { PinInput } from "../ui";

export default function Giris() {
  const [username, setUsername] = useState("");
  const [pin, setPin] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setErr("");
    const u = normalizeUsername(username);
    if (u.length < 3 || pin.length !== 6) return setErr("Kullanıcı adını ve 6 haneli PIN'i gir.");
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email: emailFor(u), password: pin });
    setBusy(false);
    if (error) setErr("Kullanıcı adı veya PIN hatalı. PIN'ini unuttuysan patronundan yenilemesini iste.");
  }

  return (
    <form className="center" onSubmit={submit}>
      <img src="/icon.svg" alt="" className="logo" />
      <div className="stack">
        <h1>Muhasebecim</h1>
        <p className="sub">Fişin fotoğrafını çek, gerisini dijital muhasebecin halletsin.</p>
      </div>
      <label className="field" htmlFor="u">
        Kullanıcı adı
        <input id="u" className="input" autoCapitalize="none" autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} />
      </label>
      <PinInput id="p" value={pin} onChange={setPin} />
      {err ? <p className="error">{err}</p> : null}
      <button className="btn primary block" disabled={busy}>{busy ? "Giriş yapılıyor…" : "Giriş yap"}</button>
      <p className="small">İlk kez mi kullanıyorsun? İş yerindeki QR kodu telefonunun kamerasıyla okut.</p>
    </form>
  );
}
