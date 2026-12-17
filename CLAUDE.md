# CLAUDE.md

Guidance for Claude Code working in **motionbuff-website**: the static marketing site for
MotionBuff (React/Vite/Tailwind v4, prerendered, deployed on Vercel). This repo is PUBLIC.

## Verification — run the package script, never the tool directly

```bash
pnpm typecheck    # tsc -b     ← the ONLY correct typecheck
pnpm test         # vitest run
pnpm lint         # eslint .
pnpm build        # tsc -b && vite build && pnpm prerender
```

> **`npx tsc --noEmit` CHECKS NOTHING HERE AND EXITS 0.**
>
> The root `tsconfig.json` is a project-references stub — `"files": []` plus `references` to
> `tsconfig.app.json` / `.node.json`. A bare `tsc --noEmit` resolves the root config, finds zero
> input files, type-checks zero of them and reports success.

## GitHub Releases here are desktop app releases

Installed MotionBuff apps read this repo's latest release to find updates, and `/download/*` in
`vercel.json` points at `releases/latest/download/<installer>`. Never create a release, a
tag-triggered workflow or release automation for the website itself. See "Releases" in the README.

## Public repo

No secrets, keys or private product plans in this repo or its history. Anything server-side
belongs in Vercel environment variables, and app logic belongs in the private app repo.
