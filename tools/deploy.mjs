// Deploy LinkBayar ke Stellar Testnet + buktikan alur penuh, via @stellar/stellar-sdk.
// Dipakai karena Stellar CLI 30.0.1 di VM ini mengabaikan proxy env dan tidak bisa
// mencapai Soroban RPC (direct egress mati). SDK Node menghormati NODE_USE_ENV_PROXY=1.
// Jalankan: node tools/deploy.mjs
// Output: contract ID + semua tx hash, ditulis ke DEPLOY-TESTNET.md dan frontend/.env.local
import * as StellarSdk from '@stellar/stellar-sdk';
import fs from 'node:fs';
import crypto from 'node:crypto';

const { Keypair, Networks, TransactionBuilder, Operation, Address, nativeToScVal, scValToNative, BASE_FEE } = StellarSdk;
const { Server, assembleTransaction, Api } = StellarSdk.rpc;

const RPC_URL = 'https://soroban-testnet.stellar.org';
const server = new Server(RPC_URL);
const NETWORK = Networks.TESTNET;

// tUSDC SAC, dihitung CLI: stellar contract id asset --asset "tUSDC:GB77XVKVBF4Y4S23T4GSKH2O7VNQ4UBTK7DVWWT73SQJHIU7M4OY2ZJC"
const TOKEN_SAC = 'CCSBDPEOS5SG34TNKQHPABIP3RYGXFHY2PXCTP5XIEFG4FNC4TSFGE6S';
const PRICE = 10_000_000n; // 1 tUSDC, 7 desimal

const accounts = JSON.parse(fs.readFileSync(new URL('../.testnet-accounts.json', import.meta.url), 'utf8'));
const deployer = Keypair.fromSecret(accounts.deployer.secret);
const creator = Keypair.fromSecret(accounts.creator.secret);
const buyer = Keypair.fromSecret(accounts.buyer.secret);

const log = [];
function out(line) {
  console.log(line);
  log.push(line);
}
const stringify = (v) => JSON.stringify(v, (k, val) => (typeof val === 'bigint' ? val.toString() : val));
const STATE_PATH = new URL('../.deployed.json', import.meta.url);
function loadState() {
  try {
    return JSON.parse(fs.readFileSync(STATE_PATH, 'utf8'));
  } catch {
    return null;
  }
}

