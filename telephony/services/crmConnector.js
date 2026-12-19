/**
 * Pushes post-call summary and verbatim transcript to HubSpot or custom RevOps webhook.
 */
export async function syncCallOutcome(payload) {
  const webhook = process.env.CRM_WEBHOOK_URL;
  if (!webhook) {
    console.log('[CRM] No CRM_WEBHOOK_URL set. Logging call outcome locally:', JSON.stringify(payload));
    return { synced: false, reason: 'no_webhook_configured' };
  }

  const res = await fetch(webhook, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  return { synced: res.ok, status: res.status };
}
