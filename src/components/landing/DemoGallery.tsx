import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Container } from '../layout/Container'
import { BandHeading } from './Band'
import { VideoSlot } from './VideoSlot'
import { GALLERY_DEMOS } from './demos'
import { useReveal, revealCls } from '../../hooks/useReveal'
import { cn } from '../../lib/cn'

/** Use-case gallery — slots 2 to 5. One tab per go-to-market motion.
 *
 *  Real tabs, not a styled radio group: `role="tablist"` with roving tabindex means one Tab press
 *  enters the group and arrows move within it, instead of four stops on the way down the page.
 *
 *  Only the active panel is mounted. With four <video> elements that matters — mounting all of
 *  them would have the browser fetch four sets of metadata for three panels nobody is looking at. */
export function DemoGallery() {
  const { ref, shown } = useReveal<HTMLDivElement>()
  const [active, setActive] = useState(0)
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([])
  const listRef = useRef<HTMLDivElement>(null)
  const [bar, setBar] = useState({ left: 0, width: 0 })

  // Measure the active tab so the underline can slide to it. Layout effect so the first paint
  // already has the bar in the right place rather than animating in from x=0.
  const measure = useCallback(() => {
    const tab = tabRefs.current[active]
    const list = listRef.current
    if (!tab || !list) return
    const t = tab.getBoundingClientRect()
    const l = list.getBoundingClientRect()
    setBar({ left: t.left - l.left + list.scrollLeft, width: t.width })
  }, [active])

  useLayoutEffect(measure, [measure])

  // Tab widths change with the font and the container, neither of which fires a scroll or a
  // click. ResizeObserver on the list catches both, plus the mobile→desktop reflow.
  useEffect(() => {
    const list = listRef.current
    if (!list || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(measure)
    ro.observe(list)
    return () => ro.disconnect()
  }, [measure])

  const onKeyDown = (e: React.KeyboardEvent) => {
    const last = GALLERY_DEMOS.length - 1
    const next =
      e.key === 'ArrowRight'
        ? active === last
          ? 0
          : active + 1
        : e.key === 'ArrowLeft'
          ? active === 0
            ? last
            : active - 1
          : e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? last
              : null
    if (next === null) return
    e.preventDefault()
    setActive(next)
    tabRefs.current[next]?.focus()
  }

  const demo = GALLERY_DEMOS[active]

  return (
    <section id="demos" className="w-full scroll-mt-24 py-20 sm:py-28">
      <Container wide>
        <div ref={ref} className={revealCls(shown)}>
          <BandHeading
            eyebrow="See it work"
            title="Templates for every need"
            sub="Automate crucial, but time-consuming tasks: outbound, pitchs, quarterly reports."
          />

          <div className="mx-auto mt-10 max-w-5xl">
            {/* Scrolls horizontally below sm rather than wrapping to two rows — a tablist that
                reflows mid-interaction moves the tab out from under the finger that's reaching
                for it. */}
            <div
              ref={listRef}
              role="tablist"
              aria-label="Use cases"
              onKeyDown={onKeyDown}
              className="relative flex gap-1 overflow-x-auto border-b border-white/10 pb-px"
            >
              {GALLERY_DEMOS.map((d, i) => (
                <button
                  key={d.id}
                  ref={(el) => {
                    tabRefs.current[i] = el
                  }}
                  role="tab"
                  id={`demo-tab-${d.id}`}
                  aria-selected={i === active}
                  aria-controls={`demo-panel-${d.id}`}
                  tabIndex={i === active ? 0 : -1}
                  onClick={() => setActive(i)}
                  className={cn(
                    'shrink-0 px-4 py-3 text-sm font-medium whitespace-nowrap transition-colors',
                    'focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60',
                    i === active ? 'text-white' : 'text-slate-400 hover:text-slate-200',
                  )}
                >
                  {d.tab}
                </button>
              ))}
              <span
                aria-hidden
                className="bg-gradient-brand absolute bottom-0 h-0.5 transition-all duration-300 ease-out"
                style={{ left: bar.left, width: bar.width }}
              />
            </div>

            <div
              key={demo.id}
              role="tabpanel"
              id={`demo-panel-${demo.id}`}
              aria-labelledby={`demo-tab-${demo.id}`}
              className="mt-8 opacity-100 transition-opacity duration-300 starting:opacity-0"
            >
              <VideoSlot demo={demo} className="shadow-2xl shadow-black/40" />
              <div className="mt-5 flex flex-col gap-1">
                <h3 className="text-lg font-semibold text-white">{demo.title}</h3>
                <p className="max-w-2xl text-sm/relaxed text-pretty text-slate-400">
                  {demo.caption}
                </p>
              </div>
            </div>
          </div>
        </div>
      </Container>
    </section>
  )
}
