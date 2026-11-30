import { useEffect, useRef, useState } from "react";
import { supabase, KINDS } from "../supabase";
import { compressImage } from "../resim";
import { Header, Icon } from "../ui";
import ElleGir from "./ElleGir";

export default function FisCek({ firm, user, toast }) {
  const inputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [vehicles, setVehicles] = useState([]);
  const [vehicleId, setVehicleId] = useState("");
  const [kind, setKind] = useState("fis");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [manual, setManual] = useState(false);

  useEffect(() => {
    supabase.from("vehicles").select("id, plate").eq("firm_id", firm.firm_id).order("plate").then(({ data }) => setVehicles(data || []));
  }, [firm.firm_id]);

  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);

  async function onPick(e) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    setErr("");
    const small = await compressImage(f);
    setFile(small);
    setPreview(small.type.startsWith("image/") ? URL.createObjectURL(small) : null);
  }

  function reset() {
    setFile(null);
    setPreview(null);
    setNote("");
    setKind("fis");
  }

  async function send() {
    if (!file) return;
    setBusy(true);
    setErr("");
    const ext = file.type === "application/pdf" ? "pdf" : file.type === "image/png" ? "png" : "jpg";
    const path = `${firm.firm_id}/${user.id}/${crypto.randomUUID()}.${ext}`;
    const up = await supabase.storage.from("belgeler").upload(path, file, { contentType: file.type, upsert: false });
    if (up.error) {
      setBusy(false);
      return setErr("Fotoğraf yüklenemedi. İnternet bağlantını kontrol edip tekrar dene.");
    }
    const ins = await supabase.from("documents").insert({
      firm_id: firm.firm_id,
      uploaded_by: user.id,
      storage_path: path,
      kind,
      note: note.trim() || null,
      vehicle_id: vehicleId || null,
    });
    setBusy(false);
    if (ins.error) {
      await supabase.storage.from("belgeler").remove([path]);
      return setErr("Kayıt oluşturulamadı, tekrar dene.");
    }
    reset();
    toast("Gönderildi. Dijital muhasebecin sıradaki turda işleyecek.");
  }

  if (manual) return <ElleGir firm={firm} user={user} toast={toast} onDone={() => setManual(false)} />;

  return (
    <div className="page">
      <Header eyebrow={firm.firm_name} title="Fiş çek" />
      <p className="sub" style={{ marginTop: -8 }}>Fotoğrafı çek, gerisini asistan halleder.</p>

      <input ref={inputRef} className="sr-only" type="file" accept="image/*,application/pdf" capture="environment" onChange={onPick} aria-label="Fiş fotoğrafı" />

      <button type="button" className="camera" onClick={() => inputRef.current?.click()} aria-label="Kamerayı aç" style={{ border: "none", cursor: "pointer" }}>
        {preview ? (
          <img src={preview} alt="Çekilen fiş" />
        ) : (
          <div className="frame">
            {file ? <Icon.receipt size={36} /> : <Icon.camera size={36} />}
            <span style={{ fontWeight: 500, fontSize: 14 }}>{file ? "PDF seçildi" : "Dokun ve fişi çek"}</span>
            <span style={{ fontSize: 12, color: "#d1d5db" }}>QR varsa otomatik okunur</span>
          </div>
        )}
      </button>

      {file ? (
        <div className="card">
          <div className="grid2">
            <label className="field" htmlFor="kind">
              Belge türü
              <select id="kind" className="input" value={kind} onChange={(e) => setKind(e.target.value)}>
                {KINDS.filter((k) => k.v !== "manuel").map((k) => <option key={k.v} value={k.v}>{k.l}</option>)}
              </select>
            </label>
            <label className="field" htmlFor="veh">
              Araç
              <select id="veh" className="input" value={vehicleId} onChange={(e) => setVehicleId(e.target.value)}>
                <option value="">Araç yok</option>
                {vehicles.map((v) => <option key={v.id} value={v.id}>{v.plate}</option>)}
              </select>
            </label>
          </div>
          <label className="field" htmlFor="note">
            Not (isteğe bağlı)
            <input id="note" className="input" placeholder="ör. Kadıköy şantiyesi malzemesi" value={note} onChange={(e) => setNote(e.target.value)} />
          </label>
          {err ? <p className="error">{err}</p> : null}
          <div className="row">
            <button className="btn grow" onClick={reset} disabled={busy}>Vazgeç</button>
            <button className="btn primary grow" onClick={send} disabled={busy}>{busy ? "Gönderiliyor…" : "Gönder"}</button>
          </div>
        </div>
      ) : (
        <button type="button" className="shutter" onClick={() => inputRef.current?.click()} aria-label="Fotoğraf çek">
          <Icon.camera size={30} color="#fff" />
        </button>
      )}
      {!file ? (
        <button type="button" className="btn" onClick={() => setManual(true)}>Fişim yok, elle gir</button>
      ) : null}
    </div>
  );
}
