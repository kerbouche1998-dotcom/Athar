import { useCallback } from 'react';
import { resetAppearanceSettings } from '@/services/appearance';
import { useAthar } from './useAthar';

/** Returns the default accent so an unsaved HEX draft resets alongside saved preferences. */
export function useAppearanceReset() {
  const { data, resetAppearance } = useAthar();
  return useCallback(() => {
    const accent = resetAppearanceSettings(data.settings).accent;
    resetAppearance();
    return accent;
  }, [data.settings, resetAppearance]);
}
