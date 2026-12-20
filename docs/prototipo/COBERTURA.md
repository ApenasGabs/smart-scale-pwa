# Cobertura de Prototipagem — Smart Scale PWA (Trilha A — Zero Perda)

> **Etapa 1/2 (`APE-2293`) + Etapa 2/2 (`APE-2294`)** — Cobertura **100% (30/30 superfícies + 3 sub-modais de hábitos)** no Penpot (`smart-scale-pwa — Proposta de Layout e UX (v1)`, versão salva **`v2 — Cobertura 100% Antes->Depois (APE-2294)`**), com boards **Antes ➔ Depois** em **Light e Dark (`360×680`)**.
>
> - **Link do Penpot (`Kraken Studio`):** `https://design.apenasgabs.dev/?screen=workspace&team-id=4bf87033-2c0a-801e-8009-1c2f721d61d7&project-id=945c91f5-eead-8011-8009-1e4b83844898&file-id=945c91f5-eead-8011-8009-1e4b8389183f`
> - **Especificação detalhada:** [`TELAS.md`](TELAS.md) | **Tokens & Ergonomia:** [`README.md`](README.md)

---

## Resumo de Cobertura & Correções Projetadas

| Métrica | Resultado |
|---|---|
| **Total de superfícies mapeadas (`APE-2293`)** | **30** (`12` Abas/Sub-rotas + `9` Modais/Sheets + `6` Fluxos + `3` Banners) |
| **Cobertura no Penpot (`Antes ➔ Depois`, Light + Dark `360×680`)** | **30 / 30 (100%)** + 3 sub-modais explícitos de Hábitos (`MOD-05b/c/d`) |
| **Correções críticas aplicadas no protótipo** | `MOD-03` (Pet sem corte em `360×680` + tokens), `MOD-05` (Hábitos sem `#0F172A` hardcoded), `FLW-04` (Detalhes sem `#0F172A`/contraste quebrado), `SCR-01` (gaps `>= 8px` no header/BottomNav) |

---

## Matriz Completa de Cobertura (100% das Superfícies)

### 1. Abas Principais (`BottomNav` e Sub-rotas) — Página `v2 — Antes ➔ Depois: Abas Principais (SCR-01..12)`

