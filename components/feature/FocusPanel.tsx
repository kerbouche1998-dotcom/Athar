import { memo, useCallback } from 'react';
import { View, StyleSheet } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { Task } from '@/services/model';
import { useTheme } from '@/hooks/useAthar';
import { useTimer } from '@/hooks/useTimer';
import { Pane, Txt, Button, IconButton, ui } from '@/components/ui/Kit';
import { space, type } from '@/constants/theme';

interface FocusPanelProps {
  task?: Task;
  onChoose: () => void;
  onComplete: (taskId: string) => void;
}

export const FocusPanel = memo(function FocusPanel({ task, onChoose, onComplete }: FocusPanelProps) {
  const { palette } = useTheme();
  const timer = useTimer();
  // A saved session remains visible even if no task currently has the focus flag.
  const activeTask = timer.linkedTask ?? task;
  const time = `${String(Math.floor(timer.remaining / 60)).padStart(2, '0')}:${String(timer.remaining % 60).padStart(2, '0')}`;
  const toggle = useCallback(() => {
    if (activeTask) timer.toggle(activeTask.id);
  }, [activeTask, timer.toggle]);
  const complete = useCallback(() => {
    if (!activeTask || !timer.ready) return;
    timer.reset();
    onComplete(activeTask.id);
  }, [activeTask, onComplete, timer.ready, timer.reset]);
  const statusText = timer.status === 'completed' ? 'اكتملت الجلسة' : timer.status === 'paused' ? 'متوقف مؤقتاً' : timer.running ? 'جارٍ الآن' : 'جاهز للبدء';

  return (
    <Pane>
      <View style={ui.between}>
        <View style={ui.row}>
          <Feather name="target" size={18} color={palette.primary} />
          <Txt size={type.caption} bold muted>مساحة التركيز</Txt>
        </View>
        <Txt size={type.small} muted>{timer.cycles} دورات اليوم</Txt>
      </View>
      <Txt bold size={type.section}>{activeTask?.title || 'خطوة واحدة. أثر حقيقي.'}</Txt>
      <Txt muted size={type.caption}>{activeTask ? 'امنح هذه المهمة وقتك، ودع الباقي ينتظر.' : 'اختر مهمة من قائمتك لتبدأ جلسة تركيز هادئة.'}</Txt>
      {!timer.ready ? <Txt muted size={type.caption}>جارٍ استعادة جلسة التركيز المحفوظة…</Txt> : null}
      {timer.error ? (
        <View style={ui.row}>
          <Feather name="alert-circle" size={18} color={palette.danger} />
          <Txt color={palette.danger} size={type.caption} style={ui.grow}>{timer.error}</Txt>
        </View>
      ) : null}
      {activeTask ? (
        <>
          <View style={[ui.between, styles.timer]}>
            <View style={ui.row}>
              <IconButton icon={timer.running ? 'pause' : 'play'} label={timer.running ? 'إيقاف مؤقت' : 'بدء أو استئناف المؤقت'} disabled={!timer.ready} onPress={toggle} filled />
              <IconButton icon="rotate-ccw" label="إعادة المؤقت" disabled={!timer.ready} onPress={timer.reset} />
            </View>
            <View>
              <Txt size={type.display} bold style={styles.time}>{time}</Txt>
              <Txt size={type.small} muted>{timer.phase === 'focus' ? 'تركيز' : 'استراحة قصيرة'} · {statusText}</Txt>
            </View>
          </View>
          <View style={[ui.between, styles.actions]}>
            <Button title="أنجزت المهمة" icon="check" disabled={!timer.ready} onPress={complete} small />
            <Button title={timer.phase === 'focus' ? 'استراحة' : 'تركيز'} disabled={!timer.ready} onPress={timer.changePhase} secondary small />
          </View>
          <Txt muted size={type.small}>التقدم محفوظ محلياً ويُصحّح عند العودة إلى أثر أو إعادة فتحه.</Txt>
        </>
      ) : <Button title="اختيار مهمة للتركيز" onPress={onChoose} secondary icon="arrow-left" />}
    </Pane>
  );
});

const styles = StyleSheet.create({
  timer: { paddingVertical: space.sm },
  time: { writingDirection: 'ltr' },
  actions: { flexWrap: 'wrap' },
});
