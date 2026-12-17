import {
  Children,
  isValidElement,
  useEffect,
  useRef,
  useState,
  type ComponentPropsWithoutRef,
  type ImgHTMLAttributes,
  type ReactNode,
} from 'react'
import { ImageOff, Play } from 'lucide-react'
import { Link } from 'react-router-dom'
import ReactMarkdown, { type Components, type ExtraProps } from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { dimensions, isVideo, youtubeId, youtubeThumbnail } from '../../lib/articles'
import { cn } from '../../lib/cn'
import { VideoSlot } from '../landing/VideoSlot'

/**
 * The markdown renderer for long-form content.
 *
 * Separate from `LegalPage`'s component map rather than shared with it. A boxed policy card and a
 * page of article prose want different type scales — the legal pages set body text at the size of
 * a form label because they sit inside a plate, and an article sets it at reading size across a
 * 68ch measure — so a shared map would be a map of overrides for one of the two. What IS shared is
 * the approach: element overrides, no `@tailwindcss/typography`.
 *
 * `remark-gfm` is not optional here. `react-markdown` implements CommonMark only, so without it a
 * markdown table renders as literal pipe characters — and the `table` overrides below would never
 * run. Strikethrough and bare-URL autolinks come with it.
 *
 * EVERY OVERRIDE SPREADS `rest` FIRST AND MERGES ITS OWN `className` OVER IT WITH `cn`. The other
 * order — `className` then `{...rest}` — looks harmless and silently loses the styling, because
 * react-markdown passes a `className` of its own down from the hast node and React keeps the LAST
 * value for a repeated prop. A fenced ```ts block gives its `<code>` `language-ts`, which is what
 * used to strip the inline-code styling off every block. `remark-gfm` widens the blast radius:
 * a task list sets `contains-task-list` on the `<ul>` and `task-list-item` on each `<li>`, so the
 * list rules went with them. `cn` rather than a template join so a real hast class (a footnote's
 * `data-footnote-ref`, a future `language-*` for highlighting) survives alongside ours.
 */

/** Flatten a heading's rendered children back to a string, for the anchor id. Uses React's own
 *  children rather than the hast node so this file needs no `hast` types — they're a transitive
 *  dependency of react-markdown and aren't resolvable from the top level under pnpm. */
function textOf(children: ReactNode): string {
  return Children.toArray(children)
    .map((child) => {
      if (typeof child === 'string' || typeof child === 'number') return String(child)
      if (isValidElement(child)) return textOf((child.props as { children?: ReactNode }).children)
      return ''
    })
    .join('')
}

const slugify = (text: string): string =>
  text
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')

const caption = 'mt-3 text-center text-xs/relaxed text-slate-500'

/** The frame a still is drawn in — the article's figure treatment, and the one `scripts/og/card.css`
 *  copies for the share cards so a card and the page it links to are the same picture. Shared by
 *  the body's figures and by the lead image, which are the same object at two sizes.
 *
 *  ON THE WRAPPER, not on the `<img>`, so the frame is a box the skeleton and the failure notice
 *  can be positioned inside of. `overflow-hidden` is what keeps the picture's square corners from
 *  poking out past the rounded ones now that it is a child rather than the bordered element. */
const stillCls = 'relative w-full overflow-hidden rounded-xl border border-white/10 bg-slate-800'

