import { describe, it, expect, vi, afterEach } from 'vitest';
import { Capacitor } from '@capacitor/core';
import { BleClient, type ScanResult } from '@capacitor-community/bluetooth-le';
import {
  BluetoothScaleService,
  BluetoothAdvertisingEventLike,
  CHROME_EXPERIMENTAL_FLAG_URL
} from '../bluetooth';
import { OKOK_MANUFACTURER_IDS } from '../decoder';
import { BleDiagnosticPacket, BluetoothReading, BluetoothStatus } from '../../types';

const originalNavigator = globalThis.navigator;

const mockNavigatorBluetooth = (bt: Record<string, unknown> | undefined) => {
  Object.defineProperty(globalThis, 'navigator', {
    value: bt ? { bluetooth: bt, userAgent: 'Mozilla/5.0 Android Chrome' } : { userAgent: 'Mozilla/5.0' },
    configurable: true,
    writable: true
  });
};

describe('BluetoothScaleService - Scanner Passivo BLE (requestLEScan)', () => {
  afterEach(() => {
    Object.defineProperty(globalThis, 'navigator', {
      value: originalNavigator,
      configurable: true,
      writable: true
    });
    vi.restoreAllMocks();
  });

  it('deve detectar suporte a requestLEScan corretamente', () => {
    mockNavigatorBluetooth({ requestDevice: vi.fn() });
    expect(BluetoothScaleService.isSupported()).toBe(true);
    expect(BluetoothScaleService.isPassiveScanSupported()).toBe(false);

    mockNavigatorBluetooth({ requestDevice: vi.fn(), requestLEScan: vi.fn() });
    expect(BluetoothScaleService.isPassiveScanSupported()).toBe(true);
  });

  it('deve lançar erro orientando ativação da flag quando requestLEScan não estiver disponível', async () => {
    mockNavigatorBluetooth({ requestDevice: vi.fn() });
    const service = new BluetoothScaleService();

    await expect(service.startPassiveScan()).rejects.toThrow(CHROME_EXPERIMENTAL_FLAG_URL);
    expect(service.getStatus()).toBe('error');
  });

  it('deve iniciar scanner passivo, decodificar pacote OKOK V20 e emitir diagnóstico', async () => {
    const listeners = new Map<string, (e: Event) => void>();
    const stopMock = vi.fn();
    const requestLEScanMock = vi.fn().mockResolvedValue({ active: true, stop: stopMock });

    mockNavigatorBluetooth({
      requestLEScan: requestLEScanMock,
      addEventListener: vi.fn((type: string, fn: (e: Event) => void) => {
        listeners.set(type, fn);
      }),
      removeEventListener: vi.fn((type: string) => {
        listeners.delete(type);
      })
    });

    const service = new BluetoothScaleService();
    const readings: BluetoothReading[] = [];
    const diagnostics: BleDiagnosticPacket[] = [];
    const statuses: BluetoothStatus[] = [];

    service.onReading((r) => readings.push(r));
    service.onDiagnosticPacket((d) => diagnostics.push(d));
    service.onStatusChange((s) => statuses.push(s));

    await service.startPassiveScan();

    expect(requestLEScanMock).toHaveBeenCalledWith({
      acceptAllAdvertisements: true,
      keepRepeatedDevices: true
    });
    expect(service.getConnectionMode()).toBe('broadcast');
    expect(statuses).toContain('measuring');

    // Simular pacote OKOK V20 estabilizado (72.4 kg, 512 ohms)
    const payload = new Uint8Array([
      0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
      0x01, // Final/stabilized
      0x00,
      0x02, 0xD4, // 72.4 kg
      0x14, 0x00, // 512 ohms
      0x33
    ]);
    const manufacturerData = new Map<number, DataView>([
      [OKOK_MANUFACTURER_IDS.V20, new DataView(payload.buffer)]
    ]);

    const handler = listeners.get('advertisementreceived');
    expect(handler).toBeDefined();

    handler!({
      device: { id: 'scale-1', name: 'OKOK-Scale' },
      rssi: -58,
      manufacturerData
    } as unknown as Event);

    expect(readings).toHaveLength(1);
    expect(readings[0].weightKg).toBe(72.4);
    expect(readings[0].impedanceOhms).toBe(512);
    expect(readings[0].isStabilized).toBe(true);
    expect(readings[0].protocol).toBe('broadcast-lescan');
    expect(service.getStatus()).toBe('stabilized');

    expect(diagnostics).toHaveLength(1);
    expect(diagnostics[0].companyIdHex).toBe('0x20CA');
    expect(diagnostics[0].decodedWeightKg).toBe(72.4);
    expect(diagnostics[0].rssi).toBe(-58);

    // Ao desconectar, deve parar o scan e remover o listener
    service.disconnect();
    expect(stopMock).toHaveBeenCalledTimes(1);
    expect(listeners.has('advertisementreceived')).toBe(false);
    expect(service.getStatus()).toBe('disconnected');
  });

  it('deve registrar pacotes desconhecidos no diagnóstico sem emitir leitura inválida', () => {
    const service = new BluetoothScaleService();
    const readings: BluetoothReading[] = [];
    const diagnostics: BleDiagnosticPacket[] = [];

    service.onReading((r) => readings.push(r));
    service.onDiagnosticPacket((d) => diagnostics.push(d));

    const unknownPayload = new Uint8Array([0x01, 0x02, 0x03, 0x04]);
    const event = {
      device: { name: 'Outro Dispositivo' },
      rssi: -75,
      manufacturerData: new Map<number, DataView>([
        [0x004C, new DataView(unknownPayload.buffer)]
      ])
    } as unknown as BluetoothAdvertisingEventLike;

    const result = service.handleAdvertisementEvent(event);
    expect(result).toBeNull();
    expect(readings).toHaveLength(0);
    expect(diagnostics).toHaveLength(1);
    expect(diagnostics[0].companyIdHex).toBe('0x004C');
    expect(diagnostics[0].decodedWeightKg).toBeUndefined();
  });
});

