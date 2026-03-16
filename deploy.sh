#!/bin/bash
# =============================================================
# Kambar — Ubuntu Server Deploy Script
# Tested on Ubuntu 22.04 / 24.04
# =============================================================
set -e

RED='\033[0;31m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'; NC='\033[0m'
info()    { echo -e "${GREEN}[INFO]${NC} $1"; }
warn()    { echo -e "${YELLOW}[WARN]${NC} $1"; }
error()   { echo -e "${RED}[ERROR]${NC} $1"; exit 1; }

# ---------- 1. Check root ----------
if [ "$EUID" -ne 0 ]; then error "Run as root: sudo bash deploy.sh"; fi

# ---------- 2. Install Docker ----------
if ! command -v docker &>/dev/null; then
    info "Installing Docker..."
    apt-get update -qq
    apt-get install -y -qq ca-certificates curl gnupg
    install -m 0755 -d /etc/apt/keyrings
    curl -fsSL https://download.docker.com/linux/ubuntu/gpg | gpg --dearmor -o /etc/apt/keyrings/docker.gpg
    chmod a+r /etc/apt/keyrings/docker.gpg
    echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] \
https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" \
        | tee /etc/apt/sources.list.d/docker.list > /dev/null
    apt-get update -qq
    apt-get install -y -qq docker-ce docker-ce-cli containerd.io docker-compose-plugin
    info "Docker installed."
else
    info "Docker already installed: $(docker --version)"
fi

# ---------- 3. Install docker-compose (v2) ----------
if ! docker compose version &>/dev/null; then
    info "Installing docker-compose plugin..."
    apt-get install -y -qq docker-compose-plugin
fi

# ---------- 4. Check .env ----------
if [ ! -f .env ]; then
    warn ".env not found. Copying from .env.example..."
    cp .env.example .env
    warn "EDIT .env with your secrets before continuing!"
    warn "  nano .env"
    echo ""
    read -p "Press ENTER after editing .env to continue, or Ctrl+C to abort..."
fi

# ---------- 5. Run migrations ----------
info "Running database migrations..."
docker compose -f docker-compose.prod.yml run --rm backend \
    sh -c "alembic upgrade head"

# ---------- 6. Build & start all services ----------
info "Building and starting all services (this may take a few minutes)..."
docker compose -f docker-compose.prod.yml up -d --build

# ---------- 7. Wait for health ----------
info "Waiting for services to become healthy..."
sleep 10

# ---------- 8. Status ----------
echo ""
info "=== Service Status ==="
docker compose -f docker-compose.prod.yml ps
echo ""
info "=== Done! ==="
info "App is available at: http://$(hostname -I | awk '{print $1}')"
info "              or at: http://localhost"
