# Muhasebecim

Küçük işletmeler için dijital ön muhasebe ve CFO. Çalışan fişin fotoğrafını çeker; dijital muhasebeci kaydı doğru hesaba işler, emin olmadığını sorar, patrona yorum yapar.

## Yapı

- `src/` — telefona eklenebilen web uygulaması (React + Vite)
- `supabase/functions/` — sunucu fonksiyonları: `kurulum` (ilk yönetici), `katil` (firma koduyla kayıt), `pin-sifirla`
- Veritabanı, depolama ve kurallar Supabase'de (proje: `muhasebecim`, Frankfurt)

## Yayına alma (Cloudflare Pages)

- Build komutu: `npm run build`
- Çıktı klasörü: `dist`
- Ortam değişkeni gerekmez; Supabase adresi ve herkese açık anahtar `src/supabase.js` içinde. Veriyi veritabanı kuralları korur.

## Giriş

- Kullanıcılar kullanıcı adı + 6 haneli PIN ile girer; e-posta gönderilmez.
- İlk yönetici hesabı bir kez `/#/kurulum` adresinden açılır.
- Çalışanlar firmanın QR kodunu okutup `/#/katil?kod=XXXXXX` üzerinden kayıt olur, patron onaylar.
