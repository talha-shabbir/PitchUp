import { squadUserIds } from './squad-user-ids';

const team = (captainId: string, ...members: (string | null)[]) => ({
  captainId,
  members: members.map((userId) => ({ userId })),
});

describe('squadUserIds', () => {
  it('lists captains and registered players, skipping guests', () => {
    expect(
      squadUserIds([team('ali', 'ali', 'bilal', null), team('omar', 'omar')]),
    ).toEqual(['ali', 'bilal', 'omar']);
  });

  it('lists someone in both squads only once', () => {
    expect(squadUserIds([team('ali', 'bilal'), team('omar', 'bilal')])).toEqual(
      ['ali', 'bilal', 'omar'],
    );
  });

  it('leaves out the person who caused the alert', () => {
    expect(squadUserIds([team('ali', 'ali', 'bilal')], 'ali')).toEqual([
      'bilal',
    ]);
  });
});
