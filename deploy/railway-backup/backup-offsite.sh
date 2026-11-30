#!/bin/bash
# Railway uchun kunlik backup (cron servisi, ish tugagach chiqadi):
#   pg_dump -Fc → pg_restore --list bilan tekshiruv → gpg AES256 → rclone bilan bulutga → eski nusxalarni o'chirish.
# Xato bo'lsa — ALERT_TELEGRAM_CHAT_ID ga xabar (sirlar yozilmaydi) va exit 1 (Railway'da cron run "failed" ko'rinadi).
#
# Muhit o'zgaruvchilari (Railway → backup servisi → Variables):
#   DATABASE_URL                  — ${{Postgres.DATABASE_URL}} (ichki tarmoq)
#   BACKUP_ENCRYPTION_PASSPHRASE  — app bilan bir xil bo'lishi shart emas; parol menejerida saqlang
#   BACKUP_REMOTE                 — masalan offsite:sellerflow-backups (bucket nomi)
#   RCLONE_CONFIG_OFFSITE_*       — rclone remote sozlamasi env orqali (TYPE=s3, PROVIDER, ACCESS_KEY_ID,
#                                   SECRET_ACCESS_KEY, ENDPOINT, [REGION]) — docs/RAILWAY_DEPLOYMENT.md
#   BACKUP_KEEP_DAYS              — standart 14
#   TELEGRAM_BOT_TOKEN, ALERT_TELEGRAM_CHAT_ID — xato alerti (ixtiyoriy, tavsiya)
#   BACKUP_NOTIFY_SUCCESS=true    — muvaffaqiyat haqida ham xabar (ixtiyoriy)
set -uo pipefail

KEEP_DAYS="${BACKUP_KEEP_DAYS:-14}"
TS="$(date -u +%Y%m%dT%H%M%SZ)"
NAME="sellerflow_${TS}.dump.gpg"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

log() { echo "backup-offsite: $*"; }

notify() {
  [ -n "${TELEGRAM_BOT_TOKEN:-}" ] && [ -n "${ALERT_TELEGRAM_CHAT_ID:-}" ] || return 0
  # token jarayonlar ro'yxatida ko'rinmasin — URL stdin orqali
  printf 'url = "https://api.telegram.org/bot%s/sendMessage"\n' "$TELEGRAM_BOT_TOKEN" \
    | curl -s -m 15 -K - --data-urlencode "chat_id=${ALERT_TELEGRAM_CHAT_ID}" --data-urlencode "text=$1" >/dev/null || true
}

fail() {
  log "XATO: $*"
  notify "⚠️ SellerFlow backup (Railway) XATO: $* — Railway → backup servisi → Logs"
  exit 1
}

[ -n "${DATABASE_URL:-}" ] || fail "DATABASE_URL berilmagan"
[ -n "${BACKUP_ENCRYPTION_PASSPHRASE:-}" ] || fail "BACKUP_ENCRYPTION_PASSPHRASE berilmagan (shifrlanmagan backup taqiqlangan)"
[ -n "${BACKUP_REMOTE:-}" ] || fail "BACKUP_REMOTE berilmagan (masalan offsite:sellerflow-backups)"

log "pg_dump boshlandi"
pg_dump --format=custom --no-owner --no-acl --dbname="$DATABASE_URL" --file="$WORK/db.dump" 2>"$WORK/err.txt" \
  || fail "pg_dump: $(head -c 300 "$WORK/err.txt")"
pg_restore --list "$WORK/db.dump" >/dev/null 2>&1 || fail "dump buzilgan (pg_restore --list)"
SIZE=$(stat -c %s "$WORK/db.dump")
[ "$SIZE" -gt 1000 ] || fail "dump juda kichik (${SIZE} bayt)"

gpg --batch --yes --quiet --pinentry-mode loopback --symmetric --cipher-algo AES256 \
    --passphrase-fd 3 -o "$WORK/$NAME" "$WORK/db.dump" 3<<<"$BACKUP_ENCRYPTION_PASSPHRASE" \
  || fail "gpg shifrlash"
rm -f "$WORK/db.dump"

log "yuklanmoqda: ${BACKUP_REMOTE}/${NAME}"
rclone copyto "$WORK/$NAME" "${BACKUP_REMOTE}/${NAME}" --s3-no-check-bucket 2>"$WORK/err.txt" \
  || fail "rclone yuklash: $(head -c 300 "$WORK/err.txt")"
# Yuklangan fayl hajmini tekshirish
REMOTE_SIZE=$(rclone size --json "${BACKUP_REMOTE}/${NAME}" 2>/dev/null | sed -n 's/.*"bytes":\([0-9]*\).*/\1/p')
[ "${REMOTE_SIZE:-0}" = "$(stat -c %s "$WORK/$NAME")" ] || fail "bulutdagi fayl hajmi mos emas"

# Eski nusxalar: KEEP_DAYS dan eskilari o'chiriladi, lekin eng yangi 7 tasi har doim qoladi
mapfile -t ALL < <(rclone lsf "${BACKUP_REMOTE}" --include "sellerflow_*.dump.gpg" 2>/dev/null | sort)
CUTOFF=$(date -u -d "-${KEEP_DAYS} days" +%Y%m%dT%H%M%SZ)
COUNT=${#ALL[@]}
for ((i = 0; i < COUNT - 7; i++)); do
  f="${ALL[$i]}"; stamp="${f#sellerflow_}"; stamp="${stamp%.dump.gpg}"
  if [[ "$stamp" < "$CUTOFF" ]]; then
    rclone deletefile "${BACKUP_REMOTE}/${f}" && log "o'chirildi: $f"
  fi
done

log "OK: ${NAME} ($(( $(stat -c %s "$WORK/$NAME") / 1024 )) KB), bulutda jami: ${COUNT} ta"
[ "${BACKUP_NOTIFY_SUCCESS:-false}" = "true" ] && notify "✅ SellerFlow backup: ${NAME}"
exit 0
