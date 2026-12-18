'use client';
import { useEffect, useState } from 'react';
import { Keypair, nativeToScVal } from '@stellar/stellar-sdk';
import {
  CONTRACT_ID, connectFreighter, explorerContract, explorerTx, getLink, invoke,
  scAddress, stroopsToUsdc, type Link,
} from '../../lib/stellar';
import {
  DEMO_CONTENT, DEMO_LINK_ID, decryptContent, parseContentFragment,
  type EncryptedContent,
} from '../../lib/content';

export default function PayPage() {
  // Link id comes from ?id= so the demo works as a static export
  // (GitHub Pages) for any link id, not just pre-generated ones.
  // Encrypted creator content travels in the URL fragment (#c=…&k=…),
  // which browsers never send to a server — so it reaches a buyer on
  // any device, unlike the v1 localStorage copy.
  const [linkId, setLinkId] = useState(0);
  const [enc, setEnc] = useState<EncryptedContent | null>(null);
  const [address, setAddress] = useState('');
  const [secret, setSecret] = useState('');
  const [link, setLink] = useState<Link | null>(null);
  const [loadError, setLoadError] = useState('');
  const [unlocked, setUnlocked] = useState('');
  const [status, setStatus] = useState('');
  const [txHash, setTxHash] = useState('');

  useEffect(() => {
    const id = Number(new URLSearchParams(window.location.search).get('id'));
    if (id > 0) setLinkId(id);
    setEnc(parseContentFragment(window.location.hash));
  }, []);

  // Read escrow status on-chain immediately — no wallet needed to verify.
  useEffect(() => {
    if (!linkId) return;
    let cancelled = false;
    getLink(linkId)
      .then((l) => { if (!cancelled) { setLink(l); setLoadError(''); } })
      .catch((e: any) => { if (!cancelled) setLoadError(e.message); });
    return () => { cancelled = true; };
  }, [linkId]);

  async function reload() {
    try {
      setLink(await getLink(linkId));
      setLoadError('');
    } catch (e: any) {
      setLoadError(e.message);
    }
  }

  async function connect() {
    try {
      const addr = await connectFreighter();
      setAddress(addr);
      setStatus('Wallet connected: ' + addr);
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
    if (secret) {
      try { return Keypair.fromSecret(secret).publicKey(); } catch { return ''; }
    }
    return '';
  }

  const isDemo = linkId === DEMO_LINK_ID;
  const paid = !!link && ['Paid', 'Released', 'Disputed'].includes(link.status);
  const me = readerAddress();
  const isBuyer = !!link && !!me && link.buyer === me;

  // Unlock gate: content decrypts only after on-chain payment, and only
  // for the buyer recorded on-chain. The seeded demo link is the exception:
  // its sale already completed (Released), so judges see it unlocked.
  useEffect(() => {
    if (!link || !paid) { setUnlocked(''); return; }
    if (isDemo) { setUnlocked(DEMO_CONTENT.body); return; }
    if (enc && isBuyer) {
      decryptContent(enc)
        .then(setUnlocked)
        .catch(() => setStatus('Konten gagal dibuka: fragment link rusak/terpotong.'));
    } else if (!enc) {
      // Legacy v1 links: content only exists in the creator's browser.
      const raw = localStorage.getItem(`linkbayar-content-${linkId}`);
      if (raw && isBuyer) {
        try { setUnlocked(JSON.parse(raw).content || ''); } catch { /* ignore */ }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [link, paid, isDemo, enc, isBuyer, linkId]);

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
      await reload();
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
      await reload();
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
      await reload();
    } catch (e: any) { setStatus('Gagal: ' + e.message); }
  }

  const card: React.CSSProperties = {
    background: '#fff', border: '1px solid #eaecf0', borderRadius: 16,
    padding: 24, marginTop: 24, boxShadow: '0 1px 3px rgba(16,24,40,.06)',
  };
  const btn: React.CSSProperties = {
    background: '#0b5fff', color: '#fff', border: 0, borderRadius: 10,
    padding: '10px 18px', fontWeight: 700, cursor: 'pointer', fontSize: 15,
  };
  const btnGhost: React.CSSProperties = {
    ...btn, background: '#fff', color: '#b42318', border: '1px solid #fecdca',
  };
  const input: React.CSSProperties = {
    width: '100%', boxSizing: 'border-box', padding: '10px 12px', marginTop: 6,
    border: '1px solid #d0d5dd', borderRadius: 10, fontSize: 15,
  };
  const unlockedBox: React.CSSProperties = {
    border: '1px solid #abefc6', background: '#ecfdf3', borderRadius: 12, padding: 16,
  };

  return (
    <div>
      <section style={{ marginTop: 36 }}>
        <h2 style={{ fontSize: 36, lineHeight: 1.12, letterSpacing: -1, margin: '0 0 10px' }}>
          HTTP 402 — <span style={{ color: '#0b5fff' }}>Payment Required</span>
        </h2>
        <p style={{ fontSize: 17, color: '#344054', maxWidth: 640, margin: 0 }}>
          Pay Circle USDC on Stellar and the content unlocks instantly — on any
          device. The money sits in a Soroban escrow until you confirm receipt,
          24 hours pass, or a dispute is resolved.
        </p>
        <p style={{ fontSize: 13, color: '#667085', maxWidth: 640 }}>
          Honest note: this static page shows an x402-style 402 panel; there is no
          server returning a real HTTP 402 or facilitator verifying payment yet.
          Payment and escrow status below are read live from the contract.
        </p>
      </section>

      {!link && !loadError && (
        <section style={card}><p>Reading escrow status from Stellar testnet…</p></section>
      )}

      {!link && loadError && (
        <section style={card}>
          <h3 style={{ marginTop: 0 }}>Payment link #{linkId}</h3>
          <p>⚠️ Could not verify escrow status live (RPC error: {loadError}).</p>
          {isDemo ? (
            <>
              <p>
                This demo sale already completed on-chain — proof:{' '}
                <a href={explorerTx(DEMO_CONTENT.payTx)} target="_blank" rel="noreferrer">pay tx</a>
                {' · '}
                <a href={explorerTx(DEMO_CONTENT.confirmTx)} target="_blank" rel="noreferrer">confirm_release tx</a>
                {' · '}
                <a href={explorerContract(CONTRACT_ID)} target="_blank" rel="noreferrer">escrow contract</a>
              </p>
              <div style={unlockedBox}>
                <h3 style={{ marginTop: 0 }}>🔓 Content unlocked (seeded demo content — live status unverified)</h3>
                <p style={{ marginBottom: 0, whiteSpace: 'pre-wrap' }}>{DEMO_CONTENT.body}</p>
              </div>
            </>
          ) : (
            <p><button style={btn} onClick={reload}>Retry reading escrow status</button></p>
          )}
        </section>
      )}

      {link && (
        <section style={card}>
          <div style={{ borderLeft: '4px solid #0b5fff', paddingLeft: 16, marginBottom: 16 }}>
            <p style={{ margin: '0 0 6px', fontSize: 20, fontWeight: 800 }}>{link.title}</p>
            <p style={{ margin: '0 0 6px' }}>
              Price: <b>{stroopsToUsdc(link.price)} USDC</b> (Circle USDC, Stellar testnet)
              {' · '}Creator: <code>{link.creator.slice(0, 12)}…</code>
              {link.buyer && <>{' · '}Buyer: <code>{link.buyer.slice(0, 12)}…</code></>}
            </p>
            <p style={{ margin: 0 }}>
              Escrow status (read live from contract, no wallet needed):{' '}
              <span style={{ fontSize: 13, fontWeight: 700, background: '#ecfdf3', color: '#027a48', border: '1px solid #abefc6', borderRadius: 999, padding: '3px 10px' }}>
                {link.status}
              </span>
            </p>
          </div>

          {unlocked && (
            <div style={unlockedBox}>
              <h3 style={{ marginTop: 0 }}>🔓 Content unlocked</h3>
              <p style={{ marginBottom: 0, whiteSpace: 'pre-wrap' }}>{unlocked}</p>
            </div>
          )}

          {isDemo && paid && (
            <p style={{ fontSize: 14, color: '#344054' }}>
              ✓ Verified on-chain just now: this link is <b>{link.status}</b> — buyer paid
              {' '}{stroopsToUsdc(link.price)} USDC into escrow and confirmed release.
              Proof:{' '}
              <a href={explorerTx(DEMO_CONTENT.payTx)} target="_blank" rel="noreferrer">pay tx</a>
              {' · '}
              <a href={explorerTx(DEMO_CONTENT.confirmTx)} target="_blank" rel="noreferrer">confirm_release tx</a>
              {' · '}
              <a href={explorerContract(CONTRACT_ID)} target="_blank" rel="noreferrer">escrow contract</a>
              . Content above is seeded demo content so judges can verify the unlock
              without a wallet; creator links carry AES-GCM encrypted content in the
              link fragment instead.
            </p>
          )}

          {paid && !unlocked && enc && !isBuyer && (
            <p>
              <i>Payment recorded on-chain. Connect the buyer wallet recorded above to
              decrypt the content — it travels encrypted inside this link, so it opens
              on any device.</i>
            </p>
          )}
          {paid && !unlocked && !enc && !isDemo && (
            <p>
              <i>Payment recorded on-chain, but this link carries no encrypted content
              fragment (legacy v1 link — content only existed in the creator&apos;s
              browser). New links embed AES-GCM encrypted content in the fragment.</i>
            </p>
          )}
          {link.status === 'Refunded' && (
            <p><i>Escrow refunded to the buyer after dispute — content stays locked.</i></p>
          )}

          {!address && link.status !== 'Released' && link.status !== 'Refunded' && (
            <>
              <p><button style={btn} onClick={connect}>Connect Freighter (Testnet)</button></p>
              <details style={{ fontSize: 14, color: '#667085' }}>
                <summary style={{ cursor: 'pointer' }}>No Freighter? Use a throwaway testnet secret (demo only — never mainnet)</summary>
                <p><input style={input} value={secret} onChange={(e) => setSecret(e.target.value)} placeholder="S... (testnet only)" size={50} /></p>
              </details>
            </>
          )}
          {address && <p style={{ fontSize: 14 }}>Connected: <code>{address}</code></p>}

          {link.status === 'Open' && (address || secret) && (
            <p><button style={btn} onClick={doPay}>Pay {stroopsToUsdc(link.price)} USDC — unlock content</button></p>
          )}
          {link.status === 'Paid' && isBuyer && (
            <p style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button style={btn} onClick={doConfirm}>I received it — release to creator</button>
              <button style={btnGhost} onClick={doDispute}>Dispute</button>
            </p>
          )}
          {link.status === 'Paid' && (
            <p style={{ color: '#667085' }}>No action for 24 hours? The escrow auto-releases to the creator (<code>timeout_release</code>).</p>
          )}
        </section>
      )}
      {status && <p><b>{status}</b></p>}
      {txHash && <p>Tx: <a href={explorerTx(txHash)} target="_blank" rel="noreferrer">{txHash}</a></p>}
    </div>
  );
}
