# SellerFlow — Railway'ga joylash

**Sana:** 2026-11-30 · Backend, Telegram bot va admin panel — **bitta Railway servisi** (admin UI backend ichida, `/admin/`).
PostgreSQL — Railway servisi. Backup — alohida cron servisi (bulutga). Umumiy qo'llanma (VPS) — `PRODUCTION_DEPLOYMENT.md`.

## 0. Nega frontend alohida (Vercel) emas
Admin panel backend bilan bitta domenda ishlashga mo'ljallangan (`/admin/` va `/admin/api/v1`). Vercel'ga ajratilsa uch muammo chiqadi:
- yoki CORS ochish kerak bo'ladi;
- yoki Vercel proxy orqali yuborish kerak — bunda backend mijozning haqiqiy IP'si o'rniga Vercel IP'sini ko'radi va login cheklovi hamda audit buziladi;
- qo'shimcha domen va sertifikat boshqaruvi.

Bitta servis oddiyroq va xavfsizroq. Kelajakdagi **ommaviy landing sayt** Vercel'da bo'lishi mumkin — u backend'ga ulanmaydi.

## 1. Talablar
- Railway **Hobby** plan ($5/oy, ichida $5 resurs). Trial ($5, 30 kun) sinov uchun yetadi, lekin muddati tugasa servislar to'xtaydi. Free plan (0,5 GB RAM) Java ilovasiga yetmaydi.
- **Region:** EU West (Amsterdam) yoki Asia Southeast (Singapore). Uzum WAF xorijiy IP'larni bloklashi mumkin. Birinchi sinovda tekshiriladi; bloklansa, O'zbekistondagi VPS'ga ko'chiriladi (`PRODUCTION_DEPLOYMENT.md`).
- Backup uchun S3-mos bulut: **Cloudflare R2** (10 GB bepul) yoki Backblaze B2.
- Railway'da volume backup'lari faqat Pro planda bor. Shuning uchun o'z backup servisimiz (4-bo'lim) majburiy.

## 2. PostgreSQL
1. Railway loyihasi → **New → Database → PostgreSQL**.
2. Versiya **16** bo'lishi kerak (loyiha va backup shu versiyada sinalgan). Postgres servisi → Settings → Source → Image: `ghcr.io/railwayapp-templates/postgres-ssl:16`.
3. Postgres'ga public domen yoki TCP proxy **qo'shmang**. Ilova ichki tarmoq orqali ulanadi.

## 3. Ilova servisi (backend + bot + admin)
1. **New → GitHub Repo →** `xudoyberdiyev-dev/sellerflow`, branch `main`. Railway `railway.json` ni o'qiydi: Dockerfile build, healthcheck `/actuator/health/container`, 1 replika.
2. **Variables** (Raw editor):
   ```
   DB_URL=jdbc:postgresql://${{Postgres.PGHOST}}:${{Postgres.PGPORT}}/${{Postgres.PGDATABASE}}
   DB_USER=${{Postgres.PGUSER}}
   DB_PASSWORD=${{Postgres.PGPASSWORD}}
   TELEGRAM_BOT_TOKEN=          # @BotFather — o'zingiz kiriting, chatga yozmang
   TELEGRAM_REQUIRED=true
   SELLERFLOW_SECRETS_KEY=      # openssl rand -base64 32 — parol menejerida ham saqlang
   ALERT_TELEGRAM_CHAT_ID=
   ADMIN_BOOTSTRAP_EMAIL=
   ADMIN_BOOTSTRAP_PASSWORD=    # 12+ belgi; birinchi kirishdan keyin O'CHIRING
   REMOTE_IP_HEADER=x-real-ip
   TRUSTED_PROXIES=.*
   JAVA_OPTS=-Xms256m -Xmx512m -XX:+ExitOnOutOfMemoryError -Duser.timezone=UTC
   ```
   Ixtiyoriy: `SUPPORT_LABEL`, `SUPPORT_URL`, `TERMS_VERSION`, `DELETION_PURGE_DATA=false`.
3. **Settings:**
   - Region — 1-bo'lim bo'yicha.
   - **Networking → Generate Domain**. Admin panel `https://<nom>.up.railway.app/admin/` da ochiladi. Bot uchun domen shart emas.
