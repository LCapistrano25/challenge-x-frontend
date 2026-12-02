# Plano de correção dos defeitos de interface (02/12/2026)

Origem: [relatorio-testes-interface.md](relatorio-testes-interface.md). Cada correção termina quando o teste e2e
indicado passa contra a homologação, além de `npm run typecheck`, `npm run lint` e `npm test` verdes.

## O que mudou depois de olhar o código

- **#2 (pedido de liderança invisível) não é defeito do front.** O contrato (RF28) só permite pedir liderança de
  equipe **sem líder**, e o front só busca pedidos quando a equipe está sem líder
  (`MyTeamPage.tsx:188`). A carga criou um pedido pendente para uma equipe que tem líder. Vai para o back:
  corrigir a carga e confirmar que a API recusa esse pedido. O teste e2e muda para usar uma equipe sem líder.
- **#4 é maior do que parecia.** `AdminTeamsPage.tsx:41` busca `page_size: 100` e filtra/pagina no navegador.
  Das 527 equipes (todas as edições), só as 100 primeiras aparecem; busca e filtro não alcançam o resto.
  A API já aceita `edition_id`, `status`, `search`, `page` e `page_size`.
- **#11 (sem "Tentar novamente")**: `SectionState` da home já tem o botão (`AcademicHomePage.tsx:83`). Falta
  descobrir qual bloco mostrou o erro sem botão quando `/api/me/dashboard` falha; o primeiro passo é reproduzir.

## PR 1 — Administração

| #   | Correção                                                                                                                                                                                                                                                                                             | Onde                                                     | Teste que passa a verde                                         |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- | --------------------------------------------------------------- |
| 4   | Paginação, busca e filtro no servidor: passar `edition_id` (edição selecionada), `status`, `search` e `page` para `useAdminTeams`; os cartões usam `count` da resposta. "Acadêmicos" e "Projetos" saem dos cartões ou viram números da página, com legenda honesta (a API não devolve esses totais). | `AdminTeamsPage.tsx`, `useAdminTeams.ts`                 | `admin.spec` › indicadores de equipes; equipes › busca e filtro |
| 3   | Listar **todas** as pendências de `publication-readiness`, não só `published_edition`. Reaproveitar `useEditionReadiness` / `lib/readiness.ts`, que já leem o objeto inteiro.                                                                                                                        | `EditionSettingsSection.tsx:39,204`, `useEditions.ts:28` | `admin.spec` › lista TODAS as pendências                        |
| 18  | Cartões de métrica: `<dt>`/`<dd>` dentro de `<dl>` (ou trocar por `<p>`).                                                                                                                                                                                                                            | componente `Metric` usado em `AdminDashboardPage.tsx`    | `usabilidade.spec` › /admin (a11y)                              |

## PR 2 — Área do aluno

| #   | Correção                                                                                                                                         | Onde                       | Teste                                                          |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------- | -------------------------------------------------------------- |
| 7   | Uma numeração só para etapas com entrega: Ideação 1, Protótipo 2, Pitch 3 (a de `stagePosition`). Notas deixa de mostrar `stage.order`.          | `StudentScoresPage.tsx:62` | `aluno-entrega.spec` › mesmo número em todas as telas          |
| 8   | Com a formação encerrada, "Criar minha equipe" e "Encontrar equipes" viram texto explicando o prazo (o cartão "Prazo: Encerrado" já tem o dado). | `NoTeamHome.tsx:72`        | `aluno-equipe.spec` › sem ações impossíveis                    |
| 9   | Convite com formação encerrada: esconder "Aceitar"/"Recusar" e mostrar "Convite expirado em DD/MM".                                              | `NoTeamHome.tsx:139-157`   | `aluno-equipe.spec` › convite vencido (ajustar: botão ausente) |
| 10  | Aviso na equipe quando `members < min_members` (o dashboard já traz `min_members` e `incomplete_requirements`).                                  | `MyTeamPage.tsx`           | `aluno-equipe.spec` › abaixo do mínimo                         |
| 11  | Reproduzir a falha de `/api/me/dashboard`, achar o bloco sem botão e colocá-lo dentro de `SectionState`.                                         | `AcademicHomePage.tsx`     | `usabilidade.spec` › API cai                                   |
| 12  | Cabeçalho com `editionLabel(edition)` ("2026/2") em vez de `edition.year`.                                                                       | `AppLayout.tsx:63`         | `aluno-equipe.spec` › edição completa                          |

## PR 3 — Professor e avaliador

| #   | Correção                                                                                               | Onde                                                | Teste                                                  |
| --- | ------------------------------------------------------------------------------------------------------ | --------------------------------------------------- | ------------------------------------------------------ |
| 5   | "Publicar avaliação" abre o mesmo diálogo de confirmação já usado no logout e na publicação de edição. | `DeliveryEvaluationPage.tsx:232`                    | `professor-avaliador.spec` › publicar pede confirmação |
| 7   | Rótulo do link: nome da etapa no lugar de "etapa {order}".                                             | `DeliveriesTable.tsx:43,70`                         | `professor-avaliador.spec` › nome da etapa             |
| 16  | `h1` na home do avaliador (o "Desafio X" do topo ou o título da página).                               | layout/página do avaliador (`FinalistProjectsPage`) | `auth.spec` › avaliador; `usabilidade.spec` › h1 único |

## PR 4 — Acessibilidade global

| #   | Correção                                                                                                         | Onde                                                         | Teste                                 |
| --- | ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ | ------------------------------------- |
| 15  | Tirar o botão "Visualizar senha" de dentro do `<label>` (label só envolve o texto e o input, ou usar `htmlFor`). | `LoginPage.tsx:214-235`                                      | `auth.spec` › nome acessível "Senha"  |
| 17  | Escurecer o texto/fundo dos avatares rosa e laranja e do selo verde até contraste 4,5:1.                         | CSS dos avatares (`_pink`, `_orange`) e do `Badge` `success` | `usabilidade.spec` › a11y nas 4 telas |

## Para o back (abrir issues em `challenge-x-api`)

| #   | Pedido                                                                                                                                       |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Login lento com uso simultâneo (15 logins: 15–29 s). Medir workers do gunicorn e custo do hash de senha; meta: 15 logins juntos em até 10 s. |
| 2   | Carga cria pedido de liderança para equipe com líder; confirmar que a API recusa (RF28 é só para equipe sem líder).                          |
| 6   | API do aluno (`/api/projects/{id}/deliverables`) não devolve prorrogação da equipe; o front precisa de `extended_until` por etapa.           |
| 13  | Avaliador só de edições encerradas não consegue entrar; confirmar se é a regra desejada (roteiro #277 esperava o histórico).                 |
| 14  | Projetos com "0 integrantes" na vitrine pública: confirmar se equipe desfeita deveria tirar o projeto da vitrine.                            |
| —   | Escrita concorrente sem aviso (chamados, rascunho de avaliação): avaliar trava otimista. Não bloqueia.                                       |

## Ordem e verificação

1. PR 1, PR 2, PR 3 e PR 4 não mexem nos mesmos arquivos e podem andar em paralelo.
2. Em cada PR: testes unitários (vitest/RTL) para a regra nova (#3, #4, #7, #8, #9, #10, #12), ajuste do e2e
   quando a expectativa muda (#2, #9), e `npm run e2e` com `E2E_BASE_URL` apontando para o front do PR (o dev server precisa
   fazer proxy de `/api` para a homologação).
3. Depois do merge e do deploy na homologação, rodar a suíte inteira: os testes que hoje falham por defeito do front
   devem passar; os que dependem do back (#1, #6, #13) continuam vermelhos até as issues fecharem.
