import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DeleteStatusEnum } from '../../common/enum/delete.enum.js';
import { CartRepository } from '../../common/repository/cart.repository.js';
import { ProductRepository } from '../../common/repository/product.repository.js';
import { idText } from '../../common/utils/text.js';
import type { HCart } from '../../model/cart.model.js';
import type { HUser } from '../../model/user.model.js';
import type { AddToCartDto } from './dto/create.dto.js';
import type { UpdateQuantityDto } from './dto/update.dto.js';

export interface CartLine {
  productId: string;
  quantity: number;
  name?: string;
  slug?: string;
  image?: string;
  unitPrice?: number;
  lineTotal?: number;
  available: boolean;
  reason?: string;
}

export interface CartView {
  cartId?: string;
  products: CartLine[];
  total: number;
}

@Injectable()
export class CartService {
  constructor(
    private readonly cartRepository: CartRepository,
    private readonly productRepository: ProductRepository,
  ) {}

  // ---------- Get ----------
  async getCart(user: HUser): Promise<CartView> {
    return await this.view(await this.findCart(user));
  }

  // ---------- Add ----------
  async addItem(
    user: HUser,
    { productId, quantity }: AddToCartDto,
  ): Promise<CartView> {
    // Archived Means Missing
    const product = await this.productRepository.findOne({
      filter: { _id: productId },
      projection: 'stock',
    });
    if (!product) {
      throw new NotFoundException('Product not found');
    }

    const cart = await this.findCart(user);
    const item = cart?.products.find(
      (line) => idText(line.productId) === productId,
    );

    // Old Plus New
    const total = (item?.quantity ?? 0) + quantity;
    this.checkStock(product.stock, total);

    if (!cart) {
      try {
        const created = await this.cartRepository.createOne({
          data: {
            createdBy: user._id,
            products: [{ productId: product._id, quantity }],
          },
        });
        return await this.view(created);
      } catch (error) {
        // Parallel Requests
        if ((error as { code?: number }).code === 11000) {
          throw new ConflictException('Cart is busy, try again');
        }
        throw error;
      }
    }

    if (item) {
      item.quantity = total;
    } else {
      cart.products.push({ productId: product._id, quantity });
    }
    await cart.save();
    return await this.view(cart);
  }

  // ---------- Update ----------
  async updateQuantity(
    user: HUser,
    productId: string,
    { quantity }: UpdateQuantityDto,
  ): Promise<CartView> {
    const { cart, item } = await this.getItem(user, productId);

    const product = await this.productRepository.findOne({
      filter: { _id: productId },
      projection: 'stock',
    });
    if (!product) {
      throw new BadRequestException('Product is no longer available');
    }
    this.checkStock(product.stock, quantity);

    item.quantity = quantity;
    await cart.save();
    return await this.view(cart);
  }

  // ---------- Remove ----------
  async removeItem(user: HUser, productId: string): Promise<CartView> {
    const { cart } = await this.getItem(user, productId);

    cart.products = cart.products.filter(
      (line) => idText(line.productId) !== productId,
    );
    await cart.save();
    return await this.view(cart);
  }

  // ---------- Clear ----------
  async clear(user: HUser): Promise<CartView> {
    const cart = await this.findCart(user);
    if (cart && cart.products.length) {
      cart.products = [];
      await cart.save();
    }
    return await this.view(cart);
  }

  // ---------- Helpers ----------
  private async findCart(user: HUser): Promise<HCart | null> {
    return await this.cartRepository.findOne({
      filter: { createdBy: user._id, status: DeleteStatusEnum.ACTIVE },
    });
  }

  private async getItem(user: HUser, productId: string) {
    const cart = await this.findCart(user);
    const item = cart?.products.find(
      (line) => idText(line.productId) === productId,
    );
    if (!cart || !item) {
      throw new NotFoundException('Product not in cart');
    }
    return { cart, item };
  }

  private checkStock(stock: number, quantity: number): void {
    if (stock < 1) {
      throw new BadRequestException('Product is out of stock');
    }
    if (quantity > stock) {
      throw new BadRequestException(`Only ${stock} items in stock`);
    }
  }

  // Live Prices Only
  private async view(cart: HCart | null): Promise<CartView> {
    const items = cart?.products ?? [];
    if (!cart || !items.length) {
      return { cartId: cart?.id, products: [], total: 0 };
    }

    // Archived Products Too
    const products = await this.productRepository.find({
      filter: {
        _id: { $in: items.map((item) => item.productId) },
        paranoid: false,
      },
      projection: 'name slug image finalPrice stock status',
    });
    const byId = new Map(products.map((p) => [String(p._id), p]));

    let total = 0;
    const lines = items.map((item): CartLine => {
      const productId = idText(item.productId);
      const product = byId.get(productId);
      const line: CartLine = {
        productId,
        quantity: item.quantity,
        available: false,
      };

      if (!product) {
        return { ...line, reason: 'Product deleted' };
      }
      Object.assign(line, {
        name: product.name,
        slug: product.slug,
        image: product.image,
        unitPrice: product.finalPrice,
      });
      if (product.status === DeleteStatusEnum.ARCHIVE) {
        return { ...line, reason: 'Product is not available' };
      }
      if (product.stock < item.quantity) {
        return {
          ...line,
          reason: product.stock
            ? `Only ${product.stock} items in stock`
            : 'Product is out of stock',
        };
      }

      const lineTotal = Number((product.finalPrice * item.quantity).toFixed(2));
      total += lineTotal;
      return { ...line, lineTotal, available: true };
    });

    return {
      cartId: cart.id,
      products: lines,
      total: Number(total.toFixed(2)),
    };
  }
}