4. **Deploy.** Logda quyidagilar chiqishi kerak:
   - `Successfully applied 14 migrations`
   - `Started SellerFlowApplication`
   - `Telegram long polling started`
   - `SELLERFLOW_SECRETS_KEY berilmagan` — **bo'lmasligi** kerak.

### Xavfsizlik eslatmalari (Railway'ga xos)
- `REMOTE_IP_HEADER=x-real-ip` va `TRUSTED_PROXIES=.*`. Railway edge `X-Real-IP` ni har doim o'zi qayta yozadi, shuning uchun uni soxtalashtirib bo'lmaydi. Bu login cheklovi va audit uchun mijozning haqiqiy IP'sini beradi. Bu sozlamalar **faqat Railway uchun**: VPS'da (Docker/Caddy) standart qiymatlar qoladi.
- `/actuator` tashqaridan yopiq (404). Healthcheck ichki tarmoq orqali o'tadi. Lokal sinovda (2026-11-30) tekshirildi.
- Admin panel endi internetda ochiq, 2FA, login cheklovi va step-up bilan himoyalangan. Kuchli parol va 2FA majburiy.
- Bitta replika. Deploy paytida eski va yangi nusxa bir vaqtda ishlashi mumkin, lekin PostgreSQL advisory lock faqat bittasiga polling qilishga ruxsat beradi (409 bo'lmaydi).

## 4. Backup servisi (kunlik, bulutga)
1. Cloudflare R2:
   - bucket yarating, masalan `sellerflow-backups`;
   - **API token** oling (Object Read & Write, faqat shu bucket uchun);
   - quyidagilarni yozib oling: Access Key ID, Secret Access Key, Endpoint (`https://<account_id>.r2.cloudflarestorage.com`).
2. Railway → **New → GitHub Repo** (yana o'sha repo) → servis nomi `backup` → Settings → **Config-as-code path:** `deploy/railway-backup/railway.json`. U Dockerfile'ni va cron `15 21 * * *` (Toshkent 02:15) ni o'rnatadi.
3. **Variables:**
   ```
   DATABASE_URL=${{Postgres.DATABASE_URL}}
   BACKUP_ENCRYPTION_PASSPHRASE=        # openssl rand -base64 24 — parol menejerida saqlang
   BACKUP_REMOTE=offsite:sellerflow-backups
   BACKUP_KEEP_DAYS=14
   RCLONE_CONFIG_OFFSITE_TYPE=s3
   RCLONE_CONFIG_OFFSITE_PROVIDER=Cloudflare
   RCLONE_CONFIG_OFFSITE_ACCESS_KEY_ID=
   RCLONE_CONFIG_OFFSITE_SECRET_ACCESS_KEY=
   RCLONE_CONFIG_OFFSITE_ENDPOINT=
   TELEGRAM_BOT_TOKEN=${{SellerFlow.TELEGRAM_BOT_TOKEN}}      # ilova servisi nomi bo'yicha
   ALERT_TELEGRAM_CHAT_ID=${{SellerFlow.ALERT_TELEGRAM_CHAT_ID}}
   ```
4. Birinchi marta qo'lda ishga tushiring (servis → Deployments → Run now) va logda `backup-offsite: OK` ni ko'ring. R2'da `sellerflow_*.dump.gpg` paydo bo'ladi.

Skript ketma-ketligi:
1. `pg_dump`;
2. `pg_restore --list` bilan tekshiruv;
3. gpg AES256 bilan shifrlash;
4. yuklash va hajmni solishtirish;
5. 14 kundan eskilarini o'chirish (eng yangi 7 tasi doim qoladi).

Xato bo'lsa — alert chatga xabar ketadi. Lokal sinov: 2026-11-30, haqiqiy sxema bilan.

## 4a. Uzum proksisi (O'zbekiston IP) — Railway'da majburiy

**Tasdiqlangan (2026-11-30):** Railway EU West'dan Uzum Seller OpenAPI'ga so'rov WAF tomonidan bloklandi
(403 HTML, botda «Uzum serverimiz so'rovini blokladi»). Kalit xatosi emas — IP xorijiy.

Yechim: Uzum so'rovlarigina O'zbekistondagi kichik VPS'dagi proksi orqali yuboriladi. Bot, Telegram, baza,
admin panel Railway'da qoladi.

1. O'zbekistonda eng arzon VPS oling (1 vCPU / 512 MB yetadi; Ubuntu 22.04/24.04 yoki Debian 12).
2. VPS'da root sifatida:
   ```
   curl -fsSLO https://raw.githubusercontent.com/xudoyberdiyev-dev/sellerflow/main/deploy/uz-proxy/setup.sh
   bash setup.sh
   ```
   Skript Squid'ni login/parol bilan o'rnatadi, **faqat** `api-seller.uzum.uz:443` ga ruxsat beradi
   (ochiq proksi bo'lmaydi) va Uzum'ga kalitsiz test so'rov yuborib, IP bloklanmaganini tekshiradi.
3. `cat /root/sellerflow-uzum-proxy.txt` — chiqqan `UZUM_PROXY_URL=...` qiymatini Railway → sellerflow →
   Variables ga **o'zingiz** kiriting va Deploy qiling. Logda `Uzum requests go through proxy <ip>:3128 (with credentials)`
   chiqishi kerak (parol logga yozilmaydi).
4. Botda Uzum kalitini qayta kiriting.

Texnik: proksi paroli faqat 407 javobida proksiga beriladi (Uzum'ga emas); HTTPS CONNECT tunnelida Basic auth uchun
JDK cheklovi `SellerFlowApplication.main()` da olib tashlanadi (JVM argumenti bilan aniq berilgan bo'lsa — tegilmaydi).
Proksi o'chsa — Uzum sinxronizatsiyasi `NETWORK` xatosi bilan to'xtaydi, botning qolgan qismi ishlayveradi.

## 5. Tiklash (restore)
1. R2'dan kerakli `sellerflow_*.dump.gpg` ni yuklab oling.
2. Shifrni oching: `gpg -d -o db.dump sellerflow_….dump.gpg` (backup paroli bilan).
3. Ilova servisini to'xtating: Settings → **Remove** yoki replikani 0 qilish. Shunda bot va admin yozmaydi.
4. Postgres'ga vaqtincha **TCP proxy** yoqing yoki `railway connect Postgres` dan foydalaning.
5. Tiklang:
   ```bash
   pg_restore --clean --if-exists --no-owner -d "<public DATABASE_URL>" db.dump
   ```
6. TCP proxy'ni o'chiring, ilovani qayta deploy qiling va logda migratsiyalar holatini tekshiring.

**Oyiga bir marta** sinov uchun tiklang: Railway'da alohida vaqtinchalik Postgres yarating, unga tiklang va jadvallar sonini solishtiring.

## 6. Yangilash va rollback
- `main` ga push → Railway avtomatik build va deploy qiladi. Healthcheck o'tmasa, eski deploy ishlashda qoladi.
- **Rollback:** Deployments → oldingi deploy → **Redeploy**.
- Yangi migratsiya qo'llangan bo'lsa, eski kod yangi sxemani tanimaydi. Bunday holatda 5-bo'lim bo'yicha deploy oldidagi backup'dan tiklanadi. Shuning uchun migratsiyali deploy oldidan backup servisini qo'lda **Run now** qiling.

## 7. Monitoring
- Railway → servis → **Metrics** (CPU, RAM) va **Logs**.
- Alert chat: Uzum sinxroni xatolari (ilova) va backup xatolari (backup servisi).
- Ilovaning ichki backup monitori Railway'da ishlatilmaydi (`BACKUP_REQUIRED=false`, standart), chunki backup alohida servisda.
- Railway → Workspace → **Usage limits**: oylik xarajatga chegara qo'ying, masalan $10.

## 8. Tekshiruv ro'yxati (deploy'dan keyin)
- [ ] Logda: migratsiyalar, `Started SellerFlowApplication`, `Telegram long polling started`.
- [ ] Telegram: `/start` → ro'yxatdan o'tish → bitta hisob.
- [ ] Admin: `https://<domen>/admin/` → login → 2FA QR → keyin `ADMIN_BOOTSTRAP_PASSWORD` ni o'chirish.
- [ ] `https://<domen>/actuator/prometheus` → **404**.
- [ ] Backup: R2'da birinchi fayl paydo bo'lgan, alert chatga xato kelmagan.
- [ ] Uzum: botda kalit → «Uzum ulandi». «Serverimiz so'rovini blokladi» chiqsa — O'zbekistondagi VPS.
