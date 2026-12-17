import { cn } from '../../lib/cn'

export type ButtonVariant = 'primary' | 'outline' | 'ghost' | 'warning'
export type ButtonSize = 'md' | 'lg'

const base =
  'inline-flex items-center justify-center gap-2 rounded-xl font-medium transition ' +
  'focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 ' +
  'disabled:cursor-not-allowed disabled:opacity-50'

const variants: Record<ButtonVariant, string> = {
  primary:
    'bg-gradient-cta text-white shadow-lg shadow-accent-indigo/25 hover:brightness-110 active:brightness-95',
  outline: 'border border-white/15 bg-white/5 text-slate-100 hover:bg-white/10',
  ghost: 'text-slate-300 hover:bg-white/5 hover:text-white',
  // An `outline` wearing the amber of a caution notice: same weight and shape, so a control
  // that switches into it doesn't jump, but it reads as "something here needs attention"
  // instead of as the loudest button on the row (that's `primary`, and it stays that way).
  warning: 'border border-amber-500/40 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20',
}

const sizes: Record<ButtonSize, string> = {
  md: 'min-h-10 px-4 py-2.5 text-sm',
  lg: 'min-h-12 px-6 py-3 text-base',
}

/** The classes `Button` wears, on their own — for the call sites that have to be a real `<a>`.
 *
 *  A CTA that opens mail or leaves the site is a LINK: it needs middle-click, open-in-new-tab
 *  and copy-address, none of which a `<button onClick>` can fake. Rather than make `Button`
 *  polymorphic — which drags `ButtonHTMLAttributes` and `AnchorHTMLAttributes` into one union
 *  for the sake of a couple of call sites — the styling lives here and the anchor is written
 *  out where it's needed.
 *
 *  In its own module rather than exported from Button.tsx: react-refresh only keeps its fast
 *  path when a component file exports nothing but components. `Button` is a consumer like any
 *  other, so
 *  the two can't drift. */
export function buttonCls({
  variant = 'primary',
  size = 'md',
  className = '',
}: { variant?: ButtonVariant; size?: ButtonSize; className?: string } = {}) {
  return cn(base, variants[variant], sizes[size], className)
}
