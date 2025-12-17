/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Suppress Supabase warnings in production if not configured
  onDemandEntries: {
    maxInactiveAge: 25 * 1000,
    pagesBufferLength: 2,
  },
  // Security: Limit request body size to prevent DoS attacks
  experimental: {
    serverActions: {
      bodySizeLimit: '1mb',
    },
  },
  // Vercel: Set output file tracing root to project directory
  outputFileTracingRoot: require('path').join(__dirname),
};

module.exports = nextConfig;

