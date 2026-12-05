import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'dev.apenasgabs.smartscale',
  appName: 'SmartScale',
  webDir: 'dist',
  server: {
    androidScheme: 'https'
  },
  plugins: {
    CapacitorUpdater: {
      autoUpdate: false
    },
    BluetoothLe: {
      displayStrings: {
        scanning: 'Procurando balança BLE...',
        cancel: 'Cancelar',
        availableDevices: 'Balanças disponíveis',
        noDeviceFound: 'Nenhuma balança encontrada'
      }
    },
    LocalNotifications: {
      iconColor: '#14b8a6'
    }
  }
};

export default config;
