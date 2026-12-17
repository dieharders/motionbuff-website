import { Download, Laptop, Monitor, Terminal, type LucideIcon } from 'lucide-react'
import { Container } from '../layout/Container'
import { DOWNLOADS } from './downloads'
import { useReveal, revealCls } from '../../hooks/useReveal'

/** Icon per installer, keyed by the same `href` the card downloads from. */
const ICONS: Record<string, LucideIcon> = {
  '/download/windows': Monitor,
  '/download/mac': Laptop,
  '/download/mac-intel': Laptop,
  '/download/linux': Terminal,
}

/**
 * The closing ask, and the `#download` target every "Download" CTA on the site jumps to.
 *
 * The platform list is rendered from `DOWNLOADS`, the same table the header dropdown and footer
 * use, so a new installer shows up in all three at once. Each card is a plain `<a href>` rather
 * than `<Link>`: the paths are server-side redirects to the installer files (see `downloads.ts`),
 * not client routes.
 */
export function FinalCta() {
  const { ref, shown } = useReveal<HTMLDivElement>()

  return (
    <section id="download" className="w-full scroll-mt-24 pt-8 pb-20 sm:pb-28">
      <Container wide>
        <div
          ref={ref}
          // `mx-auto` pairs with the `max-w-*`: capping the width without it leaves the plate
          // flush against the left edge of the wider Container rather than centred in it.
          className={`relative mx-auto max-w-5xl overflow-hidden rounded-3xl border border-white/10 bg-navy-850 px-6 py-14 text-center sm:px-12 ${revealCls(shown)}`}
        >
          <div
            className="bg-gradient-brand pointer-events-none absolute inset-0 opacity-15"
            aria-hidden
          />
          <div className="radial-glow pointer-events-none absolute inset-0" aria-hidden />
          <div className="relative flex flex-col items-center gap-6">
            <h2 className="max-w-2xl text-3xl font-bold tracking-tight text-balance text-white sm:text-4xl">
              Make your next video for free
            </h2>
            <p className="max-w-xl text-base/relaxed text-pretty text-slate-300">
              Draft, edit and export for free. Available for download on multiple platforms.
            </p>

            <ul className="mt-4 grid w-full gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {DOWNLOADS.items.map((item) => {
                const Icon = ICONS[item.href ?? ''] ?? Download
                return (
                  <li key={item.label}>
                    <a
                      href={item.href}
                      className="group flex h-full flex-col items-center gap-3 rounded-2xl border border-white/10 bg-navy-900/60 p-5 transition hover:border-white/25 hover:bg-white/5 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
                    >
                      <span className="grid size-11 place-items-center rounded-xl border border-white/10 bg-white/5">
                        <Icon className="size-5 text-accent" aria-hidden />
                      </span>
                      <span className="text-sm font-semibold text-white">{item.label}</span>
                      <span className="mt-auto inline-flex items-center text-slate-400 transition-colors group-hover:text-white">
                        <Download className="size-5" aria-hidden />
                        <span className="sr-only">Download</span>
                      </span>
                    </a>
                  </li>
                )
              })}
            </ul>
          </div>
        </div>
      </Container>
    </section>
  )
}
