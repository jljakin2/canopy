# Canopy

Turn raw customer feedback into a clearer picture of the people you build for.

Canopy is a tool for user discovery. It takes in what customers say and do, and puts each piece through a few questions that make your team think: what is this, whose life is it from, and what does it change about what we believed? What you learn becomes principles about your customers' working lives, and you check decisions against them.

Not usable yet. The app is being built by coding agents working from the owner's requests, with every change tested by a person before it ships. How that works is in `AGENTS.md`; what is being built is in `docs/product.md`.

## Run it

```sh
pnpm install
supabase start
pnpm local pnpm dev
```

This runs it against a throwaway Supabase on your machine, which needs Docker and the [Supabase CLI](https://supabase.com/docs/guides/local-development). `docs/checks.md` has the details. To use a hosted project instead, copy `.env.example` to `.env.local`, fill it in and run `pnpm dev`.

MIT licensed. Skills copied from other projects keep their own licences; see `.claude/skills/VENDORED.md`.
