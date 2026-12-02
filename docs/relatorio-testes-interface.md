# Relatório dos testes de interface na homologação (02/12/2026)

Front e back integrados em `https://3-133-196-50.sslip.io`, banco da carga `seed_homologacao` (compartilhado).
Suíte Playwright em `e2e/`: 142 testes, desktop (Chromium) e celular (Pixel 7). Todo passo é feito pela tela;
a API (Swagger) só foi usada para conferir o efeito de um passo.

Resultado da última execução: **113 passaram, 29 falharam, 0 pulados**. 27 falhas são defeitos do produto
listados abaixo (alguns aparecem em desktop e celular). As outras 2 (#11, desktop e celular) eram erro do
teste, já corrigido.

## Como rodar

```powershell
$env:E2E_PASSWORD = '<senha das contas de teste>'
npm run e2e          # setup (login pela tela de 15 contas) + todos os specs
npm run e2e:report   # relatório HTML com trace, vídeo e screenshot de cada falha
```

`E2E_BASE_URL` troca o ambiente. `E2E_USUARIOS_SIMULTANEOS` (padrão 15) e `E2E_LIMITE_LOGIN_MS` (padrão 10000)
ajustam o teste de carga. A sessão expira após 30 min sem uso, por isso o setup roda a cada execução.

## O que a suíte cobre

| Spec                          | Cobre                                                                                                          |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `auth.spec.ts`                | Login dos 4 perfis, senha errada, envio vazio, mostrar senha, logout com confirmação, F5, barreiras por perfil |
| `publico.spec.ts`             | Home, vitrine (busca, filtro, paginação), detalhe, acervo, 404, rolagem horizontal                             |
| `aluno-equipe.spec.ts`        | Líder, integrante, equipe incompleta, desclassificada, liderança pendente, sem equipe, convite vencido         |
| `aluno-entrega.spec.ts`       | Protótipo: URL inválida, arquivo errado e grande, envio com PDF, clique duplo, histórico, notas, prorrogação   |
| `professor-avaliador.spec.ts` | Painel e filtros, nota acima do máximo, rascunho persistido, publicação, professor em dois cursos, avaliador   |
| `admin.spec.ts`               | Edição 2027/1, ODS, edição duplicada, usuários, chamados, equipes, indicadores, resultados                     |
| `concorrencia.spec.ts`        | 15 logins simultâneos, perfis navegando juntos, mesma conta em 2 navegadores, corridas de escrita              |
| `usabilidade.spec.ts`         | axe (WCAG A/AA) em 10 telas, h1 único, teclado no login, tela quando a API cai                                 |

## Defeitos

### Desempenho com várias pessoas ao mesmo tempo

| #   | O que acontece                                                                                                                                                                                                     | Origem                                                                                              |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------- |
| 1   | **15 alunos entrando juntos levam de 15 a 29 s cada** (duas execuções: mediana 20 s e 26 s). Sozinho, o login pela tela leva 4 a 5 s. Pela API: 1,5 s sozinho; com 8 simultâneos, 4 respondem em ~4 s e 4 em ~7 s. | Back. Padrão de ~4 workers presos no hash da senha (CPU). Numa turma entrando junto, a fila cresce. |

### Funcionalidade

| #   | O que acontece                                                                                                                                                                  | Origem                                                                                                           |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| 2   | Aluno com pedido de liderança pendente (daniel.freitas) não vê o pedido em lugar nenhum. A API devolve o pedido `PENDING` em `/api/teams/346/leadership-requests`.              | Front: a tela de equipe do integrante não lê os pedidos de liderança.                                            |
| 3   | Edição 2027/1 mostra só 1 das 3 pendências para publicar ("Encerre a edição publicada…"). Faltam "Cadastre um desafio ativo…" e "As etapas pontuadas devem somar 10,00 pontos." | Front: o status exibe só a primeira mensagem de `publication-readiness`.                                         |
| 4   | Cartão "Equipes" em `/admin/equipes` mostra 100 (e 400 acadêmicos, 100 projetos) com legenda "Todas as edições listadas". A API tem 527 equipes.                                | Front: `AdminTeamsPage.tsx:94` conta `teams.length` (linhas carregadas), não o `count` da API.                   |
| 5   | "Publicar avaliação" do professor publica direto, sem diálogo de confirmação, e a ação é definitiva.                                                                            | Front: só há o texto de aviso; falta confirmar uma ação irreversível.                                            |
| 6   | Aluno com prorrogação na Ideação (caio.ramos) vê "Prazo encerrado em 08/11". A prorrogação até 01/12 existe (`/api/admin/teams/336/deadline-extensions`), mas não aparece.      | Back + front: a API do aluno não devolve a prorrogação; o front não tem como mostrar.                            |
| 7   | A mesma etapa tem números diferentes: Protótipo é "Etapa 3" em Notas e "Etapa 2 de 3" na entrega. O professor vê "etapa 2"/"etapa 3" no lugar do nome.                          | Front: uma tela usa `order` da API (começa em 2, porque a formação é a 1), outra conta só as etapas com entrega. |

### Usabilidade

| #   | O que acontece                                                                                                                                                              | Origem                                                                 |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| 8   | Aluno sem equipe, com formação encerrada, ainda vê o link "Criar minha equipe" na home (a tela de busca já mostra o botão desabilitado).                                    | Front                                                                  |
| 9   | Convite vencido (expirou 09/10) continua com botão "Aceitar convite"; ao clicar a API recusa com 409 `formation_closed`. A tela avisa, mas não deveria oferecer.            | Front                                                                  |
| 10  | Líder de equipe incompleta (2 de 5, mínimo 3) não recebe nenhum aviso de que a equipe está abaixo do mínimo.                                                                | Front                                                                  |
| 11  | ~~Sem botão "Tentar novamente" quando a API do painel cai.~~ **Não era defeito:** o botão existe; o teste procurava o texto errado (corrigido no teste).                    | —                                                                      |
| 12  | Cabeçalho mostra "Edição 2026" em vez de "2026/2": ambíguo quando há duas edições no ano.                                                                                   | Front                                                                  |
| 13  | Avaliador de edições encerradas (felipe.goncalves) não consegue entrar: "O avaliador não está vinculado à edição vigente." O roteiro #277 previa que ele visse o histórico. | Regra do back; confirmar se é o desejado.                              |
| 14  | Projetos públicos com "0 integrantes" na vitrine (ex.: "Sistema de inclusão digital em Palmas", equipe Siriema 192).                                                        | Provável: projeto de equipe desfeita continua público. Não comprovado. |

### Acessibilidade (WCAG AA, medido com axe)

| #   | O que acontece                                                                            | Onde                                                                       |
| --- | ----------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| 15  | Campo de senha anunciado como "Senha Visualizar senha": o botão está dentro do `<label>`. | `/login`, `/admin/login`                                                   |
| 16  | Home do avaliador sem `h1`.                                                               | `/avaliador`                                                               |
| 17  | Contraste insuficiente nos avatares rosa/laranja e no selo verde de status.               | `/academico`, `/academico/equipe`, `/academico/projeto`, `/admin/usuarios` |
| 18  | `<dt>`/`<dd>` fora de `<dl>` nos cartões de métrica.                                      | `/admin`                                                                   |

## Funcionou bem

- Login, logout com confirmação, F5 e barreiras entre perfis (aluno não entra em `/admin`, `/professor`, `/avaliador`).
- Entrega do Protótipo: URL inválida barrada sem chamar a API, arquivo não-PDF e acima de 10 MB recusados,
  envio com PDF gera comprovante e nova versão, **clique duplo cria uma versão só**.
- Duas abas do mesmo líder enviando juntas: versões sem número repetido.
- Rascunho do professor persiste após recarregar; nota acima do máximo é barrada; total recalculado.
- Chamados: encerrar sem resposta é barrado ("Informe a resposta ao encerrar o chamado."); atendimento salvo persiste.
- Perfis diferentes navegando ao mesmo tempo nunca veem dados uns dos outros; sessões não se cruzaram nos 15 logins.
- Mesma conta em dois navegadores: sair em um não derruba o outro.
- Sessão de 30 min renovada a cada requisição.
- Vitrine e acervo funcionam no celular (filtros atrás do botão "Filtros"); nenhuma tela com rolagem horizontal.

## Pontos de atenção sem falha

- **Escrita concorrente sem aviso:** dois admins salvando o mesmo chamado ao mesmo tempo: os dois recebem 200 e o
  último sobrescreve o primeiro sem aviso. O mesmo vale para dois professores no rascunho da mesma avaliação
  (o estado final é coerente, mas um perde o que digitou). Se importar, o back precisa de trava otimista (versão/ETag).

## O que os testes alteraram no banco compartilhado

Para o Leo saber o que recarregar:

- vinicius.nunes (Araguaia 6): novas versões do Protótipo enviadas a cada execução (com `relatorio.pdf`).
- julia.carvalho: avaliações da Ideação **publicadas** nos projetos 380 e 403; rascunhos salvos em outros.
- Chamados de suporte: alguns passaram para "Em atendimento" com resposta "(teste e2e)".
- eduarda.fernandes: tentativa de aceitar convite vencido (recusada pela API, nada mudou).
- Nenhuma edição foi encerrada ou publicada: publicar a 2027/1 exige encerrar a 2026/2 e quebraria o ambiente de todos.

## Limites

- O Protótipo e a avaliação da Ideação fecham em D+10 da carga (08/12/2026); depois disso os specs de entrega e
  avaliação são pulados com aviso.
- A avaliação publicada não volta atrás: cada execução consome uma entrega pendente da julia.carvalho.
- Upload foi testado com um PDF mínimo gerado pelo teste; download do arquivo não foi conferido.
