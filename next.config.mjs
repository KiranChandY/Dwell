/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // the Bible in other translations and languages (lib/passage.ts)
  async rewrites() { return [{ source: "/scripture/:path*", destination: "https://bible.helloao.org/api/:path*" }]; },
  async headers() {
    return [{ source: "/bible/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] }];
  },
};
export default nextConfig;
