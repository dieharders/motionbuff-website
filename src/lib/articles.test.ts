import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  ARTICLES,
  faqFor,
  getArticle,
  internalLinks,
  isVideo,
  mediaRefs,
  NOT_A_PARAGRAPH,
  youtubeEmbeds,
  youtubeId,
} from './articles'
import { HUB_SECTIONS, hubPath, isContentPath, SEGMENTS } from './content-routes'

/**
 * The format guard.
 *
 * Content pages are markdown files that nobody type-checks, rendered by a hand-rolled frontmatter
 * parser, into pages whose entire job is to be credible in a search result. A missing description,
 * a date in the wrong shape or an image path with a typo all ship silently and are only ever
 * discovered by a reader. This is where they fail instead.
 *
 * It runs against the real content, not fixtures. There is no value in proving the parser handles
 * a file we invented — the question is whether the files we are actually publishing are well
 * formed.
 */

/** Route segments already claimed by `App.tsx` or `vercel.json`. A content section that collided
 *  with one of these would shadow it or be shadowed by it, depending on router ranking — and the
 *  symptom would be a real route quietly serving marketing copy. */
const RESERVED = ['privacy', 'terms', 'download', 'api', 'assets']

const publicDir = path.join(process.cwd(), 'public')

/** Read once at module scope — three tests below assert against it, and it is a file on disk that
 *  cannot change between them. */
const REWRITES = (
  JSON.parse(readFileSync(path.join(process.cwd(), 'vercel.json'), 'utf8')) as {
    rewrites: { source: string; destination: string }[]
  }
).rewrites

/** The SPA catch-all — everything that isn't `/`, served the `noindex` shell. */
const CATCH_ALL = '/(.+)'

describe('youtubeId', () => {
  it('reads every link shape YouTube hands out', () => {
    for (const link of [
      'https://youtu.be/UKJeRjUTH8I',
      'https://youtu.be/UKJeRjUTH8I?si=8UQIjSncMFNNsH2R',
      'https://www.youtube.com/watch?v=UKJeRjUTH8I',
      'https://youtube.com/watch?feature=share&v=UKJeRjUTH8I&t=30',
      'https://m.youtube.com/watch?v=UKJeRjUTH8I',
      'https://www.youtube.com/embed/UKJeRjUTH8I',
      'https://www.youtube-nocookie.com/embed/UKJeRjUTH8I?rel=0',
      'https://www.youtube.com/shorts/UKJeRjUTH8I',
      'https://www.youtube.com/live/UKJeRjUTH8I',
    ])
      expect(youtubeId(link), link).toBe('UKJeRjUTH8I')
  })

  it('leaves everything else alone', () => {
    for (const src of [
      '/media/resources/clip.mp4',
      '/media/youtube/UKJeRjUTH8I.webp',
      'https://vimeo.com/123456789',
      'https://youtu.be/UKJeRjUTH8Ixx',
      'https://www.youtube.com/@OpenBrewAi',
      'https://notyoutube.com/watch?v=UKJeRjUTH8I',
    ])
      expect(youtubeId(src), src).toBeUndefined()
  })
})

