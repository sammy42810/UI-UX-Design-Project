// "Add to calendar" flow. Usability feedback (Bob D., Kerry) asked us to let people
// pick WHICH calendar app and then show a clear confirmation — so this is two steps.
// Heuristic evaluation fixes:
//  H1 — the event is really written (expo-calendar on the phone, an .ics file on the web),
//       and "Added" is shown only after that succeeds; failures show an error with Retry.
//  H3 — if the session is already in a calendar, this sheet offers "Remove from calendar".
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius } from '../theme';
import { CALENDARS, REMINDERS, clubOf, formatDayLong, formatTimeRange } from '../data';
import { useStore } from '../store';
import { addSessionToCalendar, removeSessionFromCalendar, CALENDAR_WRITES_DIRECTLY } from '../calendarEvents';
import { Button, Sheet, haptic } from './ui';

export function sessionLocation(session, groups) {
  const group = groups.find((g) => g.id === session.groupId);
  return `${clubOf(group)?.name || 'Club'} · ${session.court}`;
}

export default function CalendarSheet({ session, visible, onClose }) {
  const { state, dispatch } = useStore();
  const [step, setStep] = useState('pick'); // pick | saving | done | error | manage | removing | removed
  const [calendar, setCalendar] = useState(null);
  const [reminder, setReminder] = useState('1 hour before');
  const [error, setError] = useState(null);
  const [lastAction, setLastAction] = useState('add');

  const reg = session ? state.registrations[session.id] : null;

  useEffect(() => {
    if (visible) {
      setStep(reg?.calendar ? 'manage' : 'pick');
      setCalendar(reg?.calendar || state.user.defaultCalendar || null);
      setReminder(reg?.reminder || '1 hour before');
      setError(null);
    }
  }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!session) return null;

  const when = `${formatDayLong(session.start)} · ${formatTimeRange(session.start, session.durationMin)}`;

  const add = async () => {
    setLastAction('add');
    setStep('saving');
    try {
      const { eventId } = await addSessionToCalendar(session, { calendar, reminder, location: sessionLocation(session, state.groups) });
      dispatch({ type: 'ADD_TO_CALENDAR', id: session.id, calendar, reminder, eventId });
      haptic();
      setStep('done');
    } catch (e) {
      setError(e?.message || 'Something went wrong while saving to your calendar.');
      setStep('error');
    }
  };

  const remove = async () => {
    setLastAction('remove');
    setStep('removing');
    try {
      await removeSessionFromCalendar(session, reg);
      dispatch({ type: 'REMOVE_FROM_CALENDAR', id: session.id });
      haptic();
      setStep('removed');
    } catch (e) {
      setError(e?.message || 'Something went wrong while removing the event.');
      setStep('error');
    }
  };

  const label = calendar ? CALENDARS[calendar].label : '';

  return (
    <Sheet visible={visible} onClose={onClose}>
      {step === 'pick' ? (
        <View>
          <Text style={styles.h1}>Add to calendar</Text>
          <Text style={styles.sub}>
            {session.title} · {formatDayLong(session.start)}, {formatTimeRange(session.start, session.durationMin)}
          </Text>

          <Text style={styles.label}>Which calendar?</Text>
          {Object.entries(CALENDARS).map(([key, c]) => {
            const on = calendar === key;
            return (
              <Pressable
                key={key}
                onPress={() => setCalendar(key)}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                style={[styles.option, on && styles.optionOn]}
              >
                <Ionicons name={c.icon} size={22} color={on ? colors.primary : colors.muted} />
                <Text style={[styles.optionText, on && { color: colors.primaryDark }]}>{c.label}</Text>
                <Ionicons name={on ? 'radio-button-on' : 'radio-button-off'} size={22} color={on ? colors.primary : colors.faint} />
              </Pressable>
            );
          })}

          <Text style={styles.label}>Remind me</Text>
          <View style={styles.reminderRow}>
            {REMINDERS.map((r) => (
              <Pressable
                key={r}
                onPress={() => setReminder(r)}
                style={[styles.rChip, reminder === r && styles.rChipOn]}
                accessibilityRole="radio"
                accessibilityState={{ checked: reminder === r }}
              >
                <Text style={[styles.rChipText, reminder === r && { color: '#fff' }]}>{r}</Text>
              </Pressable>
            ))}
          </View>

          <Button title={calendar ? `Add to ${label}` : 'Choose a calendar'} icon="calendar" disabled={!calendar} onPress={add} style={{ marginTop: 22 }} />
          <Button title="Not now" variant="ghost" onPress={onClose} style={{ marginTop: 6 }} />
        </View>
      ) : step === 'saving' || step === 'removing' ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={[styles.sub, { textAlign: 'center', marginTop: 14 }]}>
            {step === 'saving' ? `Saving to ${label}…` : `Removing from ${label}…`}
          </Text>
        </View>
      ) : step === 'done' ? (
        <View style={styles.center}>
          <View style={styles.doneIcon}>
            <Ionicons name={CALENDAR_WRITES_DIRECTLY ? 'checkmark' : 'download'} size={40} color="#fff" />
          </View>
          <Text style={[styles.h1, { textAlign: 'center' }]}>{CALENDAR_WRITES_DIRECTLY ? `Added to ${label}` : 'Calendar event downloaded'}</Text>
          <Text style={[styles.sub, { textAlign: 'center' }]}>
            {session.title}
            {'\n'}
            {when}
            {reminder !== 'None' ? `\nReminder: ${reminder}` : ''}
          </Text>
          <Text style={[styles.note, { textAlign: 'center' }]}>
            {CALENDAR_WRITES_DIRECTLY ? `Saved in your ${label} app.` : `Open the downloaded file to add it to ${label}.`}
          </Text>
          <Button title="Done" onPress={onClose} style={{ alignSelf: 'stretch', marginTop: 20 }} />
        </View>
      ) : step === 'error' ? (
        <View style={styles.center}>
          <View style={[styles.doneIcon, { backgroundColor: colors.danger }]}>
            <Ionicons name="alert" size={40} color="#fff" />
          </View>
          <Text style={[styles.h1, { textAlign: 'center' }]}>{lastAction === 'add' ? `Couldn't add to ${label}` : `Couldn't remove from ${label}`}</Text>
          <Text style={[styles.sub, { textAlign: 'center' }]}>{error}</Text>
          <Button title="Retry" icon="refresh" onPress={lastAction === 'add' ? add : remove} style={{ alignSelf: 'stretch', marginTop: 20 }} />
          <Button title="Close" variant="ghost" onPress={onClose} style={{ alignSelf: 'stretch', marginTop: 6 }} />
        </View>
      ) : step === 'manage' ? (
        <View>
          <View style={styles.manageHead}>
            <Ionicons name={CALENDARS[reg.calendar].icon} size={22} color={colors.primary} />
            <Text style={styles.h1}>In {CALENDARS[reg.calendar].label}</Text>
          </View>
          <Text style={styles.sub}>
            {session.title}
            {'\n'}
            {when}
            {reg.reminder && reg.reminder !== 'None' ? `\nReminder: ${reg.reminder}` : ''}
          </Text>
          <Button title="Remove from calendar" variant="danger" icon="trash-outline" onPress={remove} style={{ marginTop: 22 }} />
          <Button title="Done" onPress={onClose} style={{ marginTop: 10 }} />
        </View>
      ) : (
        <View style={styles.center}>
          <View style={[styles.doneIcon, { backgroundColor: colors.primary }]}>
            <Ionicons name="calendar-clear-outline" size={36} color="#fff" />
          </View>
          <Text style={[styles.h1, { textAlign: 'center' }]}>Removed from {label}</Text>
          <Text style={[styles.sub, { textAlign: 'center' }]}>
            {session.title}
            {'\n'}
            {when}
          </Text>
          {!CALENDAR_WRITES_DIRECTLY ? <Text style={[styles.note, { textAlign: 'center' }]}>Open the downloaded cancellation file to remove it from {label}.</Text> : null}
          <Button title="Done" onPress={onClose} style={{ alignSelf: 'stretch', marginTop: 20 }} />
        </View>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  h1: { fontSize: 22, fontWeight: '800', color: colors.text },
  sub: { fontSize: 15, color: colors.muted, marginTop: 6, lineHeight: 21 },
  note: { fontSize: 14, color: colors.muted, marginTop: 10, fontWeight: '600' },
  center: { alignItems: 'center', paddingTop: 8 },
  manageHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  label: { fontSize: 14, fontWeight: '800', color: colors.muted, textTransform: 'uppercase', letterSpacing: 0.6, marginTop: 20, marginBottom: 8 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 54,
    paddingHorizontal: 14,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    marginBottom: 8,
  },
  optionOn: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  optionText: { flex: 1, fontSize: 17, fontWeight: '600', color: colors.text },
  reminderRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  rChip: { paddingHorizontal: 12, height: 38, justifyContent: 'center', borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border },
  rChipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  rChipText: { fontSize: 14, fontWeight: '600', color: colors.text },
  doneIcon: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.success, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
});
