import { memo } from 'react';
import { View, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { useTheme } from '@/hooks/useAthar';
interface AtharLogoProps { size?: number }
export const AtharLogo = memo(function AtharLogo({ size = 56 }: AtharLogoProps) { const { palette } = useTheme(); return <View style={[styles.frame, { width: size, height: size, borderColor: palette.border }]}><Image source={require('@/assets/images/app_logo_athar.png')} contentFit="contain" transition={200} accessibilityLabel="شعار أثر Athar" style={styles.image} /></View>; });
const styles = StyleSheet.create({ frame: { overflow: 'hidden', borderRadius: 18, borderWidth: 1 }, image: { width: '100%', height: '100%' } });
