import React, { useEffect, useMemo, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  BookOpen,
  Calendar,
  CalendarClock,
  CalendarDays,
  CalendarRange,
  CheckCheck,
  Filter,
  Folder,
  HelpCircle,
  History,
  Hourglass,
  Inbox,
  Layers,
  LayoutGrid,
  LayoutTemplate,
  Menu,
  PackagePlus,
  Plus,
  Search,
  Settings,
  Sun,
  Timer,
  Trash2,
  X,
} from 'lucide-react';
import { BottomSheet } from '../ui/BottomSheet';
import { CelebrationBurst } from '../ui/CelebrationBurst';
import { NotificationPermissionSheet } from '../ui/NotificationPermissionSheet';
import { ProjectIcon } from '../ui/ProjectIcon';
import { SystemToast } from '../ui/SystemToast';
import { UndoToast } from '../ui/UndoToast';
import { VoicePermissionSheet } from '../ui/VoicePermissionSheet';
import { getT } from '../../i18n/translations';
import { useFocusStore } from '../../store/useFocusStore';
import { useNativeUiStore } from '../../store/useNativeUiStore';
import { useSettingsStore } from '../../store/useSettingsStore';
import { useTaskStore } from '../../store/useTaskStore';
import type { BottomTabId } from '../../types';
import { getEffectiveTodayISO } from '../../utils/dates';
import { countSavedFilterMatches } from '../../utils/savedFilters';
import { FilterIconBadge } from '../../features/filters/FilterBuilderSheet';
import { FocusModeView } from '../../features/focus/FocusModeView';
import { EveningReviewSheet } from '../../features/planning/EveningReviewSheet';
import { MorningPlanningSheet } from '../../features/planning/MorningPlanningSheet';
import { QuickAddSheet } from '../../features/quick-add/QuickAddSheet';
import { RoutineDetailSheet } from '../../features/routines/RoutineDetailSheet';
import { SchedulePickerSheet } from '../../features/tasks/SchedulePickerSheet';
import { TaskDetailSheet } from '../../features/tasks/TaskDetailSheet';

function TabIcon({ id, className }: { id: BottomTabId; className?: string }) {
  switch (id) {
    case 'today':
      return <Sun className={className} />;
    case 'inbox':
      return <Inbox className={className} />;
    case 'upcoming':
      return <CalendarDays className={className} />;
    case 'calendar':
      return <Calendar className={className} />;
    case 'projects':
      return <Folder className={className} />;
    case 'filters':
      return <Filter className={className} />;
    case 'templates':
      return <LayoutTemplate className={className} />;
    case 'packs':
      return <PackagePlus className={className} />;
    case 'countdowns':
      return <Hourglass className={className} />;
    case 'planner':
      return <CalendarRange className={className} />;
    case 'matrix':
      return <LayoutGrid className={className} />;
    case 'stats':
      return <BarChart3 className={className} />;
    case 'journal':
      return <BookOpen className={className} />;
    case 'anytime':
      return <Layers className={className} />;
    case 'search':
      return <Search className={className} />;
    case 'history':
      return <History className={className} />;
    case 'trash':
      return <Trash2 className={className} />;
    case 'guide':
      return <HelpCircle className={className} />;
    case 'settings':
      return <Settings className={className} />;
  }
}

