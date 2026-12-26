import { Capacitor } from '@capacitor/core';
import { BleClient, ScanResult } from '@capacitor-community/bluetooth-le';
import { BleDiagnosticPacket, BluetoothReading, BluetoothStatus, UserProfile } from '../types';
import {
  decodeScalePacket,
  decodeOkOkAdvertisement,
  decodeChipseaGattFrame,
  buildChipseaUserSync,
  OKOK_MANUFACTURER_IDS
} from './decoder';

export type BluetoothConnectionMode = 'broadcast' | 'gatt' | 'simulation' | 'idle';

export interface BluetoothLEScanHandle {
  active: boolean;
  stop: () => void;
}

export interface BluetoothAdvertisingEventLike extends Event {
  device?: {
    id?: string;
    name?: string;
  };
  name?: string;
  rssi?: number;
  manufacturerData?: Map<number, DataView>;
  serviceData?: Map<string | number, DataView>;
}

export const CHROME_EXPERIMENTAL_FLAG_URL =
  'chrome://flags/#enable-experimental-web-platform-features';

export const ANDROID_APK_RELEASES_URL =
  'https://github.com/ApenasGabs/smart-scale-pwa/releases/latest/download/SmartScale-android.apk';

const parseCompanyIdKey = (key: string): number | null => {
  const trimmed = key.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('0x') || trimmed.startsWith('0X')) {
    const parsed = Number.parseInt(trimmed, 16);
    return Number.isNaN(parsed) ? null : parsed;
  }
  const asDecimal = Number(trimmed);
  if (Number.isInteger(asDecimal) && asDecimal >= 0) {
    return asDecimal;
  }
  const asHex = Number.parseInt(trimmed, 16);
  return Number.isNaN(asHex) ? null : asHex;
};

const toDataView = (value: DataView | Uint8Array | ArrayBuffer): DataView => {
  if (value instanceof DataView) return value;
  if (value instanceof ArrayBuffer) return new DataView(value);
  return new DataView(value.buffer, value.byteOffset, value.byteLength);
};

export const convertCapacitorScanResult = (result: ScanResult): BluetoothAdvertisingEventLike => {
  const manufacturerData = new Map<number, DataView>();
  if (result.manufacturerData) {
    for (const [key, rawView] of Object.entries(result.manufacturerData)) {
      const companyId = parseCompanyIdKey(key);
      if (companyId !== null && rawView) {
        manufacturerData.set(companyId, toDataView(rawView as DataView | Uint8Array | ArrayBuffer));
      }
    }
  }

  const serviceData = new Map<string | number, DataView>();
  if (result.serviceData) {
    for (const [uuid, rawView] of Object.entries(result.serviceData)) {
      if (rawView) {
        serviceData.set(uuid, toDataView(rawView as DataView | Uint8Array | ArrayBuffer));
      }
    }
  }

  const resolvedName = result.device?.name || result.localName;
  return {
    device: {
      id: result.device?.deviceId,
      name: resolvedName
    },
    name: resolvedName,
    rssi: result.rssi,
    manufacturerData: manufacturerData.size > 0 ? manufacturerData : undefined,
    serviceData: serviceData.size > 0 ? serviceData : undefined
  } as BluetoothAdvertisingEventLike;
};

const dataViewToHex = (dataView: DataView): string => {
  const bytes: string[] = [];
  for (let i = 0; i < dataView.byteLength; i++) {
    bytes.push(dataView.getUint8(i).toString(16).padStart(2, '0'));
  }
  return bytes.join(' ');
};

const formatCompanyIdHex = (companyId: number): string =>
  `0x${(companyId & 0xFFFF).toString(16).toUpperCase().padStart(4, '0')}`;

