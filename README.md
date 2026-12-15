# LinkBayar — One link. Pay USDC. Content unlocks.

**Sell a digital file with one link. The buyer pays Circle USDC on Stellar, the
content unlocks instantly, and a Soroban escrow protects both sides until the
buyer confirms, 24 hours pass, or a dispute is resolved.**

Built for Indonesian creators who sell ebooks, templates, and mini-courses over
WhatsApp and social media — no marketplace account, no card checkout, no
marketplace cut. Create a link, share it, get paid in USDC.

> Kreator Indonesia jual ebook / template / kelas mini tanpa daftar marketplace.
> Buat link, pembeli bayar USDC sekali di Stellar, konten langsung terbuka, dana
> ditahan escrow Soroban sampai pembeli konfirmasi — atau cair otomatis 24 jam.

**Stellar Hacks: Full Orbit (DoraHacks) — The 2026 Year in Review Hackathon**

**Live demo (testnet): https://lembang78.github.io/linkbayar/** — create a link,
connect Freighter in Testnet mode, pay Circle USDC, watch the content unlock.
Paid demo link: https://lembang78.github.io/linkbayar/l/?id=3

## Why it stands out

- **x402-style agent payments** — content sits behind an HTTP `402 Payment
  Required` panel with price + asset + payee, the shape agents and browsers
  already understand. (Pattern, honestly: full facilitator verification is in
  What's Next, not claimed today.)
- **Real Circle USDC on Stellar** — not a mock token. The live demo escrow is
  initialized with Circle's official testnet USDC SAC.
- **Escrow that protects both sides** — buyer confirms → creator gets paid;
  buyer goes silent → auto-release after 24h; buyer complains → dispute freezes
  the clock and an arbiter refunds or releases. Every path is proven live below.
- **Built for a real seller** — Indonesian creators selling digital goods over
  chat apps, where "transfer dulu, file dikirim" runs on trust alone today.

## Live proof (Stellar testnet — no real money)

**Escrow contract (Circle USDC):**
[`CBSUKX5URL65JVVXGLGTOSENG23CREFLG66PA4SOIOSXJ7ZIENL64BD5`](https://stellar.expert/explorer/testnet/contract/CBSUKX5URL65JVVXGLGTOSENG23CREFLG66PA4SOIOSXJ7ZIENL64BD5)

- Circle testnet USDC issuer (Circle docs): `GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5`
- USDC SAC: `CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA`
- Testnet USDC obtained by swapping testnet XLM on the SDEX (path payment
  `bc00d8be343d657429d096e6f70c3f6840af73bdec9162d78ebb57a1ea49fb1b`) — no faucet form needed.

Every escrow path, proven on-chain 16 Dec 2026 (full log: `CIRCLE-USDC-LIVE.md`):

| Path | Result | Key tx |
|---|---|---|
| create → pay → dispute → **refund** | `Refunded`, buyer made whole | dispute `722092fa…`, resolve `b1d10256…` |
| create → pay → dispute → **release** | `Released`, creator +1 USDC | dispute `6af23a8c…`, resolve `ee2248c2…` |
| create → pay → **confirm_release** | `Released`, creator +1 USDC | pay `8ad64bea…`, confirm `7ba5e91e…` |
| pay → wait → **timeout_release** | `Released` by a third party | timeout `bfd8e25a…` |

Timeout note, honestly: production timeout is a fixed 24h, so the live timeout
proof used a separate test instance
([`CAGK42HJYBSAEJJPH6GZPUTF34GEMX34K6DFLYWYV5E3G2TTVFA67HSP`](https://stellar.expert/explorer/testnet/contract/CAGK42HJYBSAEJJPH6GZPUTF34GEMX34K6DFLYWYV5E3G2TTVFA67HSP))
with a 90-second timeout — early call rejected, call after 90s released 1 USDC
to the creator (2 → 3 USDC). Same code path, shorter clock. Full log:
`TIMEOUT-LIVE.md`.

Earlier tUSDC instance (first proof, 11 Dec):
`CCRIN46EZ42F56BB3UY7DC5K467B5ELXYHFF6FYDP2O3FTKVL5LZGPZZ` — see
`DEPLOY-TESTNET.md`. The contract is token-agnostic; the token is one
`initialize` argument, so mainnet is the same contract with Circle's mainnet
USDC SAC.

Contract tests: **13/13** (`cargo test -p linkbayar`) — every success path and
every rejection (double pay, non-buyer confirm, early timeout, non-admin
resolve, …).

## How it works

```text
Creator creates link (title + price)          create_link
Buyer opens /l/?id=<id> → HTTP 402 panel          price + USDC + escrow status
Buyer pays → USDC locked in Soroban escrow    pay            status: Paid
Content unlocks in the browser
Buyer clicks "Saya terima"                    confirm_release → creator paid
…or 24h of silence                            timeout_release → creator paid
…or buyer complains                           dispute → arbiter refunds/releases
```

| Status | Meaning |
|---|---|
| `Open` | Link created, unpaid |
| `Paid` | USDC in escrow, content unlocked |
| `Released` | Creator paid (confirm / timeout / dispute ruling) |
| `Refunded` | Buyer refunded (dispute ruling) |
| `Disputed` | Buyer complained, clock frozen, arbiter decides |

## Run it locally

### Contract (Rust + Stellar CLI)

```sh
rustup target add wasm32v1-none
stellar contract build
cargo test -p linkbayar        # 13/13

stellar keys generate deployer --network testnet --fund
stellar contract deploy \
  --wasm target/wasm32v1-none/release/linkbayar.wasm \
  --source-account deployer --network testnet --alias linkbayar
# then initialize(admin, <USDC SAC>) — testnet SAC above
```

Reproduce the live proofs (Node ≥ 20; on networks behind a proxy add
`NODE_USE_ENV_PROXY=1`):

```sh
cd tools && npm install
node circle-usdc-live.mjs   # trustlines, SDEX swap, deploy, dispute both ways, confirm
node timeout-live.mjs       # 90-second test instance timeout proof
```

### Frontend (Next.js + Freighter)

```sh
cd frontend
npm install
cp .env.example .env.local
npm run dev                  # http://localhost:3000
```

Wallet: Freighter in Testnet mode. Testnet only — never enter a mainnet secret.

## Architecture

```text
frontend/                 Next.js static export — hero, create link, /l/?id= 402 pay page
  app/page.tsx            create-link flow (Freighter or testnet secret demo)
  app/l/page.tsx            HTTP 402 panel, pay, unlock, confirm/dispute
  lib/stellar.ts          stellar-sdk + Freighter helpers
contracts/linkbayar/
  src/lib.rs              escrow: initialize, create_link, pay, confirm_release,
                          timeout_release, dispute, resolve_dispute, get_link
  src/test.rs             13 unit tests
tools/                    Node proof scripts (deploy, Circle USDC live, timeout live)
```

## Honest limits (v1)

- **x402 pattern, not full facilitator verification.** The 402 panel carries
  price/asset/payee and payment settles on-chain; server-side facilitator
  signature verification is What's Next. We don't claim an integration we
  haven't built.
- **Content v1 lives in the creator's browser** (localStorage); the contract
  stores title, price, buyer, and payment status. Encrypted IPFS content is
  What's Next.
- **Single arbiter (admin) in v1** for dispute rulings.
- **Fixed 24h timeout** in production; per-link timeout is What's Next.

## What's Next

1. **Full x402 facilitator verification** so agents can pay server-verified,
   not just on-chain-status-verified.
2. **Encrypted content on IPFS** — decryption key released automatically after
   `pay` confirms, so buyers on any device unlock the file.
3. **Per-link timeout + price in Rupiah** (IDR display via oracle) for
   Indonesian creators.
4. **Multisig / committee arbiter** replacing the single admin, with
   evidence-based auto-refund rules.
5. **Mainnet + CCTP** — same contract, Circle mainnet USDC SAC; buyers from
   other chains pay via CCTP without leaving their wallet.
6. **Creator dashboard** — sales, pending escrows, one-tap WhatsApp share.

## License

MIT. Contract written from scratch for this hackathon (Soroban SDK, SEP-41
token interface). Initial scaffold from `stellar contract init` (Stellar
Development Foundation).
