import { describe, expect, it } from 'vitest'
import { livePaths, MENUS } from './nav-menus'
import { ARTICLES } from '../../lib/articles'
import { SECTIONS } from '../../lib/content-routes'

/**
 * The nav guard.
 *
 * `nav-menus.ts` cannot import the article library — the glob there is eager, and that file is
 * pulled into the main bundle by `LandingHeader` — so every path in the menus is a hand-written
 * string with nothing type-checking it. A typo'd path is a dead link in the banner of every page
 * on the site, and a forgotten entry is a published page missing from the one index that is always
 * on screen.
 *
 * `/resources` LISTS ITS OWN SECTION NOW (see `SectionIndex`), which softens the second assertion
 * below for that section alone — a Resources article absent from the menus is reachable, not
 * orphaned. It is left as an assertion rather than relaxed to a Platform/Solutions-only check:
 * those two have no index page, the menus are the roadmap for all three, and "every published page
 * is in the banner" is the simpler promise to keep. The note on that test says how to drop it.
 *
 * This is where both fail instead. A test file isn't bundled, so it can import both sides and
 * compare them.
 */

const paths = livePaths()

describe('the banner menus', () => {
  it('link only to pages that exist', () => {
    const published = new Set(ARTICLES.map((article) => article.path))
    for (const to of paths) expect(published, `${to} is linked but not published`).toContain(to)
  })

  // The other direction, and the one that actually bites: writing the markdown and forgetting the
  // menu entry ships a page nothing links to. If this ever gets in the way of landing an article
  // ahead of its nav slot, delete the assertion — but delete it deliberately.
  it('reach every published page', () => {
    const linked = new Set(paths)
    for (const article of ARTICLES)
      expect(linked, `${article.path} is published but in no menu`).toContain(article.path)
  })

  it('link to each page exactly once', () => {
    expect(new Set(paths).size).toBe(paths.length)
  })

  it('are named after the content sections', () => {
    expect(MENUS.map((menu) => menu.label)).toEqual(SECTIONS.map((section) => section.label))
  })

  it.each(MENUS.map((menu) => [menu.label, menu] as const))('%s', (_label, menu) => {
    expect(menu.items.length).toBeGreaterThan(0)

    const labels = menu.items.map((item) => item.label)
    expect(new Set(labels).size, 'duplicate item labels').toBe(labels.length)
    for (const label of labels) expect(label.trim()).not.toBe('')

    // A roadmap slot is an item with NO path. An empty string would render as a live `<Link to="">`
    // pointing at the current page, which reads as broken rather than as pending.
    for (const item of menu.items) expect(item.to).not.toBe('')
  })
})
