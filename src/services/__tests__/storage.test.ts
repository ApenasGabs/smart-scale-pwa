import { describe, it, expect, beforeEach } from 'vitest';
import {
  buildOkokImportBanner,
  extractOkokDateRange,
  OKOK_CSV_HEADERS,
  StorageService
} from '../storage';
import { calculateMetrics } from '../bioimpedance';
import { MeasurementRecord, UserProfile } from '../../types';

class MemoryStorage implements Storage {
  private store = new Map<string, string>();
  get length(): number {
    return this.store.size;
  }
  clear(): void {
    this.store.clear();
  }
  getItem(key: string): string | null {
    return this.store.get(key) ?? null;
  }
  key(index: number): string | null {
    return Array.from(this.store.keys())[index] ?? null;
  }
  removeItem(key: string): void {
    this.store.delete(key);
  }
  setItem(key: string, value: string): void {
    this.store.set(key, String(value));
  }
}

const createBiffRecord = (opcode: number, payload: Uint8Array): Uint8Array => {
  const out = new Uint8Array(4 + payload.length);
  const view = new DataView(out.buffer);
  view.setUint16(0, opcode, true);
  view.setUint16(2, payload.length, true);
  out.set(payload, 4);
  return out;
};

const encodeBiff8String = (text: string): Uint8Array => {
  const bytes = new Uint8Array(3 + text.length);
  const view = new DataView(bytes.buffer);
  view.setUint16(0, text.length, true);
  bytes[2] = 0x00; // compressed 8-bit
  for (let i = 0; i < text.length; i++) {
    bytes[3 + i] = text.charCodeAt(i) & 0xff;
  }
  return bytes;
};

const concatUint8 = (chunks: Uint8Array[]): Uint8Array => {
  const total = chunks.reduce((acc, c) => acc + c.length, 0);
  const out = new Uint8Array(total);
  let pos = 0;
  for (const c of chunks) {
    out.set(c, pos);
    pos += c.length;
  }
  return out;
};

/**
 * Gera um arquivo .xls binario OLE2/BIFF8 sintetico real para testes de parser.
 */
