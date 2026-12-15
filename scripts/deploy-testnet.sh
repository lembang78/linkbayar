#!/usr/bin/env bash
# Deploy LinkBayar ke Stellar Testnet + buktikan alur penuh (create -> pay -> confirm).
# Tanpa uang asli.
#
# CATATAN PENTING (11 Des 2026): Stellar CLI 30.0.1 di VM ini TIDAK BISA mencapai
# Soroban RPC — CLI mengabaikan proxy env (direct egress mati di VM, error-nya
# "client error (Connect)" yang instan). Karena itu deploy + invoke dilakukan
# lewat Node + @stellar/stellar-sdk (tools/deploy.mjs), yang menghormati
# NODE_USE_ENV_PROXY=1. `stellar contract build` tetap dipakai untuk compile WASM.
#
# Jalankan dari root repo: bash scripts/deploy-testnet.sh
set -euo pipefail
export PATH="$HOME/.local/bin:$HOME/.cargo/bin:$PATH"

cd "$(dirname "$0")/.."

echo "== 1. Build kontrak (Stellar CLI, lokal, tanpa jaringan) =="
stellar contract build
ls -la target/wasm32v1-none/release/linkbayar.wasm

echo "== 2. Unit test =="
cargo test -p linkbayar

echo "== 3. Setup akun + tUSDC (Horizon testnet) =="
if [ ! -d tools/node_modules ]; then
  (cd tools && npm install --no-audit --no-fund @stellar/stellar-sdk)
fi
node tools/setup-tusdc.mjs

echo "== 4. Deploy SAC tUSDC (harus sebelum transfer pertama) =="
node tools/deploy-sac.mjs

echo "== 5. Deploy escrow + alur demo penuh =="
node tools/deploy.mjs

echo ""
echo "SELESAI. Bukti: DEPLOY-TESTNET.md"