export class BluetoothScaleService {
  private device: BluetoothDevice | null = null;
  private server: BluetoothRemoteGATTServer | null = null;
  private characteristic: BluetoothRemoteGATTCharacteristic | null = null;
  private status: BluetoothStatus = 'disconnected';
  private connectionMode: BluetoothConnectionMode = 'idle';
  private deviceName: string = '';
  private userProfile: UserProfile | null = null;
  private advertisementAbortController: AbortController | null = null;
  private activeLEScan: BluetoothLEScanHandle | null = null;
  private nativeScanActive = false;
  private boundGlobalAdvertisementHandler: ((event: Event) => void) | null = null;
  private onStatusChangeCallback: ((status: BluetoothStatus) => void) | null = null;
  private onReadingCallback: ((reading: BluetoothReading) => void) | null = null;
  private onDiagnosticCallback: ((packet: BleDiagnosticPacket) => void) | null = null;
  private simulationInterval: number | null = null;
  private packetCounter = 0;

  public static isNativePlatform(): boolean {
    return Capacitor.isNativePlatform();
  }

  public static isSupported(): boolean {
    if (BluetoothScaleService.isNativePlatform()) return true;
    return typeof navigator !== 'undefined' && 'bluetooth' in navigator && !!navigator.bluetooth;
  }

  public static isPassiveScanSupported(): boolean {
    if (BluetoothScaleService.isNativePlatform()) return true;
    if (!BluetoothScaleService.isSupported()) return false;
    return typeof navigator.bluetooth.requestLEScan === 'function';
  }

  public static isIOS(): boolean {
    if (typeof navigator === 'undefined') return false;
    return /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  }

  public static isAndroid(): boolean {
    if (typeof navigator === 'undefined') return false;
    return /Android/i.test(navigator.userAgent);
  }

  public setUserProfile(profile: UserProfile): void {
    this.userProfile = profile;
  }

  public onStatusChange(callback: (status: BluetoothStatus) => void): void {
    this.onStatusChangeCallback = callback;
  }

  public onReading(callback: (reading: BluetoothReading) => void): void {
    this.onReadingCallback = callback;
  }

  public onDiagnosticPacket(callback: (packet: BleDiagnosticPacket) => void): void {
    this.onDiagnosticCallback = callback;
  }

  private setStatus(newStatus: BluetoothStatus): void {
    this.status = newStatus;
    if (this.onStatusChangeCallback) {
      this.onStatusChangeCallback(newStatus);
    }
  }

  public getStatus(): BluetoothStatus {
    return this.status;
  }

  public getCharacteristic(): BluetoothRemoteGATTCharacteristic | null {
    return this.characteristic;
  }

  public getConnectionMode(): BluetoothConnectionMode {
    return this.connectionMode;
  }

  public getDeviceName(): string {
    return this.deviceName;
  }

  private emitDiagnostic(packet: Omit<BleDiagnosticPacket, 'id' | 'timestamp'>): void {
    if (!this.onDiagnosticCallback) return;
    this.packetCounter += 1;
    this.onDiagnosticCallback({
      ...packet,
      id: `pkt-${Date.now()}-${this.packetCounter}`,
      timestamp: new Date().toLocaleTimeString('pt-BR', { hour12: false })
    });
  }

