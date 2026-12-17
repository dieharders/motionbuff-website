import { Link } from 'react-router-dom'
import { ARTICLES, dimensions, type Article } from '../../lib/articles'
import { cn } from '../../lib/cn'
import { labelFor, siteMetaFor } from '../../lib/content-routes'
import { Container } from '../layout/Container'
import { Footer } from '../landing/Footer'
import { LandingHeader } from '../landing/LandingHeader'
import { ContentCta } from './ContentCta'

/**
 * A section's index page — `/resources`, listing everything published under `src/content/resources/`.
 *
 * WHY IT EXISTS. Until now the banner's dropdowns were the site's only index, and every anchor in
 * them ships inside a closed panel (`invisible opacity-0`, `aria-hidden`) or, below `lg`, inside a
 * sheet that is `{isOpen && …}` and not in the document at all. Those URLs were discoverable — a
 * crawler parses `<a href>` out of the served HTML whatever the CSS says, and `NavDropdown`'s panel
 * is always mounted — but a link nobody can see carries next to no weight, so the articles had
 * discovery and nothing else. This page is the visible, crawlable index they were missing, and the
 * banner's Resources trigger is now a real link to it from every page on the site.
 *
 * IT UPDATES ITSELF. The list is `ARTICLES` filtered by section, and `ARTICLES` is an eager glob one
 * level under `src/content/` (see `articles.ts`), sorted newest first. Publishing an article is still
 * dropping a markdown file in the folder: it appears here, in the sitemap, in `llms.txt` and in the
 * prerendered HTML with nothing else to remember. There is no list to keep in step — which is the
 * whole reason this reads the library rather than `nav-menus.ts`, whose paths are hand-written.
 *
 * PURE, AND NO ROUTER HOOKS — the same split `ArticleView` makes and for the same reason: the
 * prerenderer renders this directly (see `src/prerender/entry.tsx`), so it cannot depend on
 * anything but its props. `<Link>` is fine; the prerenderer supplies a `StaticRouter`.
 *
 * NO `useReveal`, for the reason `ArticleView` spells out: this page is prerendered precisely so
 * its text is readable without JavaScript, and an intersection observer would hand a crawler the
 * list and a human a blank column.
 */
export function SectionIndex({ section }: { section: string }) {
  const articles = ARTICLES.filter((article) => article.section === section)

  // The section's own name for the heading, and the hand-written page copy for the standfirst.
  // Both come from `content-routes.ts` rather than being spelled here, so the `<h1>`, the `<title>`
  // the prerenderer writes and the client-side head after a navigation are all one string.
  // `labelFor` returning undefined is unreachable — a hub is a row of `SECTIONS` — but the fallback
  // costs a `??` and beats rendering an empty heading if that ever stops being true.
  const label = labelFor(section) ?? section
  const standfirst = siteMetaFor(`/${section}`)?.description

  return (
    <>
      <LandingHeader />

      {/* Clears the fixed h-16 header with room to read as deliberate space rather than as a
          near-miss — the same measure `ArticleView` uses, so an article and the index it came from
          start their text on the same line. */}
      <main className="w-full pt-28 pb-24 sm:pt-32">
        <Container>
          {/* WIDER THAN THE READING MEASURE the articles themselves use. `max-w-3xl` is right for a
              column of prose and wrong for a grid: two cards inside it are ~360px each, which is
              narrower than the artwork wants and forces every headline to three lines. The HEADER
              stays at the reading measure below, so the page still opens on a column of text rather
              than on a banner-wide sentence. */}
          <div className="mx-auto w-full max-w-5xl">
            <header className="max-w-3xl">
              <h1 className="text-4xl font-bold tracking-tight text-white sm:text-5xl">{label}</h1>
              {standfirst && (
                <p className="mt-5 text-lg/relaxed text-pretty text-slate-300">{standfirst}</p>
              )}
            </header>

            {/* TWO UP, because every article here has artwork. A single column of full-width
                cards makes each hero ~800px of picture for one headline, so four articles become
                four screens of scroll and the list stops being a list. Two columns keeps a card
                the size the artwork was drawn for and puts the whole section on one screen.

                ONE COLUMN BELOW `sm` rather than two: a 1.9:1 hero at half a phone's width is
                ~160px across, which is not a picture so much as a smudge above some text.

                `items-stretch` + `h-full` on the card is what makes a row of cards share a bottom
                edge whatever their headlines do — without it the shorter card floats with its
                border ending mid-row, which is the specific thing that makes a card grid look
                unfinished. */}
            <ul className="mt-12 grid grid-cols-1 items-stretch gap-6 sm:grid-cols-2">
              {articles.map((article, index) => (
                <li key={article.path} className="flex">
                  <ArticleCard article={article} priority={index === 0} />
                </li>
              ))}
            </ul>

            {/* The same close every article gets, so a reader who has come down the index has the
                product's next step in the place they have already learned to look for it. */}
            <ContentCta />
          </div>
        </Container>
      </main>

      <Footer />
    </>
  )
}

