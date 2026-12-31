import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateCartDto, RemoveCartItemsDto } from './create-cart.dto.js';

const id = '507f1f77bcf86cd799439011';
const id2 = '507f1f77bcf86cd799439012';

const check = async <T extends object>(type: new () => T, data: object) => {
  const dto = plainToInstance(type, data);
  const errors = await validate(dto);
  return { dto, fields: errors.map((error) => error.property) };
};

describe('Cart DTOs', () => {
  it('create needs a product id and a quantity', async () => {
    const { dto, fields } = await check(CreateCartDto, {
      productId: id,
      quantity: '3',
    });
    expect(fields).toEqual([]);
    expect(dto.quantity).toBe(3);
    expect((await check(CreateCartDto, {})).fields).toEqual([
      'productId',
      'quantity',
    ]);
  });

  it('create rejects zero, decimals and bad ids', async () => {
    expect(
      (await check(CreateCartDto, { productId: id, quantity: 0 })).fields,
    ).toEqual(['quantity']);
    expect(
      (await check(CreateCartDto, { productId: id, quantity: 1.5 })).fields,
    ).toEqual(['quantity']);
    expect(
      (await check(CreateCartDto, { productId: 'x', quantity: 1 })).fields,
    ).toEqual(['productId']);
  });

  it('remove takes a list of product ids', async () => {
    const { dto, fields } = await check(RemoveCartItemsDto, {
      productIds: [id, id2],
    });
    expect(fields).toEqual([]);
    expect(dto.productIds).toEqual([id, id2]);
  });

  it('remove rejects an empty list, repeats and bad ids', async () => {
    expect((await check(RemoveCartItemsDto, {})).fields).toEqual([
      'productIds',
    ]);
    expect(
      (await check(RemoveCartItemsDto, { productIds: [] })).fields,
    ).toEqual(['productIds']);
    expect(
      (await check(RemoveCartItemsDto, { productIds: [id, id] })).fields,
    ).toEqual(['productIds']);
    expect(
      (await check(RemoveCartItemsDto, { productIds: [id, 'x'] })).fields,
    ).toEqual(['productIds']);
    expect(
      (await check(RemoveCartItemsDto, { productIds: id })).fields,
    ).toEqual(['productIds']);
  });
});
