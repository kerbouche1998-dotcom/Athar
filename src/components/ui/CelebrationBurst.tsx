import { AnimatePresence, motion } from 'framer-motion';
import { Award } from 'lucide-react';
import { getT } from '../../i18n/translations';
import { useSettingsStore } from '../../store/useSettingsStore';
import { useTaskStore } from '../../store/useTaskStore';

export function CelebrationBurst() {
  const celebration = useTaskStore((s) => s.celebration);
  const language = useSettingsStore((s) => s.language);
  const motivationEnabled = useSettingsStore((s) => s.featureFlags.motivation);
  const t = getT(language);

  if (!motivationEnabled) return null;

  return (
    <div
      aria-live="polite"
      className="fixed top-safe-toast md:top-6 inset-x-0 z-50 flex justify-center pointer-events-none px-4"
    >
      <AnimatePresence>
        {celebration && (
          <motion.div
            key={celebration.id}
            initial={{ opacity: 0, y: 12, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.95 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="px-4 py-2 rounded-2xl bg-emerald-600 text-white shadow-lg flex items-center gap-2 text-xs font-bold tabular-nums"
          >
            <Award className="w-4 h-4 shrink-0" />
            <span>
              {t.motivation.xpGained.replace('{xp}', String(celebration.xp))}
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
