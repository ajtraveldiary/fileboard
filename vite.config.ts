/// <reference types="vitest/config" />
import { resolve } from "node:path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"
import { VitePWA } from "vite-plugin-pwa"

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    // A service worker keeps the app's files on the device, so later visits
    // open from there instead of the network, also offline. A new version
    // waits until the clerk chooses Reload in the update notice.
    VitePWA({
      registerType: "prompt",
      injectRegister: false,
      manifest: false,
      workbox: {
        // Fonts are left out: each font file holds one alphabet, and only
        // the ones a page uses are downloaded, then kept by the rule below.
        globPatterns: ["**/*.{js,css,html,svg}"],
        // Also take over a tab opened before the worker was installed, so
        // Reload in the update notice works there too.
        clientsClaim: true,
        runtimeCaching: [
          {
            urlPattern: ({ request }) => request.destination === "font",
            handler: "CacheFirst",
            options: { cacheName: "fonts" },
          },
        ],
      },
    }),
  ],
  resolve: {
    alias: {
      "@": resolve(import.meta.dirname, "./src"),
    },
  },
  build: {
    rolldownOptions: {
      output: {
        // Libraries change far less often than the app. In files of their
        // own, a returning visitor keeps them cached across app updates.
        codeSplitting: {
          groups: [
            {
              name: "react",
              test: /node_modules[\\/](react|react-dom|scheduler|react-router)[\\/]/,
            },
          ],
        },
      },
    },
  },
  test: {
    // IndexedDB does not exist in Node; fake-indexeddb provides it for Dexie.
    setupFiles: ["fake-indexeddb/auto"],
  },
})
