import { useMemo, useState } from 'react';
import { BookOpen, Moon, Search, Sparkles, Sun } from 'lucide-react';
import { getT } from '../../i18n/translations';
import { useSettingsStore } from '../../store/useSettingsStore';
import { useTaskStore } from '../../store/useTaskStore';
import type { MoodEmoji } from '../../types';
import { formatDisplayDate } from '../../utils/dates';

const MOOD_EMOJIS: MoodEmoji[] = ['😄', '🙂', '😐', '😔', '😫'];

export function JournalView() {
  const dailyLogs = useTaskStore((s) => s.dailyLogs);
  const setEveningReviewOpen = useTaskStore((s) => s.setEveningReviewOpen);

  const language = useSettingsStore((s) => s.language);
  const useHijri = useSettingsStore((s) => s.useHijri);
  const t = getT(language);

  const [query, setQuery] = useState('');
  const [moodFilter, setMoodFilter] = useState<MoodEmoji | 'all'>('all');

  const filteredLogs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...dailyLogs]
      .filter((log) => {
        if (moodFilter !== 'all' && log.mood !== moodFilter) return false;
        if (!q) return true;
        return (
          log.note.toLowerCase().includes(q) ||
          log.dateISO.toLowerCase().includes(q) ||
          formatDisplayDate(log.dateISO, language, useHijri).toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.dateISO.localeCompare(a.dateISO));
  }, [dailyLogs, query, moodFilter, language, useHijri]);

  return (
    <div className="space-y-5 pb-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-primary flex items-center gap-2">
            <BookOpen className="w-6 h-6 accent-text" />
            <span>{t.nav.journal}</span>
          </h1>
          <p className="text-sm text-secondary">{t.views.journalSubtitle}</p>
        </div>

        <button
          type="button"
          onClick={() => setEveningReviewOpen(true)}
          className="min-h-[44px] px-4 rounded-2xl accent-bg text-xs font-bold flex items-center gap-2"
        >
          <Moon className="w-4 h-4" />
          <span>{t.planning.eveningBannerTitle}</span>
        </button>
      </header>

      {/* Search + Mood Filters */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-muted absolute top-1/2 -translate-y-1/2 start-3.5" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.planning.journalSearchPlaceholder}
            aria-label={t.planning.journalSearchPlaceholder}
            className="w-full min-h-[46px] ps-10 pe-4 rounded-2xl bg-surface border border-subtle text-sm text-primary"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setMoodFilter('all')}
            className={`min-h-[38px] px-3 rounded-xl text-xs font-bold border ${
              moodFilter === 'all'
                ? 'accent-soft-bg border-[var(--accent)]'
                : 'bg-surface border-subtle text-secondary'
            }`}
          >
            {language === 'ar' ? 'الكل' : 'All'}
          </button>
          {MOOD_EMOJIS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => setMoodFilter(moodFilter === emoji ? 'all' : emoji)}
              aria-label={`Filter mood ${emoji}`}
              className={`min-w-[42px] min-h-[38px] px-2.5 rounded-xl text-base border flex items-center justify-center ${
                moodFilter === emoji
                  ? 'accent-soft-bg border-[var(--accent)]'
                  : 'bg-surface border-subtle'
              }`}
            >
              {emoji}
            </button>
          ))}
        </div>
      </div>

      {/* Journal Entries */}
      {filteredLogs.length === 0 ? (
        <div className="p-8 rounded-3xl bg-surface border border-subtle text-center space-y-2">
          <Sparkles className="w-8 h-8 accent-text mx-auto opacity-80" />
          <p className="text-sm text-secondary">{t.planning.journalEmpty}</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredLogs.map((log) => (
            <article
              key={log.dateISO}
              className="p-4 rounded-3xl bg-surface border border-subtle space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-sm font-bold text-primary">
                    {formatDisplayDate(log.dateISO, language, useHijri)}
                  </span>
                  <span className="text-xs text-muted tabular-nums">({log.dateISO})</span>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {log.morningPlanCompletedAt && (
                    <span
                      title={t.planning.morningBannerTitle}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-300 text-[10px] font-bold"
                    >
                      <Sun className="w-3 h-3" />
                    </span>
                  )}
                  {log.eveningReviewCompletedAt && (
                    <span
                      title={t.planning.eveningBannerTitle}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-300 text-[10px] font-bold"
                    >
                      <Moon className="w-3 h-3" />
                    </span>
                  )}
                  {log.mood && (
                    <span className="text-xl leading-none" aria-label={`Mood ${log.mood}`}>
                      {log.mood}
                    </span>
                  )}
                </div>
              </div>

              {log.note.trim() ? (
                <p className="text-sm text-primary whitespace-pre-wrap leading-relaxed">
                  {log.note}
                </p>
              ) : (
                <p className="text-xs text-muted italic">{t.planning.noNoteWritten}</p>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
