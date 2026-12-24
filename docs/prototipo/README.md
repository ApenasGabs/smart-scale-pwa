# SmartScale PWA — Protótipo Completo v3 (Direção 01 · Performance Biometric)

> **Direção Aprovada:** `01 · Performance Biometric` (APE-2518)  
> **FigCraft Hub:** [`smart-scale-pwa — Redesign Completo v3 (Performance Biometric)`](https://design.apenasgabs.dev/files/94b860ae-c97c-4137-b2f3-27dcd5f0d67a)  
> **Arquivo FigCraft:** [`smart-scale-pwa-performance-biometric-v3.figcraft`](./smart-scale-pwa-performance-biometric-v3.figcraft)  
> **Páginas:** 6 páginas (`00` a `05`) · **2.263 nós** · **15 variables (Light/Dark + Metrics)** · **5 styles** · **Componentes reutilizáveis**

---

## 1. Referências de Mercado Consultadas
- **Dribbble:** Whoop, Oura e Bevel (dark OLED de alta legibilidade, tipografia tabular gigante, barras finas de faixa ideal e curvas suaves sem excesso de caixas).
- **Mobbin:** Fluxos reais de saúde/peso (Withings Health Mate, Oura, Whoop) para bottom-sheets `360×680`, estados vazios/erro/loading e navegação em 4 abas.
- **Awwwards:** MyHealthPrac & Bevel Health (hierarquia editorial progressiva macro ➔ médio ➔ micro e clareza clínica em dados biométricos).

---

## 2. Design Tokens — Light & Dark (WCAG >= 4.5:1)

| Token | Dark (Padrão OLED) | Light (Cinza-Gelo) | Uso |
| :--- | :--- | :--- | :--- |
| `bg/app` | `#0B0C0E` | `#F6F7F9` | Fundo principal das telas |
| `bg/surface` | `#14161A` | `#FFFFFF` | Cards agrupados, BottomNav e sheets |
| `bg/elevated` | `#1C1F26` | `#EDF0F4` | Pills, inputs e superfícies secundárias |
| `border/hairline` | `#252932` (hairline) | `#DCE1E8` (hairline) | Divisores `1px` de listas e bordas sutis |
| `text/primary` | `#F4F6F8` | `#111318` | Títulos, números hero e rótulos ativos |
| `text/secondary` | `#B8C0CC` | `#434C59` | Subtítulos e descrições |
| `text/muted` | `#9AA3B2` (~6.9:1) | `#5B6575` (~5.4:1) | Metadados e rótulos de eixo |
| `accent/mint` | `#2EE59D` | `#097D53` (5.3:1 vs `#FFF`) | CTA primário, tendência positiva, saudável |
| `accent/on-mint` | `#071A12` | `#FFFFFF` | Texto sobre botões `accent/mint` |
| `accent/mint-tint` | `#122D24` | `#E5F7EF` | Fundo de pills positivas e aba ativa |
| `accent/amber` | `#F5B74F` | `#9A5506` (5.3:1 vs `#FFF`) | Atenção, ganho/alerta moderado e seção Pets |
| `semantic/danger` | `#F87171` | `#C81E1E` | Erros BLE/Sync e ações destrutivas |

---

## 3. Escala Tipográfica & Ergonomia

- **Família:** `Inter` (`font-feature-settings: "tnum"` / Tabular Numerals em todos os valores numéricos).
- **Escala estrita (5 tamanhos):**
  1. **Hero (`54px`, SemiBold 600):** Peso principal na Home, Resultado e Wizard Pet.
  2. **Título de Tela (`20px`, SemiBold 600):** Cabeçalhos de páginas e sub-views.
  3. **Título de Card / Seção (`16px`, SemiBold 600):** Cabeçalhos de cards e ações primárias.
  4. **Corpo (`13px`, Regular 400 / Medium 500 / SemiBold 600):** Linhas da lista de bioimpedância, filtros e formulários.
  5. **Legenda (`11px`, Medium 500 / SemiBold 600):** Metadados, timestamps e rótulos de gráfico (nunca menor que `11px`).
- **Grid e Raios:** Espaçamentos estritamente múltiplos de `4px` (`4, 8, 12, 16, 20, 24, 32`); raios em `[0, 4, 8, 12, 16, 20, 24, 28, 32]`.
- **Ergonomia Mobile Real (`360×680` & `375×812`):**
  - Todos os alvos interativos possuem área mínima de **`44×44px`**.
  - Modais e sheets utilizam bottom-sheet com `max-h-[90dvh]`, **header e footer fixos**, e área interna rolável para que nenhum botão de ação (`Salvar`, `Cancelar`, `Fechar`) seja cortado na borda inferior em telas `360×680`.
  - Listas de ícones e chips usam `flex-wrap` com espaçamento `8px`.
- **Desktop (`1440×900`):** Layout bento em 2 colunas com navegação superior integrada, mantendo paridade funcional 1:1.

---

## 4. Auditoria Automatizada (`design.audit`)

Validação executada via MCP `figcraft` (`preset: recommended`):

| Página FigCraft | Score | High | Medium | Contraste WCAG | Preview |
| :--- | :---: | :---: | :---: | :---: | :--- |
| `00 — Design System & Tokens (Light + Dark)` | **100** | 0 | 0 | 100% | [pagina-00.png](./telas/pagina-00.png) |
| `01 — Fluxo Principal (Home, Pesagem BLE, Resultado, Detalhes)` | **100** | 0 | 0 | 100% | [pagina-01.png](./telas/pagina-01.png) |
| `02 — Análise & Histórico (Histórico, Comparação, Tendências, Relatório)` | **99** | 0 | 0 | 100% | [pagina-02.png](./telas/pagina-02.png) |
| `03 — Pets & Hábitos (Pets, Wizard Pet, Hábitos, Quick Log)` | **99** | 0 | 0 | 100% | [pagina-03.png](./telas/pagina-03.png) |
| `04 — Configurações & Integrações (Perfis, Balança/BLE, Sheets Sync, Import/Export)` | **100** | 0 | 0 | 100% | [pagina-04.png](./telas/pagina-04.png) |
| `05 — Modais, Sheets & Estados (360×680 Mobile Real + Empty/Error/Banners)` | **99** | 0 | 0 | 100% | [pagina-05.png](./telas/pagina-05.png) |
