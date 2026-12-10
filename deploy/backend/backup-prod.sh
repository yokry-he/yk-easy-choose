#!/bin/sh
set -eu
umask 077

backup_root=/opt/yk-easy-choose-prod-backups
secret=/opt/yk-easy-choose-prod-db/.secrets/mysql-app
install -d -m 0700 "$backup_root"
snapshot=$(mktemp -d "$backup_root/.pending-XXXXXXXX")
trap 'rm -rf -- "$snapshot"' EXIT

# 先取一致性快照，再归档只新增的配图。凭据通过标准输入进入短期客户端。
docker exec -i yk-easy-choose-db-mysql-1 sh -ec '
    IFS= read -r MYSQL_PWD
    export MYSQL_PWD
    exec mysqldump --user=easy_choose_prod --single-transaction --no-tablespaces \
        --set-gtid-purged=OFF --skip-triggers easy_choose_prod
' < "$secret" > "$snapshot/mysql.sql"

docker exec yk-easy-choose-prod-web-web-1 tar -C /app/uploads -czf - . > "$snapshot/uploads.tar.gz"
(cd "$snapshot" && sha256sum mysql.sql uploads.tar.gz > SHA256SUMS)
destination="$backup_root/$(date -u +%Y%m%dT%H%M%SZ)-${snapshot##*-}"
mv -- "$snapshot" "$destination"
trap - EXIT
printf '%s\n' "$destination"
