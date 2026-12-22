# Especificação tela por tela

Cada tela tem **412×915 px**. As posições `y` são em px a partir do topo da tela. Estilo de texto: `tamanho/peso` (Schibsted Grotesk, salvo "peso grande" e "kg", que são Big Shoulders). Cores são **tokens** do [README](README.md#3-tokens-de-cor-usar-somente-estes), no tema claro; no escuro, o mesmo token do tema escuro. Valores como "Marina", "Thor" e "67,1 kg" são dados de exemplo.

**Precisão das medidas:** posições (`y`), tamanhos de fonte, pesos, cores e dimensões de botões e campos foram **lidos do arquivo Penpot**. A posição de cards, ilustrações e gráficos foi lida das imagens e é **aproximada**. Em divergência, vale a imagem. Linhas marcadas com **(sugestão)** não estão no protótipo: são recomendações de implementação, não requisito.

Convenção: **surface** = fundo `#FFFFFF` (claro) ou `#13201D` (escuro). Botões de 44 px de altura têm raio de 12 px; botões largos de 52 px também.

---

## 01 · Home, claro, topo

![Home claro topo](telas/01-home-claro-topo.png)

**Comportamento:** primeira tela. Mostra a última pesagem em destaque, a faixa de IMC, 3 métricas-chave e o início de "Hoje". O conteúdo continua com a rolagem (tela 02). O botão "Pesar agora" e a barra inferior ficam fixos no rodapé; as linhas de Jejum (y=828) e Medidas (y=896) estão desenhadas **atrás** desses elementos e só aparecem ao rolar.

**Elementos (de cima para baixo):**
- y=26 · Avatar circular `brand` com "M" (14/700, `on-brand`) + "Marina" (16/600, `text-primary`) + chevron. À direita, 2 ícones de 44×44: sincronização (com ponto `success` quando conectado) e ocultar valores (olho).
- y=76 · "Hoje, 09:00 · balança OKOK" (14/500, `text-muted`)
- y=100 · **Peso grande** "67,1" (107/800, `text-primary`) + "kg" (36/700, `text-secondary`)
- y=158 · Variação "−0,4 kg" (14/600, `success`) com seta para baixo + "desde terça" (12/500, `text-muted`)
- y=216 a 262 · **Faixa de IMC**: barra de 4 segmentos (`range-low`, `range-healthy`, `range-over`, `range-obese`), marcador circular preto na posição atual, régua 50 a 90 (12/500, `text-muted`)
- y=288 · Legenda da faixa: "Baixo", **"Saudável"** (12/700, `text-primary`), "Sobrepeso", "Obesidade" (12/400, `text-muted`), cada um com quadradinho da cor `range-*`
- y=334 · **3 métricas-chave** em colunas, **sem caixa**: rótulo (12/500, `text-muted`), valor (20/700, `text-primary`), status com texto e ponto de cor (12/600):
  - IMC **23,8** · "Saudável" (`success`)
  - Gordura **29,9%** · "Acima do ideal" (`warning`)
  - Músculo **44,3 kg** · "Normal" (`success`)
- y=412 · Link **"Ver as 22 métricas da medição"** (14/600, `brand`, sublinhado), área de toque de 44 px → tela 08
- y=455 · **Card "Últimos 30 dias"** (único card da Home): `surface`, borda `border`, raio 12. Título (14/600, `text-primary`), variação "−0,7 kg" (16/700, `success`) à direita, "Toque para ver o gráfico completo" (12/500, `text-muted`), mini gráfico de área em `brand` com preenchimento `brand-tint` → toque abre tela 06
- y=600 · Título de seção **"Hoje"** (24/700, `text-primary`) + link **"Escolher hábitos"** (14/600, `brand`) à direita, área de toque de 44 px
- y=660 · **Lista de hábitos**, linhas separadas por divisor de 1 px (`border`), sem caixa por linha. Cada linha: ícone 40×40 em `brand-tint`, nome (16/600), apoio (14/500, `text-secondary`) e botão de 84×44 à direita:
  - **Água** · "1.250 de 2.350 ml" · barra de progresso (`brand` sobre `brand-tint`) · botão **"+250 ml"** (fundo `brand-tint`, 14/600)
  - **Calorias** · "1.300 de 2.155 kcal · café e almoço" · barra de progresso em `warning` · botão **"Registrar"** (contorno, fundo `surface`)
  - **Jejum** · "Plano 16:8 · não iniciado" · botão **"Iniciar"**
  - **Medidas** · botão **"Registrar"**
- y=795 · **Rodapé fixo**: botão **"Pesar agora"** (`brand` cheio, 332×56, raio 12, texto 16/700 `on-brand`, ícone de balança à esquerda) + botão **"⋯"** (56×56, contorno) com 8 px de espaço
- y=880 · **Barra inferior** (`surface`, divisor superior de 1 px): Início (ativo, `brand`), Histórico, Relatório, Perfil (12/600, `text-muted`), ícones de 24 px

Removidos em relação à UX atual: "Comece a pesar" (substituído por "Pesar agora" no rodapé fixo), "Parear GATT", "Simular pesagem", aviso do Scanner (fixo), card "Composição Corporal Completa", grade de cartões de métricas (12 hoje, em `MetricsGrid.tsx`), rodapé "Desenvolvido com autonomia pelo Kraken".

---

## 02 · Home, claro, rolagem

![Home claro rolagem](telas/02-home-claro-rolagem.png)

**Comportamento:** continuação da 01 depois de rolar. Mesmo rodapé fixo e mesma barra inferior.

**Elementos:**
- y=24 · "Hoje" (24/700) + "Escolher hábitos" (14/600, `brand`)
- y=84 a 342 · as 4 linhas de hábitos da tela 01 (Água, Calorias, Jejum, Medidas). Medidas mostra "Cintura 78 cm · há 12 dias"
- y=408 · Título **"Pets"** (24/700) + link **"Adicionar pet"** (14/600, `brand`) → tela 14
- y=468 · **Thor** · ícone de pata em `warning-tint` · "24,6 kg · −0,2 kg · meta 24 kg" (variação dos últimos 30 dias, a mesma da tela 14) · "Próxima pesagem 05/01" · botão **"Pesar"** (84×44, `brand-tint`) com nome acessível **"Pesar Thor"** → tela 15
- y=560 · **Mia** · "4,1 kg · +0,1 kg · meta 4,0 kg" (30 dias, igual à tela 14) · "Sem lembrete · **Criar lembrete**" (link 14/600, `brand`, nome acessível "Criar lembrete de Mia") · botão **"Pesar"** (acessível: "Pesar Mia")
- Linhas de pets separadas por divisor de 1 px, **sem card por pet**.

---

## 03 · Home, escuro, topo

![Home escuro topo](telas/03-home-escuro-topo.png)

**Comportamento:** mesma estrutura e mesmos textos da 01, com os tokens do tema escuro. Diferenças de cor: fundo `bg-app` `#0C1513`, cards e barra inferior em `surface` `#13201D`, CTA "Pesar agora" em `brand` `#2DD4BF` com texto `on-brand` `#04201C`, status "Saudável/Normal" em `success` `#4ADE80`, "Acima do ideal" em `warning` `#FBBF24`. Faixa de IMC com os tons escuros `range-*`. Botões secundários ("Registrar", "Iniciar", "⋯") em `surface` com contorno `border`.

---

## 04 · Home, balança não detectada

![Home balança não detectada](telas/04-home-balanca-nao-detectada.png)

**Comportamento:** estado da Home quando o navegador não encontra a balança. O aviso do Scanner **substitui** a lista de hábitos na área visível; some quando o usuário toca em "Agora não" ou quando a detecção passa a funcionar.

**Elementos novos (y=584 a 760):** card de aviso com fundo `warning-tint` `#FDF1E3`, borda `warning`, raio 12:
- Ícone Bluetooth em `warning`
- Título **"O navegador não encontrou sua balança"** (14/700, `text-primary`)
- Texto "Balanças OKOK só enviam o peso por sinal aberto. Ative a leitura passiva no Chrome ou use o app Android." (14/500, `text-secondary`)
- Botão **"Ver como ativar"** (150×44, `surface`, contorno) → tela 10 (seção "Scanner passivo desativado"), onde abre a instrução que o app já tem hoje (flag do Chrome, botão "Copiar", link do APK); o conteúdo não muda. A forma de abrir **não é definida** pelo protótipo *(sugestão: expandir na própria seção)*
- Botão **"Agora não"** (110×44, `brand-tint`) → dispensa o aviso

Conferir se o aviso aparece no APK, onde a instrução não faz sentido (achado 3 da auditoria).

---

## 05 · Folha "Outras formas de registrar"

![Folha outras formas](telas/05-home-folha-outras-formas.png)

**Comportamento:** abre ao tocar em "⋯" na Home. Folha de baixo para cima sobre a Home escurecida com `scrim` `#04100D` a 50%.

**Elementos (folha `surface`, raio 24 no topo, margem 16):**
- y=548 · Alça (barra de 40×4, `border`)
- y=575 · Título **"Outras formas de registrar"** (20/700) e subtítulo "Para quando a balança não estiver por perto." (14/500, `text-secondary`)
- y=636 · **3 opções** (linhas de 56 px, raio 12, contorno `border`, ícone 40×40 em `brand-tint`):
  - **Digitar peso** · "Métricas estimadas por altura e idade" → tela 13
  - **Pesar um pet** · "Você com o pet no colo, depois só você" (ícone de pata em `warning-tint`) → tela 14
  - **Importar planilha OKOK** · "Arquivos .xls ou .csv" → tela 16
- y=836 · Botão **"Fechar"** (380×44, contorno). Volta à Home; tocar no fundo escurecido também fecha *(sugestão)*

Observação: "Importar planilha OKOK" (esta folha, com o formato do arquivo no apoio) e o card "Importar do app OKOK" da tela 16 levam ao mesmo lugar. Usar o texto de cada tela como está desenhado.

---

## 06 · Histórico

![Histórico](telas/06-historico.png)

**Elementos:**
- y=24 · "Histórico" (24/700)
- y=64 · **Filtro de período**, 4 pílulas de 44 px de altura: "30 dias" (ativo, `brand` cheio, texto `on-brand`), "90 dias", "1 ano" (84 px) e "Tudo" (64 px) (contorno `border`, texto `text-secondary` 14/600). Espaço de 8 px.
- y=124 · Card de resumo: "Média do período" (14/500, `text-muted`), **"67,4 kg"** (28/700), **"−0,7 kg"** (20/700, `success`) com "em 30 dias" (12/500, `text-muted`) à direita, e mini gráfico de barras em `brand-tint`
- y=300 · **Lista de pesagens**, sem card por linha, divisor de 1 px. Cada linha (altura 82): data e hora (14/500, `text-muted`), **peso** (20/700, `text-primary`), origem e IMC (12/500, `text-muted`: "OKOK · IMC 23,8" ou "Manual"), variação à direita (16/600: `success` se caiu, `warning` se subiu) e chevron "›" (24/600, `text-muted`)
  - Hoje · 09:00 · 67,1 kg · −0,4 kg
  - Ontem · 08:42 · 67,5 kg · +0,2 kg
  - Terça, 16 dez · 08:50 · 67,3 kg · −0,3 kg · "Manual"
  - Segunda, 15 dez · 09:10 · 67,6 kg · +0,1 kg
  - Domingo, 14 dez · 10:02 · 67,5 kg · −0,2 kg
  - O IMC de cada linha é o da própria pesagem (23,8; 23,9; 24,0…), não o valor fixo do exemplo da Home.
- Barra inferior com **Histórico** ativo

---

## 07 · Relatório › Análise

![Relatório análise](telas/07-relatorio-analise.png)

**Elementos:**
- y=24 · "Relatório" (24/700)
- y=64 · **Controle segmentado** (380×44, fundo `brand-tint`, raio 12): "Análise" (ativo, pílula `surface` de 186×36, texto `brand` 14/700) e "Métricas" (14/600, `text-secondary`). Área de toque de cada aba: 190×44.
- y=124 · Card resumo (`surface`): "Esta semana" (14/500, `text-muted`), **"Você perdeu 0,6 kg"** (22/700), orientação "Ritmo saudável: dentro de 0,5 a 1 kg por semana. Mantenha as pesagens de manhã, em jejum." (14/500, `text-secondary`; **texto de exemplo**; a regra que decide essa orientação não é definida por este protótipo, manter a do app), barra de progresso `brand` sobre `brand-tint` e "67% do caminho até 65,0 kg" (12/500, `text-muted`)
- y=324 · **"O que mudou"** (20/700) e 4 linhas com divisor de 1 px. Cada linha: nome (16/600) e valor (16/700) à direita; status em texto (14/500: **"Melhorou"** em `success`, **"Atenção"** em `warning`; **textos de exemplo**, não existem no código e a regra que classifica a variação não é definida pelo protótipo) e variação (14/500, `text-muted`) à direita:
  - Gordura corporal · 29,9% · Melhorou · −0,3 pp
  - Massa muscular · 44,3 kg · Melhorou · +0,1 kg
  - Água corporal · 52,8% · Atenção · −0,4 pp
  - IMC · 23,8 · Melhorou · −0,1
- y=664 · Botão **"Ver as 22 métricas"** (380×52, contorno `brand`, texto `brand` 16/600) → tela 08
- Barra inferior com **Relatório** ativo

---

## 08 · Relatório › Métricas

![Relatório métricas](telas/08-relatorio-metricas.png)

**Comportamento:** lista as métricas da pesagem mais recente, agrupadas, uma linha por métrica. O protótipo desenha **8 como amostra do padrão**.

**Quais métricas aparecem e como se calcula o status: não muda.** "22 métricas" é o número de exibição que o app já usa em textos de interface (ex.: "Calcula as 22 métricas…" no registro manual e na exportação CSV); **não há uma contagem de 22 em tipo ou serviço**. A lista real é o que o app calcula por medição: tipo `BodyMetrics` em `src/types/index.ts`, calculado em `src/services/bioimpedance.ts`. Implementar uma linha para **cada métrica que `BodyMetrics` já produz**, sem enumerar nem cortar nada por causa do número 22.

**Textos de status:** os das imagens ("Saudável", "Acima do ideal", "Abaixo do ideal", "Abaixo da idade real") são **exemplos**. O texto exibido é o **rótulo que o serviço já devolve** (`ratingLabel`); o protótipo define apenas a cor (`success` ou `warning`), a posição (abaixo do nome) e que o status seja sempre texto. Limiares e rótulos **ficam como estão**. Esta tela só muda a apresentação: uma linha por métrica, status em texto abaixo do nome, valor à direita.

**Agrupamento** *(sugestão; o protótipo só mostra os 3 títulos abaixo e 8 métricas)*: **Composição** (gordura corporal, massa gorda, massa magra, massa muscular, músculo %, músculo esquelético, gordura visceral, proteína %), **Corpo** (IMC, água, massa óssea, obesidade %, peso ideal, objetivo/delta, impedância) e **Metabolismo** (metabolismo basal, idade metabólica). Métrica que não couber nesses grupos vai para o grupo mais próximo. Os nomes do protótipo ("Taxa metabólica basal", "Idade corporal") são ilustrativos: onde o app já tem nome ("Metabolismo Basal", "Idade Metabólica"), manter o do app.

**Elementos:**
- y=24 · "Relatório" + controle segmentado com **"Métricas"** ativo
- y=124 · "22 métricas da pesagem de hoje, 09:00" (14/500, `text-muted`)
- **Grupos** com título (20/700): **Composição** (y=152), **Corpo** (y=396), **Metabolismo** (y=640)
- **Linha de métrica** (altura 64, divisor de 1 px, sem card): nome (16/600, `text-primary`), **status em texto** abaixo (14/500: `success` ou `warning`) e valor à direita (16/700):
  - Composição: Gordura corporal 29,9% "Acima do ideal" (`warning`) · Massa muscular 44,3 kg "Normal" · Gordura visceral 7 "Saudável"
  - Corpo: IMC 23,8 "Saudável" · Água corporal 52,8% "Abaixo do ideal" (`warning`) · Massa óssea 2,6 kg "Normal"
  - Metabolismo: Taxa metabólica basal 1.412 kcal "Normal" · Idade corporal 31 anos "Abaixo da idade real" (`success`)
- Barra inferior com **Relatório** ativo

---

## 09 · Perfil

![Perfil](telas/09-perfil.png)

**Elementos:**
- y=24 · "Perfil" (24/700)
- y=68 · Avatar 56×56 `brand` com "M" (24/700, `on-brand`), **"Marina"** (20/700), "1,68 m · 34 anos · meta 65,0 kg" (14/500, `text-muted`) e botão **"Trocar"** (96×44, contorno) à direita
- y=160 · **Lista de configurações** (linhas de 72 px, divisor de 1 px, sem card). Cada linha: ícone 44×44 em `brand-tint`, título (16/600), apoio (14/500, `text-muted`) e chevron "›":
  - **Balança** · "OKOK · conectada" → tela 10
  - **Pets** · "Thor, Mia" → tela 14
  - **Lembretes e metas** · "Pesagem às 09:00" *(sem tela desenhada)*
  - **Importar e exportar** · "CSV, OKOK" → tela 16
  - **Google Sheets** · "Sincronizado hoje, 08:12" → tela 17
  - **Aparência** · "Automático (sistema)" *(sem tela desenhada; manter as opções que o app já tem)*
  - **Sobre e privacidade** · "Versão 1.4" *(sem tela desenhada)*
- Barra inferior com **Perfil** ativo

---

## 10 · Perfil › Balança

![Perfil balança](telas/10-perfil-balanca.png)

**Comportamento:** concentra a conexão com a balança e as **ferramentas de teste** que saíram da Home.

**Elementos:**
- y=12 · Botão **voltar** "‹" (44×44, contorno, raio 12) + título "Balança" (24/700) + subtítulo "Conexão e ferramentas de teste" (14/500, `text-muted`)
- y=108 · Card da balança (`surface`): "OKOK Smart Scale" (16/700), "Conectada · bateria boa" (14/500, `success`), "Última pesagem hoje, 09:00" (14/500, `text-muted`), ícone de balança 40×40 em `brand-tint`
- y=232 · Botão **"Parear outra balança"** (380×52, contorno `brand`, texto `brand` 16/600)
- y=312 · **"Ferramentas de teste"** (20/700) + "Para desenvolvimento e suporte. Não aparecem na tela Início." (14/500, `text-muted`)
- y=390 · **3 linhas** (72 px, divisor de 1 px, ícone 44×44 em `brand-tint`, chevron "›"), a linha inteira é o alvo de toque:
  - **Parear GATT** · "Escolher o dispositivo BLE manualmente"
  - **Simular pesagem** · "Gerar uma medição de exemplo"
  - **Inspetor BLE** · "Ver pacotes e serviços em tempo real" (abre o inspetor que o app já tem)
- y=636 · **Aviso do Scanner passivo** (card `warning-tint`, borda `warning`): "Scanner passivo desativado" (16/700, `warning`), "Para detectar a balança sem parear, ative a flag do Chrome e reinicie. Só é preciso uma vez." (14/500, `text-secondary`) e link **"Ver como ativar"** (14/700, `brand`, área de toque 44 px)
- Barra inferior com **Perfil** ativo

---

## 11 · Pesagem em andamento

![Pesagem em andamento](telas/11-pesagem-em-andamento.png)

**Comportamento:** aberta por "Pesar agora". Acompanha a leitura da balança em 3 etapas; o peso provisório atualiza em tempo real. Quando o peso estabiliza e a composição é calculada, vai para a tela 12.

**Elementos:**
- y=12 · Voltar "‹" + título "Pesar agora" (24/700)
- y=150 · **Ilustração central**: círculo externo 200 px em `brand-tint`, círculo interno 140 px com contorno `brand` de 3 px e ícone de balança **(sugestão:** animação de pulso, respeitando `prefers-reduced-motion`**)**
- y=384 · **"Suba na balança"** (24/700, centralizado) e "Fique parada, descalça, até o peso estabilizar. Estamos escutando a OKOK Smart Scale." (14/500, `text-secondary`, centralizado)
- y=508 · **3 etapas** (marcador circular de 24 px + texto de 16 px): "Balança encontrada" (marcador `success` com ✓), **"Lendo o peso"** (etapa atual, marcador `brand` com "2", 16/700), "Calculando composição" (marcador contorno com "3", 16/500, `text-muted`)
- y=660 · "Peso provisório" (14/500, `text-muted`) e **"67,1"** (56/800, `text-primary`)
- y=814 · Botão **"Cancelar"** (380×52, contorno `brand`, texto `brand` 16/600). Volta à Home sem salvar *(sugestão; o protótipo não define o destino)*

Os estados de erro (balança não encontrada, timeout) **não foram desenhados**.

---

## 12 · Pesagem, resultado

![Pesagem resultado](telas/12-pesagem-resultado.png)

**Elementos:**
- y=12 · Voltar "‹" + "Pesagem concluída" (24/700)
- y=72 · "Hoje, 09:00 · OKOK Smart Scale" (14/500, `text-muted`)
- y=100 · **Peso grande** "67,1" (107/800) + "kg" (36/700, `text-secondary`); à direita "−0,4 kg" (20/700, `success`) e "desde terça" (12/500, `text-muted`)
- y=248 · Card (`surface`, borda `border`): 3 colunas **IMC 23,8 "Saudável"**, **Gordura 29,9% "Acima do ideal"**, **Músculo 44,3 kg "Normal"** (rótulo 14/500 `text-muted`, valor 22/700, status 14/600) e link **"Ver as 22 métricas"** (14/700, `brand`, área de toque 44 px) → tela 08
- y=420 · Bloco de insight (fundo `brand-tint`, raio 12): "Quarta pesagem seguida abaixo da semana passada. Bom ritmo." (14/600, `text-primary`; **texto de exemplo**, a regra que escolhe a mensagem não é definida por este protótipo)
- y=652 · Botão **"Salvar pesagem"** (380×52, `brand` cheio, 16/600 `on-brand`): grava e volta à Home
- y=720 · Link **"Descartar esta medição"** (14/600, `text-secondary`, centralizado, área de toque 44 px)

---

## 13 · Registro manual

![Registro manual](telas/13-registro-manual.png)

**Elementos:** voltar + "Registro manual" (24/700) · "Use quando a balança não estiver por perto" (14/500, `text-muted`) · **4 campos** de 380×52 (`surface`, borda `border`, raio 8), rótulo acima (14/600, `text-secondary`):
- **Peso** (valor "67,1", unidade "kg" à direita, 16/600) 
- **Data** ("Hoje, 19 dez 2026")
- **Hora** ("09:00")
- **Gordura corporal (opcional)** (placeholder "Deixe em branco se não souber", `text-muted`)
- y=500 · Nota (12/500, `text-muted`): "Registros manuais ficam marcados como "Manual" no histórico e não têm as outras 21 métricas."
- y=752 · Botão **"Salvar peso"** (380×52, `brand` cheio). **(sugestão:** desabilitado enquanto o peso for inválido**)**.

---

## 14 · Pets

![Pets](telas/14-pets.png)

**Elementos:**
- voltar + "Pets" (24/700) + "Pesagem de cães e gatos no colo" (14/500, `text-muted`)
- y=116 · **Card por pet** (`surface`, borda `border`, raio 12, 380×164): avatar circular de 56 px em `brand-tint` com pata; **"Thor"** (20/700), "Cachorro · 24,6 kg" (14/500, `text-muted`), tendência "−0,2 kg em 30 dias" (14/600, `success`). Dois botões lado a lado de 170×44 (8 px de espaço): **"Pesar Thor"** (`brand` cheio) → tela 15 e **"Lembrete de Thor"** (contorno)
- y=296 · **Mia** · "Gata · 4,1 kg" · "+0,1 kg em 30 dias" (14/600, `warning`) · botões **"Pesar Mia"** e **"Lembrete de Mia"**
- y=482 · Botão **"Adicionar pet"** (380×52, contorno `brand`)
- Barra inferior com **Perfil** ativo

Aqui os cards por pet **permanecem** (um nível só, sem caixas aninhadas). **Exceção à regra de CTA único:** "Pesar Thor" e "Pesar Mia" são a ação principal de cada cartão e usam `brand` cheio; na Home a mesma ação usa `brand-tint` (ver README, seção 6). Os valores de peso e variação são os mesmos da tela 02 (variação em 30 dias).

---

## 15 · Pesar pet (Thor)

![Pesar pet](telas/15-pesar-pet-thor.png)

**Comportamento:** o usuário pesa com o pet no colo e depois sozinho; o app calcula o peso do pet pela diferença.

**Elementos:** voltar + "Pesar Thor" (24/700) · instrução "Pegue o Thor no colo, suba na balança e anote o peso. Depois suba sozinha e o app calcula a diferença." (14/500, `text-secondary`) · **2 campos** de 380×64: "1. Peso com o pet no colo" (valor 28/700, ex. "91,2 kg") e "2. Seu peso sozinha" ("66,6 kg") · **card de resultado** (y=388): "Peso do Thor" (14/500, `text-muted`), **"24,6"** (56/800) + "kg" (24/700, `text-secondary`), variação "−0,2 kg" (20/700, `success`) e "desde a última" (12/500, `text-muted`) · botão **"Salvar peso do Thor"** (380×52, `brand` cheio, y=752). O exemplo mostra 91,2 − 66,6 = 24,6; **(sugestão:** recalcular a cada digitação**)**.

---

## 16 · Importar e exportar

![Importar e exportar](telas/16-importar-exportar.png)

**Elementos:** voltar + "Importar e exportar" (24/700) + "Seus dados continuam com você" (14/500, `text-muted`) · **3 cards** (`surface`, borda `border`, raio 12, 380 px, ícone 40×40 em `brand-tint`, título 16/700, apoio 14/500 `text-muted`), cada um com botão de 348×44:
- **Exportar histórico (CSV)** · "Todas as pesagens e métricas" · botão **"Exportar"** (`brand` cheio)
- **Importar CSV** · "Arquivo exportado por este app" · botão **"Escolher arquivo"** (contorno `brand`)
- **Importar do app OKOK** · "Pesagens antigas da balança" · botão **"Escolher arquivo"**
- y=568 · Nota (12/500, `text-muted`): "Importar mescla com o que já existe e ignora pesagens duplicadas."

---

## 17 · Google Sheets

![Google Sheets](telas/17-google-sheets.png)

**Elementos:** voltar + "Google Sheets" (24/700) + "Cópia automática das pesagens" (14/500, `text-muted`) ·
- y=116 · Card de conexão (`surface`): ícone, **"Conectado"** (16/700), "Planilha "SmartScale — Marina"" (14/500, `text-muted`), "Sincronizado hoje, 08:12 · 142 linhas" (14/500, `success`) e link **"Abrir planilha"** (14/700, `brand`, área de toque 44 px)
- y=272 · Botão **"Sincronizar agora"** (380×52, `brand` cheio)
- y=352 · **"Opções"** (20/700) e 3 linhas com **switch** (52×32; ligado em `brand`, **desligado em `text-muted`** para ter 3:1 contra o fundo (5,58:1 no claro, 7,31:1 no escuro); bolinha de 24 px em `surface`/`on-brand`). A **área de toque do switch é 64×48**:
  - Sincronizar a cada pesagem (ligado)
  - Incluir as 22 métricas (ligado)
  - Incluir pesagens dos pets (desligado)
- y=612 · Link **"Desconectar conta Google"** (14/600, `warning`, área de toque 44 px). **(sugestão:** ação destrutiva, pedir confirmação**)**.

---

## 18 · O que mudou na Home

![O que mudou](telas/18-o-que-mudou-na-home.png)

Quadro de apoio do protótipo, **não é uma tela do app**: resume as correções da Home (contraste nos dois temas, uma ação principal, ferramentas de teste fora da Home, aviso do Scanner só quando precisa, alvos de toque, rótulos com escopo, sem caixas dentro de caixas, texto de 12 px ou mais, Histórico e Relatório à vista, rodapé do Kraken removido).
