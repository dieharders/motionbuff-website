import { createEvent, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { ArticleBody, ArticleHero } from './ArticleBody'

/**
 * The lead image is the one element on a content page that is IDENTICAL IN SHAPE across every
 * article — same tag, same place in the tree, different file. That is what makes it the one element
 * React will happily reconcile in place on a client-side hop from one article to the next, assigning
 * a new `src` to the node that is already there. A browser keeps painting the bitmap it already
 * decoded until the new one arrives, so the reader gets the previous article's picture sitting under
 * the new article's headline, which then swaps a beat later. That shipped once.
 *
 * The fix is a `key` on a lone element, which reads like a mistake — a list key with no list — and
 * is exactly the kind of thing a later reader tidies away. This is the test that stops them.
 */
describe('ArticleHero', () => {
  const one = '/media/resources/one/hero.webp?w=999&h=520'
  const two = '/media/resources/two/hero.webp?w=1600&h=900'

  it('mounts a new element when the article changes, rather than repainting the old one', () => {
    const { rerender } = render(<ArticleHero src={one} alt="the first article's artwork" />)
    const before = screen.getByRole('img')

    rerender(<ArticleHero src={two} alt="the second article's artwork" />)
    const after = screen.getByRole('img')

    // NODE IDENTITY is the whole assertion. Checking the `src` attribute would pass either way —
    // React sets it on the reused node too, and it is the PIXELS that lag behind the attribute.
    expect(after).not.toBe(before)
    expect(before).not.toBeInTheDocument()
    expect(after).toHaveAttribute('src', two)
  })

  it('reserves its box from the dimensions in the src', () => {
    const { rerender } = render(<ArticleHero src={one} alt="artwork" />)
    expect(screen.getByRole('img')).toHaveAttribute('width', '999')
    expect(screen.getByRole('img')).toHaveAttribute('height', '520')

    // And the new node carries ITS OWN box, not the one it replaced.
    rerender(<ArticleHero src={two} alt="artwork" />)
    expect(screen.getByRole('img')).toHaveAttribute('width', '1600')
    expect(screen.getByRole('img')).toHaveAttribute('height', '900')
  })

  it('loads eagerly, unlike a body figure', () => {
    render(<ArticleHero src={one} alt="artwork" />)
    // It is the page's LCP element, so deferring it delays the paint the measurement is taken from.
    expect(screen.getByRole('img')).toHaveAttribute('loading', 'eager')
  })
})

/**
 * A YouTube link written as an image. The page ships a thumbnail and a link, and the player — the
 * expensive part — only exists after a press. The no-JavaScript half of that is the link's `href`;
 * the press half is the swap.
 */
describe('a YouTube embed', () => {
  const md = "![A demo](https://youtu.be/UKJeRjUTH8I?uploaded=2026-11-04 'The caption')"
  const body = () =>
    render(
      <MemoryRouter>
        <ArticleBody markdown={md} />
      </MemoryRouter>,
    )

  it('starts as our own thumbnail linking to the video, with no player', () => {
    const { container } = body()
    const link = screen.getByRole('link', { name: 'Play video: A demo' })
    expect(link).toHaveAttribute('href', 'https://www.youtube.com/watch?v=UKJeRjUTH8I')
    expect(container.querySelector('img')).toHaveAttribute('src', '/media/youtube/UKJeRjUTH8I.webp')
    expect(container.querySelector('iframe')).toBeNull()
    expect(screen.getByText('The caption')).toBeInTheDocument()
  })

  it('swaps in the privacy-enhanced player on a click, and takes focus into it', () => {
    body()
    fireEvent.click(screen.getByRole('link', { name: 'Play video: A demo' }))

    const player = screen.getByTitle('A demo')
    expect(player.tagName).toBe('IFRAME')
    expect(player).toHaveAttribute(
      'src',
      'https://www.youtube-nocookie.com/embed/UKJeRjUTH8I?autoplay=1&rel=0',
    )
    expect(player).toHaveFocus()
    expect(screen.queryByRole('link')).toBeNull()
  })

  it('leaves a modified click to the browser, so it can open YouTube in a new tab', () => {
    const { container } = body()
    const link = screen.getByRole('link', { name: 'Play video: A demo' })
    const click = createEvent.click(link, { ctrlKey: true })
    fireEvent(link, click)

    expect(click.defaultPrevented).toBe(false)
    expect(container.querySelector('iframe')).toBeNull()
  })
})

/**
 * The loading treatment. `Still` is not exported — it is reached through `ArticleHero`, which is the
 * component that actually has to survive all three states in front of a reader.
 *
 * The assertion that matters most is the NEGATIVE one at the bottom: the picture is never hidden
 * behind state. These pages are prerendered to be readable without JavaScript, so a skeleton that
 * works by keeping the `<img>` transparent until an event handler fires would publish a hero that
 * is invisible to anyone whose JS never runs — a worse bug than the empty box it replaced, and one
 * that no amount of local clicking would reveal.
 */
describe('the still frame', () => {
  const src = '/media/resources/one/hero.webp?w=999&h=520'

  const glows = (container: HTMLElement) => container.querySelectorAll('.animate-pulse')
  const spinner = (container: HTMLElement) => container.querySelector('.animate-spin')

  it('reports the wait with the corner glows alone, then drops them', () => {
    const { container } = render(<ArticleHero src={src} alt="artwork" />)
    expect(glows(container)).toHaveLength(2)
    // NO SPINNER. The glows already say work is in flight, across the whole frame; a second
    // indicator centred on top of them was two answers to one question.
    expect(spinner(container)).not.toBeInTheDocument()

    fireEvent.load(screen.getByRole('img'))
    expect(glows(container)).toHaveLength(0)
  })

  it('marks a failure, which is the one waiting state with nothing else reporting it', () => {
    const { container } = render(<ArticleHero src={src} alt="artwork" />)

    fireEvent.error(screen.getByRole('img'))
    // The glows report work in flight. Nothing is in flight any more, so they go with it — which
    // is why this state keeps a mark of its own where `pending` needs none.
    expect(glows(container)).toHaveLength(0)
    expect(container.querySelector('.lucide-image-off')).toBeInTheDocument()
  })

  it('states the ratio while it has nothing to measure, and lets go once it has', () => {
    // A failed image can collapse to the height of its alt text however the `width`/`height`
    // attributes are set, which would squash the notice below into a sliver.
    const { container } = render(<ArticleHero src={src} alt="artwork" />)
    const frame = container.firstElementChild as HTMLElement
    expect(frame.style.aspectRatio).toBe('999 / 520')

    // And releases it on load, so a `?w=&h=` that disagrees with the file resizes the frame rather
    // than being cropped to it by `overflow-hidden`.
    fireEvent.load(screen.getByRole('img'))
    expect(frame.style.aspectRatio).toBe('')
  })

  it('prints the alt text as real type under the indicator, and takes it away on load', () => {
    // The browser was already rendering this string as its own fallback, loose in the top-left
    // corner. `text-transparent` on the <img> kills that copy, so this is the only one — which
    // makes its absence after a successful load part of the contract, not an implementation detail.
    const { container } = render(<ArticleHero src={src} alt="a stack of slides becoming a video" />)
    const caption = screen.getByText('a stack of slides becoming a video')
    expect(caption).toBeInTheDocument()
    expect(screen.getByRole('img').className).toContain('text-transparent')

    fireEvent.load(screen.getByRole('img'))
    expect(screen.queryByText('a stack of slides becoming a video')).not.toBeInTheDocument()
    expect(container.querySelector('[aria-hidden]')).toBeNull()
  })

  it('says the description once — the overlay repeats what the alt attribute already announces', () => {
    render(<ArticleHero src={src} alt="artwork" />)
    // Both the pending state and the failure state print the alt string on screen. Left in the
    // accessibility tree it would be read out a second time, right after the image announces it.
    const overlay = screen.getByText('artwork').closest('[aria-hidden="true"]')
    expect(overlay).not.toBeNull()
  })

  it('never hides the image while it is waiting — only the overlay is conditional', () => {
    // THE NO-JAVASCRIPT CONTRACT, and the reason this component is built inside out. These pages
    // are prerendered to be readable with JS off, and `pending` is the state that markup ships in.
    // The tempting implementation — `opacity-0` until `onLoad` flips it — would publish a hero that
    // is permanently invisible to those readers, which nothing you can click locally would reveal.
    const { container } = render(<ArticleHero src={src} alt="artwork" />)
    const img = screen.getByRole('img')

    expect(img.className).not.toMatch(/opacity-0|hidden|invisible/)
    // The glows are BEHIND it, which is what makes that possible.
    expect(glows(container)[0].compareDocumentPosition(img)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
  })

  it('hides the failed image, which only an `onError` can reach', () => {
    // The exception that proves the rule above: `error` is only ever entered by a handler, so being
    // in it is proof JavaScript ran. Hiding it here suppresses the broken-image glyph the browser
    // would otherwise paint on top of the notice.
    render(<ArticleHero src={src} alt="artwork" />)
    fireEvent.error(screen.getByRole('img'))

    expect(screen.getByRole('img').className).toContain('opacity-0')
  })
})

/**
 * A BODY FIGURE IS THE LEAD IMAGE'S TWIN, and inherits its trap wholesale.
 *
 * The `ArticleHero` suite above documents why a lone element needs a `key`: two articles render the
 * same tag at the same place in the tree, React reconciles it rather than replacing it, and the
 * browser keeps painting the old bitmap until the new file decodes. Everything in that argument is
 * about POSITION IN THE TREE, and nothing in it is special to the hero — a figure that happens to
 * sit at the same depth in two articles' bodies is the same node to React, so it repaints the same
 * way. Today's three articles don't line up, which is exactly why this is worth pinning: the bug is
 * invisible until somebody publishes the fourth article, and then it is a ghost.
 */
describe('a body figure', () => {
  const figure = (src: string, alt: string) => `Some prose.\n\n![${alt}](${src} "A caption")\n`
  const one = '/media/resources/one/step.webp?w=800&h=450'
  const two = '/media/resources/two/step.webp?w=1600&h=900'

  it('mounts a new element when the article changes, exactly as the hero does', () => {
    const { rerender } = render(<ArticleBody markdown={figure(one, 'the first diagram')} />)
    const before = screen.getByRole('img')

    rerender(<ArticleBody markdown={figure(two, 'the second diagram')} />)
    const after = screen.getByRole('img')

    // Node identity again, and for the same reason: the `src` attribute updates on a reused node
    // too, so asserting on it would pass against the very bug this is here to catch.
    expect(after).not.toBe(before)
    expect(before).not.toBeInTheDocument()
    expect(after).toHaveAttribute('src', two)
  })

  it('defers, unlike the hero', () => {
    render(<ArticleBody markdown={figure(one, 'a diagram')} />)
    expect(screen.getByRole('img')).toHaveAttribute('loading', 'lazy')
  })
})

/**
 * WHICH HREFS STAY IN THE TAB.
 *
 * A root-relative href is a route and has to be a `<Link>` — rendered as a bare `<a>` it tears the
 * SPA down and re-boots the bundle plus the article chunk to reach a page React already has, and
 * the articles cross-link each other constantly, so that is the common path. The exception is a
 * FILE, which no `<Route>` matches and which `App`'s `*` redirect would strand on the landing page.
 *
 * The test asserts on BEHAVIOUR, not on markup, because there is no markup to assert on: a
 * `<Link>` and an `<a>` both render `<a href="…">`, and the only thing that separates them is that
 * one calls `preventDefault` on a plain left click and hands the navigation to the router. That is
 * the difference the reader actually experiences, so it is the one worth pinning.
 */
describe('an internal link', () => {
  /**
   * True if the click was intercepted — i.e. this is a router `<Link>`, not a document navigation.
   *
   * The reading is taken from a listener on `document` rather than from the event object after
   * `fireEvent` returns, and the second `preventDefault` is the reason. React attaches its handlers
   * to the render container, which is a descendant of `document`, so this fires during the same
   * bubble AFTER the router has had its say: `event.defaultPrevented` here is the router's verdict,
   * and stopping the event afterwards is what keeps jsdom from trying to follow an href it cannot
   * resolve and printing `Not implemented: navigation` over an otherwise passing run.
   */
  const isClientNav = (label: string) => {
    const anchor = screen.getByRole('link', { name: label })
    let prevented = false
    const settle = (event: Event) => {
      prevented = event.defaultPrevented
      event.preventDefault()
    }

    document.addEventListener('click', settle)
    try {
      fireEvent(anchor, createEvent.click(anchor, { button: 0 }))
    } finally {
      document.removeEventListener('click', settle)
    }
    return prevented
  }

  const renderLink = (href: string, label: string) =>
    render(
      <MemoryRouter>
        <ArticleBody markdown={`[${label}](${href})`} />
      </MemoryRouter>,
    )

  it('routes a plain root-relative path', () => {
    renderLink('/resources/some-guide', 'the guide')
    expect(isClientNav('the guide')).toBe(true)
  })

  it('routes a path whose FRAGMENT contains a dot', () => {
    // THE REGRESSION. `ASSET_HREF` used to be unanchored, so it found its extension anywhere in the
    // href — including inside a `#fragment`, where a dot is just a character in a heading id. This
    // link read as a file and shipped as a full page load. `articles.test.ts` could not catch it
    // either: it strips `[?#]` before resolving a link, so it saw `/resources/some-guide`, found a
    // real page and blessed the link the renderer then broke.
    renderLink('/resources/some-guide#fig.1a', 'the figure')
    expect(isClientNav('the figure')).toBe(true)
  })

  it('routes a path with a dotted query string', () => {
    renderLink('/resources/some-guide?v=1.20', 'the versioned guide')
    expect(isClientNav('the versioned guide')).toBe(true)
  })

  it('leaves a real file alone', () => {
    // The other half of the same rule: no `<Route>` matches this, so making it a `<Link>` would
    // hand it to `App`'s `*` redirect and drop the reader on the landing page instead of the file.
    renderLink('/media/resources/safe-area.svg', 'the diagram')
    expect(isClientNav('the diagram')).toBe(false)
  })
})
