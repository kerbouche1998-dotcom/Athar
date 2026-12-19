import { useMemo, useState } from 'react';
import {
  Award,
  Calendar,
  Compass,
  Edit2,
  Flag,
  Heart,
  Hourglass,
  Plane,
  Plus,
  Sparkles,
  Star,
  Target,
  Trash2,
} from 'lucide-react';
import { BottomSheet } from '../../components/ui/BottomSheet';
import { getT } from '../../i18n/translations';
import { useSettingsStore } from '../../store/useSettingsStore';
import { useTaskStore } from '../../store/useTaskStore';
import type { CountdownItem } from '../../types';
import { computeCountdownDelta, sortCountdownsForDisplay } from '../../utils/countdowns';
import {
  formatGregorianDate,
  formatHijriDate,
  getEffectiveTodayISO,
} from '../../utils/dates';

const COUNTDOWN_ICONS = [
  'hourglass',
  'calendar',
  'star',
  'target',
  'flag',
  'plane',
  'heart',
  'award',
  'sparkles',
  'compass',
] as const;

const COUNTDOWN_COLORS = [
  '#0f766e',
  '#2563eb',
  '#d97706',
  '#dc2626',
  '#7c3aed',
  '#059669',
  '#db2777',
  '#475569',
];

export function CountdownIcon({
  icon,
  className = 'w-5 h-5',
  color,
}: {
  icon: string;
  className?: string;
  color?: string;
}) {
  const style = color ? { color } : undefined;
  switch (icon) {
    case 'calendar':
      return <Calendar className={className} style={style} />;
    case 'star':
      return <Star className={className} style={style} />;
    case 'target':
      return <Target className={className} style={style} />;
    case 'flag':
      return <Flag className={className} style={style} />;
    case 'plane':
      return <Plane className={className} style={style} />;
    case 'heart':
      return <Heart className={className} style={style} />;
    case 'award':
      return <Award className={className} style={style} />;
    case 'sparkles':
      return <Sparkles className={className} style={style} />;
    case 'compass':
      return <Compass className={className} style={style} />;
    default:
      return <Hourglass className={className} style={style} />;
  }
}

