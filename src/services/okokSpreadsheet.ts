export type SpreadsheetCell = string | number | boolean | null;

export interface ParsedSpreadsheet {
  rows: SpreadsheetCell[][];
  is1904DateMode: boolean;
}

const OLE2_MAGIC = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];
const ENDOFCHAIN = 0xfffffffe;
const FREESECT = 0xffffffff;

const hasOle2Signature = (bytes: Uint8Array): boolean => {
  if (bytes.length < 512) return false;
  return OLE2_MAGIC.every((byte, idx) => bytes[idx] === byte);
};

const decodeTextBytes = (bytes: Uint8Array): string => {
  if (bytes.length >= 2) {
    if (bytes[0] === 0xff && bytes[1] === 0xfe) {
      return new TextDecoder('utf-16le').decode(bytes.subarray(2));
    }
    if (bytes[0] === 0xfe && bytes[1] === 0xff) {
      return new TextDecoder('utf-16be').decode(bytes.subarray(2));
    }
  }
  if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
    return new TextDecoder('utf-8').decode(bytes.subarray(3));
  }
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
};

const decodeHtmlEntities = (text: string): string => {
  return text
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(Number(dec)))
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
};

const stripTags = (html: string): string => {
  return decodeHtmlEntities(html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim());
};

const parseHtmlTableRows = (html: string): SpreadsheetCell[][] => {
  const rows: SpreadsheetCell[][] = [];
  const rowMatches = html.match(/<tr\b[^>]*>[\s\S]*?<\/tr>/gi);
  if (!rowMatches) return rows;

  for (const rowHtml of rowMatches) {
    const cells: SpreadsheetCell[] = [];
    const cellMatches = rowHtml.match(/<(td|th)\b[^>]*>[\s\S]*?<\/\1>/gi);
    if (!cellMatches) continue;
    for (const cellHtml of cellMatches) {
      cells.push(stripTags(cellHtml));
    }
    if (cells.some(c => c !== null && String(c).trim() !== '')) {
      rows.push(cells);
    }
  }
  return rows;
};

const parseXmlSpreadsheetRows = (xml: string): SpreadsheetCell[][] => {
  const rows: SpreadsheetCell[][] = [];
  const worksheetMatch = xml.match(/<Worksheet\b[\s\S]*?<\/Worksheet>/i);
  const scope = worksheetMatch ? worksheetMatch[0] : xml;
  const rowMatches = scope.match(/<Row\b[^>]*>[\s\S]*?<\/Row>/gi);
  if (!rowMatches) return rows;

  for (const rowXml of rowMatches) {
    const cells: SpreadsheetCell[] = [];
    const cellMatches = rowXml.match(/<Cell\b[^>]*?(?:\/>|>[\s\S]*?<\/Cell>)/gi);
    if (!cellMatches) continue;

    for (const cellXml of cellMatches) {
      const indexMatch = cellXml.match(/ss:Index=["'](\d+)["']/i);
      if (indexMatch) {
        const targetCol = Math.max(0, Number(indexMatch[1]) - 1);
        while (cells.length < targetCol) {
          cells.push('');
        }
      }
      const dataMatch = cellXml.match(/<Data\b[^>]*>([\s\S]*?)<\/Data>/i);
      const val = dataMatch ? decodeHtmlEntities(dataMatch[1].trim()) : '';
      cells.push(val);
    }

    if (cells.some(c => String(c).trim() !== '')) {
      rows.push(cells);
    }
  }

  return rows;
};

const detectCsvDelimiter = (text: string): string => {
  const firstLines = text
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean)
    .slice(0, 5);
  const sample = firstLines.join('\n');

  const candidates = ['\t', ';', ','];
  let best = ',';
  let bestScore = -1;

  for (const delim of candidates) {
    let count = 0;
    let inQuotes = false;
    for (let i = 0; i < sample.length; i++) {
      const ch = sample[i];
      if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (!inQuotes && ch === delim) {
        count++;
      }
    }
    if (count > bestScore) {
      bestScore = count;
      best = delim;
    }
  }

  return bestScore > 0 ? best : ',';
};

export const parseDelimitedText = (rawText: string): SpreadsheetCell[][] => {
  const text = rawText.replace(/^\uFEFF/, '');
  if (!text.trim()) return [];

  const delimiter = detectCsvDelimiter(text);
  const rows: SpreadsheetCell[][] = [];
  let currentRow: SpreadsheetCell[] = [];
  let currentField = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentField += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentField += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      currentRow.push(currentField.trim());
      currentField = '';
    } else if (ch === '\r' && next === '\n') {
      currentRow.push(currentField.trim());
      if (currentRow.some(c => String(c) !== '')) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentField = '';
      i++;
    } else if (ch === '\n' || ch === '\r') {
      currentRow.push(currentField.trim());
      if (currentRow.some(c => String(c) !== '')) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentField = '';
    } else {
      currentField += ch;
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField.trim());
    if (currentRow.some(c => String(c) !== '')) {
      rows.push(currentRow);
    }
  }

  return rows;
};

