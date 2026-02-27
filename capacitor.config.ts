import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'pt.trainmaps.app',
  appName: 'Train Maps',
  webDir: 'dist',
  server: {
    cleartext: false,
    // Keep web assets local inside the APK (no external frontend server).
    androidScheme: 'https'
  }
};

export default config;
