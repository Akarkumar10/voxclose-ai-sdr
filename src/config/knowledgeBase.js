export const DEFAULT_KNOWLEDGE_BASE = {
  companyName: 'RevPulse AI',
  agentName: 'Maya',
  productName: 'RevPulse Revenue Intelligence Suite',
  tagline: 'Automated B2B pipeline qualification, speed-to-lead routing, and CRM hygiene for mid-market revenue teams.',
  icp: 'B2B SaaS and IT Services teams with 15 to 250 sales reps running HubSpot or Salesforce.',
  pricing: [
    { tier: 'Growth', price: '$790/month', includes: 'Up to 15 seats, HubSpot & Salesforce bi-directional sync, AI call summaries, automated lead scoring.' },
    { tier: 'Scale', price: '$1,850/month', includes: 'Up to 50 seats, custom ABM intent routing, multi-channel follow-up triggers, dedicated CSM.' },
    { tier: 'Enterprise', price: 'Custom annual pricing', includes: 'Unlimited seats, SOC 2 Type II private cloud, SSO, custom SLA. Requires human AE scoping.' }
  ],
  verifiedOutcomes: [
    'Northstar Cloud (60-rep SaaS team) reduced average inbound speed-to-lead from 4 hours to 6 minutes in 45 days.',
    'FinBridge Ops cut manual CRM data entry by 5.2 hours per rep per week after connecting HubSpot and Slack alerts.'
  ],
  competitors: {
    legacyDialers: 'Legacy auto-dialers focus on call volume without understanding conversation context or updating BANT fields automatically.',
    manualSDRs: 'RevPulse augments human SDRs by qualifying inbound inquiries and dormant leads first so reps spend time on live demos.'
  },
  objectionPlaybooks: [
    {
      trigger: 'Not interested',
      response: 'Completely fair, I hear that a lot when I call out of the blue. Just so I do not waste your time, are you already happy with how fast inbound leads get qualified into HubSpot or Salesforce today?'
    },
    {
      trigger: 'Already have a solution',
      response: 'Glad to hear you already have something running. Most teams we speak with already use a dialer or CRM workflow, and only look at us when reps still lose hours logging notes or chasing cold leads. How smooth is that handoff right now?'
    },
    {
      trigger: 'Too expensive',
      response: 'Makes total sense to watch software spend closely. Our Growth plan starts at $790 a month for up to 15 reps, which teams usually benchmark against the pipeline lost from slow follow-ups. What budget range are you targeting for sales automation this quarter?'
    },
    {
      trigger: 'Send me an email',
      response: 'Happy to send a crisp two-minute overview instead of a long brochure. So I only send what is relevant, what is the biggest bottleneck in your sales pipeline right now, and what is the best email for you?'
    },
    {
      trigger: 'No time right now',
      response: 'Totally respect your schedule. Would Thursday morning or Friday afternoon work better for a quick 10-minute look, or should I follow up next week?'
    },
    {
      trigger: 'Not changing vendors',
      response: 'Understood, ripping and replacing tools mid-year is painful. We actually sit alongside HubSpot and Salesforce rather than replacing them. When does your current contract come up for review?'
    },
    {
      trigger: 'Need to speak with management',
      response: 'Of course, decisions like this always involve leadership. What metrics does your VP of Sales or CFO care most about right now so we can share a one-page ROI summary for them?'
    },
    {
      trigger: 'Call me next month',
      response: 'Happy to check back next month. Just so I come prepared, is there a specific Q1 or Q2 initiative kicking off then?'
    }
  ]
};
