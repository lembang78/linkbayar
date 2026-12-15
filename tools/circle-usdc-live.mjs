// LinkBayar — bukti live Circle USDC (testnet) + dispute/resolve.
// Jalankan: NODE_USE_ENV_PROXY=1 node tools/circle-usdc-live.mjs
// Testnet saja. Tidak ada mainnet, tidak ada uang asli.
import * as StellarSdk from '@stellar/stellar-sdk';
import fs from 'node:fs';
import crypto from 'node:crypto';

const { Keypair, Networks, TransactionBuilder, Operation, Address, Asset, nativeToScVal, scValToNative, BASE_FEE } = StellarSdk;
const { Server, assembleTransaction, Api } = StellarSdk.rpc;
const RPC_URL = 'https://soroban-testnet.stellar.org';
const server = new Server(RPC_URL);
const horizon = new StellarSdk.Horizon.Server('https://horizon-testnet.stellar.org');
const NETWORK = Networks.TESTNET;

// Circle docs (developers.circle.com/stablecoins/usdc-contract-addresses):
// Stellar Testnet USDC issuer. SAC diturunkan deterministik dari aset klasik.
const USDC_ISSUER = 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5';
const USDC = new Asset('USDC', USDC_ISSUER);
const USDC_SAC = USDC.contractId(NETWORK);
const EXPECTED_SAC = 'CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA';
const OLD_CONTRACT = 'CCRIN46EZ42F56BB3UY7DC5K467B5ELXYHFF6FYDP2O3FTKVL5LZGPZZ';
const PRICE = 10_000_000n; // 1 USDC, 7 desimal

const accounts = JSON.parse(fs.readFileSync(new URL('../.testnet-accounts.json', import.meta.url), 'utf8'));
const deployer = Keypair.fromSecret(accounts.deployer.secret);
const creator = Keypair.fromSecret(accounts.creator.secret);
const buyer = Keypair.fromSecret(accounts.buyer.secret);

const log = [];
const out = (l = '') => { console.log(l); log.push(l); };
const stringify = (v) => JSON.stringify(v, (k, val) => (typeof val === 'bigint' ? val.toString() : val));

