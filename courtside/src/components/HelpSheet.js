// H10: short in-app help for the rules members asked the front desk about.
import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme';
import { FREE_CANCEL_HOURS } from '../data';
import { Button, Sheet } from './ui';

export const HELP_TOPICS = {
  waitlist: {
    icon: 'time',
    title: 'How waitlists work',
    points: [
      'When a session is full you can join its waitlist. Your place in line is shown on the session and updates as people ahead of you leave.',
      "If a spot opens, you're moved in automatically — you don't need to do anything. We send you a notification when it happens.",
      'For paid sessions (clinics and lessons), the price is billed to your member account when you are moved in, just like registering.',
      `Being moved in counts as a registration: you can cancel for free up to ${FREE_CANCEL_HOURS} hours before the start.`,
      "You can leave a waitlist anytime from My Sessions. If you leave by mistake, tap Undo to get your place back.",
    ],
  },
  cancel: {
    icon: 'close-circle',
    title: 'Cancellation policy',
    points: [
      `Cancel for free up to ${FREE_CANCEL_HOURS} hours before a session starts.`,
      `Cancelling a paid clinic or lesson less than ${FREE_CANCEL_HOURS} hours before it starts forfeits the fee. The cancel screen tells you before you confirm.`,
      'Open play is included with membership, so there is no fee — but please cancel early so someone on the waitlist can take your spot.',
    ],
  },
  groups: {
    icon: 'people',
    title: 'Groups and group codes',
    points: [
      'Courtside shows sessions from every group you belong to, across all your clubs, in one list.',
      "Organizers share a six-letter group code (for example CRCBEG). Enter it under Join a group to add that group's sessions to Find.",
      'You can leave a group anytime from Profile. Sessions you already registered for stay in My Sessions.',
    ],
  },
};

export default function HelpSheet({ topic, onClose }) {
  const t = topic ? HELP_TOPICS[topic] : null;
  return (
    <Sheet visible={!!t} onClose={onClose}>
      {t ? (
        <View>
          <View style={styles.head}>
            <View style={styles.icon}>
              <Ionicons name={t.icon} size={22} color={colors.primary} />
            </View>
            <Text style={styles.h1}>{t.title}</Text>
          </View>
          <ScrollView style={{ maxHeight: 420 }}>
            {t.points.map((p) => (
              <View key={p} style={styles.point}>
                <View style={styles.bullet} />
                <Text style={styles.text}>{p}</Text>
              </View>
            ))}
          </ScrollView>
          <Button title="Got it" onPress={onClose} style={{ marginTop: 16 }} />
        </View>
      ) : null}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  icon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  h1: { fontSize: 22, fontWeight: '800', color: colors.text, flex: 1 },
  point: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  bullet: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.primary, marginTop: 8 },
  text: { flex: 1, fontSize: 16, color: colors.text, lineHeight: 23 },
});
