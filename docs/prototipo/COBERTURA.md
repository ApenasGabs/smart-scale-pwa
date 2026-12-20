# Cobertura de Prototipagem — Smart Scale PWA (Trilha A — Zero Perda)

> **Etapa 1/2 (`APE-2293`)** — Inventário completo de 100% das telas, modais, sheets, fluxos e banners em produção (`https://scale.apenasgabs.dev/`, commit `80dc3d2`).
>
> **Ferramentas utilizadas:**
> - `npx @apenasgabs/agent-standards ux-audit --guide --url https://scale.apenasgabs.dev/` ([`docs/guide/README.md`](../guide/README.md))
> - Exploração interativa no Browserless (`360×680`, `375×812`, `768×1024`, `1440×900` · Light & Dark)

---

## Resumo de Achados (Estado Atual Antes)

| Categoria | Achados |
|---|---|
| **Visual Legado (Hardcoded Dark Navy em Light Mode)** | `MeasurementDetails` (`FLW-04`), `HabitQuickLogModal` (`MOD-05` — Água/Calorias/Jejum/Medidas) e `PetProfileModal` (`MOD-03` — Novo Pet) ainda usam tokens/cores legadas (`#0F172A` / `bg-white` / bordas slate) destoando dos tokens da Nova UI. |
| **Corte / Overflow Mobile (`360×680` e `375×812`)** | `PetProfileModal` (`MOD-03`) não possui rodapé fixo nem `max-h-[90dvh]` com scroll isolado: o campo `Frequência` e os botões de rodapé ficam cortados abaixo da dobra em `360×680` e `375×812`. |
| **Alvos de Toque Próximos (`ux-cramped-targets`)** | `ux-audit` apontou 2 ressalvas: `4px` (< 8px) entre os botões de cabeçalho (`Google Sheets` e `Ocultar valores de peso`) em `375×812` e `768×1024`; `7px` (< 8px) entre `Relatório` e `Perfil` na `BottomNav` em `375×812`. |
| **Erros de Console / Página** | `0` erros de console ou exceções não tratadas durante toda a navegação. |

---

## Matriz Completa de Cobertura (100% das Superfícies)

> A coluna **Board Penpot (Antes/Depois)** e **Print Depois** serão preenchidas na **Etapa 2/2** pelo **Kraken Drafter**.

### 1. Abas Principais (`BottomNav` e Sub-rotas)

