import { defineConfig, Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { resolveWebVersion } from './scripts/generate-ota-manifest.mjs';
import {
  CLINICAL_PRECISION_TOKENS,
  getThemeMetaColor,
  hexToRgbChannels
} from './src/styles/tokens';

const resolvedWebVersion = resolveWebVersion({ rootDir: process.cwd() });

const injectClinicalPrecisionHtmlTokens = (): Plugin => ({
  name: 'inject-clinical-precision-html-tokens',
  transformIndexHtml(html) {
    const replacements: Record<string, string> = {
      __THEME_COLOR_LIGHT__: getThemeMetaColor('light', false),
      __THEME_COLOR_DARK__: getThemeMetaColor('dark', false),
      __THEME_COLOR_GLASS_LIGHT__: getThemeMetaColor('light', true),
      __THEME_COLOR_GLASS_DARK__: getThemeMetaColor('dark', true),
      __GLASS_OPACITY_LIGHT__: String(CLINICAL_PRECISION_TOKENS.glass['opacity-light']),
      __GLASS_OPACITY_DARK__: String(CLINICAL_PRECISION_TOKENS.glass['opacity-dark']),
      __GLASS_FROST__: String(CLINICAL_PRECISION_TOKENS.glass.frost),
      __LIGHT_SURFACE_RGB__: hexToRgbChannels(CLINICAL_PRECISION_TOKENS.color.light.surface),
      __DARK_SURFACE_RGB__: hexToRgbChannels(CLINICAL_PRECISION_TOKENS.color.dark.surface)
    };

    return Object.entries(replacements).reduce(
      (acc, [placeholder, value]) => acc.split(placeholder).join(value),
      html
    );
  }
});

export default defineConfig({
  define: {
    'import.meta.env.VITE_APP_VERSION': JSON.stringify(resolvedWebVersion)
  },
  plugins: [
    injectClinicalPrecisionHtmlTokens(),
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png', 'icons/*.png'],
      manifest: {
        name: 'Smart Scale PWA - Bioimpedância',
        short_name: 'SmartScale',
        description: 'Acompanhe seu peso e composição corporal via Bluetooth com total privacidade e funcionamento offline.',
        theme_color: getThemeMetaColor('light', false),
        background_color: CLINICAL_PRECISION_TOKENS.color.light['bg-app'],
        display: 'standalone',
        orientation: 'portrait',
        categories: ['health', 'fitness'],
        icons: [
          {
            src: '/pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png'
          },
          {
            src: '/pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png'
          },
          {
            src: '/pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable'
          }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        navigateFallbackDenylist: [/^\/api\//, /^\/version\.json$/, /^\/web-bundle\.zip$/],
        runtimeCaching: [
          {
            urlPattern: ({ request }) => request.destination === 'style' || request.destination === 'script' || request.destination === 'worker',
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'static-resources',
            },
          },
        ]
      }
    })
  ]
});
