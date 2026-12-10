#!/bin/sh
set -eu
umask 077

backup_root=/opt/yk-easy-choose-backups
install -d -m 0700 "$backup_root"
snapshot=$(mktemp -d "$backup_root/.pending-XXXXXXXX")
trap 'rm -rf -- "$snapshot"' EXIT

# 先取数据库一致性快照，再归档只新增的配图，确保数据库引用的图片已存在。
docker compose -f /opt/yk-easy-choose-db/compose.yaml exec -T mysql sh -ec '
  MYSQL_PWD=$(cat /run/secrets/mysql_app)
  export MYSQL_PWD
  exec mysqldump --user=easy_choose --single-transaction --no-tablespaces --set-gtid-purged=OFF easy_choose
' > "$snapshot/mysql.sql"

docker compose -f /opt/yk-easy-choose-pg/compose.yaml exec -T postgres \
  pg_dump -U easy_choose -d easy_choose -Fc > "$snapshot/postgres.dump"

docker compose -f /opt/yk-easy-choose-web/compose.yaml exec -T web \
  tar -C /app/uploads -czf - . > "$snapshot/uploads.tar.gz"

(cd "$snapshot" && sha256sum mysql.sql postgres.dump uploads.tar.gz > SHA256SUMS)
timestamp=$(date -u +%Y%m%dT%H%M%SZ)
published="$backup_root/$timestamp-${snapshot##*-}"
mv -- "$snapshot" "$published"
trap - EXIT
printf '%s\n' "$published"
