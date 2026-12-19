import { Geolocation } from '@capacitor/geolocation';
import { isNative } from '../utils/platform';

export type GeolocationErrorCode = 'denied' | 'timeout' | 'unavailable';

export interface DetectedCoordinates {
  latitude: number;
  longitude: number;
}

export class GeolocationError extends Error {
  code: GeolocationErrorCode;

  constructor(code: GeolocationErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'GeolocationError';
    this.code = code;
  }
}

export function classifyGeolocationError(err: unknown): GeolocationErrorCode {
  if (err instanceof GeolocationError) return err.code;
  if (!err || typeof err !== 'object') return 'unavailable';

  const rec = err as { code?: number | string; message?: string };
  const msg = typeof rec.message === 'string' ? rec.message.toLowerCase() : '';

  if (rec.code === 1 || msg.includes('denied') || msg.includes('permission')) {
    return 'denied';
  }
  if (rec.code === 3 || msg.includes('timeout') || msg.includes('timed out')) {
    return 'timeout';
  }
  return 'unavailable';
}

export function isGeolocationAvailable(): boolean {
  if (isNative) return true;
  return typeof navigator !== 'undefined' && 'geolocation' in navigator;
}

export async function getCurrentCoarseLocation(
  timeoutMs = 15_000
): Promise<DetectedCoordinates> {
  if (isNative) {
    try {
      let perm = await Geolocation.checkPermissions();
      if (perm.location !== 'granted' && perm.coarseLocation !== 'granted') {
        perm = await Geolocation.requestPermissions({
          permissions: ['coarseLocation', 'location'],
        });
      }
      if (perm.location !== 'granted' && perm.coarseLocation !== 'granted') {
        throw new GeolocationError('denied');
      }

      const pos = await Geolocation.getCurrentPosition({
        enableHighAccuracy: false,
        timeout: timeoutMs,
        maximumAge: 60_000,
      });
      return {
        latitude: Number(pos.coords.latitude.toFixed(4)),
        longitude: Number(pos.coords.longitude.toFixed(4)),
      };
    } catch (err) {
      throw new GeolocationError(classifyGeolocationError(err));
    }
  }

  if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
    throw new GeolocationError('unavailable');
  }

  return new Promise<DetectedCoordinates>((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          latitude: Number(pos.coords.latitude.toFixed(4)),
          longitude: Number(pos.coords.longitude.toFixed(4)),
        });
      },
      (err) => {
        reject(new GeolocationError(classifyGeolocationError(err)));
      },
      {
        enableHighAccuracy: false,
        timeout: timeoutMs,
        maximumAge: 60_000,
      }
    );
  });
}
