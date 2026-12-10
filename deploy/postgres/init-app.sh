#!/bin/sh
set -eu

# 镜像仅在数据卷为空时运行此脚本。应用角色拥有项目数据库，无实例级管理权限。
CATALOG_PASSWORD=$(cat /run/secrets/postgres_app)
export CATALOG_PASSWORD
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<'SQL'
\getenv catalog_password CATALOG_PASSWORD
CREATE ROLE easy_choose WITH LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD :'catalog_password';
ALTER DATABASE easy_choose OWNER TO easy_choose;
REVOKE CONNECT ON DATABASE easy_choose FROM PUBLIC;
SQL
