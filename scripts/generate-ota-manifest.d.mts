export declare const DEFAULT_BUNDLE_URL: string;
export declare const DEFAULT_APK_URL: string;

export declare function normalizeVersion(raw: string): string;
export declare function extractNativeVersionFromGradle(gradleContent: string): string;
export declare function resolveWebVersion(options?: {
  rootDir?: string;
  explicitVersion?: string;
  env?: Record<string, string | undefined>;
  gitRunner?: (args: string[], cwd: string) => string;
}): string;
export declare function buildOtaManifest(options: {
  webVersion: string;
  nativeVersion: string;
  bundleUrl?: string;
  apkUrl?: string;
}): {
  webVersion: string;
  nativeVersion: string;
  bundleUrl: string;
  apkUrl: string;
};
export declare function createZipBuffer(
  entries: Array<{ name: string; data: Uint8Array | string }>
): Uint8Array;
export declare function buildOtaZipBundle(
  distDir: string,
  outZipPath: string
): {
  outPath: string;
  fileCount: number;
  byteLength: number;
};
