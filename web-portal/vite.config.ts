import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["favicon.svg", "apple-touch-icon-180x180.png", "pwa-192x192.png", "pwa-512x512.png"],
      manifest: {
        name: "Portal DKM Masjid Royal Campaka",
        short_name: "Portal DKM",
        description: "Pengelolaan signage TV dan kas keuangan Masjid Royal Campaka",
        theme_color: "#0B3B2B",
        background_color: "#FAF6EE",
        display: "standalone",
        lang: "id",
        start_url: "/",
        icons: [
          {
            src: "pwa-192x192.png",
            sizes: "192x192",
            type: "image/png",
          },
          {
            src: "pwa-512x512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "any",
          },
          {
            src: "maskable-icon-512x512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
      },
      workbox: {
        cleanupOutdatedCaches: true,
        navigateFallbackDenylist: [/^\/demo(\/|$)/],
        globPatterns: ["**/*.{js,css,html,ico,png,svg,webp,woff2}"],
        runtimeCaching: [
          {
            urlPattern: ({ url }) =>
              url.hostname.endsWith(".firebaseio.com") ||
              url.hostname.endsWith(".firebasedatabase.app") ||
              url.hostname.endsWith(".googleapis.com") ||
              url.hostname.endsWith(".supabase.co") ||
              url.hostname === "api.myquran.com",
            handler: "NetworkOnly",
          },
        ],
      },
    }),
  ],
  build: {
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("node_modules/firebase")) return "firebase";
          if (id.includes("node_modules/@supabase")) return "supabase";
          if (id.includes("node_modules/motion") || id.includes("node_modules/framer-motion")) return "motion";
          return undefined;
        },
      },
    },
  },
});
