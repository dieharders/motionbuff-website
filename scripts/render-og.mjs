#!/usr/bin/env node
/**
 * Render the share cards — the per-article ones in `scripts/og/`, plus the site-wide
 * `scripts/og-image.html` — to WebP.
 *
 *   node scripts/render-og.mjs                              # every card
 *   node scripts/render-og.mjs government-video-pitch-requirements   # just one
 *   node scripts/render-og.mjs og-image                     # just the site-wide card
 *
 * NOT PART OF THE BUILD. Each card is a fixed piece of art: it is rendered here, by hand, and the
 * result is committed next to the article's other media. Vercel has no browser to run this with, and
 * a card only changes when someone edits its HTML — or the hero it full-bleeds. A card is its
 * article's `hero.webp` with type over it (see `scripts/og/card.css`), so RE-RENDER THE CARD WHEN
 * YOU REPLACE A HERO; nothing downstream re-derives the card from the source image.
 *
 * WHY WEBP rather than the PNG Chrome screenshots, and what it costs: see `QUALITY` below. Chrome
 * is the encoder for both steps — `encode` explains how the second one gets its bytes back out.
 *
 * WHY 1200×630: it is the size every unfurler (Slack, iMessage, X, LinkedIn, Discord) crops a
 * large card to, and it is what `scripts/prerender.mjs` publishes as `og:image:width/height` for
 * the site-wide card. Authoring at exactly that size is what lets an article card be a drop-in
 * substitute for `public/og.webp`.
 *
 * WHERE EACH ONE LANDS is declared by the card itself, in `<meta name="og-output">`, so the
 * source file and its destination cannot drift apart in two places. The path must sit under
 * `public/media/` — that is where `articles.test.ts` requires an article's `image:` frontmatter to
 * point, and the test walks the frontmatter, so a card that never gets wired up is caught by the
 * unwired article rather than here.
 *
 * THE SITE-WIDE CARD IS RENDERED HERE TOO, though it lives a directory up because it shares
 * nothing with the article cards — no `card.css`, no hero, its own inline styles. It used to carry
 * a headless-Chrome one-liner in its own header instead, which had two problems this fixes: the
 * command hardcoded a macOS Chrome path in a repository developed on Windows (the same trap
 * `CHROME_CANDIDATES` below exists to avoid), and it could only produce the PNG Chrome screenshots
 * — so the moment that card wanted to ship compressed, the transcode below was the only machinery
 * that could do it and there was no way to reach it.
 */

import { execFileSync } from 'node:child_process'
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(fileURLToPath(new URL('..', import.meta.url)))
const cardsDir = path.join(root, 'scripts/og')
const publicDir = path.join(root, 'public')
const tmpDir = path.join(root, 'node_modules/.tmp/og')

/**
 * Where Chrome lives, per platform, with `CHROME_PATH` overriding all of it.
 *
 * A single hard-coded macOS path is the reason a script like this stops working on somebody else's
 * machine — and this repository is developed on Windows, so that default was wrong for the person
 * most likely to run it. Each platform lists its candidates in order and the first one present
 * wins; the override still exists for a Chromium build, a CI image, or anywhere the guesses miss.
 */
const CHROME_CANDIDATES = {
  darwin: [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
  ],
  win32: [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    path.join(
      process.env.LOCALAPPDATA ?? '',
      'Google\\Chrome\\Application\\chrome.exe',
    ),
  ],
  linux: ['/usr/bin/google-chrome', '/usr/bin/chromium-browser', '/usr/bin/chromium'],
}

const CHROME =
  process.env.CHROME_PATH ??
  (CHROME_CANDIDATES[process.platform] ?? []).find((candidate) => candidate && existsSync(candidate))

const WIDTH = 1200
const HEIGHT = 630