describe('the sections', () => {
  it('do not collide with an existing route, or with each other', () => {
    for (const segment of SEGMENTS) expect(RESERVED).not.toContain(segment)
    expect(new Set(SEGMENTS).size).toBe(SEGMENTS.length)
  })

  // The failure this catches is silent and slow: `vercel.json` rewrites everything unmatched to
  // the `noindex` SPA shell, so a section with no rewrite still WORKS — the SPA routes client-side
  // once it boots — and nobody notices until every page in it has quietly dropped out of search.
  // See the note in `src/prerender/entry.tsx`.
  it('each have a rewrite in vercel.json', () => {
    for (const segment of SEGMENTS) {
      expect(REWRITES, `a rewrite for /${segment}/:slug`).toContainEqual({
        source: `/${segment}/:slug`,
        destination: `/${segment}/:slug/index.html`,
      })
    }
  })

  // THE HALF OF THE HUB CHECKLIST THE BUILD CANNOT ENFORCE. `hubPage` in
  // `src/prerender/entry.tsx` throws on a section flagged `hub` with no `SITE_META` entry and on
  // one with nothing published under it, because both are visible from inside the module graph.
  // The rewrite is not: it lives in a deploy config the build never reads. So flagging a second
  // section `hub: true` and stopping there builds green, prerenders `dist/<segment>/index.html`
  // and adds the URL to the sitemap — and the catch-all below then serves `shell.html` at the
  // edge, which carries `noindex` and no canonical. A submitted sitemap URL that resolves to a
  // `noindex` page is the worst shape available; this is where that fails instead.
  it('each have a rewrite for their index page, where they have one', () => {
    for (const section of HUB_SECTIONS) {
      const hub = hubPath(section)
      expect(REWRITES, `a rewrite for ${hub}`).toContainEqual({
        source: hub,
        destination: `${hub}/index.html`,
      })
    }
  })

  // ORDER IS THE OTHER HALF, and it is silent in exactly the same way: Vercel applies the first
  // matching rewrite, so a route named BELOW the catch-all is a rewrite that can never fire and
  // reads, in the file, as though it does.
  it('are named above the SPA catch-all', () => {
    expect(REWRITES.at(-1)?.source, 'the catch-all must be the last rewrite').toBe(CATCH_ALL)
  })

  it('recognise their own article paths and nothing else', () => {
    for (const segment of SEGMENTS) {
      expect(isContentPath(`/${segment}/some-page`)).toBe(true)
      // A BARE segment is not a content path even where it is a real page: `/resources` is a hub,
      // and `isSectionHub` is the predicate for that shape. `main.tsx` and `useRouteHead` both
      // branch on this, and treating an index of summaries as a long content page would give it
      // the article chrome.
      expect(isContentPath(`/${segment}`)).toBe(false)
      // A path that merely STARTS with the segment is a different route, not a content page.
      expect(isContentPath(`/${segment}-archive`)).toBe(false)
    }
    expect(isContentPath('/')).toBe(false)
    expect(isContentPath('/privacy')).toBe(false)
  })
})

describe('the content library', () => {
  it('has at least one page', () => {
    expect(ARTICLES.length).toBeGreaterThan(0)
  })

  // Unique per SECTION, not globally: `/platform/pricing` and `/solutions/pricing` would be two
  // legitimate pages. The path is the whole key, which is what `getArticle` looks up on.
  it('has unique paths', () => {
    const paths = ARTICLES.map((article) => article.path)
    expect(new Set(paths).size).toBe(paths.length)
  })

  it('files every page under a declared section', () => {
    for (const article of ARTICLES) expect(SEGMENTS).toContain(article.section)
  })

  it('is sorted newest first', () => {
    const dates = ARTICLES.map((article) => article.published)
    expect(dates).toEqual([...dates].sort().reverse())
  })

  it('resolves every page by section and slug', () => {
    for (const article of ARTICLES) expect(getArticle(article.section, article.slug)).toBe(article)
    expect(getArticle('resources', 'nothing-by-this-name')).toBeUndefined()
    // The section is half the key, not decoration: the right slug in the wrong section is a miss.
    const [first] = ARTICLES
    expect(getArticle('nothing-by-this-name', first.slug)).toBeUndefined()
  })
})

