import { closeSync, openSync, readFileSync, readSync } from 'node:fs'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer, resolveConfig } from 'vite'

/**
 * Give the public routes static HTML, after `vite build`.
 *
 * The app ships as a client-rendered SPA, so the deployed `index.html` is a shell — a title, a
 * description and an empty `<div id="root">`. Search crawlers may run the JS to see the rest;
 * the AI crawlers (GPTBot, ClaudeBot, PerplexityBot) largely do not. This step gives every
 * reader that can't execute JavaScript the actual text of the page whose value IS its text (`/`),
 * gives the other public routes their own per-route metadata, and gives everything else a
 * neutral `shell.html` that claims to be nothing.
 *
 * Which route gets which treatment lives in `src/prerender/entry.tsx` — see the note there, both
 * for the three tiers and for why replacing the markup on mount (rather than hydrating it) is
 * the right trade. This file is the plumbing: load that module the way the app would load it,
 * then do the file I/O.
 *
 * Vite's dev-server SSR pipeline is what loads it, rather than a second `vite build --ssr`. It
 * applies the real `vite.config.ts` — the React plugin, `?raw` imports, Tailwind — so the prerender resolves modules exactly as the app does and can't
 * drift from it. Nothing is served; the server is created in middleware mode purely for
 * `ssrLoadModule`, and closed immediately after.
 *
 * It also writes two files that used to be maintained by hand:
 *
 *   - `dist/sitemap.xml`, from the same `ROUTES` table the pages come from. `public/sitemap.xml`
 *     was deleted when this landed. A copy there is copied into `dist/` by `vite build` and then
 *     overwritten here, so keeping one would mean two sources of truth where the losing one is
 *     the one a human edits.
 *   - the marked block in `dist/llms.txt`, listing the content pages for answer engines.
 *
 * Both mean a new markdown file in `src/content/solutions/` is indexed with no further steps.
 */

const root = fileURLToPath(new URL('..', import.meta.url))
const distDir = path.join(root, 'dist')
const shellPath = path.join(distDir, 'index.html')
const shellCachePath = path.join(root, 'node_modules/.tmp/prerender-shell.html')

/** Where the SPA catch-all in `vercel.json` points. See `writeFallbackShell` below — this file
 *  exists so `dist/index.html` can be a real, canonical-carrying page. */
const fallbackShellPath = path.join(distDir, 'shell.html')

const sitemapPath = path.join(distDir, 'sitemap.xml')
const llmsPath = path.join(distDir, 'llms.txt')

/** Written by `vite build` because `build.manifest` is on — see the note in `vite.config.ts`.
 *  Deleted at the end of a successful run: it is a build artefact this script consumes, and
 *  shipping it would publish the source-path → chunk mapping for no reader's benefit. A copy is
 *  kept out of `dist` so a second run still has one — see `loadManifest`, which is the same trade
 *  `loadShell` makes for `index.html` and for the same reason. */
const manifestPath = path.join(distDir, '.vite/manifest.json')
const manifestCachePath = path.join(root, 'node_modules/.tmp/prerender-manifest.json')

/** The default share card, served from `public/`. 1200×630 is the size every unfurler (Slack,
 *  iMessage, X, LinkedIn, Discord) crops to for a large card, so it's the size we author. Claiming
 *  `summary_large_image` without one of these is worse than claiming nothing: the card renders
 *  with a blank slot where the image should be.
 *
 *  A route can override the URL with `meta.image`, in which case the dimensions come from that
 *  file rather than from here — see `measureImage`. */
const ogImage = (origin) => ({ url: `${origin}/og.webp`, width: 1200, height: 630 })

