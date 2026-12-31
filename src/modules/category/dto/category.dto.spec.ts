import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateCategoryDto, toIdList } from './create.dto.js';
import {
  ChangeCategoryStatusDto,
  FindAllCategoriesDto,
  UpdateCategoryDto,
} from './update.dto.js';

const id = '507f1f77bcf86cd799439011';
const other = '507f1f77bcf86cd799439012';

const check = async <T extends object>(type: new () => T, data: object) => {
  const dto = plainToInstance(type, data);
  const errors = await validate(dto);
  return { dto, fields: errors.map((error) => error.property) };
};

describe('toIdList', () => {
  it('keeps missing values missing', () => {
    expect(toIdList({ value: undefined })).toBeUndefined();
  });

  it('turns an empty text into an empty list', () => {
    expect(toIdList({ value: '' })).toEqual([]);
  });

  it('wraps one value and keeps many', () => {
    expect(toIdList({ value: id })).toEqual([id]);
    expect(toIdList({ value: [id, other] })).toEqual([id, other]);
  });
});

describe('CreateCategoryDto', () => {
  it('accepts a name only', async () => {
    expect((await check(CreateCategoryDto, { name: 'Phones' })).fields).toEqual(
      [],
    );
  });

  it('accepts one brand id as a list', async () => {
    const { dto, fields } = await check(CreateCategoryDto, {
      name: 'Phones',
      brandIds: id,
    });
    expect(fields).toEqual([]);
    expect(dto.brandIds).toEqual([id]);
  });

  it('rejects repeated brand ids and bad parent ids', async () => {
    const { fields } = await check(CreateCategoryDto, {
      name: 'Phones',
      parentId: 'abc',
      brandIds: [id, id],
    });
    expect(fields.sort()).toEqual(['brandIds', 'parentId']);
  });

  it('rejects a short name', async () => {
    expect((await check(CreateCategoryDto, { name: 'a' })).fields).toEqual([
      'name',
    ]);
  });
});

describe('UpdateCategoryDto', () => {
  it('turns the text null into a root move', async () => {
    const { dto, fields } = await check(UpdateCategoryDto, {
      parentId: 'null',
    });
    expect(fields).toEqual([]);
    expect(dto.parentId).toBeNull();
  });

  it('turns an empty brand list into a clear request', async () => {
    const { dto, fields } = await check(UpdateCategoryDto, { brandIds: '' });
    expect(fields).toEqual([]);
    expect(dto.brandIds).toEqual([]);
  });
});

describe('FindAllCategoriesDto', () => {
  it('uses page 1 and limit 10 by default', async () => {
    expect((await check(FindAllCategoriesDto, {})).dto).toMatchObject({
      page: 1,
      limit: 10,
    });
  });

  it('reads parentId null as roots', async () => {
    const { dto, fields } = await check(FindAllCategoriesDto, {
      parentId: 'null',
    });
    expect(fields).toEqual([]);
    expect(dto.parentId).toBeNull();
  });
});

describe('ChangeCategoryStatusDto', () => {
  it('reads text as a number', async () => {
    expect(
      (await check(ChangeCategoryStatusDto, { status: '0' })).dto.status,
    ).toBe(0);
  });

  it('is not zero when the text is empty', async () => {
    expect(
      (await check(ChangeCategoryStatusDto, { status: '' })).fields,
    ).toEqual(['status']);
  });
});
