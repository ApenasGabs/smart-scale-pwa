# Especificação Tela a Tela — SmartScale PWA (Performance Biometric)

Este documento detalha a arquitetura de informação, componentes, interações e estados de cada tela, modal, sheet e banner prototipados nas páginas `01` a `05` do arquivo FigCraft.

---

## Página 01 — Fluxo Principal

### 1. Home / Dashboard (`DashboardHome`)
- **Viewports:** `375×812` (Dark OLED, Light Mode, Modo Privacidade `***`), `1440×900` (Desktop 2 colunas).
- **Top Bar integrada:**
  - Esquerda: Pill do perfil ativo (`GA Gabriel v`, `44px` de altura) ➔ abre `UserModal`.
  - Direita: Botão `Cloud Sync` (`44×44px`) ➔ abre `SheetsSyncModal`; Botão `Privacidade` (`44×44px`, oculta valores em `***`); Pill CTA primário `+ Pesar` (`accent/mint`) ➔ inicia fluxo `WeighingInProgressView`.
- **Hierarquia Progressiva:**
  1. **Macro:** Timestamp + origem (`ULTIMA LEITURA · HOJE, 07:18 · OKOK`), Peso Hero `74,2 kg` (`54px` tabular), pill de delta semanal (`-0,4 kg na semana`) + `Meta: 73,0 kg`, curva suave de média móvel (`SEG..HOJ`).
  2. **Médio:** Um único card agrupado (`#14161A` / `#FFFFFF`) com 3 barras finas de faixa ideal: `Gordura corporal (17,8%)`, `Massa muscular (57,9 kg)` e `Água corporal (59,0%)`.
  3. **Micro:** Lista limpa `BIOIMPEDÂNCIA SECUNDÁRIA` com divisores `1px` (`IMC`, `Gordura Visceral`, `Idade Metabólica`) + link `Ver 22 métricas >` para `MeasurementDetails`.
  4. **Acesso rápido:** Strip `Hoje: Água 1.250 ml · Cal 620` + pill `Mais ações` (`QuickActionSheet`), acima da `BottomNav` (4 abas: `Início`, `Histórico`, `Relatório`, `Perfil`).

### 2. Pesagem Bluetooth ao Vivo (`WeighingInProgressView` + `ScaleGauge`)
- **Fluxo focado** (oculta `BottomNav`).
- Anel biométrico concêntrico pulsante com leitura provisória em `54px` tabular (`74,2 kg`).
- Checklist de 3 etapas (`1. Balança encontrada`, `2. Lendo peso e impedância`, `3. Calculando 22 métricas`).
- Fallback explícito para registro manual caso Web Bluetooth / flag Chrome não esteja ativa, e botão `Cancelar pesagem` fixo no rodapé (`48px`).

### 3. Resultado da Pesagem (`WeighingResultView`)
- Exibe peso final + variação desde a medição anterior (`-0,4 kg desde quinta`).
- Card de 3 métricas principais (`IMC`, `Gordura corporal`, `Massa muscular`) com barras de faixa ideal e link `Ver as 22 métricas detalhadas >`.
- Bloco de insight contextual em `accent/mint-tint` + ações fixas `Salvar pesagem` (`52px`) e `Descartar esta medição`.

### 4. Detalhes da Medição (`MeasurementDetails` + `ReportAnalysisTab`)
- **Sub-aba 1 (`Métricas corporais`):** Hero do peso + badge de biotipo (`Saudável`), `WeightRuler` graduada em 4 zonas (`Baixo`, `Saudável`, `Sobrepeso`, `Obesidade`), notas editáveis offline, foto de progresso local (`IndexedDB` + lightbox), comparativos (`Última vez` e `Recorde 30d`), snapshot do perfil na data e lista expansível das **22 métricas** com divisores `1px`.
- **Sub-aba 2 (`Análise do relatório`):** `BodyCompositionSilhouetteCard` (4 componentes: Água, Proteína, Gordura, Osso com faixa padrão), `BodyTypeMatrixCard` (matriz 3×3 `IMC × % Gordura` interativa) e `WeightControlAdviceCard` (peso ideal + metas recomendadas).

---

## Página 02 — Análise & Histórico

### 5. Histórico (`HistoryView` & `HistoryList`)
- Filtros de período (`30 dias`, `90 dias`, `1 ano`, `Tudo`) + filtros de turno (`Todos`, `Manhã`, `Noite`) + seletor de modo múltiplo (`Selecionar`).
- Card resumo com média do período, delta e mini-barras dos últimos registros.
- Acordeão mensal (`DEZEMBRO 2026 · 8 MEDIÇÕES`) com lista em divisores `1px`, tag de origem (`OKOK` / `Manual`), delta por medição e ação `Comparar (2/2)` / `Excluir`.

