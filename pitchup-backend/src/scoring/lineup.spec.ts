import { lineupError, lockedPlayers } from './lineup';

const ids = (n: number) => Array.from({ length: n }, (_, i) => `p${i + 1}`);

describe('lineupError', () => {
  const squad = ids(15);

  it('accepts 2 to 11 players from the squad', () => {
    expect(lineupError('Lions', ids(2), squad)).toBeNull();
    expect(lineupError('Lions', ids(11), squad)).toBeNull();
  });

  it('refuses too few or too many', () => {
    expect(lineupError('Lions', ids(1), squad)).toMatch('2 to 11');
    expect(lineupError('Lions', ids(12), squad)).toMatch('2 to 11');
  });

  it('refuses the same player twice', () => {
    expect(lineupError('Lions', ['p1', 'p1'], squad)).toMatch('twice');
  });

  it('refuses someone from outside the squad', () => {
    expect(lineupError('Lions', ['p1', 'x'], squad)).toMatch("Lions's squad");
  });
});

describe('lockedPlayers', () => {
  it('locks everyone the scorecard mentions, and nobody else', () => {
    const locked = lockedPlayers([
      {
        strikerId: 'in',
        nonStrikerId: null,
        bowlerId: 'nextBowler',
        retirements: [{ memberId: 'hurt' }],
        balls: [
          {
            batsmanId: 'out',
            nonStrikerId: 'in',
            bowlerId: 'bowler',
            dismissedId: 'out',
            fielderId: 'catcher',
          },
        ],
      },
    ]);
    expect([...locked].sort()).toEqual(
      ['bowler', 'catcher', 'hurt', 'in', 'nextBowler', 'out'].sort(),
    );
  });
});
