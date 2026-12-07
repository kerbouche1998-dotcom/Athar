import { useEffect } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/layout/AppShell';
import { CalendarView } from './features/calendar/CalendarView';
import { OnboardingFlow } from './features/onboarding/OnboardingFlow';
import { ProjectDetailView } from './features/projects/ProjectDetailView';
import { ProjectsView } from './features/projects/ProjectsView';
import { SettingsView } from './features/settings/SettingsView';
import { AnytimeView } from './features/views/AnytimeView';
import { HistoryView } from './features/views/HistoryView';
import { InboxView } from './features/views/InboxView';
import { SearchView } from './features/views/SearchView';
import { TodayView } from './features/views/TodayView';
import { UpcomingView } from './features/views/UpcomingView';
import { applySettingsToDom, useSettingsStore } from './store/useSettingsStore';
import { useTaskStore } from './store/useTaskStore';

export default function App() {
  const settings = useSettingsStore();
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
      await hydrate();
      if (autostart && !useSettingsStore.getState().onboardingCompleted) {
        await loadSampleData();
        useSettingsStore.getState().setOnboardingCompleted(true);
      }
    })();
  }, [hydrate, autostart, loadSampleData]);

  if (!initialized) {
    return (
      <div className="min-h-dvh bg-canvas flex items-center justify-center">
        <div className="w-8 h-8 rounded-full border-2 border-[var(--accent)] border-t-transparent animate-spin" />
      </div>
    );
  }

  if (!settings.onboardingCompleted && !autostart) {
    return <OnboardingFlow />;
  }

  return (
    <HashRouter>
      <AppShell>
        <Routes>
          <Route path="/" element={<TodayView />} />
          <Route path="/inbox" element={<InboxView />} />
          <Route path="/upcoming" element={<UpcomingView />} />
          <Route
            path="/calendar"
            element={
              settings.featureFlags.calendarView ? (
                <CalendarView />
              ) : (
                <Navigate to="/" replace />
              )
            }
          />
          <Route path="/projects" element={<ProjectsView />} />
          <Route path="/projects/:projectId" element={<ProjectDetailView />} />
          <Route
            path="/anytime"
            element={
              settings.featureFlags.somedayView ? (
                <AnytimeView />
              ) : (
                <Navigate to="/" replace />
              )
            }
          />
          <Route path="/search" element={<SearchView />} />
          <Route
            path="/history"
            element={
              settings.featureFlags.historyView ? (
                <HistoryView />
              ) : (
                <Navigate to="/" replace />
              )
            }
          />
          <Route path="/settings" element={<SettingsView />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppShell>
    </HashRouter>
  );
}
