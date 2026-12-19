# Telemarketing, Privacy & AI Compliance Checklist

Before deploying outbound PSTN calling in production, verify regional compliance requirements with legal counsel:

1. **AI & Recording Disclosure**: Outbound calls announce AI identity and call recording consent in Turn 1.
2. **Do-Not-Call (DNC) Suppression**: Phrases such as "stop calling", "remove me", or "do not call" trigger immediate `dncTriggered: true`, end the session, and tag the CRM record as `DNC` for permanent suppression.
3. **Regional Regulations**:
   - **United States**: Comply with TCPA consent rules for automated/AI outbound calls and National DNC Registry scrubbing.
   - **India**: Comply with TRAI TCCCPR / DND preferences and registered telemarketer headers.
   - **EU / UK**: Comply with GDPR lawful basis, recording consent, and data subject deletion requests.
4. **Anti-Hallucination Policy**: Pricing, SLAs, and customer case studies are strictly read from `knowledgeBase.js`. Requests outside verified bounds trigger a human AE handoff.
