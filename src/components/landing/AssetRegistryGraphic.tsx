import { useEffect, useState } from 'react'
import {
  AudioLines,
  Box,
  Clapperboard,
  Image,
  LayoutTemplate,
  Search,
  Sparkles,
  type LucideIcon,
} from 'lucide-react'
import { useInView, prefersReducedMotion } from '../../hooks/useReveal'
import { cn } from '../../lib/cn'

interface Asset {
  name: string
  kind: string
  icon: LucideIcon
  tier: 'Free' | 'Pro'
  /** What the agent did to it on its turn in the spotlight — the claim is that a registry asset
   *  is something you change, not a file you drop in as-is. */
  action: 'Edit' | 'Remix' | 'Generate'
  /** The asset's own parameters, shown as they read AFTER the action. */
  params: [string, string][]
}

const ASSETS: Asset[] = [
  {
    name: 'Lower third',
    kind: 'UI',
    icon: LayoutTemplate,
    tier: 'Free',
    action: 'Edit',
    params: [
      ['title', 'Q3 results'],
      ['accent', 'brand'],
      ['length', '4s'],
    ],
  },
  {
    name: 'Launch sting',
    kind: 'Sound',
    icon: AudioLines,
    tier: 'Pro',
    action: 'Remix',
    params: [
      ['tempo', '112 bpm'],
      ['mood', 'confident'],
      ['length', '6s'],
    ],
  },
  {
    name: 'Product turntable',
    kind: '3D',
    icon: Box,
    tier: 'Pro',
    action: 'Generate',
    params: [
      ['model', 'your upload'],
      ['angle', '35°'],
      ['loop', 'yes'],
    ],
  },
  {
    name: 'City b-roll',
    kind: 'Video',
    icon: Clapperboard,
    tier: 'Free',
    action: 'Remix',
    params: [
      ['grade', 'cool'],
      ['crop', '9:16'],
      ['length', '8s'],
    ],
  },
  {
    name: 'Hero backdrop',
    kind: 'Images',
    icon: Image,
    tier: 'Pro',
    action: 'Generate',
    params: [
      ['palette', 'brand'],
      ['style', 'flat'],
      ['size', '4K'],
    ],
  },
  {
    name: 'Chart card',
    kind: 'UI',
    icon: LayoutTemplate,
    tier: 'Free',
    action: 'Edit',
    params: [
      ['series', '3'],
      ['labels', 'on'],
      ['length', '5s'],
    ],
  },
]

/** The Cosmix registry as a browsable shelf, with one asset at a time pulled forward and
 *  changed — edited, remixed or generated — so the panel shows what "smart asset" means instead
 *  of asserting it. The spotlight only advances while the panel is on screen, and holds on the
 *  first asset under reduced motion. */
export function AssetRegistryGraphic() {
  const { ref, inView } = useInView<HTMLDivElement>()
  const [idx, setIdx] = useState(0)

  useEffect(() => {
    if (!inView || prefersReducedMotion()) return
    const id = setInterval(() => setIdx((i) => (i + 1) % ASSETS.length), 2600)
    return () => clearInterval(id)
  }, [inView])

  const a = ASSETS[idx]

  return (
    <div
      ref={ref}
      className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-navy-850/70 p-4 sm:p-5"
    >
      {/* Search bar — the registry is a catalogue first. */}
      <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-navy-900 px-3.5 py-2.5">
        <Search className="size-4 shrink-0 text-slate-500" aria-hidden />
        <span className="truncate font-mono text-sm text-slate-300">{a.kind.toLowerCase()}</span>
        <span className="ml-auto shrink-0 text-xs font-semibold tracking-wide text-accent">
          Cosmix
        </span>
      </div>

      <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {ASSETS.map((x, i) => (
          <li
            key={x.name}
            className={cn(
              'flex flex-col gap-2 rounded-xl border p-2.5 transition-all duration-500',
              i === idx
                ? 'border-accent/60 bg-accent/10'
                : 'border-white/8 bg-navy-900/60 opacity-70',
            )}
          >
            <div className="grid aspect-video place-items-center rounded-lg bg-navy-950">
              <x.icon
                className={cn(
                  'size-5 transition-colors duration-500',
                  i === idx ? 'text-accent' : 'text-slate-500',
                )}
                aria-hidden
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-xs font-medium text-slate-200">{x.name}</span>
              <span
                className={cn(
                  'shrink-0 rounded-sm px-1.5 py-px text-3xs font-semibold',
                  x.tier === 'Pro' ? 'bg-accent/15 text-accent' : 'bg-white/5 text-slate-400',
                )}
              >
                {x.tier}
              </span>
            </div>
          </li>
        ))}
      </ul>

      {/* The spotlit asset's parameters — the part a stock file doesn't have. Keyed on the asset
          so the strip fades in fresh each turn rather than its values flickering in place. */}
      <div
        key={a.name}
        className="flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-navy-900 px-3.5 py-3 opacity-100 transition-opacity duration-500 starting:opacity-0"
      >
        <span className="bg-gradient-cta inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-semibold text-white">
          <Sparkles className="size-3" aria-hidden />
          {a.action}
        </span>
        <span className="text-xs font-medium text-white">{a.name}</span>
        <span className="flex flex-wrap gap-1.5">
          {a.params.map(([k, v]) => (
            <span
              key={k}
              className="rounded-md border border-white/10 bg-white/5 px-2 py-0.5 font-mono text-3xs text-slate-300"
            >
              <span className="text-slate-500">{k}:</span> {v}
            </span>
          ))}
        </span>
      </div>
    </div>
  )
}
