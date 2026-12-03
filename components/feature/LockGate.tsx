import { ReactNode, useCallback, useEffect, useState } from 'react';
import { AppState, View, StyleSheet, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAthar, useTheme } from '@/hooks/useAthar';
import { authenticate } from '@/services/device';
import { AtharLogo } from './AtharLogo';
import { Txt, Button } from '@/components/ui/Kit';
import { space, type } from '@/constants/theme';
interface LockGateProps { children: ReactNode }
export function LockGate({ children }: LockGateProps) { const { data, ready, error, reload } = useAthar(); const { palette } = useTheme(); const [unlocked, setUnlocked] = useState(false); const [message, setMessage] = useState(''); const [busy, setBusy] = useState(false);
  useEffect(() => { const listener = AppState.addEventListener('change', state => { if (state === 'background' && data.settings.lock) setUnlocked(false); }); return () => listener.remove(); }, [data.settings.lock]);
  const unlock = useCallback(async () => { setBusy(true); try { const ok = await authenticate(); setUnlocked(ok); if (!ok) setMessage('بقي أثر مقفلاً. حاول مرة أخرى باستخدام قفل جهازك.'); } catch (e) { setMessage(e instanceof Error ? e.message : 'تعذر فتح أثر.'); } finally { setBusy(false); } }, []);
  if (!ready || (data.settings.lock && !unlocked)) return <SafeAreaView style={[styles.page, { backgroundColor: palette.background }]}><View style={styles.center}><AtharLogo size={132} /><Txt bold size={type.title}>أثر</Txt><Txt muted style={styles.text}>{!ready ? (error || 'نفتح مساحتك المحلية…') : 'مساحتك خاصة. افتح أثر بالبصمة أو بقفل جهازك.'}</Txt>{message ? <Txt color={palette.danger}>{message}</Txt> : null}{!ready ? error ? <Button title="إعادة المحاولة" onPress={() => { void reload(); }} /> : <ActivityIndicator color={palette.primary} /> : <Button title={busy ? 'جارٍ التحقق…' : 'فتح أثر'} icon="unlock" disabled={busy} onPress={() => { void unlock(); }} />}</View></SafeAreaView>;
  return <>{children}</>;
}
const styles = StyleSheet.create({ page: { flex: 1 }, center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: space.xl, gap: space.lg }, text: { textAlign: 'center', maxWidth: 360 } });
