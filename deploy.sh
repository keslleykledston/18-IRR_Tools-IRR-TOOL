#!/usr/bin/env bash
# Implantação completa do IRR Manager (build frontend, imagem Docker e subida)
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
IMAGE_NAME="${IMAGE_NAME:-irr-tool-irr-manager}"
IRR_PORT="${IRR_PORT:-8081}"

info() { printf "\033[1;32m[INFO]\033[0m %s\n" "$*"; }
warn() { printf "\033[1;33m[WARN]\033[0m %s\n" "$*"; }
err()  { printf "\033[1;31m[ERR ]\033[0m %s\n" "$*"; }

check_dep() {
  if ! command -v "$1" >/dev/null 2>&1; then
    err "Dependência ausente: $1"
    exit 1
  fi
}

info "Verificando dependências..."
check_dep docker
check_dep docker-compose

info "Usando porta externa: ${IRR_PORT}"
info "Nome da imagem: ${IMAGE_NAME}"

if [ ! -d "${ROOT}/frontend/dist" ]; then
  info "Bundle frontend não encontrado. Construindo..."
  pushd "${ROOT}/frontend" >/dev/null
  npm install
  npm run build
  popd >/dev/null
else
  warn "Bundle existente em frontend/dist — mantendo."
fi

info "Construindo imagem e subindo serviços..."
IMAGE_NAME="${IMAGE_NAME}" IRR_PORT="${IRR_PORT}" docker compose -f "${ROOT}/docker-compose.yml" up --build -d

info "Serviços ativos:"
docker ps --filter "name=irr-manager"

cat <<EOF

Pronto!
- UI:      http://localhost:${IRR_PORT}/app
- API:     http://localhost:${IRR_PORT}
- Parar:   docker compose -f "${ROOT}/docker-compose.yml" down
- Logs:    docker compose -f "${ROOT}/docker-compose.yml" logs -f irr-manager

Para usar outra porta, exporte IRR_PORT antes de rodar este script.
EOF
