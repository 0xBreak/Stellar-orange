import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
  },
  define: {
    global: "globalThis",
  },
  resolve: {
    alias: {
      buffer: "buffer",
    },
  },
  optimizeDeps: {
    esbuildOptions: {
      define: {
        global: "globalThis",
      },
    },
  },
  test: {
    environment: "jsdom",
    setupFiles: "./src/test/setup.js",
    globals: true,
  },
  build: {
    // Крипто/wallet-SDK тяжёлые сами по себе — выносим в отдельный
    // vendor-чанк, чтобы браузер кэшировал их отдельно от кода приложения
    // и чтобы не было ложного warning про размер главного бандла.
    chunkSizeWarningLimit: 1600,
    rollupOptions: {
      output: {
        manualChunks: {
          "stellar-vendor": ["@stellar/stellar-sdk", "@creit.tech/stellar-wallets-kit"],
          "react-vendor": ["react", "react-dom"],
        },
      },
    },
  },
});
