# Especificação Tela a Tela (100% Cobertura) — SmartScale PWA

Todas as telas e modais abaixo foram desenhados no Penpot em **`360×680`** (altura útil real mobile) nos temas **Light** e **Dark**, com alvos de toque `>= 44×44px` e espaçamento `>= 8px`.

---

## 1. Abas Principais (`SCR-01` a `SCR-12`)

| ID | Tela | Especificação de Layout, Ergonomia e Correções |
|---|---|---|
| `SCR-01` | **Início (Estado Vazio)** | Header com seletor `Marina ⌄` (`44px`), botões `Google Sheets` e `Ocultar valores` (`44×44px`, **`gap: 8px`** corrigindo o `ux-cramped-targets` de `4px`), card `0,0 kg`, CTA `Pesar agora` + `⋯`, dica Scanner Passivo e `BottomNav` com **`gap: 8px`** entre itens (corrigindo `7px`). |
| `SCR-02` | **Início (Com Pesagem)** | Peso em `Big Shoulders 800`, badge `Saudável`, CTA `Pesar agora` + `⋯`, card `Últimos 30 dias`, lista de 3 métricas-chave (`IMC`, `Gordura corporal`, `Massa muscular`) com divisor `1px` e link `Ver as 22 métricas da medição ›`. |
| `SCR-03` | **Histórico** | Botão `Comparar` (`>= 44px`), chips de período (`30 dias`, `90 dias`, `1 ano`, `Tudo`) com `gap >= 8px`, card de média e lista de pesagens com divisor `1px`. |
| `SCR-04` | **Relatório › Análise** | Sub-abas `Análise` / `Métricas (22)`, card `Resumo da semana`, barra de progresso da meta e lista `O que mudou (30 dias)`. |
| `SCR-05` | **Relatório › Métricas** | Lista completa das métricas de composição corporal com divisor `1px` e badges semânticos (`Saudável`, `Normal`, `Ótimo`, `Ideal`). |
| `SCR-06` | **Perfil** | Card do perfil ativo + lista única de configurações (`Balança OKOK`, `Pets`, `Lembretes e metas`, `Importar e exportar`, `Google Sheets`, `Aparência`, `Sobre e privacidade`). |
| `SCR-07` | **Perfil › Balança** | Card de status `OKOK Smart Scale`, ferramentas de diagnóstico (`Parear via GATT`, `Simular pesagem`, `Inspetor BLE ao vivo`) e card de instrução do Scanner Passivo. |
| `SCR-08` | **Perfil › Balança › Inspetor BLE** | Painel ao vivo de pacotes BLE com contador, botão `Limpar` (`44px`), log hex com divisor `1px` e CTA `Copiar log de pacotes`. |
| `SCR-09` | **Perfil › Pets** | Lista de pets com divisor `1px` (`Pesar Thor ›`, `Pesar Mia ›`), CTA `+ Adicionar pet` e card explicativo do modo tara. |
| `SCR-10` | **Perfil › Lembretes e metas** | Input `Peso desejado (kg)`, toggle `Lembrete diário` (`text-muted` quando desligado, `brand` quando ativo), seletor de horário e CTA `Salvar preferências`. |
| `SCR-11` | **Perfil › Aparência** | Seletor de tema (`Automático`, `Tema Claro`, `Tema Escuro`) em lista `1px` com alvos `>= 44px` e card de garantia WCAG AA. |
| `SCR-12` | **Perfil › Sobre e privacidade** | Versão `SmartScale PWA v0.20.1`, resumo local-first, atribuição openScale (GPLv3), sincronização opcional e ação `Limpar cache local`. |

---

## 2. Modais, Sheets e Drawers (`MOD-01` a `MOD-08`, `SH-01`)