/**
 * A still, with something to look at while the file is in flight.
 *
 * The reserved box was already correct — `dimensions` has been putting `width`/`height` on the
 * element since the layout-shift fix — but a correctly reserved box that is EMPTY is what a reader
 * on a slow connection actually saw: a tall slab of flat navy with the alt text stranded in the
 * top-left corner, indistinguishable from a picture that is never coming. This says which of the
 * two it is.
 *
 * THE IMAGE IS NEVER HIDDEN BY STATE, and that constraint is what shapes the rest. These pages are
 * prerendered (`src/prerender/entry.tsx`) so they read without JavaScript, and the obvious version
 * of this component — `opacity-0` until an `onLoad` handler flips it — ships HTML whose lead image
 * is transparent and stays that way for anyone whose JS never runs. So the skeleton sits BEHIND the
 * picture and the picture paints over it; JavaScript only ever *removes* the skeleton, and its
 * absence costs a pulse that outlives the load rather than a hero that never appears.
 *
 * `img.complete` IN THE EFFECT, not `onLoad` alone. A cached image — the second article a reader
 * opens, or a bfcache restore — can finish decoding before React attaches the handler, and then
 * `onLoad` never fires and the skeleton pulses forever underneath a perfectly visible picture.
 * `naturalWidth` is what separates a decoded image from a failed one; both report `complete`.
 *
 * `text-transparent` SUPPRESSES THE BROWSER'S ALT-TEXT FALLBACK — the corner text in the report
 * that prompted this. The words are worth showing while there is no picture; what was wrong with
 * them was the placement, top-left in whatever type the surrounding prose happened to set. So the
 * browser's version is hidden and the same string is printed by the overlay below, centred under
 * the indicator, where it reads as a caption for the thing that has not arrived yet.
 *
 * The aspect ratio is set on the wrapper as well as on the element, BUT ONLY UNTIL THE FILE LANDS.
 * A broken image is the one case where the `width`/`height` box is not guaranteed — a browser may
 * collapse the element to whatever the alt text needs, which would squash the failure notice into a
 * sliver — so the frame states the ratio itself while it has nothing to measure. It then drops it,
 * because `overflow-hidden` turns a wrong ratio into a silent crop: if the `?w=&h=` in the src ever
 * disagrees with the file (nothing verifies that; `articles.test.ts` only checks the params exist),
 * a loaded picture must be free to size the frame rather than be cut to fit it.
 */
function Still({ src, alt, priority }: { src: string; alt: string; priority?: boolean }) {
  const box = dimensions(src)
  const [status, setStatus] = useState<'pending' | 'loaded' | 'error'>('pending')
  const ref = useRef<HTMLImageElement>(null)

  useEffect(() => {
    const img = ref.current
    if (!img?.complete) return setStatus('pending')
    setStatus(img.naturalWidth > 0 ? 'loaded' : 'error')
  }, [src])

  return (
    <div
      className={stillCls}
      style={
        status !== 'loaded' && box.width && box.height
          ? { aspectRatio: `${box.width} / ${box.height}` }
          : undefined
      }
    >
      {/* TWO BRAND GLOWS, BLEEDING IN FROM OPPOSITE CORNERS. The first version of this was an even
          white wash across the whole box, which is the textbook skeleton and was almost invisible
          against a `bg-navy-950/60` slab — a flat rectangle that got very slightly lighter. Light
          has to come from somewhere to read as light: two blurred discs hung off the corners give
          the frame a diagonal, and the brand ramp says the site is doing something rather than that
          a grey component is missing.

          `overflow-hidden` on the frame is what makes the negative insets work — each disc is
          larger than the corner it sits in and is cropped to the rounded rectangle.

          `animate-pulse` rather than a bespoke glow keyframe, on purpose: the global reduced-motion
          guard in `index.css` freezes every animation EXCEPT `animate-spin` and `animate-pulse`,
          which it exempts because they report state rather than decorate. This is the loading
          indicator, so it belongs on the exempt side — a custom keyframe would be frozen flat and
          hand those readers back the dead slab. The two durations are deliberately coprime-ish so
          the discs drift out of phase instead of strobing in unison. */}
      {status === 'pending' && (
        <span aria-hidden>
          <span className="absolute top-[-25%] left-[-12%] h-[80%] w-[55%] animate-pulse rounded-full bg-accent/35 blur-3xl [animation-duration:2.4s]" />
          <span className="absolute right-[-12%] bottom-[-25%] h-[80%] w-[55%] animate-pulse rounded-full bg-accent/30 blur-3xl [animation-duration:3.1s]" />
        </span>
      )}

      {/* One centred stack for both waiting states, so a load that fails is the same object with a
          different verb rather than a second layout. `aria-hidden` on the whole thing: every word
          in it is either decoration or the `alt` string that the `<img>` below is already
          announcing, and a screen reader should hear that description once.

          NO SPINNER WHILE PENDING. The glows behind this already say work is in flight, and they
          say it across the whole frame; a second indicator stacked in the middle of them was two
          answers to one question. The failure mark stays, because that state has nothing else
          reporting it — the glows are gone by then, and without a mark the notice reads as a
          caption under a blank box. */}
      {status !== 'loaded' && (alt || status === 'error') && (
        <span
          aria-hidden
          className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-8 text-center"
        >
          {status === 'error' && <ImageOff className="size-6 text-slate-600" />}
          {/* The alt text, promoted out of the corner. This is the text in the report: the browser
              was rendering it as its own fallback, stranded top-left in whatever the surrounding
              type happened to be. It is a description written for someone who cannot see the
              picture — which, until the file lands, is everyone — so it is worth showing. It just
              needs to be placed as a caption under the indicator rather than leaked as furniture,
              which is also why `text-transparent` on the `<img>` suppresses the browser's version. */}
          {alt && (
            <span
              className={cn(
                'max-w-sm text-xs/relaxed text-balance',
                status === 'pending' ? 'text-slate-400' : 'text-slate-500',
              )}
            >
              {alt}
            </span>
          )}
        </span>
      )}

      <img
        ref={ref}
        src={src}
        alt={alt}
        {...box}
        loading={priority ? 'eager' : 'lazy'}
        {...(priority ? FETCH_PRIORITY_HIGH : { decoding: 'async' as const })}
        onLoad={() => setStatus('loaded')}
        onError={() => setStatus('error')}
        className={cn(
          'relative block h-auto w-full text-transparent',
          // THE ONE STATE THAT MAY HIDE THE ELEMENT, and it is safe for the same reason the others
          // are not: `error` is only ever reached by an `onError` handler, so reaching it is proof
          // JavaScript ran. A reader without it stays on `pending` forever and keeps a visible
          // `<img>`. What this buys is the broken-image glyph Chrome paints for a failed request,
          // which would otherwise sit on top of the notice underneath it.
          status === 'error' && 'opacity-0',
        )}
      />
    </div>
  )
}

