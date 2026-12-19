import { Mic } from 'lucide-react';
import { getT } from '../../i18n/translations';
import { useNativeUiStore } from '../../store/useNativeUiStore';
import { useSettingsStore } from '../../store/useSettingsStore';
import { BottomSheet } from './BottomSheet';

export function VoicePermissionSheet() {
  const open = useNativeUiStore((s) => s.voiceRationaleOpen);
  const resolveVoiceRationale = useNativeUiStore((s) => s.resolveVoiceRationale);
  const language = useSettingsStore((s) => s.language);
  const t = getT(language);

  return (
    <BottomSheet
      open={open}
      onClose={() => resolveVoiceRationale(false)}
      title={t.voice.rationaleTitle}
      maxWidthClass="md:max-w-md"
    >
      <div className="space-y-5">
        <div className="flex items-start gap-3.5">
          <div className="w-12 h-12 rounded-2xl accent-soft-bg flex items-center justify-center shrink-0">
            <Mic className="w-6 h-6 accent-text" />
          </div>
          <p className="text-sm text-secondary leading-relaxed pt-1">
            {t.voice.rationaleBody}
          </p>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={() => resolveVoiceRationale(false)}
            className="min-h-[44px] px-4 rounded-xl bg-elevated border border-subtle text-sm font-semibold text-secondary"
          >
            {t.voice.rationaleLater}
          </button>
          <button
            type="button"
            onClick={() => resolveVoiceRationale(true)}
            className="min-h-[44px] px-5 rounded-xl accent-bg text-sm font-bold"
          >
            {t.voice.rationaleAllow}
          </button>
        </div>
      </div>
    </BottomSheet>
  );
}
