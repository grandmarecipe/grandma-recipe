import type { NextConfig } from "next";

/**
 * Brand assets moved to /brand/. Recipe media stays at /wp-content/uploads/
 * (same indexed paths). Only these old brand URLs need 301s.
 */
const brandRedirects = [
  {
    source:
      "/wp-content/uploads/2025/06/Logo-of-GrandmaRecipe.com-%E2%80%93-Warm-and-Welcoming-Recipe-Blog-150x150.webp",
    destination: "/brand/logo.webp",
  },
  {
    source:
      "/wp-content/uploads/2025/10/Warm-portrait-of-a-smiling-grandmother-in-a-cozy-kitchen.webp",
    destination: "/brand/grandma-millie.webp",
  },
  {
    source:
      "/wp-content/uploads/2025/10/Warm-portrait-of-a-smiling-grandmother-in-a-cozy-kitchen-233x300.webp",
    destination: "/brand/grandma-millie-233x300.webp",
  },
  {
    source:
      "/wp-content/uploads/2025/06/elegant-background-with-white-marble-texture.webp",
    destination: "/brand/marble.webp",
  },
  {
    source:
      "/wp-content/uploads/2025/06/Reflection-Cooking-Joy-www.garndmarecipe.com_.jpg",
    destination: "/brand/contact-hero.jpg",
  },
  {
    source: "/wp-content/uploads/2024/06/breakfast-category.jpg",
    destination: "/brand/category-breakfast.webp",
  },
  {
    source: "/wp-content/uploads/2024/06/lunch-category.jpg",
    destination: "/brand/category-lunch.webp",
  },
  {
    source: "/wp-content/uploads/2024/06/dinner-category.jpg",
    destination: "/brand/category-dinner.webp",
  },
  {
    source: "/wp-content/uploads/2024/06/snacks-category.jpg",
    destination: "/brand/category-snacks.webp",
  },
  {
    source: "/wp-content/uploads/2024/06/dessert-category.jpg",
    destination: "/brand/category-dessert.webp",
  },
].map((item) => ({
  ...item,
  permanent: true,
}));

/** Old recipe URLs → keyword slugs (SEO). */
const recipeSlugRedirects = [
  {
    source: "/what-is-a-light-roast-coffee-a-bright-gentle-brew",
    destination: "/what-is-a-light-roast-coffee/",
    permanent: true,
  },
  {
    source: "/what-is-a-light-roast-coffee-a-bright-gentle-brew/",
    destination: "/what-is-a-light-roast-coffee/",
    permanent: true,
  },
  {
    source: "/beer-bread",
    destination: "/ginger-ale-bread/",
    permanent: true,
  },
  {
    source: "/beer-bread/",
    destination: "/ginger-ale-bread/",
    permanent: true,
  },
  {
    source: "/boozy-dole-whip",
    destination: "/pineapple-soft-serve/",
    permanent: true,
  },
  {
    source: "/boozy-dole-whip/",
    destination: "/pineapple-soft-serve/",
    permanent: true,
  },
  {
    source: "/hawaiian-ham",
    destination: "/pineapple-glazed-turkey/",
    permanent: true,
  },
  {
    source: "/hawaiian-ham/",
    destination: "/pineapple-glazed-turkey/",
    permanent: true,
  },
  {
    source: "/cajun-chicken-and-sausage-pasta",
    destination: "/cajun-chicken-turkey-sausage-pasta/",
    permanent: true,
  },
  {
    source: "/cajun-chicken-and-sausage-pasta/",
    destination: "/cajun-chicken-turkey-sausage-pasta/",
    permanent: true,
  },
];

/**
 * Security headers + CSP.
 * AdSense and Ezoic must never be blocked by CSP. Ezoic loads ad partners
 * from an open-ended set of hosts, so scripts, frames and requests allow any
 * HTTPS origin. Cookie Consent Mode (not CSP) controls personalization.
 */
