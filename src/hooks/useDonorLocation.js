import { useState, useCallback } from "react";

/**
 * Wraps navigator.geolocation.getCurrentPosition in a simple hook.
 * Returns { lat, lng } on success. Callers still need to resolve a
 * human-readable address separately (see LocationPicker.jsx comment
 * on geocoding) since browser geolocation only gives coordinates.
 */
export function useDonorLocation() {
  const [coords, setCoords] = useState(null);
  const [error, setError] = useState(null);
  const [locating, setLocating] = useState(false);

  const locate = useCallback(() => {
    if (!navigator.geolocation) {
      setError("Geolocation is not supported by this browser.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setCoords({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        });
        setLocating(false);
      },
      (err) => {
        setError(err.message);
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }, []);

  return { coords, error, locating, locate };
}
