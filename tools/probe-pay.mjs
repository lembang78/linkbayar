// Diagnosis: kenapa simulasi pay() gagal dengan HostError Storage MissingValue.
// Membandingkan 3 simulasi: (a) pay() escrow, (b) transfer SAC langsung buyer->creator (G),
// (c) transfer SAC langsung buyer->kontrak (C). Mencetak error lengkap + footprint.
import * as StellarSdk from '@stellar/stellar-sdk';
import fs from 'node:fs';

const { Keypair, Networks, TransactionBuilder, Operation, Address, nativeToScVal, BASE_FEE } = StellarSdk;
const { Server, assembleTransaction, Api } = StellarSdk.rpc;

const RPC_URL = 'https://soroban-testnet.stellar.org';
const server = new Server(RPC_URL);
const TOKEN_SAC = 'CCSBDPEOS5SG34TNKQHPABIP3RYGXFHY2PXCTP5XIEFG4FNC4TSFGE6S';
const CONTRACT_ID = JSON.parse(fs.readFileSync(new URL('../.deployed.json', import.meta.url), 'utf8')).contractId;
const accounts = JSON.parse(fs.readFileSync(new URL('../.testnet-accounts.json', import.meta.url), 'utf8'));
const buyer = Keypair.fromSecret(accounts.buyer.secret);
const creator = Keypair.fromSecret(accounts.creator.secret);

async function simulate(label, sourceKp, operations) {
  console.log(`\n===== ${label} =====`);
  try {
    const source = await server.getAccount(sourceKp.publicKey());
    const tx = new TransactionBuilder(source, { fee: BASE_FEE, networkPassphrase: Networks.TESTNET })
      .addOperation(...operations)
      .setTimeout(120)
      .build();
    const sim = await server.simulateTransaction(tx);
    if (Api.isSimulationError(sim)) {
      console.log('SIM ERROR:', JSON.stringify(sim, null, 2).slice(0, 3000));
    } else {
      console.log('SIM OK. result:', JSON.stringify(sim.result, (k, v) => (typeof v === 'bigint' ? v.toString() : v)).slice(0, 500));
      console.log('auths:', JSON.stringify(sim.result?.auth, null, 2).slice(0, 1500));
    }
  } catch (e) {
    console.log('THREW:', e.message);
  }
}

function contractCall(method, args) {
  return new StellarSdk.Contract(CONTRACT_ID).call(method, ...args);
}
function sacTransfer(from, to, amount) {
  return new StellarSdk.Contract(TOKEN_SAC).call(
    'transfer',
    new Address(from).toScVal(),
    new Address(to).toScVal(),
    nativeToScVal(BigInt(amount), { type: 'i128' }),
  );
}

await simulate('A. escrow pay(buyer, 1)', buyer, [
  contractCall('pay', [new Address(buyer.publicKey()).toScVal(), nativeToScVal(1, { type: 'u64' })]),
]);
await simulate('B. SAC transfer buyer -> creator (G), 1 tUSDC', buyer, [
  sacTransfer(buyer.publicKey(), creator.publicKey(), 10_000_000),
]);
await simulate('C. SAC transfer buyer -> escrow contract (C), 1 tUSDC', buyer, [
  sacTransfer(buyer.publicKey(), CONTRACT_ID, 10_000_000),
]);
