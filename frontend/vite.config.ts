import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Dev: `python backend/devserver.py` serves the API on :8787 (no AWS, no sign-in).
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      "/api": "http://localhost:8787",
      "/u/": "http://localhost:8787",
      "/dev-upload": "http://localhost:8787",
    },
  },
  build: { target: "es2022", sourcemap: false },
});
