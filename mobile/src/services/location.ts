import * as Location from 'expo-location';

export async function requestLocationPermissions(): Promise<boolean> {
  const { status: fg } = await Location.requestForegroundPermissionsAsync();
  if (fg !== 'granted') return false;

  // Background permission for continued tracking while app is minimised
  const { status: bg } = await Location.requestBackgroundPermissionsAsync();
  return bg === 'granted' || fg === 'granted';
}

export type LocationCallback = (lat: number, lng: number, heading: number, speed: number) => void;

let subscription: Location.LocationSubscription | null = null;

export async function startTracking(onUpdate: LocationCallback): Promise<boolean> {
  const granted = await requestLocationPermissions();
  if (!granted) return false;

  subscription = await Location.watchPositionAsync(
    {
      accuracy: Location.Accuracy.BestForNavigation,
      timeInterval: 1000,
      distanceInterval: 5, // emit every 5 meters
    },
    (loc) => {
      const { latitude, longitude, heading, speed } = loc.coords;
      onUpdate(latitude, longitude, heading ?? 0, speed ?? 0);
    }
  );
  return true;
}

export function stopTracking() {
  if (subscription) {
    subscription.remove();
    subscription = null;
  }
}

export async function getCurrentLocation(): Promise<{ lat: number; lng: number } | null> {
  try {
    const loc = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });
    return { lat: loc.coords.latitude, lng: loc.coords.longitude };
  } catch {
    return null;
  }
}
