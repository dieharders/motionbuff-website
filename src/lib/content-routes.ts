/**
 * Where the marketing content lives, as constants rather than as strings spread across the app.
 *
 * This module deliberately holds NO markdown and imports nothing. `src/lib/articles.ts` globs
 * every article's raw text eagerly, so anything that imports IT drags the whole content library
 * into that chunk — and `App.tsx`, `AppBackground`, `LandingHeader`, `Footer` and `main.tsx` all
 * need to know what a content URL looks like. They import this instead, and the markdown stays in
 * the lazy article chunk where it belongs.
 *
 * THREE SECTIONS, one row each. This started as a single `SECTION` constant with a note that a
 * second one would cost "a content folder, a route pair in `App.tsx`, two rewrites in `vercel.json`
 * and a nav link — at which point these constants become a small table". That moment arrived, so
 * here is the table. Adding a fourth is a row here, a folder under `src/content/`, and one rewrite
 * in `vercel.json`; `App.tsx` and the prerenderer both map over this list.
 *
 * A section may also have a HUB — an index page at `/<segment>` listing everything published in it.
 * See `hub` on the interface below; `platform` and `resources` have one today.
 */

export interface ContentSection {
  /** The URL segment, the folder name under `src/content/`, and the `dist/` directory the
   *  prerender writes. */
  segment: string
  /** What the nav and the `llms.txt` grouping call it. */
  label: string
  /**
   * This section has an INDEX PAGE at `/<segment>`, listing every article published under it.
   *
   * WHY IT IS A FLAG RATHER THAN TRUE OF EVERY SECTION. A hub's whole content is the list, so a
   * hub over an empty section is a thin page with nothing on it — and Platform and Solutions are
   * pure roadmap today: every item in their menus is a bare label with no route (see
   * `nav-menus.ts`). Publishing an indexable page that says nothing is worse for the section than
   * having no page at all.
   *
   * THIS MODULE CANNOT CHECK THAT ITSELF. It imports nothing, deliberately — `src/lib/articles.ts`
   * globs every article's full text eagerly, and this table is reached from the main bundle. So
   * the flag is set by hand and `hubPage` in `src/prerender/entry.tsx` fails the BUILD if a
   * section carrying it has no articles, which is where the two can actually be compared.
   *
   * Turning one on is: this flag, a rewrite in `vercel.json`, and a `SITE_META` entry below for
   * the page's title and description. The route, the prerender, the sitemap entry and the banner's
   * link all come off this flag on their own.
   */
  hub?: boolean
}

/** Order is the banner's order — `LandingHeader` renders one dropdown per row. */
export const SECTIONS: readonly ContentSection[] = [
  { segment: 'platform', label: 'Platform', hub: true },
  { segment: 'solutions', label: 'Solutions' },
  { segment: 'resources', label: 'Resources', hub: true },
]

/** The sections with an index page, in `SECTIONS` order. `App.tsx` renders a route per row and
 *  `src/prerender/entry.tsx` writes a page per row. */
export const HUB_SECTIONS: readonly ContentSection[] = SECTIONS.filter((section) => section.hub)

/** A section's index path — `/resources`. Not a template string at the call sites, because the
 *  leading slash is exactly the kind of thing that gets dropped in one of five places. */
export const hubPath = (section: ContentSection): string => `/${section.segment}`

/**
 * True for a section index — `/resources`, and nothing else.
 *
 * DISJOINT FROM `isContentPath` BY CONSTRUCTION, and several callers depend on that. `PRERENDERED`
 * in `src/routes.tsx` picks a route's chunk with `.find`, so a path matching both predicates would
 * be preloaded as whichever row sorted first; `useRouteHead` bails on an article because
 * `ArticlePage` owns that head, and must NOT bail here, because a hub's head is an ordinary
 * `SITE_META` lookup. An article path always has a slug after the segment and a hub path never
 * does, which is what keeps them apart.
 */
export const isSectionHub = (pathname: string): boolean =>
  HUB_SECTIONS.some((section) => hubPath(section) === pathname)

