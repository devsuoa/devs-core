/// <reference types="vitest/config" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // The Java API (apps/api). `docker compose up` runs it on 8080.
    proxy: { "/api": "http://localhost:8080" },
  },
  test: {
    environment: "jsdom",
    // Placeholder values so lib/supabase.ts can load; tests mock every network call.
    env: { VITE_SUPABASE_URL: "http://supabase.test", VITE_SUPABASE_ANON_KEY: "test" },
  },
});