| ID | Tela / Funcionalidade | Componente | Print Antes | Board Penpot (Antes/Depois) | Print Depois (Light / Dark `360×680`) | Status |
|---|---|---|---|---|---|---|
| `SCR-01` | **Início (Estado Vazio)** | `DashboardHome.tsx` | [`01-home-empty-360x680-light.png`](antes/01-home-empty-360x680-light.png) / [`dark`](antes/01-home-empty-375x812-dark.png) | `SCR-01 Antes` ➔ `SCR-01 Depois — Light / Dark` | [`Light`](telas/scr-01-inicio-vazio__light__360x680.png) / [`Dark`](telas/scr-01-inicio-vazio__dark__360x680.png) | ✅ Coberto (gap `>= 8px` corrigido) |
| `SCR-02` | **Início (Com Pesagem)** | `DashboardHome.tsx` | [`02-home-populated-375x812-light.png`](antes/02-home-populated-375x812-light.png) / [`dark`](antes/02-home-populated-375x812-dark.png) | `SCR-02 Antes` ➔ `SCR-02 Depois — Light / Dark` | [`Light`](telas/scr-02-inicio-populado__light__360x680.png) / [`Dark`](telas/scr-02-inicio-populado__dark__360x680.png) | ✅ Coberto |
| `SCR-03` | **Histórico** | `HistoryView.tsx` / `HistoryList.tsx` | [`10-aba-historico-375x812-light.png`](antes/10-aba-historico-375x812-light.png) / [`dark`](antes/10-aba-historico-375x812-dark.png) | `SCR-03 Antes` ➔ `SCR-03 Depois — Light / Dark` | [`Light`](telas/scr-03-historico__light__360x680.png) / [`Dark`](telas/scr-03-historico__dark__360x680.png) | ✅ Coberto |
| `SCR-04` | **Relatório › Análise** | `ReportView.tsx` / `ReportAnalysisTab.tsx` | [`11-relatorio-analise-375x812-light.png`](antes/11-relatorio-analise-375x812-light.png) / [`dark`](antes/11-relatorio-analise-375x812-dark.png) | `SCR-04 Antes` ➔ `SCR-04 Depois — Light / Dark` | [`Light`](telas/scr-04-relatorio-analise__light__360x680.png) / [`Dark`](telas/scr-04-relatorio-analise__dark__360x680.png) | ✅ Coberto |
| `SCR-05` | **Relatório › Métricas** | `ReportView.tsx` / `MetricsGrid.tsx` | [`11b-relatorio-metricas-375x812-light.png`](antes/11b-relatorio-metricas-375x812-light.png) / [`dark`](antes/11b-relatorio-metricas-375x812-dark.png) | `SCR-05 Antes` ➔ `SCR-05 Depois — Light / Dark` | [`Light`](telas/scr-05-relatorio-metricas__light__360x680.png) / [`Dark`](telas/scr-05-relatorio-metricas__dark__360x680.png) | ✅ Coberto |
| `SCR-06` | **Perfil** | `ProfileSettingsView.tsx` | [`12-aba-perfil-375x812-light.png`](antes/12-aba-perfil-375x812-light.png) / [`dark`](antes/12-aba-perfil-375x812-dark.png) | `SCR-06 Antes` ➔ `SCR-06 Depois — Light / Dark` | [`Light`](telas/scr-06-perfil__light__360x680.png) / [`Dark`](telas/scr-06-perfil__dark__360x680.png) | ✅ Coberto |
| `SCR-07` | **Perfil › Balança** | `ScaleSettingsView.tsx` | [`12b-perfil-balanca-375x812-light.png`](antes/12b-perfil-balanca-375x812-light.png) / [`dark`](antes/12b-perfil-balanca-375x812-dark.png) | `SCR-07 Antes` ➔ `SCR-07 Depois — Light / Dark` | [`Light`](telas/scr-07-perfil-balanca__light__360x680.png) / [`Dark`](telas/scr-07-perfil-balanca__dark__360x680.png) | ✅ Coberto |
| `SCR-08` | **Perfil › Balança › Inspetor BLE** | `BleInspector.tsx` | [`12b-perfil-balanca-375x812-light.png`](antes/12b-perfil-balanca-375x812-light.png) | `SCR-08 Antes` ➔ `SCR-08 Depois — Light / Dark` | [`Light`](telas/scr-08-inspetor-ble__light__360x680.png) / [`Dark`](telas/scr-08-inspetor-ble__dark__360x680.png) | ✅ Coberto |
| `SCR-09` | **Perfil › Pets** | `PetsView.tsx` / `PetsSection.tsx` | [`12-aba-perfil-375x812-light.png`](antes/12-aba-perfil-375x812-light.png) | `SCR-09 Antes` ➔ `SCR-09 Depois — Light / Dark` | [`Light`](telas/scr-09-perfil-pets__light__360x680.png) / [`Dark`](telas/scr-09-perfil-pets__dark__360x680.png) | ✅ Coberto |
| `SCR-10` | **Perfil › Lembretes e metas** | `ProfileSettingsView.tsx` | [`15-perfil-lembretes-360x680.png`](antes/15-perfil-lembretes-360x680.png) | `SCR-10 Antes` ➔ `SCR-10 Depois — Light / Dark` | [`Light`](telas/scr-10-perfil-lembretes__light__360x680.png) / [`Dark`](telas/scr-10-perfil-lembretes__dark__360x680.png) | ✅ Coberto |
| `SCR-11` | **Perfil › Aparência** | `ProfileSettingsView.tsx` | [`16-perfil-aparencia-360x680.png`](antes/16-perfil-aparencia-360x680.png) | `SCR-11 Antes` ➔ `SCR-11 Depois — Light / Dark` | [`Light`](telas/scr-11-perfil-aparencia__light__360x680.png) / [`Dark`](telas/scr-11-perfil-aparencia__dark__360x680.png) | ✅ Coberto |
| `SCR-12` | **Perfil › Sobre e privacidade** | `ProfileSettingsView.tsx` | [`12-aba-perfil-375x812-light.png`](antes/12-aba-perfil-375x812-light.png) | `SCR-12 Antes` ➔ `SCR-12 Depois — Light / Dark` | [`Light`](telas/scr-12-perfil-sobre__light__360x680.png) / [`Dark`](telas/scr-12-perfil-sobre__dark__360x680.png) | ✅ Coberto |

---

### 2. Modais, Sheets e Drawers Interativos — Página `v2 — Antes ➔ Depois: Modais & Sheets (MOD-01..08, SH-01)`

