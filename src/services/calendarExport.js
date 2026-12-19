function toICSDate(dateObj) {
  return dateObj.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
}

export function downloadICS(meeting) {
  const start = new Date(meeting.scheduledFor);
  const end = new Date(start.getTime() + 30 * 60 * 1000);

  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//VoxClose AI SDR//Demo Scheduler//EN',
    'BEGIN:VEVENT',
    `UID:${meeting.id}@voxclose.ai`,
    `DTSTAMP:${toICSDate(new Date())}`,
    `DTSTART:${toICSDate(start)}`,
    `DTEND:${toICSDate(end)}`,
    `SUMMARY:${meeting.title}`,
    `DESCRIPTION:Prospect: ${meeting.prospectName} (${meeting.companyName})\nNotes: ${meeting.notes || 'Qualified via VoxClose AI SDR'}`,
    'END:VEVENT',
    'END:VCALENDAR'
  ].join('\r\n');

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `voxclose-demo-${meeting.id}.ics`;
  a.click();
  URL.revokeObjectURL(url);
}

export function buildGoogleCalendarUrl(meeting) {
  const start = new Date(meeting.scheduledFor);
  const end = new Date(start.getTime() + 30 * 60 * 1000);
  const dates = `${toICSDate(start)}/${toICSDate(end)}`;
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: meeting.title,
    dates,
    details: `Qualified by VoxClose AI SDR. Prospect: ${meeting.prospectName} (${meeting.companyName}). Email: ${meeting.email || 'Pending'}.`
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}
