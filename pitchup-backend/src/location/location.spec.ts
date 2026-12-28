import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { CreateMatchRequestDto } from '../match-request/dto/create-match-request.dto';
import { UpdateTeamDto } from '../team/dto/update-team.dto';

const badFields = <T extends object>(type: new () => T, body: object) =>
  validateSync(plainToInstance(type, body)).map((e) => e.property);

describe('match request location', () => {
  const request = {
    matchDateTime: '2027-01-10T10:00:00.000Z',
    ground: 'Dream Arena',
    area: 'Near Koral Chowk',
    city: 'Rawalpindi',
  };
  const bad = (change: object) =>
    badFields(CreateMatchRequestDto, { ...request, ...change });

  it('needs the area and the city', () => {
    expect(bad({})).toEqual([]);
    expect(bad({ area: undefined })).toEqual(['area']);
    expect(bad({ area: '   ' })).toEqual(['area']);
    expect(bad({ area: 'x'.repeat(151) })).toEqual(['area']);
    expect(bad({ city: undefined })).toEqual(['city']);
  });

  it.each([
    'https://maps.app.goo.gl/AbC123',
    'https://goo.gl/maps/AbC123',
    'https://www.google.com/maps/place/V2+Arena/@33.52,73.13,17z',
    'https://google.com.pk/maps?q=33.52,73.13',
    'https://maps.google.com/?q=33.52,73.13',
    '',
  ])('accepts the link "%s"', (mapsLink) => {
    expect(bad({ mapsLink })).toEqual([]);
  });

  it.each([
    'http://maps.app.goo.gl/AbC123',
    'https://google.evil.com/maps/AbC',
    'https://maps.google.com.evil.com/?q=1',
    'https://maps.app.goo.gl.evil.com/AbC',
    'https://evil.com/https://maps.app.goo.gl/AbC',
    'https://www.google.com/url?q=https://evil.com',
    'javascript:alert(1)',
    'V2 Arena https://maps.app.goo.gl/AbC123',
  ])('refuses the link "%s"', (mapsLink) => {
    expect(bad({ mapsLink })).toEqual(['mapsLink']);
  });
});

describe('team home ground', () => {
  it('can be saved without an area or link, and both can be removed', () => {
    expect(badFields(UpdateTeamDto, { name: 'Wolves' })).toEqual([]);
    const cleared = { homeArea: '', homeMapsLink: null };
    expect(badFields(UpdateTeamDto, cleared)).toEqual([]);
    expect(plainToInstance(UpdateTeamDto, cleared)).toMatchObject({
      homeArea: null,
      homeMapsLink: null,
    });
  });
});