/**
 * The LEAD IMAGE, at the top of the page.
 *
 * The same artwork the article's share card is built around (see `scripts/og/`), so a reader who
 * arrives from an unfurl lands on the picture they clicked rather than on a wall of prose.
 *
 * NOT `loading="lazy"`, which is the one thing that separates it from `Media` below. This is the
 * page's LCP element: it is above the fold by definition, so deferring it delays the very paint the
 * measurement is taken from. It is also the reason the dimensions are not optional — the image sits
 * between the lede and the first paragraph, and a hero that arrives late without a reserved box
 * pushes the whole article down the page while somebody is reading the opening line.
 *
 * `key={src}` IS LOAD-BEARING, and is not the list key it looks like. Every article renders this
 * element at the same place in the tree, so on a client-side hop from one article to the next React
 * reconciles it as the SAME `<img>` and only assigns a new `src` — and a browser keeps painting the
 * bitmap it already has until the new one decodes. The reader gets the previous article's picture
 * under the new article's headline, which then swaps a moment later. Keying on the src makes them
 * two different elements, so the old node is removed and the new one shows the skeleton until the
 * right file lands. It now also resets `Still`'s status, which is the second reason to keep it.
 */
export function ArticleHero({ src, alt }: { src: string; alt: string }) {
  return <Still key={src} src={src} alt={alt} priority />
}

/**
 * `fetchpriority="high"` on the lead image.
 *
 * NOT THE SAME THING AS `loading="eager"`, which is only the absence of deferral: the request is
 * made during the initial scan, and then queued behind the stylesheet, the module script and every
 * other image at the browser's default `low` priority for an `<img>`. This raises it, which is the
 * whole point for the one element the page's LCP is measured from.
 *
 * SPELLED LOWERCASE, deliberately. React 18 has no `fetchPriority` in its attribute table, so the
 * camelCase form is an unknown prop: it reaches the DOM identically (HTML attribute names are
 * case-insensitive) but logs a warning on every article render in dev. `@types/react` types only
 * the camelCase spelling, which is what the cast is for. Both halves go away under React 19, where
 * the prop is first-class and this becomes a plain `fetchPriority="high"`.
 *
 * CAST TO THE ONE PROPERTY, not to `ImgHTMLAttributes`. The wider type would let anything added
 * here spread silently over the `src`, `alt` and `width`/`height` set before it at the call site,
 * with no error to show for it — a hole with no upside, since this object holds exactly one
 * attribute and always will.
 */
const FETCH_PRIORITY_HIGH = { fetchpriority: 'high' } as unknown as Pick<
  ImgHTMLAttributes<HTMLImageElement>,
  'fetchPriority'
