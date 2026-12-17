import type { ReactElement } from 'react'
import { renderToString } from 'react-dom/server'
import { StaticRouter } from 'react-router-dom'
import { AppBackground } from '../components/layout/AppBackground'
import { Landing } from '../components/landing/Landing'
import { ArticleView } from '../components/articles/ArticleView'
import { SectionIndex } from '../components/articles/SectionIndex'
import {
  ARTICLES,
  faqFor,
  youtubeEmbeds,
  youtubeThumbnail,
  type Article,
  type YouTubeEmbed,
} from '../lib/articles'
import {
  HUB_SECTIONS,
  hubPath,
  labelFor,
  ORIGIN,
  SITE_META,
  siteMetaFor,
  type ContentSection,
  type PageMeta,
} from '../lib/content-routes'
import { prerenderedChunk } from '../routes'

/** The public routes, given static HTML at build time by `scripts/prerender.mjs`.
 *
 *  WHY: the app is a client-rendered SPA, so the deployed HTML is `<div id="root"></div>` and
 *  nothing else. Google will eventually run the JS; the AI crawlers (GPTBot, ClaudeBot,
 *  PerplexityBot) largely will not. Every headline, price and use case on the landing page was
 *  therefore invisible to exactly the readers we most want it in front of — `robots.txt` and
 *  `sitemap.xml` were correct and pointing them at an empty room.
 *
 *  This does NOT turn the app into an SSR app. There are three tiers, and which tier a route
 *  belongs to is decided by whether a reader who can't run JavaScript gains anything:
 *
 *  1. FULL RENDER — `/`, and every marketing content page (`/platform/…`, `/solutions/…`,
 *     `/resources/…`). Their value IS their text, so the text ships in the HTML.
 *  2. METADATA ONLY (`element` omitted) — `/privacy` and `/terms`. These get their own `<title>`,
 *     description, canonical and social tags on top of the build shell, with the root div left
 *     empty for the client to fill. They stay in the index under their own identity; what they
 *     don't get is prerendered body copy. See the note below for why.
 *  3. NEITHER — any URL that matches no route. `scripts/prerender.mjs` writes those a separate `dist/shell.html`,
 *     carrying `robots: noindex` and NO canonical, and `vercel.json` points its SPA catch-all
 *     there. That file is the reason `/` can be prerendered at all: `dist/index.html` is a real
 *     page now, and serving it as the fallback would hand every unmatched path the landing page's
 *     markup and a canonical claiming to BE the landing page.
 *
 *  The client still boots with `createRoot`, which REPLACES the server markup rather than
 *  hydrating it — so there is no hydration contract to keep and no mismatch to debug. That is
 *  affordable for `/` precisely because `renderToString` produces the same thing the client's own
 *  first paint produces: every band starts at `revealCls(false)` (`opacity-0`) on both sides,
 *  because `prefersReducedMotion()` is already `typeof window` guarded and returns false in Node.
 *  Replacing identical markup with identical markup is invisible.
 *
 *  Two consequences of that worth knowing:
 *
 *  - On `/`, the prerendered text sits behind `opacity-0` until the reveal observer fires. That is
 *    correct for the readers this is for — crawlers parse the HTML, they don't compute styles —
 *    and it is what keeps the page from flashing content, blanking, and fading back in for
 *    everyone else.
 *  - Anything a band only computes in an effect (the mosaic's tickers, the headline swap's
 *    scatter) renders in its initial state. The text is there; the motion isn't. That is the
 *    whole point.
 *
 *  WHY THE CONTENT ROUTES ARE TIER 1 AND `/privacy` ISN'T, given both are react-markdown behind a
 *  `lazy()` chunk: the flicker that rules out prerendering the policy text — first paint is the
 *  Suspense spinner, so the reader watches text → spinner → text — is fixed for the content routes
 *  in `src/main.tsx`, which resolves the chunk BEFORE calling `createRoot` on those URLs. The
 *  legal pages don't get the same treatment because prerendering them buys nothing: nobody
 *  arrives on a privacy policy from a search result, and the text is worth little to a crawler.
 *  The content pages are the opposite case on both counts. They also render no `useReveal`, so
 *  unlike `/` their text is visible immediately rather than at `opacity-0`.
 *
 *  ADDING A ROUTE is now one step for content and two for anything else:
 *
 *    - A CONTENT PAGE is a markdown file in one of the section folders under `src/content/`. It
 *      appears in PAGES, in the sitemap and in `llms.txt` on its own, and that section's
 *      `/<section>/:slug` rewrite in `vercel.json` already covers it. Nothing here changes.
 *      (A whole new SECTION is a row in `SECTIONS` and one more rewrite — see `content-routes.ts`.)
 *    - ANY OTHER ROUTE: add an entry to STATIC_PAGES below — with an `element` if a JS-less reader
 *      gains from the text, without one if they don't — and add an explicit rewrite to
 *      `vercel.json`, ABOVE the SPA catch-all. An `element` also needs a row in `PRERENDERED`
 *      (`src/routes.tsx`), which is what gives the route its preload and its pre-mount wait; the
 *      assertion under `PAGES` below fails the prerender if the two disagree.
 *
 *  That rewrite is not optional cleanup. `vercel.json` rewrites everything that isn't `/api/` (and
 *  isn't `/`) to the noindex shell, and while Vercel checks the filesystem before applying
 *  rewrites — which is why `/assets/*.js` resolves today — a prerendered route depends on that
 *  AND on `/privacy` resolving to `privacy/index.html` by directory index. Naming the rewrite
 *  explicitly makes it correct either way. Miss it and the route serves the noindex shell:
 *  users see the right thing (the SPA routes client-side once it boots) and nobody notices until
 *  the page quietly drops out of the index.
 *
 *  THE SITEMAP IS GENERATED FROM `ROUTES` (see `writeSitemap` in the script), so it cannot fall
 *  behind this file. `public/sitemap.xml` was deleted when that landed — a hand-maintained copy
 *  in `public/` is copied into `dist/` before the script runs and would be silently overwritten,
 *  which is the worst of both. */

