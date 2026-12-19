import { KeepAwake } from '@capacitor-community/keep-awake';
import { isNative } from '../utils/platform';

interface WakeLockSentinelLike {
  released: boolean;
  release: () => Promise<void>;
}

class KeepAwakeService {
  private webSentinel: WakeLockSentinelLike | null = null;
  private nativeHeld = false;

  async acquire(): Promise<boolean> {
    if (isNative) {
      try {
        const support = await KeepAwake.isSupported().catch(() => ({ isSupported: true }));
        if (!support.isSupported) return false;
        await KeepAwake.keepAwake();
        this.nativeHeld = true;
        return true;
      } catch {
        this.nativeHeld = false;
        return false;
      }
    }

    if (typeof navigator === 'undefined') return false;
    const nav = navigator as Navigator & {
      wakeLock?: { request: (type: 'screen') => Promise<WakeLockSentinelLike> };
    };
    if (!nav.wakeLock || typeof nav.wakeLock.request !== 'function') {
      return false;
    }

    try {
      if (this.webSentinel && !this.webSentinel.released) {
        return true;
      }
      const sentinel = await nav.wakeLock.request('screen');
      this.webSentinel = sentinel;
      return true;
    } catch {
      this.webSentinel = null;
      return false;
    }
  }

  async release(): Promise<void> {
    if (isNative) {
      if (this.nativeHeld) {
        this.nativeHeld = false;
        try {
          await KeepAwake.allowSleep();
        } catch {
          // Ignore release errors
        }
      }
      return;
    }

    if (this.webSentinel) {
      const s = this.webSentinel;
      this.webSentinel = null;
      try {
        await s.release();
      } catch {
        // Ignore release errors
      }
    }
  }
}

export const keepAwakeService = new KeepAwakeService();
