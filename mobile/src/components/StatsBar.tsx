import React, { useEffect, useState, useRef } from 'react';
import { View, Text, StyleSheet, Animated, Dimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useGameStore } from '../store/gameStore';

const { width } = Dimensions.get('window');

function formatTime(s: number) {
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

function formatDist(m: number) {
  return m < 1000 ? `${Math.round(m)}` : (m / 1000).toFixed(2);
}

function distUnit(m: number) {
  return m < 1000 ? 'm' : 'km';
}

export default function StatsBar() {
  const insets = useSafeAreaInsets();
  const isRunning = useGameStore((s) => s.isRunning);
  const runStats = useGameStore((s) => s.runStats);
  const runStartTime = useGameStore((s) => s.runStartTime);
  const myPlayer = useGameStore((s) => s.myPlayer);

  const [elapsed, setElapsed] = useState(0);
  const slideY = useRef(new Animated.Value(-80)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.spring(slideY, {
        toValue: isRunning ? 0 : -80,
        tension: 60, friction: 12, useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: isRunning ? 1 : 0,
        duration: 250, useNativeDriver: true,
      }),
    ]).start();
  }, [isRunning]);

  useEffect(() => {
    if (!isRunning || !runStartTime) { setElapsed(0); return; }
    const id = setInterval(() => setElapsed(Math.floor((Date.now() - runStartTime) / 1000)), 1000);
    return () => clearInterval(id);
  }, [isRunning, runStartTime]);

  const paceMinPerKm =
    runStats.distance > 50 && elapsed > 0
      ? (elapsed / 60) / (runStats.distance / 1000)
      : 0;
  const paceStr = paceMinPerKm > 0
    ? `${Math.floor(paceMinPerKm)}:${String(Math.floor((paceMinPerKm % 1) * 60)).padStart(2, '0')}`
    : "--:--";

  const color = myPlayer?.color ?? '#00D4AA';

  return (
    <Animated.View
      style={[styles.bar, { top: insets.top + 62, opacity, transform: [{ translateY: slideY }] }]}
      pointerEvents="none"
    >
      <StatCol label="TIME" value={formatTime(elapsed)} unit="" accent={color} />
      <Divider />
      <StatCol label="DIST" value={formatDist(runStats.distance)} unit={distUnit(runStats.distance)} />
      <Divider />
      <StatCol label="CELLS" value={String(runStats.cellsCaptured)} unit="" accent={color} />
      <Divider />
      <StatCol label="PACE" value={paceStr} unit="/km" />
    </Animated.View>
  );
}

function StatCol({ label, value, unit, accent }: { label: string; value: string; unit: string; accent?: string }) {
  return (
    <View style={styles.col}>
      <Text style={styles.label}>{label}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 2 }}>
        <Text style={[styles.value, accent ? { color: accent } : null]}>{value}</Text>
        {unit ? <Text style={styles.unit}>{unit}</Text> : null}
      </View>
    </View>
  );
}

function Divider() {
  return <View style={styles.divider} />;
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: 16, right: 16,
    flexDirection: 'row',
    backgroundColor: 'rgba(7,11,20,0.88)',
    borderRadius: 18,
    paddingVertical: 10,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)',
    zIndex: 18,
    shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 12, elevation: 10,
  },
  col: { flex: 1, alignItems: 'center', gap: 2 },
  label: { color: '#4A6080', fontSize: 9, fontWeight: '800', letterSpacing: 1.4 },
  value: { color: '#F0F4FF', fontSize: 20, fontWeight: '900', lineHeight: 22 },
  unit: { color: '#4A6080', fontSize: 10, fontWeight: '700', marginBottom: 2 },
  divider: { width: 1, backgroundColor: 'rgba(255,255,255,0.07)', marginVertical: 2 },
});
