import AsyncStorage from '@react-native-async-storage/async-storage';
import { AtharData, initialData } from './model';
import { validateData } from './backupIntegrity';
import { FocusTimerState, parseFocusTimer } from './focusTimer';
const key = 'athar.local.v1';
export async function loadData(): Promise<AtharData> { const text = await AsyncStorage.getItem(key); return text ? validateData(JSON.parse(text)) : initialData(); }
export async function saveData(data: AtharData): Promise<void> { await AsyncStorage.setItem(key, JSON.stringify(data)); }

// Companion keys only: the existing athar.local.v1 schema and recovery key stay untouched.
const focusTimerKey = 'athar.focusTimer.v1';
const weeklySummaryKey = 'athar.weeklySummary.visible.v1';
export async function loadFocusTimer(): Promise<FocusTimerState | null> {
  const text = await AsyncStorage.getItem(focusTimerKey);
  return text ? parseFocusTimer(text) : null;
}
export async function saveFocusTimer(state: FocusTimerState): Promise<void> {
  await AsyncStorage.setItem(focusTimerKey, JSON.stringify(state));
}
export async function loadWeeklySummaryVisibility(): Promise<boolean> {
  return (await AsyncStorage.getItem(weeklySummaryKey)) !== 'false';
}
export async function saveWeeklySummaryVisibility(visible: boolean): Promise<void> {
  await AsyncStorage.setItem(weeklySummaryKey, String(visible));
}
