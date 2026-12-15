'use client';
import { useEffect, useState } from 'react';
import { Keypair, nativeToScVal } from '@stellar/stellar-sdk';
import {
  connectFreighter, explorerTx, getLink, invoke, scAddress, stroopsToUsdc,
  type Link,
} from '../../lib/stellar';

export default function PayPage() {
  // Link id comes from ?id= so the demo works as a static export
  // (GitHub Pages) for any link id, not just pre-generated ones.
  const [linkId, setLinkId] = useState(0);
  useEffect(() => {
    const id = Number(new URLSearchParams(window.location.search).get('id'));
    if (id > 0) setLinkId(id);
  }, []);
  const [address, setAddress] = useState('');
  const [secret, setSecret] = useState('');
  const [link, setLink] = useState<Link | null>(null);
  const [saved, setSaved] = useState<{ title: string; content: string } | null>(null);
  const [status, setStatus] = useState('');
  const [txHash, setTxHash] = useState('');

  async function load(reader: string) {
    try {
      const l = await getLink(linkId, reader);
      setLink(l);
    } catch (e: any) {
      setStatus('Gagal baca link: ' + e.message);
    }
  }

  useEffect(() => {
    const raw = localStorage.getItem(`linkbayar-content-${linkId}`);
    if (raw) setSaved(JSON.parse(raw));
  }, [linkId]);

  async function connect() {
    try {
      const addr = await connectFreighter();
      setAddress(addr);
      load(addr);
    } catch (e: any) {
      setStatus('Gagal hubungkan Freighter: ' + e.message);
    }
  }

  function signer() {
    if (address) return { type: 'freighter' as const, address };
    if (secret) return { type: 'secret' as const, secret };
    return null;
  }

  function readerAddress() {
    if (address) return address;
    if (secret) return Keypair.fromSecret(secret).publicKey();
    return '';
  }

  async function doPay() {
    const s = signer();
    if (!s) { setStatus('Hubungkan dompet dulu.'); return; }
    try {
      setStatus('Mengirim pay ke escrow...');
      const { hash } = await invoke('pay', [
        scAddress(readerAddress()),
        nativeToScVal(linkId, { type: 'u64' }),
      ], s);
      setTxHash(hash);
      setStatus('Dibayar! Dana ditahan escrow. Konten terbuka di bawah.');
      load(readerAddress());
    } catch (e: any) { setStatus('Gagal bayar: ' + e.message); }
  }

  async function doConfirm() {
    const s = signer();
    if (!s) return;
    try {
      const { hash } = await invoke('confirm_release', [
        scAddress(readerAddress()),
        nativeToScVal(linkId, { type: 'u64' }),
      ], s);
      setTxHash(hash);
      setStatus('Dikonfirmasi — dana cair ke kreator.');
      load(readerAddress());
    } catch (e: any) { setStatus('Gagal: ' + e.message); }
  }

  async function doDispute() {
    const s = signer();
    if (!s) return;
    try {
      const { hash } = await invoke('dispute', [
        scAddress(readerAddress()),
        nativeToScVal(linkId, { type: 'u64' }),
      ], s);
      setTxHash(hash);
      setStatus('Dispute dibuka — timeout dibekukan, tunggu putusan admin.');
      load(readerAddress());
    } catch (e: any) { setStatus('Gagal: ' + e.message); }
  }

  const paid = link && (link.status === 'Paid' || link.status === 'Released' || link.status === 'Disputed' || link.status === 'Refunded');
  const isBuyer = link && link.buyer === readerAddress() && readerAddress() !== '';

  return (
    <div>
      <h2>Link #{linkId}</h2>
      {!link && (
        <div>
          <p>Hubungkan dompet untuk membaca link ini dari kontrak.</p>
          <p><button onClick={connect}>Hubungkan Freighter (Testnet)</button></p>
          <p>atau secret key testnet (demo): <input value={secret} onChange={(e) => setSecret(e.target.value)} placeholder="S..." size={50} />{' '}
          <button onClick={() => readerAddress() && load(readerAddress())}>Baca Link</button></p>
        </div>
      )}
      {link && (
        <div>
          {/* Panel pola x402: konten di balik 402 Payment Required */}
          <div style={{ border: '1px solid #999', padding: 12, marginBottom: 16 }}>
            <b>HTTP 402 Payment Required</b>
            <p>Judul: {link.title}</p>
            <p>Harga: {stroopsToUsdc(link.price)} USDC (testnet) — Kreator: <code>{link.creator.slice(0, 12)}…</code></p>
            <p>Status escrow: <b>{link.status}</b></p>
          </div>
          {link.status === 'Open' && <p><button onClick={doPay}>Bayar {stroopsToUsdc(link.price)} USDC</button></p>}
          {paid && saved && (
            <div style={{ border: '1px solid green', padding: 12 }}>
              <h3>Konten terbuka</h3>
              <p>{saved.content}</p>
            </div>
          )}
          {paid && !saved && (
            <p><i>Konten hanya tersimpan di browser kreator (demo v1) — pembayaranmu sudah tercatat on-chain.</i></p>
          )}
          {link.status === 'Paid' && isBuyer && (
            <p>
              <button onClick={doConfirm}>Saya terima — cairkan ke kreator</button>{' '}
              <button onClick={doDispute}>Komplain / Dispute</button>
            </p>
          )}
          {link.status === 'Paid' && (
            <p><i>Kalau 24 jam tidak ada kabar, dana cair otomatis ke kreator (timeout_release).</i></p>
          )}
        </div>
      )}
      {status && <p><b>{status}</b></p>}
      {txHash && <p>Tx: <a href={explorerTx(txHash)} target="_blank" rel="noreferrer">{txHash}</a></p>}
    </div>
  );
}
