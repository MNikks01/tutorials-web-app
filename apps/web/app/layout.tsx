// Root layout: the <html>/<body> shell lives in app/[locale]/layout.tsx (i18n routing).
// This passthrough is required so Next has a root layout above the [locale] segment.
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return children
}
