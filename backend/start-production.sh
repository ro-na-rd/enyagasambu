#!/bin/sh
set -eu

# Schema changes run with the database administrator account. The API process
# starts afterwards with the limited application account configured in DB_USER.
MIGRATION_DB_USER="${MIGRATION_DB_USER:-root}"
MIGRATION_DB_PASSWORD="${MIGRATION_DB_PASSWORD:-${MYSQL_ROOT_PASSWORD:-}}"

if [ -z "$MIGRATION_DB_PASSWORD" ]; then
  echo "MIGRATION_DB_PASSWORD or MYSQL_ROOT_PASSWORD must be set" >&2
  exit 1
fi

DB_USER="$MIGRATION_DB_USER" DB_PASSWORD="$MIGRATION_DB_PASSWORD" node src/scripts/initDb.js
DB_USER="$MIGRATION_DB_USER" DB_PASSWORD="$MIGRATION_DB_PASSWORD" node src/scripts/migrate.js --apply
exec node src/index.js