/**
 * The index page for the section a banner menu is named after, or undefined for a menu whose
 * section has no hub (and for `Downloads`, which names no section at all).
 *
 * BY LABEL, because that is what a `NavMenu` carries — `nav-menus.ts` imports nothing, so it has
 * no segment to match on, and giving it one would be a second copy of this table. The menus and
 * the sections are deliberately the same three things named the same way, and
 * `nav-menus.test.ts` asserts exactly that, so the label is a key rather than a coincidence.
 */
export const hubPathForLabel = (label: string): string | undefined => {
  const section = SECTIONS.find((candidate) => candidate.label === label)
  return section?.hub ? hubPath(section) : undefined
}

/** Every segment, for the callers that only need the strings. */
export const SEGMENTS: readonly string[] = SECTIONS.map((section) => section.segment)

export const labelFor = (segment: string): string | undefined =>
  SECTIONS.find((section) => section.segment === segment)?.label

/**
 * True for an ARTICLE path — `/resources/why-ai-slides-break-in-powerpoint`, not `/resources`.
 *
 * A bare segment is deliberately NOT a content path, and the trailing slash in the test is what
 * enforces it. That started as "the hubs are gone, so `/resources` matches no route"; a hub exists
 * again, and the exclusion matters MORE now rather than less, because the two shapes have genuinely
 * different owners. See `isSectionHub` above, which is the predicate for the other half — the two
 * are disjoint, and a caller that wants both asks for both.
 *
 * Used where the site branches on page SHAPE rather than on a specific route — `useRouteHead` and
 * `main.tsx`. Those would otherwise hard-code the
 * segments and quietly fall out of step with them.
 */
export const isContentPath = (pathname: string) =>
  SEGMENTS.some((segment) => pathname.startsWith(`/${segment}/`))

/**
 * The canonical origin.
 *
 * Defined here rather than in `scripts/prerender.mjs` so that the `Sitemap:` line in
 * `public/robots.txt`, the `<loc>`s in the generated sitemap, every `<link rel="canonical">`, and
 * the absolute media URLs inside the JSON-LD all come from one string. They are only correct
 * together, and the prerender script re-exports this rather than keeping a second copy.
 */
export const ORIGIN = 'https://motionbuff.openbrew.ai'

/** A page's `<title>` and meta description. */
export interface PageMeta {
  title: string
  description: string
}

/** The brand, as it ends every tab label. */
export const SITE_NAME = 'MotionBuff'

/**
 * THE BROWSER TAB LABEL FOR AN ARTICLE: `Resources | <headline> | MotionBuff`.
 *
 * A SECOND STRING, not a replacement for `article.title`. The headline on its own is what the page
 * prints as its `<h1>`, what the share card and `twitter:title` carry, what `llms.txt` links, and
 * what the `Article`/`BreadcrumbList` JSON-LD names — none of which want a breadcrumb bolted to
 * the front, and a share card reading `Resources | … | MotionBuff` under a picture that already
 * says MotionBuff is the untidiness this exists to avoid. The tab strip is the one place a reader
 * has lost both the section and the brand, so it is the one place that gets them back.
 *
 * WRITTEN BY THE CLIENT, ON MOUNT — `ArticlePage` is the only caller, and the prerendered file
 * keeps the bare headline in its `<title>` (see `composePage` in `scripts/prerender.mjs`). That
 * split is the point rather than an accident of where the code runs: `Resources | ` costs twelve
 * of the ~60 characters a search result shows before it truncates, and spending them on a rung the
 * URL already states would clip the end off the longer headlines. Crawlers read the served file
 * and never run this; a browser runs it a few hundred milliseconds after paint, which is before
 * anyone reads a tab and long before one is bookmarked. The visible cost is that a cold load shows
 * the bare headline until the bundle boots.
 *
 * `filter(Boolean)` covers the case that can't be typed away: `labelFor` returns `undefined` for a
 * section no row in `SECTIONS` names. A file in such a folder throws at module load in
 * `articles.ts` long before this runs, so the guard is for the empty-string edge rather than for a
 * shape we expect — and dropping the rung beats printing ` | ` with nothing between the bars.
 */
