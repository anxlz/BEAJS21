import 'reflect-metadata';
import { plainToInstance, Type } from 'class-transformer';
import { IsNumber, IsOptional, validate } from 'class-validator';
import { EmptyToUndefined } from './empty.decorator.js';

class Sample {
  @IsOptional()
  @EmptyToUndefined()
  @Type(() => Number)
  @IsNumber()
  stock?: number;
}

describe('EmptyToUndefined', () => {
  it('turns an empty text into a missing value', async () => {
    const dto = plainToInstance(Sample, { stock: '' });
    expect(dto.stock).toBeUndefined();
    expect(await validate(dto)).toEqual([]);
  });

  it('keeps zero and normal numbers', () => {
    expect(plainToInstance(Sample, { stock: '0' }).stock).toBe(0);
    expect(plainToInstance(Sample, { stock: '7' }).stock).toBe(7);
    expect(plainToInstance(Sample, { stock: 0 }).stock).toBe(0);
  });

  it('leaves a missing field alone', () => {
    expect(plainToInstance(Sample, {}).stock).toBeUndefined();
  });
});
