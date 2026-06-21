import type { Config } from 'tailwindcss'

/**
 * Shared Tailwind preset. Colors map to CSS variables (design tokens) defined in
 * @docshub/ui tokens.css, so light/dark theming is driven by `:root` / `.dark`.
 * See docs/12-design-system.md.
 */
const preset = {
  darkMode: 'class' as const,
  content: [],
  theme: {
    extend: {
      colors: {
        bg: 'var(--bg)',
        surface: 'var(--surface)',
        fg: 'var(--fg)',
        muted: 'var(--muted)',
        border: 'var(--border)',
        accent: 'var(--accent)',
        'accent-fg': 'var(--accent-fg)',
        success: 'var(--success)',
        warning: 'var(--warning)',
        danger: 'var(--danger)',
        'code-bg': 'var(--code-bg)',
      },
      borderRadius: {
        sm: '4px',
        md: '6px',
        lg: '8px',
      },
      maxWidth: {
        prose: '72ch',
      },
      fontFamily: {
        sans: ['var(--font-sans)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['var(--font-mono)', 'ui-monospace', 'monospace'],
      },
    },
  },
  plugins: [],
} satisfies Omit<Config, 'content'> & { content: string[] }

export default preset
