import type { NextConfig } from 'next';

// Laeuft unter https://txxle.de/bonk (BASE_PATH beim Build).
const basePath = (process.env.BASE_PATH ?? '/bonk').replace(/\/+$/, '');

const config: NextConfig = {
  ...(basePath ? { basePath } : {}),
  env: { NEXT_PUBLIC_BASE_PATH: basePath },
  output: 'standalone',
  poweredByHeader: false,
  images: { remotePatterns: [{ protocol: 'https', hostname: 'cdn.discordapp.com' }] },
};

export default config;
