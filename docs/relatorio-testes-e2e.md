# Relatório dos cenários ponta a ponta (01/12/2026)

Front `chore/acessibilidade-e-proxy-dev` (igual a `origin/developer`), back `challenge-x-api` em `84e3292`,
banco novo e dedicado `desafiox_e2e`. Interface dirigida com a biblioteca Playwright (o plugin está instalado,
mas as ferramentas dele não apareceram na sessão).

## O que foi simulado (não é o caminho real do usuário)

| Simulação                                                                           | Motivo                                                         |
| ----------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| Aluno e professor entraram por senha via API (`ALLOW_PASSWORD_LOGIN_FOR_ALL_ROLES`) | Sem contas Microsoft de teste                                  |
| `profile_completed=false` injetado no navegador para abrir o cadastro               | `/api/auth/me` não devolve o campo (defeito 4)                 |
| Primeiro critério e campos de entrega criados pela API                              | Sem caminho na tela (defeitos 1 e 2)                           |
| Datas de etapas e prorrogações adiantadas direto no banco                           | Para percorrer o calendário em um dia                          |
| Líder removida direto no banco                                                      | Única forma de obter equipe sem líder (defeito 6)              |
| Duas entregas tentadas pela API                                                     | Para provar que a tela bloqueia o que a API decide (defeito 3) |

## Fluxos que ficaram coerentes entre os perfis

- Cadastro de professor (2) e aluno (8) pela tela; matrícula repetida e período inválido recusados; admin vê todos.
- Admin: ODS, categoria, desafios, etapas, critério, formulário final, avaliadores (senha fraca recusada), publicação.
- Equipes: criação com convites, aceite, recusa, novo convite, pedido de entrada aprovado e recusado, entrada por
  código, saída (com aviso de mínimo), notificações dos dois lados.
- Liderança: pedido do aluno, professor de outro curso não vê, recusa, novo pedido, aprovação, papéis atualizados.
- Projeto cadastrado pela liderança e visto por integrante, professora e vitrine.
- Entrega: validação de tamanho, formato e PDF falso; comprovante; professora recebe o material.
- Notas: 8,5/10 virou 3,4/4,0 e 9/10 + 4/5 virou 5,2/6,0; total 8,6 igual para aluno e admin.
- Desclassificação: motivo visto pelos integrantes, equipe fora da vitrine e do ranking.
- Resultado: cálculo, finalistas, rascunho e envio da banca, pódio, notificação "Projeto premiado", homologação
  persistida após recarregar, encerramento, vencedor no acervo, escrita recusada depois do encerramento.
- Nenhum erro de JavaScript registrado no navegador.

## Defeitos

"Origem" é a minha leitura; onde diz "provável", a causa não foi comprovada.

### Impedem o fluxo

| #   | O que acontece                                                                                                            | Origem                                                                                                                |
| --- | ------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| 1   | Edição nova não sai do lugar: etapa de entrega exige um critério e o critério exige uma etapa de entrega.                 | Back não pré-carrega critérios nem categorias (o contrato diz que sim) e o front exige etapa em `CriteriaRubricsPage` |
| 2   | Não existe tela para definir os campos de entrega da etapa (`submission_fields`). Sem eles o aluno não tem o que enviar.  | Front                                                                                                                 |
| 3   | Prorrogação concedida não chega ao aluno: a tela diz "O prazo de envio terminou", mas a API aceitou o envio (201).        | Back não informa o prazo da equipe em `/deliverables` nem no painel; front depende disso                              |
| 4   | Quem recarrega a página antes de concluir o cadastro perde a obrigação: telas dão 403 e `/cadastro` deixa de ser exigido. | Back: `/api/auth/me` não devolve `profile_completed` (só o login Microsoft devolve)                                   |
| 5   | Conta desativada com sessão aberta recebe 401 e as telas ficam em "Carregando…" até recarregar.                           | Front, provável: `AuthProvider.tsx:23` limpa o cache sem avisar quem observa o usuário                                |
| 6   | Líder desativado continua líder: a equipe fica sem gestão e o integrante recebe `team_has_leader`.                        | Back / regra de negócio                                                                                               |

### Informação errada ou incoerente

