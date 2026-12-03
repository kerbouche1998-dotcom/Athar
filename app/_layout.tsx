import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { I18nManager, Platform } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import * as Notifications from 'expo-notifications';
import { AlertProvider } from '@/template';
import { AtharProvider } from '@/contexts/AtharContext';
import { FocusTimerProvider } from '@/contexts/FocusTimerContext';
import { useTheme } from '@/hooks/useAthar';
import { LockGate } from '@/components/feature/LockGate';
function AppNavigation() { const { palette, dark } = useTheme(); useEffect(() => { I18nManager.allowRTL(true); if (Platform.OS !== 'web') Notifications.setNotificationHandler({ handleNotification: async () => ({ shouldShowAlert: true, shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }) }); }, []); return <LockGate><StatusBar style={dark ? 'light' : 'dark'} /><Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: palette.background }, headerStyle: { backgroundColor: palette.background }, headerTintColor: palette.text, headerTitleStyle: { fontWeight: '700' } }}><Stack.Screen name="index" /><Stack.Screen name="(tabs)" /><Stack.Screen name="space" options={{ headerShown: true, title: 'مساحة أثر' }} /><Stack.Screen name="task" options={{ headerShown: true, title: 'تفاصيل الخطوة' }} /><Stack.Screen name="table" options={{ headerShown: true, title: 'جدول أثر' }} /><Stack.Screen name="trash" options={{ headerShown: true, title: 'سلة أثر' }} /></Stack></LockGate>; }
export default function RootLayout() { return <AlertProvider><SafeAreaProvider><AtharProvider><FocusTimerProvider><AppNavigation /></FocusTimerProvider></AtharProvider></SafeAreaProvider></AlertProvider>; }
