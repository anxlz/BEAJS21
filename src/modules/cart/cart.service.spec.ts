import { ConflictException, NotFoundException } from '@nestjs/common';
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
    const doc = makeDoc({ name: 'Phone', stock: 5, ...data });
    products.push(doc);
    return doc;
  };
  const addCart = (lines: { productId: unknown; quantity: number }[]) => {
    const doc = makeDoc({ userId: 'u1', products: lines });
    carts.push(doc);
    return doc;
  };

  beforeEach(() => {
    carts = [];
    products = [];
    cartRepository = fakeRepository(carts);
    // Cart Hard Delete
    cartRepository.deleteOne.mockImplementation(({ filter }: any) => {
      const found = carts.find((cart) => cart.userId === filter.userId);
      if (found) {
        carts.splice(carts.indexOf(found), 1);
      }
      return Promise.resolve({ deletedCount: found ? 1 : 0 });
    });
    service = new CartService(
      cartRepository as never,
      fakeRepository(products) as never,
    );
  });

  describe('create', () => {
    it('creates the cart on the first add', async () => {
      const phone = addProduct();
      const cart = await service.create(user, {
        productId: id(phone),
        quantity: 2,
      });
      expect(carts).toHaveLength(1);
      expect(cart.userId).toBe('u1');
      expect(cart.products).toEqual([{ productId: phone._id, quantity: 2 }]);
    });

    it('checks the stock for the asked quantity', async () => {
      const phone = addProduct({ stock: 5 });
      await service.create(user, { productId: id(phone), quantity: 5 });
      expect(carts).toHaveLength(1);
    });

    it('sets the quantity of a product already in the cart', async () => {
      const phone = addProduct();
      const cart = addCart([{ productId: id(phone), quantity: 2 }]);
      await service.create(user, { productId: id(phone), quantity: 4 });
      expect(cart.products).toEqual([{ productId: id(phone), quantity: 4 }]);
      expect(cart.save).toHaveBeenCalled();
    });

    it('adds a new line for another product', async () => {
      const phone = addProduct();
      const watch = addProduct({ name: 'Watch' });
      const cart = addCart([{ productId: id(phone), quantity: 1 }]);
      await service.create(user, { productId: id(watch), quantity: 1 });
      expect(cart.products).toHaveLength(2);
      expect(cart.products[1]).toEqual({ productId: watch._id, quantity: 1 });
    });

    it('rejects a missing or archived product', async () => {
      const archived = addProduct({ status: DeleteStatusEnum.ARCHIVE });
      await expect(
        service.create(user, { productId: id(archived), quantity: 1 }),
      ).rejects.toThrow(
        new NotFoundException('Product not found or out of stock'),
      );
      await expect(
        service.create(user, { productId: 'nope', quantity: 1 }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('rejects more than the stock', async () => {
      const phone = addProduct({ stock: 3 });
      await expect(
        service.create(user, { productId: id(phone), quantity: 4 }),
      ).rejects.toThrow(
        new NotFoundException('Product not found or out of stock'),
      );
      expect(carts).toHaveLength(0);
    });

    it('rejects a product without stock', async () => {
      const phone = addProduct({ stock: 0 });
      await expect(
        service.create(user, { productId: id(phone), quantity: 1 }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('turns a duplicate cart error into a retry message', async () => {
      const phone = addProduct();
      cartRepository.createOne.mockRejectedValueOnce({ code: 11000 });
      await expect(
        service.create(user, { productId: id(phone), quantity: 1 }),
      ).rejects.toThrow(new ConflictException('Cart is busy, try again'));
    });

    it('passes other errors on', async () => {
      const phone = addProduct();
      cartRepository.createOne.mockRejectedValueOnce(new Error('db down'));
      await expect(
        service.create(user, { productId: id(phone), quantity: 1 }),
      ).rejects.toThrow('db down');
    });
  });

  describe('removeItems', () => {
    it('removes the chosen products', async () => {
      const phone = addProduct();
      const watch = addProduct({ name: 'Watch' });
      const tv = addProduct({ name: 'TV' });
      const cart = addCart([
        { productId: id(phone), quantity: 1 },
        { productId: id(watch), quantity: 1 },
        { productId: id(tv), quantity: 1 },
      ]);
      const data = await service.removeItems(user, [id(phone), id(tv)]);
      expect(cart.products).toEqual([{ productId: id(watch), quantity: 1 }]);
      expect(cart.save).toHaveBeenCalled();
      expect(data.products).toHaveLength(1);
    });

    it('keeps an empty cart after the last product', async () => {
      const phone = addProduct();
      const cart = addCart([{ productId: id(phone), quantity: 1 }]);
      await service.removeItems(user, [id(phone)]);
      expect(cart.products).toEqual([]);
      expect(carts).toHaveLength(1);
    });

    it('ignores ids that are not in the cart when another matches', async () => {
      const phone = addProduct();
      const cart = addCart([{ productId: id(phone), quantity: 1 }]);
      await service.removeItems(user, [id(phone), 'other']);
      expect(cart.products).toEqual([]);
    });

    it('rejects when none of the products is in the cart', async () => {
      const phone = addProduct();
      const cart = addCart([{ productId: id(phone), quantity: 1 }]);
      await expect(service.removeItems(user, ['nope'])).rejects.toThrow(
        new NotFoundException('Products not in cart'),
      );
      expect(cart.save).not.toHaveBeenCalled();
    });

    it('rejects a user without a cart', async () => {
      await expect(service.removeItems(user, ['x'])).rejects.toThrow(
        new NotFoundException('Cart not exist'),
      );
    });
  });

  describe('remove', () => {
    it('deletes the whole cart', async () => {
      addCart([]);
      await expect(service.remove(user)).resolves.toBeUndefined();
      expect(carts).toHaveLength(0);
    });

    it('rejects a user without a cart', async () => {
      await expect(service.remove(user)).rejects.toThrow(
        new NotFoundException('Cart not exist'),
      );
    });
  });

  describe('findOne', () => {
    it('returns the cart of the user', async () => {
      const phone = addProduct();
      addCart([{ productId: id(phone), quantity: 2 }]);
      const data = await service.findOne(user);
      expect(data.userId).toBe('u1');
      expect(data.products).toEqual([{ productId: id(phone), quantity: 2 }]);
    });

    it('asks for the products without private fields', async () => {
      addCart([]);
      await service.findOne(user);
      const { options } = cartRepository.findOne.mock.calls[0][0] as any;
      expect(options.populate).toEqual([
        {
          path: 'products.productId',
          select: '-createdBy -updatedBy -notifyUsers',
          match: { paranoid: false },
        },
      ]);
    });

    it('skips a product that was deleted', async () => {
      const phone = addProduct();
      addCart([
        { productId: id(phone), quantity: 1 },
        { productId: null, quantity: 3 },
      ]);
      const data = await service.findOne(user);
      expect(data.products).toEqual([{ productId: id(phone), quantity: 1 }]);
    });

    it('rejects a user without a cart', async () => {
      await expect(service.findOne(user)).rejects.toThrow(
        new NotFoundException('Cart not exist'),
      );
    });
  });
});
