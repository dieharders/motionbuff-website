// Registers jest-dom's DOM matchers (toBeInTheDocument, toHaveAttribute, …) onto Vitest's
// `expect`. The `/vitest` entry — not the package root — is what augments Vitest's
// Assertion interface, so importing it here gives every test file both the runtime
// matchers and their types without a per-file import.
import '@testing-library/jest-dom/vitest'
