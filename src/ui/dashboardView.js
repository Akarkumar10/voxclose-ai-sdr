import Chart from 'chart.js/auto';
import { loadLeads, loadMeetings, SAMPLE_LEADS } from '../services/storage.js';

export function renderDashboardView({ container }) {
  let mode = 'combined';
  let statusChart = null;
  let objectionChart = null;

  function draw() {
    const live = loadLeads();
    const dataset = mode === 'live' ? live : [...live, ...SAMPLE_LEADS];
    const meetings = loadMeetings();

    const totalCalls = dataset.length;
    const qualified = dataset.filter((l) => l.classification === 'Hot' || l.classification === 'Warm').length;
    const hotCount = dataset.filter((l) => l.classification === 'Hot').length;
    const avgDuration = totalCalls
      ? Math.round(dataset.reduce((acc, l) => acc + (l.durationSec || 0), 0) / totalCalls)
      : 0;
    const qualRate = totalCalls ? Math.round((qualified / totalCalls) * 100) : 0;

    container.innerHTML = `
      <div class="card-header" style="margin-bottom:14px;">
        <div>
          <h2 class="card-title">Sales Performance &amp; Conversation Intelligence</h2>
          <p class="card-subtitle">Strict separation between Live Calls and Sample Benchmark Data.</p>
        </div>
        <select id="dash-mode" class="input" style="width:auto;">
          <option value="combined" ${mode === 'combined' ? 'selected' : ''}>Live + Sample Benchmark (${live.length + SAMPLE_LEADS.length})</option>
          <option value="live" ${mode === 'live' ? 'selected' : ''}>Live Calls Only (${live.length})</option>
        </select>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card"><div class="kpi-label">Total Calls Analyzed</div><div class="kpi-value">${totalCalls}</div></div>
        <div class="kpi-card"><div class="kpi-label">Qualified Leads (Hot + Warm)</div><div class="kpi-value" style="color:var(--success);">${qualified}</div></div>
        <div class="kpi-card"><div class="kpi-label">Qualification Rate</div><div class="kpi-value" style="color:var(--accent);">${qualRate}%</div></div>
        <div class="kpi-card"><div class="kpi-label">Hot Leads / Meetings</div><div class="kpi-value">${hotCount} / ${meetings.length}</div></div>
        <div class="kpi-card"><div class="kpi-label">Avg Call Duration</div><div class="kpi-value">${avgDuration}s</div></div>
      </div>

      <div class="charts-grid">
        <div class="card">
          <div class="card-header"><h3 class="card-title">Lead Qualification Distribution</h3></div>
          <div class="chart-box"><canvas id="chart-status"></canvas></div>
        </div>
        <div class="card">
          <div class="card-header"><h3 class="card-title">Top Customer Objections</h3></div>
          <div class="chart-box"><canvas id="chart-objections"></canvas></div>
        </div>
      </div>
    `;

    container.querySelector('#dash-mode').addEventListener('change', (e) => {
      mode = e.target.value;
      draw();
    });

    if (statusChart) statusChart.destroy();
    if (objectionChart) objectionChart.destroy();

    const counts = { Hot: 0, Warm: 0, Cold: 0, DNC: 0 };
    const objMap = {};
    dataset.forEach((l) => {
      counts[l.classification] = (counts[l.classification] || 0) + 1;
      (l.objectionsRaised || []).forEach((o) => {
        if (o && o !== 'None') objMap[o] = (objMap[o] || 0) + 1;
      });
    });

    statusChart = new Chart(container.querySelector('#chart-status'), {
      type: 'doughnut',
      data: {
        labels: ['Hot', 'Warm', 'Cold', 'DNC'],
        datasets: [{
          data: [counts.Hot, counts.Warm, counts.Cold, counts.DNC],
          backgroundColor: ['#22c55e', '#f59e0b', '#94a3b8', '#ef4444'],
          borderWidth: 0
        }]
      },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { color: '#cbd5e1' } } } }
    });

    const objLabels = Object.keys(objMap).length ? Object.keys(objMap) : ['No objections logged'];
    const objValues = Object.keys(objMap).length ? Object.values(objMap) : [0];

    objectionChart = new Chart(container.querySelector('#chart-objections'), {
      type: 'bar',
      data: {
        labels: objLabels,
        datasets: [{
          label: 'Occurrences',
          data: objValues,
          backgroundColor: '#38bdf8',
          borderRadius: 6
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: { ticks: { color: '#94a3b8' }, grid: { color: '#1e293b' } },
          y: { beginAtZero: true, ticks: { color: '#94a3b8', stepSize: 1 }, grid: { color: '#1e293b' } }
        },
        plugins: { legend: { display: false } }
      }
    });
  }

  draw();
  return { refresh: draw };
}
