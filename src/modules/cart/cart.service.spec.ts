import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { DeleteStatusEnum } from '../../common/enum/delete.enum.js';
import { fakeRepository, makeDoc } from '../../../test/fake-store.js';
import { CartService } from './cart.service.js';

describe('CartService', () => {
  const user = { _id: 'u1' } as never;
  let carts: Record<string, any>[];
  let products: Record<string, any>[];
  let cartRepository: ReturnType<typeof fakeRepository>;
  let service: CartService;

  const id = (doc: Record<string, any>) => String(doc._id);
  const addProduct = (data: Record<string, any> = {}) => {
    const doc = makeDoc({
      name: 'Phone',
      slug: 'phone',
      image: 'img',
      finalPrice: 10,
      stock: 5,
      ...data,
    });
    products.push(doc);
    return doc;
  };
  const addCart = (lines: { productId: string; quantity: number }[]) => {
    const doc = makeDoc({ createdBy: 'u1', products: lines });
    carts.push(doc);
    return doc;
  };

  beforeEach(() => {
    carts = [];
    products = [];
    cartRepository = fakeRepository(carts);
    service = new CartService(
      cartRepository as never,
      fakeRepository(products) as never,
    );
  });

  describe('getCart', () => {
    it('returns an empty cart when the user has none', async () => {
      expect(await service.getCart(user)).toEqual({
        cartId: undefined,
        products: [],
        total: 0,
      });
    });

    it('uses the live price and counts the total', async () => {
      const phone = addProduct({ finalPrice: 10.5 });
      const watch = addProduct({ name: 'Watch', finalPrice: 20 });
      addCart([
        { productId: id(phone), quantity: 2 },
        { productId: id(watch), quantity: 1 },
      ]);
      const view = await service.getCart(user);
      expect(view.total).toBe(41);
      expect(view.products[0]).toMatchObject({
        name: 'Phone',
        unitPrice: 10.5,
        lineTotal: 21,
        available: true,
      });
    });

    it('flags a deleted product and leaves it out of the total', async () => {
      const phone = addProduct();
      addCart([
        { productId: id(phone), quantity: 1 },
        { productId: 'gone', quantity: 3 },
      ]);
      const view = await service.getCart(user);
      expect(view.products[1]).toEqual({
        productId: 'gone',
        quantity: 3,
        available: false,
        reason: 'Product deleted',
      });
      expect(view.total).toBe(10);
    });

    it('flags an archived product', async () => {
      const phone = addProduct({ status: DeleteStatusEnum.ARCHIVE });
      addCart([{ productId: id(phone), quantity: 1 }]);
      const view = await service.getCart(user);
      expect(view.products[0]).toMatchObject({
        available: false,
        reason: 'Product is not available',
      });
      expect(view.total).toBe(0);
    });

    it('flags low and zero stock', async () => {
      const low = addProduct({ stock: 2 });
      const none = addProduct({ stock: 0 });
      addCart([
        { productId: id(low), quantity: 3 },
        { productId: id(none), quantity: 1 },
      ]);
      const view = await service.getCart(user);
      expect(view.products.map((p) => p.reason)).toEqual([
        'Only 2 items in stock',
        'Product is out of stock',
      ]);
    });
  });

  describe('addItem', () => {
    it('creates the cart on the first add', async () => {
      const phone = addProduct();
      const view = await service.addItem(user, {
        productId: id(phone),
        quantity: 2,
      });
      expect(carts).toHaveLength(1);
      expect(view.products[0]).toMatchObject({ quantity: 2, lineTotal: 20 });
    });

    it('adds the quantity to a product already in the cart', async () => {
      const phone = addProduct();
      const cart = addCart([{ productId: id(phone), quantity: 2 }]);
      await service.addItem(user, { productId: id(phone), quantity: 2 });
      expect(cart.products).toEqual([{ productId: id(phone), quantity: 4 }]);
      expect(cart.save).toHaveBeenCalled();
    });

    it('adds a new line for another product', async () => {
      const phone = addProduct();
      const watch = addProduct({ name: 'Watch' });
      const cart = addCart([{ productId: id(phone), quantity: 1 }]);
      await service.addItem(user, { productId: id(watch), quantity: 1 });
      expect(cart.products).toHaveLength(2);
    });

    it('rejects a missing or archived product', async () => {
      const archived = addProduct({ status: DeleteStatusEnum.ARCHIVE });
      await expect(
        service.addItem(user, { productId: id(archived), quantity: 1 }),
      ).rejects.toThrow(new NotFoundException('Product not found'));
      await expect(
        service.addItem(user, { productId: 'nope', quantity: 1 }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('rejects a product without stock', async () => {
      const phone = addProduct({ stock: 0 });
      await expect(
        service.addItem(user, { productId: id(phone), quantity: 1 }),
      ).rejects.toThrow(new BadRequestException('Product is out of stock'));
    });

    it('checks the old plus the new quantity against the stock', async () => {
      const phone = addProduct({ stock: 5 });
      addCart([{ productId: id(phone), quantity: 4 }]);
      await expect(
        service.addItem(user, { productId: id(phone), quantity: 2 }),
      ).rejects.toThrow(new BadRequestException('Only 5 items in stock'));
    });

    it('turns a duplicate cart error into a retry message', async () => {
      const phone = addProduct();
      cartRepository.createOne.mockRejectedValueOnce({ code: 11000 });
      await expect(
        service.addItem(user, { productId: id(phone), quantity: 1 }),
      ).rejects.toThrow(new ConflictException('Cart is busy, try again'));
    });

    it('passes other errors on', async () => {
      const phone = addProduct();
      cartRepository.createOne.mockRejectedValueOnce(new Error('db down'));
      await expect(
        service.addItem(user, { productId: id(phone), quantity: 1 }),
      ).rejects.toThrow('db down');
    });
  });

  describe('updateQuantity', () => {
    it('sets the new quantity', async () => {
      const phone = addProduct();
      const cart = addCart([{ productId: id(phone), quantity: 1 }]);
      const view = await service.updateQuantity(user, id(phone), {
        quantity: 4,
      });
      expect(cart.products[0].quantity).toBe(4);
      expect(view.total).toBe(40);
    });

    it('rejects a product that is not in the cart', async () => {
      const phone = addProduct();
      await expect(
        service.updateQuantity(user, id(phone), { quantity: 1 }),
      ).rejects.toThrow(new NotFoundException('Product not in cart'));
    });

    it('rejects a product that is no longer available', async () => {
      const phone = addProduct({ status: DeleteStatusEnum.ARCHIVE });
      addCart([{ productId: id(phone), quantity: 1 }]);
      await expect(
        service.updateQuantity(user, id(phone), { quantity: 1 }),
      ).rejects.toThrow(
        new BadRequestException('Product is no longer available'),
      );
    });

    it('rejects more than the stock', async () => {
      const phone = addProduct({ stock: 3 });
      addCart([{ productId: id(phone), quantity: 1 }]);
      await expect(
        service.updateQuantity(user, id(phone), { quantity: 4 }),
      ).rejects.toThrow(new BadRequestException('Only 3 items in stock'));
    });
  });

  describe('removeItem and clear', () => {
    it('removes one product', async () => {
      const phone = addProduct();
      const watch = addProduct({ name: 'Watch' });
      const cart = addCart([
        { productId: id(phone), quantity: 1 },
        { productId: id(watch), quantity: 1 },
      ]);
      await service.removeItem(user, id(phone));
      expect(cart.products).toEqual([{ productId: id(watch), quantity: 1 }]);
    });

    it('rejects removing a product that is not in the cart', async () => {
      await expect(service.removeItem(user, 'nope')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('clears all products', async () => {
      const phone = addProduct();
      const cart = addCart([{ productId: id(phone), quantity: 1 }]);
      const view = await service.clear(user);
      expect(cart.products).toEqual([]);
      expect(view.total).toBe(0);
    });

    it('clears a user without a cart', async () => {
      expect(await service.clear(user)).toMatchObject({
        products: [],
        total: 0,
      });
    });
  });
});
