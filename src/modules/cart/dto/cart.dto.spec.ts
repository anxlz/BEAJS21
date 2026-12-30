import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AddToCartDto } from './create.dto.js';
import { CartProductIdDto, UpdateQuantityDto } from './update.dto.js';

const id = '507f1f77bcf86cd799439011';

const check = async <T extends object>(type: new () => T, data: object) => {
  const dto = plainToInstance(type, data);
  const errors = await validate(dto);
  return { dto, fields: errors.map((error) => error.property) };
};

describe('Cart DTOs', () => {
  it('add uses quantity 1 by default', async () => {
    const { dto, fields } = await check(AddToCartDto, { productId: id });
    expect(fields).toEqual([]);
    expect(dto.quantity).toBe(1);
  });

  it('add rejects zero, decimals and bad ids', async () => {
    expect(
      (await check(AddToCartDto, { productId: id, quantity: 0 })).fields,
    ).toEqual(['quantity']);
    expect(
      (await check(AddToCartDto, { productId: id, quantity: 1.5 })).fields,
    ).toEqual(['quantity']);
    expect((await check(AddToCartDto, { productId: 'x' })).fields).toEqual([
      'productId',
    ]);
  });

  it('update needs a quantity of at least 1', async () => {
    expect(
      (await check(UpdateQuantityDto, { quantity: '3' })).dto.quantity,
    ).toBe(3);
    expect((await check(UpdateQuantityDto, {})).fields).toEqual(['quantity']);
    expect((await check(UpdateQuantityDto, { quantity: 0 })).fields).toEqual([
      'quantity',
    ]);
  });

  it('param id must be a mongo id', async () => {
    expect((await check(CartProductIdDto, { productId: 'x' })).fields).toEqual([
      'productId',
    ]);
  });
});
