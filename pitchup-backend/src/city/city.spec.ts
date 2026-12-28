import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { UpdateProfileDto } from '../user/dto/update-profile.dto';
import { CITIES, tidyCity } from './city';

describe('tidyCity', () => {
  it.each([
    ['Rawalpindi', 'Rawalpindi'],
    ['  rawalpindi ', 'Rawalpindi'],
    ['Pindi', 'Rawalpindi'],
    ['RWP', 'Rawalpindi'],
    ['ISLAMABAD', 'Islamabad'],
    ['isb', 'Islamabad'],
  ])('%s is saved as %s', (typed, saved) => {
    expect(tidyCity(typed)).toBe(saved);
  });

  it('treats an empty name as no city', () => {
    expect(tidyCity('   ')).toBeUndefined();
  });
});

describe('a city in a request', () => {
  const check = (city: unknown) => {
    const dto = plainToInstance(UpdateProfileDto, { city });
    return { city: dto.city, errors: validateSync(dto) };
  };

  it('accepts every city PitchUp is available in', () => {
    for (const city of CITIES) {
      expect(check(city)).toEqual({ city, errors: [] });
    }
  });

  it('is tidied before it is saved', () => {
    expect(check(' pindi')).toEqual({ city: 'Rawalpindi', errors: [] });
  });

  it('may be left empty', () => {
    expect(check('')).toEqual({ city: undefined, errors: [] });
  });

  it.each(['Lahore', 'x', 5, ['Islamabad', 'Rawalpindi']])(
    'refuses %s and says which cities there are',
    (city) => {
      const { errors } = check(city);
      expect(errors).toHaveLength(1);
      expect(Object.values(errors[0].constraints ?? {})).toEqual([
        'city must be Rawalpindi or Islamabad',
      ]);
    },
  );
});