| ID | Modal / Sheet | Especificação de Layout, Ergonomia e Correções |
|---|---|---|
| `MOD-01` | **Gerenciar Perfis** | Container `max-h-[90dvh]` (`540px` em `360×680`), header fixo (`Gerenciar Perfis` + `✕ 44×44px`), lista rolável de perfis, botão `+ Adicionar familiar` e footer fixo (`Cancelar` / `Salvar Alterações`, `gap: 12px`). |
| `MOD-02` | **Novo / Editar Familiar** | `max-h-[90dvh]` (`580px`), header fixo, campos `Nome`, `Altura`, `Nascimento`, chips `Masculino` / `Feminino`, toggle `Modo Atleta` e footer fixo (`Cancelar` / `Salvar Familiar`). |
| `SH-01` | **Folha "Outras formas de registrar"** | Bottom sheet sobre `scrim`, *grabber handle*, 3 linhas `>= 44px` (`Digitar peso`, `Pesar um pet`, `Importar planilha OKOK`) e botão `Fechar` (`48px`). |
| `MOD-03` | **Cadastrar / Editar Pet (CORRIGIDO)** | **Correção crítica:** abandona `bg-white`/slate legado e corte no rodapé. Usa `surface`/`border`/`brand`, `max-h-[90dvh]` (`580px`), header fixo, corpo rolável (`Nome`, `Espécie`, `Peso meta`, `Raça`, **`Frequência` 100% visível**) e footer fixo (`Cancelar` / `Salvar Pet`). |
| `MOD-04` | **Escolher Hábitos (Inline Chip Bar)** | Barra inline com chips em `flex-wrap` (`Água`, `Medidas`, `Jejum`, `Calorias`), altura `44px` e `gap: 8px`. |
| `MOD-05` | **Hábitos: Calorias / Água / Jejum / Medidas (CORRIGIDO)** | **Correção crítica:** remove fundo `#0F172A` hardcoded no Light Mode. Cobertura completa das 4 abas (`MOD-05` Calorias, `MOD-05b` Água, `MOD-05c` Jejum, `MOD-05d` Medidas) em Light e Dark com `max-h-[90dvh]`, header e footer fixos. |
| `MOD-06` | **Gráfico de Tendência (30 dias)** | Modal `540px` com gráfico limpo, linha de meta, resumo Mín/Máx/Variação e footer fixo `Fechar`. |
| `MOD-07` | **Google Sheets** | Tela cheia rolável com abas `OAuth`, `Service Acc.`, `Apps Script`, status da conexão, input ID da planilha, `Sincronizar agora` e `Desconectar`. |
| `MOD-08` | **Comparação de Histórico** | Modal `560px` com cards de resumo (`20 nov` vs `Hoje`) e tabela de deltas (`Peso`, `IMC`, `Gordura`, `Músculo`, `Água`) com divisor `1px`. |

---

## 3. Fluxos Secundários e Banners (`FLW-01` a `FLW-06`, `BNR-01` a `BNR-03`)

| ID | Fluxo / Banner | Especificação |
|---|---|---|
| `FLW-01` | **Pesagem em Andamento** | Anel de leitura ao vivo em `Big Shoulders 800` (`84px`) e botão `Cancelar` (`48px`). |
| `FLW-02` | **Resultado da Pesagem** | Valor final, delta vs. última, 3 métricas-chave, link `Ver as 22 métricas ›`, `Salvar pesagem` e `Descartar esta medição`. |
| `FLW-03` | **Registro Manual de Peso** | Formulário `Peso (kg)`, `Data`, `Hora`, `Gordura % (opcional)`, `Observação` e CTA `Salvar medição`. |
| `FLW-04` | **Detalhes da Medição (CORRIGIDO)** | **Correção crítica:** remove cards `#0F172A` e título branco ilegível sobre fundo claro. Usa `bg-app` / `surface` / `text-primary` / `border`, exibe resumo, 22 métricas, campo `Notas e foto` e botão `Excluir medição` em `dangerTint`/`danger`. |
| `FLW-05` | **Pesar Pet com Tara** | Resumo do peso calculado (`24,6 kg`), passos `1. Você + Thor`, `2. Só você`, `Diferença (Tara)` e CTA `Salvar peso do Thor`. |
| `FLW-06` | **Importar / Exportar** | 3 cards separados (`Exportar CSV`, `Importar do app OKOK`, `Importar CSV do SmartScale`) com botões `44px`. |
| `BNR-01` | **Banner Scanner Passivo BLE** | Banner `warningTint` dispensável (`Ver como ativar` / `Agora não`) acima da Home. |
| `BNR-02` | **Banner Instalação PWA** | Banner `brandTint` condicional (`Instalar app` / `Agora não`) acima da Home. |
| `BNR-03` | **Banner Atualização Nativa OTA** | Banner `surface` com borda `brand` (`Atualizar agora` / `Depois`) para Capacitor Android. |
