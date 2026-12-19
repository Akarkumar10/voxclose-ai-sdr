import 'dotenv/config';
import express from 'express';
import http from 'http';
import { WebSocketServer } from 'ws';
import twilio from 'twilio';
import { createDeepgramStream } from './services/deepgram.js';
import { streamTTS } from './services/elevenlabs.js';
import { GeminiSalesSession } from './services/geminiAgent.js';
import { syncCallOutcome } from './services/crmConnector.js';

const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

const PORT = process.env.PORT || 8080;
const PUBLIC_DOMAIN = process.env.PUBLIC_SERVER_DOMAIN || `localhost:${PORT}`;

// Health check
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'voxclose-telephony-bridge' });
});

// Trigger Outbound Sales Call via Twilio REST API
app.post('/outbound-call', async (req, res) => {
  try {
    const { to, prospectName } = req.body || {};
    if (!to) return res.status(400).json({ error: 'Destination phone number (to) is required.' });

    const client = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);
    const call = await client.calls.create({
      to,
      from: process.env.TWILIO_PHONE_NUMBER,
      url: `https://${PUBLIC_DOMAIN}/twiml/voice?direction=outbound&name=${encodeURIComponent(prospectName || '')}`
    });

    res.json({ status: 'dialing', callSid: call.sid });
  } catch (err) {
    res.status(500).json({ error: 'Failed to initiate outbound call', detail: err.message });
  }
});

// TwiML Webhook for Inbound & Outbound Calls
app.post('/twiml/voice', (req, res) => {
  const direction = req.query.direction || 'inbound';
  const twiml = new twilio.twiml.VoiceResponse();
  const connect = twiml.connect();
  connect.stream({
    url: `wss://${PUBLIC_DOMAIN}/media-stream`,
    track: 'inbound_track'
  }).parameter({ name: 'direction', value: String(direction) });

  res.type('text/xml');
  res.send(twiml.toString());
});

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/media-stream' });

wss.on('connection', (twilioWs) => {
  let streamSid = null;
  let callSid = null;
  let session = null;
  let dgStream = null;
  let ttsAbortController = null;

  const stopPlaybackForBargeIn = () => {
    if (ttsAbortController) {
      ttsAbortController.abort();
      ttsAbortController = null;
    }
    if (streamSid && twilioWs.readyState === 1) {
      twilioWs.send(JSON.stringify({ event: 'clear', streamSid }));
    }
  };

  const speakToCaller = async (text) => {
    stopPlaybackForBargeIn();
    ttsAbortController = new AbortController();
    try {
      await streamTTS({
        text,
        signal: ttsAbortController.signal,
        onAudioChunk: (base64Payload) => {
          if (streamSid && twilioWs.readyState === 1) {
            twilioWs.send(JSON.stringify({
              event: 'media',
              streamSid,
              media: { payload: base64Payload }
            }));
          }
        }
      });
    } catch (err) {
      if (err.name !== 'AbortError') {
        console.error('[TTS Error]', err.message);
      }
    }
  };

  twilioWs.on('message', async (raw) => {
    const msg = JSON.parse(raw.toString());

    if (msg.event === 'start') {
      streamSid = msg.start.streamSid;
      callSid = msg.start.callSid;
      const direction = msg.start.customParameters?.direction || 'inbound';
      session = new GeminiSalesSession(callSid, direction);

      dgStream = createDeepgramStream({
        onSpeechStarted: () => stopPlaybackForBargeIn(),
        onTranscript: async (utterance) => {
          if (!utterance) return;
          try {
            const turn = await session.generateReply(utterance);
            await speakToCaller(turn.spokenReply);
            if (turn.dncTriggered) {
              console.log(`[Compliance] DNC triggered on call ${callSid}. Ending call.`);
            }
          } catch (err) {
            console.error('[Agent Turn Error]', err.message);
          }
        },
        onError: (err) => console.error('[Deepgram Error]', err.message)
      });

      const opening = direction === 'outbound'
        ? 'Hi there, this is Maya, an AI assistant calling from RevPulse AI. This call may be recorded for quality. Did I catch you at an okay moment for thirty seconds?'
        : 'Thanks for calling RevPulse AI, this is Maya, your AI sales assistant. How can I help your revenue team today?';
      session.record('Maya (AI SDR)', opening);
      await speakToCaller(opening);
    }

    if (msg.event === 'media' && dgStream) {
      dgStream.sendAudio(msg.media.payload);
    }

    if (msg.event === 'stop') {
      if (dgStream) dgStream.close();
      stopPlaybackForBargeIn();
      if (session) {
        await syncCallOutcome({
          callSid,
          direction: session.direction,
          finalState: session.lastState,
          verbatimTranscript: session.transcript,
          endedAt: new Date().toISOString()
        });
      }
    }
  });
});

server.listen(PORT, () => {
  console.log(`VoxClose Telephony Bridge listening on port ${PORT}`);
});