/** Re-exported so `scripts/prerender.mjs` has one origin rather than a second copy of the string.
 *  It has to agree with the `Sitemap:` line in `public/robots.txt`. */
export { ORIGIN }

export interface RouteMeta {
  /** Route path, and the key the script writes the file under: `/` → `dist/index.html`,
   *  `/privacy` → `dist/privacy/index.html`. */
  path: string
  /** The page's own name: the `<title>` in the file, the `<h1>`, the share card, the `llms.txt`
   *  link text. NOT the browser tab label on an article — that one is breadcrumbed, and the
   *  client writes it on mount so it stays out of search results. See `articleDocumentTitle`. */
  title: string
  description: string
  /** `<lastmod>` in the generated sitemap. */
  lastmod: string
  /** `<priority>` in the generated sitemap. */
  priority: string
  /** `article` adds `article:published_time` / `:modified_time` alongside `og:type`. */
  ogType?: 'website' | 'article'
  publishedTime?: string
  modifiedTime?: string
  /** Root-relative. Overrides the site-wide `/og.webp` share card for this route. */
  image?: string
  /** Emitted as `<script type="application/ld+json">` blocks, in order. */
  jsonLd?: unknown[]
  /**
   * The SOURCE PATH of the lazy component this route's body renders, root-relative and
   * POSIX-separated — a key of `dist/.vite/manifest.json`. `scripts/prerender.mjs` resolves it to
   * the built chunk plus that chunk's transitive imports and writes a `<link rel="modulepreload">`
   * for each into this route's HTML.
   *
   * ONLY THE TIER-1 ROUTES HAVE ONE, and every one of them has to. Their bodies are prerendered
   * into the file, so `src/main.tsx` deliberately blocks `createRoot` until the chunk resolves
   * rather than mounting a spinner over readable text — which, without a preload, is a serial
   * round trip after the entry parses. The hint turns it into a parallel one that has usually
   * landed by the time the wait begins.
   *
   * NOT WRITTEN BY HAND. It is filled in from `PRERENDERED` in `src/routes.tsx` — the same table
   * `main.tsx` awaits — and the invariant is then asserted below, so a page cannot ship a body
   * without a preload or claim a preload without a body.
   *
   * A key the manifest doesn't have is a BUILD FAILURE rather than a missing hint — a renamed or
   * moved component would otherwise silently cost every prerendered page its preload, and nothing
   * about the rendered page would look wrong.
   */
  chunk?: string
  /** Grouped under this heading in the generated `llms.txt` block. Omitted routes are left out —
   *  a policy page is not something we want an answer engine summarising the product from. */
  llmsGroup?: string
}

