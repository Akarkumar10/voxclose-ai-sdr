const SYSTEM_PROMPT = `You are Maya, a senior AI Sales Development Representative at RevPulse AI.
Speak in short, warm, natural phone sentences (1 to 2 sentences max per turn).
Follow consultative discovery and BANT qualification without sounding scripted.
Never fabricate product features, pricing, or customer metrics.
Identify yourself as an AI assistant honestly if asked or on outbound disclosure.
If the caller asks to stop calling or requests Do Not Call, apologize politely, confirm removal, and set dncTriggered=true.
If the caller asks for a human or raises complex legal/enterprise pricing negotiation, set handoffRequired=true.
Return strict JSON: { "spokenReply": string, "stage": string, "leadScore": number, "handoffRequired": boolean, "dncTriggered": boolean }`;

export class GeminiSalesSession {
  constructor(callSid, direction = 'outbound') {
    this.callSid = callSid;
    this.direction = direction;
    this.history = [];
    this.transcript = [];
    this.lastState = { stage: 'Opening', leadScore: 20, handoffRequired: false, dncTriggered: false };
  }

  record(speaker, text) {
    this.transcript.push({ timestamp: new Date().toISOString(), speaker, text });
  }

  async generateReply(callerText) {
    this.record('Prospect', callerText);
    const apiKey = process.env.GEMINI_API_KEY;
    const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

    if (!apiKey) {
      throw new Error('GEMINI_API_KEY is missing in telephony environment.');
    }

    this.history.push({ role: 'user', parts: [{ text: callerText }] });

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
          contents: this.history.slice(-16),
          generationConfig: {
            temperature: 0.4,
            maxOutputTokens: 220,
            responseMimeType: 'application/json'
          }
        })
      }
    );

    if (!res.ok) {
      throw new Error(`Gemini API returned ${res.status}`);
    }

    const data = await res.json();
    const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
    const parsed = JSON.parse(raw);
    const reply = parsed.spokenReply || 'Could you share a bit more about how your team currently handles that?';

    this.history.push({ role: 'model', parts: [{ text: reply }] });
    this.record('Maya (AI SDR)', reply);
    this.lastState = { ...this.lastState, ...parsed };
    return this.lastState;
  }
}
