# Cobertura de Prototipagem — Smart Scale PWA (`APE-2293`)

> **Etapa 1/2 (`kraken-prototyping-flow` — Trilha A: Zero Perda)**  
> **URL auditada:** `https://scale.apenasgabs.dev` (commit base `80dc3d2`)  
> **Viewports testados:** `360×680` (mobile útil Chrome/Android), `375×812` (mobile), `768×1024` (tablet), `1440×900` (desktop) · **Temas:** Light e Dark  
> **Erros de console/página:** `0`

---

## Resumo dos Achados do Inventário (`Antes`)

1. **Corte de rodapé em modal (`360×680`):**
   - **`PetProfileModal` (`Novo Pet`):** sem `max-h-[90dvh]` + corpo rolável + rodapé fixo; os botões `Baixar .ics (Agenda)`, `Google Calendar`, `Cancelar` e `Cadastrar Pet` ficam fora da área visível (`top: 947..1094px > 680px`).
   - **`WeighingInProgressView` (`Suba na balança`):** o ícone circular superior fica levemente cortado no topo em `360×680`.
2. **Telas/componentes ainda no visual legado:**
   - **`MeasurementDetails` (`Detalhes da Medição`):** tela inteira ainda usa cards escuros legados (`bg-slate-900`) mesmo no tema Light, e o cabeçalho (`Detalhes da Medição / data`) renderiza texto branco sobre fundo claro (contraste insuficiente).
   - **`ScaleGauge` (`Pesagem ao vivo` na Home populada):** card permanece com fundo escuro legado mesmo no tema Light.
3. **Alvos de toque próximos (`agent-standards ux-audit`):**
   - Header (`375×812` e `768×1024`): distância de `4px` (`< 8px`) entre `Sincronização Google Sheets` e `Ocultar valores de peso`.
   - `BottomNav` (`375×812`): distância de `7px` (`< 8px`) entre `Relatório` e `Perfil`.
4. **Truncamentos pontuais:**
   - Subtítulo de `Gerenciar Perfis` em `360×680` (`"Alterne entre familiares ou edite bi..."`).
   - Badges de classificação (`"Normal / Saud..."`, `"Moderadamente..."`) na Home populada (`375×812`).

---

## Matriz de Cobertura 100% (Telas, Modais, Sheets & Fluxos)

