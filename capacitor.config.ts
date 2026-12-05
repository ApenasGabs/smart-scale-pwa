import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'dev.apenasgabs.smartscale',
  appName: 'SmartScale',
  webDir: 'dist',
  android: {
    allowMixedContent: false
  },
  plugins: {
    BluetoothLe: {
      displayStrings: {
        scanning: 'Procurando balança BLE...',
        cancel: 'Cancelar',
        availableDevices: 'Dispositivos disponíveis',
        noDeviceFound: 'Nenhuma balança encontrada'
      }
    },
    LocalNotifications: {
      iconColor: '#0d9488'
    }
  }
};

export default config;
