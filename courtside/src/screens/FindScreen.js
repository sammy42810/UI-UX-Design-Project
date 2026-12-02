// Task 1 & 3 start here. Revision 2 from our usability test: show many sessions
// across levels/dates/types with filters, and show Full sessions + waitlist inline
// (Revision 3) instead of hiding the waitlist flow.
// Heuristic evaluation fixes:
//  H8 — type, level and day live in one "Filters" sheet, so session cards show on first load.
//  H6 — an active-filter summary row stays pinned at the top while scrolling.
//  H7 — the level filter starts at the member's profile level, and filters are saved.
//  H4 — filter chips show a check when selected; the duplicate "Join group" chip is gone.
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, SectionList, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, shadow } from '../theme';
import { ALL_LEVELS, LEVELS, TYPES, dayChip, dayKey, formatDay, formatOpens, levelLabel, levelName } from '../data';
import { useStore } from '../store';
import SessionCard from '../components/SessionCard';
import PickleballLogo from '../components/PickleballLogo';
import { Button, Chip, EmptyState, Sheet, haptic, useToast } from '../components/ui';
import JoinGroupSheet from '../components/JoinGroupSheet';

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

const TYPE_LABEL = { All: 'All types', 'Open Play': 'Open Play', Clinic: 'Clinics', Lesson: 'Lessons' };

