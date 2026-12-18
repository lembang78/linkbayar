// LinkBayar cross-device content delivery (static app, no backend).
//
// Creator content is AES-GCM encrypted in the browser at link-creation time.
// The ciphertext + key travel in the share link's URL fragment (#c=…&k=…),
// which browsers never send to a server. The pay page only decrypts after it
// reads a Paid/Released/Disputed escrow status on-chain AND the connected
// wallet is the buyer recorded on-chain.
//
// Honest limit of a static GitHub Pages app: the key is inside the link the
// buyer receives, so a technical link-holder can extract it with devtools
// before paying. The UI gate is real (no unlock before on-chain payment),
// but cryptographic enforcement needs a key-release server / x402 facilitator
// that only hands over the key after verifying payment. That is What's Next,
// not claimed here. What this fixes versus v1 localStorage: the content now
// actually reaches a buyer on a different device/browser.

export const DEMO_LINK_ID = 3;

// Link #3 ("Kelas Mini: Jualan di WhatsApp") completed on testnet 16 Dec 2026:
// pay -> confirm_release -> Released. Its content is seeded here so any judge
// who clicks the paid demo link sees real unlocked content with on-chain
// proof, no wallet and no creator browser required.
export const DEMO_CONTENT = {
  title: 'Kelas Mini: Jualan di WhatsApp',
  body: [
    '🎓 Kelas Mini: Jualan di WhatsApp — materi yang terbuka setelah bayar',
    '',
    '1. Katalog 1 halaman: foto produk + harga + tombol order, kirim sebagai satu link.',
    '2. Balas cepat: siapkan 5 template (harga, stok, ongkir, pembayaran, terima kasih).',
    '3. Bukti sosial: screenshot testimoni ditempel di status WA tiap pagi.',
    '4. Tutup penjualan: "transfer dulu, file dikirim" diganti satu link bayar —',
    '   pembeli bayar USDC, konten langsung terbuka, dana ditahan escrow.',
    '5. Follow-up H+1: tanya kabar, tawarkan produk kedua dengan diskon kecil.',
    '',
    '— Ini konten demo yang di-seed untuk link #3. Escrow-nya beneran dibayar',
    'dan di-release di Stellar testnet (bukti tx di bawah).',
  ].join('\n'),
  payTx: '8ad64bea7a054a20cff178e96268b8cb383f1f95688b3ba713afcd07beab50f1',
  confirmTx: '7ba5e91e096f4e6159276f864876999f01919b90f629be263a74897fe686bc0a',
};

function b64urlEncode(bytes: Uint8Array): string {
  let bin = '';
  bytes.forEach((b) => { bin += String.fromCharCode(b); });
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function b64urlDecode(s: string): Uint8Array<ArrayBuffer> {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/');
  const pad = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4));
  const bin = atob(b64 + pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export interface EncryptedContent {
  /** base64url(iv || ciphertext) */
  payload: string;
  /** base64url(raw AES-GCM 256 key) */
  key: string;
}

export async function encryptContent(plaintext: string): Promise<EncryptedContent> {
  const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = new Uint8Array(
    await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(plaintext)),
  );
  const packed = new Uint8Array(iv.length + cipher.length);
  packed.set(iv, 0);
  packed.set(cipher, iv.length);
  const rawKey = new Uint8Array(await crypto.subtle.exportKey('raw', key));
  return { payload: b64urlEncode(packed), key: b64urlEncode(rawKey) };
}

export async function decryptContent(enc: EncryptedContent): Promise<string> {
  const packed = b64urlDecode(enc.payload);
  const iv = packed.slice(0, 12);
  const cipher = packed.slice(12);
  const key = await crypto.subtle.importKey('raw', b64urlDecode(enc.key), { name: 'AES-GCM' }, false, ['decrypt']);
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, cipher);
  return new TextDecoder().decode(plain);
}

/** Fragment for a share link: #c=<ciphertext>&k=<key> (never sent to a server). */
export function contentFragment(enc: EncryptedContent): string {
  return `#c=${enc.payload}&k=${enc.key}`;
}

export function parseContentFragment(hash: string): EncryptedContent | null {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  const payload = params.get('c');
  const key = params.get('k');
  if (!payload || !key) return null;
  return { payload, key };
}
