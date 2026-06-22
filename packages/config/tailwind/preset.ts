import type { Config } from 'tailwindcss'

/**
 * Shared Tailwind preset. Colors map to CSS variables (design tokens) defined in
 * @docshub/ui tokens.css, so light/dark theming is driven by `.dark` / `.light`.
 * See docs/12-design-system.md. Never hardcode hex in components — use these tokens.
 */
const preset = {
  darkMode: 'class' as const,
  content: [],
  theme: {
    extend: {
      colors: {
        bg: 'var(--bg)',
        'bg-subtle': 'var(--bg-subtle)',
        surface: 'var(--surface)',
        'surface-2': 'var(--surface-2)',
        'surface-3': 'var(--surface-3)',
        fg: 'var(--fg)',
        'fg-muted': 'var(--fg-muted)',
        muted: 'var(--muted)',
        'fg-subtle': 'var(--fg-subtle)',
        border: 'var(--border)',
        'border-strong': 'var(--border-strong)',
        primary: 'var(--primary)',
        'primary-fg': 'var(--primary-fg)',
        accent: 'var(--accent)',
        'accent-fg': 'var(--accent-fg)',
        'accent-hover': 'var(--accent-hover)',
        'accent-active': 'var(--accent-active)',
        'accent-subtle': 'var(--accent-subtle)',
        secondary: 'var(--secondary)',
        success: 'var(--success)',
        'success-subtle': 'var(--success-subtle)',
        warning: 'var(--warning)',
        'warning-subtle': 'var(--warning-subtle)',
        danger: 'var(--danger)',
        error: 'var(--error)',
        'danger-subtle': 'var(--danger-subtle)',
        info: 'var(--info)',
        'info-subtle': 'var(--info-subtle)',
        'code-bg': 'var(--code-bg)',
        'code-header': 'var(--code-header)',
        'code-border': 'var(--code-border)',
        'code-inline-bg': 'var(--code-inline-bg)',
        'code-inline-fg': 'var(--code-inline-fg)',
      },
      borderRadius: {
        sm: '5px',
        md: '8px',
        lg: '12px',
        xl: '16px',
        '2xl': '20px',
      },
      boxShadow: {
        sm: 'var(--shadow-sm)',
        md: 'var(--shadow-md)',
        lg: 'var(--shadow-lg)',
      },
      ringColor: {
        DEFAULT: 'var(--ring)',
      },
      maxWidth: {
        prose: '72ch',
      },
      fontFamily: {
        sans: ['var(--font-sans)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['var(--font-mono)', 'ui-monospace', 'monospace'],
      },
      // Documentation reading scale (size, line-height). Body is generous for long reads.
      fontSize: {
        display: ['2.75rem', { lineHeight: '1.15', letterSpacing: '-0.02em' }],
        h1: ['2.5rem', { lineHeight: '1.18', letterSpacing: '-0.02em' }],
        h2: ['2rem', { lineHeight: '1.25', letterSpacing: '-0.01em' }],
        h3: ['1.5rem', { lineHeight: '1.3', letterSpacing: '-0.01em' }],
        h4: ['1.3rem', { lineHeight: '1.4' }],
        'body-lg': ['1.125rem', { lineHeight: '1.8' }],
        body: ['1.0625rem', { lineHeight: '1.8' }],
      } as Record<string, [string, { lineHeight: string; letterSpacing?: string }]>,
    },
  },
  plugins: [],
} satisfies Omit<Config, 'content'> & { content: string[] }

export default preset