/**
 * One article, as a card.
 *
 * THE WHOLE CARD IS THE LINK, rather than the headline alone with the picture and summary beside
 * it. The summary is what tells you whether to click and the picture is what draws the eye to it,
 * so both belong inside the target — and it gives the card a hit area that works under a thumb.
 * One anchor also means one stop in the tab order and one thing for a screen reader to announce,
 * where a card with a linked image, a linked title and a "Read more" announces the same
 * destination three times.
 *
 * `aria-hidden` ON THE IMAGE, with `alt=""`. The card's accessible name is already the kicker, the
 * headline and the summary; the artwork is illustration of the words beside it, and `heroAlt`
 * describes the picture for the article page where it stands alone above the prose. Read out here
 * it would append a second description of a decorative thumbnail to a name that is already three
 * lines long. (An `alt` that is empty is how a decorative image is spelled — omitting the
 * attribute is what makes a screen reader fall back to announcing the filename.)
 */
function ArticleCard({ article, priority }: { article: Article; priority: boolean }) {
  return (
    <Link
      to={article.path}
      // `group` so the headline and the picture can both respond to a hover owned by the card.
      // `overflow-hidden` is what crops the image's square corners to the card's rounded ones, and
      // what contains the zoom below. `flex-col` + `h-full` so the card fills its grid row.
      className="group flex size-full flex-col overflow-hidden rounded-2xl border border-white/10 bg-white/2 transition-colors duration-300 hover:border-white/20 hover:bg-white/5"
    >
      <ArticleThumb article={article} priority={priority} />

      {/* `flex-1` so the text block, not the picture, absorbs the height difference between two
          cards in a row — the images stay the same size and the borders still line up. */}
      <div className="flex flex-1 flex-col p-5">
        {article.kicker && (
          <p className="text-2xs font-semibold tracking-[0.14em] text-accent uppercase">
            {article.kicker}
          </p>
        )}
        {/* `h2` — these are the sections of the page under its `h1`, which is the outline a screen
            reader's heading list and a crawler both read. */}
        <h2
          className={cn(
            'text-lg/snug font-semibold text-balance text-white transition-colors group-hover:text-accent',
            article.kicker && 'mt-2',
          )}
        >
          {article.title}
        </h2>
        {/* CLAMPED TO THREE LINES. Descriptions are written for a search result rather than for a
            card, so they vary by a factor of two — and one long one dictates the height of every
            card in its row. The full string stays in the DOM for a crawler; the reader gets the
            first three lines, which is what a card is for. */}
        <p className="mt-2 line-clamp-3 text-sm/relaxed text-pretty text-slate-400">
          {article.description}
        </p>
      </div>
    </Link>
  )
}

/**
 * The card's picture — the article's own `hero`, or a tinted panel when it has none.
 *
 * THE RATIO IS FIXED AND THE FIT IS `cover`, which is the one decision here that matters. Every
 * hero today is ~1.9:1, but nothing enforces that (`articles.test.ts` checks the `?w=&h=` params
 * exist, not what they say), and a single 4:3 file would otherwise make one card in a row taller
 * than its neighbour. A fixed box crops instead, and the crop is centred, which is where this
 * artwork puts its subject.
 *
 * `width`/`height` STILL COME OFF THE SRC even though the ratio is set in CSS: `aspect-[…]` needs
 * the stylesheet, and these pages are prerendered to be read before it lands.
 *
 * THE FIRST CARD LOADS EAGERLY. It is the page's LCP element on most viewports, and `loading="lazy"`
 * on an in-viewport image is a request the browser defers until layout, which is exactly the wrong
 * trade for the one picture that is definitely on screen. Everything after it is below the fold on
 * a phone and lazy is right.
 */
function ArticleThumb({ article, priority }: { article: Article; priority: boolean }) {
  if (!article.hero)
    return (
      // NOT `null` — a card with no picture in a grid where every other card has one leaves a hole
      // in the row. A tinted panel keeps the geometry and reads as deliberate. Faint, because it is
      // a placeholder rather than a graphic, and `aria-hidden` because it says nothing.
      <div
        aria-hidden
        className="aspect-99/52 w-full bg-accent/10"
      />
    )

  return (
    <div className="aspect-99/52 w-full overflow-hidden bg-navy-850">
      <img
        src={article.hero}
        alt=""
        aria-hidden
        {...dimensions(article.hero)}
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
        // The zoom is on the IMAGE and the crop is on the parent, so the picture grows inside a
        // frame that doesn't move — a card that changed size on hover would shove its neighbours.
        className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
      />
    </div>
  )
}
