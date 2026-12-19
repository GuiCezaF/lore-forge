# LoreForge — Roadmap de Execução em Etapas

Este roadmap desmembra a especificação consolidada em [docs/spec.md](./spec.md) em **7 etapas sequenciais e verificáveis**, respeitando o glossário de domínio em [CONTEXT.md](../CONTEXT.md) e os fluxos existentes em [workflows.md](./workflows.md).

## Governança Obrigatória por Etapa

Nenhuma etapa é considerada concluída ou pronta para `git commit` sem passar pelas duas travas obrigatórias definidas em [AGENTS.md](../AGENTS.md):

1. **Planejamento e Verificação Independente (`/tlc-spec-lean`, perfil `standard`, budget `150k`)**
   - Criar `.specs/features/<slug>/plan.md` e validar com `validate_plan.py <slug> --strict` até exit `0`.
   - Seguir diretamente para `checks.md` -> `BUILD` -> `VERIFY` -> `the-judge` sem pausar para aprovação manual do plano (pausar apenas se houver decisão de produto genuinamente em aberto ou estimativa acima de `150k`).
   - Derivar `.specs/features/<slug>/checks.md` e validar com `validate_checks.py <slug>`.
   - Implementar testes a partir dos checks e depois o código, validando mensagens com `check_commit.py`.
   - Ao final da etapa, disparar um Verifier subagente independente (`author != verifier`) para gerar `verification.md` e passar `validate_verification.py <slug>` com exit `0`.
2. **Teste e Revisão Pré-Commit (`/the-judge`)**
   - Rodar a escada determinística de cada app tocado (`format:check`, `lint`, `typecheck`, `test`, `build`, e `test:e2e` quando houver mudança em contratos REST/WebSocket ou banco).
   - Executar `scan_bypasses.py` sobre o diff unificado bruto (`rtk proxy git diff --cached` ou `HEAD`).
   - Pesquisar documentação oficial para qualquer API/dependência externa tocada, executar os Passes A–F e o Verification Pass, gravar `findings.json` fora dos arquivos rastreados do repo e validar com `review_gate.py`.
   - Commitar somente com escada verde e veredito **`APPROVE`** (`0` 🔴 e `0` 🟠).

> **Observação:** Este documento vive localmente em `docs/`. Nada foi publicado no GitHub Issues.

---

## Dependências entre Etapas

```mermaid
flowchart TD
  E1["Etapa 1: Design System\n(tabloid-design-system)"]
  E2["Etapa 2: Bestiário Estruturado\n(structured-monsters)"]
  E3["Etapa 3: Fichas PC/NPC & Hub\n(sheets-and-campaign-hub)"]
  E4["Etapa 4: API Sessão & Dados 1.3\n(play-session-and-dice-api)"]
  E5["Etapa 5: API Encontros & Clue Board\n(encounters-and-clue-board-api)"]
  E6["Etapa 6: Mesa Virtual ao Vivo\n(live-tabletop-workspace)"]
  E7["Etapa 7: Reestilização Global & E2E\n(full-restyling-and-e2e)"]

  E1 --> E2
  E1 --> E3
  E2 --> E5
  E3 --> E4
  E4 --> E5
  E1 --> E6
  E5 --> E6
  E6 --> E7
```

---

## Detalhamento das Etapas

### Etapa 1 — Fundação Visual: Design System *Tabloide Oculto & Dossiê Sensacionalista*

- **Feature Slug:** `tabloid-design-system`
- **Dependências:** Nenhuma
- **Objetivo:** Substituir o visual escuro genérico pela identidade *Tabloide Oculto & Dossiê Sensacionalista* na fundação compartilhada da interface, garantindo que todas as próximas telas já nasçam no novo estilo.
- **Entregas (`apps/web`):**
  - Tokens globais CSS/Tailwind v4 (fundo `#0d0a09` void, superfícies `#14100e` ink / `#1f1915` dossier, regra `#766758` rule, texto `#f0e7d5` paper / `#b5a894` muted, vermelho sangue `#e55c4f` blood / `#8f1d18` blood-deep, amarelo alerta `#e5b023` hazard / `#3a2a07` hazard-deep, pergaminho reservado para documentos/recortes de pista).
  - Tipografia de alto impacto para manchetes/títulos combinada com fonte sem-serifa legível e monoespaçada para códigos de dossiê, rolagens e estatísticas.
  - Primitivos reutilizáveis em `app-ui.tsx`: bordas editoriais duras, carimbos `CONFIDENCIAL` / `CLASSIFICADO`, alertas, abas, botões, inputs e badges respeitando contraste WCAG AA e `prefers-reduced-motion`.
  - Reestilização da Landing Page (`/`) e do shell autenticado (`(protected)/layout.tsx`), incluindo navegação clara e aviso visível da Licença Comunitária Ordem Paranormal v1.0.
