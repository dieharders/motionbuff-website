import { useCallback, useEffect, useRef, useState } from 'react'
import { ChevronDown, Globe, ShieldCheck, Sparkles } from 'lucide-react'
import { useReveal, prefersReducedMotion } from '../../hooks/useReveal'
import { cn } from '../../lib/cn'

/** An example site and the brand it resolves to.
 *
 *  Invented companies, deliberately — a real domain here would read as a customer claim.
 *
 *  The four are picked to be different in KIND, not just in hue: a light corporate sans, a warm
 *  editorial serif, a dark technical mono, and a soft rounded consumer look. Recolouring one
 *  template four times would prove nothing; changing the typeface, the case, the corner radius
 *  AND whether the page is light or dark is what makes "your brand, not our template" visible.
 *
 *  Type is `font-sans | font-serif | font-mono` because those are the three stacks already on the
 *  page — no brand fonts are fetched to render a marketing diagram. */
interface Brand {
  domain: string
  swatches: string[]
  /** Slide surface + text. `paper` is dark for Vestrix on purpose. */
  paper: string
  ink: string
  accent: string
  muted: string
  /** Display treatment: family class + weight/case/tracking. */
  family: string
  display: string
  /** Corner radius is a brand token too — pills read very differently from hard corners. */
  radius: string
  eyebrow: string
  headline: string
  stat: string
  statLabel: string
}

const BRANDS: Brand[] = [
  {
    domain: 'acme.com',
    swatches: ['#1d4ed8', '#0ea5e9', '#f97316', '#111827', '#f5f5f4'],
    paper: '#f5f5f4',
    ink: '#111827',
    accent: '#1d4ed8',
    muted: '#6b7280',
    family: 'font-sans',
    display: 'font-black tracking-tight',
    radius: 'rounded-md',
    eyebrow: 'Q3 review',
    headline: 'Renewals, solved.',
    stat: '41%',
    statLabel: 'higher close rate',
  },
  {
    domain: 'northwind.co',
    swatches: ['#14532d', '#65a30d', '#b45309', '#1c1917', '#faf7ed'],
    paper: '#faf7ed',
    ink: '#1c1917',
    accent: '#14532d',
    muted: '#78716c',
    family: 'font-serif',
    display: 'font-normal tracking-tight',
    radius: 'rounded-none',
    eyebrow: 'Annual letter',
    headline: 'A steady hand.',
    stat: '2.4×',
    statLabel: 'pipeline growth',
  },
  {
    domain: 'vestrix.io',
    swatches: ['#a3e635', '#22d3ee', '#f43f5e', '#0a0a0a', '#e5e5e5'],
    paper: '#0a0a0a',
    ink: '#e5e5e5',
    accent: '#a3e635',
    muted: '#737373',
    family: 'font-mono',
    display: 'font-bold tracking-tight uppercase',
    radius: 'rounded-none',
    eyebrow: 'System status',
    headline: 'Ship faster.',
    stat: '99.9%',
    statLabel: 'uptime',
  },
  {
    domain: 'lumen.studio',
    swatches: ['#E85D4E', '#F2D160', '#8BB4F7', '#1A1A1A', '#FBF7EF'],
    paper: '#FBF7EF',
    ink: '#1A1A1A',
    accent: '#E85D4E',
    muted: '#8a8a8a',
    family: 'font-sans',
    display: 'font-bold tracking-normal',
    radius: 'rounded-2xl',
    eyebrow: 'Spring drop',
    headline: 'Made to be seen.',
    stat: '3×',
    statLabel: 'engagement',
  },
]

type Phase = 'idle' | 'scanning' | 'done'

/** "Paste a URL, get a governed theme" — as something that actually happens rather than a diagram
 *  of something that happens elsewhere.
 *
 *  Pick a site, hit Extract, and the empty brand kit fills in and the blank template restyles
 *  itself in that brand. Changing the site empties both again, so the transformation can be
 *  replayed against a look that is genuinely different from the last one.
 *
 *  It self-runs ONCE when it scrolls into view. A reader who never clicks anything still sees the
 *  claim demonstrated; after that first run the button is theirs. Without that, the section's
 *  resting state for a passive visitor is an empty grey card, which reads as broken rather than
 *  as "before". */