export const articleDocumentTitle = (section: string, title: string): string =>
  [labelFor(section), title, SITE_NAME].filter(Boolean).join(' | ')

/**
 * The head metadata for the routes that are NOT content pages.
 *
 * An article carries its own title and description in frontmatter; these three have nowhere else to
 * keep them, and they are needed in two places that cannot import each other:
 *
 *   - `src/prerender/entry.tsx` writes them into the static HTML at build time. That module globs
 *     the whole content library, so nothing in the app bundle may import it.
 *   - `App.tsx` writes them into the live document on a CLIENT-SIDE navigation, which the
 *     prerendered `<head>` cannot do — see `useDocumentMeta`. Without this, a reader who lands on
 *     an article from a search result and then clicks the wordmark home keeps the article's title
 *     in the tab, in their bookmarks, and in whatever the analytics call the page.
 *
 * So they live HERE, in the module that imports nothing, which is the only place both can reach.
 * `index.html` carries a fourth copy of the `/` pair; that one is the dev-server title and the
 * template the prerender rewrites, so it is a starting value rather than a source of truth.
 *
 * `satisfies`, NOT `: Record<string, PageMeta>`. The annotation widens the key type to `string`,
 * and with `noUncheckedIndexedAccess` off — it is, only `strict` is set — `SITE_META['/tpyo']`
 * then type-checks and evaluates to `undefined`. Every consumer SPREADS the result, and spreading
 * `undefined` contributes nothing rather than throwing, so a renamed key would have sailed through
 * the build and prerendered `<title>undefined</title>` with no description: silent, green, and
 * discovered in a search result weeks later. `satisfies` keeps the literal keys, so the same typo
 * is a compile error, while still checking each value against `PageMeta`.
 */
export const SITE_META = {
  '/': {
    title: 'MotionBuff | Video from a prompt, file, website for free!',
    description:
      'Make custom, branded video content from a prompt, your files or a website, for free with your agent. Skip the timeline and ship video.',
  },
  // THE SECTION HUB. Written by hand like the three below rather than composed from the section
  // label, because this is the one page on the site whose whole body is a list — a `<title>` of
  // "Resources" and a description restating it would give a search result nothing to read. It says
  // what the section is FOR instead, in the words someone looking for it would use.
  //
  // Deliberately not a list of the articles: the page auto-updates from the content folder (see
  // `SectionIndex`), and a description enumerating today's four would be wrong on the fifth.
  '/platform': {
    title: 'The MotionBuff platform: features and capabilities',
    description:
      'Guides showing what is possible with MotionBuff. Narrated slide videos, motion graphics, custom themes and more.',
  },
  '/resources': {
    title: 'AI video guides and resources | MotionBuff',
    description:
      'Practical guides to turning what you already have into finished video: converting slide decks and documents, exporting MP4, and pitching with video instead of paper.',
  },
  '/privacy': {
    title: 'Privacy Policy | MotionBuff',
    description:
      'How MotionBuff collects, stores and deletes your account data, prompts and generated video.',
  },
  '/terms': {
    title: 'Terms of Service | MotionBuff',
    description:
      'The terms covering use of MotionBuff, including acceptable use, ownership of generated video, and account termination.',
  },
} satisfies Record<string, PageMeta>

/**
 * `SITE_META` looked up by a pathname that isn't known to be one of its keys.
 *
 * The literal key types above are what make a typo'd `SITE_META['/tpyo']` a compile error, and the
 * same strictness means an arbitrary `string` can't index it at all — which is exactly what
 * `useRouteHead` has. This is the one place that widening happens, and the `| undefined` in the
 * return type is the honest half: callers have to handle a pathname that names no static page,
 * because most pathnames don't.
 */
export const siteMetaFor = (pathname: string): PageMeta | undefined =>
  (SITE_META as Record<string, PageMeta>)[pathname]
