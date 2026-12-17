import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useDismiss, type DismissReason } from '../../hooks/useDismiss'
import { cn } from '../../lib/cn'
import type { NavMenu } from './nav-menus'

/**
 * One hover-dropdown in the marketing banner.
 *
 * Hand-rolled because no menu library is installed, and one dropdown does not justify adding one:
 * relative wrapper, absolute panel, dismiss on outside click or Escape — with hover on top.
 *
 * HOVER IS NOT THE ONLY WAY IN. It opens on pointer enter, but it also toggles on click and can be
 * driven entirely from the keyboard: the trigger is a real `<button>`, the items are real `<Link>`s
 * so Tab walks them, and focus leaving the wrapper closes the panel. A touch device gets no
 * `mouseenter` at all — there, the click path IS the interaction.
 *
 * A DISCLOSURE, NOT AN ARIA MENU — `aria-expanded` + `aria-controls` over a plain `<ul>` of links.
 * It carried `role="menu"`/`role="menuitem"`/`aria-haspopup="menu"` and did not implement any of
 * what those promise: the ARIA menu pattern is a roving tabindex driven by Arrow Up/Down, and
 * declaring it put NVDA and JAWS into that model against a component whose items only move on Tab.
 * Arrow keys did nothing and the fourteen items read as unreachable. The roles were the wrong half
 * to keep — a list of links that Tab walks is exactly what a disclosure describes, and it is what
 * the comment two paragraphs up already said this was.
 *
 * THE TRIGGER IS A LINK WHEN THE MENU HAS A `to` — Resources, which has an index page at
 * `/resources`; Platform, Solutions and Downloads have none and keep the button. That branch is a
 * link rather than a disclosure and is marked up as one, so it carries `aria-controls` without
 * `aria-expanded`; see `to` on the props for what that changes and what it costs, and the note at
 * the trigger itself for why the pair splits.
 */
/**
 * HOVER INTENT, in milliseconds. Both are the wait BEFORE the state flips — the fade itself is on
 * top of these (200ms in, 75ms out; see the panel's classes).
 *
 * `OPEN` is the beat the pointer has to settle for. Without it a cursor travelling across the bar
 * to the Start-app button trips every menu on the way, and each one that opens has to be closed
 * again. `CLOSE` is shorter because you have already decided to leave, but it isn't zero: the
 * pointer clips a corner of the panel on its way to an item, and closing on that frame makes the
 * menu feel like it's dodging the cursor.
 */
const HOVER_DELAY = { open: 220, close: 80 }

