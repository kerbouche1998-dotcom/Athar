import { Capacitor } from '@capacitor/core';

function detectNativePlatform(): boolean {
  try {
    return typeof Capacitor !== 'undefined' && typeof Capacitor.isNativePlatform === 'function'
      ? Capacitor.isNativePlatform()
      : false;
  } catch {
    return false;
  }
}

function detectPlatformName(): string {
  try {
    return typeof Capacitor !== 'undefined' && typeof Capacitor.getPlatform === 'function'
      ? Capacitor.getPlatform()
      : 'web';
  } catch {
    return 'web';
  }
}

export const isNative: boolean = detectNativePlatform();
export const platformName: string = detectPlatformName();
export const isAndroidNative: boolean = isNative && platformName === 'android';
