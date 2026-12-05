# Setup da Sincronização Google Sheets (Planilha Padrão + Service Account)

Este guia descreve a configuração única (**1x pelo operador**) para habilitar a sincronização simplificada de 3 passos no SmartScale PWA via Cloudflare Pages Functions.

## 1. Criar Service Account no Google Cloud Console
1. Acesse o [Google Cloud Console](https://console.cloud.google.com/) e crie ou selecione um projeto.
2. Em **APIs e Serviços > Biblioteca**, ative a **Google Sheets API**.
3. Em **IAM e Administrador > Contas de serviço**, clique em **Criar conta de serviço** (ex.: `smartscale-sync`).
4. Abra a conta criada, vá em **Chaves > Adicionar chave > Criar nova chave > JSON** e baixe o arquivo.
5. Anote os dois campos do JSON:
   - `client_email` (ex.: `smartscale-sync@seu-projeto.iam.gserviceaccount.com`)
   - `private_key` (chave PEM completa `-----BEGIN PRIVATE KEY-----...`)

## 2. Criar a Planilha Modelo (`/copy`)
1. Crie uma planilha no Google Sheets com as abas `Medicoes` e `Perfil` (os cabeçalhos das 22 colunas OKOK são os mesmos definidos em `src/services/appsScriptTemplate.ts`).
2. Configure o compartilhamento da planilha modelo como **Qualquer pessoa com o link pode ver (Leitor)**.
3. Copie a URL da planilha e troque `/edit...` por `/copy` no final:
   ```
   https://docs.google.com/spreadsheets/d/<SEU_TEMPLATE_ID>/copy
   ```

## 3. Configurar Secrets e Variáveis no Cloudflare Pages
No painel do projeto **smart-scale-pwa** no Cloudflare Pages (**Settings > Environment variables**):

### Secrets de Runtime (Pages Functions `/api/sheets/*`)
- `GOOGLE_SERVICE_ACCOUNT_EMAIL`: valor de `client_email`
- `GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY`: valor completo de `private_key` (pode manter `\n` escapado ou quebras de linha reais)
- `ALLOWED_ORIGINS` *(opcional)*: lista separada por vírgula de origens extras permitidas no CORS

### Variáveis de Build (Frontend Vite)
- `VITE_SHEETS_TEMPLATE_URL`: URL `/copy` da planilha padrão
- `VITE_SHEETS_SERVICE_EMAIL`: mesmo e-mail da Service Account (`client_email`) para o botão **Copiar e-mail de serviço**
- `VITE_SHEETS_WORKER_URL` *(opcional)*: URL base alternativa caso o Worker esteja hospedado em outro domínio (padrão web: `/api/sheets`; padrão Capacitor nativo: `https://scale.apenasgabs.dev/api/sheets`)
