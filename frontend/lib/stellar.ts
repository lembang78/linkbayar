// LinkBayar — Stellar testnet helpers (stellar-sdk v14 + Freighter).
// Semua transaksi di testnet. Jangan pernah pakai secret key mainnet di sini.
import {
  Address,
  BASE_FEE,
  Contract,
  Keypair,
  nativeToScVal,
  Networks,
  rpc as SorobanRpc,
  scValToNative,
  TransactionBuilder,
} from '@stellar/stellar-sdk';
import { requestAccess, signTransaction } from '@stellar/freighter-api';

export const CONTRACT_ID = process.env.NEXT_PUBLIC_CONTRACT_ID || '';
export const RPC_URL =
  process.env.NEXT_PUBLIC_RPC_URL || 'https://soroban-testnet.stellar.org';
export const NETWORK_PASSPHRASE =
  process.env.NEXT_PUBLIC_NETWORK_PASSPHRASE || Networks.TESTNET;
export const TOKEN_NAME = process.env.NEXT_PUBLIC_TOKEN_NAME || 'tUSDC';

const server = new SorobanRpc.Server(RPC_URL);

export type Signer =
  | { type: 'freighter'; address: string }
  | { type: 'secret'; secret: string };

export interface Link {
  creator: string;
  price: string; // stroops, 7 desimal
  title: string;
  buyer: string | null;
  status: string;
  paid_at: number;
  release_after: number;
}

export function usdcToStroops(usdc: string): string {
  // Hindari float: "1.5" -> 15_000_000
  const [whole, frac = ''] = usdc.trim().split('.');
  const padded = (frac + '0000000').slice(0, 7);
  return (BigInt(whole || '0') * 10_000_000n + BigInt(padded || '0')).toString();
}

export function stroopsToUsdc(stroops: string | number): string {
  const v = BigInt(stroops);
  return (Number(v) / 10_000_000).toString();
}

export function explorerTx(hash: string): string {
  return `https://stellar.expert/explorer/testnet/tx/${hash}`;
}

export function explorerContract(id: string): string {
  return `https://stellar.expert/explorer/testnet/contract/${id}`;
}

export async function connectFreighter(): Promise<string> {
  const res = await requestAccess();
  if (res.error) throw new Error(res.error);
  return res.address;
}

async function buildTx(sourceAddress: string, method: string, args: any[]) {
  const source = await server.getAccount(sourceAddress);
  const contract = new Contract(CONTRACT_ID);
  return new TransactionBuilder(source, {
    fee: BASE_FEE,
    networkPassphrase: NETWORK_PASSPHRASE,
  })
    .addOperation(contract.call(method, ...args))
    .setTimeout(60)
    .build();
}

async function signAndSend(tx: any, signer: Signer): Promise<{ hash: string; result: any }> {
  const sim = await server.simulateTransaction(tx);
  if (SorobanRpc.Api.isSimulationError(sim)) {
    throw new Error('Simulasi gagal: ' + sim.error);
  }
  const result = sim.result ? scValToNative(sim.result.retval) : null;
  const assembled = SorobanRpc.assembleTransaction(tx, sim).build();
  let signedXdr: string;
  if (signer.type === 'freighter') {
    const res = await signTransaction(assembled.toXDR(), {
      networkPassphrase: NETWORK_PASSPHRASE,
      address: signer.address,
    });
    if (res.error) throw new Error(res.error);
    signedXdr = res.signedTxXdr;
  } else {
    const kp = Keypair.fromSecret(signer.secret);
    assembled.sign(kp);
    signedXdr = assembled.toXDR();
  }
  const sent = await server.sendTransaction(
    (await import('@stellar/stellar-sdk')).TransactionBuilder.fromXDR(
      signedXdr,
      NETWORK_PASSPHRASE,
    ) as any,
  );
  if (sent.status === 'ERROR') throw new Error('Kirim tx gagal: ' + JSON.stringify(sent.errorResult));
  let hash = sent.hash;
  // Poll sampai final.
  for (let i = 0; i < 30; i++) {
    const res = await server.getTransaction(hash);
    if (res.status === 'SUCCESS') return { hash, result };
    if (res.status === 'FAILED') throw new Error('Transaksi gagal di jaringan.');
    await new Promise((r) => setTimeout(r, 1000));
  }
  return { hash, result };
}

/** Panggil fungsi tulis kontrak (butuh tanda tangan). Kembalikan hash + nilai balik. */
export async function invoke(
  method: string,
  args: any[],
  signer: Signer,
): Promise<{ hash: string; result: any }> {
  const address = signer.type === 'freighter' ? signer.address : Keypair.fromSecret(signer.secret).publicKey();
  const tx = await buildTx(address, method, args);
  return signAndSend(tx, signer);
}

// Simulation-only source for read-only get_link calls, so anyone (e.g. a
// judge with no wallet) can read escrow status. This is the demo creator's
// public testnet address; a simulation is never signed or submitted, so no
// key is involved and nothing can move.
export const READ_ONLY_SOURCE = 'GAZF3XH72JYV44LDL7JEXCECT7JJLS4HVFRYACOJZHERBB27IKZA3QGG';

/** Baca satu link (simulasi read-only, tanpa wallet/tanda tangan). */
export async function getLink(linkId: number, readerAddress: string = READ_ONLY_SOURCE): Promise<Link> {
  const tx = await buildTx(readerAddress, 'get_link', [nativeToScVal(linkId, { type: 'u64' })]);
  const sim = await server.simulateTransaction(tx);
  if (SorobanRpc.Api.isSimulationError(sim)) {
    throw new Error('Link tidak ditemukan atau simulasi gagal: ' + sim.error);
  }
  const raw: any = scValToNative(sim.result!.retval);
  return {
    creator: raw.creator?.toString?.() ?? String(raw.creator),
    price: String(raw.price),
    title: String(raw.title),
    buyer: raw.buyer ? String(raw.buyer) : null,
    // Soroban enum comes back as a one-element array, e.g. ["Released"].
    status: Array.isArray(raw.status) ? String(raw.status[0]) : String(raw.status),
    paid_at: Number(raw.paid_at),
    release_after: Number(raw.release_after),
  };
}

export function scAddress(addr: string) {
  return new Address(addr).toScVal();
}