const readChain = (
  data: Uint8Array,
  startSector: number,
  fat: number[],
  sectorSize: number,
  headerOffset: number,
  expectedLength?: number
): Uint8Array => {
  const chunks: Uint8Array[] = [];
  const visited = new Set<number>();
  let sector = startSector;

  while (sector < ENDOFCHAIN && sector !== FREESECT && !visited.has(sector)) {
    visited.add(sector);
    const offset = headerOffset + sector * sectorSize;
    if (offset >= data.length) break;
    const end = Math.min(data.length, offset + sectorSize);
    chunks.push(data.subarray(offset, end));
    sector = fat[sector] ?? ENDOFCHAIN;
  }

  const totalLen = chunks.reduce((acc, c) => acc + c.length, 0);
  const outLen = expectedLength !== undefined ? Math.min(totalLen, expectedLength) : totalLen;
  const out = new Uint8Array(outLen);
  let pos = 0;
  for (const chunk of chunks) {
    if (pos >= outLen) break;
    const take = Math.min(chunk.length, outLen - pos);
    out.set(chunk.subarray(0, take), pos);
    pos += take;
  }
  return out;
};

const extractOle2WorkbookStream = (bytes: Uint8Array): Uint8Array => {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const sectorShift = view.getUint16(0x1e, true);
  const miniSectorShift = view.getUint16(0x20, true);
  const sectorSize = 1 << sectorShift;
  const miniSectorSize = 1 << miniSectorShift;

  if (sectorSize < 512 || sectorSize > 4096) {
    throw new Error('Tamanho de setor OLE2 inválido');
  }

  const firstDirSector = view.getUint32(0x30, true);
  const miniStreamCutoff = view.getUint32(0x38, true);
  const firstMiniFatSector = view.getUint32(0x3c, true);
  const firstDifatSector = view.getUint32(0x44, true);
  const numDifatSectors = view.getUint32(0x48, true);

  const fatSectorIds: number[] = [];
  for (let i = 0; i < 109; i++) {
    const id = view.getUint32(0x4c + i * 4, true);
    if (id !== FREESECT && id < ENDOFCHAIN) {
      fatSectorIds.push(id);
    }
  }

  let difatSector = firstDifatSector;
  let difatSteps = 0;
  const intsPerSector = sectorSize / 4;
  while (difatSector < ENDOFCHAIN && difatSector !== FREESECT && difatSteps < numDifatSectors) {
    const offset = 512 + difatSector * sectorSize;
    if (offset + sectorSize > bytes.length) break;
    for (let i = 0; i < intsPerSector - 1; i++) {
      const id = view.getUint32(offset + i * 4, true);
      if (id !== FREESECT && id < ENDOFCHAIN) {
        fatSectorIds.push(id);
      }
    }
    difatSector = view.getUint32(offset + (intsPerSector - 1) * 4, true);
    difatSteps++;
  }

  const fat: number[] = [];
  for (const fatSecId of fatSectorIds) {
    const offset = 512 + fatSecId * sectorSize;
    if (offset + sectorSize > bytes.length) continue;
    for (let i = 0; i < intsPerSector; i++) {
      fat.push(view.getUint32(offset + i * 4, true));
    }
  }

  const dirBytes = readChain(bytes, firstDirSector, fat, sectorSize, 512);
  const dirView = new DataView(dirBytes.buffer, dirBytes.byteOffset, dirBytes.byteLength);

  let rootStartSector = ENDOFCHAIN;
  let rootStreamSize = 0;
  let workbookStart = ENDOFCHAIN;
  let workbookSize = 0;

  for (let off = 0; off + 128 <= dirBytes.length; off += 128) {
    const nameByteLen = dirView.getUint16(off + 64, true);
    const objType = dirBytes[off + 66];
    const startSector = dirView.getUint32(off + 116, true);
    const streamSize = dirView.getUint32(off + 120, true);

    const charCount = Math.max(0, Math.min(31, Math.floor((nameByteLen - 2) / 2)));
    let name = '';
    for (let c = 0; c < charCount; c++) {
      name += String.fromCharCode(dirView.getUint16(off + c * 2, true));
    }

    if (objType === 5) {
      rootStartSector = startSector;
      rootStreamSize = streamSize;
    } else if (objType === 2) {
      const lower = name.toLowerCase();
      if (lower === 'workbook' || lower === 'book') {
        workbookStart = startSector;
        workbookSize = streamSize;
      }
    }
  }

  if (workbookStart >= ENDOFCHAIN || workbookSize === 0) {
    throw new Error('Fluxo Workbook/Book não encontrado no arquivo .xls');
  }

  if (workbookSize < miniStreamCutoff && rootStartSector < ENDOFCHAIN && rootStreamSize > 0) {
    const miniStream = readChain(bytes, rootStartSector, fat, sectorSize, 512, rootStreamSize);
    const miniFatBytes = readChain(bytes, firstMiniFatSector, fat, sectorSize, 512);
    const miniFatView = new DataView(miniFatBytes.buffer, miniFatBytes.byteOffset, miniFatBytes.byteLength);
    const miniFat: number[] = [];
    for (let i = 0; i + 4 <= miniFatBytes.length; i += 4) {
      miniFat.push(miniFatView.getUint32(i, true));
    }
    return readChain(miniStream, workbookStart, miniFat, miniSectorSize, 0, workbookSize);
  }

  return readChain(bytes, workbookStart, fat, sectorSize, 512, workbookSize);
};

