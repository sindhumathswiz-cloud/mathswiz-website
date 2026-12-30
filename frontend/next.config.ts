import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The e2e suite builds into its own folder (NEXT_DIST_DIR) so its server never collides with `npm run dev`.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  turbopack: {},
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "**" },
    ],
  },
  experimental: {
    // Book PDF uploads (admin/books/[id]/ingestions) allow files up to
    // MAX_BOOK_PDF_BYTES (250MB, see lib/book-storage.ts). Next.js buffers
    // the request body in memory when proxying to the route handler and
    // silently truncates it at 10MB by default — raise that ceiling above
    // the app's own limit so large book PDFs aren't cut off mid-upload.
    proxyClientMaxBodySize: "260mb",
    // The build pre-renders pages that read the database, and the database takes only 15 connections, shared with the
    // live site still running during a deploy. The default (a worker per CPU, 8 pages at once each) ran out of them
    // and failed deploys, so build with 2 workers rendering 2 pages each.
    cpus: 2,
    staticGenerationMaxConcurrency: 2,
  },
  // Public pages merged in the 2026-12 redesign: old addresses (bookmarks, search results, shared links) land on
  // the page that now carries their content.
  async redirects() {
    return [
      { source: '/learn', destination: '/#app', permanent: true },
      { source: '/practice', destination: '/#app', permanent: true },
      { source: '/test', destination: '/#app', permanent: true },
      { source: '/achieve', destination: '/#app', permanent: true },
      { source: '/courses', destination: '/exams', permanent: true },
      { source: '/courses/:courseId', destination: '/exams', permanent: true },
      { source: '/success', destination: '/', permanent: true },
      { source: '/resources/mock-tests', destination: '/resources#mock-tests', permanent: true },
      { source: '/resources/pyq', destination: '/resources#past-papers', permanent: true },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          {
            key: "X-DNS-Prefetch-Control",
            value: "on",
          },
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload",
          },
          {
            key: "X-XSS-Protection",
            value: "0",
          },
          {
            key: "X-Frame-Options",
            value: "SAMEORIGIN",
          },
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
          {
            key: "Content-Security-Policy",
            // Cloudflare (which serves the live site) adds its Web Analytics script to each page: visits, pages,
            // referrers and devices, without cookies. It loads from static.cloudflareinsights.com and reports to
            // cloudflareinsights.com, so both are allowed here; the figures are in the Cloudflare dashboard.
            value: [
              "default-src 'self'",
              "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://*.google.com https://*.azure.com https://*.microsoft.com https://static.cloudflareinsights.com",
              "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
              "img-src 'self' blob: data: https://*.googleusercontent.com https://*.azureedge.net https://*.microsoft.com https://*.mathpix.com",
              "font-src 'self' https://fonts.gstatic.com",
              "connect-src 'self' https://*.google.com https://*.azure.com https://*.mathpix.com https://*.groq.com https://*.googleapis.com https://*.openai.com https://*.together.xyz https://*.vercel-insights.com https://cloudflareinsights.com",
              "frame-src 'self' https://*.youtube.com https://*.google.com https://*.microsoft.com",
              "media-src 'self'",
              "object-src 'none'",
              "base-uri 'self'",
              "form-action 'self'",
              "frame-ancestors 'none'",
              "upgrade-insecure-requests",
            ].join("; "),
          },
        ],
      },
    ];
  },
};

export default nextConfig;
