import React, { useState, useRef, useEffect } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  KeyboardAvoidingView, Platform, Animated, ScrollView,
  Dimensions,
} from 'react-native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { getSocket, setServerUrl, getServerUrl, disconnectSocket } from '../services/socket';
import { useGameStore } from '../store/gameStore';
import { RootStackParamList } from '../types';

type Props = {
  navigation: NativeStackNavigationProp<RootStackParamList, 'Login'>;
};

type Status = 'idle' | 'connecting' | 'error';

const { width } = Dimensions.get('window');

export default function LoginScreen({ navigation }: Props) {
  const [username, setUsername] = useState('');
  const [serverUrl, setServerUrlState] = useState(getServerUrl());
  const [showServer, setShowServer] = useState(false);
  const [status, setStatus] = useState<Status>('idle');
  const [errorMsg, setErrorMsg] = useState('');

  // Refs so callbacks never see stale state
  const connectingRef = useRef(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(40)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  const setMyPlayer = useGameStore((s) => s.setMyPlayer);
  const setConnected = useGameStore((s) => s.setConnected);
  const loadTerritories = useGameStore((s) => s.loadTerritories);
  const setLeaderboard = useGameStore((s) => s.setLeaderboard);
  const setPlayers = useGameStore((s) => s.setPlayers);
  const applyCaptures = useGameStore((s) => s.applyCaptures);
  const updatePlayer = useGameStore((s) => s.updatePlayer);
  const removePlayer = useGameStore((s) => s.removePlayer);

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 600, useNativeDriver: true }),
      Animated.spring(slideAnim, { toValue: 0, tension: 60, friction: 10, useNativeDriver: true }),
    ]).start();
  }, []);

  const startPulse = () => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.04, duration: 700, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 700, useNativeDriver: true }),
      ])
    ).start();
  };

  const stopPulse = () => {
    pulseAnim.stopAnimation();
    pulseAnim.setValue(1);
  };

  const handleJoin = () => {
    const name = username.trim();
    if (name.length < 2) {
      showError('Username must be at least 2 characters.');
      return;
    }

    if (connectingRef.current) return;
    connectingRef.current = true;
    setStatus('connecting');
    setErrorMsg('');
    startPulse();

    setServerUrl(serverUrl.trim());
    const socket = getSocket();

    const cleanup = () => {
      socket.off('connect', onConnect);
      socket.off('joined', onJoined);
      socket.off('connect_error', onConnectError);
    };

    const onConnectError = () => {
      if (!connectingRef.current) return;
      cleanup();
      connectingRef.current = false;
      stopPulse();
      showError(`Cannot reach server at ${serverUrl.trim()}\nOn a physical device, replace "localhost" with your PC's LAN IP.`);
    };

    const onConnect = () => {
      if (!connectingRef.current) return;
      socket.emit('join', { username: name });
    };

    const onJoined = ({ player, territories }: any) => {
      if (!connectingRef.current) return;
      cleanup();
      connectingRef.current = false;
      stopPulse();

      // Attach persistent game listeners
      socket.on('disconnect', () => setConnected(false));
      socket.on('playersUpdate', (list: any[]) => setPlayers(list));
      socket.on('playerMoved', (data: any) => updatePlayer(data));
      socket.on('playerLeft', (id: string) => removePlayer(id));
      socket.on('territoryCaptured', (events: any[]) => applyCaptures(events));
      socket.on('leaderboard', (lb: any[]) => setLeaderboard(lb));

      setConnected(true);
      setMyPlayer({ id: player.id, username: player.username, color: player.color });
      loadTerritories(territories);
      navigation.replace('Game');
    };

    socket.once('connect', onConnect);
    socket.once('joined', onJoined);
    socket.once('connect_error', onConnectError);

    if (socket.connected) onConnect();

    // Hard timeout
    timeoutRef.current = setTimeout(() => {
      if (!connectingRef.current) return;
      cleanup();
      connectingRef.current = false;
      stopPulse();
      disconnectSocket();
      showError(`Connection timed out.\nMake sure the server is running and the URL is correct.`);
    }, 8000);
  };

  const showError = (msg: string) => {
    setStatus('error');
    setErrorMsg(msg);
  };

  const isConnecting = status === 'connecting';

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Animated.View style={[styles.inner, { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }]}>

          {/* Hero */}
          <View style={styles.hero}>
            <View style={styles.iconRing}>
              <Text style={styles.heroIcon}>🏃</Text>
            </View>
            <Text style={styles.appName}>TERRITORY{'\n'}RUNNER</Text>
            <Text style={styles.tagline}>Capture the city. Outrun everyone.</Text>
          </View>

          {/* Form card */}
          <View style={styles.card}>
            <Text style={styles.sectionLabel}>RUNNER NAME</Text>
            <TextInput
              style={[styles.input, isConnecting && styles.inputDisabled]}
              placeholder="Enter your name..."
              placeholderTextColor="#3D4F6B"
              value={username}
              onChangeText={setUsername}
              autoCapitalize="none"
              autoCorrect={false}
              maxLength={20}
              returnKeyType="go"
              onSubmitEditing={handleJoin}
              editable={!isConnecting}
            />

            {/* Server URL toggle */}
            <TouchableOpacity
              style={styles.serverToggle}
              onPress={() => setShowServer((v) => !v)}
              activeOpacity={0.7}
            >
              <View style={styles.serverDot} />
              <Text style={styles.serverToggleText}>
                Server: {serverUrl.replace('http://', '')}
              </Text>
              <Text style={styles.serverCaret}>{showServer ? '▲' : '▼'}</Text>
            </TouchableOpacity>

            {showServer && (
              <TextInput
                style={styles.serverInput}
                value={serverUrl}
                onChangeText={setServerUrlState}
                placeholder="http://192.168.x.x:3001"
                placeholderTextColor="#3D4F6B"
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
              />
            )}

            {/* Error */}
            {status === 'error' && (
              <View style={styles.errorBox}>
                <Text style={styles.errorIcon}>⚠</Text>
                <Text style={styles.errorText}>{errorMsg}</Text>
              </View>
            )}

            {/* CTA */}
            <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
              <TouchableOpacity
                style={[styles.ctaButton, isConnecting && styles.ctaConnecting]}
                onPress={handleJoin}
                disabled={isConnecting}
                activeOpacity={0.88}
              >
                {isConnecting ? (
                  <View style={styles.ctaRow}>
                    <ConnectingDots />
                    <Text style={styles.ctaText}>CONNECTING</Text>
                  </View>
                ) : (
                  <Text style={styles.ctaText}>ENTER THE GAME</Text>
                )}
              </TouchableOpacity>
            </Animated.View>
          </View>

          {/* Feature pills */}
          <View style={styles.pills}>
            {[
              { icon: '📍', label: 'GPS Tracking' },
              { icon: '🗺️', label: 'Territory Capture' },
              { icon: '⚔️', label: 'PvP Battles' },
              { icon: '🏆', label: 'Live Rankings' },
            ].map((f) => (
              <View key={f.label} style={styles.pill}>
                <Text style={styles.pillIcon}>{f.icon}</Text>
                <Text style={styles.pillLabel}>{f.label}</Text>
              </View>
            ))}
          </View>

        </Animated.View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function ConnectingDots() {
  const dot1 = useRef(new Animated.Value(0.3)).current;
  const dot2 = useRef(new Animated.Value(0.3)).current;
  const dot3 = useRef(new Animated.Value(0.3)).current;

  useEffect(() => {
    const anim = (dot: Animated.Value, delay: number) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(dot, { toValue: 1, duration: 300, useNativeDriver: true }),
          Animated.timing(dot, { toValue: 0.3, duration: 300, useNativeDriver: true }),
          Animated.delay(600),
        ])
      );
    Animated.parallel([anim(dot1, 0), anim(dot2, 200), anim(dot3, 400)]).start();
  }, []);

  return (
    <View style={{ flexDirection: 'row', gap: 4, marginRight: 8 }}>
      {[dot1, dot2, dot3].map((d, i) => (
        <Animated.View
          key={i}
          style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: '#0A0E1A', opacity: d }}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#070B14' },
  scroll: { flexGrow: 1, justifyContent: 'center' },
  inner: { paddingHorizontal: 24, paddingVertical: 40, gap: 28 },

  hero: { alignItems: 'center', gap: 14 },
  iconRing: {
    width: 88, height: 88, borderRadius: 44,
    backgroundColor: '#0F1624',
    borderWidth: 1.5, borderColor: 'rgba(0,212,170,0.35)',
    alignItems: 'center', justifyContent: 'center',
    shadowColor: '#00D4AA', shadowOpacity: 0.25, shadowRadius: 20, shadowOffset: { width: 0, height: 0 },
    elevation: 12,
  },
  heroIcon: { fontSize: 40 },
  appName: {
    color: '#F0F4FF', fontSize: 34, fontWeight: '900',
    textAlign: 'center', lineHeight: 38, letterSpacing: 2,
  },
  tagline: { color: '#4A6080', fontSize: 13, fontWeight: '500', letterSpacing: 0.5 },

  card: {
    backgroundColor: '#0F1624',
    borderRadius: 24,
    padding: 20,
    gap: 14,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.06)',
    shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 20, elevation: 8,
  },
  sectionLabel: {
    color: '#4A6080', fontSize: 10, fontWeight: '800', letterSpacing: 2,
  },
  input: {
    backgroundColor: '#070B14',
    borderRadius: 14,
    paddingHorizontal: 18, paddingVertical: 15,
    color: '#F0F4FF', fontSize: 16, fontWeight: '600',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.09)',
  },
  inputDisabled: { opacity: 0.5 },

  serverToggle: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingVertical: 4,
  },
  serverDot: {
    width: 7, height: 7, borderRadius: 3.5,
    backgroundColor: '#00D4AA', opacity: 0.7,
  },
  serverToggleText: { color: '#4A6080', fontSize: 12, fontWeight: '500', flex: 1 },
  serverCaret: { color: '#4A6080', fontSize: 10 },
  serverInput: {
    backgroundColor: '#070B14',
    borderRadius: 12,
    paddingHorizontal: 14, paddingVertical: 12,
    color: '#A0B4C8', fontSize: 13, fontWeight: '500',
    borderWidth: 1, borderColor: 'rgba(0,212,170,0.2)',
  },

  errorBox: {
    backgroundColor: 'rgba(255,77,109,0.1)',
    borderRadius: 12, padding: 12,
    borderWidth: 1, borderColor: 'rgba(255,77,109,0.3)',
    flexDirection: 'row', gap: 10, alignItems: 'flex-start',
  },
  errorIcon: { color: '#FF4D6D', fontSize: 14, marginTop: 1 },
  errorText: { color: '#FF8FA3', fontSize: 12, fontWeight: '500', flex: 1, lineHeight: 18 },

  ctaButton: {
    backgroundColor: '#00D4AA',
    borderRadius: 16, paddingVertical: 17,
    alignItems: 'center', justifyContent: 'center',
  },
  ctaConnecting: { backgroundColor: '#00A882' },
  ctaRow: { flexDirection: 'row', alignItems: 'center' },
  ctaText: {
    color: '#070B14', fontSize: 15, fontWeight: '900', letterSpacing: 1.5,
  },

  pills: {
    flexDirection: 'row', flexWrap: 'wrap',
    gap: 10, justifyContent: 'center',
  },
  pill: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: '#0F1624',
    borderRadius: 20, paddingHorizontal: 14, paddingVertical: 8,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.06)',
  },
  pillIcon: { fontSize: 14 },
  pillLabel: { color: '#64748B', fontSize: 12, fontWeight: '600' },
});