>

/**
 * A YouTube video that costs nothing until it is asked for.
 *
 * WHAT LOADS WITH THE PAGE is one lazy WebP from this site (`youtubeThumbnail`) under a play
 * button. YouTube's player is around a megabyte of script and opens connections to half a dozen
 * Google hosts; embedding it up front would make every article with a video heavier than the rest
 * of the page put together, for a reader who may never press play. The iframe only exists after
 * the press.
 *
 * IT IS A REAL LINK UNTIL THEN, to the video on YouTube. The pages are prerendered and must work
 * without JavaScript, and a `<button>` with no script behind it is a dead control — so the cover
 * is an `<a>` that the click handler takes over. Without JavaScript, or with a modifier held (a
 * reader opening it in a new tab on purpose), the link does what links do.
 *
 * `youtube-nocookie.com` is YouTube's privacy-enhanced mode: no tracking cookies are set until
 * playback starts, which by construction is only ever after the reader asked for it. `autoplay=1`
 * is what makes the one press both load and start the player — a browser allows it here because
 * it follows a click — and `rel=0` keeps the end screen's suggestions to this channel.
 *
 * Focus moves INTO the player when it mounts. The link that had focus has just been removed from
 * the document, and without this a keyboard user's focus falls back to `<body>` and the next Tab
 * starts from the top of the page.
 */
function YouTube({ id, title, caption: text }: { id: string; title: string; caption?: string }) {
  const [playing, setPlaying] = useState(false)
  const player = useRef<HTMLIFrameElement>(null)

  useEffect(() => {
    if (playing) player.current?.focus()
  }, [playing])

  return (
    <figure className="my-10">
      <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-white/10 bg-slate-800">
        {playing ? (
          <iframe
            ref={player}
            src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`}
            title={title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
            className="absolute inset-0 size-full"
          />
        ) : (
          <a
            href={`https://www.youtube.com/watch?v=${id}`}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(event) => {
              if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
              event.preventDefault()
              setPlaying(true)
            }}
            className="group absolute inset-0 isolate block focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 focus-visible:ring-inset"
          >
            {/* Decorative: the link's own name below says what it is, and the thumbnail is a
                picture OF that — announcing both reads the title twice. */}
            <img
              src={youtubeThumbnail(id)}
              alt=""
              width={1280}
              height={720}
              loading="lazy"
              decoding="async"
              className="size-full object-cover transition duration-300 group-hover:scale-[1.02]"
            />
            {/* `isolate` on the <a> above is LOAD-BEARING for this layer. Without it the multiply
                blends against the whole page, and Chromium then drops the article text out of
                the fixed header's `backdrop-filter`: the waves still blur, the prose shows through
                sharp. Isolating confines the blend to the thumbnail, which is all it's for. */}
            <span
              aria-hidden
              className="absolute inset-0 bg-accent opacity-0 mix-blend-multiply transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100"
            />
            <span aria-hidden className="absolute inset-0 grid place-items-center">
              <span className="grid size-16 place-items-center rounded-full border border-white/20 bg-black/70 text-white shadow-2xl shadow-black/50 transition group-hover:scale-110 group-hover:bg-black/85 sm:size-20">
                <Play className="size-7 translate-x-0.5 fill-current sm:size-8" />
              </span>
            </span>
            {/* aria-hidden: the sr-only name below already reads the title. */}
            <span
              aria-hidden
              className="absolute inset-x-0 bottom-0 translate-y-2 p-4 text-left text-base font-semibold text-balance text-white opacity-0 drop-shadow-[0_2px_8px_rgb(0_0_0/0.6)] transition duration-300 group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100 sm:p-6 sm:text-xl"
            >
              {title}
            </span>
            <span className="sr-only">Play video: {title}</span>
          </a>
        )}
      </div>
      {text && <figcaption className={caption}>{text}</figcaption>}
    </figure>
  )
}

