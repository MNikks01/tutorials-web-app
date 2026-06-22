'use client'

import { useRef, useState, isValidElement, type ReactNode } from 'react'

const LANGUAGE_LABELS: Record<string, string> = {
  js: 'JavaScript',
  jsx: 'JSX',
  ts: 'TypeScript',
  tsx: 'TSX',
  bash: 'Shell',
  sh: 'Shell',
  shell: 'Shell',
  zsh: 'Shell',
  json: 'JSON',
  yaml: 'YAML',
  yml: 'YAML',
  py: 'Python',
  python: 'Python',
  sql: 'SQL',
  html: 'HTML',
  css: 'CSS',
  md: 'Markdown',
  dockerfile: 'Dockerfile',
  go: 'Go',
  rust: 'Rust',
}

/** Pull the language token from the rendered <code class="language-xyz">. */
function getLanguage(children: ReactNode): string | null {
  if (!isValidElement(children)) return null
  const className: string = (children.props as { className?: string })?.className ?? ''
  const match = className.match(/language-([\w-]+)/)
  if (!match) return null
  const lang = (match[1] ?? '').toLowerCase()
  return LANGUAGE_LABELS[lang] ?? lang.toUpperCase()
}

/**
 * Premium code block: a chrome header with the language label + copy button, over a bordered,
 * rounded body with a dedicated background. Reads text from the rendered <pre>.
 */
export function CodeBlock({ children }: { children?: ReactNode }) {
  const ref = useRef<HTMLPreElement>(null)
  const [copied, setCopied] = useState(false)
  const language = getLanguage(children)

  async function copy() {
    const text = ref.current?.innerText ?? ''
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    } catch {
      /* clipboard unavailable */
    }
  }

  return (
    <figure className="bg-code-bg border-code-border group my-6 overflow-hidden rounded-xl border shadow-sm">
      <figcaption className="border-code-border bg-code-header flex items-center justify-between border-b px-4 py-2">
        <span className="text-fg-subtle font-mono text-xs font-medium tracking-wide">
          {language ?? 'Code'}
        </span>
        <button
          type="button"
          onClick={copy}
          aria-label={copied ? 'Copied' : 'Copy code'}
          className="text-fg-subtle hover:text-fg focus-visible:text-fg inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium transition-colors"
        >
          {copied ? '✓ Copied' : 'Copy'}
        </button>
      </figcaption>
      <pre ref={ref} className="overflow-x-auto p-4 text-sm leading-relaxed">
        {children}
      </pre>
    </figure>
  )
}
