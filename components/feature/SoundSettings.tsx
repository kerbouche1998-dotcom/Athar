import { memo, useCallback } from 'react';
import { View, Switch, FlatList } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useAlert } from '@/template';
import { useTheme } from '@/hooks/useAthar';
import { useSoundSettings } from '@/hooks/useSoundSettings';
import { Txt, Pane, Button, Choices, IconButton, ui } from '@/components/ui/Kit';
import { type } from '@/constants/theme';

interface SoundSettingsProps {}

export const SoundSettings = memo(function SoundSettings(_props: SoundSettingsProps) {
  const { palette } = useTheme();
  const { showAlert } = useAlert();
  const { data, permission, permissionReady, busy, setEnabled, importSound, previewSound, openSettings, selectSound, refreshPermission } = useSoundSettings();
  const handleError = useCallback((error: unknown) => {
    showAlert('تنبيهات أثر', error instanceof Error ? error.message : 'تعذّر إتمام العملية. بياناتك ومواعيدك محفوظة.');
  }, [showAlert]);
  const permissionLabel = !permissionReady ? 'تعذّرت قراءة الإذن أو جارٍ التحقق' : permission.status === 'granted' ? 'مسموح' : permission.status === 'denied' ? 'غير مسموح' : permission.status === 'unavailable' ? 'غير متاح في معاينة المتصفح' : 'لم يُطلب بعد';
  const preview = useCallback((uri?: string) => {
    void previewSound(uri).then(result => {
      if (result === 'default' && uri) {
        showAlert('استخدم أثر صوت النظام', 'ملف الصوت المخصص مفقود أو غير قابل للتشغيل. استُخدم صوت النظام بأمان؛ لم تتغير تنبيهات المهام.');
      } else if (result === 'unavailable') {
        showAlert('تعذّر تشغيل صوت النظام', 'يحتاج صوت النظام إلى إذن التنبيهات على الجهاز. استُخدم الاهتزاز إن كان متاحاً؛ لم تُحذف أي مواعيد.');
      }
    }).catch(handleError);
  }, [handleError, previewSound, showAlert]);

  return (
    <Pane>
      <View style={ui.row}>
        <Feather name="bell" size={20} color={palette.primary} />
        <Txt bold size={type.section}>الأصوات والتنبيهات</Txt>
      </View>
      <View style={ui.between}>
        <Txt bold style={ui.grow}>تذكيرات محلية للمواعيد</Txt>
        <Switch
          accessibilityLabel="تفعيل تنبيهات أثر المحلية"
          value={data.settings.notifications}
          disabled={busy}
          trackColor={{ false: palette.border, true: palette.primary }}
          thumbColor={palette.surface}
          onValueChange={value => { void setEnabled(value).catch(handleError); }}
        />
      </View>
      <View style={ui.row}>
        <Feather name={permissionReady && permission.status === 'granted' ? 'check-circle' : 'info'} size={18} color={palette.primary} />
        <Txt bold size={type.caption} style={ui.grow}>إذن إشعارات الجهاز: {permissionLabel}</Txt>
      </View>
      {permissionReady && permission.status === 'granted' ? (
        <Txt muted size={type.caption}>{data.settings.notifications ? 'تُحدّث تنبيهات المهام تلقائياً عند التعديل أو الإتمام أو الحذف.' : 'الإذن متاح. فعّل التذكيرات أعلاه لجدولة مواعيدك.'}</Txt>
      ) : (
        <Txt muted size={type.caption}>Android 13 فأحدث يتطلب موافقة على الإشعارات قبل الجدولة. إذا رُفض الإذن، اسمح بإشعارات أثر من إعدادات الجهاز؛ تبقى المواعيد محفوظة وتُعاد جدولة التنبيهات عند العودة.</Txt>
      )}
      {permission.status !== 'unavailable' ? (
        <>
          <Button title="فتح إعدادات إشعارات أثر" icon="settings" secondary disabled={busy} onPress={() => { void openSettings().catch(handleError); }} />
          {!permissionReady ? <Button title="إعادة التحقق من الإذن" secondary disabled={busy} onPress={() => { void refreshPermission().catch(handleError); }} /> : null}
          {permissionReady && permission.status !== 'granted' && permission.canAskAgain ? <Button title="طلب إذن التنبيهات" secondary disabled={busy} onPress={() => { void setEnabled(true).catch(handleError); }} /> : null}
        </>
      ) : null}
      <Txt muted size={type.caption}>صوت الخلفية: صوت النظام. أقرب 60 موعداً تُجدول محلياً، وقد تتأخر بسبب توفير البطارية.</Txt>
      <Txt bold>صوت نهاية جلسة التركيز داخل أثر</Txt>
      <Choices
        items={[{ id: 'default', label: 'صوت النظام' }, ...data.sounds.map(sound => ({ id: sound.id, label: sound.name }))]}
        selected={data.settings.soundId}
        onSelect={soundId => { if (!busy) selectSound(soundId); }}
      />
      <Button title="معاينة صوت النظام" secondary icon="volume-2" disabled={busy} onPress={() => preview()} />
      <Button title={busy ? 'جارٍ إتمام العملية…' : 'اختيار ملف صوتي من الجهاز'} secondary icon="music" disabled={busy} onPress={() => { void importSound().catch(handleError); }} />
      <FlatList
        data={data.sounds}
        keyExtractor={sound => sound.id}
        scrollEnabled={false}
        renderItem={({ item }) => (
          <View style={ui.between}>
            <Txt lines={1} style={ui.grow}>{item.name}</Txt>
            <IconButton icon="play" label={`معاينة ${item.name}`} disabled={busy} onPress={() => preview(item.uri)} />
          </View>
        )}
      />
      <Txt muted size={type.caption}>يفحص أثر وجود الملف وقابليته للقراءة قبل التشغيل؛ إذا غاب أو تعذّر تشغيله يعود إلى صوت النظام، أو الاهتزاز عند غياب الإذن. التنبيهات المجدولة لا تعتمد على مسار الملف المخصص ولا تُلغى بسبب فقدانه.</Txt>
      <Txt muted size={type.caption}>الأصوات المخصصة محفوظة محلياً وتُضمّن في JSON. لا يدعم Expo استيرادها إلى قناة Android أثناء التشغيل بشكل موثوق؛ تخصيص صوت الخلفية متاح من إعدادات النظام.</Txt>
    </Pane>
  );
});