  /**
   * Processa um evento `advertisementreceived` (usado tanto no Scanner Passivo quanto no watchAdvertisements)
   */
  public handleAdvertisementEvent(
    event: BluetoothAdvertisingEventLike,
    protocolLabel: 'broadcast-lescan' | 'broadcast-okok' = 'broadcast-lescan'
  ): BluetoothReading | null {
    const advName = event.device?.name || event.name || 'Sem nome (OEM)';
    const rssi = typeof event.rssi === 'number' ? event.rssi : undefined;
    let matchedReading: BluetoothReading | null = null;

    if (event.manufacturerData && event.manufacturerData.size > 0) {
      event.manufacturerData.forEach((dataView, companyId) => {
        const companyIdHex = formatCompanyIdHex(companyId);
        const rawHex = dataViewToHex(dataView);
        const reading = decodeOkOkAdvertisement(companyId, dataView);

        this.emitDiagnostic({
          deviceName: advName,
          rssi,
          companyIdHex,
          rawHex,
          decodedWeightKg: reading && reading.weightKg > 0 ? reading.weightKg : undefined,
          matchedProtocol: reading && reading.weightKg > 0 ? protocolLabel : undefined
        });

        if (reading && reading.weightKg > 0) {
          matchedReading = reading;
          this.connectionMode = 'broadcast';
          this.deviceName =
            event.device?.name || event.name || `Balança OKOK (${companyIdHex})`;
          this.setStatus(reading.isStabilized ? 'stabilized' : 'measuring');
          if (this.onReadingCallback) {
            this.onReadingCallback({
              ...reading,
              deviceName: this.deviceName,
              protocol: protocolLabel
            });
          }
        }
      });
    }

    if (event.serviceData && event.serviceData.size > 0) {
      event.serviceData.forEach((dataView, uuid) => {
        const uuidStr = String(uuid);
        const rawHex = dataViewToHex(dataView);
        let decodedWeightKg: number | undefined;
        let matchedProtocol: string | undefined;

        // Suporte a broadcast de Weight Scale Service padrão (0x181D)
        if (uuidStr.toLowerCase().includes('181d') && dataView.byteLength >= 3) {
          const bytes: number[] = [];
          for (let i = 0; i < dataView.byteLength; i++) {
            bytes.push(dataView.getUint8(i));
          }
          const stdReading = decodeScalePacket(bytes);
          if (stdReading.weightKg > 0) {
            decodedWeightKg = stdReading.weightKg;
            matchedProtocol = 'broadcast-sig-181d';
            matchedReading = stdReading;
            this.connectionMode = 'broadcast';
            this.deviceName = event.device?.name || event.name || 'Balança BLE (0x181D)';
            this.setStatus(stdReading.isStabilized ? 'stabilized' : 'measuring');
            if (this.onReadingCallback) {
              this.onReadingCallback({
                ...stdReading,
                deviceName: this.deviceName,
                protocol: 'broadcast-sig-181d'
              });
            }
          }
        }

        this.emitDiagnostic({
          deviceName: advName,
          rssi,
          serviceUuid: uuidStr,
          rawHex,
          decodedWeightKg,
          matchedProtocol
        });
      });
    }

    return matchedReading;
  }

  /**
   * Scanner Passivo BLE (Web Bluetooth Scanning API)
   * Necessário para balanças OKOK / Chipsea que transmitem pacotes não-conectáveis (ADV_NONCONN_IND)
   * e por isso nunca aparecem no seletor padrão navigator.bluetooth.requestDevice().
   */
  public async startPassiveScan(): Promise<void> {
    if (BluetoothScaleService.isNativePlatform()) {
      this.stopSimulation();
      this.stopPassiveScan();

      try {
        this.setStatus('scanning');
        await BleClient.initialize({ androidNeverForLocation: true });
        await BleClient.requestLEScan({ allowDuplicates: true }, (result: ScanResult) => {
          this.handleAdvertisementEvent(
            convertCapacitorScanResult(result),
            'broadcast-lescan'
          );
        });

        this.nativeScanActive = true;
        this.connectionMode = 'broadcast';
        this.deviceName = 'Escutando Broadcast BLE (Android)...';
        this.setStatus('measuring');
        return;
      } catch (err: unknown) {
        this.stopPassiveScan();
        this.setStatus('error');
        throw err;
      }
    }

    if (!BluetoothScaleService.isSupported()) {
      this.setStatus('unsupported');
      throw new Error('Web Bluetooth não é suportado neste navegador.');
    }

    if (!BluetoothScaleService.isPassiveScanSupported()) {
      this.setStatus('error');
      throw new Error(
        `Scanner Passivo BLE indisponível. Ative a flag ${CHROME_EXPERIMENTAL_FLAG_URL} no Chrome e reinicie o navegador.`
      );
    }

    this.stopSimulation();
    this.stopPassiveScan();

    try {
      this.setStatus('scanning');
      const bt = navigator.bluetooth;

      const handler = (event: Event) => {
        this.handleAdvertisementEvent(
          event as BluetoothAdvertisingEventLike,
          'broadcast-lescan'
        );
      };

      this.boundGlobalAdvertisementHandler = handler;
      bt.addEventListener('advertisementreceived', handler);

      const scan = await bt.requestLEScan({
        acceptAllAdvertisements: true,
        keepRepeatedDevices: true
      });

      this.activeLEScan = scan;
      this.connectionMode = 'broadcast';
      this.deviceName = 'Escutando Broadcast BLE...';
      this.setStatus('measuring');
    } catch (err: unknown) {
      this.stopPassiveScan();
      this.setStatus('error');
      throw err;
    }
  }

