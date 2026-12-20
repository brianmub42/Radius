import React, { createContext, useContext, useState, useEffect } from 'react';
import * as Location from 'expo-location';

export interface GeoCoordinate {
  latitude: number;
  longitude: number;
}

interface LocationContextType {
  coords: GeoCoordinate;
  searchRadiusKm: number;
  setSearchRadiusKm: (radius: number) => void;
  permissionGranted: boolean;
  isLocating: boolean;
  manualLocationName: string;
  setCustomLocation: (name: string, coords: GeoCoordinate) => void;
  requestPermission: () => Promise<void>;
}

const DEFAULT_COORDS: GeoCoordinate = {
  latitude: 37.7749,
  longitude: -122.4194,
};

const LocationContext = createContext<LocationContextType>({
  coords: DEFAULT_COORDS,
  searchRadiusKm: 10,
  setSearchRadiusKm: () => {},
  permissionGranted: true,
  isLocating: false,
  manualLocationName: 'San Francisco, CA',
  setCustomLocation: () => {},
  requestPermission: async () => {},
});

export const LocationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [coords, setCoords] = useState<GeoCoordinate>(DEFAULT_COORDS);
  const [searchRadiusKm, setSearchRadiusKm] = useState<number>(15);
  const [permissionGranted, setPermissionGranted] = useState<boolean>(false);
  const [isLocating, setIsLocating] = useState<boolean>(false);
  const [manualLocationName, setManualLocationName] = useState<string>('San Francisco, CA');

  const requestPermission = async () => {
    setIsLocating(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setPermissionGranted(false);
        return;
      }
      setPermissionGranted(true);
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const nextCoords = {
        latitude: pos.coords.latitude,
        longitude: pos.coords.longitude,
      };
      setCoords(nextCoords);
      try {
        const places = await Location.reverseGeocodeAsync(nextCoords);
        if (places && places.length > 0) {
          const p = places[0];
          const label = [p.city || p.subregion || p.district, p.region]
            .filter(Boolean)
            .join(', ');
          if (label) setManualLocationName(label);
        }
      } catch {
        setManualLocationName('Current Location');
      }
    } catch {
      // Graceful fallback to default city cluster
      setPermissionGranted(false);
    } finally {
      setIsLocating(false);
    }
  };

  useEffect(() => {
    // Attempt non-blocking foreground check on startup
    Location.getForegroundPermissionsAsync()
      .then(({ status }) => {
        if (status === 'granted') {
          setPermissionGranted(true);
        }
      })
      .catch(() => {});
  }, []);

  const setCustomLocation = (name: string, newCoords: GeoCoordinate) => {
    setManualLocationName(name);
    setCoords(newCoords);
  };

  return (
    <LocationContext.Provider
      value={{
        coords,
        searchRadiusKm,
        setSearchRadiusKm,
        permissionGranted,
        isLocating,
        manualLocationName,
        setCustomLocation,
        requestPermission,
      }}
    >
      {children}
    </LocationContext.Provider>
  );
};

export const useLocation = () => useContext(LocationContext);
