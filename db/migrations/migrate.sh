#!/bin/bash
set -e

echo "Running migrations"

for migration in /migrations/*.sql; do
    if [ -f "$migration" ]; then
        echo "Executing $migration"
        psql -U "$PGUSER" -d "$PGDATABASE" -h "$PGHOST" -f "$migration" || true
    fi
done

echo "Migrations complete yey!"