  public stopPassiveScan(): void {
    if (this.nativeScanActive) {
      this.nativeScanActive = false;
      void BleClient.stopLEScan().catch(() => {
        // Ignora erro caso o scan nativo já tenha sido encerrado
      });
    }

    if (this.activeLEScan) {
      try {
        if (this.activeLEScan.active) {
          this.activeLEScan.stop();
        }
      } catch {
        // Ignora erro caso o scan já tenha sido encerrado pelo navegador
      }
      this.activeLEScan = null;
    }

    if (this.boundGlobalAdvertisementHandler && BluetoothScaleService.isSupported()) {
      navigator.bluetooth.removeEventListener(
        'advertisementreceived',
        this.boundGlobalAdvertisementHandler
      );
      this.boundGlobalAdvertisementHandler = null;
    }
  }

  public async connect(): Promise<void> {
    if (!BluetoothScaleService.isSupported()) {
      this.setStatus('unsupported');
      throw new Error('Web Bluetooth não é suportado neste navegador. Se estiver no iOS, utilize o app Bluefy.');
    }

    this.stopSimulation();
    this.stopPassiveScan();

    try {
      this.setStatus('scanning');

      const optionalServices = [
        0xFFF0,
        '0000fff0-0000-1000-8000-00805f9b34fb',
        0xFFE0,
        '0000ffe0-0000-1000-8000-00805f9b34fb',
        0x181D, // Weight Scale Service standard
        '0000181d-0000-1000-8000-00805f9b34fb',
        0x181B, // Body Composition Service standard
        '0000181b-0000-1000-8000-00805f9b34fb',
        0x180F, // Battery Level
        '0000180f-0000-1000-8000-00805f9b34fb',
        0x180A  // Device Information
      ];

      const optionalManufacturerData = [
        OKOK_MANUFACTURER_IDS.V20,
        OKOK_MANUFACTURER_IDS.V11,
        OKOK_MANUFACTURER_IDS.VF0,
        OKOK_MANUFACTURER_IDS.V26,
        OKOK_MANUFACTURER_IDS.V10,
        OKOK_MANUFACTURER_IDS.C0_LOW_BYTE
      ];

      // Busca universal com acceptAllDevices para não filtrar nomes OEM/nameless
      let device: BluetoothDevice;
      try {
        device = await navigator.bluetooth.requestDevice({
          acceptAllDevices: true,
          optionalServices,
          optionalManufacturerData
        });
      } catch (reqErr: unknown) {
        // Fallback para navegadores que não suportam optionalManufacturerData no requestDevice
        if (reqErr instanceof TypeError || (reqErr instanceof Error && reqErr.name === 'TypeError')) {
          device = await navigator.bluetooth.requestDevice({
            acceptAllDevices: true,
            optionalServices
          });
        } else {
          throw reqErr;
        }
      }

      this.device = device;
      this.deviceName = device.name || 'Balança BLE (OKOK)';

      this.device.addEventListener('gattserverdisconnected', () => {
        // Se a balança for broadcast-only, desconexão do GATT é esperada
        if (this.connectionMode === 'broadcast') {
          return;
        }
        this.setStatus('disconnected');
        this.server = null;
        this.characteristic = null;
        this.connectionMode = 'idle';
      });

      // 1. Tentar escuta de BLE Advertisements (Broadcast Mode)
      let watchingAdvertisements = false;
      const deviceWithAdv = device as BluetoothDevice & {
        watchAdvertisements?: (options?: { signal: AbortSignal }) => Promise<void>;
      };

      if (typeof deviceWithAdv.watchAdvertisements === 'function') {
        try {
          this.advertisementAbortController = new AbortController();
          await deviceWithAdv.watchAdvertisements({ signal: this.advertisementAbortController.signal });
          watchingAdvertisements = true;

          device.addEventListener('advertisementreceived', (event: Event) => {
            this.handleAdvertisementEvent(
              event as BluetoothAdvertisingEventLike,
              'broadcast-okok'
            );
          });
        } catch {
          watchingAdvertisements = false;
        }
      }

      // 2. Tentar conexão GATT ativa (Chipsea / Standard)
      this.setStatus('connecting');
      let gattSuccess = false;

      try {
        const server = await device.gatt?.connect();
        if (server && server.connected) {
          this.server = server;
          await this.setupGattServices(server);
          gattSuccess = true;
          this.connectionMode = 'gatt';
          this.setStatus('connected');
        }
      } catch {
        gattSuccess = false;
      }

      // Se o GATT falhou mas a escuta de anúncios está ativa, permanece aguardando a pesagem em modo broadcast
      if (!gattSuccess && watchingAdvertisements) {
        this.connectionMode = 'broadcast';
        this.setStatus('measuring');
        return;
      }

      if (!gattSuccess && !watchingAdvertisements) {
        throw new Error('Não foi possível conectar ao GATT da balança nem iniciar a escuta de broadcasts.');
      }
    } catch (err: unknown) {
      this.setStatus('error');
      throw err;
    }
  }

