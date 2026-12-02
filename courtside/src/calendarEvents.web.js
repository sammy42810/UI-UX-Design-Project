// Web version of calendarEvents.native.js. A browser can't write to the phone's calendar,
// so we hand over a standard .ics event file that Apple Calendar, Google Calendar and
// Outlook all import. Removing sends a matching cancellation file (same UID).
import { REMINDER_MINUTES } from './data';

const pad = (n) => String(n).padStart(2, '0');
const stamp = (d) => `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}00Z`;
const esc = (t) => String(t).replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');

function ics(session, { location, reminder, cancel }) {
  const start = new Date(session.start);
  const end = new Date(start.getTime() + session.durationMin * 60e3);
  const minutes = REMINDER_MINUTES[reminder];
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Courtside//Prototype//EN',
    `METHOD:${cancel ? 'CANCEL' : 'PUBLISH'}`,
    'BEGIN:VEVENT',
    `UID:${session.id}@courtside.app`,
    `SEQUENCE:${cancel ? 1 : 0}`,
    `DTSTAMP:${stamp(new Date())}`,
    `DTSTART:${stamp(start)}`,
    `DTEND:${stamp(end)}`,
    `SUMMARY:${esc(session.title)}`,
    location ? `LOCATION:${esc(location)}` : null,
    `DESCRIPTION:${esc(`${session.type} · ${session.level}. Booked with Courtside.`)}`,
    cancel ? 'STATUS:CANCELLED' : 'STATUS:CONFIRMED',
    !cancel && minutes ? `BEGIN:VALARM\r\nTRIGGER:-PT${minutes}M\r\nACTION:DISPLAY\r\nDESCRIPTION:${esc(session.title)}\r\nEND:VALARM` : null,
    'END:VEVENT',
    'END:VCALENDAR',
  ].filter(Boolean);
  return lines.join('\r\n');
}

function download(name, text) {
  const blob = new Blob([text], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const fileName = (session, suffix = '') => `${session.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}${suffix}.ics`;

export async function addSessionToCalendar(session, { reminder, location }) {
  download(fileName(session), ics(session, { reminder, location }));
  return { eventId: null };
}

export async function removeSessionFromCalendar(session, reg) {
  download(fileName(session, '-cancelled'), ics(session, { location: null, reminder: reg?.reminder, cancel: true }));
}

export const CALENDAR_WRITES_DIRECTLY = false;
