import React, { useRef } from 'react';
import { StyleSheet, View, Text } from 'react-native';
import MapView, { Polygon, Marker, PROVIDER_GOOGLE } from 'react-native-maps';
import { useGameStore, cellToPolygon } from '../store/gameStore';
import { TerritoryCell, Player } from '../types';

interface Props {
  myLat: number | null;
  myLng: number | null;
}

function hexToRgba(hex: string, alpha: number): string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

function initials(name: string) {
  return name.slice(0, 2).toUpperCase();
}

const CellPolygon = React.memo(({ cell }: { cell: TerritoryCell }) => (
  <Polygon
    coordinates={cellToPolygon(cell.gx, cell.gy)}
    fillColor={hexToRgba(cell.color, 0.42)}
    strokeColor={hexToRgba(cell.color, 0.65)}
    strokeWidth={0.4}
  />
));
CellPolygon.displayName = 'CellPolygon';

const PlayerPin = React.memo(({ player }: { player: Player }) => {
  if (player.lat === null || player.lng === null) return null;
  return (
    <Marker
      coordinate={{ latitude: player.lat, longitude: player.lng }}
      anchor={{ x: 0.5, y: 0.5 }}
      tracksViewChanges={false}
    >
      <View style={[styles.pin, { borderColor: player.color }]}>
        <Text style={[styles.pinText, { color: player.color }]}>
          {initials(player.username)}
        </Text>
        {player.isRunning && (
          <View style={[styles.activePip, { backgroundColor: player.color }]} />
        )}
      </View>
    </Marker>
  );
});
PlayerPin.displayName = 'PlayerPin';

export default function TerritoryMap({ myLat, myLng }: Props) {
  const mapRef = useRef<MapView>(null);
  const players = useGameStore((s) => s.players);
  const myPlayer = useGameStore((s) => s.myPlayer);
  const getVisibleCells = useGameStore((s) => s.getVisibleCells);

  const lat = myLat ?? 37.7749;
  const lng = myLng ?? -122.4194;

  const visibleCells = getVisibleCells(lat, lng, 100);
  const others = Array.from(players.values()).filter(
    (p) => p.id !== myPlayer?.id && p.lat !== null
  );

  return (
    <MapView
      ref={mapRef}
      style={StyleSheet.absoluteFillObject}
      provider={PROVIDER_GOOGLE}
      initialRegion={{ latitude: lat, longitude: lng, latitudeDelta: 0.008, longitudeDelta: 0.008 }}
      showsUserLocation
      showsMyLocationButton={false}
      followsUserLocation
      mapType="satellite"
      showsCompass={false}
      rotateEnabled={false}
      pitchEnabled={false}
      toolbarEnabled={false}
    >
      {visibleCells.map((c) => (
        <CellPolygon key={`${c.gx},${c.gy}`} cell={c} />
      ))}
      {others.map((p) => (
        <PlayerPin key={p.id} player={p} />
      ))}
    </MapView>
  );
}

const styles = StyleSheet.create({
  pin: {
    width: 32, height: 32, borderRadius: 16,
    backgroundColor: 'rgba(7,11,20,0.85)',
    borderWidth: 2,
    alignItems: 'center', justifyContent: 'center',
  },
  pinText: { fontSize: 11, fontWeight: '900' },
  activePip: {
    position: 'absolute', bottom: -1, right: -1,
    width: 9, height: 9, borderRadius: 4.5,
    borderWidth: 1.5, borderColor: '#070B14',
  },
});
