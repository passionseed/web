import bundleAnalyzer from "@next/bundle-analyzer";
import { packStaticFiles } from "./lib/media/static-bundle.mjs";
import { buildContentSecurityPolicy } from "./lib/security/csp.mjs";

const withBundleAnalyzer = bundleAnalyzer({
  enabled: process.env.ANALYZE === "true",
});

let userConfig = undefined;
try {
  // try to import ESM first
  userConfig = await import("./v0-user-next.config.mjs");
} catch (e) {
  try {
    // fallback to CJS import
    userConfig = await import("./v0-user-next.config");
  } catch (innerError) {
    // ignore error
  }
}

// Set only by a production release (ops/csii-web/vercel-release.sh): the Cloudflare address that
// already holds this build's code, fonts and pictures. Unset, the site serves them itself.
const staticHost = process.env.STATIC_HOST || undefined;
const staticBundle = process.env.STATIC_BUNDLE;

/** @type {import('next').NextConfig} */
const nextConfig = {
  assetPrefix: staticHost,
  // Without this, errors in scripts from another address reach us with no details.
  crossOrigin: staticHost ? "anonymous" : undefined,
  env: { NEXT_PUBLIC_STATIC_HOST: staticHost ?? "" },
  compiler: staticBundle
    ? { runAfterProductionCompile: async (build) => packStaticFiles({ ...build, name: staticBundle }) }
    : undefined,
  // CSII staging and previews only (ops/csii-web/sync.py sets it): a trimmed
  // server in .next/standalone, so CSII copies ~200 MB to its slow disk instead
  // of all of node_modules. Vercel and GitHub CI never set it and build as before.
  output: process.env.CSII_STANDALONE === "1" ? "standalone" : undefined,
  async redirects() {
    return [
      {
        source: "/shift/alumni/board/:path*",
        destination: "/shift/island",
        permanent: false,
      },
      // /hackathon always means the current hackathon; each edition keeps a
      // permanent page of its own. Temporary, so the next edition can take it.
      // Query strings (?src=, utm_*) carry over.
      {
        source: "/hackathon",
        destination: "/hackathon/elemental",
        permanent: false,
      },
      // The CSII co-host proposal page was taken down (Big, 2026-11-27): it
      // showed the old 5–7 December plan. The proposal now lives in a Word
      // file. Anyone with the old link lands on the hackathon page.
      {
        source: "/hackathon/elemental/csii",
        destination: "/hackathon/elemental",
        permanent: false,
      },
      // Programs that ended or never opened (27 Dec 2026): TechSeed stopped after
      // #5, ProjectSeed never went on sale, and PathLab camps and Talent have had
      // no sign-up since August. The pages are still in app/. To bring one back,
      // delete its line. Sub-pages people still use (/projectseed/hub,
      // /projectseed/safeguarding, /pathlab/poster) are not redirected.
      ...[
        ["/techseed", "/shift"],
        ["/curriculum/:program(techseed|pathlab)/:page", "/shift"],
        ["/pathlab", "/shift"],
        ["/pathlab/for-parents", "/shift"],
        ["/projectseed", "/shift-high"],
        ["/projectseed/parents", "/shift-high"],
        ["/talent", "/hackathon/elemental/gallery"],
        // One contact page. /support had a form that sent nothing, and /link's main button was dead.
        ["/support", "/contact"],
        ["/link", "/contact"],
      ].map(([source, destination]) => ({ source, destination, permanent: false })),
      {
        source: "/hackathon/sponsor",
        destination: "/hackathon/elemental/sponsor",
        permanent: false,
      },
      // The 1st edition's admin tools moved to the archive; old bookmarks follow.
      // "participants" and "mentors" are not in this list: /admin/hackathon/participants
      // and /admin/hackathon/mentors are Elemental's own tabs now.
      {
        source:
          "/admin/hackathon/:section(activities|analytics|email-sender|gallery|learning|push-sender|questionnaire|team-directions|team-finder|team-submissions|teams)/:rest*",
        destination: "/admin/archive/hackathon-healthcare/:section/:rest*",
        permanent: false,
      },
    ];
  },
  // Dev only: Tailscale hosts, plus this Mac on the home Wi-Fi for phone previews.
  allowedDevOrigins: ["big.lion-yo.ts.net", "*.lion-yo.ts.net", "*.ts.net", "127.0.0.1", "192.168.1.137"],
  turbopack: {
    root: process.cwd(),
  },
  typescript: {
    ignoreBuildErrors: true,
  },
  // Image optimization offloaded to Cloudflare CDN + Backblaze B2
  images: {
    unoptimized: true,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "*.supabase.co",
      },
      {
        protocol: "https",
        hostname: "*.backblazeb2.com",
      },
      {
        protocol: "https",
        hostname: "cdn.passionseed.org",
      },
      {
        protocol: "https",
        hostname: "static.passionseed.org",
      },
    ],
  },
  // Bundle licensed fonts for dynamic social-image handlers.
  outputFileTracingIncludes: {
    "/*": ["./lib/og/fonts/*.ttf"],
    // Home, /about and /shift share images (lib/og/film).
    "/opengraph-image": ["./lib/og/film/*.png"],
    "/about/opengraph-image": ["./lib/og/film/*.png"],
    "/shift/opengraph-image": ["./lib/og/film/*.png"],
    // SHIFT certificate images (@napi-rs/canvas reads these at runtime).
    "/c/**": ["./lib/shift-round/certificate/fonts/*.ttf"],
    "/api/shift/cert-health": ["./lib/shift-round/certificate/fonts/*.ttf"],
    // Team names on the Elemental island picture (components/hackathon/elemental/island/picture.ts).
    "/hackathon/island/png": ["./lib/shift-round/certificate/fonts/BaiJamjuree-Bold.ttf"],
    // Code-authored Career Radar guides read clips.json and captions from disk (registry.server).
    "/radar/**": ["./lib/radar-guides/**/clips.json", "./lib/radar-guides/**/clips/*.vtt"],
    // Elemental share page: the school list (search) and the poster without its QR code (poster maker).
    "/api/hackathon/elemental/**": ["./lib/hackathon/elemental/schools/schools.json", "./lib/hackathon/elemental/share/poster-base.*"],
    // Demo Day invitation letters (lib/hackathon/elemental/demo-day-letter-pdf.ts) draw Thai with these fonts.
    "/api/hackathon/elemental/demo-day/**": ["./lib/shift-round/certificate/fonts/*.ttf", "./lib/hackathon/elemental/letter-assets/*.png"],
    "/api/admin/hackathon/demo-day/letter/**": ["./lib/shift-round/certificate/fonts/*.ttf", "./lib/hackathon/elemental/letter-assets/*.png"],
    "/hackathon/elemental/demo-day/test-letter": ["./lib/shift-round/certificate/fonts/*.ttf", "./lib/hackathon/elemental/letter-assets/*.png"],
    // The Elemental certificate (lib/og/elemental-certificate.ts): Thai fonts, the element photos and the logos.
    "/hackathon/elemental/certificate/**": [
      "./lib/shift-round/certificate/fonts/*.ttf",
      "./public/hackathon/poster/elemental/bg/*.jpg",
      "./public/hackathon/elemental/press/*.png",
      "./public/hackathon/elemental/sponsor/*-trim.png",
      "./public/hackathon/elemental/sponsor/airgradient-blue.svg",
    ],
  },
  // Native Skia binding for the SHIFT certificate renderer: load from node_modules, never bundle.
  serverExternalPackages: ["@napi-rs/canvas"],
  // Production optimizations
  compress: true,
  productionBrowserSourceMaps: false,
  // Optimize bundle splitting
  experimental: {
    // Vercel restores .next/cache from the previous deployment. Turbopack never
    // prunes that cache by default, so it grows with every deploy; on Vercel's
    // 8 GB build machine, loading it after a big dependency change ran out of
    // memory (1 Dec 2026: killed after 12 min; the same commit built cold in
    // 2.4 min). Build cold on Vercel; CI and CSII keep the cache.
    turbopackFileSystemCacheForBuild: process.env.VERCEL !== "1",
    agentUpgrade: "security",
    optimizePackageImports: ["lucide-react"],
    webpackBuildWorker: true,
    parallelServerBuildTraces: true,
    parallelServerCompiles: true,
    serverActions: {
      bodySizeLimit: "50mb", // Allow up to 50MB for server actions and streaming
    },
    // Allow large multipart uploads for certificate sending API route
    // (Next.js App Router reads body via Web Streams — no extra config needed,
    //  but serverActions limit covers route handlers in the same process)
  },
  // Webpack optimizations
  webpack: (config, { dev, isServer }) => {
    // Production optimizations
    if (!dev && !isServer) {
      // Enhanced bundle splitting for client-side only
      if (config.optimization.splitChunks) {
        config.optimization.splitChunks.cacheGroups = {
          ...config.optimization.splitChunks.cacheGroups,
          vendor: {
            test: /[\\/]node_modules[\\/]/,
            name: "vendors",
            priority: 10,
            chunks: "all",
            reuseExistingChunk: true,
          },
          common: {
            name: "common",
            minChunks: 2,
            priority: 5,
            chunks: "all",
            reuseExistingChunk: true,
          },
          // Separate React into its own chunk
          react: {
            test: /[\\/]node_modules[\\/](react|react-dom)[\\/]/,
            name: "react",
            priority: 20,
            chunks: "all",
            reuseExistingChunk: true,
          },
        };
      }
    }
    return config;
  },
  // Headers for caching
  async headers() {
    return [
      {
        source: "/islands/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      // Site pictures: a browser keeps them for a day, then refreshes in the background. Without
      // this, every visit asks the server about every picture again. Folders of files only, never
      // a path a route answers (some routes serve private images). To replace a picture sooner
      // than a day, give the new file a new name.
      ...[
        "/:file(passion-seed-logo-96.webp)",
        "/about/:file(.+\\.webp)",
        "/hackathon/:file(HackLogo-header.png)",
        "/hackathon/:dir(healthcare|sponsors)/:path*",
        "/hackathon/elemental/press/:file(.+\\.(?:png|webp|svg))",
        "/hackathon/gallery/mascot-frames/:path*",
        "/images/:path*",
        "/request-for-winners/:file(.+\\.webp)",
        "/shift/:dir(banners|globe|testimonial)/:path*",
        "/shift-high/scene/:path*",
      ].map((source) => ({
        source,
        headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }],
      })),
      {
        source: "/hackathon/elemental/media/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=604800, stale-while-revalidate=86400",
          },
        ],
      },
      {
        source: "/:path*",
        headers: [
          {
            key: "Permissions-Policy",
            value:
              "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()",
          },
          {
            key: "Cross-Origin-Opener-Policy",
            value: "same-origin",
          },
          {
            key: "Cross-Origin-Resource-Policy",
            value: "same-origin",
          },
          {
            key: "X-Frame-Options",
            value: "DENY",
          },
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "Referrer-Policy",
            value: "origin-when-cross-origin",
          },
          {
            // Report-only: blocks nothing (lib/security/csp.mjs).
            key: "Content-Security-Policy-Report-Only",
            value: buildContentSecurityPolicy(),
          },
        ],
      },
      {
        // Phone voice-over studio requires microphone capture on its own origin.
        source: "/studio/radar-voice/:path*",
        headers: [
          {
            key: "Permissions-Policy",
            value:
              "camera=(), microphone=(self), geolocation=(), payment=(), usb=(), interest-cohort=()",
          },
          {
            key: "Cache-Control",
            value: "private, no-store",
          },
        ],
      },
    ];
  },
};

if (userConfig) {
  // ESM imports will have a "default" property
  const config = userConfig.default || userConfig;

  for (const key in config) {
    if (
      typeof nextConfig[key] === "object" &&
      !Array.isArray(nextConfig[key])
    ) {
      nextConfig[key] = {
        ...nextConfig[key],
        ...config[key],
      };
    } else {
      nextConfig[key] = config[key];
    }
  }
}

export default withBundleAnalyzer(nextConfig);
