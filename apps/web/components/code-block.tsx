'use client'

import { useRef, useState, type ReactNode } from 'react'

/** Code block with a copy-to-clipboard button. Reads text from the rendered <pre>. */
export function CodeBlock({ children }: { children?: ReactNode }) {
  const ref = useRef<HTMLPreElement>(null)
  const [copied, setCopied] = useState(false)

  async function copy() {
    const text = ref.current?.innerText ?? ''
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      /* clipboard unavailable */
    }
  }

  return (
    <div className="group relative">
      <button
        type="button"
        onClick={copy}
        aria-label="Copy code"
        className="border-border bg-bg text-muted absolute right-2 top-2 rounded-md border px-2 py-1 text-xs opacity-0 transition-opacity focus-visible:opacity-100 group-hover:opacity-100"
      >
        {copied ? 'Copied' : 'Copy'}
      </button>
      <pre
        ref={ref}
        className="border-border bg-code-bg overflow-x-auto rounded-md border p-4 text-sm"
      >
        {children}
      </pre>
    </div>
  )
}
