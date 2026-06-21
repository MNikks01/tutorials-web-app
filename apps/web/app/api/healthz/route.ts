/** Liveness probe. Readiness (DB/Redis checks) added in Phase 10. */
export function GET(): Response {
  return Response.json({ status: 'ok', service: 'web' })
}
