// Dijital muhasebeci için: bekleyen belgelerin fotoğraflarına 10 dakikalık geçici bağlantı verir.
// Gizli işlem anahtarı ister; anahtar sadece veritabanının sunucu tarafında durur.
import { createClient } from "npm:@supabase/supabase-js@2.49.4";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "POST gerekli" }, 405);
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });
  const { token, paths } = await req.json().catch(() => ({}));
  if (typeof token !== "string" || token.length < 32) return json({ error: "Yetkisiz" }, 401);
  const { data: ok } = await admin.rpc("check_processor_token", { t: token });
  if (ok !== true) return json({ error: "Yetkisiz" }, 401);
  if (!Array.isArray(paths) || paths.length === 0 || paths.length > 50) return json({ error: "1-50 arası yol gönder" }, 400);

  const { data, error } = await admin.storage.from("belgeler").createSignedUrls(paths, 600);
  if (error) return json({ error: error.message }, 500);
  return json({ urls: data.map((d) => ({ path: d.path, url: d.signedUrl, error: d.error })) });
});