export function CountdownsView() {
  const language = useSettingsStore((s) => s.language);
  const dayStartsAt = useSettingsStore((s) => s.dayStartsAt);
  const useHijri = useSettingsStore((s) => s.useHijri);
  const flags = useSettingsStore((s) => s.featureFlags);

  const countdowns = useTaskStore((s) => s.countdowns);
  const createCountdown = useTaskStore((s) => s.createCountdown);
  const updateCountdown = useTaskStore((s) => s.updateCountdown);
  const deleteCountdown = useTaskStore((s) => s.deleteCountdown);

  const t = getT(language);
  const todayISO = getEffectiveTodayISO(dayStartsAt);

  const sorted = useMemo(
    () => sortCountdownsForDisplay(countdowns, todayISO),
    [countdowns, todayISO]
  );

  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<CountdownItem | null>(null);
  const [title, setTitle] = useState('');
  const [targetDate, setTargetDate] = useState(todayISO);
  const [direction, setDirection] = useState<'countdown' | 'countup'>('countdown');
  const [icon, setIcon] = useState<string>('hourglass');
  const [color, setColor] = useState<string>(COUNTDOWN_COLORS[0]);

  const openCreate = () => {
    setEditing(null);
    setTitle('');
    setTargetDate(todayISO);
    setDirection('countdown');
    setIcon('hourglass');
    setColor(COUNTDOWN_COLORS[0]);
    setSheetOpen(true);
  };

  const openEdit = (item: CountdownItem) => {
    setEditing(item);
    setTitle(item.title);
    setTargetDate(item.targetDate);
    setDirection(item.direction);
    setIcon(item.icon);
    setColor(item.color);
    setSheetOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !targetDate) return;
    if (editing) {
      await updateCountdown(editing.id, {
        title: title.trim(),
        targetDate,
        direction,
        icon,
        color,
      });
    } else {
      await createCountdown({
        title: title.trim(),
        targetDate,
        direction,
        icon,
        color,
      });
    }
    setSheetOpen(false);
  };

  return (
    <div className="space-y-6 pb-8">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-primary flex items-center gap-2">
            <Hourglass className="w-6 h-6 accent-text" />
            <span>{t.countdowns.title}</span>
          </h1>
          <p className="text-sm text-muted mt-0.5">{t.countdowns.subtitle}</p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="min-h-[44px] px-4 rounded-xl accent-bg text-sm font-bold flex items-center gap-1.5"
        >
          <Plus className="w-4 h-4" />
          <span>{t.countdowns.addNew}</span>
        </button>
      </header>

      {sorted.length === 0 ? (
        <div className="p-8 rounded-3xl bg-surface border border-subtle text-center space-y-3">
          <Hourglass className="w-10 h-10 accent-text mx-auto opacity-80" />
          <p className="text-sm text-muted max-w-md mx-auto">{t.countdowns.empty}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {sorted.map((item) => {
            const delta = computeCountdownDelta(item, todayISO, language);
            const greg = formatGregorianDate(item.targetDate, language);
            const hijri =
              flags.hijriDates && useHijri ? formatHijriDate(item.targetDate, language) : '';

            return (
              <article
                key={item.id}
                className="p-4 rounded-3xl bg-surface border border-subtle flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <span
                    className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0"
                    style={{ backgroundColor: `${item.color}1a` }}
                  >
                    <CountdownIcon icon={item.icon} color={item.color} className="w-6 h-6" />
                  </span>

                  <div className="min-w-0 flex-1">
                    <h2 className="text-sm sm:text-base font-bold text-primary truncate">
                      {item.title}
                    </h2>
                    <p className="text-xs text-muted mt-0.5 tabular-nums truncate">
                      {hijri ? `${hijri} · ${greg}` : greg}
                    </p>
                    <div className="flex items-center gap-1 mt-2">
                      <button
                        type="button"
                        onClick={() => openEdit(item)}
                        aria-label={`${t.actions.edit} ${item.title}`}
                        className="min-w-[36px] min-h-[36px] px-2.5 rounded-lg bg-elevated border border-subtle text-xs font-semibold text-secondary hover:text-primary flex items-center gap-1"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                        <span>{t.actions.edit}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteCountdown(item.id)}
                        aria-label={`${t.actions.delete} ${item.title}`}
                        className="min-w-[36px] min-h-[36px] px-2 rounded-lg bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                <div className="text-end shrink-0 px-3 py-2 rounded-2xl bg-elevated border border-subtle min-w-[92px]">
                  <p
                    className="text-2xl font-extrabold tabular-nums leading-none"
                    style={{ color: item.color }}
                  >
                    {delta.numberText}
                  </p>
                  <p className="text-[11px] font-semibold text-secondary mt-1">
                    {delta.caption}
                  </p>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <BottomSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title={editing ? t.countdowns.editTitle : t.countdowns.addNew}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-muted">{t.countdowns.nameLabel}</span>
            <input
              type="text"
              required
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t.countdowns.namePlaceholder}
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-elevated border border-subtle text-sm text-primary"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-muted">{t.countdowns.dateLabel}</span>
              <input
                type="date"
                required
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-elevated border border-subtle text-sm text-primary tabular-nums"
              />
            </label>

            <div className="space-y-1.5">
              <span className="text-xs font-semibold text-muted block">
                {t.countdowns.modeLabel}
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setDirection('countdown')}
                  className={`min-h-[44px] px-2 rounded-xl border text-xs font-semibold ${
                    direction === 'countdown'
                      ? 'accent-soft-bg border-[var(--accent)]'
                      : 'bg-elevated border-subtle text-secondary'
                  }`}
                >
                  {t.countdowns.modeCountdown}
                </button>
                <button
                  type="button"
                  onClick={() => setDirection('countup')}
                  className={`min-h-[44px] px-2 rounded-xl border text-xs font-semibold ${
                    direction === 'countup'
                      ? 'accent-soft-bg border-[var(--accent)]'
                      : 'bg-elevated border-subtle text-secondary'
                  }`}
                >
                  {t.countdowns.modeCountup}
                </button>
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="text-xs font-semibold text-muted block">{t.countdowns.iconLabel}</span>
            <div className="flex flex-wrap gap-2">
              {COUNTDOWN_ICONS.map((ic) => (
                <button
                  key={ic}
                  type="button"
                  onClick={() => setIcon(ic)}
                  aria-label={ic}
                  className={`w-11 h-11 rounded-xl border flex items-center justify-center ${
                    icon === ic
                      ? 'accent-soft-bg border-[var(--accent)]'
                      : 'bg-elevated border-subtle text-secondary'
                  }`}
                >
                  <CountdownIcon icon={ic} color={icon === ic ? color : undefined} className="w-5 h-5" />
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="text-xs font-semibold text-muted block">{t.countdowns.colorLabel}</span>
            <div className="flex flex-wrap gap-2">
              {COUNTDOWN_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  aria-label={c}
                  className={`w-9 h-9 rounded-full border-2 ${
                    color === c ? 'scale-110 border-primary' : 'border-transparent'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setSheetOpen(false)}
              className="min-h-[44px] px-4 rounded-xl bg-elevated text-sm font-semibold text-secondary"
            >
              {t.actions.cancel}
            </button>
            <button
              type="submit"
              className="min-h-[44px] px-5 rounded-xl accent-bg text-sm font-bold"
            >
              {t.actions.save}
            </button>
          </div>
        </form>
      </BottomSheet>
    </div>
  );
}
