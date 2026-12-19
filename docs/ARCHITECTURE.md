# System Architecture & Latency Budget

## 1. End-to-End Voice Latency Target (< 900ms P50)

In real-time PSTN sales calls, conversational naturalness breaks down above 1,200ms turn latency. The `/telephony` microservice targets sub-900ms response start through streaming pipelines:

1. **Twilio Media Streams Ingress**: 20ms mulaw 8kHz packets over persistent WebSocket (~40ms).
2. **Deepgram Nova-2 Streaming STT**: Endpointing set to 300ms with VAD speech events (~320ms).
3. **Gemini 2.5 Flash Reasoning**: Compact system prompt + sliding 16-turn context window (~280ms TTFT).
4. **ElevenLabs Turbo v2.5 TTS**: `ulaw_8000` direct output skips transcoding overhead (~220ms TTFB).

## 2. Barge-In (Interruption) Handling

- **Browser Mode**: Starting microphone capture or clicking Interrupt immediately calls `window.speechSynthesis.cancel()`.
- **Telephony Mode**: Deepgram emits a `SpeechStarted` VAD event. The server immediately triggers `AbortController.abort()` on the active ElevenLabs stream and sends a Twilio `{ event: "clear", streamSid }` frame to flush the phone buffer.

## 3. Security Model

- No API credentials are bundled in frontend JavaScript.
- `/api/chat` enforces IP-based sliding-window rate limiting and payload length caps.
- BYOK credentials are restricted to `sessionStorage` and purged automatically on tab close.
- CRM webhooks require HTTPS and are relayed server-side to prevent CORS and token leaks.

## 4. Data & Audit Integrity

- Every call saves two distinct objects: the **immutable verbatim transcript** (`verbatimTranscriptLocked: true`) and the **structured BANT extraction**.
- Analytics distinguish `isSample: true` benchmark records from live calls to prevent metric contamination.
