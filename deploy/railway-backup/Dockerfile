# Railway cron servisi: kunlik shifrlangan pg_dump → S3-mos bulut (Cloudflare R2 / Backblaze B2 / AWS S3).
# PG_MAJOR — Railway Postgres server versiyasi bilan bir xil bo'lsin (pg_dump server versiyasidan eski bo'lmasligi shart).
ARG PG_MAJOR=16
FROM postgres:${PG_MAJOR}
RUN apt-get update && apt-get install -y --no-install-recommends rclone ca-certificates curl gnupg \
    && rm -rf /var/lib/apt/lists/*
COPY deploy/railway-backup/backup-offsite.sh /usr/local/bin/backup-offsite.sh
RUN chmod 755 /usr/local/bin/backup-offsite.sh && useradd -m sfbackup
USER sfbackup
ENTRYPOINT ["/usr/local/bin/backup-offsite.sh"]