const buildSyntheticOle2Xls = (rows: Array<Array<string | number>>): Uint8Array => {
  const sstStrings: string[] = [];
  const sstIndexMap = new Map<string, number>();
  const getSstIndex = (s: string): number => {
    const existing = sstIndexMap.get(s);
    if (existing !== undefined) return existing;
    const idx = sstStrings.length;
    sstStrings.push(s);
    sstIndexMap.set(s, idx);
    return idx;
  };

  for (const row of rows) {
    for (const cell of row) {
      if (typeof cell === 'string') {
        getSstIndex(cell);
      }
    }
  }

  // BOF Workbook Globals (0x0809)
  const bofGlobalsPayload = new Uint8Array(16);
  const bofGlobalsView = new DataView(bofGlobalsPayload.buffer);
  bofGlobalsView.setUint16(0, 0x0600, true);
  bofGlobalsView.setUint16(2, 0x0005, true);

  // SST (0x00FC) + optional CONTINUE (0x003C)
  const sstHeader = new Uint8Array(8);
  const sstHeaderView = new DataView(sstHeader.buffer);
  sstHeaderView.setUint32(0, sstStrings.length, true);
  sstHeaderView.setUint32(4, sstStrings.length, true);
  const encodedStrings = sstStrings.map(encodeBiff8String);
  const firstHalfCount = Math.max(1, Math.floor(encodedStrings.length / 2));
  const sstPart1 = concatUint8([sstHeader, ...encodedStrings.slice(0, firstHalfCount)]);
  const sstPart2 = concatUint8(encodedStrings.slice(firstHalfCount));

  const eofRec = createBiffRecord(0x000a, new Uint8Array(0));

  // BOF Worksheet (0x0809)
  const bofSheetPayload = new Uint8Array(16);
  const bofSheetView = new DataView(bofSheetPayload.buffer);
  bofSheetView.setUint16(0, 0x0600, true);
  bofSheetView.setUint16(2, 0x0010, true);

  const cellRecords: Uint8Array[] = [];
  rows.forEach((row, rIdx) => {
    row.forEach((cell, cIdx) => {
      if (typeof cell === 'string') {
        const p = new Uint8Array(10);
        const pv = new DataView(p.buffer);
        pv.setUint16(0, rIdx, true);
        pv.setUint16(2, cIdx, true);
        pv.setUint32(6, getSstIndex(cell), true);
        cellRecords.push(createBiffRecord(0x00fd, p)); // LABELSST
      } else if (Number.isInteger(cell) && Math.abs(cell) < 100000) {
        // Testar RK inteiro (bit 1 = 1)
        const p = new Uint8Array(10);
        const pv = new DataView(p.buffer);
        pv.setUint16(0, rIdx, true);
        pv.setUint16(2, cIdx, true);
        pv.setUint32(6, ((cell << 2) | 0x02) >>> 0, true);
        cellRecords.push(createBiffRecord(0x027e, p)); // RK
      } else {
        const p = new Uint8Array(14);
        const pv = new DataView(p.buffer);
        pv.setUint16(0, rIdx, true);
        pv.setUint16(2, cIdx, true);
        pv.setFloat64(6, cell, true);
        cellRecords.push(createBiffRecord(0x0203, p)); // NUMBER
      }
    });
  });

  const workbookParts = [
    createBiffRecord(0x0809, bofGlobalsPayload),
    createBiffRecord(0x00fc, sstPart1),
    ...(sstPart2.length > 0 ? [createBiffRecord(0x003c, sstPart2)] : []),
    eofRec,
    createBiffRecord(0x0809, bofSheetPayload),
    ...cellRecords,
    eofRec
  ];
  const workbookStream = concatUint8(workbookParts);

  // Pad Workbook stream to >= 4096 bytes (above miniStreamCutoff) in 512-byte sectors
  const sectorSize = 512;
  const wbSectors = Math.max(8, Math.ceil(workbookStream.length / sectorSize));
  const paddedWb = new Uint8Array(wbSectors * sectorSize);
  paddedWb.set(workbookStream, 0);

  // Layout of sectors:
  // Sector 0: FAT
  // Sector 1: Directory
  // Sector 2..(2 + wbSectors - 1): Workbook
  const totalSectors = 2 + wbSectors;
  const fileBytes = new Uint8Array(512 + totalSectors * sectorSize);
  const hdrView = new DataView(fileBytes.buffer);

  // OLE2 Header
  const magic = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];
  magic.forEach((b, idx) => {
    fileBytes[idx] = b;
  });
  hdrView.setUint16(0x18, 0x003e, true);
  hdrView.setUint16(0x1a, 0x0003, true);
  hdrView.setUint16(0x1c, 0xfffe, true);
  hdrView.setUint16(0x1e, 9, true); // 512
  hdrView.setUint16(0x20, 6, true); // 64
  hdrView.setUint32(0x2c, 1, true); // 1 FAT sector
  hdrView.setUint32(0x30, 1, true); // first dir sector = 1
  hdrView.setUint32(0x38, 4096, true); // mini cutoff
  hdrView.setUint32(0x3c, 0xfffffffe, true);
  hdrView.setUint32(0x44, 0xfffffffe, true);
  hdrView.setUint32(0x4c, 0, true); // FAT sector 0
  for (let i = 1; i < 109; i++) {
    hdrView.setUint32(0x4c + i * 4, 0xffffffff, true);
  }

  // FAT sector (sector 0 -> file offset 512)
  const fatView = new DataView(fileBytes.buffer, 512, sectorSize);
  for (let i = 0; i < 128; i++) {
    fatView.setUint32(i * 4, 0xffffffff, true);
  }
  fatView.setUint32(0 * 4, 0xfffffffd, true); // FATSECT
  fatView.setUint32(1 * 4, 0xfffffffe, true); // Dir end
  for (let s = 0; s < wbSectors; s++) {
    const secIdx = 2 + s;
    fatView.setUint32(secIdx * 4, s === wbSectors - 1 ? 0xfffffffe : secIdx + 1, true);
  }

  // Directory sector (sector 1 -> file offset 1024)
  const dirOffset = 512 + sectorSize;
  const writeDirEntry = (
    entryIndex: number,
    name: string,
    objType: number,
    startSec: number,
    size: number
  ) => {
    const base = dirOffset + entryIndex * 128;
    const dv = new DataView(fileBytes.buffer, base, 128);
    for (let i = 0; i < name.length; i++) {
      dv.setUint16(i * 2, name.charCodeAt(i), true);
    }
    dv.setUint16(64, (name.length + 1) * 2, true);
    fileBytes[base + 66] = objType;
    dv.setUint32(116, startSec, true);
    dv.setUint32(120, size, true);
  };
  writeDirEntry(0, 'Root Entry', 5, 0xfffffffe, 0);
  writeDirEntry(1, 'Workbook', 2, 2, workbookStream.length);

  // Workbook bytes (sector 2+)
  fileBytes.set(paddedWb, 512 + 2 * sectorSize);
  return fileBytes;
};

