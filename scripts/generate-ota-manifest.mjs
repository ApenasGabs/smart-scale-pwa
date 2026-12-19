import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import zlib from 'node:zlib';

export const DEFAULT_BUNDLE_URL = 'https://scale.apenasgabs.dev/web-bundle.zip';
export const DEFAULT_APK_URL =
  'https://github.com/ApenasGabs/smart-scale-pwa/releases/latest/download/SmartScale-android.apk';

const EXCLUDED_BUNDLE_FILES = new Set([
  'web-bundle.zip',
  'version.json',
  '_headers',
  '_redirects'
]);

export const normalizeVersion = (raw) =>
  String(raw).trim().replace(/^v/i, '');

export const extractNativeVersionFromGradle = (gradleContent) => {
  const match = /versionName\s+["']([^"']+)["']/.exec(gradleContent);
  if (!match?.[1]) {
    throw new Error('Could not find versionName in android/app/build.gradle');
  }
  return normalizeVersion(match[1]);
};

const runGitSafe = (args, cwd) => {
  try {
    return execFileSync('git', args, {
      cwd,
      stdio: ['ignore', 'pipe', 'ignore'],
      encoding: 'utf8'
    }).trim();
  } catch {
    return '';
  }
};

/**
 * Resolves the web bundle version deterministically across local builds,
 * Cloudflare Pages Git builds, and GitHub Actions release builds.
 */
export const resolveWebVersion = ({
  rootDir = process.cwd(),
  explicitVersion = '',
  env = process.env,
  gitRunner = runGitSafe
} = {}) => {
  const fromExplicit = explicitVersion ? normalizeVersion(explicitVersion) : '';
  if (fromExplicit) return fromExplicit;

  const fromEnv = env?.VITE_APP_VERSION ? normalizeVersion(env.VITE_APP_VERSION) : '';
  if (fromEnv) return fromEnv;

  const fromTag = gitRunner(['describe', '--tags', '--abbrev=0'], rootDir);
  if (fromTag) {
    return normalizeVersion(fromTag);
  }

  let pkgVersion = '1.0.0';
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
    if (pkg?.version) {
      pkgVersion = normalizeVersion(pkg.version);
    }
  } catch {
    // Fallback to default version if package.json is unavailable
  }

  const commitSha =
    (env?.CF_PAGES_COMMIT_SHA || env?.GITHUB_SHA || gitRunner(['rev-parse', '--short=7', 'HEAD'], rootDir) || '')
      .trim()
      .slice(0, 7);

  return commitSha ? `${pkgVersion}-${commitSha}` : pkgVersion;
};

export const buildOtaManifest = ({
  webVersion,
  nativeVersion,
  bundleUrl = DEFAULT_BUNDLE_URL,
  apkUrl = DEFAULT_APK_URL
}) => {
  const normalizedWeb = normalizeVersion(webVersion);
  const normalizedNative = normalizeVersion(nativeVersion);

  if (!normalizedWeb) {
    throw new Error('webVersion is required');
  }
  if (!normalizedNative) {
    throw new Error('nativeVersion is required');
  }

  return {
    webVersion: normalizedWeb,
    nativeVersion: normalizedNative,
    bundleUrl,
    apkUrl
  };
};

// Precomputed IEEE 802.3 CRC-32 table
const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

const crc32 = (buf) => {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = CRC32_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
};

/**
 * Builds a standard ZIP archive buffer in pure Node.js (no external zip binary required).
 * @param {Array<{ name: string, data: Buffer }>} entries
 * @returns {Buffer}
 */
export const createZipBuffer = (entries) => {
  const sorted = [...entries].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const entry of sorted) {
    const normalizedName = entry.name.replace(/\\/g, '/').replace(/^\/+/, '');
    const nameBuf = Buffer.from(normalizedName, 'utf8');
    const rawData = Buffer.isBuffer(entry.data) ? entry.data : Buffer.from(entry.data);
    const checksum = crc32(rawData);

    const deflated = zlib.deflateRawSync(rawData, { level: 9 });
    const useDeflate = deflated.length < rawData.length;
    const method = useDeflate ? 8 : 0;
    const compressedData = useDeflate ? deflated : rawData;

    // Local File Header (30 bytes + filename)
    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0); // signature
    localHeader.writeUInt16LE(20, 4); // version needed to extract (2.0)
    localHeader.writeUInt16LE(0x0800, 6); // general purpose bit flag (UTF-8)
    localHeader.writeUInt16LE(method, 8); // compression method
    localHeader.writeUInt16LE(0, 10); // mod time
    localHeader.writeUInt16LE(0x21, 12); // mod date (1980-01-01)
    localHeader.writeUInt32LE(checksum, 14); // crc-32
    localHeader.writeUInt32LE(compressedData.length, 18); // compressed size
    localHeader.writeUInt32LE(rawData.length, 22); // uncompressed size
    localHeader.writeUInt16LE(nameBuf.length, 26); // file name length
    localHeader.writeUInt16LE(0, 28); // extra field length

    localParts.push(localHeader, nameBuf, compressedData);

    // Central Directory File Header (46 bytes + filename)
    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0); // signature
    centralHeader.writeUInt16LE(20, 4); // version made by
    centralHeader.writeUInt16LE(20, 6); // version needed to extract
    centralHeader.writeUInt16LE(0x0800, 8); // UTF-8 flag
    centralHeader.writeUInt16LE(method, 10); // compression method
    centralHeader.writeUInt16LE(0, 12); // mod time
    centralHeader.writeUInt16LE(0x21, 14); // mod date
    centralHeader.writeUInt32LE(checksum, 16); // crc-32
    centralHeader.writeUInt32LE(compressedData.length, 20); // compressed size
    centralHeader.writeUInt32LE(rawData.length, 24); // uncompressed size
    centralHeader.writeUInt16LE(nameBuf.length, 28); // file name length
    centralHeader.writeUInt16LE(0, 30); // extra field length
    centralHeader.writeUInt16LE(0, 32); // file comment length
    centralHeader.writeUInt16LE(0, 34); // disk number start
    centralHeader.writeUInt16LE(0, 36); // internal file attributes
    centralHeader.writeUInt32LE(0, 38); // external file attributes
    centralHeader.writeUInt32LE(offset, 42); // relative offset of local header

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + compressedData.length;
  }

  const centralDirectory = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0); // EOCD signature
  eocd.writeUInt16LE(0, 4); // disk number
  eocd.writeUInt16LE(0, 6); // start disk
  eocd.writeUInt16LE(sorted.length, 8); // entries on this disk
  eocd.writeUInt16LE(sorted.length, 10); // total entries
  eocd.writeUInt32LE(centralDirectory.length, 12); // size of central directory
  eocd.writeUInt32LE(offset, 16); // offset of start of central directory
  eocd.writeUInt16LE(0, 20); // comment length

  return Buffer.concat([...localParts, centralDirectory, eocd]);
};

