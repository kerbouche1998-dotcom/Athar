import { useCallback } from 'react';
import { View, FlatList } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useAlert } from '@/template';
import { useTheme } from '@/hooks/useAthar';
import { useBackupSettings } from '@/hooks/useBackupSettings';
import { Pane, Txt, Button, Choices, FormModal, ui } from '@/components/ui/Kit';
import { type } from '@/constants/theme';

interface BackupSettingsProps {}

export function BackupSettings(_props: BackupSettingsProps) {
  const { palette } = useTheme();
  const { showAlert } = useAlert();
  const { busy, preview, mode, mergeSummary, exportCurrent, selectBackup, applyBackup, closePreview, selectMode } = useBackupSettings();
  const reportError = useCallback((error: unknown) => {
    showAlert('نسخ أثر الاحتياطية', error instanceof Error ? error.message : 'تعذّر إتمام العملية. لم تتغير بيانات أثر الحالية.');
  }, [showAlert]);
  const confirmImport = useCallback(() => {
    if (busy || !preview) return;
    const replacing = mode === 'replace';
    showAlert(
      replacing ? 'استبدال بيانات أثر بالكامل؟' : 'دمج نسخة أثر دون تكرار؟',
      replacing
        ? 'ستُستبدل المهام والمساحات والأنماط والإعدادات الحالية بمحتوى النسخة. يُحفظ المحتوى الحالي محلياً قبل الكتابة؛ صدّر نسخة خارج أثر للاحتفاظ بها.'
        : 'تُضاف العناصر ذات المعرّفات الجديدة فقط. تبقى تعديلاتك وإعداداتك الحالية، وتُضاف الثيمات الجديدة. تشابه الأسماء وحده لا يعني تكراراً.',
      [
        { text: 'إلغاء', style: 'cancel' },
        {
          text: replacing ? 'استبدال كامل' : 'دمج دون تكرار',
          style: replacing ? 'destructive' : 'default',
          onPress: () => {
            void applyBackup().then(() => {
              showAlert('اكتملت استعادة أثر', replacing ? 'تم استبدال البيانات بالنسخة التي راجعتها.' : 'تم دمج النسخة مع الحفاظ على بياناتك وإعداداتك الحالية.');
            }).catch(reportError);
          },
        },
      ],
    );
  }, [applyBackup, busy, mode, preview, reportError, showAlert]);

  return (
    <Pane>
      <View style={ui.row}>
        <Feather name="hard-drive" size={20} color={palette.primary} />
        <Txt bold size={type.section}>النسخ الاحتياطي والاستعادة</Txt>
      </View>
      <Txt muted>ملف JSON يشمل المساحات والمهام والحقول والأنماط والإعدادات والثيمات والأصوات المخصصة.</Txt>
      <Button title={busy ? 'جارٍ التحضير…' : 'تصدير نسخة أثر'} icon="upload" secondary disabled={busy} onPress={() => { void exportCurrent().catch(reportError); }} />
      <Button title="اختيار نسخة ومعاينتها" icon="download" secondary disabled={busy} onPress={() => { void selectBackup().catch(reportError); }} />
      <Txt size={type.caption} muted>النسخة غير مشفرة. لن تتغير بياناتك قبل فحص الملف وموافقتك الصريحة.</Txt>
      <FormModal visible={preview !== null} title="معاينة نسخة أثر" onClose={closePreview}>
        {preview ? (
          <>
            <Pane tinted>
              <View style={ui.row}>
                <Feather name="check-circle" size={20} color={palette.success} />
                <Txt bold size={type.section}>اجتازت النسخة فحص السلامة</Txt>
              </View>
              <Txt muted>{new Date(preview.exportedAt).toLocaleString('ar')}</Txt>
              <Txt>{preview.summary.tasks} مهام · {preview.summary.spaces} مساحات</Txt>
              <Txt>{preview.summary.patterns} أنماط · {preview.summary.themes} ثيمات مخصصة</Txt>
              <Txt>{preview.summary.settings} تفضيلات محفوظة · {preview.summary.sounds} أصوات مخصصة</Txt>
              <Txt>{preview.summary.includedAudio} ملفات صوتية مضمنة · {preview.summary.missingAudio} ملفات غير مضمنة</Txt>
            </Pane>
            {preview.summary.missingAudio > 0 ? (
              <Pane tinted>
                <View style={ui.row}>
                  <Feather name="alert-circle" size={20} color={palette.danger} />
                  <Txt bold color={palette.danger}>بعض ملفات الصوت غير مضمنة</Txt>
                </View>
                <Txt muted>{preview.missingAudioNames.slice(0, 5).join('، ')}{preview.missingAudioNames.length > 5 ? '…' : ''}</Txt>
                <Txt size={type.caption} muted>في الاستبدال يُستخدم صوت النظام إذا غاب الملف المختار. في الدمج تبقى أصواتك المحلية الموجودة. لا تُستخدم مسارات ملفات من جهاز النسخة، ولا تُلغى تنبيهات المهام بسبب غياب صوت.</Txt>
              </Pane>
            ) : (
              <Txt muted size={type.caption}>{preview.summary.sounds > 0 ? 'ملفات الأصوات المخصصة مضمنة وجاهزة للاستعادة.' : 'لا تحتوي النسخة على أصوات مخصصة.'}</Txt>
            )}
            <Txt bold>عينة من المهام</Txt>
            <FlatList
              data={preview.data.tasks.slice(0, 5)}
              keyExtractor={task => task.id}
              scrollEnabled={false}
              renderItem={({ item }) => <Txt muted lines={2}>• {item.title}</Txt>}
              ListEmptyComponent={<Txt muted>لا توجد مهام في هذه النسخة.</Txt>}
            />
            <Txt bold>طريقة الاستعادة</Txt>
            <Choices items={[{ id: 'merge', label: 'دمج دون تكرار' }, { id: 'replace', label: 'استبدال كامل' }]} selected={mode} onSelect={selectMode} />
            {mode === 'merge' && mergeSummary ? (
              <Pane tinted>
                <Txt bold>ما سيُضاف إلى بياناتك</Txt>
                <Txt>{mergeSummary.newTasks} مهام · {mergeSummary.newSpaces} مساحات · {mergeSummary.newThemes} ثيمات</Txt>
                <Txt muted>{mergeSummary.duplicateTasks} مهام موجودة بالمعرّف نفسه لن تُكرر أو تُستبدل.</Txt>
                <Txt size={type.caption} muted>تبقى إعداداتك وتعديلاتك الحالية؛ تُدمج القوائم والحقول وأيام الأنماط والإغلاق دون تكرار.</Txt>
              </Pane>
            ) : (
              <Txt color={palette.danger}>الاستبدال الكامل يستبدل البيانات والإعدادات الحالية. يُطلب تأكيد مستقل قبل التنفيذ.</Txt>
            )}
            <Button title={busy ? 'جارٍ الاستعادة…' : mode === 'merge' ? 'دمج النسخة دون تكرار' : 'استبدال كامل بالنسخة'} disabled={busy} danger={mode === 'replace'} onPress={confirmImport} />
          </>
        ) : null}
      </FormModal>
    </Pane>
  );
}
