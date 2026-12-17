import {
  Download,
  Languages,
  MousePointer2,
  Sparkles,
  Wand2,
  WandSparkles,
  type LucideIcon,
} from 'lucide-react'
import { Container } from '../layout/Container'
import { BandHeading } from './Band'
import { useReveal, revealCls } from '../../hooks/useReveal'

interface Capability {
  icon: LucideIcon
  title: string
  body: string
}

/** Plain copy cards. These used to be animated mock-ups, one per tile; the claims read faster as
 *  a scannable list, and the bands above already carry the demo graphics. Keep each body to one
 *  or two lines so the cards stay the same height across a row. */
const CAPABILITIES: Capability[] = [
  {
    icon: Wand2,
    title: 'Agent-assisted timeline editing',
    body: 'Ask for a change in plain language. The agent retimes scenes, trims beats and keeps narration in sync.',
  },
  {
    icon: Sparkles,
    title: 'Motion graphics effects',
    body: 'Transitions, reveals, kinetic type and animated charts, chosen to fit what each scene is saying.',
  },
  {
    icon: Languages,
    title: 'Voice and captions, 70+ languages',
    body: 'Script, narration and on-screen copy from the outline. One story, every market.',
  },
  {
    icon: MousePointer2,
    title: 'Edit after generation',
    body: 'Rewrite a line, swap a stat, retime a beat, then re-render.',
  },
  {
    icon: WandSparkles,
    title: 'Smart assets built in',
    body: 'Pull sound, 3D and UI elements from our cloud asset library and adapt them to your scene.',
  },
  {
    icon: Download,
    title: 'Export your way',
    body: 'MP4 in 720p, 1080p or 4K, at 30-60fps. Plays anywhere.',
  },
]

export function CapabilityMosaic() {
  const { ref, shown } = useReveal<HTMLDivElement>()

  return (
    <section className="w-full py-20 sm:py-28">
      <Container>
        <div ref={ref} className={revealCls(shown)}>
          <BandHeading
            eyebrow="Capabilities"
            title="Own your workflow"
            sub="From source to export."
          />

          {/* The same blurred two-tone wash the split bands put behind their graphics. */}
          <div className="relative mt-12">
            <div
              className="bg-gradient-brand pointer-events-none absolute -inset-6 opacity-15 blur-3xl"
              aria-hidden
            />
            <ul className="relative grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {CAPABILITIES.map((c) => (
                <li
                  key={c.title}
                  className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-navy-850/70 p-6 transition-colors hover:border-white/20"
                >
                  <span className="grid size-10 place-items-center rounded-xl border border-white/10 bg-white/5">
                    <c.icon className="size-5 text-accent" aria-hidden />
                  </span>
                  <h3 className="text-base font-semibold text-white">{c.title}</h3>
                  <p className="text-sm/relaxed text-pretty text-slate-400">{c.body}</p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Container>
    </section>
  )
}
