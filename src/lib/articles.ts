import { SEGMENTS } from './content-routes'

/**
 * The content library: every markdown file one level under `src/content/`, parsed.
 *
 * The FOLDER IS THE SECTION — `src/content/resources/foo.md` is `/resources/foo`. The glob is one
 * level deep on purpose, which is also what keeps `src/content/privacy.md` and `terms.md` out of
 * it: they are legal pages with their own route, not articles.
 *
 * IMPORT THIS ONLY FROM THE LAZY ARTICLE COMPONENTS AND FROM THE PRERENDERER. The glob below is
 * eager, so every article's full text lands in whichever chunk imports this module. That is
 * exactly what we want for `ArticlePage`/`ArticleView` — they're behind `lazy()`, so the library
 * ships in their chunk and never touches the landing page — and exactly what we don't want
 * anywhere in the main bundle. Anything that just needs to know what a content URL looks like
 * imports `content-routes.ts` instead — INCLUDING `nav-menus.ts`, which is the site's index and
 * is reached from the header on every page.
 *
 * (`LegalPage` follows the same rule for the two policy documents, and for a while did not: the
 * `?raw` imports sat at the top of `App.tsx`, so the policy text shipped in the main bundle even
 * though the renderer didn't. Ten kB on every page for two routes almost nobody opens.)
 *
 * WHY A HAND-ROLLED FRONTMATTER PARSER rather than `gray-matter`: the format is deliberately a
 * flat subset of YAML — `key: value` and `key: [a, b, c]`, nothing nested, nothing multi-line —
 * which is thirty lines to parse and a dependency (plus `js-yaml`) to avoid. The FAQ, the one
 * thing that genuinely wants nesting, lives in the BODY instead (see `faqFor`), which keeps the
 * format flat and has the better property anyway: the questions are visible on the page, which is
 * what `FAQPage` structured data is required to describe.
 */

export interface Article {
  /** Filename without the extension. Also the last URL segment. Unique WITHIN a section, not
   *  across the library — see `getArticle`. */
  slug: string
  /** The containing folder, which is one of `SECTIONS`' segments. */
  section: string
  /** Route path, e.g. `/resources/ai-presentation-mp4-export`. */
  path: string
  title: string
  description: string
  /** Short category word above the headline, e.g. "Format". */
  kicker?: string
  /** ISO date, `YYYY-MM-DD`. */
  published: string
  /** ISO date. Falls back to `published` wherever a "last modified" is needed. */
  updated?: string
  author: string
  tags: string[]
  /** Root-relative image path. Overrides the site-wide `/og.webp` share card for this page. */
  image?: string
  /** Root-relative path to the LEAD IMAGE — the picture at the top of the page, above the prose.
   *
   *  A DIFFERENT FILE FROM `image`, and deliberately so: `image` is the 1200×630 share card, which
   *  carries the wordmark, the headline and the article's numbers because it has to stand alone in
   *  a feed. This is the artwork by itself, which is what belongs on a page that already has a
   *  headline. The card is built AROUND this file (see `scripts/og/`), so the two agree.
   *
   *  Carries its dimensions as `?w=&h=`, the same convention every body image uses — see
   *  `dimensions` in `ArticleBody.tsx`, which parses both. */
  hero?: string
  /** Alt text for `hero`. Required whenever `hero` is set; `articles.test.ts` enforces it, because
   *  frontmatter has no `![alt](…)` slot to make it unforgettable the way the body syntax does. */
  heroAlt?: string
  /** Root-relative video path. Its presence is what emits `VideoObject` structured data. */
  video?: string
  /** ISO 8601 duration for `video`, e.g. `PT45S`. */
  videoDuration?: string
  /** The first paragraph, rendered as the lede. Removed from `body` so it isn't rendered twice. */
  standfirst: string
  /** Everything after the standfirst, as markdown. */
  body: string
}

/** One markdown image reference, as written. Videos come through here too — the renderer tells
 *  them apart by extension, so the syntax an author types is the same for both. */
export interface MediaRef {
  /** The src exactly as authored, query string included. */
  src: string
  /** The path that has to exist in `public/`: the src with any `?w=&h=` stripped — or, for a
   *  YouTube embed, its local thumbnail (`youtubeThumbnail`), which is the one file on this site
   *  such an embed depends on. That is what lets the media-exists test cover embeds unchanged. */
  file: string
  alt: string
  /** The markdown title attribute, rendered as a visible caption. */
  caption?: string
}