/**
 * One markdown syntax, three elements.
 *
 * `![alt](path)` is how an author writes a still, a clip and a YouTube video; the src decides which
 * one renders. That keeps the authoring surface to the thing markdown already has, rather than raw
 * HTML — `rehype-raw` is deliberately absent, so an author can't step outside the design system
 * with an inline `<video>` or an iframe. The YouTube iframe is not an exception to that: it is
 * built here, from an id `youtubeId` recognised, pointing at one host. An author supplies a link,
 * never markup.
 *
 * `alt` and the markdown title do different jobs and are both worth having: alt is the description
 * for someone who can't see the image, the title is the caption everyone reads.
 */
function Media({ src, alt, title }: { src: string; alt: string; title?: string }) {
  const file = src.replace(/\?.*$/, '')

  // Keyed by the id for the reason `Still` is keyed by its src: across a client-side hop between
  // two articles with an embed at the same depth, React would otherwise keep the first one's
  // player running under the second one's caption.
  const youtube = youtubeId(src)
  if (youtube) return <YouTube key={youtube} id={youtube} title={alt} caption={title} />

  if (isVideo(src)) {
    return (
      <figure className="my-10">
        {/* VideoSlot already solves this frame: 16:9, muted autoplay, and a real always-visible
            pause button rather than a click target on the video itself (see the note in that
            file — it's WCAG 2.2.2, not decoration). The poster is picked up by convention from
            the sibling .webp, the same pairing `public/demos/` uses. */}
        <VideoSlot
          demo={{
            id: file,
            tab: '',
            title: alt,
            caption: title ?? '',
            src: file,
            poster: file.replace(/\.(mp4|webm)$/i, '.webp'),
          }}
        />
        {title && <figcaption className={caption}>{title}</figcaption>}
      </figure>
    )
  }

  return (
    <figure className="my-10">
      {/* `key={src}` FOR THE SAME REASON `ArticleHero` CARRIES ONE — read the note there. It is not
          a list key: two articles whose bodies put a figure at the same depth reconcile it as one
          `<img>` across a client-side hop, and the browser keeps painting the bitmap it already has
          until the new file decodes. The reader gets the previous article's picture under this
          article's caption. Today's three articles don't collide, so this is a guard rather than a
          fix, and it is the cheap half of the pair — the expensive half is finding it later. */}
      <Still key={src} src={src} alt={alt} />
      {title && <figcaption className={caption}>{title}</figcaption>}
    </figure>
  )
}

/**
 * `#` and `##` are the same element.
 *
 * h1 is the masthead's job (see ArticleView) — a second one in the body would give the page two
 * top-level headings, which is a real outline bug rather than a style preference. Anything the
 * author writes as `#` is demoted to the h2 rank it actually occupies, which means the two
 * overrides are one implementation rather than two copies that drift the first time the heading
 * scale or the scroll margin moves.
 */
const heading2 = ({ node, children, ...rest }: ComponentPropsWithoutRef<'h2'> & ExtraProps) => (
  <h2
    {...rest}
    id={slugify(textOf(children))}
    className={cn(
      rest.className,
      'mt-14 mb-4 scroll-mt-24 text-2xl font-bold tracking-tight text-balance text-white sm:text-3xl',
    )}
  >
    {children}
  </h2>
)

const linkCls = 'text-accent underline underline-offset-2 hover:text-white'

/** A root-relative href that names a FILE rather than a route — `/media/…/safe-area.svg`,
 *  `/og.webp`. Matched by the extension on the last segment, which is what separates the two: every
 *  route on this site is extensionless and everything servable from `public/` has one.
 *
 *  These must NOT become `<Link>`s. React Router would treat one as a client navigation, no
 *  `<Route>` would match, and `App`'s `*` redirect would drop the reader on the landing page
 *  instead of fetching the file. `articles.test.ts` explicitly permits them — it skips `/media/`
 *  when proving every internal link resolves to a page — so the renderer has to permit them too,
 *  or the test blesses a link the page then breaks.
 *
 *  THE QUERY AND HASH COME OFF FIRST, and that is the whole reason this is a function rather than
 *  the bare regex it used to be. The pattern was unanchored, so it found its extension ANYWHERE in
 *  the href — including inside a fragment, where a dot is just a character in a heading id.
 *  `/resources/guide#fig.1a` read as a file and shipped as a plain `<a>`, which tears the SPA down
 *  and re-boots the bundle to reach a page React already had. The test could never catch it,
 *  because line for line it is the strip below (`link.replace(/[?#].*$/, '')`) that it runs before
 *  resolving a link to a page — so the two now agree by construction: whatever the test resolves as
 *  a route is what this sees. Anchoring to `$` after the strip is what confines the extension to
 *  the last segment; `[a-z0-9]` can't match a `/`, so no earlier segment can supply it. */
