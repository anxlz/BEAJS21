import { validate } from 'class-validator';
import { IsGTE } from './gte.decorator.js';

class Prices {
  originalPrice: unknown;

  @IsGTE('originalPrice')
  salePrice: unknown;
}

const make = (originalPrice: unknown, salePrice: unknown) =>
  Object.assign(new Prices(), { originalPrice, salePrice });

describe('IsGTE', () => {
  it('accepts a bigger value', async () => {
    expect(await validate(make(10, 20))).toHaveLength(0);
  });

  it('accepts an equal value', async () => {
    expect(await validate(make(10, 10))).toHaveLength(0);
  });

  it('rejects a smaller value with a clear message', async () => {
    const [error] = await validate(make(10, 9));
    expect(Object.values(error.constraints ?? {})).toEqual([
      'salePrice must be greater than or equal to originalPrice',
    ]);
  });

  it('rejects values that are not numbers', async () => {
    expect(await validate(make('10', '20'))).toHaveLength(1);
    expect(await validate(make(10, undefined))).toHaveLength(1);
  });
});
