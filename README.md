# 📱 SmartScale PWA - Bioimpedância & Web Bluetooth

[![Release & Deploy](https://github.com/ApenasGabs/smart-scale-pwa/actions/workflows/release.yml/badge.svg)](https://github.com/ApenasGabs/smart-scale-pwa/actions/workflows/release.yml)
[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg)](https://www.gnu.org/licenses/gpl-3.0)
[![PWA Ready](https://img.shields.io/badge/PWA-Offline--First-0d9488.svg)](https://scale.apenasgabs.dev)
[![Production](https://img.shields.io/badge/Production-scale.apenasgabs.dev-success.svg)](https://scale.apenasgabs.dev)

> **Progressive Web App (PWA)** de código aberto para leitura e sincronização de balanças corporais inteligentes Bluetooth (protocolos Chipsea / OKOK e Bluetooth SIG padrão), com cálculo científico de bioimpedância, 100% offline e privacidade total.

---

## 🌐 Acesso em Produção
* **Domínio Oficial:** **[https://scale.apenasgabs.dev](https://scale.apenasgabs.dev)**
* **Alias Cloudflare:** [https://smart-scale-pwa.pages.dev](https://smart-scale-pwa.pages.dev)
* **Fork de Referência Upstream:** [ApenasGabs/openScale](https://github.com/ApenasGabs/openScale)

---

## 🚀 Funcionalidades
- **Conexão Web Bluetooth Nativa:** Conecta diretamente à balança física via Bluetooth Low Energy (BLE) sem intermediários.
- **Protocolo Chipsea / OKOK:** Suporte aos serviços proprietários `0xFFF0` e decodificação dos pacotes hexadecimais `0xCA`.
- **Cálculo de Bioimpedância (openScale):** Fórmulas de Kushner (resistência elétrica em $\Omega$), Deurenberg e Mifflin-St Jeor para cálculo de % de gordura, massa muscular, água corporal, gordura visceral, massa óssea, TMB e idade metabólica.
- **PWA Offline-First:** Funciona 100% desconectado da internet com cache automático via Workbox (`dist/sw.js`).
- **Múltiplos Perfis:** Gerencie perfis biométricos para toda a família no mesmo dispositivo.
- **Exportação de Dados:** Exportação em formato CSV compatível com o **openScale** e backup JSON.
- **Simulador Integrado:** Permite testar o app e a visualização de métricas mesmo sem a balança por perto.

📖 **[Guia visual de funcionalidades](docs/guide/README.md)**: telas e passo a passo (pesagem, hábitos, histórico, pets e perfil) com prints em tema claro e escuro.

<details>
<summary>Como regenerar o guia</summary>

O guia é gerado pelo modo `--guide` do [agent-standards](https://github.com/ApenasGabs/agent-standards) contra um build local, com dados fictícios definidos em `docs/guide/guide.config.json`:

```bash
npm run build && npx vite preview --port 4173 &
npx @apenasgabs/agent-standards ux-audit --config docs/guide/guide.config.json --url http://localhost:4173 --local --guide
# remove a lista automática "Ações nesta tela" (repete o "Como usar" e traz rótulos soltos)
python3 - <<'PY'
p = 'docs/guide/README.md'; s = open(p, encoding='utf-8').read()
a = s.index('### Ações nesta tela'); open(p, 'w', encoding='utf-8').write(s[:a] + s[s.index('---', a):])
PY
```

Notas: os prints dos fluxos são páginas inteiras, por isso o viewport desktop do config tem altura de 2800 px (os modais cobrem a página toda). Os fluxos são capturados só no tema claro (comportamento do gerador); o Início tem claro/escuro e viewports secundários colapsáveis.

</details>

---

## 🔄 Pipeline de CI/CD & Release Automática
O repositório utiliza **GitHub Actions** (`.github/workflows/release.yml`) para automação contínua:
1. **Pull Requests:** Executa testes unitários com Vitest (`npm test`) e validação de compilação TypeScript (`npm run build`).
2. **Merge na branch `main`:**
   * Executa a suíte completa de testes e validação.
   * Analisa os commits convencionais (`feat:`, `fix:`, `perf:`).
   * Calcula o bump de versão semântico (`patch`, `minor`, `major`).
   * Gera o changelog categorizado automaticamente (`.github/release.yml`).
   * Publica a tag Git (`vX.Y.Z`) e a **GitHub Release** oficial.
   * Realiza o deploy contínuo na CDN da Cloudflare Pages.

---

## 💻 Desenvolvimento Local
```bash
# Clonar o repositório
git clone https://github.com/ApenasGabs/smart-scale-pwa.git
cd smart-scale-pwa

# Instalar dependências
npm install --include=dev

# Executar suíte de testes
npm test

# Iniciar servidor de desenvolvimento local
npm run dev

# Compilar para produção
npm run build
```

---

## ☁️ Sincronização com Google Sheets (OAuth 2.0 `drive.file`)
O SmartScale suporta três modos de sincronização offline-first com o Google Sheets:
1. **Google Sheets (OAuth 2.0)** — conexão em 1 clique com escopo restrito `https://www.googleapis.com/auth/drive.file` (cria/localiza automaticamente a planilha `SmartScale - Histórico`).
2. **Planilha Padrão (Service Account)** — compartilhamento manual com e-mail de serviço.
3. **Apps Script (Avançado)** — webhook pessoal via Google Apps Script.

### Configuração do `VITE_GOOGLE_CLIENT_ID` (Google Cloud Console)
1. Acesse o [Google Cloud Console](https://console.cloud.google.com/) e crie um projeto.
2. Em **APIs e Serviços > Biblioteca**, ative:
   - **Google Sheets API**
   - **Google Drive API**
3. Configure a **Tela de permissão OAuth** (External) adicionando apenas o escopo `https://www.googleapis.com/auth/drive.file`.
4. Em **Credenciais > Criar credenciais > ID do cliente OAuth**:
   - **Aplicativo da Web (PWA):** adicione suas origens autorizadas (ex: `https://scale.apenasgabs.dev`, `http://localhost:5173`) e copie o Client ID para `VITE_GOOGLE_CLIENT_ID`.
   - **Android / Capacitor (opcional):** crie um Client ID OAuth com redirect URI `com.apenasgabs.smartscale:/oauth2redirect` e defina `VITE_GOOGLE_ANDROID_CLIENT_ID` (ou reutilize `VITE_GOOGLE_OAUTH_REDIRECT_URI`).
5. Defina `VITE_GOOGLE_CLIENT_ID` nas variáveis de ambiente do build (ex: `.env.local` ou Cloudflare Pages).

---

## 📄 Licença
Distribuído sob a licença **GNU General Public License v3.0 (GPLv3)**. Veja `LICENSE` para mais detalhes.