  private async setupGattServices(server: BluetoothRemoteGATTServer): Promise<void> {
    // 1. Tentar serviço proprietário Chipsea 0xFFF0
    let chipseaService: BluetoothRemoteGATTService | null = null;
    try {
      chipseaService = await server.getPrimaryService(0xFFF0);
    } catch {
      try {
        chipseaService = await server.getPrimaryService('0000fff0-0000-1000-8000-00805f9b34fb');
      } catch {
        chipseaService = null;
      }
    }

    if (chipseaService) {
      // Característica RX (0xFFF1) para receber medições
      let rxChar: BluetoothRemoteGATTCharacteristic | null = null;
      try {
        rxChar = await chipseaService.getCharacteristic(0xFFF1);
      } catch {
        rxChar = await chipseaService.getCharacteristic('0000fff1-0000-1000-8000-00805f9b34fb');
      }

      if (rxChar) {
        this.characteristic = rxChar;
        await rxChar.startNotifications();
        rxChar.addEventListener('characteristicvaluechanged', (e: Event) => {
          const target = e.target as unknown as { value: DataView };
          if (target && target.value) {
            this.handleChipseaGattData(target.value);
          }
        });
      }

      // Característica TX (0xFFF2) para enviar sincronização de relógio e usuário
      try {
        let txChar: BluetoothRemoteGATTCharacteristic | null = null;
        try {
          txChar = await chipseaService.getCharacteristic(0xFFF2);
        } catch {
          txChar = await chipseaService.getCharacteristic('0000fff2-0000-1000-8000-00805f9b34fb');
        }

        if (txChar) {
          const syncPacket = buildChipseaUserSync(this.userProfile || undefined);
          const txWithMethod = txChar as BluetoothRemoteGATTCharacteristic & {
            writeValueWithoutResponse?: (data: BufferSource) => Promise<void>;
          };
          const syncBuffer = syncPacket as unknown as BufferSource;
          if (typeof txWithMethod.writeValueWithoutResponse === 'function') {
            await txWithMethod.writeValueWithoutResponse(syncBuffer);
          } else {
            await txChar.writeValue(syncBuffer);
          }
        }
      } catch {
        // Envio de sincronização opcional se a balança já estiver em streaming
      }

      return;
    }

    // 2. Tentar serviço padrão Bluetooth SIG (0x181D ou 0x181B)
    let stdService: BluetoothRemoteGATTService | null = null;
    try {
      stdService = await server.getPrimaryService(0x181D);
    } catch {
      try {
        stdService = await server.getPrimaryService(0x181B);
      } catch {
        const services = await server.getPrimaryServices();
        if (services.length > 0) stdService = services[0];
      }
    }

    if (stdService) {
      const characteristics = await stdService.getCharacteristics();
      const notifyChar = characteristics.find(c => c.properties.notify || c.properties.indicate) || characteristics[0];

      if (notifyChar) {
        this.characteristic = notifyChar;
        await notifyChar.startNotifications();
        notifyChar.addEventListener('characteristicvaluechanged', (e: Event) => {
          const target = e.target as unknown as { value: DataView };
          if (target && target.value) {
            this.parseScaleData(target.value);
          }
        });
      }
    }
  }

