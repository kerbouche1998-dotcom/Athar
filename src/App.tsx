import { useEffect } from 'react';
import { MotionConfig } from 'framer-motion';
import { HashRouter, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { AppShell } from './components/layout/AppShell';
import { ScreenErrorBoundary } from './components/ui/ErrorBoundary';
import {
  ensureDailyAndWeeklySnapshots,
  takePreMigrationSnapshotIfNeeded,
} from './db/snapshotsDb';
import { CalendarView } from './features/calendar/CalendarView';
import { CountdownsView } from './features/countdowns/CountdownsView';
import { SavedFiltersView } from './features/filters/SavedFiltersView';
import { GuideView } from './features/guide/GuideView';
import { OnboardingFlow } from './features/onboarding/OnboardingFlow';
import { PacksView } from './features/packs/PacksView';
import { EisenhowerView } from './features/planning/EisenhowerView';
import { JournalView } from './features/planning/JournalView';
import { WeekPlannerView } from './features/planning/WeekPlannerView';
import { ProjectDetailView } from './features/projects/ProjectDetailView';
import { ProjectsView } from './features/projects/ProjectsView';
import { ReminderReliabilityView } from './features/settings/ReminderReliabilityView';
import { AppLockScreen } from './features/security/AppLockScreen';
import { SettingsView } from './features/settings/SettingsView';
import { StatsView } from './features/stats/StatsView';
import { TemplatesView } from './features/templates/TemplatesView';
import { TrashView } from './features/trash/TrashView';
import { AnytimeView } from './features/views/AnytimeView';
import { HistoryView } from './features/views/HistoryView';
import { InboxView } from './features/views/InboxView';
import { SearchView } from './features/views/SearchView';
import { TodayView } from './features/views/TodayView';
import { UpcomingView } from './features/views/UpcomingView';
import { setupNativeLifecycle } from './services/nativeLifecycle';
import { notificationService } from './services/notificationService';
import { hideSplashScreenOnce } from './services/statusBarService';
import { useAppLockStore } from './store/useAppLockStore';
import { useNativeUiStore } from './store/useNativeUiStore';
import { applySettingsToDom, useSettingsStore } from './store/useSettingsStore';
import { useTaskStore } from './store/useTaskStore';
import { getEffectiveTodayISO } from './utils/dates';

function NativeLifecycleController() {
  const navigate = useNavigate();

  useEffect(() => {
    return setupNativeLifecycle(() => navigate(-1));
  }, [navigate]);

  return null;
}

export default function App() {
  const settings = useSettingsStore();
  const isLocked = useAppLockStore((s) => s.isLocked);
  const hydrate = useTaskStore((s) => s.hydrate);
  const initialized = useTaskStore((s) => s.initialized);
  const loadSampleData = useTaskStore((s) => s.loadSampleData);

  const autostart =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('autostart') === '1';

  useEffect(() => {
    applySettingsToDom(settings);
  }, [settings]);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = () => {
      if (useSettingsStore.getState().theme === 'auto') {
        applySettingsToDom(useSettingsStore.getState());
      }
    };
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  useEffect(() => {
    (async () => {
      await takePreMigrationSnapshotIfNeeded();
      await hydrate();
      if (autostart && !useSettingsStore.getState().onboardingCompleted) {
        await loadSampleData();
        useSettingsStore.getState().setOnboardingCompleted(true);
      }
      void ensureDailyAndWeeklySnapshots();
    })();
  }, [hydrate, autostart, loadSampleData]);

  useEffect(() => {
    if (!initialized) return;
    hideSplashScreenOnce();
  }, [initialized]);

  // Detect midnight / dayStartsAt rollover while app remains open
  useEffect(() => {
    if (!initialized) return;
    let lastDay = getEffectiveTodayISO(settings.dayStartsAt);
    const id = window.setInterval(() => {
      const currentDay = getEffectiveTodayISO(useSettingsStore.getState().dayStartsAt);
      if (currentDay !== lastDay) {
        lastDay = currentDay;
        useNativeUiStore.getState().bumpDayRollover();
        void ensureDailyAndWeeklySnapshots();
      }
    }, 60_000);
    return () => window.clearInterval(id);
  }, [initialized, settings.dayStartsAt]);

  useEffect(() => {
    if (!initialized) return;
    notificationService.syncPlanningReminders(
      settings.planning,
      settings.featureFlags,
      getEffectiveTodayISO(settings.dayStartsAt),
      settings.language
    );
  }, [
    initialized,
    settings.planning,
    settings.featureFlags,
    settings.dayStartsAt,
    settings.language,
  ]);

  useEffect(() => {
    if (!initialized) return;
    notificationService.syncPrayerNotifications(
      settings.prayer,
      settings.featureFlags.prayerTimes,
      settings.language
    );
  }, [
    initialized,
    settings.prayer,
    settings.featureFlags.prayerTimes,
    settings.language,
  ]);

  if (!initialized) {
    return (
      <div className="min-h-dvh bg-canvas flex items-center justify-center">
        <div className="w-8 h-8 rounded-full border-2 border-[var(--accent)] border-t-transparent animate-spin" />
      </div>
    );
  }

  if (isLocked) {
    return <AppLockScreen />;
  }

  if (!settings.onboardingCompleted && !autostart) {
    return <OnboardingFlow />;
  }

  return (
    <MotionConfig reducedMotion={settings.accessibility.reduceMotion ? 'always' : 'user'}>
      <HashRouter>
        <NativeLifecycleController />
        <AppShell>
          <Routes>
            <Route
              path="/"
              element={
                <ScreenErrorBoundary screenName="today">
                  <TodayView />
                </ScreenErrorBoundary>
              }
            />
            <Route
              path="/inbox"
              element={
                <ScreenErrorBoundary screenName="inbox">
                  <InboxView />
                </ScreenErrorBoundary>
              }
            />
            <Route
              path="/upcoming"
              element={
                <ScreenErrorBoundary screenName="upcoming">
                  <UpcomingView />
                </ScreenErrorBoundary>
              }
            />
            <Route
              path="/calendar"
              element={
                settings.featureFlags.calendarView ? (
                  <ScreenErrorBoundary screenName="calendar">
                    <CalendarView />
                  </ScreenErrorBoundary>
                ) : (
                  <Navigate to="/" replace />
                )
              }
            />
            <Route
              path="/projects"
              element={
                <ScreenErrorBoundary screenName="projects">
                  <ProjectsView />
                </ScreenErrorBoundary>
              }
            />
            <Route
              path="/projects/:projectId"
              element={
                <ScreenErrorBoundary screenName="project-detail">
                  <ProjectDetailView />
                </ScreenErrorBoundary>
              }
            />
            <Route
              path="/filters"
              element={
                settings.featureFlags.savedFilters ? (
                  <ScreenErrorBoundary screenName="filters">
                    <SavedFiltersView />
                  </ScreenErrorBoundary>
                ) : (
                  <Navigate to="/" replace />
                )
              }
            />
            <Route
              path="/filters/:filterId"
              element={
                settings.featureFlags.savedFilters ? (
                  <ScreenErrorBoundary screenName="filters-detail">
                    <SavedFiltersView />
                  </ScreenErrorBoundary>
                ) : (
                  <Navigate to="/" replace />
                )
              }
            />
            <Route
              path="/templates"
              element={
                settings.featureFlags.templates ? (
                  <ScreenErrorBoundary screenName="templates">
                    <TemplatesView />
                  </ScreenErrorBoundary>
                ) : (
                  <Navigate to="/" replace />
                )
              }
            />
            <Route
              path="/packs"
              element={
                settings.featureFlags.starterPacks ? (
                  <ScreenErrorBoundary screenName="packs">
                    <PacksView />
                  </ScreenErrorBoundary>
                ) : (
                  <Navigate to="/" replace />
                )
              }
            />
            <Route
              path="/countdowns"
              element={
                settings.featureFlags.countdowns ? (
                  <ScreenErrorBoundary screenName="countdowns">
                    <CountdownsView />
                  </ScreenErrorBoundary>
                ) : (
                  <Navigate to="/" replace />
                )
              }
            />
            <Route
              path="/planner"
              element={
                settings.featureFlags.weekPlanner ? (
                  <ScreenErrorBoundary screenName="planner">
                    <WeekPlannerView />
                  </ScreenErrorBoundary>
                ) : (
                  <Navigate to="/" replace />
                )
              }
            />
            <Route
              path="/matrix"
              element={
                settings.featureFlags.eisenhowerMatrix ? (
                  <ScreenErrorBoundary screenName="matrix">
                    <EisenhowerView />
                  </ScreenErrorBoundary>
                ) : (
                  <Navigate to="/" replace />
                )
              }
            />
            <Route
              path="/journal"
              element={
                settings.featureFlags.eveningReview ? (
                  <ScreenErrorBoundary screenName="journal">
                    <JournalView />
                  </ScreenErrorBoundary>
                ) : (
                  <Navigate to="/" replace />
                )
              }
            />
            <Route
              path="/stats"
              element={
                settings.featureFlags.statsView ? (
                  <ScreenErrorBoundary screenName="stats">
                    <StatsView />
                  </ScreenErrorBoundary>
                ) : (
                  <Navigate to="/" replace />
                )
              }
            />
            <Route
              path="/anytime"
              element={
                settings.featureFlags.somedayView ? (
                  <ScreenErrorBoundary screenName="anytime">
                    <AnytimeView />
                  </ScreenErrorBoundary>
                ) : (
                  <Navigate to="/" replace />
                )
              }
            />
            <Route
              path="/search"
              element={
                <ScreenErrorBoundary screenName="search">
                  <SearchView />
                </ScreenErrorBoundary>
              }
            />
            <Route
              path="/history"
              element={
                settings.featureFlags.historyView ? (
                  <ScreenErrorBoundary screenName="history">
                    <HistoryView />
                  </ScreenErrorBoundary>
                ) : (
                  <Navigate to="/" replace />
                )
              }
            />
            <Route
              path="/trash"
              element={
                <ScreenErrorBoundary screenName="trash">
                  <TrashView />
                </ScreenErrorBoundary>
              }
            />
            <Route
              path="/guide"
              element={
                <ScreenErrorBoundary screenName="guide">
                  <GuideView />
                </ScreenErrorBoundary>
              }
            />
            <Route
              path="/settings"
              element={
                <ScreenErrorBoundary screenName="settings">
                  <SettingsView />
                </ScreenErrorBoundary>
              }
            />
            <Route
              path="/reliability"
              element={
                <ScreenErrorBoundary screenName="reliability">
                  <ReminderReliabilityView />
                </ScreenErrorBoundary>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AppShell>
      </HashRouter>
    </MotionConfig>
  );
}
