import { buildSalesSystemPrompt } from '../config/salesPrompt.js';

/**
 * Deterministic Zero-Cost Consultative Sandbox Simulator.
 * Allows LinkedIn visitors to test full 6-stage sales calls, BANT extraction,
 * objection playbooks, human handoff, and DNC compliance with zero API cost.
 */
function runSandboxTurn(userText, state, kb) {
  const lower = userText.toLowerCase();
  const next = structuredClone(state);

  // 1. Compliance: Immediate DNC check
  if (/do not call|stop calling|remove me|take me off|unsubscribe|dnc/.test(lower)) {
    return {
      spokenReply: 'I understand completely. I have marked your number as Do Not Call right now and we will not contact you again. Have a good day.',
      stage: 'Closing',
      sentiment: 'Frustrated',
      bant: next.bant,
      leadScore: 5,
      objectionDetected: 'Do Not Call Request',
      handoffRequired: false,
      dncTriggered: true
    };
  }

  // 2. Human Handoff detection
  if (/human|real person|manager|legal|custom contract|soc 2|enterprise discount|speak to someone/.test(lower)) {
    return {
      spokenReply: 'Absolutely, let me connect you directly with a senior Account Executive who handles custom scoping. I will pass along a crisp summary of our conversation so you do not have to repeat yourself.',
      stage: 'Closing',
      sentiment: 'Curious',
      bant: next.bant,
      leadScore: Math.max(next.leadScore, 72),
      objectionDetected: 'Human Handoff Requested',
      handoffRequired: true,
      dncTriggered: false
    };
  }

  // 3. Extract BANT clues naturally from utterance
  if (/\$|budget|thousand|k\b|month|approved|spend/.test(lower)) {
    next.bant.budget = userText.slice(0, 80);
    next.leadScore = Math.min(95, next.leadScore + 18);
  }
  if (/vp|director|head of|founder|ceo|cfo|decision|sign off|i decide|my team/.test(lower)) {
    next.bant.authority = userText.slice(0, 80);
    next.leadScore = Math.min(95, next.leadScore + 15);
  }
  if (/slow|hours|hubspot|salesforce|crm|unqualified|manual|notes|leads|pipeline|missed/.test(lower)) {
    next.bant.need = userText.slice(0, 80);
    next.leadScore = Math.min(95, next.leadScore + 20);
  }
  if (/this month|next month|q1|q2|weeks|days|asap|immediately|quarter/.test(lower)) {
    next.bant.timeline = userText.slice(0, 80);
    next.leadScore = Math.min(95, next.leadScore + 15);
  }

  // 4. Objection Playbook matching
  const playbookMap = [
    { regex: /not interested|no thanks/, key: 'Not interested' },
    { regex: /already have|already use|using another|existing tool/, key: 'Already have a solution' },
    { regex: /expensive|cost too much|pricey|too much/, key: 'Too expensive' },
    { regex: /send.*email|email me/, key: 'Send me an email' },
    { regex: /no time|busy|in a meeting/, key: 'No time right now' },
    { regex: /not changing|locked in|contract/, key: 'Not changing vendors' },
    { regex: /management|boss|cfo|board|committee/, key: 'Need to speak with management' },
    { regex: /next month|later|call back/, key: 'Call me next month' }
  ];

  for (const item of playbookMap) {
    if (item.regex.test(lower)) {
      const pb = kb.objectionPlaybooks.find((p) => p.trigger.toLowerCase() === item.key.toLowerCase());
      return {
        spokenReply: pb ? pb.response : 'That makes complete sense. What would need to be true for this to be worth a closer look?',
        stage: 'Objection Handling',
        sentiment: 'Hesitant',
        bant: next.bant,
        leadScore: next.leadScore,
        objectionDetected: item.key,
        handoffRequired: false,
        dncTriggered: false
      };
    }
  }

  // 5. Closing / Demo agreement
  if (/demo|thursday|friday|tomorrow|schedule|book|calendar|@/.test(lower)) {
    return {
      spokenReply: 'Awesome, I can lock in a 15-minute live walkthrough with our Account Executive. Go ahead and click Book Demo on the right to grab the calendar invite, and let me know if any colleagues should join.',
      stage: 'Closing',
      sentiment: 'Positive',
      bant: next.bant,
      leadScore: Math.min(98, Math.max(next.leadScore + 15, 82)),
      objectionDetected: 'None',
      handoffRequired: false,
      dncTriggered: false
    };
  }

  // 6. Stage Progression
  if (next.stage === 'Opening') {
    return {
      spokenReply: `Appreciate the moment. Quick question to see if ${kb.companyName} is even relevant: how is your sales team currently qualifying inbound inquiries and logging them into your CRM?`,
      stage: 'Discovery',
      sentiment: 'Neutral',
      bant: next.bant,
      leadScore: Math.max(next.leadScore, 30),
      objectionDetected: 'None',
      handoffRequired: false,
      dncTriggered: false
    };
  }

  if (next.stage === 'Discovery') {
    return {
      spokenReply: `That is a very common bottleneck. For context, ${kb.verifiedOutcomes[0]} Are you personally leading the evaluation for fixing that this quarter, or is someone else involved too?`,
      stage: 'Qualification',
      sentiment: 'Curious',
      bant: next.bant,
      leadScore: Math.max(next.leadScore, 52),
      objectionDetected: 'None',
      handoffRequired: false,
      dncTriggered: false
    };
  }

  if (next.stage === 'Qualification') {
    return {
      spokenReply: `Got it, that helps a ton. Our Growth plan starts at ${kb.pricing[0].price} and plugs directly into HubSpot and Salesforce without ripping out your stack. Would a quick 15-minute demo later this week make sense to see it on your workflow?`,
      stage: 'Product Pitch',
      sentiment: 'Positive',
      bant: next.bant,
      leadScore: Math.max(next.leadScore, 70),
      objectionDetected: 'None',
      handoffRequired: false,
      dncTriggered: false
    };
  }

  return {
    spokenReply: 'Thanks for sharing that. Based on what you described, I can set up a tailored 15-minute walkthrough with our sales specialist. What email address should I send the calendar invite to?',
    stage: 'Closing',
    sentiment: 'Positive',
    bant: next.bant,
    leadScore: Math.min(96, Math.max(next.leadScore + 8, 76)),
    objectionDetected: 'None',
    handoffRequired: false,
    dncTriggered: false
  };
}

