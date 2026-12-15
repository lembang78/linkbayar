'use client';
import { useState } from 'react';
import { nativeToScVal } from '@stellar/stellar-sdk';
import {
  CONTRACT_ID, connectFreighter, explorerContract, explorerTx,
  invoke, scAddress, usdcToStroops,
} from '../lib/stellar';

export default function Home() {
  const [address, setAddress] = useState('');
  const [secret, setSecret] = useState('');
  const [title, setTitle] = useState('');
  const [price, setPrice] = useState('1');
  const [content, setContent] = useState('');
  const [status, setStatus] = useState('');
  const [linkId, setLinkId] = useState<number | null>(null);
  const [txHash, setTxHash] = useState('');

  async function connect() {
    try {
      const addr = await connectFreighter();
      setAddress(addr);
      setStatus('Dompet terhubung: ' + addr);
    } catch (e: any) {
      setStatus('Gagal hubungkan Freighter: ' + e.message);
    }
  }

  async function createLink() {
    if (!title || !price || !content) { setStatus('Isi judul, harga, dan konten dulu.'); return; }
    const signer = address
      ? { type: 'freighter' as const, address }
      : secret
        ? { type: 'secret' as const, secret }
        : null;
    if (!signer) { setStatus('Hubungkan Freighter atau isi secret key testnet (demo).'); return; }
    try {
      setStatus('Mengirim create_link ke kontrak...');
      const creatorAddr = address || (await import('@stellar/stellar-sdk')).Keypair.fromSecret(secret).publicKey();
      const { hash, result } = await invoke('create_link', [
        scAddress(creatorAddr),
        nativeToScVal(BigInt(usdcToStroops(price)), { type: 'i128' }),
        nativeToScVal(title, { type: 'string' }),
      ], signer);
      const id = Number(result);
      localStorage.setItem(`linkbayar-content-${id}`, JSON.stringify({ title, content }));
      setLinkId(id);
      setTxHash(hash);
      setStatus(`Link #${id} dibuat! Konten tersimpan di browser ini (demo v1).`);
    } catch (e: any) {
      setStatus('Gagal: ' + e.message);
    }
  }

  const card: React.CSSProperties = {
    background: '#fff', border: '1px solid #eaecf0', borderRadius: 16,
    padding: 24, marginTop: 24, boxShadow: '0 1px 3px rgba(16,24,40,.06)',
  };
  const btn: React.CSSProperties = {
    background: '#0b5fff', color: '#fff', border: 0, borderRadius: 10,
    padding: '10px 18px', fontWeight: 700, cursor: 'pointer', fontSize: 15,
  };
  const input: React.CSSProperties = {
    width: '100%', boxSizing: 'border-box', padding: '10px 12px', marginTop: 6,
    border: '1px solid #d0d5dd', borderRadius: 10, fontSize: 15,
  };

  return (
    <div>
      <section style={{ marginTop: 36 }}>
        <h2 style={{ fontSize: 40, lineHeight: 1.12, letterSpacing: -1, margin: '0 0 14px' }}>
          One link. Pay USDC.
          <br />
          <span style={{ color: '#0b5fff' }}>Content unlocks.</span>
        </h2>
        <p style={{ fontSize: 18, color: '#344054', maxWidth: 640, margin: 0 }}>
          Sell an ebook, template, or mini-course with a single link — no marketplace
          account, no card checkout. The buyer pays <b>Circle USDC on Stellar</b>, the
          content opens instantly, and a <b>Soroban escrow</b> holds the money until the
          buyer confirms, 24 hours pass, or a dispute is resolved.
        </p>
        <p style={{ color: '#667085', maxWidth: 640 }}>
          Dibuat untuk kreator Indonesia yang jualan file digital lewat WhatsApp dan
          media sosial: buat link, sebar, dibayar USDC — tanpa potongan marketplace.
        </p>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 18 }}>
          {[
            '✓ Live on Stellar testnet',
            '✓ Real Circle USDC',
            '✓ Escrow: confirm · 24h auto-release · dispute',
            '✓ x402-style HTTP 402 flow',
            '✓ 13/13 contract tests',
          ].map((t) => (
            <span key={t} style={{ fontSize: 13, fontWeight: 600, background: '#ecfdf3', color: '#027a48', border: '1px solid #abefc6', borderRadius: 999, padding: '5px 12px' }}>{t}</span>
          ))}
        </div>
        <p style={{ marginTop: 16, fontSize: 14 }}>
          Live proof: <a href={explorerContract(CONTRACT_ID)} target="_blank" rel="noreferrer">escrow contract on stellar.expert</a>
          {' · '}paid demo: <a href={`${process.env.NEXT_PUBLIC_BASE_PATH || ''}/l/?id=3`}>paid demo link #3</a>
        </p>
      </section>
      <section style={card}>
        <h2 style={{ marginTop: 0 }}>Create your payment link / Buat link bayar</h2>
        <p>
          <button style={btn} onClick={connect}>Hubungkan Freighter (Testnet)</button>{' '}
          <span>atau isi secret key testnet (demo saja, jangan mainnet):</span>
        </p>
        <p><input style={input} value={secret} onChange={(e) => setSecret(e.target.value)} placeholder="S... (testnet saja)" size={60} /></p>
        {address && <p>Terhubung: <code>{address}</code></p>}
        <p><input style={input} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Judul, contoh: Ebook Strategi Jualan" size={60} /></p>
        <p><input style={{...input, width:140, display:"inline-block"}} value={price} onChange={(e) => setPrice(e.target.value)} placeholder="Harga (USDC)" /> USDC</p>
        <p><textarea style={input} value={content} onChange={(e) => setContent(e.target.value)} placeholder="Isi konten / link file yang dibuka setelah bayar" rows={5} cols={60} /></p>
        <p><button style={btn} onClick={createLink}>Buat Link Bayar</button></p>
        {status && <p><b>{status}</b></p>}
        {txHash && <p>Tx: <a href={explorerTx(txHash)} target="_blank" rel="noreferrer">{txHash}</a></p>}
        {linkId !== null && <p>Link kamu: <a href={`${process.env.NEXT_PUBLIC_BASE_PATH || ''}/l/?id=${linkId}`}>{`/l/?id=${linkId}`}</a></p>}
      </section>
      <section style={card}>
        <h2 style={{marginTop:0}}>How it works / Cara kerja</h2>
        <ol>
          <li>Kreator buat link + harga USDC.</li>
          <li>Pembeli buka link, lihat HTTP 402 (Payment Required), lalu bayar.</li>
          <li>USDC masuk escrow kontrak Soroban. Konten langsung terbuka.</li>
          <li>Pembeli klik “Saya terima” → dana cair ke kreator. Kalau 24 jam tidak ada kabar → dana cair otomatis. Kalau ada masalah → dispute, admin putuskan.</li>
        </ol>
        <p>Kontrak: <a href={explorerContract(CONTRACT_ID)} target="_blank" rel="noreferrer">{CONTRACT_ID || '(isi NEXT_PUBLIC_CONTRACT_ID dulu)'}</a></p>
      </section>
    </div>
  );
}