/**
 * WHY THE CARDS SHIP AS WEBP, AND THE ONE PLATFORM IT COSTS.
 *
 * Chrome's `--screenshot` only writes PNG, and a card is now a PHOTOGRAPH — the article's hero,
 * full-bleed — rather than the flat vector diagram it used to be. PNG is lossless and has no way
 * to describe a photograph compactly: the same 1200×630 card that was 120-165 KB as a diagram is
 * 560-595 KB as a hero, and Facebook's scraper — which is the one WhatsApp previews come from —
 * drops the image entirely above roughly 600 KB. Every card was within about 1% of that, so the
 * next hero with more texture in it would have shipped a card that simply does not unfurl.
 *
 * WebP is roughly half the JPEG this used to emit, measured on these exact five cards: 76-87 KB
 * became 31-40 KB, and the flat site-wide card 50 KB became 31 KB.
 *
 * THE COST IS LINKEDIN, and it is worth stating plainly because the failure is invisible from
 * here. LinkedIn's crawler does not reliably fetch a `.webp` og:image: it skips the image and
 * renders a card with a blank slot where the picture should be, while the file exists, the tags
 * validate and the test suite passes. WhatsApp is partial on older clients. Facebook, X, Slack,
 * Discord and iMessage are all fine. This was chosen deliberately with that tradeoff understood —
 * IF LINKEDIN PREVIEWS EVER MATTER MORE THAN THE BYTES, the way back is to change the extension
 * in each card's `og-output` and in `ogImage` in `scripts/prerender.mjs` to `.jpg`; the encoder
 * below already handles both, so nothing else has to move.
 *
 * The quality is a judgement call: 0.85 through WebP holds the gradient behind the type free of
 * visible banding — which is where lossy encoding shows first on this design — for about 5 KB a
 * card over 0.8. A card can name its own in `<meta name="og-quality">` when its picture is a
 * different problem; none needs to today.
 */
const QUALITY = 0.85
const MAX_BYTES = 600 * 1024

/** The encoder Chrome is asked for, keyed off the extension the card declares. Adding a format is
 *  a line here; `encode` verifies Chrome actually produced what was asked for. */
const ENCODERS = new Map([
  ['.webp', 'image/webp'],
  ['.jpg', 'image/jpeg'],
])

const OUTPUT_META = /<meta\s+name="og-output"\s+content="([^"]+)"/i
const QUALITY_META = /<meta\s+name="og-quality"\s+content="([^"]+)"/i
const LOCAL_SRC = /\ssrc="(?!\w+:)([^"]+)"/g
const DATA_URL = /data:(image\/[a-z]+);base64,([A-Za-z0-9+/=]+)/

/**
 * Re-encode a rendered PNG into `mime`, using the Chrome we already require as the codec.
 *
 * There is no image library in this repository and this script is not part of the build, so adding
 * a native one (sharp and friends ship platform binaries) to every `pnpm install` — including
 * Vercel's, which never runs this — to serve a script a human invokes by hand is the wrong trade.
 * Chrome is ALREADY a hard requirement here, and it encodes both formats: draw the PNG into a
 * canvas and read `toDataURL(mime, q)` back out.
 *
 * Getting the bytes out of a headless Chrome without a DevTools connection is the awkward part.
 * `--dump-dom` prints the serialized DOM to stdout, so the page parks the data URL in a `<div>` and
 * this reads it off stdout. Two details are load-bearing and both were failures first:
 *
 *  - `--allow-file-access-from-files`. A `file://` image is cross-origin to a `file://` page, so
 *    without it the canvas is tainted and `toDataURL` throws SecurityError rather than returning
 *    anything.
 *  - `--virtual-time-budget`. `--dump-dom` serializes at the load event, BEFORE a `load` listener
 *    added by the page runs; the budget lets virtual time advance past it so the div is populated.
 *    Without it the dump comes back with an empty `<div id="out">` and no error anywhere.
 *
 * The `<img>` is in the markup rather than constructed in script on purpose — the document's load
 * event waits for images in the document, and would not wait for a detached one.
 *
 * THE RETURNED TYPE IS CHECKED, not assumed. `toDataURL` does not fail on a codec it lacks — it
 * silently falls back to PNG — so a Chrome without a WebP encoder would hand back lossless bytes
 * that then get written under a `.webp` name: a card four times the intended size that still looks
 * perfect locally, and whose only symptom is the unfurl ceiling.
 */