const collectDirectoryEntries = (rootDir, currentDir = rootDir) => {
  const entries = [];
  const items = fs.readdirSync(currentDir, { withFileTypes: true });
  for (const item of items) {
    const fullPath = path.join(currentDir, item.name);
    const relativePath = path.relative(rootDir, fullPath).replace(/\\/g, '/');
    if (item.isDirectory()) {
      entries.push(...collectDirectoryEntries(rootDir, fullPath));
    } else if (item.isFile()) {
      if (EXCLUDED_BUNDLE_FILES.has(relativePath)) {
        continue;
      }
      entries.push({
        name: relativePath,
        data: fs.readFileSync(fullPath)
      });
    }
  }
  return entries;
};

/**
 * Packages the built web directory into an OTA web-bundle.zip archive.
 */
export const buildOtaZipBundle = (distDir, outZipPath) => {
  const resolvedDist = path.resolve(distDir);
  if (!fs.existsSync(resolvedDist)) {
    throw new Error(`Build directory not found: ${resolvedDist}`);
  }

  const entries = collectDirectoryEntries(resolvedDist);
  if (entries.length === 0) {
    throw new Error(`No files found to package in ${resolvedDist}`);
  }

  const zipBuffer = createZipBuffer(entries);
  const resolvedOut = path.resolve(outZipPath);
  fs.mkdirSync(path.dirname(resolvedOut), { recursive: true });
  fs.writeFileSync(resolvedOut, zipBuffer);

  return {
    outPath: resolvedOut,
    fileCount: entries.length,
    byteLength: zipBuffer.length
  };
};

const parseCliArgs = (argv) => {
  const args = { withBundle: false };
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (token === '--web-version' && argv[i + 1]) {
      args.webVersion = argv[++i];
    } else if (token === '--native-version' && argv[i + 1]) {
      args.nativeVersion = argv[++i];
    } else if (token === '--out' && argv[i + 1]) {
      args.out = argv[++i];
    } else if (token === '--bundle-url' && argv[i + 1]) {
      args.bundleUrl = argv[++i];
    } else if (token === '--apk-url' && argv[i + 1]) {
      args.apkUrl = argv[++i];
    } else if (token === '--dist-dir' && argv[i + 1]) {
      args.distDir = argv[++i];
    } else if (token === '--bundle-out' && argv[i + 1]) {
      args.bundleOut = argv[++i];
      args.withBundle = true;
    } else if (token === '--with-bundle') {
      args.withBundle = true;
    }
  }
  return args;
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const rootDir = process.cwd();
  const cli = parseCliArgs(process.argv.slice(2));

  const gradlePath = path.join(rootDir, 'android/app/build.gradle');
  const nativeVersion =
    cli.nativeVersion || extractNativeVersionFromGradle(fs.readFileSync(gradlePath, 'utf8'));
  const webVersion = resolveWebVersion({
    rootDir,
    explicitVersion: cli.webVersion
  });

  const distDir = path.resolve(rootDir, cli.distDir || 'dist');

  if (cli.withBundle) {
    const bundleOut = path.resolve(rootDir, cli.bundleOut || path.join(distDir, 'web-bundle.zip'));
    const bundleResult = buildOtaZipBundle(distDir, bundleOut);
    process.stdout.write(
      `Generated OTA bundle at ${bundleResult.outPath} (${bundleResult.fileCount} files, ${bundleResult.byteLength} bytes)\n`
    );
  }

  const manifest = buildOtaManifest({
    webVersion,
    nativeVersion,
    bundleUrl: cli.bundleUrl || DEFAULT_BUNDLE_URL,
    apkUrl: cli.apkUrl || DEFAULT_APK_URL
  });

  const outPath = path.resolve(rootDir, cli.out || path.join(distDir, 'version.json'));
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
  process.stdout.write(`Generated OTA manifest at ${outPath}: ${JSON.stringify(manifest)}\n`);
}
