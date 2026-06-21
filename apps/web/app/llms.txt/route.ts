import { site } from '@/lib/site'

/** AI-discoverability map. See docs/10-ai-discoverability.md. */
export function GET(): Response {
  const body = `# ${site.name}
> ${site.description}

## Documentation
- [/docs](${site.url}/docs): technical documentation (Docker, Kubernetes, React, Next.js, AWS, …)

## Setup Guides
- [/guides](${site.url}/guides): task-oriented setup guides

## AI Tools Directory
- [/tools](${site.url}/tools): categorized directory with pricing and latest models

## Blog
- [/blog](${site.url}/blog): technical articles and reviews

## Policies
- Public docs are freely readable; premium content and full downloads require a subscription.
`
  return new Response(body, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  })
}
