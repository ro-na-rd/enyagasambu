#!/bin/bash
# E-Nyagasambu Production Deployment Script
# Run this on a fresh server with Docker and Docker Compose installed

set -e

echo "=== E-Nyagasambu Production Deployment ==="

# 1. Check prerequisites
echo "[1/7] Checking prerequisites..."
command -v docker >/dev/null 2>&1 || { echo "ERROR: Docker not installed"; exit 1; }
command -v docker compose >/dev/null 2>&1 || { echo "ERROR: Docker Compose not installed"; exit 1; }

# 2. Create .env from template if it doesn't exist
echo "[2/7] Setting up environment..."
if [ ! -f .env ]; then
  cp .env.prod.example .env
  echo "Created .env from .env.prod.example — edit it with your production values before starting!"
  echo "Required: JWT_SECRET, MYSQL_ROOT_PASSWORD, SMTP credentials, API keys"
  exit 1
fi

# 3. Validate critical env vars
echo "[3/7] Validating environment variables..."
set -a
source .env
set +a

require_value() {
  name="$1"
  value=$(eval "printf '%s' \"\${$name:-}\"")
  if [ -z "$value" ] || printf '%s' "$value" | grep -q '^change_to_'; then
    echo "ERROR: Set $name in .env before deploying"
    exit 1
  fi
}

for required in \
  JWT_SECRET MYSQL_ROOT_PASSWORD DB_PASSWORD MINIO_ROOT_USER MINIO_ROOT_PASSWORD \
  CLIENT_URL FRONTEND_URL NEXT_PUBLIC_API_URL NEXT_PUBLIC_SITE_URL S3_PUBLIC_URL; do
  require_value "$required"
done

if [ "${#JWT_SECRET}" -lt 32 ]; then
  echo "ERROR: JWT_SECRET must contain at least 32 characters"
  echo "  Generate with: node -e \"console.log(require('crypto').randomBytes(64).toString('hex'))\""
  exit 1
fi

if [ "${MOMO_ENV:-sandbox}" = "production" ]; then
  for required in MOMO_SUBSCRIPTION_KEY MOMO_USER_ID MOMO_API_KEY; do
    require_value "$required"
  done
fi
if [ -z "$SMTP_USER" ] || [ -z "$SMTP_PASS" ]; then
  echo "WARNING: SMTP_USER and SMTP_PASS are not set. Email notifications will not work."
fi
if [ -z "$AT_API_KEY" ] || [ -z "$AT_USERNAME" ]; then
  echo "WARNING: AT_API_KEY and AT_USERNAME are not set. SMS notifications will not work."
fi

# 4. Build Docker images (production overlay)
echo "[4/7] Building Docker images (production)..."
docker compose -f docker-compose.yml -f docker-compose.prod.yml build --no-cache

# 5. Start services
echo "[5/7] Starting services..."
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --force-recreate --remove-orphans

# 6. Wait for health checks
echo "[6/7] Waiting for services to be healthy..."
sleep 15
docker compose -f docker-compose.yml -f docker-compose.prod.yml ps

# 7. Done
DOMAIN=$(grep -oP '(?<=FRONTEND_URL=https?://)[^/]+' .env 2>/dev/null || echo "your-domain.com")
echo ""
echo "=== Deployment Complete ==="
echo "Frontend:    https://${DOMAIN}"
echo "Backend API: https://${DOMAIN}/api/health"
echo ""
echo "Next steps:"
echo "  1. Point your domain DNS to this server's IP"
echo "  2. Ensure ports 80 and 443 are open in your firewall"
echo "  3. Caddy will automatically obtain HTTPS certificates"
echo "  4. To view logs: docker compose -f docker-compose.yml -f docker-compose.prod.yml logs -f"
