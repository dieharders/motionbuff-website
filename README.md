# MotionBuff website

The marketing site for [MotionBuff](https://motionbuff.openbrew.ai), the desktop app that turns
documents and decks into narrated presentation videos. This repo is also where the desktop app's
installers are published (see [Releases](#releases)).

A static React 18 + TypeScript + Vite 6 site, styled with Tailwind v4, prerendered at build time
and deployed on Vercel. No backend, no environment variables.

- `/`: the landing page ([`src/components/landing/`](src/components/landing/)). Demo videos are
  declared in [`demos.ts`](src/components/landing/demos.ts) and dropped into
  [`public/demos/`](public/demos/); a slot without a file renders a labelled placeholder.
- `/platform/*`, `/solutions/*`, `/resources/*`: content pages. Adding one is dropping a markdown
  file in `src/content/<section>/`; the route, the sitemap entry and the `llms.txt` line follow.
- `/privacy`, `/terms`: the policies, from `src/content/*.md`.
- `/download/*`: redirects to the installers on this repo's latest release.

## Develop

```bash
pnpm install
pnpm dev         # http://localhost:5173
pnpm test        # vitest
pnpm typecheck   # tsc -b (NOT `tsc --noEmit`, which checks nothing here)
pnpm lint
pnpm build       # tsc -b && vite build && pnpm prerender
```

`pnpm preview` serves the build with its own SPA fallback, which returns `index.html` for every
path. It does not model `vercel.json`, so check routing on a Vercel preview deploy.

## Releases

**Every GitHub Release in this repo is a MotionBuff desktop app release.** Installed copies of the
app check for updates by reading this repo's latest release
(`api.github.com/repos/dieharders/motionbuff-website/releases/latest`), and the `/download/*`
links point at `releases/latest/download/<installer>`. So:

- **Never publish a release for the website itself.** Whatever is marked latest is what every
  installed copy is offered. Website changes ship by deploying, not by releasing.
- **Tags are `v<version>`**, matching the app's `app/package.json` version, e.g. `v0.13.29`. A
  latest release whose tag does not start with `v` makes the app's update check fail.
- **Each release carries exactly the four installers**, named without a version so the download
  links never change: `MotionBuff-windows-x64-setup.exe`, `MotionBuff-darwin-arm64.dmg`,
  `MotionBuff-darwin-x64.dmg`, `motionbuff-linux-amd64.deb`.
- The installers are built by the app's own (private) repo and attached here as a **draft**. A
  draft is invisible to the public and never counts as latest, so nothing reaches users until the
  draft is published.

Copies of the app older than this repo read releases from `dieharders/MightyCut-Library` instead.
The last release there is the one that moved the app to this repo; it must stay that repo's latest
release so those copies can still find it.

## Prerendered routes

`vite build` emits a shell: a title, a description and an empty `<div id="root">`. The AI crawlers
(GPTBot, ClaudeBot, PerplexityBot) largely do not run JS, so without prerendering every headline
and price would be invisible to them.

[`scripts/prerender.mjs`](scripts/prerender.mjs) closes that, running at the end of `pnpm build`.
Every public route gets its own `<title>`, description, canonical and Open Graph tags; routes and
metadata live in [`src/prerender/entry.tsx`](src/prerender/entry.tsx), whose header is the guide
to adding one. There are three tiers:

1. **Full render:** `/`, the content pages and the section indexes. The body is rendered to HTML
   through Vite's SSR pipeline, so the real `vite.config.ts` applies and the prerender can't drift
   from the site.
2. **Metadata only:** `/privacy` and `/terms`. Tags on top of the shell, root div left empty.
3. **Neither:** any URL that matches no route. `dist/shell.html` has no canonical, carries
   `robots: noindex`, and is the target of the SPA catch-all.

- **It is not SSR.** The client boots with `createRoot`, which replaces the server markup rather
  than hydrating it, so there is no hydration contract to keep. That works because
  `renderToString` emits what the client's own first paint emits.
- **The SPA fallback is `shell.html`, not `index.html`.** `dist/index.html` is the landing page,
  canonical and all; pointing the catch-all at it would tell crawlers every unmatched URL is the
  landing page. The catch-all is `/(.+)`, so `/` can never match it.
- **`vercel.json` names each public route explicitly**, above that catch-all. **Add a rewrite
  whenever you add a route**, or it serves the noindex shell and quietly drops out of the index.
- **`/download/*` are 302 `redirects`, deliberately not `rewrites`.** Four routes —
  `/download/windows`, `/download/mac` (Apple Silicon), `/download/mac-intel`, `/download/linux` —
  point at the desktop app installers attached to
  [this repo's latest release](https://github.com/dieharders/motionbuff-website/releases/latest)
  (see [Releases](#releases) above).

  A **rewrite would proxy the bytes through Vercel** — these are ~330 MB installers, so that is
  billed bandwidth and a response size no edge proxy should be asked to carry. A redirect hands
  the client straight to GitHub, which charges nothing for release assets and caps neither
  bandwidth nor total size.

  **302, not 301.** The target is permanent in the sense that matters (`releases/latest/download/…`
  resolves to the newest published non-prerelease, so a new release needs no site edit, and the
  installer filenames deliberately carry no version), but a 301 is cached by browsers
  indefinitely — which would make changing the download host later a change we could not actually
  deploy. Redirects are evaluated before rewrites, so these are unaffected by the SPA catch-all.

  **They are absent from `sitemap.xml`, on purpose.** They are download endpoints rather than
  pages, and a sitemap that submits a redirecting URL is an error against the whole property.

- **The share card is `public/og.webp`**, referenced by every route's `og:image`/`twitter:image`
  (`summary_large_image` with no image renders a card with a blank slot). It's static art, drawn in
  [`scripts/og-image.html`](scripts/og-image.html) and rendered by
  `node scripts/render-og.mjs og-image` — the same script the article cards use, rather than the
  hardcoded-macOS-path one-liner that file's header used to carry.
- **An article overrides that card with `image:` frontmatter.** Each one is drawn in HTML in
  [`scripts/og/`](scripts/og) — a shared 1200×630 frame in `card.css` plus one file per article —
  and rendered to `public/media/resources/<slug>/og.webp` by `node scripts/render-og.mjs` (all of
  them) or `node scripts/render-og.mjs <slug>` (one). Each card **declares its own destination** in
  a `<meta name="og-output">`, so the source file and the path it writes can't drift apart in two
  places, and the extension there picks the encoder. **The card is the article's own `hero.webp`,
  full-bleed**, with the lockup, kicker, headline and one line of description over it; a hero is
  999×520 and a card 1200×630, so `cover` scales to width and crops nothing a reader would see.
  It therefore has a source dependency the other art doesn't — **re-render a card after replacing
  its hero**, or the unfurl keeps showing the old picture. Like the site card, the files are
  committed: the build has no browser to render them with. `image:` has to point under `/media/`
  and the file has to exist, both of which `articles.test.ts` checks. `og:image:width/height` are
  **measured off the file** at compose time rather than declared — unfurlers crop to the size
  they're told, so a wrong pair is worse than none; an unreadable one publishes no size at all.
- **Every card is WebP, and that trades LinkedIn for the byte ceiling.** The constraint is
  Facebook's scraper — which is where WhatsApp's previews come from — dropping the image above
  **~600 KB** and unfurling a card with a blank slot. A hero is a photograph, and the PNG Chrome
  screenshots can't describe one compactly: the cards were 560–595 KB as PNG, within about 1% of
  that ceiling, so the next hero with more texture in it would have shipped a card that simply
  doesn't unfurl. JPEG fixed that at 76–89 KB; WebP is roughly half again, at **31–41 KB** a card.
  `render-og.mjs` **fails** rather than writing one over the limit, and quality is 0.85 — the point
  where the site card's gradient stays free of visible banding — with a per-card `og-quality` meta
  as the escape hatch.

  **The cost is LinkedIn**, and it's worth stating plainly because the failure is invisible from
  here: LinkedIn's crawler doesn't reliably fetch a `.webp` `og:image`, so it renders the card with
  a blank slot while the file exists, the tags validate and the tests pass. WhatsApp is partial on
  older clients; Facebook, X, Slack, Discord and iMessage are all fine. **If LinkedIn previews ever
  matter more than the bytes**, the way back is to change the extension in each card's `og-output`
  and in `ogImage` in `prerender.mjs` to `.jpg` — the encoder already handles both, so nothing else
  has to move. Chrome does both encodes: it screenshots to PNG, then a second headless pass
  re-encodes through a canvas and **verifies it got the format it asked for** (`toDataURL` falls
  back to PNG silently on a codec it lacks), so there's no image library to install for a script
  only a human ever runs.
