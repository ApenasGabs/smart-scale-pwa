## UX/UI Audit — SmartScale PWA (`/` — tela Início)

**Escopo:** rota `/` (Início), temas claro e escuro · **Viewports:** 375×812, 768×1024, 1440×2800
**Commit auditado:** `4301c39` (branch `docs/#42-guia-funcionalidades`) · **Ferramenta:** `agent-standards ux-audit --local` + leitura dos screenshots e do código
**Resultado mecânico:** 6 combinações · 🔴 0 · 🟡 179 ressalvas (por combinação; muitas se repetem nos mesmos elementos)

> Este relatório não altera código do app. Cada item está pronto para virar issue.

### O que já passa
- Sem overflow horizontal e sem erro de console nas 6 combinações.
- `lang="pt-BR"` e `<title>` definidos.
- Os 61 controles têm nome acessível, inclusive os 11 só com ícone.
- Header fixo ocupa 7% da altura no mobile, abaixo do teto de 35%.
- Existem estados vazios para pets (`pets-empty-state`), histórico e hábitos.

---

### 🟠 Major (Severidade 2)

1. **[UX-A11Y / contraste] Tema claro usa cores pensadas para o escuro**
   - **Onde:** `/` · tema claro · os 3 viewports
   - **Evidência:** contraste de 1:1 a 1,5:1 (mínimo 4,5:1) em "Composição Corporal Completa" (1,05), "Biotipo" (1,29), "Saudável" (1,33 e 1,52), "Ver relatório" (1,48), "Copiar" (1), aviso do Scanner Passivo (1,33–1,37). No código há 354 usos de `text-*-200/300` e 309 de `dark:`; `index.css` não tem sobrescrita de tema claro. O app nasce escuro (`themeMode: 'dark'` em `storage.ts:44`, `class="dark"` em `index.html`), então o claro é o caminho menos testado.
   - **Impacto:** quem escolhe o tema claro não consegue ler títulos, status e links. A grade de métricas, o coração do produto, fica ilegível.
   - **Correção sugerida:** trocar por pares `text-slate-700 dark:text-slate-300`, `text-brand-700 dark:text-brand-300` etc. Criar tokens semânticos (`text-muted`, `text-accent`, `text-success`) em vez de cores soltas. Ordem sugerida de arquivos: `DashboardHome.tsx`, `MetricsGrid.tsx`, `ScaleGauge.tsx`, `HabitsSection.tsx`.

2. **[UX-HIE-01] Ferramentas de depuração disputam o CTA principal**
   - **Onde:** `/` · 375×812 · card `dashboard-main-card`, na zona do polegar
   - **Evidência:** "Comece a pesar", "Parear GATT" e "Simular pesagem" ficam lado a lado, na dobra e na zona do polegar. "Simular pesagem" é um recurso de teste.
   - **Impacto:** usuário comum pode tocar em "Simular pesagem" e gravar uma medição falsa. Há três ações concorrendo por atenção.
   - **Correção sugerida:** manter só "Comece a pesar" como ação primária. Mover "Parear GATT" para um menu "..." ou para Perfil/Config. Esconder "Simular pesagem" atrás de modo desenvolvedor ou `import.meta.env.DEV`.

3. **[UX-NAV-01] Aviso do Scanner Passivo ocupa a dobra do mobile para todos**
   - **Onde:** `/` · 375×812 · `div.p-3.5.bg-amber-500/10`
   - **Evidência:** bloco com instrução `chrome://flags/#enable-experimental-web-platform-features`, botão "Copiar" e link do APK aparece na primeira tela. Seu contraste no tema claro é 1,33:1.
   - **Impacto:** instrução técnica, relevante só para balança OKOK no Chrome Android, ocupa o espaço mais valioso da tela e some da leitura no tema claro.
   - **Correção sugerida:** mostrar só quando a detecção indicar que o recurso falta, e como aviso dispensável. Conferir se ele aparece no APK, onde não faz sentido.

4. **[UX-MOB-01] Alvos de toque menores que 44×44 px**
   - **Onde:** `/` · 375 e 768 · `privacy-toggle` (34×34), `shortcut-history` (99×30), "Ver relatório" (105×16), "Parear GATT" (130×30), "Simular pesagem" (143×30), "Copiar" (80×30), `toggle-habits-config` (108×27), "Sheets" (32×32 e 88×30), avatar "Marina" (42×38), botões `p-2` (34×34)
   - **Impacto:** erro de toque frequente em tela pequena, principalmente em "Ver relatório" (16 px de altura).
   - **Correção sugerida:** `min-h-11 min-w-11` nesses botões, ou aumentar a área clicável com padding sem mudar o visual.

