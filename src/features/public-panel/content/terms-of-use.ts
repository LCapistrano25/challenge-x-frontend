import type { LegalDocument } from '../types';

/** Texto oficial do dono (DX-TERM-001), sem a tabela "Registro de aprovação". */
export const TERMS_OF_USE: LegalDocument = {
  title: 'Termos de Uso',
  subtitle: 'Plataforma Desafio X — Centro Universitário Católica do Tocantins (UniCatólica)',
  meta: 'DX-TERM-001 | Versão 1.0 | Submetida à aprovação da Reitoria em dezembro de 2026',
  sections: [
    {
      title: 'Identificação',
      blocks: [
        {
          table: {
            head: ['Campo', 'Informação'],
            rows: [
              [
                'Responsável pela Plataforma',
                'União Brasileira de Educação Católica (UBEC), CNPJ 00.331.801/0001-30, por meio do estabelecimento Centro Universitário Católica do Tocantins (UniCatólica), CNPJ 00.331.801/0002-10.',
              ],
              ['Endereço', 'Avenida Teotônio Segurado, Quadra 1.402 Sul, Conjunto 01, Palmas/TO.'],
              ['Contato institucional', '(63) 3221-2100 — https://to.catolica.edu.br'],
              [
                'Privacidade e dados pessoais',
                'Encarregada pelo Tratamento de Dados Pessoais da UBEC: Polliana Cristina Oliveira. Canal do titular: formulário oficial indicado na seção 25.',
              ],
              ['Versão', '1.0 — vigência a partir da data indicada no registro de aprovação.'],
            ],
          },
        },
      ],
    },
    {
      title: '1. Definições',
      blocks: [
        'Para fins destes Termos de Uso, considera-se:',
        {
          table: {
            head: ['Termo', 'Significado'],
            rows: [
              [
                'Plataforma',
                'Sistema web Desafio X, que reúne o portal público e as áreas autenticadas de Acadêmicos, Professores, Avaliadores Externos e Administradores.',
              ],
              [
                'Instituição',
                'A UBEC, por meio da UniCatólica, responsável pela Plataforma e pelo Projeto Desafio X.',
              ],
              ['Regulamento', 'Regulamento do Projeto Desafio X vigente para a edição.'],
              [
                'Edital da edição',
                'Ato que define datas, desafios, categorias, critérios e demais regras específicas de cada edição.',
              ],
              ['Edição', 'Ciclo do Projeto Desafio X identificado por ano e semestre.'],
              ['Equipe', 'Grupo de acadêmicos inscrito em uma edição, com um Líder.'],
              [
                'Entrega',
                'Arquivo ou informação enviada pela equipe para cumprir uma etapa do cronograma.',
              ],
              [
                'Painel Público',
                'Área de acesso livre, sem login, com edital, cronograma, vitrine de projetos e acervo de edições encerradas.',
              ],
            ],
          },
        },
      ],
    },
    {
      title: '2. Objeto e documentos aplicáveis',
      blocks: [
        'Estes Termos regulam o acesso e o uso da Plataforma, destinada ao cadastro de usuários, à formação de equipes, ao cadastro de projetos, ao envio de entregas, ao registro de avaliações, à administração das edições e à divulgação de informações públicas do Projeto Desafio X.',
        'O uso da Plataforma observa, em conjunto: (i) estes Termos; (ii) a Política de Privacidade da Plataforma; (iii) o Regulamento; (iv) o Edital da edição; e (v) o Regimento e as normas acadêmicas da UniCatólica.',
        'Em matéria acadêmica — elegibilidade, composição de equipes, cronograma, avaliação, desclassificação, premiação e certificação — prevalecem o Regulamento e o Edital da edição. Estes Termos regulam o uso da Plataforma e não criam, alteram nem suprimem direitos e deveres acadêmicos previstos naqueles documentos.',
        'Nas edições em que o Edital designar a Plataforma como canal oficial, a inscrição das equipes, o cadastro dos projetos e o envio das entregas serão realizados exclusivamente pela Plataforma, substituindo os formulários e ambientes indicados em versões anteriores do Regulamento.',
      ],
    },
    {
      title: '3. Aceitação',
      blocks: [
        'No primeiro acesso autenticado, e sempre que houver nova versão com alterações relevantes, o usuário deverá ler e aceitar estes Termos para utilizar as funcionalidades que exigem login. A Plataforma registra a versão aceita, o identificador da conta, a data e a hora do aceite.',
        'O aceite destes Termos não equivale a consentimento para o tratamento de dados pessoais, a autorização para o uso de imagem ou voz ou a cessão de direitos autorais. Essas matérias são tratadas na Política de Privacidade, na seção 16 destes Termos e em autorizações específicas, quando exigidas.',
        'O acesso ao Painel Público não exige cadastro nem aceite.',
      ],
    },
    {
      title: '4. Perfis de acesso',
      blocks: [
        {
          table: {
            head: ['Perfil', 'Acesso e atribuições'],
            rows: [
              [
                'Público',
                'Consulta livre, somente leitura, ao edital, ao cronograma, à vitrine da edição vigente e ao acervo de edições encerradas.',
              ],
              [
                'Acadêmico',
                'Acesso à própria conta, equipe e projeto: criação e participação em equipes, convites, solicitações, cadastro do projeto, entregas e consulta às próprias notas e feedbacks.',
              ],
              [
                'Professor',
                'Acompanhamento e avaliação dos projetos dos cursos com os quais possui vínculo ativo; consulta às observações sobre integrantes desses projetos; aprovação de assunção de liderança em caso de abandono.',
              ],
              [
                'Avaliador Externo',
                'Acesso, após cadastro pelo Administrador, somente aos projetos finalistas da edição à qual estiver vinculado, para a avaliação da etapa final.',
              ],
              [
                'Administrador',
                'Gestão de edições, cursos, desafios, etapas, critérios, usuários, equipes, projetos e avaliações, com registro das ações em trilha de auditoria.',
              ],
            ],
          },
        },
        'Não há perfil próprio de Coordenador de Curso. Coordenadores atuam na Plataforma com o perfil de Administrador ou de Professor, conforme as permissões que lhes forem atribuídas.',
      ],
    },
    {
      title: '5. Cadastro, autenticação e conta',
      blocks: [
        {
          list: [
            'Acadêmicos e Professores acessam a Plataforma com a conta institucional Microsoft, vinculada aos domínios de e-mail autorizados pela Instituição.',
            'Os Avaliadores Externos só podem acessar a Plataforma após o cadastro prévio pelo Administrador e o vínculo à edição correspondente. Eles se comprometem a manter sigilo sobre os projetos a que tiverem acesso.',
            'O usuário deve manter seus dados corretos e atualizados. Divergências devem ser comunicadas pela funcionalidade de solicitação de correção cadastral da Plataforma.',
            'As credenciais são pessoais e intransferíveis. Suspeita de uso indevido deve ser comunicada imediatamente pelos canais da seção 25.',
            'O usuário responde pelas ações realizadas com sua conta, salvo quando demonstrar que decorreram de acesso indevido que não lhe possa ser atribuído.',
          ],
        },
      ],
    },
    {
      title: '6. Formação e composição das equipes',
      blocks: [
        'A composição das equipes segue o Regulamento e os limites configurados para a edição. De acordo com o Regulamento vigente, cada equipe deve ser composta por, no mínimo, 3 (três) e, no máximo, 5 (cinco) estudantes (art. 11).',
        {
          list: [
            'Cada acadêmico participa de uma única equipe por edição.',
            'As equipes podem reunir estudantes de um ou mais cursos.',
            'Cada equipe tem um único Líder.',
            'Os convites e as solicitações de entrada devem ser respondidos pelo destinatário dentro do prazo de formação. As pendências que não forem respondidas até o fim desse prazo serão canceladas automaticamente.',
            'Encerrado o prazo de formação, a composição da equipe fica bloqueada, salvo nas hipóteses do Regulamento e mediante registro na Plataforma.',
            'Equipes que não atingirem o número mínimo de integrantes ao término do prazo de formação ficam sujeitas às consequências previstas no Regulamento e no Edital da edição.',
          ],
        },
      ],
    },
    {
      title: '7. Atribuições do Líder',
      blocks: [
        'Conforme o art. 12 do Regulamento, compete ao Líder:',
        {
          list: [
            'realizar a inscrição da equipe e do projeto pelo canal oficial da edição;',
            'enviar as entregas de todas as etapas dentro dos prazos do cronograma;',
            'atuar como canal oficial de comunicação entre a equipe, os professores orientadores e a coordenação do curso;',
            'garantir que todos os integrantes conheçam o Regulamento e estes Termos.',
          ],
        },
        'A liderança não afasta a responsabilidade de cada integrante pelo conteúdo que produz, pelos materiais que fornece à equipe e pelo cumprimento das regras aplicáveis.',
      ],
    },
    {
      title: '8. Exclusão, saída e transferência de liderança',
      blocks: [
        'A equipe pode solicitar a exclusão de um integrante, respeitados os limites mínimo e máximo de integrantes. A exclusão somente será efetivada mediante a concordância expressa do integrante a ser excluído, registrada na Plataforma (art. 11, IV, do Regulamento).',
        'O integrante pode sair voluntariamente da equipe pela Plataforma. Se a saída reduzir a equipe a menos de 3 (três) integrantes, a equipe poderá ser desclassificada (art. 18 do Regulamento). A Plataforma exibe esse aviso antes de confirmar a saída.',
        'O Líder pode transferir a liderança a outro integrante, que deverá aceitá-la. Em caso de abandono do Líder, outro integrante pode solicitar a liderança, que será assumida após a aprovação de um Professor vinculado ao curso.',
      ],
    },
    {
      title: '9. Projetos, desafios, ODS e categorias',
      blocks: [
        'A equipe seleciona um desafio entre aqueles disponíveis para os cursos de seus integrantes, bem como o ODS correspondente e a categoria do projeto: (A) Protótipos e Artefatos; ou (B) Processos, Protocolos, Metodologias e Ferramentas (art. 2º do Regulamento). O projeto final deve resultar em algo tangível ou prático, e não apenas em um artigo (art. 3º).',
        'A equipe responde pela veracidade das informações cadastradas, pela originalidade do trabalho e pela titularidade ou autorização de uso dos materiais enviados. A Plataforma valida campos obrigatórios, elegibilidade, vínculo à edição e duplicidade de títulos.',
        'Nos projetos que envolvam dados de pessoas da comunidade — como entrevistas, questionários, registros de saúde ou imagens —, devem ser enviados à Plataforma apenas dados anonimizados ou agregados, salvo autorização expressa dos participantes. Pesquisas com seres humanos observam as normas de ética em pesquisa aplicáveis e, quando exigido, a aprovação prévia do Comitê de Ética em Pesquisa.',
      ],
    },
    {
      title: '10. Entregas, etapas e prazos',
      blocks: [
        {
          list: [
            'As entregas devem ser realizadas pelo Líder, por meio da Plataforma, dentro do prazo oficial de cada etapa, considerando-se o horário de Brasília registrado pelo servidor da Plataforma.',
            'Os arquivos devem respeitar os formatos, tamanhos e demais exigências divulgados para a etapa.',
            'Cada entrega confirmada gera um comprovante com a data e a hora do envio. A equipe deve conferi-lo logo após a submissão.',
            'A ausência de entrega dentro do prazo resulta na atribuição automática de nota zero à etapa, ressalvada eventual decisão da coordenação, nos termos da seção 12.',
            'Encerrado o prazo da etapa ou da edição, a Plataforma bloqueia novas entregas e alterações.',
          ],
        },
        'Falhas técnicas que impeçam a entrega devem ser comunicadas antes do fim do prazo, pelo canal de suporte, com a descrição do problema e, se possível, registros de tela com data e hora. A prorrogação ou reabertura de prazo depende de decisão da coordenação do Projeto Desafio X, registrada na Plataforma; a ocorrência de falha não prorroga prazos automaticamente.',
      ],
    },
    {
      title: '11. Avaliação, resultados, premiação e certificação',
      blocks: [
        'Os projetos são avaliados por rubrica, conforme os critérios, escalas, etapas e pesos aprovados para a edição (art. 22 do Regulamento). A nota da etapa é consolidada após o recebimento do número mínimo de avaliações; até esse momento, permanece como pendente.',
        'A pontuação do Projeto Desafio X nas disciplinas do semestre segue os arts. 20 e 21 do Regulamento e é lançada pela Instituição nos sistemas acadêmicos oficiais. A Plataforma registra a avaliação dos projetos, mas não calcula nem lança notas de disciplinas.',
        'A avaliação externa da etapa final destina-se à premiação e não compõe a nota acadêmica. São premiados os três primeiros lugares de cada categoria (art. 26), com desempate pelos critérios do art. 24.',
        'Os certificados de participação seguem os arts. 27 e 28 do Regulamento e são emitidos pelos canais institucionais indicados no Edital da edição.',
        'Notas, rubricas, feedbacks e observações são informações restritas, acessíveis apenas aos perfis autorizados.',
      ],
    },
    {
      title: '12. Revisão de decisões',
      blocks: [
        'O participante pode solicitar à coordenação do Projeto Desafio X a revisão de nota, desclassificação, bloqueio de acesso ou efeito produzido automaticamente pela Plataforma — como a atribuição de nota zero por ausência de entrega ou o encerramento automático de prazo —, no prazo previsto no Edital da edição ou, na ausência de previsão, nas normas acadêmicas da UniCatólica. A decisão sobre o pedido deve ser fundamentada e registrada na Plataforma.',
      ],
    },
    {
      title: '13. Desclassificação e integridade acadêmica',
      blocks: [
        'As equipes serão desclassificadas nas hipóteses previstas nos arts. 16 a 19 do Regulamento, entre as quais se incluem o plágio comprovado, a conduta inadequada, desrespeitosa ou antiética, a redução da equipe a menos de três integrantes e a apresentação de projeto não alinhado a um dos ODS do Edital.',
        'A decisão compete à equipe gestora do Projeto Desafio X (art. 19, parágrafo único). A Plataforma registra a decisão e comunica a equipe, mas não cria hipóteses de desclassificação além das previstas no Regulamento.',
      ],
    },
    {
      title: '14. Observações sobre integrantes',
      blocks: [
        'Os acadêmicos podem registrar observações sobre a participação de colegas da própria equipe. As observações devem ser objetivas, verdadeiras e respeitosas e destinam-se a apoiar o acompanhamento docente e as decisões sobre abandono e liderança.',
        'As observações não são públicas nem são exibidas aos demais integrantes ou aos Avaliadores Externos. Seu acesso é restrito aos Professores vinculados ao curso e à administração. Seu uso para ofender, perseguir ou expor colegas configura conduta proibida.',
      ],
    },
    {
      title: '15. Condutas proibidas',
      blocks: [
        {
          list: [
            'Usar conta de outra pessoa, compartilhar credenciais ou burlar controles de autenticação e de acesso.',
            'Acessar, copiar, alterar ou divulgar dados, projetos, avaliações ou documentos sem autorização.',
            'Comprometer a disponibilidade, a integridade ou a segurança da Plataforma, inclusive com envio de arquivos maliciosos.',
            'Enviar conteúdo ilícito, plagiado, fraudulento ou que viole direitos de terceiros.',
            'Falsificar informações cadastrais, acadêmicas, entregas, avaliações ou registros.',
            'Assediar, ameaçar, discriminar ou expor outros usuários.',
            'Divulgar notas, feedbacks, observações ou informações internas sem autorização.',
            'Usar dados obtidos na Plataforma para finalidade alheia ao Projeto Desafio X.',
          ],
        },
      ],
    },
    {
      title: '16. Propriedade intelectual, autoria e divulgação',
      blocks: [
        'Os direitos autorais sobre os projetos e materiais pertencem aos seus autores, observadas a Lei nº 9.610/1998 e as normas institucionais de propriedade intelectual. O envio de um projeto à Plataforma não implica cessão de direitos, transferência de titularidade nem autorização de exploração econômica.',
        'Ao enviar o projeto, os integrantes concedem à Instituição licença gratuita, não exclusiva e limitada às finalidades do Projeto Desafio X para: (i) armazenar e reproduzir os materiais na Plataforma; (ii) disponibilizá-los aos Professores e Avaliadores Externos autorizados; e (iii) no caso de projetos homologados, exibir título, resumo, curso, ODS, categoria, edição e resultado no Painel Público, no acervo e nos eventos do Projeto, sempre com indicação da autoria.',
        'Qualquer uso dos projetos por empresas, aceleradoras ou outros parceiros depende de instrumento próprio celebrado com os autores. A divulgação de imagens e gravações de voz contidas em vídeos e pitches depende de autorização específica, conforme previsto na Política de Privacidade.',
        'Os integrantes garantem que possuem os direitos ou as autorizações necessárias sobre os materiais de terceiros incluídos no projeto.',
      ],
    },
    {
      title: '17. Painel Público, vitrine e acervo',
      blocks: [
        'O Painel Público exibe apenas projetos de edições publicadas que não tenham sido desclassificados e, no acervo, somente projetos de edições encerradas e homologadas. Não são exibidos notas, feedbacks, observações ou projetos não homologados.',
        'Na vitrine e no acervo, os integrantes são identificados pelo nome, como crédito de autoria. Fotografias, vídeos e gravações de voz somente são publicados mediante autorização específica dos integrantes ou, quando menores de 18 anos, de seus responsáveis legais.',
      ],
    },
    {
      title: '18. Administração e auditoria',
      blocks: [
        'A administração configura edições, cursos, desafios, etapas, critérios e permissões e gerencia equipes, projetos e avaliações, respeitados os limites de suas competências. Ajustes pontuais em notas, avaliações e prazos são realizados somente por pessoas autorizadas, mediante justificativa, e registrados na trilha de auditoria, que identifica o autor, a ação, o registro alterado, a data e a hora.',
      ],
    },
    {
      title: '19. Disponibilidade e suporte',
      blocks: [
        'A Instituição empregará esforços razoáveis para manter a Plataforma disponível, especialmente nos períodos de entrega, mas ela pode passar por manutenção, instabilidade ou falhas. Manutenções programadas serão comunicadas com antecedência pelos canais oficiais, evitando-se os dias de prazo final.',
      ],
    },
    {
      title: '20. Responsabilidades',
      blocks: [
        'Cada usuário responde pelo conteúdo que envia e pelas ações praticadas com sua conta. A Instituição não responde por falhas de conexão, de equipamentos ou de serviços do próprio usuário, nem pelo conteúdo enviado por usuários em desacordo com estes Termos, sem prejuízo das responsabilidades que lhe sejam atribuídas por lei.',
      ],
    },
    {
      title: '21. Medidas em caso de descumprimento',
      blocks: [
        'O descumprimento destes Termos pode resultar, conforme a gravidade, em advertência, suspensão temporária ou desativação do acesso, remoção do conteúdo irregular e comunicação à coordenação do curso, sem prejuízo das medidas previstas no Regulamento, no Regimento da UniCatólica e na legislação. Salvo em situação de risco à segurança da Plataforma ou de terceiros, o usuário será informado da medida e poderá pedir sua revisão nos termos da seção 12.',
      ],
    },
    {
      title: '22. Privacidade',
      blocks: [
        'O tratamento de dados pessoais na Plataforma é descrito na Política de Privacidade (DX-PRIV-001), disponível no Painel Público e nas áreas autenticadas.',
      ],
    },
    {
      title: '23. Alterações e encerramento do acesso',
      blocks: [
        'A Instituição pode atualizar estes Termos para refletir mudanças legais, institucionais ou funcionais. A versão vigente fica disponível na Plataforma, com indicação do número e da data. Alterações relevantes serão comunicadas antes de entrarem em vigor e exigirão novo aceite.',
        'O acesso pode ser desativado com o fim do vínculo institucional, ao término da participação ou nas hipóteses da seção 21. A desativação da conta não elimina os registros que devam ser conservados, conforme a Política de Privacidade.',
      ],
    },
    {
      title: '24. Legislação e foro',
      blocks: [
        'Estes Termos são regidos pela legislação brasileira. Fica eleito o foro da Comarca de Palmas/TO, ressalvado o direito do usuário de demandar no foro de seu domicílio quando a lei o assegurar.',
      ],
    },
    {
      title: '25. Contatos',
      blocks: [
        {
          table: {
            head: ['Assunto', 'Canal'],
            rows: [
              [
                'Suporte técnico e dúvidas sobre a Plataforma',
                'Canal de suporte indicado no Painel Público e no Edital da edição; contato institucional (63) 3221-2100.',
              ],
              [
                'Projeto Desafio X (regras, prazos, revisões)',
                'Coordenação do Projeto Desafio X — https://to.catolica.edu.br',
              ],
              [
                'Privacidade e dados pessoais',
                'Encarregada da UBEC: Polliana Cristina Oliveira. Formulário do titular: https://titulares.becompliance.com/?client=df7dd655-de09-40e6-ac96-7064093c13cd&form=8aa1f500-922e-4081-8c5b-18be151e9282',
              ],
            ],
          },
        },
      ],
    },
    {
      title: 'Documentos relacionados',
      blocks: [
        {
          list: [
            'Política de Privacidade da Plataforma Desafio X (DX-PRIV-001).',
            'Regulamento do Projeto Desafio X e Edital da edição vigente.',
            'Lei nº 13.709/2018 (LGPD); Lei nº 12.965/2014 (Marco Civil da Internet); Lei nº 9.610/1998 (Direitos Autorais); Lei nº 10.406/2002 (Código Civil); Lei nº 8.069/1990 (ECA).',
          ],
        },
      ],
    },
  ],
};
