import { memo, useCallback } from 'react';
import { StyleSheet, Switch, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '@/hooks/useAthar';
import { useWeeklySummary } from '@/hooks/useWeeklySummary';
import { Pane, Txt, ui } from '@/components/ui/Kit';
import { space, type } from '@/constants/theme';

interface WeeklySummaryCardProps {}

export const WeeklySummaryCard = memo(function WeeklySummaryCard(_props: WeeklySummaryCardProps) {
  const { palette } = useTheme();
  const { summary, visible, ready, busy, error, setVisibility } = useWeeklySummary();
  const toggle = useCallback((next: boolean) => { void setVisibility(next); }, [setVisibility]);

  return (
    <Pane tinted>
      <View style={ui.between}>
        <View style={[ui.row, ui.grow]}>
          <Feather name="calendar" size={20} color={palette.primary} />
          <Txt bold size={type.section}>ملخص أسبوعك</Txt>
        </View>
        <Switch
          accessibilityLabel="إظهار ملخص أثر الأسبوعي"
          value={visible}
          disabled={!ready || busy}
          onValueChange={toggle}
          trackColor={{ false: palette.border, true: palette.primary }}
          thumbColor={palette.surface}
        />
      </View>
      {error ? (
        <View style={ui.row}>
          <Feather name="alert-circle" size={18} color={palette.danger} />
          <Txt size={type.caption} color={palette.danger} style={ui.grow}>{error}</Txt>
        </View>
      ) : null}
      {!ready ? <Txt muted size={type.caption}>جارٍ قراءة التفضيل المحلي…</Txt> : visible && summary ? (
        <>
          <Txt muted size={type.caption}>{summary.start.toLocaleDateString('ar', { day: 'numeric', month: 'short' })} — {new Date(summary.end.getTime() - 1).toLocaleDateString('ar', { day: 'numeric', month: 'short' })} · السبت إلى الجمعة</Txt>
          <View style={[ui.between, styles.stats]}>
            <View>
              <Txt size={type.display} bold color={palette.primary}>{summary.percentage}٪</Txt>
              <Txt muted size={type.caption}>{summary.completed} من {summary.total} مهام مكتملة</Txt>
            </View>
            <View style={styles.activeSpace}>
              <Txt muted size={type.caption}>المساحة الأكثر نشاطاً</Txt>
              <Txt bold size={type.section}>{summary.mostActiveSpace ?? 'لا إنجازات بعد'}</Txt>
              {summary.mostActiveSpace ? <Txt muted size={type.caption}>{summary.mostActiveCount} مهام منجزة</Txt> : null}
            </View>
          </View>
          <Txt muted size={type.caption}>من بيانات جهازك فقط: إنجازات هذا الأسبوع والمهام غير المنجزة المقررة فيه، وفق بداية يومك. لا تُحسب المحذوفة أو المؤجلة لأسبوع آخر.</Txt>
        </>
      ) : <Txt muted size={type.caption}>الملخص مخفي. فعّله هنا لعرض نسبة الإنجاز والمساحة الأكثر نشاطاً.</Txt>}
    </Pane>
  );
});

const styles = StyleSheet.create({
  stats: { flexWrap: 'wrap', rowGap: space.md },
  activeSpace: { flexShrink: 1, minWidth: 1 },
});
