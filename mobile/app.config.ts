import type { ConfigContext, ExpoConfig } from 'expo/config';

// app.json holds the app's settings. This file only changes them for builds
// that talk to the test server (EAS profile "preview", APP_VARIANT=test): a
// different name and application id, so a test build installs next to the
// Play Store app instead of clashing with it.
export default ({ config }: ConfigContext): ExpoConfig => {
  if (process.env.APP_VARIANT !== 'test') return config as ExpoConfig;
  return {
    ...config,
    name: `${config.name} (Test)`,
    ios: { ...config.ios, bundleIdentifier: 'app.artham.dodlagreen.test' },
    android: { ...config.android, package: 'app.artham.dodlagreen.test' },
  } as ExpoConfig;
};
