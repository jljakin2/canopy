# Checks

A check that fails refuses the commit or the merge. The proof of what a card does is a separate agent using the running app (see `AGENTS.md`).

| Check | What it refuses | Run it by hand | Commit hook | CI |
|---|---|---|---|---|
| Secret scan | Secrets, keys, email addresses and paths from a personal machine | `pnpm scan` | Staged files | Yes |
| Type-check | Any TypeScript error | `pnpm typecheck` | Yes | Yes |
| Lint | Any ESLint error or warning | `pnpm lint` | Yes | Yes |
| Unit tests | A failing unit test | `pnpm test` | Yes | Yes |
| Build | An app that does not build | `pnpm build` | No | Yes |
| Second-account and exact-quote tests | A second account, or nobody, reading or changing any row of the first's (`e2e/workspaces.spec.ts`). A quote that is not in its transcript character for character, or that can be altered or lost (`e2e/quotes.spec.ts`) | `pnpm local pnpm test:e2e`, with the throwaway Supabase running | No | On pull requests |

`pnpm check` runs the first five. CI (`.github/workflows/checks.yml`) runs on every pull request and every push to `main`.

`pnpm install` turns the commit hook on by pointing git at `.githooks/`. To confirm, `git config core.hooksPath` prints `.githooks`.

## The throwaway Supabase

Tests never touch the hosted project. They run against a Supabase that the CLI builds in Docker from `supabase/migrations`, and refuse any address that is not this machine. CI starts one inside the job.

```sh
supabase start --exclude imgproxy,mailpit,studio,edge-runtime,logflare,vector,supavisor,realtime,postgres-meta,storage-api
pnpm local pnpm test:e2e   # the tests
pnpm local pnpm dev        # the app, to look around in
supabase stop --no-backup  # throw it away
```

`pnpm local <command>` runs a command with the throwaway's address and keys, over whatever the environment or `.env.local` says. It looks for `supabase` on the path; set `SUPABASE_CLI` if it is somewhere else. Where Supabase's image registry is blocked, set `SUPABASE_INTERNAL_IMAGE_REGISTRY=docker.io` before starting.

After adding a migration, rebuild with `supabase db reset` and regenerate the types: `supabase gen types --local > src/lib/supabase/database.types.ts`.

`e2e/workspaces.spec.ts` asks the API which tables exist, so a new table fails it until the first account is given a row there.

## Secret scan

The scanner is secretlint, with its rules in `.secretlintrc.json`. To fix a false positive, add an entry to `allows` there; a comment that switches the scan off is refused. `scripts/scan-secrets.test.ts` tests every rule. Add a case when you add a pattern.

It cannot recognise a real customer's name or words. A person or agent reads the diff for those.

## Lint

ESLint with the Next.js rules and Outtrue's recommended rules, which check accessibility, layout and use of the design tokens. The rules are described in `node_modules/outtrue/README.md`. No comment switches a rule off to get the lint green.

| Rule turned off | Where | Why |
|---|---|---|
| `index-in-sync` | Everywhere | It wants a component index file. Canopy keeps none. |
| `layout-only-classname`, `no-important`, `no-reach-in-selectors`, `no-raw-values` | `src/components/ui` | shadcn's components are written this way, and they are the design system itself. |

## What the checks cannot see

- Type-check, lint and unit tests read the working copy. If a file is half staged, the hook checks the whole file. CI checks exactly what was pushed.
- A hook can be bypassed on one machine. Protect `main` on GitHub so nothing merges while `checks` is failing.
