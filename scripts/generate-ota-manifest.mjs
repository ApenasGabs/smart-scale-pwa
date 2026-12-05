import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export const DEFAULT_BUNDLE_URL = 'https://scale.apenasgabs.dev/web-bundle.zip';
export const DEFAULT_APK_URL =
  'https://github.com/ApenasGabs/smart-scale-pwa/releases/latest/download/SmartScale-android.apk';

export const normalizeVersion = (raw) =>
  String(raw).trim().replace(/^v/i, '');

export const extractNativeVersionFromGradle = (gradleContent) => {
  const match = /versionName\s+["']([^"']+)["']/.exec(gradleContent);
  if (!match?.[1]) {
    throw new Error('Could not find versionName in android/app/build.gradle');
  }
  return normalizeVersion(match[1]);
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

const parseCliArgs = (argv) => {
  const args = {};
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
    }
  }
  return args;
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const rootDir = process.cwd();
  const cli = parseCliArgs(process.argv.slice(2));

  const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
  const gradlePath = path.join(rootDir, 'android/app/build.gradle');
  const nativeVersion =
    cli.nativeVersion || extractNativeVersionFromGradle(fs.readFileSync(gradlePath, 'utf8'));
  const webVersion = cli.webVersion || pkg.version;

  const manifest = buildOtaManifest({
    webVersion,
    nativeVersion,
    bundleUrl: cli.bundleUrl || DEFAULT_BUNDLE_URL,
    apkUrl: cli.apkUrl || DEFAULT_APK_URL
  });

  const outPath = path.resolve(rootDir, cli.out || 'dist/version.json');
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
  console.log(`Generated OTA manifest at ${outPath}:`, manifest);
}
