import { useMemo, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  ClipboardCopy,
  DatabaseZap,
  ShieldCheck,
  Trash2,
  Wrench,
} from 'lucide-react';
import { BottomSheet } from '../../components/ui/BottomSheet';
import { ATHAR_SCHEMA_VERSION, db } from '../../db/database';
import { createLocalSnapshot, listSnapshotsMeta } from '../../db/snapshotsDb';
import { getT } from '../../i18n/translations';
import { useErrorLogStore } from '../../store/useErrorLogStore';
import { useNativeUiStore } from '../../store/useNativeUiStore';
import { useSettingsStore } from '../../store/useSettingsStore';
import { useTaskStore } from '../../store/useTaskStore';
import { formatDiagnosticsReport } from '../../utils/diagnostics';
import { getEffectiveTodayISO } from '../../utils/dates';
import {
  applyIntegrityRepair,
  checkDataIntegrity,
  type IntegrityReport,
} from '../../utils/integrity';

export function DiagnosticsSection() {
  const settings = useSettingsStore();
  const tasks = useTaskStore((s) => s.tasks);
  const projects = useTaskStore((s) => s.projects);
  const sections = useTaskStore((s) => s.sections);
  const labels = useTaskStore((s) => s.labels);
  const routines = useTaskStore((s) => s.routines);
  const routineCompletions = useTaskStore((s) => s.routineCompletions);
  const dailyLogs = useTaskStore((s) => s.dailyLogs);
  const customFields = useTaskStore((s) => s.customFields);
  const savedFilters = useTaskStore((s) => s.savedFilters);
  const countdowns = useTaskStore((s) => s.countdowns);
  const trash = useTaskStore((s) => s.trash);
  const hydrate = useTaskStore((s) => s.hydrate);
  const generateTestTasks = useTaskStore((s) => s.generateTestTasks);
  const deleteTestTasks = useTaskStore((s) => s.deleteTestTasks);

  const errorEntries = useErrorLogStore((s) => s.entries);
  const clearErrors = useErrorLogStore((s) => s.clearErrors);
  const showSystemToast = useNativeUiStore((s) => s.showSystemToast);

  const t = getT(settings.language);

  const [integrityReport, setIntegrityReport] = useState<IntegrityReport | null>(null);
  const [confirmRepairOpen, setConfirmRepairOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const testTaskCount = useMemo(
    () => tasks.filter((tk) => tk.isTestData).length,
    [tasks]
  );

  const handleCopyReport = async () => {
    let snapshotCount = 0;
    try {
      snapshotCount = (await listSnapshotsMeta()).length;
    } catch {
      snapshotCount = 0;
    }
    const text = formatDiagnosticsReport(errorEntries, {
      appVersion: '1.0.0',
      schemaVersion: ATHAR_SCHEMA_VERSION,
      language: settings.language,
      taskCount: tasks.length,
      projectCount: projects.length,
      routineCount: routines.length,
      trashCount: trash.length,
      snapshotCount,
    });
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        showSystemToast(t.diagnostics.copied);
        return;
      }
    } catch {
      // Fallback below
    }
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      showSystemToast(t.diagnostics.copied);
    } catch {
      // Ignore copy failure
    }
  };

  const handleCheckIntegrity = () => {
    const report = checkDataIntegrity(
      {
        tasks,
        projects,
        sections,
        labels,
        routines,
        routineCompletions,
        dailyLogs,
        customFields,
        savedFilters,
        countdowns,
      },
      {
        todaySections: settings.todaySections,
        newTaskDefaults: settings.newTaskDefaults,
      }
    );
    setIntegrityReport(report);
  };

  const handleApplyRepair = async () => {
    setBusy(true);
    try {
      await createLocalSnapshot('manual', 'pre-repair');
      const fallbackDate = getEffectiveTodayISO(settings.dayStartsAt);
      const result = applyIntegrityRepair(
        {
          tasks,
          projects,
          sections,
          labels,
          routines,
          routineCompletions,
          dailyLogs,
          customFields,
          savedFilters,
          countdowns,
        },
        {
          todaySections: settings.todaySections,
          newTaskDefaults: settings.newTaskDefaults,
        },
        fallbackDate
      );

      await db.transaction(
        'rw',
        [
          db.tasks,
          db.projects,
          db.sections,
          db.labels,
          db.routines,
          db.routineCompletions,
          db.dailyLogs,
          db.customFields,
          db.savedFilters,
          db.countdowns,
        ],
        async () => {
          await db.tasks.clear();
          await db.projects.clear();
          await db.sections.clear();
          await db.labels.clear();
          await db.routines.clear();
          await db.routineCompletions.clear();
          await db.dailyLogs.clear();
          await db.customFields.clear();
          await db.savedFilters.clear();
          await db.countdowns.clear();

          if (result.dataset.tasks.length) await db.tasks.bulkPut(result.dataset.tasks);
          if (result.dataset.projects.length) await db.projects.bulkPut(result.dataset.projects);
          if (result.dataset.sections.length) await db.sections.bulkPut(result.dataset.sections);
          if (result.dataset.labels.length) await db.labels.bulkPut(result.dataset.labels);
          if (result.dataset.routines.length) await db.routines.bulkPut(result.dataset.routines);
          if (result.dataset.routineCompletions.length)
            await db.routineCompletions.bulkPut(result.dataset.routineCompletions);
          if (result.dataset.dailyLogs.length) await db.dailyLogs.bulkPut(result.dataset.dailyLogs);
          if (result.dataset.customFields.length)
            await db.customFields.bulkPut(result.dataset.customFields);
          if (result.dataset.savedFilters.length)
            await db.savedFilters.bulkPut(result.dataset.savedFilters);
          if (result.dataset.countdowns.length)
            await db.countdowns.bulkPut(result.dataset.countdowns);
        }
      );

      const currentExportable = {
        language: settings.language,
        theme: settings.theme,
        accentColor: settings.accentColor,
        fontSize: settings.fontSize,
        density: settings.density,
        weekStartDay: settings.weekStartDay,
        dayStartsAt: settings.dayStartsAt,
        useHijri: settings.useHijri,
        onboardingCompleted: settings.onboardingCompleted,
        hapticsEnabled: settings.hapticsEnabled,
        pomodoro: settings.pomodoro,
        dailyGoal: settings.dailyGoal,
        planning: settings.planning,
        featureFlags: settings.featureFlags,
        bottomTabs: settings.bottomTabs,
        todaySections: result.todaySections,
        personalMottoText: settings.personalMottoText,
        swipeActions: settings.swipeActions,
        newTaskDefaults: result.newTaskDefaults,
        priorityStyles: settings.priorityStyles,
        prayer: settings.prayer,
        backupSafety: settings.backupSafety,
        trashRetentionDays: settings.trashRetentionDays,
        accessibility: settings.accessibility,
        dismissedTips: settings.dismissedTips,
      };
      settings.replaceSettings(currentExportable);

      await hydrate();
      setConfirmRepairOpen(false);
      setIntegrityReport(
        checkDataIntegrity(result.dataset, {
          todaySections: result.todaySections,
          newTaskDefaults: result.newTaskDefaults,
        })
      );
      showSystemToast(
        t.diagnostics.repairedToast.replace('{n}', String(result.repairedCount))
      );
    } finally {
      setBusy(false);
    }
  };

  const handleGenerate5k = async () => {
    setBusy(true);
    try {
      const added = await generateTestTasks(5000);
      showSystemToast(t.diagnostics.generatedToast.replace('{n}', String(added)));
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteTest = async () => {
    setBusy(true);
    try {
      const removed = await deleteTestTasks();
      showSystemToast(t.diagnostics.deletedToast.replace('{n}', String(removed)));
    } finally {
      setBusy(false);
    }
  };

  const formatTime = (iso: string) =>
    new Intl.DateTimeFormat(settings.language === 'ar' ? 'ar-EG' : 'en-US', {
      dateStyle: 'short',
      timeStyle: 'short',
    }).format(new Date(iso));

  return (
    <section
      id="diagnostics-settings"
      className="p-4 sm:p-5 rounded-3xl bg-surface border border-subtle space-y-5"
    >
      <div className="space-y-0.5">
        <h2 className="text-base font-bold text-primary flex items-center gap-2">
          <Activity className="w-4 h-4 accent-text" />
          <span>{t.diagnostics.title}</span>
        </h2>
        <p className="text-xs text-muted leading-relaxed">{t.diagnostics.subtitle}</p>
      </div>

      {/* 1. Data integrity check */}
      <div className="p-3.5 rounded-2xl bg-elevated border border-subtle space-y-3">
        <div className="space-y-0.5">
          <h3 className="text-sm font-bold text-primary flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 accent-text" />
            <span>{t.diagnostics.integrityTitle}</span>
          </h3>
          <p className="text-xs text-muted leading-relaxed">{t.diagnostics.integrityHint}</p>
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={handleCheckIntegrity}
          className="min-h-[42px] px-4 rounded-xl bg-surface border border-subtle text-xs font-bold text-primary hover:border-[var(--accent)] flex items-center gap-1.5"
        >
          <Wrench className="w-3.5 h-3.5 accent-text" />
          <span>{t.diagnostics.checkButton}</span>
        </button>

        {integrityReport && (
          <div className="p-3 rounded-xl bg-surface border border-subtle space-y-2.5">
            {integrityReport.totalIssues === 0 ? (
              <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{t.diagnostics.noIssues}</span>
              </p>
            ) : (
              <>
                <p className="text-xs font-bold text-amber-700 dark:text-amber-300 tabular-nums">
                  {t.diagnostics.issuesFound.replace(
                    '{n}',
                    String(integrityReport.totalIssues)
                  )}
                </p>
                <ul className="space-y-1.5">
                  {integrityReport.issues.map((issue) => (
                    <li
                      key={issue.id}
                      className="text-xs text-secondary flex items-start justify-between gap-2 border-b border-subtle pb-1.5 last:border-0 last:pb-0"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-primary">
                          {settings.language === 'ar' ? issue.labelAr : issue.labelEn}
                        </p>
                        {issue.details.length > 0 && (
                          <p className="text-[11px] text-muted truncate">
                            {issue.details.join(' · ')}
                          </p>
                        )}
                      </div>
                      <span className="font-bold tabular-nums text-amber-700 dark:text-amber-300 shrink-0">
                        {issue.count}
                      </span>
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setConfirmRepairOpen(true)}
                  className="min-h-[40px] px-4 rounded-xl accent-bg text-xs font-bold flex items-center gap-1.5"
                >
                  <Wrench className="w-3.5 h-3.5" />
                  <span>{t.diagnostics.repairButton}</span>
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {/* 2. Local error log */}
      <div className="p-3.5 rounded-2xl bg-elevated border border-subtle space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-primary">
            {t.diagnostics.errorLogTitle}{' '}
            <span className="text-xs font-normal text-muted tabular-nums">
              ({errorEntries.length})
            </span>
          </h3>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleCopyReport}
              className="min-h-[36px] px-3 rounded-xl bg-surface border border-subtle text-xs font-bold text-primary flex items-center gap-1.5"
            >
              <ClipboardCopy className="w-3.5 h-3.5" />
              <span>{t.diagnostics.copyReport}</span>
            </button>
            {errorEntries.length > 0 && (
              <button
                type="button"
                onClick={clearErrors}
                className="min-h-[36px] px-3 rounded-xl bg-surface border border-subtle text-xs font-semibold text-muted hover:text-rose-600"
              >
                {t.diagnostics.clearLog}
              </button>
            )}
          </div>
        </div>

        {errorEntries.length === 0 ? (
          <p className="text-xs text-muted">{t.diagnostics.noErrors}</p>
        ) : (
          <div className="space-y-1.5 max-h-56 overflow-y-auto pe-1">
            {errorEntries.map((err) => (
              <div
                key={err.id}
                className="p-2.5 rounded-xl bg-surface border border-subtle text-xs space-y-0.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-muted tabular-nums">
                  <span>{formatTime(err.timestamp)}</span>
                  <span className="font-mono">{err.screen}</span>
                </div>
                <p className="text-primary font-medium break-words">{err.message}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 3. Performance stress test */}
      <div className="p-3.5 rounded-2xl bg-elevated border border-subtle space-y-3">
        <div className="space-y-0.5">
          <h3 className="text-sm font-bold text-primary flex items-center gap-1.5">
            <DatabaseZap className="w-4 h-4 accent-text" />
            <span>{t.diagnostics.perfTitle}</span>
          </h3>
          <p className="text-xs text-muted leading-relaxed">{t.diagnostics.perfHint}</p>
        </div>

        {testTaskCount > 0 && (
          <p className="text-xs font-bold accent-text tabular-nums">
            {t.diagnostics.testCount.replace('{n}', String(testTaskCount))}
          </p>
        )}

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={handleGenerate5k}
            className="min-h-[42px] px-3.5 rounded-xl bg-surface border border-subtle text-xs font-bold text-primary hover:border-[var(--accent)] disabled:opacity-50"
          >
            {t.diagnostics.generate5k}
          </button>
          {testTaskCount > 0 && (
            <button
              type="button"
              disabled={busy}
              onClick={handleDeleteTest}
              className="min-h-[42px] px-3.5 rounded-xl bg-rose-500/12 text-rose-600 dark:text-rose-400 text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{t.diagnostics.deleteTest}</span>
            </button>
          )}
        </div>
      </div>

      <BottomSheet
        open={confirmRepairOpen}
        onClose={() => setConfirmRepairOpen(false)}
        title={t.diagnostics.confirmRepairTitle}
      >
        <div className="space-y-4">
          <p className="text-sm text-secondary leading-relaxed">
            {t.diagnostics.confirmRepairBody.replace(
              '{n}',
              String(integrityReport?.totalIssues ?? 0)
            )}
          </p>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setConfirmRepairOpen(false)}
              className="min-h-[44px] px-4 rounded-xl bg-elevated text-sm font-semibold text-secondary"
            >
              {t.actions.cancel}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleApplyRepair}
              className="min-h-[44px] px-4 rounded-xl accent-bg text-sm font-bold disabled:opacity-50"
            >
              {t.diagnostics.repairButton}
            </button>
          </div>
        </div>
      </BottomSheet>
    </section>
  );
}
