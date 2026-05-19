const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*', methods: ['GET', 'POST'] },
});

// --- Constants ---
const GRID_SIZE = 0.0003; // ~33 meters per cell
const MAX_TRAIL_LENGTH = 500;

const PLAYER_COLORS = [
  '#FF4757', '#2ED573', '#1E90FF', '#FFA502', '#A29BFE',
  '#FF6B81', '#00CEC9', '#FDCB6E', '#E17055', '#74B9FF',
  '#55EFC4', '#FF7675', '#6C5CE7', '#00B894', '#FDCB6E',
];

// --- Server State ---
const players = new Map();   // socketId -> Player
const territories = new Map(); // "gx,gy" -> { owner, ownerName, color, capturedAt }

let colorIndex = 0;

// --- Grid Helpers ---
function latLngToGrid(lat, lng) {
  return {
    gx: Math.floor(lng / GRID_SIZE),
    gy: Math.floor(lat / GRID_SIZE),
  };
}

function gridToLatLng(gx, gy) {
  return {
    lat: gy * GRID_SIZE + GRID_SIZE / 2,
    lng: gx * GRID_SIZE + GRID_SIZE / 2,
  };
}

function cellKey(gx, gy) {
  return `${gx},${gy}`;
}

// Cells between two GPS points (Bresenham-like line)
function getCellsBetween(lat1, lng1, lat2, lng2) {
  const g1 = latLngToGrid(lat1, lng1);
  const g2 = latLngToGrid(lat2, lng2);

  const cells = [];
  let { gx: x0, gy: y0 } = g1;
  const { gx: x1, gy: y1 } = g2;

  const dx = Math.abs(x1 - x0);
  const dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;

  while (true) {
    cells.push({ gx: x0, gy: y0 });
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x0 += sx; }
    if (e2 < dx)  { err += dx; y0 += sy; }
    if (cells.length > 200) break; // Safety cap
  }
  return cells;
}

// Haversine distance in meters
function distanceMeters(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// Count territories per player
function buildLeaderboard() {
  const counts = new Map();
  for (const [, cell] of territories) {
    const key = cell.owner;
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  return Array.from(players.values())
    .map(p => ({
      id: p.id,
      username: p.username,
      color: p.color,
      cells: counts.get(p.id) || 0,
      distance: Math.round(p.totalDistance),
      isRunning: p.isRunning,
    }))
    .sort((a, b) => b.cells - a.cells);
}

function broadcastLeaderboard() {
  io.emit('leaderboard', buildLeaderboard());
}

function broadcastPlayers() {
  const list = Array.from(players.values()).map(p => ({
    id: p.id,
    username: p.username,
    color: p.color,
    lat: p.lat,
    lng: p.lng,
    isRunning: p.isRunning,
    heading: p.heading,
  }));
  io.emit('playersUpdate', list);
}

// --- Socket Handlers ---
io.on('connection', (socket) => {
  console.log(`Connected: ${socket.id}`);

  // Send existing territories to new player
  socket.on('join', ({ username }) => {
    const color = PLAYER_COLORS[colorIndex % PLAYER_COLORS.length];
    colorIndex++;

    const player = {
      id: socket.id,
      username: username || `Runner${Math.floor(Math.random() * 1000)}`,
      color,
      lat: null,
      lng: null,
      isRunning: false,
      totalDistance: 0,
      trail: [],
      heading: 0,
    };

    players.set(socket.id, player);

    // Send existing state to joining player
    socket.emit('joined', {
      player: { id: player.id, username: player.username, color: player.color },
      territories: Object.fromEntries(territories),
    });

    broadcastPlayers();
    broadcastLeaderboard();
    console.log(`${player.username} joined (${color})`);
  });

  socket.on('startRun', () => {
    const player = players.get(socket.id);
    if (!player) return;
    player.isRunning = true;
    player.trail = player.lat ? [{ lat: player.lat, lng: player.lng }] : [];
    broadcastPlayers();
  });

  socket.on('stopRun', () => {
    const player = players.get(socket.id);
    if (!player) return;
    player.isRunning = false;
    player.trail = [];
    broadcastPlayers();
    broadcastLeaderboard();
  });

  socket.on('locationUpdate', ({ lat, lng, heading, speed }) => {
    const player = players.get(socket.id);
    if (!player) return;

    const prevLat = player.lat;
    const prevLng = player.lng;

    player.lat = lat;
    player.lng = lng;
    player.heading = heading || 0;
    player.speed = speed || 0;

    if (player.isRunning && prevLat !== null) {
      const dist = distanceMeters(prevLat, prevLng, lat, lng);

      // Ignore GPS jumps > 100m (noise)
      if (dist < 100) {
        player.totalDistance += dist;

        const cells = getCellsBetween(prevLat, prevLng, lat, lng);
        const newCaptures = [];

        for (const { gx, gy } of cells) {
          const key = cellKey(gx, gy);
          const existing = territories.get(key);
          if (!existing || existing.owner !== socket.id) {
            territories.set(key, {
              owner: socket.id,
              ownerName: player.username,
              color: player.color,
              gx,
              gy,
              capturedAt: Date.now(),
            });
            newCaptures.push({ gx, gy, owner: socket.id, color: player.color });
          }
        }

        if (newCaptures.length > 0) {
          io.emit('territoryCaptured', newCaptures);
          broadcastLeaderboard();
        }
      }
    }

    // Broadcast position to all
    io.emit('playerMoved', {
      id: socket.id,
      lat,
      lng,
      heading: player.heading,
      isRunning: player.isRunning,
    });
  });

  socket.on('disconnect', () => {
    const player = players.get(socket.id);
    if (player) {
      console.log(`${player.username} disconnected`);
      players.delete(socket.id);
      io.emit('playerLeft', socket.id);
      broadcastLeaderboard();
    }
  });
});

// REST endpoints
app.get('/health', (_, res) => res.json({ status: 'ok', players: players.size }));

app.get('/stats', (_, res) => {
  res.json({
    players: players.size,
    territories: territories.size,
    leaderboard: buildLeaderboard(),
  });
});

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
  console.log(`Territory Runner server running on port ${PORT}`);
});
