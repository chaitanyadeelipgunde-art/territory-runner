import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  View, TouchableOpacity, Text, StyleSheet, Alert,
  Vibration, Animated, Dimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getSocket } from '../services/socket';
import { startTracking, stopTracking, getCurrentLocation } from '../services/location';
import { useGameStore } from '../store/gameStore';
import TerritoryMap from '../components/TerritoryMap';
import StatsBar from '../components/StatsBar';
import Leaderboard from '../components/Leaderboard';

const { width } = Dimensions.get('window');

export default function GameScreen() {
  const insets = useSafeAreaInsets();
  const [myLat, setMyLat] = useState<number | null>(null);
  const [myLng, setMyLng] = useState<number | null>(null);
  const [showLeaderboard, setShowLeaderboard] = useState(false);

  const isRunning = useGameStore((s) => s.isRunning);
  const setIsRunning = useGameStore((s) => s.setIsRunning);
  const myPlayer = useGameStore((s) => s.myPlayer);
  const leaderboard = useGameStore((s) => s.leaderboard);
  const updateRunStats = useGameStore((s) => s.updateRunStats);
  const resetRun = useGameStore((s) => s.resetRun);
  const players = useGameStore((s) => s.players);
  const isConnected = useGameStore((s) => s.isConnected);
  const getMyCells = useGameStore((s) => s.getMyCells);

  const prevLocation = useRef<{ lat: number; lng: number } | null>(null);

  // Animations
  const runButtonScale = useRef(new Animated.Value(1)).current;
  const pulseRingScale = useRef(new Animated.Value(1)).current;
  const pulseRingOpacity = useRef(new Animated.Value(0)).current;
  const pulseLoop = useRef<Animated.CompositeAnimation | null>(null);

  useEffect(() => {
    getCurrentLocation().then((loc) => {
      if (loc) { setMyLat(loc.lat); setMyLng(loc.lng); }
    });
  }, []);

  useEffect(() => {
    if (isRunning) {
      pulseLoop.current = Animated.loop(
        Animated.parallel([
          Animated.sequence([
            Animated.timing(pulseRingScale, { toValue: 1.8, duration: 1000, useNativeDriver: true }),
            Animated.timing(pulseRingScale, { toValue: 1, duration: 0, useNativeDriver: true }),
          ]),
          Animated.sequence([
            Animated.timing(pulseRingOpacity, { toValue: 0.6, duration: 400, useNativeDriver: true }),
            Animated.timing(pulseRingOpacity, { toValue: 0, duration: 600, useNativeDriver: true }),
          ]),
        ])
      );
      pulseLoop.current.start();
    } else {
      pulseLoop.current?.stop();
      pulseRingScale.setValue(1);
      pulseRingOpacity.setValue(0);
    }
  }, [isRunning]);

  const pressIn = () =>
    Animated.spring(runButtonScale, { toValue: 0.92, useNativeDriver: true }).start();
  const pressOut = () =>
    Animated.spring(runButtonScale, { toValue: 1, friction: 5, tension: 100, useNativeDriver: true }).start();

  const handleLocationUpdate = useCallback(
    (lat: number, lng: number, heading: number, speed: number) => {
      setMyLat(lat);
      setMyLng(lng);
      getSocket().emit('locationUpdate', { lat, lng, heading, speed });

      if (prevLocation.current) {
        const dist = haversine(prevLocation.current.lat, prevLocation.current.lng, lat, lng);
        if (dist < 100) {
          const current = useGameStore.getState().runStats.distance;
          updateRunStats({ distance: current + dist, speed });
        } else {
          updateRunStats({ speed });
        }
      }
      prevLocation.current = { lat, lng };
    },
    [updateRunStats]
  );

  const startRun = async () => {
    const started = await startTracking(handleLocationUpdate);
    if (!started) {
      Alert.alert(
        'Location Required',
        'Enable location access in Settings to track your run.',
        [{ text: 'OK' }]
      );
      return;
    }
    resetRun();
    prevLocation.current = myLat != null && myLng != null ? { lat: myLat, lng: myLng } : null;
    setIsRunning(true);
    getSocket().emit('startRun');
    Vibration.vibrate([0, 60, 60, 60]);
  };

  const stopRun = () => {
    Alert.alert('Finish Run?', 'Your territory stays captured. Stop the run?', [
      { text: 'Keep Running', style: 'cancel' },
      {
        text: 'Finish', style: 'destructive',
        onPress: () => {
          stopTracking();
          setIsRunning(false);
          getSocket().emit('stopRun');
          Vibration.vibrate(200);
        },
      },
    ]);
  };

  const myCells = getMyCells();
  const onlineCount = players.size + 1;
  const myRank = leaderboard.findIndex((e) => e.id === myPlayer?.id) + 1;

  return (
    <View style={styles.root}>

      {/* ── Map ── */}
      <TerritoryMap myLat={myLat} myLng={myLng} />

      {/* ── Top bar ── */}
      <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
        <View style={styles.topLeft}>
          <View style={[styles.colorDot, { backgroundColor: myPlayer?.color ?? '#00D4AA' }]} />
          <Text style={styles.topUsername} numberOfLines={1}>{myPlayer?.username}</Text>
          {myRank > 0 && (
            <View style={styles.rankBadge}>
              <Text style={styles.rankText}>#{myRank}</Text>
            </View>
          )}
        </View>
        <View style={styles.topRight}>
          <View style={[styles.onlinePill, isConnected ? styles.onlineGreen : styles.onlineRed]}>
            <View style={[styles.onlineDot, { backgroundColor: isConnected ? '#00D4AA' : '#FF4D6D' }]} />
            <Text style={styles.onlineText}>{onlineCount} online</Text>
          </View>
        </View>
      </View>

      {/* ── Stats bar (while running) ── */}
      <StatsBar />

      {/* ── Cells badge (idle) ── */}
      {!isRunning && myCells > 0 && (
        <View style={[styles.cellsBadge, { top: insets.top + 72 }]}>
          <Text style={[styles.cellsCount, { color: myPlayer?.color ?? '#00D4AA' }]}>{myCells}</Text>
          <Text style={styles.cellsLabel}>cells</Text>
        </View>
      )}

      {/* ── Leaderboard overlay ── */}
      <Leaderboard entries={leaderboard} myId={myPlayer?.id} visible={showLeaderboard} />

      {/* ── Bottom controls ── */}
      <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 16 }]}>

        {/* Leaderboard toggle */}
        <TouchableOpacity
          style={[styles.sideBtn, showLeaderboard && styles.sideBtnActive]}
          onPress={() => setShowLeaderboard((v) => !v)}
          activeOpacity={0.8}
        >
          <Text style={styles.sideBtnIcon}>🏆</Text>
        </TouchableOpacity>

        {/* Run / Stop FAB */}
        <View style={styles.fabWrap}>
          {/* Pulse ring */}
          <Animated.View
            style={[
              styles.pulseRing,
              {
                backgroundColor: isRunning ? '#FF4D6D' : '#00D4AA',
                transform: [{ scale: pulseRingScale }],
                opacity: pulseRingOpacity,
              },
            ]}
          />
          <Animated.View style={{ transform: [{ scale: runButtonScale }] }}>
            <TouchableOpacity
              style={[styles.fab, { backgroundColor: isRunning ? '#FF4D6D' : '#00D4AA' }]}
              onPress={isRunning ? stopRun : startRun}
              onPressIn={pressIn}
              onPressOut={pressOut}
              activeOpacity={1}
            >
              {isRunning ? (
                <View style={styles.stopSquare} />
              ) : (
                <Text style={styles.fabPlayIcon}>▶</Text>
              )}
            </TouchableOpacity>
          </Animated.View>
          <Text style={[styles.fabLabel, { color: isRunning ? '#FF4D6D' : '#00D4AA' }]}>
            {isRunning ? 'STOP' : 'START'}
          </Text>
        </View>

        {/* Recenter button */}
        <TouchableOpacity style={styles.sideBtn} activeOpacity={0.8}>
          <Text style={styles.sideBtnIcon}>📍</Text>
        </TouchableOpacity>

      </View>
    </View>
  );
}

