import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useAthar } from './useAthar';
import { getNotificationPermission, NotificationPermission, openNotificationSettings, pickSound, playSound, requestNotifications } from '@/services/device';

export function useSoundSettings() {
  const { data, updateSettings, addSound } = useAthar();
  const [permission, setPermission] = useState<NotificationPermission>({ status: 'undetermined', canAskAgain: true });
  const [permissionReady, setPermissionReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const operation = useRef(false);
  const alive = useRef(true);
  const refresh = useCallback(async () => {
    const next = await getNotificationPermission();
    if (alive.current) { setPermission(next); setPermissionReady(true); }
    return next;
  }, []);
  useEffect(() => {
    alive.current = true;
    void refresh().catch(() => { if (alive.current) setPermissionReady(false); });
    const listener = AppState.addEventListener('change', state => {
      if (state === 'active') void refresh().catch(() => { if (alive.current) setPermissionReady(false); });
    });
    return () => { alive.current = false; listener.remove(); };
  }, [refresh]);
  const run = useCallback(async <T,>(action: () => Promise<T>): Promise<T | undefined> => {
    if (operation.current) return undefined;
    operation.current = true;
    if (alive.current) setBusy(true);
    try { return await action(); }
    finally { operation.current = false; if (alive.current) setBusy(false); }
  }, []);
  const setEnabled = useCallback((enabled: boolean) => run(async () => {
    if (!enabled) { updateSettings({ notifications: false }); return; }
    const granted = await requestNotifications();
    await refresh();
    if (!granted) throw new Error('إذن التنبيهات غير ممنوح لأثر. افتح إعدادات الجهاز ثم فعّل إشعارات أثر؛ بياناتك ومواعيدك تبقى محفوظة.');
    updateSettings({ notifications: true });
  }), [refresh, run, updateSettings]);
  const importSound = useCallback(() => run(async () => {
    const sound = await pickSound();
    if (sound) addSound(sound);
  }), [addSound, run]);
  const previewSound = useCallback((uri?: string) => run(() => playSound(uri)), [run]);
  const openSettings = useCallback(() => run(() => openNotificationSettings()), [run]);
  const selectSound = useCallback((soundId: string) => updateSettings({ soundId }), [updateSettings]);
  const refreshPermission = useCallback(() => run(refresh), [refresh, run]);
  return { data, permission, permissionReady, busy, setEnabled, importSound, previewSound, openSettings, selectSound, refreshPermission };
}
