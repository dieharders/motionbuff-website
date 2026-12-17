import { ArrowLeft } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import ReactMarkdown, { type Components } from 'react-markdown'
import { Container, cornerNavClearance } from '../layout/Container'
import { Button } from '../ui/Button'
import privacyMarkdown from '../../content/privacy.md?raw'
import termsMarkdown from '../../content/terms.md?raw'

/**
 * The policy text, imported HERE rather than passed in as a prop.
 *
 * `?raw` inlines the file as a string literal in whichever chunk imports it. These two used to be
 * top-level imports in `App.tsx`, which put ~10 kB of legal prose in the entry bundle — downloaded
 * on `/` and on every article — even though the component that renders it has always been lazy.
 * Owning them puts them in the chunk that already exists for them, and it is the same trade
 * `src/lib/articles.ts` documents for the content library.
 *
 * Both documents share one chunk, which is correct: it is loaded only by `/privacy` and `/terms`,
 * and splitting two files a reader reaches from each other's footer buys nothing.
 */
const DOCUMENTS = {
  privacy: privacyMarkdown,
  terms: termsMarkdown,
}

export type LegalDocument = keyof typeof DOCUMENTS

/** Tailwind-styled element overrides so the rendered markdown matches the app's
 *  navy/slate theme (we don't pull in @tailwindcss/typography for this).
 *  `node` is destructured out of each component's props so react-markdown's hast
 *  node isn't forwarded onto the DOM element (React warns on unknown props). */
const components: Components = {
  h1: ({ node, ...p }) => <h1 className="mb-6 text-3xl font-bold text-white" {...p} />,
  h2: ({ node, ...p }) => (
    <h2 className="mt-10 mb-3 text-xl font-semibold text-white" {...p} />
  ),
  h3: ({ node, ...p }) => (
    <h3 className="mt-6 mb-2 text-lg font-semibold text-slate-100" {...p} />
  ),
  p: ({ node, ...p }) => <p className="my-4 leading-relaxed text-slate-300" {...p} />,
  ul: ({ node, ...p }) => (
    <ul className="my-4 list-disc space-y-2 pl-6 text-slate-300" {...p} />
  ),
  ol: ({ node, ...p }) => (
    <ol className="my-4 list-decimal space-y-2 pl-6 text-slate-300" {...p} />
  ),
  li: ({ node, ...p }) => <li className="leading-relaxed" {...p} />,
  a: ({ node, ...p }) => (
    <a className="text-accent underline underline-offset-2 hover:text-accent" {...p} />
  ),
  strong: ({ node, ...p }) => <strong className="font-semibold text-slate-100" {...p} />,
  em: ({ node, ...p }) => <em className="text-slate-400" {...p} />,
  hr: ({ node, ...p }) => <hr className="my-8 border-white/10" {...p} />,
}

// `document:` renamed on the way in — the prop reads well at the call site, and the global of the
// same name is not something to shadow inside a component that renders into the DOM.
export function LegalPage({ document: name }: { document: LegalDocument }) {
  const navigate = useNavigate()
  const markdown = DOCUMENTS[name]
  return (
    <Container className={`${cornerNavClearance} pb-10 sm:pb-16`}>
      <div className="mb-8">
        <Button variant="ghost" onClick={() => navigate('/')} className="px-2">
          <ArrowLeft className="size-4" />
          Back
        </Button>
      </div>
      <article className="mx-auto w-full max-w-3xl rounded-2xl border border-white/10 bg-navy-850/60 p-6 sm:p-10">
        <ReactMarkdown components={components}>{markdown}</ReactMarkdown>
      </article>
    </Container>
  )
}