### 6. Relatórios & Análise (`ReportView`)
- Controle segmentado (`Análise` | `Métricas (22)`).
- **Análise:** Headline semanal (`Você perdeu 0,4 kg`), barra de progresso até a meta (`62% · Meta 73,0 kg`), lista `O que mudou` em divisores `1px` e CTA `Ver todas as 22 métricas`.
- **Métricas (22):** Agrupamento em `Composição`, `Corpo` e `Metabolismo` com divisores `1px` e status semântico.

### 7. Gráfico de Tendências (`TrendChartModal`) & Comparação (`HistoryComparisonModal`)
- Ambos em bottom-sheet `360×680` com header/footer fixos.
- `TrendChartModal`: abas de métrica (`Peso`, `Gordura %`, `Músculo`), períodos (`7d`, `30d`, `90d`, `Tudo`), curva interativa com ponto selecionado e grid de 4 estatísticas (`Atual`, `Delta`, `Mín`, `Máx`).
- `HistoryComparisonModal`: cards `Anterior` vs `Recente` + tabela comparativa com deltas coloridos semanticamente.

---

## Página 03 — Pets & Hábitos

### 8. Pets (`PetsView`, `PetsSection`, `PetWeighView`)
- Lista de pets com avatar, espécie/raça, peso atual, delta 30d e meta.
- Dual CTA (`Pesar Thor` + `Lembrete mensal`), histórico recente do pet e CTA `+ Adicionar novo pet`.
- `PetWeighView`: tela dedicada de tara com dois campos (`1. Peso com Thor no colo`, `2. Seu peso sozinho`) e card de resultado calculado ao vivo (`28,4 kg`).

### 9. Wizards & Modais de Pet (`PetProfileModal`, `PetWeighWizardModal`)
- `PetProfileModal` (`360×680`): nome, espécie (`Cão`/`Gato`/`Outro`), peso meta, raça, ícones `44×44px` em `flex-wrap`, observações, lembrete configurável e exportação `.ics` / `Google Calendar`.
- `PetWeighWizardModal` (`360×680`): wizard em 3 passos (`1. +Pet`, `2. Só Você`, `3. Confirmar`) com captura automática BLE ou simulação e opção `Também salvar meu peso no histórico`.

### 10. Hábitos (`HabitsSection` & `HabitQuickLogModal`)
- Seção `Hoje` com seletor de módulos ativos (`Água`, `Calorias`, `Jejum`, `Medidas`), barra de progresso de hidratação + `+250 ml` / `+500 ml` / `+1.000 ml`, calorias por refeição, cronômetro de jejum `16:8` e circunferências corporais.
- `HabitQuickLogModal` (`360×680`): 4 abas integradas com chips rápidos e footer fixo.

---

## Página 04 — Configurações & Integrações

### 11. Perfil & Sub-views (`ProfileSettingsView`)
- Hero do perfil ativo com botão `Trocar` (`Perfis e família` switcher com criação e remoção de membros).
- Lista em divisores `1px` (`>= 44px` de altura) para: `Balança`, `Pets`, `Lembretes e metas` (pesagem e hidratação), `Importar e exportar`, `Google Sheets`, `Aparência` (Tema Claro/Escuro/Sistema + Unidades `kg/lb/st` e `cm/ft`) e `Sobre e privacidade` (versão OTA + download APK).

### 12. Balança & Inspetor BLE (`ScaleSettingsView` & `BleInspector`)
- Card de status da balança (`Conectada` / `Desconectada`), botão `Parear outra balança`, ferramentas de teste (`Parear GATT`, `Simular pesagem`, `Inspetor BLE`) e console hexadecimal ao vivo (`ID 0xFFF0 · -62 dBm · Chipsea V2`), além do guia de flag do Chrome.

### 13. Sincronização Google Sheets (`SheetsSyncModal`) & Importar/Exportar (`ImportExportView`)
- `SheetsSyncModal`: card de status (`Sincronizado`), switches (`Sincronização automática`, `Incluir 22 métricas`, `Incluir pets`), seletor dos 3 modos (`OAuth drive.file`, `Planilha Padrão Service Account`, `Apps Script`).
- `ImportExportView`: banner de feedback e 3 cards (`Exportar CSV`, `Importar CSV`, `Importar do app OKOK .xls/.csv` com deduplicação).

---

## Página 05 — Modais, Sheets & Estados (`360×680`)

- **Bottom-sheets `360×680`:** `UserModal` (seletor de familiares, cores/ícones `44×44px` sem overflow, biometria e footer fixo), `QuickActionSheet` (Digitar peso, Pesar pet, Importar OKOK) e `ManualWeightModal` (Peso, Data, Hora, Gordura opcional).
- **Estados:**
  - `Empty`: Home sem medições com CTA duplo (`Pesar Bluetooth` + `Digitar peso`) e guia de início.
  - `Banners`: `PwaInstallBanner` (PWA / Android APK / iOS Bluefy) e `NativeUpdateBanner` (OTA APK).
  - `Error & Loading`: Alerta de falha BLE com fallback manual e estado de sincronização ativa no Google Sheets.