- **Critérios de Aceite & Provas:**
  - Testes Vitest/RTL da Landing Page e componentes base continuam passando com os novos primitivos.
  - `format:check`, `lint`, `typecheck` e `build` verdes em `apps/web`.
  - Auditoria de contraste, responsividade mobile-first e conformidade visual/licença aprovada no Verifier (`ui`/visual review) e `/the-judge`.

---

### Etapa 2 — Bestiário Estruturado: Editor de Monstros e Ameaças

- **Feature Slug:** `structured-monsters`
- **Dependências:** Etapa 1 (`tabloid-design-system`)
- **Objetivo:** Eliminar a edição de JSON bruto em Monstros, introduzindo validação e contrato estruturado `MonsterThreatData` de Ordem Paranormal RPG 1.3 no backend e um editor visual completo no frontend.
- **Entregas:**
  - **`apps/api`:** DTOs e validação Zod/estruturada para `MonsterThreatData` (VD, elemento, tipo, tamanho, atributos, PV/machucado, defesa, deslocamento, sentidos, presença perturbadora, resistências, vulnerabilidades, perícias, ataques roláveis, habilidades e enigma de medo), normalização segura para registros legados com `data: {}`, regras de autorização (`system` imutável, `campaign` exclusivo do `Campaign GM`, `user` do dono) e atualização do OpenAPI/Swagger.
  - **`apps/web`:** Nova tela/editor estruturado em `/monsters` (no tema *Tabloide Oculto*) substituindo o `CrudPanel` genérico de JSON, com criação, edição, clonagem de monstros de sistema/usuário para campanha, adição/remoção dinâmica de ataques e habilidades e feedback claro de validação.
- **Critérios de Aceite & Provas:**
  - Testes E2E NestJS cobrindo CRUD, clonagem, validação de payload inválido, fallback de registro legado e bloqueio de edição de monstros de sistema/outra campanha.
  - Testes Vitest/RTL cobrindo criação/edição estruturada de ataques e validação sem exibir campo JSON bruto.

---

### Etapa 3 — Fichas Completas (PC/NPC) e Hub da Campanha

- **Feature Slug:** `sheets-and-campaign-hub`
- **Dependências:** Etapa 1 (`tabloid-design-system`)
- **Objetivo:** Fechar lacunas na criação/edição de `NPC Sheet` e `Campaign Character` e criar a página central da campanha (`/campaigns/[campaignId]`) para desafogar `/campaigns`.
- **Entregas:**
  - **`apps/api` (ajustes pontuais, se necessários):** Garantir payloads completos de resumo da campanha (membros, `Player Invitations`, PCs ativos/inativos/arquivados, NPCs anexados, status da `Play Session` e status do `Spectator Access`) com OpenAPI atualizado.
  - **`apps/web`:**
    - Completar `/characters/npc/new` e revisar `/mestre/npcs` e `/characters/[characterId]/edit` (modos narrativo e ameaça).
    - Revisar e polir criação de `Campaign Character` (`/characters/new`) e UX de conflitos do `Character Edit Draft` (`/characters/[characterId]`).
    - Criar o Hub `/campaigns/[campaignId]` no tema *Tabloide Oculto* reunindo acesso rápido à `Play Session`, `Campaign Clues`, `Clue Board`, gestão de membros/`Player Invitations`, personagens/NPCs anexados e controles de `Spectator Access`.
- **Critérios de Aceite & Provas:**
  - Testes Vitest/RTL cobrindo criação de NPC (narrativo e ameaça), navegação do Hub da Campanha e exibição de conflitos em `Character Edit Draft`.
  - Testes NestJS existentes/novos confirmando limites de autorização (apenas `Campaign GM` gerencia convites, NPCs e `Spectator Access`).

---

### Etapa 4 — Backend da Sessão ao Vivo & Motor de Dados Ordem 1.3

