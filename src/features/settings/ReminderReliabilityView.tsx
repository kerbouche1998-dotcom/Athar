import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BatteryCharging,
  Bell,
  BellRing,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  ShieldAlert,
  Smartphone,
} from 'lucide-react';
import { getT } from '../../i18n/translations';
import { notificationService } from '../../services/notificationService';
import { useNativeUiStore } from '../../store/useNativeUiStore';
import { useSettingsStore } from '../../store/useSettingsStore';
import { isNative } from '../../utils/platform';

interface OemGuide {
  id: string;
  brand: string;
  osLabel: string;
  stepsAr: string[];
  stepsEn: string[];
}

const OEM_GUIDES: OemGuide[] = [
  {
    id: 'xiaomi',
    brand: 'Xiaomi / Redmi / Poco',
    osLabel: 'MIUI / HyperOS',
    stepsAr: [
      'افتح الإعدادات ← التطبيقات ← إدارة التطبيقات ← أثر.',
      'الإشعارات: فعّل "إظهار الإشعارات" واسمح بالتنبيهات العائمة وشاشة القفل.',
      'موفر البطارية (Battery saver): اختر "بلا قيود" (No restrictions).',
      'فعّل "التشغيل التلقائي" (Autostart) ثم افتح شاشة التطبيقات الأخيرة واضغط مطولاً على أثر ← أيقونة القفل.',
    ],
    stepsEn: [
      'Open Settings → Apps → Manage apps → Athar.',
      'Notifications: enable "Show notifications", floating notifications, and lock screen.',
      'Battery saver: set to "No restrictions".',
      'Enable "Autostart", then open Recent Apps, long-press Athar, and tap the Lock icon.',
    ],
  },
  {
    id: 'huawei',
    brand: 'Huawei / Honor',
    osLabel: 'EMUI / HarmonyOS',
    stepsAr: [
      'افتح الإعدادات ← التطبيقات ← التطبيقات ← أثر.',
      'الإشعارات: فعّل "السماح بالإشعارات" واجعلها على وضع العرض الفوري.',
      'البطارية ← تشغيل التطبيقات (App launch): أطفئ "الإدارة تلقائياً" وفعّل التشغيل التلقائي والتشغيل في الخلفية يدوياً.',
      'تأكد أيضاً من عدم تفعيل "توفير الطاقة الفائق" ليلاً.',
    ],
    stepsEn: [
      'Open Settings → Apps → Apps → Athar.',
      'Notifications: enable "Allow notifications" and lock screen banners.',
      'Battery → App launch: turn OFF "Manage automatically" and enable Auto-launch, Secondary launch & Run in background.',
      'Keep Athar excluded from Ultra Power Saving mode.',
    ],
  },
  {
    id: 'oppo',
    brand: 'Oppo / Realme / OnePlus',
    osLabel: 'ColorOS / Realme UI',
    stepsAr: [
      'افتح معلومات التطبيق (App info) لتطبيق أثر.',
      'الإشعارات: فعّل "السماح بالإشعارات" وقنوات التذكير.',
      'استخدام البطارية (Battery usage): فعّل "السماح بالنشاط في الخلفية" و"السماح بالتشغيل التلقائي" (Allow auto-launch).',
      'من شاشة التطبيقات الأخيرة، اضغط قائمة النقاط الثلاث بجانب أثر واختر "قفل" (Lock).',
    ],
    stepsEn: [
      'Open App Info for Athar.',
      'Notifications: enable "Allow notifications" and Reminders/Prayer channels.',
      'Battery usage: enable "Allow background activity" and "Allow auto-launch".',
      'In Recent Apps, tap the menu above Athar and choose "Lock".',
    ],
  },
  {
    id: 'vivo',
    brand: 'Vivo / iQOO',
    osLabel: 'Funtouch OS',
    stepsAr: [
      'افتح الإعدادات ← التطبيقات ← عرض جميع التطبيقات ← أثر.',
      'الإشعارات: اسمح بجميع الإشعارات والتنبيهات على شاشة القفل.',
      'البطارية ← استهلاك الطاقة في الخلفية: اختر "استهلاك طاقة عالٍ في الخلفية" أو "غير مقيد" (Unrestricted).',
      'افتح مدير الجهاز (iManager) ← إدارة التطبيقات ← الأذونات ← التشغيل التلقائي وفعّل أثر.',
    ],
    stepsEn: [
      'Open Settings → Apps → See all apps → Athar.',
      'Notifications: allow all notifications and lock screen banners.',
      'Battery → Background power consumption: choose "High background power usage" or "Unrestricted".',
      'Open iManager → App manager → Permissions → Autostart and enable Athar.',
    ],
  },
  {
    id: 'samsung',
    brand: 'Samsung',
    osLabel: 'One UI',
    stepsAr: [
      'افتح الضبط ← التطبيقات ← أثر ← الإشعارات: فعّل "السماح بالإشعارات".',
      'في أندرويد ١٢ فأحدث: الضبط ← التطبيقات ← أثر ← التنبيهات والتذكيرات ← السماح.',
      'البطارية: اختر "غير مقيّد" (Unrestricted).',
      'الضبط ← العناية بالجهاز ← البطارية ← حدود استخدام الخلفية ← "تطبيقات لا توضع في السكون مطلقاً" ← أضف أثر.',
    ],
    stepsEn: [
      'Open Settings → Apps → Athar → Notifications: turn ON "Allow notifications".',
      'On Android 12+: Settings → Apps → Athar → Alarms & reminders → Allow.',
      'Battery: select "Unrestricted".',
      'Settings → Device care → Battery → Background usage limits → "Never auto sleeping apps" → Add Athar.',
    ],
  },
];

