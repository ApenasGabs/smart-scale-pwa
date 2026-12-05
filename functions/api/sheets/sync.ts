import {
  MEDICOES_HEADERS,
  PERFIL_HEADERS,
  SheetsWorkerEnv,
  buildCorsHeaders,
  checkRateLimit,
  ensureSheetsAndHeaders,
  extractSpreadsheetIdFromInput,
  getGoogleAccessToken,
  isOriginAllowed,
  jsonResponse,
  readSheetObjects,
  upsertSheetObjects
} from './_shared';

interface SyncRequestBody {
  action?: 'push' | 'pull' | 'sync';
  spreadsheetId?: string;
  spreadsheetUrl?: string;
  measurements?: Array<Record<string, unknown>>;
  profiles?: Array<Record<string, unknown>>;
}

const MAX_ITEMS_PER_REQUEST = 2000;

export const onRequestOptions = (context: {
  request: Request;
  env: SheetsWorkerEnv;
}): Response => {
  const origin = context.request.headers.get('Origin');
  if (!isOriginAllowed(origin, context.env)) {
    return jsonResponse({ ok: false, error: 'Origem não autorizada.' }, 403, origin);
  }
  return new Response(null, { status: 204, headers: buildCorsHeaders(origin) });
};

export const onRequestPost = async (context: {
  request: Request;
  env: SheetsWorkerEnv;
}): Promise<Response> => {
  const origin = context.request.headers.get('Origin');
  if (!isOriginAllowed(origin, context.env)) {
    return jsonResponse({ ok: false, error: 'Origem não autorizada.' }, 403, origin);
  }

  const clientIp =
    context.request.headers.get('CF-Connecting-IP') ??
    context.request.headers.get('X-Forwarded-For') ??
    'anonymous';
  if (!checkRateLimit(`sync:${clientIp}`)) {
    return jsonResponse(
      { ok: false, error: 'Muitas requisições. Aguarde alguns segundos e tente novamente.' },
      429,
      origin
    );
  }

  let body: SyncRequestBody;
  try {
    body = (await context.request.json()) as SyncRequestBody;
  } catch {
    return jsonResponse({ ok: false, error: 'Payload JSON inválido.' }, 400, origin);
  }

  const spreadsheetId =
    extractSpreadsheetIdFromInput(body.spreadsheetId) ??
    extractSpreadsheetIdFromInput(body.spreadsheetUrl);

  if (!spreadsheetId) {
    return jsonResponse(
      { ok: false, error: 'URL ou ID da planilha Google Sheets inválido.' },
      400,
      origin
    );
  }

  const action = body.action ?? 'sync';
  const incomingMeasurements = Array.isArray(body.measurements) ? body.measurements : [];
  const incomingProfiles = Array.isArray(body.profiles) ? body.profiles : [];

  if (
    incomingMeasurements.length > MAX_ITEMS_PER_REQUEST ||
    incomingProfiles.length > MAX_ITEMS_PER_REQUEST
  ) {
    return jsonResponse(
      { ok: false, error: `Limite máximo de ${MAX_ITEMS_PER_REQUEST} registros por requisição.` },
      413,
      origin
    );
  }

  try {
    const accessToken = await getGoogleAccessToken(context.env);
    await ensureSheetsAndHeaders(spreadsheetId, accessToken);

    let pushedMeasurements = 0;
    let pushedProfiles = 0;

    if (action === 'push' || action === 'sync') {
      pushedProfiles = await upsertSheetObjects(
        spreadsheetId,
        'Perfil',
        PERFIL_HEADERS,
        incomingProfiles,
        ['id'],
        accessToken
      );
      pushedMeasurements = await upsertSheetObjects(
        spreadsheetId,
        'Medicoes',
        MEDICOES_HEADERS,
        incomingMeasurements,
        ['id', 'user_id|timestamp'],
        accessToken
      );
    }

    if (action === 'push') {
      return jsonResponse(
        {
          ok: true,
          pushedMeasurements,
          pushedProfiles
        },
        200,
        origin
      );
    }

    const [medicoesData, perfilData] = await Promise.all([
      readSheetObjects(spreadsheetId, 'Medicoes', accessToken),
      readSheetObjects(spreadsheetId, 'Perfil', accessToken)
    ]);

    return jsonResponse(
      {
        ok: true,
        pushedMeasurements,
        pushedProfiles,
        measurements: medicoesData.rows,
        profiles: perfilData.rows
      },
      200,
      origin
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Falha ao sincronizar com Google Sheets.';
    const status = message.includes('Acesso negado')
      ? 403
      : message.includes('não encontrada')
        ? 404
        : 500;
    return jsonResponse({ ok: false, error: message }, status, origin);
  }
};
