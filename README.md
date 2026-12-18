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

| | |
|---|---|
| ▶ **Demo video (82s)** | https://youtu.be/AjeWOoG9nbo |
| 🌐 **Live demo (testnet)** | https://lembang78.github.io/linkbayar/ — create a link, connect Freighter in Testnet mode, pay Circle USDC, watch the content unlock |
| 🔓 **Paid demo link** | https://lembang78.github.io/linkbayar/l/?id=3 — opens with content already unlocked and escrow status read live from the contract; no wallet needed to verify |
| ⛓ **Escrow contract** | [`CBSUKX5U…64BD5`](https://stellar.expert/explorer/testnet/contract/CBSUKX5URL65JVVXGLGTOSENG23CREFLG66PA4SOIOSXJ7ZIENL64BD5) on stellar.expert |

![LinkBayar — One link. Pay USDC. Content unlocks.](docs/hero.png)

## Why it stands out

- **x402-style 402 panel** — content sits behind a Payment Required panel with
  price + asset + payee + live escrow status. Honestly: this static page
  returns no real HTTP 402 response and no facilitator verifies payment yet,
  so agents cannot pay through the x402 protocol today. That is What's Next,
  not claimed here.
- **Real Circle USDC on Stellar** — not a mock token. The live demo escrow is
  initialized with Circle's official testnet USDC SAC.
- **Escrow that protects both sides** — buyer confirms → creator gets paid;
  buyer goes silent → auto-release after 24h; buyer complains → dispute freezes
  the clock and an arbiter refunds or releases. Every path is proven live below.
- **Content actually reaches the buyer** — creator content is AES-GCM
  encrypted in the browser and travels inside the share link fragment
  (`#c=…&k=…`, never sent to a server). The pay page decrypts it only after
  reading a Paid status on-chain and confirming the connected wallet is the
  buyer — on any device, no creator browser involved. Limit, honestly: the
  key rides inside the link, so a technical link-holder can extract it;
  cryptographic enforcement needs a key-release server (What's Next).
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
| create → pay → dispute → **refund** | `Refunded`, buyer made whole | dispute [`722092faae156bcc9e8288603a8f65a18e10d367b18d2ae34d225e5c56554861`](https://stellar.expert/explorer/testnet/tx/722092faae156bcc9e8288603a8f65a18d2ae34d225e5c56554861), resolve [`b1d1025678dfd7fb82c24492260e4d53a499864fef42b6927acf2e0f2ce69bba`](https://stellar.expert/explorer/testnet/tx/b1d1025678dfd7fb82c24492260e4d53a499864fef42b6927acf2e0f2ce69bba) |
| create → pay → dispute → **release** | `Released`, creator +1 USDC | dispute [`6af23a8c5189d02c21ef67b031ea3517048745f0ae34bf10cfb2c69b8220e7d1`](https://stellar.expert/explorer/testnet/tx/6af23a8c5189d02c21ef67b031ea3517048745f0ae34bf10cfb2c69b8220e7d1), resolve [`ee2248c2916e9aabf137454cddc89889ee586f73dba6c6e7015954c7ec98d497`](https://stellar.expert/explorer/testnet/tx/ee2248c2916e9aabf137454cddc89889ee586f73dba6c6e7015954c7ec98d497) |
| create → pay → **confirm_release** | `Released`, creator +1 USDC | pay [`8ad64bea7a054a20cff178e96268b8cb383f1f95688b3ba713afcd07beab50f1`](https://stellar.expert/explorer/testnet/tx/8ad64bea7a054a20cff178e96268b8cb383f1f95688b3ba713afcd07beab50f1), confirm [`7ba5e91e096f4e6159276f864876999f01919b90f629be263a74897fe686bc0a`](https://stellar.expert/explorer/testnet/tx/7ba5e91e096f4e6159276f864876999f01919b90f629be263a74897fe686bc0a) |
| pay → wait → **timeout_release** | `Released` by a third party | timeout [`bfd8e25a8e9fb9961b4ee0fef1179b95c04d027faeb34994894157d364f522f1`](https://stellar.expert/explorer/testnet/tx/bfd8e25a8e9fb9961b4ee0fef1179b95c04d027faeb34994894157d364f522f1) (90s test instance, see note) |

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

## Screenshots

| Buyer sees HTTP 402 — price, asset, escrow status | Every escrow path proven live |
|---|---|
| ![HTTP 402 payment panel](docs/http-402.png) | ![Escrow paths proven on testnet](docs/escrow-proof.png) |

## How it works

```text
Creator creates link (title + price + content)  create_link; content AES-GCM
                                                  encrypted into link fragment
Buyer opens /l/?id=<id>#c=…&k=… on any device → 402 panel + live escrow status
Buyer pays → USDC locked in Soroban escrow    pay            status: Paid
Page reads Paid on-chain, checks wallet = buyer, decrypts content locally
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
  lib/stellar.ts          stellar-sdk + Freighter helpers, read-only status
  lib/content.ts          AES-GCM fragment content + seeded paid demo
contracts/linkbayar/
  src/lib.rs              escrow: initialize, create_link, pay, confirm_release,
                          timeout_release, dispute, resolve_dispute, get_link
  src/test.rs             13 unit tests
tools/                    Node proof scripts (deploy, Circle USDC live, timeout live)
```

## Honest limits (v1)

- **x402 pattern only — no real HTTP 402, no facilitator.** This is a static
  GitHub Pages app: no server returns a 402 response, no facilitator verifies
  payment, and agents cannot pay via the x402 protocol today. The panel shows
  price/asset/payee and payment settles on-chain. We don't claim an
  integration we haven't built.
- **Content key rides inside the link.** Creator content is AES-GCM encrypted
  into the link fragment and the page only decrypts after on-chain payment by
  the recorded buyer, on any device. But a technical link-holder can extract
  the key from the fragment before paying — a static app cannot enforce
  key release. A key-release server / facilitator that hands over the key
  only after verifying payment is What's Next. Content is text-sized
  (±4,000 chars); large files are delivered as a secret download link inside
  the encrypted content.
- **Timeout proof used a 90-second test instance**, not the production 24h
  clock (same code path; see Live proof note).
- **Single arbiter (admin) in v1** for dispute rulings.
- **Fixed 24h timeout** in production; per-link timeout is What's Next.

## What's Next

1. **Real x402 facilitator + key-release server** — a server that returns a
   true HTTP 402, verifies payment, and only then releases the content key,
   so agents can pay protocol-native and the key never rides in the link.
2. **Encrypted content on IPFS** for large files, key released by the server
   above after `pay` confirms.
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