- **Feature Slug:** `play-session-and-dice-api`
- **Dependências:** Etapa 3 (`sheets-and-campaign-hub`)
- **Objetivo:** Entregar a infraestrutura autoritativa de `Play Session`, tempo real via Socket.IO, feed persistido, sincronização de `Campaign State` e motor completo de dados Ordem Paranormal RPG 1.3.
- **Entregas (`apps/api`):**
  - Schema e migrações Drizzle para `play_sessions` (no máximo uma `active` por campanha) e `session_feed_entries` (`chat`, `dice-roll`, `clue-event`, `combat-event`, com `visibility: 'table' | 'gm-only'`).
  - Motor puro e determinístico de dados Ordem Paranormal RPG 1.3 (`crypto.randomInt` injetável): pools `Nd20` (`A >= 1` maior, `A <= 0` menor de `2 + |A|`), bônus de treinamento (`0/5/10/15`), bônus/penalidade em dados, modificador fixo, parser seguro e limitado de fórmulas livres (`/r XdY+Z`, sem `eval`) e cálculo de crítico.
  - Módulo REST + OpenAPI para iniciar/encerrar/consultar `Play Session`, paginar histórico do feed (filtrando `gm-only`), enviar chat e executar rolagens (livres, de atributo/perícia da ficha e secretas do `Campaign GM`).
  - Gateway WebSocket (`@nestjs/websockets` + `socket.io`) autenticado via cookie/JWT existente (com verificação de revogação), isolando salas por campanha, sub-sala `gm-only` e sub-sala por usuário; bloqueio de tokens de `Spectator Access`; desconexão ao remover membro/revogar sessão; broadcast em tempo real de alterações em `Campaign State` (`PV`, `SAN`, `PE`, condições, efeitos temporários, rituais).
- **Critérios de Aceite & Provas:**
  - Testes unitários puros do motor de dados (RNG determinístico) cobrindo `A >= 1`, `A <= 0`, treinamento, modificadores, fórmulas válidas e rejeição de fórmulas abusivas/malformadas.
  - Testes E2E NestJS + clientes Socket.IO reais no banco `_test` cobrindo ciclo de vida da sessão, 4+ jogadores simultâneos, sigilo estrito de rolagens `gm-only`, bloqueio de não-membro/espectador, desconexão após remoção e broadcast de `Campaign State` clamped.

---

### Etapa 5 — Backend de Encontros, Iniciativa e Quadro de Pistas

- **Feature Slug:** `encounters-and-clue-board-api`
- **Dependências:** Etapa 2 (`structured-monsters`), Etapa 4 (`play-session-and-dice-api`)
- **Objetivo:** Adicionar encontros/combate com instâncias isoladas de monstros, alertas em tempo real de `Campaign Clues` e o `Clue Board` compartilhado com integridade transacional.
- **Entregas (`apps/api`):**
  - Schema e migrações Drizzle para combatentes de encontro (`pc`, `npc`, `monster-instance` com snapshot isolado de PV/defesa/condições/ataques e flag `isHpVisibleToPlayers`), estado de rodada/turno da `Play Session`, e tabela `clue_board_entries` ligada ao `Clue Grant` ativo.
  - Endpoints REST + eventos WebSocket para adicionar/remover combatentes (incluindo múltiplas instâncias `#1`, `#2` do mesmo Monstro sem mutar o template), rolar/ordenar iniciativa, avançar turno/rodada, atualizar HP/condições da instância e rolar ataques direto da ameaça (público ou `gm-only`).
  - Projeção filtrada de encontro para `Campaign Players` (ocultando notas de GM, habilidades não reveladas e HP oculto).
  - Eventos WebSocket direcionados ao entregar/transferir/reclamar `Clue Grant` (sem vazar `GM Clue Label` nem `Clue Custody Event`).
  - Endpoints REST + eventos WebSocket para publicar/remover/listar pistas no `Clue Board`, com remoção em cascata na **mesma transação** sempre que um `Clue Grant` for reclamado, uma `Campaign Clue` for arquivada ou o personagem detentor deixar de ser `active`.
- **Critérios de Aceite & Provas:**
  - Testes E2E NestJS + Socket.IO cobrindo isolamento entre duas instâncias do mesmo Monstro e integridade do template original, ordem de iniciativa e virada de rodada, ataque rolável de ameaça, alerta direcionado de entrega de pista, autorização do `Clue Board` e cascata transacional ao revogar/arquivar pista.

---

### Etapa 6 — Mesa Virtual ao Vivo: Teatro da Mente

