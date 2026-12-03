import { Settings, initialData } from './model';

/** Reset only existing visual preferences; keep saved themes and all non-visual data. */
export function resetAppearanceSettings(current: Settings): Settings {
  const defaults = initialData().settings;
  return {
    ...current,
    mode: defaults.mode,
    accent: defaults.accent,
    density: defaults.density,
    radius: defaults.radius,
  };
}