| ID | Tela / Funcionalidade | Componente | Print Antes | Board Penpot (Antes/Depois) | Print Depois | Status Visual Atual & Achados (`360×680` / `375×812` / `768×1024` / `1440×900`) |
|---|---|---|---|---|---|---|
| `SCR-01` | **Início (Estado Vazio)** | `DashboardHome.tsx` | [`01-home-empty__light__360x680.png`](antes/01-home-empty__light__360x680.png) / [`dark`](antes/01-home-empty__dark__360x680.png) / [`375×812`](antes/01-home-empty__light__375x812.png) / [`768×1024`](antes/01-home-empty__light__768x1024.png) / [`1440×900`](antes/01-home-empty__light__1440x900.png) | ⏳ Pendente Etapa 2 | ⏳ Pendente | Nova UI. `ux-cramped-targets` no header (4px) e `BottomNav` (7px). |
| `SCR-02` | **Início (Com Pesagem)** | `DashboardHome.tsx` | [`07-home-populated__light__360x680.png`](antes/07-home-populated__light__360x680.png) / [`dark`](antes/07-home-populated__dark__360x680.png) / [`375×812`](antes/02-home-populated-375x812-light.png) | ⏳ Pendente Etapa 2 | ⏳ Pendente | Nova UI. Régua de peso (`WeightRuler`), card de tendência 30d e lista de hábitos. |
| `SCR-03` | **Histórico** | `HistoryView.tsx` / `HistoryList.tsx` | [`16-tab-historico__light__360x680.png`](antes/16-tab-historico__light__360x680.png) / [`dark`](antes/16-tab-historico__dark__360x680.png) / [`768×1024`](antes/16-tab-historico__light__768x1024.png) / [`1440×900`](antes/16-tab-historico__light__1440x900.png) | ⏳ Pendente Etapa 2 | ⏳ Pendente | Nova UI. Filtros (`30 dias`, `90 dias`, `1 ano`, `Tudo`), média e lista com divisor 1px. |
| `SCR-04` | **Relatório › Análise** | `ReportView.tsx` / `ReportAnalysisTab.tsx` | [`17-tab-relatorio-analise__light__360x680.png`](antes/17-tab-relatorio-analise__light__360x680.png) / [`dark`](antes/17-tab-relatorio-analise__dark__360x680.png) / [`768×1024`](antes/17-tab-relatorio-analise__light__768x1024.png) / [`1440×900`](antes/17-tab-relatorio-analise__light__1440x900.png) | ⏳ Pendente Etapa 2 | ⏳ Pendente | Nova UI. Resumo semanal, meta e lista "O que mudou". |
| `SCR-05` | **Relatório › Métricas** | `ReportView.tsx` / `MetricsGrid.tsx` | [`18-tab-relatorio-metricas__light__360x680.png`](antes/18-tab-relatorio-metricas__light__360x680.png) / [`dark`](antes/18-tab-relatorio-metricas__dark__360x680.png) | ⏳ Pendente Etapa 2 | ⏳ Pendente | Nova UI. Lista de composição corporal e métricas com divisor 1px. |
| `SCR-06` | **Perfil** | `ProfileSettingsView.tsx` | [`19-tab-perfil__light__360x680.png`](antes/19-tab-perfil__light__360x680.png) / [`dark`](antes/19-tab-perfil__dark__360x680.png) / [`768×1024`](antes/19-tab-perfil__light__768x1024.png) / [`1440×900`](antes/19-tab-perfil__light__1440x900.png) | ⏳ Pendente Etapa 2 | ⏳ Pendente | Nova UI. Menu de configurações (Balança, Pets, Lembretes, Importar/Exportar, Sheets, Aparência, Sobre). |
| `SCR-07` | **Perfil › Balança** | `ScaleSettingsView.tsx` | [`20-perfil-balanca__light__360x680.png`](antes/20-perfil-balanca__light__360x680.png) / [`dark`](antes/20-perfil-balanca__dark__360x680.png) | ⏳ Pendente Etapa 2 | ⏳ Pendente | Nova UI. Card da balança OKOK e ferramentas de teste (Parear GATT, Simular pesagem, Inspetor BLE). |
| `SCR-08` | **Perfil › Balança › Inspetor BLE** | `BleInspector.tsx` | [`23-inspetor-ble__light__360x680.png`](antes/23-inspetor-ble__light__360x680.png) | ⏳ Pendente Etapa 2 | ⏳ Pendente | Nova UI. Painel expansível de pacotes BLE ao vivo. |
| `SCR-09` | **Perfil › Pets** | `PetsView.tsx` / `PetsSection.tsx` | [`24-perfil-pets__light__360x680.png`](antes/24-perfil-pets__light__360x680.png) | ⏳ Pendente Etapa 2 | ⏳ Pendente | Nova UI. Estado vazio e ação `Adicionar pet`. |
| `SCR-10` | **Perfil › Lembretes e metas** | `ProfileSettingsView.tsx` | [`15-perfil-lembretes-360x680.png`](antes/15-perfil-lembretes-360x680.png) | ⏳ Pendente Etapa 2 | ⏳ Pendente | Nova UI. Subtela de lembretes e meta de peso. |
| `SCR-11` | **Perfil › Aparência** | `ProfileSettingsView.tsx` | [`16-perfil-aparencia-360x680.png`](antes/16-perfil-aparencia-360x680.png) | ⏳ Pendente Etapa 2 | ⏳ Pendente | Nova UI. Seletor de tema (Automático, Claro, Escuro). |
| `SCR-12` | **Perfil › Sobre e privacidade** | `ProfileSettingsView.tsx` | [`17-perfil-sobre-360x680.png`](antes/17-perfil-sobre-360x680.png) | ⏳ Pendente Etapa 2 | ⏳ Pendente | Nova UI. Versão, privacidade local e algoritmos openScale. |

---

### 2. Modais, Sheets e Drawers Interativos

