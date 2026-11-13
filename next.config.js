/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  images: {
    formats: ['image/avif', 'image/webp'],
    deviceSizes: [640, 750, 828, 1080, 1200, 1600, 2000],
    imageSizes: [64, 96, 128, 256, 384],
    // Product / banner images uploaded through the admin are stored in Cloudinary (older ones in our database).
    remotePatterns: [{ protocol: 'https', hostname: 'res.cloudinary.com', pathname: `/${process.env.CLOUDINARY_CLOUD_NAME || 'kc7fovue'}/image/upload/**` }],
    localPatterns: [{ pathname: '/api/images/**' }, { pathname: '/brand/**' }, { pathname: '/catalog-art/**' }, { pathname: '/media/**' }, { pathname: '/products/**' }],
    minimumCacheTTL: 60 * 60 * 24 * 30,
  },
  async headers() {
    return [
      {
        source: '/(brand|catalog-art|media|products)/(.*)',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=2592000' }],
      },
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
    ];
  },
};

export default nextConfig;
