import { loadLeads, SAMPLE_LEADS } from '../services/storage.js';

export function renderCRMView({ container, getSettings, notify }) {
  let includeSamples = true;
  let statusFilter = 'ALL';

  function draw() {
    const liveLeads = loadLeads();
    const allLeads = includeSamples ? [...liveLeads, ...SAMPLE_LEADS] : liveLeads;
    const filtered = statusFilter === 'ALL'
      ? allLeads
      : allLeads.filter((l) => l.classification === statusFilter);

    container.innerHTML = `
      <div class="card">
        <div class="card-header" style="flex-wrap:wrap;">
          <div>
            <h2 class="card-title">CRM Pipeline &amp; Call Audit Log</h2>
            <p class="card-subtitle">Verbatim transcripts are locked separately from extracted BANT summaries.</p>
          </div>
          <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
            <label style="font-size:12px; color:var(--text-muted); display:flex; align-items:center; gap:5px;">
              <input id="crm-toggle-samples" type="checkbox" ${includeSamples ? 'checked' : ''} />
              Include Sample Leads
            </label>
            <select id="crm-filter" class="input" style="width:auto;">
              <option value="ALL" ${statusFilter === 'ALL' ? 'selected' : ''}>All Statuses</option>
              <option value="Hot" ${statusFilter === 'Hot' ? 'selected' : ''}>Hot</option>
              <option value="Warm" ${statusFilter === 'Warm' ? 'selected' : ''}>Warm</option>
              <option value="Cold" ${statusFilter === 'Cold' ? 'selected' : ''}>Cold</option>
              <option value="DNC" ${statusFilter === 'DNC' ? 'selected' : ''}>DNC</option>
            </select>
            <button id="export-csv-btn" class="btn btn-secondary btn-sm">Export CSV</button>
            <button id="export-json-btn" class="btn btn-secondary btn-sm">Export JSON</button>
          </div>
        </div>

        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Prospect</th>
                <th>Source</th>
                <th>Status</th>
                <th>Score</th>
                <th>Pain Point / Need</th>
                <th>Outcome</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${filtered.length === 0 ? '<tr><td colspan="7" style="text-align:center; color:var(--text-muted); padding:24px;">No leads match this filter. Complete a call in Live Call Studio to populate live records.</td></tr>' : filtered.map((lead) => `
                <tr>
                  <td>
                    <strong>${lead.prospectName}</strong><br/>
                    <span style="font-size:12px; color:var(--text-muted);">${lead.companyName} &bull; ${lead.email}</span>
                  </td>
                  <td><span class="badge badge-cold">${lead.isSample ? 'Sample' : 'Live'} / ${lead.direction}</span></td>
                  <td><span class="badge badge-${lead.classification.toLowerCase()}">${lead.classification}</span></td>
                  <td><strong>${lead.leadScore}</strong>/100</td>
                  <td style="max-width:260px;">${lead.need || (lead.painPoints || []).join(', ')}</td>
                  <td>${lead.callOutcome}</td>
                  <td>
                    <button class="btn btn-secondary btn-sm view-lead-btn" data-id="${lead.id}">Inspect</button>
                    <button class="btn btn-primary btn-sm push-crm-btn" data-id="${lead.id}">Sync CRM</button>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <div id="lead-inspector" class="card hidden" style="margin-top:16px;"></div>
    `;

    container.querySelector('#crm-toggle-samples').addEventListener('change', (e) => {
      includeSamples = e.target.checked;
      draw();
    });

    container.querySelector('#crm-filter').addEventListener('change', (e) => {
      statusFilter = e.target.value;
      draw();
    });

    container.querySelector('#export-csv-btn').addEventListener('click', () => {
      const headers = ['prospectName', 'companyName', 'email', 'direction', 'classification', 'leadScore', 'budget', 'authority', 'need', 'timeline', 'callOutcome'];
      const rows = [headers.join(',')].concat(
        filtered.map((l) => headers.map((h) => `"${String(l[h] ?? '').replace(/"/g, '""')}"`).join(','))
      );
      downloadBlob(rows.join('\n'), 'voxclose-crm-leads.csv', 'text/csv');
      notify('CRM leads exported to CSV.');
    });

    container.querySelector('#export-json-btn').addEventListener('click', () => {
      downloadBlob(JSON.stringify(filtered, null, 2), 'voxclose-crm-leads.json', 'application/json');
      notify('CRM leads exported to JSON.');
    });

    container.querySelectorAll('.view-lead-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const lead = allLeads.find((l) => l.id === btn.dataset.id);
        if (!lead) return;
        const box = container.querySelector('#lead-inspector');
        box.classList.remove('hidden');
        box.innerHTML = `
          <div class="card-header">
            <div>
              <h3 class="card-title">Lead Audit Record: ${lead.prospectName} (${lead.companyName})</h3>
              <p class="card-subtitle">AI Extraction (Editable) vs. Verbatim Transcript (Immutable)</p>
            </div>
            <button id="close-inspector" class="btn btn-secondary btn-sm">Close</button>
          </div>
          <p style="font-size:13px; margin-bottom:10px;"><strong>Executive Summary:</strong> ${lead.executiveSummary}</p>
          <p style="font-size:13px; margin-bottom:10px;"><strong>BANT:</strong> Budget: ${lead.budget} | Authority: ${lead.authority} | Timeline: ${lead.timeline}</p>
          <p style="font-size:13px; margin-bottom:12px;"><strong>Next Action:</strong> ${lead.recommendedNextAction}</p>
          <div style="background:#0f172a; border:1px solid var(--border); border-radius:8px; padding:12px;">
            <div style="font-size:11px; color:var(--accent); font-weight:700; margin-bottom:8px;">IMMUTABLE VERBATIM TRANSCRIPT</div>
            ${(lead.verbatimTranscript || []).length === 0
              ? '<p style="font-size:12px; color:var(--text-muted);">No transcript recorded for this entry.</p>'
              : lead.verbatimTranscript.map((t) => `<p style="font-size:12px; margin-bottom:5px;"><strong>[${t.timestamp}] ${t.speaker}:</strong> ${t.text}</p>`).join('')}
          </div>
        `;
        box.querySelector('#close-inspector').addEventListener('click', () => box.classList.add('hidden'));
      });
    });

    container.querySelectorAll('.push-crm-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const lead = allLeads.find((l) => l.id === btn.dataset.id);
        const settings = getSettings();
        try {
          const res = await fetch('/api/crm-sync', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ lead, webhookUrl: settings.webhookUrl })
          });
          const data = await res.json();
          notify(data.message || (data.synced ? 'Lead synced to external CRM webhook.' : 'CRM sync checked.'));
        } catch {
          notify('Serverless CRM relay unavailable locally. Use CSV/JSON export or deploy to Vercel.');
        }
      });
    });
  }

  draw();
  return { refresh: draw };
}

function downloadBlob(content, filename, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