export async function sendSalesTurn({ userText, history, state, kb, callContext, settings }) {
  if (settings.mode === 'sandbox') {
    return runSandboxTurn(userText, state, kb);
  }

  const systemPrompt = buildSalesSystemPrompt(kb, callContext);

  if (settings.mode === 'proxy') {
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ systemPrompt, history, userMessage: userText })
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || `Proxy error (${res.status})`);
    }
    return await res.json();
  }

  if (settings.mode === 'byok') {
    if (!settings.geminiKey) {
      throw new Error('BYOK mode selected, but no Gemini API key is saved in Engine Settings.');
    }
    const model = settings.geminiModel || 'gemini-2.5-flash';
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(settings.geminiKey)}`;

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [
          ...history.slice(-16),
          { role: 'user', parts: [{ text: userText }] }
        ],
        generationConfig: {
          temperature: 0.45,
          maxOutputTokens: 320,
          responseMimeType: 'application/json'
        }
      })
    });

    if (!res.ok) throw new Error(`Gemini API error (${res.status})`);
    const data = await res.json();
    const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
    return JSON.parse(raw);
  }

  return runSandboxTurn(userText, state, kb);
}

export async function extractPostCallCRM({ transcript, callContext, liveState, durationSec, settings }) {
  const score = liveState.dncTriggered ? 0 : liveState.leadScore;
  const classification = liveState.dncTriggered
    ? 'DNC'
    : score >= 75 ? 'Hot' : score >= 45 ? 'Warm' : 'Cold';

  const fallback = {
    id: `lead-${Date.now()}`,
    isSample: false,
    createdAt: new Date().toISOString(),
    direction: callContext.direction,
    prospectName: callContext.prospectName || 'Unknown Prospect',
    companyName: callContext.companyName || 'Unknown Company',
    phone: callContext.phone || 'Web Voice Session',
    email: extractEmail(transcript) || 'Not stated',
    industry: callContext.industry || 'B2B Technology',
    currentSolution: 'Captured in transcript',
    painPoints: liveState.bant.need !== 'Unknown' ? [liveState.bant.need] : ['Needs further discovery'],
    budget: liveState.bant.budget,
    authority: liveState.bant.authority,
    need: liveState.bant.need,
    timeline: liveState.bant.timeline,
    objectionsRaised: liveState.objections.length ? liveState.objections : ['None'],
    buyingIntent: score >= 75 ? 'High' : score >= 45 ? 'Medium' : 'Low',
    leadScore: score,
    classification,
    callOutcome: liveState.dncTriggered
      ? 'Do Not Call Logged'
      : liveState.handoffRequired
        ? 'Human Handoff Triggered'
        : score >= 75 ? 'Qualified for Demo' : 'Follow-up Needed',
    durationSec,
    recommendedNextAction: liveState.dncTriggered
      ? 'Suppress permanently across all outbound lists.'
      : score >= 75 ? 'Send calendar invite and AE briefing.' : 'Send targeted case study email.',
    executiveSummary: `${classification} lead (${score}/100) from ${callContext.direction} call. Stage reached: ${liveState.stage}.`,
    verbatimTranscriptLocked: true,
    verbatimTranscript: structuredClone(transcript)
  };

  if (settings.mode === 'proxy') {
    try {
      const res = await fetch('/api/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transcript, prospectMeta: callContext })
      });
      if (res.ok) {
        const aiData = await res.json();
        return { ...fallback, ...aiData, id: fallback.id, verbatimTranscriptLocked: true, verbatimTranscript: fallback.verbatimTranscript };
      }
    } catch {
      return fallback;
    }
  }

  return fallback;
}

function extractEmail(transcript) {
  const joined = transcript.map((t) => t.text).join(' ');
  const match = joined.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  return match ? match[0] : '';
}