export function BrandKitGraphic() {
  const { ref, shown } = useReveal<HTMLDivElement>()
  const [idx, setIdx] = useState(0)
  const [phase, setPhase] = useState<Phase>('idle')
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const autoRan = useRef(false)

  const b = BRANDS[idx]
  const done = phase === 'done'

  const extract = useCallback(() => {
    clearTimeout(timer.current)
    if (prefersReducedMotion()) {
      setPhase('done')
      return
    }
    setPhase('scanning')
    timer.current = setTimeout(() => setPhase('done'), 900)
  }, [])

  // Auto-run the first time the block is on screen, then never again — the ref survives the
  // re-render that `setPhase` causes, so this can't retrigger when the user resets to 'idle'.
  useEffect(() => {
    if (!shown || autoRan.current) return
    autoRan.current = true
    const t = setTimeout(extract, 450)
    return () => clearTimeout(t)
  }, [shown, extract])

  useEffect(() => () => clearTimeout(timer.current), [])

  const pick = (n: number) => {
    clearTimeout(timer.current)
    setIdx(n)
    setPhase('idle')
  }

  return (
    <div ref={ref} className="flex flex-col gap-4">
      {/* Step 1 — the input */}
      <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-navy-850 px-4 py-3">
        <Globe className="size-4 shrink-0 text-slate-500" aria-hidden />
        {/* A native <select>, styled down to look like part of the URL bar: it gets keyboard
            support, mobile pickers and a real accessible name for free, and index.css already
            forces a dark popup for `select option` on Windows. */}
        <div className="relative flex min-w-0 items-center">
          <select
            value={idx}
            onChange={(e) => pick(Number(e.target.value))}
            aria-label="Example site to extract a brand from"
            className="w-full appearance-none rounded-sm bg-transparent py-1 pr-6 font-mono text-sm text-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
          >
            {BRANDS.map((x, i) => (
              <option key={x.domain} value={i}>
                {x.domain}
              </option>
            ))}
          </select>
          <ChevronDown
            className="pointer-events-none absolute right-1 size-3.5 text-slate-500"
            aria-hidden
          />
        </div>
        <button
          type="button"
          onClick={extract}
          disabled={phase === 'scanning'}
          className="bg-gradient-cta ml-auto inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-white transition hover:brightness-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 disabled:opacity-60"
        >
          <Sparkles className="size-3.5" aria-hidden />
          {phase === 'scanning' ? 'Extracting…' : done ? 'Extract again' : 'Extract brand'}
        </button>
      </div>

      {/* Step 2 — the kit */}
      <div className="relative overflow-hidden rounded-xl border border-white/10 bg-navy-850 p-5">
        {phase === 'scanning' && (
          <span
            className="pointer-events-none absolute inset-y-0 -left-1/3 w-1/3 animate-sweep bg-linear-to-r from-transparent via-white/10 to-transparent"
            aria-hidden
          />
        )}
        <div className="flex items-center justify-between gap-3">
          <p className="text-2xs font-semibold tracking-[0.16em] text-slate-500 uppercase">
            Brand kit
          </p>
          <span
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-3xs font-semibold transition-opacity duration-500',
              done
                ? 'border-emerald-400/25 bg-emerald-400/10 text-emerald-300 opacity-100'
                : 'border-white/10 text-slate-600 opacity-40',
            )}
          >
            <ShieldCheck className="size-3" aria-hidden />
            {done ? 'Brand-locked' : 'No brand yet'}
          </span>
        </div>

        {/* Swatches fill left-to-right on a stagger, so the kit reads as being assembled rather
            than swapped. Empty state is a dashed well, not a grey block — a slot waiting to be
            filled, which is what it is. */}
        <div className="mt-4 flex gap-2">
          {b.swatches.map((c, i) => (
            <span
              key={`${b.domain}-${i}`}
              className={cn(
                'h-9 flex-1 rounded-md border transition-all duration-500',
                done ? 'border-white/10' : 'border-dashed border-white/15',
              )}
              style={{
                backgroundColor: done ? c : 'transparent',
                transitionDelay: `${i * 70}ms`,
              }}
              title={done ? c : undefined}
            />
          ))}
        </div>

        <div className="mt-4 grid gap-3 border-t border-white/5 pt-4 sm:grid-cols-2">
          <div>
            <p className="text-3xs tracking-wider text-slate-600 uppercase">Display</p>
            <p
              className={cn(
                'mt-1 text-xl transition-all duration-500',
                done ? `${b.family} ${b.display} text-white` : 'font-sans text-slate-700',
              )}
            >
              {done ? 'Aa' : '—'}
            </p>
          </div>
          <div>
            <p className="text-3xs tracking-wider text-slate-600 uppercase">Body</p>
            <p
              className={cn(
                'mt-1 text-xl transition-all delay-100 duration-500',
                done ? `${b.family} text-slate-300` : 'font-sans text-slate-700',
              )}
            >
              {done ? 'Aa' : '—'}
            </p>
          </div>
        </div>
      </div>

      {/* Step 3 — the same template, in that brand */}
      <div className="rounded-xl border border-white/10 bg-navy-850 p-4">
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-2xs font-semibold tracking-[0.16em] text-slate-500 uppercase">
            Your template
          </p>
          <p className="font-mono text-3xs text-slate-600">
            {done ? `${b.domain} → applied` : 'awaiting brand'}
          </p>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <Slide brand={b} done={done} kind="cover" />
          <Slide brand={b} done={done} kind="stat" />
        </div>
      </div>
    </div>
  )
}

