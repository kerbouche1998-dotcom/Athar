import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';
import { isNative } from '../utils/platform';

let splashHidden = false;

export async function syncStatusBarWithTheme(
  isDark: boolean,
  backgroundColorHex: string
): Promise<void> {
  if (typeof document !== 'undefined') {
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', backgroundColorHex);
    }
  }

  if (!isNative) return;
  try {
    await StatusBar.setStyle({
      style: isDark ? Style.Dark : Style.Light,
    });
    await StatusBar.setBackgroundColor({ color: backgroundColorHex });
  } catch {
    // Ignore status bar errors on unsupported WebView configurations
  }
}

export async function hideSplashScreenOnce(): Promise<void> {
  if (splashHidden) return;
  splashHidden = true;
  if (!isNative) return;
  try {
    await SplashScreen.hide({ fadeOutDuration: 180 });
  } catch {
    // Ignore splash hide errors
  }
}