### 🟡 Minor (Severidade 1)

5. **[UX-MOB-02] Alvos colados (menos de 8 px de distância)**
   - **Onde:** 375 e 768 · planos de jejum 16:8/14:10/18:6/Custom (6 px), refeições Café/Almoço/Jantar/Lanche (5–6 px), "+450ml" e "+" de água (7 px), "Sheets", "Sobre" e avatar no header (6 px), "Novo Pet" e "Pesar Pet" (6 px), "Remover registro de calorias" ×2 (4 px), ".ics" e "Agenda" (6 px)
   - **Correção sugerida:** `gap-2` (8 px) como mínimo. Nos botões de remover, 4 px é o caso mais arriscado, porque a ação é destrutiva.

6. **[UX-HIE-03] Rótulo "Configurar" repetido 3 vezes com escopos diferentes**
   - **Onde:** `/` · Hábitos Diários e os 2 cartões de pet
   - **Impacto:** o nome acessível é igual, e leitor de tela não distingue "Configurar hábitos" de "Configurar lembrete de Thor".
   - **Correção sugerida:** `aria-label` com escopo ("Configurar hábitos diários", "Configurar lembrete de Thor"). Fazer o mesmo em "Pesar" ×2, ".ics" ×2 e "Agenda" ×2.

7. **[UX-SPA-02 / Boxless First] Caixas dentro de caixas**
   - **Onde:** `/` · 7 containers aninhados no mobile e 12 em tablet e desktop: `comparison-previous`, `comparison-best-30d`, aviso do scanner, `pet-card-*`, caixa de lembrete (profundidade 2), células de Medidas Corporais
   - **Correção sugerida:** trocar borda e fundo por espaçamento e divisores nas células de medidas e nos lembretes. O ganho é maior no mobile.

8. **[UX-MOB-03] Textos de 11 px**
   - **Onde:** "Configurar" (3), "Copiar", link do APK, "Ver detalhes", "Remover registro" (2), ".ics" e "Agenda" (4)
   - **Correção sugerida:** mínimo de 12 px para texto de ação, e 14 px quando for o único rótulo do botão.

9. **[UX-A11Y / contraste, tema escuro]** "Baixo", "Alto", "Obeso" e "no período" com `text-slate-500` sobre `slate-900` dão 3,75:1. "Iniciar Jejum" (branco sobre roxo `violet-500`) dá 4,23:1. Subir para `slate-400` e para `violet-600`.

### ⚪ Cosmético (Severidade 0)

10. **Rodapé** "Desenvolvido com autonomia pelo Kraken" aparece para o usuário final. Avaliar se é desejado.

---

### Impacto no guia (PR #43)
- Os prints do **tema claro** mostram os defeitos do item 1. O guia usa `<picture>` e entrega a versão clara para quem tem o sistema em claro.
- No **mobile** a barra inferior sai no meio da imagem, porque a captura de página inteira não mantém a barra fixa no rodapé. Tirar o print só da dobra (412×915) ou esconder a barra na captura resolve.
- Os 7 fluxos foram capturados em **1440×2800**, não em mobile. O app é um PWA mobile, então os fluxos deveriam estar em 412×915.
- **Cobertura:** o guia não cobre Sheets, Relatório (abas Análise e Métricas), exportação CSV, importação OKOK nem o inspetor BLE.

### Limites desta auditoria
- Só a rota `/` foi medida. Não abri Histórico, Perfil, Relatório nem os modais (Sheets, pets, hábitos), que a skill manda explorar.
- Estados de **loading** e **erro de conexão BLE** não foram verificados por leitura de código completa. Li apenas `DashboardHome`, `HistoryList`, `PetsSection` e `HabitsSection` com busca por palavras-chave, e não vi skeleton de carregamento.
- Não foi feito o 5-Second Test nem o Squint Test com critério formal. O que está acima vem de leitura direta dos prints.
- O viewport desktop (1440×2800) torna "acima da dobra" irrelevante nessa largura.

### Ordem sugerida de correção
1. Item 1 (contraste do tema claro), por ser o maior ganho e o mais amplo.
2. Itens 2 e 3 (limpar a dobra do mobile).
3. Itens 4 e 5 (toque), com um ajuste de utilitários em poucos componentes.
4. Itens 6 a 9.
5. Regerar o guia em 412×915 depois das correções.