function getTabRoute(id: BottomTabId): string {
  return id === 'today' ? '/' : `/${id}`;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();

  const language = useSettingsStore((s) => s.language);
  const bottomTabs = useSettingsStore((s) => s.bottomTabs);
  const dayStartsAt = useSettingsStore((s) => s.dayStartsAt);
  const flags = useSettingsStore((s) => s.featureFlags);
  const t = getT(language);

  const tasks = useTaskStore((s) => s.tasks);
  const routines = useTaskStore((s) => s.routines);
  const projects = useTaskStore((s) => s.projects);
  const savedFilters = useTaskStore((s) => s.savedFilters);
  const customFields = useTaskStore((s) => s.customFields);
  const trashCount = useTaskStore((s) => s.trash.length);
  const setQuickAddOpen = useTaskStore((s) => s.setQuickAddOpen);
  const selectedTaskIds = useTaskStore((s) => s.selectedTaskIds);
  const clearSelection = useTaskStore((s) => s.clearSelection);
  const bulkCompleteSelected = useTaskStore((s) => s.bulkCompleteSelected);
  const bulkPostponeSelected = useTaskStore((s) => s.bulkPostponeSelected);
  const bulkDeleteSelected = useTaskStore((s) => s.bulkDeleteSelected);
  const openFocus = useFocusStore((s) => s.openFocus);

  const [moreOpen, setMoreOpen] = useState(false);
  const dayRolloverTick = useNativeUiStore((s) => s.dayRolloverTick);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  const todayISO = useMemo(() => getEffectiveTodayISO(dayStartsAt), [dayStartsAt, dayRolloverTick]);

  const isTabAllowedByFlags = (id: BottomTabId): boolean => {
    if (id === 'calendar' && !flags.calendarView) return false;
    if (id === 'filters' && !flags.savedFilters) return false;
    if (id === 'templates' && !flags.templates) return false;
    if (id === 'packs' && !flags.starterPacks) return false;
    if (id === 'countdowns' && !flags.countdowns) return false;
    if (id === 'planner' && !flags.weekPlanner) return false;
    if (id === 'matrix' && !flags.eisenhowerMatrix) return false;
    if (id === 'stats' && !flags.statsView) return false;
    if (id === 'journal' && !flags.eveningReview) return false;
    if (id === 'anytime' && !flags.somedayView) return false;
    if (id === 'history' && !flags.historyView) return false;
    return true;
  };

  const pinnedSidebarFilters = useMemo(
    () => (flags.savedFilters ? savedFilters.filter((f) => f.pinToSidebar) : []),
    [flags.savedFilters, savedFilters]
  );

  const pinnedBottomFilters = useMemo(
    () => (flags.savedFilters ? savedFilters.filter((f) => f.pinToBottomNav).slice(0, 5) : []),
    [flags.savedFilters, savedFilters]
  );

  const filterCountMap = useMemo(() => {
    const map = new Map<string, number>();
    if (!flags.savedFilters) return map;
    const ctx = { todayISO, customFields };
    for (const flt of savedFilters) {
      map.set(flt.id, countSavedFilterMatches(tasks, routines, flt, ctx));
    }
    return map;
  }, [flags.savedFilters, savedFilters, tasks, routines, todayISO, customFields]);

  const visibleBottomTabs = useMemo(() => {
    const allowed = bottomTabs.filter((tab) => tab.visible && isTabAllowedByFlags(tab.id));
    const maxTabs = Math.max(0, 5 - pinnedBottomFilters.length);
    return allowed.slice(0, maxTabs);
  }, [bottomTabs, flags, pinnedBottomFilters.length]);

  const allAllowedTabs = useMemo(
    () => bottomTabs.filter((tab) => isTabAllowedByFlags(tab.id)),
    [bottomTabs, flags]
  );

  const activeProjects = useMemo(
    () => projects.filter((p) => !p.archived).sort((a, b) => a.order - b.order),
    [projects]
  );

  const bottomGridCount = Math.max(
    1,
    visibleBottomTabs.length + pinnedBottomFilters.length
  );

  return (
    <div className="min-h-dvh bg-canvas text-primary flex flex-col md:flex-row">
      {/* Desktop / Tablet Sidebar */}
      <aside className="hidden md:flex md:w-64 lg:w-72 shrink-0 flex-col border-e border-subtle bg-surface p-4 pt-safe-pad pb-safe-pad sticky top-0 h-dvh overflow-y-auto">
        <div className="flex items-center justify-between px-2 pb-4">
          <Link to="/" className="text-xl font-bold text-primary tracking-tight whitespace-nowrap">
            {t.appName}
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setQuickAddOpen(true)}
          className="w-full min-h-[46px] px-4 rounded-2xl accent-bg text-sm font-bold flex items-center justify-center gap-2 shadow-sm mb-2"
        >
          <Plus className="w-4 h-4" />
          <span>{t.actions.quickAdd}</span>
        </button>

        {flags.focusMode && (
          <button
            type="button"
            onClick={() => openFocus(null, false)}
            className="w-full min-h-[42px] px-4 rounded-2xl bg-elevated border border-subtle text-sm font-semibold text-primary flex items-center justify-center gap-2 mb-4 hover:border-[var(--accent)] transition-colors"
          >
            <Timer className="w-4 h-4 accent-text" />
            <span>{t.focus.title}</span>
          </button>
        )}

        <nav className="space-y-1 flex-1" aria-label="Main navigation">
          {allAllowedTabs.map((tab) => {
            const route = getTabRoute(tab.id);
            return (
              <NavLink
                key={tab.id}
                to={route}
                end={route === '/'}
                className={({ isActive }) =>
                  `min-h-[44px] px-3 rounded-xl flex items-center gap-3 text-sm font-semibold transition-colors ${
                    isActive
                      ? 'accent-soft-bg'
                      : 'text-secondary hover:bg-elevated hover:text-primary'
                  }`
                }
              >
                <TabIcon id={tab.id} className="w-4 h-4 shrink-0" />
                <span className="truncate flex-1">{t.nav[tab.id]}</span>
                {tab.id === 'trash' && trashCount > 0 && (
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-elevated text-muted tabular-nums shrink-0">
                    {trashCount}
                  </span>
                )}
              </NavLink>
            );
          })}

          {pinnedSidebarFilters.length > 0 && (
            <div className="pt-4 mt-4 border-t border-subtle space-y-1">
              <div className="px-3 pb-1 text-xs font-bold text-muted">{t.nav.filters}</div>
              {pinnedSidebarFilters.map((flt) => (
                <NavLink
                  key={flt.id}
                  to={`/filters/${flt.id}`}
                  className={({ isActive }) =>
                    `min-h-[42px] px-3 rounded-xl flex items-center justify-between gap-2 text-sm font-medium transition-colors ${
                      isActive
                        ? 'accent-soft-bg'
                        : 'text-secondary hover:bg-elevated hover:text-primary'
                    }`
                  }
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <FilterIconBadge
                      icon={flt.icon}
                      color={flt.color}
                      className="w-4 h-4 shrink-0"
                    />
                    <span className="truncate">{flt.name}</span>
                  </span>
                  <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-elevated text-muted tabular-nums shrink-0">
                    {filterCountMap.get(flt.id) ?? 0}
                  </span>
                </NavLink>
              ))}
            </div>
          )}

          {activeProjects.length > 0 && (
            <div className="pt-4 mt-4 border-t border-subtle space-y-1">
              <div className="px-3 pb-1 text-xs font-bold text-muted">{t.nav.projects}</div>
              {activeProjects.map((proj) => (
                <NavLink
                  key={proj.id}
                  to={`/projects/${proj.id}`}
                  className={({ isActive }) =>
                    `min-h-[42px] px-3 rounded-xl flex items-center gap-2.5 text-sm font-medium transition-colors ${
                      isActive
                        ? 'accent-soft-bg'
                        : 'text-secondary hover:bg-elevated hover:text-primary'
                    }`
                  }
                >
                  <ProjectIcon
                    icon={proj.icon}
                    className="w-4 h-4 shrink-0"
                    color={proj.color}
                  />
                  <span className="truncate">{proj.name}</span>
                </NavLink>
              ))}
            </div>
          )}
        </nav>
      </aside>

      {/* Mobile Compact Top Header (safe-area aware so content never compresses) */}
      <header className="md:hidden sticky top-0 z-30 min-h-12 pt-safe bg-surface/90 backdrop-blur-md border-b border-subtle px-3">
        <div className="h-12 flex items-center justify-between">
          <Link to="/" className="text-lg font-bold text-primary whitespace-nowrap shrink-0">
            {t.appName}
          </Link>

          <div className="flex items-center gap-1">
            {flags.focusMode && (
              <button
                type="button"
                onClick={() => openFocus(null, false)}
                aria-label={t.focus.title}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-secondary hover:text-primary"
              >
                <Timer className="w-5 h-5" />
              </button>
            )}
            {flags.statsView && (
              <button
                type="button"
                onClick={() => navigate('/stats')}
                aria-label={t.nav.stats}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-secondary hover:text-primary"
              >
                <BarChart3 className="w-5 h-5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate('/search')}
              aria-label={t.nav.search}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-secondary hover:text-primary"
            >
              <Search className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => setMoreOpen(true)}
              aria-label={t.nav.more}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-secondary hover:text-primary"
            >
              <Menu className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Multi-Select Bulk Action Bar */}
      {selectedTaskIds.length > 0 && (
        <div className="sticky top-safe-below-header md:top-0 z-30 bg-slate-900 dark:bg-slate-800 text-white px-4 py-2 flex items-center justify-between gap-2 shadow-md">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={clearSelection}
              aria-label={t.actions.clearSelection}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg hover:bg-white/10"
            >
              <X className="w-4 h-4" />
            </button>
            <span className="text-sm font-bold tabular-nums">{selectedTaskIds.length}</span>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={bulkCompleteSelected}
              className="min-h-[40px] px-3 rounded-lg hover:bg-white/10 text-xs font-semibold flex items-center gap-1.5"
            >
              <CheckCheck className="w-4 h-4 text-emerald-400" />
              <span>{t.actions.complete}</span>
            </button>
            <button
              type="button"
              onClick={bulkPostponeSelected}
              className="min-h-[40px] px-3 rounded-lg hover:bg-white/10 text-xs font-semibold flex items-center gap-1.5"
            >
              <CalendarClock className="w-4 h-4 text-amber-300" />
              <span>{t.actions.postpone}</span>
            </button>
            <button
              type="button"
              onClick={bulkDeleteSelected}
              className="min-h-[40px] px-3 rounded-lg hover:bg-white/10 text-xs font-semibold flex items-center gap-1.5"
            >
              <Trash2 className="w-4 h-4 text-rose-400" />
              <span>{t.actions.delete}</span>
            </button>
          </div>
        </div>
      )}

      {/* Main Scrollable Content */}
      <main className="flex-1 min-w-0 px-4 py-5 pb-[calc(7rem+var(--safe-bottom))] md:pb-10 md:px-8">
        <div
          className={
            location.pathname.startsWith('/projects/')
              ? 'max-w-5xl mx-auto'
              : 'max-w-4xl mx-auto'
          }
        >
          {children}
        </div>
      </main>

      {/* Mobile Floating Quick Add Button */}
      <button
        type="button"
        onClick={() => setQuickAddOpen(true)}
        aria-label={t.actions.quickAdd}
        className="md:hidden fixed bottom-safe-fab end-4 z-30 w-14 h-14 rounded-2xl accent-bg shadow-lg flex items-center justify-center active:scale-95 transition-transform"
      >
        <Plus className="w-7 h-7" />
      </button>

      {/* Mobile Fixed Bottom Navigation (compact <= 56px + safe inset) */}
      <nav
        aria-label="Bottom navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-surface/95 backdrop-blur-md border-t border-subtle pb-safe"
      >
        <div
          className="grid items-center h-14"
          style={{
            gridTemplateColumns: `repeat(${bottomGridCount}, minmax(0, 1fr))`,
          }}
        >
          {visibleBottomTabs.map((tab) => {
            const route = getTabRoute(tab.id);
            const isActive =
              route === '/'
                ? location.pathname === '/'
                : location.pathname.startsWith(route);

            return (
              <Link
                key={tab.id}
                to={route}
                className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 px-1 transition-colors ${
                  isActive ? 'accent-text' : 'text-muted'
                }`}
              >
                <TabIcon id={tab.id} className="w-5 h-5" />
                <span className="text-[10px] font-semibold truncate max-w-full">
                  {t.nav[tab.id]}
                </span>
              </Link>
            );
          })}

          {pinnedBottomFilters.map((flt) => {
            const route = `/filters/${flt.id}`;
            const isActive = location.pathname === route;
            const count = filterCountMap.get(flt.id) ?? 0;

            return (
              <Link
                key={`flt_${flt.id}`}
                to={route}
                className={`relative min-h-[44px] flex flex-col items-center justify-center gap-0.5 px-1 transition-colors ${
                  isActive ? 'accent-text' : 'text-muted'
                }`}
              >
                <div className="relative">
                  <FilterIconBadge icon={flt.icon} color={flt.color} className="w-5 h-5" />
                  <span className="absolute -top-1.5 -end-2.5 min-w-[16px] h-4 px-1 rounded-full bg-elevated border border-subtle text-[9px] font-bold text-primary flex items-center justify-center tabular-nums">
                    {count}
                  </span>
                </div>
                <span className="text-[10px] font-semibold truncate max-w-full">
                  {flt.name}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Mobile "More" Sheet */}
      <BottomSheet
        open={moreOpen}
        onClose={() => setMoreOpen(false)}
        title={t.nav.more}
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            {allAllowedTabs.map((tab) => {
              const route = getTabRoute(tab.id);
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    navigate(route);
                    setMoreOpen(false);
                  }}
                  className="min-h-[48px] px-3.5 rounded-2xl bg-elevated border border-subtle flex items-center gap-2.5 text-sm font-semibold text-primary"
                >
                  <TabIcon id={tab.id} className="w-4 h-4 accent-text shrink-0" />
                  <span className="truncate flex-1 text-start">{t.nav[tab.id]}</span>
                  {tab.id === 'trash' && trashCount > 0 && (
                    <span className="text-[11px] font-bold px-1.5 py-0.5 rounded-full bg-surface text-muted tabular-nums shrink-0">
                      {trashCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {pinnedSidebarFilters.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-subtle">
              <span className="text-xs font-bold text-muted block">{t.nav.filters}</span>
              <div className="space-y-1.5">
                {pinnedSidebarFilters.map((flt) => (
                  <button
                    key={flt.id}
                    type="button"
                    onClick={() => {
                      navigate(`/filters/${flt.id}`);
                      setMoreOpen(false);
                    }}
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-elevated border border-subtle flex items-center justify-between gap-2 text-sm font-medium text-primary"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <FilterIconBadge
                        icon={flt.icon}
                        color={flt.color}
                        className="w-4 h-4 shrink-0"
                      />
                      <span className="truncate">{flt.name}</span>
                    </span>
                    <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-surface text-muted tabular-nums">
                      {filterCountMap.get(flt.id) ?? 0}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {activeProjects.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-subtle">
              <span className="text-xs font-bold text-muted block">{t.nav.projects}</span>
              <div className="space-y-1.5">
                {activeProjects.map((proj) => (
                  <button
                    key={proj.id}
                    type="button"
                    onClick={() => {
                      navigate(`/projects/${proj.id}`);
                      setMoreOpen(false);
                    }}
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-elevated border border-subtle flex items-center gap-2.5 text-sm font-medium text-primary"
                  >
                    <ProjectIcon
                      icon={proj.icon}
                      className="w-4 h-4 shrink-0"
                      color={proj.color}
                    />
                    <span className="truncate">{proj.name}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </BottomSheet>

      {/* Global Sheets, Focus Mode, Celebration & Toast */}
      <QuickAddSheet />
      <TaskDetailSheet />
      <RoutineDetailSheet />
      <SchedulePickerSheet />
      <MorningPlanningSheet />
      <EveningReviewSheet />
      <FocusModeView />
      <NotificationPermissionSheet />
      <VoicePermissionSheet />
      <CelebrationBurst />
      <UndoToast />
      <SystemToast />
    </div>
  );
}
