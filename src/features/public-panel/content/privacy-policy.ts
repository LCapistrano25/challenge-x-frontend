import type { LegalDocument } from '../types';

/** Texto oficial do dono (DX-PRIV-001), sem a tabela "Registro de aprovação". */
export const PRIVACY_POLICY: LegalDocument = {
  title: 'Política de Privacidade',
  subtitle: 'Plataforma Desafio X — Centro Universitário Católica do Tocantins (UniCatólica)',
  meta: 'DX-PRIV-001 | Versão 1.0 | Submetida à aprovação da Reitoria em dezembro de 2026',
  sections: [
    {
      title: 'Identificação',
      blocks: [
        {
          table: {
            head: ['Campo', 'Informação'],
            rows: [
              [
                'Controlador',
                'União Brasileira de Educação Católica (UBEC), CNPJ 00.331.801/0001-30, por meio do estabelecimento Centro Universitário Católica do Tocantins (UniCatólica), CNPJ 00.331.801/0002-10.',
              ],
              [
                'Endereço para correspondência',
                'Avenida Teotônio Segurado, Quadra 1.402 Sul, Conjunto 01, Palmas/TO.',
              ],
              [
                'Encarregada (DPO)',
                'Polliana Cristina Oliveira — Encarregada pelo Tratamento de Dados Pessoais da UBEC.',
              ],
              [
                'Canal do titular',
                'Formulário oficial: https://titulares.becompliance.com/?client=df7dd655-de09-40e6-ac96-7064093c13cd&form=8aa1f500-922e-4081-8c5b-18be151e9282',
              ],
              ['Versão', '1.0 — vigência a partir da data indicada no registro de aprovação.'],
            ],
          },
        },
      ],
    },
    {
      title: '1. Apresentação e abrangência',
      blocks: [
        'Esta Política explica como a UBEC, por meio da UniCatólica, trata dados pessoais na Plataforma Desafio X, sistema que apoia o cadastro de usuários, a formação de equipes, o cadastro de projetos, o envio de entregas, as avaliações e a divulgação pública do Projeto Desafio X.',
        'Aplica-se a Acadêmicos, Professores, Avaliadores Externos e Administradores, às pessoas que consultam o Painel Público e às pessoas cujos dados constem dos projetos enviados. O tratamento observa a Lei nº 13.709/2018 (LGPD), o Marco Civil da Internet e os regulamentos da Autoridade Nacional de Proteção de Dados (ANPD).',
      ],
    },
    {
      title: '2. Agentes de tratamento',
      blocks: [
        'A UBEC é a controladora dos dados tratados na Plataforma: decide as finalidades e os meios do tratamento. A UniCatólica é o estabelecimento da UBEC responsável pela operação do Projeto Desafio X.',
        'Fornecedores contratados para autenticação, hospedagem, armazenamento, envio de e-mails e suporte atuam como operadores, tratando dados somente conforme as instruções e os contratos firmados com a UBEC. A relação atualizada desses fornecedores pode ser solicitada pelo canal do titular.',
      ],
    },
    {
      title: '3. Perfis e limites de acesso',
      blocks: [
        {
          table: {
            head: ['Perfil', 'O que pode acessar', 'O que não acessa'],
            rows: [
              [
                'Público',
                'Edital, cronograma, vitrine da edição vigente e acervo de edições encerradas e homologadas.',
                'Notas, feedbacks, observações, projetos desclassificados ou não homologados.',
              ],
              [
                'Acadêmico',
                'Própria conta, própria equipe e próprio projeto, inclusive as próprias notas e feedbacks.',
                'Dados de outras equipes e observações registradas sobre integrantes.',
              ],
              [
                'Professor',
                'Projetos dos cursos com vínculo ativo, suas avaliações e as observações sobre os integrantes.',
                'Projetos de cursos sem vínculo e avaliações externas.',
              ],
              [
                'Avaliador Externo',
                'Projetos finalistas da edição à qual está vinculado.',
                'Notas acadêmicas, feedbacks docentes, observações e equipes não finalistas.',
              ],
              [
                'Administrador',
                'Todos os cursos, equipes, projetos e edições, para gestão institucional.',
                '— (todas as ações ficam registradas em trilha de auditoria).',
              ],
            ],
          },
        },
      ],
    },
    {
      title: '4. Dados pessoais tratados',
      blocks: [
        {
          table: {
            head: ['Categoria', 'Dados'],
            rows: [
              [
                'Identificação e conta',
                'Nome, e-mail institucional, identificador da conta, perfil e, para Acadêmicos, matrícula.',
              ],
              [
                'Vínculo acadêmico',
                'Curso, período e situação de vínculo, recebidos da conta institucional ou cadastrados pela administração.',
              ],
              [
                'Avaliadores Externos',
                'Nome, e-mail, instituição ou empresa de origem e edição vinculada, informados no cadastro pelo Administrador.',
              ],
              [
                'Equipes',
                'Composição, papel de Líder ou integrante, convites, solicitações, saídas, transferências de liderança e situação da equipe.',
              ],
              [
                'Projetos e entregas',
                'Título, descrição, desafio, ODS, categoria, arquivos enviados (documentos, vídeos e pitches, que podem conter imagem e voz), datas e comprovantes.',
              ],
              [
                'Avaliações',
                'Notas, rubricas, feedbacks, identificação dos avaliadores e ajustes autorizados.',
              ],
              [
                'Observações restritas',
                'Registros feitos por acadêmicos sobre a participação de colegas de equipe e pedidos de liderança por abandono.',
              ],
              [
                'Registros técnicos',
                'Registros de acesso (data, hora e endereço IP) e trilha de auditoria (autor, ação, registro alterado, data e hora).',
              ],
            ],
          },
        },
        'A Plataforma não solicita CPF, endereço residencial, telefone, dados bancários, dados biométricos nem dados pessoais sensíveis. Os usuários não devem incluir essas informações nos campos ou arquivos enviados, salvo quando forem indispensáveis ao projeto e desde que sejam observadas as cautelas previstas na seção 13.',
      ],
    },
    {
      title: '5. Finalidades e bases legais',
      blocks: [
        'Cada finalidade tem uma base legal própria, conforme os arts. 7º e 11 da LGPD. O consentimento só é utilizado quando indicado abaixo e pode ser revogado a qualquer tempo, sem afetar os tratamentos já realizados.',
        {
          table: {
            head: ['Finalidade', 'Base legal (LGPD)'],
            rows: [
              [
                'Criar e autenticar contas, verificar vínculo e elegibilidade e controlar permissões.',
                'Execução de contrato (art. 7º, V) — contrato de prestação de serviços educacionais, para Acadêmicos, e contrato de trabalho, para Professores.',
              ],
              [
                'Cadastrar e vincular Avaliadores Externos à edição.',
                'Execução de contrato ou de procedimentos preliminares a ele (art. 7º, V), conforme o instrumento de participação firmado.',
              ],
              [
                'Formar equipes, cadastrar projetos, receber entregas, avaliar e registrar resultados que compõem a avaliação semestral.',
                'Execução de contrato (art. 7º, V) e cumprimento de obrigação regulatória de registro acadêmico (art. 7º, II).',
              ],
              [
                'Registrar observações sobre integrantes e decidir sobre abandono e liderança.',
                'Legítimo interesse (art. 7º, IX), com acesso restrito a Professores do curso e à administração.',
              ],
              [
                'Selecionar finalistas, organizar a avaliação externa e apurar a premiação.',
                'Execução de contrato (art. 7º, V).',
              ],
              [
                'Exibir na vitrine e no acervo os dados dos projetos homologados e o nome dos integrantes como crédito de autoria.',
                'Legítimo interesse (art. 7º, IX), na divulgação institucional da produção acadêmica, observado o direito dos autores à indicação de seu nome (Lei nº 9.610/1998, art. 24, II).',
              ],
              [
                'Publicar imagem e voz dos integrantes no Painel Público e em materiais de divulgação.',
                'Consentimento (art. 7º, I), coletado por autorização específica; para menores de 18 anos, com autorização do responsável legal.',
              ],
              [
                'Manter registros de acesso, trilha de auditoria e segurança da Plataforma.',
                'Cumprimento de obrigação legal (art. 7º, II; Marco Civil, art. 15, quando aplicável) e legítimo interesse (art. 7º, IX).',
              ],
              [
                'Defender direitos em processos administrativos, judiciais ou arbitrais.',
                'Exercício regular de direitos (art. 7º, VI).',
              ],
              [
                'Atender solicitações de titulares e da ANPD.',
                'Cumprimento de obrigação legal (art. 7º, II).',
              ],
            ],
          },
        },
      ],
    },
    {
      title: '6. Divulgação pública',
      blocks: [
        'O Painel Público exibe, no caso de projetos de edições publicadas que não tenham sido desclassificados e, no acervo, no caso de projetos de edições encerradas e homologadas, as seguintes informações: título, resumo, curso, ODS, categoria, edição, situação de finalista ou vencedor e nome dos integrantes, como crédito de autoria.',
        'Notas, feedbacks, observações, matrícula, e-mail e projetos não homologados nunca são exibidos publicamente. Fotografias, vídeos e gravações de voz só são publicados com a autorização prevista na seção 5. O titular pode solicitar a revisão da exibição de seus dados pelo canal destinado ao atendimento dos titulares.',
      ],
    },
    {
      title: '7. Compartilhamento',
      blocks: [
        {
          list: [
            {
              lead: 'Dentro da Instituição:',
              text: 'somente com os perfis autorizados, conforme a seção 3.',
            },
            {
              lead: 'Avaliadores Externos:',
              text: 'recebem acesso apenas aos projetos finalistas da edição vinculada e assumem compromisso de sigilo e de uso exclusivo para a avaliação.',
            },
            'Microsoft: o serviço de autenticação institucional recebe e confirma os dados de identificação da conta (nome, e-mail e identificador).',
            {
              lead: 'Fornecedores operadores:',
              text: 'hospedagem, armazenamento, envio de e-mails e suporte técnico, nos limites dos contratos.',
            },
            {
              lead: 'Autoridades:',
              text: 'quando houver obrigação legal, regulatória ou ordem judicial.',
            },
            {
              lead: 'Parceiros e público em eventos:',
              text: 'apenas as informações públicas da seção 6, salvo autorização específica do titular.',
            },
          ],
        },
        'A UBEC não vende nem cede dados pessoais para fins comerciais ou publicitários.',
      ],
    },
    {
      title: '8. Transferência internacional',
      blocks: [
        'Serviços de autenticação e de computação em nuvem podem armazenar ou processar dados fora do Brasil. Nesses casos, a transferência deve observar o art. 33 da LGPD e o Regulamento de Transferência Internacional de Dados da ANPD, por meio de mecanismos como as cláusulas-padrão contratuais. Informações sobre os países e os mecanismos utilizados podem ser solicitadas pelo canal destinado ao atendimento dos titulares.',
      ],
    },
    {
      title: '9. Retenção e eliminação',
      blocks: [
        {
          table: {
            head: ['Dados', 'Prazo de conservação'],
            rows: [
              [
                'Conta e vínculo',
                'Enquanto durar o vínculo institucional ou a participação na edição. Após a desativação, permanecem apenas os dados necessários aos registros abaixo.',
              ],
              [
                'Equipes, projetos, entregas e avaliações',
                'Até o encerramento da edição e o fim dos prazos de revisão; depois, pelo prazo de guarda do acervo acadêmico da Instituição, quando integrarem o registro da avaliação semestral.',
              ],
              [
                'Observações restritas e pedidos de liderança',
                'Até o encerramento da edição e o fim dos prazos de revisão, quando são eliminados.',
              ],
              [
                'Convites, solicitações e notificações',
                'Até o encerramento da edição, quando são eliminados ou anonimizados.',
              ],
              [
                'Registros de acesso',
                'No mínimo 6 (seis) meses, quando aplicável o art. 15 do Marco Civil, e pelo tempo necessário à apuração de incidentes.',
              ],
              [
                'Trilha de auditoria de notas e decisões',
                'Pelo mesmo prazo dos registros de avaliação a que se referem.',
              ],
              [
                'Acervo público',
                'Projetos homologados são mantidos como memória institucional, com dados pessoais limitados ao crédito de autoria.',
              ],
              [
                'Cópias de segurança',
                'Pelo ciclo de rotação dos backups, sendo sobrescritas ao final.',
              ],
            ],
          },
        },
        'Encerrados esses prazos, os dados serão eliminados ou anonimizados, ressalvadas as hipóteses de conservação previstas no art. 16 da LGPD.',
      ],
    },
    {
      title: '10. Segurança da informação',
      blocks: [
        'A Plataforma adota controles de acesso por perfil e por vínculo, autenticação institucional, bloqueio de tentativas de acesso a recursos não autorizados, trilha de auditoria das ações administrativas, comunicação criptografada e cópias de segurança. O acesso administrativo segue o princípio do menor privilégio. Nenhum sistema é totalmente imune a riscos. Por isso, as medidas são revistas periodicamente.',
      ],
    },
    {
      title: '11. Incidentes de segurança',
      blocks: [
        'Os incidentes envolvendo dados pessoais são registrados, contidos e avaliados pela Instituição. Quando puderem acarretar risco ou dano relevante aos titulares, a UBEC comunicará o ocorrido à ANPD e aos titulares afetados no prazo previsto no Regulamento de Comunicação de Incidente de Segurança da ANPD: 3 (três) dias úteis, contados do conhecimento de que o incidente afetou dados pessoais. Os usuários que suspeitarem da ocorrência de um incidente devem comunicá-lo imediatamente pelo canal destinado ao atendimento dos titulares ou pelo suporte da Plataforma.',
      ],
    },
    {
      title: '12. Direitos dos titulares',
      blocks: [
        'O titular pode solicitar, nos termos do art. 18 da LGPD: confirmação da existência de tratamento; acesso aos dados; correção de dados incompletos, inexatos ou desatualizados; anonimização, bloqueio ou eliminação de dados desnecessários, excessivos ou tratados em desconformidade; portabilidade; informação sobre compartilhamentos; informação sobre a possibilidade de não consentir e suas consequências; revogação do consentimento; e oposição a tratamento irregular.',
        'O titular também pode solicitar a revisão de decisões tomadas automaticamente pela Plataforma que afetem seus interesses (art. 20), como a atribuição de nota zero em razão da ausência de entrega e o encerramento automático de prazos, convites e solicitações.',
        'O titular pode solicitar acesso às observações registradas a seu respeito pelo canal destinado ao atendimento dos titulares. Quando necessário à proteção dos direitos de terceiros, a identidade de quem registrou as observações será preservada.',
        'As solicitações devem ser feitas pelo formulário oficial destinado aos titulares. A Instituição pode confirmar a identidade do solicitante e responderá nos prazos previstos no art. 19 da LGPD. O titular também pode apresentar petição à ANPD.',
      ],
    },
    {
      title: '13. Dados de terceiros nos projetos',
      blocks: [
        'Nos projetos que envolvam pessoas da comunidade — como entrevistados, pacientes, participantes de pesquisa ou pessoas retratadas em fotos e vídeos —, devem ser enviados à Plataforma apenas dados anonimizados ou agregados, salvo autorização expressa dos participantes. A equipe é responsável por obter essas autorizações e, quando exigido, pela aprovação prévia do Comitê de Ética em Pesquisa.',
      ],
    },
    {
      title: '14. Cookies',
      blocks: [
        'A Plataforma utiliza apenas cookies estritamente necessários ao login, à manutenção da sessão e à segurança. Não são utilizados cookies de publicidade. Caso sejam adotadas ferramentas de análise de uso, esta Política será atualizada previamente, com as informações e as opções de gerenciamento correspondentes.',
      ],
    },
    {
      title: '15. Estudantes menores de 18 anos',
      blocks: [
        'Estudantes menores de 18 anos podem participar do Projeto Desafio X. O tratamento de seus dados observa seu melhor interesse (art. 14 da LGPD) e se limita às finalidades acadêmicas previstas nesta Política. A publicação de sua imagem ou voz depende de autorização do responsável legal.',
      ],
    },
    {
      title: '16. Atualizações',
      blocks: [
        'Esta Política pode ser atualizada para refletir mudanças legais, institucionais ou funcionais. A versão vigente fica disponível no Painel Público, com indicação do número e da data. Alterações relevantes nas finalidades, nos dados tratados, nos compartilhamentos ou nas bases legais serão comunicadas aos usuários antes de entrarem em vigor.',
      ],
    },
    {
      title: '17. Contato',
      blocks: [
        {
          table: {
            head: ['Assunto', 'Canal'],
            rows: [
              [
                'Controlador',
                'União Brasileira de Educação Católica (UBEC), por meio da UniCatólica — Avenida Teotônio Segurado, Quadra 1.402 Sul, Conjunto 01, Palmas/TO — (63) 3221-2100.',
              ],
              [
                'Encarregada e direitos do titular',
                'Polliana Cristina Oliveira — formulário oficial: https://titulares.becompliance.com/?client=df7dd655-de09-40e6-ac96-7064093c13cd&form=8aa1f500-922e-4081-8c5b-18be151e9282',
              ],
              [
                'Informações sobre proteção de dados da UBEC',
                'https://to.catolica.edu.br/portal/conheca/institucional/documentos-institucionais/protecao-de-dados-pessoais-ubec/',
              ],
            ],
          },
        },
      ],
    },
    {
      title: 'Referências',
      blocks: [
        {
          list: [
            'Lei nº 13.709/2018 — Lei Geral de Proteção de Dados Pessoais (LGPD).',
            'Lei nº 12.965/2014 — Marco Civil da Internet.',
            'Resolução CD/ANPD nº 15/2024 — Regulamento de Comunicação de Incidente de Segurança.',
            'Resolução CD/ANPD nº 18/2024 — Regulamento sobre a atuação do encarregado.',
            'Resolução CD/ANPD nº 19/2024 — Regulamento de Transferência Internacional de Dados.',
            'Lei nº 9.610/1998 (Direitos Autorais) e Lei nº 8.069/1990 (ECA).',
            'Termos de Uso da Plataforma Desafio X (DX-TERM-001) e Regulamento do Projeto Desafio X.',
          ],
        },
      ],
    },
  ],
};