describe('BluetoothScaleService - Adaptador BLE Nativo (Capacitor)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('deve reportar isSupported e isPassiveScanSupported como true em plataforma nativa', () => {
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true);

    expect(BluetoothScaleService.isNativePlatform()).toBe(true);
    expect(BluetoothScaleService.isSupported()).toBe(true);
    expect(BluetoothScaleService.isPassiveScanSupported()).toBe(true);
  });

  it('deve inicializar BleClient, escanear e decodificar payload real OKOK C0 (0x89C0)', async () => {
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true);
    const initSpy = vi.spyOn(BleClient, 'initialize').mockResolvedValue();
    const stopSpy = vi.spyOn(BleClient, 'stopLEScan').mockResolvedValue();

    let capturedCallback: ((result: ScanResult) => void) | undefined;
    const scanSpy = vi
      .spyOn(BleClient, 'requestLEScan')
      .mockImplementation(async (_options, callback) => {
        capturedCallback = callback;
      });

    const service = new BluetoothScaleService();
    const readings: BluetoothReading[] = [];
    const diagnostics: BleDiagnosticPacket[] = [];

    service.onReading((r) => readings.push(r));
    service.onDiagnosticPacket((d) => diagnostics.push(d));

    await service.startPassiveScan();

    expect(initSpy).toHaveBeenCalledWith({ androidNeverForLocation: true });
    expect(scanSpy).toHaveBeenCalledWith({ allowDuplicates: true }, expect.any(Function));
    expect(capturedCallback).toBeDefined();

    // Payload real OKOK C0 (companyId 0x89C0 = 35264):
    // 27 8c 13 88 08 08 25 18 05 c0 5e d2 dd
    const c0Bytes = new Uint8Array([
      0x27, 0x8c, 0x13, 0x88, 0x08, 0x08, 0x25, 0x18, 0x05, 0xc0, 0x5e, 0xd2, 0xdd
    ]);

    capturedCallback!({
      device: { deviceId: 'AA:BB:CC:DD:EE:FF', name: 'OKOK-Scale-C0' },
      localName: 'OKOK-Scale-C0',
      rssi: -62,
      manufacturerData: {
        [String(0x89C0)]: new DataView(c0Bytes.buffer)
      }
    });

    expect(readings).toHaveLength(1);
    expect(readings[0].weightKg).toBeGreaterThan(0);
    expect(readings[0].protocol).toBe('broadcast-lescan');
    expect(readings[0].deviceName).toBe('OKOK-Scale-C0');

    expect(diagnostics).toHaveLength(1);
    expect(diagnostics[0].companyIdHex).toBe('0x89C0');
    expect(diagnostics[0].decodedWeightKg).toBe(readings[0].weightKg);
    expect(diagnostics[0].rssi).toBe(-62);

    service.disconnect();
    expect(stopSpy).toHaveBeenCalledTimes(1);
    expect(service.getStatus()).toBe('disconnected');
  });
});
