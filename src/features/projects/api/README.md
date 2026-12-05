# API — projects

Projetos e entregas: /api/teams/{team_id}/project, /api/projects/{project_id}/deliverables e /api/projects/{project_id}/scores.

Implementar chamadas usando `http` de `@/shared/lib/http`. Consultar `docs/API-INTEGRATION.md` e o `openapi.yaml` antes de definir tipos ou payloads. Não duplicar cliente HTTP nesta feature.

## Cadastro do projeto (task #12 [FRONTEND]) — `project.api.ts`

Tela: Figma › 03 - Acadêmico › "Projeto — cadastro" (551:12196), rota `/academico/projeto/novo`.
Só o líder (`StudentDashboard.is_leader`) vê o formulário; os demais veem "Acesso restrito". O
desafio e o eixo seguem o prazo da etapa `FORMATION` (ou o prazo extra da equipe); depois dele, só os
textos são salvos (`PUT …/project/details`) até `Project.details_editable_until`. Ao concluir, a equipe
vai para `/academico/projeto`.

| Tela                                | Chamada                                          | Situação no openapi       |
| ----------------------------------- | ------------------------------------------------ | ------------------------- |
| Equipe, papel e prazo               | `GET /api/me/dashboard`                          | proposta (P-23)           |
| Projeto já cadastrado? (404 = não)  | `GET /api/teams/{team_id}/project`               | confirmada                |
| Eixo temático e ODS                 | `GET /api/teams/{team_id}/project/options`       | confirmada                |
| Cadastrar projeto                   | `PUT /api/teams/{team_id}/project`               | proposta (P-25)           |
| Salvar rascunho / carregar rascunho | `PUT` / `GET /api/teams/{team_id}/project/draft` | **proposta — não existe** |

### Mapeamento Figma → contrato

