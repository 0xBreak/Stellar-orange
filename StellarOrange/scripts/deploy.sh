#!/usr/bin/env bash
# Деплой payment-registry + payment-tracker на Stellar Testnet, привязка
# их друг к другу (inter-contract communication), вывод адресов и .env
# для фронтенда одной командой.
#
# Использование:
#   ./scripts/deploy.sh <ключ-identity>
# Ключ должен быть уже добавлен через `stellar keys add <alias> --secret-key`
# или сгенерирован через `stellar keys generate <alias> --network testnet --fund`.

set -euo pipefail

IDENTITY="${1:?Использование: ./scripts/deploy.sh <identity-alias>}"
NETWORK="testnet"
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CONTRACTS_DIR="$ROOT_DIR/contracts"
FRONTEND_ENV="$ROOT_DIR/frontend/.env"

echo "==> Собираю payment-registry"
(cd "$CONTRACTS_DIR/payment-registry" && stellar contract build)

echo "==> Собираю payment-tracker"
(cd "$CONTRACTS_DIR/payment-tracker" && stellar contract build)

echo "==> Деплою payment-registry"
REGISTRY_ID=$(stellar contract deploy \
  --wasm "$CONTRACTS_DIR/payment-registry/target/wasm32v1-none/release/payment_registry.wasm" \
  --source "$IDENTITY" \
  --network "$NETWORK")
echo "    Registry ID: $REGISTRY_ID"

echo "==> Деплою payment-tracker"
TRACKER_ID=$(stellar contract deploy \
  --wasm "$CONTRACTS_DIR/payment-tracker/target/wasm32v1-none/release/payment_tracker.wasm" \
  --source "$IDENTITY" \
  --network "$NETWORK")
echo "    Tracker ID:  $TRACKER_ID"

echo "==> Привязываю registry к tracker (inter-contract call setup)"
stellar contract invoke \
  --id "$TRACKER_ID" \
  --source "$IDENTITY" \
  --network "$NETWORK" \
  -- initialize \
  --registry_id "$REGISTRY_ID"

cat > "$FRONTEND_ENV" << EOF
VITE_CONTRACT_ID=$TRACKER_ID
VITE_REGISTRY_ID=$REGISTRY_ID
EOF

echo ""
echo "==> Готово. Записано в frontend/.env:"
cat "$FRONTEND_ENV"
echo ""
echo "Сохрани оба ID для README:"
echo "  Tracker Contract ID:  $TRACKER_ID"
echo "  Registry Contract ID: $REGISTRY_ID"
