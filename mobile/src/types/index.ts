export interface Player {
  id: string;
  username: string;
  color: string;
  lat: number | null;
  lng: number | null;
  isRunning: boolean;
  heading: number;
}

export interface TerritoryCell {
  owner: string;
  ownerName: string;
  color: string;
  gx: number;
  gy: number;
  capturedAt?: number;
}

export interface TerritoryCaptureEvent {
  gx: number;
  gy: number;
  owner: string;
  color: string;
}

export interface LeaderboardEntry {
  id: string;
  username: string;
  color: string;
  cells: number;
  distance: number;
  isRunning: boolean;
}

export interface MyPlayer {
  id: string;
  username: string;
  color: string;
}

export interface RunStats {
  distance: number;      // meters
  duration: number;      // seconds
  cellsCaptured: number;
  speed: number;         // m/s
}

export type RootStackParamList = {
  Login: undefined;
  Game: undefined;
};