/** Bangun + simulasi + tanda tangan + kirim satu transaksi Soroban. */
async function sendTx(sourceKp, operations) {
  const source = await server.getAccount(sourceKp.publicKey());
  const tx = new TransactionBuilder(source, { fee: BASE_FEE, networkPassphrase: NETWORK })
    .addOperation(...operations)
    .setTimeout(120)
    .build();
  const sim = await server.simulateTransaction(tx);
  if (Api.isSimulationError(sim)) {
    throw new Error('Simulasi gagal: ' + JSON.stringify(sim.error));
  }
  const result = sim.result ? scValToNative(sim.result.retval) : null;
  const assembled = assembleTransaction(tx, sim).build();
  assembled.sign(sourceKp);
  const sent = await server.sendTransaction(assembled);
  if (sent.status === 'ERROR') {
    throw new Error('Kirim tx gagal: ' + JSON.stringify(sent.errorResult || sent));
  }
  const hash = sent.hash;
  for (let i = 0; i < 60; i++) {
    const res = await server.getTransaction(hash);
    if (res.status === 'SUCCESS') return { hash, result };
    if (res.status === 'FAILED') throw new Error('Tx gagal di jaringan: ' + hash);
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error('Tx tidak final setelah 60 detik: ' + hash);
}

function invokeOp(contractId, method, args) {
  return new StellarSdk.Contract(contractId).call(method, ...args);
}

async function main() {
  const resumed = loadState();
  out('# LinkBayar — Deploy Testnet');
  out('');
  out(`Tanggal: ${new Date().toISOString()} (UTC)`);
  out('Jaringan: Stellar Testnet — https://soroban-testnet.stellar.org');
  out(`Token: tUSDC SAC \`${TOKEN_SAC}\``);
  out(`Deployer/admin: \`${deployer.publicKey()}\``);
  out(`Creator: \`${creator.publicKey()}\``);
  out(`Buyer: \`${buyer.publicKey()}\``);
  out('');

  let contractId;
  if (resumed?.contractId) {
    contractId = resumed.contractId;
    out(`Melanjutkan deploy yang sudah ada — Contract ID: \`${contractId}\``);
    out(`Upload tx (sebelumnya): \`${resumed.uploadTx}\``);
    out(`Create tx (sebelumnya): \`${resumed.createTx}\``);
    if (resumed.initializeTx) out(`Initialize tx (sebelumnya): \`${resumed.initializeTx}\``);
    if (resumed.createLinkTx) out(`create_link tx (sebelumnya): \`${resumed.createLinkTx}\` — link id: 1`);
    out(`Explorer: https://stellar.expert/explorer/testnet/contract/${contractId}`);
    out('');
  } else {
  // 1. Upload WASM
  out('== 1. Upload WASM ==');
  const wasm = fs.readFileSync(new URL('../target/wasm32v1-none/release/linkbayar.wasm', import.meta.url));
  out(`Ukuran WASM: ${wasm.length} byte`);
  const up = await sendTx(deployer, [Operation.uploadContractWasm({ wasm })]);
  const wasmHash = Buffer.isBuffer(up.result) ? up.result : Buffer.from(up.result);
  out(`Upload tx: \`${up.hash}\``);
  out(`WASM hash: ${wasmHash.toString('hex')}`);
  out('');

  // 2. Create contract
  out('== 2. Create contract ==');
  const salt = crypto.randomBytes(32);
  const created = await sendTx(deployer, [Operation.createCustomContract({ wasmHash, salt, address: new Address(deployer.publicKey()) })]);
  contractId = String(created.result);
  out(`Create tx: \`${created.hash}\``);
  out(`Contract ID: \`${contractId}\``);
  out(`Explorer: https://stellar.expert/explorer/testnet/contract/${contractId}`);
  out('');
  fs.writeFileSync(STATE_PATH, JSON.stringify({ contractId, wasmHash: wasmHash.toString('hex'), uploadTx: up.hash, createTx: created.hash }, null, 2));

  // 3. Initialize
  out('== 3. initialize(admin, token) ==');
  const init = await sendTx(deployer, [
    invokeOp(contractId, 'initialize', [
      new Address(deployer.publicKey()).toScVal(),
      new Address(TOKEN_SAC).toScVal(),
    ]),
  ]);
  out(`Initialize tx: \`${init.hash}\``);
  out('');

  // 4. Create link #1
  out('== 4. create_link(creator, 1 tUSDC, "Ebook Strategi Jualan") ==');
  const created_link = await sendTx(creator, [
    invokeOp(contractId, 'create_link', [
      new Address(creator.publicKey()).toScVal(),
      nativeToScVal(PRICE, { type: 'i128' }),
      nativeToScVal('Ebook Strategi Jualan', { type: 'string' }),
    ]),
  ]);
  out(`create_link tx: \`${created_link.hash}\` — link id: ${String(created_link.result)}`);
  out('');
  }

  // 5. get_link (harus Open)
  const read1 = await sendTx(buyer, [
    invokeOp(contractId, 'get_link', [nativeToScVal(1, { type: 'u64' })]),
  ]);
  out(`== 5. get_link(1) sebelum bayar: ${stringify(read1.result)} ==`);
  out('');

  // 6. Pay
  out('== 6. pay(buyer, 1) ==');
  const pay = await sendTx(buyer, [
    invokeOp(contractId, 'pay', [
      new Address(buyer.publicKey()).toScVal(),
      nativeToScVal(1, { type: 'u64' }),
    ]),
  ]);
  out(`pay tx: \`${pay.hash}\``);
  out('');

  // 7. get_link (harus Paid)
  const read2 = await sendTx(buyer, [
    invokeOp(contractId, 'get_link', [nativeToScVal(1, { type: 'u64' })]),
  ]);
  out(`== 7. get_link(1) setelah bayar: ${stringify(read2.result)} ==`);
  out('');

  // 8. Confirm release
  out('== 8. confirm_release(buyer, 1) ==');
  const rel = await sendTx(buyer, [
    invokeOp(contractId, 'confirm_release', [
      new Address(buyer.publicKey()).toScVal(),
      nativeToScVal(1, { type: 'u64' }),
    ]),
  ]);
  out(`confirm_release tx: \`${rel.hash}\``);
  out('');

  // 9. get_link (harus Released)
  const read3 = await sendTx(buyer, [
    invokeOp(contractId, 'get_link', [nativeToScVal(1, { type: 'u64' })]),
  ]);
  out(`== 9. get_link(1) akhir: ${stringify(read3.result)} ==`);
  out('');

  // 10. Saldo akhir (Horizon)
  const horizon = new StellarSdk.Horizon.Server('https://horizon-testnet.stellar.org');
  for (const [name, kp] of [['creator', creator], ['buyer', buyer]]) {
    const acc = await horizon.loadAccount(kp.publicKey());
    const tusdc = acc.balances.find((b) => b.asset_code === 'tUSDC');
    out(`Saldo tUSDC ${name}: ${tusdc ? tusdc.balance : '0'}`);
  }
  out('');
  out('Alur penuh create -> pay -> confirm_release BERHASIL di testnet.');

  fs.writeFileSync(new URL('../DEPLOY-TESTNET.md', import.meta.url), log.join('\n') + '\n');
  fs.writeFileSync(
    new URL('../frontend/.env.local', import.meta.url),
    `NEXT_PUBLIC_CONTRACT_ID=${contractId}\nNEXT_PUBLIC_RPC_URL=${RPC_URL}\nNEXT_PUBLIC_NETWORK_PASSPHRASE=Test SDF Network ; September 2015\nNEXT_PUBLIC_TOKEN_NAME=tUSDC\n`,
  );
  console.log('\nDitulis: DEPLOY-TESTNET.md dan frontend/.env.local');
}

main().catch((e) => {
  console.error('DEPLOY GAGAL:', e);
  process.exit(1);
});