  private handleChipseaGattData(dataView: DataView): void {
    if (dataView.byteLength < 5) return;

    const bytes: number[] = [];
    for (let i = 0; i < dataView.byteLength; i++) {
      bytes.push(dataView.getUint8(i));
    }

    const reading = decodeChipseaGattFrame(bytes);
    this.emitDiagnostic({
      deviceName: this.deviceName || 'GATT Chipsea',
      serviceUuid: '0xFFF0/0xFFF1',
      rawHex: dataViewToHex(dataView),
      decodedWeightKg: reading && reading.weightKg > 0 ? reading.weightKg : undefined,
      matchedProtocol: reading && reading.weightKg > 0 ? 'gatt-chipsea' : undefined
    });

    if (reading && reading.weightKg > 0) {
      this.setStatus(reading.isStabilized ? 'stabilized' : 'measuring');
      if (this.onReadingCallback) {
        this.onReadingCallback({
          ...reading,
          deviceName: this.deviceName,
          protocol: 'gatt-chipsea'
        });
      }
    }
  }

  private parseScaleData(dataView: DataView): void {
    if (dataView.byteLength < 4) return;

    const bytes: number[] = [];
    for (let i = 0; i < dataView.byteLength; i++) {
      bytes.push(dataView.getUint8(i));
    }

    const reading = decodeScalePacket(bytes);
    this.emitDiagnostic({
      deviceName: this.deviceName || 'GATT Standard',
      serviceUuid: '0x181D/0x181B',
      rawHex: dataViewToHex(dataView),
      decodedWeightKg: reading.weightKg > 0 ? reading.weightKg : undefined,
      matchedProtocol: reading.weightKg > 0 ? 'gatt-standard' : undefined
    });

    if (reading.weightKg > 0) {
      this.setStatus(reading.isStabilized ? 'stabilized' : 'measuring');
      if (this.onReadingCallback) {
        this.onReadingCallback({
          ...reading,
          deviceName: this.deviceName,
          protocol: 'gatt-standard'
        });
      }
    }
  }

  public disconnect(): void {
    this.stopSimulation();
    this.stopPassiveScan();

    if (this.advertisementAbortController) {
      this.advertisementAbortController.abort();
      this.advertisementAbortController = null;
    }

    if (this.server && this.server.connected) {
      this.server.disconnect();
    } else if (this.device && this.device.gatt?.connected) {
      this.device.gatt.disconnect();
    }

    this.device = null;
    this.server = null;
    this.characteristic = null;
    this.connectionMode = 'idle';
    this.setStatus('disconnected');
  }

  /**
   * Simulador de Medição para testes em desktop ou navegadores sem balança física
   */
  public startSimulation(targetWeight = 72.4): void {
    this.stopSimulation();
    this.stopPassiveScan();
    this.connectionMode = 'simulation';
    this.deviceName = 'Simulador de Balança';
    this.setStatus('measuring');

    let current = Number((targetWeight - 1.5).toFixed(1));
    let steps = 0;

    this.simulationInterval = window.setInterval(() => {
      steps++;
      const jitter = (Math.random() * 0.4) - 0.15;
      current = Number((current + jitter).toFixed(1));

      if (steps < 8) {
        if (this.onReadingCallback) {
          this.onReadingCallback({
            weightKg: Math.max(20, current),
            isStabilized: false,
            deviceName: this.deviceName,
            protocol: 'simulation'
          });
        }
      } else {
        this.stopSimulation();
        this.setStatus('stabilized');
        if (this.onReadingCallback) {
          this.onReadingCallback({
            weightKg: targetWeight,
            impedanceOhms: 512,
            isStabilized: true,
            rawBytes: 'ca 10 02 02 d4 02 00 96',
            deviceName: this.deviceName,
            protocol: 'simulation'
          });
        }
      }
    }, 400);
  }

  public stopSimulation(): void {
    if (this.simulationInterval !== null) {
      clearInterval(this.simulationInterval);
      this.simulationInterval = null;
    }
  }
}

export const scaleService = new BluetoothScaleService();