const contentSecurityPolicy = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'self'",
  "form-action 'self'",
  "upgrade-insecure-requests",
  // Next.js + Consent Mode + full AdSense / Google Ads surface
  [
    "script-src",
    "'self'",
    "https:",
    "'unsafe-inline'",
    "'unsafe-eval'",
    "https://*.googlesyndication.com",
    "https://*.googletagservices.com",
    "https://*.googleadservices.com",
    "https://*.googleapis.com",
    "https://*.google.com",
    "https://*.gstatic.com",
    "https://*.doubleclick.net",
    "https://*.adtrafficquality.google",
    "https://*.googletagmanager.com",
  ].join(" "),
  [
    "script-src-elem",
    "'self'",
    "https:",
    "'unsafe-inline'",
    "'unsafe-eval'",
    "https://*.googlesyndication.com",
    "https://*.googletagservices.com",
    "https://*.googleadservices.com",
    "https://*.googleapis.com",
    "https://*.google.com",
    "https://*.gstatic.com",
    "https://*.doubleclick.net",
    "https://*.adtrafficquality.google",
    "https://*.googletagmanager.com",
  ].join(" "),
  "style-src 'self' https: 'unsafe-inline' https://*.googlesyndication.com https://*.googleapis.com https://fonts.googleapis.com",
  "img-src 'self' data: blob: https:",
  "font-src 'self' https: data: https://fonts.gstatic.com https://*.gstatic.com",
  [
    "connect-src",
    "'self'",
    "https:",
    "https://api.statsig.com",
    "https://featuregates.org",
    "https://statsigapi.net",
    "https://events.statsigapi.net",
    "https://api.statsigcdn.com",
    "https://featureassets.org",
    "https://assetsconfigcdn.org",
    "https://prodregistryv2.org",
    "https://cloudflare-dns.com",
    "https://beyondwickedmapping.org",
    "https://*.convex.cloud",
    "wss://*.convex.cloud",
    "https://*.convex.site",
    "https://*.googlesyndication.com",
    "https://*.googleadservices.com",
    "https://*.googleapis.com",
    "https://*.google.com",
    "https://*.gstatic.com",
    "https://*.doubleclick.net",
    "https://*.g.doubleclick.net",
    "https://googleads.g.doubleclick.net",
    "https://*.adtrafficquality.google",
    "https://fundingchoicesmessages.google.com",
    "https://*.googletagmanager.com",
    "https://*.google-analytics.com",
    "https://analytics.google.com",
    "https://region1.google-analytics.com",
  ].join(" "),
  [
    "frame-src",
    "'self'",
    "https:",
    "https://*.googletagmanager.com",
    "https://*.googlesyndication.com",
    "https://*.googleadservices.com",
    "https://*.doubleclick.net",
    "https://*.g.doubleclick.net",
    "https://googleads.g.doubleclick.net",
    "https://*.google.com",
    "https://*.adtrafficquality.google",
    "https://fundingchoicesmessages.google.com",
  ].join(" "),
  "worker-src 'self' https: blob: https://*.googlesyndication.com",
  "media-src 'self' https: data: blob:",
].join("; ");

const securityHeaders = [
  {
    key: "Strict-Transport-Security",
    value: "max-age=31536000; includeSubDomains; preload",
  },
  {
    key: "Content-Security-Policy",
    value: contentSecurityPolicy,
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
    value:
      "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()",
  },
  {
    key: "X-DNS-Prefetch-Control",
    value: "on",
  },
];

const nextConfig: NextConfig = {
  trailingSlash: true,
  // Avoid 308 slash redirects that loop in Cursor Simple Browser
  // (it strips trailing slashes, then Next redirects forever).
  skipTrailingSlashRedirect: true,
  async redirects() {
    return [...brandRedirects, ...recipeSlugRedirects];
  },
  async headers() {
    const isDev = process.env.NODE_ENV === "development";
    // Local browsers (and Cursor Simple Browser) hit ERR_TOO_MANY_REDIRECTS if we
    // advertise HSTS / upgrade-insecure-requests on http://localhost.
    const headers = isDev
      ? securityHeaders
          .filter((header) => header.key !== "Strict-Transport-Security")
          .map((header) =>
            header.key === "Content-Security-Policy"
              ? {
                  ...header,
                  value: header.value.replace(
                    /;?\s*upgrade-insecure-requests/,
                    "",
                  ),
                }
              : header,
          )
      : securityHeaders;

    return [
      {
        source: "/:path*",
        headers,
      },
    ];
  },
  images: {
    // Hobby free tier: 5K Image Optimization Transformations / month.
    // Recipe media is already WebP on R2 — skip Vercel transforms entirely.
    unoptimized: true,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "www.grandmarecipe.com",
      },
      {
        protocol: "https",
        hostname: "grandmarecipe.com",
      },
      {
        protocol: "https",
        hostname: "media.grandmarecipe.com",
      },
      {
        protocol: "https",
        hostname: "**.convex.cloud",
      },
    ],
  },
};

export default nextConfig;
