// src/handlers/warmup.mjs
// Detects EventBridge scheduled warmup invocations and returns early,
// preventing unnecessary DB connections or business logic execution.
//
// EventBridge rule: rate(5 minutes) → Lambda
// This keeps the Lambda container warm and prevents cold starts.

export async function handleWarmup(event) {
  const isWarmup =
    event?.source === 'aws.events' ||
    event?.['detail-type'] === 'Scheduled Event' ||
    event?.source === 'serverless-plugin-warmup' ||
    event?.warmup === true;

  if (isWarmup) {
    console.log(JSON.stringify({
      level: 'INFO',
      message: 'Warmup invocation — returning early',
      timestamp: new Date().toISOString(),
    }));
    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'warm', timestamp: new Date().toISOString() }),
    };
  }

  return null; // Not a warmup event — caller should continue with normal handler logic
}
