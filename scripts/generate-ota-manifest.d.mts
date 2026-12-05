export declare const DEFAULT_BUNDLE_URL: string;
export declare const DEFAULT_APK_URL: string;

export declare function normalizeVersion(raw: string): string;
export declare function extractNativeVersionFromGradle(gradleContent: string): string;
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
