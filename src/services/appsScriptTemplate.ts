import { OKOK_CSV_HEADERS } from './storage';

export const APPS_SCRIPT_TEMPLATE_VERSION = '1.0.0';

export const MEDICOES_SHEET_HEADERS = [
  'id',
  'user_id',
  'timestamp',
  ...OKOK_CSV_HEADERS,
  'notes'
] as const;

export const PERFIL_SHEET_HEADERS = [
  'id',
  'name',
  'gender',
  'height_cm',
  'birth_date',
  'activity_level',
  'target_weight_kg',
  'created_at'
] as const;

export const HABITOS_SHEET_HEADERS = [
  'id',
  'user_id',
  'habit_type',
  'recorded_at',
  'value',
  'unit',
  'notes',
  'metadata_json'
] as const;

export interface AppsScriptTemplateOptions {
  secretToken?: string;
}

/**
 * Gera o código Google Apps Script copiável para publicar como Web App pessoal.
 * Cria automaticamente as abas Medicoes, Perfil e Habitos no primeiro uso.
 */
export const buildAppsScriptTemplate = (options: AppsScriptTemplateOptions = {}): string => {
  const tokenLiteral = JSON.stringify((options.secretToken ?? '').trim());
  const medicoesHeaders = JSON.stringify(MEDICOES_SHEET_HEADERS);
  const perfilHeaders = JSON.stringify(PERFIL_SHEET_HEADERS);
  const habitosHeaders = JSON.stringify(HABITOS_SHEET_HEADERS);

  return `// SmartScale PWA — Sincronização Google Sheets (v${APPS_SCRIPT_TEMPLATE_VERSION})
const SECRET_TOKEN = ${tokenLiteral};
const SHEETS = {
  Medicoes: ${medicoesHeaders},
  Perfil: ${perfilHeaders},
  Habitos: ${habitosHeaders}
};

function doGet() {
  return jsonOut_({ ok: true, service: 'SmartScale Sync', version: '${APPS_SCRIPT_TEMPLATE_VERSION}' });
}

function doPost(e) {
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (SECRET_TOKEN && body.token !== SECRET_TOKEN) {
      return jsonOut_({ ok: false, error: 'Token inválido.' });
    }

    if (body.action === 'ping') {
      ensureSheets_();
      return jsonOut_({
        ok: true,
        message: 'Planilha conectada e abas verificadas.',
        sheetNames: Object.keys(SHEETS),
        templateVersion: '${APPS_SCRIPT_TEMPLATE_VERSION}'
      });
    }

    if (body.action === 'pull') {
      const sheets = ensureSheets_();
      return jsonOut_({
        ok: true,
        measurements: readRows_(sheets.Medicoes),
        profiles: readRows_(sheets.Perfil)
      });
    }

    if (body.action === 'push') {
      const lock = LockService.getScriptLock();
      if (!lock.tryLock(10000)) {
        return jsonOut_({ ok: false, error: 'Planilha ocupada, tente novamente.' });
      }
      try {
        const sheets = ensureSheets_();
        const pushedProfiles = upsertRows_(sheets.Perfil, SHEETS.Perfil, body.profiles || [], ['id']);
        const pushedMeasurements = upsertRows_(sheets.Medicoes, SHEETS.Medicoes, body.measurements || [], ['id', 'user_id|timestamp']);
        SpreadsheetApp.flush();
        return jsonOut_({ ok: true, pushedMeasurements, pushedProfiles });
      } finally {
        lock.releaseLock();
      }
    }

    return jsonOut_({ ok: false, error: 'Ação desconhecida.' });
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

function ensureSheets_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const out = {};
  Object.keys(SHEETS).forEach(function (name) {
    let sheet = ss.getSheetByName(name);
    if (!sheet) sheet = ss.insertSheet(name);
    if (sheet.getLastRow() === 0) {
      sheet.appendRow(SHEETS[name]);
      sheet.setFrozenRows(1);
    }
    out[name] = sheet;
  });
  return out;
}

function readRows_(sheet) {
  const values = sheet.getDataRange().getValues();
  if (values.length < 2) return [];
  const headers = values[0].map(String);
  return values.slice(1).map(function (row) {
    const obj = {};
    headers.forEach(function (h, idx) {
      const v = row[idx];
      obj[h] = v instanceof Date ? v.toISOString() : v;
    });
    return obj;
  });
}

function upsertRows_(sheet, headers, items, keySpecs) {
  if (!Array.isArray(items) || items.length === 0) return 0;
  const values = sheet.getDataRange().getValues();
  const colIndex = {};
  headers.forEach(function (h, i) { colIndex[h] = i; });
  const existingKeys = {};

  for (let r = 1; r < values.length; r++) {
    keySpecs.forEach(function (spec) {
      const k = buildKey_(spec, function (f) { return values[r][colIndex[f]]; });
      if (k) existingKeys[spec + ':' + k] = r + 1;
    });
  }

  let count = 0;
  items.forEach(function (item) {
    const rowArr = headers.map(function (h) {
      return item[h] !== undefined && item[h] !== null ? item[h] : '';
    });
    let targetRow = 0;
    for (let s = 0; s < keySpecs.length; s++) {
      const k = buildKey_(keySpecs[s], function (f) { return item[f]; });
      if (k && existingKeys[keySpecs[s] + ':' + k]) {
        targetRow = existingKeys[keySpecs[s] + ':' + k];
        break;
      }
    }
    if (targetRow > 0) {
      sheet.getRange(targetRow, 1, 1, headers.length).setValues([rowArr]);
    } else {
      sheet.appendRow(rowArr);
      const newRow = sheet.getLastRow();
      keySpecs.forEach(function (spec) {
        const k = buildKey_(spec, function (f) { return item[f]; });
        if (k) existingKeys[spec + ':' + k] = newRow;
      });
    }
    count++;
  });
  return count;
}

function buildKey_(spec, getter) {
  const parts = spec.split('|');
  const vals = parts.map(function (p) {
    const raw = getter(p);
    if (raw instanceof Date) return raw.toISOString();
    return raw !== undefined && raw !== null ? String(raw).trim() : '';
  });
  return vals.every(Boolean) ? vals.join('|') : '';
}

function jsonOut_(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}
`;
};