| #   | O que acontece                                                                                                                                  | Origem                                                                   |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| 7   | Sem edição publicada (antes de publicar e depois de encerrar), o início de visitante, aluno e professor mostra erro de conexão.                 | Front trata o 404 de `/public/editions/current` como falha               |
| 8   | Depois do encerramento, a equipe premiada vê "Sem equipe, criar minha equipe" e perde notas e projeto.                                          | Back devolve painel vazio; front convida a criar equipe                  |
| 9   | Professor não tem como salvar rascunho: o selo diz "Rascunho", mas recarregar apaga notas e parecer.                                            | Front (`deliveries/lib/evaluation.ts` só envia `FINALIZED`)              |
| 10  | Publicar avaliação com prazo aberto mostra só "Dados inválidos." (a API explica o motivo em `details.stage`).                                   | Front                                                                    |
| 11  | Com nota definitiva, "Meu Projeto" segue "Aguardando avaliação" e "0 de 2 entregas aprovadas".                                                  | Front (`projects/lib/deliverables.ts`); a API não tem status de avaliada |
| 12  | Integrante comum vê "Atualizar entrega" e "Integrantes podem enviar arquivos"; o envio é recusado (403).                                        | Front                                                                    |
| 13  | Painel do professor conta etapas como projetos (2 projetos aparecem como 4) e mantém a equipe desclassificada como "Prazo da equipe em aberto". | Front                                                                    |
| 14  | Cartão "solicitações pendentes" soma qualquer pendência: integrante sem solicitação vê 1.                                                       | Front (`TeamStatusCards.tsx`)                                            |

### Menores

| #   | O que acontece                                                                                   | Origem                                                                                     |
| --- | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------ |
| 15  | Criar equipe pede "ao menos 1" e-mail; a edição exige 2 e o erro não diz quantos.                | Front (`CreateTeamCard.tsx:123`)                                                           |
| 16  | Equipes "Alfa" e "alfa" coexistem na mesma edição (o nome idêntico é recusado). Categorias idem. | Back                                                                                       |
| 17  | Cadastro oferece 10 períodos para curso de 8 (o erro aparece corretamente).                      | `/api/courses` não informa `term_count`                                                    |
| 18  | Rodapé fixo "Semestre 2026.2" na área do professor, com edição 2027/1.                           | Front (`LeadershipApprovalPage.tsx:19`; texto parecido em `MemberObservationsPage.tsx:20`) |
| 19  | "Minha equipe" sem equipe fala em criar, mas só oferece "Encontrar equipe".                      | Front                                                                                      |
| 20  | Avaliador abre o formulário editável em edição encerrada; só ao salvar vem a recusa.             | Front (o contrato diz que o acesso expira; o GET respondeu 200)                            |

## Para decidir

- A homologação foi aceita com um avaliador externo ainda pendente, sem aviso na confirmação. É o esperado?

## Não testado

Login Microsoft real, chamados de suporte, observações e avaliação de integrantes, rubricas, retificação de nota,
transferência de liderança, desativação de professor ou avaliador, nota zero automática, e-mails, layout em celular
e uso simultâneo.

## Correções no front (branch `fix/defeitos-e2e`, sem commit)

| #            | Situação                                                                                                                                      |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------- |
| 1            | Corrigido: o critério pode ser cadastrado sem etapa. Conferido no back real. (O back ainda não pré-carrega critérios, ver defeito 1.)         |
| 2            | Corrigido: cartão "Campos de entrega" na etapa de entrega (tipo, nome, obrigatório, formatos e tamanho). Gravou e reabriu no back real.       |
| 3            | Não é do front: a API do aluno precisa informar o prazo prorrogado.                                                                           |
| 4, 6, 16, 17 | Não são do front (back).                                                                                                                      |
| 5            | Corrigido: sessão encerrada leva ao login. Conferido no back real.                                                                            |
| 7, 8         | Corrigido: "Nenhuma edição aberta no momento", com link para o acervo, em vez de erro e de convite para criar equipe. Conferido no back real. |
| 9            | Corrigido: botão "Salvar rascunho" na avaliação do professor.                                                                                 |
| 10           | Corrigido: mostra o motivo que a API envia (`details.stage`).                                                                                 |
| 11           | Corrigido: etapa com nota definitiva aparece "Avaliada" e conta em "entregas avaliadas".                                                      |
| 12           | Corrigido: só a liderança vê o botão de enviar; o integrante recebe o aviso. Testes antigos que diziam o contrário foram trocados.            |
| 13           | Corrigido: painel conta projetos (não etapas) e deixa de listar como "em aberto" a equipe desclassificada.                                    |
| 14           | Corrigido: "ações pendentes".                                                                                                                 |
| 15           | Corrigido: a dica e a validação usam o mínimo da edição.                                                                                      |
| 18, 19       | Corrigidos.                                                                                                                                   |
| 20           | Não feito: o formulário do avaliador continua abrindo em edição encerrada.                                                                    |

Conferido no navegador contra o back real: 1, 2, 5, 7 e 8. Os demais só têm teste automatizado (a edição de teste já
estava encerrada). Suíte: 472 testes passando, lint, tipos e build sem erro.
