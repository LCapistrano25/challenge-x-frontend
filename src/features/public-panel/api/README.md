# API — public-panel

Painel público: /api/public/projects, /api/public/projects/{project_id}, /api/public/editions e /api/sdgs.

Implementar chamadas usando `http` de `@/shared/lib/http`. Consultar `docs/API-INTEGRATION.md` e o `openapi.yaml` antes de definir tipos ou payloads. Não duplicar cliente HTTP nesta feature.

`GET /api/public/projects/{project_id}` devolve `PublicProjectDetail`: o `PublicProject` mais `objective`,
`problem`, `methodology`, `target_audience`, `location`, `advisor_name` e `reference_url` (`""` em branco).
O e-mail da orientação nunca vem. A listagem, os vencedores e os finalistas usam `PublicProject`. Os
campos opcionais do tipo seguem como proposta.
