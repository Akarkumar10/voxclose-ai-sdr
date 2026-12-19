import { VoiceEngine } from '../services/voiceEngine.js';
import { sendSalesTurn, extractPostCallCRM } from '../services/llmClient.js';
import { saveLead, saveMeeting } from '../services/storage.js';

const STAGES = ['Opening', 'Discovery', 'Qualification', 'Product Pitch', 'Objection Handling', 'Closing'];

export function initCallStudio({ container, getKB, getSettings, onDataChanged, notify }) {
  let callActive = false;
  let callStartMs = 0;
  let timerInterval = null;
  let transcript = [];
  let history = [];
  let liveState = createInitialState();

  function createInitialState() {
    return {
      stage: 'Opening',
      sentiment: 'Neutral',
      bant: { budget: 'Unknown', authority: 'Unknown', need: 'Unknown', timeline: 'Unknown' },
      leadScore: 20,
      objections: [],
      handoffRequired: false,
      dncTriggered: false
    };
  }

  container.innerHTML = `
    <div class="studio-grid">
      <!-- Left: Call Setup & Quick Simulator Controls -->
      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Call Control &amp; Context</h2>
            <p class="card-subtitle">Outbound or Inbound Session</p>
          </div>
        </div>

        <div class="form-group">
          <label for="call-direction">Call Direction</label>
          <select id="call-direction" class="input">
            <option value="outbound">Outbound Sales Call</option>
            <option value="inbound">Inbound Sales Inquiry</option>
          </select>
        </div>

        <div class="form-group">
          <label for="prospect-name">Prospect Name</label>
          <input id="prospect-name" class="input" value="Aarav Sharma" />
        </div>

        <div class="form-group">
          <label for="prospect-company">Company</label>
          <input id="prospect-company" class="input" value="ScaleOps Tech" />
        </div>

        <div class="form-group">
          <label for="prospect-industry">Industry</label>
          <input id="prospect-industry" class="input" value="B2B SaaS" />
        </div>

        <div style="display:flex; gap:8px; margin-bottom:14px;">
          <button id="start-call-btn" class="btn btn-success" style="flex:1;">Start Voice Call</button>
          <button id="end-call-btn" class="btn btn-danger" style="flex:1;" disabled>End &amp; Sync CRM</button>
        </div>

        <div style="border-top:1px solid var(--border); padding-top:12px;">
          <p class="card-subtitle" style="margin-bottom:6px; font-weight:600;">1-Click Objection &amp; Edge-Case Simulator</p>
          <div class="chip-grid" id="sim-chips">
            <button class="chip" data-say="We already use HubSpot, why would we need another tool?">Already have solution</button>
            <button class="chip" data-say="Honestly this sounds too expensive for our 20-person team.">Too expensive</button>
            <button class="chip" data-say="I am busy right now, just send me an email.">Send me an email</button>
            <button class="chip" data-say="Our inbound leads wait 3 hours for follow-up and I own the $1,800/month RevOps budget for Q1.">Strong BANT Signal</button>
            <button class="chip" data-say="Yes, let us book a demo for Thursday. My email is aarav@scaleops.io">Agree to Demo</button>
            <button class="chip chip-danger" data-say="Can I speak with a human regarding enterprise SOC 2 legal terms?">Trigger Human Handoff</button>
            <button class="chip chip-danger" data-say="Please remove me from your list and do not call again.">Trigger DNC Compliance</button>
          </div>
        </div>
      </div>

      <!-- Center: Live Transcript, Waveform & Voice Input -->
      <div class="card">
        <div class="dialer-status">
          <div>
            <span id="call-dot" class="pulse-dot"></span>
            <strong id="call-status-text">Ready to dial</strong>
          </div>
          <span id="call-timer" style="font-variant-numeric: tabular-nums; font-size:13px; color:var(--text-muted);">00:00</span>
        </div>

        <canvas id="wave-canvas" class="waveform-canvas" width="680" height="54"></canvas>

        <div id="transcript-box" class="transcript-box">
          <div class="msg msg-system">Click "Start Voice Call" to begin. Speaking into your mic automatically interrupts the AI (barge-in). Recording disclosure is announced on outbound calls.</div>
        </div>

        <div class="composer-row">
          <button id="mic-btn" class="btn btn-primary" disabled>Speak (Mic)</button>
          <button id="barge-btn" class="btn btn-secondary" disabled title="Interrupt AI playback">Interrupt</button>
          <input id="text-reply-input" class="input" placeholder="Or type prospect response and press Enter..." disabled />
          <button id="send-text-btn" class="btn btn-secondary" disabled>Send</button>
        </div>
      </div>

      <!-- Right: Live BANT & Sales Intelligence HUD -->
      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Live Sales HUD</h2>
            <p class="card-subtitle">Real-time BANT &amp; Sentiment</p>
          </div>
          <span id="hud-sentiment" class="badge badge-cold">Neutral</span>
        </div>

        <div class="stage-list" id="hud-stages">
          ${STAGES.map((s) => `<div class="stage-pill" data-stage="${s}">${s}</div>`).join('')}
        </div>

        <div style="display:flex; justify-content:space-between; font-size:12px; font-weight:700;">
          <span>Lead Qualification Score</span>
          <span id="hud-score-val">20 / 100</span>
        </div>
        <div class="score-bar-track"><div id="hud-score-bar" class="score-bar-fill"></div></div>

        <div class="bant-item"><span class="bant-label">Budget</span><span id="bant-budget" class="bant-val">Unknown</span></div>
        <div class="bant-item"><span class="bant-label">Authority</span><span id="bant-authority" class="bant-val">Unknown</span></div>
        <div class="bant-item"><span class="bant-label">Need</span><span id="bant-need" class="bant-val">Unknown</span></div>
        <div class="bant-item"><span class="bant-label">Timeline</span><span id="bant-timeline" class="bant-val">Unknown</span></div>

        <div id="handoff-alert" class="compliance-box hidden" style="margin-top:10px; border-color:var(--warning); color:#fde68a;">
          <strong>Human Handoff Recommended:</strong> Complex negotiation or explicit human request detected. Briefing ready for AE transfer.
        </div>

        <div style="margin-top:14px; border-top:1px solid var(--border); padding-top:12px;">
          <button id="quick-book-demo-btn" class="btn btn-primary" style="width:100%;" disabled>Book Demo &amp; Generate Invite</button>
        </div>
      </div>
    </div>
  `;

  const els = {
    direction: container.querySelector('#call-direction'),
    prospectName: container.querySelector('#prospect-name'),
    prospectCompany: container.querySelector('#prospect-company'),
    prospectIndustry: container.querySelector('#prospect-industry'),
    startBtn: container.querySelector('#start-call-btn'),
    endBtn: container.querySelector('#end-call-btn'),
    micBtn: container.querySelector('#mic-btn'),
    bargeBtn: container.querySelector('#barge-btn'),
    textInput: container.querySelector('#text-reply-input'),
    sendTextBtn: container.querySelector('#send-text-btn'),
    transcriptBox: container.querySelector('#transcript-box'),
    callDot: container.querySelector('#call-dot'),
    callStatus: container.querySelector('#call-status-text'),
    callTimer: container.querySelector('#call-timer'),
    hudSentiment: container.querySelector('#hud-sentiment'),
    hudScoreVal: container.querySelector('#hud-score-val'),
    hudScoreBar: container.querySelector('#hud-score-bar'),
    bantBudget: container.querySelector('#bant-budget'),
    bantAuthority: container.querySelector('#bant-authority'),
    bantNeed: container.querySelector('#bant-need'),
    bantTimeline: container.querySelector('#bant-timeline'),
    handoffAlert: container.querySelector('#handoff-alert'),
    bookDemoBtn: container.querySelector('#quick-book-demo-btn'),
    waveCanvas: container.querySelector('#wave-canvas')
  };

  const voice = new VoiceEngine({
    onTranscript: (text) => handleProspectUtterance(text),
    onStateChange: (state) => {
      els.callDot.className = 'pulse-dot ' + (state === 'listening' ? 'live' : state === 'speaking' ? 'speaking' : callActive ? 'live' : '');
      if (state === 'listening') els.callStatus.textContent = 'Listening to prospect...';
      else if (state === 'speaking') els.callStatus.textContent = 'Maya is speaking (click Interrupt or Speak to barge in)';
      else if (callActive) els.callStatus.textContent = 'Call live';
    },
    onError: (msg) => notify(msg)
  });
  voice.attachWaveform(els.waveCanvas);

  function appendMessage(speaker, text, type = 'agent') {
    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    if (type !== 'system') {
      transcript.push({ timestamp: time, speaker, text });
    }
    const div = document.createElement('div');
    div.className = `msg msg-${type}`;
    div.innerHTML = type === 'system'
      ? escapeHtml(text)
      : `<div class="msg-meta">${escapeHtml(speaker)} &bull; ${time}</div><div>${escapeHtml(text)}</div>`;
    els.transcriptBox.appendChild(div);
    els.transcriptBox.scrollTop = els.transcriptBox.scrollHeight;
  }

  function updateHUD() {
    const activeIdx = STAGES.indexOf(liveState.stage);
    container.querySelectorAll('.stage-pill').forEach((pill, i) => {
      pill.classList.remove('active', 'done');
      if (i < activeIdx) pill.classList.add('done');
      if (i === activeIdx) pill.classList.add('active');
    });

    els.hudSentiment.textContent = liveState.sentiment;
    els.hudSentiment.className = 'badge ' + (
      liveState.sentiment === 'Positive' ? 'badge-hot' :
      liveState.sentiment === 'Frustrated' ? 'badge-dnc' :
      liveState.sentiment === 'Hesitant' ? 'badge-warm' : 'badge-cold'
    );
    els.hudScoreVal.textContent = `${liveState.leadScore} / 100`;
    els.hudScoreBar.style.width = `${Math.max(5, Math.min(100, liveState.leadScore))}%`;
    els.bantBudget.textContent = liveState.bant.budget;
    els.bantAuthority.textContent = liveState.bant.authority;
    els.bantNeed.textContent = liveState.bant.need;
    els.bantTimeline.textContent = liveState.bant.timeline;
    els.handoffAlert.classList.toggle('hidden', !liveState.handoffRequired);
  }

  async function startCall() {
    const kb = getKB();
    const settings = getSettings();
    callActive = true;
    callStartMs = Date.now();
    transcript = [];
    history = [];
    liveState = createInitialState();

    els.transcriptBox.innerHTML = '';
    els.startBtn.disabled = true;
    els.endBtn.disabled = false;
    els.micBtn.disabled = false;
    els.bargeBtn.disabled = false;
    els.textInput.disabled = false;
    els.sendTextBtn.disabled = false;
    els.bookDemoBtn.disabled = false;
    updateHUD();

    timerInterval = setInterval(() => {
      const sec = Math.floor((Date.now() - callStartMs) / 1000);
      const m = String(Math.floor(sec / 60)).padStart(2, '0');
      const s = String(sec % 60).padStart(2, '0');
      els.callTimer.textContent = `${m}:${s}`;
    }, 1000);

    const name = els.prospectName.value.trim() || 'there';
    const opening = els.direction.value === 'outbound'
      ? `Hi ${name}, this is ${kb.agentName}, an AI sales assistant calling from ${kb.companyName}. This call may be recorded for quality. Did I catch you at an okay moment for thirty seconds?`
      : `Thanks for calling ${kb.companyName}, this is ${kb.agentName}, your AI sales assistant. What can I help your revenue team with today?`;

    appendMessage(`${kb.agentName} (AI SDR)`, opening, 'agent');
    history.push({ role: 'model', parts: [{ text: opening }] });
    await voice.speak(opening, settings.voiceRate);
  }

  async function handleProspectUtterance(text) {
    if (!callActive || !text.trim()) return;
    const kb = getKB();
    const settings = getSettings();
    voice.stopSpeaking();

    appendMessage(els.prospectName.value.trim() || 'Prospect', text, 'user');
    els.callStatus.textContent = 'Analyzing intent & retrieving KB...';

    try {
      const result = await sendSalesTurn({
        userText: text,
        history,
        state: liveState,
        kb,
        callContext: {
          direction: els.direction.value,
          prospectName: els.prospectName.value.trim(),
          companyName: els.prospectCompany.value.trim(),
          industry: els.prospectIndustry.value.trim()
        },
        settings
      });

      history.push({ role: 'user', parts: [{ text }] });
      history.push({ role: 'model', parts: [{ text: result.spokenReply }] });

      if (result.objectionDetected && result.objectionDetected !== 'None' && !liveState.objections.includes(result.objectionDetected)) {
        liveState.objections.push(result.objectionDetected);
      }

      liveState = {
        ...liveState,
        stage: result.stage || liveState.stage,
        sentiment: result.sentiment || liveState.sentiment,
        bant: { ...liveState.bant, ...(result.bant || {}) },
        leadScore: typeof result.leadScore === 'number' ? result.leadScore : liveState.leadScore,
        handoffRequired: Boolean(result.handoffRequired || liveState.handoffRequired),
        dncTriggered: Boolean(result.dncTriggered)
      };
      updateHUD();

      appendMessage(`${kb.agentName} (AI SDR)`, result.spokenReply, 'agent');
      await voice.speak(result.spokenReply, settings.voiceRate);

      if (liveState.dncTriggered) {
        appendMessage('System', 'Compliance Guardrail: Do Not Call logged immediately. Ending call.', 'system');
        await endCall();
      }
    } catch (err) {
      notify(`Engine error: ${err.message}`);
      appendMessage('System', `Error: ${err.message}`, 'system');
    }
  }

  async function endCall() {
    if (!callActive) return;
    callActive = false;
    clearInterval(timerInterval);
    voice.stopListening();
    voice.stopSpeaking();

    const durationSec = Math.max(1, Math.floor((Date.now() - callStartMs) / 1000));
    els.startBtn.disabled = false;
    els.endBtn.disabled = true;
    els.micBtn.disabled = true;
    els.bargeBtn.disabled = true;
    els.textInput.disabled = true;
    els.sendTextBtn.disabled = true;
    els.callDot.className = 'pulse-dot';
    els.callStatus.textContent = 'Call ended. Extracting CRM record...';

    const lead = await extractPostCallCRM({
      transcript,
      callContext: {
        direction: els.direction.value,
        prospectName: els.prospectName.value.trim(),
        companyName: els.prospectCompany.value.trim(),
        industry: els.prospectIndustry.value.trim()
      },
      liveState,
      durationSec,
      settings: getSettings()
    });

    saveLead(lead);
    onDataChanged();
    els.callStatus.textContent = `Saved to CRM (${lead.classification} | ${lead.leadScore}/100)`;
    notify(`Call logged to CRM: ${lead.prospectName} (${lead.classification}, ${lead.leadScore}/100)`);
  }

  els.startBtn.addEventListener('click', startCall);
  els.endBtn.addEventListener('click', endCall);
  els.micBtn.addEventListener('click', () => voice.startListening());
  els.bargeBtn.addEventListener('click', () => {
    voice.stopSpeaking();
    notify('AI interrupted (barge-in).');
  });

  const submitTyped = () => {
    const val = els.textInput.value.trim();
    if (!val) return;
    els.textInput.value = '';
    handleProspectUtterance(val);
  };
  els.sendTextBtn.addEventListener('click', submitTyped);
  els.textInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') submitTyped();
  });

  container.querySelectorAll('#sim-chips .chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      if (!callActive) {
        notify('Start a voice call first to test simulator prompts.');
        return;
      }
      handleProspectUtterance(chip.dataset.say);
    });
  });

  els.bookDemoBtn.addEventListener('click', () => {
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
    tomorrow.setHours(11, 0, 0, 0);
    const meeting = {
      id: `mtg-${Date.now()}`,
      title: `RevPulse AI Demo - ${els.prospectCompany.value.trim() || 'Prospect'}`,
      prospectName: els.prospectName.value.trim() || 'Prospect',
      companyName: els.prospectCompany.value.trim() || 'Company',
      email: 'Captured in call notes',
      scheduledFor: tomorrow.toISOString(),
      notes: `BANT Score: ${liveState.leadScore}/100 | Need: ${liveState.bant.need}`
    };
    saveMeeting(meeting);
    onDataChanged();
    notify('Demo booked! View invite and .ics export in the Meetings tab.');
  });
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
}