export function NavDropdown({
  menu,
  className,
  to,
}: {
  menu: NavMenu
  className?: string
  /**
   * The section's INDEX PAGE, which makes the trigger a link to it. Omitted for a menu with no
   * index — the trigger stays a `<button>` that toggles, exactly as it was.
   *
   * WHY IT IS WORTH THE COMPLICATION. Every anchor in this panel is sealed inside `invisible
   * opacity-0` and `aria-hidden` while closed, which is fine for discovery (the panel is always
   * mounted, so the hrefs are in the served HTML) and close to worthless for ranking. The trigger
   * is the one part of this component that is plainly visible on every page of the site, so making
   * it a real link is what finally gives the section a visible inbound anchor.
   *
   * WHAT IT COSTS, AND WHAT PAYS FOR IT. Enter on a focused link navigates rather than toggling, so
   * the click path that used to open the panel from the keyboard is gone. `onFocus` below opens it
   * instead — and ONLY in this branch, because in the button branch Enter still toggles and
   * opening on focus would make the first Enter close what focus had just opened. The net for a
   * keyboard reader is better than before: Tab reveals the panel with no keystroke at all, Tab
   * again walks the items, Enter on the trigger goes to the index that lists the same items.
   *
   * A POINTER-ONLY DEVICE AT `lg`+ (a touch laptop) gets no `mouseenter`, so a tap on the trigger
   * navigates instead of opening the panel. That is the trade, and it lands well: the page it
   * arrives at lists everything the panel would have shown. Below `lg` none of this applies —
   * `MobileNav` renders the same menus as accordions, with the index as their first row.
   */
  to?: string
}) {
  const [open, setOpen] = useState(false)
  const wrap = useRef<HTMLDivElement>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const { pathname } = useLocation()
  // Per-instance, because three of these render side by side in the banner and `aria-controls`
  // has to name one panel rather than whichever one sorted first in the document.
  const panelId = useId()

  // Whichever element this instance rendered as its trigger, so Escape can hand focus back to it.
  // A CALLBACK REF rather than the object form: the two branches below are an `<a>` and a
  // `<button>`, and one `RefObject<HTMLElement>` is assignable to neither one's `ref` prop.
  const trigger = useRef<HTMLElement | null>(null)
  const captureTrigger = (el: HTMLElement | null) => {
    trigger.current = el
  }

  // Set for exactly the duration of the `focus()` call below — see `close`. `focusin` is
  // dispatched synchronously by `focus()`, so the wrapper's `onFocus` reads this while it is true
  // and never sees it afterwards. A ref rather than state because nothing renders from it and a
  // re-render between the two lines would defeat the point.
  const restoringFocus = useRef(false)

  // WHERE FOCUS GOES WHEN THE PANEL IS DISMISSED, which is a real hazard here and not a nicety.
  // The panel is always mounted and hidden with `visibility: hidden`; hiding an element that
  // CONTAINS the focused node doesn't move focus somewhere sensible, it drops it — the browser
  // blurs to `<body>`, so a keyboard reader who pressed Escape on a panel link lands back at the
  // top of the document and re-tabs the whole banner to get where they were.
  //
  // ESCAPE ONLY (see `DismissReason`). An outside mousedown already says where focus is headed and
  // the browser sends it there on the up-stroke; pulling it to the trigger first would be a fight
  // over it that the pointer wins anyway.
  //
  // The `restoringFocus` guard is what stops this from undoing itself: `trigger.current.focus()`
  // fires `focusin`, which bubbles to the wrapper's `onFocus`, which in the link branch reopens
  // the panel — Escape would close it and immediately open it again, in one batch, with `open`
  // ending up true.
  const close = useCallback((reason: DismissReason) => {
    setOpen(false)
    if (reason !== 'escape') return

    const active = document.activeElement
    if (active === trigger.current || !wrap.current?.contains(active)) return

    restoringFocus.current = true
    trigger.current?.focus()
    restoringFocus.current = false
  }, [])
  useDismiss(open, close, wrap)

  // Named once: the route items and the download items are the same row, and only the element
  // differs (see the note at the anchor below).
  const itemCls =
    'block rounded-lg px-3 py-2 text-sm text-slate-300 transition-colors hover:bg-white/5 hover:text-white'

  // ONE timer for both directions — you are either on your way in or on your way out, never both,
  // and a single handle means an arrival always cancels a pending departure and vice versa.
  //
  // `useCallback` only so the effects below can depend on it honestly. It touches nothing but a
  // ref, so the empty dep list is not a lie and the identity never changes.
  const cancelPending = useCallback(() => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
  }, [])

  const schedule = (next: boolean) => {
    cancelPending()
    timer.current = setTimeout(
      () => setOpen(next),
      next ? HOVER_DELAY.open : HOVER_DELAY.close,
    )
  }

  useEffect(() => cancelPending, [cancelPending])

  // Navigating away closes it. Without this, clicking an item leaves the panel hanging open over
  // the page it just took you to, because nothing else about the component changed.
  //
  // IT MUST ALSO CANCEL, and `setOpen(false)` alone did not. Closing an open panel was only half
  // the job: the other half is a panel that is still 220ms from opening. Hovering a trigger and
  // clicking through before the delay elapses left that timer armed, and `useDismiss` could not
  // catch it either — that one only listens while `open` is already true, and this is precisely
  // the window where it isn't. The menu then popped open by itself on the page the reader had just
  // arrived at, over content they were already reading, with no pointer anywhere near the banner.
  useEffect(() => {
    cancelPending()
    setOpen(false)
  }, [cancelPending, pathname])

  return (
    <div
      ref={wrap}
      className="relative"
      onMouseEnter={() => schedule(true)}
      onMouseLeave={() => schedule(false)}
      // Keyboard's equivalent of mouseenter, and ONLY in the link branch — see `to` above for why
      // the button branch must not have it. IMMEDIATE, with no hover delay: the delay exists to
      // tell a deliberate hover from a cursor crossing the bar, and focus is already deliberate.
      // `focusin` bubbles, so this also fires as Tab moves between the panel's own items; setting
      // an already-true state there is a no-op, and it is what stops the `onBlur` below from
      // racing it.
      //
      // The one focus it must NOT act on is the one `close` performs itself — see the guard there.
      onFocus={
        to
          ? () => {
              if (restoringFocus.current) return
              cancelPending()
              setOpen(true)
            }
          : undefined
      }
      // Keyboard's equivalent of mouseleave. `focusout` bubbles (`blur` doesn't), and
      // `relatedTarget` is where focus is going — still inside means a Tab between items.
      //
      // Cancels first, for the same reason the `pathname` effect does: leaving has to beat a
      // scheduled arrival, or the panel opens behind focus that has already gone elsewhere.
      onBlur={(event) => {
        if (event.currentTarget.contains(event.relatedTarget as Node | null)) return
        cancelPending()
        setOpen(false)
      }}
    >
      {/* No chevron. The label alone is the trigger — `aria-expanded` and `aria-controls` are what
          announce that it reveals something, and they do that for the readers a glyph never
          reaches. */}
      {/* `aria-controls` ON BOTH BRANCHES, `aria-expanded` ONLY ON THE BUTTON. The relationship is
          worth stating either way — the attribute describes a widget the element controls, not the
          element's own role, and it is valid on a link.
          `aria-expanded` is a different promise: it says THIS element expands and collapses the
          thing it names. On the button that is exactly true. On the link it is not — Enter
          navigates to `/resources`, and the panel is opened by hover and by focus instead. Carrying
          it there announced "collapsed" at the instant focus landed (the `onFocus` that opens the
          panel has not rendered yet) and then offered no way to expand what it had just called
          collapsed. A link that says nothing about expansion is the honest half to keep: the panel
          is open by the time the reader Tabs into it, and its `aria-label` names the trigger it
          belongs to. */}
      {to ? (
        // Navigates; the panel is opened by hover and by focus instead. `cancelPending` so a click
        // landing inside the 220ms hover delay doesn't leave a timer armed to open the panel on
        // the page it just navigated to — the same hazard the `pathname` effect above covers for
        // the arrival, caught here on the way out.
        //
        // AND IT CLOSES, which the `pathname` effect cannot do for the one destination that
        // matters most here: itself. Activating this trigger while already on `/resources` is a
        // navigation to the current path, so `pathname` never changes and that effect never runs —
        // while the activation's OWN focus has just opened the panel through `onFocus`. The result
        // was a menu hanging over the index page it points at, indefinitely: there is no pointer
        // to leave and trigger `mouseleave`, which is why this bites touch at `lg`+ hardest, the
        // exact case `to` above says should navigate INSTEAD of opening the panel. Closing on
        // activation makes that true, and is a no-op on every other path, where the effect
        // would close it a moment later anyway.
        <Link
          to={to}
          ref={captureTrigger}
          onClick={() => {
            cancelPending()
            setOpen(false)
          }}
          aria-controls={panelId}
          className={cn('cursor-pointer', className)}
        >
          {menu.label}
        </Link>
      ) : (
        <button
          type="button"
          ref={captureTrigger}
          // Click is IMMEDIATE — no hover delay. The delay is there to tell a deliberate hover from
          // a cursor passing through; a click is already unambiguous, and making it wait for the
          // same beat would just read as lag. It also cancels whatever the pointer had scheduled,
          // so a click landing mid-delay doesn't get undone a moment later.
          onClick={() => {
            cancelPending()
            setOpen((v) => !v)
          }}
          aria-expanded={open}
          aria-controls={panelId}
          className={cn('cursor-pointer', className)}
        >
          {menu.label}
        </button>
      )}

      {/* ALWAYS MOUNTED, hidden by `invisible` rather than unmounted by `open &&`. Two reasons:
          a panel that unmounts can't fade OUT, and the items are links — mounted, they ship in
          the prerendered HTML, so a crawler that never runs a line of JavaScript still sees the
          content library. `visibility: hidden` is what keeps that honest: it takes the links out
          of the tab order and out of hit-testing, so nothing here is reachable while closed.

          `pt-2` on the POSITIONED wrapper, not `mt-2` on the panel: the visual gap has to be part
          of the hoverable area or the pointer leaves the menu in the space between the trigger
          and the panel and it shuts under them. */}
      <div
        id={panelId}
        className={cn(
          'absolute top-full left-0 pt-2',
          // Asymmetric on purpose. Opening is the thing you're waiting for, so it eases in over
          // 200ms; closing is the thing you've already decided, so it's gone in 75. A close that
          // takes as long as an open reads as the menu lagging behind the cursor.
          //
          // `visibility` is in the transition alongside `opacity` and that is load-bearing:
          // per spec it interpolates as a step that holds the VISIBLE end for the whole duration.
          // So on the way in it turns visible immediately and the opacity does the work, and on
          // the way out it stays visible while fading and only flips hidden at the end. Animating
          // opacity alone would leave a fully transparent panel eating clicks underneath it.
          'transition-[opacity,visibility]',
          open
            ? 'visible opacity-100 duration-200 ease-out'
            : 'invisible opacity-0 duration-75 ease-in',
        )}
        // The reduced-motion guard in index.css collapses transition-duration globally, which
        // turns both of these into an instant swap. That is the correct behaviour, not a bug.
        aria-hidden={!open}
      >
        {/* OPAQUE FILL, deliberately — no `/85` + `backdrop-blur` here. `LandingHeader` puts `backdrop-blur-md` on the <header> once the
            page scrolls, which makes the header a backdrop root; a blurred panel nested inside
            one samples nothing and blurs nothing, leaving the page to read straight through the
            alpha. */}
        {/* A plain list. `aria-label` names it after the trigger that revealed it, which is the
            one thing the dropped `role="menu"` was carrying that was worth keeping. */}
        <ul
          aria-label={menu.label}
          className="min-w-56 rounded-2xl border border-white/10 bg-navy-850 p-2 shadow-xl shadow-black/40"
        >
          {menu.items.map((item) => (
            <li key={item.label}>
              {item.to ? (
                <Link
                  to={item.to}
                  className={itemCls}
                >
                  {item.label}
                </Link>
              ) : item.href ? (
                /* A PLAIN ANCHOR, not a `<Link>`, and that is the whole point of the `href` field
                   — see the note on it in `nav-menus.ts`. The download paths are same-origin, so
                   react-router would happily intercept the click and route to a path that matches
                   nothing, and the edge redirect that does the actual work would never run. */
                <a href={item.href} className={itemCls}>
                  {item.label}
                </a>
              ) : (
                /* A planned page. A <span> rather than a disabled <button>: there is nothing to
                   activate, and it stays out of the tab order without needing tabindex. */
                <span className="flex cursor-default items-center justify-between gap-3 rounded-lg px-3 py-2 text-sm text-slate-600">
                  {item.label}
                  <span className="rounded-full border border-white/5 px-1.5 py-0.5 text-3xs tracking-wide text-slate-600 uppercase">
                    Soon
                  </span>
                </span>
              )}
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
