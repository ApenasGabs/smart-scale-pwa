# Protótipo da Nova UX (100% Cobertura) — SmartScale PWA

Fonte de verdade visual para a implementação completa da Nova UX no `ApenasGabs/smart-scale-pwa` (**Trilha A — Zero Perda**).

- **Arquivo Penpot (Team `Kraken Studio`):** `smart-scale-pwa — Proposta de Layout e UX (v1)` (URL pública: `https://design.apenasgabs.dev/?screen=workspace&team-id=4bf87033-2c0a-801e-8009-1c2f721d61d7&project-id=945c91f5-eead-8011-8009-1e4b83844898&file-id=945c91f5-eead-8011-8009-1e4b8389183f`)
- **Versão salva no Histórico do Penpot:** `v2 — Cobertura 100% Antes->Depois (APE-2294)`
- **Matriz 100% de Cobertura:** [`COBERTURA.md`](COBERTURA.md) (**30/30 superfícies + 3 sub-modais de hábitos = 100% coberto**)
- **Especificação tela a tela:** [`TELAS.md`](TELAS.md)
- **Screenshots do estado atual (`Antes`):** [`antes/`](antes/)
- **Exports do protótipo (`Depois`, Light + Dark em `360×680`):** [`telas/`](telas/)

---

## 1. Referências Visuais Consultadas (Dribbble, Mobbin, Awwwards)

- **Dribbble** (`health fitness smart scale body composition mobile app`): hierarquia tipográfica com números grandes (`Big Shoulders 800`), cards limpos sem caixas aninhadas e faixas semânticas de composição corporal.
- **Mobbin** (`weight tracker profile switcher bottom sheet`): padrão de *bottom sheet* com *grabber handle*, alvo mínimo `44×44px` e modais com cabeçalho e rodapé fixos (`max-h-[90dvh]`) para evitar corte de ações em telas menores.
- **Awwwards** (`health wellness editorial typography minimal`): uso restrito de cores semânticas, divisores sutis de `1px` e alto contraste (`>= 4,5:1` em texto e `>= 3:1` em controles).

---

## 2. Regras de Ergonomia Mobile Real (`360×680` / `dvh`)

1. **Altura útil real (`360×680`):** todos os modais e sheets respeitam `max-h-[90dvh]` (`<= 612px` na viewport `360×680`), com **header fixo (`56px`)**, **corpo rolável (`overflow-y-auto`)** e **footer fixo (`68px`)**. Nenhum botão (`Salvar`, `Cancelar`) ou campo (`Frequência`) pode ficar cortado abaixo da dobra.
2. **Alvos de toque (`>= 44×44px`) e espaçamento (`>= 8px`):**
   - Botões de cabeçalho (`Google Sheets`, `Ocultar valores`) e abas da `BottomNav` devem manter espaçamento `>= 8px` entre si (corrigindo os achados `ux-cramped-targets` de `4px` e `7px` apontados pelo `ux-audit`).
   - Chips de seleção (`Escolher Hábitos`, `Frequência`, `Espécie`) usam `flex-wrap` com altura `44px` e `gap >= 8px`.
3. **Zero tokens legados hardcoded:** `MeasurementDetails` (`FLW-04`), `HabitQuickLogModal` (`MOD-05`/`05b`/`05c`/`05d`) e `PetProfileModal` (`MOD-03`) abandonam cores legadas (`#0F172A`, `bg-white`, `slate-*`) e adotam exclusivamente os tokens semânticos Light e Dark abaixo.

---

## 3. Tokens de Cor (Light & Dark)

### Tema Claro (`Light`)

| Token | Hex | Uso |
|---|---|---|
| `bg-app` | `#F3F6F5` | Fundo principal do app |
| `surface` | `#FFFFFF` | Cards, modais, sheets, inputs e `BottomNav` |
| `border` | `#D5DEDB` | Divisores `1px` e contornos de cards/inputs |
| `text-primary` | `#0F1F1B` | Títulos, valores e peso principal |
| `text-secondary` | `#3D4F4A` | Rótulos e texto de apoio |
| `text-muted` | `#56665F` | Metadados (mín. `12px`) e trilho de switch desligado |
| `brand` | `#0F766E` | CTA principal, links, aba ativa e gráfico |
| `brand-tint` | `#DDF1EE` | Fundo de ícones, badges, barras e botões secundários |
| `on-brand` | `#FFFFFF` | Texto/ícone sobre `brand` |
| `success` | `#15803D` | Status saudável e deltas positivos |
| `warning` | `#B45309` | Avisos e atenção |
| `warning-tint` | `#FDF1E3` | Fundo de banner de aviso |
| `danger` | `#B91C1C` | Ações destrutivas (excluir/desconectar) |
| `scrim` | `#04100D` (`50%`) | Backdrop atrás de modais e sheets |

### Tema Escuro (`Dark`)

| Token | Hex | Uso |
|---|---|---|
| `bg-app` | `#0C1513` | Fundo principal do app |
| `surface` | `#13201D` | Cards, modais, sheets, inputs e `BottomNav` |
| `border` | `#26352F` | Divisores `1px` e contornos |
| `text-primary` | `#E8F1EE` | Títulos, valores e peso principal |
| `text-secondary` | `#B7C7C2` | Rótulos e texto de apoio |
| `text-muted` | `#93A7A1` | Metadados e trilho de switch desligado |
| `brand` | `#2DD4BF` | CTA principal, links, aba ativa e gráfico |
| `brand-tint` | `#123B36` | Fundo de ícones, badges e barras |
| `on-brand` | `#04201C` | Texto/ícone sobre `brand` |
| `success` | `#4ADE80` | Status saudável |
| `warning` | `#FBBF24` | Avisos e atenção |
| `danger` | `#F87171` | Ações destrutivas |
| `scrim` | `#04100D` (`65%`) | Backdrop atrás de modais e sheets |

---

## 4. Tipografia

- **Numéricos de destaque:** `Big Shoulders` (`700` / `800`) para peso na Home (`72px–107px`), pesagem em andamento (`84px`) e contadores de hábitos/pets (`48px–56px`).
- **Interface & leitura:** `Schibsted Grotesk` (`400`, `500`, `600`, `700`), mínimo `12px` para metadados e `14px` para ações.
