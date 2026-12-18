#!/bin/sh
# Start command on Render: set up the database, load the demo data and pictures, then serve.
set -e
export APP_BASE_URL="${APP_BASE_URL:-$RENDER_EXTERNAL_URL}"
alembic upgrade head
python -m scripts.seed || echo "seed skipped: database already has data"
python -m scripts.demo_media --shared || echo "demo pictures skipped"
exec uvicorn app.main:app --host 0.0.0.0 --port "${PORT:-8000}" --proxy-headers --forwarded-allow-ips="*"
