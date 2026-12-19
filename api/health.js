export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({
    status: 'ok',
    service: 'voxclose-ai-sdr-api',
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
    crmWebhookConfigured: Boolean(process.env.CRM_WEBHOOK_URL || process.env.HUBSPOT_PRIVATE_APP_TOKEN),
    model: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
    timestamp: new Date().toISOString()
  });
}
