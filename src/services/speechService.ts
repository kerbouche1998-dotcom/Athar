import { SpeechRecognition } from '@capacitor-community/speech-recognition';
import type { PluginListenerHandle } from '@capacitor/core';
import { hasSeenVoiceRationale, useNativeUiStore } from '../store/useNativeUiStore';
import type { Language } from '../types';
import { isNative } from '../utils/platform';

export type SpeechErrorReason = 'permission_denied' | 'unavailable' | 'speech_error';

export interface SpeechCallbacks {
  onInterim?: (text: string) => void;
  onFinal?: (text: string) => void;
  onError?: (reason: SpeechErrorReason) => void;
  onEnd?: () => void;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error?: string;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

function askVoicePermissionRationale(): Promise<boolean> {
  return new Promise((resolve) => {
    useNativeUiStore.getState().openVoiceRationale(resolve);
  });
}

class HybridSpeechService {
  private recognition: SpeechRecognitionInstance | null = null;
  private nativeListeners: PluginListenerHandle[] = [];
  private active = false;
  private nativeAvailable: boolean | null = null;
  private lastNativePartial = '';

  async checkAvailability(): Promise<boolean> {
    if (isNative) {
      try {
        const res = await SpeechRecognition.available();
        this.nativeAvailable = Boolean(res?.available);
        return this.nativeAvailable;
      } catch {
        this.nativeAvailable = false;
        return false;
      }
    }
    return getSpeechRecognitionCtor() !== null;
  }

  isSupported(): boolean {
    if (isNative) {
      return this.nativeAvailable !== false;
    }
    return getSpeechRecognitionCtor() !== null;
  }

  isListening(): boolean {
    return this.active;
  }

  private async cleanupNativeListeners(): Promise<void> {
    const handles = this.nativeListeners;
    this.nativeListeners = [];
    for (const h of handles) {
      try {
        await h.remove();
      } catch {
        // Ignore remove failures
      }
    }
  }

  async start(lang: Language, callbacks: SpeechCallbacks): Promise<boolean> {
    await this.stopAsync();

    if (isNative) {
      try {
        const available = await this.checkAvailability();
        if (!available) {
          callbacks.onError?.('unavailable');
          return false;
        }

        let perm = await SpeechRecognition.checkPermissions();
        if (perm.speechRecognition !== 'granted') {
          if (perm.speechRecognition === 'denied') {
            callbacks.onError?.('permission_denied');
            return false;
          }
          if (!hasSeenVoiceRationale()) {
            const proceed = await askVoicePermissionRationale();
            if (!proceed) {
              callbacks.onError?.('permission_denied');
              return false;
            }
          }
          perm = await SpeechRecognition.requestPermissions();
          if (perm.speechRecognition !== 'granted') {
            callbacks.onError?.('permission_denied');
            return false;
          }
        }

        this.lastNativePartial = '';

        const partialHandle = await SpeechRecognition.addListener('partialResults', (data) => {
          const text = (data?.matches?.[0] ?? '').trim();
          if (text) {
            this.lastNativePartial = text;
            callbacks.onInterim?.(text);
          }
        });
        const stateHandle = await SpeechRecognition.addListener('listeningState', (data) => {
          if (data?.status === 'stopped' && this.active) {
            this.active = false;
            if (this.lastNativePartial) {
              callbacks.onFinal?.(this.lastNativePartial);
            }
            void this.cleanupNativeListeners();
            callbacks.onEnd?.();
          }
        });
        this.nativeListeners = [partialHandle, stateHandle];

        this.active = true;
        const result = await SpeechRecognition.start({
          language: lang === 'ar' ? 'ar-DZ' : 'en-US',
          maxResults: 1,
          partialResults: true,
          popup: false,
        });

        // When partialResults is false or platform returns final matches immediately
        const finalText = (result?.matches?.[0] ?? '').trim();
        if (finalText) {
          this.lastNativePartial = finalText;
          callbacks.onFinal?.(finalText);
        }
        return true;
      } catch (err) {
        this.active = false;
        await this.cleanupNativeListeners();
        const msg = err instanceof Error ? err.message.toLowerCase() : '';
        if (msg.includes('permission') || msg.includes('denied')) {
          callbacks.onError?.('permission_denied');
        } else {
          callbacks.onError?.('speech_error');
        }
        return false;
      }
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      callbacks.onError?.('unavailable');
      return false;
    }

    try {
      const rec = new Ctor();
      rec.lang = lang === 'ar' ? 'ar-DZ' : 'en-US';
      rec.interimResults = true;
      rec.continuous = false;
      rec.maxAlternatives = 1;

      rec.onresult = (event) => {
        let finalChunk = '';
        let interimChunk = '';
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const res = event.results[i];
          const transcript = res[0]?.transcript ?? '';
          if (res.isFinal) finalChunk += transcript;
          else interimChunk += transcript;
        }
        if (interimChunk.trim()) {
          callbacks.onInterim?.(interimChunk.trim());
        }
        if (finalChunk.trim()) {
          callbacks.onFinal?.(finalChunk.trim());
        }
      };

      rec.onerror = (event) => {
        this.active = false;
        this.recognition = null;
        const code = event?.error;
        if (code === 'not-allowed' || code === 'service-not-allowed') {
          callbacks.onError?.('permission_denied');
        } else {
          callbacks.onError?.('speech_error');
        }
      };

      rec.onend = () => {
        this.active = false;
        this.recognition = null;
        callbacks.onEnd?.();
      };

      this.recognition = rec;
      this.active = true;
      rec.start();
      return true;
    } catch {
      this.active = false;
      this.recognition = null;
      callbacks.onError?.('speech_error');
      return false;
    }
  }

  async stopAsync(): Promise<void> {
    if (isNative) {
      const wasActive = this.active;
      this.active = false;
      await this.cleanupNativeListeners();
      if (wasActive) {
        try {
          await SpeechRecognition.stop();
        } catch {
          // Ignore stop errors if already stopped
        }
      }
      return;
    }
    this.stop();
  }

  stop(): void {
    if (isNative) {
      void this.stopAsync();
      return;
    }
    if (this.recognition) {
      try {
        this.recognition.stop();
      } catch {
        // Ignore stop errors if already stopped
      }
      this.recognition = null;
    }
    this.active = false;
  }
}

export const speechService = new HybridSpeechService();
