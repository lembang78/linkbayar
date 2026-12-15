// Bukti live timeout_release: instance TES dengan timeout 90 detik
// (kontrak produksi tetap 24 jam; varian ini hanya untuk membuktikan jalur kode yang sama).
// Jalankan: NODE_USE_ENV_PROXY=1 node tools/timeout-live.mjs
import * as StellarSdk from '@stellar/stellar-sdk';
import fs from 'node:fs';
import crypto from 'node:crypto';

const { Keypair, Networks, TransactionBuilder, Operation, Address, Asset, nativeToScVal, scValToNative, BASE_FEE } = StellarSdk;
const { Server, assembleTransaction, Api } = StellarSdk.rpc;
const server = new Server('https://soroban-testnet.stellar.org');
const horizon = new StellarSdk.Horizon.Server('https://horizon-testnet.stellar.org');
const NETWORK = Networks.TESTNET;
const USDC_SAC = 'CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA';
const USDC_ISSUER = 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5';
const PRICE = 10_000_000n;

const accounts = JSON.parse(fs.readFileSync(new URL('../.testnet-accounts.json', import.meta.url), 'utf8'));
const deployer = Keypair.fromSecret(accounts.deployer.secret);
const creator = Keypair.fromSecret(accounts.creator.secret);
const buyer = Keypair.fromSecret(accounts.buyer.secret);
const log = [];
const out = (l = '') => { console.log(l); log.push(l); };
const stringify = (v) => JSON.stringify(v, (k, val) => (typeof val === 'bigint' ? val.toString() : val));

async function sendSoroban(sourceKp, operations, { expectFail = false } = {}) {
  const source = await server.getAccount(sourceKp.publicKey());
  const tx = new TransactionBuilder(source, { fee: BASE_FEE, networkPassphrase: NETWORK })
    .addOperation(...operations).setTimeout(120).build();
  const sim = await server.simulateTransaction(tx);
  if (Api.isSimulationError(sim)) {
    if (expectFail) return { simError: String(sim.error) };
    throw new Error('Simulasi gagal: ' + JSON.stringify(sim.error));
  }
  if (expectFail) throw new Error('Diharapkan gagal tapi simulasi lolos');
  const result = sim.result ? scValToNative(sim.result.retval) : null;
  const assembled = assembleTransaction(tx, sim).build();
  assembled.sign(sourceKp);
  const sent = await server.sendTransaction(assembled);
  if (sent.status === 'ERROR') throw new Error('Kirim tx gagal: ' + JSON.stringify(sent.errorResult || sent));
  for (let i = 0; i < 90; i++) {
    const res = await server.getTransaction(sent.hash);
    if (res.status === 'SUCCESS') return { hash: sent.hash, result };
    if (res.status === 'FAILED') throw new Error('Tx gagal: ' + sent.hash);
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error('Tx tidak final: ' + sent.hash);
}
const invokeOp = (cid, m, a) => new StellarSdk.Contract(cid).call(m, ...a);
const addr = (a) => new Address(a).toScVal();
const u64 = (n) => nativeToScVal(n, { type: 'u64' });
async function bal(kp) {
  const acc = await horizon.loadAccount(kp.publicKey());
  const b = acc.balances.find((x) => x.asset_code === 'USDC' && x.asset_issuer === USDC_ISSUER);
  return b ? b.balance : '0';
}

async function main() {
  out('## timeout_release live (instance tes 90 detik, Circle USDC)');
  out('');
  const wasm = fs.readFileSync(new URL('./linkbayar-timeout90.wasm', import.meta.url));
  const up = await sendSoroban(deployer, [Operation.uploadContractWasm({ wasm })]);
  const wasmHash = Buffer.isBuffer(up.result) ? up.result : Buffer.from(up.result);
  out(`Upload WASM varian tes tx: \`${up.hash}\``);
  const created = await sendSoroban(deployer, [Operation.createCustomContract({
    wasmHash, salt: crypto.randomBytes(32), address: new Address(deployer.publicKey()),
  })]);
  const cid = String(created.result);
  out(`Create tx: \`${created.hash}\``);
  out(`**Contract ID (instance tes timeout 90 dtk): \`${cid}\`**`);
  const init = await sendSoroban(deployer, [invokeOp(cid, 'initialize', [addr(deployer.publicKey()), addr(USDC_SAC)])]);
  out(`initialize tx: \`${init.hash}\``);
  const c = await sendSoroban(creator, [invokeOp(cid, 'create_link', [addr(creator.publicKey()), nativeToScVal(PRICE, { type: 'i128' }), nativeToScVal('Tes Timeout 90 Detik', { type: 'string' })])]);
  const id = Number(c.result);
  out(`create_link -> id ${id}, tx \`${c.hash}\``);
  out(`Saldo USDC creator sebelum: ${await bal(creator)}, buyer: ${await bal(buyer)}`);
  const p = await sendSoroban(buyer, [invokeOp(cid, 'pay', [addr(buyer.publicKey()), u64(id)])]);
  out(`pay(buyer, ${id}) tx: \`${p.hash}\``);
  const early = await sendSoroban(deployer, [invokeOp(cid, 'timeout_release', [u64(id)])], { expectFail: true });
  out(`timeout_release terlalu dini: DITOLAK sesuai desain (simulasi error)`);
  out('Menunggu 100 detik melewati timeout 90 detik...');
  await new Promise((r) => setTimeout(r, 100_000));
  const rel = await sendSoroban(deployer, [invokeOp(cid, 'timeout_release', [u64(id)])]);
  out(`timeout_release(${id}) oleh pihak ketiga (admin/deployer) tx: \`${rel.hash}\``);
  const fin = await sendSoroban(buyer, [invokeOp(cid, 'get_link', [u64(id)])]);
  out(`get_link(${id}) akhir: ${stringify(fin.result)}`);
  out(`Saldo USDC creator sesudah: ${await bal(creator)}, buyer: ${await bal(buyer)}`);
  out('');
  out('timeout_release TERBUKTI LIVE. Catatan jujur: instance tes memakai timeout 90 detik; kontrak produksi 24 jam, jalur kode identik.');
  fs.writeFileSync(new URL('../TIMEOUT-LIVE.md', import.meta.url), log.join('\n') + '\n');
  console.log('\nDitulis: TIMEOUT-LIVE.md');
}
main().catch((e) => { console.error('GAGAL:', e.message || e); process.exit(1); });