async function sendSoroban(sourceKp, operations) {
  const source = await server.getAccount(sourceKp.publicKey());
  const tx = new TransactionBuilder(source, { fee: BASE_FEE, networkPassphrase: NETWORK })
    .addOperation(...operations).setTimeout(120).build();
  const sim = await server.simulateTransaction(tx);
  if (Api.isSimulationError(sim)) throw new Error('Simulasi gagal: ' + JSON.stringify(sim.error));
  const result = sim.result ? scValToNative(sim.result.retval) : null;
  const assembled = assembleTransaction(tx, sim).build();
  assembled.sign(sourceKp);
  const sent = await server.sendTransaction(assembled);
  if (sent.status === 'ERROR') throw new Error('Kirim tx gagal: ' + JSON.stringify(sent.errorResult || sent));
  for (let i = 0; i < 90; i++) {
    const res = await server.getTransaction(sent.hash);
    if (res.status === 'SUCCESS') return { hash: sent.hash, result };
    if (res.status === 'FAILED') throw new Error('Tx gagal di jaringan: ' + sent.hash);
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error('Tx tidak final: ' + sent.hash);
}

async function sendClassic(sourceKp, operations) {
  const source = await horizon.loadAccount(sourceKp.publicKey());
  const tx = new TransactionBuilder(source, { fee: BASE_FEE, networkPassphrase: NETWORK })
    .addOperation(...operations).setTimeout(120).build();
  tx.sign(sourceKp);
  const res = await horizon.submitTransaction(tx);
  return res.hash;
}

const invokeOp = (cid, method, args) => new StellarSdk.Contract(cid).call(method, ...args);
const addr = (a) => new Address(a).toScVal();
const u64 = (n) => nativeToScVal(n, { type: 'u64' });

async function usdcBalance(kp) {
  const acc = await horizon.loadAccount(kp.publicKey());
  const b = acc.balances.find((x) => x.asset_code === 'USDC' && x.asset_issuer === USDC_ISSUER);
  return b ? parseFloat(b.balance) : null; // null = belum ada trustline
}

async function ensureTrustline(name, kp) {
  const bal = await usdcBalance(kp);
  if (bal !== null) { out(`Trustline USDC ${name}: sudah ada, saldo ${bal}`); return bal; }
  const hash = await sendClassic(kp, [Operation.changeTrust({ asset: USDC })]);
  out(`Trustline USDC ${name}: dibuat, tx \`${hash}\``);
  return 0;
}

async function main() {
  out('## Circle USDC live + dispute (16 Dec 2026)');
  out('');
  out(`Issuer Circle testnet (docs Circle): \`${USDC_ISSUER}\``);
  out(`SAC turunan SDK: \`${USDC_SAC}\` — cocok dengan SAC publik: ${USDC_SAC === EXPECTED_SAC}`);
  if (USDC_SAC !== EXPECTED_SAC) throw new Error('SAC tidak cocok, berhenti.');

  // 0. Kontrak lama masih hidup?
  const old = await sendSoroban(buyer, [invokeOp(OLD_CONTRACT, 'get_link', [u64(1)])]);
  out(`Kontrak lama \`${OLD_CONTRACT}\` masih hidup di testnet, get_link(1): ${stringify(old.result)}`);
  out('');

  // 1. Trustline + saldo USDC
  await ensureTrustline('deployer/admin', deployer);
  await ensureTrustline('creator', creator);
  let buyerBal = await ensureTrustline('buyer', buyer);
  if (buyerBal < 5) {
    out(`Saldo USDC buyer ${buyerBal} < 5, tukar XLM testnet -> USDC via SDEX path payment...`);
    const hash = await sendClassic(buyer, [Operation.pathPaymentStrictReceive({
      sendAsset: Asset.native(), sendMax: '200',
      destination: buyer.publicKey(), destAsset: USDC, destAmount: '10', path: [],
    })]);
    out(`Path payment XLM->10 USDC tx: \`${hash}\``);
    buyerBal = await usdcBalance(buyer);
  }
  out(`Saldo USDC buyer sekarang: ${buyerBal}`);
  out(`Saldo USDC creator sekarang: ${await usdcBalance(creator)}`);
  out('');

  // 2. Deploy instance baru, initialize dengan Circle USDC SAC
  const wasm = fs.readFileSync(new URL('../target/wasm32v1-none/release/linkbayar.wasm', import.meta.url));
  const up = await sendSoroban(deployer, [Operation.uploadContractWasm({ wasm })]);
  const wasmHash = Buffer.isBuffer(up.result) ? up.result : Buffer.from(up.result);
  out(`Upload WASM tx: \`${up.hash}\` (hash ${wasmHash.toString('hex')})`);
  const created = await sendSoroban(deployer, [Operation.createCustomContract({
    wasmHash, salt: crypto.randomBytes(32), address: new Address(deployer.publicKey()),
  })]);
  const cid = String(created.result);
  out(`Create tx: \`${created.hash}\``);
  out(`**Contract ID (Circle USDC): \`${cid}\`**`);
  out(`Explorer: https://stellar.expert/explorer/testnet/contract/${cid}`);
  const init = await sendSoroban(deployer, [invokeOp(cid, 'initialize', [addr(deployer.publicKey()), addr(USDC_SAC)])]);
  out(`initialize(admin, Circle USDC SAC) tx: \`${init.hash}\``);
  out('');

  async function makePaidLink(title) {
    const c = await sendSoroban(creator, [invokeOp(cid, 'create_link', [addr(creator.publicKey()), nativeToScVal(PRICE, { type: 'i128' }), nativeToScVal(title, { type: 'string' })])]);
    const id = Number(c.result);
    out(`create_link "${title}" -> id ${id}, tx \`${c.hash}\``);
    const p = await sendSoroban(buyer, [invokeOp(cid, 'pay', [addr(buyer.publicKey()), u64(id)])]);
    out(`pay(buyer, ${id}) 1 USDC tx: \`${p.hash}\``);
    return id;
  }
  async function showLink(id, label) {
    const r = await sendSoroban(buyer, [invokeOp(cid, 'get_link', [u64(id)])]);
    out(`get_link(${id}) ${label}: ${stringify(r.result)}`);
  }

  // 3. Dispute -> refund ke buyer
  out('### Dispute -> refund');
  const id1 = await makePaidLink('Ebook Strategi Jualan (Circle USDC)');
  const d1 = await sendSoroban(buyer, [invokeOp(cid, 'dispute', [addr(buyer.publicKey()), u64(id1)])]);
  out(`dispute(buyer, ${id1}) tx: \`${d1.hash}\``);
  await showLink(id1, 'setelah dispute');
  const r1 = await sendSoroban(deployer, [invokeOp(cid, 'resolve_dispute', [addr(deployer.publicKey()), u64(id1), nativeToScVal(true, { type: 'bool' })])]);
  out(`resolve_dispute(admin, ${id1}, refund=true) tx: \`${r1.hash}\``);
  await showLink(id1, 'akhir (harus Refunded)');
  out(`Saldo USDC buyer: ${await usdcBalance(buyer)}, creator: ${await usdcBalance(creator)}`);
  out('');

  // 4. Dispute -> release ke creator
  out('### Dispute -> release ke kreator');
  const id2 = await makePaidLink('Template Konten UMKM (Circle USDC)');
  const d2 = await sendSoroban(buyer, [invokeOp(cid, 'dispute', [addr(buyer.publicKey()), u64(id2)])]);
  out(`dispute(buyer, ${id2}) tx: \`${d2.hash}\``);
  const r2 = await sendSoroban(deployer, [invokeOp(cid, 'resolve_dispute', [addr(deployer.publicKey()), u64(id2), nativeToScVal(false, { type: 'bool' })])]);
  out(`resolve_dispute(admin, ${id2}, refund=false) tx: \`${r2.hash}\``);
  await showLink(id2, 'akhir (harus Released)');
  out(`Saldo USDC buyer: ${await usdcBalance(buyer)}, creator: ${await usdcBalance(creator)}`);
  out('');

  // 5. Happy path confirm_release dengan Circle USDC (link demo untuk frontend/video)
  out('### Happy path confirm_release (Circle USDC)');
  const id3 = await makePaidLink('Kelas Mini: Jualan di WhatsApp');
  const rel = await sendSoroban(buyer, [invokeOp(cid, 'confirm_release', [addr(buyer.publicKey()), u64(id3)])]);
  out(`confirm_release(buyer, ${id3}) tx: \`${rel.hash}\``);
  await showLink(id3, 'akhir (harus Released)');
  out(`Saldo USDC buyer: ${await usdcBalance(buyer)}, creator: ${await usdcBalance(creator)}`);
  out('');
  out('SEMUA ALUR CIRCLE USDC + DISPUTE BERHASIL di testnet.');

  fs.writeFileSync(new URL('../CIRCLE-USDC-LIVE.md', import.meta.url), log.join('\n') + '\n');
  fs.writeFileSync(new URL('../.circle-live.json', import.meta.url), JSON.stringify({ contractId: cid, usdcSac: USDC_SAC, usdcIssuer: USDC_ISSUER }, null, 2));
  // Arahkan frontend ke instance Circle USDC
  fs.writeFileSync(new URL('../frontend/.env.local', import.meta.url),
    `NEXT_PUBLIC_CONTRACT_ID=${cid}\nNEXT_PUBLIC_RPC_URL=${RPC_URL}\nNEXT_PUBLIC_NETWORK_PASSPHRASE=Test SDF Network ; September 2015\nNEXT_PUBLIC_TOKEN_NAME=USDC\n`);
  console.log('\nDitulis: CIRCLE-USDC-LIVE.md, .circle-live.json, frontend/.env.local');
}

main().catch((e) => {
  console.error('GAGAL:', e.message || e);
  fs.writeFileSync(new URL('../CIRCLE-USDC-LIVE-PARTIAL.md', import.meta.url), log.join('\n') + '\nGAGAL: ' + (e.message || e) + '\n');
  process.exit(1);
});
