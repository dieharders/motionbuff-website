import { Sparkles } from 'lucide-react'

export function VersionPill() {
  return (
    <div className="bg-gradient-cta inline-flex items-center gap-2 rounded-full px-3 py-1 text-3xs font-bold text-white">
      <Sparkles className="size-3" />
      Early access
    </div>
  )
}
