// Setup tUSDC di Stellar Testnet (tanpa uang asli).
// Membuat 3 akun testnet (issuer, creator, buyer), mendanai via Friendbot,
// membuat trustline tUSDC untuk creator+buyer, dan membayar 1000 tUSDC ke buyer.
// Output: JSON dengan alamat + secret (TESTNET SAJA — jangan pernah pakai di mainnet).
// Jalankan: node tools/setup-tusdc.mjs
import * as StellarSdk from '@stellar/stellar-sdk';
import fs from 'node:fs';

const server = new StellarSdk.Horizon.Server('https://horizon-testnet.stellar.org');
const FRIENDBOT = 'https://friendbot.stellar.org';

async function fund(address) {
  const res = await fetch(`${FRIENDBOT}/?addr=${address}`);
  if (!res.ok) throw new Error(`Friendbot gagal untuk ${address}: ${res.status}`);
  await res.json();
}

async function loadAccount(address) {
  for (let i = 0; i < 20; i++) {
    try {
      return await server.loadAccount(address);
    } catch {
      await new Promise((r) => setTimeout(r, 1500));
    }
  }
  throw new Error('Akun tidak muncul: ' + address);
}

async function submit(tx) {
  const res = await server.submitTransaction(tx);
  return res.hash;
}

const outPath = new URL('../.testnet-accounts.json', import.meta.url);
let accounts = {};
if (fs.existsSync(outPath)) {
  accounts = JSON.parse(fs.readFileSync(outPath, 'utf8'));
  console.log('Memakai akun yang sudah ada di .testnet-accounts.json');
} else {
  for (const name of ['issuer', 'creator', 'buyer', 'deployer']) {
    const kp = StellarSdk.Keypair.random();
    accounts[name] = { public: kp.publicKey(), secret: kp.secret() };
  }
  fs.writeFileSync(outPath, JSON.stringify(accounts, null, 2));
  console.log('Akun testnet baru dibuat (TESTNET SAJA):');
  for (const [n, a] of Object.entries(accounts)) console.log(`  ${n}: ${a.public}`);
}

const asset = new StellarSdk.Asset('tUSDC', accounts.issuer.public);

// 1. Fund semua akun (Friendbot). Kalau sudah terdanai, Friendbot mengembalikan error — abaikan.
for (const name of ['issuer', 'creator', 'buyer', 'deployer']) {
  try {
    await fund(accounts[name].public);
    console.log(`Funded ${name}`);
  } catch (e) {
    console.log(`Fund ${name} dilewati (kemungkinan sudah ada): ${e.message}`);
  }
}

// 2. Trustline tUSDC untuk creator + buyer.
for (const name of ['creator', 'buyer']) {
  const kp = StellarSdk.Keypair.fromSecret(accounts[name].secret);
  const acc = await loadAccount(kp.publicKey());
  const tx = new StellarSdk.TransactionBuilder(acc, {
    fee: StellarSdk.BASE_FEE,
    networkPassphrase: StellarSdk.Networks.TESTNET,
  })
    .addOperation(StellarSdk.Operation.changeTrust({ asset }))
    .setTimeout(60)
    .build();
  tx.sign(kp);
  const hash = await submit(tx);
  console.log(`Trustline ${name}: ${hash}`);
}

// 3. Issuer bayar 1000 tUSDC ke buyer.
{
  const kp = StellarSdk.Keypair.fromSecret(accounts.issuer.secret);
  const acc = await loadAccount(kp.publicKey());
  const tx = new StellarSdk.TransactionBuilder(acc, {
    fee: StellarSdk.BASE_FEE,
    networkPassphrase: StellarSdk.Networks.TESTNET,
  })
    .addOperation(
      StellarSdk.Operation.payment({
        destination: accounts.buyer.public,
        asset,
        amount: '1000',
      }),
    )
    .setTimeout(60)
    .build();
  tx.sign(kp);
  const hash = await submit(tx);
  console.log(`Bayar 1000 tUSDC ke buyer: ${hash}`);
}

// 4. Cek saldo buyer.
{
  const acc = await loadAccount(accounts.buyer.public);
  const bal = acc.balances.find((b) => b.asset_code === 'tUSDC');
  console.log('Saldo tUSDC buyer:', bal ? bal.balance : '0');
}

console.log(JSON.stringify({ issuer: accounts.issuer.public, asset: 'tUSDC:' + accounts.issuer.public }, null, 2));
