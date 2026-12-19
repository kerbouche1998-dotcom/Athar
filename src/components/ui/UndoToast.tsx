import { AnimatePresence, motion } from 'framer-motion';
import { RotateCcw, X } from 'lucide-react';
import { useSettingsStore } from '../../store/useSettingsStore';
import { useTaskStore } from '../../store/useTaskStore';
import { getT } from '../../i18n/translations';

export function UndoToast() {
  const undoToast = useTaskStore((s) => s.undoToast);
  const dismissToast = useTaskStore((s) => s.dismissToast);
  const language = useSettingsStore((s) => s.language);
  const t = getT(language);

  return (
    <AnimatePresence>
      {undoToast && (
        <motion.div
          key={undoToast.id}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 20 }}
          transition={{ duration: 0.18 }}
          className="fixed bottom-safe-toast md:bottom-6 inset-x-4 md:inset-x-auto md:end-6 md:min-w-[340px] z-40"
        >
          <div className="flex items-center justify-between gap-3 px-4 py-2 rounded-2xl bg-slate-900 dark:bg-slate-800 text-white shadow-xl border border-slate-700/60">
            <span
              dir={language === 'ar' ? 'rtl' : 'ltr'}
              className="text-sm font-medium truncate"
            >
              <bdi>{undoToast.message}</bdi>
            </span>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={async () => {
                  await undoToast.undo();
                  dismissToast();
                }}
                className="min-h-[44px] px-3 rounded-xl text-xs font-bold text-teal-300 hover:bg-white/10 flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{t.actions.undo}</span>
              </button>
              <button
                type="button"
                onClick={dismissToast}
                aria-label={t.actions.cancel}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