describe('StorageService - Retrocompatibilidade, Exportação CSV 22 colunas e Importador OKOK', () => {
  const testUser: UserProfile = {
    id: 'user-gabriel',
    name: 'Gabriel',
    gender: 'male',
    heightCm: 186,
    birthDate: '1995-05-10',
    activityLevel: 'moderate',
    targetWeightKg: 75.0,
    createdAt: '2024-01-01T00:00:00.000Z'
  };

  beforeEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: new MemoryStorage(),
      configurable: true,
      writable: true
    });
    StorageService.saveUsers([testUser]);
    StorageService.setActiveUserId(testUser.id);
  });

  it('deve ler registros e usuários legados do localStorage sem quebrar', () => {
    const full = calculateMetrics(76.5, 510, testUser, new Date('2024-03-10T08:00:00.000Z'));
    const legacyRecord: MeasurementRecord = {
      id: 'legacy-rec-1',
      userId: testUser.id,
      timestamp: '2024-03-10T08:00:00.000Z',
      isStabilized: true,
      metrics: {
        weightKg: full.weightKg,
        bmi: full.bmi,
        bodyFatPercentage: full.bodyFatPercentage,
        fatMassKg: full.fatMassKg,
        leanBodyMassKg: full.leanBodyMassKg,
        muscleMassKg: full.muscleMassKg,
        waterPercentage: full.waterPercentage,
        waterLiters: full.waterLiters,
        visceralFat: full.visceralFat,
        boneMassKg: full.boneMassKg,
        bmrKcal: full.bmrKcal,
        metabolicAge: full.metabolicAge,
        proteinPercentage: full.proteinPercentage
      }
    };

    localStorage.setItem('smart_scale_measurements', JSON.stringify([legacyRecord]));
    const loaded = StorageService.getMeasurements(testUser.id);
    expect(loaded).toHaveLength(1);
    expect(loaded[0].profileSnapshot).toBeUndefined();
    expect(loaded[0].metrics.obesityPercentage).toBeUndefined();

    // JSON corrompido deve retornar fallback seguro
    localStorage.setItem('smart_scale_measurements', '{invalid-json');
    expect(StorageService.getMeasurements()).toEqual([]);

    localStorage.setItem('smart_scale_users', '{invalid-json');
    expect(StorageService.getUsers()).toHaveLength(1);
  });

  it('deve exportar CSV com todas as 22 colunas OKOK + visceral_fat e impedance_ohms (incluindo fallback legado)', () => {
    const completeTimestamp = '2026-12-04T07:57:19.000Z';
    const completeMetrics = calculateMetrics(101.0, 500, testUser, new Date(completeTimestamp));

    const completeRecord: MeasurementRecord = {
      id: 'rec-complete',
      userId: testUser.id,
      timestamp: completeTimestamp,
      isStabilized: true,
      metrics: completeMetrics,
      profileSnapshot: {
        age: 31,
        heightCm: 186,
        gender: 'male',
        targetWeightKg: 75.0
      }
    };

    const legacyRecord: MeasurementRecord = {
      id: 'rec-legacy',
      userId: testUser.id,
      timestamp: '2024-02-01T09:15:00.000Z',
      isStabilized: true,
      metrics: {
        weightKg: 80.0,
        bmi: completeMetrics.bmi,
        bodyFatPercentage: completeMetrics.bodyFatPercentage,
        fatMassKg: completeMetrics.fatMassKg,
        leanBodyMassKg: completeMetrics.leanBodyMassKg,
        muscleMassKg: completeMetrics.muscleMassKg,
        waterPercentage: completeMetrics.waterPercentage,
        waterLiters: completeMetrics.waterLiters,
        visceralFat: completeMetrics.visceralFat,
        boneMassKg: completeMetrics.boneMassKg,
        bmrKcal: completeMetrics.bmrKcal,
        metabolicAge: completeMetrics.metabolicAge,
        proteinPercentage: completeMetrics.proteinPercentage
      }
    };

    StorageService.saveMeasurement(legacyRecord);
    StorageService.saveMeasurement(completeRecord);

    const csv = StorageService.exportToCSV(testUser.id);
    const lines = csv.split('\n');
    expect(lines).toHaveLength(3);

    const headerCols = lines[0].split(',');
    expect(headerCols).toEqual([...OKOK_CSV_HEADERS]);
    expect(headerCols).toHaveLength(24);
    expect(headerCols).toContain('visceral_fat');
    expect(headerCols).toContain('impedance_ohms');

    const completeCols = lines[1].split(',');
    expect(completeCols).toHaveLength(24);
    expect(completeCols[2]).toBe('101');
    expect(completeCols[6]).toBe(String(completeMetrics.obesityPercentage.value));
    expect(completeCols[18]).toBe('31'); // age
    expect(completeCols[19]).toBe('186'); // height_cm
    expect(completeCols[20]).toBe('75'); // target_weight_kg
    expect(completeCols[21]).toBe('26'); // weight_goal_delta_kg
    expect(completeCols[22]).toBe(String(completeMetrics.visceralFat.value));
    expect(completeCols[23]).toBe('500');

    // Registro legado sem profileSnapshot e campos novos não pode quebrar
    const legacyCols = lines[2].split(',');
    expect(legacyCols).toHaveLength(24);
    expect(legacyCols[2]).toBe('80');
    expect(legacyCols[6]).toBe(''); // obesity_percentage ausente
    expect(legacyCols[18]).toBe(''); // age ausente
    expect(legacyCols[23]).toBe(''); // impedance_ohms ausente
  });

  it('deve importar CSV OKOK em português, reconstruir profileSnapshot/métricas faltantes e deduplicar por timestamp', () => {
    const csvOkok = [
      'Data;Tempo;Peso (Kg);IMC;Percentagem de Gordura (%);Peso da gordura (Kg);Obesidade (%);Registro de massa muscular (%);Peso da massa muscular (Kg);Percentual da massa muscular esquelética (%);Peso da massa muscular esquelética (Kg);Proteína (%);Água (%);Peso da água (Kg);Metabolismo (kcal);Ossos (Kg);Idade metabólica;LBM (Kg);Idade;Altura (cm);Peso objetivo (kg);Objetivo (kg)',
      '2026-12-04;07:57:19;101,0;29,2;32,1;32,4;36,1;63,5;64,1;35,2;35,6;16,4;47,0;47,5;2015;4,5;38;68,6;31;186;75,0;+26,0',
      '2020-08-15;08:10:00;84,0;24,3;20,5;17,2;13,2;74,9;62,9;42,0;35,3;18,1;56,9;47,8;1830;3,8;24;66,8;25;186;75,0;+9,0',
      // Linha duplicada dentro do próprio arquivo
      '2026-12-04;07:57:19;101,0;29,2;32,1;32,4;36,1;63,5;64,1;35,2;35,6;16,4;47,0;47,5;2015;4,5;38;68,6;31;186;75,0;+26,0'
    ].join('\n');

    const firstImport = StorageService.importFromOKOK(csvOkok, testUser);
    expect(firstImport.totalParsed).toBe(3);
    expect(firstImport.importedCount).toBe(2);
    expect(firstImport.skippedCount).toBe(1);
    expect(firstImport.invalidCount).toBe(0);

    const saved = StorageService.getMeasurements(testUser.id);
    expect(saved).toHaveLength(2);
    // Ordenação decrescente (mais recente primeiro)
    expect(saved[0].metrics.weightKg).toBe(101.0);
    expect(saved[0].metrics.obesityPercentage?.value).toBe(36.1);
    expect(saved[0].metrics.skeletalMuscleMassKg?.value).toBe(35.6);
    expect(saved[0].metrics.visceralFat.value).toBeGreaterThanOrEqual(1); // preenchido via calculateMetrics
    expect(saved[0].metrics.bodyType?.id).toBe('obesity');
    expect(saved[0].profileSnapshot).toEqual({
      age: 31,
      heightCm: 186,
      gender: 'male',
      targetWeightKg: 75.0
    });

    // Registro histórico de 2020 preservou idade histórica (25)
    expect(saved[1].metrics.weightKg).toBe(84.0);
    expect(saved[1].profileSnapshot?.age).toBe(25);

    // Reimportar o mesmo arquivo deve deduplicar 100%
    const secondImport = StorageService.importFromOKOK(csvOkok, testUser);
    expect(secondImport.importedCount).toBe(0);
    expect(secondImport.skippedCount).toBe(3);
    expect(StorageService.getMeasurements(testUser.id)).toHaveLength(2);
  });

  it('deve importar planilha .xls binária OLE2/BIFF8 real do formato OKOK sem duplicar', async () => {
    const xlsBuffer = buildSyntheticOle2Xls([
      ['OKOK International Weight Export'],
      ['Data', 'Tempo', 'Peso (Kg)', 'IMC', 'Percentagem de Gordura (%)', 'Idade', 'Altura (cm)', 'Peso objetivo (kg)'],
      ['2025-11-10', '07:30:00', 92.4, 26.7, 26.5, 30, 186, 75],
      [46360, '08:15:30', 90.2, 26.1, 25.4, 31, 186, 75]
    ]);

    const mockFile = {
      arrayBuffer: async () => xlsBuffer.buffer.slice(xlsBuffer.byteOffset, xlsBuffer.byteOffset + xlsBuffer.byteLength)
    } as unknown as File;

    const res = await StorageService.importFromOKOKFile(mockFile, testUser);
    expect(res.importedCount).toBe(2);
    expect(res.skippedCount).toBe(0);

    const records = StorageService.getMeasurements(testUser.id);
    expect(records).toHaveLength(2);
    expect(records[0].metrics.weightKg).toBe(90.2);
    expect(records[0].metrics.obesityPercentage?.value).toBeGreaterThan(0);
    expect(records[0].metrics.skeletalMuscleMassKg?.value).toBeGreaterThan(20);
    expect(records[1].metrics.weightKg).toBe(92.4);
    expect(records[1].profileSnapshot?.age).toBe(30);
  });

  it('deve suportar formatos .xls em HTML table, XML SpreadsheetML e round-trip do exportToCSV', () => {
    const htmlXls = `
      <html><body><table>
        <tr><th>Data</th><th>Tempo</th><th>Peso (Kg)</th><th>Impedância (Ω)</th></tr>
        <tr><td>01/12/2026</td><td>06:45:00</td><td>88,5</td><td>495</td></tr>
      </table></body></html>
    `;
    const htmlRes = StorageService.importFromOKOK(htmlXls, testUser);
    expect(htmlRes.importedCount).toBe(1);
    expect(htmlRes.importedRecords[0].metrics.impedanceOhms).toBe(495);

    const xmlXls = `<?xml version="1.0"?>
      <Workbook xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
        <Worksheet ss:Name="Sheet1"><Table>
          <Row><Cell><Data ss:Type="String">Data</Data></Cell><Cell><Data ss:Type="String">Tempo</Data></Cell><Cell><Data ss:Type="String">Peso (Kg)</Data></Cell></Row>
          <Row><Cell><Data ss:Type="String">2026-12-02</Data></Cell><Cell><Data ss:Type="String">07:10:00</Data></Cell><Cell><Data ss:Type="Number">87.9</Data></Cell></Row>
        </Table></Worksheet>
      </Workbook>
    `;
    const xmlRes = StorageService.importFromOKOK(xmlXls, testUser);
    expect(xmlRes.importedCount).toBe(1);

    // Round-trip: exportar CSV e reimportar para outro usuário
    const exportedCsv = StorageService.exportToCSV(testUser.id);
    const secondUser: UserProfile = {
      ...testUser,
      id: 'user-other',
      name: 'Familiar'
    };
    const roundTripRes = StorageService.importFromOKOK(exportedCsv, secondUser);
    expect(roundTripRes.importedCount).toBe(2);
    expect(StorageService.getMeasurements('user-other')).toHaveLength(2);
  });

  it('deve atualizar e limpar notas e marcador hasPhoto em MeasurementRecord via updateMeasurement', () => {
    const metrics = calculateMetrics(82.5, 510, testUser, new Date('2026-12-03T07:00:00Z'));
    const rec: MeasurementRecord = {
      id: 'rec-notes-1',
      userId: testUser.id,
      timestamp: '2026-12-03T07:00:00.000Z',
      metrics,
      isStabilized: true
    };
    StorageService.saveMeasurement(rec);

    const updatedNotes = StorageService.updateMeasurement('rec-notes-1', {
      notes: '  Em jejum após corrida leve  ',
      hasPhoto: true
    });
    expect(updatedNotes?.notes).toBe('Em jejum após corrida leve');
    expect(updatedNotes?.hasPhoto).toBe(true);

    const reloaded = StorageService.getMeasurements(testUser.id).find((r) => r.id === 'rec-notes-1');
    expect(reloaded?.notes).toBe('Em jejum após corrida leve');
    expect(reloaded?.hasPhoto).toBe(true);

    const cleared = StorageService.updateMeasurement('rec-notes-1', {
      notes: '   ',
      hasPhoto: false
    });
    expect(cleared?.notes).toBeUndefined();
    expect(cleared?.hasPhoto).toBeUndefined();
    expect(StorageService.updateMeasurement('nao-existe', { notes: 'x' })).toBeNull();
  });

  it('deve importar planilha .xls real do OKOK PT-BR com metadados, datas MM-DD multi-ano e cabeçalhos sem unidade', async () => {
    const xlsBuffer = buildSyntheticOle2Xls([
      ['Usuario Exemplo - Dados de Medição'],
      ['Sexo : 男', 'Sexo : 男', 'Sexo : 男', 'Idade : 35', 'Idade : 35', 'Idade : 35', 'Altura : 175cm'],
      ['2023-08-15 ~ 2025-03-10(573Dia)'],
      [
        'Data',
        'Tempo',
        'Peso(Kg)',
        'IMC',
        'Obesidade',
        'Percentagem de Gordura',
        'Peso da gordura(Kg)',
        'Objetivo',
        'Peso objetivo',
        'Idade',
        'Altura(cm)',
        'Proteína(%)',
        'Registro de massa muscular(%)',
        'Peso da massa muscular',
        'Água(%)',
        'peso da água(Kg)',
        'Metabolismo',
        'Ossos(Kg)',
        'Percentual da massa muscular esquelética',
        'Peso da massa muscular esquelética(Kg)',
        'Idade metabólica',
        'LBM(Kg)'
      ],
      ['03-10', '08:15', '82.4', '26.91', '22.30', '24.80', '20.4', '+7.4', '75.0', '35', '175', '18.50', '71.40', '58.8', '53.10', '43.8', '1820.00', '3.1', '40.20', '33.1', '38', '62.0'],
      ['01-12', '19:40', '81.8', '26.71', '21.40', '24.45', '20.0', '+6.8', '75.0', '35', '175', '18.62', '71.75', '58.7', '53.25', '43.6', '1811.50', '3.1', '40.40', '33.0', '37', '61.8'],
      ['12-20', '07:30', '80.5', '26.29', '19.50', '23.70', '19.1', '+5.5', '75.0', '34', '175', '18.90', '72.40', '58.3', '53.60', '43.1', '1794.20', '3.1', '40.90', '32.9', '36', '61.4'],
      ['11-04', '21:10', '79.2', '25.86', '17.50', '22.90', '18.1', '+4.2', '75.0', '34', '175', '19.20', '73.10', '57.9', '54.00', '42.8', '1776.00', '3.1', '41.40', '32.8', '35', '61.1'],
      // Duplicata no mesmo minuto dentro do próprio arquivo
      ['11-04', '21:10', '79.2', '25.86', '17.50', '22.90', '18.1', '+4.2', '75.0', '34', '175', '19.20', '73.10', '57.9', '54.00', '42.8', '1776.00', '3.1', '41.40', '32.8', '35', '61.1'],
      ['02-18', '09:05', '76.0', '24.82', '12.80', '20.80', '15.8', '+1.0', '75.0', '34', '175', '20.10', '75.10', '57.1', '55.10', '41.9', '1730.40', '3.1', '42.80', '32.5', '33', '60.2'],
      ['08-15', '10:20', '74.5', '24.33', '-0.80', '19.60', '14.6', '-0.5', '75.0', '33', '175', '20.60', '76.20', '56.8', '55.70', '41.5', '1709.80', '3.1', '43.60', '32.5', '32', '59.9']
    ]);

    const mockFile = {
      arrayBuffer: async () =>
        xlsBuffer.buffer.slice(xlsBuffer.byteOffset, xlsBuffer.byteOffset + xlsBuffer.byteLength)
    } as unknown as File;

    const res = await StorageService.importFromOKOKFile(mockFile, testUser);
    expect(res.totalParsed).toBe(7);
    expect(res.importedCount).toBe(6);
    expect(res.skippedCount).toBe(1);
    expect(res.invalidCount).toBe(0);

    const saved = StorageService.getMeasurements(testUser.id);
    expect(saved).toHaveLength(6);

    const dates = saved.map((r) => {
      const d = new Date(r.timestamp);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    });
    expect(dates).toEqual([
      '2025-03-10',
      '2025-01-12',
      '2024-12-20',
      '2024-11-04',
      '2024-02-18',
      '2023-08-15'
    ]);

    // Confirma que os 5 cabeçalhos PT-BR sem unidade foram mapeados com os valores exatos da planilha
    const latest = saved[0];
    expect(latest.metrics.obesityPercentage?.value).toBe(22.3);
    expect(latest.metrics.bodyFatPercentage.value).toBe(24.8);
    expect(latest.metrics.muscleMassKg.value).toBe(58.8);
    expect(latest.metrics.bmrKcal.value).toBe(1820);
    expect(latest.metrics.skeletalMusclePercentage?.value).toBe(40.2);

    // Confirma sinal negativo preservado na linha mais antiga
    const oldest = saved[5];
    expect(oldest.metrics.obesityPercentage?.value).toBe(-0.8);
    expect(oldest.metrics.weightGoalDeltaKg).toBe(-0.5);
  });

  it('deve extrair intervalo de datas dos metadados e suportar MM-DD crescente', () => {
    expect(
      extractOkokDateRange([['Usuario'], ['2023-08-15 ~ 2025-03-10(573Dia)']])
    ).toEqual({
      start: { year: 2023, month: 8, day: 15 },
      end: { year: 2025, month: 3, day: 10 }
    });
    expect(extractOkokDateRange([['Sem intervalo']])).toBeNull();

    const ascCsv = [
      '2024-11-01 ~ 2025-02-10(101Dia)',
      'Data,Tempo,Peso(Kg)',
      '11-01,08:00,80.0',
      '02-10,08:30,78.5'
    ].join('\n');

    const res = StorageService.importFromOKOK(ascCsv, testUser);
    expect(res.importedCount).toBe(2);
    expect(res.invalidCount).toBe(0);
    const years = res.importedRecords.map((r) => new Date(r.timestamp).getFullYear());
    expect(years).toEqual([2024, 2025]);
  });

  it('não deve corromper o ano inferido das linhas seguintes quando houver uma data MM-DD inválida no meio do arquivo', () => {
    const csvWithInvalidMidRow = [
      '2024-01-01 ~ 2025-02-15(411Dia)',
      'Data,Tempo,Peso(Kg)',
      '01-20,08:00,80.0',
      // Data inválida de calendário que dispararia virada de ano (02-30 > 01-20)
      '02-30,08:15,79.8',
      '01-10,08:30,79.5'
    ].join('\n');

    const res = StorageService.importFromOKOK(csvWithInvalidMidRow, testUser);
    expect(res.importedCount).toBe(2);
    expect(res.invalidCount).toBe(1);
    const years = res.importedRecords.map((r) => new Date(r.timestamp).getFullYear());
    expect(years).toEqual([2025, 2025]);
  });

  it('buildOkokImportBanner deve classificar erro, aviso e sucesso corretamente', () => {
    expect(
      buildOkokImportBanner({ totalParsed: 0, importedCount: 0, skippedCount: 0, invalidCount: 0 }, 'okok').kind
    ).toBe('error');

    const allInvalid = buildOkokImportBanner(
      { totalParsed: 88, importedCount: 0, skippedCount: 0, invalidCount: 88 },
      'okok'
    );
    expect(allInvalid.kind).toBe('error');
    expect(allInvalid.message).toContain('88 linha(s) inválida(s)');

    const allDuplicates = buildOkokImportBanner(
      { totalParsed: 5, importedCount: 0, skippedCount: 5, invalidCount: 0 },
      'okok'
    );
    expect(allDuplicates.kind).toBe('warning');

    const partial = buildOkokImportBanner(
      { totalParsed: 10, importedCount: 8, skippedCount: 0, invalidCount: 2 },
      'okok'
    );
    expect(partial.kind).toBe('warning');
    expect(partial.message).toContain('Importação parcial');

    const clean = buildOkokImportBanner(
      { totalParsed: 10, importedCount: 9, skippedCount: 1, invalidCount: 0 },
      'okok'
    );
    expect(clean.kind).toBe('success');
    expect(clean.message).toContain('9 importada(s)');
  });
});