const REQUIRED = ['title', 'description', 'published', 'author'] as const

const files = import.meta.glob('../content/*/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>

const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---[^\S\r\n]*\r?\n?/

/** Markdown image: `![alt](src "caption")`. The src is matched as non-whitespace so a caption is
 *  never swallowed into it, and the caption group is optional.
 *
 *  EITHER QUOTE STYLE. Markdown accepts `"…"` and `'…'` for a title and react-markdown renders
 *  both, so a parser that only knew double quotes was STRICTER THAN THE RENDERER — and it failed
 *  by returning no match at all rather than by dropping the caption, which took the whole image
 *  out of `mediaRefs`. That is silent in a way that matters: `mediaRefs` is what the media-exists
 *  and well-formed-SVG tests iterate, so a single-quoted figure was an unchecked figure. The
 *  backreference is what keeps the quotes paired rather than accepting `"…'`. */
const IMAGE = /!\[([^\]]*)\]\(\s*(\S+?)(?:\s+(["'])([^\n]*?)\3)?\s*\)/g

const unquote = (value: string) => {
  const quoted =
    value.length >= 2 &&
    ((value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'")))
  return quoted ? value.slice(1, -1) : value
}

/** `[a, b, c]` is a list; anything else is a string. Note there is no support for a trailing `#`
 *  comment — a description or a title can legitimately contain one, and guessing which is which
 *  is worse than not offering the feature. A `#` at the START of a line is a comment. */
const parseValue = (value: string): string | string[] =>
  value.startsWith('[') && value.endsWith(']')
    ? value
        .slice(1, -1)
        .split(',')
        .map((item) => unquote(item.trim()))
        .filter(Boolean)
    : unquote(value)

function parseFrontmatter(raw: string): { data: Record<string, string | string[]>; body: string } {
  const match = FRONTMATTER.exec(raw)
  if (!match) return { data: {}, body: raw }

  const data: Record<string, string | string[]> = {}
  for (const line of match[1].split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const colon = trimmed.indexOf(':')
    if (colon === -1) continue
    const key = trimmed.slice(0, colon).trim()
    const value = trimmed.slice(colon + 1).trim()
    if (key && value) data[key] = parseValue(value)
  }
  return { data, body: raw.slice(match[0].length) }
}

/**
 * A first block that is not a paragraph, by its opening line.
 *
 * In order: a heading, an image, a table row, a blockquote, a fence, a bullet or numbered list
 * item, and a thematic break. The list has to be exhaustive rather than close enough, because
 * `splitStandfirst` REMOVES what it takes: lifting any of these into the lede deletes the real
 * element from the page, and `InlineMarkdown` — which is what the standfirst renders through —
 * unwraps the paragraph, so a block construct arriving there would have nowhere legal to go. A
 * leading `- First point` shipping as a literal hyphen is the shape that motivated spelling the
 * rest of them out.
 *
 * EXPORTED FOR `articles.test.ts`, which asserts every published standfirst against it. The test
 * kept a hand-copied second edition of this pattern, and the copy had already drifted (`\s` where
 * this has `[^\S\r\n]`), so the parser and the guard could disagree about the same file with
 * nothing to flag it. Inline markdown is deliberately absent from both: the lede renders through
 * the real renderer now, so a `code` span or a link in the opening paragraph is legitimate.
 */
export const NOT_A_PARAGRAPH =
  /^(?:#|!\[|\||>|```|~~~|(?:[-*+]|\d+[.)])[^\S\r\n]|(?:-{3,}|\*{3,}|_{3,})[^\S\r\n]*$)/

/**
 * Split the opening paragraph off the body.
 *
 * It becomes the standfirst — set larger, above the first rule — so it has to be REMOVED from the
 * body or it renders twice. A body that opens on any block construct has no standfirst and is
 * left whole; that's a legitimate shape, not an error.
 */
function splitStandfirst(body: string): { standfirst: string; rest: string } {
  const trimmed = body.replace(/^\s+/, '')
  const blank = trimmed.search(/\r?\n[^\S\r\n]*\r?\n/)
  const first = (blank === -1 ? trimmed : trimmed.slice(0, blank)).trim()

  // The FIRST LINE decides, not the whole block: a list or a table is several lines before the
  // blank one, and only its opening line carries the marker.
  if (!first || NOT_A_PARAGRAPH.test(first.split(/\r?\n/, 1)[0]))
    return { standfirst: '', rest: trimmed }

  return { standfirst: first, rest: blank === -1 ? '' : trimmed.slice(blank).replace(/^\s+/, '') }
}

const str = (value: string | string[] | undefined): string | undefined =>
  typeof value === 'string' ? value : undefined

const list = (value: string | string[] | undefined): string[] =>
  Array.isArray(value) ? value : typeof value === 'string' && value ? [value] : []

/** `../content/resources/foo.md` → `{ section: 'resources', slug: 'foo' }`. The glob pattern
 *  guarantees the shape, so a miss here means the pattern changed. */
const FILE_PATH = /\/content\/([^/]+)\/([^/]+)\.md$/

function toArticle(filePath: string, raw: string): Article {
  const parts = FILE_PATH.exec(filePath)
  if (!parts) throw new Error(`Cannot read a section and slug out of ${filePath}`)
  const [, section, slug] = parts

  // A file dropped in a folder no section names would be parsed, listed and prerendered under a
  // URL `vercel.json` has no rewrite for — a page that works in dev and 404s in production. Fail
  // at module load instead, next to the missing-frontmatter check, which has the same character.
  if (!SEGMENTS.includes(section))
    throw new Error(
      `src/content/${section}/${slug}.md is in no known section — add \`${section}\` to SECTIONS ` +
        `in src/lib/content-routes.ts (and a rewrite in vercel.json), or move the file.`,
    )

  const { data, body } = parseFrontmatter(raw)

  for (const key of REQUIRED) {
    if (!str(data[key]))
      throw new Error(`src/content/${section}/${slug}.md is missing frontmatter \`${key}\``)
  }

  const { standfirst, rest } = splitStandfirst(body)

  return {
    slug,
    section,
    path: `/${section}/${slug}`,
    title: str(data.title)!,
    description: str(data.description)!,
    kicker: str(data.kicker),
    published: str(data.published)!,
    updated: str(data.updated),
    author: str(data.author)!,
    tags: list(data.tags),
    image: str(data.image),
    hero: str(data.hero),
    heroAlt: str(data.heroAlt),
    video: str(data.video),
    videoDuration: str(data.videoDuration),
    standfirst,
    body: rest,
  }
}

/** Newest first. `published` is `YYYY-MM-DD`, which sorts lexically, so no Date parsing is
 *  needed — and the test proves the format rather than trusting it. */
export const ARTICLES: Article[] = Object.entries(files)
  .map(([filePath, raw]) => toArticle(filePath, raw))
  .sort((a, b) => b.published.localeCompare(a.published))

/** Section AND slug: a slug is only unique inside its folder, so `/platform/pricing` and
 *  `/solutions/pricing` are two different pages and looking one up by slug alone would return
 *  whichever sorted first. */
export const getArticle = (section: string, slug: string): Article | undefined =>
  ARTICLES.find((article) => article.section === section && article.slug === slug)

/** A thematic break on a line of its own. Not decoration to be stripped so much as punctuation to
 *  be dropped: it carries no words, and `faqFor` slices an answer from one `###` to the next, so
 *  the `---` that closes a section before `## Sources` lands INSIDE the final answer. Anchored
 *  per line, so a table's `| --- |` separator (which has pipes before it) is untouched. */
const THEMATIC_BREAK = /^[^\S\r\n]*(?:-{3,}|\*{3,}|_{3,})[^\S\r\n]*$/gm

/** The leading marker of a heading, blockquote or list item, which is syntax rather than text. */
const BLOCK_MARKER = /^[^\S\r\n]*(?:#{1,6}[^\S\r\n]+|>[^\S\r\n]*|(?:[-*+]|\d+[.)])[^\S\r\n]+)/gm

/** Markdown stripped back to the plain sentence underneath, for structured data. Links keep their
 *  text and lose their target; emphasis, code ticks and inline images go; block markup goes;
 *  whitespace collapses. `acceptedAnswer.text` accepts a little HTML, but a clean sentence is what
 *  gets read aloud — and Google rejects a `FAQPage` whose answer does not match the visible one,
 *  which raw `---` or `##` surviving into it is precisely a case of.
 *
 *  ORDER MATTERS: the block passes run before `[*_\`]` is stripped, or `***` has already become
 *  the empty string and a `* item` bullet is indistinguishable from emphasis. */
const plainText = (markdown: string): string =>
  markdown
    .replace(IMAGE, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(THEMATIC_BREAK, '')
    .replace(BLOCK_MARKER, '')
    .replace(/[*_`]/g, '')
    .replace(/\s+/g, ' ')
    .trim()

/**
 * The `## FAQ` section, as question/answer pairs.
 *
 * Parsed out of the body rather than declared in frontmatter, which is what keeps the frontmatter
 * flat AND satisfies Google's rule that `FAQPage` markup describe content actually visible on the
 * page. Everything from the `## FAQ` heading to the next `##` is the section; each `###` inside it
 * is a question and the prose under it is the answer.
 */
export function faqFor(article: Article): { q: string; a: string }[] {
  const heading = /^##[^\S\r\n]+FAQ[^\S\r\n]*$/m.exec(article.body)
  if (!heading) return []

  const after = article.body.slice(heading.index + heading[0].length)
  const nextSection = /^##[^\S\r\n]+/m.exec(after)
  const block = nextSection ? after.slice(0, nextSection.index) : after

  const heads: { q: string; from: number; to: number }[] = []
  const question = /^###[^\S\r\n]+(.+?)[^\S\r\n]*$/gm
  let match: RegExpExecArray | null
  while ((match = question.exec(block)) !== null)
    heads.push({ q: match[1], from: match.index, to: match.index + match[0].length })

  return heads
    .map((head, i) => ({
      q: head.q,
      a: plainText(block.slice(head.to, i + 1 < heads.length ? heads[i + 1].from : block.length)),
    }))
    .filter((pair) => pair.a)
}

/** Every image/video the body references. The test in `articles.test.ts` uses this to prove the
 *  files exist, that each carries alt text, and that stills declare their dimensions. */
export function mediaRefs(article: Article): MediaRef[] {
  const refs: MediaRef[] = []
  const source = `${article.standfirst}\n\n${article.body}`
  let match: RegExpExecArray | null
  IMAGE.lastIndex = 0
  while ((match = IMAGE.exec(source)) !== null) {
    // Group 3 is the opening quote character, kept only so the closing one can back-reference it.
    const [, alt, src, , caption] = match
    const youtube = youtubeId(src)
    refs.push({
      src,
      file: youtube ? youtubeThumbnail(youtube) : src.replace(/\?.*$/, ''),
      alt,
      caption,
    })
  }
  return refs
}

/** `.mp4`/`.webm` render as a video; a YouTube link renders as an embed (see `youtubeId`);
 *  everything else renders as a figure. One markdown syntax, three elements — shared by the
 *  renderer and by the test, so they cannot disagree. */
export const isVideo = (src: string): boolean => /\.(mp4|webm)(\?|$)/i.test(src)

/**
 * The video id out of a YouTube link, in any of the shapes YouTube hands out — `youtu.be/ID`
 * (what the Share button copies), `youtube.com/watch?v=ID`, `/embed/ID`, `/shorts/ID`, `/live/ID`,
 * and the `youtube-nocookie.com` host. Undefined for anything else, which is what makes it the
 * embed test as well as the parser.
 *
 * WRITTEN AS AN IMAGE, `![title](https://youtu.be/ID 'caption')`, for the reason the clips are:
 * one authoring syntax, with the src deciding the element. The alt is the video's NAME (the
 * player's accessible name and the structured data's `name`); the caption is shown under it.
 *
 * Ids are exactly eleven of `[A-Za-z0-9_-]`. The lookahead stops a longer run being read as one,
 * so a mistyped id fails the thumbnail test rather than embedding a different video.
 */
const YOUTUBE =
  /^https?:\/\/(?:www\.|m\.)?(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#]*?&)?v=|embed\/|shorts\/|live\/))([\w-]{11})(?![\w-])/i

export const youtubeId = (src: string): string | undefined => YOUTUBE.exec(src)?.[1]

/**
 * Where an embed's thumbnail lives: a copy on THIS site, by id, never `i.ytimg.com`.
 *
 * Self-hosted on purpose. The thumbnail is all a reader loads until they press play, so serving it
 * from here means an article with a video in it makes no request to Google on page load — no
 * third-party connection on the critical path, nothing for a consent banner to be about. It also
 * means the media test can prove it exists. Save YouTube's `maxresdefault.jpg` as WebP at this
 * path when adding a video; the frame is 16:9, so it needs no `?w=&h=`.
 */
export const youtubeThumbnail = (id: string): string => `/media/youtube/${id}.webp`

/** One YouTube embed, as `VideoObject` structured data needs it. */
export interface YouTubeEmbed {
  id: string
  /** The markdown alt — the video's name. */
  title: string
  caption?: string
  /** `?uploaded=YYYY-MM-DD` on the link: the day it went up on YouTube. */
  uploaded?: string
  /** `?duration=PT4M3S` on the link: ISO 8601, as the frontmatter `videoDuration` is. */
  duration?: string
}

/**
 * Every YouTube embed in an article.
 *
 * The upload date and length ride on the link as query parameters, the same way a still carries
 * its `?w=&h=`: markdown has no other slot for them, and they belong to the one embed rather than
 * to the page. Both are optional — the structured data falls back to the article's own date — but
 * the real values are worth the few characters, because the fallback states something untrue.
 */
export function youtubeEmbeds(article: Article): YouTubeEmbed[] {
  return mediaRefs(article).flatMap((ref) => {
    const id = youtubeId(ref.src)
    if (!id) return []
    const query = ref.src.indexOf('?')
    const params = new URLSearchParams(query === -1 ? '' : ref.src.slice(query + 1))
    return [
      {
        id,
        title: ref.alt,
        caption: ref.caption,
        uploaded: params.get('uploaded') ?? undefined,
        duration: params.get('duration') ?? undefined,
      },
    ]
  })
}

/**
 * `?w=1600&h=900` off the end of an image src.
 *
 * Required by the format (and enforced in `articles.test.ts`) because `width`/`height` on the
 * element is what reserves the space before the file arrives — the cheapest possible fix for the
 * layout shift that otherwise pushes whatever follows the image down the page mid-read.
 *
 * HERE RATHER THAN IN THE RENDERER, alongside `mediaRefs` and `isVideo`: this parses the media-ref
 * convention that this module defines and documents, and it now has two readers. `ArticleBody`
 * draws body figures and the lead image with it; `SectionIndex` draws the same `hero` as a card
 * thumbnail, where an unreserved box is worse — a grid of them reflows every row below as each
 * file lands.
 */
export function dimensions(src: string): { width?: number; height?: number } {
  const query = src.indexOf('?')
  if (query === -1) return {}
  const params = new URLSearchParams(src.slice(query + 1))
  const width = Number(params.get('w'))
  const height = Number(params.get('h'))
  return {
    width: Number.isFinite(width) && width > 0 ? width : undefined,
    height: Number.isFinite(height) && height > 0 ? height : undefined,
  }
}

/** A root-relative markdown link: `[text](/resources/foo)`. The leading `!` is excluded so images —
 *  which `mediaRefs` already covers, under different rules — don't come through here too. */
const INTERNAL_LINK = /(^|[^!])\[[^\]]*\]\(\s*(\/[^)\s"]*)/g

/**
 * Every ON-SITE path an article links to.
 *
 * Articles cross-link each other, and a slug is a filename — so renaming a file silently turns
 * every link to it into a 404 that only a reader discovers. `articles.test.ts` walks these and
 * fails on any that resolves to nothing, which is the same guarantee `mediaRefs` already gives
 * the images.
 *
 * Root-relative only. An external `https://` link is somebody else's uptime, and `#anchor` is a
 * position on the page rather than a page.
 */
export function internalLinks(article: Article): string[] {
  const source = `${article.standfirst}\n\n${article.body}`
  const paths: string[] = []
  let match: RegExpExecArray | null
  INTERNAL_LINK.lastIndex = 0
  while ((match = INTERNAL_LINK.exec(source)) !== null) paths.push(match[2])
  return paths
}