interface BiffRecord {
  opcode: number;
  data: Uint8Array;
}

class ChunkedBiffReader {
  private chunks: Uint8Array[];
  private chunkIdx = 0;
  private offset = 0;

  constructor(chunks: Uint8Array[]) {
    this.chunks = chunks;
  }

  private advanceChunk(): boolean {
    if (this.chunkIdx + 1 >= this.chunks.length) return false;
    this.chunkIdx++;
    this.offset = 0;
    return true;
  }

  readByte(): number {
    while (this.offset >= this.chunks[this.chunkIdx].length) {
      if (!this.advanceChunk()) return 0;
    }
    return this.chunks[this.chunkIdx][this.offset++];
  }

  readUint16(): number {
    const lo = this.readByte();
    const hi = this.readByte();
    return lo | (hi << 8);
  }

  readUint32(): number {
    const b0 = this.readByte();
    const b1 = this.readByte();
    const b2 = this.readByte();
    const b3 = this.readByte();
    return (b0 | (b1 << 8) | (b2 << 16) | (b3 << 24)) >>> 0;
  }

  skip(n: number): void {
    let remaining = n;
    while (remaining > 0) {
      if (this.offset >= this.chunks[this.chunkIdx].length) {
        if (!this.advanceChunk()) return;
      }
      const avail = this.chunks[this.chunkIdx].length - this.offset;
      const take = Math.min(avail, remaining);
      this.offset += take;
      remaining -= take;
    }
  }

  readBiff8String(): string {
    const cch = this.readUint16();
    const flags = this.readByte();
    let isUnicode = (flags & 0x01) !== 0;
    const hasExt = (flags & 0x04) !== 0;
    const hasRich = (flags & 0x08) !== 0;

    const richRuns = hasRich ? this.readUint16() : 0;
    const extBytes = hasExt ? this.readUint32() : 0;

    let result = '';
    let charsRemaining = cch;

    while (charsRemaining > 0) {
      if (this.offset >= this.chunks[this.chunkIdx].length) {
        if (!this.advanceChunk()) break;
        const contFlags = this.readByte();
        isUnicode = (contFlags & 0x01) !== 0;
      }

      const bytesAvail = this.chunks[this.chunkIdx].length - this.offset;
      const charSize = isUnicode ? 2 : 1;
      const maxCharsInChunk = Math.floor(bytesAvail / charSize);

      if (maxCharsInChunk === 0) {
        if (!this.advanceChunk()) break;
        const contFlags = this.readByte();
        isUnicode = (contFlags & 0x01) !== 0;
        continue;
      }

      const takeChars = Math.min(charsRemaining, maxCharsInChunk);
      const chunk = this.chunks[this.chunkIdx];
      if (isUnicode) {
        for (let i = 0; i < takeChars; i++) {
          const code = chunk[this.offset] | (chunk[this.offset + 1] << 8);
          result += String.fromCharCode(code);
          this.offset += 2;
        }
      } else {
        for (let i = 0; i < takeChars; i++) {
          result += String.fromCharCode(chunk[this.offset++]);
        }
      }
      charsRemaining -= takeChars;
    }

    if (richRuns > 0) this.skip(richRuns * 4);
    if (extBytes > 0) this.skip(extBytes);

    return result;
  }
}

