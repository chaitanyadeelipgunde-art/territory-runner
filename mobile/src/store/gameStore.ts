import { create } from 'zustand';
import {
  Player, TerritoryCell, TerritoryCaptureEvent,
  LeaderboardEntry, MyPlayer, RunStats,
} from '../types';

const GRID_SIZE = 0.0003;

function cellKey(gx: number, gy: number) {
  return `${gx},${gy}`;
}

function latLngToGrid(lat: number, lng: number) {
  return {
    gx: Math.floor(lng / GRID_SIZE),
    gy: Math.floor(lat / GRID_SIZE),
  };
}

// Returns the 4 corners of a grid cell as lat/lng coordinates
export function cellToPolygon(gx: number, gy: number) {
  return [
    { latitude: gy * GRID_SIZE,              longitude: gx * GRID_SIZE },
    { latitude: gy * GRID_SIZE,              longitude: (gx + 1) * GRID_SIZE },
    { latitude: (gy + 1) * GRID_SIZE,        longitude: (gx + 1) * GRID_SIZE },
    { latitude: (gy + 1) * GRID_SIZE,        longitude: gx * GRID_SIZE },
  ];
}

interface GameState {
  // Auth
  myPlayer: MyPlayer | null;
  isConnected: boolean;

  // Game
  players: Map<string, Player>;
  territories: Map<string, TerritoryCell>;
  leaderboard: LeaderboardEntry[];

  // Run
  isRunning: boolean;
  runStats: RunStats;
  runStartTime: number | null;

  // Actions
  setMyPlayer: (p: MyPlayer) => void;
  setConnected: (v: boolean) => void;
  setIsRunning: (v: boolean) => void;
  updatePlayer: (p: Partial<Player> & { id: string }) => void;
  removePlayer: (id: string) => void;
  setPlayers: (list: Player[]) => void;
  loadTerritories: (map: Record<string, TerritoryCell>) => void;
  applyCaptures: (events: TerritoryCaptureEvent[]) => void;
  setLeaderboard: (lb: LeaderboardEntry[]) => void;
  updateRunStats: (partial: Partial<RunStats>) => void;
  resetRun: () => void;
  getMyCells: () => number;
  getVisibleCells: (lat: number, lng: number, radiusCells?: number) => TerritoryCell[];
}

export const useGameStore = create<GameState>((set, get) => ({
  myPlayer: null,
  isConnected: false,
  players: new Map(),
  territories: new Map(),
  leaderboard: [],
  isRunning: false,
  runStats: { distance: 0, duration: 0, cellsCaptured: 0, speed: 0 },
  runStartTime: null,

  setMyPlayer: (p) => set({ myPlayer: p }),
  setConnected: (v) => set({ isConnected: v }),
  setIsRunning: (v) => set({ isRunning: v, runStartTime: v ? Date.now() : null }),

  updatePlayer: (partial) =>
    set((state) => {
      const players = new Map(state.players);
      const existing = players.get(partial.id) ?? ({} as Player);
      players.set(partial.id, { ...existing, ...partial } as Player);
      return { players };
    }),

  removePlayer: (id) =>
    set((state) => {
      const players = new Map(state.players);
      players.delete(id);
      return { players };
    }),

  setPlayers: (list) =>
    set(() => {
      const players = new Map<string, Player>();
      for (const p of list) players.set(p.id, p);
      return { players };
    }),

  loadTerritories: (map) =>
    set(() => {
      const territories = new Map<string, TerritoryCell>();
      for (const [key, cell] of Object.entries(map)) {
        territories.set(key, cell);
      }
      return { territories };
    }),

  applyCaptures: (events) =>
    set((state) => {
      const territories = new Map(state.territories);
      const myId = state.myPlayer?.id;
      let newCells = 0;

      for (const e of events) {
        territories.set(cellKey(e.gx, e.gy), {
          owner: e.owner,
          ownerName: '',
          color: e.color,
          gx: e.gx,
          gy: e.gy,
        });
        if (e.owner === myId) newCells++;
      }

      const runStats = { ...state.runStats, cellsCaptured: state.runStats.cellsCaptured + newCells };
      return { territories, runStats };
    }),

  setLeaderboard: (lb) => set({ leaderboard: lb }),

  updateRunStats: (partial) =>
    set((state) => ({ runStats: { ...state.runStats, ...partial } })),

  resetRun: () =>
    set({ runStats: { distance: 0, duration: 0, cellsCaptured: 0, speed: 0 }, runStartTime: null }),

  getMyCells: () => {
    const { territories, myPlayer } = get();
    if (!myPlayer) return 0;
    let count = 0;
    for (const [, cell] of territories) {
      if (cell.owner === myPlayer.id) count++;
    }
    return count;
  },

  getVisibleCells: (lat, lng, radiusCells = 80) => {
    const { territories } = get();
    const center = latLngToGrid(lat, lng);
    const result: TerritoryCell[] = [];

    for (const [, cell] of territories) {
      if (
        Math.abs(cell.gx - center.gx) <= radiusCells &&
        Math.abs(cell.gy - center.gy) <= radiusCells
      ) {
        result.push(cell);
      }
    }
    return result;
  },
}));
