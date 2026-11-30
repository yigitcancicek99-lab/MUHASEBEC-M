// Patron veya yönetici, kendi firmasındaki bir üyenin PIN'ini yeniler.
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

  const url = Deno.env.get("SUPABASE_URL")!;
  const authHeader = req.headers.get("Authorization") ?? "";
  // Çağıranın kendi yetkisiyle kontrol (RLS geçerli)
  const asCaller = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false },
  });
  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

  const { user_id, firm_id, new_pin } = await req.json().catch(() => ({}));
  if (!/^\d{6}$/.test(new_pin ?? "")) return json({ error: "PIN 6 haneli rakam olmalı." }, 400);

  const { data: me } = await asCaller.auth.getUser();
  if (!me?.user) return json({ error: "Giriş gerekli." }, 401);

  const { data: ctx } = await asCaller.rpc("my_context");
  const isAdmin = ctx?.is_admin === true;
  const isPatron = (ctx?.memberships ?? []).some(
    (m: { firm_id: string; role: string; status: string }) => m.firm_id === firm_id && m.role === "patron" && m.status === "active",
  );
  if (!isAdmin && !isPatron) return json({ error: "Bu işlem için yetkin yok." }, 403);

  const { data: target } = await admin.from("memberships").select("id").eq("firm_id", firm_id).eq("user_id", user_id).maybeSingle();
  if (!target) return json({ error: "Bu kişi bu firmada değil." }, 404);

  if (!isAdmin) {
    // Patron; yöneticinin ya da başka firmada üyeliği olan birinin PIN'ini değiştiremez
    const { data: targetAdmin } = await admin.from("platform_admins").select("user_id").eq("user_id", user_id).maybeSingle();
    const { data: otherFirms } = await admin.from("memberships").select("firm_id").eq("user_id", user_id).neq("firm_id", firm_id);
    if (targetAdmin || (otherFirms ?? []).length > 0 || user_id === me.user.id) {
      return json({ error: "Bu kişinin PIN'ini sadece yönetici değiştirebilir." }, 403);
    }
  }

  const { error } = await admin.auth.admin.updateUserById(user_id, { password: new_pin });
  if (error) return json({ error: "PIN değiştirilemedi." }, 500);
  return json({ ok: true });
});