| ID | Modal / Sheet | Componente | Print Antes | Board Penpot (Antes/Depois) | Print Depois | Status Visual Atual & Achados (`360×680` / `375×812`) |
|---|---|---|---|---|---|---|
| `MOD-01` | **Gerenciar Perfis** | `UserModal.tsx` | [`03-modal-gerenciar-perfis__light__360x680.png`](antes/03-modal-gerenciar-perfis__light__360x680.png) / [`375×812`](antes/03-modal-gerenciar-perfis__light__375x812.png) / [`dark`](antes/03-modal-gerenciar-perfis__dark__375x812.png) | ⏳ Pendente Etapa 2 | ⏳ Pendente | Nova UI. `max-h-[90dvh]` com header e footer fixos (`Cancelar` / `Salvar Alterações`) sem corte. |
| `MOD-02` | **Novo / Editar Familiar** | `UserModal.tsx` | [`04-modal-novo-familiar__light__360x680.png`](antes/04-modal-novo-familiar__light__360x680.png) | ⏳ Pendente Etapa 2 | ⏳ Pendente | Nova UI. Formulário de novo familiar dentro do modal de perfis. |
| `SH-01` | **Folha "Outras formas de registrar"** | `QuickActionSheet.tsx` | [`05-sheet-outras-formas__light__360x680.png`](antes/05-sheet-outras-formas__light__360x680.png) / [`375×812`](antes/05-sheet-outras-formas__light__375x812.png) | ⏳ Pendente Etapa 2 | ⏳ Pendente | Nova UI. Bottom sheet com ações: `Digitar peso`, `Pesar um pet`, `Importar OKOK`. |
| `MOD-03` | **Cadastrar / Editar Pet** | `PetProfileModal.tsx` | [`14-modal-cadastrar-pet__light__360x680.png`](antes/14-modal-cadastrar-pet__light__360x680.png) / [`375×812`](antes/14-modal-cadastrar-pet__light__375x812.png) | ⏳ Pendente Etapa 2 | ⏳ Pendente | 🔴 **Legado + Corte Mobile:** visual legado (`bg-white` / slate) e **botões de rodapé cortados** abaixo de `360×680` e `375×812` (falta `max-h-[90dvh]` + footer fixo). |
| `MOD-04` | **Escolher Hábitos (Inline Chip Bar)** | `HabitsSection.tsx` | [`09-modal-escolher-habitos__light__360x680.png`](antes/09-modal-escolher-habitos__light__360x680.png) | ⏳ Pendente Etapa 2 | ⏳ Pendente | Nova UI. Painel inline com chips de seleção (`Água`, `Medidas`, `Jejum`, `Calorias`). |
| `MOD-05` | **Hábitos: Água / Calorias / Jejum / Medidas** | `HabitQuickLogModal.tsx` | [`11-modal-calorias__light__360x680.png`](antes/11-modal-calorias__light__360x680.png) / [`Água`](antes/08b-modal-agua-360x680.png) / [`Jejum`](antes/08d-modal-jejum-360x680.png) / [`Medidas`](antes/08e-modal-medidas-360x680.png) | ⏳ Pendente Etapa 2 | ⏳ Pendente | 🟡 **Visual Legado:** fundo escuro hardcoded (`#0F172A`) mesmo quando o app está em Light Mode. |
| `MOD-06` | **Gráfico de Tendência (30 dias)** | `TrendChartModal.tsx` | [`08-modal-tendencia-30d__light__360x680.png`](antes/08-modal-tendencia-30d__light__360x680.png) | ⏳ Pendente Etapa 2 | ⏳ Pendente | Nova UI. Gráfico completo interativo sem overflow. |
| `MOD-07` | **Google Sheets (OAuth / Padrão / Apps Script)** | `SheetsSyncModal.tsx` | [`15-modal-google-sheets__light__360x680.png`](antes/15-modal-google-sheets__light__360x680.png) / [`375×812`](antes/15-modal-google-sheets__light__375x812.png) | ⏳ Pendente Etapa 2 | ⏳ Pendente | Nova UI. Tela cheia rolável para OAuth, Service Account e Apps Script. |
| `MOD-08` | **Comparação de Histórico** | `HistoryComparisonModal.tsx` | Mapeado via componente (requer seleção de 2 pesagens) | ⏳ Pendente Etapa 2 | ⏳ Pendente | Comparação lado a lado de duas medições do histórico. |

