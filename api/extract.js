// Vercel Serverless Function: Post-Call Structured BANT & CRM Extraction
// Preserves separation between immutable verbatim transcript and AI-extracted CRM fields.

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', process.env.ALLOWED_ORIGIN || '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(503).json({ error: 'GEMINI_API_KEY not configured on server.' });
  }

  try {
    const { transcript, prospectMeta } = req.body || {};
    if (!Array.isArray(transcript) || transcript.length === 0) {
      return res.status(400).json({ error: 'Transcript array is required.' });
    }

    const formattedTranscript = transcript
      .map((t) => `[${t.timestamp || ''}] ${t.speaker}: ${t.text}`)
      .join('\n');

    const extractionPrompt = `You are a strict RevOps data auditor. Extract CRM fields strictly from the verbatim transcript below.
Rules:
- Never fabricate facts, budgets, names, or commitments not explicitly stated in the transcript.
- Use "Unknown" or "Not stated" for missing fields.
- Return valid JSON only with keys:
  prospectName, companyName, email, industry, currentSolution, painPoints (array),
  budget, authority, need, timeline, objectionsRaised (array), buyingIntent ("High"|"Medium"|"Low"|"None"),
  leadScore (1-100 integer), classification ("Hot"|"Warm"|"Cold"|"DNC"),
  callOutcome, recommendedNextAction, executiveSummary (2 sentences max).

Known metadata: ${JSON.stringify(prospectMeta || {})}

Verbatim Transcript:
${formattedTranscript}`;

    const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const upstream = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: extractionPrompt }] }],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: 'application/json'
        }
      })
    });

    if (!upstream.ok) {
      return res.status(upstream.status).json({ error: 'Extraction failed upstream.' });
    }

    const data = await upstream.json();
    const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
    return res.status(200).json(JSON.parse(raw));
  } catch (err) {
    return res.status(500).json({ error: 'Extraction failed', detail: err.message });
  }
}
