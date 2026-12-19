import { loadKB, loadSettings, saveSettings } from './services/storage.js';
import { initCallStudio } from './ui/callStudio.js';
import { renderCRMView } from './ui/crmView.js';
import { renderKnowledgeView } from './ui/knowledgeView.js';
import { renderMeetingsView } from './ui/meetingsView.js';
import { renderDashboardView } from './ui/dashboardView.js';

let currentKB = loadKB();
let currentSettings = loadSettings();

const toastContainer = document.getElementById('toast-container');
function notify(message) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = message;
  toastContainer.appendChild(el);
  setTimeout(() => el.remove(), 3800);
}

function updateRuntimeBadge() {
  const badge = document.getElementById('runtime-badge');
  if (currentSettings.mode === 'sandbox') {
    badge.textContent = 'Sandbox Mode ($0 Cost)';
    badge.className = 'status-pill status-sandbox';
  } else if (currentSettings.mode === 'proxy') {
    badge.textContent = 'Live Server Proxy';
    badge.className = 'status-pill status-live';
  } else {
    badge.textContent = 'Live BYOK Gemini';
    badge.className = 'status-pill status-live';
  }
}

// Mount views
const crmController = renderCRMView({
  container: document.getElementById('view-crm'),
  getSettings: () => currentSettings,
  notify
});

const kbController = renderKnowledgeView({
  container: document.getElementById('view-knowledge'),
  getKB: () => currentKB,
  setKB: (kb) => { currentKB = kb; },
  notify
});

const meetingsController = renderMeetingsView({
  container: document.getElementById('view-meetings'),
  notify
});

const dashboardController = renderDashboardView({
  container: document.getElementById('view-dashboard')
});

initCallStudio({
  container: document.getElementById('view-studio'),
  getKB: () => currentKB,
  getSettings: () => currentSettings,
  onDataChanged: () => {
    crmController.refresh();
    meetingsController.refresh();
    dashboardController.refresh();
  },
  notify
});

// Tab Routing
document.querySelectorAll('.nav-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const target = btn.dataset.tab;
    document.querySelectorAll('.nav-btn').forEach((b) => {
      b.classList.toggle('active', b === btn);
      b.setAttribute('aria-selected', String(b === btn));
    });
    document.querySelectorAll('.view-panel').forEach((panel) => {
      panel.classList.toggle('active', panel.id === `view-${target}`);
    });
    if (target === 'dashboard') dashboardController.refresh();
    if (target === 'crm') crmController.refresh();
    if (target === 'meetings') meetingsController.refresh();
  });
});

// Settings Modal
const modal = document.getElementById('settings-modal');
const modeSelect = document.getElementById('setting-mode');
const byokFields = document.getElementById('byok-fields');
const keyInput = document.getElementById('setting-gemini-key');
const modelInput = document.getElementById('setting-gemini-model');
const webhookInput = document.getElementById('setting-webhook');
const rateInput = document.getElementById('setting-voice-rate');
const rateLabel = document.getElementById('voice-rate-label');

function syncSettingsModal() {
  modeSelect.value = currentSettings.mode;
  keyInput.value = currentSettings.geminiKey || '';
  modelInput.value = currentSettings.geminiModel || 'gemini-2.5-flash';
  webhookInput.value = currentSettings.webhookUrl || '';
  rateInput.value = currentSettings.voiceRate || 1.05;
  rateLabel.textContent = `${rateInput.value}x`;
  byokFields.classList.toggle('hidden', modeSelect.value !== 'byok');
}

modeSelect.addEventListener('change', () => {
  byokFields.classList.toggle('hidden', modeSelect.value !== 'byok');
});

rateInput.addEventListener('input', () => {
  rateLabel.textContent = `${rateInput.value}x`;
});

document.getElementById('open-settings-btn').addEventListener('click', () => {
  syncSettingsModal();
  modal.classList.remove('hidden');
});

document.getElementById('close-settings-btn').addEventListener('click', () => {
  modal.classList.add('hidden');
});

document.getElementById('save-settings-btn').addEventListener('click', () => {
  currentSettings = {
    mode: modeSelect.value,
    geminiKey: keyInput.value.trim(),
    geminiModel: modelInput.value.trim() || 'gemini-2.5-flash',
    webhookUrl: webhookInput.value.trim(),
    voiceRate: Number(rateInput.value)
  };
  saveSettings(currentSettings);
  updateRuntimeBadge();
  modal.classList.add('hidden');
  notify('Engine settings updated.');
});

document.getElementById('test-health-btn').addEventListener('click', async () => {
  try {
    const res = await fetch('/api/health');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    notify(`Server Proxy OK | Gemini Configured: ${data.geminiConfigured ? 'Yes' : 'No'}`);
  } catch {
    notify('Serverless /api/health not active locally. Deploy to Vercel or use Sandbox / BYOK mode.');
  }
});

updateRuntimeBadge();
