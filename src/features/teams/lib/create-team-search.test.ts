import { toTeamCreate, validateCreateTeam } from './team-formation';

/** Colegas escolhidos pela busca no criar equipe (LCapistrano25/challenge-x-api#399, item 6). */
const ana = { id: 31, name: 'Ana Souza', course: { id: 1, name: 'Direito' } };
const beto = { id: 32, name: 'Beto Lima', course: { id: 2, name: 'Agronomia' } };

describe('criar equipe com colegas da busca', () => {
  it('aceita os colegas escolhidos', () => {
    expect(validateCreateTeam({ name: 'Equipe Aurora', students: [ana, beto] }, 5, 3)).toEqual({});
  });

  it('exige o mínimo e respeita o máximo de convites', () => {
    expect(validateCreateTeam({ name: 'Equipe Aurora', students: [ana] }, 5, 3).students).toMatch(
      /ao menos 2/,
    );
    expect(
      validateCreateTeam({ name: 'Equipe Aurora', students: [ana, beto] }, 2).students,
    ).toMatch(/no máximo 1/);
  });

  it('manda os colegas só por student_id', () => {
    expect(toTeamCreate({ name: ' Aurora ', students: [ana] })).toEqual({
      name: 'Aurora',
      invitations: [{ student_id: 31 }],
    });
  });
});
