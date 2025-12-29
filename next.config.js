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
  // Webpack configuration to exclude native modules and worker code from bundling
  webpack: (config, { isServer }) => {
    if (isServer) {
      // Mark native modules and worker packages as externals
      // These should not be bundled with Next.js serverless functions
      config.externals = config.externals || [];
      config.externals.push({
        'isolated-vm': 'commonjs isolated-vm',
        '@temporalio/worker': 'commonjs @temporalio/worker',
        'expression-eval': 'commonjs expression-eval', // External for workflow bundling
        'ts-morph': 'commonjs ts-morph', // TypeScript AST manipulation (server-only)
      });
      
      // Ignore worker files during bundling
      config.resolve.alias = {
        ...config.resolve.alias,
      };
    }
    
    return config;
  },
};

module.exports = nextConfig;

