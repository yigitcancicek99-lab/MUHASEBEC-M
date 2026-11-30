// İlk yönetici hesabını oluşturur. Sistemde yönetici varsa reddeder.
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

  const { username, full_name, pin } = await req.json().catch(() => ({}));
  if (!/^[a-z0-9._]{3,30}$/.test(username ?? "")) return json({ error: "Kullanıcı adı 3-30 karakter; harf, rakam, nokta, alt çizgi." }, 400);
  if (!/^\d{6}$/.test(pin ?? "")) return json({ error: "PIN 6 haneli rakam olmalı." }, 400);
  if (!full_name || String(full_name).trim().length < 2) return json({ error: "Ad soyad gerekli." }, 400);

  const { count } = await admin.from("platform_admins").select("*", { count: "exact", head: true });
  if ((count ?? 0) > 0) return json({ error: "Kurulum zaten yapılmış." }, 403);

  const { data: created, error } = await admin.auth.admin.createUser({
    email: `${username}@kullanici.muhasebecim.app`,
    password: pin,
    email_confirm: true,
    user_metadata: { username, full_name },
  });
  if (error || !created.user) return json({ error: "Hesap oluşturulamadı: " + (error?.message ?? "") }, 400);

  const uid = created.user.id;
  const p = await admin.from("profiles").insert({ user_id: uid, username, full_name: String(full_name).trim() });
  const a = await admin.from("platform_admins").insert({ user_id: uid });
  if (p.error || a.error) {
    await admin.auth.admin.deleteUser(uid);
    return json({ error: "Kurulum tamamlanamadı." }, 500);
  }
  return json({ ok: true });
});