function encode(pngPath, mime, quality) {
  const page = path.join(path.dirname(pngPath), `${path.basename(pngPath, '.png')}.transcode.html`)

  writeFileSync(
    page,
    `<!doctype html><meta charset="utf-8" />` +
      `<img id="src" src="${path.basename(pngPath)}" />` +
      `<div id="out"></div>` +
      `<script>window.addEventListener('load', () => {` +
      `const img = document.getElementById('src')` +
      `, canvas = document.createElement('canvas')\n` +
      `canvas.width = img.naturalWidth\ncanvas.height = img.naturalHeight\n` +
      `canvas.getContext('2d').drawImage(img, 0, 0)\n` +
      `document.getElementById('out').textContent = canvas.toDataURL('${mime}', ${quality})` +
      `})</script>`,
  )

  const dom = execFileSync(
    CHROME,
    [
      '--headless',
      '--disable-gpu',
      '--allow-file-access-from-files',
      '--virtual-time-budget=10000',
      '--dump-dom',
      page,
    ],
    // A 1200×630 card is well under 100 KB, so ~130 KB of base64 — comfortably past the 1 MB
    // default only if a card ever went badly wrong, but the ceiling below is the check for that,
    // not a truncated buffer throwing here.
    { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] },
  )

  const [, type, encoded] = DATA_URL.exec(dom) ?? []
  if (!encoded) throw new Error('Chrome produced no image data URL')
  if (type !== mime) throw new Error(`Chrome has no ${mime} encoder — it returned ${type}`)
  return Buffer.from(encoded, 'base64')
}

const selected = process.argv.slice(2).map((arg) => arg.replace(/\.html$/, ''))

// Name → source file. The article cards are whatever is in `scripts/og/`; the site-wide card is
// named explicitly because it sits a directory up (see the header).
const sources = new Map(
  readdirSync(cardsDir)
    .filter((file) => file.endsWith('.html'))
    .map((file) => [file.replace(/\.html$/, ''), path.join(cardsDir, file)]),
)
sources.set('og-image', path.join(root, 'scripts/og-image.html'))

const available = [...sources.keys()].sort()

if (!available.length) {
  console.error('No cards in scripts/og/')
  process.exit(1)
}

// EVERY named slug has to match, not just one of them. Filtering and then checking `cards.length`
// only caught the all-miss case: `render-og.mjs good-slug typo-slug` rendered the one that matched,
// exited 0, and left the author believing both cards were regenerated — shipping a stale share card
// for the article they had just edited.
const missing = selected.filter((name) => !available.includes(name))
if (missing.length) {
  console.error(
    `No card in scripts/og/ for ${missing.join(', ')}\n` + `Available: ${available.join(', ')}`,
  )
  process.exit(1)
}

const cards = available.filter((name) => !selected.length || selected.includes(name))

if (!CHROME || !existsSync(CHROME)) {
  console.error(
    (CHROME
      ? `Chrome is not at ${CHROME}.`
      : `Could not find Chrome in the usual places for ${process.platform}.`) +
      `\nSet CHROME_PATH to the binary, e.g.\n` +
      `  CHROME_PATH="C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe" node scripts/render-og.mjs`,
  )
  process.exit(1)
}

