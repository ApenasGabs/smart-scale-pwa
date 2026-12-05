import {
  SheetsWorkerEnv,
  WORKER_TEMPLATE_VERSION,
  buildCorsHeaders,
  checkRateLimit,
  ensureSheetsAndHeaders,
  extractSpreadsheetIdFromInput,
  getGoogleAccessToken,
  isOriginAllowed,
  jsonResponse
} from './_shared';

interface ValidateRequestBody {
  spreadsheetId?: string;
  spreadsheetUrl?: string;
}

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
  if (!checkRateLimit(`validate:${clientIp}`)) {
    return jsonResponse(
      { ok: false, error: 'Muitas requisições. Aguarde alguns segundos e tente novamente.' },
      429,
      origin
    );
  }

  let body: ValidateRequestBody;
  try {
    body = (await context.request.json()) as ValidateRequestBody;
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

  try {
    const accessToken = await getGoogleAccessToken(context.env);
    const result = await ensureSheetsAndHeaders(spreadsheetId, accessToken);
    return jsonResponse(
      {
        ok: true,
        spreadsheetId,
        spreadsheetTitle: result.spreadsheetTitle,
        sheetNames: result.sheetNames,
        templateVersion: WORKER_TEMPLATE_VERSION,
        message: `Planilha "${result.spreadsheetTitle}" conectada e cabeçalhos OKOK verificados.`
      },
      200,
      origin
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Falha ao validar planilha.';
    const status = message.includes('Acesso negado')
      ? 403
      : message.includes('não encontrada')
        ? 404
        : 500;
    return jsonResponse({ ok: false, error: message }, status, origin);
  }
};
