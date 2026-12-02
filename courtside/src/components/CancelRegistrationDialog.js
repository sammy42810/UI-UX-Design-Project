// Shared "Cancel registration" dialog (My Sessions + Session Details).
//  H5 — inside the 24-hour window, a paid session states the fee it forfeits, and the
//       confirm button says so ("Cancel and forfeit $25").
//  H3 — if the session is in the member's calendar, offer to remove the event too.
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme';
import { CALENDARS, FREE_CANCEL_HOURS, formatDayLong, formatTimeRange, lateCancelFee } from '../data';
import { useStore } from '../store';
import { removeSessionFromCalendar } from '../calendarEvents';
import { ConfirmDialog, haptic, useToast } from './ui';

export default function CancelRegistrationDialog({ session, onClose }) {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const reg = session ? state.registrations[session.id] : null;
  const [removeCal, setRemoveCal] = useState(true);

  useEffect(() => {
    if (session) setRemoveCal(true);
  }, [session?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const fee = session ? lateCancelFee(session) : 0;
  const cal = reg?.calendar ? CALENDARS[reg.calendar] : null;

  const confirm = async () => {
    const prev = reg;
    const dropCal = !!(cal && removeCal);
    onClose();
    if (dropCal) {
      try {
        await removeSessionFromCalendar(session, prev);
      } catch (e) {
        toast.show(`Couldn't remove it from ${cal.label} — delete it there`, { icon: 'alert-circle' });
      }
    }
    dispatch({ type: 'CANCEL', id: session.id, removedFromCalendar: dropCal });
    haptic('warning');
    const restored = dropCal ? { ...prev, calendar: null, reminder: null, calendarEventId: null } : prev;
    toast.show(dropCal ? `Registration cancelled · removed from ${cal.label}` : 'Registration cancelled', {
      icon: 'close-circle',
      actionLabel: 'Undo',
      onAction: () => dispatch({ type: 'RESTORE', id: session.id, reg: restored }),
    });
  };

  const what = session ? (session.type === 'Lesson' ? 'lesson' : session.type === 'Clinic' ? 'clinic' : 'session') : '';
  const message = session
    ? `${session.title}\n${formatDayLong(session.start)} · ${formatTimeRange(session.start, session.durationMin)}`
    : '';

  return (
    <ConfirmDialog
      visible={!!session && reg?.status === 'registered'}
      title="Cancel this registration?"
      message={message}
      confirmLabel={fee ? `Cancel and forfeit $${fee}` : 'Yes, cancel registration'}
      cancelLabel="Keep my spot"
      destructive
      onConfirm={confirm}
      onCancel={onClose}
    >
      {session ? (
        fee ? (
          <View style={[styles.box, styles.feeBox]}>
            <Ionicons name="warning" size={20} color={colors.danger} />
            <Text style={[styles.boxText, { color: colors.danger }]}>
              This {what} starts in under {FREE_CANCEL_HOURS} hours. Cancelling now forfeits the ${fee} {what} fee.
            </Text>
          </View>
        ) : (
          <Text style={styles.plain}>
            {session.price ? `Free cancellation — more than ${FREE_CANCEL_HOURS} hours before the start. ` : ''}Your spot will be released to other members.
          </Text>
        )
      ) : null}
      {cal ? (
        <Pressable
          onPress={() => setRemoveCal((v) => !v)}
          style={styles.checkRow}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: removeCal }}
        >
          <Ionicons name={removeCal ? 'checkbox' : 'square-outline'} size={24} color={colors.primary} />
          <Text style={styles.checkText}>Also remove it from {cal.label}</Text>
        </Pressable>
      ) : null}
    </ConfirmDialog>
  );
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', gap: 8, padding: 12, borderRadius: 12, marginTop: 14 },
  feeBox: { backgroundColor: colors.dangerSoft },
  boxText: { flex: 1, fontSize: 15, fontWeight: '700', lineHeight: 21 },
  plain: { fontSize: 16, color: colors.muted, marginTop: 12, lineHeight: 22 },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14, paddingVertical: 4 },
  checkText: { fontSize: 16, fontWeight: '600', color: colors.text, flex: 1 },
});