export function ReminderReliabilityView() {
  const navigate = useNavigate();
  const language = useSettingsStore((s) => s.language);
  const permissionStatus = useNativeUiStore((s) => s.permissionStatus);
  const exactAlarmStatus = useNativeUiStore((s) => s.exactAlarmStatus);
  const t = getT(language);

  const [expandedOem, setExpandedOem] = useState<string>('xiaomi');
  const [countdownSec, setCountdownSec] = useState<number>(0);
  const [testNotice, setTestNotice] = useState<string | null>(null);

  useEffect(() => {
    void notificationService.refreshPermissionStatuses();
  }, []);

  useEffect(() => {
    if (countdownSec <= 0) return;
    const id = window.setInterval(() => {
      setCountdownSec((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [countdownSec]);

  const handleSchedule10sTest = async () => {
    setTestNotice(null);
    const ok = await notificationService.scheduleDelayedTestNotification(10, language);
    await notificationService.refreshPermissionStatuses();
    if (ok) {
      setCountdownSec(10);
      setTestNotice(t.reliability.test10sScheduled);
    } else {
      setTestNotice(t.reminders.deniedBannerBody);
    }
  };

  return (
    <div className="space-y-5 pb-10">
      {/* Header */}
      <header className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => navigate(-1)}
          aria-label={t.actions.back}
          className="min-w-[44px] min-h-[44px] rounded-xl bg-surface border border-subtle flex items-center justify-center text-primary shrink-0"
        >
          {language === 'ar' ? (
            <ArrowRight className="w-5 h-5" />
          ) : (
            <ArrowLeft className="w-5 h-5" />
          )}
        </button>
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-bold text-primary flex items-center gap-2">
            <BellRing className="w-5 h-5 accent-text shrink-0" />
            <span className="truncate">{t.reliability.title}</span>
          </h1>
          <p className="text-xs text-muted mt-0.5 leading-relaxed">{t.reliability.subtitle}</p>
        </div>
      </header>

      {/* Permission & Exact Alarm Live Status */}
      <section className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="p-4 rounded-2xl bg-surface border border-subtle space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-muted flex items-center gap-1.5">
              <Bell className="w-4 h-4 accent-text" />
              <span>{t.reliability.notifPermLabel}</span>
            </span>
            {permissionStatus === 'granted' ? (
              <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                <CheckCircle2 className="w-4 h-4" />
                <span>{t.reminders.permissionGranted}</span>
              </span>
            ) : (
              <span className="text-xs font-bold text-amber-600 dark:text-amber-400">
                {permissionStatus === 'denied'
                  ? t.reminders.permissionDenied
                  : t.reminders.permissionDefault}
              </span>
            )}
          </div>

          {permissionStatus === 'denied' && (
            <p className="text-xs text-rose-600 dark:text-rose-400 leading-relaxed">
              {t.reminders.deniedBannerBody}
            </p>
          )}

          {permissionStatus !== 'granted' && permissionStatus !== 'denied' && (
            <button
              type="button"
              onClick={() => void notificationService.requestPermission()}
              className="w-full min-h-[42px] px-3 rounded-xl accent-soft-bg text-xs font-bold"
            >
              {t.reliability.requestPermBtn}
            </button>
          )}
        </div>

        <div className="p-4 rounded-2xl bg-surface border border-subtle space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-muted flex items-center gap-1.5">
              <Clock className="w-4 h-4 accent-text" />
              <span>{t.reliability.exactAlarmLabel}</span>
            </span>
            {exactAlarmStatus === 'granted' ? (
              <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                <CheckCircle2 className="w-4 h-4" />
                <span>{t.reminders.exactAlarmGranted}</span>
              </span>
            ) : (
              <span className="text-xs font-bold text-amber-600 dark:text-amber-400">
                {t.reminders.exactAlarmBannerTitle}
              </span>
            )}
          </div>

          {exactAlarmStatus !== 'granted' && (
            <>
              <p className="text-xs text-muted leading-relaxed">
                {t.reminders.exactAlarmBannerBody}
              </p>
              <button
                type="button"
                onClick={() => void notificationService.openExactAlarmSettings()}
                className="w-full min-h-[42px] px-3 rounded-xl accent-bg text-xs font-bold"
              >
                {t.reminders.exactAlarmAction}
              </button>
            </>
          )}

          {exactAlarmStatus === 'granted' && !isNative && (
            <p className="text-[11px] text-muted leading-relaxed">
              {language === 'ar'
                ? 'سيُفحص هذا الإذن تلقائياً عند تشغيل التطبيق على أندرويد ١٢ فأحدث.'
                : 'Checked automatically when running as an Android 12+ app.'}
            </p>
          )}
        </div>
      </section>

      {/* 10-Second Delayed Test Card */}
      <section className="p-4 sm:p-5 rounded-3xl bg-surface border border-subtle space-y-3">
        <div className="flex items-start gap-3">
          <span className="w-10 h-10 rounded-2xl accent-soft-bg flex items-center justify-center shrink-0">
            <BellRing className="w-5 h-5 accent-text" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-sm sm:text-base font-bold text-primary">
              {t.reliability.test10sTitle}
            </h2>
            <p className="text-xs text-muted mt-0.5 leading-relaxed">
              {t.reliability.test10sSubtitle}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleSchedule10sTest}
          className="w-full min-h-[48px] px-4 rounded-2xl accent-bg text-sm font-bold flex items-center justify-center gap-2 shadow-sm active:scale-[0.99] transition-transform"
        >
          <BellRing className="w-4 h-4 shrink-0" />
          <span>
            {countdownSec > 0
              ? t.reliability.test10sCounting.replace('{s}', String(countdownSec))
              : t.reliability.test10sBtn}
          </span>
        </button>

        {testNotice && (
          <div className="p-3 rounded-2xl bg-elevated border border-subtle text-xs font-semibold text-primary">
            {testNotice}
          </div>
        )}
      </section>

      {/* Universal 4-step checklist */}
      <section className="p-4 sm:p-5 rounded-3xl bg-surface border border-subtle space-y-3">
        <h2 className="text-sm sm:text-base font-bold text-primary flex items-center gap-2">
          <BatteryCharging className="w-4 h-4 accent-text" />
          <span>{t.reliability.checklistTitle}</span>
        </h2>
        <div className="space-y-2 text-xs sm:text-sm text-secondary leading-relaxed">
          <div className="p-3 rounded-2xl bg-elevated border border-subtle">{t.reliability.step1}</div>
          <div className="p-3 rounded-2xl bg-elevated border border-subtle">{t.reliability.step2}</div>
          <div className="p-3 rounded-2xl bg-elevated border border-subtle">{t.reliability.step3}</div>
          <div className="p-3 rounded-2xl bg-elevated border border-subtle">{t.reliability.step4}</div>
        </div>
      </section>

      {/* OEM Specific Accordion Guides */}
      <section className="space-y-2.5">
        <h2 className="text-sm sm:text-base font-bold text-primary flex items-center gap-2 px-1">
          <Smartphone className="w-4 h-4 accent-text" />
          <span>{t.reliability.oemTitle}</span>
        </h2>

        {OEM_GUIDES.map((guide) => {
          const isOpen = expandedOem === guide.id;
          const steps = language === 'ar' ? guide.stepsAr : guide.stepsEn;
          return (
            <div
              key={guide.id}
              className="rounded-2xl bg-surface border border-subtle overflow-hidden"
            >
              <button
                type="button"
                onClick={() => setExpandedOem(isOpen ? '' : guide.id)}
                aria-expanded={isOpen}
                className="w-full min-h-[54px] px-4 py-3 flex items-center justify-between gap-3 text-start hover:bg-elevated/50 transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold text-primary">{guide.brand}</p>
                  <p className="text-[11px] text-muted">{guide.osLabel}</p>
                </div>
                {isOpen ? (
                  <ChevronUp className="w-4 h-4 text-muted shrink-0" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-muted shrink-0" />
                )}
              </button>

              {isOpen && (
                <div className="px-4 pb-4 pt-1 border-t border-subtle space-y-2">
                  {steps.map((step, idx) => (
                    <div
                      key={idx}
                      className="flex items-start gap-2.5 text-xs sm:text-sm text-secondary leading-relaxed pt-1.5"
                    >
                      <span className="w-5 h-5 rounded-full accent-soft-bg text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                        {idx + 1}
                      </span>
                      <span>{step}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </section>

      {/* Reassuring hint */}
      <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/25 flex items-start gap-2.5 text-amber-800 dark:text-amber-200">
        {permissionStatus === 'denied' ? (
          <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
        ) : (
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
        )}
        <p className="text-xs leading-relaxed">
          {language === 'ar'
            ? 'يعيد أثر جدولة التذكيرات تلقائياً في كل مرة تفتح فيها التطبيق لضمان عدم ضياع أي موعد.'
            : 'Athar automatically refreshes your upcoming reminders every time you open or resume the app.'}
        </p>
      </div>
    </div>
  );
}
