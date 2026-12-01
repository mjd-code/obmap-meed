import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { VitePWA } from "vite-plugin-pwa";
import { resolveEnvBrandManifest } from "./src/global/config/brand.config";

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function viteBrandHtmlPlugin(brand: ReturnType<typeof resolveEnvBrandManifest>): Plugin {
  const fullTitle = escapeHtmlAttr(`${brand.name} - ${brand.tagline}`);
  const desc = escapeHtmlAttr(brand.description);
  const name = escapeHtmlAttr(brand.name);
  const shortName = escapeHtmlAttr(brand.shortName);
  const origin = escapeHtmlAttr(`${brand.canonicalOrigin}/`);
  const themeColor = escapeHtmlAttr(brand.themeColor);

  return {
    name: "vite-brand-html-plugin",
    transformIndexHtml(html) {
      return html
        .replace(/<title>[\s\S]*?<\/title>/, `<title>${fullTitle}</title>`)
        .replace(/<meta name="title" content="[^"]*" \/>/, `<meta name="title" content="${fullTitle}" />`)
        .replace(/<meta name="description" content="[^"]*" \/>/, `<meta name="description" content="${desc}" />`)
        .replace(/<meta name="author" content="[^"]*" \/>/, `<meta name="author" content="${name}" />`)
        .replace(/<meta name="theme-color" content="[^"]*" \/>/, `<meta name="theme-color" content="${themeColor}" />`)
        .replace(/<meta name="apple-mobile-web-app-title" content="[^"]*" \/>/, `<meta name="apple-mobile-web-app-title" content="${shortName}" />`)
        .replace(/<meta name="application-name" content="[^"]*" \/>/, `<meta name="application-name" content="${shortName}" />`)
        .replace(/<meta name="msapplication-TileColor" content="[^"]*" \/>/, `<meta name="msapplication-TileColor" content="${themeColor}" />`)
        .replace(/<meta property="og:url" content="[^"]*" \/>/, `<meta property="og:url" content="${origin}" />`)
        .replace(/<meta property="og:title" content="[^"]*" \/>/, `<meta property="og:title" content="${fullTitle}" />`)
        .replace(/<meta property="og:description" content="[^"]*" \/>/, `<meta property="og:description" content="${desc}" />`)
        .replace(/<meta property="og:site_name" content="[^"]*" \/>/, `<meta property="og:site_name" content="${name}" />`)
        .replace(/<meta name="twitter:url" content="[^"]*" \/>/, `<meta name="twitter:url" content="${origin}" />`)
        .replace(/<meta name="twitter:title" content="[^"]*" \/>/, `<meta name="twitter:title" content="${fullTitle}" />`)
        .replace(/<meta name="twitter:description" content="[^"]*" \/>/, `<meta name="twitter:description" content="${desc}" />`)
        .replace(/<link rel="canonical" href="[^"]*" \/>/, `<link rel="canonical" href="${origin}" />`);
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_");
  const brand = resolveEnvBrandManifest(env);

  return {
  server: {
    host: "::",
    port: 8080,
  },
  plugins: [
    react(),
    viteBrandHtmlPlugin(brand),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["favicon.ico", "favicon.svg", "logo.svg", "safari-pinned-tab.svg", "apple-touch-icon.png", "pwa-192x192.png", "pwa-512x512.png"],
      manifest: {
        name: `${brand.name} - ${brand.tagline}`,
        short_name: brand.shortName,
        description: brand.description,
        theme_color: brand.themeColor,
        background_color: "#0D1411",
        display: "standalone",
        orientation: "any",
        scope: "/",
        start_url: "/",
        categories: ["productivity", "utilities", "education"],
        prefer_related_applications: false,
        icons: [
          {
            src: "pwa-192x192.png",
            sizes: "192x192",
            type: "image/png",
            purpose: "any"
          },
          {
            src: "pwa-512x512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "any"
          },
          {
            src: "pwa-maskable-192x192.png",
            sizes: "192x192",
            type: "image/png",
            purpose: "maskable"
          },
          {
            src: "pwa-maskable-512x512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable"
          },
          {
            src: "apple-touch-icon.png",
            sizes: "180x180",
            type: "image/png",
            purpose: "apple touch icon"
          }
        ],
        shortcuts: [
          {
            name: "Open Profile & Vaults",
            short_name: "Vaults",
            description: "Open the unified profile and vaults hub",
            url: "/profile?tab=vaults",
            icons: [{ src: "pwa-192x192.png", sizes: "192x192" }]
          }
        ],
        screenshots: [
          {
            src: "screenshot-wide.png",
            sizes: "1280x720",
            type: "image/png",
            form_factor: "wide",
            label: `${brand.name} Desktop View`
          },
          {
            src: "screenshot-narrow.png",
            sizes: "720x1280",
            type: "image/png",
            form_factor: "narrow",
            label: `${brand.name} Mobile View`
          }
        ]
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,ico,png,svg,woff,woff2,json,md}"],
        
        // Disable navigationPreload when paired with precached SPA NavigationRoute to avoid SW preload warnings
        navigationPreload: false,
        navigateFallback: "index.html",
        navigateFallbackDenylist: [/^\/api\//],
        
        // Clean up outdated caches
        cleanupOutdatedCaches: true,
        
        // Maximum size for cache entries (10MB)
        maximumFileSizeToCacheInBytes: 10 * 1024 * 1024,
        
        runtimeCaching: [
          // App Shell - Cache First with Network Fallback
          {
            urlPattern: /^\/$/,
            handler: "NetworkFirst",
            options: {
              cacheName: "app-shell",
              expiration: {
                maxEntries: 1,
                maxAgeSeconds: 60 * 60 * 24 // 24 hours
              },
              networkTimeoutSeconds: 3
            }
          },
          
          // Pages and Routes - Network First with Cache Fallback
          {
            urlPattern: /^\/(?:editor|profile|explore|install|404)$/,
            handler: "NetworkFirst",
            options: {
              cacheName: "pages-cache",
              expiration: {
                maxEntries: 10,
                maxAgeSeconds: 60 * 60 * 24 // 24 hours
              },
              networkTimeoutSeconds: 3
            }
          },
          
          // Static Assets (JS, CSS) - Network First so fresh deploys & Vite dev modules never serve stale chunks
          {
            urlPattern: /\/assets\/.*\.(?:js|css)$/,
            handler: "NetworkFirst",
            options: {
              cacheName: "static-assets",
              expiration: {
                maxEntries: 100,
                maxAgeSeconds: 60 * 60 * 24 * 30 // 30 days
              },
              networkTimeoutSeconds: 3,
              cacheableResponse: {
                statuses: [200]
              }
            }
          },
          
          // Images - Cache First with long expiration
          {
            urlPattern: /\.(?:png|jpg|jpeg|svg|gif|webp|ico)$/,
            handler: "CacheFirst",
            options: {
              cacheName: "images-cache",
              expiration: {
                maxEntries: 100,
                maxAgeSeconds: 60 * 60 * 24 * 90 // 90 days
              },
              cacheableResponse: {
                statuses: [0, 200]
              }
            }
          },
          
          // Google Fonts Stylesheets
          {
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
            handler: "CacheFirst",
            options: {
              cacheName: "google-fonts-stylesheets",
              expiration: {
                maxEntries: 10,
                maxAgeSeconds: 60 * 60 * 24 * 365 // 1 year
              },
              cacheableResponse: {
                statuses: [0, 200]
              }
            }
          },
          
          // Google Fonts Webfonts
          {
            urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
            handler: "CacheFirst",
            options: {
              cacheName: "google-fonts-webfonts",
              expiration: {
                maxEntries: 30,
                maxAgeSeconds: 60 * 60 * 24 * 365 // 1 year
              },
              cacheableResponse: {
                statuses: [0, 200]
              }
            }
          },
          
          // External CDN Resources
          {
            urlPattern: /^https:\/\/cdn\..*/i,
            handler: "CacheFirst",
            options: {
              cacheName: "cdn-cache",
              expiration: {
                maxEntries: 50,
                maxAgeSeconds: 60 * 60 * 24 * 30 // 30 days
              },
              cacheableResponse: {
                statuses: [0, 200]
              }
            }
          },
          
          // API/Data requests - Network First with Cache Fallback
          {
            urlPattern: /\/api\/.*/i,
            handler: "NetworkFirst",
            options: {
              cacheName: "api-cache",
              expiration: {
                maxEntries: 50,
                maxAgeSeconds: 60 * 5 // 5 minutes
              },
              networkTimeoutSeconds: 5,
              cacheableResponse: {
                statuses: [0, 200]
              }
            }
          },
          
          // Vault Data - Network First with longer cache
          {
            urlPattern: /\.md$/i,
            handler: "NetworkFirst",
            options: {
              cacheName: "vault-files",
              expiration: {
                maxEntries: 200,
                maxAgeSeconds: 60 * 60 * 24 * 7 // 7 days
              },
              networkTimeoutSeconds: 3,
              plugins: [
                {
                  cacheWillUpdate: async ({ response }: { response?: Response }) => {
                    // Only cache successful responses
                    if (response && response.status === 200) {
                      return response;
                    }
                    return null;
                  }
                }
              ]
            }
          }
        ]
      },
      devOptions: {
        // Disabled on purpose: the dev service worker is rebuilt on every code
        // change and, combined with registerType "autoUpdate", it forces a full
        // page reload that wipes unsaved in-app state.
        enabled: false
      }
    })
  ].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
      "@sidra/sdk": path.resolve(__dirname, "./src/sdk"),
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (
            /[\\/]src[\\/]domains[\\/](settings[\\/]shared[\\/]utils[\\/](sidraConfigV3\.schema|sidraConfigV4\.schema|configMigratorV3ToV4|themePresets)|vault[\\/]shared[\\/]api[\\/](SidraAssetsDB|SidraBundleService))/.test(
              id,
            )
          ) {
            return "sidra-core-schemas";
          }
          if (/[\\/]src[\\/]global[\\/]i18n[\\/]/.test(id)) {
            return "sidra-i18n";
          }
          if (id.includes("commonjsHelpers")) {
            return "vendor-cjs";
          }
          if (!id.includes("node_modules")) return undefined;
          if (/[\\/]node_modules[\\/](react|react-dom|scheduler|react-router|react-router-dom|@remix-run|zustand|use-sync-external-store|prop-types|react-is|object-assign)[\\/]/.test(id)) {
            return "vendor-react";
          }
          if (
            /[\\/]node_modules[\\/](@codemirror[\\/](state|view|commands|language|lang-markdown|autocomplete|search)|@lezer[\\/](common|highlight|lr|markdown)|crelt|style-mod|w3c-keyname)[\\/]/.test(
              id,
            )
          ) {
            return "vendor-cm6";
          }
          if (/[\\/]node_modules[\\/](force-graph|d3-|kapsule|accessor-fn|index-array-by|ngraph|bezier-js)[\\/]/.test(id)) {
            return "vendor-graph";
          }
          if (/[\\/]node_modules[\\/](@radix-ui|cmdk|vaul|lucide-react|sonner)[\\/]/.test(id)) {
            return "vendor-ui";
          }
          if (/[\\/]node_modules[\\/]@supabase[\\/]/.test(id)) {
            return "vendor-data";
          }
          if (/[\\/]node_modules[\\/](remark-|rehype-|unified|mdast-|hast-|micromark|vfile|unist-|property-information|yaml)[\\/]/.test(id)) {
            return "vendor-markdown";
          }
          if (/[\\/]node_modules[\\/](jszip|zod|date-fns)[\\/]/.test(id)) {
            return "vendor-utils";
          }
          if (/[\\/]node_modules[\\/]lottie-web[\\/]/.test(id)) {
            return "vendor-lottie";
          }
          return undefined;
        },
      },
    },
  },
  optimizeDeps: {
    entries: [
      "index.html",
      "src/App.tsx",
      "src/pages/**/*.tsx",
      "src/domains/auth/components/AuthView.tsx",
      "src/domains/workspace/components/Workspace*Leaf.tsx",
    ],
    include: [
      "react-force-graph-2d",
      "react-markdown",
      "remark-gfm",
      "remark-breaks",
      "rehype-raw",
      "recharts",
      "jszip",
      "yaml",
      "@codemirror/state",
      "@codemirror/view",
      "@codemirror/commands",
      "@codemirror/language",
      "@codemirror/lang-markdown",
      "@codemirror/language-data",
      "@codemirror/autocomplete",
      "@codemirror/search",
      "@lezer/highlight",
      "@lezer/markdown",
    ],
  },
  };
});
