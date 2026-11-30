// Tek kullanımlık davet linki: bilgi göster ve kabul et.
// action "bilgi": { token } → firma adı ve rol
// action "kabul": { token, mode: "yeni", username, full_name, pin } veya { token, mode: "mevcut", username, pin }
import { createClient } from "npm:@supabase/supabase-js@2.49.4";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const ROLE_TR: Record<string, string> = { patron: "patron", musavir: "mali müşavir" };

async function sha256(t: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Geçersiz istek" }, 405);

  const url = Deno.env.get("SUPABASE_URL")!;
  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

  const body = await req.json().catch(() => ({}));
  const token = String(body.token ?? "");
  if (!/^[a-f0-9]{36}$/.test(token)) return json({ error: "Davet linki geçersiz." }, 400);
  const hash = await sha256(token);

  const { data: inv } = await admin
    .from("invites")
    .select("id, firm_id, role, expires_at, used_at, revoked_at, firms(name)")
    .eq("token_hash", hash)
    .maybeSingle();
  if (!inv) return json({ error: "Davet linki geçersiz." }, 404);
  const firmName = (inv as any).firms?.name ?? "";
  const closed = inv.used_at
    ? "Bu davet linki daha önce kullanılmış. Hesabın varsa giriş ekranından gir."
    : inv.revoked_at
      ? "Bu davet linki iptal edilmiş. Yeni bir link iste."
      : new Date(inv.expires_at) < new Date()
        ? "Bu davet linkinin süresi dolmuş. Yeni bir link iste."
        : null;

  if (body.action === "bilgi") {
    return json({ firm_name: firmName, role: inv.role, role_label: ROLE_TR[inv.role], closed });
  }
  if (body.action !== "kabul") return json({ error: "Geçersiz istek" }, 400);
  if (closed) return json({ error: closed }, 410);

  const mode = body.mode === "mevcut" ? "mevcut" : "yeni";
  const username = String(body.username ?? "");
  const pin = String(body.pin ?? "");
  if (!/^[a-z0-9._]{3,30}$/.test(username)) return json({ error: "Kullanıcı adı 3-30 karakter; harf, rakam, nokta, alt çizgi." }, 400);
  if (!/^\d{6}$/.test(pin)) return json({ error: "PIN 6 haneli rakam olmalı." }, 400);
  const fullName = String(body.full_name ?? "").trim();
  if (mode === "yeni" && fullName.length < 2) return json({ error: "Ad soyad gerekli." }, 400);

  // Linki atomik olarak sahiplen: aynı anda iki kişi kullanamaz.
  const { data: claimed } = await admin
    .from("invites")
    .update({ used_at: new Date().toISOString() })
    .eq("id", inv.id)
    .is("used_at", null)
    .is("revoked_at", null)
    .gt("expires_at", new Date().toISOString())
    .select("id");
  if (!claimed?.length) return json({ error: "Bu davet linki az önce kullanıldı ya da geçersiz oldu." }, 410);
  const release = () => admin.from("invites").update({ used_at: null }).eq("id", inv.id);

  const email = `${username}@kullanici.muhasebecim.app`;
  let uid: string;
  let displayName = fullName;
  let createdNew = false;

  if (mode === "mevcut") {
    const anon = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { auth: { persistSession: false } });
    const { data, error } = await anon.auth.signInWithPassword({ email, password: pin });
    if (error || !data.user) {
      await release();
      return json({ error: "Kullanıcı adı ya da PIN hatalı." }, 401);
    }
    uid = data.user.id;
    const { data: prof } = await admin.from("profiles").select("full_name").eq("user_id", uid).maybeSingle();
    displayName = prof?.full_name ?? username;
  } else {
    const { data: taken } = await admin.from("profiles").select("user_id").eq("username", username).maybeSingle();
    if (taken) {
      await release();
      return json({ error: "Bu kullanıcı adı alınmış. Hesabın varsa 'Hesabım var' sekmesini seç." }, 409);
    }
    const { data: created, error } = await admin.auth.admin.createUser({
      email, password: pin, email_confirm: true, user_metadata: { username, full_name: fullName },
    });
    if (error || !created.user) {
      await release();
      return json({ error: "Hesap oluşturulamadı." }, 400);
    }
    uid = created.user.id;
    createdNew = true;
    const p = await admin.from("profiles").insert({ user_id: uid, username, full_name: fullName });
    if (p.error) {
      await admin.auth.admin.deleteUser(uid);
      await release();
      return json({ error: "Kayıt tamamlanamadı." }, 500);
    }
  }

  // Üyelik: varsa rolünü yükselt ve etkinleştir, yoksa etkin olarak aç.
  const { data: existing } = await admin
    .from("memberships").select("id, role").eq("firm_id", inv.firm_id).eq("user_id", uid).maybeSingle();
  // Patron, müşavir davetiyle patronluğunu kaybetmez.
  const role = existing?.role === "patron" ? "patron" : inv.role;
  const m = existing
    ? await admin.from("memberships").update({ role, status: "active" }).eq("id", existing.id)
    : await admin.from("memberships").insert({
        firm_id: inv.firm_id, user_id: uid, role: inv.role, status: "active", display_name: displayName,
      });
  if (m.error) {
    if (createdNew) await admin.auth.admin.deleteUser(uid);
    await release();
    return json({ error: "Firmaya eklenemedi." }, 500);
  }

  await admin.from("invites").update({ used_by: uid }).eq("id", inv.id);
  return json({ ok: true, firm_name: firmName, role });
});
