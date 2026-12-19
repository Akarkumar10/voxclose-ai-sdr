/**
 * Streams mulaw 8kHz audio chunks from ElevenLabs Turbo v2.5 directly into Twilio Media Streams.
 * Supports AbortController cancellation so customer barge-in halts playback immediately.
 */
export async function streamTTS({ text, onAudioChunk, signal }) {
  const apiKey = process.env.ELEVENLABS_API_KEY;
  const voiceId = process.env.ELEVENLABS_VOICE_ID || 'EXAVITQu4vr4xnSDxMaL';
  if (!apiKey) {
    throw new Error('ELEVENLABS_API_KEY is required for PSTN streaming TTS.');
  }

  const url = `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}/stream?output_format=ulaw_8000&optimize_streaming_latency=3`;

  const response = await fetch(url, {
    method: 'POST',
    signal,
    headers: {
      'xi-api-key': apiKey,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      text,
      model_id: 'eleven_turbo_v2_5',
      voice_settings: {
        stability: 0.45,
        similarity_boost: 0.78,
        style: 0.2
      }
    })
  });

  if (!response.ok || !response.body) {
    throw new Error(`ElevenLabs TTS failed with status ${response.status}`);
  }

  const reader = response.body.getReader();
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (signal?.aborted) break;
    onAudioChunk(Buffer.from(value).toString('base64'));
  }
}
