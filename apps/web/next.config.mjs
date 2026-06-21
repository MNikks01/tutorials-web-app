import createNextIntlPlugin from 'next-intl/plugin'

const withNextIntl = createNextIntlPlugin('./i18n/request.ts')

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  output: 'standalone',
  transpilePackages: [
    '@docshub/ui',
    '@docshub/shared',
    '@docshub/auth',
    '@docshub/content',
    '@docshub/database',
    '@docshub/jobs',
  ],
  // Keep native-ish Node libs out of the bundle (required at runtime instead).
  serverExternalPackages: ['bullmq', 'ioredis'],
  eslint: {
    // Lint runs as a dedicated CI step (`pnpm lint`); don't fail the build on it.
    ignoreDuringBuilds: true,
  },
  // NOTE: experimental.typedRoutes will be re-enabled once docs/guides/tools/blog
  // routes exist (Phase 2+). Until then it rejects links to not-yet-created routes.
}

export default withNextIntl(nextConfig)
