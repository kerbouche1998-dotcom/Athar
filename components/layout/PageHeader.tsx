import { memo } from 'react';
import { View, StyleSheet } from 'react-native';
import { Txt, ui, IconButton } from '@/components/ui/Kit';
import { AtharLogo } from '@/components/feature/AtharLogo';
import { space, type } from '@/constants/theme';
interface PageHeaderProps { title: string; subtitle: string; action?: () => void; actionLabel?: string }
export const PageHeader = memo(function PageHeader({ title, subtitle, action, actionLabel }: PageHeaderProps) { return <View style={styles.header}><View style={ui.row}><AtharLogo size={52} /><View><Txt size={type.title} bold>{title}</Txt><Txt size={type.caption} muted>{subtitle}</Txt></View></View>{action ? <IconButton icon="plus" label={actionLabel || 'إضافة'} onPress={action} filled /> : null}</View>; });
const styles = StyleSheet.create({ header: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', gap: space.md, marginBottom: space.sm } });
