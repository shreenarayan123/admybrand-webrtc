/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  eslint: {
    ignoreDuringBuilds: true, 
  },
  // Disable static optimization for pages that use dynamic features
  experimental: {
    missingSuspenseWithCSRBailout: false,
  },
};

export default nextConfig;

