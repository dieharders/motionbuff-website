import { Check } from 'lucide-react'
import { Container } from '../layout/Container'
import { BandHeading } from './Band'
import { buttonCls } from '../ui/button-styles'
import { MarketingLink } from './MarketingLink'
import { DOWNLOAD_SECTION } from './marketing-links'
import { useReveal, revealCls } from '../../hooks/useReveal'
import { cn } from '../../lib/cn'
import { BOOKING_URL, UPGRADE_URL } from '../../config/links'

interface Tier {
  name: string
  price: string
  note: string
  blurb: string
  features: string[]
  cta: string
  /** Where the CTA goes, when the answer is not "the download band". A tier priced "Talk to us"
   *  cannot send you to an installer — the button promised a conversation. Given, this renders
   *  an off-site `<a>` instead of the jump to `#download`.
   *  Always an off-site `https:` URL: the anchor opens in a new tab unconditionally. */
  href?: string
  highlight?: boolean
}

const TIERS: Tier[] = [
  {
    name: 'Free',
    price: '$0',
    note: 'per month',
    blurb: 'For explorers, creators and builders.',
    features: [
      'MotionBuff is free forever',
      'Free Cosmix assets',
      'Multi-language voice and captions',
      '720p, 1080p, 4K video export',
    ],
    cta: 'Download',
  },
  {
    name: 'Pro',
    price: '$100',
    note: 'per month',
    blurb: 'Small business, indie and contractors.',
    features: [
      'Everything in Free',
      'Premium Cosmix assets',
      'Single user workspace',
      'Email support',
    ],
    cta: 'Buy now',
    highlight: true,
    href: UPGRADE_URL,
  },
  {
    name: 'Enterprise',
    price: 'Talk to us',
    note: 'annual plan',
    blurb: 'For teams building at high volume.',
    features: [
      'Everything in Pro',
      'MCP & API access',
      'Multi-user cloud workspaces',
      'Dedicated support',
    ],
    cta: 'Get a quote',
    // Straight into the calendar rather than the sales inbox: the button says "book", so it
    // should hand over a time slot, not a blank email. The footer's "Contact sales" still
    // covers the people who'd rather write first.
    href: BOOKING_URL,
  },
]

export function PricingBand() {
  const { ref, shown } = useReveal<HTMLDivElement>()

  return (
    <section id="pricing" className="w-full scroll-mt-24 py-20 sm:py-28">
      <Container wide>
        <div ref={ref} className={revealCls(shown)}>
          <BandHeading
            eyebrow="Pricing"
            title="Unlimited video. No credits."
            sub="Make, edit and export video at no cost."
          />

          <div className="mx-auto mt-12 grid max-w-6xl items-start gap-5 lg:grid-cols-3">
            {TIERS.map((t) => (
              <div key={t.name} className={cn(t.highlight && 'relative')}>
                {/* The same accent wash that sits behind the founder story's card. On the tier
                    that's already accent-bordered it reads as the card being lit rather than
                    just outlined, which is the whole point of singling it out. */}
                {t.highlight && (
                  <div
                    className="bg-gradient-brand pointer-events-none absolute -inset-x-6 -top-6 bottom-0 opacity-15 blur-3xl"
                    aria-hidden
                  />
                )}
                <div
                  className={cn(
                    'relative rounded-2xl',
                    t.highlight
                      ? 'bg-gradient-brand p-px shadow-2xl shadow-accent-indigo/10'
                      : 'border border-white/10',
                  )}
                >
                  <div
                    className={cn(
                      'flex h-full flex-col rounded-2xl p-6',
                      t.highlight ? 'bg-navy-900' : 'bg-navy-850/60',
                    )}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <h3 className="text-sm font-semibold text-white">{t.name}</h3>
                    </div>

                    <p className="mt-4 flex items-baseline gap-2">
                      <span className="text-3xl font-black tracking-tight text-white">
                        {t.price}
                      </span>
                      <span className="text-xs text-slate-500">{t.note}</span>
                    </p>
                    <p className="mt-3 text-sm/relaxed text-pretty text-slate-400">{t.blurb}</p>

                    <ul className="mt-6 flex flex-1 flex-col gap-3">
                      {t.features.map((f) => (
                        <li key={f} className="flex gap-2.5 text-sm/relaxed text-slate-300">
                          <Check className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden />
                          {f}
                        </li>
                      ))}
                    </ul>

                    {t.href ? (
                      <a
                        href={t.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={buttonCls({
                          variant: t.highlight ? 'primary' : 'outline',
                          size: 'lg',
                          className: 'mt-8 w-full',
                        })}
                      >
                        {t.cta}
                      </a>
                    ) : (
                      <MarketingLink
                        item={DOWNLOAD_SECTION}
                        className={buttonCls({
                          variant: t.highlight ? 'primary' : 'outline',
                          size: 'lg',
                          className: 'mt-8 w-full',
                        })}
                      >
                        {t.cta}
                      </MarketingLink>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </Container>
    </section>
  )
}
