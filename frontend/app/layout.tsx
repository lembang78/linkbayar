export const metadata = {
  title: 'LinkBayar — One link. Pay USDC. Content unlocks.',
  description:
    'Sell a digital file with one link: the buyer pays Circle USDC on Stellar, the content unlocks instantly, and a Soroban escrow protects both sides until the buyer confirms.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body
        style={{
          fontFamily: 'system-ui, -apple-system, sans-serif',
          maxWidth: 860,
          margin: '0 auto',
          padding: '28px 20px 40px',
          lineHeight: 1.6,
          color: '#101828',
          background: '#fbfcfe',
        }}
      >
        <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 8 }}>
          <h1 style={{ margin: 0, fontSize: 28, letterSpacing: -0.5 }}>
            <a href={`${process.env.NEXT_PUBLIC_BASE_PATH || ''}/`} style={{ textDecoration: 'none', color: 'inherit' }}>
              Link<span style={{ color: '#0b5fff' }}>Bayar</span>
            </a>
          </h1>
          <span
            style={{
              fontSize: 12,
              fontWeight: 700,
              color: '#0b5fff',
              border: '1px solid #bcd3ff',
              background: '#eef4ff',
              borderRadius: 999,
              padding: '3px 10px',
            }}
          >
            STELLAR TESTNET · CIRCLE USDC · SOROBAN ESCROW
          </span>
        </header>
        <main>{children}</main>
        <footer style={{ marginTop: 56, fontSize: 13, color: '#667085', borderTop: '1px solid #eaecf0', paddingTop: 16 }}>
          Built for Stellar Hacks: Full Orbit. Testnet only — no real money. x402-style
          HTTP 402 payment pattern + Soroban escrow (confirm, 24h auto-release, dispute).
        </footer>
      </body>
    </html>
  );
}
