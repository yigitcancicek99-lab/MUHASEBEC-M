import { createClient } from "@supabase/supabase-js";

// Bu iki değer herkese açık olabilir; veriyi koruyan şey veritabanı kurallarıdır.
export const SUPABASE_URL = "https://wvzklshvnvjbisbmvcce.supabase.co";
export const SUPABASE_KEY = "sb_publishable_j9rW5Z825dCPqelDtELPYw_dn1JCGDA";

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, storageKey: "muhasebecim-oturum" },
});

export const emailFor = (username) => `${username}@kullanici.muhasebecim.app`;

// Türkçe karakterleri sadeleştirip geçerli bir kullanıcı adı üretir
export function normalizeUsername(raw) {
  const map = { ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u", İ: "i" };
  return String(raw || "")
    .trim()
    .toLocaleLowerCase("tr")
    .replace(/[çğıöşüİ]/g, (c) => map[c] || c)
    .replace(/\s+/g, ".")
    .replace(/[^a-z0-9._]/g, "");
}

export async function callFunction(name, body) {
  const { data: s } = await supabase.auth.getSession();
  const token = s?.session?.access_token;
  const res = await fetch(`${SUPABASE_URL}/functions/v1/${name}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: SUPABASE_KEY,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || "Bir hata oluştu, tekrar dene.");
  return json;
}

export const tl = (n) =>
  n == null || isNaN(Number(n))
    ? "—"
    : "₺" + Number(n).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const STATUS = {
  bekliyor: { label: "Sırada", cls: "pill-gray" },
  isleniyor: { label: "İşleniyor", cls: "pill-gray" },
  kaydedildi: { label: "Kaydedildi", cls: "pill-green" },
  soru: { label: "Soru var", cls: "pill-amber" },
  hata: { label: "Okunamadı", cls: "pill-red" },
};

export const KINDS = [
  { v: "fis", l: "Fiş" },
  { v: "fatura", l: "Gelen fatura" },
  { v: "satis_faturasi", l: "Kestiğim fatura" },
  { v: "tahsilat", l: "Tahsilat / ödeme" },
  { v: "ruhsat", l: "Araç ruhsatı" },
  { v: "diger", l: "Diğer" },
  { v: "manuel", l: "Elle giriş" },
];
