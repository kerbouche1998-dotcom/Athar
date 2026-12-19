import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  CheckCircle2,
  Dumbbell,
  Moon,
  PackagePlus,
  Plus,
  Sparkles,
  Sunrise,
} from 'lucide-react';
import { getT } from '../../i18n/translations';
import { useSettingsStore } from '../../store/useSettingsStore';
import { useTaskStore } from '../../store/useTaskStore';
import { formatPrayerAnchorLabel } from '../../utils/prayerTimes';
import {
  getStarterPackTitle,
  STARTER_PACKS,
  type StarterPack,
} from '../../utils/starterPacks';

function PackIcon({ icon, className }: { icon: string; className?: string }) {
  switch (icon) {
    case 'sunrise':
      return <Sunrise className={className} />;
    case 'moon':
      return <Moon className={className} />;
    case 'book':
      return <BookOpen className={className} />;
    case 'dumbbell':
      return <Dumbbell className={className} />;
    default:
      return <Sparkles className={className} />;
  }
}

export function PacksView() {
  const language = useSettingsStore((s) => s.language);
  const flags = useSettingsStore((s) => s.featureFlags);
  const installStarterPack = useTaskStore((s) => s.installStarterPack);
  const t = getT(language);

  const [lastInstalledMsg, setLastInstalledMsg] = useState<string | null>(null);
  const [installingId, setInstallingId] = useState<string | null>(null);

  const handleInstall = async (pack: StarterPack) => {
    setInstallingId(pack.id);
    try {
      const result = await installStarterPack(pack.id, language);
      const packName = getStarterPackTitle(pack, language);
      const msg = t.packs.installedToast
        .replace('{name}', packName)
        .replace('{r}', String(result.routinesAdded))
        .replace('{t}', String(result.templatesAdded));
      setLastInstalledMsg(msg);
    } finally {
      setInstallingId(null);
    }
  };

  return (
    <div className="space-y-6 pb-8">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold text-primary flex items-center gap-2">
          <PackagePlus className="w-6 h-6 accent-text" />
          <span>{t.packs.title}</span>
        </h1>
        <p className="text-sm text-muted">{t.packs.subtitle}</p>
      </header>

      {lastInstalledMsg && (
        <div
          role="status"
          className="p-3.5 rounded-2xl bg-emerald-500/12 border border-emerald-500/30 flex flex-wrap items-center justify-between gap-3"
        >
          <span className="text-sm font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{lastInstalledMsg}</span>
          </span>
          <div className="flex items-center gap-2">
            <Link
              to="/"
              className="min-h-[36px] px-3 rounded-xl bg-surface border border-subtle text-xs font-bold text-primary flex items-center"
            >
              {t.nav.today}
            </Link>
            {flags.templates && (
              <Link
                to="/templates"
                className="min-h-[36px] px-3 rounded-xl bg-surface border border-subtle text-xs font-bold text-primary flex items-center"
              >
                {t.nav.templates}
              </Link>
            )}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {STARTER_PACKS.map((pack) => {
          const title = getStarterPackTitle(pack, language);
          const desc = language === 'ar' ? pack.descriptionAr : pack.descriptionEn;
          const routinesLabel = t.packs.routinesCount.replace(
            '{n}',
            String(pack.routines.length)
          );
          const templatesLabel = t.packs.templatesCount.replace(
            '{n}',
            String(pack.templates.length)
          );

          return (
            <article
              key={pack.id}
              className="p-4 sm:p-5 rounded-3xl bg-surface border border-subtle flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 text-white"
                      style={{ backgroundColor: pack.color }}
                    >
                      <PackIcon icon={pack.icon} className="w-5 h-5" />
                    </span>
                    <div className="min-w-0">
                      <h2 className="text-base font-bold text-primary truncate">{title}</h2>
                      <p className="text-xs text-muted mt-0.5 tabular-nums">
                        {routinesLabel} · {templatesLabel}
                      </p>
                    </div>
                  </div>
                </div>

                <p className="text-xs text-secondary leading-relaxed">{desc}</p>

                <div className="space-y-1.5 pt-1">
                  <span className="text-[11px] font-bold text-muted block">
                    {t.packs.includesLabel}
                  </span>
                  <ul className="space-y-1">
                    {pack.routines.map((r, idx) => (
                      <li
                        key={idx}
                        className="text-xs text-primary flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-elevated border border-subtle"
                      >
                        <span className="truncate font-medium">
                          {language === 'ar' ? r.titleAr : r.titleEn}
                        </span>
                        <span className="text-[11px] text-muted tabular-nums shrink-0">
                          {r.prayerAnchor
                            ? formatPrayerAnchorLabel(r.prayerAnchor, language)
                            : r.timeOfDay ?? ''}
                        </span>
                      </li>
                    ))}
                    {pack.templates.map((tpl, idx) => (
                      <li
                        key={`tpl_${idx}`}
                        className="text-xs text-secondary flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-elevated/60 border border-subtle"
                      >
                        <span className="truncate">
                          {language === 'ar' ? tpl.nameAr : tpl.nameEn}
                        </span>
                        <span className="text-[11px] text-muted shrink-0">
                          {t.nav.templates}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <button
                type="button"
                disabled={installingId === pack.id}
                onClick={() => handleInstall(pack)}
                className="w-full min-h-[44px] px-4 rounded-xl accent-bg text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-60"
              >
                <Plus className="w-4 h-4" />
                <span>{t.packs.installBtn}</span>
              </button>
            </article>
          );
        })}
      </div>
    </div>
  );
}
