import { useState } from 'react';
import { View, Switch } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useAlert } from '@/template';
import { useAthar, useTheme } from '@/hooks/useAthar';
import { authenticate } from '@/services/device';
import { Pane, Txt, ui } from '@/components/ui/Kit';
import { type } from '@/constants/theme';
interface PrivacySettingsProps { }
export function PrivacySettings(_props: PrivacySettingsProps) { const { data, updateSettings } = useAthar(); const { palette } = useTheme(); const { showAlert } = useAlert(); const [busy, setBusy] = useState(false); return <Pane style={{ backgroundColor: palette.hero }}><View style={ui.row}><Feather name="shield" size={24} color={palette.primary} /><Txt size={type.section} bold>خاص بك. محفوظ هنا.</Txt></View><Txt muted>أثر يعمل دون إنترنت، دون حساب، ودون خادم. مهامك ومساحاتك تبقى على جهازك.</Txt><View style={ui.between}><View style={ui.grow}><Txt bold>قفل أثر</Txt><Txt muted size={14}>البصمة أو قفل الجهاز عند العودة</Txt></View><Switch accessibilityLabel="قفل أثر بالبصمة أو الجهاز" value={data.settings.lock} disabled={busy} trackColor={{ false: palette.border, true: palette.primary }} thumbColor={palette.surface} onValueChange={value => { setBusy(true); void authenticate().then(ok => { if (ok) updateSettings({ lock: value }); else showAlert('لم يتغير قفل أثر', 'أكمل التحقق من قفل جهازك أولاً.'); }).catch(e => showAlert('قفل أثر', e instanceof Error ? e.message : 'القفل غير متاح.')).finally(() => setBusy(false)); }} /></View><Txt muted size={14}>القفل يحمي واجهة أثر، وليس تشفيراً لملف البيانات. احفظ النسخ الاحتياطية في مكان آمن.</Txt></Pane>; }
