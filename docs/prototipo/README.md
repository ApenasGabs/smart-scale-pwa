# Protótipo da nova UX — SmartScale PWA

Fonte de verdade visual para a implementação da nova interface (issue #44). O protótipo foi desenhado no Penpot (arquivo "smart-scale-pwa — Proposta de Layout e UX (v1)") e exportado para esta pasta, para que qualquer pessoa ou agente consiga implementar **sem acesso ao Penpot**.

- Imagens do estado atual: [`antes/`](antes/)
- Imagens do protótipo (**17 telas e estados**, numeradas de 01 a 17, mais o quadro de apoio 18 e o guia de cores 00): [`telas/`](telas/)
- Especificação tela por tela (elementos, textos, tamanhos, tokens): [`TELAS.md`](TELAS.md)
- Origem das correções: auditoria de UX da rota `/` (achados 1 a 10, resumidos abaixo). Relatório completo, com as evidências e os números citados: [`AUDITORIA_UX.md`](AUDITORIA_UX.md)

Todas as telas têm **412×915 px** (mobile). Só a Home tem versão escura desenhada; as demais usam os tokens da tabela **Tema escuro** (seção 3).

**Dados de exemplo (consistentes entre as telas):** Marina, 67,1 kg; Thor, 24,6 kg (−0,2 kg em 30 dias, meta 24 kg); Mia, 4,1 kg (+0,1 kg em 30 dias, meta 4,0 kg). Usar como fixtures de teste visual.

---

## 1. Antes e depois (Home)

| Antes (UX atual, tema claro, 375 px, página inteira) | Depois (protótipo, tema claro, 412×915) |
|---|---|
| ![Home atual](antes/home-atual-claro-375px-pagina-inteira.png) | ![Home nova](telas/01-home-claro-topo.png) |

| Antes (tema escuro) | Depois (tema escuro) |
|---|---|
| ![Home atual escuro](antes/home-atual-escuro-375px-pagina-inteira.png) | ![Home nova escura](telas/03-home-escuro-topo.png) |

### O que muda e por quê

Os números da coluna "Problema" (354 usos, 7 containers, 1,33:1 etc.) vêm de [`AUDITORIA_UX.md`](AUDITORIA_UX.md).

| # | Problema na UX atual (auditoria) | O que o protótipo faz | Tela |
|---|---|---|---|
| 1 | **Contraste do tema claro** de 1:1 a 1,5:1 (mínimo 4,5:1): cores pensadas para o escuro, 354 usos de `text-*-200/300` e 309 de `dark:` | Cada cor tem um par para o claro e outro para o escuro (seção 3). Texto com no mínimo 4,5:1. Tokens semânticos no lugar de cores soltas | todas |
| 2 | **Ferramentas de depuração disputam o CTA**: "Comece a pesar", "Parear GATT" e "Simular pesagem" lado a lado na dobra. "Simular pesagem" pode gravar medição falsa | Um CTA único, **"Pesar agora"**. "Parear GATT", "Simular pesagem" e "Inspetor BLE" saem da Home e vão para **Perfil › Balança** | 01, 10 |
| 3 | **Aviso do Scanner Passivo** ocupa a dobra para todos, com 1,33:1 de contraste | Aparece **só quando a balança não é detectada**, é curto e **dispensável** ("Agora não") | 04 |
| 4 | **Alvos de toque** menores que 44 px (de 16×105 a 34×34) | Mínimo **44×44 px** em tudo, inclusive links de texto e switches (área de toque transparente) | todas |
| 5 | **Alvos colados** (4 a 7 px de distância) | **8 px ou mais** entre alvos vizinhos | todas |
| 6 | Rótulo **"Configurar" repetido** com escopos diferentes | Rótulos com escopo: "Pesar Thor", "Pesar Mia", "Lembrete de Thor", "Criar lembrete" (nome acessível próprio) | 01, 02, 14 |
| 7 | **Caixas dentro de caixas** (7 containers aninhados no mobile) | Hábitos e pets viram **listas com divisores de 1 px**. Só a tendência de 30 dias mantém card | 01, 02 |
| 8 | **Textos de 11 px** | **Mínimo de 12 px**; rótulos de ação com 14 px | todas |
| 9 | Contraste no escuro: `slate-500` sobre `slate-900` (3,75:1) e "Iniciar Jejum" branco sobre roxo (4,23:1) | Textos do tema escuro com **no mínimo 6,6:1** (`text-muted` sobre `surface`; 7,3:1 sobre `bg-app`) (seção 3) | 03 |
| 10 | **Rodapé** "Desenvolvido com autonomia pelo Kraken" visível ao usuário | **Removido** | 01, 02 |
| — | **Histórico** escondido atrás de um botão pequeno | **Barra inferior com 4 itens**: Início, Histórico, Relatório, Perfil | todas |
| — | Métricas em grade densa de cartões (12 cartões hoje, em `MetricsGrid.tsx`) | **3 métricas-chave** (IMC, Gordura, Músculo), cada uma com status escrito, e link para o detalhe (**"Ver as 22 métricas da medição"** na Home, **"Ver as 22 métricas"** em 07 e 12) | 01 e 12 (métricas-chave); 07, 08 (detalhe) |
| — | Registro manual, pets e importação como botões soltos na Home | Folha **"Outras formas de registrar"** aberta pelo botão "⋯" | 05 |

![O que mudou na Home](telas/18-o-que-mudou-na-home.png)

---

## 2. Mapa de telas e navegação

São **17 imagens de tela e estado** (01 a 17). A Home aparece em 5 delas (01 a 05: topo, rolagem, escuro, balança não detectada e folha). A 18 é um quadro de apoio do protótipo, não uma tela do app.

| # | Tela | Arquivo |
|---|---|---|
| 01 | Home claro, topo | [`01-home-claro-topo.png`](telas/01-home-claro-topo.png) |
| 02 | Home claro, rolagem (Hábitos e Pets) | [`02-home-claro-rolagem.png`](telas/02-home-claro-rolagem.png) |
| 03 | Home escuro, topo | [`03-home-escuro-topo.png`](telas/03-home-escuro-topo.png) |
| 04 | Home, balança não detectada | [`04-home-balanca-nao-detectada.png`](telas/04-home-balanca-nao-detectada.png) |
| 05 | Folha "Outras formas de registrar" | [`05-home-folha-outras-formas.png`](telas/05-home-folha-outras-formas.png) |
| 06 | Histórico | [`06-historico.png`](telas/06-historico.png) |
| 07 | Relatório › Análise | [`07-relatorio-analise.png`](telas/07-relatorio-analise.png) |
| 08 | Relatório › Métricas | [`08-relatorio-metricas.png`](telas/08-relatorio-metricas.png) |
| 09 | Perfil | [`09-perfil.png`](telas/09-perfil.png) |
| 10 | Perfil › Balança | [`10-perfil-balanca.png`](telas/10-perfil-balanca.png) |
| 11 | Pesagem em andamento | [`11-pesagem-em-andamento.png`](telas/11-pesagem-em-andamento.png) |
| 12 | Pesagem, resultado | [`12-pesagem-resultado.png`](telas/12-pesagem-resultado.png) |
| 13 | Registro manual | [`13-registro-manual.png`](telas/13-registro-manual.png) |
| 14 | Pets | [`14-pets.png`](telas/14-pets.png) |
| 15 | Pesar pet (Thor) | [`15-pesar-pet-thor.png`](telas/15-pesar-pet-thor.png) |
| 16 | Importar e exportar | [`16-importar-exportar.png`](telas/16-importar-exportar.png) |
| 17 | Google Sheets | [`17-google-sheets.png`](telas/17-google-sheets.png) |

Navegação esperada. Inferida das telas e dos botões desenhados; no Penpot só as telas das páginas "Demais telas" têm interações ligadas, e a Home não tem. Em caso de dúvida, vale o que a tela mostra:

- **Barra inferior:** aparece nas telas **01 a 04, 06 a 10 e 14** (item ativo em `brand` e peso 700, os demais em `text-muted`). **Não aparece** nas telas de fluxo e detalhe 11, 12, 13, 15, 16 e 17, que têm só a seta voltar. A folha 05 cobre a barra.
- **"Pesar agora"** → 11 (em andamento) → 12 (resultado) → "Salvar pesagem" volta à Home; "Descartar esta medição" também volta. **"Cancelar"** (11) volta à Home sem salvar *(sugestão)*.
- **Botão "⋯"** da Home → folha 05. Na folha: "Digitar peso" → 13; "Pesar um pet" → 14; "Importar planilha OKOK" → 16 (mesmo destino do card "Importar do app OKOK" da tela 16); "Fechar" volta à Home, e tocar no fundo escurecido também fecha *(sugestão)*.
- **Link para o detalhe das métricas** → 08. O texto é **"Ver as 22 métricas da medição"** na Home (01 a 04) e **"Ver as 22 métricas"** nas telas 07 e 12. **Card "Últimos 30 dias"** → 06.
- **Perfil**: Balança → 10; Pets → 14; Importar e exportar → 16; Google Sheets → 17. "Lembretes e metas", "Aparência" e "Sobre e privacidade" **não têm tela desenhada**: manter o que o app já tem hoje.
- **Pets**: "Pesar Thor" → 15. "Lembrete de Thor/Mia" abre o fluxo de lembrete que o app já tem.
- **Aviso do Scanner (04)**: "Ver como ativar" → 10 (seção "Scanner passivo desativado"). Nessa seção, "Ver como ativar" abre **a instrução que o app já tem hoje** (a flag `chrome://flags/#enable-experimental-web-platform-features`, o botão "Copiar" e o link do APK, ver `AUDITORIA_UX.md`, achado 3): o conteúdo não muda. A forma de abrir (modal ou seção expansível) **não é definida** pelo protótipo *(sugestão: expandir na própria seção)*. "Agora não" dispensa o aviso.
- Seta "‹" no canto superior esquerdo das telas secundárias volta à tela anterior.

---

## 3. Tokens de cor (usar SOMENTE estes)

Não inventar cores novas nem opacidades soltas (`/50`, `/60`). Criar variáveis CSS semânticas (`--color-bg-app`, `--color-text-muted` etc.) com os dois temas, e usar só elas nos componentes.

### Tema claro

| Token | Hex | Uso | Contraste |
|---|---|---|---|
| `bg-app` | `#F3F6F5` | Fundo do app (atrás de cards e listas) | |
| `surface` | `#FFFFFF` | Cards, folhas, barra inferior, inputs, botão secundário | |
| `border` | `#D5DEDB` | Divisores e contornos | |
| `text-primary` | `#0F1F1B` | Títulos, valores, peso grande | 15,7:1 sobre `bg-app` |
| `text-secondary` | `#3D4F4A` | Texto de apoio e rótulos | 8,0:1 sobre `bg-app` |
| `text-muted` | `#56665F` | Legendas e metadados (mín. 12 px) | 5,6:1 sobre `bg-app` |
| `brand` | `#0F766E` | CTA principal, links, item ativo, gráfico | 5,5:1 sobre `surface` |
| `brand-tint` | `#DDF1EE` | Fundo de ícones, barras de progresso, botão secundário | |
| `on-brand` | `#FFFFFF` | Texto/ícone sobre `brand` | 5,5:1 sobre `brand` |
| `success` | `#15803D` | "Saudável/Normal" e variação positiva | 5,0:1 sobre `surface` |
| `warning` | `#B45309` | "Acima do ideal", avisos | 5,0:1 sobre `surface` |
| `warning-tint` | `#FDF1E3` | Fundo de aviso/alerta | |
| `range-low` | `#93C5FD` | Faixa IMC: Baixo | só fundo de barra |
| `range-healthy` | `#86D1C4` | Faixa IMC: Saudável | só fundo de barra |
| `range-over` | `#F6C98B` | Faixa IMC: Sobrepeso | só fundo de barra |
| `range-obese` | `#F4A3A3` | Faixa IMC: Obesidade | só fundo de barra |
| `scrim` | `#04100D` | Fundo escurecido atrás de folhas, a **50%** de opacidade | |

### Tema escuro

| Token | Hex | Uso | Contraste |
|---|---|---|---|
| `bg-app` | `#0C1513` | Fundo do app | |
| `surface` | `#13201D` | Cards, folhas e barra inferior | |
| `border` | `#26352F` | Divisores e contornos | |
| `text-primary` | `#E8F1EE` | Títulos e valores | 16,1:1 sobre `bg-app` |
| `text-secondary` | `#B7C7C2` | Texto de apoio | 10,6:1 sobre `bg-app` |
| `text-muted` | `#93A7A1` | Legendas e metadados | 7,3:1 sobre `bg-app` |
| `brand` | `#2DD4BF` | CTA, links, item ativo | 9,0:1 sobre `surface` |
| `brand-tint` | `#123B36` | Fundo de ícones e barras de progresso | |
| `on-brand` | `#04201C` | Texto/ícone sobre `brand` | 9,2:1 sobre `brand` |
| `success` | `#4ADE80` | Status saudável | 9,6:1 sobre `surface` |
| `warning` | `#FBBF24` | Status de atenção | 10,0:1 sobre `surface` |
| `range-low` | `#1E3A5F` | Faixa IMC: Baixo | só fundo de barra |
| `range-healthy` | `#145C53` | Faixa IMC: Saudável | só fundo de barra |
| `range-over` | `#5C4313` | Faixa IMC: Sobrepeso | só fundo de barra |
| `range-obese` | `#5E2424` | Faixa IMC: Obesidade | só fundo de barra |

**Pares mais apertados do tema claro (não clarear):** `warning` sobre `warning-tint` = 4,51:1; `success` sobre `bg-app` = 4,61:1; `warning` sobre `bg-app` = 4,62:1.

**Pares que NÃO atingem 4,5:1 (não usar para texto):** `success` sobre `brand-tint` = 4,27:1 e `warning` sobre `brand-tint` = 4,28:1 (tema claro). Sobre `brand-tint` usar `text-primary`, `text-secondary` ou `brand` (4,66:1). No escuro, `text-muted` sobre `surface` = 6,62:1 (sobre `bg-app`, 7,31:1).

**Contraste de componentes (WCAG 1.4.11, mínimo 3:1 contra o fundo ao lado):** o trilho do switch desligado usa `text-muted` (5,58:1 no claro, 7,31:1 no escuro), com a bolinha em `surface`/`on-brand`. **Não** usar `border` nesse papel: `border` sobre `bg-app` dá só 1,26:1 no claro e 1,44:1 no escuro. `border` serve para divisores e contornos de cards. **Lacuna conhecida do protótipo:** contornos de inputs e de botões secundários também usam `border` e ficam bem abaixo de 3:1. O rótulo e o ícone do controle já carregam o significado, mas o limite visual é fraco. Isso **não** faz parte do critério de aceitação e precisa de decisão do produto; se for corrigir, usar `text-muted` no contorno *(sugestão)*.

Observação: no claro, `surface` e `on-brand` são ambos `#FFFFFF`. Botão secundário e inputs usam `surface`; texto sobre botão cheio usa `on-brand`.

![Guia de cores e tipografia](telas/00-guia-de-cores-e-tipografia.png)

---

## 4. Tipografia

| Estilo | Fonte | Peso | Tamanho | Uso |
|---|---|---|---|---|
| Peso grande | Big Shoulders | 800 | 107 px | Valor do peso na Home e no resultado. **Único** uso do 800 nesse tamanho |
| Peso médio | Big Shoulders | 800 | 56 px | "67,1" na pesagem em andamento; "24,6" do pet |
| Display unidade | Big Shoulders | 700 | 36 px | "kg" ao lado do peso |
| Título de tela | Schibsted Grotesk | 700 | 24 px | Títulos de seção e de tela |
| Título de card | Schibsted Grotesk | 700 | 20 px | Cabeçalho de card e folha |
| Corpo forte | Schibsted Grotesk | 600 | 16 px | Botões, nomes de item de lista |
| Corpo | Schibsted Grotesk | 500 | 14 px | Texto padrão e linhas de apoio |
| Legenda | Schibsted Grotesk | 500 | 12 px | **Mínimo permitido. Nunca abaixo de 12 px** |

Valores intermediários usados no protótipo: 28/700 (média do período, campos de peso do pet), 22/700 (Relatório, "Você perdeu…" e métricas do resultado), 16/700 (variação, valores de lista). Carregar as fontes localmente (PWA offline).

---

## 5. Espaçamento, forma e toque

- Grade de **4 px**. Margem lateral das telas: **16 px**. Espaço entre seções: **24 px**.
- Alvo de toque mínimo **44×44 px**, com **8 px ou mais** entre alvos vizinhos.
- Link de texto (17 px de altura) e switch (52×32) precisam de **área de toque própria**: 44 px de altura para links, 64×48 px para switches. No protótipo isso aparece como retângulo transparente chamado "área de toque — …". No código: padding ou pseudo-elemento, sem mudar o visual.
- Raio: **8 px** em linhas e inputs, **12 px** em cards e botões, **24 px** no topo de folhas, círculo em avatares.
- Sem sombras pesadas. Separar com divisores de **1 px** (`border`) e fundo `bg-app` vs. `surface`.
- Ícones de **24 px**, traço de 2 px, estilo outline, cor `text-secondary`; ativo em `brand`. Os ícones do protótipo são formas simplificadas: **usar o conjunto de ícones real do projeto**.
- Barra inferior com 4 itens, 12 px, item ativo em `brand` com peso 700.

## 6. Regras de uso

- **Status nunca só por cor**: sempre texto ("Saudável", "Acima do ideal") junto do indicador.
- **Um CTA primário por tela** (`brand` cheio). Ações secundárias: contorno (`surface` + `border`) ou `brand-tint`. **Exceção documentada:** na tela 14 (Pets) cada cartão tem a ação principal do pet, "Pesar Thor" e "Pesar Mia", em `brand` cheio, porque ali elas são o foco da tela. Na Home a mesma ação ("Pesar") usa `brand-tint`, porque o CTA da tela é "Pesar agora".
- Textos longos e de apoio em `text-secondary` ou `text-muted`. **Nunca** usar `range-*` como cor de texto; só como fundo de barra.
- Não usar rótulos em caixa alta acima das seções.
- **Textos de status das imagens são exemplos.** "Saudável", "Acima do ideal", "Abaixo do ideal", "Abaixo da idade real", "Melhorou" e "Atenção" ilustram o padrão. O status exibido é o **rótulo que o serviço já devolve** (`ratingLabel`, em `src/services/bioimpedance.ts` e `measurementAnalysis.ts`, hoje com textos como "Saudável", "Normal", "Abaixo do Peso", "Sobrepeso" e "Excelente"). O protótipo define só **cor, posição e que o status seja sempre texto**. O **conceito** de classificar a variação da semana como "Melhorou" ou "Atenção" (tela 07) não existe no código e precisa ser definido com o produto. Não confundir com "Atenção (10-14)", que já existe em `bioimpedance.ts` como rótulo de **gordura visceral**, outro assunto.
- Ferramentas de depuração (Parear GATT, Simular pesagem, Inspetor BLE) ficam em **Perfil › Balança**, nunca na Home.
- Rótulos com escopo: "Pesar Thor", "Configurar lembrete de Mia" (nome acessível próprio).
- "Simular pesagem" pode gravar uma medição falsa: além de mover para Perfil › Balança, avaliar escondê-la atrás de modo desenvolvedor ou `import.meta.env.DEV` (sugestão do achado 2 da auditoria).

---

## 7. Fora do escopo e pendências do protótipo

- Só a Home tem versão escura desenhada. Para as demais telas, aplicar os tokens da tabela **Tema escuro** da seção 3.
- Os ícones são formas geométricas simplificadas.
- **Lacuna de tokens de status:** o guia só tem `success` e `warning`. O app tem também status "alto", "muito alto" (hoje em vermelho) e "baixo" (hoje em azul). **Não há token** para eles: definir com o produto antes de implementar esses estados (nunca usar `range-*` como cor de texto). Até lá, o texto do status continua obrigatório.

  Mapeamento `HealthRating` (tipo do app) para token de cor do texto de status:

  | `HealthRating` | Token | Situação |
  |---|---|---|
  | `healthy` | `success` | natural e usado no protótipo; confirmar |
  | `moderate` | `warning` | natural e usado no protótipo; confirmar |
  | `low` | — | **a definir** (hoje azul no app) |
  | `high` | — | **a definir** (hoje vermelho no app) |
  | `very_high` | — | **a definir** (hoje vermelho no app) |

  Atenção: o protótipo mostra "Acima do ideal" da gordura corporal em `warning`, mas no código esse status pode vir como `high`. A regra de mapeamento precisa ser decidida antes de implementar os estados alto e baixo.
- Telas **sem desenho**: Lembretes e metas, Aparência, Sobre e privacidade, modais de hábitos e de adicionar pet, inspetor BLE em si, estados de carregamento e de erro de conexão BLE. Manter o comportamento atual e aplicar os tokens e as regras acima.
- Não alterar lógica de BLE, sincronização, cálculo das 22 métricas nem o modelo de dados. **Mudança só de interface.**
- Dados nas imagens (Marina, Thor, Mia, 67,1 kg) são de exemplo.

## 8. Critérios de aceitação

- [ ] As telas e estados **01 a 17** existem e batem com as imagens de [`telas/`](telas/) em 412×915, 375, 768 e 1440 px (prints antes e depois anexados ao PR).
- [ ] **Trilho do switch desligado** com 3:1 contra o fundo (WCAG 1.4.11), em `text-muted`. Este critério vale **só para o switch**: contornos de inputs e botões secundários não entram nele (ver a lacuna conhecida na seção 3).
- [ ] Tema claro e escuro, sem cor hardcoded fora dos tokens.
- [ ] Nenhum texto abaixo de 12 px; contraste mínimo de 4,5:1 em texto normal e 3:1 em texto grande.
- [ ] Alvos de toque de 44 px ou mais, incluindo links e switches; 8 px ou mais entre vizinhos.
- [ ] Ferramentas de depuração acessíveis só em Perfil › Balança.
- [ ] Sem overflow horizontal e sem erro de console. Foco visível e navegação por teclado.
- [ ] Todo controle só com ícone tem nome acessível; `lang="pt-BR"` e `<title>` mantidos.
- [ ] Testes e build passando (suíte completa).
- [ ] `agent-standards ux-audit --local` na rota `/` sem itens 🔴; ressalvas 🟡 anteriores resolvidas ou justificadas.

## 9. Sugestão de divisão em PRs

1. Tokens de cor e tipografia, tema claro/escuro e barra inferior (base de todas as telas).
2. Home: CTA único, folha "Outras formas de registrar", aviso do Scanner, métricas-chave, hábitos e pets em lista.
3. Perfil e Perfil › Balança (ferramentas de teste).
4. Pesagem (em andamento, resultado, registro manual) e Pets (lista e Pesar pet).
5. Histórico e Relatório (Análise e Métricas).
6. Importar e exportar e Google Sheets.
