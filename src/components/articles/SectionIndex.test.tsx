import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { ARTICLES } from '../../lib/articles'
import { HUB_SECTIONS, hubPath, SECTIONS, siteMetaFor } from '../../lib/content-routes'
import { SectionIndex } from './SectionIndex'

/**
 * The index guard.
 *
 * The page's whole promise is that it needs no maintenance: drop a markdown file in
 * `src/content/resources/` and it appears here, in the sitemap and in `llms.txt` with nothing else
 * to remember. That promise is one `filter` deep, and the ways it silently stops being true — a
 * hard-coded list creeping back in, the filter matching the wrong field, a section flagged `hub`
 * with nothing published under it — all leave a page that renders perfectly well.
 *
 * THE CHROME IS MOCKED, not rendered. `LandingHeader` and `Footer` have nothing to do with what is
 * under test here, which is the list.
 */

vi.mock('../landing/LandingHeader', () => ({ LandingHeader: () => <header /> }))
vi.mock('../landing/Footer', () => ({ Footer: () => <footer /> }))
vi.mock('./ContentCta', () => ({ ContentCta: () => null }))

/** Every article the library has under `section`, newest first — the answer the page is supposed
 *  to arrive at independently. Read from `ARTICLES` rather than hard-coded, because a fixed list
 *  here would be exactly the maintenance burden the page exists to avoid, moved into the test. */
const published = (section: string) => ARTICLES.filter((article) => article.section === section)

/** A headline is prose — it can legitimately contain `?`, `(` or `.`, all of which mean something
 *  else inside the accessible-name regex the link queries build. */
const escapeRe = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const renderIndex = (section: string) =>
  render(
    <MemoryRouter>
      <SectionIndex section={section} />
    </MemoryRouter>,
  )

describe.each(HUB_SECTIONS.map((section) => [section.label, section] as const))(
  'the %s index',
  (_label, section) => {
    const articles = published(section.segment)

    // A hub over an empty section is a page whose entire body is an empty list. `hubPage` in
    // `src/prerender/entry.tsx` fails the BUILD on it; this fails the test suite, which is the
    // faster of the two to notice.
    it('has something to list', () => {
      expect(articles.length).toBeGreaterThan(0)
    })

    it('links to every published article in the section', () => {
      renderIndex(section.segment)

      for (const article of articles) {
        const link = screen.getByRole('link', { name: new RegExp(escapeRe(article.title)) })
        expect(link).toHaveAttribute('href', article.path)
      }
    })

    it('lists exactly those articles, in the library’s order', () => {
      renderIndex(section.segment)

      const headings = within(screen.getByRole('list'))
        .getAllByRole('heading', { level: 2 })
        .map((heading) => heading.textContent)

      // BOTH DIRECTIONS AND THE ORDER, in one assertion. A `toContain` per article would pass a
      // page that also listed every other section's, and a length check would pass one that listed
      // the right number of the wrong things.
      expect(headings).toEqual(articles.map((article) => article.title))
    })

    it('shows each article’s own summary', () => {
      renderIndex(section.segment)
      for (const article of articles) expect(screen.getByText(article.description)).toBeVisible()
    })

    // The page's `h1`, its `<title>` and the head written after a client-side navigation are all
    // meant to be one string from one table. This is the half a component test can see.
    it('is headed by the section, and led by its SITE_META description', () => {
      renderIndex(section.segment)

      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(section.label)

      const meta = siteMetaFor(hubPath(section))
      expect(meta, `${hubPath(section)} has no SITE_META entry`).toBeDefined()
      expect(screen.getByText(meta!.description)).toBeVisible()
    })
  },
)

describe('a section index in general', () => {
  it('never lists another section’s articles', () => {
    for (const section of HUB_SECTIONS) {
      const { unmount } = renderIndex(section.segment)

      const foreign = ARTICLES.filter((article) => article.section !== section.segment)
      for (const article of foreign)
        expect(
          screen.queryByRole('link', { name: new RegExp(escapeRe(article.title)) }),
          `${hubPath(section)} lists ${article.path}`,
        ).toBeNull()

      unmount()
    }
  })

  // `hub` is a hand-set flag on a table that imports nothing (it cannot see the content library),
  // so this is where the flag meets the folder. A section with no hub is fine — Platform and
  // Solutions are pure roadmap — but one flagged `hub` has to be a real section.
  it('is flagged only on sections that exist', () => {
    for (const section of HUB_SECTIONS) expect(SECTIONS).toContain(section)
  })
})
