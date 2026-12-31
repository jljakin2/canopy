#!/usr/bin/env node
// Runs a command against the throwaway Supabase on this machine, whatever
// project the environment or .env.local names:
//
//   pnpm local pnpm dev
//   pnpm local pnpm test:e2e
//
// Start it first with `supabase start` (docs/checks.md). SUPABASE_CLI names the
// CLI when it is not on the path.

import { spawnSync } from "node:child_process";

const [command, ...args] = process.argv.slice(2);
if (!command) {
  console.error("Say what to run, for example: pnpm local pnpm dev");
  process.exit(1);
}

const status = spawnSync(process.env.SUPABASE_CLI ?? "supabase", ["status", "-o", "env"], { encoding: "utf8" });
const values = Object.fromEntries(
  [...(status.stdout ?? "").matchAll(/^([A-Z_]+)="(.*)"$/gm)].map(([, name, value]) => [name, value]),
);
if (!values.API_URL || !values.PUBLISHABLE_KEY || !values.SECRET_KEY) {
  console.error("The throwaway Supabase is not running. Start it with `supabase start`; see docs/checks.md.");
  process.exit(1);
}

const run = spawnSync(command, args, {
  stdio: "inherit",
  env: {
    ...process.env,
    NEXT_PUBLIC_SUPABASE_URL: values.API_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: values.PUBLISHABLE_KEY,
    SUPABASE_SECRET_KEY: values.SECRET_KEY,
  },
});
process.exit(run.status ?? 1);