const decodeRkNumber = (rk: number): number => {
  const div100 = (rk & 0x01) !== 0;
  const isInt = (rk & 0x02) !== 0;
  let val: number;

  if (isInt) {
    val = rk >> 2;
  } else {
    const buf = new ArrayBuffer(8);
    const view = new DataView(buf);
    view.setUint32(0, 0, true);
    view.setUint32(4, rk & 0xfffffffc, true);
    val = view.getFloat64(0, true);
  }

  return div100 ? val / 100 : val;
};

const readInlineBiffString = (data: Uint8Array, startOffset: number): string => {
  if (startOffset + 2 > data.length) return '';
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const cch = view.getUint16(startOffset, true);
  if (startOffset + 3 <= data.length) {
    const flags = data[startOffset + 2];
    const isUnicode = (flags & 0x01) !== 0;
    const expectedLen = startOffset + 3 + cch * (isUnicode ? 2 : 1);
    if (expectedLen <= data.length) {
      let out = '';
      let pos = startOffset + 3;
      for (let i = 0; i < cch; i++) {
        if (isUnicode) {
          out += String.fromCharCode(view.getUint16(pos, true));
          pos += 2;
        } else {
          out += String.fromCharCode(data[pos++]);
        }
      }
      return out;
    }
  }
  let out = '';
  for (let i = 0; i < cch && startOffset + 2 + i < data.length; i++) {
    out += String.fromCharCode(data[startOffset + 2 + i]);
  }
  return out;
};

