// H1: actually write the session to the phone's calendar (and remove it again, H3).
// The app only reports success after the calendar confirms the write.
import * as Calendar from 'expo-calendar';
import { Platform } from 'react-native';
import { REMINDER_MINUTES } from './data';

const MATCH = {
  google: /google|gmail/i,
  outlook: /outlook|exchange|hotmail|live\.com|office/i,
};
const NAMES = { apple: 'Apple Calendar', google: 'Google Calendar', outlook: 'Outlook' };

async function ensurePermission() {
  const { status } = await Calendar.requestCalendarPermissionsAsync();
  if (status !== 'granted') {
    throw new Error('Courtside needs access to your calendar. Turn it on in Settings → Courtside → Calendars, then try again.');
  }
}

async function pickCalendar(key) {
  const cals = (await Calendar.getCalendarsAsync(Calendar.EntityTypes.EVENT)).filter((c) => c.allowsModifications);
  if (MATCH[key]) {
    const hit = cals.find((c) => MATCH[key].test(`${c.title} ${c.source?.name || ''} ${c.source?.type || ''} ${c.ownerAccount || ''}`));
    if (hit) return hit.id;
    if (Platform.OS === 'ios' || cals.length) {
      throw new Error(`No ${NAMES[key]} account was found on this phone. Add it in Settings, or choose a different calendar.`);
    }
  }
  if (Platform.OS === 'ios') {
    try {
      return (await Calendar.getDefaultCalendarAsync()).id;
    } catch (e) {
      // fall through
    }
  }
  const primary = cals.find((c) => c.isPrimary) || cals[0];
  if (!primary) throw new Error('No calendar on this phone can be edited.');
  return primary.id;
}

export async function addSessionToCalendar(session, { calendar, reminder, location }) {
  await ensurePermission();
  const calendarId = await pickCalendar(calendar);
  const start = new Date(session.start);
  const end = new Date(start.getTime() + session.durationMin * 60e3);
  const minutes = REMINDER_MINUTES[reminder];
  const eventId = await Calendar.createEventAsync(calendarId, {
    title: session.title,
    startDate: start,
    endDate: end,
    location,
    notes: `${session.type} · ${session.level}${session.coach ? ` · ${session.coach}` : ''}\nBooked with Courtside.`,
    alarms: minutes ? [{ relativeOffset: -minutes }] : [],
  });
  return { eventId };
}

export async function removeSessionFromCalendar(session, reg) {
  if (!reg?.calendarEventId) return;
  await ensurePermission();
  try {
    await Calendar.deleteEventAsync(reg.calendarEventId);
  } catch (e) {
    // Already deleted in the Calendar app — nothing left to remove.
  }
}

export const CALENDAR_WRITES_DIRECTLY = true;
