import {
  BookOpen,
  CalendarClock,
  Compass,
  Filter,
  LayoutTemplate,
  Repeat,
  RotateCcw,
  ShieldCheck,
  Sunrise,
  Timer,
  Trash2,
} from 'lucide-react';
import { getT } from '../../i18n/translations';
import { useNativeUiStore } from '../../store/useNativeUiStore';
import { useSettingsStore } from '../../store/useSettingsStore';

function GuideCardIcon({ id, className }: { id: string; className?: string }) {
  switch (id) {
    case 'routines':
      return <Repeat className={className} />;
    case 'planning':
      return <Sunrise className={className} />;
    case 'timeBlocking':
      return <CalendarClock className={className} />;
    case 'filters':
      return <Filter className={className} />;
    case 'customFields':
      return <LayoutTemplate className={className} />;
    case 'prayerAnchors':
      return <Compass className={className} />;
    case 'focusMode':
      return <Timer className={className} />;
    case 'trashSnapshots':
      return <Trash2 className={className} />;
    default:
      return <ShieldCheck className={className} />;
  }
}

export function GuideView() {
  const language = useSettingsStore((s) => s.language);
  const dismissedTips = useSettingsStore((s) => s.dismissedTips);
  const resetDismissedTips = useSettingsStore((s) => s.resetDismissedTips);
  const showSystemToast = useNativeUiStore((s) => s.showSystemToast);
  const t = getT(language);

  return (
    <div className="space-y-5 pb-8">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-primary flex items-center gap-2">
            <BookOpen className="w-6 h-6 accent-text" />
            <span>{t.guide.title}</span>
          </h1>
          <p className="text-sm text-muted mt-0.5">{t.guide.subtitle}</p>
        </div>

        {dismissedTips.length > 0 && (
          <button
            type="button"
            onClick={() => {
              resetDismissedTips();
              showSystemToast(t.guide.tipsResetToast);
            }}
            className="min-h-[42px] px-3.5 rounded-xl bg-elevated border border-subtle text-xs font-semibold text-primary flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{t.guide.resetTips}</span>
          </button>
        )}
      </header>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        {t.guide.cards.map((card) => (
          <article
            key={card.id}
            className="p-4 rounded-2xl bg-surface border border-subtle space-y-2"
          >
            <div className="flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-xl accent-soft-bg flex items-center justify-center shrink-0">
                <GuideCardIcon id={card.id} className="w-4 h-4 accent-text" />
              </span>
              <h2 className="text-sm font-bold text-primary">{card.title}</h2>
            </div>
            <p className="text-xs text-secondary leading-relaxed">{card.body}</p>
          </article>
        ))}
      </div>
    </div>
  );
}
