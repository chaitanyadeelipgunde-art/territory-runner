# Territory Runner

A real-time multiplayer mobile game where runners capture territory by moving through grid cells on a map. Built with React Native (Expo) + Node.js/Socket.io.

## Architecture

```
territory-runner/
├── server/          Node.js + Express + Socket.io backend
└── mobile/          React Native (Expo) mobile app
```

## Game Mechanics

- The map is divided into ~33m × 33m grid cells
- As you run through cells, they become yours (shown in your color)
- Other players can recapture your cells by running through them
- Leaderboard ranks players by total cells owned

## Prerequisites

- Node.js 18+
- Expo CLI: `npm install -g expo-cli`
- iOS Simulator / Android Emulator, or the **Expo Go** app on a physical device

## Quick Start

### 1. Start the server

```bash
cd server
npm install
npm run dev
```

Server runs on `http://localhost:3001`

### 2. Configure server URL

Edit `mobile/src/services/socket.ts` and set `SERVER_URL` to your server's address.

- **Simulator**: `http://localhost:3001`
- **Physical device** (same Wi-Fi): `http://<your-machine-ip>:3001`

### 3. Start the mobile app

```bash
cd mobile
npm install
npx expo start
```

Scan the QR code with Expo Go, or press `i` for iOS / `a` for Android simulator.

## Key Files

| File | Purpose |
|------|---------|
| `server/index.js` | Game server — territory logic, socket events |
| `mobile/src/store/gameStore.ts` | Zustand state store |
| `mobile/src/screens/GameScreen.tsx` | Main game screen |
| `mobile/src/components/TerritoryMap.tsx` | Map + territory polygons |
| `mobile/src/services/location.ts` | GPS tracking via expo-location |
| `mobile/src/services/socket.ts` | Socket.io client |

## Socket Events

### Client → Server
| Event | Payload | Description |
|-------|---------|-------------|
| `join` | `{ username }` | Join the game |
| `startRun` | — | Begin a run session |
| `stopRun` | — | End a run session |
| `locationUpdate` | `{ lat, lng, heading, speed }` | Send GPS position |

### Server → Client
| Event | Payload | Description |
|-------|---------|-------------|
| `joined` | `{ player, territories }` | Confirmed join + current map state |
| `playersUpdate` | `Player[]` | Full player list |
| `playerMoved` | `{ id, lat, lng, heading }` | Single player position update |
| `playerLeft` | `socketId` | Player disconnected |
| `territoryCaptured` | `TerritoryCaptureEvent[]` | New cells captured |
| `leaderboard` | `LeaderboardEntry[]` | Updated rankings |

## Production Notes

- Replace in-memory state with Redis (territories, players)
- Add PostgreSQL for persistent leaderboards
- Use PostGIS for spatial queries
- Add JWT authentication
- Deploy server to Railway / Render / Fly.io
- Use Google Maps API key in `app.json` for `PROVIDER_GOOGLE`
