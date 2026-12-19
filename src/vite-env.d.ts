/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_APP_VERSION?: string;
  readonly VITE_OTA_VERSION_URL?: string;
  readonly VITE_GOOGLE_CLIENT_ID?: string;
  readonly VITE_GOOGLE_ANDROID_CLIENT_ID?: string;
  readonly VITE_GOOGLE_OAUTH_REDIRECT_URI?: string;
  readonly VITE_SHEETS_WORKER_URL?: string;
  readonly VITE_GOOGLE_SERVICE_ACCOUNT_EMAIL?: string;
  readonly VITE_SHEETS_TEMPLATE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
