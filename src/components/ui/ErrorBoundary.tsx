import React from 'react';
import { AlertTriangle, Download, History, RefreshCw } from 'lucide-react';
import { getLatestSnapshot, restoreSnapshotById } from '../../db/snapshotsDb';
import { getT } from '../../i18n/translations';
import { exportAtharBackupFile } from '../../services/backupExportService';
import { useErrorLogStore } from '../../store/useErrorLogStore';
import { useSettingsStore } from '../../store/useSettingsStore';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  actionMessage: string | null;
}

interface BaseProps {
  children: React.ReactNode;
  scope?: 'global' | 'screen' | 'widget';
  screenName?: string;
}

export class ErrorBoundary extends React.Component<BaseProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
    actionMessage: null,
  };

  static getDerivedStateFromError(error: unknown): Partial<ErrorBoundaryState> {
    const message = error instanceof Error ? error.message : String(error || 'Unexpected error');
    return { hasError: true, errorMessage: message };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    const screen =
      this.props.screenName ??
      (typeof window !== 'undefined'
        ? (window.location.hash || '#/').replace(/^#/, '').split('?')[0] || '/'
        : '/');
    useErrorLogStore
      .getState()
      .logError(error, `${this.props.scope ?? 'screen'}:${screen}`, info.componentStack ?? error.stack);
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleRetry = () => {
    this.setState({ hasError: false, errorMessage: '', actionMessage: null });
  };

  private handleExport = async () => {
    try {
      await exportAtharBackupFile();
    } catch {
      // Ignore user share cancellation
    }
  };

  private handleRestoreLatest = async () => {
    const lang = useSettingsStore.getState().language;
    const t = getT(lang);
    try {
      const latest = await getLatestSnapshot();
      if (!latest) {
        this.setState({ actionMessage: t.errorBoundary.noSnapshot });
        return;
      }
      const ok = await restoreSnapshotById(latest.id);
      if (ok) {
        window.location.reload();
      } else {
        this.setState({ actionMessage: t.snapshots.errorToast });
      }
    } catch {
      this.setState({ actionMessage: t.snapshots.errorToast });
    }
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const lang = useSettingsStore.getState().language;
    const t = getT(lang);
    const scope = this.props.scope ?? 'screen';

    if (scope === 'widget') {
      return (
        <div
          role="alert"
          className="p-3.5 rounded-2xl bg-surface border border-rose-500/30 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2 min-w-0">
            <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0" />
            <span className="text-xs font-semibold text-primary truncate">
              {t.errorBoundary.widgetTitle}
            </span>
          </div>
          <button
            type="button"
            onClick={this.handleRetry}
            className="min-h-[36px] px-3 rounded-xl bg-elevated border border-subtle text-xs font-bold text-primary flex items-center gap-1.5 shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{t.errorBoundary.retry}</span>
          </button>
        </div>
      );
    }

    if (scope === 'screen') {
      return (
        <div
          role="alert"
          className="p-6 rounded-3xl bg-surface border border-rose-500/30 text-center space-y-4 my-6"
        >
          <div className="w-12 h-12 rounded-2xl bg-rose-500/12 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h2 className="text-base font-bold text-primary">{t.errorBoundary.screenTitle}</h2>
            <p className="text-xs text-muted break-words max-w-md mx-auto">
              {this.state.errorMessage}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={this.handleRetry}
              className="min-h-[44px] px-4 rounded-xl accent-bg text-sm font-bold flex items-center gap-2"
            >
              <RefreshCw className="w-4 h-4" />
              <span>{t.errorBoundary.retry}</span>
            </button>
            <button
              type="button"
              onClick={this.handleReload}
              className="min-h-[44px] px-4 rounded-xl bg-elevated border border-subtle text-sm font-semibold text-primary"
            >
              {t.errorBoundary.reload}
            </button>
          </div>
        </div>
      );
    }

    return (
      <div
        dir={lang === 'ar' ? 'rtl' : 'ltr'}
        className="min-h-dvh bg-canvas text-primary flex items-center justify-center p-5"
      >
        <div
          role="alert"
          className="w-full max-w-md p-6 rounded-3xl bg-surface border border-subtle shadow-xl space-y-5 text-center"
        >
          <div className="w-14 h-14 rounded-2xl bg-rose-500/12 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
            <AlertTriangle className="w-7 h-7" />
          </div>
          <div className="space-y-2">
            <h1 className="text-xl font-bold text-primary">{t.errorBoundary.globalTitle}</h1>
            <p className="text-sm text-secondary leading-relaxed">
              {t.errorBoundary.globalBody}
            </p>
            {this.state.errorMessage && (
              <p className="text-xs font-mono text-muted bg-elevated border border-subtle rounded-xl p-2.5 break-words">
                {this.state.errorMessage}
              </p>
            )}
            {this.state.actionMessage && (
              <p className="text-xs font-semibold text-amber-700 dark:text-amber-300">
                {this.state.actionMessage}
              </p>
            )}
          </div>
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={this.handleReload}
              className="w-full min-h-[48px] px-4 rounded-2xl accent-bg text-sm font-bold flex items-center justify-center gap-2"
            >
              <RefreshCw className="w-4 h-4" />
              <span>{t.errorBoundary.reload}</span>
            </button>
            <button
              type="button"
              onClick={this.handleExport}
              className="w-full min-h-[46px] px-4 rounded-2xl bg-elevated border border-subtle text-sm font-semibold text-primary flex items-center justify-center gap-2"
            >
              <Download className="w-4 h-4" />
              <span>{t.errorBoundary.exportData}</span>
            </button>
            <button
              type="button"
              onClick={this.handleRestoreLatest}
              className="w-full min-h-[46px] px-4 rounded-2xl bg-elevated border border-subtle text-sm font-semibold text-primary flex items-center justify-center gap-2"
            >
              <History className="w-4 h-4" />
              <span>{t.errorBoundary.restoreLatest}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }
}

export function GlobalErrorBoundary({ children }: { children: React.ReactNode }) {
  return <ErrorBoundary scope="global">{children}</ErrorBoundary>;
}

export function ScreenErrorBoundary({
  children,
  screenName,
}: {
  children: React.ReactNode;
  screenName?: string;
}) {
  return (
    <ErrorBoundary scope="screen" screenName={screenName}>
      {children}
    </ErrorBoundary>
  );
}

export function WidgetErrorBoundary({
  children,
  widgetId,
}: {
  children: React.ReactNode;
  widgetId: string;
}) {
  return (
    <ErrorBoundary scope="widget" screenName={widgetId}>
      {children}
    </ErrorBoundary>
  );
}
