import React, { useRef, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, Animated, Dimensions } from 'react-native';
import { LeaderboardEntry } from '../types';

const { width } = Dimensions.get('window');
const PANEL_WIDTH = 220;

interface Props {
  entries: LeaderboardEntry[];
  myId: string | undefined;
  visible: boolean;
}

export default function Leaderboard({ entries, myId, visible }: Props) {
  const slideX = useRef(new Animated.Value(PANEL_WIDTH + 20)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.spring(slideX, {
        toValue: visible ? 0 : PANEL_WIDTH + 20,
        tension: 55, friction: 12, useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: visible ? 1 : 0,
        duration: 200, useNativeDriver: true,
      }),
    ]).start();
  }, [visible]);

  return (
    <Animated.View
      style={[styles.panel, { opacity, transform: [{ translateX: slideX }] }]}
      pointerEvents={visible ? 'auto' : 'none'}
    >
      <View style={styles.header}>
        <Text style={styles.headerTitle}>LEADERBOARD</Text>
        <Text style={styles.headerCount}>{entries.length} runners</Text>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} bounces={false}>
        {entries.slice(0, 8).map((entry, i) => (
          <Row key={entry.id} entry={entry} rank={i + 1} isMe={entry.id === myId} />
        ))}
        {entries.length === 0 && (
          <Text style={styles.empty}>No runners yet{'\n'}Be the first!</Text>
        )}
      </ScrollView>
    </Animated.View>
  );
}

function Row({ entry, rank, isMe }: { entry: LeaderboardEntry; rank: number; isMe: boolean }) {
  const rankEmoji = rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : null;

  return (
    <View style={[styles.row, isMe && styles.myRow]}>
      <Text style={styles.rank}>
        {rankEmoji ?? <Text style={styles.rankNum}>{rank}</Text>}
      </Text>

      {/* Color stripe */}
      <View style={[styles.stripe, { backgroundColor: entry.color }]} />

      <View style={styles.info}>
        <View style={styles.nameRow}>
          <Text style={[styles.name, isMe && { color: '#F0F4FF', fontWeight: '800' }]} numberOfLines={1}>
            {entry.username}
          </Text>
          {entry.isRunning && <View style={[styles.activeDot, { backgroundColor: entry.color }]} />}
        </View>
        <Text style={styles.distance}>{(entry.distance / 1000).toFixed(2)} km</Text>
      </View>

      <View style={styles.cells}>
        <Text style={[styles.cellCount, { color: entry.color }]}>{entry.cells}</Text>
        <Text style={styles.cellUnit}>cells</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    position: 'absolute',
    right: 12, bottom: 140,
    width: PANEL_WIDTH,
    maxHeight: 380,
    backgroundColor: 'rgba(7,11,20,0.94)',
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)',
    shadowColor: '#000', shadowOpacity: 0.5, shadowRadius: 20, elevation: 16,
    zIndex: 25,
  },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 14, paddingTop: 14, paddingBottom: 10,
    borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.06)',
  },
  headerTitle: { color: '#4A6080', fontSize: 10, fontWeight: '800', letterSpacing: 1.5 },
  headerCount: { color: '#2D3F56', fontSize: 10, fontWeight: '600' },

  row: {
    flexDirection: 'row', alignItems: 'center',
    paddingVertical: 9, paddingHorizontal: 12, gap: 8,
    borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.04)',
  },
  myRow: { backgroundColor: 'rgba(255,255,255,0.04)' },

  rank: { width: 22, textAlign: 'center', fontSize: 14 },
  rankNum: { color: '#2D3F56', fontSize: 12, fontWeight: '700' },

  stripe: { width: 3, height: 28, borderRadius: 2 },

  info: { flex: 1, gap: 2 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  name: { color: '#8A9BB0', fontSize: 12, fontWeight: '700', flexShrink: 1 },
  activeDot: { width: 6, height: 6, borderRadius: 3 },
  distance: { color: '#3D4F6B', fontSize: 10, fontWeight: '500' },

  cells: { alignItems: 'flex-end' },
  cellCount: { fontSize: 16, fontWeight: '900', lineHeight: 18 },
  cellUnit: { color: '#3D4F6B', fontSize: 9, fontWeight: '600' },

  empty: {
    color: '#3D4F6B', fontSize: 12, textAlign: 'center',
    paddingVertical: 20, lineHeight: 20,
  },
});
