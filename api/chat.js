// Vercel Serverless Function: Secure Gemini Proxy with Rate Limiting & Guardrails
// Keeps GEMINI_API_KEY strictly on the server so public visitors cannot extract credentials.

const rateBucket = new Map();
const WINDOW_MS = 60 * 1000;
const MAX_REQUESTS = Number(process.env.RATE_LIMIT_PER_MINUTE || 30);

function checkRateLimit(ip) {
  const now = Date.now();
  const entry = rateBucket.get(ip) || { count: 0, start: now };
  if (now - entry.start > WINDOW_MS) {
    entry.count = 1;
    entry.start = now;
  } else {
    entry.count += 1;
  }
  rateBucket.set(ip, entry);
  return entry.count <= MAX_REQUESTS;
}

export default async function handler(req, res) {
  const allowedOrigin = process.env.ALLOWED_ORIGIN || '*';
  res.setHeader('Access-Control-Allow-Origin', allowedOrigin);
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const ip = req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.socket?.remoteAddress || 'unknown';
  if (!checkRateLimit(ip)) {
    return res.status(429).json({ error: 'Rate limit exceeded. Please wait a minute before continuing.' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(503).json({
      error: 'Server GEMINI_API_KEY is not configured. Use BYOK mode or Built-in Sandbox Simulator.'
    });
  }

  try {
    const { systemPrompt, history, userMessage } = req.body || {};
    if (!systemPrompt || !userMessage) {
      return res.status(400).json({ error: 'Missing required fields: systemPrompt and userMessage.' });
    }

    const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
    const contents = [
      ...(Array.isArray(history) ? history.slice(-16) : []),
      { role: 'user', parts: [{ text: String(userMessage).slice(0, 2000) }] }
    ];

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const upstream = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: String(systemPrompt).slice(0, 12000) }] },
        contents,
        generationConfig: {
          temperature: 0.45,
          maxOutputTokens: 320,
          responseMimeType: 'application/json'
        }
      })
    });

    if (!upstream.ok) {
      const errText = await upstream.text();
      return res.status(upstream.status).json({ error: 'Upstream Gemini error', detail: errText.slice(0, 300) });
    }

    const data = await upstream.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
    let parsed;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      parsed = {
        spokenReply: rawText,
        stage: 'Discovery',
        sentiment: 'Neutral',
        bant: { budget: 'Unknown', authority: 'Unknown', need: 'Unknown', timeline: 'Unknown' },
        leadScore: 35,
        objectionDetected: 'None',
        handoffRequired: false,
        dncTriggered: false
      };
    }

    return res.status(200).json(parsed);
  } catch (err) {
    return res.status(500).json({ error: 'Internal server error', detail: err.message });
  }
}