interface Page {
  meta: RouteMeta
  /** Omitted for the metadata-only routes — tier 2 above. The file is still written; its root
   *  div is just left empty, exactly as the build shell has it. */
  element?: ReactElement
}

const abs = (rootRelative: string) => `${ORIGIN}${rootRelative}`

/**
 * THE ENTITY GRAPH.
 *
 * Every JSON-LD block on the site used to inline `{ '@type': 'Organization', name, url }` wherever
 * a publisher or an author was wanted. That is valid markup and it is a weak claim: a consumer
 * reading four pages sees four unrelated Organization objects that happen to share a name string,
 * and has to decide for itself whether they are the same company. `@id` is what turns that into one
 * node referenced four times — which is the thing that lets an answer engine resolve "MotionBuff"
 * to a product published by a company it can also identify, rather than to a word on a page.
 *
 * Three stable ids, each a fragment on the URL of the thing it names:
 *
 *   - the ORGANISATION is OpenBrew, and its id is on `openbrew.ai` rather than on this origin,
 *     because the company is not the same entity as this site and outlives it.
 *   - the WEBSITE is MotionBuff-the-property.
 *   - the SOFTWARE APPLICATION is MotionBuff-the-product.
 *
 * `SITE_GRAPH` ships the first two on EVERY page. It has to: a `{'@id': …}` reference is only
 * resolvable if the node itself is somewhere the consumer has read, and each of these files is
 * parsed on its own. Two small objects per page is the cost of not having dangling references.
 */
const ORG_NAME = 'OpenBrew.ai'
const ORG_URL = 'https://www.openbrew.ai'
const ORG_ID = `${ORG_URL}/#organization`
const SITE_ID = `${ORIGIN}/#website`
const APP_ID = `${ORIGIN}/#software`

/** The document language. Matches `<html lang="en">` in `index.html`, which is what the prerendered
 *  files inherit — a JSON-LD `inLanguage` that disagreed with the attribute would be one more thing
 *  for a consumer to resolve. */
const LANGUAGE = 'en'

/**
 * PROFILES THE ORGANISATION IS ALSO KNOWN BY — LinkedIn, X, Crunchbase, GitHub, a Wikidata entry.
 *
 * DELIBERATELY EMPTY, not forgotten. `sameAs` is the strongest single signal for entity resolution
 * — it is how a knowledge graph decides that the OpenBrew on this page is the OpenBrew it already
 * has a record for — and it is also the one field here that cannot be derived from anything in the
 * repository. A guessed or plausible-looking URL is worse than an absent one: it either 404s or, if
 * the handle belongs to somebody else, it merges this company's identity into a stranger's.
 *
 * Fill this in with real profile URLs and the whole graph gets sharper at no other cost. The spread
 * below omits the property entirely while the list is empty, so an empty array publishes nothing
 * rather than publishing `"sameAs": []`.
 */
const ORG_SAME_AS: string[] = []

