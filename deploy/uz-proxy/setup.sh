#!/usr/bin/env bash
# SellerFlow — Uzum uchun O'zbekistondagi chiquvchi proksi (Squid, login/parol bilan).
#
# Nima uchun: Uzum Seller OpenAPI WAF'i xorijiy (masalan Railway EU) IP'lardan kelgan so'rovlarni 403 bilan bloklaydi.
# Ilova (UZUM_PROXY_URL) faqat Uzum so'rovlarini shu proksi orqali yuboradi; bot, Telegram va baza bunga bog'liq emas.
#
# Ishlatish (O'zbekistondagi toza Ubuntu 22.04/24.04 yoki Debian 12 VPS'da, root sifatida):
#   curl -fsSLO https://raw.githubusercontent.com/xudoyberdiyev-dev/sellerflow/main/deploy/uz-proxy/setup.sh
#   bash setup.sh            # port sukut bo'yicha 3128;  boshqa port: PROXY_PORT=8443 bash setup.sh
#
# Natija: /root/sellerflow-uzum-proxy.txt faylida UZUM_PROXY_URL (faqat root o'qiy oladi). Ekranga parol chiqarilmaydi.
# Xavfsizlik: proksi FAQAT api-seller.uzum.uz:443 ga CONNECT ruxsat beradi — ochiq proksi bo'lib qolmaydi.
set -euo pipefail

PROXY_PORT="${PROXY_PORT:-3128}"
PROXY_USER="${PROXY_USER:-sellerflow}"
OUT=/root/sellerflow-uzum-proxy.txt

[ "$(id -u)" -eq 0 ] || { echo "root sifatida ishga tushiring" >&2; exit 1; }
case "$PROXY_PORT" in ''|*[!0-9]*) echo "PROXY_PORT raqam bo'lishi kerak" >&2; exit 1;; esac

export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
apt-get install -y -qq squid apache2-utils curl openssl >/dev/null

if [ -s "$OUT" ] && [ -s /etc/squid/sellerflow.passwd ]; then
  echo "Proksi avval sozlangan — parol o'zgartirilmadi. Qayta yaratish uchun $OUT ni o'chirib, skriptni qayta ishga tushiring."
else
  PASS="$(openssl rand -hex 24)"
  htpasswd -bcB /etc/squid/sellerflow.passwd "$PROXY_USER" "$PASS" >/dev/null 2>&1
  PUBLIC_IP="$(curl -fsS --max-time 10 https://api.ipify.org || echo SERVER_IP)"
  umask 077
  printf 'UZUM_PROXY_URL=http://%s:%s@%s:%s\n' "$PROXY_USER" "$PASS" "$PUBLIC_IP" "$PROXY_PORT" > "$OUT"
  unset PASS
fi
chown proxy:proxy /etc/squid/sellerflow.passwd 2>/dev/null || true
chmod 640 /etc/squid/sellerflow.passwd

BASIC_HELPER="$(ls /usr/lib/squid/basic_ncsa_auth 2>/dev/null || ls /usr/lib/squid3/basic_ncsa_auth)"
[ -f /etc/squid/squid.conf.orig ] || cp /etc/squid/squid.conf /etc/squid/squid.conf.orig
cat > /etc/squid/squid.conf <<EOF
# SellerFlow — faqat Uzum Seller OpenAPI uchun chiquvchi proksi
http_port ${PROXY_PORT}
auth_param basic program ${BASIC_HELPER} /etc/squid/sellerflow.passwd
auth_param basic realm sellerflow
auth_param basic credentialsttl 2 hours
acl authed proxy_auth REQUIRED
acl uzum_api dstdomain api-seller.uzum.uz
acl SSL_ports port 443
acl CONNECT method CONNECT

http_access deny !authed
http_access deny CONNECT !SSL_ports
http_access allow authed uzum_api
http_access deny all

# Anonimlik: ilova IP'si va proksi sarlavhalari Uzum'ga yuborilmaydi
forwarded_for delete
via off
request_header_access X-Forwarded-For deny all
cache deny all
cache_mem 8 MB
access_log daemon:/var/log/squid/access.log squid
logfile_rotate 7
EOF

squid -k parse >/dev/null 2>&1 || { echo "squid konfiguratsiyasida xato" >&2; squid -k parse; exit 1; }
systemctl enable --now squid >/dev/null
systemctl restart squid

if command -v ufw >/dev/null 2>&1 && ufw status | grep -q "Status: active"; then
  ufw allow "${PROXY_PORT}/tcp" >/dev/null
fi

# O'z-o'zini tekshirish: proksi orqali Uzum'ga (kalitsiz) so'rov — 401/403 JSON kutiladi, WAF HTML emas
URL_LINE="$(cut -d= -f2- "$OUT")"
CODE="$(curl -s -o /tmp/uzum-check.out -w '%{http_code}' --max-time 20 -x "$URL_LINE" \
        https://api-seller.uzum.uz/api/seller-openapi/v1/shops || true)"
CT="$(head -c 200 /tmp/uzum-check.out | tr -d '\n' | cut -c1-80)"
rm -f /tmp/uzum-check.out
echo
echo "Proksi tayyor: port ${PROXY_PORT}, faqat api-seller.uzum.uz ga ruxsat."
echo "Uzum tekshiruvi (kalitsiz): HTTP ${CODE} — javob boshi: ${CT}"
case "$CT" in
  *"<html"*|*"<!DOCTYPE"*|*"<!doctype"*) echo "OGOHLANTIRISH: Uzum HTML qaytardi — bu IP ham bloklangan bo'lishi mumkin." ;;
  *) echo "Yaxshi: Uzum API JSON qaytardi (kalit yo'qligi uchun 401/403 — normal)." ;;
esac
echo
echo "UZUM_PROXY_URL qiymati: $OUT faylida (cat $OUT). Uni Railway → sellerflow → Variables ga o'zingiz kiriting."
