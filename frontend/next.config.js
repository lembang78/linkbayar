/** @type {import('next').NextConfig} */
// Static export so the demo can live on GitHub Pages (free, no server).
// NEXT_PUBLIC_BASE_PATH=/linkbayar when hosted under the repo path.
const nextConfig = {
  output: 'export',
  trailingSlash: true,
  basePath: process.env.NEXT_PUBLIC_BASE_PATH || '',
  images: { unoptimized: true },
};
module.exports = nextConfig;
