import { BellRing, CheckCircle2, Clock, ShieldCheck } from 'lucide-react';
import { getT } from '../../i18n/translations';
import { notificationService } from '../../services/notificationService';
import { useNativeUiStore } from '../../store/useNativeUiStore';
import { useSettingsStore } from '../../store/useSettingsStore';
import { BottomSheet } from './BottomSheet';

export function NotificationPermissionSheet() {
  const open = useNativeUiStore((s) => s.rationaleOpen);
  const resolveRationale = useNativeUiStore((s) => s.resolveRationale);
  const language = useSettingsStore((s) => s.language);
  const t = getT(language);

  return (
    <BottomSheet
      open={open}
      onClose={() => resolveRationale(false)}
      title={t.reminders.rationaleTitle}
    >
      <div className="space-y-4 pb-2">
        <div className="p-4 rounded-2xl accent-soft-bg flex items-center gap-3">
          <span className="w-11 h-11 rounded-2xl accent-bg flex items-center justify-center shrink-0">
            <BellRing className="w-5 h-5" />
          </span>
          <p className="text-sm font-semibold text-primary leading-relaxed">
            {t.reminders.rationaleSubtitle}
          </p>
        </div>

        <div className="space-y-2.5">
          <div className="p-3 rounded-2xl bg-elevated border border-subtle flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 accent-text shrink-0 mt-0.5" />
            <p className="text-xs text-secondary leading-relaxed">
              {t.reminders.rationalePoint1}
            </p>
          </div>
          <div className="p-3 rounded-2xl bg-elevated border border-subtle flex items-start gap-2.5">
            <Clock className="w-4 h-4 accent-text shrink-0 mt-0.5" />
            <p className="text-xs text-secondary leading-relaxed">
              {t.reminders.rationalePoint2}
            </p>
          </div>
          <div className="p-3 rounded-2xl bg-elevated border border-subtle flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 accent-text shrink-0 mt-0.5" />
            <p className="text-xs text-secondary leading-relaxed">
              {t.reminders.rationalePoint3}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
          <button
            type="button"
            onClick={() => resolveRationale(false)}
            className="min-h-[46px] px-4 rounded-xl bg-elevated border border-subtle text-sm font-semibold text-secondary"
          >
            {t.reminders.rationaleLater}
          </button>
          <button
            type="button"
            onClick={() => {
              resolveRationale(true);
              void notificationService.refreshPermissionStatuses();
            }}
            className="min-h-[46px] px-4 rounded-xl accent-bg text-sm font-bold flex items-center justify-center gap-2"
          >
            <BellRing className="w-4 h-4" />
            <span>{t.reminders.rationaleAllow}</span>
          </button>
        </div>
      </div>
    </BottomSheet>
  );
}
