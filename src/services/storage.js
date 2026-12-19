import { DEFAULT_KNOWLEDGE_BASE } from '../config/knowledgeBase.js';

const KEYS = {
  KB: 'voxclose_kb_v1',
  LEADS: 'voxclose_leads_v1',
  MEETINGS: 'voxclose_meetings_v1',
  SETTINGS: 'voxclose_settings_v1'
};

export const SAMPLE_LEADS = [
  {
    id: 'sample-1',
    isSample: true,
    createdAt: '2026-12-16T09:15:00Z',
    direction: 'outbound',
    prospectName: 'Priya Menon',
    companyName: 'CloudScale Systems',
    phone: '+91 98201 44120',
    email: 'priya.menon@cloudscale.io',
    industry: 'B2B SaaS',
    currentSolution: 'HubSpot + Manual SDR dialer',
    painPoints: ['Slow inbound speed-to-lead (3+ hours)', 'Incomplete CRM qualification notes'],
    budget: '$1,500 to $2,000/month approved',
    authority: 'VP of Revenue Operations (Decision Maker)',
    need: 'Automate inbound qualification and BANT capture',
    timeline: 'Within 30 days (Q1 rollout)',
    objectionsRaised: ['Already have a solution'],
    buyingIntent: 'High',
    leadScore: 88,
    classification: 'Hot',
    callOutcome: 'Demo Scheduled',
    durationSec: 214,
    recommendedNextAction: 'Run 15-min HubSpot sync demo on Thursday',
    executiveSummary: 'Strong fit for Scale plan. Pain around 3-hour inbound response lag and manual HubSpot logging.',
    verbatimTranscriptLocked: true,
    verbatimTranscript: [
      { timestamp: '09:15:02', speaker: 'Maya (AI SDR)', text: 'Hi Priya, this is Maya, an AI assistant from RevPulse AI. Did I catch you at an okay moment?' },
      { timestamp: '09:15:11', speaker: 'Prospect', text: 'Sure, you have two minutes. We already use HubSpot though.' },
      { timestamp: '09:15:24', speaker: 'Maya (AI SDR)', text: 'Great to hear you are on HubSpot. Most teams keep HubSpot and bring us in when inbound leads wait hours for a callback. How fast are reps reaching new demo requests today?' },
      { timestamp: '09:15:40', speaker: 'Prospect', text: 'Honestly around three hours, and notes are inconsistent. We have about $1,800 a month budgeted to fix this before next month.' }
    ]
  },
  {
    id: 'sample-2',
    isSample: true,
    createdAt: '2026-12-17T14:30:00Z',
    direction: 'inbound',
    prospectName: 'Daniel Carter',
    companyName: 'Meridian Logistics Tech',
    phone: '+44 20 7946 0821',
    email: 'd.carter@meridianlog.co.uk',
    industry: 'Logistics SaaS',
    currentSolution: 'Salesforce Enterprise',
    painPoints: ['High SDR turnover', 'Unqualified demos reaching AEs'],
    budget: 'Evaluating under $1,000/month',
    authority: 'Sales Manager (Needs CFO sign-off)',
    need: 'Pre-qualify outbound leads before AE handoff',
    timeline: 'Q2 2027',
    objectionsRaised: ['Too expensive', 'Need to speak with management'],
    buyingIntent: 'Medium',
    leadScore: 62,
    classification: 'Warm',
    callOutcome: 'Follow-up Sent',
    durationSec: 178,
    recommendedNextAction: 'Share Growth tier ROI one-pager for CFO review',
    executiveSummary: 'Interested in Growth plan ($790/mo) to filter AE demos. Requires CFO sign-off next quarter.',
    verbatimTranscriptLocked: true,
    verbatimTranscript: [
      { timestamp: '14:30:05', speaker: 'Maya (AI SDR)', text: 'Thanks for calling RevPulse AI, this is Maya, your AI sales assistant. What prompted your call today?' },
      { timestamp: '14:30:18', speaker: 'Prospect', text: 'Our AEs are sitting on too many unqualified demos, but I need to check budget with our CFO.' }
    ]
  },
  {
    id: 'sample-3',
    isSample: true,
    createdAt: '2026-12-18T11:05:00Z',
    direction: 'outbound',
    prospectName: 'Rohan Kulkarni',
    companyName: 'Apex Industrial Supply',
    phone: '+91 98450 31902',
    email: 'Not stated',
    industry: 'Manufacturing',
    currentSolution: 'Spreadsheets',
    painPoints: ['No active CRM'],
    budget: 'Unknown',
    authority: 'Operations Coordinator',
    need: 'No immediate software budget',
    timeline: 'Not this year',
    objectionsRaised: ['Not interested', 'Call me next month'],
    buyingIntent: 'Low',
    leadScore: 22,
    classification: 'Cold',
    callOutcome: 'Nurture',
    durationSec: 74,
    recommendedNextAction: 'Place in 90-day educational nurture',
    executiveSummary: 'Outside core ICP currently due to lack of CRM and no near-term budget.',
    verbatimTranscriptLocked: true,
    verbatimTranscript: []
  }
];

export function loadKB() {
  try {
    const raw = localStorage.getItem(KEYS.KB);
    return raw ? JSON.parse(raw) : structuredClone(DEFAULT_KNOWLEDGE_BASE);
  } catch {
    return structuredClone(DEFAULT_KNOWLEDGE_BASE);
  }
}

export function saveKB(kb) {
  localStorage.setItem(KEYS.KB, JSON.stringify(kb));
}

export function resetKB() {
  localStorage.removeItem(KEYS.KB);
  return structuredClone(DEFAULT_KNOWLEDGE_BASE);
}

export function loadLeads() {
  try {
    const raw = localStorage.getItem(KEYS.LEADS);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveLead(lead) {
  const leads = loadLeads();
  leads.unshift(lead);
  localStorage.setItem(KEYS.LEADS, JSON.stringify(leads));
  return leads;
}

export function loadMeetings() {
  try {
    const raw = localStorage.getItem(KEYS.MEETINGS);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveMeeting(meeting) {
  const meetings = loadMeetings();
  meetings.unshift(meeting);
  localStorage.setItem(KEYS.MEETINGS, JSON.stringify(meetings));
  return meetings;
}

export function loadSettings() {
  const defaults = {
    mode: 'sandbox',
    geminiModel: 'gemini-2.5-flash',
    webhookUrl: '',
    voiceRate: 1.05
  };
  try {
    const saved = JSON.parse(localStorage.getItem(KEYS.SETTINGS) || '{}');
    return {
      ...defaults,
      ...saved,
      geminiKey: sessionStorage.getItem('voxclose_byok_key') || ''
    };
  } catch {
    return { ...defaults, geminiKey: '' };
  }
}

export function saveSettings(settings) {
  const { geminiKey, ...persistent } = settings;
  localStorage.setItem(KEYS.SETTINGS, JSON.stringify(persistent));
  if (geminiKey) {
    sessionStorage.setItem('voxclose_byok_key', geminiKey);
  } else {
    sessionStorage.removeItem('voxclose_byok_key');
  }
}
