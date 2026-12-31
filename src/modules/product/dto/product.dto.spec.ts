import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateProductDto } from './create.dto.js';
import {
  ChangeProductStatusDto,
  FindAllProductsDto,
  UpdateProductDto,
} from './update.dto.js';

const id = '507f1f77bcf86cd799439011';

// Form Text Fields
const form = {
  name: '  Phone  ',
  originalPrice: '100',
  salePrice: '120.5',
  categoryId: id,
  brandId: id,
};

// Messages Per Field
const check = async <T extends object>(type: new () => T, data: object) => {
  const dto = plainToInstance(type, data);
  const errors = await validate(dto);
  return { dto, fields: errors.map((error) => error.property) };
};

describe('CreateProductDto', () => {
  it('turns text into numbers and trims the name', async () => {
    const { dto, fields } = await check(CreateProductDto, form);
    expect(fields).toEqual([]);
    expect(dto).toMatchObject({
      name: 'Phone',
      originalPrice: 100,
      salePrice: 120.5,
    });
  });

  it('uses zero for stock and discount when missing', async () => {
    const { dto } = await check(CreateProductDto, form);
    expect(dto.stock).toBe(0);
    expect(dto.discountPercent).toBe(0);
  });

  it('rejects a sale price below the original price', async () => {
    const { fields } = await check(CreateProductDto, {
      ...form,
      salePrice: '99',
    });
    expect(fields).toEqual(['salePrice']);
  });

  it('rejects a discount above 100', async () => {
    const { fields } = await check(CreateProductDto, {
      ...form,
      discountPercent: '101',
    });
    expect(fields).toEqual(['discountPercent']);
  });

  it('rejects bad ids, negative stock and three decimals', async () => {
    const { fields } = await check(CreateProductDto, {
      ...form,
      categoryId: 'abc',
      brandId: '123',
      stock: '-1',
      originalPrice: '1.234',
    });
    expect(fields.sort()).toEqual(
      ['brandId', 'categoryId', 'originalPrice', 'stock'].sort(),
    );
  });

  it('rejects a missing name', async () => {
    const { name: _name, ...rest } = form;
    const { fields } = await check(CreateProductDto, rest);
    expect(fields).toEqual(['name']);
  });
});

describe('Empty form fields', () => {
  it('create rejects empty prices instead of using zero', async () => {
    const { fields } = await check(CreateProductDto, {
      ...form,
      originalPrice: '',
      salePrice: '',
    });
    expect(fields).toEqual(['originalPrice', 'salePrice']);
  });

  it('update ignores empty numbers instead of using zero', async () => {
    const { dto, fields } = await check(UpdateProductDto, {
      stock: '',
      originalPrice: '',
      salePrice: '',
      discountPercent: '',
    });
    expect(fields).toEqual([]);
    expect(dto.stock).toBeUndefined();
    expect(dto.originalPrice).toBeUndefined();
    expect(dto.salePrice).toBeUndefined();
    expect(dto.discountPercent).toBeUndefined();
  });

  it('update still reads a real zero', async () => {
    expect((await check(UpdateProductDto, { stock: '0' })).dto.stock).toBe(0);
  });

  it('status must not become zero from empty text', async () => {
    expect(
      (await check(ChangeProductStatusDto, { status: '' })).fields,
    ).toEqual(['status']);
    expect((await check(FindAllProductsDto, { status: '' })).dto.status).toBe(
      undefined,
    );
  });
});

describe('UpdateProductDto', () => {
  it('accepts an empty body', async () => {
    expect((await check(UpdateProductDto, {})).fields).toEqual([]);
  });

  it('accepts one field', async () => {
    const { dto, fields } = await check(UpdateProductDto, { stock: '5' });
    expect(fields).toEqual([]);
    expect(dto.stock).toBe(5);
  });

  it('rejects a bad value', async () => {
    const { fields } = await check(UpdateProductDto, { brandId: 'x' });
    expect(fields).toEqual(['brandId']);
  });
});

describe('FindAllProductsDto', () => {
  it('uses page 1 and limit 10 by default', async () => {
    const { dto, fields } = await check(FindAllProductsDto, {});
    expect(fields).toEqual([]);
    expect(dto).toMatchObject({ page: 1, limit: 10 });
  });

  it('reads the query text as numbers', async () => {
    const { dto } = await check(FindAllProductsDto, {
      page: '2',
      limit: '5',
      status: '0',
    });
    expect(dto).toMatchObject({ page: 2, limit: 5, status: 0 });
  });

  it('rejects a limit above 100 and a page below 1', async () => {
    const { fields } = await check(FindAllProductsDto, {
      page: '0',
      limit: '101',
    });
    expect(fields.sort()).toEqual(['limit', 'page']);
  });
});

describe('ChangeProductStatusDto', () => {
  it('accepts 0 and 1', async () => {
    expect(
      (await check(ChangeProductStatusDto, { status: '0' })).fields,
    ).toEqual([]);
    expect((await check(ChangeProductStatusDto, { status: 1 })).fields).toEqual(
      [],
    );
  });

  it('rejects other values', async () => {
    expect(
      (await check(ChangeProductStatusDto, { status: '5' })).fields,
    ).toEqual(['status']);
  });
});
