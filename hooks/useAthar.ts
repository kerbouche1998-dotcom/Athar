import { useContext, useMemo } from 'react';
import { useColorScheme } from 'react-native';
import { AtharContext } from '@/contexts/AtharContext';
import { colors, Palette } from '@/constants/theme';
import { darkAccent } from '@/services/theme';
export function useAthar() { const context = useContext(AtharContext); if (!context) throw new Error('useAthar requires AtharProvider'); return context; }
export function useTheme() { const { data } = useAthar(); const system = useColorScheme(); const dark = data.settings.mode === 'dark' || (data.settings.mode === 'system' && system === 'dark'); const palette: Palette = useMemo(() => ({ ...(dark ? colors.dark : colors.light), primary: dark ? darkAccent(data.settings.accent) : data.settings.accent, onPrimary: dark ? colors.dark.onPrimary : colors.light.onPrimary }), [dark, data.settings.accent]); return { palette, dark, radius: data.settings.radius, compact: data.settings.density === 'compact' }; }