| ID | Tela / Modal / Fluxo | Print Antes | Achados / Estado Atual | Board Penpot (Antes ➔ Depois) | Print Depois |
|---|---|---|---|---|---|
| `INV-01` | **Início — Estado Vazio** (`360×680`, `375×812`, `768×1024`, `1440×900` · Light/Dark) | [360×680](antes/01-home-empty-360x680-light.png) · [375 Light](antes/01-home-empty-375x812-light.png) · [375 Dark](antes/01-home-empty-375x812-dark.png) · [768](antes/01-home-empty-768x1024-light.png) · [1440](antes/01-home-empty-1440x900-light.png) | Nova UI aplicada; `ux-cramped-targets` no header (`4px`) e `BottomNav` (`7px`). | ⬜ Pendente (Etapa 2) | — |
| `INV-02` | **Início — Estado Populado** (`375×812` · Light/Dark) | [Light](antes/02-home-populated-375x812-light.png) · [Dark](antes/02-home-populated-375x812-dark.png) | Card `Pesagem ao vivo` (`ScaleGauge`) ainda em paleta escura legada no Light; truncamento em `Normal / Saud...` e `Moderadamente...`. | ⬜ Pendente (Etapa 2) | — |
| `INV-03` | **Aviso Scanner Passivo / Banners** (PWA / OTA) | [Scanner Passivo](antes/02-banner-scanner-passivo__light__360x680.png) | Banner visível e legível; sem overflow em `360×680`. | ⬜ Pendente (Etapa 2) | — |
| `INV-04` | **Modal Gerenciar Perfis** (`[MP] Meu Perfil ⌄`) | [360×680](antes/03-modal-gerenciar-perfis-360x680.png) · [375×812](antes/03-modal-gerenciar-perfis-375x812.png) | Rodapé fixo e scroll interno funcionando em `360×680`; subtítulo trunca em `360px`. | ⬜ Pendente (Etapa 2) | — |
| `INV-05` | **Modal Criar / Editar Familiar** (`+ Novo Familiar`) | [360×680](antes/03b-modal-novo-familiar-360x680.png) | Sem overflow nem corte de rodapé em `360×680`. | ⬜ Pendente (Etapa 2) | — |
| `INV-06` | **Folha Outras Formas de Registrar** (botão `...`) | [360×680](antes/04-sheet-outras-formas-360x680.png) | Sheet limpa, 3 ações + `Fechar` visíveis em `360×680`. | ⬜ Pendente (Etapa 2) | — |
| `INV-07` | **Modal Registro Manual de Peso** (`Digitar peso`) | [360×680](antes/05-modal-registro-manual-360x680.png) | Campos e botão `Salvar peso` cabem em `360×680` sem corte. | ⬜ Pendente (Etapa 2) | — |
| `INV-08` | **Fluxo Pesagem em Andamento** (`Pesar agora`) | [360×680](antes/06-fluxo-pesagem-andamento-360x680.png) | Ícone circular superior levemente cortado no topo em `360×680`. | ⬜ Pendente (Etapa 2) | — |
| `INV-09` | **Modal Gráfico de Tendência (30 dias)** | [360×680](antes/07-modal-grafico-tendencia-360x680.png) | Gráfico e ações cabem em `360×680` sem overflow. | ⬜ Pendente (Etapa 2) | — |
| `INV-10` | **Painel Escolher Hábitos** | [360×680](antes/08-habitos-escolher-360x680.png) | Sem overflow nem corte em `360×680`. | ⬜ Pendente (Etapa 2) | — |
| `INV-11` | **Modal Hábito — Água** | [360×680](antes/08b-modal-agua-360x680.png) | Sem corte de rodapé em `360×680`. | ⬜ Pendente (Etapa 2) | — |
| `INV-12` | **Modal Hábito — Calorias** | [360×680](antes/08c-modal-calorias-360x680.png) | Sem corte de rodapé em `360×680`. | ⬜ Pendente (Etapa 2) | — |
| `INV-13` | **Modal Hábito — Jejum** | [360×680](antes/08d-modal-jejum-360x680.png) | Sem corte de rodapé em `360×680`. | ⬜ Pendente (Etapa 2) | — |
| `INV-14` | **Modal Hábito — Medidas** | [360×680](antes/08e-modal-medidas-360x680.png) | Sem corte de rodapé em `360×680`. | ⬜ Pendente (Etapa 2) | — |
| `INV-15` | **Modal Cadastrar / Editar Pet** (`PetProfileModal`) | [360×680](antes/09-modal-cadastrar-pet-360x680.png) | 🔴 **Corte crítico em `360×680`:** 4 botões (`Baixar .ics`, `Google Calendar`, `Cancelar`, `Cadastrar Pet`) ficam fora da tela (`top >= 947px`). | ⬜ Pendente (Etapa 2) | — |
| `INV-16` | **Fluxo Pesar Pet com Tara** (`PetWeighView` / Wizard) | [360×680](antes/09b-pet-pesar-tara-360x680.png) | Fluxo funcional sem overflow horizontal em `360×680`. | ⬜ Pendente (Etapa 2) | — |
| `INV-17` | **Aba Histórico** (`375×812` · Light/Dark) | [Light](antes/10-aba-historico-375x812-light.png) · [Dark](antes/10-aba-historico-375x812-dark.png) | Nova UI aplicada (lista com divisor 1px + card de média). | ⬜ Pendente (Etapa 2) | — |
| `INV-18` | **Detalhes da Medição** (`MeasurementDetails`) | [375×812](antes/10b-detalhes-medicao-375x812.png) | 🔴 **Visual legado + erro de contraste:** tela inteira ainda em cards escuros legados no Light mode; título do header branco sobre fundo claro. | ⬜ Pendente (Etapa 2) | — |
| `INV-19` | **Aba Relatório — Análise** (`375×812` · Light/Dark) | [Light](antes/11-relatorio-analise-375x812-light.png) · [Dark](antes/11-relatorio-analise-375x812-dark.png) | Nova UI aplicada; sem overflow. | ⬜ Pendente (Etapa 2) | — |
| `INV-20` | **Aba Relatório — Métricas (22 métricas)** (`375×812` · Light/Dark) | [Light](antes/11b-relatorio-metricas-375x812-light.png) · [Dark](antes/11b-relatorio-metricas-375x812-dark.png) | Nova UI aplicada (lista agrupada com divisores). | ⬜ Pendente (Etapa 2) | — |
| `INV-21` | **Aba Perfil** (`375×812` · Light/Dark) | [Light](antes/12-aba-perfil-375x812-light.png) · [Dark](antes/12-aba-perfil-375x812-dark.png) | Nova UI aplicada; lista limpa de configurações. | ⬜ Pendente (Etapa 2) | — |
| `INV-22` | **Perfil › Balança** (`375×812` · Light/Dark) | [Light](antes/12b-perfil-balanca-375x812-light.png) · [Dark](antes/12b-perfil-balanca-375x812-dark.png) | Nova UI aplicada; ferramentas de teste e pareamento organizadas. | ⬜ Pendente (Etapa 2) | — |
| `INV-23` | **Perfil › Google Sheets (OAuth / Padrão / Apps Script)** | [360×680](antes/13-modal-google-sheets-360x680.png) | Tela longa rolável; em `360×680` as ações finais exigem scroll até o fim. | ⬜ Pendente (Etapa 2) | — |
| `INV-24` | **Perfil › Importar e Exportar (OKOK / CSV)** | [360×680](antes/14-importar-exportar-360x680.png) | Cards limpos e sem overflow em `360×680`. | ⬜ Pendente (Etapa 2) | — |
| `INV-25` | **Perfil › Lembretes e Metas** | [360×680](antes/15-perfil-lembretes-360x680.png) | Sem overflow em `360×680`. | ⬜ Pendente (Etapa 2) | — |
| `INV-26` | **Perfil › Aparência** | [360×680](antes/16-perfil-aparencia-360x680.png) | Sem overflow em `360×680`. | ⬜ Pendente (Etapa 2) | — |
| `INV-27` | **Perfil › Sobre e Privacidade** | [360×680](antes/17-perfil-sobre-360x680.png) | Sem overflow em `360×680`. | ⬜ Pendente (Etapa 2) | — |