| Campo no Figma                            | Campo enviado        | Situação                                                                                                                        |
| ----------------------------------------- | -------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Título do projeto * (até 100)             | `title`              | contrato aceita 200; Figma limita a 100                                                                                         |
| Eixo temático *                           | `category_id`        | categorias ativas da edição                                                                                                     |
| Objetivo de Desenvolvimento Sustentável * | `challenge_id`       | a ODS vem do desafio (RF29); a opção mostra "ODS n · título (Curso)" e, se dois desafios têm a mesma ODS, o começo da descrição |
| Resumo da proposta * (até 1.000)          | `summary`            | confirmado (sem limite no contrato)                                                                                             |
| Objetivo geral *                          | `objective`          | confirmado (opcional no contrato)                                                                                               |
| Problema identificado *                   | `problem`            | confirmado (opcional, até 1.000)                                                                                                |
| Metodologia e plano de desenvolvimento *  | `methodology`        | confirmado (opcional, até 1.000)                                                                                                |
| Público beneficiado *                     | `target_audience`    | confirmado (opcional, até 200)                                                                                                  |
| Local de aplicação *                      | `location`           | confirmado (opcional, até 200)                                                                                                  |
| Docente orientadora (opcional)            | `advisor_name`       | confirmado (opcional, até 150)                                                                                                  |
| E-mail da orientadora                     | `advisor_email`      | confirmado (opcional, e-mail válido; não é público)                                                                             |
| Link de referência (opcional)             | `reference_url`      | confirmado (opcional, até 1.000, `http`/`https`)                                                                                |
| Declaração de aceite                      | `accept_declaration` | confirmado (#418): obrigatório enquanto `declaration_accepted_at` for nulo; depois a caixa some                                 |

Os sete campos descritivos vão em `PUT …/project/details` e voltam em `Project` (`""` em branco);
campo omitido no envio apaga o salvo.

### Propostas para o back-end (pendentes de aprovação)

1. **Rascunho** — `PUT /api/teams/{team_id}/project/draft` (somente o LEADER, durante a formação) guarda o preenchimento sem validar obrigatórios e devolve `saved_at`; `GET` devolve o rascunho ou 404. Ao cadastrar (`PUT …/project`), o rascunho é descartado. Atende ao critério "o rascunho não conclui a inscrição". Alternativa: a P-25 resolvida (título/resumo em branco até o RF30) permitiria gravar o rascunho no próprio `project` com um campo `registered_at`.
2. **Limites** — confirmar 100 caracteres para `title` e 1.000 para `summary` (fixados no Figma). O front também limita `objective` a 1.000 caracteres (a API não limita).
3. **`GET /api/teams/{team_id}/project` antes do cadastro** — confirmar que responde 404 enquanto não houver projeto (o front trata 404 como "ainda não cadastrado").

### Erros tratados

`formation_closed` (409, trava desafio e eixo), `project_editing_closed` e `team_disqualified` (409,
bloqueiam o formulário sem apagar o texto), `project_title_taken` (409, no campo título), `challenge_not_eligible` (400, no campo ODS), `category_not_available` (400, no campo eixo), `validation_error` (400, `error.details` abaixo de cada
campo) e 403. Mensagens em `describeProjectError` (`lib/project-registration.ts`).

## Histórico de alterações — `fetchProjectRevisions`

`GET /api/projects/{project_id}/revisions` (confirmada): usado por `ProjectHistory` na tela do projeto,
na avaliação do professor e no detalhe da equipe no admin.

## Projeto da equipe (task #13)

Tela: Figma › 03 - Acadêmico › "Projeto da equipe", rota `/academico/projeto`. Qualquer integrante vê o
projeto e as etapas; só o líder vê "Editar projeto" (`/academico/projeto/novo?editar=1`). Sem projeto
cadastrado, o líder vai para o cadastro e os demais veem um aviso.

| Tela                                 | Chamada                                       | Situação no openapi          |
| ------------------------------------ | --------------------------------------------- | ---------------------------- |
| Equipe, papel e cronograma da edição | `GET /api/me/dashboard`                       | proposta (P-23)              |
| Resumo do projeto e informações      | `GET /api/teams/{team_id}/project`            | confirmada                   |
| Etapas, status, versões e parecer    | `GET /api/projects/{project_id}/deliverables` | proposta                     |
| Editar projeto (somente líder)       | `PUT /api/teams/{team_id}/project`            | proposta (P-25) — ver item 4 |

### Como o front deriva o status da etapa (`getStageView`, `lib/deliverables.ts`)

| Figma                | Regra                                                                       |
| -------------------- | --------------------------------------------------------------------------- |
| Em breve             | `stage.phase_status = UPCOMING` — bloqueada, mostra a data de abertura      |
| Em andamento         | etapa aberta sem versão enviada                                             |
| Aguardando avaliação | última versão enviada sem parecer sobre ela (enviar ≠ aprovar)              |
| Aprovada             | `review.status = APPROVED` com `review.version_id` = última versão          |
| Ajustes solicitados  | `review.status = CHANGES_REQUESTED` com `review.version_id` = última versão |
| Não entregue         | prazo encerrado sem versão                                                  |

Métricas do cabeçalho (entregas aprovadas, ajustes, prazo) são calculadas no front a partir da mesma lista.

### Propostas para o back-end (pendentes de aprovação)

1. **`StageDeliverable.description` e `guidance`** — texto da etapa e orientações exibidos na lista e em "Ver detalhes".
2. **`StageDeliverable.review`** — parecer da orientação: `{ status: APPROVED | CHANGES_REQUESTED, version_id, comment, resubmission_deadline, reviewed_at }`. Alimenta o aviso "Atenção ao reenvio" e o prazo de reenvio.
3. **`Project.updated_by`** — `{ user_id, name }` de quem fez a última alteração (linha "Atualizado por" no Figma).
4. **Edição após a formação** — hoje o `PUT …/project` só vale durante a `FORMATION`. A task pede que o líder edite os dados do cadastro; confirmar se a edição continua permitida depois e com quais campos.