function haversine(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

const FAB_SIZE = 72;

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#070B14' },

  // Top bar
  topBar: {
    position: 'absolute', top: 0, left: 0, right: 0,
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 16, paddingBottom: 12,
    zIndex: 20,
  },
  topLeft: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: 'rgba(7,11,20,0.82)',
    borderRadius: 24, paddingHorizontal: 14, paddingVertical: 8,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)',
    maxWidth: width * 0.55,
  },
  colorDot: { width: 10, height: 10, borderRadius: 5 },
  topUsername: { color: '#F0F4FF', fontWeight: '700', fontSize: 14, flex: 1 },
  rankBadge: {
    backgroundColor: 'rgba(0,212,170,0.18)',
    borderRadius: 10, paddingHorizontal: 7, paddingVertical: 2,
  },
  rankText: { color: '#00D4AA', fontWeight: '800', fontSize: 11 },

  topRight: { alignItems: 'flex-end' },
  onlinePill: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    borderRadius: 20, paddingHorizontal: 12, paddingVertical: 7,
    borderWidth: 1,
  },
  onlineGreen: { backgroundColor: 'rgba(0,212,170,0.12)', borderColor: 'rgba(0,212,170,0.25)' },
  onlineRed:   { backgroundColor: 'rgba(255,77,109,0.12)', borderColor: 'rgba(255,77,109,0.25)' },
  onlineDot: { width: 7, height: 7, borderRadius: 3.5 },
  onlineText: { color: '#A0B4C8', fontSize: 12, fontWeight: '600' },

  // Cells badge
  cellsBadge: {
    position: 'absolute', alignSelf: 'center', left: 0, right: 0,
    alignItems: 'center', zIndex: 15,
  },
  cellsCount: { fontSize: 44, fontWeight: '900', lineHeight: 48 },
  cellsLabel: { color: '#4A6080', fontSize: 12, fontWeight: '600', marginTop: -4 },

  // Bottom bar
  bottomBar: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between',
    paddingHorizontal: 28, paddingTop: 20,
    backgroundColor: 'rgba(7,11,20,0.92)',
    borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.06)',
  },
  sideBtn: {
    width: 50, height: 50, borderRadius: 25,
    backgroundColor: 'rgba(255,255,255,0.07)',
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)',
    marginBottom: 4,
  },
  sideBtnActive: {
    backgroundColor: 'rgba(0,212,170,0.15)',
    borderColor: 'rgba(0,212,170,0.4)',
  },
  sideBtnIcon: { fontSize: 22 },

  fabWrap: { alignItems: 'center', gap: 6 },
  pulseRing: {
    position: 'absolute',
    width: FAB_SIZE, height: FAB_SIZE, borderRadius: FAB_SIZE / 2,
  },
  fab: {
    width: FAB_SIZE, height: FAB_SIZE, borderRadius: FAB_SIZE / 2,
    alignItems: 'center', justifyContent: 'center',
    shadowColor: '#00D4AA', shadowOpacity: 0.5, shadowRadius: 16,
    elevation: 12,
  },
  stopSquare: {
    width: 22, height: 22, borderRadius: 5,
    backgroundColor: '#070B14',
  },
  fabPlayIcon: {
    color: '#070B14', fontSize: 26, marginLeft: 4,
  },
  fabLabel: {
    fontSize: 10, fontWeight: '900', letterSpacing: 2, marginTop: 2,
  },
});
