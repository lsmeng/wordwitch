import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.geoclaw.wordwitch',
  appName: 'Wordwitch',
  webDir: 'dist',
  backgroundColor: '#1a1420',
  zoomEnabled: false,
  plugins: {
    SystemBars: {
      insetsHandling: 'disable',
      style: 'DARK',
    },
  },
};

export default config;
