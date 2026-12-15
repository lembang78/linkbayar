// Deploy SAC untuk aset klasik tUSDC di testnet.
// Alamat SAC dihitung deterministik (stellar contract id asset), tapi kontraknya
// harus dibuat dulu lewat Operation.createStellarAssetContract — kalau belum,
// transfer apa pun lewat SAC gagal "Storage MissingValue" (instance kosong).
// Jalankan: node tools/deploy-sac.mjs
import * as StellarSdk from '@stellar/stellar-sdk';
import fs from 'node:fs';

const { Keypair, Networks, TransactionBuilder, Operation, Asset, BASE_FEE } = StellarSdk;
const { Server, assembleTransaction, Api } = StellarSdk.rpc;

const server = new Server('https://soroban-testnet.stellar.org');
const accounts = JSON.parse(fs.readFileSync(new URL('../.testnet-accounts.json', import.meta.url), 'utf8'));
const deployer = Keypair.fromSecret(accounts.deployer.secret);
const asset = new Asset('tUSDC', accounts.issuer.public);

async function main() {
  const source = await server.getAccount(deployer.publicKey());
  const tx = new TransactionBuilder(source, { fee: BASE_FEE, networkPassphrase: Networks.TESTNET })
    .addOperation(Operation.createStellarAssetContract({ asset }))
    .setTimeout(120)
    .build();
  const sim = await server.simulateTransaction(tx);
  if (Api.isSimulationError(sim)) throw new Error('Simulasi gagal: ' + JSON.stringify(sim.error));
  const address = sim.result ? StellarSdk.scValToNative(sim.result.retval) : null;
  console.log('SAC address (simulasi):', address);
  const assembled = assembleTransaction(tx, sim).build();
  assembled.sign(deployer);
  const sent = await server.sendTransaction(assembled);
  console.log('Kirim status:', sent.status, 'hash:', sent.hash);
  for (let i = 0; i < 60; i++) {
    const res = await server.getTransaction(sent.hash);
    if (res.status === 'SUCCESS') {
      console.log('SAC DEPLOYED. Tx:', sent.hash);
      console.log('Alamat harus sama dengan CCSBDPEOS5SG34TNKQHPABIP3RYGXFHY2PXCTP5XIEFG4FNC4TSFGE6S');
      return;
    }
    if (res.status === 'FAILED') throw new Error('Tx gagal: ' + sent.hash);
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error('Tidak final setelah 60 detik');
}

main().catch((e) => {
  console.error('GAGAL:', e);
  process.exit(1);
});