function FilterSummary({ items, onOpen, onClear, pinned }) {
  return (
    <View style={[styles.summary, pinned && styles.summaryPinned]}>
      <Pressable onPress={onOpen} style={styles.filterBtn} accessibilityRole="button" accessibilityLabel={`Filters, ${items.length} active`}>
        <Ionicons name="options-outline" size={18} color={colors.primary} />
        <Text style={styles.filterBtnText}>Filters</Text>
        {items.length ? (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{items.length}</Text>
          </View>
        ) : null}
      </Pressable>
      <Text style={styles.summaryText} numberOfLines={2}>
        {items.length ? items.join(' · ') : 'All sessions'}
      </Text>
      {items.length ? (
        <Pressable onPress={onClear} hitSlop={10} accessibilityRole="button">
          <Text style={styles.clear}>Clear</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export default function FindScreen({ navigation }) {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const [joinOpen, setJoinOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [summaryY, setSummaryY] = useState(null);
  const [pinned, setPinned] = useState(false);
  const now = new Date();

  const f = state.findFilters;
  const setF = (patch) => dispatch({ type: 'SET_FILTERS', patch });
  const type = f.type;
  const level = f.level ?? state.user.level; // default to the member's own level

  // Sessions from every group you're in, merged into one list.
  const myGroups = state.groups.filter((g) => g.joined);
  const myGroupIds = myGroups.map((g) => g.id).join(',');
  const upcoming = useMemo(
    () => state.sessions.filter((s) => myGroupIds.split(',').includes(s.groupId) && new Date(s.start) > now),
    [state.sessions, myGroupIds] // eslint-disable-line react-hooks/exhaustive-deps
  );
  const activeGroup = myGroups.some((g) => g.id === f.group) ? f.group : 'All';
  const groupOf = (s) => state.groups.find((g) => g.id === s.groupId);

  const days = useMemo(() => {
    const keys = [];
    upcoming.forEach((s) => {
      const k = dayKey(s.start);
      if (!keys.includes(k)) keys.push(k);
    });
    return keys.slice(0, 10).map((k) => ({ key: k, date: upcoming.find((s) => dayKey(s.start) === k).start }));
  }, [upcoming]);
  const day = days.some((d) => d.key === f.day) ? f.day : 'All';

  const matches = (s, t = type, l = level, d = day) =>
    (activeGroup === 'All' || s.groupId === activeGroup) &&
    (t === 'All' || s.type === t) &&
    (l === 'All' || s.level === l || s.level === ALL_LEVELS) &&
    (d === 'All' || dayKey(s.start) === d);
  const filtered = upcoming.filter((s) => matches(s));

  const sections = [];
  filtered.forEach((s) => {
    const k = dayKey(s.start);
    let sec = sections.find((x) => x.key === k);
    if (!sec) {
      sec = { key: k, title: formatDay(s.start), data: [] };
      sections.push(sec);
    }
    sec.data.push(s);
  });

  // "Next sign-up opens" banner — the #1 frustration from our discovery study was
  // not knowing when open play gets posted.
  const nextLocked =
    upcoming.find((s) => s.opensAt && s.type === 'Open Play' && s.level === state.user.level) ||
    upcoming.find((s) => s.opensAt && s.type === 'Open Play' && s.level === ALL_LEVELS) ||
    upcoming.find((s) => s.opensAt);

  const toggleRemind = (s) => {
    const on = !state.reminders[s.id];
    dispatch({ type: 'TOGGLE_REMIND', id: s.id });
    haptic('light');
    toast.show(on ? `We'll notify you when sign-up opens ${formatOpens(s.opensAt)}` : 'Reminder turned off', { icon: on ? 'notifications' : 'notifications-off' });
  };

  const onAction = (s, status) => {
    if (status === 'notOpen') return toggleRemind(s);
    navigation.navigate('Session', { id: s.id, intent: status === 'full' ? 'waitlist' : 'register' });
  };

  // Active filters, in words (shown on the page and pinned while scrolling).
  const summaryItems = [];
  if (type !== 'All') summaryItems.push(TYPE_LABEL[type]);
  if (level !== 'All') summaryItems.push(level === state.user.level ? `${levelLabel(level)} (my level)` : levelLabel(level));
  if (day !== 'All') {
    const c = dayChip(days.find((d) => d.key === day).date);
    summaryItems.push(`${c.dow} ${c.num}`);
  }
  const clearFilters = () => setF({ type: 'All', level: 'All', day: 'All', group: 'All' });

  const onScroll = (e) => {
    if (summaryY == null) return;
    const y = e.nativeEvent.contentOffset.y;
    const next = y > summaryY + 8;
    if (next !== pinned) setPinned(next);
  };

  const header = (
    <View>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.greet}>
            {greeting()}, {state.user.name.split(' ')[0]}
          </Text>
          <Text style={styles.h1}>Find a Session</Text>
        </View>
        <PickleballLogo size={46} />
      </View>

      {nextLocked ? (
        <View style={styles.banner}>
          <Text style={styles.bannerKicker}>NEXT SIGN-UP OPENS</Text>
          <Text style={styles.bannerTime}>{formatOpens(nextLocked.opensAt)}</Text>
          <Text style={styles.bannerSub}>
            for {nextLocked.title} · {formatDay(nextLocked.start)} ({levelName(nextLocked.level)})
          </Text>
          <Button
            title={state.reminders[nextLocked.id] ? "Reminder on — we'll notify you" : 'Remind me'}
            icon={state.reminders[nextLocked.id] ? 'notifications' : 'notifications-outline'}
            variant={state.reminders[nextLocked.id] ? 'soft' : 'secondary'}
            onPress={() => toggleRemind(nextLocked)}
            style={{ marginTop: 12, backgroundColor: state.reminders[nextLocked.id] ? colors.accent : colors.card, borderColor: 'transparent' }}
          />
        </View>
      ) : null}

      <View style={styles.groupHead}>
        <Text style={styles.filterLabel}>My groups ({myGroups.length})</Text>
        <Pressable onPress={() => setJoinOpen(true)} hitSlop={10} accessibilityRole="button" accessibilityLabel="Join a group" style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
          <Ionicons name="add-circle" size={18} color={colors.primary} />
          <Text style={styles.clear}>Join a group</Text>
        </Pressable>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
        <Chip label="All my groups" selected={activeGroup === 'All'} onPress={() => setF({ group: 'All' })} />
        {myGroups.map((g) => (
          <Chip key={g.id} label={g.short} dot={g.color} selected={activeGroup === g.id} onPress={() => setF({ group: g.id })} />
        ))}
      </ScrollView>

      <View onLayout={(e) => setSummaryY(e.nativeEvent.layout.y)} style={{ marginTop: 14 }}>
        <FilterSummary items={summaryItems} onOpen={() => setFiltersOpen(true)} onClear={clearFilters} />
      </View>

      <Text style={styles.count}>
        {filtered.length} session{filtered.length === 1 ? '' : 's'}
      </Text>
    </View>
  );

  const countFor = (patch) => upcoming.filter((s) => matches(s, patch.type ?? type, patch.level ?? level, patch.day ?? day)).length;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <SectionList
        sections={sections}
        keyExtractor={(s) => s.id}
        ListHeaderComponent={header}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={styles.list}
        onScroll={onScroll}
        scrollEventThrottle={16}
        renderSectionHeader={({ section }) => <Text style={styles.dayHeader}>{section.title}</Text>}
        renderItem={({ item }) => (
          <SessionCard
            session={item}
            reg={state.registrations[item.id]}
            reminded={!!state.reminders[item.id]}
            group={groupOf(item)}
            onPress={() => navigation.navigate('Session', { id: item.id })}
            onAction={(status) => onAction(item, status)}
          />
        )}
        ListEmptyComponent={
          <EmptyState
            icon="search"
            title="No sessions match"
            body="Try a different day or level — new sessions are posted every week."
            actionLabel="Clear filters"
            onAction={clearFilters}
          />
        }
      />

      {pinned ? (
        <View style={styles.pinWrap} pointerEvents="box-none">
          <FilterSummary pinned items={summaryItems} onOpen={() => setFiltersOpen(true)} onClear={clearFilters} />
        </View>
      ) : null}

      <Sheet visible={filtersOpen} onClose={() => setFiltersOpen(false)}>
        <View style={styles.sheetHead}>
          <Text style={styles.sheetTitle}>Filters</Text>
          <Pressable onPress={clearFilters} hitSlop={10} accessibilityRole="button">
            <Text style={styles.clear}>Clear all</Text>
          </Pressable>
        </View>
        <ScrollView style={{ maxHeight: 520 }}>
          <Text style={styles.filterLabel}>Type</Text>
          <View style={styles.wrap}>
            {['All', ...TYPES].map((t) => (
              <View key={t} style={{ marginBottom: 8 }}>
                <Chip label={TYPE_LABEL[t]} selected={type === t} onPress={() => setF({ type: t })} />
              </View>
            ))}
          </View>

          <Text style={styles.filterLabel}>Level</Text>
          <View style={styles.wrap}>
            {['All', ...LEVELS].map((l) => (
              <View key={l} style={{ marginBottom: 8 }}>
                <Chip label={l === 'All' ? 'All levels' : l === state.user.level ? `${levelLabel(l)} (me)` : levelLabel(l)} selected={level === l} onPress={() => setF({ level: l })} />
              </View>
            ))}
          </View>

          <Text style={styles.filterLabel}>Day</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
            <Pressable onPress={() => setF({ day: 'All' })} style={[styles.dayChip, day === 'All' && styles.dayChipOn]} accessibilityRole="button" accessibilityState={{ selected: day === 'All' }}>
              <Text style={[styles.dayDow, day === 'All' && styles.dayOnText]}>All</Text>
              <Text style={[styles.dayAll, day === 'All' && styles.dayOnText]}>days</Text>
            </Pressable>
            {days.map((d) => {
              const c = dayChip(d.date);
              const on = day === d.key;
              return (
                <Pressable key={d.key} onPress={() => setF({ day: d.key })} style={[styles.dayChip, on && styles.dayChipOn]} accessibilityRole="button" accessibilityLabel={formatDay(d.date)} accessibilityState={{ selected: on }}>
                  <Text style={[styles.dayDow, on && styles.dayOnText]}>{c.dow}</Text>
                  <Text style={[styles.dayNum, on && styles.dayOnText]}>{c.num}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </ScrollView>
        <Button title={`Show ${countFor({})} session${countFor({}) === 1 ? '' : 's'}`} onPress={() => setFiltersOpen(false)} style={{ marginTop: 16 }} />
      </Sheet>

      <JoinGroupSheet visible={joinOpen} onClose={() => setJoinOpen(false)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  list: { paddingHorizontal: 16, paddingBottom: 32 },
  header: { flexDirection: 'row', alignItems: 'center', paddingTop: 8, paddingBottom: 14 },
  greet: { fontSize: 15, color: colors.muted, fontWeight: '600' },
  h1: { fontSize: 30, fontWeight: '800', color: colors.text, marginTop: 2 },

  banner: { backgroundColor: colors.primary, borderRadius: radius.lg, padding: 18, ...shadow },
  bannerKicker: { color: colors.accent, fontWeight: '800', fontSize: 13, letterSpacing: 1 },
  bannerTime: { color: '#fff', fontSize: 24, fontWeight: '800', marginTop: 4 },
  bannerSub: { color: '#D5E7E4', fontSize: 15, marginTop: 2 },

  filterLabel: { fontSize: 13, fontWeight: '800', color: colors.muted, textTransform: 'uppercase', letterSpacing: 0.7, marginTop: 16, marginBottom: 8 },
  chipRow: { paddingRight: 16 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
  groupHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 },

  summary: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  summaryPinned: { backgroundColor: colors.card, paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.md, ...shadow, shadowOpacity: 0.14 },
  filterBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 40, paddingHorizontal: 12, borderRadius: radius.pill, borderWidth: 1.5, borderColor: colors.primary, backgroundColor: colors.card },
  filterBtnText: { fontSize: 15, fontWeight: '800', color: colors.primary },
  badge: { minWidth: 20, height: 20, borderRadius: 10, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 },
  badgeText: { color: '#fff', fontSize: 12, fontWeight: '800' },
  summaryText: { flex: 1, fontSize: 14, fontWeight: '700', color: colors.text, lineHeight: 19 },
  pinWrap: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: 12, paddingTop: 6 },

  sheetHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sheetTitle: { fontSize: 22, fontWeight: '800', color: colors.text },

  dayChip: { width: 54, height: 60, borderRadius: 14, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', marginRight: 8 },
  dayChipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  dayDow: { fontSize: 13, fontWeight: '700', color: colors.muted },
  dayNum: { fontSize: 18, fontWeight: '800', color: colors.text },
  dayOnText: { color: '#fff' },
  dayAll: { fontSize: 14, fontWeight: '800', color: colors.text },

  count: { fontSize: 15, color: colors.muted, fontWeight: '600', marginTop: 14 },
  clear: { fontSize: 15, color: colors.primary, fontWeight: '800' },
  dayHeader: { fontSize: 20, fontWeight: '800', color: colors.text, marginTop: 14, marginBottom: 10 },
});
