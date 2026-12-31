import { defineConfig } from "@playwright/test";

// The two blocking tests talk to the throwaway Supabase and need neither a
// browser nor the app. Run them with `pnpm local pnpm test:e2e` (docs/checks.md).
export default defineConfig({
  testDir: "./e2e",
  workers: 2,
  forbidOnly: true,
  reporter: process.env.CI ? "github" : "list",
});