describe.each(ARTICLES.map((article) => [`${article.section}/${article.slug}`, article] as const))(
  'src/content/%s.md',
  (_id, article) => {
    it('carries the required frontmatter', () => {
      expect(article.title).toBeTruthy()
      expect(article.description).toBeTruthy()
      expect(article.author).toBeTruthy()
    })

    // The dates are never rendered — they go straight into `<lastmod>`, `article:published_time`
    // and the JSON-LD, all of which want exactly this shape. A typo'd one is invalid metadata that
    // nothing on the page would ever reveal.
    it('dates in ISO form', () => {
      expect(article.published).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      if (article.updated) expect(article.updated).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      expect(Number.isNaN(Date.parse(article.published))).toBe(false)
    })

    it('routes under its section', () => {
      expect(article.path).toBe(`/${article.section}/${article.slug}`)
      expect(isContentPath(article.path)).toBe(true)
    })

    it('has a body', () => {
      expect(article.body.trim().length).toBeGreaterThan(0)
    })

    // A meta description longer than this is cut mid-sentence in a result, which is worse than a
    // short one. Not a hard limit anywhere — it's the width Google has been truncating at.
    it('has a description that fits a search result', () => {
      expect(article.description.length).toBeLessThanOrEqual(165)
    })

    it('describes every image and declares its size', () => {
      for (const ref of mediaRefs(article)) {
        expect(ref.alt.trim(), `alt text for ${ref.file}`).not.toBe('')

        // Stills reserve their box with width/height so the paragraph below them doesn't jump
        // when the file lands. Videos don't need it — VideoSlot's frame is already 16:9, and so
        // is a YouTube embed's.
        if (!isVideo(ref.src) && !youtubeId(ref.src)) {
          expect(ref.src, `dimensions on ${ref.file}`).toMatch(/[?&]w=\d+/)
          expect(ref.src, `dimensions on ${ref.file}`).toMatch(/[?&]h=\d+/)
        }
      }
    })

    // The lead image is declared in FRONTMATTER rather than as `![alt](…)`, so nothing about the
    // syntax forces an author to supply alt text or dimensions the way the body's does — and both
    // matter more here than they do down the page. It is the first thing a screen reader meets
    // after the lede, and it is the page's LCP element, so a box that isn't reserved shifts the
    // opening paragraph out from under whoever is reading it.
    it('describes its lead image and declares its size', () => {
      if (!article.hero) return

      expect(article.heroAlt?.trim(), `heroAlt for ${article.hero}`).toBeTruthy()
      expect(article.hero, `dimensions on ${article.hero}`).toMatch(/[?&]w=\d+/)
      expect(article.hero, `dimensions on ${article.hero}`).toMatch(/[?&]h=\d+/)
    })

    // Slugs are filenames, so renaming a file breaks every article that linked to it — silently,
    // and only for a reader who clicks. Two of these shipped broken before this test existed: one
    // pointed at a slug that had been renamed, the other dropped the section from the path.
    it('links only to pages and files that exist', () => {
      const pages = new Set(ARTICLES.map((a) => a.path))
      // Routes that are real but aren't articles. `/media/` is covered by the media test below.
      // The section indexes come from `HUB_SECTIONS` rather than being spelled out: they are real,
      // linkable destinations, and an article pointing at `/resources` is a reasonable thing to
      // write now that the page exists.
      const STATIC_ROUTES = ['/', '/privacy', '/terms', ...HUB_SECTIONS.map(hubPath)]

      for (const link of internalLinks(article)) {
        const path = link.replace(/[?#].*$/, '')
        if (path.startsWith('/media/')) continue

        expect(
          pages.has(path) || STATIC_ROUTES.includes(path),
          `${article.path} links to ${link}, which is not a page`,
        ).toBe(true)

        // A page that tells you to go read itself is a copy-paste from another article.
        expect(path, `${article.path} links to itself`).not.toBe(article.path)
      }
    })

    it('references only media that exists', () => {
      const referenced = [
        ...mediaRefs(article).map((ref) => ref.file),
        ...(article.image ? [article.image] : []),
        // The `?w=&h=` has to come off, exactly as `MediaRef.file` strips it: it declares the box
        // to reserve, it is not part of the filename.
        ...(article.hero ? [article.hero.replace(/\?.*$/, '')] : []),
        ...(article.video ? [article.video] : []),
      ]

      for (const file of referenced) {
        expect(file, `${file} must be a root-relative /media path`).toMatch(/^\/media\//)
        expect(
          existsSync(path.join(publicDir, file.replace(/^\//, ''))),
          `public${file} does not exist`,
        ).toBe(true)
      }
    })

    // An SVG served as `image/svg+xml` is parsed as XML, strictly: it either renders or it doesn't,
    // and a malformed one fails silently to the alt text. This caught a real one — a `--` inside an
    // XML comment, which is illegal and is easy to write when the comment is describing CSS custom
    // properties.
    it('references only well-formed SVG', () => {
      const svgs = mediaRefs(article)
        .map((ref) => ref.file)
        .filter((file) => file.endsWith('.svg'))

      for (const file of svgs) {
        const source = readFileSync(path.join(publicDir, file.replace(/^\//, '')), 'utf8')
        const parsed = new DOMParser().parseFromString(source, 'image/svg+xml')
        const error = parsed.querySelector('parsererror')
        expect(error?.textContent ?? '', `public${file} is not well-formed XML`).toBe('')
        expect(parsed.documentElement.tagName.toLowerCase()).toBe('svg')
      }
    })

    // `VideoSlot` and the VideoObject thumbnail both look for the sibling .webp by convention —
    // and the frontmatter `video` is the RARER of the two paths that relies on it. A clip written
    // into the body as `![alt](/media/…/clip.mp4)` goes through `Media`, which derives the same
    // sibling poster; when that file was never produced the frame is blank until the first video
    // frame decodes, plus a 404 nothing on the page accounts for. Both are checked here.
    it('pairs every video with a poster, and a duration where it declares one', () => {
      const clips = [
        ...(article.video ? [article.video] : []),
        ...mediaRefs(article)
          .filter((ref) => isVideo(ref.src))
          .map((ref) => ref.file),
      ]

      for (const clip of clips) {
        const poster = clip.replace(/\.(mp4|webm)$/i, '.webp')
        expect(
          existsSync(path.join(publicDir, poster.replace(/^\//, ''))),
          `public${poster} — the poster ${clip} is paired with by convention`,
        ).toBe(true)
      }

      if (article.videoDuration) expect(article.videoDuration).toMatch(/^PT(\d+H)?(\d+M)?(\d+S)?$/)
    })

    // The thumbnail is covered by the media-exists test above (`MediaRef.file` IS the thumbnail
    // for an embed). What is left is the metadata riding on the link, which goes into VideoObject
    // structured data verbatim, and the name the player is announced by.
    it('gives every YouTube embed a name, and well-formed dates', () => {
      for (const embed of youtubeEmbeds(article)) {
        expect(embed.title.trim(), `a name (the alt) for youtube ${embed.id}`).not.toBe('')
        if (embed.uploaded) expect(embed.uploaded).toMatch(/^\d{4}-\d{2}-\d{2}$/)
        if (embed.duration) expect(embed.duration).toMatch(/^PT(\d+H)?(\d+M)?(\d+S)?$/)
      }
    })

    // `splitStandfirst` REMOVES the lede from the body, so a block construct lifted into it
    // disappears from the page as an element — and `InlineMarkdown`, which is what renders it,
    // unwraps the paragraph, so there is nowhere legal for a block to land anyway. Either the body
    // opens on a paragraph or it has no standfirst at all; both are legitimate shapes, a raw `- `
    // or `> ` is not. INLINE markdown is fine and is not checked for: the lede goes through the
    // same renderer as the body.
    //
    // Asserted against the PARSER'S OWN regex, imported. This was a hand-copied second edition
    // that had already drifted from it (`\s` where the original has `[^\S\r\n]`, so the two
    // disagreed about a body opening `-\nitem`), and nothing would have caught the next drift.
    it('has a standfirst that is a paragraph, or none at all', () => {
      if (!article.standfirst) return

      expect(article.standfirst, 'the lede must open on a paragraph, not a block').not.toMatch(
        NOT_A_PARAGRAPH,
      )
      // And it has to be gone from the body, or the page opens on the same sentence twice.
      expect(article.body, 'the standfirst is still in the body').not.toContain(article.standfirst)
    })

    it('yields answerable FAQ pairs when it has an FAQ', () => {
      const faq = faqFor(article)
      if (!article.body.includes('## FAQ')) return

      expect(faq.length).toBeGreaterThan(0)
      for (const pair of faq) {
        expect(pair.q.trim()).not.toBe('')
        expect(pair.a.trim()).not.toBe('')
        // The answer goes into FAQPage structured data verbatim. Markdown syntax surviving into
        // it means the parser missed something.
        expect(pair.a).not.toMatch(/[*`]|\]\(/)
        // BLOCK markup too, which is the half that is easy to miss: the last answer runs to the
        // next `##`, so a `---` closing the section before `## Sources` is inside it. That `---`
        // is an <hr> on the page, so leaving it in the JSON-LD publishes an answer that does not
        // match the visible one — the exact mismatch Google's FAQPage policy rejects.
        expect(pair.a, 'a thematic break or heading survived into the answer').not.toMatch(
          /(?:^|\s)(?:-{3,}|_{3,}|#{1,6}\s)/,
        )
      }
    })
  },
)
