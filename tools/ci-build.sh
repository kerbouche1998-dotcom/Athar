#!/usr/bin/env bash
set -euo pipefail

echo "== Install dependencies =="
npm install --legacy-peer-deps
REACT_VER="$(node -p "require('react/package.json').version")"
echo "React version: $REACT_VER"
npm install --no-save --legacy-peer-deps "react-is@$REACT_VER" @capacitor/core@7 @capacitor/cli@7 @capacitor/android@7 @capacitor/assets@3

echo "== Build web app =="
npm run build

echo "== Capacitor config =="
cat > capacitor.config.json <<'EOF'
{
"appId": "app.athar.tasks2",
"appName": "أثر",
"webDir": "dist",
"plugins": {
"SplashScreen": { "launchShowDuration": 1200, "backgroundColor": "#0F766E", "androidScaleType": "CENTER_INSIDE" },
"LocalNotifications": { "smallIcon": "ic_stat_athar", "iconColor": "#0F766E" }
}
}
EOF

echo "== Add Android platform =="
npx cap add android

echo "== Icons and splash =="
mkdir -p assets
for f in icon-only icon-foreground icon-background splash; do
  if [ -f "$f.png" ]; then cp "$f.png" "assets/$f.png"; fi
done
if [ -f assets/splash.png ]; then cp assets/splash.png assets/splash-dark.png; fi
if [ -f assets/icon-only.png ]; then
  npx capacitor-assets generate --android || echo "Icon generation failed, continuing with default icons"
else
  echo "No icon files found in repo root, using the default icon"
fi
if [ -f icon-notification.png ]; then
  mkdir -p android/app/src/main/res/drawable
  cp icon-notification.png android/app/src/main/res/drawable/ic_stat_athar.png
fi

echo "== Android permissions =="
MANIFEST=android/app/src/main/AndroidManifest.xml
PERMS='<uses-permission android:name="android.permission.POST_NOTIFICATIONS" />'
PERMS="$PERMS"'<uses-permission android:name="android.permission.SCHEDULE_EXACT_ALARM" />'
PERMS="$PERMS"'<uses-permission android:name="android.permission.USE_EXACT_ALARM" />'
PERMS="$PERMS"'<uses-permission android:name="android.permission.RECEIVE_BOOT_COMPLETED" />'
PERMS="$PERMS"'<uses-permission android:name="android.permission.VIBRATE" />'
PERMS="$PERMS"'<uses-permission android:name="android.permission.RECORD_AUDIO" />'
PERMS="$PERMS"'<uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />'
PERMS="$PERMS"'<uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />'
PERMS="$PERMS"'<queries><intent><action android:name="android.speech.RecognitionService" /></intent></queries>'
sed -i "s|<application|${PERMS}<application|" "$MANIFEST"
grep -c "POST_NOTIFICATIONS" "$MANIFEST"

echo "== Sync =="
npx cap sync android
