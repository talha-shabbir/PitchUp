import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { CreateMatchRequestDto } from '../match-request/dto/create-match-request.dto';
import { AddMemberDto } from '../team/dto/add-member.dto';
import { CreateTeamDto } from '../team/dto/create-team.dto';
import { UpdateTeamDto } from '../team/dto/update-team.dto';

/** Which fields the server refuses. */
const refused = (dto: new () => object, body: object) =>
  validateSync(plainToInstance(dto, body)).map((e) => e.property);

describe('names people type', () => {
  it.each(['', '   ', 'x'.repeat(41), null])('refuses team name %j', (name) => {
    expect(refused(CreateTeamDto, { name })).toEqual(['name']);
    expect(refused(UpdateTeamDto, { name })).toEqual(['name']);
  });

  it('removes the spaces around a good name, and lets an edit leave it out', () => {
    const team = plainToInstance(CreateTeamDto, { name: ' Pindi Lions ' });
    expect(team.name).toBe('Pindi Lions');
    expect(validateSync(team)).toEqual([]);
    expect(refused(UpdateTeamDto, {})).toEqual([]);
  });

  it('refuses blank and very long guest names', () => {
    expect(refused(AddMemberDto, { name: '   ' })).toEqual(['name']);
    expect(refused(AddMemberDto, { name: 'x'.repeat(61) })).toEqual(['name']);
    expect(refused(AddMemberDto, { name: 'Omar' })).toEqual([]);
  });

  it('needs a ground for a match request', () => {
    const body = {
      matchDateTime: '2027-01-05T10:00:00Z',
      city: 'Rawalpindi',
      area: 'Saddar',
    };
    expect(refused(CreateMatchRequestDto, { ...body, ground: ' ' })).toEqual([
      'ground',
    ]);
    expect(refused(CreateMatchRequestDto, { ...body, ground: 'KRL' })).toEqual(
      [],
    );
  });
});