---

### 3. Fluxos Secundários (Pesagem, Pets, Importação/Exportação)

| ID | Fluxo | Componente | Print Antes | Board Penpot (Antes/Depois) | Print Depois | Status Visual Atual & Achados |
|---|---|---|---|---|---|---|
| `FLW-01` | **Pesagem em Andamento** | `WeighingInProgressView.tsx` | [`06-fluxo-pesagem-andamento-360x680.png`](antes/06-fluxo-pesagem-andamento-360x680.png) / [`22-resultado-pesagem__light__360x680.png`](antes/22-resultado-pesagem__light__360x680.png) | ⏳ Pendente Etapa 2 | ⏳ Pendente | Nova UI. Leitura BLE ao vivo / simulador de pesagem. |
| `FLW-02` | **Resultado da Pesagem** | `WeighingResultView.tsx` | Coberto em conjunto com `FLW-01` e `FLW-04` | ⏳ Pendente Etapa 2 | ⏳ Pendente | Nova UI. Resumo pós-pesagem com deltas e CTA para detalhes. |
| `FLW-03` | **Registro Manual de Peso** | `ManualWeightModal.tsx` | [`06-modal-registro-manual__light__360x680.png`](antes/06-modal-registro-manual__light__360x680.png) / [`375×812`](antes/06-modal-registro-manual__light__375x812.png) | ⏳ Pendente Etapa 2 | ⏳ Pendente | Nova UI. Tela cheia com campos Peso, Data, Hora e Gordura opcional. |
| `FLW-04` | **Detalhes da Medição (22 Métricas + Notas + Foto)** | `MeasurementDetails.tsx` | [`16b-detalhes-medicao__light__360x680.png`](antes/16b-detalhes-medicao__light__360x680.png) | ⏳ Pendente Etapa 2 | ⏳ Pendente | 🔴 **Visual Legado Crítico:** cards hardcoded em dark navy (`#0F172A`) mesmo em Light Mode; título `"Detalhes da Medição"` branco sobre fundo claro `#F7FAF8` (falha de contraste). |
| `FLW-05` | **Pesar Pet com Tara (Colo + Sozinha)** | `PetWeighView.tsx` / `PetWeighWizardModal.tsx` | [`14b-fluxo-pesar-pet__light__360x680.png`](antes/14b-fluxo-pesar-pet__light__360x680.png) | ⏳ Pendente Etapa 2 | ⏳ Pendente | Nova UI. Cálculo automático de tara entre peso com pet e peso solo. |
| `FLW-06` | **Importar / Exportar (CSV / OKOK)** | `ImportExportView.tsx` | [`21-perfil-importar-exportar__light__360x680.png`](antes/21-perfil-importar-exportar__light__360x680.png) / [`dark`](antes/21-perfil-importar-exportar__dark__360x680.png) | ⏳ Pendente Etapa 2 | ⏳ Pendente | Nova UI. Cards de exportação CSV, importação CSV e importação do app OKOK. |

---

### 4. Avisos e Banners Condicionais

| ID | Banner / Aviso | Componente | Print Antes | Board Penpot (Antes/Depois) | Print Depois | Status Visual Atual & Achados |
|---|---|---|---|---|---|---|
| `BNR-01` | **Scanner Passivo BLE (`chrome://flags`)** | `DashboardHome.tsx` | [`02-banner-scanner-passivo__light__360x680.png`](antes/02-banner-scanner-passivo__light__360x680.png) | ⏳ Pendente Etapa 2 | ⏳ Pendente | Nova UI. Banner dispensável (`Ver como ativar` / `Agora não`) com botão de copiar flag. |
| `BNR-02` | **Instalação PWA (`beforeinstallprompt`)** | `PwaInstallBanner.tsx` | Condicional (evento de navegador não disparado no headless) | ⏳ Pendente Etapa 2 | ⏳ Pendente | Mapear no Penpot para zero perda na Etapa 2. |
| `BNR-03` | **Atualização Nativa OTA (Capacitor)** | `NativeUpdateBanner.tsx` | Condicional (ambiente Android nativo) | ⏳ Pendente Etapa 2 | ⏳ Pendente | Mapear no Penpot para zero perda na Etapa 2. |