/**
 * A share card's real pixel size, read out of the file itself, or `null` for anything else.
 *
 * WHY MEASURE RATHER THAN DECLARE: `og:image:width/height` is a claim unfurlers act on — they
 * crop to what they are told rather than to what they downloaded — so a wrong pair is worse than
 * no pair, and a hardcoded 1200×630 alongside `meta.image` would be exactly that for any route
 * whose card is some other size. Reading the file makes the claim true by construction. The tags
 * are otherwise only an optimisation: a scraper seeing a URL for the FIRST time has the HTML and
 * not yet the image, and the dimensions are what let it lay out the large card on that first pass
 * instead of after the fetch. Every later unfurl is served from its cache either way.
 *
 * Read from `dist/`, which is what gets deployed — `vite build` has already copied `public/` in
 * by the time this runs. An unrecognised extension and an unreadable file both return null and the
 * tags are simply left off, which is what every route did before this existed.
 *
 * THREE FORMATS ARE HANDLED even though every card this repository ships is now WebP — roughly a
 * third of the JPEG it replaced, at 27-34 KB against 50-87 KB (see `scripts/render-og.mjs`, which
 * also records what that costs on LinkedIn). PNG and JPEG stay supported because `meta.image`
 * takes an arbitrary path and a route is free to point at either; measuring only the format we
 * happen to ship today would silently drop the size tags from the first route that didn't — and
 * these routes, the ones that override the card, are the only reason this measures at all.
 */
const sizeCache = new Map()

/** PNG's header is fixed-layout: an 8-byte signature, a 4-byte chunk length, `IHDR`, then width and
 *  height as big-endian uint32s. Bytes 12-15 are checked so a file that merely ENDS in `.png`
 *  can't be read as one. */
function pngSize(file) {
  const header = Buffer.alloc(24)
  const fd = openSync(file, 'r')
  try {
    readSync(fd, header, 0, 24, 0)
  } finally {
    closeSync(fd)
  }
  if (header.toString('latin1', 12, 16) !== 'IHDR') return null
  return { width: header.readUInt32BE(16), height: header.readUInt32BE(20) }
}

/**
 * JPEG has no fixed-offset header — the dimensions live in whichever start-of-frame segment the
 * encoder emitted, after however many metadata segments it wrote first. Chrome puts a ~500-byte
 * colour profile ahead of the frame, so a fixed-size read like PNG's would miss it entirely.
 *
 * The walk is the standard one: after the `FFD8` signature, each segment is `FF <marker>` plus a
 * big-endian length that covers itself. A start-of-frame marker is `C0`-`CF` EXCEPT `C4` (Huffman
 * tables), `C8` and `CC` (arithmetic coding) — those three are ordinary segments that would
 * otherwise be read as a frame and yield two garbage numbers. The frame payload is one precision
 * byte, then height and width as uint16s — height FIRST, which is the easy one to get backwards.
 *
 * Reading the whole file is deliberate: a card is under 100 KB, this runs once per unique path
 * behind `sizeCache`, and it removes a partial-read branch that could only ever be wrong.
 */
function jpegSize(file) {
  const bytes = readFileSync(file)
  if (bytes.readUInt16BE(0) !== 0xffd8) return null

  let at = 2
  while (at + 9 < bytes.length) {
    if (bytes[at] !== 0xff) return null
    const marker = bytes[at + 1]
    const length = bytes.readUInt16BE(at + 2)
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc)
      return { width: bytes.readUInt16BE(at + 7), height: bytes.readUInt16BE(at + 5) }
    at += 2 + length
  }
  return null
}

/**
 * WebP is a RIFF file, and the dimensions live in whichever of three chunk types the encoder chose
 * — which is why this reads the fourCC rather than a fixed offset:
 *
 *  - `VP8 ` (lossy, what Chrome's canvas emits): a 3-byte start code at 23, then width and height
 *    as 14-bit little-endian values — the top two bits of each uint16 are scaling hints, not size.
 *  - `VP8L` (lossless): one 5-byte block from 21 packing both dimensions as 14 bits each, minus 1.
 *  - `VP8X` (extended — animation, alpha, metadata): 3-byte little-endian width-1 and height-1.
 *
 * All three are handled because only the first is ours today. An article's `image:` may point at
 * any file under `public/media/`, and a WebP exported from anything but a canvas is routinely
 * VP8L or VP8X — measuring only the shape we happen to emit would drop the size tags from someone
 * else's perfectly good card, silently, which is the failure this function exists to prevent.
 */
