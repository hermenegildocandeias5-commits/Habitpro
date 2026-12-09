#!/usr/bin/env bash
# Aplica as migrações numa base PostgreSQL local descartável e executa os testes SQL (RLS, integridade, funções).
# Requer: psql e um servidor PostgreSQL acessível (PGHOST/PGUSER/...). Uso: npm run test:db
set -euo pipefail
DB=${HABITPRO_TEST_DB:-habitpro_test}
DIR="$(cd "$(dirname "$0")" && pwd)"
PSQL="psql -v ON_ERROR_STOP=1 -q -X"
$PSQL -d postgres -c "drop database if exists $DB" -c "create database $DB"
$PSQL -d "$DB" -f "$DIR/00_supabase_stub.sql"
for f in "$DIR"/../migrations/*.sql; do
  echo "→ migração $(basename "$f")"
  $PSQL -d "$DB" -f "$f"
done
for f in "$DIR"/[1-9]*_test.sql; do
  echo "→ teste $(basename "$f")"
  $PSQL -d "$DB" -f "$f"
done
echo "✔ Todos os testes SQL passaram"