/**
 * The organisation's logo, root-relative, or null.
 *
 * ALSO DELIBERATELY NULL. Google reads `Organization.logo` for the mark it shows beside a brand in
 * search, and it wants OPENBREW's logo — which is not a file in this repository. `public/og.webp` is
 * the share card and `public/favicon.svg` is MotionBuff's own product mark; publishing either as
 * the company's logo would be a false claim about a different entity, and the favicon in particular
 * would tell the graph that the product mark and the company mark are the same image.
 *
 * Drop a square PNG (Google wants at least 112×112) in `public/` and put its path here.
 */
const ORG_LOGO: string | null = null

const organizationSchema = () => ({
  '@context': 'https://schema.org',
  '@type': 'Organization',
  '@id': ORG_ID,
  name: ORG_NAME,
  url: ORG_URL,
  ...(ORG_LOGO ? { logo: { '@type': 'ImageObject', url: abs(ORG_LOGO) } } : {}),
  ...(ORG_SAME_AS.length ? { sameAs: ORG_SAME_AS } : {}),
})

/** The property itself. `publisher` points at the company, which is what separates the site from
 *  the organisation running it — the distinction the flat inline object could not express.
 *
 *  NO `potentialAction`/`SearchAction`: there is no site search to describe, and declaring one that
 *  resolves to nothing is a broken promise rather than an unused feature. */
const webSiteSchema = () => ({
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  '@id': SITE_ID,
  name: 'MotionBuff',
  url: `${ORIGIN}/`,
  inLanguage: LANGUAGE,
  publisher: { '@id': ORG_ID },
})

/** The two nodes every page carries, so each page's `@id` references resolve within that page. */
const SITE_GRAPH = [organizationSchema(), webSiteSchema()]

/** The product description published in the `SoftwareApplication` JSON-LD on `/`. */
const ENTITY_DESCRIPTION =
  'MotionBuff is an AI video generation platform from OpenBrew.ai that turns a written prompt, a proposal document, or an existing slide deck into a finished narrated video (script, motion graphics, synthetic voice-over and captions included) and exports it as an MP4 or a shareable browser link.'

const softwareApplicationSchema = () => ({
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  '@id': APP_ID,
  name: 'MotionBuff',
  applicationCategory: 'MultimediaApplication',
  operatingSystem: 'Web browser',
  url: `${ORIGIN}/`,
  inLanguage: LANGUAGE,
  description: ENTITY_DESCRIPTION,
  publisher: { '@id': ORG_ID },
  featureList: [
    'Generate video from a text prompt, PDF, DOCX or PowerPoint',
    'AI voice-over narration',
    'Captions and animated charts',
    'Scene-level editing',
    'MP4 export at 720p, 1080p, 4K',
  ],
  offers: {
    '@type': 'Offer',
    price: '0',
    priceCurrency: 'USD',
    description: 'MotionBuff is free to use, no credit card required',
  },
})

/** Home › the section › the page. Cheap, and it's what puts the trail under the result in search
 *  rather than a bare URL.
 *
 *  THE MIDDLE RUNG IS CONDITIONAL — see the note in the body. Two rungs where the section has no
 *  index page, three where it has one.
 *
 *  There is no visible trail on the page to match (see `ArticleView`), and that is fine: every rung
 *  resolves to a real, reachable page — the banner links home, and now to the section, from every
 *  article — so this describes the hierarchy rather than inventing one. */
const breadcrumbSchema = (article: Article) => {
  // THE SECTION RUNG IS BACK, for the sections that have an index page to point it at. It was
  // dropped when the hubs were — "an intermediate `ListItem` whose `item` is a 404 is worse than no
  // rung at all" — and the condition is that same one read the other way: `/resources` is a real,
  // reachable, indexable page again, so the trail can state the hierarchy the site actually has. A
  // section with no hub still gets two rungs, which is what every article had until now.
  const hub = hubPathForSection(article.section)
  const middle = hub
    ? [
        {
          '@type': 'ListItem',
          position: 2,
          name: labelFor(article.section) ?? article.section,
          item: abs(hub),
        },
      ]
    : []

  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: `${ORIGIN}/` },
      ...middle,
      {
        '@type': 'ListItem',
        position: middle.length + 2,
        name: article.title,
        item: abs(article.path),
      },
    ],
  }
}

