# VoxClose AI SDR

**Production-ready AI Voice Sales Development Representative (SDR) & Revenue Command Center.**

VoxClose conducts real-time inbound and outbound consultative voice sales conversations, qualifies prospects using the BANT framework, handles objections with grounded playbooks, enforces recording and Do-Not-Call (DNC) compliance, books product demos, and syncs structured lead records to your CRM while preserving immutable verbatim transcripts.

---

## Architecture Overview

VoxClose is engineered with a modular, three-tier architecture so visitors can test it at **$0 cost in the browser** while revenue teams can deploy it to **real PSTN phone lines** without rewriting the sales logic.

```mermaid
flowchart LR
    A[Web Voice Studio / PSTN Caller] -->|Web Speech or Twilio Mulaw 8kHz| B[STT & Barge-In Controller]
    B -->|Deepgram Nova-2 / Browser STT| C[Consultative SDR Engine]
    C -->|Grounded in KB JSON| D[Gemini 2.5 Flash Proxy /api/chat]
    D -->|JSON Turn + BANT HUD| E[Streaming TTS: ElevenLabs / WebAudio]
    E -->|Audio Stream + Interrupt Abort| A
    C -->|Post-Call Audit| F[Immutable Verbatim Transcript + CRM Sync]
    F --> G[HubSpot / Salesforce / Webhook / CSV]
```

## Key Capabilities

- **3 Execution Modes**:
  1. **Zero-Cost Sandbox Simulator**: Works immediately on Vercel or GitHub Pages with $0 API spend so LinkedIn visitors can test live voice, barge-in, BANT scoring, and objection handling instantly.
  2. **Serverless AI Proxy (`/api/chat`, `/api/extract`)**: Keeps `GEMINI_API_KEY` strictly server-side with IP rate limiting and strict JSON output contracts.
  3. **Production PSTN Telephony Bridge (`/telephony`)**: Express + WebSocket microservice connecting Twilio Media Streams, Deepgram Nova-2 streaming STT, Gemini Flash, and ElevenLabs Turbo v2.5 TTS with sub-300ms barge-in abort.
- **6-Stage Consultative Methodology**: Opening, Discovery, BANT Qualification (1-100 lead score), Product Pitch, Objection Handling (8 editable playbooks), and Closing.
- **Strict Research & Data Integrity**: Verbatim call transcripts are locked and stored separately from AI-extracted CRM summaries. Dashboard analytics strictly separate Sample Benchmark rows from Live Calls.
- **Compliance Guardrails**: Outbound AI & recording disclosure, zero-hallucination KB grounding, immediate DNC suppression, and human AE handoff triggers.

---

## Cost Breakdown: Free Tier vs. Production Scale

| Layer | Free / Portfolio Showcase Tier | Production Telephony Scale |
| :--- | :--- | :--- |
| **Web App & API Proxy** | Vercel Hobby / GitHub Pages ($0/mo) | Vercel Pro / Cloud Run ($20/mo) |
| **LLM Reasoning** | Sandbox Simulator ($0) or Gemini Free Tier | Gemini 2.5 Flash (~$0.002 per 3-min call) |
| **Voice (STT + TTS)** | Browser Web Speech API ($0) | Deepgram Nova-2 + ElevenLabs (~$0.06/min) |
| **Phone Network (PSTN)** | WebRTC / Browser Mic ($0) | Twilio Programmable Voice (~$0.014/min) |
| **CRM & Scheduling** | LocalStorage + CSV/JSON + `.ics` ($0) | HubSpot Private App / Salesforce REST API |

---

## Quick Start (Local Development)

### 1. Run the Web Command Center
```bash
git clone https://github.com/<your-username>/voxclose-ai-sdr.git
cd voxclose-ai-sdr
npm install
npm run dev
```
Open `http://localhost:5173`. It runs immediately in **Sandbox Mode** with zero API keys required.

### 2. Deploy Live Demo to Vercel (Recommended for LinkedIn)
1. Push this repository to GitHub.
2. Import the repository in [Vercel](https://vercel.com/new).
3. (Optional) Add `GEMINI_API_KEY` in Vercel Environment Variables to enable **Live Server Proxy** mode.
4. Keep default **Sandbox Mode** or let visitors enter their own key in **BYOK Mode** (stored only in browser `sessionStorage`).

### 3. Optional: Run the Real Phone (PSTN) Telephony Microservice
```bash
cd telephony
cp ../.env.example .env
# Fill in TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_PHONE_NUMBER, DEEPGRAM_API_KEY, ELEVENLABS_API_KEY, GEMINI_API_KEY
npm install
npm start
```
Configure your Twilio phone number Voice webhook to `https://<your-domain>/twiml/voice`.

---

## Repository Structure

```text
voxclose-ai-sdr/
├── .github/workflows/ci.yml   # Automated CI build & syntax checks
├── api/                       # Vercel serverless functions (zero exposed keys)
│   ├── chat.js                # Rate-limited Gemini SDR proxy
│   ├── extract.js             # Post-call structured BANT audit extractor
│   ├── crm-sync.js            # HubSpot & generic HTTPS webhook relay
│   └── health.js              # Runtime status endpoint
├── src/                       # Modular Vite frontend application
│   ├── config/                # Editable Knowledge Base & system prompt builder
│   ├── services/              # Voice engine, LLM client, storage, .ics export
│   └── ui/                    # Call Studio, CRM, KB Editor, Meetings, Analytics
├── telephony/                 # Production Twilio + Deepgram + ElevenLabs server
│   ├── server.js              # Media Streams WebSocket + native barge-in
│   ├── services/              # Modular STT, LLM, TTS, and CRM connectors
│   └── Dockerfile             # Ready for Railway / Fly.io / Cloud Run
├── docs/
│   ├── ARCHITECTURE.md        # Latency budget & security model
│   ├── COMPLIANCE.md          # TCPA, TRAI DND, GDPR & AI disclosure guide
│   └── LINKEDIN_LAUNCH_KIT.md # GitHub setup & LinkedIn demo checklist
├── vercel.json
└── docker-compose.yml
```

## License

MIT License. See [LICENSE](./LICENSE).
