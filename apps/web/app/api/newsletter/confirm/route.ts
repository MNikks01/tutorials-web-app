import { prisma } from '@docshub/database'
import { verifyToken } from '@/lib/newsletter-token'
import { site } from '@/lib/site'

export const dynamic = 'force-dynamic'

/** Double-opt-in confirmation. Verifies the HMAC token, then flips the subscriber to CONFIRMED. */
export async function GET(req: Request): Promise<Response> {
  const { searchParams } = new URL(req.url)
  const email = searchParams.get('email')
  const token = searchParams.get('token')

  if (!email || !token || !verifyToken(email, token, process.env.AUTH_SECRET ?? '')) {
    return new Response('Invalid or expired confirmation link.', { status: 400 })
  }

  await prisma.newsletterSubscriber.updateMany({
    where: { email },
    data: { status: 'CONFIRMED' },
  })

  return Response.redirect(`${site.url}/blog?subscribed=1`)
}
