import js from '@eslint/js'
import globals from 'globals'
import betterTailwind from 'eslint-plugin-better-tailwindcss'
import react from 'eslint-plugin-react'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'

export default tseslint.config(
  { ignores: ['dist', 'node_modules'] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      ecmaVersion: 2022,
      globals: { ...globals.browser, ...globals.node },
    },
    plugins: {
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
      // Allow stripping a prop by destructuring it out next to a rest element,
      // e.g. `({ node, ...props }) => …` to drop react-markdown's hast node.
      '@typescript-eslint/no-unused-vars': ['error', { ignoreRestSiblings: true }],
    },
  },

  // React rules the TS compiler can't see: a missing `key`, a raw `>` in JSX text, state
  // mutated in place. `detect` reads the installed React rather than us pinning a version
  // here that then drifts from package.json.
  {
    files: ['**/*.{ts,tsx}'],
    ...react.configs.flat.recommended,
    settings: { react: { version: 'detect' } },
    rules: {
      ...react.configs.flat.recommended.rules,
      // Off: it asks for a runtime `propTypes` declaration to describe props the TS types
      // already describe, and it can only see the shapes it recognises — a props type behind
      // an alias, a spread, or a `forwardRef` reads to it as undeclared. Clean today; the
      // failure mode is a false error on the next component that types its props indirectly.
      'react/prop-types': 'off',
    },
  },
  // The new JSX transform means `React` is never in scope and never needs to be — without
  // this, every component file is an error for not importing something Vite injects.
  { files: ['**/*.{ts,tsx}'], ...react.configs.flat['jsx-runtime'] },

  {
    files: ['**/*.{ts,tsx}'],
    plugins: { 'better-tailwindcss': betterTailwind },
    settings: {
      // Tailwind v4 has no JS config to read — the theme lives in CSS (`@theme` in index.css),
      // so the plugin loads that file to learn our custom tokens. Without it, `bg-navy-850`
      // and `3xl:` are unknown classes and `no-unknown-classes` flags the whole design system.
      'better-tailwindcss': { entryPoint: 'src/index.css' },
    },
    rules: {
      ...betterTailwind.configs.recommended.rules,
      // The rule that pays for this plugin. Two utilities for one property are two rules of
      // equal specificity, so the winner is whichever Tailwind emitted last — NOT the one
      // written last. `<Button className="px-2">` lost to the size's own `px-4` in three
      // places for exactly this reason. `cn` now resolves these at runtime; this catches the
      // ones `cn` never sees, where both classes sit in a single literal.
      'better-tailwindcss/no-conflicting-classes': 'error',
      // Off: it rewraps long class strings to a column budget, which reflows nearly every
      // component here and fights Prettier over the result. Ordering and conflicts are the
      // value; line shape is already Prettier's job.
      'better-tailwindcss/enforce-consistent-line-wrapping': 'off',
      'better-tailwindcss/no-unknown-classes': [
        'error',
        {
          // Our own class names, which the plugin cannot know about. The first four are real
          // CSS in index.css but declared as `.foo {}` inside `@layer utilities` — v4 only
          // REGISTERS a custom utility declared with `@utility`, so to the plugin (and to
          // variants like `hover:`) these don't exist. Migrating them is the better fix and
          // is worth doing separately: index.css opens by pinning an exact layer order for
          // Neon Auth's sake, so moving declarations between layers is not a blind rename.
          // `mc-*` are not utilities at all — ShowcasePage rewrites a theme's `:root` to
          // these to scope injected CSS, so they exist only at runtime.
          ignore: [
            '^(text-gradient|bg-gradient-brand|bg-gradient-cta|wave-overlay|wave-column|radial-glow)$',
            '^mc-',
          ],
        },
      ],
    },
  },

  // Test files build throwaway components inside `vi.mock` factories, where a display name
  // is a name for something that only ever renders in one assertion.
  { files: ['**/*.test.{ts,tsx}'], rules: { 'react/display-name': 'off' } },

  // `src/prerender` runs in Node at build time (scripts/prerender.mjs) and is never served to a
  // browser, so Fast Refresh has no opinion worth hearing here — these modules deliberately
  // export a route table and a render function alongside the stub components.
  {
    files: ['src/prerender/**/*.{ts,tsx}'],
    rules: { 'react-refresh/only-export-components': 'off' },
  },

  // `src/routes.tsx` is the same shape for the same reason, and the mix is the entire point of the
  // file: the lazy route components and the lookups over them (`prerenderedRoute`,
  // `prerenderedChunk`) have to be ONE table, because `main.tsx`, `src/prerender/entry.tsx` and
  // `scripts/prerender.mjs` are only correct when they agree about it. Splitting the two exports
  // apart to satisfy Fast Refresh would reintroduce exactly the hand-mirroring that table removed.
  {
    files: ['src/routes.tsx'],
    rules: { 'react-refresh/only-export-components': 'off' },
  },
)
