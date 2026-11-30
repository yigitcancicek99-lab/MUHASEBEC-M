// Firma koduyla yeni kullanıcı kaydı. Üyelik "onay bekliyor" olarak açılır.
import { createClient } from "npm:@supabase/supabase-js@2.49.4";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Geçersiz istek" }, 405);

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });

  const { code, username, full_name, pin } = await req.json().catch(() => ({}));
  if (!/^[A-Z0-9]{6}$/.test(String(code ?? "").toUpperCase())) return json({ error: "Firma kodu geçersiz." }, 400);
  if (!/^[a-z0-9._]{3,30}$/.test(username ?? "")) return json({ error: "Kullanıcı adı 3-30 karakter; harf, rakam, nokta, alt çizgi." }, 400);
  if (!/^\d{6}$/.test(pin ?? "")) return json({ error: "PIN 6 haneli rakam olmalı." }, 400);
  if (!full_name || String(full_name).trim().length < 2) return json({ error: "Ad soyad gerekli." }, 400);

  const { data: firm } = await admin.from("firms").select("id, name").eq("join_code", String(code).toUpperCase()).maybeSingle();
  if (!firm) return json({ error: "Bu koda ait firma bulunamadı." }, 404);

  const { data: taken } = await admin.from("profiles").select("user_id").eq("username", username).maybeSingle();
  if (taken) return json({ error: "Bu kullanıcı adı alınmış, başka bir tane seç." }, 409);

  const { data: created, error } = await admin.auth.admin.createUser({
    email: `${username}@kullanici.muhasebecim.app`,
    password: pin,
    email_confirm: true,
    user_metadata: { username, full_name },
  });
  if (error || !created.user) return json({ error: "Hesap oluşturulamadı." }, 400);

  const uid = created.user.id;
  const p = await admin.from("profiles").insert({ user_id: uid, username, full_name: String(full_name).trim() });
  const m = await admin.from("memberships").insert({
    firm_id: firm.id, user_id: uid, role: "calisan", status: "pending", display_name: String(full_name).trim(),
  });
  if (p.error || m.error) {
    await admin.auth.admin.deleteUser(uid);
    return json({ error: "Kayıt tamamlanamadı." }, 500);
  }
  return json({ ok: true, firm_name: firm.name });
});
