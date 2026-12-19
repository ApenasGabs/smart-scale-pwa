import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { describe, expect, it } from 'vitest';
import {
  buildOtaZipBundle,
  createZipBuffer,
  resolveWebVersion
} from '../generate-ota-manifest.mjs';

describe('generate-ota-manifest (Node build & ZIP bundler)', () => {
  it('resolve webVersion com prioridade explicit > VITE_APP_VERSION > git tag > CF_PAGES_COMMIT_SHA', () => {
    expect(
      resolveWebVersion({
        explicitVersion: 'v0.14.0',
        env: { VITE_APP_VERSION: '0.13.0' },
        gitRunner: () => 'v0.12.0'
      })
    ).toBe('0.14.0');

    expect(
      resolveWebVersion({
        env: { VITE_APP_VERSION: 'v0.13.1' },
        gitRunner: () => 'v0.12.0'
      })
    ).toBe('0.13.1');

    expect(
      resolveWebVersion({
        env: {},
        gitRunner: (args) => (args[0] === 'describe' ? 'v0.13.0' : '')
      })
    ).toBe('0.13.0');

    expect(
      resolveWebVersion({
        rootDir: process.cwd(),
        env: { CF_PAGES_COMMIT_SHA: 'abcdef1234567890' },
        gitRunner: () => ''
      })
    ).toBe('1.0.0-abcdef1');
  });

  it('empacota dist em ZIP válido (Node puro) excluindo version.json, web-bundle.zip e _headers', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'smartscale-ota-test-'));
    try {
      const distDir = path.join(tmpDir, 'dist');
      fs.mkdirSync(path.join(distDir, 'assets'), { recursive: true });

      const htmlContent =
        '<!doctype html><html><body>SmartScale OTA Test '.repeat(12) + '</body></html>';
      fs.writeFileSync(path.join(distDir, 'index.html'), htmlContent, 'utf8');
      fs.writeFileSync(path.join(distDir, 'assets', 'app.js'), 'console.log("ok");', 'utf8');
      // Control files that must NOT be packaged inside web-bundle.zip
      fs.writeFileSync(path.join(distDir, 'version.json'), '{"webVersion":"0.13.0"}', 'utf8');
      fs.writeFileSync(path.join(distDir, 'web-bundle.zip'), 'stale-zip', 'utf8');
      fs.writeFileSync(
        path.join(distDir, '_headers'),
        '/version.json\n  Cache-Control: no-store\n',
        'utf8'
      );
      fs.writeFileSync(path.join(distDir, '_redirects'), '/* /index.html 200\n', 'utf8');

      const outZip = path.join(distDir, 'web-bundle.zip');
      const result = buildOtaZipBundle(distDir, outZip);

      expect(result.fileCount).toBe(2);
      expect(result.byteLength).toBeGreaterThan(50);

      const zipBuf = fs.readFileSync(outZip);
      expect(zipBuf.readUInt32LE(0)).toBe(0x04034b50);
      expect(zipBuf.readUInt32LE(zipBuf.length - 22)).toBe(0x06054b50);
      expect(zipBuf.readUInt16LE(zipBuf.length - 12)).toBe(2);

      const extracted = new Map();
      let offset = 0;
      while (offset < zipBuf.length && zipBuf.readUInt32LE(offset) === 0x04034b50) {
        const method = zipBuf.readUInt16LE(offset + 8);
        const compressedSize = zipBuf.readUInt32LE(offset + 18);
        const nameLen = zipBuf.readUInt16LE(offset + 26);
        const extraLen = zipBuf.readUInt16LE(offset + 28);
        const nameStart = offset + 30;
        const name = zipBuf.subarray(nameStart, nameStart + nameLen).toString('utf8');
        const dataStart = nameStart + nameLen + extraLen;
        const payload = zipBuf.subarray(dataStart, dataStart + compressedSize);
        const raw = method === 8 ? zlib.inflateRawSync(payload) : payload;
        extracted.set(name, raw.toString('utf8'));
        offset = dataStart + compressedSize;
      }

      expect([...extracted.keys()].sort()).toEqual(['assets/app.js', 'index.html']);
      expect(extracted.get('index.html')).toBe(htmlContent);
      expect(extracted.get('assets/app.js')).toBe('console.log("ok");');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('createZipBuffer lida com entradas pequenas e vazias sem corromper quando store é menor que deflate', () => {
    const buf = createZipBuffer([
      { name: 'empty.txt', data: Buffer.alloc(0) },
      { name: 'tiny.txt', data: Buffer.from('a') }
    ]);
    expect(buf.readUInt32LE(0)).toBe(0x04034b50);
    expect(buf.readUInt16LE(8)).toBe(0);
    expect(buf.readUInt32LE(buf.length - 22)).toBe(0x06054b50);
    expect(buf.readUInt16LE(buf.length - 12)).toBe(2);
  });
});