| ID | Modal / Sheet | Componente | Print Antes | Board Penpot (Antes/Depois) | Print Depois (Light / Dark `360×680`) | Status |
|---|---|---|---|---|---|---|
| `MOD-01` | **Gerenciar Perfis** | `UserModal.tsx` | [`03-modal-gerenciar-perfis-360x680.png`](antes/03-modal-gerenciar-perfis-360x680.png) / [`375×812`](antes/03-modal-gerenciar-perfis-375x812.png) | `MOD-01 Antes` ➔ `MOD-01 Depois — Light / Dark` | [`Light`](telas/mod-01-gerenciar-perfis__light__360x680.png) / [`Dark`](telas/mod-01-gerenciar-perfis__dark__360x680.png) | ✅ Coberto |
| `MOD-02` | **Novo / Editar Familiar** | `UserModal.tsx` | [`03b-modal-novo-familiar-360x680.png`](antes/03b-modal-novo-familiar-360x680.png) | `MOD-02 Antes` ➔ `MOD-02 Depois — Light / Dark` | [`Light`](telas/mod-02-novo-familiar__light__360x680.png) / [`Dark`](telas/mod-02-novo-familiar__dark__360x680.png) | ✅ Coberto |
| `SH-01` | **Folha "Outras formas de registrar"** | `QuickActionSheet.tsx` | [`04-sheet-outras-formas-360x680.png`](antes/04-sheet-outras-formas-360x680.png) | `SH-01 Antes` ➔ `SH-01 Depois — Light / Dark` | [`Light`](telas/sh-01-outras-formas__light__360x680.png) / [`Dark`](telas/sh-01-outras-formas__dark__360x680.png) | ✅ Coberto |
| `MOD-03` | **Cadastrar / Editar Pet** | `PetProfileModal.tsx` | [`09-modal-cadastrar-pet-360x680.png`](antes/09-modal-cadastrar-pet-360x680.png) | `MOD-03 Antes` ➔ `MOD-03 Depois — Light / Dark` | [`Light`](telas/mod-03-cadastrar-pet__light__360x680.png) / [`Dark`](telas/mod-03-cadastrar-pet__dark__360x680.png) | ✅ Coberto (`max-h-[90dvh]` + tokens) |
| `MOD-04` | **Escolher Hábitos (Inline Chip Bar)** | `HabitsSection.tsx` | [`08-habitos-escolher-360x680.png`](antes/08-habitos-escolher-360x680.png) | `MOD-04 Antes` ➔ `MOD-04 Depois — Light / Dark` | [`Light`](telas/mod-04-escolher-habitos__light__360x680.png) / [`Dark`](telas/mod-04-escolher-habitos__dark__360x680.png) | ✅ Coberto |
| `MOD-05` | **Hábitos: Calorias / Água / Jejum / Medidas** | `HabitQuickLogModal.tsx` | [`Calorias`](antes/08c-modal-calorias-360x680.png) / [`Água`](antes/08b-modal-agua-360x680.png) / [`Jejum`](antes/08d-modal-jejum-360x680.png) / [`Medidas`](antes/08e-modal-medidas-360x680.png) | `MOD-05..05d Antes` ➔ `Depois — Light / Dark` | [`Calorias`](telas/mod-05-habito-calorias__light__360x680.png) / [`Água`](telas/mod-05b-habito-agua__light__360x680.png) / [`Jejum`](telas/mod-05c-habito-jejum__light__360x680.png) / [`Medidas`](telas/mod-05d-habito-medidas__light__360x680.png) (+ Dark) | ✅ Coberto (sem `#0F172A` hardcoded) |
| `MOD-06` | **Gráfico de Tendência (30 dias)** | `TrendChartModal.tsx` | [`07-modal-grafico-tendencia-360x680.png`](antes/07-modal-grafico-tendencia-360x680.png) | `MOD-06 Antes` ➔ `MOD-06 Depois — Light / Dark` | [`Light`](telas/mod-06-grafico-tendencia__light__360x680.png) / [`Dark`](telas/mod-06-grafico-tendencia__dark__360x680.png) | ✅ Coberto |
| `MOD-07` | **Google Sheets (OAuth / Padrão / Apps Script)** | `SheetsSyncModal.tsx` | [`13-modal-google-sheets-360x680.png`](antes/13-modal-google-sheets-360x680.png) | `MOD-07 Antes` ➔ `MOD-07 Depois — Light / Dark` | [`Light`](telas/mod-07-google-sheets__light__360x680.png) / [`Dark`](telas/mod-07-google-sheets__dark__360x680.png) | ✅ Coberto |
| `MOD-08` | **Comparação de Histórico** | `HistoryComparisonModal.tsx` | [`10-aba-historico-375x812-light.png`](antes/10-aba-historico-375x812-light.png) | `MOD-08 Antes` ➔ `MOD-08 Depois — Light / Dark` | [`Light`](telas/mod-08-comparacao-historico__light__360x680.png) / [`Dark`](telas/mod-08-comparacao-historico__dark__360x680.png) | ✅ Coberto |

---

### 3. Fluxos Secundários & Banners — Página `v2 — Antes ➔ Depois: Fluxos & Banners (FLW-01..06, BNR-01..03)`

