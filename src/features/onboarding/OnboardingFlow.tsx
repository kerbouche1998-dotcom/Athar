import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Check, Layers, Sliders, Sparkles } from 'lucide-react';
import { getT } from '../../i18n/translations';
import { useSettingsStore } from '../../store/useSettingsStore';
import { useTaskStore } from '../../store/useTaskStore';
import type { ThemeMode } from '../../types';

export function OnboardingFlow() {
  const language = useSettingsStore((s) => s.language);
  const theme = useSettingsStore((s) => s.theme);
  const setLanguage = useSettingsStore((s) => s.setLanguage);
  const setTheme = useSettingsStore((s) => s.setTheme);
  const setOnboardingCompleted = useSettingsStore((s) => s.setOnboardingCompleted);
  const loadSampleData = useTaskStore((s) => s.loadSampleData);

  const t = getT(language);
  const [step, setStep] = useState(0);
  const [withSamples, setWithSamples] = useState(true);

  const finish = async () => {
    if (withSamples) {
      await loadSampleData();
    }
    setOnboardingCompleted(true);
  };

  return (
    <div className="min-h-dvh bg-canvas text-primary flex items-center justify-center p-4 sm:p-6 pt-safe-pad pb-safe-pad">
      <div className="w-full max-w-lg bg-surface border border-subtle rounded-3xl p-6 sm:p-8 shadow-xl space-y-6">
        {/* Top bar with language switcher and skip */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-elevated border border-subtle">
            <button
              type="button"
              onClick={() => setLanguage('ar')}
              className={`min-h-[38px] px-3 rounded-lg text-xs font-bold ${
                language === 'ar' ? 'bg-surface text-primary shadow-sm' : 'text-muted'
              }`}
            >
              العربية
            </button>
            <button
              type="button"
              onClick={() => setLanguage('en')}
              className={`min-h-[38px] px-3 rounded-lg text-xs font-bold ${
                language === 'en' ? 'bg-surface text-primary shadow-sm' : 'text-muted'
              }`}
            >
              English
            </button>
          </div>

          <button
            type="button"
            onClick={finish}
            className="min-h-[44px] px-3 text-xs font-semibold text-muted hover:text-primary"
          >
            {t.actions.skip}
          </button>
        </div>

        {/* Step dots */}
        <div className="flex items-center justify-center gap-2">
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className={`h-2 rounded-full transition-all ${
                step === i ? 'w-7 accent-bg' : 'w-2 bg-slate-300 dark:bg-slate-700'
              }`}
            />
          ))}
        </div>

        <AnimatePresence mode="wait">
          {step === 0 && (
            <motion.div
              key="step0"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.16 }}
              className="text-center space-y-4 py-4"
            >
              <div className="w-16 h-16 mx-auto rounded-2xl accent-soft-bg flex items-center justify-center">
                <Layers className="w-8 h-8 accent-text" />
              </div>
              <h1 className="text-2xl font-bold text-primary">{t.onboarding.step1Title}</h1>
              <p className="text-sm text-secondary leading-relaxed max-w-md mx-auto">
                {t.onboarding.step1Body}
              </p>
            </motion.div>
          )}

          {step === 1 && (
            <motion.div
              key="step1"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.16 }}
              className="text-center space-y-4 py-4"
            >
              <div className="w-16 h-16 mx-auto rounded-2xl accent-soft-bg flex items-center justify-center">
                <Sparkles className="w-8 h-8 accent-text" />
              </div>
              <h1 className="text-2xl font-bold text-primary">{t.onboarding.step2Title}</h1>
              <p className="text-sm text-secondary leading-relaxed max-w-md mx-auto">
                {t.onboarding.step2Body}
              </p>
              <div className="p-3.5 rounded-2xl bg-elevated border border-subtle text-xs font-medium text-primary text-start">
                اجتماع مع أحمد غدا 5 مساء كل أحد #عمل @مهم !1
              </div>
            </motion.div>
          )}

          {step === 2 && (
            <motion.div
              key="step2"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.16 }}
              className="space-y-4 py-2"
            >
              <div className="text-center space-y-2">
                <div className="w-14 h-14 mx-auto rounded-2xl accent-soft-bg flex items-center justify-center">
                  <Sliders className="w-7 h-7 accent-text" />
                </div>
                <h1 className="text-xl font-bold text-primary">{t.onboarding.step3Title}</h1>
                <p className="text-xs text-secondary leading-relaxed">{t.onboarding.step3Body}</p>
              </div>

              <div className="space-y-2">
                <span className="text-xs font-semibold text-muted block">
                  {t.onboarding.chooseTheme}
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'light', label: t.settings.themeLight },
                      { id: 'dark', label: t.settings.themeDark },
                      { id: 'amoled', label: t.settings.themeAmoled },
                    ] as Array<{ id: ThemeMode; label: string }>
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setTheme(item.id)}
                      className={`min-h-[44px] rounded-xl text-xs font-semibold border ${
                        theme === item.id
                          ? 'accent-soft-bg border-[var(--accent)]'
                          : 'bg-elevated border-subtle text-secondary'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setWithSamples(!withSamples)}
                className="w-full min-h-[48px] p-3 rounded-2xl bg-elevated border border-subtle flex items-center gap-3 text-start"
              >
                <span
                  className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                    withSamples
                      ? 'accent-bg border-transparent'
                      : 'border-slate-400 bg-surface'
                  }`}
                >
                  {withSamples && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                </span>
                <span className="text-xs font-medium text-primary">
                  {t.onboarding.includeSamples}
                </span>
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Actions */}
        <div className="flex items-center justify-between gap-3 pt-2">
          {step > 0 ? (
            <button
              type="button"
              onClick={() => setStep(step - 1)}
              className="min-h-[46px] px-5 rounded-xl bg-elevated border border-subtle text-sm font-semibold text-primary"
            >
              {t.actions.back}
            </button>
          ) : (
            <div />
          )}

          {step < 2 ? (
            <button
              type="button"
              onClick={() => setStep(step + 1)}
              className="min-h-[46px] px-6 rounded-xl accent-bg text-sm font-bold"
            >
              {t.actions.next}
            </button>
          ) : (
            <button
              type="button"
              onClick={finish}
              className="min-h-[46px] px-6 rounded-xl accent-bg text-sm font-bold"
            >
              {t.actions.startNow}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
