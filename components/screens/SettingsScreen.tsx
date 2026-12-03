import { FlatList, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '@/hooks/useAthar';
import { PageHeader } from '@/components/layout/PageHeader';
import { AtharLogo } from '@/components/feature/AtharLogo';
import { PrivacySettings } from '@/components/feature/PrivacySettings';
import { ThemeStudio } from '@/components/feature/ThemeStudio';
import { WorkflowSettings } from '@/components/feature/WorkflowSettings';
import { SoundSettings } from '@/components/feature/SoundSettings';
import { BackupSettings } from '@/components/feature/BackupSettings';
import { WeeklySummaryCard } from '@/components/feature/WeeklySummaryCard';
import { Pane, Txt, ui } from '@/components/ui/Kit';
import { type, space } from '@/constants/theme';
interface SettingsScreenProps { }
export function SettingsScreen(_props: SettingsScreenProps) { const { palette } = useTheme(); return <SafeAreaView edges={['top']} style={[ui.page, { backgroundColor: palette.background }]}><FlatList data={['privacy','theme','workflow','sound','weekly','backup','about']} keyExtractor={s => s} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={ui.content} ListHeaderComponent={<PageHeader title="الإعدادات" subtitle="أثر، على طريقتك" />} renderItem={({ item }) => <View style={{ marginBottom: space.lg }}>{item === 'privacy' ? <PrivacySettings /> : item === 'theme' ? <ThemeStudio /> : item === 'workflow' ? <WorkflowSettings /> : item === 'sound' ? <SoundSettings /> : item === 'weekly' ? <WeeklySummaryCard /> : item === 'backup' ? <BackupSettings /> : <Pane><View style={ui.row}><AtharLogo size={80} /><View><Txt bold size={type.title}>أثر · Athar</Txt><Txt muted size={14}>إصدار 1.0.0 · محلي أولاً</Txt></View></View><Txt muted>ليس عليك أن تصل إلى كل شيء اليوم. يكفي أن تترك أثراً.</Txt><Txt bold>حدود المنصة بشفافية</Txt><Txt size={14} muted>القفل داخل واجهة أثر، وليس شاشة قفل Android أو تشفيراً للتخزين. لا تتوفر ودجت نظام في هذه النسخة. مؤقت التركيز يصحح الوقت عند العودة، لكنه لا يشغّل عملية مستمرة في الخلفية.</Txt><Txt size={14} muted>التنبيهات تستخدم إمكانات Expo المحلية؛ التوقيت الدقيق غير مضمون تحت قيود البطارية. إعدادات البصمة والأصوات والتنبيهات تحتاج تطبيق Android، لا معاينة المتصفح.</Txt><Txt size={14} muted>عند إزالة أثر تُحذف بياناته المحلية. احتفظ بنسخة JSON خارج التطبيق قبل ذلك.</Txt></Pane>}</View>} /></SafeAreaView>; }