const parseBiff8Stream = (stream: Uint8Array): ParsedSpreadsheet => {
  const view = new DataView(stream.buffer, stream.byteOffset, stream.byteLength);
  const records: BiffRecord[] = [];
  let pos = 0;

  while (pos + 4 <= stream.length) {
    const opcode = view.getUint16(pos, true);
    const len = view.getUint16(pos + 2, true);
    pos += 4;
    if (pos + len > stream.length) break;
    records.push({ opcode, data: stream.subarray(pos, pos + len) });
    pos += len;
  }

  const sst: string[] = [];
  const grid = new Map<number, Map<number, SpreadsheetCell>>();
  let is1904DateMode = false;
  let inFirstWorksheet = false;
  let parsedFirstWorksheet = false;
  let lastFormulaCell: { row: number; col: number } | null = null;

  const setCell = (row: number, col: number, value: SpreadsheetCell) => {
    let rowMap = grid.get(row);
    if (!rowMap) {
      rowMap = new Map<number, SpreadsheetCell>();
      grid.set(row, rowMap);
    }
    rowMap.set(col, value);
  };

  for (let i = 0; i < records.length; i++) {
    const rec = records[i];
    const recView = new DataView(rec.data.buffer, rec.data.byteOffset, rec.data.byteLength);

    if (rec.opcode === 0x0809) {
      const bofType = rec.data.length >= 4 ? recView.getUint16(2, true) : 0;
      if (bofType === 0x0010 && !parsedFirstWorksheet) {
        inFirstWorksheet = true;
      } else if (bofType === 0x0010 && parsedFirstWorksheet) {
        break;
      }
      continue;
    }

    if (rec.opcode === 0x000a) {
      if (inFirstWorksheet) {
        inFirstWorksheet = false;
        parsedFirstWorksheet = true;
      }
      continue;
    }

    if (rec.opcode === 0x0022 && rec.data.length >= 2) {
      is1904DateMode = recView.getUint16(0, true) === 1;
      continue;
    }

    if (rec.opcode === 0x00fc && rec.data.length >= 8) {
      const chunks: Uint8Array[] = [rec.data];
      while (i + 1 < records.length && records[i + 1].opcode === 0x003c) {
        i++;
        chunks.push(records[i].data);
      }
      const reader = new ChunkedBiffReader(chunks);
      reader.readUint32(); // cstTotal
      const cstUnique = reader.readUint32();
      for (let s = 0; s < cstUnique; s++) {
        sst.push(reader.readBiff8String());
      }
      continue;
    }

    if (!inFirstWorksheet) continue;

    switch (rec.opcode) {
      case 0x00fd: {
        // LABELSST
        if (rec.data.length >= 10) {
          const row = recView.getUint16(0, true);
          const col = recView.getUint16(2, true);
          const sstIdx = recView.getUint32(6, true);
          setCell(row, col, sst[sstIdx] ?? '');
        }
        break;
      }
      case 0x0204: // LABEL
      case 0x00d6: {
        // RSTRING
        if (rec.data.length >= 8) {
          const row = recView.getUint16(0, true);
          const col = recView.getUint16(2, true);
          setCell(row, col, readInlineBiffString(rec.data, 6));
        }
        break;
      }
      case 0x0203: {
        // NUMBER
        if (rec.data.length >= 14) {
          const row = recView.getUint16(0, true);
          const col = recView.getUint16(2, true);
          const val = recView.getFloat64(6, true);
          setCell(row, col, val);
        }
        break;
      }
      case 0x027e: {
        // RK
        if (rec.data.length >= 10) {
          const row = recView.getUint16(0, true);
          const col = recView.getUint16(2, true);
          const rk = recView.getUint32(6, true);
          setCell(row, col, decodeRkNumber(rk));
        }
        break;
      }
      case 0x00bd: {
        // MULRK
        if (rec.data.length >= 12) {
          const row = recView.getUint16(0, true);
          const colFirst = recView.getUint16(2, true);
          const colLast = recView.getUint16(rec.data.length - 2, true);
          let off = 4;
          for (let col = colFirst; col <= colLast && off + 6 <= rec.data.length - 2; col++) {
            const rk = recView.getUint32(off + 2, true);
            setCell(row, col, decodeRkNumber(rk));
            off += 6;
          }
        }
        break;
      }
      case 0x0006: {
        // FORMULA
        if (rec.data.length >= 14) {
          const row = recView.getUint16(0, true);
          const col = recView.getUint16(2, true);
          if (rec.data[12] === 0xff && rec.data[13] === 0xff) {
            const kind = rec.data[6];
            if (kind === 0) {
              lastFormulaCell = { row, col };
            } else if (kind === 1) {
              setCell(row, col, rec.data[8] !== 0);
            }
          } else {
            setCell(row, col, recView.getFloat64(6, true));
          }
        }
        break;
      }
      case 0x0207: {
        // STRING (result of FORMULA)
        if (lastFormulaCell) {
          setCell(lastFormulaCell.row, lastFormulaCell.col, readInlineBiffString(rec.data, 0));
          lastFormulaCell = null;
        }
        break;
      }
      case 0x0205: {
        // BOOLERR
        if (rec.data.length >= 8) {
          const row = recView.getUint16(0, true);
          const col = recView.getUint16(2, true);
          const isErr = rec.data[7] !== 0;
          setCell(row, col, isErr ? '' : rec.data[6] !== 0);
        }
        break;
      }
      default:
        lastFormulaCell = null;
        break;
    }
  }

  const maxRow = grid.size > 0 ? Math.max(...grid.keys()) : -1;
  const rows: SpreadsheetCell[][] = [];
  for (let r = 0; r <= maxRow; r++) {
    const rowMap = grid.get(r);
    if (!rowMap || rowMap.size === 0) continue;
    const maxCol = Math.max(...rowMap.keys());
    const rowArr: SpreadsheetCell[] = [];
    for (let c = 0; c <= maxCol; c++) {
      rowArr.push(rowMap.get(c) ?? '');
    }
    if (rowArr.some(cell => cell !== null && String(cell).trim() !== '')) {
      rows.push(rowArr);
    }
  }

  return { rows, is1904DateMode };
};

export const parseSpreadsheetInput = (input: string | ArrayBuffer | Uint8Array): ParsedSpreadsheet => {
  if (typeof input !== 'string') {
    const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
    if (hasOle2Signature(bytes)) {
      const workbookStream = extractOle2WorkbookStream(bytes);
      return parseBiff8Stream(workbookStream);
    }
    const decoded = decodeTextBytes(bytes);
    return parseSpreadsheetInput(decoded);
  }

  const trimmed = input.replace(/^\uFEFF/, '').trim();
  if (!trimmed) {
    return { rows: [], is1904DateMode: false };
  }

  if (/<Workbook\b/i.test(trimmed) && /<Row\b/i.test(trimmed)) {
    return { rows: parseXmlSpreadsheetRows(trimmed), is1904DateMode: false };
  }

  if (/<table\b/i.test(trimmed) && /<tr\b/i.test(trimmed)) {
    return { rows: parseHtmlTableRows(trimmed), is1904DateMode: false };
  }

  return { rows: parseDelimitedText(trimmed), is1904DateMode: false };
};