const ASSET_HREF = /\.[a-z0-9]{2,5}$/i

const isAssetHref = (href: string): boolean => ASSET_HREF.test(href.replace(/[?#].*$/, ''))

/**
 * The INLINE overrides — the subset of the map that applies to a run of text rather than to a
 * block. Spread into the body's map below and reused whole by `InlineMarkdown`, so the lede and
 * the prose style a link, a `code` span or a bold word identically rather than from two lists that
 * drift.
 */
const inline: Components = {
  /**
   * Four shapes, decided by the href — the same split `MarketingLink` makes for the nav.
   *
   * A ROOT-RELATIVE href is a route. Rendered as a bare `<a>` it tears the SPA down and re-boots
   * the whole bundle plus the article chunk to reach a page React already has — and the articles
   * cross-link each other constantly, so that was the common path, not the edge one. `//` is
   * excluded because a protocol-relative URL is somebody else's host, not a path here, and
   * `ASSET_HREF` is excluded because a file is not a route (see above).
   *
   * A `#anchor` stays a plain anchor: it names a heading on this page (`slugify` above is what
   * puts the ids there) and must not become a navigation.
   *
   * ANYTHING ELSE LEAVES THE SITE, so it opens in a new tab with `rel="noopener noreferrer"` —
   * the same treatment every outbound link in `Footer` and `ContentCta` already gets. `noopener`
   * is the load-bearing half: without it the opened page gets a live handle on `window.opener`.
   * A same-origin asset is deliberately not in this group: it stays in the tab, like any download.
   */
  a: ({ node, href, ...rest }) => {
    if (href?.startsWith('/') && !href.startsWith('//') && !isAssetHref(href))
      return <Link {...rest} to={href} className={cn(rest.className, linkCls)} />

    const offSite = !!href && !href.startsWith('#') && !href.startsWith('/')
    return (
      <a
        {...rest}
        href={href}
        {...(offSite && { target: '_blank', rel: 'noopener noreferrer' })}
        className={cn(rest.className, linkCls)}
      />
    )
  },
  strong: ({ node, ...rest }) => (
    <strong {...rest} className={cn(rest.className, 'font-semibold text-white')} />
  ),
  em: ({ node, ...rest }) => (
    <em {...rest} className={cn(rest.className, 'text-slate-200 italic')} />
  ),
  // Inline code. The `[&_code]` reset on `pre` below undoes this for block code, so one override
  // covers both without needing to sniff which context it's in. A fenced block's `language-*`
  // rides along in `rest.className` — which is exactly why it is merged rather than overwritten.
  //
  // The `in-[a]` half drops the chip when the span sits INSIDE a link. A pill has a background and
  // horizontal padding; a link has an underline running the full width of its text. Nested, the
  // underline cuts across the box and the padding blows the word spacing out either side, and
  // since the chip's colour and the link's are now the same cyan the box distinguishes nothing
  // it costs. Inheriting leaves the monospace face as the only marker, which is the whole job.
  code: ({ node, ...rest }) => (
    <code
      {...rest}
      className={cn(
        rest.className,
        'rounded-sm bg-white/8 px-1.5 py-0.5 font-mono text-[0.875em] text-accent',
        'in-[a]:bg-transparent in-[a]:p-0 in-[a]:text-inherit',
      )}
    />
  ),
}

const components: Components = {
  ...inline,
  h1: heading2,
  h2: heading2,
  h3: ({ node, children, ...rest }) => (
    <h3
      {...rest}
      id={slugify(textOf(children))}
      className={cn(
        rest.className,
        'mt-10 mb-3 scroll-mt-24 text-lg font-semibold text-balance text-slate-100 sm:text-xl',
      )}
    >
      {children}
    </h3>
  ),
  h4: ({ node, children, ...rest }) => (
    <h4
      {...rest}
      className={cn(
        rest.className,
        'mt-8 mb-2 scroll-mt-24 text-base font-semibold text-slate-200',
      )}
    >
      {children}
    </h4>
  ),

  // A figure is block-level and a paragraph can't contain one. Markdown puts a lone image in a
  // paragraph of its own, so without this the figure below nests inside a <p>, which React warns
  // about in dev and the browser silently un-nests in production — splitting the <p> around it
  // and leaving two empty ones behind.
  p: ({ node, children, ...rest }) => {
    const only = node?.children.length === 1 ? node.children[0] : undefined
    if (only?.type === 'element' && only.tagName === 'img') return <>{children}</>
    return (
      <p
        {...rest}
        className={cn(rest.className, 'my-5 text-base/relaxed text-pretty text-slate-300')}
      >
        {children}
      </p>
    )
  },

  ul: ({ node, ...rest }) => (
    <ul
      {...rest}
      className={cn(
        rest.className,
        'my-5 list-disc space-y-2 pl-6 text-base/relaxed text-slate-300',
      )}
    />
  ),
  ol: ({ node, ...rest }) => (
    <ol
      {...rest}
      className={cn(
        rest.className,
        'my-5 list-decimal space-y-2 pl-6 text-base/relaxed text-slate-300',
      )}
    />
  ),
  li: ({ node, ...rest }) => <li {...rest} className={cn(rest.className, 'pl-1 text-pretty')} />,

  hr: ({ node, ...rest }) => (
    <hr {...rest} className={cn(rest.className, 'my-12 border-white/10')} />
  ),

  blockquote: ({ node, ...rest }) => (
    <blockquote
      {...rest}
      className={cn(
        rest.className,
        'my-8 border-l-2 border-accent/50 pl-5 text-base/relaxed text-slate-400 italic',
      )}
    />
  ),

  pre: ({ node, ...rest }) => (
    <pre
      {...rest}
      className={cn(
        rest.className,
        'my-8 overflow-x-auto rounded-xl border border-white/10 bg-navy-950/70 p-5 font-mono text-sm/relaxed text-slate-300 [&_code]:bg-transparent [&_code]:p-0 [&_code]:text-inherit',
      )}
    />
  ),

  // Tables scroll inside their own box. The page must never scroll sideways on a phone, and a
  // four-column table at a 68ch measure will always be wider than one.
  table: ({ node, ...rest }) => (
    <div className="my-8 scrollbar-slim w-full overflow-x-auto rounded-xl border border-white/10">
      <table {...rest} className={cn(rest.className, 'w-full border-collapse text-left text-sm')} />
    </div>
  ),
  thead: ({ node, ...rest }) => <thead {...rest} className={cn(rest.className, 'bg-white/5')} />,
  th: ({ node, ...rest }) => (
    <th
      {...rest}
      className={cn(
        rest.className,
        'border-b border-white/10 px-4 py-3 font-semibold whitespace-nowrap text-white',
      )}
    />
  ),
  td: ({ node, ...rest }) => (
    <td
      {...rest}
      className={cn(rest.className, 'border-b border-white/5 px-4 py-3 align-top text-slate-300')}
    />
  ),

  img: ({ src, alt, title }) =>
    typeof src === 'string' ? <Media src={src} alt={alt ?? ''} title={title} /> : null,
}

export function ArticleBody({ markdown }: { markdown: string }) {
  return (
    <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
      {markdown}
    </ReactMarkdown>
  )
}

/**
 * One run of markdown with NO block wrapper — what the standfirst is rendered through.
 *
 * The lede used to be printed as a raw string in `ArticleView`'s `<p>`, which shipped whatever
 * inline markdown the opening paragraph contained as literal characters: an author writing
 * ``an `.mp4` file`` published the backticks, to readers and to the crawler reading the
 * prerendered HTML alike. `splitStandfirst` already guarantees the block constructs are not here
 * (`NOT_A_PARAGRAPH` is what refuses to lift one out of the body), so the only thing left to
 * render is inline — and there is no reason for it to be a second, worse renderer.
 *
 * `p` UNWRAPS, deliberately: the caller owns the paragraph, because the lede sets its own type
 * scale, and a `<p>` nested inside a `<p>` is invalid HTML that the browser silently splits around
 * — the same trap the body's own `p` override documents for figures.
 */
export function InlineMarkdown({ markdown }: { markdown: string }) {
  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      components={{ ...inline, p: ({ children }) => <>{children}</> }}
    >
      {markdown}
    </ReactMarkdown>
  )
}
