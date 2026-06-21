/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  output: 'standalone',
  transpilePackages: ['@docshub/ui', '@docshub/shared', '@docshub/auth', '@docshub/database'],
  eslint: {
    ignoreDuringBuilds: true,
  },
}

export default nextConfig
