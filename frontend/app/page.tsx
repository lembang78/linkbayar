'use client';
import { useState } from 'react';
import { nativeToScVal } from '@stellar/stellar-sdk';
import {
  CONTRACT_ID, connectFreighter, explorerContract, explorerTx,
  invoke, scAddress, usdcToStroops,
} from '../lib/stellar';
import { contentFragment, encryptContent } from '../lib/content';

export default function Home() {
  const [address, setAddress] = useState('');
  const [secret, setSecret] = useState('');
  const [title, setTitle] = useState('');
  const [price, setPrice] = useState('1');
  const [content, setContent] = useState('');
  const [status, setStatus] = useState('');
  const [linkId, setLinkId] = useState<number | null>(null);
  const [shareLink, setShareLink] = useState('');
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
    if (content.length > 4000) {
      setStatus('Konten kepanjangan buat link (maks ±4000 karakter). Buat file besar, isi kontennya dengan link unduhan rahasia.');
      return;
    }
    try {
      setStatus('Mengenkripsi konten (AES-GCM) lalu mengirim create_link ke kontrak...');
      // Content is encrypted here and travels inside the share link fragment,
      // so the buyer can unlock it on any device after paying — it no longer
      // lives only in this browser's localStorage.
      const enc = await encryptContent(content);
      const creatorAddr = address || (await import('@stellar/stellar-sdk')).Keypair.fromSecret(secret).publicKey();
      const { hash, result } = await invoke('create_link', [
        scAddress(creatorAddr),
        nativeToScVal(BigInt(usdcToStroops(price)), { type: 'i128' }),
        nativeToScVal(title, { type: 'string' }),
      ], signer);
      const id = Number(result);
      const base = process.env.NEXT_PUBLIC_BASE_PATH || '';
      const url = `${window.location.origin}${base}/l/?id=${id}${contentFragment(enc)}`;
      localStorage.setItem(`linkbayar-content-${id}`, JSON.stringify({ title, content }));
      setLinkId(id);
      setShareLink(url);
      setTxHash(hash);
      setStatus(`Link #${id} dibuat! Bagikan link lengkap di bawah — konten terenkripsi ikut di dalam link, pembeli bisa buka di HP/browser mana pun setelah bayar.`);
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
        <p style={{ marginTop: 18, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <a href={`${process.env.NEXT_PUBLIC_BASE_PATH || ''}/l/?id=3`} style={{ ...btn, textDecoration: 'none', display: 'inline-block' }}>
            See a paid link unlock →
          </a>
          <a href="https://youtu.be/AjeWOoG9nbo" target="_blank" rel="noreferrer" style={{ ...btn, background: '#fff', color: '#0b5fff', border: '1px solid #bcd3ff', textDecoration: 'none', display: 'inline-block' }}>
            ▶ Demo video (82s)
          </a>
        </p>
        <p style={{ marginTop: 12, fontSize: 14 }}>
          Live proof: <a href={explorerContract(CONTRACT_ID)} target="_blank" rel="noreferrer">escrow contract on stellar.expert</a>
        </p>
      </section>
      <section style={card}>
        <h2 style={{ marginTop: 0 }}>Create your payment link / Buat link bayar</h2>
        <p>
          <button style={btn} onClick={connect}>Connect Freighter (Testnet)</button>
        </p>
        <details style={{ fontSize: 14, color: '#667085' }}>
          <summary style={{ cursor: 'pointer' }}>No Freighter? Use a throwaway testnet secret (demo only — never mainnet)</summary>
          <p><input style={input} value={secret} onChange={(e) => setSecret(e.target.value)} placeholder="S... (testnet only)" size={60} /></p>
        </details>
        {address && <p>Terhubung: <code>{address}</code></p>}
        <p><input style={input} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Judul, contoh: Ebook Strategi Jualan" size={60} /></p>
        <p><input style={{...input, width:140, display:"inline-block"}} value={price} onChange={(e) => setPrice(e.target.value)} placeholder="Harga (USDC)" /> USDC</p>
        <p><textarea style={input} value={content} onChange={(e) => setContent(e.target.value)} placeholder="Isi konten / link file yang dibuka setelah bayar" rows={5} cols={60} /></p>
        <p><button style={btn} onClick={createLink}>Buat Link Bayar</button></p>
        {status && <p><b>{status}</b></p>}
        {txHash && <p>Tx: <a href={explorerTx(txHash)} target="_blank" rel="noreferrer">{txHash}</a></p>}
        {shareLink && (
          <>
            <p>
              <input style={input} readOnly value={shareLink} onFocus={(e) => e.target.select()} />
            </p>
            <p style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button style={btn} onClick={() => navigator.clipboard?.writeText(shareLink)}>Copy share link</button>
              <a href={shareLink} style={{ ...btn, background: '#fff', color: '#0b5fff', border: '1px solid #bcd3ff', textDecoration: 'none', display: 'inline-block' }}>Open buyer view</a>
            </p>
            <p style={{ fontSize: 13, color: '#667085' }}>
              Bagian setelah <code>#</code> adalah konten terenkripsi + kuncinya — jangan
              potong linknya. Jujur soal batasnya: aplikasi statis ini membuka konten
              hanya setelah pembayaran tercatat on-chain dan wallet pembeli terhubung,
              tapi kunci ada di dalam link, jadi orang teknis yang pegang link bisa
              mengekstraknya. Penegakan kriptografis penuh butuh server key-release /
              facilitator x402 (What's Next).
            </p>
          </>
        )}
      </section>
      <section style={card}>
        <h2 style={{marginTop:0}}>How it works / Cara kerja</h2>
        <ol>
          <li>Kreator buat link + harga USDC. Konten dienkripsi AES-GCM dan ikut di dalam link (fragment), bukan cuma di browser kreator.</li>
          <li>Pembeli buka link di HP/browser mana pun, lihat panel HTTP 402 (Payment Required) + status escrow live, lalu bayar.</li>
          <li>USDC masuk escrow kontrak Soroban. Halaman membaca status Paid on-chain, lalu konten terdekripsi untuk wallet pembeli.</li>
          <li>Pembeli klik “Saya terima” → dana cair ke kreator. Kalau 24 jam tidak ada kabar → dana cair otomatis. Kalau ada masalah → dispute, admin putuskan.</li>
        </ol>
        <p>Kontrak: <a href={explorerContract(CONTRACT_ID)} target="_blank" rel="noreferrer">{CONTRACT_ID || '(isi NEXT_PUBLIC_CONTRACT_ID dulu)'}</a></p>
      </section>
    </div>
  );
}
