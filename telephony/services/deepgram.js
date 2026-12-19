import WebSocket from 'ws';

/**
 * Opens a real-time Deepgram Nova-2 streaming STT socket configured for Twilio mulaw 8kHz audio.
 * Supports utterance_end and speech_started events for sub-300ms barge-in detection.
 */
export function createDeepgramStream({ onTranscript, onSpeechStarted, onError }) {
  const apiKey = process.env.DEEPGRAM_API_KEY;
  if (!apiKey) {
    throw new Error('DEEPGRAM_API_KEY is required for PSTN streaming STT.');
  }

  const params = new URLSearchParams({
    model: 'nova-2-phonecall',
    encoding: 'mulaw',
    sample_rate: '8000',
    channels: '1',
    punctuate: 'true',
    interim_results: 'true',
    endpointing: '300',
    vad_events: 'true'
  });

  const ws = new WebSocket(`wss://api.deepgram.com/v1/listen?${params.toString()}`, {
    headers: { Authorization: `Token ${apiKey}` }
  });

  ws.on('message', (raw) => {
    try {
      const msg = JSON.parse(raw.toString());
      if (msg.type === 'SpeechStarted' && onSpeechStarted) {
        onSpeechStarted();
      }
      if (msg.type === 'Results') {
        const alt = msg.channel?.alternatives?.[0];
        if (alt?.transcript && msg.is_final) {
          onTranscript(alt.transcript.trim());
        }
      }
    } catch (err) {
      if (onError) onError(err);
    }
  });

  ws.on('error', (err) => {
    if (onError) onError(err);
  });

  return {
    sendAudio(base64Mulaw) {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(Buffer.from(base64Mulaw, 'base64'));
      }
    },
    close() {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'CloseStream' }));
        ws.close();
      }
    }
  };
}
