/**
 * The banner's dropdown menus — the content library's index in the banner itself, on every page of
 * the site.
 *
 * NO LONGER THE ONLY INDEX. `/resources` lists that section automatically off the article library
 * (see `SectionIndex`), so a Resources page missing from the menus is reachable rather than
 * orphaned. The sections with no hub — Platform and Solutions — still have nothing else, and the
 * menus stay the whole map of what is planned either way, so the guards in `nav-menus.test.ts`
 * hold as written.
 *
 * Data only, no components, for the reason `marketing-links.ts` is also its own module:
 * react-refresh only keeps its fast path when a component file exports nothing but components.
 *
 * THIS FILE MUST NOT IMPORT `src/lib/articles.ts`. That module's glob is eager, so anything
 * importing it carries every article's full text in its chunk — and this one is imported by
 * `LandingHeader`, which is in the main bundle. So the paths below are written by hand, and
 * `nav-menus.test.ts` is what proves each one resolves to a page that exists and that no published
 * page is missing from the menus. The test may import the library; it isn't bundled.
 *
 * THE MENUS ARE ALSO THE ROADMAP. Every planned page is listed. An item with no `to` renders muted
 * and unclickable, so the whole map is visible in the menu, and publishing a page is: write
 * `src/content/<section>/<slug>.md`, then fill in the `to` here.
 */

/** One entry in a dropdown. Neither `to` nor `href` = planned, not yet written. */
export interface MenuItem {
  label: string
  /** A CLIENT ROUTE, rendered as `<Link>`. Every item in `MENUS` uses this. */
  to?: string
  /**
   * A path the SPA MUST NOT HANDLE, rendered as a plain `<a href>`.
   *
   * Added for `downloads.ts`, and the distinction is load-bearing rather than stylistic.
   * `/download/windows` is same-origin, so `<Link to="/download/windows">` looks right and is
   * broken: react-router intercepts the click, matches no route, falls through to the `*` redirect
   * in `App.tsx`, and the request never leaves the browser — so the 302 in `vercel.json`, which is
   * the entire mechanism, is never consulted. A real anchor makes a real navigation, the edge
   * answers with the redirect, and GitHub serves the installer.
   *
   * NO `download` ATTRIBUTE on these, deliberately: it is ignored for cross-origin responses, and
   * the redirect lands on github.com. The installer arrives as a download anyway, because GitHub
   * serves release assets with `Content-Disposition: attachment` — which also means the page the
   * reader was on is never unloaded.
   */
  href?: string
}

export interface NavMenu {
  /** The banner button, and the trigger's accessible name. */
  label: string
  items: MenuItem[]
}

/** Order is the banner's order. Matches `SECTIONS` in `src/lib/content-routes.ts` — the menus and
 *  the URL sections are the same three things, named the same way, on purpose. */
export const MENUS: NavMenu[] = [
  {
    label: 'Platform',
    items: [
      { label: 'Presentations', to: '/platform/presentations' },
      { label: 'Motion Graphics' },
      { label: 'Custom Themes' },
      { label: 'Narrative Engine' },
      { label: 'Voice & Captions' },
    ],
  },
  {
    label: 'Solutions',
    items: [
      { label: 'Training' },
      { label: 'Sales' },
      { label: 'Fundraising' },
      { label: 'Research' },
    ],
  },
  {
    label: 'Resources',
    items: [
      { label: 'PPT to Video', to: '/resources/convert-ppt-to-video' },
      { label: 'PDF to Video', to: '/resources/convert-pdf-to-video' },
      {
        label: 'Why AI slides break in PowerPoint',
        to: '/resources/why-ai-slides-break-in-powerpoint',
      },
      { label: 'How to save MP4 file?', to: '/resources/ai-presentation-mp4-export' },
      {
        label: 'Get Gov funding with pitch videos',
        to: '/resources/government-video-pitch-requirements',
      },
    ],
  },
]

/** Every path in the menus that actually goes somewhere. `nav-menus.test.ts` checks these against
 *  the published library in both directions — no dead link in the banner, no published page with
 *  no way in. */
export const livePaths = (): string[] =>
  MENUS.flatMap((menu) => menu.items.map((item) => item.to).filter((to): to is string => !!to))
