# API — deliveries

Entregas: /api/projects/{project_id}/stages/{stage_id}/versions (proposto; confirmar pendências antes da integração).

Implementar chamadas usando `http` de `@/shared/lib/http`. Consultar `docs/API-INTEGRATION.md` e o `openapi.yaml` antes de definir tipos ou payloads. Não duplicar cliente HTTP nesta feature.

## Enviar entrega e confirmação (task #13)

Telas: Figma › 03 - Acadêmico › "Enviar entrega" e "Entrega da etapa realizada!".
Rotas: `/academico/projeto/entrega?etapa={stage_id}` e `/academico/projeto/entrega/confirmacao?etapa={stage_id}&versao={version_id}`.

| Tela                         | Chamada                                                      | Situação no openapi   |
| ---------------------------- | ------------------------------------------------------------ | --------------------- |
| Campos, prazo e versões      | `GET /api/projects/{project_id}/deliverables`                | proposta              |
| Enviar entrega / nova versão | `POST /api/projects/{project_id}/stages/{stage_id}/versions` | proposta (P-23, P-43) |
| Confirmação e comprovante    | resposta do `POST` + cache de `…/deliverables`               | —                     |

### Corpo enviado (P-43)

`multipart/form-data` com `items` (JSON `[{field_id, file_index}]` para FILE e `[{field_id, link}]` para LINK),
`files` (na ordem de `file_index`) e `notes`. O formulário é montado a partir de `fields`
(`accepted_formats`, `max_size_mb`, `required`). O cliente envia o cabeçalho `Content-Type: multipart/form-data`
explicitamente para o axios não serializar o `FormData` como JSON.

### Validações no front (`lib/submission.ts`)

- Formato pelo `accepted_formats` do campo (ex.: "Formato não aceito. Envie um arquivo PDF ou ZIP.").
- Tamanho pelo `max_size_mb` (ex.: "O arquivo tem 24,3 MB. O limite é 20 MB.").
- Link precisa começar com `https://` e ser uma URL válida.
- Etapa em breve, aprovada ou com prazo encerrado não abre o formulário.

### Regras

- Enviar não aprova: a versão nova fica "Aguardando avaliação" até o parecer.
- Cada envio cria uma versão nova; o histórico anterior é mantido.

### Divergências e propostas

1. **Quem envia** — o contrato diz "somente o LEADER ativo"; a task #13 diz que qualquer integrante envia arquivos (só o líder edita o cadastro). O front e o mock seguem a task; o back-end precisa alterar a autorização.
2. **409 `stage_not_open`** — novo código para envio em etapa que ainda não abriu (hoje só existe `stage_deadline_closed`).

### Erros tratados

`stage_deadline_closed` e `stage_not_open` (409), `team_disqualified` e `team_incomplete` (409), 400 de validação
(mensagem no campo) e 403. Mensagens em `describeDeliveryError`.

### Mock (MSW)

| Login                            | Senha    | Papel                                 |
| -------------------------------- | -------- | ------------------------------------- |
| `lider.projeto@exemplo.com`      | `123456` | líder da equipe "Conexão Verde" (Ana) |
| `integrante.projeto@exemplo.com` | `123456` | integrante da mesma equipe (João)     |

Etapas do mock: Pesquisa (aprovada), Proposta (ajustes solicitados), Protótipo (aberta, PDF/ZIP até 20 MB + link)
e Apresentação final (em breve).

## Painel do professor (tela inicial)

`GET /api/teacher/projects` (RF37, confirmado), só `TEACHER`: uma linha `TeacherProjectRow` por projeto
e etapa pontuada (`project`, `team`, `challenge_course`, `stage`, `deliverable_status`,
`evaluation_count`, `min_evaluations`, `my_evaluation_status`). O front pede `page_size=100` (máximo do
contrato) e só a primeira página.

A situação exibida é derivada no front (`lib/delivery-view.ts`): `FINALIZED` = Avaliado; entrega
`SUBMITTED` sem avaliação finalizada = Pendente de Avaliação; `NOT_SUBMITTED` e `NOT_DELIVERED` não
têm ação (o PUT exige entrega válida). Pendentes vêm primeiro; totais, progresso, cursos e filtros
saem das linhas. O contrato não traz semestre, prazo das avaliações nem data de envio, então a tela
não os mostra.

### Avaliação da etapa (professor)

Rota da tela: `/professor/projetos/:projectId/etapas/:stageId`.

- `GET /api/projects/{project_id}/stages/{stage_id}/evaluation` (confirmado): `EvaluationForm` com
  `project`, `stage` (`max_score`), `criteria[]` (`stage_criterion_id`, `criterion`, `max_score`) e a
  `evaluation` do professor (ou `null`). Um rascunho (`DRAFT`) volta preenchido e editável.
- `PUT …/evaluation` (proposto, P-19/P-21/P-33): o front envia `EvaluationWrite` com
  `status: FINALIZED`, `comment` e um item por critério (`points` em decimal, ex.: `"1.5"`). Devolve
  `Evaluation`; finalizada é imutável. Erros `400` (`validation_error`, `points_out_of_range`),
  `403 teacher_not_in_course` e `409 edition_closed` mostram a mensagem da API.
- Material enviado: `GET /api/projects/{project_id}/deliverables` (TEACHER com vínculo ao curso),
  versão oficial da etapa ou a mais recente; arquivos baixados por `file_url` com a sessão.

O formulário não tem a equipe nem o prazo de avaliação; o prazo mostrado é o da etapa (`ends_at`).
O front calcula o total digitado só para exibir; o valor oficial é o `total` devolvido.
