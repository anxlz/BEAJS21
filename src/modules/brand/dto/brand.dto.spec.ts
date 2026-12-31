import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateBrandDto } from './create.dto.js';
import {
  BrandIdDto,
  ChangeBrandStatusDto,
  FindAllBrandsDto,
  UpdateBrandDto,
} from './update.dto.js';

const check = async <T extends object>(type: new () => T, data: object) => {
  const dto = plainToInstance(type, data);
  const errors = await validate(dto);
  return { dto, fields: errors.map((error) => error.property) };
};

describe('Brand DTOs', () => {
  it('create trims the name', async () => {
    const { dto, fields } = await check(CreateBrandDto, { name: '  Nike ' });
    expect(fields).toEqual([]);
    expect(dto.name).toBe('Nike');
  });

  it('create rejects a one letter name', async () => {
    expect((await check(CreateBrandDto, { name: 'N' })).fields).toEqual([
      'name',
    ]);
  });

  it('update accepts an empty body', async () => {
    expect((await check(UpdateBrandDto, {})).fields).toEqual([]);
  });

  it('id must be a mongo id', async () => {
    expect((await check(BrandIdDto, { brandId: 'x' })).fields).toEqual([
      'brandId',
    ]);
  });

  it('status is not zero when the text is empty', async () => {
    expect((await check(ChangeBrandStatusDto, { status: '' })).fields).toEqual([
      'status',
    ]);
  });

  it('status reads text as a number', async () => {
    const { dto, fields } = await check(ChangeBrandStatusDto, { status: '1' });
    expect(fields).toEqual([]);
    expect(dto.status).toBe(1);
    expect((await check(ChangeBrandStatusDto, { status: '2' })).fields).toEqual(
      ['status'],
    );
  });

  it('query uses default paging and limits the size', async () => {
    expect((await check(FindAllBrandsDto, {})).dto).toMatchObject({
      page: 1,
      limit: 10,
    });
    expect((await check(FindAllBrandsDto, { limit: '101' })).fields).toEqual([
      'limit',
    ]);
  });
});
