import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.cutstudio.videoeditor',
  appName: 'CutStudio',
  webDir: 'dist',
  backgroundColor: '#0e0e11',
  ios: {
    contentInset: 'never',
    allowsLinkPreview: false,
    preferredContentMode: 'mobile',
    backgroundColor: '#0e0e11',
  },
  android: {
    backgroundColor: '#0e0e11',
    allowMixedContent: true,
    webContentsDebuggingEnabled: false,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 600,
      launchAutoHide: true,
      backgroundColor: '#0e0e11',
      showSpinner: false,
    },
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#0e0e11',
      overlaysWebView: true,
    },
  },
};

export default config;