/** `'resources'` → `/resources`, or undefined for a section with no index page. By SEGMENT, where
 *  `hubPathForLabel` in `content-routes.ts` goes by the banner's label — an article carries its
 *  segment, so matching on that avoids a round trip through the label. */
const hubPathForSection = (segment: string): string | undefined => {
  const section = HUB_SECTIONS.find((candidate) => candidate.segment === segment)
  return section ? hubPath(section) : undefined
}

/**
 * A section index, as a `CollectionPage` whose `mainEntity` is the ordered list of what it lists.
 *
 * `ItemList` IS THE POINT rather than decoration. The page's whole content is a list of links, and
 * this is what states — in one parse, without following anything — that those links are the
 * section's articles, how many there are and what order they are in. It is also what lets the hub
 * be understood as an index rather than as a thin page that happens to have four links on it.
 *
 * `url` PLUS `name` on each row, not a bare `url`: a consumer that does not fetch the linked pages
 * still gets the headline, which is the text that makes the list worth having.
 *
 * DESCENDING ORDER IS DECLARED because it is true — `ARTICLES` is sorted newest first (see
 * `articles.ts`) and this list is built straight off that — and an `ItemList` with positions but no
 * stated order leaves a consumer to guess whether position 1 is the newest or the most important.
 */
const collectionPageSchema = (section: ContentSection, articles: Article[], meta: PageMeta) => ({
  '@context': 'https://schema.org',
  '@type': 'CollectionPage',
  '@id': `${abs(hubPath(section))}#collection`,
  name: section.label,
  description: meta.description,
  url: abs(hubPath(section)),
  inLanguage: LANGUAGE,
  isPartOf: { '@id': SITE_ID },
  publisher: { '@id': ORG_ID },
  mainEntity: {
    '@type': 'ItemList',
    itemListOrder: 'https://schema.org/ItemListOrderDescending',
    numberOfItems: articles.length,
    itemListElement: articles.map((article, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      url: abs(article.path),
      name: article.title,
    })),
  },
})

/** Home › the section. Two rungs, and both resolve — which is what the article trail could not say
 *  about its middle rung before this page existed. */
const hubBreadcrumbSchema = (section: ContentSection) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'Home', item: `${ORIGIN}/` },
    { '@type': 'ListItem', position: 2, name: section.label, item: abs(hubPath(section)) },
  ],
})

/**
 * The article's author.
 *
 * A REFERENCE when the byline is the company, a `Person` node when it isn't. Every article is
 * bylined `OpenBrew.ai` today, so this resolves to the same organisation that publishes them — and
 * saying so by `@id` is the point: an inline `Organization` here and another under `publisher` is
 * two objects a consumer has to guess are one company.
 *
 * The `Person` branch is not speculative plumbing. Corporate authorship is the weakest byline for
 * anything Google assesses on experience and expertise, and the govcon article is exactly the shape
 * of page that benefits from a named human with a track record. Putting a real name in an article's
 * `author:` frontmatter is all it takes; a `Person` with a `url` to a profile page would be
 * stronger still, and is worth doing when there is a page to point at.
 */
const authorNode = (article: Article) =>
  article.author === ORG_NAME ? { '@id': ORG_ID } : { '@type': 'Person', name: article.author }

