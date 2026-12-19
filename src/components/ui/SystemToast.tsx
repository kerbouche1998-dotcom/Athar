import { AnimatePresence, motion } from 'framer-motion';
import { useNativeUiStore } from '../../store/useNativeUiStore';

export function SystemToast() {
  const systemToast = useNativeUiStore((s) => s.systemToast);
  const clearSystemToast = useNativeUiStore((s) => s.clearSystemToast);

  return (
    <AnimatePresence>
      {systemToast && (
        <motion.div
          key={systemToast.id}
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 18 }}
          transition={{ duration: 0.16 }}
          className="fixed bottom-safe-toast md:bottom-8 inset-x-4 z-50 flex justify-center pointer-events-none"
        >
          <button
            type="button"
            onClick={clearSystemToast}
            className="pointer-events-auto px-4 py-2.5 rounded-2xl bg-slate-900/95 dark:bg-slate-800/95 text-white text-sm font-semibold shadow-xl border border-slate-700/60"
          >
            {systemToast.message}
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