function webpSize(file) {
  const bytes = readFileSync(file)
  if (bytes.toString('latin1', 0, 4) !== 'RIFF' || bytes.toString('latin1', 8, 12) !== 'WEBP')
    return null

  const chunk = bytes.toString('latin1', 12, 16)

  if (chunk === 'VP8 ') {
    if (bytes.toString('latin1', 23, 26) !== '\x9d\x01\x2a') return null
    return { width: bytes.readUInt16LE(26) & 0x3fff, height: bytes.readUInt16LE(28) & 0x3fff }
  }

  if (chunk === 'VP8L') {
    if (bytes[20] !== 0x2f) return null
    const packed = bytes.readUInt32LE(21)
    return { width: (packed & 0x3fff) + 1, height: ((packed >> 14) & 0x3fff) + 1 }
  }

  if (chunk === 'VP8X')
    return {
      width: bytes.readUIntLE(24, 3) + 1,
      height: bytes.readUIntLE(27, 3) + 1,
    }

  return null
}

function measureImage(rootRelative) {
  if (sizeCache.has(rootRelative)) return sizeCache.get(rootRelative)

  const read = rootRelative.toLowerCase().endsWith('.png')
    ? pngSize
    : /\.jpe?g$/i.test(rootRelative)
      ? jpegSize
      : rootRelative.toLowerCase().endsWith('.webp')
        ? webpSize
        : null

  let size = null
  if (read) {
    try {
      size = read(path.join(distDir, rootRelative.replace(/^\//, '')))
    } catch {
      size = null
    }
    if (!size) console.warn(`  ! could not measure ${rootRelative} — publishing no image size`)
  }

  sizeCache.set(rootRelative, size)
  return size
}

/**
 * `<link rel="modulepreload">` tags for the chunk a prerendered route will lazy-load, and for
 * everything that chunk imports.
 *
 * WHY THIS EXISTS. The tier-1 routes ship their body as HTML, so `src/main.tsx` refuses to call
 * `createRoot` until that route's `lazy()` chunk has resolved — mounting sooner would swap a
 * screen of readable text for a spinner. Correct, but on its own it is a serial waterfall: the
 * browser parses the entry, the entry runs, the entry asks for the route chunk, and only then
 * does the fetch start. These tags move that fetch into the same round trip as the entry's own,
 * so by the time `main.tsx` awaits it the response is usually already in the cache.
 *
 * THE TRANSITIVE WALK IS THE POINT. A route chunk is a leaf: `ArticlePage` pulls react-markdown
 * and the content library, `Landing` pulls its band components. Preloading only the named file
 * leaves the deeper requests to be discovered one level at a time, which is the same waterfall
 * one step further in. `seen` makes the walk terminate on the shared chunks two routes both
 * import.
 *
 * STYLESHEETS COME WITH IT. A manifest node lists its own `css` alongside its `imports`, and
 * Vite's `__vitePreload` helper injects those `<link rel="stylesheet">` tags — and awaits them —
 * only AFTER the chunk's JS has been fetched and run. Walking `imports` and ignoring `css` would
 * therefore leave a route chunk's own stylesheet a full round trip late, which is the same
 * waterfall this function exists to remove, on the routes it exists for. Today the app has one
 * Tailwind entry stylesheet so these arrays are usually empty; that is precisely why the omission
 * would not have been noticed when it stopped being true.
 *
 * `crossorigin` is REQUIRED ON THE SCRIPTS, not decorative: modules are always fetched in CORS
 * mode, and a preload whose mode doesn't match the later request is not reused — the browser
 * fetches the file twice and the hint costs more than it saves. It is equally REQUIRED TO BE
 * ABSENT FROM THE STYLES, for the same rule read the other way: `__vitePreload` sets no
 * `crossOrigin` on the stylesheet links it creates, so a `crossorigin` preload would not match
 * those either.
 *
 * WHAT THE SHELL ALREADY COVERS IS SKIPPED. `vite build` writes its own `<script type="module">`
 * for the entry, `<link rel="modulepreload">` for each of the entry's static chunks and
 * `<link rel="stylesheet">` for the entry CSS, and the route chunk's import list reaches most of
 * those — the entry itself among them, since the route component is imported FROM it. Re-declaring
 * them is not incorrect (the browser keys preloads by URL and drops the duplicate) but it puts a
 * stack of dead tags in every prerendered file and makes it hard to see, reading one, what this
 * step actually added.
 *
 * `base` IS PASSED IN rather than assumed to be `/`. It is what the shell's own tags are written
 * with, so it is what the dedup above has to match and what these hrefs have to be built from;
 * `main()` reads it off the resolved Vite config and rejects a non-absolute one.
 */
function preloadLinks(shell, manifest, chunkKey, base) {
  if (!manifest[chunkKey])
    throw new Error(
      `No manifest entry for \`${chunkKey}\`. It is registered as a prerendered route's chunk in ` +
        `src/routes.tsx, so either the file moved or it is no longer reached through a dynamic ` +
        `import (a static one is folded into the entry and gets no chunk of its own).`,
    )

  const scripts = []
  const styles = new Set()
  const seen = new Set()

  const walk = (key) => {
    if (seen.has(key)) return
    seen.add(key)
    const node = manifest[key]
    if (!node) return
    scripts.push(node.file)
    for (const css of node.css ?? []) styles.add(css)
    for (const next of node.imports ?? []) walk(next)
  }
  walk(chunkKey)

  const missing = (file) => !shell.includes(`"${base}${file}"`)

  return [
    ...scripts
      .filter(missing)
      .map((file) => `<link rel="modulepreload" crossorigin href="${base}${file}" />`),
    ...[...styles]
      .filter(missing)
      .map((file) => `<link rel="preload" as="style" href="${base}${file}" />`),
  ]
}

const escapeAttr = (value) =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/**
 * A JSON-LD block, safe to drop inside `<head>`.
 *
 * `<` is escaped to `\u003c` — legal JSON, identical to the parser, and the only thing standing
 * between a `<` in page copy and a `</script>` closing the block early.
 */
const jsonLdBlock = (data) =>
  `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`

/**
 * Compose one route's HTML from the built shell.
 *
 * Every replacement takes a FUNCTION rather than a string: `$&`, `$1` and friends are special in
 * a replacement string, and these values are page copy that can legitimately contain a `$`.
 */
function composePage(shell, meta, appHtml, origin, preloads = []) {
  const url = origin + meta.path
  const title = escapeAttr(meta.title)
  const description = escapeAttr(meta.description)
  const fallbackCard = ogImage(origin)

  // A per-route image is a different picture at a different size, so its dimensions are measured
  // off the file rather than inherited from the card above — see `measureImage`.
  const card = meta.image
    ? { url: origin + meta.image, ...measureImage(meta.image) }
    : { url: fallbackCard.url, width: fallbackCard.width, height: fallbackCard.height }

  const ogType = meta.ogType ?? 'website'

  // Canonical first, then the social tags. `index.html` carries none of these, so this is the
  // only place they exist — and they have to be per route or every page claims to be the
  // landing page.
  const head = [
    // FIRST IN THE BLOCK, deliberately. A preload is a scheduling hint and its whole value is
    // being read early — the preload scanner works down the document, so a tag placed after ~20
    // lines of Open Graph metadata and a few kB of JSON-LD starts its fetch that much later.
    // Nothing else here is time-sensitive: no crawler cares whether the canonical precedes the
    // share card.
    ...preloads,
    // INDEXING LIMITS, lifted rather than left at the default. None of the three changes whether
    // a page is indexed — `index, follow` is the default and is deliberately not restated here,
    // because the one page that must NOT be indexed is the SPA fallback, and that file is built
    // by `writeFallbackShell` from the pristine shell rather than through this function.
    //
    // `max-snippet:-1` removes the ~160-character cap on the text an engine may quote. That cap
    // is the binding constraint on being the cited passage in an AI Overview or an assistant
    // answer, which quote a paragraph rather than a meta description — and these pages are
    // written as answers, so the answer is what we want quoted.
    // `max-image-preview:large` is what permits the full-width hero as the result thumbnail
    // instead of a thumbnail-sized crop, in both ordinary results and Discover.
    // `max-video-preview:-1` costs nothing today and is correct the moment an article embeds a
    // clip (`videoObjectSchema` already handles that case).
    `<meta name="robots" content="max-snippet:-1, max-image-preview:large, max-video-preview:-1" />`,
    `<link rel="canonical" href="${url}" />`,
    `<meta property="og:type" content="${ogType}" />`,
    `<meta property="og:site_name" content="MotionBuff" />`,
    `<meta property="og:url" content="${url}" />`,
    `<meta property="og:title" content="${title}" />`,
    `<meta property="og:description" content="${description}" />`,
    `<meta property="og:image" content="${card.url}" />`,
    ...(card.width ? [`<meta property="og:image:width" content="${card.width}" />`] : []),
    ...(card.height ? [`<meta property="og:image:height" content="${card.height}" />`] : []),
    `<meta property="og:image:alt" content="${title}" />`,
    ...(ogType === 'article' && meta.publishedTime
      ? [`<meta property="article:published_time" content="${meta.publishedTime}" />`]
      : []),
    ...(ogType === 'article' && meta.modifiedTime
      ? [`<meta property="article:modified_time" content="${meta.modifiedTime}" />`]
      : []),
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${title}" />`,
    `<meta name="twitter:description" content="${description}" />`,
    `<meta name="twitter:image" content="${card.url}" />`,
    ...(meta.jsonLd ?? []).map(jsonLdBlock),
  ].join('\n    ')

  let html = shell

  // The shell's <title> and description describe the landing page; the legal routes need their
  // own. Both tags are authored across several lines in index.html, hence [\s\S].
  //
  // The PAGE'S OWN NAME, deliberately — an article's browser tab reads
  // `Resources | … | MotionBuff`, and that breadcrumbed form is written by the client on mount
  // rather than into this file, so it never reaches a search result. See `articleDocumentTitle`.
  html = html.replace(/<title>[\s\S]*?<\/title>/, () => `<title>${title}</title>`)
  html = html.replace(
    /<meta\s+name="description"[\s\S]*?\/?>/,
    () => `<meta name="description" content="${description}" />`,
  )
  html = html.replace(/<\/head>/, () => `  ${head}\n  </head>`)

  const rootDiv = /<div id="root">\s*<\/div>/
  if (!rootDiv.test(html)) {
    throw new Error(
      'Could not find an empty <div id="root"></div> in dist/index.html — did the build output change?',
    )
  }
  html = html.replace(rootDiv, () => `<div id="root">${appHtml}</div>`)

  return html
}

/**
 * React warns once per component that `useLayoutEffect` does nothing on the server, because it
 * would desync a hydrated tree. Nothing here hydrates — `main.tsx` uses `createRoot`, which
 * replaces the server markup outright — so the warning describes a failure mode this build
 * cannot have, and it fires for every measuring component on the page. Drop exactly that string
 * and let everything else through.
 */
function quietLayoutEffectWarning() {
  const error = console.error
  console.error = (...args) => {
    if (
      typeof args[0] === 'string' &&
      args[0].includes('useLayoutEffect does nothing on the server')
    )
      return
    error(...args)
  }
}

/**
 * The build shell — `dist/index.html` exactly as `vite build` wrote it, hashed asset tags and
 * an empty `<div id="root">` included.
 *
 * `/` is prerendered INTO that same file, so after one run the shell is gone and a second run
 * has nothing to work from. Rather than make the script single-use, the pristine copy is kept
 * next to the other build scratch in `node_modules/.tmp` (out of `dist`, which ships) and read
 * back when the file in place has already been rendered into. A fresh `vite build` restores an
 * empty root div and the cache is rewritten from it, so a stale cache can only outlive the
 * build it came from if someone deletes `dist` without rebuilding — which lands on the error
 * below rather than silently emitting the wrong asset hashes.
 */
async function loadShell() {
  const isPristine = (html) => /<div id="root">\s*<\/div>/.test(html)

  let built
  try {
    built = await readFile(shellPath, 'utf8')
  } catch {
    throw new Error(`No build output at ${shellPath}. Run \`vite build\` first.`)
  }

  if (isPristine(built)) {
    await mkdir(path.dirname(shellCachePath), { recursive: true })
    await writeFile(shellCachePath, built, 'utf8')
    return built
  }

  let cached
  try {
    cached = await readFile(shellCachePath, 'utf8')
  } catch {
    throw new Error(
      `${shellPath} has already been prerendered and no pristine shell is cached. Run \`vite build\` again before prerendering.`,
    )
  }
  if (!isPristine(cached)) throw new Error(`Cached shell at ${shellCachePath} is not pristine.`)
  return cached
}

/**
 * The asset prefix `vite build` wrote into the shell's own script and link tags.
 *
 * WHY THIS IS ASKED FOR AT ALL. The manifest stores bare `assets/…` filenames, so `preloadLinks`
 * has to join something to them, and the "already in the shell" test has to match what the shell
 * actually says. That used to be a hard-coded `/`, which quietly assumed the default: point `base`
 * at a CDN prefix and the dedup matched nothing (so every prerendered page grew a stack of
 * duplicate tags) AND every emitted href pointed at `/assets/…`, which no longer resolved. Green
 * build, 404ing hints.
 *
 * RESOLVED FOR THE `build` COMMAND, not read off the dev server this script also creates. That
 * server is right there and has a `config.base`, which is the trap: Vite's dev server does not
 * support a relative base and normalises one to `/` without complaint, so reading it there reports
 * `/` for a build that emitted `./assets/…` — the exact case the check below exists to catch, made
 * invisible by the convenient source.
 *
 * A RELATIVE BASE IS REJECTED rather than papered over. These pages are written at several
 * directory depths (`/index.html`, `/privacy/index.html`, `/resources/<slug>/index.html`), so one
 * relative asset URL cannot be correct in all of them. That was already true before this check
 * existed; it just failed silently.
 */
async function buildBase() {
  const { base } = await resolveConfig({ configFile: path.join(root, 'vite.config.ts'), root }, 'build')
  if (!base.startsWith('/'))
    throw new Error(
      `Vite \`base\` is ${JSON.stringify(base)}. Prerendered routes are written at several ` +
        `directory depths, so only a root-absolute base ("/", "/some-prefix/") can be correct for ` +
        `all of them — and the preload hints this script writes are built by joining it to a ` +
        `manifest filename. See \`preloadLinks\`.`,
    )
  return base
}

/**
 * The build manifest — `dist/.vite/manifest.json`, or the copy kept beside the pristine shell.
 *
 * SAME SHAPE AS `loadShell`, AND FOR THE SAME REASON. A successful run deletes `dist/.vite` (it is
 * a build artefact this script consumes, not something the site serves), which used to make the
 * script single-use: `pnpm prerender` a second time — the workflow the cached shell exists to
 * support, after editing a markdown file or `entry.tsx` — read a manifest the previous run had
 * removed and failed with "`build.manifest` must stay enabled in vite.config.ts", naming a setting
 * that was enabled and a cause that was this script's own cleanup.
 *
 * STALENESS TRACKS THE SHELL EXACTLY, which is what makes the cache safe. Both copies are written
 * by the same run from the same build, and a fresh `vite build` restores `dist/.vite` (taken here
 * in preference) along with a pristine `dist/index.html`. Deleting `dist` without rebuilding lands
 * on `loadShell`'s error before this is ever consulted, so a cached manifest can never be paired
 * with asset tags it disagrees with.
 */
async function loadManifest() {
  let built = null
  try {
    built = await readFile(manifestPath, 'utf8')
  } catch {
    built = null
  }

  // Parsed OUTSIDE the try above: a manifest that exists but is malformed is a real problem and
  // should say so, not fall through to a cached copy of a different build.
  if (built !== null) {
    await mkdir(path.dirname(manifestCachePath), { recursive: true })
    await writeFile(manifestCachePath, built, 'utf8')
    return JSON.parse(built)
  }

  let cached
  try {
    cached = await readFile(manifestCachePath, 'utf8')
  } catch {
    throw new Error(
      `No build manifest at ${path.relative(root, manifestPath).replace(/\\/g, '/')} and none ` +
        `cached at ${path.relative(root, manifestCachePath).replace(/\\/g, '/')}. Run ` +
        `\`vite build\` first — \`build.manifest\` must stay enabled in vite.config.ts, since the ` +
        `prerendered routes take their modulepreload hints from it. See \`preloadLinks\`.`,
    )
  }
  return JSON.parse(cached)
}

/**
 * Write `dist/shell.html` — the SPA catch-all's target.
 *
 * Before `/` was prerendered, `dist/index.html` was an empty shell and pointing every unmatched
 * path at it was free. It isn't any more: `index.html` is now the landing page, complete with
 * `<link rel="canonical" href="https://…/">`. Serving THAT as the fallback tells a crawler that
 * every URL which didn't match a static file — a mistyped path, a dead inbound link, anything we
 * add a route for and forget to register here — is the landing page under another name, and
 * paints the full marketing page (header, hero, pricing, footer) at anyone following a dead link
 * until the JS boots and redirects them.
 *
 * So the fallback keeps its own copy of the pristine shell: same asset tags, same empty root div,
 * no canonical, plus `robots: noindex` — correct for the soft-404s, which are all that lands here.
 */
async function writeFallbackShell(shell) {
  const html = shell.replace(
    /<\/head>/,
    () => `  <meta name="robots" content="noindex" />\n  </head>`,
  )
  await writeFile(fallbackShellPath, html, 'utf8')
  console.log(`wrote SPA fallback  → ${path.relative(root, fallbackShellPath).replace(/\\/g, '/')}`)
}

/**
 * Write `dist/sitemap.xml` from the route table.
 *
 * Generated rather than hand-kept because the content pages are a directory of markdown files:
 * the whole point of that format is that adding a page is adding a file, and a sitemap somebody
 * has to remember to edit takes that back. It covers every route, not just the content ones, so
 * the two can't disagree about `lastmod` either.
 *
 * Only routes in `ROUTES` appear, which is the correct filter: anything else takes the `noindex`
 * shell, and submitting a `noindex` URL in a sitemap is an error against the whole property.
 */
async function writeSitemap(routes, origin) {
  const urls = routes
    .map((meta) =>
      [
        '  <url>',
        `    <loc>${origin}${meta.path}</loc>`,
        `    <lastmod>${meta.lastmod}</lastmod>`,
        `    <priority>${meta.priority}</priority>`,
        '  </url>',
      ].join('\n'),
    )
    .join('\n')

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<!-- Generated by scripts/prerender.mjs from src/prerender/entry.tsx. Do not edit by hand. -->
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`
  await writeFile(sitemapPath, xml, 'utf8')
  console.log(`wrote sitemap       → dist/sitemap.xml  (${routes.length} urls)`)
}

/**
 * Regenerate the marked block in `dist/llms.txt`.
 *
 * `llms.txt` is the hand-written summary an answer engine reads instead of crawling the site, and
 * a content library it doesn't know about is a content library that can't be cited. Only routes
 * carrying an `llmsGroup` are listed — the landing page is already the file's whole subject and
 * the legal pages are not something we want a model summarising the product from.
 *
 * The markers live in `public/llms.txt`; missing them is a hard error rather than a silent skip,
 * because the failure mode is a file that looks fine and quietly lists nothing.
 *
 * BOTH CHECKS RUN BEFORE ANYTHING ELSE, and an empty list is the second of them. The marker test
 * used to sit below a `if (!listed.length) return`, so the one case that produces exactly the
 * described failure — no route carrying an `llmsGroup` — was the one case that skipped the guard
 * and shipped `public/llms.txt`'s empty marker block, build green.
 */
async function writeLlmsTxt(routes, origin) {
  const existing = await readFile(llmsPath, 'utf8')
  const markers = /<!-- content:start -->[\s\S]*?<!-- content:end -->/
  if (!markers.test(existing))
    throw new Error(
      'public/llms.txt is missing its <!-- content:start --> / <!-- content:end --> markers.',
    )

  const listed = routes.filter((meta) => meta.llmsGroup)
  if (!listed.length)
    throw new Error(
      'No route carries an `llmsGroup`, so dist/llms.txt would list no content at all. Either ' +
        'src/content/*/ has no markdown in it or `articlePage` in src/prerender/entry.tsx has ' +
        'stopped setting the group.',
    )

  const groups = new Map()
  for (const meta of listed) {
    if (!groups.has(meta.llmsGroup)) groups.set(meta.llmsGroup, [])
    groups.get(meta.llmsGroup).push(meta)
  }

  const block = [...groups]
    .map(([heading, metas]) =>
      [
        `## ${heading}`,
        '',
        ...metas.map((meta) => `- [${meta.title}](${origin}${meta.path}) — ${meta.description}`),
      ].join('\n'),
    )
    .join('\n\n')

  const next = existing.replace(
    markers,
    () => `<!-- content:start -->\n\n${block}\n\n<!-- content:end -->`,
  )
  await writeFile(llmsPath, next, 'utf8')
  console.log(`wrote llms.txt      → dist/llms.txt  (${listed.length} pages)`)
}

async function main() {
  quietLayoutEffectWarning()

  const shell = await loadShell()
  await writeFallbackShell(shell)

  // Both read before the render loop so a missing manifest or an unusable base fails here — with
  // the reason — rather than per route.
  const manifest = await loadManifest()
  const base = await buildBase()

  const server = await createServer({
    root,
    configFile: path.join(root, 'vite.config.ts'),
    // No HTTP listener and no SPA fallback middleware — `ssrLoadModule` is all we want.
    appType: 'custom',
    server: { middlewareMode: true },
    // Nothing is served to a browser, so the client dep pre-bundler has no work to do.
    // `ssrLoadModule` does not use the optimizer.
    optimizeDeps: { noDiscovery: true, include: [] },
    // react-router-dom v7 publishes both builds, and its `exports` map puts the CJS one behind
    // the `node` condition's `default`. Left alone, the SSR runner loads that and `StaticRouter`
    // fails to bind as a named export. Inlining the package AND naming `module-sync` — the
    // condition guarding its ESM entry — is what picks `dist/index.mjs` instead. Both halves are
    // needed: `noExternal` on its own still resolved to the CJS file.
    ssr: {
      noExternal: ['react-router-dom'],
      resolve: {
        conditions: ['module-sync', 'node', 'module', 'import', 'require', 'default'],
      },
    },
    logLevel: 'warn',
  })

  try {
    // ORIGIN comes from the module rather than from a constant here: `src/lib/content-routes.ts`
    // is the one definition, shared with `robots.txt`'s Sitemap line and with the absolute media
    // URLs inside the JSON-LD. Two copies of it would only ever be discovered wrong in production.
    const { ROUTES, ORIGIN, render } = await server.ssrLoadModule('/src/prerender/entry.tsx')

    for (const meta of ROUTES) {
      const appHtml = render(meta.path)
      const preloads = meta.chunk ? preloadLinks(shell, manifest, meta.chunk, base) : []
      const html = composePage(shell, meta, appHtml, ORIGIN, preloads)

      // `/` is the shell's own file; everything else becomes a directory index, which is what
      // Vercel serves for the extensionless URL. Static files are matched before `vercel.json`'s
      // SPA rewrite, so these win over the catch-all — the same reason /assets/*.js resolves today.
      const outPath =
        meta.path === '/'
          ? shellPath
          : path.join(distDir, meta.path.replace(/^\//, ''), 'index.html')

      await mkdir(path.dirname(outPath), { recursive: true })
      await writeFile(outPath, html, 'utf8')

      const rendered = (appHtml.match(/</g) ?? []).length
      const body = appHtml ? `${rendered} elements` : 'metadata only'
      console.log(
        `prerendered ${meta.path.padEnd(32)} → ${path
          .relative(root, outPath)
          .replace(/\\/g, '/')}  (${body}, ${(html.length / 1024).toFixed(1)} kB)`,
      )
    }

    await writeSitemap(ROUTES, ORIGIN)
    await writeLlmsTxt(ROUTES, ORIGIN)

    // The manifest has done its job. Dropping it keeps `dist` to what the site actually serves.
    // A second run is not left stranded by that: `loadManifest` cached a copy outside `dist` on
    // the way in, exactly as `loadShell` does with the pristine `index.html`. `force` because this
    // is cleanup — a run that already removed it must not fail on the second pass.
    await rm(path.dirname(manifestPath), { recursive: true, force: true })
  } finally {
    await server.close()
  }
}

main().catch((error) => {
  console.error('\nPrerender failed:\n', error)
  process.exit(1)
})