const articleSchema = (article: Article) => ({
  '@context': 'https://schema.org',
  '@type': 'Article',
  '@id': `${abs(article.path)}#article`,
  headline: article.title,
  description: article.description,
  datePublished: article.published,
  dateModified: article.updated ?? article.published,
  // `inLanguage` and `articleSection` are both cheap and both do real work for retrieval:
  // the first states what a consumer would otherwise infer from the prose, and the second names
  // the part of the site this belongs to — which is the grouping the nav, the URL segment and
  // `llms.txt` already agree on, so it comes from the same table rather than from a fourth copy.
  inLanguage: LANGUAGE,
  articleSection: labelFor(article.section) ?? article.section,
  author: authorNode(article),
  publisher: { '@id': ORG_ID },
  // The page this article IS, and the property it belongs to. `isPartOf` is what hangs the article
  // off the `WebSite` node rather than leaving it a free-floating document that happens to sit on
  // this origin.
  mainEntityOfPage: { '@type': 'WebPage', '@id': abs(article.path) },
  isPartOf: { '@id': SITE_ID },
  ...(article.image ? { image: [abs(article.image)] } : {}),
  ...(article.tags.length ? { keywords: article.tags.join(', ') } : {}),
})

/** Built from the page's own `## FAQ` section, so the markup can only describe questions that are
 *  visibly on the page — which is what Google requires of it, and the reason the FAQ lives in the
 *  body rather than in frontmatter. */
const faqSchema = (pairs: { q: string; a: string }[]) => ({
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: pairs.map((pair) => ({
    '@type': 'Question',
    name: pair.q,
    acceptedAnswer: { '@type': 'Answer', text: pair.a },
  })),
})

/** Only emitted when a page actually embeds a clip. The thumbnail follows the same sibling-`.webp`
 *  convention `VideoSlot` uses for the poster, so there is one file naming rule rather than two. */
const videoObjectSchema = (article: Article, video: string) => ({
  '@context': 'https://schema.org',
  '@type': 'VideoObject',
  name: article.title,
  description: article.description,
  uploadDate: article.published,
  contentUrl: abs(video),
  thumbnailUrl: [abs(video.replace(/\.(mp4|webm)$/i, '.webp'))],
  ...(article.videoDuration ? { duration: article.videoDuration } : {}),
})

/**
 * One per YouTube embed in the body. Named for the VIDEO, not the article — unlike the self-hosted
 * clip above, an embed is one item on a page that is about something larger, so it carries its own
 * title (the markdown alt) and, where there is one, its own caption as the description.
 *
 * `embedUrl` rather than `contentUrl`: the file is YouTube's, and the player is what we can point
 * at. The thumbnail is our own copy, the same one the page shows. The upload date falls back to
 * the article's only when the link does not carry `?uploaded=` — see `youtubeEmbeds`.
 */
const youtubeObjectSchema = (article: Article, embed: YouTubeEmbed) => ({
  '@context': 'https://schema.org',
  '@type': 'VideoObject',
  name: embed.title,
  description: embed.caption || embed.title,
  uploadDate: embed.uploaded ?? article.published,
  thumbnailUrl: [abs(youtubeThumbnail(embed.id))],
  embedUrl: `https://www.youtube.com/embed/${embed.id}`,
  url: `https://www.youtube.com/watch?v=${embed.id}`,
  ...(embed.duration ? { duration: embed.duration } : {}),
})

/** Titles and descriptions come from `SITE_META` in `content-routes.ts` rather than living here,
 *  because `App.tsx` needs the same three pairs to set the head on a client-side navigation and
 *  cannot import this module. See the note on that table. */
const STATIC_PAGES: Page[] = [
  {
    meta: {
      path: '/',
      ...SITE_META['/'],
      lastmod: '2026-08-05',
      priority: '1.0',
      jsonLd: [...SITE_GRAPH, softwareApplicationSchema()],
    },
    element: <Landing />,
  },
  {
    meta: {
      path: '/privacy',
      ...SITE_META['/privacy'],
      lastmod: '2026-08-05',
      priority: '0.3',
      jsonLd: SITE_GRAPH,
    },
  },
  {
    meta: {
      path: '/terms',
      ...SITE_META['/terms'],
      lastmod: '2026-08-05',
      priority: '0.3',
      jsonLd: SITE_GRAPH,
    },
  },
]

