// Vercel Serverless Function: CRM Push Relay (HubSpot, Salesforce, or Custom Webhook)

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', process.env.ALLOWED_ORIGIN || '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { lead, webhookUrl } = req.body || {};
  if (!lead) return res.status(400).json({ error: 'Lead payload is required.' });

  const results = { hubspot: null, webhook: null };

  try {
    // 1. Optional HubSpot Private App Sync
    if (process.env.HUBSPOT_PRIVATE_APP_TOKEN && lead.email && lead.email !== 'Not stated') {
      const hsRes = await fetch('https://api.hubapi.com/crm/v3/objects/contacts', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.HUBSPOT_PRIVATE_APP_TOKEN}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          properties: {
            email: lead.email,
            firstname: (lead.prospectName || '').split(' ')[0] || 'Prospect',
            lastname: (lead.prospectName || '').split(' ').slice(1).join(' ') || '',
            company: lead.companyName || '',
            phone: lead.phone || '',
            hs_lead_status: lead.classification === 'Hot' ? 'IN_PROGRESS' : 'NEW'
          }
        })
      });
      results.hubspot = { ok: hsRes.ok, status: hsRes.status };
    }

    // 2. Custom Webhook Relay (Make, n8n, Zapier, Slack, Salesforce middleware)
    const targetUrl = webhookUrl || process.env.CRM_WEBHOOK_URL;
    if (targetUrl) {
      if (!/^https:\/\//i.test(targetUrl)) {
        return res.status(400).json({ error: 'Webhook URL must use HTTPS.' });
      }
      const whRes = await fetch(targetUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          source: 'voxclose-ai-sdr',
          syncedAt: new Date().toISOString(),
          lead
        })
      });
      results.webhook = { ok: whRes.ok, status: whRes.status };
    }

    if (!results.hubspot && !results.webhook) {
      return res.status(200).json({
        synced: false,
        mode: 'local-only',
        message: 'No external CRM credentials configured. Lead stored locally and ready for CSV/JSON export.'
      });
    }

    return res.status(200).json({ synced: true, results });
  } catch (err) {
    return res.status(500).json({ error: 'CRM sync error', detail: err.message });
  }
}
