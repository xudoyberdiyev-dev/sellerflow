# Uzum proksisi (UZUM_PROXY_URL) — egasi uchun qisqa yo'riqnoma

**Nega kerak:** Uzum Seller OpenAPI O'zbekistondan tashqaridagi server IP'larini WAF bilan bloklaydi
(403 HTML). Railway serveri Amsterdamda, shuning uchun 2026-11-30 dagi real sinovda kalit to'g'ri bo'lsa ham
botda «Uzum serverimiz so'rovini blokladi» chiqdi. Ilova faqat Uzum so'rovlarini `UZUM_PROXY_URL` orqali
yuboradi; Telegram, baza va admin panel to'g'ridan-to'g'ri ishlaydi.

**Holat (2026-12-12):** Railway'da `UZUM_PROXY_URL` o'zgaruvchisi yo'q — Uzum ulanishi hali ishlamaydi.

## 1-yo'l: tayyor proksi (eng oson)

Proksi sotuvchi saytda shularni tanlang:

| Parametr | Qiymat |
|---|---|
| Davlat | O'zbekiston |
| Turi | shaxsiy (dedicated / «индивидуальные») statik IPv4, datacenter |
| Protokol | HTTP (HTTPS CONNECT'ni qo'llashi kerak) |
| Trafik | cheklanmagan |
| Muddat | avval 1 oy — Uzum shu IP'ni qabul qilishini tekshirish uchun |

Kabinetda 4 ta qiymat chiqadi: IP, port, login, parol. Ulardan bitta qator:

```
http://LOGIN:PAROL@IP:PORT
```

Login yoki parolda `@`, `:`, `/`, `%`, `#` yoki `?` bo'lsa, ular kodlanadi: `@` → `%40`, `:` → `%3A`,
`/` → `%2F`, `%` → `%25`, `#` → `%23`, `?` → `%3F`.

## 2-yo'l: o'z VPS'ingiz (Toshkentdagi eng kichik server)

`deploy/uz-proxy/setup.sh` — batafsil `docs/RAILWAY_DEPLOYMENT.md` §4a. Skript Squid'ni faqat
`api-seller.uzum.uz:443` uchun o'rnatadi va qatorni `/root/sellerflow-uzum-proxy.txt` ga yozadi.

## Railway'ga qo'yish

1. Railway → loyiha → `sellerflow` servisi → **Variables** → **New Variable**.
2. Nomi `UZUM_PROXY_URL`, qiymati yuqoridagi qator. Parolni chatga yoki repo'ga yozmang.
3. Deploy. Logda shu qator chiqishi kerak (parol ko'rsatilmaydi):
   `Uzum requests go through proxy <ip>:<port> (with credentials)`.
   Proksi berilmagan bo'lsa log: `Uzum requests go direct (UZUM_PROXY_URL not set)`.
4. Botda Uzum kalitini qayta kiriting → «Uzum ulandi».

## Agar baribir bloklasa

- Operator chatiga (`ALERT_TELEGRAM_CHAT_ID`) «SellerFlow: Uzum WAF» xabari keladi (soatiga ko'pi bilan bir marta);
  unda proksi berilgan-berilmagani yoziladi.
- Proksi IP'si haqiqatan O'zbekistonda ekanini tekshiring; datacenter IP bloklansa — ISP turidagi proksi.
- Proksi ishlamay qolsa, Uzum sinxroni `NETWORK` xatosi bilan to'xtaydi; botning qolgan qismi ishlayveradi.

## Wildberries / Ozon / Yandex (V4)

Ular uchun proksi kerakligi hali tekshirilmagan. Har birini ulashdan oldin real kalit bilan serverdan bitta sinov
so'rovi yuboriladi; bloklansa — o'sha davlatdagi IP bilan alohida o'zgaruvchi (`WB_PROXY_URL` va h.k.).