- **Feature Slug:** `live-tabletop-workspace`
- **Dependências:** Etapa 1 (`tabloid-design-system`), Etapa 5 (`encounters-and-clue-board-api`)
- **Objetivo:** Construir o fluxo completo de jogar em `/campaigns/[campaignId]/play` no visual *Tabloide Oculto & Dossiê Sensacionalista*, integrando Mestre e Jogadores em tempo real.
- **Entregas (`apps/web`):**
  - Cliente Socket.IO com reconexão automática e ressincronização de estado (feed, encontro, `Campaign State` e `Clue Board`), com indicador de presença dos participantes.
  - Feed dramático de sessão (chat, rolagens com detalhamento de dados mantidos/descartados e crítico, eventos de combate e pistas) com barra de comando (`/r`), painel rápido de rolagem e toggle de **Rolagem Secreta** exclusivo do `Campaign GM`.
  - Painel lateral de ficha com rolagem 1-clique em atributos/perícias/ataques e controles rápidos de `PV`/`SAN`/`PE`/condições (com alerta crítico abaixo de 25%) e acesso a `Campaign Rituals` e `Campaign Inventory`.
  - Rastreador de iniciativa e encontro (turno/rodada destacados, gestão pelo `Campaign GM` para puxar PCs, NPCs e instâncias de Monstros, alterar HP/condições e rolar ataques da ameaça; visão segura para `Campaign Players`).
  - Alerta dramático em tempo real ao receber pista (com leitor de `Text Clue` e `Image Clue` autenticado) e aba/painel do **`Clue Board`** compartilhado com botão de publicar/remover para detentor do `Clue Grant` e `Campaign GM`.
- **Critérios de Aceite & Provas:**
  - Testes Vitest/RTL do workspace de mesa cobrindo conexão/reconexão, envio `/r`, exibição de rolagem com dados descartados, toggle secreto apenas para GM, atualização de recurso, iniciativa/instância de monstro, alerta de pista e publicação/remoção no `Clue Board`.
  - Verificação responsiva (desktop + mobile) e acessibilidade aprovada no Verifier independente e `/the-judge`.

---

### Etapa 7 — Reestilização Global Restante & Fechamento E2E

- **Feature Slug:** `full-restyling-and-e2e`
- **Dependências:** Etapa 6 (`live-tabletop-workspace`)
- **Objetivo:** Levar a identidade *Tabloide Oculto & Dossiê Sensacionalista* a 100% das telas existentes, eliminar rotas redundantes/stub e fechar a suíte Cypress E2E do fluxo completo de jogo.
- **Entregas:**
  - Reestilização completa em `apps/web` de: `/home`, `/campaigns`, `/characters` (lista, `/new`, `/[characterId]`, `/clues/[clueId]`), `/campaigns/[campaignId]/clues` (`clue-workspace` mantendo os `Clue Styles` de pergaminho/jornal nos documentos), `/items`, `/profile`, `/spectate/[token]` e `/not-found`.
  - Revisão e consolidação das rotas `/jogador` e `/mestre` para evitar duplicidade confusa com o Hub da Campanha e a Mesa ao Vivo.
  - Suíte Cypress E2E em `apps/web/cypress/e2e/` validando o fluxo completo (login dev, criação de campanha, criação de ficha e monstro estruturado, abertura da `Play Session`, entrada de jogador, rolagem de dados, encontro/iniciativa, entrega de pista e publicação no `Clue Board`, encerramento da sessão) além da preservação de `public-boundary.cy.ts`.
  - Atualização de `README.md` e `docs/workflows.md` para refletir as funcionalidades entregues.
- **Critérios de Aceite & Provas:**
  - Escadas completas de `apps/api` e `apps/web` verdes (`format:check`, `lint`, `typecheck`, `test`, `build`, `test:e2e`).
  - Auditoria visual e de segurança/licença concluída pelo Verifier independente e `/the-judge`.

---

## Checklist de Progresso

| Etapa | Feature Slug | Status | `tlc-spec-lean` Verifier | `/the-judge` |
| --- | --- | --- | --- | --- |
| 1 | `tabloid-design-system` | Concluída (`30c4ee0`) | PASS | APPROVE |
| 2 | `structured-monsters` | Pendente | — | — |
| 3 | `sheets-and-campaign-hub` | Pendente | — | — |
| 4 | `play-session-and-dice-api` | Pendente | — | — |
| 5 | `encounters-and-clue-board-api` | Pendente | — | — |
| 6 | `live-tabletop-workspace` | Pendente | — | — |
| 7 | `full-restyling-and-e2e` | Pendente | — | — |