/**
 * One section index — `/resources`.
 *
 * IT IS THE ONE PAGE WHOSE `lastmod` IS DERIVED rather than declared. The hub's content IS the
 * list, so the day it last changed is the day any article in it was last published or updated. A
 * hand-written date here would be a promise to remember to bump it on every publish, which is
 * exactly what this whole pipeline exists to avoid.
 *
 * A MAX ACROSS THE SECTION, not `articles[0]`. `ARTICLES` is sorted newest-PUBLISHED first, and an
 * `updated` stamp doesn't reorder it — so revising anything but the newest article moves that
 * article's own `lastmod` and would have left the hub's date sitting where it was, even though the
 * summary the index renders for that article had changed.
 *
 * NO `llmsGroup`, deliberately. `llms.txt` lists the content pages themselves and an answer engine
 * reading it already has every article's URL, title and description — the index would add a fifth
 * entry to the Resources group that resolves to a list of the other four. The sitemap DOES get it
 * (every row of `ROUTES` is a `<loc>`), because that file is about crawlable URLs and this is one.
 *
 * THE REWRITE IS GUARDED IN `src/lib/articles.test.ts`, NOT HERE, and that split is the whole of
 * what this function can and cannot see. The two throws below are about the module graph — a
 * missing `SITE_META` row, a section with no markdown in it — and this file has all of that. It
 * does not have `vercel.json`, which is a deploy config no part of the build reads, so a hub
 * flagged without its rewrite would pass everything here: the page prerenders, the sitemap gains
 * the URL, and the edge then serves `shell.html` for it. The test asserts that pair for every
 * `HUB_SECTIONS` row, alongside the one that has done the same for `/<section>/:slug` since
 * before hubs existed.
 *
 * THE EMPTY-SECTION GUARD IS HERE because this is the first place the two halves can be compared.
 * `content-routes.ts` carries the `hub` flag and imports nothing — it cannot see the content
 * library — while this module has both. A hub over a section with nothing published is an
 * indexable page whose entire body is an empty list, and it would ship green: the route resolves,
 * the rewrite matches, the prerender writes a file. Failing the build with the fix in the message
 * is the only place that shape gets caught.
 */
const hubPage = (section: ContentSection): Page => {
  const articles = ARTICLES.filter((article) => article.section === section.segment)
  const path = hubPath(section)

  if (!articles.length)
    throw new Error(
      `${path} is flagged \`hub\` in SECTIONS (src/lib/content-routes.ts) but src/content/` +
        `${section.segment}/ has no markdown in it, so the index would publish an empty list. ` +
        `Drop the flag until the section has something to list.`,
    )

  // `siteMetaFor` rather than `SITE_META[path]`: the table's keys are literal types (which is what
  // makes a typo'd key a compile error — see the note on it), so an arbitrary string cannot index
  // it. The throw is the other half of that trade, and it is a real case: turning on `hub` without
  // adding the pair is the easy half to forget, and spreading `undefined` would prerender
  // `<title>undefined</title>` with no description, silently.
  const meta = siteMetaFor(path)
  if (!meta)
    throw new Error(
      `${path} is flagged \`hub\` in SECTIONS but has no SITE_META entry, so it would ship with ` +
        `no title and no description. Add a '${path}' row to SITE_META in ` +
        `src/lib/content-routes.ts.`,
    )

  // `YYYY-MM-DD` sorts lexically (the note on the `ARTICLES` sort says the same), so this is a
  // string compare and not a Date parse. `reduce` with no seed is safe under the guard above.
  const lastmod = articles
    .map((article) => article.updated ?? article.published)
    .reduce((latest, stamp) => (stamp > latest ? stamp : latest))

  return {
    meta: {
      path,
      ...meta,
      lastmod,
      priority: '0.6',
      jsonLd: [
        ...SITE_GRAPH,
        collectionPageSchema(section, articles, meta),
        hubBreadcrumbSchema(section),
      ],
    },
    element: <SectionIndex section={section.segment} />,
  }
}

