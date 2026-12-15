/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  experimental: {
    // pg uses Node APIs; keep it out of the server bundle.
    serverComponentsExternalPackages: ['pg'],
  },
};

export default nextConfig;
