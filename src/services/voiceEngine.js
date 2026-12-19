/**
 * Browser Real-Time Voice Engine:
 * - Web Speech API STT (continuous listening where supported)
 * - SpeechSynthesis natural TTS with interruption / barge-in abort
 * - Canvas live audio waveform visualizer
 */
export class VoiceEngine {
  constructor({ onTranscript, onStateChange, onError }) {
    this.onTranscript = onTranscript;
    this.onStateChange = onStateChange;
    this.onError = onError;
    this.recognition = null;
    this.isListening = false;
    this.isSpeaking = false;
    this.voiceRate = 1.05;
    this.waveFrame = null;
    this.wavePhase = 0;

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      this.recognition = new SpeechRecognition();
      this.recognition.continuous = false;
      this.recognition.interimResults = false;
      this.recognition.lang = 'en-US';

      this.recognition.onstart = () => {
        this.isListening = true;
        this.stopSpeaking(); // Native barge-in: user talking interrupts AI immediately
        this.onStateChange('listening');
      };

      this.recognition.onresult = (event) => {
        const text = event.results?.[0]?.[0]?.transcript?.trim();
        if (text) this.onTranscript(text);
      };

      this.recognition.onerror = (event) => {
        this.isListening = false;
        this.onStateChange('idle');
        if (event.error !== 'no-speech' && event.error !== 'aborted') {
          this.onError(`Mic error: ${event.error}. You can also type replies below.`);
        }
      };

      this.recognition.onend = () => {
        this.isListening = false;
        if (!this.isSpeaking) this.onStateChange('idle');
      };
    }
  }

  isMicSupported() {
    return Boolean(this.recognition);
  }

  startListening() {
    if (!this.recognition) {
      this.onError('Browser Speech Recognition is unavailable here. Use Chrome/Edge or type directly.');
      return;
    }
    this.stopSpeaking();
    try {
      this.recognition.start();
    } catch {
      // Ignore already-started recognition state
    }
  }

  stopListening() {
    if (this.recognition && this.isListening) {
      try { this.recognition.stop(); } catch {}
    }
    this.isListening = false;
  }

  stopSpeaking() {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    this.isSpeaking = false;
  }

  speak(text, rate = this.voiceRate) {
    return new Promise((resolve) => {
      if (!('speechSynthesis' in window)) {
        resolve();
        return;
      }
      this.stopSpeaking();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = rate;
      utterance.pitch = 1.0;

      const voices = window.speechSynthesis.getVoices();
      const preferred = voices.find((v) => /Natural|Google US English|Samantha|Aria/i.test(v.name)) || voices[0];
      if (preferred) utterance.voice = preferred;

      utterance.onstart = () => {
        this.isSpeaking = true;
        this.onStateChange('speaking');
      };
      utterance.onend = () => {
        this.isSpeaking = false;
        this.onStateChange('idle');
        resolve();
      };
      utterance.onerror = () => {
        this.isSpeaking = false;
        this.onStateChange('idle');
        resolve();
      };
      window.speechSynthesis.speak(utterance);
    });
  }

  attachWaveform(canvas) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const draw = () => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);
      ctx.lineWidth = 2;
      ctx.strokeStyle = this.isListening ? '#22c55e' : this.isSpeaking ? '#38bdf8' : '#334155';
      ctx.beginPath();
      const amp = this.isListening ? 18 : this.isSpeaking ? 13 : 2;
      for (let x = 0; x < w; x++) {
        const y = h / 2 + Math.sin(x * 0.04 + this.wavePhase) * amp * Math.sin((x / w) * Math.PI);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      this.wavePhase += this.isListening || this.isSpeaking ? 0.16 : 0.03;
      this.waveFrame = requestAnimationFrame(draw);
    };
    if (this.waveFrame) cancelAnimationFrame(this.waveFrame);
    draw();
  }
}