const articlePage = (article: Article): Page => {
  const faq = faqFor(article)
  return {
    meta: {
      path: article.path,
      title: article.title,
      description: article.description,
      lastmod: article.updated ?? article.published,
      priority: '0.7',
      ogType: 'article',
      publishedTime: article.published,
      modifiedTime: article.updated ?? article.published,
      image: article.image,
      jsonLd: [
        ...SITE_GRAPH,
        articleSchema(article),
        breadcrumbSchema(article),
        ...(faq.length ? [faqSchema(faq)] : []),
        ...(article.video ? [videoObjectSchema(article, article.video)] : []),
        ...youtubeEmbeds(article).map((embed) => youtubeObjectSchema(article, embed)),
      ],
      // The article's own section, so `llms.txt` groups the library the way the banner does.
      llmsGroup: labelFor(article.section) ?? article.section,
    },
    element: <ArticleView article={article} />,
  }
}

/**
 * Every page, with its `chunk` DERIVED from `src/routes.tsx` rather than restated here.
 *
 * THE TIER-1 CONTRACT IS ONE BICONDITIONAL — a route ships a prerendered body if and only if a
 * route chunk is registered for it — and it used to be stated in three files and enforced in none.
 * Both halves fail silently, which is the reason for the assertion rather than a comment:
 *
 *   - BODY WITHOUT A CHUNK: no `modulepreload` is written, and `main.tsx` mounts immediately over
 *     the prerendered markup, so a Suspense spinner replaces a screen of readable text. The page
 *     still looks right in a smoke test, a second later.
 *   - CHUNK WITHOUT A BODY: `main.tsx` blocks `createRoot` on a fetch for a route whose `#root` is
 *     empty anyway, delaying first paint to protect markup that was never written.
 *
 * Adding a prerendered route is now a row in `PRERENDERED` plus an `element` here; getting either
 * one wrong fails the prerender, by name, with the fix in the message.
 */
const PAGES: Page[] = [
  ...STATIC_PAGES,
  ...HUB_SECTIONS.map(hubPage),
  ...ARTICLES.map(articlePage),
].map((page) => ({
  ...page,
  meta: { ...page.meta, chunk: prerenderedChunk(page.meta.path) ?? undefined },
}))

for (const page of PAGES) {
  if (page.element && !page.meta.chunk)
    throw new Error(
      `${page.meta.path} ships a prerendered body but no route chunk is registered for it. Add a ` +
        `row to PRERENDERED in src/routes.tsx, or drop this page's \`element\` to make it ` +
        `metadata-only.`,
    )
  if (!page.element && page.meta.chunk)
    throw new Error(
      `${page.meta.path} is registered in PRERENDERED (src/routes.tsx) but ships no prerendered ` +
        `body, so main.tsx would block the mount on a chunk protecting an empty #root. Give this ` +
        `page an \`element\`, or remove its row there.`,
    )
}

export const ROUTES: RouteMeta[] = PAGES.map((page) => page.meta)

/** Render one route's body HTML — everything that belongs inside `<div id="root">`, or an empty
 *  string for a metadata-only route.
 *  Rendering the route bare would produce markup the client immediately
 *  replaces with something structurally different, which is the one way this could visibly
 *  flicker. */
export function render(routePath: string): string {
  const page = PAGES.find((candidate) => candidate.meta.path === routePath)
  if (!page) throw new Error(`No prerender page is registered for ${routePath}`)
  if (!page.element) return ''
  return renderToString(
    <StaticRouter location={routePath}>
      <AppBackground>{page.element}</AppBackground>
    </StaticRouter>,
  )
}