| ID | Fluxo / Banner | Componente | Print Antes | Board Penpot (Antes/Depois) | Print Depois (Light / Dark `360×680`) | Status |
|---|---|---|---|---|---|---|
| `FLW-01` | **Pesagem em Andamento** | `WeighingInProgressView.tsx` | [`06-fluxo-pesagem-andamento-360x680.png`](antes/06-fluxo-pesagem-andamento-360x680.png) | `FLW-01 Antes` ➔ `FLW-01 Depois — Light / Dark` | [`Light`](telas/flw-01-pesagem-andamento__light__360x680.png) / [`Dark`](telas/flw-01-pesagem-andamento__dark__360x680.png) | ✅ Coberto |
| `FLW-02` | **Resultado da Pesagem** | `WeighingResultView.tsx` | [`02-home-populated-375x812-light.png`](antes/02-home-populated-375x812-light.png) | `FLW-02 Antes` ➔ `FLW-02 Depois — Light / Dark` | [`Light`](telas/flw-02-pesagem-resultado__light__360x680.png) / [`Dark`](telas/flw-02-pesagem-resultado__dark__360x680.png) | ✅ Coberto |
| `FLW-03` | **Registro Manual de Peso** | `ManualWeightModal.tsx` | [`05-modal-registro-manual-360x680.png`](antes/05-modal-registro-manual-360x680.png) | `FLW-03 Antes` ➔ `FLW-03 Depois — Light / Dark` | [`Light`](telas/flw-03-registro-manual__light__360x680.png) / [`Dark`](telas/flw-03-registro-manual__dark__360x680.png) | ✅ Coberto |
| `FLW-04` | **Detalhes da Medição (22 Métricas + Notas + Foto)** | `MeasurementDetails.tsx` | [`10b-detalhes-medicao-375x812.png`](antes/10b-detalhes-medicao-375x812.png) | `FLW-04 Antes` ➔ `FLW-04 Depois — Light / Dark` | [`Light`](telas/flw-04-detalhes-medicao__light__360x680.png) / [`Dark`](telas/flw-04-detalhes-medicao__dark__360x680.png) | ✅ Coberto (sem `#0F172A`/contraste quebrado) |
| `FLW-05` | **Pesar Pet com Tara (Colo + Sozinha)** | `PetWeighView.tsx` / `PetWeighWizardModal.tsx` | [`09b-pet-pesar-tara-360x680.png`](antes/09b-pet-pesar-tara-360x680.png) | `FLW-05 Antes` ➔ `FLW-05 Depois — Light / Dark` | [`Light`](telas/flw-05-pesar-pet-tara__light__360x680.png) / [`Dark`](telas/flw-05-pesar-pet-tara__dark__360x680.png) | ✅ Coberto |
| `FLW-06` | **Importar / Exportar (CSV / OKOK)** | `ImportExportView.tsx` | [`14-importar-exportar-360x680.png`](antes/14-importar-exportar-360x680.png) | `FLW-06 Antes` ➔ `FLW-06 Depois — Light / Dark` | [`Light`](telas/flw-06-importar-exportar__light__360x680.png) / [`Dark`](telas/flw-06-importar-exportar__dark__360x680.png) | ✅ Coberto |
| `BNR-01` | **Scanner Passivo BLE (`chrome://flags`)** | `DashboardHome.tsx` | [`02-banner-scanner-passivo__light__360x680.png`](antes/02-banner-scanner-passivo__light__360x680.png) | `BNR-01 Antes` ➔ `BNR-01 Depois — Light / Dark` | [`Light`](telas/bnr-01-banner-scanner-passivo__light__360x680.png) / [`Dark`](telas/bnr-01-banner-scanner-passivo__dark__360x680.png) | ✅ Coberto |
| `BNR-02` | **Instalação PWA (`beforeinstallprompt`)** | `PwaInstallBanner.tsx` | Condicional (navegador) | `BNR-02 Antes` ➔ `BNR-02 Depois — Light / Dark` | [`Light`](telas/bnr-02-banner-instalacao-pwa__light__360x680.png) / [`Dark`](telas/bnr-02-banner-instalacao-pwa__dark__360x680.png) | ✅ Coberto |
| `BNR-03` | **Atualização Nativa OTA (Capacitor)** | `NativeUpdateBanner.tsx` | Condicional (Android nativo) | `BNR-03 Antes` ➔ `BNR-03 Depois — Light / Dark` | [`Light`](telas/bnr-03-banner-atualizacao-ota__light__360x680.png) / [`Dark`](telas/bnr-03-banner-atualizacao-ota__dark__360x680.png) | ✅ Coberto |
