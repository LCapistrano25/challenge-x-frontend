import { toTeamCreate, validateCreateTeam } from './team-formation';

/** Colegas escolhidos pela busca no criar equipe (LCapistrano25/challenge-x-api#399, item 6). */
const ana = { id: 31, name: 'Ana Souza', course: { id: 1, name: 'Direito' } };
const beto = { id: 32, name: 'Beto Lima', course: { id: 2, name: 'Agronomia' } };

describe('criar equipe com colegas da busca', () => {
  it('aceita só colegas escolhidos, sem e-mail digitado', () => {
    const errors = validateCreateTeam(
      { name: 'Equipe Aurora', inviteEmails: '', students: [ana, beto] },
      5,
      3,
    );
    expect(errors).toEqual({});
  });

  it('soma colegas e e-mails para o mínimo e o máximo', () => {
    expect(
      validateCreateTeam({ name: 'Equipe Aurora', inviteEmails: '', students: [ana] }, 5, 3)
        .inviteEmails,
    ).toMatch(/ao menos 2/);
    expect(
      validateCreateTeam(
        { name: 'Equipe Aurora', inviteEmails: 'c@aluno.edu.br', students: [ana] },
        5,
        3,
      ),
    ).toEqual({});
  });

  it('manda os colegas por student_id e os e-mails por email', () => {
    expect(
      toTeamCreate({ name: ' Aurora ', inviteEmails: 'c@aluno.edu.br', students: [ana] }),
    ).toEqual({
      name: 'Aurora',
      invitations: [{ student_id: 31 }, { email: 'c@aluno.edu.br' }],
    });
  });
});
