import type { AppLockDelayMinutes } from '../types';

export const APP_LOCK_MIN_LENGTH = 4;
export const APP_LOCK_MAX_LENGTH = 6;
export const APP_LOCK_MAX_ATTEMPTS = 5;
export const APP_LOCK_COOLDOWN_MS = 30_000;
export const APP_LOCK_PBKDF2_ITERATIONS = 100_000;

export function isValidPinFormat(pin: string): boolean {
  return /^\d{4,6}$/.test(pin);
}

function bytesToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64');
  }
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  if (typeof Buffer !== 'undefined') {
    return new Uint8Array(Buffer.from(b64, 'base64'));
  }
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function generatePinSalt(byteLength = 16): string {
  const bytes = new Uint8Array(byteLength);
  globalThis.crypto.getRandomValues(bytes);
  return bytesToBase64(bytes);
}

export async function hashPinWithPbkdf2(
  pin: string,
  saltBase64: string,
  iterations = APP_LOCK_PBKDF2_ITERATIONS
): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error('Web Crypto SubtleCrypto is unavailable');
  }
  const encoder = new TextEncoder();
  const keyMaterial = await subtle.importKey(
    'raw',
    encoder.encode(pin),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const saltBytes = base64ToBytes(saltBase64);
  const derived = await subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBytes.buffer.slice(saltBytes.byteOffset, saltBytes.byteOffset + saltBytes.byteLength) as ArrayBuffer,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  return bytesToBase64(new Uint8Array(derived));
}

export function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function verifyPinAgainstRecord(
  pin: string,
  record: { pinHash: string | null; pinSalt: string | null; iterations: number }
): Promise<boolean> {
  if (!record.pinHash || !record.pinSalt || !isValidPinFormat(pin)) {
    return false;
  }
  try {
    const candidateHash = await hashPinWithPbkdf2(
      pin,
      record.pinSalt,
      record.iterations || APP_LOCK_PBKDF2_ITERATIONS
    );
    return constantTimeEqual(candidateHash, record.pinHash);
  } catch {
    return false;
  }
}

export function shouldLockAfterBackground(
  enabled: boolean,
  hasPin: boolean,
  backgroundedAtMs: number | null,
  nowMs: number,
  delayMinutes: AppLockDelayMinutes
): boolean {
  if (!enabled || !hasPin || backgroundedAtMs === null) return false;
  const elapsedMs = Math.max(0, nowMs - backgroundedAtMs);
  return elapsedMs >= delayMinutes * 60_000;
}

export function evaluateFailedPinAttempt(
  currentFailedCount: number,
  nowMs: number,
  maxAttempts = APP_LOCK_MAX_ATTEMPTS,
  cooldownMs = APP_LOCK_COOLDOWN_MS
): {
  failedAttempts: number;
  lockoutUntilMs: number | null;
  triggeredCooldown: boolean;
} {
  const nextCount = currentFailedCount + 1;
  if (nextCount >= maxAttempts) {
    return {
      failedAttempts: 0,
      lockoutUntilMs: nowMs + cooldownMs,
      triggeredCooldown: true,
    };
  }
  return {
    failedAttempts: nextCount,
    lockoutUntilMs: null,
    triggeredCooldown: false,
  };
}

export function getRemainingLockoutSeconds(
  lockoutUntilMs: number | null,
  nowMs: number
): number {
  if (lockoutUntilMs === null) return 0;
  const diff = lockoutUntilMs - nowMs;
  if (diff <= 0) return 0;
  return Math.ceil(diff / 1000);
}