/** One mini-slide, in two states.
 *
 *  Both states are always in the DOM and cross-faded rather than swapped, so the slide's box never
 *  reflows mid-transition — the branded layer is `absolute` over the skeleton. The surface colour
 *  transitions underneath both, which is what sells "the same slide, restyled" over "a different
 *  picture appeared". */
function Slide({ brand, done, kind }: { brand: Brand; done: boolean; kind: 'cover' | 'stat' }) {
  return (
    <div
      className={cn(
        'relative aspect-video overflow-hidden border transition-all duration-700',
        done ? brand.radius : 'rounded-lg',
        done ? 'border-transparent' : 'border-white/10',
      )}
      style={{ backgroundColor: done ? brand.paper : '#131b30' }}
    >
      {/* Skeleton */}
      <div
        className={cn(
          'absolute inset-0 flex flex-col justify-center gap-2 p-4 transition-opacity duration-500',
          done ? 'opacity-0' : 'opacity-100',
        )}
        aria-hidden
      >
        <span className="block h-1.5 w-1/4 rounded-full bg-white/10" />
        <span className="block h-3 w-3/4 rounded-full bg-white/15" />
        <span className="block h-3 w-1/2 rounded-full bg-white/10" />
      </div>

      {/* Branded */}
      <div
        className={cn(
          'absolute inset-0 flex flex-col justify-center gap-1.5 p-4 transition-opacity delay-200 duration-500',
          done ? 'opacity-100' : 'opacity-0',
        )}
      >
        {kind === 'cover' ? (
          <>
            <p
              className={cn('text-[8px] tracking-[0.18em] uppercase', brand.family)}
              style={{ color: brand.accent }}
            >
              {brand.eyebrow}
            </p>
            <p
              className={cn('text-base/tight', brand.family, brand.display)}
              style={{ color: brand.ink }}
            >
              {brand.headline}
            </p>
            <span
              className="mt-1 block h-[3px] w-8"
              style={{ backgroundColor: brand.accent }}
              aria-hidden
            />
          </>
        ) : (
          <>
            <p
              className={cn('text-3xl/none', brand.family, brand.display)}
              style={{ color: brand.accent }}
            >
              {brand.stat}
            </p>
            <p className={cn('text-[9px]', brand.family)} style={{ color: brand.muted }}>
              {brand.statLabel}
            </p>
            <div className="mt-1.5 flex flex-col gap-1" aria-hidden>
              {[100, 62, 34].map((w) => (
                <span
                  key={w}
                  className="block h-1"
                  style={{ width: `${w}%`, backgroundColor: brand.accent, opacity: w / 140 + 0.25 }}
                />
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
