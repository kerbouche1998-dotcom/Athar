import { Link } from 'react-router-dom';
import { Lightbulb, X } from 'lucide-react';
import { getT } from '../../i18n/translations';
import { useSettingsStore } from '../../store/useSettingsStore';

interface FirstUseTipProps {
  tipId: string;
  message: string;
  actionTo?: string;
  actionLabel?: string;
}

export function FirstUseTip({ tipId, message, actionTo, actionLabel }: FirstUseTipProps) {
  const language = useSettingsStore((s) => s.language);
  const dismissedTips = useSettingsStore((s) => s.dismissedTips);
  const dismissTip = useSettingsStore((s) => s.dismissTip);
  const t = getT(language);

  if (dismissedTips.includes(tipId)) {
    return null;
  }

  return (
    <div className="p-3.5 rounded-2xl accent-soft-bg border border-[var(--accent)]/25 flex items-start justify-between gap-3">
      <div className="flex items-start gap-2.5 min-w-0">
        <Lightbulb className="w-4 h-4 accent-text shrink-0 mt-0.5" />
        <div className="space-y-1.5 min-w-0">
          <p className="text-xs font-medium text-primary leading-relaxed">{message}</p>
          <div className="flex flex-wrap items-center gap-2">
            {actionTo && actionLabel && (
              <Link
                to={actionTo}
                className="text-xs font-bold accent-text underline underline-offset-2"
              >
                {actionLabel}
              </Link>
            )}
            <button
              type="button"
              onClick={() => dismissTip(tipId)}
              className="text-[11px] font-semibold text-muted hover:text-primary"
            >
              {t.guide.dismissTip}
            </button>
          </div>
        </div>
      </div>
      <button
        type="button"
        onClick={() => dismissTip(tipId)}
        aria-label={t.guide.dismissTip}
        className="min-w-[36px] min-h-[36px] -m-1 flex items-center justify-center rounded-xl text-muted hover:text-primary shrink-0"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
