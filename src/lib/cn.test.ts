import { describe, expect, it } from 'vitest'
import { cn } from './cn'

/** These lock in the behaviour the components RELY on, not tailwind-merge's own contract.
 *  The interesting cases are the ones that used to be decided by stylesheet order. */
describe('cn', () => {
  it('lets a later class beat an earlier one on the same property', () => {
    // The original bug: Button's size supplies `px-4`, and a call site asking for `px-2` was
    // silently ignored because Tailwind emits `.px-2` before `.px-4`.
    const merged = cn('h-10 px-4 text-sm', 'px-2')
    expect(merged).toContain('px-2')
    expect(merged).not.toContain('px-4')
  })

  it('leaves non-conflicting classes from both sides intact', () => {
    const merged = cn('h-10 px-4 text-sm', 'w-full justify-start')
    for (const c of ['h-10', 'px-4', 'text-sm', 'w-full', 'justify-start']) {
      expect(merged).toContain(c)
    }
  })

  it('treats the accent as an ordinary colour token', () => {
    // `bg-accent` / `text-accent` come from the `--color-accent` theme token, so a later
    // colour on the same property replaces them — which is what makes the primary Button's
    // fill overridable from a call site.
    expect(cn('bg-accent text-navy-950', 'w-full')).toContain('bg-accent')
    expect(cn('bg-accent', 'bg-white/5')).toBe('bg-white/5')
    expect(cn('text-accent', 'text-white')).toBe('text-white')
  })

  it('keeps a gradient fill under a later background COLOR', () => {
    // `bg-gradient-cta` matches the stock `bg-*` prefix; unregistered, `bg-white/5` would delete
    // it and leave the primary Button with no fill.
    const merged = cn('bg-gradient-cta text-white', 'bg-white/5')
    expect(merged).toContain('bg-gradient-cta')
    expect(merged).toContain('bg-white/5')
    expect(cn('text-gradient', 'text-white')).toBe('text-white')
  })

  it('keeps a custom background-image utility under a later background COLOR', () => {
    // The reason `cn` is configured rather than bare: the wave backdrop sets
    // `background-image`, so a background colour must sit alongside it, not replace it.
    const merged = cn('wave-overlay', 'bg-navy-900')
    expect(merged).toContain('wave-overlay')
    expect(merged).toContain('bg-navy-900')
    expect(cn('wave-overlay', 'bg-linear-to-br')).toBe('bg-linear-to-br')
  })

  it('does not let a base class override a responsive one', () => {
    // A control that collapses to a square below `sm`; the wider padding returns at `sm`.
    // Different variants are not a conflict, so all three must survive.
    const merged = cn('p-1.5', 'sm:px-2.5 sm:py-1.5')
    expect(merged).toBe('p-1.5 sm:px-2.5 sm:py-1.5')
  })

  it('lets a call site tighten a field padding without touching its colour', () => {
    // The plan screen's deck preview draws its fields inside a HUD band a few pixels tall, so it
    // passes a smaller padding than the shared field chrome sets — while the valid/invalid text
    // colour, composed after it, still has to win. Two different properties, both decided here
    // rather than by the order Tailwind happened to emit them in.
    const merged = cn('rounded-lg px-2.5 py-2', 'px-1.5 py-0.5', 'text-red-300')
    expect(merged).toBe('rounded-lg px-1.5 py-0.5 text-red-300')
  })

  it('drops a longhand that a later shorthand covers', () => {
    // Why `cornerNavClearance` is documented to pair with `pb-*` and never `py-*`: the
    // shorthand takes the top clearance with it.
    expect(cn('pt-20', 'py-10')).toBe('py-10')
  })
})
