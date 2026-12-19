import { loadMeetings, saveMeeting } from '../services/storage.js';
import { downloadICS, buildGoogleCalendarUrl } from '../services/calendarExport.js';

export function renderMeetingsView({ container, notify }) {
  function draw() {
    const meetings = loadMeetings();
    container.innerHTML = `
      <div class="card" style="margin-bottom:18px;">
        <div class="card-header">
          <div>
            <h2 class="card-title">Scheduled Demos &amp; Calendar Queue</h2>
            <p class="card-subtitle">Download RFC-5545 .ics invites or push directly to Google Calendar.</p>
          </div>
          <button id="add-demo-btn" class="btn btn-primary btn-sm">+ Manual Demo Slot</button>
        </div>

        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Meeting</th>
                <th>Prospect</th>
                <th>Scheduled Time</th>
                <th>Notes</th>
                <th>Calendar Export</th>
              </tr>
            </thead>
            <tbody>
              ${meetings.length === 0
                ? '<tr><td colspan="5" style="text-align:center; color:var(--text-muted); padding:24px;">No demos scheduled yet. Book one during a live call or click "+ Manual Demo Slot".</td></tr>'
                : meetings.map((m) => `
                  <tr>
                    <td><strong>${m.title}</strong></td>
                    <td>${m.prospectName} (${m.companyName})</td>
                    <td>${new Date(m.scheduledFor).toLocaleString()}</td>
                    <td>${m.notes || ''}</td>
                    <td>
                      <button class="btn btn-secondary btn-sm dl-ics-btn" data-id="${m.id}">Download .ics</button>
                      <a class="btn btn-primary btn-sm" style="text-decoration:none;" href="${buildGoogleCalendarUrl(m)}" target="_blank" rel="noopener">Google Calendar</a>
                    </td>
                  </tr>
                `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    container.querySelector('#add-demo-btn').addEventListener('click', () => {
      const slot = new Date(Date.now() + 48 * 60 * 60 * 1000);
      slot.setHours(15, 0, 0, 0);
      saveMeeting({
        id: `mtg-${Date.now()}`,
        title: 'RevPulse AI Discovery Demo',
        prospectName: 'Sample Executive',
        companyName: 'Enterprise Prospect',
        scheduledFor: slot.toISOString(),
        notes: 'Scheduled from Meetings panel'
      });
      draw();
      notify('New demo slot added.');
    });

    container.querySelectorAll('.dl-ics-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const m = meetings.find((x) => x.id === btn.dataset.id);
        if (m) downloadICS(m);
      });
    });
  }

  draw();
  return { refresh: draw };
}