for (const card of cards) {
  const source = sources.get(card)
  // Relative to the CARD's own directory, not to `scripts/og/` — the site-wide card lives a level
  // up, so its `../public/…` and an article card's `../../public/…` name the same directory.
  const sourceDir = path.dirname(source)
  const html = readFileSync(source, 'utf8')

  // COMMENTS COME OUT BEFORE ANYTHING IS READ OUT OF THE MARKUP. These regexes do not know what a
  // comment is, and every card here opens with a long one — so a header that so much as mentions
  // `<meta name="og-quality" …>` while explaining the tag sets it. That is not hypothetical: a
  // sentence describing the escape hatch silently re-encoded this card at the quality it used as
  // its example, and the only visible sign was a number in the log line.
  const markup = html.replace(/<!--[\s\S]*?-->/g, '')

  const declared = OUTPUT_META.exec(markup)?.[1]
  const quality = Number(QUALITY_META.exec(markup)?.[1] ?? QUALITY)

  if (!Number.isFinite(quality) || quality <= 0 || quality > 1) {
    console.error(`${card} declares og-quality "${QUALITY_META.exec(markup)?.[1]}"; want 0 < q <= 1`)
    process.exit(1)
  }

  // A missing hero does not fail: Chrome draws nothing where the image was, and the card ships as
  // a dark rectangle with a headline on it — a silent regression of exactly the thing this script
  // exists to produce. Checking the paths up front is what turns a renamed or moved hero into a
  // sentence here instead of a wrong PNG in the repository.
  for (const [, src] of markup.matchAll(LOCAL_SRC)) {
    if (!existsSync(path.resolve(sourceDir, src))) {
      console.error(`${card} references ${src}, which does not exist`)
      process.exit(1)
    }
  }

  if (!declared) {
    console.error(`${card} declares no <meta name="og-output" content="media/…/og.webp" />`)
    process.exit(1)
  }

  // THE NAME PICKS THE ENCODER, so the two can never disagree. A card declaring an extension with
  // no encoder behind it used to get whatever the script happened to emit, under a name that lied
  // about the format — which browsers sniff past and unfurlers largely do too, so it would work
  // everywhere except the one place it didn't, and only some of the time.
  const mime = ENCODERS.get(path.extname(declared).toLowerCase())
  if (!mime) {
    console.error(
      `${card} writes to ${declared}; cards are ${[...ENCODERS.keys()].join(' or ')}, ` +
        `so the name must end in one of those`,
    )
    process.exit(1)
  }

  const output = path.join(publicDir, declared)
  // A `..` in the meta would write anywhere on disk. The card files are ours, so this is a
  // typo guard rather than a security boundary — but it is one line.
  //
  // `public/` rather than `public/media/`: the site-wide card is `public/og.webp`, at the root,
  // because that is the URL `scripts/prerender.mjs` publishes as the default `og:image`. An
  // article's card still belongs under `public/media/` — `articles.test.ts` requires its `image:`
  // frontmatter to point there — but that is the article's constraint, enforced by that test on
  // the frontmatter, and restating it here would just have locked the site card out.
  if (output !== publicDir && !output.startsWith(publicDir + path.sep)) {
    console.error(`${card} writes to ${declared}, which is outside public/`)
    process.exit(1)
  }

  mkdirSync(path.dirname(output), { recursive: true })
  mkdirSync(tmpDir, { recursive: true })

  // The PNG is a staging file, not the deliverable — `--screenshot` writes nothing else, and what
  // gets committed is what `encode` makes from it. It lives under `node_modules/.tmp/`, next to
  // the manifest cache `prerender.mjs` keeps there, so a half-megabyte intermediate can never be
  // picked up by `git add`.
  const staged = path.join(tmpDir, `${card}.png`)

  try {
    execFileSync(
      CHROME,
      [
        '--headless',
        '--disable-gpu',
        '--hide-scrollbars',
        `--window-size=${WIDTH},${HEIGHT}`,
        `--screenshot=${staged}`,
        source,
      ],
      // Chrome writes progress and an allocator warning to stderr on every run; the file landing on
      // disk is the real result, and it is checked below.
      { stdio: 'ignore' },
    )
  } catch (error) {
    // Every other failure in this file prints a sentence and exits 1. A non-zero Chrome — a bad
    // profile lock, a sandbox refusal, a binary that isn't Chrome — was the one that threw a raw
    // ExecFileSyncError stack instead, which reads as a crash in the script rather than as the
    // tool it shells out to declining.
    console.error(`Chrome failed rendering ${card}: ${error.message}`)
    process.exit(1)
  }

  if (!existsSync(staged)) {
    console.error(`Chrome wrote nothing for ${card}`)
    process.exit(1)
  }

  let bytes
  try {
    bytes = encode(staged, mime, quality)
  } catch (error) {
    console.error(`Could not encode ${card} as ${mime}: ${error.message}`)
    process.exit(1)
  } finally {
    rmSync(tmpDir, { recursive: true, force: true })
  }

  writeFileSync(output, bytes)

  // The size is a HARD limit, not a statistic. Facebook's scraper — the one WhatsApp previews come
  // from — drops the image above roughly 600 KB and shows a card with no picture on it, which
  // nothing downstream can detect: the file exists, the tags are right, the test suite passes, and
  // the unfurl is simply blank. Printing the KB and leaving it to whoever reads the log is how the
  // previous cards got to within 1% of the ceiling unnoticed.
  if (bytes.length > MAX_BYTES) {
    console.error(
      `${card} is ${Math.round(bytes.length / 1024)} KB, over the ~${MAX_BYTES / 1024} KB an ` +
        `unfurler will fetch. Lower QUALITY in this script, or simplify the hero.`,
    )
    process.exit(1)
  }

  const kb = Math.round(bytes.length / 1024)
  console.log(`${card}.html → public/${declared}  (${WIDTH}×${HEIGHT}, q${quality}, ${kb} KB)`)
}
